import { firebaseConfig } from './firebaseConfig.js';
import { pageAccount, setSelectedAccount, captureSnapshot, installSnapshot, validSnapshot, hasProgress, hasAccountCache } from './CloudLocal.js';
import { makeTransport, hashText } from './CloudTransport.js';
export const cloudEnabled=Boolean(firebaseConfig?.apiKey && firebaseConfig?.projectId && firebaseConfig?.authDomain && firebaseConfig?.appId);
const SDK='https://www.gstatic.com/firebasejs/11.10.0/';
const META='tokyoShiftCloudMetaV1:';
let sdk=null, auth=null, db=null, initPromise=null, timer=null, busy=false, pending=null;
let state={message:cloudEnabled?'Connecting to Google…':'Cloud saves are not configured',kind:'local',lastSync:null,head:null};
const listeners=new Set();
const report=(message,kind='local',extra={})=>{state={...state,message,kind,...extra}; for(const fn of listeners) try{fn(state);}catch{};};
export function cloudState(){return {...state,enabled:cloudEnabled,uid:pageAccount,email:auth?.currentUser?.uid===pageAccount?auth.currentUser.email:null,ready:!!sdk,busy,pending};}
export function subscribeCloud(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
function meta(uid){try{return JSON.parse(localStorage.getItem(META+uid))||{revision:0,hash:null};}catch{return {revision:0,hash:null};}}
function accept(uid,head){
  localStorage.setItem(META+uid,JSON.stringify({revision:head?.revision||0,hash:head?.hash||null,lastSync:Date.now()}));
  report('Cloud saved','synced',{lastSync:Date.now(),head});
}
function userTransport(uid=pageAccount) {
  if(!sdk || !uid || auth?.currentUser?.uid!==uid) throw new Error('Sign in again to update your cloud save');
  return makeTransport(db,sdk.fs,uid);
}
function reloadBoard(){
  for(const key of ['tokyoShiftInternalReload','tokyoShiftForceGarage','tokyoShiftOpenSettingsAfterReload','tokyoShiftBootMessage']) try{sessionStorage.removeItem(key);}catch{}
  window.location.reload();
}
function describe(error){return error?.code==='permission-denied'?'Cloud permission denied. Check Firebase rules.':error?.code==='auth/unauthorized-domain'?'Google sign-in domain is not authorised.':error?.code==='auth/popup-blocked'?'Popup blocked. Allow popups and try again.':error?.code==='auth/popup-closed-by-user'?'Google sign-in cancelled.':String(error?.message||error||'Cloud unavailable');}
function fail(error){report(describe(error)+' • Device saves kept','error');}
async function withBusy(fn){if(busy) return null;busy=true;report('Checking cloud…','working');try{return await fn();}catch(e){fail(e);return null;}finally{busy=false;for(const f of listeners)try{f(state);}catch{}}}
export function initCloud(){
  if(!cloudEnabled) return Promise.resolve(false);
  if(initPromise) return initPromise;
  initPromise=(async()=>{
    const [app,au,fs]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]);
    const instance=app.initializeApp(firebaseConfig,'tokyo-shift');
    auth=au.getAuth(instance); db=fs.getFirestore(instance);
    await au.setPersistence(auth,au.browserLocalPersistence);
    await auth.authStateReady();
    sdk={au,fs};
    report(pageAccount?(auth.currentUser?.uid===pageAccount?'Cloud connected':'Sign in again to sync'):'Guest • Local saved progress', 'local',{lastSync:pageAccount?meta(pageAccount).lastSync:null});
    if(pageAccount){
      timer=setInterval(()=>syncCloud(),60000);
      window.addEventListener('online',()=>syncCloud());
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden') syncCloud();});
    }
    au.onAuthStateChanged(auth,user=>{if(pageAccount && user?.uid!==pageAccount){report('Google session changed • Device saves kept','error');}});
    return true;
  })().catch(e=>{initPromise=null;fail(e);return false;});
  return initPromise;
}
async function localContent(uid){const snapshot=captureSnapshot(localStorage,uid);const json=JSON.stringify(snapshot);return {snapshot,json,hash:await hashText(json)};}
function parseRemote(remote){const s=JSON.parse(remote.json);if(!validSnapshot(s))throw new Error('Cloud save is not a compatible Tokyo SHIFT backup');return s;}
// No live registry state is collected: only the completed local save store.
// Transaction compares the last acknowledged server revision, never wall clocks.
export async function syncCloud({canRestore=null}={}){
  if(!pageAccount || !sdk || pending) return null;
  return withBusy(async()=>{
    const t=userTransport(),local=await localContent(pageAccount),base=meta(pageAccount),head=await t.head();
    if(head?.hash===local.hash){accept(pageAccount,head);return true;}
    if((head?.revision||0)!==base.revision){
      if(head && ((!hasProgress(local.snapshot)&&!base.revision)||base.hash===local.hash) && canRestore?.()){
        const remote=await t.read();
        if(canRestore() && (await localContent(pageAccount)).hash===local.hash){installSnapshot(parseRemote(remote),pageAccount);accept(pageAccount,remote.head);reloadBoard();return true;}
      }
      pending={type:'conflict',uid:pageAccount,head,local};
      report('Different device and cloud saves • Choose on driver screen','conflict',{head});return false;
    }
    if(!head && !hasProgress(local.snapshot)){report('No driver progress yet','local');return true;}
    const result=await t.write(local.json,local.hash,base.revision);
    accept(pageAccount,result);return true;
  });
}
// Called only from the driver board, directly from a player click. A new UID
// cannot see another account's cached saves. Unlinked guest data remains intact.
export async function signInGoogle(){
  if(!sdk){report('Google is still loading. Try again shortly.','error');return null;}
  return withBusy(async()=>{
    let user=auth.currentUser;
    if(!user || !pageAccount || user.uid!==pageAccount){const provider=new sdk.au.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});user=(await sdk.au.signInWithPopup(auth,provider)).user;}
    if(pageAccount && user.uid!==pageAccount){await sdk.au.signOut(auth);throw new Error('Please use the Google account linked to this device, or sign out first');}
    const uid=user.uid,t=userTransport(uid),head=await t.head();
    if(pageAccount===uid){pending=null;report('Signed in. Select Save now to sync.','local',{head});return true;}
    const cached=hasAccountCache(uid);
    const local=await localContent(cached?uid:null);
    if(head){
      if(cached && head.hash!==local.hash){pending={type:'connect',uid,head,local,cached};report('Choose which save to use','conflict',{head});return true;}
      if(!cached && hasProgress(local.snapshot)){pending={type:'connect',uid,head,local,cached};report('Existing cloud save found; guest saves remain on this device','conflict',{head});return true;}
      const remote=await t.read();installSnapshot(parseRemote(remote),uid);accept(uid,remote.head);setSelectedAccount(uid);reloadBoard();return true;
    }
    pending={type:'connect',uid,head:null,local,cached};
    report(hasProgress(local.snapshot)?'Link your existing device drivers to Google?':'Start a cloud-linked career','choice',{head:null});return true;
  });
}
export function cancelChoice(){pending=null;report(pageAccount?'Cloud sync paused. Save now to retry.':'Guest • Local saved progress','local');}
export async function resolveChoice(choice){
  if(!pending)return null;
  return withBusy(async()=>{
    const p=pending,t=userTransport(p.uid),head=await t.head();
    if((head?.revision||0)!==(p.head?.revision||0)){pending={...p,head};report('Cloud changed; review the new save before choosing','conflict',{head});return false;}
    if(choice==='cloud'){
      if(!head)throw new Error('No cloud save exists');
      const remote=await t.read(); if(remote.head.revision!==head.revision)throw new Error('Cloud changed; try again');
      // All local account conflicts require explicit confirmation in UI.
      installSnapshot(parseRemote(remote),p.uid);accept(p.uid,remote.head);
    } else {
      const local=await localContent(p.type==='connect'&&!p.cached?null:p.uid);
      const snapshot=choice==='empty'?{format:'TOKYO_SHIFT_CLOUD_SAVE',version:1,slots:[0,1,2].map(()=>({career:null,story:null,mode:'career'}))}:local.snapshot;
      const json=JSON.stringify(snapshot),hash=await hashText(json);
      const saved=await t.write(json,hash,head?.revision||0);
      if(p.type==='connect')installSnapshot(snapshot,p.uid);
      accept(p.uid,saved);
    }
    pending=null;setSelectedAccount(p.uid);reloadBoard();return true;
  });
}
export async function restoreCheckpoint(revision){
  return withBusy(async()=>{
    const t=userTransport(),remote=await t.read(revision);
    if(!remote)throw new Error('No cloud checkpoint found');
    const local=await localContent(pageAccount),head=await t.head();
    // Do not discard offline progress or a newer cloud revision silently.
    if(head?.revision!==remote.head.revision || head.hash!==local.hash)throw new Error('Sync local progress or resolve the conflict before restoring a checkpoint');
    const snapshot=parseRemote(remote),saved=await t.write(remote.json,remote.info.hash,head.revision);
    installSnapshot(snapshot,pageAccount);accept(pageAccount,saved);reloadBoard();return true;
  });
}
export async function signOutGoogle(){
  if(!sdk || !pageAccount) return null;
  // Retain the account cache even when offline. It is never shown in guest mode.
  return withBusy(async()=>{await sdk.au.signOut(auth);setSelectedAccount(null);pending=null;reloadBoard();return true;});
}
export function downloadDeviceCopy(){
  let snapshot;
  try { snapshot=captureSnapshot(localStorage,pending?.type==='connect'&&pending.cached?pending.uid:pageAccount); }
  catch(e){fail(e);return;}
  const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='TokyoSHIFT_cloud_recovery_'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}

// Restore an exported device copy only from the linked driver board. Upload as
// a new revision so the current cloud save remains in checkpoint history.
export function importDeviceCopy(){
  const picker=document.createElement('input');picker.type='file';picker.accept='.json,application/json';
  picker.onchange=async()=>{
    const file=picker.files?.[0];if(!file)return;
    await withBusy(async()=>{
      if(pending)throw new Error('Resolve the current cloud conflict first');
      const t=userTransport(),head=await t.head(),local=await localContent(pageAccount);
      if(head && head.hash!==local.hash)throw new Error('Sync or resolve device progress before importing');
      if(file.size>12*1024*1024)throw new Error('Backup exceeds size limit');
      const content=JSON.parse(await file.text());
      if(!validSnapshot(content))throw new Error('Not a compatible Tokyo SHIFT cloud backup');
      if(!window.confirm('Replace all linked driver slots from this backup? The latest cloud save remains recoverable.'))return;
      const json=JSON.stringify(content),saved=await t.write(json,await hashText(json),head?.revision||0);
      installSnapshot(content,pageAccount);accept(pageAccount,saved);reloadBoard();
    });
  };
  picker.click();
}
