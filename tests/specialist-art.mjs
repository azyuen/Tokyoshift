import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {specialistArt} from '../src/ui/SpecialistArt.js';
import {components} from '../src/ui/Diagnostics.js';
import {TUNER_SHOPS} from '../src/data/tunerShops.js';
import {storeSelectedKitParts,restoreStoredKitParts} from '../src/data/partUninstall.js';
import {getEngineTuning} from '../src/data/tuning.js';
import {getChassisTuning,getDrivetrainTuning,getExhaustNosTuning} from '../src/data/secondaryTuning.js';
const ids=Object.values(TUNER_SHOPS).flatMap(s=>s.tuningOptions.map(o=>o.id));
const levels=Object.fromEntries(components.map(([k])=>[k,3]));
const state={tuning:levels,chassisTuning:levels,drivetrainTuning:levels,exhaustNosTuning:levels,specialistTuning:ids};
function resolve(s,boost=true,engine='rb26dett_r34'){
  return specialistArt({engine},s,{...getEngineTuning(s),...getChassisTuning(s),...getDrivetrainTuning(s),...getExhaustNosTuning(s)},boost);
}
const snapshot=JSON.stringify(state);
const full=resolve(state);
assert.equal(Object.keys(full.parts).length,11);
assert.equal(full.pipes.length,2);
assert.match(full.parts.turbo.name,/High-Flow/);
assert.deepEqual(resolve({...state,specialistTuning:[...ids].reverse()}),full);
assert.deepEqual(resolve({...state,specialistTuning:Object.fromEntries(ids.map(id=>[id,true]))}),full);
assert.equal(resolve({...state,tuningLocked:true}).parts.engine,undefined);
assert.match(resolve(state,true,'13brew').parts.engine.name,/Rotary/);
assert.equal(resolve(state,false).pipes.length,0);
assert.equal(resolve(state,false).parts.turbo,undefined);
assert.equal(resolve(state,false).parts.intercooler,undefined);
for(const [key,part] of [['engine:ecu','ecu'],['engine:turbo','turbo'],['exhaustNos:muffler','exhaust'],['drivetrain:differential','differential'],['engine:engine','engine']]){
  const stored=storeSelectedKitParts(state,[key]);
  assert.equal(resolve(stored).parts[part],undefined);
  assert.deepEqual(resolve(restoreStoredKitParts(stored)),full);
}
const files=new Set();
for(const id of [...ids,null]){
  const art=id?resolve({...state,specialistTuning:[id]}):full;
  for(const item of Object.values(art.parts))files.add(item.url);
  for(const [,,file] of art.pipes)files.add('assets/Tuning/Specialist/'+file+'.webp');
}
assert.equal(files.size,16);
for(const url of files)assert.equal(readFileSync(url).toString('ascii',8,12),'WEBP');
assert.equal(JSON.stringify(state),snapshot);
console.log('Specialist art checks passed');
