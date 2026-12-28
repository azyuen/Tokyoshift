import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const central = fs.readFileSync(
  new URL('../src/scenes/CentralTokyoScene.js', import.meta.url),
  'utf8'
);

function method(name, nextName) {
  const start = central.indexOf('  ' + name + '(');
  const end = central.indexOf('  ' + nextName + '(', start);
  assert.ok(start >= 0 && end > start, 'Expected method boundaries for ' + name);
  return central.slice(start, end);
}

test('CentralTokyoScene.create initializes event selection without undefined kind', () => {
  const startup = method('create', 'maybeShowTunerTeamCallout');
  assert.match(startup, /this\.contentObjects = \[\];\s+this\.selectedIndex = 0;\s+this\.selectedEventIndex = 0;/);
  assert.doesNotMatch(startup, /\bkind\b/);
  assert.match(startup, /this\.drawShell\(\);\s+this\.renderLocation\(this\.activeLocationId\)/);
  assert.match(startup, /finishSceneLoading\('CENTRAL TOKYO'\)/);
});

test('Central Tokyo retains Drag Complex fixed three-card menu and its refresh logic', () => {
  const drag = method('drawDragComplex', 'enterFourWideCup');
  assert.match(drag, /this\.getProDragEvents\(\)/);
  assert.match(drag, /this\.drawDragSide\(events\[this\.selectedEventIndex\], build\)/);
  assert.match(drag, /D\) REFRESH LINEUP/);
  assert.doesNotMatch(drag, /'4-LANE TEST'/);
  const refresh = method('devRefreshCentralLocation', 'openMap');
  assert.match(refresh, /const kind = location\?\.kind \|\| 'autoMarket'/);
  assert.match(refresh, /this\.devCentralRefreshOffsets\[key\]/);
});

test('scene bootstrap names and preload code remain callable', () => {
  assert.match(central, /  preload\(\) \{/);
  assert.match(central, /  create\(\) \{/);
  assert.match(central, /  renderLocation\(locationId, assetsAttempted = false\) \{/);
});

// Exercise the market's actual draw methods without loading Phaser or art.
// In particular, no professional-circuit locals exist in this scene path.
for (const room of ['new', 'used']) {
  test('Auto Market renders all three ' + room + ' car cards and the selected details', () => {
    const constants = central.match(/^const (?:PIXEL_FONT|BODY_FONT|STAGE|SIDE|CARDS) = .*;$/gm);
    const draw = new Function('cars', 'Phaser', 'countOwnedCarModel', 'money',
      constants.join('\n') + '\nreturn ({\n' +
      method('drawAutoMarket', 'drawAutoMarketStaff') + ',\n' +
      method('drawMarketCarRoom', 'animateMarketCarIn') + '\n});');
    const listings = ['a', 'b', 'c'].map(carId => ({
      carId, price: 100000, conditionLabel: 'CLEAN STREET CAR',
    }));
    const cars = Object.fromEntries(listings.map(({carId}) => [carId, {shortName: carId}]));
    const renderer = draw(cars, {Math: {Clamp: (n, lo, hi) => Math.min(hi, Math.max(lo, n))}},
      () => 0, String);
    const cards = [];
    const object = () => ({
      setStrokeStyle() { return this; },
      setDepth() { return this; },
      setInteractive() { return this; },
      setOrigin() { return this; },
      on() { return this; },
    });
    let details;
    const scene = {
      ...renderer,
      autoMarketRoom: room,
      selectedIndex: 0,
      registry: {get: () => []},
      getNewCarListings: () => listings,
      getAllNewCarListings: () => listings,
      getUsedCarListings: () => listings,
      getMarketBayPoses: () => listings.map((_, index) => ({x: index, y: 0, w: 242})),
      createCarDisplay: () => [],
      shiftMarketCarArtwork() {},
      addContent: item => item,
      add: {
        rectangle(x, y, w, h) {
          if (w === 340 && h === 116) cards.push(x);
          return object();
        },
        text: object,
      },
      drawNavigation() {},
      drawAutoMarketRoomTabs() {},
      drawAutoMarketStaff() {},
      marketCarClassDrive: () => 'CLASS A',
      drawAutoMarketSide: (listing, selectedRoom) => { details = [listing, selectedRoom]; },
    };
    scene.drawAutoMarket();
    assert.deepEqual(cards, [218, 582, 946]);
    assert.deepEqual(details, [listings[0], room]);
  });
}
