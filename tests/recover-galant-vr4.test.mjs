import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {recover,findTarget,runRecovery,RECEIPT} from '../tools/recover-galant-vr4.mjs';
import {chunksFor,chunkId} from '../src/cloud/CloudTransport.js';
const createdAt='2026-10-01T10:00:00.000Z';
const state=(firstName='Ryosuke',lastName='Takahashi')=>({firstName,lastName,gameMode:'career',cash:1234,ownedCarIds:['ae86'],carStates:{ae86:{stock:false,tuneLevel:2}},carGarageLocations:{ae86:'shinonomeWorkshop'},garageTier:0,carHistory:[],selectedCarId:'ae86',wins:17});
const slot=(manual,session)=>({career:{manual,session,createdAt,updatedAt:createdAt},mode:'career',story:null});
const fixture=()=>({format:'TOKYO_SHIFT_CLOUD_SAVE',version:1,slots:[slot(state('Other','Driver'),null),slot(state(),state()),{career:null,story:null,mode:'career'}]});
const target={index:1,createdAt};
test('adds one factory Galant to both save versions, preserves all other data',()=>{
  const original=fixture(); const {snapshot,carId}=recover(original,target,123);
  assert.equal(carId,'galant'); assert.deepEqual(snapshot.slots[0],original.slots[0]);
  assert.deepEqual(snapshot.slots[2],original.slots[2]); assert.deepEqual(original,fixture());
  for(const k of ['manual','session']) {
    const s=snapshot.slots[1].career[k];
    assert.deepEqual(s.ownedCarIds,['ae86','galant']);
    assert.equal(s.carStates.galant.paintColor,0xe9e9e3);
    assert.equal(s.carGarageLocations.galant,'shinonomeWorkshop');
    assert.equal(s.carHistory[0].id,RECEIPT);
    const old=structuredClone(s);
    old.ownedCarIds.pop(); delete old.carStates.galant; delete old.carGarageLocations.galant; old.carHistory.pop();
    assert.deepEqual(old,original.slots[1].career[k]);
  }
  assert.throws(()=>recover(snapshot,target,123),/already recorded/);
});
test('reserves sold and existing IDs across both versions',()=>{
  const original=fixture();
  original.slots[1].career.manual.carHistory.push({carId:'galant',status:'SOLD'});
  original.slots[1].career.session.carHistory.push({carId:'galant__copy2',status:'SOLD'});
  assert.equal(recover(original,target,123).carId,'galant__copy3');
});
test('rejects wrong or ambiguous target and no capacity',()=>{
  const original=fixture();
  assert.throws(()=>recover(original,{index:0,createdAt},123),/identity changed/);
  original.slots[0]=slot(state(),null);
  assert.throws(()=>findTarget(original),/exactly one/);
  const full=fixture();
  full.slots[1].career.session.ownedCarIds.push('a','b','c');
  assert.throws(()=>recover(full,target,123),/workshop progression/);
});
function fakeDb(snapshot) {
  const prefix='tokyoShiftAccounts/uid/saves/';
  const json=JSON.stringify(snapshot),hash=createHash('sha256').update(json).digest('hex'), parts=chunksFor(json);
  const data=new Map([[prefix+'head',{schema:1,revision:1,hash,chunks:parts.length,history:[],updatedAt:new Date()}],...parts.map((payload,i)=>[prefix+chunkId(1,i),{revision:1,payload}])]);
  const ref=path=>({path,doc:id=>ref(path+'/'+id),collection:id=>ref(path+'/'+id)});
  let tail=Promise.resolve();
  const db={collection:id=>ref(id),runTransaction(fn){
    const task=tail.then(async()=>{
      const writes=[]; const tx={get:async r=>({exists:data.has(r.path),data:()=>data.get(r.path)}),set:(r,v)=>writes.push(()=>data.set(r.path,v)),create:(r,v)=>writes.push(()=>{assert(!data.has(r.path));data.set(r.path,v)}),delete:r=>writes.push(()=>data.delete(r.path))};
      const result=await fn(tx);writes.forEach(f=>f());return result;
    });tail=task.catch(()=>{});return task;
  }};
  return {db,data,prefix,hash};
}
test('read-only preview, stale hash protection, atomic permanent receipt and concurrent retry',async()=>{
  const {db,data,prefix,hash}=fakeDb(fixture());
  const before=data.size;
  assert.equal((await runRecovery(db,'uid')).headHash,hash);assert.equal(data.size,before);
  await assert.rejects(runRecovery(db,'uid',{...target,hash:'stale'}),/changed since preview/);
  const result=await Promise.allSettled([runRecovery(db,'uid',{...target,hash}),runRecovery(db,'uid',{...target,hash})]);
  assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(result.filter(r=>r.status==='rejected').length,1);
  const head=data.get(prefix+'head');
  assert.equal(head.revision,2); assert.equal(head.history[0].hash,hash);
  const recovered=JSON.parse(Array.from({length:head.chunks},(_,i)=>data.get(prefix+chunkId(2,i)).payload).join(''));
  assert.deepEqual(recovered.slots[1].career.session.ownedCarIds,['ae86','galant']);
  assert.equal(data.get('tokyoShiftAdminRecoveryReceipts/'+RECEIPT).carId,'galant');
  // Even a rolled-back snapshot cannot reopen the grant.
  data.set(prefix+'head',{...head, revision:1,hash,history:[]});
  await assert.rejects(runRecovery(db,'uid',{...target,hash}),/already applied/);
});
