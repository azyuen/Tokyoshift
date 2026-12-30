import assert from 'node:assert/strict';
import test from 'node:test';
import RaceHUD from '../src/ui/RaceHUD.js';
import { getStreetSignalFrame, STREET_GREEN_SECONDS } from '../src/data/streetSignalTiming.js';

test('standing street countdown starts a red pulse with each digit and releases on green', () => {
  assert.equal(STREET_GREEN_SECONDS, 5);
  assert.deepEqual(getStreetSignalFrame(false, 0, false),
    { vehicle: 'red', pedestrian: 'green', countdown: null });
  for (const [second, digit] of [[2, 3], [3, 2], [4, 1]]) {
    for (const offset of [0, 0.01, 0.3, 0.65]) {
      assert.deepEqual(getStreetSignalFrame(true, second + offset, false),
        { vehicle: 'red', pedestrian: 'red', countdown: digit });
    }
    for (const offset of [0.75, 0.99]) {
      assert.deepEqual(getStreetSignalFrame(true, second + offset, false),
        { vehicle: 'red', pedestrian: 'off', countdown: digit });
    }
  }
  assert.deepEqual(getStreetSignalFrame(true, 5, true),
    { vehicle: 'green', pedestrian: 'red', countdown: null });
  assert.deepEqual(getStreetSignalFrame(true, 5, false),
    { vehicle: 'green', pedestrian: 'red', countdown: null });
  assert.deepEqual(getStreetSignalFrame(true, 1.5, false),
    { vehicle: 'red', pedestrian: 'off', countdown: null });
});

globalThis.Phaser = { Math: {
  DegToRad: d => d * Math.PI / 180,
  Clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
} };

function mockScene() {
  const objects = [];
  const make = (x = 0, y = 0, text = '') => {
    const o = { x, y, text, destroyed: false, calls: [] };
    for (const method of ['setOrigin', 'setDepth', 'setScale', 'setScrollFactor', 'setStrokeStyle',
      'setVisible', 'fillStyle', 'fillRect', 'beginPath', 'moveTo', 'lineTo', 'closePath',
      'fillPath', 'lineStyle', 'strokePath', 'fillCircle', 'clear', 'fillRoundedRect', 'strokeRoundedRect']) {
      o[method] = (...args) => { o.calls.push([method, ...args]); return o; };
    }
    o.setPosition = (px, py) => { o.x = px; o.y = py; return o; };
    o.setText = value => { o.text = value; return o; };
    o.destroy = () => { o.destroyed = true; };
    objects.push(o);
    return o;
  };
  return { objects, scale: { height: 720 }, add: {
    image: make, graphics: () => make(), rectangle: make, text: make,
  } };
}
test('boost HUD preserves pressure markings, masks the baked word and adds no text label', () => {
  const scene = mockScene();
  const hud = new RaceHUD(scene, { hasTurbo: true });
  assert.equal(hud.auxLabels.length, 0);
  assert.ok(hud.auxFace.calls.some(c => c[0] === 'fillRect'));
  const needles = [];
  hud.drawNeedle = (...args) => needles.push(args);
  hud.update({ rpm: 3000, speedKmh: 25, gear: 1, boostBar: 1, throttle: 0.3 }, '');
  assert.equal(needles[2][1], 2 / 3);
  hud.destroy();
  assert.ok(scene.objects.every(o => o.destroyed));
});
test('NA HUD replaces pressure markings with a throttle scale matching its needle sweep', () => {
  const scene = mockScene();
  const hud = new RaceHUD(scene, { hasTurbo: false });
  assert.deepEqual(hud.auxLabels.map(o => o.text), ['0', '50', '100', 'THR %']);
  assert.ok(hud.auxFace.calls.some(c => c[0] === 'fillPath'));
  assert.equal(hud.auxFace.calls.filter(c => c[0] === 'strokePath').length, 21);
  const needles = [];
  hud.drawNeedle = (...args) => needles.push(args);
  for (const throttle of [0, 0.5, 1]) {
    hud.update({ rpm: 3000, speedKmh: 25, gear: 1, boostBar: 2, throttle }, '');
    const needle = needles.at(-1);
    assert.equal(needle[1], throttle);
    assert.deepEqual(needle.slice(3, 5), [145, 395]);
  }
  assert.ok(!hud.g.calls.some(c => c[0] === 'fillPath')); // static face, not redrawn per frame
  hud.destroy();
  assert.ok(scene.objects.every(o => o.destroyed));
});
