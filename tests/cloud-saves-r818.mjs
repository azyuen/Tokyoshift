import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
globalThis.crypto ||= webcrypto;
const data=new Map();
let failKey=null;
globalThis.localStorage={
  getItem:k=>data.get(k)??null,
  setItem(k,v){if(k===failKey)throw Error('quota');data.set(k,String(v));},
  removeItem:k=>data.delete(k)
};
const local=await import('../src/cloud/CloudLocal.js');
const {makeTransport,hashText,chunksFor}=await import('../src/cloud/CloudTransport.js');
const game=await import('../src/state/GameState.js');
const registry=new Map();
game.applyStateToRegistry(registry,{...game.createDefaultGameState(),firstName:'Arkon',lastName:'Den',playerCharacterId:'arkonDen',wins:111});
assert.ok(game.saveManualState(registry));
registry.set('wins',123);
assert.ok(game.saveSessionState(registry));
assert.ok(game.setProfileGameMode(0,'arkonStory'));
const snap=local.captureSnapshot();
assert.equal(snap.slots[0].career.manual.wins,111);
assert.equal(snap.slots[0].career.session.wins,123);
assert.equal(snap.slots[0].story.gameMode,'arkonStory');
assert.equal(snap.slots[0].mode,'arkonStory');
local.installSnapshot(snap,'alice');
assert.deepEqual(local.captureSnapshot(localStorage,'alice'),snap);
assert.equal(local.hasProgress(local.captureSnapshot(localStorage,'bob')),false);
local.setSelectedAccount('alice');
assert.deepEqual(local.captureSnapshot(localStorage,null),snap);
assert.equal(local.pageAccount,null);
const next=structuredClone(snap);next.slots[0].career.session.wins=99;
failKey='tokyoShiftCloudLocalV1:alice';
assert.throws(()=>local.installSnapshot(next,'alice'),/quota/);
assert.deepEqual(local.captureSnapshot(localStorage,'alice'),snap);
failKey=null;
local.installSnapshot(next,'alice');
assert.equal(local.captureSnapshot(localStorage,'alice').slots[0].career.session.wins,99);
assert.equal(local.captureSnapshot(localStorage,null).slots[0].career.session.wins,123);
assert.throws(()=>local.installSnapshot({...next,slots:[]},'alice'),/Invalid/);
local.setSelectedAccount(null);
assert.equal(local.selectedAccount(),null);
// Simulate transaction calls against a server map; never contact Firebase in unit tests.
const docs=new Map();
const snapshot=k=>({exists:()=>docs.has(k),data:()=>structuredClone(docs.get(k))});
const sdk={
 doc:(_, ...p)=>p.join('/'),getDocFromServer:async k=>snapshot(k),
 serverTimestamp:()=>new Date().toISOString(),
 async runTransaction(_,fn){
   const writes=[];const result=await fn({get:async k=>snapshot(k),set:(k,v)=>writes.push(()=>docs.set(k,structuredClone(v))),delete:k=>writes.push(()=>docs.delete(k))});
   writes.forEach(w=>w());return result;
 }
};
const t=makeTransport({},sdk,'alice'),other=makeTransport({},sdk,'bob');
const initial=JSON.stringify(snap);
let h=await hashText(initial);
assert.equal((await t.write(initial,h,0)).revision,1);
await assert.rejects(()=>t.write('new','0'.repeat(64),0),/another device/);
assert.equal(await other.head(),null);
assert.equal((await t.read()).json,initial);
assert.equal((await t.write(initial,h,0)).revision,1);
for(let revision=2;revision<=8;revision++){
  const value=JSON.stringify({...snap,test:revision});h=await hashText(value);
  assert.equal((await t.write(value,h,revision-1)).revision,revision);
}
assert.deepEqual((await t.head()).history.map(x=>x.revision),[7,6,5,4,3]);
await assert.rejects(()=>t.read(2),/no longer/);
assert.equal(JSON.parse((await t.read(3)).json).test,3);
const unicode='x'.repeat(179999)+'🐉'+'y'.repeat(200000);
assert.equal(chunksFor(unicode).join(''),unicode);
assert.ok(!/[\uD800-\uDBFF]$/.test(chunksFor(unicode)[0]));
assert.throws(()=>chunksFor('a'.repeat(5*1024*1024+1)),/size/);
const head=await t.head();
docs.set('tokyoShiftAccounts/alice/saves/save-'+head.revision%6+'-0',{revision:head.revision,payload:'corrupt'});
await assert.rejects(()=>t.read(),/integrity/);
console.log('Guest/account isolation, Career + Story, atomic restore, 5 checkpoints, conflict, Unicode, integrity and size checks passed');
