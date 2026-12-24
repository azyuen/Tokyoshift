// The guest namespace is unchanged. A signed-in account has its own atomic
// localStorage envelope. Scope is fixed for the lifetime of this page so an
// old scene or another tab cannot accidentally save into a newly selected UID.
export const ACCOUNT_SELECTION = 'tokyoShiftCloudAccountV1';
const PREFIX = 'tokyoShiftCloudLocalV1:';
export const STORE = 'tokyoShiftProfilesV1';
export const BACKUP = 'tokyoShiftProfilesV1Backup';
export const ACTIVE = 'tokyoShiftActiveProfile';
export const MANUAL = 'tokyoShiftSaveState';
export const SESSION = 'tokyoShiftProfile';
export const STORY = i => `tokyoShiftArkonStorySaveV1:${i}`;
export const MODE = i => `tokyoShiftArkonStorySelectedV1:${i}`;
const keys = [STORE, BACKUP, ACTIVE, MANUAL, SESSION, ...[0,1,2].flatMap(i => [STORY(i), MODE(i)])];
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const parse = value => value == null ? null : JSON.parse(value);
export function selectedAccount(storage = localStorage) {
  try { return storage.getItem(ACCOUNT_SELECTION) || null; } catch { return null; }
}
export const pageAccount = typeof localStorage === 'undefined' ? null : selectedAccount();
export function storageFor(storage, uid) {
  if (!uid) return storage;
  const key = PREFIX + uid;
  const read = () => {
    const raw = storage.getItem(key);
    if (raw === null) return {};
    const data = JSON.parse(raw);
    if (!object(data)) throw new Error('Local account save is unreadable');
    return data;
  };
  const write = data => {
    const raw = JSON.stringify(data);
    storage.setItem(key, raw);
    if (storage.getItem(key) !== raw) throw new Error('Device save could not be verified');
  };
  return {
    getItem(k) { return read()[k] ?? null; },
    setItem(k, value) { const data=read(); data[k]=String(value); write(data); },
    removeItem(k) { const data=read(); delete data[k]; write(data); },
    replace(data) { write(data); },
  };
}
export function saveStorage() { return storageFor(localStorage, pageAccount); }
export function setSelectedAccount(uid, storage = localStorage) {
  if (uid) storage.setItem(ACCOUNT_SELECTION, uid); else storage.removeItem(ACCOUNT_SELECTION);
  if (selectedAccount(storage) !== (uid || null)) throw new Error('Account selection could not be saved');
}
export function validSnapshot(s) {
  if (!object(s) || s.format !== 'TOKYO_SHIFT_CLOUD_SAVE' || s.version !== 1 || !Array.isArray(s.slots) || s.slots.length !== 3) return false;
  return s.slots.every(slot => {
    if (!object(slot) || !['career','arkonStory'].includes(slot.mode)) return false;
    const c=slot.career, story=slot.story;
    const validState = v => object(v) && (typeof v.firstName === 'string' || typeof v.playerCharacterId === 'string') && Array.isArray(v.ownedCarIds) && object(v.carStates);
    if (c !== null && (!object(c) || (!c.manual && !c.session) || (c.manual !== null && !validState(c.manual)) || (c.session !== null && !validState(c.session)))) return false;
    const career=c?.session || c?.manual;
    const isArkon=v => (String(v?.firstName || '')+String(v?.lastName || '')).toLowerCase().replace(/[^a-z0-9]/g,'') === 'arkonden';
    if (story !== null && (!validState(story) || story.gameMode !== 'arkonStory' || !isArkon(story) || !isArkon(career))) return false;
    return slot.mode !== 'arkonStory' || Boolean(story);
  });
}
export function captureSnapshot(storage=localStorage, uid=pageAccount) {
  const s=storageFor(storage,uid);
  let store=parse(s.getItem(STORE));
  // Mirror the game's legacy recovery behavior, without mutating anything.
  if (!store?.slots?.some(Boolean)) {
    const backup=parse(s.getItem(BACKUP));
    if (backup?.slots?.some(Boolean)) store=backup;
    else {
      const manual=parse(s.getItem(MANUAL)), session=parse(s.getItem(SESSION));
      if (manual || session) {
        const slots=[null,null,null];
        const index=Number(parse(s.getItem(ACTIVE))) || 0;
        const stamp=manual?.savedAt || session?.savedAt || '1970-01-01T00:00:00.000Z';
        slots[Math.max(0,Math.min(2,index))]={manual,session:session||manual,createdAt:stamp,updatedAt:stamp};
        store={slots};
      }
    }
  }
  const result={format:'TOKYO_SHIFT_CLOUD_SAVE',version:1,slots:[0,1,2].map(i=>{
    const raw=store?.slots?.[i] || null;
    const career=raw ? (raw.manual || raw.session ? {manual:raw.manual||null,session:raw.session||null,createdAt:raw.createdAt||raw.manual?.savedAt||raw.session?.savedAt||'1970-01-01T00:00:00.000Z',updatedAt:raw.updatedAt||raw.manual?.savedAt||raw.session?.savedAt||'1970-01-01T00:00:00.000Z'} : {manual:raw,session:raw,createdAt:raw.savedAt||'1970-01-01T00:00:00.000Z',updatedAt:raw.savedAt||'1970-01-01T00:00:00.000Z'}) : null;
    const story=parse(s.getItem(STORY(i)));
    return {career,story,mode:story && parse(s.getItem(MODE(i))) === 'arkonStory' ? 'arkonStory':'career'};
  })};
  if (!validSnapshot(result)) throw new Error('Device save is invalid; cloud sync paused to protect progress');
  return result;
}
export const hasProgress = s => s.slots.some(slot=>Boolean(slot.career || slot.story));
export function installSnapshot(snapshot, uid, storage=localStorage) {
  if (!uid || !validSnapshot(snapshot)) throw new Error('Invalid cloud save');
  const target=storageFor(storage, uid);
  const store={version:1,slots:snapshot.slots.map(s=>s.career)};
  const active=store.slots.findIndex(Boolean);
  const index=active < 0 ? 0 : active;
  const data={[STORE]:JSON.stringify(store),[BACKUP]:JSON.stringify(store),[ACTIVE]:JSON.stringify(index)};
  const slot=store.slots[index];
  if(slot?.manual) data[MANUAL]=JSON.stringify(slot.manual);
  if(slot?.session || slot?.manual) data[SESSION]=JSON.stringify(slot.session || slot.manual);
  snapshot.slots.forEach((s,i)=>{
    if(s.story) data[STORY(i)]=JSON.stringify(s.story);
    if(s.story) data[MODE(i)]=JSON.stringify(s.mode);
  });
  target.replace(data); // one verified atomic write, no partial restored slots
}
export function hasAccountCache(uid, storage=localStorage) { return storage.getItem(PREFIX+uid)!==null; }
export function clearEmptyRecovery(storage=saveStorage()) {
  // Called after an intentionally empty primary store has been committed.
  // Do not let the pre-delete backup or legacy mirror resurrect the last slot.
  const store=parse(storage.getItem(STORE));
  if (store?.slots?.every(s=>s===null)) {
    storage.removeItem(BACKUP); storage.removeItem(MANUAL); storage.removeItem(SESSION);
  }
}
