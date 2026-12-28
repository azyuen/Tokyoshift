import assert from 'node:assert/strict';
import {createAndRegisterOwnedCarInstance} from '../src/data/carOwnership.js';
const data = new Map();
let limit = Infinity;
const size = map => [...map.values()].reduce((n,v)=>n+v.length,0);
globalThis.localStorage = {
  getItem: k => data.get(k) ?? null,
  removeItem: k => data.delete(k),
  setItem(k,v) {
    if (size(new Map(data).set(k,v)) > limit) throw new DOMException('Full','QuotaExceededError');
    data.set(k,v);
  },
};
if(process.argv.includes('--account')) data.set('tokyoShiftCloudAccountV1','test');
const s = await import('../src/state/GameState.js');
const r = new Map();
s.applyStateToRegistry(r,{...s.createDefaultGameState(),firstName:'Regular',
  ownedCarIds:['ae86'],regionWins:{YOKOHAMA:4}});
assert.ok(s.saveSessionState(r));
const oldSize = size(data);
const id = createAndRegisterOwnedCarInstance(r.get('ownedCarIds'),'galant',[]);
assert.equal(id,'galant');
r.set('ownedCarIds',['ae86',id]);
r.set('carStates',{...r.get('carStates'),[id]:{acquiredVia:'pinkSlip'}});
s.recordCarAcquisition(r,id,{acquiredVia:'pinkSlip'});
r.set('regionWins',{YOKOHAMA:8});
const previous = new Map(data);
limit=oldSize;
assert.ok(s.saveSessionState(r));
assert.ok(s.readSessionState().ownedCarIds.includes(id));
data.clear();
for(const [k,v] of previous)data.set(k,v);
limit=oldSize;
r.set('carStates',{...r.get('carStates'),[id]:{acquiredVia:'pinkSlip',testData:'x'.repeat(oldSize)}});
const backup=s.exportCurrentProfile(r,0,'test');
assert.deepEqual(data,previous);
assert.match(s.saveFailureReason(),/storage is full/);
assert.ok(backup.state.ownedCarIds.includes(id));
assert.equal(backup.state.regionWins.YOKOHAMA,8);
assert.equal(s.readSessionState().regionWins.YOKOHAMA,4);
r.set('__arkonStoryPlayableReplay',true);
assert.equal(s.exportCurrentProfile(r,0,'test'),null);
assert.match(s.saveFailureReason(),/Replay/);
console.log('Galant recovery passed', process.argv.slice(2));
