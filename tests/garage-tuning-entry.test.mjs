import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cars } from '../src/data/cars.js';
import { engines } from '../src/data/engines.js';
import * as engine from '../src/data/tuning.js';
import * as secondary from '../src/data/secondaryTuning.js';
import { getPowerTorqueDisplay } from '../src/data/carRatings.js';
import { getNosEquipment } from '../src/data/nosEquipment.js';

const source = readFileSync(new URL('../src/scenes/GarageScene.js', import.meta.url), 'utf8');
const method = name => {
  const start = source.indexOf('  ' + name + '(');
  assert.ok(start >= 0, name);
  const end = source.indexOf('\n  }', start) + 4;
  return source.slice(start, end);
};
const helper = source.match(/function disableGarageInput\(object\) \{[\s\S]*?\n\}/)?.[0] || '';
const bindings = {cars, engines, ...engine, ...secondary, getPowerTorqueDisplay, getNosEquipment};
const Scene = new Function(...Object.keys(bindings), helper + '\nreturn class {\n' + [
  'refreshEngineMode', 'getPendingEngineCost', 'refreshChassisMode', 'getPendingChassisCost',
  'refreshSecondaryTuningMode', 'getPendingSecondaryCost', 'recoverTuningTransition',
  'runTuningTransition',
].map(method).join('\n') + '\n}')(...Object.values(bindings));

class Control {
  active = true;
  input = null;
  handlers = {};
  setInteractive() { this.input = {enabled:true}; return this; }
  disableInteractive() { assert.ok(this.input, 'Cannot disable uninitialised Phaser input'); this.input.enabled=false; return this; }
  setFillStyle() { return this; }
  setStrokeStyle() { return this; }
  setColor() { return this; }
  setDepth() { return this; }
  setAlpha(alpha) { this.alpha=alpha; return this; }
  setText(text) { this.text=text; return this; }
  removeAllListeners(event) { delete this.handlers[event]; return this; }
  on(event, handler) { this.handlers[event]=handler; return this; }
  destroy() { this.active=false; }
}
const row = () => ({box:new Control(),label:new Control(),level:new Control(),detail:new Control()});
function fixture() {
  const scene = new Scene();
  const state = {stock:true,tuneLevel:0,nosInstalled:false,acquiredVia:'pinkSlipRecovery',
    tuning:engine.getEngineTuning(),drivetrainTuning:secondary.getDrivetrainTuning(),
    chassisTuning:secondary.getChassisTuning(),exhaustNosTuning:secondary.getExhaustNosTuning()};
  Object.assign(scene,{
    selectedCarId:'galant', registry:{get:key=>({carStates:{galant:state},cash:100000})[key]},
    getWorkshopAdjustedCost:cost=>cost,isSelectedCarTuningLocked:()=>false,
    engineMode:true,currentEngineTuning:engine.getEngineTuning(state),pendingEngineTuning:engine.getEngineTuning(state),
    enginePartRows:{engine:row()},enginePreviewText:new Control(),engineApplyButton:new Control(),engineApplyText:new Control(),
    chassisMode:true,currentChassisTuning:secondary.getChassisTuning(state),pendingChassisTuning:secondary.getChassisTuning(state),
    chassisPartRows:{tyres:row()},chassisPartsApplyButton:new Control(),chassisPartsApplyText:new Control(),
    secondaryMode:'drivetrain',currentSecondaryTuning:secondary.getDrivetrainTuning(state),pendingSecondaryTuning:secondary.getDrivetrainTuning(state),
    secondaryPartRows:{clutch:row()},secondaryPreviewText:new Control(),secondaryApplyButton:new Control(),secondaryApplyText:new Control(),
  });
  return scene;
}
test('recovered VR-4 engine cart opens empty, selects a level, and disables again',()=>{
  const scene=fixture();
  scene.refreshEngineMode();
  assert.equal(scene.engineApplyText.text,'NO PARTS SELECTED');
  assert.equal(scene.engineApplyButton.input,null);
  assert.match(scene.enginePreviewText.text,/POWER.*\nTORQUE/);
  scene.pendingEngineTuning.engine=1;
  scene.refreshEngineMode();
  assert.match(scene.engineApplyText.text,/30,000/);
  assert.ok(scene.engineApplyButton.input.enabled);
  assert.equal(typeof scene.engineApplyButton.handlers.pointerdown,'function');
  scene.currentEngineTuning.engine=1;
  scene.refreshEngineMode();
  assert.equal(scene.engineApplyButton.input.enabled,false);
});
test('chassis, drivetrain and exhaust carts tolerate never-interactive buttons',()=>{
  const scene=fixture();
  scene.refreshChassisMode();
  assert.match(scene.chassisPartsApplyText.text,/NO CHASSIS/);
  scene.pendingChassisTuning.tyres=1;
  scene.refreshChassisMode();
  assert.ok(scene.chassisPartsApplyButton.input.enabled);
  scene.refreshSecondaryTuningMode();
  assert.equal(scene.secondaryApplyText.text,'NO PARTS SELECTED');
  scene.pendingSecondaryTuning.clutch=1;
  scene.refreshSecondaryTuningMode();
  assert.ok(scene.secondaryApplyButton.input.enabled);
  scene.secondaryMode='exhaustNos';
  scene.secondaryPartRows={headers:row()};
  scene.currentSecondaryTuning=secondary.getExhaustNosTuning();
  scene.pendingSecondaryTuning=secondary.getExhaustNosTuning();
  scene.secondaryApplyButton=new Control();
  scene.refreshSecondaryTuningMode();
  assert.equal(scene.secondaryApplyText.text,'NO PARTS SELECTED');
});
test('transition timeout destroys veil even when fade-out completion is interrupted',()=>{
  const scene=fixture(), veil=new Control(), tweens=[];
  let timeout, activated=0;
  scene.add={rectangle:()=>veil};
  scene.tweens={add:spec=>tweens.push(spec)};
  scene.time={delayedCall:(_,callback)=>{timeout=callback;}};
  scene.runTuningTransition(()=>activated++);
  tweens[0].onComplete();
  assert.equal(activated,1);
  assert.equal(tweens.length,2);
  timeout();
  assert.equal(veil.active,false);
  assert.equal(scene.engineTransitioning,false);
  tweens[1].onComplete();
});
test('recovery restores workshop hotspots, thumbnail visibility and eligibility',()=>{
  const scene=fixture();
  scene.chassisMode=false;
  const display=new Control(), overlay=new Control();
  scene.engineModeObjects=[overlay];
  scene.thumbButtons=[{id:'galant',box:new Control(),label:new Control(),display:[display]}];
  scene.setArkonWorkingAtCar=()=>{};
  let visible=false, categories=0;
  scene.setWorkshopHomeHotspotsVisible=v=>{visible=v;};
  scene.updateGarageNavState=()=>{};
  scene.refreshTuningCategoryAvailability=()=>{categories++;};
  scene.recoverTuningTransition();
  assert.equal(overlay.active,false);
  assert.equal(scene.engineMode,false);
  assert.equal(visible,true);
  assert.equal(display.alpha,1);
  assert.equal(categories,1);
});
