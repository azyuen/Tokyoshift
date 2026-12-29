import test from 'node:test';
import assert from 'node:assert/strict';
import { guestCareerFingerprint, planGuestGalantRecovery, GALANT_RECEIPT } from '../src/state/GuestGalantRecovery.js';

const state = () => ({
  firstName:'Sample', lastName:'Driver', playerCharacterId:'renMizuno',gameMode:'career',devMode:false,
  cash:12345,wins:199,ownedCarIds:['ek9'],carStates:{ek9:{stock:false,tuneLevel:2}},
  carGarageLocations:{ek9:'shinonomeWorkshop'},garageTier:1,workshopLocationId:'shinonomeCanalYard',
  carHistory:[{id:'test-starter-history-id',carId:'ae86',acquiredVia:'starter',status:'SOLD'}],
});
const slot = () => ({manual:state(),session:state(),createdAt:'2026-10-01',updatedAt:'2026-10-02'});
test('only exact fingerprint qualifies; same name with different history does not',()=>{
  const s=slot(), fingerprint=guestCareerFingerprint(s.session);
  assert.equal(planGuestGalantRecovery(s).status,'not-target');
  s.session.carHistory[0].id='another-driver';
  assert.equal(planGuestGalantRecovery(s,123,fingerprint).status,'not-target');
});
test('changes only active state and adds exactly one car; checkpoint unchanged',()=>{
  const s=slot(), fingerprint=guestCareerFingerprint(s.session);
  const p=planGuestGalantRecovery(s,123,fingerprint);
  assert.equal(p.status,'ready');
  assert.equal(p.carId,'galant');
  assert.deepEqual(p.slot.manual,s.manual);
  assert.equal(p.slot.session.carGarageLocations.galant,'shinonomeCanalYard');
  assert.equal(p.slot.session.carHistory.at(-1).id,GALANT_RECEIPT);
  const repaired=structuredClone(p.slot.session);
  repaired.ownedCarIds.pop();delete repaired.carStates.galant;delete repaired.carGarageLocations.galant;repaired.carHistory.pop();
  assert.deepEqual(repaired,s.session);
  assert.equal(planGuestGalantRecovery(p.slot,124,fingerprint).status,'already');
});
test('existing historical instance IDs are not reused; no capacity upgrade',()=>{
  const s=slot(), fingerprint=guestCareerFingerprint(s.session);
  s.manual.carHistory.push({id:'sold',carId:'galant',status:'SOLD'});
  assert.equal(planGuestGalantRecovery(s,123,fingerprint).carId,'galant__copy2');
  s.session.garageTier=0;s.session.ownedCarIds=['ek9','ef','dc2','ae86'];
  assert.equal(planGuestGalantRecovery(s,123,fingerprint).status,'garage-full');
});
