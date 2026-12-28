// Administrator-only, single incident recovery. No browser or public claim path.
// Usage (with authorized Firebase Admin ADC):
// node tools/recover-galant-vr4.mjs UID             # read-only preview
// node tools/recover-galant-vr4.mjs UID SLOT CREATED_AT HEAD_HASH --apply
// SLOT is zero-based; apply only after the owner confirms the preview and all
// devices are synced and closed. Never copy credentials into this repository.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { validSnapshot } from '../src/cloud/CloudLocal.js';
import { chunksFor, chunkId, validateHead, RETAIN } from '../src/cloud/CloudTransport.js';
import { getDefaultFactoryPaintColor } from '../src/data/factoryPaintPalettes.js';
import { getUnlockedWorkshops, inferWorkshopTier, normaliseCarGarageLocations } from '../src/data/workshopProgression.js';

const PROJECT = 'tokyo-shift';
export const RECEIPT = 'galant-vr4-ryosuke-pink-slip-20261229';
const digest = json => createHash('sha256').update(json).digest('hex');
const nameMatches = state => state?.firstName?.trim().toLowerCase() === 'ryosuke'
  && state?.lastName?.trim().toLowerCase() === 'takahashi'
  && !state.devMode && (state.gameMode ?? 'career') === 'career';
const snapshots = career => [career?.manual, career?.session].filter(Boolean);

export function findTarget(snapshot) {
  if (!validSnapshot(snapshot)) throw Error('Invalid cloud snapshot');
  const matches = snapshot.slots.flatMap((slot, index) => {
    const states = snapshots(slot.career);
    if (!states.some(nameMatches)) return [];
    if (slot.mode !== 'career' || slot.story || !states.every(nameMatches)) throw Error('Target identity is inconsistent');
    if (typeof slot.career.createdAt !== 'string' || !Number.isFinite(Date.parse(slot.career.createdAt))) throw Error('Target creation timestamp is missing');
    return [{index, createdAt: slot.career.createdAt}];
  });
  if (matches.length !== 1) throw Error('Expected exactly one existing Ryosuke Takahashi profile');
  return matches[0];
}

export function recover(snapshot, target, acquiredAt) {
  const actual = findTarget(snapshot);
  if (actual.index !== target.index || actual.createdAt !== target.createdAt) throw Error('Target slot identity changed');
  const copy = structuredClone(snapshot);
  const states = snapshots(copy.slots[actual.index].career);
  const reserved = new Set(states.flatMap(state => [
    ...state.ownedCarIds, ...Object.keys(state.carStates),
    ...Object.keys(state.carGarageLocations || {}),
    ...(state.carHistory || []).map(entry => entry.carId),
  ]));
  if ([...reserved].some(id => /^evo3(?:__copy\d+)?$/.test(id))) throw Error('Legacy Galant identifiers require migration first');
  if (states.some(state => (state.carHistory || []).some(entry => entry.id === RECEIPT))) throw Error('Recovery already recorded in save');
  let carId = 'galant', n = 2;
  while (reserved.has(carId)) {
    // The game recognizes copy IDs starting with digits 2–9.
    while (!/^[2-9]/.test(String(n))) n++;
    carId = 'galant__copy' + n++;
  }
  for (const state of states) {
    const ownedCount = state.ownedCarIds.filter(id => !id.startsWith('ginzaDemo_')).length;
    const tier = inferWorkshopTier(ownedCount, state.garageTier);
    if (inferWorkshopTier(ownedCount + 1, state.garageTier) !== tier) throw Error('Recovery would change workshop progression');
    const locations = normaliseCarGarageLocations(state.ownedCarIds, state.carGarageLocations, tier);
    const unlocked = getUnlockedWorkshops(tier);
    const ordered = [...unlocked].sort((a,b) => Number(b.id === state.workshopLocationId) - Number(a.id === state.workshopLocationId));
    const workshop = ordered.find(w => Object.values(locations).filter(id => id === w.id).length < w.capacity);
    if (!workshop) throw Error('No free garage bay; make space before recovery');
    state.ownedCarIds.push(carId);
    state.carStates[carId] = {
      stock: true, paintColor: getDefaultFactoryPaintColor('galant'), nosInstalled: false,
      tuneLevel: 0, tuning: {engine:0,intake:0,ecu:0,turbo:0,intercooler:0,exhaust:0},
      drivetrainTuning: {}, exhaustNosTuning: {}, acquiredVia: 'pinkSlipRecovery',
    };
    state.carGarageLocations = {...state.carGarageLocations, [carId]: workshop.id};
    state.carHistory = [...(state.carHistory || []), {
      id: RECEIPT, carId, acquiredAt, acquiredVia:'pinkSlipRecovery', status:'OWNED',
      departedAt:0, departureReason:null, salePrice:0, convertedTo:null, lastState:null,
    }];
  }
  if (!validSnapshot(copy)) throw Error('Recovery produced an invalid snapshot');
  return {snapshot:copy, carId};
}

export async function runRecovery(db, uid, target = null) {
  if (!uid || uid.includes('/')) throw Error('Explicit Firebase UID required');
  const saves = db.collection('tokyoShiftAccounts').doc(uid).collection('saves');
  const headRef = saves.doc('head');
  // Existing client security rules deny access to this separate global receipt.
  // It survives save imports, checkpoint restores, and the rotating save ring.
  const receiptRef = db.collection('tokyoShiftAdminRecoveryReceipts').doc(RECEIPT);
  return db.runTransaction(async tx => {
    const receipt = await tx.get(receiptRef);
    if (receipt.exists) throw Error('This recovery grant was already applied; no write performed');
    const headDoc = await tx.get(headRef);
    if (!headDoc.exists) throw Error('No existing cloud save for this UID');
    const head = validateHead(headDoc.data());
    const docs = await Promise.all(Array.from({length:head.chunks}, (_,i) => tx.get(saves.doc(chunkId(head.revision,i)))));
    const json = docs.map(doc => {
      const data = doc.data();
      if (!doc.exists || data?.revision !== head.revision || typeof data.payload !== 'string') throw Error('Incomplete cloud save');
      return data.payload;
    }).join('');
    if (digest(json) !== head.hash) throw Error('Cloud save checksum mismatch');
    const old = JSON.parse(json), actual = findTarget(old);
    const preview = {slot:actual.index, createdAt:actual.createdAt, revision:head.revision, headHash:head.hash,
      driver:'Ryosuke Takahashi', ownedCars: (old.slots[actual.index].career.session || old.slots[actual.index].career.manual).ownedCarIds};
    if (!target) return preview;
    if (target.hash !== head.hash) throw Error('Cloud save changed since preview; rerun preview');
    const timestamp = Date.now();
    const {snapshot,carId} = recover(old,target,timestamp);
    const nextJson = JSON.stringify(snapshot), hash = digest(nextJson), parts = chunksFor(nextJson);
    const revision = head.revision + 1;
    const history = [{revision:head.revision,hash:head.hash,chunks:head.chunks,updatedAt:head.updatedAt},...head.history].slice(0,RETAIN);
    const overwritten = head.history.find(entry => entry.revision % 6 === revision % 6);
    parts.forEach((payload,i) => tx.set(saves.doc(chunkId(revision,i)),{revision,payload}));
    if (overwritten) for (let i=parts.length;i<overwritten.chunks;i++) tx.delete(saves.doc(chunkId(revision,i)));
    const updatedAt = new Date(timestamp);
    tx.set(headRef,{schema:1,revision,hash,chunks:parts.length,history,updatedAt});
    tx.create(receiptRef,{uid,slot:actual.index,createdAt:actual.createdAt,carId,revision,hash,appliedAt:updatedAt});
    return {carId,revision,hash};
  });
}

async function main() {
  const [uid,slot,createdAt,hash,flag] = process.argv.slice(2);
  if (!uid || (slot !== undefined && (flag !== '--apply' || !/^[0-2]$/.test(slot) || !/^[a-f0-9]{64}$/.test(hash || '') || !createdAt))) throw Error('Usage: UID [SLOT CREATED_AT HEAD_HASH --apply]');
  const {initializeApp,applicationDefault} = await import('firebase-admin/app');
  const {getFirestore} = await import('firebase-admin/firestore');
  const app=initializeApp({projectId:PROJECT,credential:applicationDefault()});
  const db=getFirestore(app);
  try {
    const result=await runRecovery(db,uid,flag ? {index:Number(slot),createdAt,hash}:null);
    if (flag) {
      const receipt=await db.collection('tokyoShiftAdminRecoveryReceipts').doc(RECEIPT).get();
      const saves=db.collection('tokyoShiftAccounts').doc(uid).collection('saves');
      const headDoc=await saves.doc('head').get();
      const head=validateHead(headDoc.data());
      if (receipt.data()?.uid!==uid || receipt.data()?.hash!==result.hash || head.hash!==result.hash) throw Error('Grant may have committed; inspect receipt before any retry');
      const docs=await Promise.all(Array.from({length:head.chunks},(_,i)=>saves.doc(chunkId(head.revision,i)).get()));
      if (docs.some(doc=>!doc.exists || doc.data().revision!==head.revision)) throw Error('Committed save readback failed');
      const json=docs.map(doc=>doc.data().payload).join('');
      if (digest(json)!==result.hash) throw Error('Committed save checksum mismatch');
      const verified=JSON.parse(json), actual=findTarget(verified);
      if (actual.index!==Number(slot) || actual.createdAt!==createdAt ||
          !snapshots(verified.slots[actual.index].career).every(s=>s.ownedCarIds.includes(result.carId) && s.carHistory.some(e=>e.id===RECEIPT && e.carId===result.carId))) throw Error('Committed car not found in target save');
    }
    console.log(JSON.stringify(result,null,2));
  } finally { await db.terminate(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error=>{console.error(error.message);process.exitCode=1;});
