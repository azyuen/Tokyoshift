import assert from 'node:assert/strict';
import * as saves from '../src/state/GameState.js';
import { getCareerLocationStatus } from '../src/data/careerProgression.js';

let failure, reloads = 0, warnings = 0;
const data = new Map();
globalThis.localStorage = {
  getItem: key => data.get(key) ?? null,
  removeItem: key => data.delete(key),
  setItem(key, value) {
    if (key === saves.PROFILE_STORE_KEY && failure) {
      if (failure === 'silent') return;
      throw new Error('QuotaExceededError');
    }
    data.set(key, value);
  },
};
globalThis.window = { addEventListener() {}, alert() { warnings++; },
  location: { reload() { reloads++; } } };
globalThis.Phaser = { Scene: class {} };
globalThis.sessionStorage = { setItem(key, value) { this[key] = value; }, removeItem() {} };
const {default: Meet} = await import('../src/scenes/MeetScene.js');
const scene = new Meet();
const r = scene.registry = new Map();
scene.hasCar = true;
scene.releaseDeferredCrewRecruitment = () => {};
saves.applyStateToRegistry(r, {...saves.createDefaultGameState(), cash: 5000,
  ownedCarIds: ['ae86'], regionWins: {YOKOHAMA: 4},
  tunerTeamChallenges: {ODAIBA: {completed:true}, TATSUMI: {completed:true}}});
assert.ok(saves.saveManualState(r));
const previous = new Map(data);
r.set('regionWins', {YOKOHAMA: 8, ODAIBA: 100});
r.set('ownedCarIds', ['ae86', 'gf8']);
r.set('carStates', {...r.get('carStates'), gf8: {acquiredVia:'pinkSlip'}});
for (failure of ['throw', 'silent']) {
  assert.equal(saves.saveManualState(r), null);
  assert.equal(scene.returnToWorkshop('shinonomeWorkshop', 500), false);
  assert.equal(scene.upgradeWorkshopFromMap({id:'canalYard', garageTier:1}, 1000), false);
  assert.equal(r.get('garageTier'), 0);
  assert.equal(r.get('cash'), 5000);
  assert.equal(r.get('regionWins').YOKOHAMA, 8);
  assert.ok(r.get('ownedCarIds').includes('gf8'));
  assert.equal(reloads, 0);
  assert.equal(sessionStorage.tokyoShiftForceGarage, undefined);
  assert.equal(sessionStorage.tokyoShiftPendingCutscene, undefined);
  assert.deepEqual(data, previous);
}
assert.equal(warnings, 4);
failure = null;
scene.returnToWorkshop('shinonomeWorkshop', 500);
assert.equal(reloads, 1);
const saved = saves.readSessionState();
assert.equal(saved.cash, 4500);
assert.ok(saved.ownedCarIds.includes('gf8'));
assert.equal(saved.regionWins.YOKOHAMA, 8);
assert.ok(getCareerLocationStatus(saved,'YOKOHAMA',2).unlocked);
assert.equal(saves.readManualSave().regionWins.YOKOHAMA, 4);
console.log('Garage rollback, recovery copy, retry and Bay Bridge checks passed');
