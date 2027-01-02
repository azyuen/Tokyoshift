import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cars} from '../src/data/cars.js';
import {openDiagnostics} from '../src/ui/Diagnostics.js';
import {calibrationState} from '../src/data/signatureCalibration.js';
import {buildDynoCar} from '../src/data/dyno.js';
import {getBuiltCar} from '../src/vehicles/VehiclePerformance.js';

const click = (svg,act)=>svg.onclick({target:{closest:()=>({dataset:{act}})}});
function fixture(id,state,enabled=true,apply=()=>{},paddock=true){
  const root={addEventListener(){}},svg={},shadow={querySelector:k=>k==='svg'?svg:root};
  let shutdown,restored=0,removed=0,confirms=0;
  const host={style:{},attachShadow:()=>shadow,remove:()=>removed++};
  globalThis.document={createElement:()=>host,getElementById:()=>({appendChild(){}})};
  globalThis.window={matchMedia:()=>({matches:true}),confirm:()=>{confirms++;return true}};
  const scene={events:{once:(e,cb)=>{shutdown=cb},off(){}},facilityTier:3,dynoUiMode:'stage3Tuning',
    exitCalibration(){},saveStage3Tuning(){}};
  openDiagnostics(scene,id,state,()=>restored++,enabled,paddock?{apply,lockReason:'Stage III facility required'}:null);
  return {svg,scene,root,close:()=>shutdown(),get restored(){return restored},get removed(){return removed},get confirms(){return confirms}};
}
const oldSetInterval=globalThis.setInterval;
globalThis.setInterval=()=>0;
test.after(()=>{globalThis.setInterval=oldSetInterval;delete globalThis.document;delete globalThis.window;});
const full={tuning:{ecu:3,turbo:3},drivetrainTuning:{gearbox:3},dyno:{officialReading:{powerKW:300},history:[{powerKW:300}]},nosEnabled:true};
test('paddock hero opens shared artwork, only saves on Apply, and clamps hero maps',()=>{
  const state={...full,stage3Calibration:{ecuBias:2}};
  let result,calls=0;
  const f=fixture('minesR34',state,true,request=>{calls++;result=calibrationState(cars.minesR34,state,request)});
  assert.match(f.root.innerHTML,/BACK TO PADDOCK/);
  assert.match(f.root.innerHTML,/SIGNATURE \/ SEALED/);
  assert.match(f.root.innerHTML,/assets\/Tuning\/Hero\//);
  assert.doesNotMatch(f.root.innerHTML,/data-act="test"|data-act="saved"/);
  click(f.svg,'set03');
  assert.equal(calls,0);
  assert.equal(f.scene.stage3PendingTune,undefined);
  assert.match(f.root.innerHTML,/PENDING/);
  click(f.svg,'apply');
  assert.equal(calls,1);assert.equal(f.restored,1);assert.equal(f.removed,1);
  assert.equal(result.next.ecuBias,1);assert.equal(result.state.dyno.officialReading,null);
  assert.deepEqual(result.state.dyno.history,state.dyno.history);
  assert.deepEqual(result.state.stage3Calibration,state.stage3Calibration);
  assert.equal(result.state.nosEnabled,true);
  const dyno=buildDynoCar('minesR34',result.state),race=getBuiltCar('minesR34',result.state);
  assert.deepEqual(dyno.car,race.car);assert.deepEqual(dyno.engine,race.engine);
});
test('read-only Paddock, preview cancel and failed save cannot change car',()=>{
  let calls=0;
  const a=fixture('minesR34',{},false,()=>calls++);
  assert.match(a.root.innerHTML,/READ ONLY/);assert.doesNotMatch(a.root.innerHTML,/data-act="set/);
  click(a.svg,'set03');click(a.svg,'apply');assert.equal(calls,0);click(a.svg,'back');assert.equal(a.restored,1);
  const b=fixture('minesR34',{},true,()=>calls++);
  click(b.svg,'set03');click(b.svg,'back');assert.equal(b.confirms,1);assert.equal(calls,0);assert.equal(b.restored,1);
  let attempts=0;
  const c=fixture('minesR34',{},true,()=>{if(++attempts===1)throw Error('storage')});
  click(c.svg,'set03');click(c.svg,'apply');
  assert.match(c.root.innerHTML,/SAVE FAILED/);assert.equal(c.removed,0);
  click(c.svg,'apply');assert.equal(c.removed,1);assert.equal(attempts,2);
});
test('ordinary calibration, locked hardware and hero restore keep original mechanics',()=>{
  const id=Object.keys(cars).find(id=>!cars[id].collector&&cars[id].maximumBoost>0);
  const r=calibrationState(cars[id],full,{ecuBias:2,boostBias:-2,gearBias:1});
  assert.deepEqual(r.next,{ecuBias:2,boostBias:-2,gearBias:1});
  assert.deepEqual(r.state.tuning,full.tuning);
  assert.equal(r.state.dyno.officialReading,null);
  assert.deepEqual(calibrationState(cars[id],{},r.next).next,{ecuBias:0,boostBias:0,gearBias:0});
  const na=Object.values(cars).find(c=>c.collector&&!c.ginzaDemo&&!c.maximumBoost);
  assert.equal(calibrationState(na,{},r.next).next.boostBias,0);
  let restored;
  const f=fixture('minesR34',{signatureCalibration:{ecuBias:1,boostBias:1,gearBias:1}},true,request=>restored=request);
  click(f.svg,'reset');click(f.svg,'apply');assert.deepEqual(restored,{ecuBias:0,boostBias:0,gearBias:0});
});
test('Warehouse still offers its own tests and saved runs',()=>{
  const f=fixture('minesR34',{},true,()=>{},false);
  assert.match(f.root.innerHTML,/BACK TO DYNO/);assert.match(f.root.innerHTML,/data-act="test"/);
  assert.match(f.root.innerHTML,/data-act="saved"/);f.close();assert.equal(f.restored,1);
});
test('both paddocks use Championship marker and shared modal with original car state',()=>{
  const screens=readFileSync(new URL('../src/ui/TokyoChampionshipScreens.js',import.meta.url),'utf8');
  const garage=readFileSync(new URL('../src/scenes/GarageScene.js',import.meta.url),'utf8');
  assert.match(screens,/openPaddock\(s,fresh,'CREW'/);
  assert.match(screens,/openPaddock\(s,state,'DRIVER'/);
  assert.match(screens,/proChampionshipReturn:\{id:state.id,stage:state.stage\}/);
  assert.match(garage,/active.id===marker.id && active.stage===marker.stage/);
  assert.match(garage,/this.getCurrentWorkshopCars\(\).includes\(carId\)/);
  assert.match(garage,/dynoFacilityTier'\)\|\|0\)<3/);
  assert.match(garage,/openDiagnostics\(this,carId,state,restore,access.calibrate/);
  assert.match(garage,/saveProTransaction\(this.registry,\{carStates:\{\.\.\.states,\[carId\]:result.state\}\}\)/);
});
