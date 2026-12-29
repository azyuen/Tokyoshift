// One incident, scoped to the existing guest career's starter-history fingerprint.
// No new player or merely matching display name is eligible. Guest saves are
// client-owned, so this is not server-side authentication or global deduplication.
import { getDefaultFactoryPaintColor } from '../data/factoryPaintPalettes.js?v=20261020-r623';
import { getUnlockedWorkshops, inferWorkshopTier, normaliseCarGarageLocations } from '../data/workshopProgression.js?v=20261024-r675';
import { createOwnedCarInstanceId } from '../data/carOwnership.js?v=20261011-r479';

export const GALANT_RECEIPT = 'galant-vr4-ryosuke-pink-slip-20261229';
export const GALANT_DEVICE_RECEIPT = 'tokyoShiftGuestRecovery:' + GALANT_RECEIPT;
const TARGET = 'a5b65d9854099e54';
const hash = (value, seed) => {
  let h = seed;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
};
export function guestCareerFingerprint(state) {
  const starter = state?.carHistory?.find?.(entry => entry?.acquiredVia === 'starter' && entry.id);
  if (!starter) return null;
  const key = [
    String(state.firstName || '').trim().toLowerCase(),
    String(state.lastName || '').trim().toLowerCase(),
    String(state.playerCharacterId || ''), starter.id,
  ].join('|');
  return hash(key, 2166136261) + hash(key, 0x9e3779b9);
}
const eligible = (state, fingerprint) => state && state.gameMode === 'career' && !state.devMode &&
  guestCareerFingerprint(state) === fingerprint &&
  Array.isArray(state.ownedCarIds) && state.carStates && Array.isArray(state.carHistory);
export const hasGalantRecovery = state => Boolean(state?.carHistory?.some?.(entry => entry.id === GALANT_RECEIPT));

export function planGuestGalantRecovery(slot, now = Date.now(), fingerprint = TARGET) {
  const active = slot?.session || slot?.manual;
  if (!eligible(active, fingerprint)) return { status: 'not-target' };
  if (hasGalantRecovery(slot.session) || hasGalantRecovery(slot.manual)) return {status:'already'};
  const states = [slot.session ? 'session' : 'manual'];
  // Preserve a separate manual checkpoint byte-for-byte. Its history still
  // reserves instance IDs so an eventual restore cannot recycle one.
  const reserved = [...new Set(['manual','session'].filter(k=>eligible(slot[k],fingerprint)).flatMap(k => {
    const s=slot[k];
    return [...s.ownedCarIds,...Object.keys(s.carStates),...Object.keys(s.carGarageLocations || {}),...s.carHistory.map(e=>e.carId)];
  }))];
  if (reserved.some(id => /^evo3(?:__copy\d+)?$/.test(id))) return {status:'legacy'};
  const carId = createOwnedCarInstanceId(active.ownedCarIds, 'galant', reserved);
  // Existing instance parsing excludes copy IDs beginning in 1, so stop
  // rather than creating a non-renderable car when all small IDs are occupied.
  if (!carId || (carId !== 'galant' && !/^galant__copy[2-9][0-9]*$/.test(carId))) return {status:'unavailable'};
  const next = {...slot};
  for (const k of states) {
    const s=slot[k];
    const count=s.ownedCarIds.filter(id=>!String(id).startsWith('ginzaDemo_')).length;
    const tier=inferWorkshopTier(count,s.garageTier);
    if (inferWorkshopTier(count+1,s.garageTier)!==tier) return {status:'garage-full'};
    const locations=normaliseCarGarageLocations(s.ownedCarIds,s.carGarageLocations,tier);
    const garages=getUnlockedWorkshops(tier).slice().sort((a,b)=>Number(b.id===s.workshopLocationId)-Number(a.id===s.workshopLocationId));
    const garage=garages.find(g=>Object.values(locations).filter(id=>id===g.id).length<g.capacity);
    if (!garage) return {status:'garage-full'};
    next[k]={...s,
      ownedCarIds:[...s.ownedCarIds,carId],
      carStates:{...s.carStates,[carId]:{
        stock:true,paintColor:getDefaultFactoryPaintColor('galant'),nosInstalled:false,tuneLevel:0,
        tuning:{engine:0,intake:0,ecu:0,turbo:0,intercooler:0,exhaust:0},
        drivetrainTuning:{},exhaustNosTuning:{},acquiredVia:'pinkSlipRecovery',
      }},
      carGarageLocations:{...s.carGarageLocations,[carId]:garage.id},
      carHistory:[...s.carHistory,{id:GALANT_RECEIPT,carId,acquiredAt:now,acquiredVia:'pinkSlipRecovery',status:'OWNED',
        departedAt:0,departureReason:null,salePrice:0,convertedTo:null,lastState:null}],
    };
  }
  return {status:'ready',slot:next,carId};
}
