import test from 'node:test';
import assert from 'node:assert/strict';
import { carOrder } from '../src/data/cars.js';
import { getBuiltCar } from '../src/vehicles/VehiclePerformance.js';
import Vehicle from '../src/vehicles/Vehicle.js';
import DragRacingAI from '../src/ai/DragRacingAI.js';
import { getEncounterAi } from '../src/data/encounterProfiles.js';
import { random } from './ai-driving.mjs';

test('Kids automatic driver completes all ordinary cars, no movement before green, NOS works',()=>{
  for(const id of carOrder){
    const built=getBuiltCar(id,{nosInstalled:true,exhaustNosTuning:{nosKit:3,nitrousShot:3},nosEnabled:true});
    const player=new Vehicle(built.car,built.engine);
    const auto=new DragRacingAI(player,getEncounterAi(5),{rating:5,playerDifficulty:'HARD',streetCareer:true,raceDistanceM:402.336,random:random(42)});
    const dt=1/60;
    let heldClock=0, shifted=false, nos=false, released=false;
    for(let frame=0;frame<60*50;frame++){
      const green=frame>=300, hold=frame<600||frame>=660;
      if(green&&hold)heldClock+=dt;
      const prev=player.transmission.currentGear;
      const command=auto.update(dt,heldClock,green?0:null);
      const t=player.update(dt,{...command,throttle:hold?command.throttle:0,
        clutch:green&&hold?command.clutch:1,
        nos:green&&hold&&frame>=420&&frame<530&&player.engine.rpm>1800&&prev>0});
      if(!green)assert.equal(t.positionM,0,id);
      if(!hold){assert.equal(t.throttle,0,id);released=true;}
      shifted ||= t.gear>1; nos ||= t.nosActive;
      if(t.positionM>=402.336)break;
    }
    assert(player.positionM>=402.336,id+' did not finish');
    assert(shifted,id+' never shifted');
    assert(nos,id+' NOS failed');
    assert(released,id+' no release tested');
  }
});
