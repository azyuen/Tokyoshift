// The current snapshot and five previous revisions share six rotating groups.
// Chunking keeps every document comfortably below Firestore's 1 MiB limit.
export const CHUNK_CHARS = 180000;
export const MAX_CHUNKS = 30;
export const RETAIN = 5;
export function chunksFor(json) {
  if (new TextEncoder().encode(json).length>5*1024*1024) throw new Error('Save exceeds cloud size limit — device save retained');
  const chunks=[];
  for(let i=0;i<json.length;) {
    let end=Math.min(json.length,i+CHUNK_CHARS);
    // Do not split a Unicode surrogate pair between Firestore strings.
    if(end<json.length && /[\uD800-\uDBFF]/.test(json[end-1])) end--;
    chunks.push(json.slice(i,end)); i=end;
  }
  if (!chunks.length || chunks.length>MAX_CHUNKS) throw new Error('Save exceeds cloud size limit — device save retained');
  return chunks;
}
export async function hashText(text) {
  const bytes=new TextEncoder().encode(text);
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
const infoValid = m => Number.isSafeInteger(m?.revision) && m.revision>0 && /^[a-f0-9]{64}$/.test(m.hash) && Number.isInteger(m.chunks) && m.chunks>0 && m.chunks<=MAX_CHUNKS;
export function validateHead(data) {
  if(!infoValid(data)||data.schema!==1||!Array.isArray(data.history)||data.history.length>RETAIN||!data.history.every(infoValid)) throw new Error('Cloud save metadata is invalid; no progress overwritten');
  if(data.history.some((m,i)=>m.revision!==data.revision-i-1)) throw new Error('Cloud recovery history is invalid');
  return data;
}
export function chunkId(revision,i) {return `save-${revision%6}-${i}`;}
export function makeTransport(db, sdk, uid) {
  const ref=id=>sdk.doc(db,'tokyoShiftAccounts',uid,'saves',id);
  const headRef=ref('head');
  const fromSnap=s=>s.exists()?validateHead(s.data()):null;
  return {
    async head(){return fromSnap(await sdk.getDocFromServer(headRef));},
    async read(revision=null){
      const out=await sdk.runTransaction(db,async tx=>{
        const head=fromSnap(await tx.get(headRef));
        if(!head) return null;
        const info=revision===null||revision===head.revision?head:head.history.find(m=>m.revision===revision);
        if(!info) throw new Error('That recovery checkpoint is no longer available');
        const docs=await Promise.all(Array.from({length:info.chunks},(_,i)=>tx.get(ref(chunkId(info.revision,i)))));
        const json=docs.map(d=>{const v=d.data();if(!d.exists()||v.revision!==info.revision||typeof v.payload!=='string') throw new Error('Cloud save is incomplete'); return v.payload;}).join('');
        return {head,info,json};
      });
      if(out && await hashText(out.json)!==out.info.hash) throw new Error('Cloud save integrity check failed');
      return out;
    },
    async write(json,hash,expected){
      const parts=chunksFor(json);
      return sdk.runTransaction(db,async tx=>{
        const current=fromSnap(await tx.get(headRef));
        if(current?.hash===hash) return current;
        if((current?.revision||0)!==expected) {const e=new Error('Cloud progress changed on another device');e.code='sync/conflict';throw e;}
        const revision=expected+1;
        const history=current?[{revision:current.revision,hash:current.hash,chunks:current.chunks,updatedAt:current.updatedAt},...current.history].slice(0,RETAIN):[];
        const old=current?.history.find(x=>x.revision%6===revision%6);
        parts.forEach((payload,i)=>tx.set(ref(chunkId(revision,i)),{revision,payload}));
        if(old) for(let i=parts.length;i<old.chunks;i++) tx.delete(ref(chunkId(revision,i)));
        tx.set(headRef,{schema:1,revision,hash,chunks:parts.length,history,updatedAt:sdk.serverTimestamp()});
        return {schema:1,revision,hash,chunks:parts.length,history,updatedAt:null};
      });
    },
  };
}
