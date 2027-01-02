import { applyStage3Calibration, normaliseStage3Calibration, getStage3CalibrationEligibility } from './stage3Calibration.js?v=20261026-r687';
import { getNosEquipment } from './nosEquipment.js';

export function signature(car) {
  return Boolean(car?.collector && car.tuningLocked);
}

export function channels(car,state) {
  if(!signature(car)) return getStage3CalibrationEligibility(state);
  const enabled = !car.ginzaDemo;
  return {ecuBias:enabled, boostBias:enabled && car.maximumBoost>0, gearBias:enabled && car.gearRatios.length>1};
}

export function bounded(car,input) {
  const tune=normaliseStage3Calibration(input);
  if(signature(car)){
    const allowed=channels(car);
    for(const key of Object.keys(tune)) tune[key]=allowed[key]?Math.sign(tune[key])||0:0;
  }
  return tune;
}

export function currentTune(car,state) {
  // Ignore old donor calibration fields on conversions.
  return bounded(car,signature(car)?state.signatureCalibration||{}:state);
}

// Both inputs are independent copies. Never apply donor levels or tuner bonuses.
export function signatureBuild(car,engine,state) {
  const nos=getNosEquipment(car,state);
  Object.assign(car,{nosPower:nos.powerHp,nosShots:nos.shots,nosShotDurationSeconds:nos.shotDurationSeconds,nosCapacitySeconds:nos.capacitySeconds});
  const calibration=currentTune(car,state), eligibility=channels(car);
  if(!Object.values(calibration).some(Boolean))return {car,engine,calibration,eligibility};
  return applyStage3Calibration(car,engine,{stage3Calibration:calibration},eligibility);
}
