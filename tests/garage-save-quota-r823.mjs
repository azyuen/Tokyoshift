import test from 'node:test';
import assert from 'node:assert/strict';
import * as saves from '../src/state/GameState.js';
import { writeCareerPrimary, storageFor, installSnapshot, captureSnapshot } from '../src/cloud/CloudLocal.js';
import './ci-phaser-math.mjs';

function finiteStorage() {
  const data = new Map();
  const size = m => [...m].reduce((sum,[k,v])=>sum+k.length+v.length,0);
  let limit = Infinity, rejected = 0;
  return {
    data, size:()=>size(data), setLimit:v=>{limit=v;}, rejected:()=>rejected,
    getItem:k=>data.get(k)??null, removeItem:k=>data.delete(k),
    setItem(k,v) {
      const next = new Map(data).set(k,String(v));
      if (size(next)>limit) { rejected++; throw new Error('QuotaExceededError'); }
      data.set(k,String(v));
    },
  };
}
const basic = (name='Ryosuke')=>({...saves.createDefaultGameState(),firstName:name,
  lastName:'Takahashi',cash:300000, wins:9,regionWins:{YOKOHAMA:9},carCoupons:{r32:2}});

test('real R32 Showdown settlement survives quota pressure, garage travel and reload', async ()=>{
  const storage = globalThis.localStorage = finiteStorage();
  let reloaded=0, alerts=0;
  globalThis.window={addEventListener(){},alert(){alerts++;},location:{reload(){reloaded++;}}};
  globalThis.sessionStorage={setItem(){},removeItem(){}};
  const {default:Race}=await import('../src/scenes/RaceScene.js');
  const {default:Meet}=await import('../src/scenes/MeetScene.js');
  const registry=new Map();
  saves.applyStateToRegistry(registry,basic('Other'));
  assert.ok(saves.saveManualState(registry));
  saves.setActiveProfileIndex(1);
  saves.applyStateToRegistry(registry,basic());
  assert.ok(saves.saveManualState(registry));
  // Fill remaining capacity after the original save, then simulate later
  // legitimate progress in memory and the final of a three-heat Showdown.
  storage.setItem('other-site-data','do not touch');
  storage.setLimit(storage.size());
  registry.set('raceDistrict','YOKOHAMA');
  registry.set('competitionState',{active:true,roundIndex:2,rounds:[],
    prizeType:'COUPON',prizeCarId:'r32',entryFee:10000});
  registry.set('cutscenesSeen', Array.from({length:100},(_,i)=>'test-story-history-'+i));
  const race=new Race();
  race.registry=registry;race.raceMode='COMPETITION';race.selectedCarId='ae86';
  race.playerDifficulty='STANDARD';
  race.processEasyCouponMilestone=()=>null;
  const result=race.settleRace(true);
  assert.equal(result.competitionWon,true);
  assert.equal(result.prizeCouponCarId,'r32');
  assert.equal(result.couponCount,3);
  assert.ok(storage.rejected()>0,'actually exercised quota fallback');
  assert.equal(saves.readSessionState().carCoupons.r32,3);
  assert.equal(saves.readSessionState().competitionState,null);
  assert.equal(saves.readSessionState().competitionWins,1);
  assert.equal(race.settleRace(true),result);
  assert.equal(registry.get('carCoupons').r32,3);
  const meet=new Meet();
  meet.registry=registry;meet.hasCar=true;meet.releaseDeferredCrewRecruitment=()=>{};
  meet.returnToWorkshop('shinonomeWorkshop',500);
  assert.equal(alerts,0);
  assert.equal(reloaded,1);
  const saved=saves.readSessionState();
  assert.equal(saved.carCoupons.r32,3);
  assert.equal(saved.cash,299500);
  assert.equal(saved.regionWins.YOKOHAMA,10);
  assert.equal(saves.readManualSave().carCoupons.r32,2);
  assert.equal(saves.getProfileState(0).firstName,'Other');
  assert.equal(storage.getItem('other-site-data'),'do not touch');
});

test('quota fallback preserves distinct backups, story data and other accounts',()=>{
  const storage=finiteStorage(), state=basic();
  const slot={manual:state,session:state};
  const original=JSON.stringify({version:1,slots:[slot,null,null]});
  const changed=JSON.stringify({version:1,slots:[{...slot,session:{...state,carCoupons:{r32:3},cutscenesSeen:['a'.repeat(4000)]}},null,null]});
  storage.setItem('tokyoShiftProfilesV1',original);
  storage.setItem('tokyoShiftProfilesV1Backup',JSON.stringify({version:1,slots:[{manual:basic('Distinct'),session:null},null,null]}));
  storage.setItem('tokyoShiftActiveProfile','0');
  storage.setItem('tokyoShiftSaveState',JSON.stringify(state));
  storage.setItem('tokyoShiftProfile',JSON.stringify(state));
  storage.setItem('tokyoShiftArkonStorySaveV1:0','story');
  storage.setItem('tokyoShiftCloudLocalV1:other','other');
  const before=new Map(storage.data);
  storage.setLimit(storage.size());
  // Force a primary that cannot fit even after reclaiming duplicate mirrors.
  assert.equal(writeCareerPrimary(changed+' '.repeat(100000),storage,null),false);
  assert.deepEqual(storage.data,before);
  assert.equal(writeCareerPrimary(changed,storage,null),true);
  assert.equal(storage.getItem('tokyoShiftProfilesV1'),changed);
  assert.equal(storage.getItem('tokyoShiftProfilesV1Backup'),before.get('tokyoShiftProfilesV1Backup'));
  assert.equal(storage.getItem('tokyoShiftArkonStorySaveV1:0'),'story');
  assert.equal(storage.getItem('tokyoShiftCloudLocalV1:other'),'other');
});

test('signed-in envelope reclaims duplicate mirrors atomically, without crossing UID boundaries',()=>{
  const storage=finiteStorage();
  const state=basic(), slot={manual:state,session:state,createdAt:'old',updatedAt:'old'};
  const snap={format:'TOKYO_SHIFT_CLOUD_SAVE',version:1,
    slots:[{career:slot,story:null,mode:'career'},...Array.from({length:2},()=>({career:null,story:null,mode:'career'}))]};
  installSnapshot(snap,'alice',storage);
  installSnapshot(snap,'bob',storage);
  const bob=storage.getItem('tokyoShiftCloudLocalV1:bob');
  storage.setLimit(storage.size());
  const target=storageFor(storage,'alice');
  const next=JSON.parse(target.getItem('tokyoShiftProfilesV1'));
  next.slots[0].session={...state,carCoupons:{r32:3},cutscenesSeen:['test'.repeat(1000)]};
  const encoded=JSON.stringify(next);
  assert.equal(writeCareerPrimary(encoded,storage,'alice'),true);
  assert.ok(storage.rejected()>0);
  assert.equal(captureSnapshot(storage,'alice').slots[0].career.session.carCoupons.r32,3);
  assert.equal(captureSnapshot(storage,'alice').slots[0].career.manual.carCoupons.r32,2);
  assert.equal(storage.getItem('tokyoShiftCloudLocalV1:bob'),bob);
});

test('emergency backup contains uncommitted live coupon and progress, not old checkpoint',()=>{
  const storage=globalThis.localStorage=finiteStorage();
  const registry=new Map();
  saves.applyStateToRegistry(registry,basic());
  assert.ok(saves.saveManualState(registry));
  storage.setLimit(storage.size());
  registry.set('carCoupons',{r32:3});
  registry.set('wins',10);
  registry.set('cutscenesSeen',['legitimate-history-'+ 'x'.repeat(storage.size())]);
  assert.equal(saves.saveSessionState(registry),null);
  assert.equal(saves.readSessionState().carCoupons.r32,2);
  const exported=saves.exportLiveCareerBackup(registry,'R823');
  assert.equal(exported.state.carCoupons.r32,3);
  assert.equal(exported.state.wins,10);
  assert.equal(exported.format,'TOKYO_SHIFT_PROFILE_BACKUP');
  assert.equal(saves.readSessionState().carCoupons.r32,2);
  registry.set('__arkonStoryPlayableReplay',true);
  assert.equal(saves.exportLiveCareerBackup(registry,'R823'),null);
  storage.setLimit(Infinity);
  const restored=saves.importProfileBackup(1,JSON.parse(JSON.stringify(exported)));
  assert.equal(restored.carCoupons.r32,3);
  assert.equal(restored.wins,10);
  assert.equal(saves.getProfileState(0).carCoupons.r32,2);
});
