/* MATERIAL-GRAPH-02: Cross-room Non-Destructive Material Graph Store.
 * Cold until first use; lives in the main bundle so Wave Editor (Room II), Multitrack (Room V),
 * and Material Track / Live Room (Room I) share one authoritative owner for:
 *   1. Automatic per-clip Spectral Layer drafts (`clips`)
 *   2. Cross-room Material Graph Links (`links`: materialId -> original sourceBlob + non-destructive recipeJson)
 *   3. Built-in reusable Material Recipe Library (`recipes`)
 * Pure logic with pluggable storage adapter (IndexedDB in browser, memory adapter in Node unit tests). */
(function(root){'use strict';

const DB_NAME='xensonar-material-graph-v1';
const DB_VERSION=1;
const STORES=Object.freeze(['clips','links','recipes']);
const INDEX_KEY='xensonar:material-store-index:v1';
const MAX_CLIPS=24;
const MAX_LINKS=32;
const MAX_RECIPES=48;

function fnv1a32(str){
 let h=0x811c9dc5;
 const s=String(str||'');
 for(let i=0;i<s.length;i++){
  h^=s.charCodeAt(i);
  h=Math.imul(h,0x01000193)>>>0;
 }
 return h.toString(36);
}

/** Fast deterministic audio signature from 32 evenly spaced samples across ch0 (zero allocation). */
function quickAudioFingerprint(channels){
 const ch=Array.isArray(channels)?channels[0]:null;
 if(!ch||!ch.length)return 'empty';
 const n=ch.length;
 let h=0x811c9dc5;
 const step=Math.max(1,Math.floor(n/32));
 for(let i=0;i<n;i+=step){
  const q=Math.round((Number(ch[i])||0)*10000);
  h^=(q&0xffff);
  h=Math.imul(h,0x01000193)>>>0;
 }
 return h.toString(36);
}

/** Existing draft lookup only. Sampled identity cannot authorize restoration. */
function legacyClipKey({sourceAssetId='',docName='',sampleRate=48000,frames=0,C=1,channels=null}={}){
 const sr=Math.round(Number(sampleRate)||48000);
 const fr=Math.max(0,Math.round(Number(frames)||0));
 const ch=Math.max(1,Math.round(Number(C)||1));
 const audioFp=channels?quickAudioFingerprint(channels):'noaudio';
 if(sourceAssetId){
  return `asset:${String(sourceAssetId).slice(0,96)}|${sr}|${fr}|${ch}|${audioFp}`;
 }
 const cleanName=String(docName||'clip').trim().toLowerCase().slice(0,96);
 return `clip:${fnv1a32(cleanName)}|${sr}|${fr}|${ch}|${audioFp}`;
}

const CLIP_KEY_VERSION='clip:v2:';
const pcmDigests=new WeakMap();
const PCM_CHUNK_BYTES=1024*1024;
const littleEndian=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;

async function sha256(bytes){
 const subtle=root.crypto?.subtle;
 if(!subtle)throw new Error('Secure audio fingerprint unavailable.');
 const hash=await subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
}

function channelDigest(channel){
 let task=pcmDigests.get(channel);
 if(task)return task;
 // Wave Editor owns immutable PCM arrays. Cache per channel so selection and
 // viewport moves, or edits to just the other channel, do not hash PCM again.
 task=(async()=>{
  const bytes=new Uint8Array(channel.buffer,channel.byteOffset,channel.byteLength);
  const chunks=[];
  for(let offset=0;offset<bytes.length;offset+=PCM_CHUNK_BYTES){
   let part=bytes.subarray(offset,offset+PCM_CHUNK_BYTES);
   if(!littleEndian){
    part=part.slice();
    for(let i=0;i<part.length;i+=4){
     [part[i],part[i+3]]=[part[i+3],part[i]];
     [part[i+1],part[i+2]]=[part[i+2],part[i+1]];
    }
   }
   chunks.push(await sha256(part));
  }
  return [channel.length,chunks];
 })();
 pcmDigests.set(channel,task);
 task.catch(()=>{if(pcmDigests.get(channel)===task)pcmDigests.delete(channel)});
 return task;
}

async function computeClipKey({scope=null,sourceAssetId='',docName='Audio',sampleRate,frames,channels}={}){
 if(!Number.isInteger(sampleRate)||sampleRate<=0||!Number.isInteger(frames)||frames<=0||
    !Array.isArray(channels)||channels.length<1||channels.some(ch=>!(ch instanceof Float32Array)||ch.length!==frames))return '';
 if(!root.crypto?.subtle)return '';
 const clipScope=scope??
  (sourceAssetId?['asset',String(sourceAssetId)]:['file',String(docName).trim()]);
 const channelHashes=[];
 for(const channel of channels)channelHashes.push(await channelDigest(channel));
 return CLIP_KEY_VERSION+await sha256(new TextEncoder().encode(JSON.stringify([clipScope,sampleRate,frames,channelHashes])));
}

function isVerifiedDraftKey(key){return typeof key==='string'&&/^clip:v2:[0-9a-f]{64}$/.test(key)}

function uid(prefix='rec'){
 return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;
}

function countFxStagesInRecipeObj(parsed){
 if(!parsed||typeof parsed!=='object')return 0;
 if(Array.isArray(parsed.fxChain))return parsed.fxChain.length;
 if(parsed.fxChain&&typeof parsed.fxChain==='object'&&Array.isArray(parsed.fxChain.stages))return parsed.fxChain.stages.length;
 return 0;
}

/** Pure in-memory storage adapter (used in Node unit tests and as fallback when IndexedDB is unavailable). */
function createMemoryAdapter(){
 const buckets={clips:new Map(),links:new Map(),recipes:new Map()};
 return {
  async get(store,key){return buckets[store]?.get(key)??null},
  async put(store,key,val){buckets[store]?.set(key,val);return val},
  async del(store,key){buckets[store]?.delete(key);return true},
  async getAll(store){return Array.from(buckets[store]?.values()||[])},
  async clear(store){buckets[store]?.clear();return true},
 };
}

/** Browser IndexedDB adapter using XenSonar's canonical __XenIDB helper when available. */
function createIdbAdapter(){
 let openTask=null;
 function openDb(){
  if(openTask)return openTask;
  const openFn=()=>{
   const attachClose=d=>{
    if(d&&typeof d==='object'){
     const prevClose=d.onclose;
     d.onclose=ev=>{openTask=null;try{prevClose?.call(d,ev)}catch{}};
    }
    return d;
   };
   if(root&&root.__XenIDB&&typeof root.__XenIDB.open==='function'){
    return root.__XenIDB.open(DB_NAME,DB_VERSION,{
     onUpgrade:d=>{
      for(const name of STORES){
       if(!d.objectStoreNames.contains(name))d.createObjectStore(name);
      }
     },
     onVersionChange:()=>{openTask=null},
     unavailableMessage:'IndexedDB unavailable',
     openErrorMessage:'Cannot open Material Graph storage',
    }).then(attachClose);
   }
   return new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined'){reject(new Error('IndexedDB unavailable'));return}
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>{
     const d=req.result;
     for(const name of STORES){
      if(!d.objectStoreNames.contains(name))d.createObjectStore(name);
     }
    };
    req.onsuccess=()=>{
     const d=req.result;
     d.onversionchange=()=>{try{d.close()}catch{}openTask=null};
     resolve(attachClose(d));
    };
    req.onerror=()=>reject(req.error||new Error('Cannot open Material Graph storage'));
   });
  };
  openTask=Promise.resolve().then(openFn).catch(err=>{openTask=null;throw err});
  return openTask;
 }
 async function tx(store,mode,fn){
  const runOnce=async()=>{
   const d=await openDb();
   return new Promise((resolve,reject)=>{
    const t=d.transaction(store,mode);
    const s=t.objectStore(store);
    let out;
    try{fn(s,v=>{out=v})}catch(err){try{t.abort()}catch{}reject(err);return}
    t.oncomplete=()=>resolve(out);
    t.onerror=()=>reject(t.error||new Error('Material Graph storage transaction failed'));
    t.onabort=()=>reject(t.error||new Error('Material Graph storage transaction aborted'));
   });
  };
  try{
   return await runOnce();
  }catch(err){
   const name=String(err?.name||'');
   if(name==='InvalidStateError'||name==='TransactionInactiveError'||/closing|closed/i.test(String(err?.message||''))){
    openTask=null;
    return await runOnce();
   }
   throw err;
  }
 }
 return {
  get:(store,key)=>tx(store,'readonly',(s,out)=>{const q=s.get(key);q.onsuccess=()=>out(q.result??null)}),
  put:(store,key,val)=>tx(store,'readwrite',(s,out)=>{s.put(val,key);out(val)}),
  del:(store,key)=>tx(store,'readwrite',(s,out)=>{s.delete(key);out(true)}),
  getAll:(store)=>tx(store,'readonly',(s,out)=>{const q=s.getAll();q.onsuccess=()=>out(Array.isArray(q.result)?q.result:[])}),
  clear:(store)=>tx(store,'readwrite',(s,out)=>{s.clear();out(true)}),
  reset:()=>{openTask=null},
 };
}

function readLocalIndex(ls){
 if(!ls)return {clips:{},links:{},recipes:{}};
 try{
  const raw=ls.getItem(INDEX_KEY);
  if(!raw)return {clips:{},links:{},recipes:{}};
  const parsed=JSON.parse(raw);
  return {
   clips:(parsed&&typeof parsed.clips==='object'&&parsed.clips)||{},
   links:(parsed&&typeof parsed.links==='object'&&parsed.links)||{},
   recipes:(parsed&&typeof parsed.recipes==='object'&&parsed.recipes)||{},
  };
 }catch(_){
  return {clips:{},links:{},recipes:{}};
 }
}

function writeLocalIndex(ls,idx){
 if(!ls)return;
 try{ls.setItem(INDEX_KEY,JSON.stringify(idx))}catch(_){}
}

function createStore(options={}){
 const memFallback=createMemoryAdapter();
 let adapter=options.adapter||null;
 const useIdb=!adapter&&typeof indexedDB!=='undefined';
 if(!adapter)adapter=useIdb?createIdbAdapter():memFallback;
 const ls=options.localStorage!==undefined?options.localStorage:(root&&root.localStorage)||null;
 const index=readLocalIndex(ls);
 const listeners=new Set();
 const clipOpChains=new Map();

 function serializeClipOp(clipKey,fn){
  const k=String(clipKey);
  const prev=clipOpChains.get(k)||Promise.resolve();
  const next=prev.catch(()=>{}).then(fn);
  const cleanup=()=>{if(clipOpChains.get(k)===next)clipOpChains.delete(k)};
  next.then(cleanup,cleanup);
  clipOpChains.set(k,next);
  return next;
 }

 function persistIndex(){
  writeLocalIndex(ls,index);
 }

 function emit(kind,key){
  for(const fn of listeners){
   try{fn({kind,key})}catch(_){}
  }
  try{
   if(root&&typeof root.dispatchEvent==='function'&&typeof CustomEvent==='function'){
    root.dispatchEvent(new CustomEvent('xensonar:material-store-changed',{detail:{kind,key}}));
   }
  }catch(_){}
 }

 async function safeOp(opName,store,key,val){
  try{
   return await adapter[opName](store,key,val);
  }catch(err){
   const name=String(err?.name||'');
   const msg=String(err?.message||'');
   const isPermanentUnavail=/IndexedDB unavailable|SecurityError/i.test(name+' '+msg);
   if(isPermanentUnavail&&adapter!==memFallback){
    adapter=memFallback;
    return await memFallback[opName](store,key,val);
   }
   // For transient/QuotaExceeded errors, do NOT permanently brick IDB into RAM-only mode.
   if(opName==='put'){
    return false;
   }
   if(opName==='getAll')return null;
   return null;
  }
 }

 async function enforceLimit(store,bucketObj,maxCount,keyField,include=null){
  const entries=Object.entries(bucketObj).filter(([key])=>!include||include(key));
  if(entries.length<=maxCount)return;
  entries.sort((a,b)=>(Number(a[1]?.updatedAt)||0)-(Number(b[1]?.updatedAt)||0));
  const dropCount=entries.length-maxCount;
  for(let i=0;i<dropCount;i++){
   const k=entries[i][0];
   delete bucketObj[k];
   await safeOp('del',store,k);
  }
  if(keyField)persistIndex();
 }

 // 1. Automatic Per-Clip Draft Persistence (serialized per clipKey so late saves cannot resurrect a deleted draft)
 function saveClipDraft(entry){
  if(!entry||!entry.clipKey||typeof entry.recipeJson!=='string')return Promise.resolve(null);
  const clipKey=String(entry.clipKey);
  return serializeClipOp(clipKey,async()=>{
   const now=Date.now();
   const fxCount=Math.max(0,Math.round(Number(entry.fxCount)||0));
   const record={
    clipKey,
    docName:String(entry.docName||'Audio'),
    sampleRate:Math.round(Number(entry.sampleRate)||48000),
    frames:Math.max(0,Math.round(Number(entry.frames)||0)),
    C:Math.max(1,Math.round(Number(entry.C)||1)),
    layerCount:Math.max(0,Math.round(Number(entry.layerCount)||0)),
    activeLayerCount:Math.max(0,Math.round(Number(entry.activeLayerCount)||0)),
    fxCount,
    updatedAt:Number(entry.updatedAt)||now,
    recipeJson:entry.recipeJson,
   };
   const saved=await safeOp('put','clips',record.clipKey,record);
   if(saved===false)return null;
   index.clips[record.clipKey]={
    clipKey:record.clipKey,
    docName:record.docName,
    layerCount:record.layerCount,
    activeLayerCount:record.activeLayerCount,
    fxCount:record.fxCount,
    updatedAt:record.updatedAt,
   };
   const verified=isVerifiedDraftKey(record.clipKey);
   await enforceLimit('clips',index.clips,MAX_CLIPS,'clipKey',key=>isVerifiedDraftKey(key)===verified);
   persistIndex();
   emit('clip',record.clipKey);
   return record;
  });
 }

 async function loadClipDraft(clipKey){
  if(!clipKey)return null;
  const k=String(clipKey);
  const pending=clipOpChains.get(k);
  if(pending)await pending.catch(()=>{});
  const rec=await safeOp('get','clips',k);
  if(!rec&&index.clips[k]){
   delete index.clips[k];
   persistIndex();
  }
  return rec||null;
 }

 async function loadVerifiedClipDraft(clipKey){
  return isVerifiedDraftKey(clipKey)?loadClipDraft(clipKey):null;
 }

 function deleteClipDraft(clipKey){
  if(!clipKey)return Promise.resolve(false);
  const k=String(clipKey);
  return serializeClipOp(k,async()=>{
   await safeOp('del','clips',k);
   if(index.clips[k]){
    delete index.clips[k];
    persistIndex();
   }
   emit('clip',k);
   return true;
  });
 }

 function hasClipDraftSync(clipKey){
  return !!(clipKey&&index.clips[clipKey]);
 }

 // 2. Cross-Room Non-Destructive Material Links (materialId -> original sourceBlob + recipeJson)
 async function saveMaterialLink(link){
  if(!link||!link.materialId||typeof link.recipeJson!=='string')return null;
  const now=Date.now();
  const materialId=String(link.materialId);
  let fxCount=Math.max(0,Math.round(Number(link.fxCount)||0));
  if(!fxCount&&link.fxCount===undefined){
   try{fxCount=countFxStagesInRecipeObj(JSON.parse(link.recipeJson))}catch(_){}
  }
  const record={
   materialId,
   name:String(link.name||'Material'),
   layerCount:Math.max(0,Math.round(Number(link.layerCount)||0)),
   activeLayerCount:Math.max(0,Math.round(Number(link.activeLayerCount)||0)),
   fxCount,
   sampleRate:Math.round(Number(link.sampleRate)||48000),
   frames:Math.max(0,Math.round(Number(link.frames)||0)),
   C:Math.max(1,Math.round(Number(link.C)||1)),
   createdAt:Number(link.createdAt)||now,
   updatedAt:Number(link.updatedAt)||now,
   recipeJson:link.recipeJson,
   sourceBlob:link.sourceBlob||null,
  };
  await safeOp('put','links',materialId,record);
  index.links[materialId]={
   materialId,
   name:record.name,
   layerCount:record.layerCount,
   activeLayerCount:record.activeLayerCount,
   fxCount:record.fxCount,
   hasSourceBlob:!!record.sourceBlob,
   updatedAt:record.updatedAt,
  };
  await enforceLimit('links',index.links,MAX_LINKS,'materialId');
  persistIndex();
  emit('link',materialId);
  return record;
 }

 async function loadMaterialLink(materialId){
  if(!materialId)return null;
  const rec=await safeOp('get','links',String(materialId));
  if(!rec&&index.links[materialId]){
   delete index.links[materialId];
   persistIndex();
  }
  return rec||null;
 }

 async function deleteMaterialLink(materialId){
  if(!materialId)return false;
  await safeOp('del','links',String(materialId));
  if(index.links[materialId]){
   delete index.links[materialId];
   persistIndex();
  }
  emit('link',String(materialId));
  return true;
 }

 function getLinkMetaSync(materialId){
  return (materialId&&index.links[String(materialId)])||null;
 }

 function listLinkMetasSync(){
  return Object.values(index.links).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 }

 // 3. Built-In Material Recipe Library
 async function saveRecipe({id=null,name='',recipeJson='',layerCount=0,fxCount=0,summary=''}={}){
  if(typeof recipeJson!=='string'||!recipeJson.length)throw new Error('Material Recipe JSON is empty');
  const now=Date.now();
  const cleanName=String(name||'').trim().slice(0,72)||'Material Recipe';
  const recId=id?String(id):uid('rec');
  let parsedLayers=Math.max(0,Math.round(Number(layerCount)||0));
  let parsedFx=Math.max(0,Math.round(Number(fxCount)||0));
  if(!parsedLayers||!parsedFx){
   try{
    const p=JSON.parse(recipeJson);
    if(!parsedLayers)parsedLayers=Array.isArray(p?.layers?.items)?p.layers.items.length:0;
    if(!parsedFx)parsedFx=countFxStagesInRecipeObj(p);
   }catch(_){}
  }
  const existingMeta=index.recipes[recId];
  const record={
   id:recId,
   name:cleanName,
   layerCount:parsedLayers,
   fxCount:parsedFx,
   summary:String(summary||'').slice(0,120),
   createdAt:existingMeta?.createdAt||now,
   updatedAt:now,
   recipeJson,
  };
  await safeOp('put','recipes',recId,record);
  index.recipes[recId]={
   id:recId,
   name:record.name,
   layerCount:record.layerCount,
   fxCount:record.fxCount,
   summary:record.summary,
   createdAt:record.createdAt,
   updatedAt:record.updatedAt,
  };
  await enforceLimit('recipes',index.recipes,MAX_RECIPES,'id');
  persistIndex();
  emit('recipe',recId);
  return record;
 }

 async function loadRecipe(id){
  if(!id)return null;
  const rec=await safeOp('get','recipes',String(id));
  if(!rec&&index.recipes[id]){
   delete index.recipes[id];
   persistIndex();
  }
  return rec||null;
 }

 async function deleteRecipe(id){
  if(!id)return false;
  await safeOp('del','recipes',String(id));
  if(index.recipes[id]){
   delete index.recipes[id];
   persistIndex();
  }
  emit('recipe',String(id));
  return true;
 }

 function listRecipesSync(){
  return Object.values(index.recipes).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 }

 async function listRecipes(){
  const all=await safeOp('getAll','recipes');
  if(Array.isArray(all)){
   const nextIdx={};
   for(const r of all){
    if(!r?.id)continue;
    nextIdx[r.id]={
     id:r.id,
     name:r.name||'Material Recipe',
     layerCount:r.layerCount||0,
     fxCount:r.fxCount||0,
     summary:r.summary||'',
     createdAt:r.createdAt||0,
     updatedAt:r.updatedAt||0,
    };
   }
   index.recipes=nextIdx;
   persistIndex();
  }
  return listRecipesSync();
 }

 function subscribe(fn){
  if(typeof fn!=='function')return ()=>{};
  listeners.add(fn);
  return ()=>{listeners.delete(fn)};
 }

 return Object.freeze({
  computeClipKey,
  quickAudioFingerprint,
  saveClipDraft,
  loadClipDraft,
  loadVerifiedClipDraft,
  deleteClipDraft,
  hasClipDraftSync,
  saveMaterialLink,
  loadMaterialLink,
  deleteMaterialLink,
  getLinkMetaSync,
  listLinkMetasSync,
  saveRecipe,
  loadRecipe,
  deleteRecipe,
  listRecipesSync,
  listRecipes,
  subscribe,
 });
}

const defaultStore=createStore();
const API=Object.freeze({
 ...defaultStore,
 createStore,
 createMemoryAdapter,
 computeClipKey,
 legacyClipKey,
 quickAudioFingerprint,
});

if(root)root.__XenMaterialStore=API;
if(typeof module==='object'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:typeof globalThis!=='undefined'?globalThis:this);
