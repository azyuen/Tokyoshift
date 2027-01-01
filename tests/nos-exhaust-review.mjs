import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cars } from '../src/data/cars.js';
import { getCarAssetPaths } from '../src/vehicles/CarAppearance.js';
import { getExhaustAnchors, EXHAUST_ANCHORS } from '../src/data/exhaustAnchors.js?v=nos-review-1';
import { getBuiltCar } from '../src/vehicles/VehiclePerformance.js';
import { applyProRaceNosLimit } from '../src/data/proRaceNos.js';
import { getNosFlameLevel, createNosExhaust, ensureNosExhaustTexture, exhaustWorldPoint,
  updateNosExhaust, hideNosExhaust, NOS_FRAME_SECONDS } from '../src/vehicles/NosExhaustEffect.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url));
test('all production artwork and aliases have calibrated in-bounds outlets', () => {
  const paths = new Set();
  for (const car of Object.values(cars)) {
    const path = getCarAssetPaths(car).body;
    paths.add(path);
    const png = read(path);
    assert.equal(png.toString('ascii', 1, 4), 'PNG', path);
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    const anchors = getExhaustAnchors(car.visual);
    assert.ok(anchors.length > 0, car.id);
    for (const [x, y, size = 1, angle = 0] of anchors) {
      assert.ok(x >= 0 && x < w && y >= 0 && y < h, car.id);
      assert.ok(size > 0 && size <= 1 && Number.isFinite(angle));
    }
  }
  assert.equal(paths.size, Object.keys(EXHAUST_ANCHORS).length);
  assert.strictEqual(getExhaustAnchors(cars.ae86.visual), getExhaustAnchors(cars.crew__yutoAsakura.visual));
  assert.notDeepEqual(getExhaustAnchors(cars['240z'].visual), getExhaustAnchors(cars.libertyWalk240z.visual));
  assert.deepEqual(getExhaustAnchors({bodyPath:'new.png'}), []);
});

function fakeScene() {
  const textures = new Map(), sprites = [], palette = new Set(), atlasFrames = [];
  return { sprites, palette, atlasFrames, textures: {
    exists: key => textures.has(key),
    createCanvas(key, w, h) {
      assert.equal(w, 320); assert.equal(h, 48);
      const frames = [], ctx = {fillRect(){palette.add(this.fillStyle);}};
      const t = {getContext:()=>ctx, add(name, source, x, y, w, h){frames.push(name); atlasFrames.push({name,x,y,w,h});}, refresh(){},setFilter(n){assert.equal(n,1);},frames};
      textures.set(key,t); return t;
    },
  }, add: { image() {
    const obj = { frames: [], visible: true };
    for (const [method, prop] of Object.entries({setOrigin:'origin',setDepth:'depth',setVisible:'visible',
      setFrame:'frame',setPosition:'position',setFlipX:'flipX',setRotation:'rotation',setScale:'scale',setAlpha:'alpha'})) {
      obj[method] = function(...args) { this[prop] = args.length===1 ? args[0] : args;
        if(method==='setFrame')this.frames.push(args[0]); return this; };
    }
    sprites.push(obj);return obj;
  }}};
}
const body = {x:700,y:400,width:1300,height:440,originX:1,originY:1,scaleX:.32,scaleY:.32,visible:true};

test('one 60 KiB atlas, 10Hz frame updates, ignition burst, fade and no per-frame sprite allocation', () => {
  const scene = fakeScene();
  const key = ensureNosExhaustTexture(scene);
  assert.equal(ensureNosExhaustTexture(scene),key);
  assert.ok(scene.palette.has('#f1fcff') && scene.palette.has('#4937a5'));
  const v = createNosExhaust(scene,body,cars.galant.visual,5,50);
  const sprite = v.outlets[0].image;
  assert.equal(sprite.visible,false);
  updateNosExhaust(v,body,false,1/60); assert.equal(sprite.visible,false);
  updateNosExhaust(v,body,true,1/60);
  assert.equal(sprite.visible,true);
  const initialWidth = sprite.scale[0];
  const anchor = exhaustWorldPoint(body,...getExhaustAnchors(cars.galant.visual)[0]);
  assert.deepEqual(sprite.position,[anchor.x,anchor.y]);
  for(let i=0;i<6;i++)updateNosExhaust(v,body,true,1/60);
  assert.equal(sprite.frame,'2:1'); assert.equal(sprite.frames.length,2);
  for(let i=0;i<6;i++)updateNosExhaust(v,body,true,1/60);
  assert.ok(sprite.scale[0]<initialWidth);
  assert.equal(scene.sprites.length,1);
  updateNosExhaust(v,{...body,x:745},false,.05);
  assert.ok(sprite.visible && sprite.alpha<1);
  assert.deepEqual(sprite.position,[anchor.x+45,anchor.y]);
  updateNosExhaust(v,body,false,.1);
  assert.equal(sprite.visible,false);
  updateNosExhaust(v,body,true,NOS_FRAME_SECONDS);
  assert.equal(sprite.frame,'2:0');
  hideNosExhaust(v); assert.equal(sprite.visible,false);
});

test('origin and lane perspective use live body coordinates, with independent multi-outlet effects', () => {
  const c = {...body,originX:.5,originY:.5,scaleX:.16,scaleY:.16};
  assert.deepEqual(exhaustWorldPoint(c,100,350),{x:612,y:420.8});
  assert.deepEqual(exhaustWorldPoint(body,100,350),{x:316,y:371.2});
  // Future body artwork can supply independently rendered outlets.
  EXHAUST_ANCHORS.test_body = [[100,350],[105,366,.6]];
  try {
    const scene=fakeScene();
    const first=createNosExhaust(scene,body,{bodyPath:'test_body.png'},4,75);
    const second=createNosExhaust(scene,c,{bodyPath:'test_body.png'},2,35);
    updateNosExhaust(first,body,true,0);
    updateNosExhaust(second,c,true,0);
    assert.equal(scene.sprites.length,4);
    assert.notDeepEqual(first.outlets[0].image.position,first.outlets[1].image.position);
    assert.notEqual(first.outlets[0].image.frame,first.outlets[1].image.frame);
    assert.ok(first.outlets[0].image.scale[0]>second.outlets[0].image.scale[0]);
    hideNosExhaust(first); assert.ok(second.outlets[0].image.visible);
    updateNosExhaust(second,{...c,visible:false},true,0);
    assert.ok(second.outlets.every(outlet=>!outlet.image.visible));
  } finally { delete EXHAUST_ANCHORS.test_body; }
});

test('both race classes share the telemetry-driven renderer and four-lane camera container', () => {
  const two=read('src/scenes/RaceScene.js').toString(), four=read('src/scenes/FourLaneTestScene.js').toString();
  const kids=read('src/scenes/KidsRaceScene.js').toString();
  assert.match(two,/updateNosExhaust\(v\.nosExhaust, v\.body, t\.nosActive && !this\.finished, dt\)/);
  assert.match(two,/this\.updateCarVisual\(this\.opponentVisual, ox, 351, ot, dt\)/);
  assert.match(two,/this\.player\.nitrous\.powerHp/);
  assert.match(two,/this\.opponent\.nitrous\.powerHp/);
  assert.match(four,/runner\.vehicle\.nitrous\.powerHp/);
  assert.match(two,/hideNosExhaust\(this\.opponentVisual\?\.nosExhaust\)/);
  assert.doesNotMatch(two,/exhaustOffset[XY]|exhaust[XY]/);
  assert.doesNotMatch(four,/exhaustOffset[XY]|exhaust[XY]/);
  assert.match(four,/v\.nosExhaust\?\.outlets/);
  assert.match(four,/this\.updateCarVisual\(v, x, FOUR_LANE_TEST_LANES\[index\]/);
  assert.match(four,/extends RaceScene/);assert.match(kids,/extends RaceScene/);
  assert.match(four,/hideNosExhaust\(runner\.visual\?\.nosExhaust\)/);
});


test('visual tier follows actual shot power, independent of bottle capacity or event shot cap', () => {
  for (let level=1;level<=3;level++) {
    for(let bottle=1;bottle<=3;bottle++) {
      const state={nosEnabled:true,exhaustNosTuning:{nosKit:bottle,nitrousShot:level}};
      const config=getBuiltCar('galant',state).car;
      assert.equal(getNosFlameLevel(config.nosPower),level);
      assert.equal(getNosFlameLevel(applyProRaceNosLimit(config,{maxNosShots:1}).nosPower),level);
      assert.equal(getNosFlameLevel(applyProRaceNosLimit(config,{noNos:true}).nosPower),0);
      assert.equal(getNosFlameLevel(getBuiltCar('galant',{...state,nosEnabled:false}).car.nosPower),0);
    }
  }
  for (const car of Object.values(cars).filter(c=>c.lbwkFullWorks || c.id==='arkonGinza240z')) {
    assert.equal(getNosFlameLevel(getBuiltCar(car.id,{}).car.nosPower),3,car.id);
  }
  assert.equal(getNosFlameLevel(getBuiltCar('galant',{nosInstalled:true}).car.nosPower),1);
  assert.equal(getNosFlameLevel(getBuiltCar('galant',{}).car.nosPower),0);
  for (const value of [0,-1,NaN,Infinity,undefined]) assert.equal(getNosFlameLevel(value),0);
  assert.equal(getNosFlameLevel(45),2);
  assert.equal(getNosFlameLevel(65),3);
});

test('three flame styles share one atlas, remain anchored, preserve R830 level 2 and scale independently', () => {
  const scene=fakeScene();
  assert.equal(createNosExhaust(scene,body,cars.galant.visual,5,0),null);
  assert.equal(scene.atlasFrames.length,0);
  const effects=[35,50,75].map(power=>createNosExhaust(scene,body,cars.galant.visual,5,power));
  const images=effects.map(v=>v.outlets[0].image);
  assert.equal(scene.atlasFrames.length,24);
  assert.equal(scene.sprites.length,3);
  for(let i=0;i<24;i++) {
    const frame=scene.atlasFrames[i];
    assert.equal(frame.name,(1+Math.floor(i/8))+':'+(i%8));
    assert.deepEqual([frame.x,frame.y,frame.w,frame.h],[(i%8)*40,Math.floor(i/8)*16,40,16]);
  }
  assert.ok(scene.palette.has('#4653a5') && scene.palette.has('#4937a5') && scene.palette.has('#923cd2'));
  for(const effect of effects) {
    updateNosExhaust(effect,body,true,0);
    for(let f=0;f<12;f++)updateNosExhaust(effect,body,true,1/60);
  }
  assert.deepEqual(images.map(im=>im.frame),['1:2','2:2','3:2']);
  assert.deepEqual(images.map(im=>im.position),[images[1].position,images[1].position,images[1].position]);
  const close = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
  const base = .32*1300/40*.106;
  close(images[1].scale[0],base); close(images[1].scale[1],base*.78);
  close(images[0].scale[0]/images[1].scale[0],.75);
  close(images[0].scale[1]/images[1].scale[1],.85);
  close(images[2].scale[0]/images[1].scale[0],1.35);
  close(images[2].scale[1]/images[1].scale[1],1.2);
  effects.forEach(effect=>updateNosExhaust(effect,body,false,.15));
  assert.ok(images.every(im=>!im.visible));
});
