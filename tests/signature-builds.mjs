import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {cars} from '../src/data/cars.js';
import {engines} from '../src/data/engines.js?v=20261026-r687';
import {buildDynoCar} from '../src/data/dyno.js';
import {getBuiltCar} from '../src/vehicles/VehiclePerformance.js';
import {heroArt} from '../src/ui/HeroArt.js';
import {channels} from '../src/data/signatureCalibration.js';
const heroes=Object.values(cars).filter(c=>c.collector&&!c.ginzaDemo);
assert.equal(heroes.length,29);
for(const c of heroes){
  const art=heroArt(c);
  assert.equal(Object.keys(art.parts).length,c.maximumBoost?14:12);
  for(const item of Object.values(art.parts))if(item.url)assert.ok(existsSync(item.url),item.url);
  const original=JSON.stringify([c,engines[c.engine]]);
  const baseline=getBuiltCar(c.id,{});
  assert.equal(baseline.car.powerKW,c.powerKW);
  assert.deepEqual(baseline.engine.torqueCurve,engines[c.engine].torqueCurve);
  for(const ecuBias of [-1,0,1])for(const boostBias of [-1,0,1])for(const gearBias of [-1,0,1]){
    const state={signatureCalibration:{ecuBias,boostBias,gearBias},stage3Calibration:{ecuBias:2},specialistTuning:['junHeadCamPackage'],tuning:{engine:3}};
    const a=getBuiltCar(c.id,state),b=buildDynoCar(c.id,state);
    assert.deepEqual(a.car,b.car,c.id);
    assert.deepEqual(a.engine,b.engine);
    assert.equal(a.calibration.boostBias,c.maximumBoost?boostBias:0);
    assert.equal(a.car.nosShots,baseline.car.nosShots);
    assert.ok(Number.isFinite(a.car.powerKW));
    if(!ecuBias&&!boostBias&&!gearBias)assert.deepEqual(a,baseline);
    if(gearBias)assert.notEqual(a.car.gearRatios[0],baseline.car.gearRatios[0]);
    if(ecuBias)assert.notDeepEqual(a.engine.torqueCurve,baseline.engine.torqueCurve);
    if(boostBias&&c.maximumBoost)assert.notEqual(a.car.maximumBoost,c.maximumBoost);
  }
  assert.equal(getBuiltCar(c.id,{signatureCalibration:{gearBias:2}}).calibration.gearBias,1);
  assert.equal(JSON.stringify([c,engines[c.engine]]),original);
}
assert.equal(channels(cars.ginzaDemo_cleanR390).ecuBias,false);
assert.equal(getBuiltCar('lbwkS15',{nosEnabled:false}).car.nosShots,0);
console.log('29 sealed builds, 783 calibration inputs verified');
