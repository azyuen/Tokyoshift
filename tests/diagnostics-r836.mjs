import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { openDiagnostics } from '../src/ui/Diagnostics.js';
import { cars } from '../src/data/cars.js';

const nodes = {};
const shadow = { querySelector: k => nodes[k] ??= { addEventListener() {} }, querySelectorAll: () => [] };
globalThis.document = {
  createElement: () => ({ style: {}, attachShadow: () => shadow, remove() {} }),
  getElementById: () => ({ appendChild() {} })
};
globalThis.window = { matchMedia: () => ({ matches: true }), confirm: () => true };
const click = act => nodes.svg.onclick({ target: { closest: () => ({ dataset: { act } }) } });
const tuned = {
  tuning: { engine: 3, ecu: 3, intake: 3, turbo: 3, intercooler: 3 },
  drivetrainTuning: { gearbox: 3, differential: 3, clutch: 3 }
};
const missing = new Set();
for (const id of Object.keys(cars)) {
  for (const [state, tier] of [[{},3],[tuned,3],[tuned,2]]) {
    const before = JSON.stringify(state);
    let closed = false, saved = false;
    const scene = {
      facilityTier: tier, dynoUiMode: 'stage3Tuning', stage3Part: 'ecu',
      events: { once() {}, off() {} },
      saveStage3Tuning(mode) { saved = true; assert.equal(mode, 'drivetrain'); },
      exitCalibration() {}
    };
    openDiagnostics(scene,id,state,()=>{ closed = true; },true);
    const markup = () => nodes['#view'].innerHTML;
    for (const [,url] of markup().matchAll(/ href="([^"]+)"/g)) {
      if (!existsSync(url.split('?')[0])) missing.add(url);
    }
    for (const key of ['part-engine','graph','set04','set14','set24','graph']) {
      click(key);
      assert.doesNotMatch(markup(), /NaN|undefined|Infinity/, id+' '+key);
    }
    if (tier === 3 && state === tuned) {
      assert.deepEqual(scene.stage3PendingTune, { ecuBias: 2, boostBias: 2, gearBias: 2 });
      click('test');
      assert.ok(saved);
    } else {
      assert.doesNotMatch(markup(), /data-act="set04"/);
      click('back');
      assert.equal(saved,false);
    }
    assert.ok(closed);
    assert.equal(JSON.stringify(state),before);
  }
}
assert.deepEqual([...missing],[]);
console.log('Diagnostics passed for',Object.keys(cars).length,'cars');
