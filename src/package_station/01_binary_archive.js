/* PKG-BOOT-TDZ-01: Package Station boot() runs before the main module reaches
 * `const __XMEM_MR03_ROOT_PILOT` (audio/01_voice_and_rfl_ownership.js). Reading that const here threw
 * "Cannot access before initialization" whenever a restore journal was pending (after any .xenpack
 * import or crash recovery), so the app never finished starting. Same definition, read at call time. */
function __xmemRootPilotEarly(){return typeof window!=="undefined"&&window.__XMEM_MR03_ENABLE_ROOT__===true}
/* Package Station 4: lossless, framed structured-clone archive.
 * One IDB record at a time, <= 1 MiB binary I/O, awaited disk writes.
 * No Base64, archive-sized string, getAll(audio), or renderer dependency.
 * The factory stays dormant until Package Station is used or recovery is pending. */
function __createXenPackageStation4(env=globalThis) {
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveSource} ArchiveSource */
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveFile} ArchiveFile */
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveSink} ArchiveSink */
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveWriter} ArchiveWriter */
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveReader} ArchiveReader */
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveFrame} ArchiveFrame */
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveHeader} ArchiveHeader */
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveContents} ArchiveContents */
 /** @typedef {import('../ts/runtime/packageFormat').ArchiveRecord} ArchiveRecord */
 /** @typedef {import('../ts/runtime/packageFormat').DatabaseSchema} DatabaseSchema */
 /** @typedef {import('../ts/runtime/packageFormat').StoreSchema} StoreSchema */
 /** @typedef {import('../ts/runtime/packageFormat').StoredKey} StoredKey */
 /** @typedef {import('../ts/runtime/packageFormat').StoredKeys} StoredKeys */
 /** @typedef {import('../ts/runtime/packageFormat').ValueToken} ValueToken */
 /** @typedef {import('../ts/runtime/packageFormat').MelodicRepositoryWitness} MelodicRepositoryWitness */
 /** @typedef {import('../ts/runtime/packageStation').ArchivePlan} ArchivePlan */
 /** @typedef {import('../ts/runtime/packageStation').PartialArchivePlan} PartialArchivePlan */
 /** @typedef {import('../ts/runtime/packageStation').StationDialog} StationDialog */
 /** @typedef {import('../ts/runtime/recordStore').DonorRow} DonorRow */
 /** @typedef {import('../ts/runtime/recordStore').AssetRow} AssetRow */
 /** @typedef {import('../ts/runtime/recordStore').TrimmedAsset} TrimmedAsset */
 /** @typedef {import('../ts/runtime/recordStore').CompactPcmApi} CompactPcmApi */
 /** @typedef {import('../ts/runtime/packageStation').PlannedRecord} PlannedRecord */
 /** @typedef {import('../ts/runtime/packageStation').PlannedKey} PlannedKey */
 /** @typedef {import('../ts/runtime/packageStation').ArchiveSelection} ArchiveSelection */
 /** @typedef {import('../ts/runtime/packageStation').ArchiveCategory} ArchiveCategory */
 /** @typedef {import('../ts/runtime/packageStation').WorkspaceRuntime} WorkspaceRuntime */
 /** @typedef {import('../ts/runtime/packageStation').ImportMode} ImportMode */
 /** @typedef {import('../ts/runtime/packageStation').RestoreJournal} RestoreJournal */
 /** @typedef {import('../ts/runtime/packageStation').ArchiveUndo} ArchiveUndo */
 /** @typedef {import('../ts/runtime/packageStation').UndoEntry} UndoEntry */
 /** @typedef {import('../ts/runtime/packageStation').CatalogueRow} CatalogueRow */
 /** @typedef {import('../ts/runtime/packageStation').CatalogueOwner} CatalogueOwner */
 /** @typedef {import('../ts/runtime/packageStation').RepositoryHead} RepositoryHead */
 /** @typedef {import('../ts/runtime/packageStation').RepositoryRecord} RepositoryRecord */
 /** @typedef {import('../ts/runtime/packageStation').LabRestoreJournal} LabRestoreJournal */
 /** @typedef {import('../ts/runtime/packageStation').ScopedRollback} ScopedRollback */
 const CHUNK=1024*1024, MAGIC='XENPACK4\n', JOURNAL='xensonar:package-station:v4:recovery',
  RUNTIME='xensonar:package-station:v4:runtime', TRANSPORT='xensonar-package-station-v4-transport',
  TEMP_DBS=new Set([TRANSPORT,'xensonar-mru01-flac-temp-v1']);
 const te=new TextEncoder(),td=new TextDecoder('utf-8',{fatal:true});
 /** @param {unknown} n @returns {n is string} */
 const owned=n=>typeof n==='string'&&/^xensonar(?:[.::_-]|$)/i.test(n);
 const legacyKeys=new Set(['forge-donor-presets-f317','forge-donor-recipes-f3563','forge-history-pages-v1']);
 /** Keys that belong to the work of the player; the notes of the station itself do not. @param {any} k @returns {k is string} */
 const dataKey=k=>(owned(k)||legacyKeys.has(k))&&!/^xensonar(?::package-station:|\.package-import\.|\.melodic-project-reservations\.|-last-workspace-package-import-ledger)/i.test(k);
 /** The same for databases. @param {unknown} n @returns {n is string} */
 const dbKey=n=>owned(n)&&!TEMP_DBS.has(n);
 const /** @type {(s: string) => never} */ fail=s=>{throw Error('Paketstation: '+s)};
 /* What `check` has let through counts as proven for the types too. */
 const /** @type {(v: unknown, s: string) => asserts v} */ check=(v,s)=>{if(!v)fail(s)};
 const yieldUI=()=>new Promise(r=>setTimeout(r,0));
 let /** @type {import('../ts/runtime/packageStation').PackageStationHooks} */ hooks={},busy=false,inPreview=false,aborted=false,/** @type {import('../ts/runtime/packageStation').StationDialog | null} */ dialog=null,lastProgress=0;
 const TRACE='xensonar:package-station:v4:trace';
 let /** @type {import('../ts/runtime/packageStation').TraceEvent[]} */ events=[];try{const previous=JSON.parse(env.localStorage?.getItem(TRACE)??'null');if(Array.isArray(previous?.events))events=previous.events.slice(-80)}catch{}
 /** @param {string} stage @param {import('../ts/runtime/packageStation').TraceDetail} [detail] */
 function note(stage,detail={}){
  if(env.__XEN_PACKAGE_STATION_TEST__===true)env.console?.log('P4 '+stage);
  const /** @type {import('../ts/runtime/packageStation').TraceEvent} */ event={stage,at:new Date().toISOString()};for(const key of /** @type {const} */ (['count','records','bytes','chunks']))if(Number.isFinite(detail[key]))event[key]=detail[key];
  events.push(event);if(events.length>80)events.shift();try{env.localStorage?.setItem(TRACE,JSON.stringify({schemaVersion:4,events}))}catch{}
 }

 const /** @type {import('../ts/runtime/packageStation').ArchiveStats} */ stats={bytes:0,records:0,databases:0,maxChunk:0,maxRecordBinary:0};
 const /** @type {(n: number) => string} */ fmtBytes=n=>n>=1073741824?(n/1073741824).toFixed(2)+' GB':n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?(n/1024).toFixed(1)+' KB':n+' B';
 const /** @type {(stage: string, detail?: import('../ts/runtime/packageStation').TraceDetail) => void} */ trace=(stage,detail={})=>{if(inPreview)return;note(stage,detail);hooks.trace?.step(stage,detail);if(dialog&&Date.now()-lastProgress>100){lastProgress=Date.now();dialog.text.textContent=stage+' · '+fmtBytes(stats.bytes)+' · '+stats.records+' records';}};
 function checkAbort(){if(aborted){const e=Error('Paketstation: Vorgang abgebrochen.');e.name='AbortError';throw e}}
 /** Opens the window with the progress line; the result closes it. @param {string} title */
 function progress(title){
  if(!env.document)return ()=>{};
  const outer=env.document.createElement('div');outer.setAttribute('role','dialog');outer.setAttribute('aria-modal','true');
  outer.style.cssText='position:fixed;inset:0;z-index:2147483646;background:#050b14e8;display:grid;place-items:center;color:#d5fcff;font:15px system-ui';
  const box=env.document.createElement('div');box.style.cssText='max-width:560px;padding:28px;border:1px solid #277c89;border-radius:18px;background:#08151f';
  const heading=env.document.createElement('h2');heading.textContent=title;
  const text=env.document.createElement('p');text.textContent='Preparing …';text.setAttribute('aria-live','polite');
  const actions=env.document.createElement('div'),cancel=env.document.createElement('button');cancel.textContent='Cancel';cancel.style.cssText='padding:9px 20px;background:#173841;color:#d5fcff;border:1px solid #3e818b;border-radius:8px';
  cancel.onclick=()=>{aborted=true;cancel.disabled=true};actions.append(cancel);box.append(heading,text,actions);outer.append(box);env.document.body.append(outer);dialog={outer,heading,text,actions,cancel};
  return ()=>{outer.remove();dialog=null};
 }
 function isFramed(){try{return !!(env.self&&env.top&&env.self!==env.top)}catch{return true}}
 /** @param {string} message @returns {Promise<boolean>} */
 async function confirmStep(message){
  if(!isFramed()&&typeof env.confirm==='function')return env.confirm(message);
  if(dialog&&env.document){
   return await new Promise(resolve=>{
    const prevHeading=/** @type {StationDialog} */ (dialog).heading.textContent,prevText=/** @type {StationDialog} */ (dialog).text.textContent,prevWhiteSpace=/** @type {StationDialog} */ (dialog).text.style.whiteSpace;
    /** @type {StationDialog} */ (dialog).heading.textContent='Package Station · Import bestätigen';
    /** @type {StationDialog} */ (dialog).text.style.whiteSpace='pre-line';
    /** @type {StationDialog} */ (dialog).text.textContent=message;
    /** @type {StationDialog} */ (dialog).cancel.style.display='none';
    const row=env.document.createElement('div');row.style.cssText='display:flex;gap:10px;margin-top:14px;flex-wrap:wrap';
    const ok=env.document.createElement('button');ok.type='button';ok.textContent='Importieren';ok.style.cssText='padding:9px 20px;background:#78350f;color:#fef3c7;border:1px solid #d97706;border-radius:8px;font-weight:600;cursor:pointer';
    const no=env.document.createElement('button');no.type='button';no.textContent='Abbrechen';no.style.cssText='padding:9px 20px;background:#173841;color:#d5fcff;border:1px solid #3e818b;border-radius:8px;cursor:pointer';
    let settled=false;
    const /** @type {(answer: boolean) => void} */ finish=answer=>{
     if(settled)return;settled=true;
     env.removeEventListener?.('keydown',onKey);
     row.remove();/** @type {StationDialog} */ (dialog).cancel.style.display='';
     /** @type {StationDialog} */ (dialog).heading.textContent=prevHeading;/** @type {StationDialog} */ (dialog).text.style.whiteSpace=prevWhiteSpace;/** @type {StationDialog} */ (dialog).text.textContent=prevText;
     resolve(answer);
    };
    const /** @type {(ev: KeyboardEvent) => void} */ onKey=ev=>{if(ev.key==='Escape')finish(false)};
    ok.onclick=()=>finish(true);no.onclick=()=>finish(false);
    env.addEventListener?.('keydown',onKey);
    row.append(ok,no);/** @type {StationDialog} */ (dialog).actions.prepend(row);ok.focus();
   });
  }
  return typeof env.confirm==='function'?env.confirm(message):true;
 }
 /** @param {string} message @returns {Promise<void>} */
 async function noticeStep(message){
  if(!isFramed()&&typeof env.alert==='function'){env.alert(message);return}
  if(!env.document)return;
  await /** @type {Promise<void>} */ (new Promise(resolve=>{
   const outer=env.document.createElement('div');outer.setAttribute('role','alertdialog');outer.setAttribute('aria-modal','true');
   outer.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#050b14e8;display:grid;place-items:center;color:#d5fcff;font:15px system-ui';
   const box=env.document.createElement('div');box.style.cssText='max-width:560px;padding:28px;border:1px solid #277c89;border-radius:18px;background:#08151f';
   const heading=env.document.createElement('h2');heading.textContent='Package Station';
   const text=env.document.createElement('p');text.style.whiteSpace='pre-line';text.textContent=message;
   const ok=env.document.createElement('button');ok.type='button';ok.textContent='OK';ok.style.cssText='margin-top:14px;padding:9px 20px;background:#173841;color:#d5fcff;border:1px solid #3e818b;border-radius:8px;cursor:pointer';
   ok.onclick=()=>{outer.remove();resolve()};
   box.append(heading,text,ok);outer.append(box);env.document.body.append(outer);ok.focus();
  }));
 }
 const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
 function crc(/** @type {Uint8Array} */ bytes,c=0xffffffff){for(let i=0;i<bytes.length;i++)c=crcTable[(c^bytes[i])&255]^(c>>>8);return c>>>0}
 const /** @type {(n: number) => Uint8Array} */ u32=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n,true);return b};
 /** @template T @param {IDBRequest<T>} r @returns {Promise<T>} */
 function request(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('IndexedDB request failed'))})}
 /** @param {string} name @param {number | null} [version] @param {((db: IDBDatabase, transaction: IDBTransaction, event: IDBVersionChangeEvent) => void) | null} [upgrade] @returns {Promise<IDBDatabase>} */
 function open(name,version,upgrade){
  return (env.__XenIDB||globalThis.__XenIDB).open(name,version||undefined,{
   idb:env.indexedDB||null,
   onUpgrade:upgrade?(/** @type {IDBDatabase} */ db,/** @type {IDBVersionChangeEvent} */ e,/** @type {IDBTransaction} */ t)=>upgrade(db,t,e):null,
   openErrorMessage:'IndexedDB open failed',
   blockedMessage:'Paketstation: Datenbank blockiert. Andere XenSonar-Tabs derselben Datei schließen.'
  });
 }
 /** One transaction on one store. `run` queues the requests; what it gives to `set` is the result once the transaction is complete.
     @template [T=any] @param {IDBDatabase} db @param {string} store @param {IDBTransactionMode} mode
     @param {(store: IDBObjectStore, set: (value?: T) => void, transaction: IDBTransaction) => void} run @returns {Promise<T>} */
 async function tx(db,store,mode,run){
  return (env.__XenIDB||globalThis.__XenIDB).tx(db,store,mode,(t,set)=>run(t.objectStore(store),set,t),{
   abortMessage:'IndexedDB transaction aborted'
  });
 }
 async function transport(){return open(TRANSPORT,1,db=>{db.createObjectStore('chunks',{keyPath:['name','n']});db.createObjectStore('files',{keyPath:'name'})})}
 /** The same in the transport database. @template [T=any] @param {'chunks' | 'files'} store @param {IDBTransactionMode} mode
     @param {(store: IDBObjectStore, set: (value?: T) => void, transaction: IDBTransaction) => void} run @returns {Promise<T>} */
 async function transportIO(store,mode,run){const db=await transport();try{return await tx(db,store,mode,run)}finally{db.close()}}
 async function directory(){try{return await env.navigator?.storage?.getDirectory?.()}catch{return null}}
 /* Disk spool has the same range-reader interface on OPFS and IndexedDB.
    The IDB fallback never reconstructs a whole output Blob: it downloads bounded parts. */
 /** @overload @param {string} name @param {true} write @returns {Promise<ArchiveSink>} */
 /** @overload @param {string} name @returns {Promise<ArchiveFile>} */
 /** @param {string} name @returns {Promise<any>} */
 async function spool(name,write=false){
  const dir=await directory();
  if(dir){
   try{
    const h=await dir.getFileHandle('xen-p4-'+name,{create:write});
    if(write){const w=await h.createWritable();let size=0;return {kind:'opfs',name,async write(/** @type {Uint8Array} */ b){checkAbort();await w.write(b);size+=b.byteLength??/** @type {any} */ (b).size},async close(){await w.close();return spool(name)},async abort(){try{await w.abort()}catch{}try{await dir.removeEntry('xen-p4-'+name)}catch{}}}}
    const file=await h.getFile();return {kind:'opfs',name,size:file.size,read:async(/** @type {number} */ o,/** @type {number} */ n)=>new Uint8Array(await file.slice(o,o+n).arrayBuffer()),slice:(/** @type {number} */ o,/** @type {number} */ n)=>file.slice(o,o+n),file,remove:()=>dir.removeEntry('xen-p4-'+name)};
   }catch{/* OPFS may be unavailable/unwritable in restricted iframes or file may live in IDB fallback */}
  }
  if(write){
   await removeSpool(name);let n=0,size=0;
   return {kind:'idb',name,async write(/** @type {Uint8Array | Blob} */ b){checkAbort();const blob=b instanceof Blob?b:new Blob([b]);check(blob.size<=CHUNK+64,'Interner Schreibblock zu groß.');await transportIO('chunks','readwrite',s=>s.put({name,n:n++,blob}));size+=blob.size},async close(){await transportIO('files','readwrite',s=>s.put({name,size,count:n}));return spool(name)},async abort(){await removeSpool(name)}};
  }
  const /** @type {import('../ts/runtime/packageStation').TransportFile | undefined} */ meta=await transportIO('files','readonly',(s,set)=>{const r=s.get(name);r.onsuccess=()=>set(r.result)});check(meta,'Sicherungsdatei im Zwischenspeicher fehlt.');
  // Chunk sizes vary (frame headers/payloads). Keep only their small offsets in RAM.
  const /** @type {{ offset: number, size: number }[]} */ index=[];let offset=0;
  for(let i=0;i<meta.count;i++){const /** @type {import('../ts/runtime/packageStation').TransportChunk | undefined} */ row=await transportIO('chunks','readonly',(s,set)=>{const r=s.get([name,i]);r.onsuccess=()=>set(r.result)});check(row,'Sicherungsblock fehlt.');index.push({offset,size:row.blob.size});offset+=row.blob.size}
  check(offset===meta.size,'Unvollständige Sicherungsdatei.');
  const slice=async(/** @type {number} */ o,/** @type {number} */ len)=>{const /** @type {Blob[]} */ parts=[];let remaining=len;
   let lo=0,hi=index.length;while(lo<hi){const m=(lo+hi)>>1;if(index[m].offset+index[m].size<=o)lo=m+1;else hi=m}
   for(let i=lo;i<index.length&&remaining>0;i++){
    const at=index[i],/** @type {import('../ts/runtime/packageStation').TransportChunk} */ row=await transportIO('chunks','readonly',(s,set)=>{const r=s.get([name,i]);r.onsuccess=()=>set(r.result)}),start=Math.max(0,o-at.offset),take=Math.min(at.size-start,remaining);
    parts.push(row.blob.slice(start,start+take));o+=take;remaining-=take;
   }check(remaining===0,'Abgeschnittene Sicherungsdatei.');return new Blob(parts)
  };
  return {kind:'idb',name,size:meta.size,slice,read:async(/** @type {number} */ o,/** @type {number} */ n)=>new Uint8Array(await (await slice(o,n)).arrayBuffer()),remove:()=>removeSpool(name)};
 }
 /** @param {string} name */
 async function removeSpool(name){
  const dir=await directory();if(dir)try{await dir.removeEntry('xen-p4-'+name)}catch{}
  await transportIO('chunks','readwrite',s=>s.delete(IDBKeyRange.bound([name,0],[name,Number.MAX_SAFE_INTEGER])));
  await transportIO('files','readwrite',s=>s.delete(name));
 }
 /** A file the player chose, as something that can be read in ranges. @param {Blob} file @returns {ArchiveSource} */
 function source(file){return {size:file.size,read:async(o,n)=>new Uint8Array(await file.slice(o,o+n).arrayBuffer()),slice:(o,n)=>file.slice(o,o+n)}}
 /** Frames, checksums and the footer around everything that is written. @param {ArchiveSink} sink @returns {Promise<ArchiveWriter>} */
 async function writer(sink,label='Export'){
  let pending=new Uint8Array(CHUNK),used=0;
  async function flush(){if(used){await sink.write(pending.subarray(0,used));pending=new Uint8Array(CHUNK);used=0}}
  async function output(/** @type {Uint8Array} */ bytes){for(let at=0;at<bytes.length;){const take=Math.min(CHUNK-used,bytes.length-at);pending.set(bytes.subarray(at,at+take),used);used+=take;at+=take;if(used===CHUNK)await flush()}}
  await output(te.encode(MAGIC));let checksum=0xffffffff,frames=0;
  /** @param {1 | 2 | 3} tag @param {any} payload Bytes, or something that becomes JSON. */
  async function frame(tag,payload){checkAbort();const b=payload instanceof Uint8Array?payload:te.encode(JSON.stringify(payload));check(b.byteLength<=CHUNK,'Metadatenblock zu groß.');
   const head=new Uint8Array(9);head[0]=tag;new DataView(head.buffer).setUint32(1,b.length,true);new DataView(head.buffer).setUint32(5,(crc(b)^0xffffffff)>>>0,true);
   checksum=crc(b,crc(head,checksum));frames++;stats.bytes+=head.length+b.length;stats.maxChunk=Math.max(stats.maxChunk,b.length);
   await output(head);await output(b);
   if(dialog&&!inPreview&&Date.now()-lastProgress>150){lastProgress=Date.now();dialog.text.textContent=label+' · '+fmtBytes(stats.bytes)+' · '+stats.records+' records'}
  }
  return {json:v=>frame(1,v),raw:b=>frame(2,b),async finish(){await frame(3,{checksum:(checksum^0xffffffff)>>>0,frames});await flush();return sink.close()}};
 }
 /** First step of trust: whole frames in the right order, nothing about their meaning. @param {ArchiveSource} src @returns {ArchiveReader} */
 function reader(src){let offset=MAGIC.length,checksum=0xffffffff,frames=0,/** @type {Uint8Array | null} */ cache=null,cacheAt=-1;
  /** @param {number} at @param {number} length @returns {Promise<Uint8Array>} */
  async function read(at,length){
   check(at>=0&&length>=0&&at+length<=src.size,'Archivblock abgeschnitten.');
   if(cache&&at>=cacheAt&&at+length<=cacheAt+cache.length)return cache.subarray(at-cacheAt,at-cacheAt+length);
   if(length===0)return new Uint8Array();
   const out=new Uint8Array(length);let pos=0;
   while(pos<length){if(!cache||at<cacheAt||at>=cacheAt+cache.length){cacheAt=at;cache=await src.read(at,Math.min(CHUNK,src.size-at));check(cache.length>0,'Archiv abgeschnitten.')}
    const take=Math.min(length-pos,cacheAt+cache.length-at);out.set(cache.subarray(at-cacheAt,at-cacheAt+take),pos);at+=take;pos+=take;
   }return out;
  }
  return {async init(){check(td.decode(await read(0,MAGIC.length))===MAGIC,'Unbekanntes Archivformat.')},get offset(){return offset},
   async next(){checkAbort();check(offset+9<=src.size,'Archiv unvollständig: Abschluss oder Block fehlt.');const head=await read(offset,9),dv=new DataView(head.buffer,head.byteOffset,head.byteLength),tag=head[0],len=dv.getUint32(1,true),expected=dv.getUint32(5,true);offset+=9;
    check([1,2,3].includes(tag)&&len<=CHUNK&&offset+len<=src.size,'Ungültiger Archivblock.');const start=offset,b=await read(offset,len);offset+=len;
    check(((crc(b)^0xffffffff)>>>0)===expected,'Prüfsumme stimmt nicht. Originaldaten bleiben geschützt.');
    if(tag===3){const foot=JSON.parse(td.decode(b));check(foot.checksum===((checksum^0xffffffff)>>>0)&&foot.frames===frames&&offset===src.size,'Archivabschluss stimmt nicht.');return {tag,value:foot}}
    checksum=crc(b,crc(head,checksum));frames++;stats.bytes=offset;
    return tag===1?{tag,value:JSON.parse(td.decode(b))}:{tag:/** @type {2} */ (tag),bytes:b,slice:()=>src.slice(start,len)};
   }};
 }
 /** Writes any value a database can hold as tokens and binary frames. @param {ArchiveWriter} w @param {any} input */
 async function encode(w,input){const refs=new Map(),shared=new WeakSet(),bufRefs=new WeakMap();let next=0,recordBinary=0;
  // Pre-scan object identity & backing ArrayBuffer sharing so pure-JSON subtrees
  // and unshared TypedArray subarrays serialize compactly without losing aliasing.
  {const seen=new WeakSet(),stack=[input];
   while(stack.length){
    const cur=stack.pop();
    if(!cur||typeof cur!=='object')continue;
    if(ArrayBuffer.isView(cur)){bufRefs.set(cur.buffer,(bufRefs.get(cur.buffer)??0)+1)}
    else if(cur instanceof ArrayBuffer){bufRefs.set(cur,(bufRefs.get(cur)??0)+1)}
    if(seen.has(cur)){shared.add(cur);continue}
    seen.add(cur);
    if(cur instanceof ArrayBuffer||ArrayBuffer.isView(cur)||cur instanceof Blob||cur instanceof Date||cur instanceof RegExp)continue;
    if(cur instanceof Map){for(const [k,x] of cur){stack.push(k,x)}continue}
    if(cur instanceof Set){for(const x of cur)stack.push(x);continue}
    if(Array.isArray(cur)){for(let i=cur.length-1;i>=0;i--)if(i in cur)stack.push(cur[i]);continue}
    const ks=Object.keys(cur);for(let i=ks.length-1;i>=0;i--)stack.push(cur[ks[i]]);
   }
  }
  const isPureJson=(/** @type {any} */ root)=>{
   let budget=80000;
   const /** @type {(x: any, depth: number) => boolean} */ walkJson=(x,depth)=>{
    if(depth>64||budget<0)return false;
    if(x===null||typeof x==='boolean'){budget-=5;return true}
    if(typeof x==='number'){if(!Number.isFinite(x)||Object.is(x,-0))return false;budget-=12;return true}
    if(typeof x==='string'){budget-=x.length+4;return budget>=0}
    if(typeof x!=='object'||shared.has(x)||typeof x.toJSON==='function')return false;
    if(Array.isArray(x)){
     const len=x.length,ks=Object.keys(x);
     if(ks.length!==len)return false;
     budget-=2;
     for(let i=0;i<len;i++){if(!(i in x)||!walkJson(x[i],depth+1))return false}
     return budget>=0;
    }
    const proto=Object.getPrototypeOf(x);
    if(proto!==Object.prototype&&proto!==null)return false;
    const ks=Object.keys(x);budget-=2;
    for(let i=0;i<ks.length;i++){budget-=ks[i].length+4;if(budget<0||!walkJson(x[ks[i]],depth+1))return false}
    return budget>=0;
   };
   return walkJson(root,0);
  };
  /** @param {any} v @returns {v is number[]} */
  const isDenseNumArray=v=>{
   if(!Array.isArray(v)||v.length<64)return false;
   if(Object.keys(v).length!==v.length)return false;
   for(let i=0;i<v.length;i++)if(!(i in v)||typeof v[i]!=='number')return false;
   return true;
  };
  const /** @type {(v: ValueToken | import('../ts/runtime/packageFormat').TextToken) => Promise<void>} */ token=v=>w.json(v);
  const raw=async (/** @type {Uint8Array} */ bytes)=>{recordBinary+=bytes.byteLength;for(let i=0;i<bytes.byteLength;i+=CHUNK)await w.raw(bytes.subarray(i,i+CHUNK))};
  async function visit(/** @type {any} */ v){
   if(v===null||typeof v==='boolean'){await token({t:'primitive',v});return}
   if(typeof v==='number'){await token({t:'number',v:Object.is(v,-0)?'-0':String(v)});return}
   if(typeof v==='undefined'){await token({t:'undefined'});return}
   if(typeof v==='bigint'){await token({t:'bigint',v:String(v)});return}
   if(typeof v==='string'){
    if(v.length<=32768){await token({t:'json',v});return}
    await token({t:'string',length:v.length});
    for(let i=0;i<v.length;){let end=Math.min(v.length,i+32768);if(end<v.length&&/[\uD800-\uDBFF]/.test(v[end-1]))end--;await token({t:'text',v:v.slice(i,end)});i=end}return;
   }
   check(typeof v==='object','Nicht speicherbarer Wert im Archiv.');
   if(refs.has(v)){await token({t:'ref',id:refs.get(v)});return}
   if(isPureJson(v)){await token({t:'json',v});return}
   const id=next++;refs.set(v,id);
   if(v instanceof ArrayBuffer){await token({t:'buffer',id,size:v.byteLength});await raw(new Uint8Array(v));return}
   if(ArrayBuffer.isView(v)){
    const sliced=(v.byteOffset!==0||v.byteLength!==v.buffer.byteLength)&&(bufRefs.get(v.buffer)??0)<=1;
    if(sliced){
     const bid=next++;
     await token({t:'view',id,kind:v.constructor.name,offset:0,length:v instanceof DataView?v.byteLength:/** @type {any} */ (v).length});
     await token({t:'buffer',id:bid,size:v.byteLength});
     await raw(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));
     return;
    }
    await token({t:'view',id,kind:v.constructor.name,offset:v.byteOffset,length:v instanceof DataView?v.byteLength:/** @type {any} */ (v).length});await visit(v.buffer);return;
   }
   if(v instanceof Blob){const file=typeof File!=='undefined'&&v instanceof File;await token(/** @type {ValueToken} */ ({t:file?'file':'blob',id,size:v.size,mime:v.type,name:file?v.name:null,modified:file?v.lastModified:null}));recordBinary+=v.size;
    for(let i=0;i<v.size;i+=CHUNK)await w.raw(new Uint8Array(await v.slice(i,i+CHUNK).arrayBuffer()));return}
   if(v instanceof Date){await token({t:'date',id,v:String(v.getTime())});return}
   if(v instanceof RegExp){await token({t:'regexp',id,source:v.source,flags:v.flags});return}
   if(v instanceof Map){await token({t:'map',id,length:v.size});for(const [k,x] of v){await visit(k);await visit(x)}return}
   if(v instanceof Set){await token({t:'set',id,length:v.size});for(const x of v)await visit(x);return}
   if(isDenseNumArray(v)){
    const f64=Float64Array.from(v);
    await token({t:'numarray',id,length:v.length});
    await raw(new Uint8Array(f64.buffer,f64.byteOffset,f64.byteLength));
    return;
   }
   const keys=Object.keys(v);await token(/** @type {ValueToken} */ ({t:Array.isArray(v)?'array':'object',id,length:Array.isArray(v)?v.length:undefined,count:keys.length}));
   for(const k of keys){await visit(k);await visit(v[k])}
  }
  await visit(input);stats.maxRecordBinary=Math.max(stats.maxRecordBinary,recordBinary);
 }
 /** The way back. Each token is checked before its value counts. Without `materialize` only the structure is checked and
     nothing is kept, so that a package with much audio needs no memory. @param {ArchiveReader} r @returns {Promise<any>} */
 async function decode(r,materialize=true){const /** @type {Map<number, any>} */ refs=new Map();let binary=0;
  /** @returns {Promise<any>} Unchecked JSON; every case below checks the fields it uses. */
  async function token(){const f=await r.next();check(f.tag===1,'Wertstruktur beschädigt.');return f.value}
  const integer=(/** @type {any} */ n,max=Number.MAX_SAFE_INTEGER)=>{check(Number.isSafeInteger(n)&&n>=0&&n<=max,'Ungültige Größenangabe.');return n};
  /** @returns {Promise<any>} */
  async function visit(depth=0){check(depth<512,'Zu tief verschachteltes Archiv.');const /** @type {ValueToken} */ n=await token();check(n&&typeof n.t==='string','Ungültiger Werttyp.');
   switch(n.t){
    case 'primitive':check(n.v===null||typeof n.v==='boolean','Ungültiger Skalar.');return n.v;
    case 'undefined':return undefined;
    case 'number':check(typeof n.v==='string'&&/^(?:-0|NaN|[-+]?Infinity|[-+\d.eE]+)$/.test(n.v),'Ungültige Zahl.');return Number(n.v);
    case 'bigint':return materialize?BigInt(n.v):null;
    case 'json':check(Object.hasOwn(n,'v'),'Ungültiger JSON-Wert.');return materialize?n.v:null;
    case 'string':{integer(n.length);const parts=[];let len=0;while(len<n.length){const /** @type {import('../ts/runtime/packageFormat').TextToken} */ t=await token();check(t.t==='text'&&typeof t.v==='string'&&t.v.length>0,'Ungültiger Textblock.');len+=t.v.length;if(materialize)parts.push(t.v)}check(len===n.length,'Textlänge stimmt nicht.');return materialize?parts.join(''):null}
    case 'ref':check(refs.has(n.id),'Ungültige Objektbeziehung.');return refs.get(n.id);
   }
   integer(n.id);check(!refs.has(n.id),'Doppelte Objektkennung.');let /** @type {any} */ out;
   if(n.t==='buffer'||n.t==='blob'||n.t==='file'){
    integer(n.size);binary+=n.size;const parts=[];out=n.t==='buffer'&&materialize?new Uint8Array(n.size):null;let pos=0;
    while(pos<n.size){const f=await r.next();check(f.tag===2&&f.bytes.length>0&&pos+f.bytes.length<=n.size,'Binärdaten unvollständig.');if(materialize){if(out)out.set(f.bytes,pos);else parts.push(new Blob([f.bytes]))}pos+=f.bytes.length}
    if(materialize)out=n.t==='buffer'?out.buffer:n.t==='file'?new File(parts,n.name,{type:n.mime,lastModified:n.modified}):new Blob(parts,{type:n.mime});
   }else if(n.t==='numarray'){
    integer(n.length,0x0fffffff);const byteLen=n.length*8;binary+=byteLen;const rawBuf=materialize?new Uint8Array(byteLen):null;let pos=0;
    while(pos<byteLen){const f=await r.next();check(f.tag===2&&f.bytes.length>0&&pos+f.bytes.length<=byteLen,'Binärdaten unvollständig.');if(rawBuf)rawBuf.set(f.bytes,pos);pos+=f.bytes.length}
    out=materialize?Array.from(new Float64Array(/** @type {Uint8Array} */ (rawBuf).buffer)):null;
   }else if(n.t==='view'){
    const types={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array,BigInt64Array,BigUint64Array,DataView};
    check(Object.hasOwn(types,n.kind),'Unbekanntes Binärformat.');integer(n.offset);integer(n.length);refs.set(n.id,null);const b=await visit(depth+1);out=materialize?new types[n.kind](b,n.offset,n.length):null;
   }else if(n.t==='date'){out=materialize?new Date(Number(n.v)):null}
   else if(n.t==='regexp'){out=materialize?new RegExp(n.source,n.flags):null}
   else if(n.t==='array'||n.t==='object'){
    integer(n.count);if(n.t==='array')integer(n.length,0xffffffff);out=materialize?(n.t==='array'?new Array(n.length):{}):null;refs.set(n.id,out);
    const seen=new Set();for(let i=0;i<n.count;i++){const k=await visit(depth+1),v=await visit(depth+1);if(materialize){check(typeof k==='string'&&!seen.has(k)&&!(n.t==='array'&&k==='length'),'Ungültiger Objektschlüssel.');seen.add(k);Object.defineProperty(out,k,{value:v,writable:true,enumerable:true,configurable:true})}}
   }else if(n.t==='map'||n.t==='set'){
    integer(n.length);out=materialize?(n.t==='map'?new Map():new Set()):null;refs.set(n.id,out);for(let i=0;i<n.length;i++){const k=await visit(depth+1);if(n.t==='map'){const v=await visit(depth+1);out?.set(k,v)}else out?.add(k)}
   }else fail('Unbekannter Werttyp: '+n.t);
   refs.set(n.id,out);return out;
  }
  const value=await visit();stats.maxRecordBinary=Math.max(stats.maxRecordBinary,binary);return value;
 }
 async function inventory(){
  // WC06-INV01: without exhaustive native enumeration a 'complete' archive
  // could silently omit an active or future xensonar database.
  if(typeof env.indexedDB?.databases!=='function')
   fail('Vollständiges Datenbankinventar in diesem Browser nicht prüfbar; Paketvorgang sicher abgebrochen.');
  const all=await env.indexedDB.databases();
  check(Array.isArray(all)&&all.every(x=>x&&typeof x.name==='string'&&
   Number.isInteger(x.version)&&/** @type {number} */ (x.version)>=1),
   'Datenbankinventar unvollständig oder ungültig; Paketvorgang sicher abgebrochen.');
  return /** @type {Required<IDBDatabaseInfo>[]} */ (all.filter(x=>dbKey(x.name))).map(x=>({name:x.name,version:x.version})).sort((a,b)=>a.name.localeCompare(b.name));
 }
 // PKG-XMEM-01: canonical Melodic snapshot fence (EXPORT ONLY).
 // No repository mutation, import migration, or legacy cleanup is performed here.
 const XMEM_REPO='xensonar-xmem-melodic-repository-pilot-v1';
 const XMEM_MARKER='xensonar-xmem-melodic-authority-test-v1';
 const XMEM_LEGACY='xensonar-melodic-loop-projects-v1';
 /** @param {string | null} raw */
 function xmemMarker(raw){
  if(raw===null)return false;
  let v;try{v=JSON.parse(raw)}catch{fail('XMEM-Speicherautorität ist beschädigt; kein Export.');}
  check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')==='db,mode,source,version'&&
   v.version===1&&v.mode==='indexeddb'&&v.db===XMEM_REPO&&v.source==='xmem02c2-test',
   'XMEM-Speicherautorität ist unbekannt; Export abgebrochen.');
  return true;
 }
 /** Looks into the store of the melodic projects without changing it. @returns {Promise<MelodicRepositoryWitness>} */
 async function xmemWitness(){
  const markerRaw=env.localStorage.getItem(XMEM_MARKER),active=xmemMarker(markerRaw);
   const release=globalThis.__XMEMRelease01?.marker('melodic')??null;
   if(release&&release.phase!=='released')fail('XMEM Melodic release intent unresolved; export blocked');
   const released=!!release,releaseRaw=release?.raw??null;
   check(!released,'MR03C retained-only export: previously released legacy source requires v7 restore contract.');
   if(released)check(env.localStorage.getItem(XMEM_LEGACY)===null,
     'Legacy Melodic resurrected after release; export blocked');
  const available=(await inventory()).some(e=>e.name===XMEM_REPO);
  check(!active||available,'XMEM-Autorität aktiv, aber Repository fehlt; kein Paketexport.');
  if(!available)return {active:false,available:false,markerRaw};
  const db=await open(XMEM_REPO);
  let /** @type {RepositoryHead | undefined} */ h;
  try{
   check(db.objectStoreNames.contains('control')&&db.objectStoreNames.contains('records'),
    'XMEM-Repository-Schema unbekannt; kein Paketexport.');
   h=await tx(db,'control','readonly',(store,set)=>{const q=store.get('head');q.onsuccess=()=>set(q.result)});
  }finally{db.close()}
  check(h&&h.id==='head'&&[1,2].includes(h.version)&&Number.isSafeInteger(h.revision)&&
   typeof h.contentDigest==='string'&&typeof h.legacyHash==='string'&&Number.isSafeInteger(h.count),
   'XMEM-Head ist beschädigt oder inkompatibel; kein Paketexport.');
  if(h.version===2)check(active,'XMEM-Epoch existiert ohne ausgewählte Speicherautorität; Export gesperrt.');
   if(released)check(active&&h.version===2&&h.epoch?.phase==='retained'&&
      release.sourceHash===h.legacyHash&&release.legacyKey===XMEM_LEGACY&&
      release.db===XMEM_REPO,'Freigabezeuge passt nicht zum kanonischen Melodic-Head');
  let /** @type {{ projects: any[], records: RepositoryRecord[], revision: number, count: number, phase: string, epochId: string } | null} */ verified=null;
  if(active){
   check(typeof env.indexedDB.databases==='function',
    'Aktive XMEM-Autorität benötigt sichere IndexedDB-Inventarisierung.');
   const reader=env.XenSonarXMemMelodicRepositoryPilot;
   check(typeof reader?.read==='function',
    'XMEM-Projekt-Reader fehlt; kein unvollständiges Melodic-Paket.');
   verified=await reader.read(); // Real v1/v2 reader validates SHA-256 ledger and legacy drift.
   check(verified&&Array.isArray(verified.projects)&&verified.revision===h.revision&&verified.count===h.count&&
    new Set(verified.projects.map((/** @type {any} */ p)=>p?.id)).size===verified.projects.length&&
    Array.isArray(verified.records)&&new Set(verified.records.map((/** @type {any} */ r)=>r?.id)).size===verified.records.length&&
    verified.records.filter((/** @type {any} */ r)=>!r.deleted).length===h.count,
    'XMEM-Snapshot unvollständig oder Projektidentitäten beschädigt.');
   if(h.version===2)check(h.epoch?.phase==='retained'&&verified.phase==='retained'&&
    h.epoch.id===verified.epochId,'XMEM-Epoch nicht lesbar; Export blockiert.');
  }
  return {active,available,markerRaw,released,releaseRaw,recordIds:active?/** @type {NonNullable<typeof verified>} */ (verified).records.map(r=>r.id).sort():null,
   headVersion:h.version,revision:h.revision,
   digest:h.contentDigest,count:h.count,legacyHash:h.legacyHash,
   epochId:h.epoch?.id??null,phase:h.epoch?.phase??'pilot-v1'};
 }
 /** @param {MelodicRepositoryWitness | null} a @param {MelodicRepositoryWitness | null} b */
 function xmemSame(a,b){return JSON.stringify(a)===JSON.stringify(b)}
 /** Reads a package with melodic projects completely and checks every reference; writes nothing.
     @param {Blob} file @returns {Promise<Readonly<import('../ts/runtime/packageStation').RestorePreview>>} */
 async function previewRestore(file,internal=false){
  if(!internal)check(!busy,'Während eines laufenden Paketvorgangs kann keine Restore-Prüfung erfolgen.');
  check(file&&typeof file.size==='number'&&typeof file.slice==='function','Bitte ein .xenpack-Archiv auswählen.');
  check(env.crypto?.subtle&&typeof env.crypto.subtle.digest==='function','WebCrypto-SHA-256 fehlt.');
  if(!internal)busy=true;inPreview=true;
  try{
  const hash=async (/** @type {string} */ value)=>{
   const b=await env.crypto.subtle.digest('SHA-256',te.encode(value));
   return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
  };
  // Pass 1 validates archive framing, CRCs, format & shape without allocating PCM.
  const src=source(file),manifest=await walk(src);
  check(manifest.version===6&&manifest.xmem?.schema===1&&manifest.xmem.db===XMEM_REPO&&manifest.xmem.active===true,
   'Nur aktive XMEM-Archive der Version 6 können so geprüft werden. Kein Restore.');
  check(manifest.scope?.complete||manifest.scope?.selected?.melodicProjects,
   'XMEM-Projektbibliothek wurde im Archiv nicht ausgewählt.');
  check(manifest.names.includes(XMEM_REPO),'Kanonischer XMEM-Speicher fehlt.');
  const marker=manifest.storage.local.find(([k])=>k===XMEM_MARKER),
   legacy=manifest.storage.local.find(([k])=>k===XMEM_LEGACY),
    releasedArchive=manifest.xmem?.released===true,
    releaseWitness=manifest.storage.local.find(([k])=>k==='xensonar.xmem.release01.melodic.v1');
   if(releasedArchive){
    check(/** @type {number} */ (manifest.version)===7&&marker&&!legacy&&releaseWitness,
      'XMEM-v7: Authority oder Release-Zeuge fehlt beziehungsweise Legacy ist wieder vorhanden');
   }else check(manifest.version===6&&marker&&legacy&&!releaseWitness,
    'XMEM-v6: Authority-Marker oder ursprüngliche Legacy-Kopie fehlt');
  let parsedMarker;
  try{parsedMarker=JSON.parse(marker[1])}catch{fail('Authority-Marker-JSON beschädigt.')}
  check(parsedMarker&&parsedMarker.version===1&&parsedMarker.mode==='indexeddb'&&
   parsedMarker.db===XMEM_REPO&&parsedMarker.source==='xmem02c2-test',
   'Authority-Marker im Archiv unvereinbar.');
  const /** @type {Set<string>} */ refs=new Set(),/** @type {Set<string>} */ seenSampleKeys=new Set(),/** @type {Map<string, { hasBlob: boolean, size: number }>} */ sampleAssets=new Map(),/** @type {Omit<RepositoryRecord, 'json'>[]} */ recordLines=[],/** @type {Set<string>} */ ids=new Set(),/** @type {Set<number>} */ ordinals=new Set();
  let head=/** @type {RepositoryHead | null} */ (null),live=0,tombstones=0,charCount=0,recordCount=0,currentDB=/** @type {string | null} */ (null),currentStore=/** @type {string | null} */ (null),
   repoSchema=/** @type {DatabaseSchema | null} */ (null),hasHeadStore=false,hasRecordStore=false,attachedAssets=0;
  const sampleRx=/^(?:melodic-sample:|sample:)(.+)$/;
  /** @param {any} v A melodic project. */
  function collectRefs(v){
   const seen=new WeakSet();
   /** @param {any} x @param {number} depth */
   function visit(x,depth){
    if(depth>64)fail('Unzulässig tiefe Projekt-Referenzstruktur.');
    if(typeof x==='string'){
     const m=sampleRx.exec(x);
     if(m){check(m[1].length>0&&m[1].length<512,'Ungültige Sample-Referenz.');refs.add(m[1]);}
     return;
    }
    if(!x||typeof x!=='object'||seen.has(x))return;
    seen.add(x);if(ArrayBuffer.isView(x)||x instanceof Blob||x instanceof ArrayBuffer)return;
    if(Array.isArray(x)){for(const y of x)visit(y,depth+1);return}
    for(const [key,value]of Object.entries(x))if(!/^(dataBase64|base64|fileName|name|description)$/.test(key)){
     if(/^(sampleId|melodicSampleId|sourceSampleId)$/i.test(key)&&typeof value==='string'){
      const id=value.replace(/^(?:sample:|melodic-sample:)/,'');
      check(id.length>0&&id.length<512,'Ungültiger Sample-Identifier.');refs.add(id);
     }
     visit(value,depth+1);
    }
   }
   visit(v,0);
  }
  // Pass 2 invokes the original P4 decoder with a callback for each decoded
  // record. Big binary payloads are *not retained*; only identifiers and hashes.
  await walk(src,{
   database:async schema=>{
    currentDB=schema.name;repoSchema=currentDB===XMEM_REPO?schema:repoSchema;
    if(currentDB===XMEM_REPO){
     check(schema.version===1,'XMEM-Repository-Datenbankschema inkompatibel.');
     const needed=['control','records'];
     for(const name of needed){const s=schema.stores.find(v=>v.name===name);
      check(s&&s.keyPath==='id'&&!s.autoIncrement&&!s.indexes.length,
       'XMEM-Repository-Schema für '+name+' unerwartet.');
     }
     check(schema.stores.length===2,'XMEM-Repository enthält unerwartete Stores.');
    }
   },
   store:async name=>{currentStore=name;if(currentDB===XMEM_REPO){
    if(name==='control')hasHeadStore=true;if(name==='records')hasRecordStore=true;
   }},
   record:async row=>{
    const key=row?.key,value=row?.value;
    if(currentDB==='xensonar-melodic-samples'&&typeof key==='string'){
     if(value?.id!==undefined)check(value.id===key,'Sample-ID und Archivschlüssel widersprechen sich.');
     check(!seenSampleKeys.has(key),'Doppelter Melodic-Sample-Schlüssel im Archiv.');
     seenSampleKeys.add(key);sampleAssets.set(key,{hasBlob:value?.blob instanceof Blob,size:value?.blob instanceof Blob?value.blob.size:0});attachedAssets++;
    }
    if(currentDB!==XMEM_REPO)return;
    if(currentStore==='control'){
     check(key==='head'&&value?.id==='head'&&!head,'Doppelter/ungültiger XMEM-Control-Head.');
     head=value;return;
    }
    check(currentStore==='records','Unbekannter XMEM-Store.');
    const /** @type {RepositoryRecord} */ r=value;
    check(typeof key==='string'&&r?.id===key&&key.length>0&&!ids.has(key),
     'Projekt-ID/Schlüssel fehlt, stimmt nicht oder ist doppelt.');ids.add(key);
    check(Number.isSafeInteger(r.revision)&&r.revision>=1&&Number.isSafeInteger(r.ordinal)&&r.ordinal>=0&&
     typeof r.deleted==='boolean','XMEM-Projektrecord beschädigt.');
    if(r.deleted){
     check(r.json===null&&r.sha256===null,'Beschädigter Tombstone.');tombstones++;
    }else{
     check(typeof r.json==='string'&&typeof r.sha256==='string','Projekt-JSON oder SHA fehlt.');
     charCount+=r.json.length;check(charCount<=16*1024*1024,'XMEM-Projektbibliothek überschreitet Speichervertrag.');
     check(await hash(r.json)===r.sha256,'Projekt-SHA-256 stimmt nicht.');
     let project;try{project=JSON.parse(r.json)}catch{fail('Projekt-JSON unlesbar.')}
     check(project&&project.id===key&&project.composer&&Array.isArray(project.composer.tracks),
      'Musikalische Projektidentität oder Tracks fehlen.');
     check(!ordinals.has(r.ordinal),'Doppelte Projektposition.');ordinals.add(r.ordinal);
     collectRefs(project);live++;
    }
    recordCount++;check(recordCount<=10000,'Zu viele XMEM-Projektrecords.');
    recordLines.push({id:r.id,revision:r.revision,ordinal:r.ordinal,deleted:r.deleted,sha256:r.sha256});
   },
   databaseEnd:async()=>{currentStore=null;currentDB=null;}
  });
  check(repoSchema&&hasHeadStore&&hasRecordStore&&head,
   'XMEM-Repository ist nicht vollständig.');
  check(head.version===2&&head.authority==='xmem-epoch-retained-test-v2'&&
   head.epoch?.version===1&&head.epoch.phase==='retained'&&typeof head.epoch.id==='string'&&
   head.epoch.id.length>0,'Nur ein vollständiger RETAINED-Epoch-v2-Head wird akzeptiert.');
  check(head.revision===manifest.xmem.revision&&head.version===manifest.xmem.headVersion&&
   head.count===manifest.xmem.count&&head.contentDigest===manifest.xmem.digest&&
   head.epoch.id===manifest.xmem.epochId&&manifest.xmem.phase==='retained',
   'Archiv-Zeuge und XMEM-Head stimmen nicht überein.');
  check(head.count===live&&live<=5000&&recordCount===ids.size,
   'XMEM-Projektanzahl oder Recordinventar widersprüchlich.');
  const ordered=recordLines.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const ledgerText=ordered.map(r=>JSON.stringify([r.id,r.revision,r.ordinal,r.deleted,r.sha256])).join('\n');
  check(await hash(ledgerText)===head.contentDigest,'XMEM-Head und Projektledger-Digest widersprechen sich.');
  if(releasedArchive){
    check(head.epoch.sourceHash===head.legacyHash&&head.epoch.backupHash===head.legacyHash&&
      typeof head.epoch.sourceDigest==='string'&&Number.isSafeInteger(head.epoch.sourceRevision)&&
      Number.isSafeInteger(head.epoch.backupLength)&&/** @type {number} */ (head.epoch.backupLength)>=0,
      'XMEM-v7: Epoch-Backup-Zeuge widerspricht der ursprünglichen Quelle');
    let witness;try{witness=JSON.parse(/** @type {StoredKey} */ (releaseWitness)[1])}catch{fail('XMEM-v7: Freigabezeuge beschädigt')}
    check(witness?.version===1&&witness.area==='melodic'&&witness.phase==='released'&&
      witness.legacyKey===XMEM_LEGACY&&witness.db===XMEM_REPO&&
      typeof witness.nonce==='string'&&!!witness.nonce&&
      witness.sourceHash===head.legacyHash&&manifest.xmem.sourceHash===head.legacyHash&&
      manifest.xmem.headVersion===2&&manifest.xmem.phase==='retained',
      'XMEM-v7: Freigabezeuge stimmt nicht zum Projektledger');
   }else check(await hash(/** @type {StoredKey} */ (legacy)[1])===head.legacyHash,'Legacy-SHA-256 passt nicht zum XMEM-Head.');
  for(const id of refs){
   check(seenSampleKeys.has(id),'Referenziertes Melodic-Sample fehlt im Archiv: '+id);
   const asset=sampleAssets.get(id);
   check(asset?.hasBlob&&asset.size>0,'Referenziertes Melodic-Sample ohne Audio-Blob: '+id);
  }
  // Target inspection does not call indexedDB.open(). Therefore no accidental
  // creation of an absent database and no mutation of the target profile.
  let /** @type {import('../ts/runtime/packageStation').RestorePreview['targetState']} */ targetState='UNKNOWN';
  if(typeof env.indexedDB?.databases==='function'){
   const databases=await env.indexedDB.databases();
   const existingRepo=databases.some(d=>d.name===XMEM_REPO);
   if(existingRepo||env.localStorage.getItem(XMEM_MARKER)!==null)targetState='EXISTING_AUTHORITY_OR_REPOSITORY';
   else if(databases.some(d=>dbKey(d.name))||localRows(env.localStorage).length||localRows(env.sessionStorage).length)
    targetState='OTHER_DATA_PRESENT';
   else targetState='EMPTY';
  }
  return Object.freeze({schema:'pkg-xmem02a-readonly-preview-v1',mode:'READ_ONLY_RESTORE_PREFLIGHT',
   archiveVerified:true,commitAllowed:false,projectCount:live,tombstoneCount:tombstones,
   archiveRecords:manifest.records,archiveDatabases:manifest.databases,
   sampleRefs:refs.size,attachedSampleRecords:attachedAssets,
   headRevision:head.revision,headVersion:head.version,epochPhase:/** @type {import('../ts/runtime/packageStation').RepositoryEpoch} */ (head.epoch).phase,legacyReleased:releasedArchive,
   ledgerSha256:head.contentDigest,targetState,
   warning:'NO RESTORE PERFORMED. Audio playback, full asset roundtrip and crash-safe commit still unverified.'});
  }finally{inPreview=false;if(!internal)busy=false}
 }

 /** The keys of the player, sorted. @param {Storage} storage @returns {StoredKey[]} */
 function localRows(storage){const /** @type {StoredKey[]} */ rows=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(dataKey(k))rows.push([k,/** @type {string} */ (storage.getItem(k))])}return rows.sort((a,b)=>a[0].localeCompare(b[0]))}
 /** @param {IDBDatabase} db @returns {DatabaseSchema} */
 function schema(db){return {name:db.name,version:db.version,stores:Array.from(db.objectStoreNames,name=>{const s=db.transaction(name).objectStore(name);return {name,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes:Array.from(s.indexNames,name=>{const i=s.index(name);return{name,keyPath:i.keyPath,unique:i.unique,multiEntry:i.multiEntry}})}})}}
 /** The record after the key `after`; null at the end. @param {IDBDatabase} db @param {string} store @param {IDBValidKey | undefined} after @param {boolean} first @returns {Promise<ArchiveRecord | null>} */
 async function nextRecord(db,store,after,first){return tx(db,store,'readonly',(s,set)=>{const q=s.openCursor(first?null:IDBKeyRange.lowerBound(after,true));q.onsuccess=()=>{const c=q.result;set(c?{key:c.primaryKey,value:c.value}:null)}})}
 // Build an index of KEYS before reading values. Unselected audio records are not
 // materialized. Follow references from selected roots, retaining one record at a time.
 /** @param {ArchiveSelection | null | undefined} selection null = no plan, everything as it is @param {WorkspaceRuntime | null} runtime @returns {Promise<ArchivePlan | null>} */
 async function selectionPlan(selection,runtime){
  if(selection==null)return null;
  const /** @type {import('../ts/runtime/packageStation').ArchiveScope} */ scope=__XenPackageSelection41.scope(selection);check(Object.values(scope.selected).some(Boolean),'Mindestens eine Rubrik auswählen.');
  if(scope.complete)return {scope,runtime};
  const initialLocal=localRows(env.localStorage),initialSession=localRows(env.sessionStorage);
  const entries=await inventory(),/** @type {PlannedRecord[]} */ rows=[],/** @type {Map<string, Map<string, PlannedRecord[]>>} */ idbByDbKey=new Map(),/** @type {(PlannedRecord | PlannedKey)[]} */ queue=[];
  const addIdb=(/** @type {string} */ dbName,/** @type {string} */ key,/** @type {PlannedRecord} */ row)=>{let m=idbByDbKey.get(dbName);if(!m){m=new Map();idbByDbKey.set(dbName,m)}const list=m.get(key)??[];list.push(row);m.set(key,list)};
  const lookupIdb=(/** @type {string} */ dbName,/** @type {string} */ key)=>idbByDbKey.get(dbName)?.get(key)??[];
  const include=(/** @type {PlannedRecord | PlannedKey} */ row)=>{if(row.included)return;row.included=true;queue.push(row)};
  const /** @type {Map<string, IDBDatabase>} */ openDbs=new Map(),/** @type {PlannedKey[]} */ locals=[],/** @type {WorkspaceRuntime} */ chosenRuntime={};
  try{
  for(const entry of entries){const db=await open(entry.name);let kept=false;try{for(const store of db.objectStoreNames){
   const keys=await tx(db,store,'readonly',(s,set)=>{const /** @type {IDBValidKey[]} */ found=[],q=s.openKeyCursor();q.onsuccess=()=>{const c=q.result;if(!c){set(found);return}found.push(c.primaryKey);c.continue()}});
   for(const key of keys){kept=true;const category=__XenPackageSelection41.recordCategory(entry.name,store,key),/** @type {PlannedRecord} */ row={db:entry.name,store,key,category,included:false};rows.push(row);if(typeof key==='string')addIdb(entry.name,key,row);if(scope.selected[category])include(row)}
  }if(kept)openDbs.set(entry.name,db);else db.close();}catch(err){try{db.close()}catch{}throw err}}
  const localRowsByStorage={local:initialLocal,session:initialSession};
  // Strictly scoped local library indices: NEVER scrape arbitrary nested `.id` values
  // from sessions, workspaces or settings, which caused generic preset/machine IDs
  // (e.g. 'emilia-nodal-carrier', 'neutral-body', 'current') to pull in the whole browser.
  /* Id of an item → the keys that contain it. */
  const /** @type {Record<'nodal' | 'entrophon' | 'bass' | 'grids', Map<string, PlannedKey[]>>} */ localLibByKind={nodal:new Map(),entrophon:new Map(),bass:new Map(),grids:new Map()};
  const addLocalLib=(/** @type {keyof typeof localLibByKind} */ kind,/** @type {unknown} */ id,/** @type {PlannedKey} */ row)=>{if(typeof id!=='string'||!id)return;const m=localLibByKind[kind],list=m.get(id)??[];list.push(row);m.set(id,list)};
  const topLevelEntryIDs=(/** @type {any} */ parsed)=>{
   if(Array.isArray(parsed))return parsed.map((/** @type {any} */ x)=>x?.id).filter(x=>typeof x==='string');
   if(parsed&&typeof parsed==='object'){
    for(const field of ['entries','clips','customTunings','instruments','presets'])if(Array.isArray(parsed[field]))return parsed[field].map((/** @type {any} */ x)=>x?.id).filter((/** @type {unknown} */ x)=>typeof x==='string');
   }
   return [];
  };
  for(const [storage,list] of /** @type {['local' | 'session', StoredKey[]][]} */ (Object.entries(localRowsByStorage)))for(const [key,text]of list){
   const category=__XenPackageSelection41.keyCategory(key),/** @type {PlannedKey} */ row={storage,key,text,category,included:false};locals.push(row);
   if(storage==='local'){
    let /** @type {keyof typeof localLibByKind | null} */ libKind=null;
    if(key==='xensonar.nodal.instruments.v1')libKind='nodal';
    else if(key==='xensonar.entrophon.instruments.v1')libKind='entrophon';
    else if(key==='xensonar-bass-clip-library-v1')libKind='bass';
    else if(/grid-tuning|grid-library/.test(key))libKind='grids';
    if(libKind){try{for(const id of topLevelEntryIDs(JSON.parse(text)))addLocalLib(libKind,id,row)}catch{}}
   }
   if(scope.selected[category])include(row);
  }
  const ASSET_DBS=['xensonar-spectral-forge-experiment-state','xensonar-spectral-forge-material-intake-v1'];
  /** Includes everything `value` refers to. @param {any} value A stored value of any kind. @param {string | null} context Database it came from; decides where its `asset:` keys lie. */
  function references(value,context){
   const seen=new WeakSet();
   /** @param {any} v @param {string[]} [path] Field names on the way to `v`. */
   function visit(v,path=[]){
    if(typeof v==='string'){
     if(!v||v.length>=2048)return;
     const last=path.at(-1),parent=path.at(-2),grandparent=path.at(-3);
     // 1. Explicit drum config & drum sample slot references
     if(last==='drumConfigId'||(last==='configId'&&parent==='selection'&&grandparent==='drumWorkspace')){
      const needed=lookupIdb('xensonar-drum-config-library',v);
      check(needed.length>0,'Verknüpftes Drum-Pattern fehlt im Browserspeicher: '+v);
      for(const row of needed)include(row);
      return;
     }
     if(last==='id'&&/^sample[1-6]$/.test(parent||'')&&grandparent==='sampleSlots'){
      const needed=lookupIdb('xensonar-melodic-samples',v);
      check(needed.length>0,'Benötigtes Drum-Sample fehlt im Browserspeicher: '+v);
      for(const row of needed)include(row);
      return;
     }
     // 2. Prefixed resource references (strictly namespace-scoped)
     if(v.startsWith('melodic-sample:')||v.startsWith('sample:')){
      const key=v.slice(v.startsWith('sample:')?7:15);
      const needed=lookupIdb('xensonar-melodic-samples',key);
      check(needed.length>0,'Benötigtes Sample fehlt im Browserspeicher: '+key);
      for(const row of needed)include(row);
      return;
     }
     if(v.startsWith('asset:')){
      const owner=ASSET_DBS.includes(/** @type {string} */ (context))?context:null;
      const needed=owner?lookupIdb(owner,v):ASSET_DBS.flatMap(db=>lookupIdb(db,v));
      check(needed.length>0,'Benötigte Audioquelle fehlt im Browserspeicher: '+v);
      for(const row of needed)include(row);
      return;
     }
     if(v.startsWith('donor-library:preset:')){
      for(const row of lookupIdb('xensonar-spectral-forge-material-intake-v1',v))include(row);
      return;
     }
     if(v.startsWith('nodal:')){
      const id=v.slice(6).split('@')[0];
      for(const row of localLibByKind.nodal.get(id)??[])include(row);
      return;
     }
     if(v.startsWith('entrophon:')){
      const id=v.slice(10).split('@')[0];
      for(const row of localLibByKind.entrophon.get(id)??[])include(row);
      return;
     }
     if(v.startsWith('custom:')){
      for(const row of localLibByKind.grids.get(v)??[])include(row);
      return;
     }
     if(v.startsWith('material:')){
      for(const row of lookupIdb('xensonar-material-library',v.slice(9)))include(row);
      return;
     }
     // 3. Explicit typed ID fields (never untyped generic strings)
     if(last==='sampleId'||last==='melodicSampleId'||last==='sourceSampleId'){
      const key=v.replace(/^(?:sample:|melodic-sample:)/,'');
      for(const row of lookupIdb('xensonar-melodic-samples',key))include(row);
      return;
     }
     if(last==='materialId'||last==='sourceMaterialId'||last==='loopMaterialId'||parent==='memberIds'||parent==='orderedIds'){
      for(const row of lookupIdb('xensonar-material-library',v))include(row);
      return;
     }
     if(last==='bassClipId'||last==='selectedBassClipId'){
      for(const row of localLibByKind.bass.get(v)??[])include(row);
      return;
     }
     if(last==='holdPatternId'){
      for(const row of lookupIdb('xensonar-thunder-hold-patterns-v1',v))include(row);
      return;
     }
     if(last==='donorPresetId'||last==='activeDonorId'){
      const key=v.startsWith('donor-library:preset:')?v:'donor-library:preset:'+v;
      for(const row of lookupIdb('xensonar-spectral-forge-material-intake-v1',key))include(row);
      return;
     }
     return;
    }
    if(!v||typeof v!=='object'||seen.has(v)||v instanceof Blob||v instanceof ArrayBuffer||ArrayBuffer.isView(v))return;
    seen.add(v);
    if(Array.isArray(v)){
     for(let i=0;i<v.length;i++)visit(v[i],path);
     return;
    }
    for(const [key,x] of Object.entries(v))if(!/^(dataBase64|base64|fileName|name|description)$/.test(key))visit(x,[...path,key]);
   }
   visit(value);
  }
  if(scope.selected.currentEditor&&runtime?.melodic)chosenRuntime.melodic=runtime.melodic;if(scope.selected.currentMain&&runtime?.main)chosenRuntime.main=runtime.main;references(chosenRuntime,null);
   for(let index=0;index<queue.length;index++){
    checkAbort();const row=queue[index];if(row.storage){try{references(JSON.parse(row.text),null)}catch(/** @type {any} */ e){if(e?.message?.startsWith('Paketstation:'))throw e}}
    else {if(['sampleMirror','sessionMirror'].includes(row.category))continue;let db=openDbs.get(row.db);if(!db){db=await open(row.db);openDbs.set(row.db,db)}let value=await tx(db,row.store,'readonly',(s,set)=>{const q=s.get(row.key);q.onsuccess=()=>set(q.result)});check(value!==undefined,'Datensatz wurde während der Sicherung geändert.');references(value,row.db);value=null}
    if(index%16===0){trace('selection-dependencies',{count:index+1});await yieldUI()}
   }
  }finally{for(const db of openDbs.values())try{db.close()}catch{}}
  scope.localDependencies={local:[],session:[]};for(const row of locals)if(row.included&&!scope.selected[row.category])scope.localDependencies[row.storage].push(row.key);
  const selectedRows=rows.filter(r=>r.included),/** @type {StoredKeys} */ selectedLocal={local:[],session:[]};for(const row of locals)if(row.included)selectedLocal[row.storage].push([row.key,row.text]);
  const includedCategories=new Set([...selectedRows.map(r=>r.category),...locals.filter(r=>r.included).map(r=>r.category)]);
  const dependencyCategories=[...includedCategories].filter(c=>!scope.selected[c]);
  trace('selection-ready',{records:selectedRows.length,count:locals.filter(r=>r.included).length});
  return {scope,runtime:chosenRuntime,rows:selectedRows,local:selectedLocal,snapshot:{local:initialLocal,session:initialSession},summary:{records:selectedRows.length,localKeys:selectedLocal.local.length+selectedLocal.session.length,dependencyCategories}};
 }
 /** Joins two versions of a library that is kept under one key, item by item. null = the text is not such a list; nothing may be guessed then.
     @param {string | null} previous @param {string} incoming @param {ImportMode} mode @returns {string | null} */
 function mergeCollectionJson(previous,incoming,mode){
  if(previous==null)return incoming;if(previous===incoming)return previous;
  let a,b;try{a=JSON.parse(previous);b=JSON.parse(incoming)}catch{return null}
  const /** @type {(v: any) => string} */ normName=v=>typeof v?.name==='string'?v.name.trim().toLocaleLowerCase():typeof v?.label==='string'?v.label.trim().toLocaleLowerCase():'';
  const /** @type {(x: any, y: any) => { id: string }[] | null} */ mergeList=(x,y)=>{
   if(!Array.isArray(x)||!Array.isArray(y))return null;
   if(!x.every(v=>v&&typeof v==='object'&&typeof v.id==='string')||!y.every(v=>v&&typeof v==='object'&&typeof v.id==='string'))return null;
   const /** @type {{ id: string }[]} */ out=[...x],byId=new Map(out.map((v,i)=>[v.id,i])),/** @type {Map<string, number>} */ byName=new Map();
   out.forEach((v,i)=>{const n=normName(v);if(n&&!byName.has(n))byName.set(n,i)});
   for(const item of y){
    if(byId.has(item.id)){
     if(mode==='differential'){const idx=/** @type {number} */ (byId.get(item.id));out[idx]=item;const n=normName(item);if(n)byName.set(n,idx)}
     continue;
    }
    const n=mode==='differential'?normName(item):'';
    if(n&&byName.has(n)){
     const idx=/** @type {number} */ (byName.get(n));byId.delete(out[idx].id);out[idx]=item;byId.set(item.id,idx);continue;
    }
    byId.set(item.id,out.length);if(n)byName.set(n,out.length);out.push(item);
   }
   return out;
  };
  if(Array.isArray(a)&&Array.isArray(b)){const rows=mergeList(a,b);return rows?JSON.stringify(rows):null}
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
   const listFields=['entries','clips','projects','presets','patterns','items','saved','sessions','customTunings'];
   const next=mode==='differential'?{...a,...b}:{...b,...a};
   let mergedAny=false;
   for(const field of listFields){
    if(Array.isArray(a[field])&&Array.isArray(b[field])){
     const rows=mergeList(a[field],b[field]);
     if(!rows)return null;
     next[field]=rows;mergedAny=true;
    }
   }
   if(mergedAny){
    if(Array.isArray(a.order)||Array.isArray(b.order)){
     const seen=new Set(),/** @type {string[]} */ order=[];
     for(const id of [...(Array.isArray(a.order)?a.order:[]),...(Array.isArray(b.order)?b.order:[])]){if(typeof id==='string'&&!seen.has(id)){seen.add(id);order.push(id)}}
     next.order=order;
    }
    return JSON.stringify(next);
   }
  }
  return null;
 }
 /** @param {string | null} previous @param {string} incoming @returns {string} */
 function mergeDependencyLocal(previous,incoming){
  if(previous==null)return incoming;if(previous===incoming)return previous;
  const merged=mergeCollectionJson(previous,incoming,'differential');
  if(merged!=null)return merged;
  fail('Benötigte Bibliothek unterscheidet sich im Zielbrowser. Die zugehörige Rubrik ausdrücklich mit auswählen.');
 }
 /** @returns {CompactPcmApi | null} */
 function getCompactApi(){try{if(typeof __XenCompactPcmV1!=='undefined')return __XenCompactPcmV1}catch{}return env.__XenCompactPcmV1??null}
 /** The same record with less PCM, where a sound carries channels that can be calculated.
     @template {ArchiveRecord | null} Row @param {string} dbName @param {string} storeName @param {Row} row @param {boolean | null} stripWaveHistory @returns {Row | ArchiveRecord} */
 function compactRecordForExport(dbName,storeName,row,stripWaveHistory,dropWaveMeta=false){
  const compactApi=getCompactApi();
  if(!compactApi||!row||!row.value||typeof row.value!=='object')return row;
  if((dbName==='xensonar-spectral-forge-material-intake-v1'||dbName==='xensonar-spectral-forge-experiment-state')&&storeName==='records'&&String(row.key).startsWith('asset:')&&row.value.value&&typeof row.value.value==='object'){
   const res=compactApi.compactIfRedundant(row.value.value,{stripWaveHistory,stripWaveMeta:dropWaveMeta});
   if(res.changed)return {key:row.key,value:{...row.value,value:res.value}};
  }
  if(dbName==='xensonar.fractalia.material-experiments'&&storeName==='states'&&row.value.source&&typeof row.value.source==='object'){
   const res=compactApi.compactIfRedundant(row.value.source,{stripWaveHistory,stripWaveMeta:dropWaveMeta});
   if(res.changed)return {key:row.key,value:{...row.value,source:res.value}};
  }
  return row;
 }
 /** The donor now points to the shorter sound; its mask is all of it. @param {DonorRow} presetRow @param {TrimmedAsset} trimmed */
 function rewriteDonorPresetForTrimmed(presetRow,trimmed){
  const v=presetRow.value;
  return {...presetRow,value:{...v,assetId:trimmed.assetId,durationSec:trimmed.durationSec,selectionStartSec:0,selectionDurationSec:trimmed.durationSec,
   source:{...(v.source??{}),durationSec:trimmed.durationSec,sourceAsset:{__materialIntakeAssetRef:trimmed.assetId}},
   selection:{...(v.selection??{}),detailViewport:{startSec:0,durationSec:trimmed.durationSec},fineLoopRange:{startSec:0,durationSec:trimmed.durationSec}}}};
 }
 /** Writes a package. It stops as soon as something stored has changed since the plan was made.
     @param {ArchiveSink} sink @param {WorkspaceRuntime | null} [runtime] @param {() => void} [validate] Throws when a store was written to meanwhile.
     @param {ArchivePlan | null} [plan] null = everything @param {import('../ts/runtime/packageStation').ArchiveMeta | null} [meta] @returns {Promise<ArchiveFile>} */
 async function writeArchive(sink,runtime=null,validate=()=>{},plan=null,meta=null){
  const label=meta?.label||'Export',isRollback=!!meta?.isRollback;
  const xmem=globalThis.__XMEM_MR03_ENABLE_MELODIC__===true?await xmemWitness():null;
  if(globalThis.__XMEM_MR03_ENABLE_MELODIC__===true)check(xmem?.active&&xmem?.headVersion===2&&xmem.phase==='retained',
    'MR03C Melodic IDB must be active, retained and independently verified.');
  check(!plan?.xmem||xmemSame(plan.xmem,xmem),'XMEM-Repository seit der Auswahl verändert.');
  const w=await writer(sink,label),allLocal=localRows(env.localStorage),allSession=localRows(env.sessionStorage),allDBs=await inventory(),partial=plan&&!plan.scope.complete,local=partial?/** @type {PartialArchivePlan} */ (plan).local.local:allLocal,session=partial?/** @type {PartialArchivePlan} */ (plan).local.session:allSession,dbs=partial?allDBs.filter(d=>/** @type {PartialArchivePlan} */ (plan).rows.some(r=>r.db===d.name)):allDBs;
  if(partial)check(JSON.stringify(/** @type {PartialArchivePlan} */ (plan).snapshot.local)===JSON.stringify(allLocal)&&JSON.stringify(/** @type {PartialArchivePlan} */ (plan).snapshot.session)===JSON.stringify(allSession),'Arbeitsstand wurde während der Sicherung geändert.');
  const xmemArchived=!!xmem?.active&&xmem.available&&dbs.some(d=>d.name===XMEM_REPO);
  const headerVersion=xmemArchived?6:(plan?5:4);
   const /** @type {import('../ts/runtime/packageFormat').ArchivedMelodicRepository | undefined} */ xmemArchive=xmemArchived?{schema:1,db:XMEM_REPO,active:xmem.active,released:!!xmem.released,sourceHash:xmem.legacyHash,
   revision:xmem.revision,digest:xmem.digest,count:xmem.count,headVersion:xmem.headVersion,
   epochId:xmem.epochId,phase:xmem.phase}:undefined;
  await w.json({kind:'header',schema:'xensonar.browser-workspace',version:headerVersion,
   createdAt:new Date().toISOString(),databases:dbs.length,scope:plan?.scope??(xmemArchived?__XenPackageSelection41.scope(__XenPackageSelection41.all()):undefined),xmem:xmemArchive});
  await w.json({kind:'storage'});await encode(w,{local,session});
  await w.json({kind:'runtime'});await encode(w,plan?plan.runtime:runtime);
  const compactApi=getCompactApi();
  const stripWaveHistory=partial&&!plan.scope.selected.recovery;
  for(const entry of dbs){checkAbort();const db=await open(entry.name);try{
   await w.json({kind:'database',schema:schema(db)});stats.databases++;trace('database-start',{count:stats.databases});
   for(const store of db.objectStoreNames){await w.json({kind:'store',name:store});let /** @type {IDBValidKey | undefined} */ after,first=true,count=0;
    const emitRecord=async (/** @type {ArchiveRecord} */ rec)=>{await w.json({kind:'record'});await encode(w,rec);stats.records++;count++;if(count%8===0){trace('records-written',{records:stats.records,bytes:stats.bytes});await yieldUI()}};
    const selected=partial?/** @type {PartialArchivePlan} */ (plan).rows.filter(r=>r.db===entry.name&&r.store===store):null;
    if(partial&&entry.name==='xensonar-spectral-forge-material-intake-v1'&&store==='records'&&!plan.scope.selected.unusedAssets&&compactApi?.trimDonorAssetForSelection){
     const /** @type {PlannedRecord[]} */ workspaceItems=[],/** @type {PlannedRecord[]} */ presetItems=[],/** @type {PlannedRecord[]} */ assetItems=[],/** @type {PlannedRecord[]} */ otherItems=[];
     for(const item of /** @type {PlannedRecord[]} */ (selected)){
      const ks=String(item.key);
      if(ks.startsWith('workspace:'))workspaceItems.push(item);
      else if(ks.startsWith('donor-library:preset:'))presetItems.push(item);
      else if(ks.startsWith('asset:'))assetItems.push(item);
      else otherItems.push(item);
     }
     const /** @type {Set<unknown>} */ protectedAssets=new Set();
     for(const item of workspaceItems){
      const value=await tx(db,store,'readonly',(s,set)=>{const q=s.get(item.key);q.onsuccess=()=>set(q.result)});
      check(value!==undefined,'Datensatz wurde während der Sicherung geändert.');
      const ref=value?.value?.source?.sourceAsset?.__materialIntakeAssetRef;
      if(typeof ref==='string'&&ref.startsWith('asset:'))protectedAssets.add(ref);
      await emitRecord({key:item.key,value});
     }
     const /** @type {Map<string, { key: IDBValidKey, row: DonorRow }[]>} */ presetsByAsset=new Map();
     for(const item of presetItems){
      const value=await tx(db,store,'readonly',(s,set)=>{const q=s.get(item.key);q.onsuccess=()=>set(q.result)});
      check(value!==undefined,'Datensatz wurde während der Sicherung geändert.');
      const assetId=value?.value?.assetId;
      if(typeof assetId==='string'&&assetId.startsWith('asset:')&&!protectedAssets.has(assetId)&&value?.value?.selection?.fineLoopRange){
       const list=presetsByAsset.get(assetId)??[];list.push({key:item.key,row:value});presetsByAsset.set(assetId,list);
      }else await emitRecord({key:item.key,value});
     }
     const /** @type {Set<unknown>} */ writtenAssets=new Set(),/** @type {Set<unknown>} */ handledAssets=new Set();
     for(const [assetId,entries] of presetsByAsset.entries()){
      checkAbort();handledAssets.add(assetId);
      let /** @type {AssetRow | null} */ assetRow=await tx(db,store,'readonly',(s,set)=>{const q=s.get(assetId);q.onsuccess=()=>set(q.result)});
      check(assetRow!==undefined,'Datensatz wurde während der Sicherung geändert.');
      const rawAsset=assetRow?.value;
      const canTrimAll=!!rawAsset&&entries.every(p=>compactApi.shouldTrimDonorAsset(rawAsset,p.row.value.selection.fineLoopRange));
      if(canTrimAll){
       for(const p of entries){
        const trimmed=/** @type {TrimmedAsset} */ (compactApi.trimDonorAssetForSelection(rawAsset,p.row.value.selection.fineLoopRange));
        if(!writtenAssets.has(trimmed.assetId)){
         writtenAssets.add(trimmed.assetId);
         await emitRecord({key:trimmed.assetId,value:{...assetRow,id:trimmed.assetId,value:trimmed.asset}});
        }
        await emitRecord({key:p.key,value:rewriteDonorPresetForTrimmed(p.row,trimmed)});
       }
      }else{
       if(!writtenAssets.has(assetId)){
        writtenAssets.add(assetId);
        await emitRecord(compactRecordForExport(entry.name,store,{key:assetId,value:assetRow},true,true));
       }
       for(const p of entries)await emitRecord({key:p.key,value:p.row});
      }
      assetRow=null;
     }
     for(const item of [...assetItems,...otherItems]){
      if(handledAssets.has(item.key)||writtenAssets.has(item.key))continue;
      const value=await tx(db,store,'readonly',(s,set)=>{const q=s.get(item.key);q.onsuccess=()=>set(q.result)});
      check(value!==undefined,'Datensatz wurde während der Sicherung geändert.');
      if(String(item.key).startsWith('asset:'))writtenAssets.add(item.key);
      await emitRecord(compactRecordForExport(entry.name,store,{key:item.key,value},stripWaveHistory,false));
     }
    }else{
     while(true){let /** @type {ArchiveRecord | null} */ row;if(partial){const item=/** @type {PlannedRecord[]} */ (selected)[count];if(!item)break;const value=await tx(db,store,'readonly',(s,set)=>{const q=s.get(item.key);q.onsuccess=()=>set(q.result)});check(value!==undefined,'Datensatz wurde während der Sicherung geändert.');row={key:item.key,value}}
      else row=await nextRecord(db,store,after,first);
      if(!row)break;after=row.key;first=false;row=compactRecordForExport(entry.name,store,row,stripWaveHistory,false);await emitRecord(row);row=null}
    }
    await w.json({kind:'store-end',count});
   }await w.json({kind:'database-end'});
  }finally{db.close()}}
  check(JSON.stringify(allLocal)===JSON.stringify(localRows(env.localStorage))&&JSON.stringify(allSession)===JSON.stringify(localRows(env.sessionStorage)),isRollback?'Arbeitsstand wurde während der Sicherung geändert. Bitte erneut versuchen.':'Arbeitsstand wurde während der Sicherung geändert. Bitte erneut sichern.');
  check(JSON.stringify((await inventory()).map(d=>d.name))===JSON.stringify(allDBs.map(d=>d.name)),'Datenbankinventar wurde während der Sicherung geändert.');
  if(xmem)check(xmemSame(xmem,await xmemWitness()),isRollback?'XMEM-Repository während der Rückfallsicherung verändert; Import abgebrochen.':'XMEM-Repository während der Paketsicherung verändert; Export verworfen.');
  await w.json({kind:'end',databases:stats.databases,records:stats.records});validate();
  const saved=await w.finish();
  if(xmem)check(xmemSame(xmem,await xmemWitness()),isRollback?'XMEM-Repository während der Rückfallsicherung verändert; Import abgebrochen.':'XMEM-Repository während der Paketsicherung verändert; Export verworfen.');
  return saved;
 }
 // First pass validates all framing/checksums/structure with no decoded PCM allocation.
 // Second pass restores ONE record at a time. IDs and reference strings are untouched.
 /** Second step of trust: reads a whole package and throws at the first contradiction. Without a visitor nothing is kept of the
     records; with one it receives them in order, after the checks before each of them. What is inside a record stays unchecked.
     @param {ArchiveSource} src @param {import('../ts/runtime/packageStation').ArchiveVisitor | null} [apply] @returns {Promise<ArchiveContents>} */
 async function walk(src,apply=null){const r=reader(src);await r.init();let /** @type {ArchiveFrame} */ f=await r.next(),/** @type {ArchiveHeader} */ header=f.value;
  check(f.tag===1&&header.kind==='header'&&header.schema==='xensonar.browser-workspace'&&[4,5,6].includes(header.version),'Unbekannte Paketversion.');
  if(header.version>=5){check(header.scope?.version===1,'Inhaltsauswahl fehlt.');const normalized=__XenPackageSelection41.scope(header.scope.selected);check(normalized.complete===header.scope.complete,'Inhaltsauswahl ist widersprüchlich.');for(const name of /** @type {const} */ (['local','session']))check(Array.isArray(header.scope.localDependencies?.[name]??[]),'Ungültige Bibliotheksabhängigkeiten.')}
  if(header.version>=6)check(header.xmem?.schema===1&&header.xmem.db===XMEM_REPO&&
   Number.isSafeInteger(header.xmem.revision)&&typeof header.xmem.digest==='string'&&
   Number.isSafeInteger(header.xmem.count)&&typeof header.xmem.active==='boolean'&&
    header.xmem.released!==true,
    'XMEM-Archivkopf beschädigt oder unvollständig.');
  const /** @type {Set<string>} */ names=new Set(),/** @type {DatabaseSchema[]} */ schemas=[];let databases=0,records=0,/** @type {DatabaseSchema | null} */ current=null,/** @type {string | null} */ store=null,count=0,/** @type {StoredKeys | null} */ storage=null,/** @type {WorkspaceRuntime | null} */ runtime=null;
  f=await r.next();check(f.value?.kind==='storage','Speicherinventar fehlt.');storage=await decode(r,true);
  check(storage&&/** @type {const} */ (['local','session']).every(k=>Array.isArray(/** @type {any} */ (storage)[k])&&/** @type {any} */ (storage)[k].every((/** @type {unknown} */ a)=>Array.isArray(a)&&a.length===2&&dataKey(a[0])&&typeof a[1]==='string')),'Ungültiger Browserspeicher.');
  for(const k of /** @type {const} */ (['local','session']))check(new Set(storage[k].map(a=>a[0])).size===storage[k].length,'Doppelte Speicherschlüssel.');
  f=await r.next();check(f.value?.kind==='runtime','Aktueller Arbeitsstand fehlt.');runtime=await decode(r,!!apply);
  while(true){f=await r.next();check(f.tag===1,'Unerwarteter Datenblock.');const /** @type {import('../ts/runtime/packageFormat').ArchiveSection} */ v=f.value;
   if(v.kind==='database'){
    check(!current&&dbKey(v.schema?.name)&&!names.has(v.schema.name),'Ungültige oder doppelte Datenbank.');names.add(v.schema.name);current=v.schema;schemas.push(current);
    check(Number.isSafeInteger(current.version)&&current.version>=1&&Array.isArray(current.stores),'Ungültiges Datenbankschema.');
    const sn=new Set();for(const s of current.stores){check(s&&typeof s.name==='string'&&!sn.has(s.name)&&Array.isArray(s.indexes),'Ungültiger Objektspeicher.');sn.add(s.name);check(s.keyPath===null||typeof s.keyPath==='string'||Array.isArray(s.keyPath)&&s.keyPath.every(x=>typeof x==='string'),'Ungültiger Schlüsselpfad.');check(typeof s.autoIncrement==='boolean','Ungültiger Schlüsselgenerator.');const ix=new Set();for(const i of s.indexes){check(typeof i.name==='string'&&!ix.has(i.name)&&typeof i.unique==='boolean'&&typeof i.multiEntry==='boolean','Ungültiger Index.');ix.add(i.name)}}
    current._stores=new Set();await apply?.database?.(current);databases++;trace('database-validated',{count:databases});
   }else if(v.kind==='store'){
    check(current&&!store&&current.stores.some(x=>x.name===v.name)&&!/** @type {Set<string>} */ (current._stores).has(v.name),'Ungültige Speicherreihenfolge.');store=v.name;/** @type {Set<string>} */ (current._stores).add(store);count=0;await apply?.store?.(store);
   }else if(v.kind==='record'){
    check(current&&store!==null,'Datensatz außerhalb eines Speichers.');const row=await decode(r,!!apply);if(apply){check(row&&Object.hasOwn(row,'key')&&Object.hasOwn(row,'value'),'Ungültiger Datensatz.');await apply.record(row)}records++;count++;if(records%8===0){trace('records-validated',{records,bytes:r.offset});await yieldUI()}
   }else if(v.kind==='store-end'){check(store!==null&&v.count===count,'Anzahl der Datensätze stimmt nicht.');store=null}
   else if(v.kind==='database-end'){check(current&&store===null&&/** @type {Set<string>} */ (current._stores).size===current.stores.length,'Datenbank unvollständig.');await apply?.databaseEnd?.();current=null}
   else if(v.kind==='end'){check(!current&&store===null&&v.databases===databases&&v.records===records&&header.databases===databases,'Archivinventar stimmt nicht.');break}
   else fail('Unbekannter Archivabschnitt.');
  }
  f=await r.next();check(f.tag===3,'Archivabschluss fehlt.');
  if(header.version>=6){
    check(names.has(XMEM_REPO),'XMEM-Archiv ohne kanonisches Repository.');
    if(/** @type {import('../ts/runtime/packageFormat').ArchivedMelodicRepository} */ (header.xmem).active){
     check(storage.local.some(([k])=>k===XMEM_MARKER),
       'XMEM-Archiv ohne Authority-Marker.');
     if(header.version===7)check(
       storage.local.some(([k])=>k==='xensonar.xmem.release01.melodic.v1')&&
       !storage.local.some(([k])=>k===XMEM_LEGACY),
       'XMEM-v7 braucht kleinen Freigabezeugen statt Legacy-JSON.');
     else check(storage.local.some(([k])=>k===XMEM_LEGACY),
       'XMEM-v6-Archiv ohne originale Legacy-Rückfallquelle.');
    }
   }
  return {version:header.version,storage,runtime,databases,records,names:[...names],schemas,scope:header.scope??null,xmem:header.xmem??null};
 }
 function resetStats(){for(const k of /** @type {(keyof typeof stats)[]} */ (Object.keys(stats)))stats[k]=0}
 /** @param {'export' | 'rollback'} name @param {WorkspaceRuntime | null} runtime @param {() => void} validate @param {ArchivePlan | null} [plan] */
 async function exportSpool(name,runtime,validate,plan){resetStats();const isRollback=name==='rollback';const out=await spool(name,true);try{return await writeArchive(out,runtime,validate,plan,{label:isRollback?'Rückfallsicherung':'Export',isRollback})}catch(e){await out.abort();throw e}}
 /** @param {string | undefined} label */
 function filename(label){return (String(label||'XenSonar_Workspace').replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,90)||'XenSonar_Workspace')+'_'+new Date().toISOString().replace(/[:.]/g,'-')+'.xenpack'}
 /** Browser without a file to write to: the player saves the package in parts of 32 MiB. @param {ArchiveFile} src @param {string} name */
 async function multipart(src,name){
  check(dialog,'Browser ohne Dateistream benötigt den Paketstationsdialog.');trace('multipart-download',{bytes:src.size});
  const limit=32*1024*1024,parts=Math.ceil(src.size/limit);dialog.cancel.disabled=false;
  for(let i=0;i<parts;i++){
   checkAbort();const blob=await src.slice(i*limit,Math.min(limit,src.size-i*limit)),url=URL.createObjectURL(blob);
   try{await /** @type {Promise<void>} */ (new Promise((resolve,reject)=>{
    /** @type {StationDialog} */ (dialog).text.textContent='Save part '+(i+1)+' / '+parts+' · Select all parts together when importing.';
    const link=env.document.createElement('a');link.textContent='Save part '+(i+1)+' and continue';link.href=url;link.download=name+'.'+String(i+1).padStart(4,'0');link.style.cssText='display:block;margin:15px 0;color:#6de8ee';
    link.onclick=()=>{link.style.pointerEvents='none';setTimeout(()=>{link.remove();resolve()},1000)};/** @type {StationDialog} */ (dialog).actions.prepend(link);/** @type {StationDialog} */ (dialog).cancel.onclick=()=>{aborted=true;link.remove();reject(Error('Paketstation: Download abgebrochen.'))};
   }))}finally{URL.revokeObjectURL(url)}
  }
 }
 /** Exports: choose the file, collect the state, plan, write, read again completely. Starts over when something was saved
     meanwhile. @param {import('../ts/runtime/packageStation').ArchiveExportOptions} [options] @returns {Promise<import('../ts/runtime/packageStation').ArchiveExportResult>} */
 async function prepare(options={}){
  if(__xmemRootPilotEarly())throw Error('XMEM-MR03C Root-IDB pilot: Product backup is blocked.');
  if(globalThis.__XMEM_MR03_ENABLE_MELODIC__===true){
   check(options.__allowXmemLabExport===true&&options.confirmTestExport===true,'MR03C: Produkt-Backup ist gesperrt; nur ausdrücklich bestätigter Testexport ohne Restore-Freigabe.');
   check(options.selection==null||__XenPackageSelection41.scope(options.selection).complete,'MR03C: selektive XMEM-Projektsicherung ist noch gesperrt.');
  }
  if(options.selection!=null)check(Object.values(__XenPackageSelection41.normalize(options.selection)).some(Boolean),'Mindestens eine Rubrik auswählen.');
  check(!busy,'Ein Vorgang läuft bereits.');busy=true;aborted=false;const done=progress('Package Station · Backup');hooks.trace?.begin('export');trace('operation-begin');
  let /** @type {ArchiveFile | undefined} */ saved,/** @type {FileSystemFileHandle | null} */ chosen=options._chosen??null;
  try{
   // Must be invoked while the header button's user activation is still alive.
   if(!chosen&&typeof env.showSaveFilePicker==='function')chosen=await env.showSaveFilePicker({suggestedName:filename(options.packageLabel),types:[{description:'XenSonar workspace',accept:{'application/octet-stream':['.xenpack']}}]});
   trace('snapshot-flush');await hooks.flush?.(options.selection);await yieldUI();const runtime=await hooks.capture?.(options.selection)??null;
   let plan;
   let writes=0;const proto=/** @type {any} */ (env.IDBObjectStore?.prototype),/** @type {Record<string, Function>} */ originals={};if(proto)for(const method of ['add','put','delete','clear']){originals[method]=proto[method];proto[method]=/** @this {IDBObjectStore} @param {any[]} args */ function(...args){if(dbKey(this.transaction.db.name))writes++;return originals[method].apply(this,args)}}
   try{
    plan=await selectionPlan(options.selection,runtime);
    if(chosen){resetStats();const stream=await chosen.createWritable();let position=0;const /** @type {ArchiveSink} */ sink={async write(bytes){checkAbort();await stream.write(bytes);position+=bytes.byteLength},async close(){await stream.close();const file=await /** @type {FileSystemFileHandle} */ (chosen).getFile();return {...source(file),kind:/** @type {const} */ ('direct'),size:position,remove:async()=>{}}},abort:async()=>{try{await stream.abort()}catch{}}};
     try{saved=await writeArchive(sink,runtime,()=>check(writes===0,'Arbeitsstand wurde während der Sicherung geändert.'),plan)}catch(e){await sink.abort();throw e}
    }else saved=await exportSpool('export',runtime,()=>check(writes===0,'Arbeitsstand wurde während der Sicherung geändert.'),plan);
    check(writes===0,'Datenbank wurde während der Sicherung geändert. Bitte nach Abschluss laufender Speichervorgänge erneut sichern.')}finally{if(proto)for(const [k,v]of Object.entries(originals))proto[k]=v}
   trace('archive-written-'+saved.kind,{bytes:saved.size,records:stats.records});trace('archive-verify',{bytes:saved.size,records:stats.records});const verified=await walk(saved);
   let semantic=null;
   if(globalThis.__XMEM_MR03_ENABLE_MELODIC__===true){
    const virtualFile={size:saved.size,slice:(/** @type {number} */ start,/** @type {number} */ end)=>({arrayBuffer:async()=> (await /** @type {ArchiveFile} */ (saved).slice(start,end-start)).arrayBuffer()})};
    semantic=await previewRestore(/** @type {any} */ (virtualFile),true);
    check(semantic.archiveVerified&&semantic.commitAllowed===false&&
       semantic.projectCount===/** @type {import('../ts/runtime/packageFormat').ArchivedMelodicRepository} */ (verified.xmem).count&&semantic.epochPhase==='retained',
       'MR03C: source/archived Melodic ledger divergence, export refused.');
   }
   const name=filename(globalThis.__XMEM_MR03_ENABLE_MELODIC__===true?'XMEM_MR03C_TEST_EXPORT_ONLY_RESTORE_NOT_APPROVED':options.packageLabel);
   const summary={records:verified.records,databases:verified.databases,complete:!plan||plan.scope.complete,dependencyCategories:plan?.summary?.dependencyCategories??[]};
   if(saved.kind==='direct'){trace('backup-verified',{bytes:saved.size,records:verified.records});hooks.trace?.finish({bytes:saved.size,records:verified.records});return {saved:true,byteLength:saved.size,filename:/** @type {FileSystemFileHandle} */ (chosen).name,summary,statusMessage:semantic?'XMEM MR03C TEST EXPORT ONLY — RESTORE NOT APPROVED.':undefined}}
   if(saved.kind==='opfs'){
    const url=URL.createObjectURL(saved.file);trace('backup-verified',{bytes:saved.size,records:verified.records});hooks.trace?.finish({bytes:saved.size,records:verified.records});
    return {download:{url,byteLength:saved.size,filename:name,extension:'.xenpack',createdAt:new Date().toISOString(),summary},summary,statusMessage:semantic?'XMEM MR03C TEST EXPORT ONLY — RESTORE NOT APPROVED.':plan&&!plan.scope.complete?'Selected workspace content verified.':'Full workspace backup verified.'};
   }
   if(saved.size<=32*1024*1024){const blob=await saved.slice(0,saved.size),url=URL.createObjectURL(blob);await saved.remove();trace('backup-verified',{bytes:saved.size,records:verified.records});hooks.trace?.finish({bytes:saved.size,records:verified.records});return {download:{url,byteLength:blob.size,filename:name,extension:'.xenpack',createdAt:new Date().toISOString(),summary},summary,statusMessage:semantic?'XMEM MR03C TEST EXPORT ONLY — RESTORE NOT APPROVED.':undefined}}
   await multipart(saved,name);await saved.remove();trace('backup-verified',{bytes:saved.size,records:verified.records});hooks.trace?.finish({bytes:saved.size,records:verified.records});return {saved:true,byteLength:saved.size,summary,statusMessage:'All backup parts downloaded.'};
  }catch(/** @type {any} */ e){if(saved)await saved.remove().catch(()=>{});if(e?.name==='AbortError'){trace('operation-cancelled');hooks.trace?.fail(e);return {cancelled:true}}
   if(/während der Sicherung geändert/.test(String(e?.message))&&(options._retry??0)<2){trace('snapshot-retry');hooks.trace?.fail(e);await new Promise(r=>setTimeout(r,500));done();busy=false;return await prepare({...options,_retry:(options._retry??0)+1,_chosen:chosen})}
   trace('operation-failed');hooks.trace?.fail(e);throw e}finally{done();busy=false}
 }
 /** @param {ArchiveSource} src @param {string} name */
 async function copyTo(src,name,label='Übernehme Paket'){const out=await spool(name,true);let copied=0;try{for(let i=0;i<src.size;i+=CHUNK){checkAbort();const part=await src.read(i,Math.min(CHUNK,src.size-i));await out.write(part);copied+=part.byteLength;if(dialog&&Date.now()-lastProgress>150){lastProgress=Date.now();dialog.text.textContent=label+' · '+fmtBytes(copied)+' / '+fmtBytes(src.size)}}return await out.close()}catch(e){await out.abort();throw e}}
 const SCOPED_UNDO='undo',SCOPED_META='scoped-rollback';
 async function clearScopedUndo(){
  await transportIO('chunks','readwrite',s=>s.delete(IDBKeyRange.bound([SCOPED_UNDO,0],[SCOPED_UNDO,Number.MAX_SAFE_INTEGER])));
  await transportIO('files','readwrite',s=>s.delete(SCOPED_META));
 }
 async function captureScopedRollbackMeta(){
  const /** @type {import('../ts/runtime/packageStation').TransportRuntime | undefined} */ prevRuntime=await transportIO('files','readonly',(s,set)=>{const q=s.get('runtime');q.onsuccess=()=>set(q.result)});
  await transportIO('files','readwrite',s=>s.put({name:SCOPED_META,value:{
   local:localRows(env.localStorage),
   session:localRows(env.sessionStorage),
   runtime:prevRuntime?.value??null,
   hasRuntime:!!prevRuntime,
   runtimeMarked:!!env.localStorage.getItem(RUNTIME)
  }}));
 }
 /** @returns {ArchiveUndo} */
 function createScopedUndo(){
  let seq=0;
  async function push(/** @type {UndoEntry} */ entry){const n=seq++;await transportIO('chunks','readwrite',s=>s.put({name:SCOPED_UNDO,n,...entry}))}
  return {
   put:(db,store,key,value,keyPath)=>push({op:'put',db,store,key,value,keyPath}),
   del:(db,store,key)=>push({op:'delete',db,store,key})
  };
 }
 /** Undoes a scoped import, last step first, then the keys. */
 async function rollbackScoped(){
  const seqs=await transportIO('chunks','readonly',(s,set)=>{
   const /** @type {number[]} */ out=[],q=s.openKeyCursor(IDBKeyRange.bound([SCOPED_UNDO,0],[SCOPED_UNDO,Number.MAX_SAFE_INTEGER]));
   q.onsuccess=()=>{const c=q.result;if(!c){set(out);return}out.push(/** @type {[string, number]} */ (c.primaryKey)[1]);c.continue()};
  });
  const existing=new Set((await inventory()).map(d=>d.name));
  let /** @type {IDBDatabase | null} */ curDB=null,/** @type {string | null} */ curName=null;
  try{
   for(let i=seqs.length-1;i>=0;i--){
    const /** @type {UndoEntry | undefined} */ entry=await transportIO('chunks','readonly',(s,set)=>{const q=s.get([SCOPED_UNDO,seqs[i]]);q.onsuccess=()=>set(q.result)});
    if(!entry||!existing.has(entry.db))continue;
    if(curName!==entry.db){curDB?.close();curDB=await open(entry.db);curName=entry.db}
    if(!/** @type {IDBDatabase} */ (curDB).objectStoreNames.contains(entry.store))continue;
    if(entry.op==='delete'){
     await tx(/** @type {IDBDatabase} */ (curDB),entry.store,'readwrite',s=>s.delete(entry.key));
    }else if(entry.op==='put'){
     await tx(/** @type {IDBDatabase} */ (curDB),entry.store,'readwrite',s=>entry.keyPath===null?s.put(entry.value,entry.key):s.put(entry.value));
    }
   }
  }finally{curDB?.close()}
  const /** @type {ScopedRollback | undefined} */ meta=await transportIO('files','readonly',(s,set)=>{const q=s.get(SCOPED_META);q.onsuccess=()=>set(q.result)});
  if(meta?.value){
   for(const [storage,rows] of /** @type {[Storage, StoredKey[]][]} */ ([[env.localStorage,meta.value.local],[env.sessionStorage,meta.value.session]])){
    for(const [key] of localRows(storage))storage.removeItem(key);
    for(const [key,value] of rows)storage.setItem(key,value);
   }
   await transportIO('files','readwrite',s=>{if(meta.value.hasRuntime)s.put({name:'runtime',value:meta.value.runtime});else s.delete('runtime')});
   if(meta.value.runtimeMarked)env.localStorage.setItem(RUNTIME,'1');else env.localStorage.removeItem(RUNTIME);
  }
  await clearScopedUndo();
 }
 /** Writes a package into the stores: first a complete check, then record by record.
     @param {ArchiveSource} src @param {ImportMode} [mode] @param {ArchiveUndo | null} [undo] null = a complete package of the old state exists @returns {Promise<ArchiveContents>} */
 async function applyArchive(src,mode='replace',undo=null){
  if(__xmemRootPilotEarly()||globalThis.__XMEM_MR03_ENABLE_MELODIC__===true)throw Error('XMEM-MR03C APPLY BLOCKED: never mutate a selected IDB authority.');
  check(['replace','merge','differential'].includes(mode),'Unbekannter Importmodus.');
  resetStats();
  // A COMPLETE validation pass precedes deleting or changing any application data.
  const valid=await walk(src);if(valid.version>=6)throw Error('XMEM-MR03C APPLY BLOCKED: v6/v7 IDB restore owner is not accepted.');
  const existing=new Set((await inventory()).map(d=>d.name));
  /* `walk` opens a database and names a store before it hands over the first record; only between two databases they are null. */
  let /** @type {IDBDatabase} */ db=/** @type {any} */ (null),/** @type {string} */ storeName=/** @type {any} */ (null),/** @type {DatabaseSchema} */ activeSchema=/** @type {any} */ (null),/** @type {Map<string, IDBValidKey> | null} */ storeNameIndex=null;
  const partial=valid.scope&&!valid.scope.complete,selected=/** @type {ArchiveSelection} */ (valid.scope?.selected);
  const NAME_MATCH_STORES=new Set(['forgeProjects','canonicalForgeProjects','customStamps','drumConfigs','patterns','plans']);
  const /** @type {(v: any) => string} */ normName=v=>typeof v?.name==='string'?v.name.trim().toLocaleLowerCase():'';
  /** Empties a store, or only the records of the ticked kinds. @param {IDBDatabase} storeDB @param {string} name */
  async function prune(storeDB,name){
   if(mode!=='replace')return;
   if(!partial){await tx(storeDB,name,'readwrite',s=>s.clear());return}
   if(!undo){
    await tx(storeDB,name,'readwrite',s=>{const q=s.openKeyCursor();q.onsuccess=()=>{const c=q.result;if(!c)return;const category=__XenPackageSelection41.recordCategory(storeDB.name,name,c.primaryKey);if(category!=='unusedAssets'&&selected[category])s.delete(c.primaryKey);c.continue()}});
    return;
   }
   const /** @type {{ keys: IDBValidKey[], kp: StoreSchema['keyPath'] }} */ found=await tx(storeDB,name,'readonly',(s,set)=>{const /** @type {IDBValidKey[]} */ keys=[],kp=s.keyPath,q=s.openKeyCursor();q.onsuccess=()=>{const c=q.result;if(!c){set({keys,kp});return}const category=__XenPackageSelection41.recordCategory(storeDB.name,name,c.primaryKey);if(category!=='unusedAssets'&&selected[category])keys.push(c.primaryKey);c.continue()}});
   for(const k of found.keys){
    const prev=await tx(storeDB,name,'readonly',(s,set)=>{const q=s.get(k);q.onsuccess=()=>set(q.result)});
    if(prev!==undefined){await undo.put(storeDB.name,name,k,prev,found.kp);await tx(storeDB,name,'readwrite',s=>s.delete(k))}
   }
  }
  /* What happens to the keys; decided completely before the first store is touched. */
  const /** @type {{ storage: Storage, name: string, remove: string[], rows: StoredKey[] }[]} */ storagePlan=/** @type {[Storage, StoredKey[], string][]} */ ([[env.localStorage,valid.storage.local,'local'],[env.sessionStorage,valid.storage.session,'session']]).map(([storage,rows,name])=>{
   if(mode==='replace'){
    return {storage,name,remove:localRows(storage).filter(([key])=>!partial||selected[__XenPackageSelection41.keyCategory(key)]).map(([key])=>key),rows:rows.map(([key,value])=>[key,partial&&!selected[__XenPackageSelection41.keyCategory(key)]?mergeDependencyLocal(storage.getItem(key),value):value])};
   }
   const /** @type {StoredKey[]} */ resolved=[];
   for(const [key,value] of rows){
    const prev=storage.getItem(key);
    if(prev==null){resolved.push([key,value]);continue}
    if(prev===value)continue;
    const merged=mergeCollectionJson(prev,value,mode);
    if(merged!=null){resolved.push([key,merged]);continue}
    if(mode==='merge'){continue}
    // differential: update selected non-collection keys; preserve unselected local keys unless safely merged
    const cat=__XenPackageSelection41.keyCategory(key);
    if(!partial||selected[cat])resolved.push([key,value]);
   }
   return {storage,name,remove:[],rows:resolved};
  });
  const shape=(/** @type {DatabaseSchema} */ s)=>JSON.stringify({name:s.name,version:s.version,stores:s.stores.map(x=>({name:x.name,keyPath:x.keyPath,autoIncrement:x.autoIncrement,indexes:x.indexes})).sort((a,b)=>a.name.localeCompare(b.name))});
  // Schema compatibility is checked for ALL existing databases before the first clear.
  for(const s of valid.schemas)if(existing.has(s.name)){const d=await open(s.name);try{check(shape(schema(d))===shape(s),'Speicherschema unterscheidet sich. Dieselbe XenSonar-Version im Zielbrowser verwenden.')}finally{d.close()}}
  trace('import-schemas-verified',{count:valid.schemas.length});
  try{const info=await walk(src,{
   database:async s=>{activeSchema=s;db=await open(s.name,existing.has(s.name)?undefined:s.version,d=>{for(const x of s.stores){const os=d.createObjectStore(x.name,{keyPath:x.keyPath,autoIncrement:x.autoIncrement});for(const i of x.indexes)os.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry})}})},
   store:async name=>{
    storeName=name;storeNameIndex=null;
    await prune(db,storeName);
    const desc=activeSchema.stores.find(x=>x.name===storeName);
    if(mode==='differential'&&desc?.keyPath==='id'&&NAME_MATCH_STORES.has(storeName)){
     storeNameIndex=new Map();
     await tx(db,storeName,'readonly',s=>{const q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(!c)return;const n=normName(c.value);if(n&&!/** @type {NonNullable<typeof storeNameIndex>} */ (storeNameIndex).has(n))/** @type {NonNullable<typeof storeNameIndex>} */ (storeNameIndex).set(n,c.primaryKey);c.continue()}});
    }
   },
   record:async row=>{
    const desc=/** @type {StoreSchema} */ (activeSchema.stores.find(x=>x.name===storeName));
    if(mode==='replace'){
     if(undo){
      const prev=await tx(db,storeName,'readonly',(s,set)=>{const q=s.get(row.key);q.onsuccess=()=>set(q.result)});
      if(prev!==undefined)await undo.put(activeSchema.name,storeName,row.key,prev,desc.keyPath);
      else await undo.del(activeSchema.name,storeName,row.key);
     }
     await tx(db,storeName,'readwrite',s=>desc.keyPath===null?s.put(row.value,row.key):s.put(row.value));
     return;
    }
    if(mode==='merge'){
     if(undo){
      const existed=await tx(db,storeName,'readonly',(s,set)=>{const q=typeof s.getKey==='function'?s.getKey(row.key):s.get(row.key);q.onsuccess=()=>set(q.result!==undefined)});
      if(existed)return;
      await undo.del(activeSchema.name,storeName,row.key);
      await tx(db,storeName,'readwrite',s=>desc.keyPath===null?s.put(row.value,row.key):s.put(row.value));
      return;
     }
     await tx(db,storeName,'readwrite',s=>{
      const q=s.get(row.key);
      q.onsuccess=()=>{if(q.result===undefined){desc.keyPath===null?s.put(row.value,row.key):s.put(row.value)}};
     });
     return;
    }
    // differential: replace matching primary key or matching name in standalone library stores; add new records
    if(undo){
     const prev=await tx(db,storeName,'readonly',(s,set)=>{const q=s.get(row.key);q.onsuccess=()=>set(q.result)});
     if(prev===undefined&&storeNameIndex){
      const n=normName(row.value),matchedKey=n?storeNameIndex.get(n):undefined;
      if(matchedKey!==undefined&&matchedKey!==row.key){
       const prevMatched=await tx(db,storeName,'readonly',(s,set)=>{const q=s.get(matchedKey);q.onsuccess=()=>set(q.result)});
       if(prevMatched!==undefined)await undo.put(activeSchema.name,storeName,matchedKey,prevMatched,desc.keyPath);
       await undo.del(activeSchema.name,storeName,row.key);
       await tx(db,storeName,'readwrite',s=>{s.delete(matchedKey);desc.keyPath===null?s.put(row.value,row.key):s.put(row.value)});
       storeNameIndex.set(n,row.key);
       return;
      }
      if(n)storeNameIndex.set(n,row.key);
     }
     if(prev!==undefined)await undo.put(activeSchema.name,storeName,row.key,prev,desc.keyPath);
     else await undo.del(activeSchema.name,storeName,row.key);
     await tx(db,storeName,'readwrite',s=>desc.keyPath===null?s.put(row.value,row.key):s.put(row.value));
     return;
    }
    await tx(db,storeName,'readwrite',s=>{
     const q=s.get(row.key);
     q.onsuccess=()=>{
      if(q.result===undefined&&storeNameIndex){
       const n=normName(row.value),matchedKey=n?storeNameIndex.get(n):undefined;
       if(matchedKey!==undefined&&matchedKey!==row.key){s.delete(matchedKey);storeNameIndex.set(n,row.key)}
       else if(n)storeNameIndex.set(n,row.key);
      }
      desc.keyPath===null?s.put(row.value,row.key):s.put(row.value);
     };
    });
   },
   databaseEnd:async()=>{db.close();db=/** @type {any} */ (null);storeNameIndex=null}
  });
  // Empty absent target stores AFTER incoming writes (replace mode only). Keep their schema; deleting a
  // database can leave an uncancellable blocked request racing the rollback.
  if(mode==='replace'){
   trace('import-prune-start');
   for(const entry of await inventory())if(!valid.names.includes(entry.name)){const extra=await open(entry.name);try{for(const store of extra.objectStoreNames)await prune(extra,store)}finally{extra.close()}}
  }
  trace('import-storage-start');
  for(const {storage,remove,rows}of storagePlan){for(const key of remove)storage.removeItem(key);for(const [key,value]of rows)storage.setItem(key,value)}
  let previousRuntime=null;if(partial||mode!=='replace'){const /** @type {import('../ts/runtime/packageStation').TransportRuntime | undefined} */ preserved=await transportIO('files','readonly',(s,set)=>{const q=s.get('preserved-runtime');q.onsuccess=()=>set(q.result)});previousRuntime=preserved?.value??null}
  const mergedRuntime=mode==='merge'?{...info.runtime,...previousRuntime}:{...previousRuntime,...info.runtime};
  const runtime=Object.fromEntries(Object.entries(mergedRuntime).filter(([,v])=>v!=null));const hasRuntime=Object.keys(runtime).length>0;
  await transportIO('files','readwrite',s=>{if(hasRuntime)s.put({name:'runtime',value:runtime});else s.delete('runtime')});
  if(hasRuntime)env.localStorage.setItem(RUNTIME,'1');else env.localStorage.removeItem(RUNTIME);
  if(partial||mode!=='replace'){
   for(const name of ['xensonar-melodic-metadata-m6','xensonar-meta-archive-m9'])if(existing.has(name)||valid.names.includes(name)){
    const mirror=await open(name);try{
     if(mirror.objectStoreNames.contains('control')){
      if(undo){
       const saved=await tx(mirror,'control','readonly',(s,set)=>{const /** @type {[IDBValidKey, any][]} */ rows=[],kp=s.keyPath,q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(!c){set({rows,kp});return}rows.push([c.primaryKey,c.value]);c.continue()}});
       for(const [k,v] of saved.rows)await undo.put(name,'control',k,v,saved.kp);
      }
      await tx(mirror,'control','readwrite',s=>s.clear());
     }
    }finally{mirror.close()}
   }
  }
  trace('import-data-complete',{records:info.records});return info;
  }finally{db?.close()}
 }
 function observeWrites(){
  let writes=0;const proto=/** @type {any} */ (env.IDBObjectStore?.prototype),/** @type {Record<string, Function>} */ original={};
  if(proto)for(const method of ['add','put','delete','clear']){original[method]=proto[method];proto[method]=/** @this {IDBObjectStore} @param {any[]} args */ function(...args){if(dbKey(this.transaction.db.name))writes++;return original[method].apply(this,args)}}
  return {assert:()=>check(writes===0,'Arbeitsstand wurde während der Sicherung geändert. Bitte erneut versuchen.'),stop:()=>{if(proto)for(const [key,value]of Object.entries(original))proto[key]=value}};
 }
 /** @returns {Promise<WorkspaceRuntime | null | undefined>} */
 async function captureRollbackSnapshot(){
  // Cold boot hydration/autosave may finish while a large incoming archive is
  // checked. Retake the entire rollback snapshot after a detected mutation;
  // never weaken its write fence or reuse an earlier runtime capture.
  for(let attempt=0;attempt<3;attempt++){
   checkAbort();await hooks.flush?.(undefined,{operation:'import'});await yieldUI();
   const runtime=await hooks.capture?.()??null,guard=observeWrites();
   try{
    await exportSpool('rollback',runtime,guard.assert);guard.assert();
    await walk(await spool('rollback'));checkAbort();return runtime;
   }catch(/** @type {any} */ error){
    const changed=/während der Sicherung geändert|Datenbankinventar wurde.*geändert/.test(String(error?.message));
    if(!changed||attempt===2)throw error;
    trace('rollback-snapshot-retry',{attempt:attempt+1});
   }finally{guard.stop()}
   await new Promise(resolve=>setTimeout(resolve,500));
  }
 }
 /** @param {import('../ts/runtime/packageStation').ArchiveExportOptions} [options] */
 async function prepareXmemLab(options={}){
  check(globalThis.__XMEM_MR03_ENABLE_MELODIC__===true&&!__xmemRootPilotEarly(),
   'MR03C only available in isolated Melodic test origin, never under Root pilot.');
  check(options.confirmTestExport===true, 'MR03C requires explicit confirmTestExport:true.');
  const owner=globalThis.XenSonarXMemMelodicCutoverTest;
  check(owner?.status()?.status==='active'&&owner.status().persistentSelected===true,
   'MR03C canonical persistent Melodic owner has not been activated.');
  const result=await prepare({...options,__allowXmemLabExport:true,confirmTestExport:true,
   packageLabel:'XMEM_MR03C_TEST_EXPORT_ONLY_RESTORE_NOT_APPROVED'});
  return Object.freeze({...result,productRestoreApproved:false,
   warning:'XMEM MR03C TEST EXPORT ONLY — RESTORE NOT APPROVED.'});
 }
 // RESTORE03D: disposable empty-origin cold restore laboratory only.
 // This method is intentionally NOT wired to Package Station UI, normal import,
 // startup or existing owner state. Never use against a user's real profile.
 const MR03D_JOURNAL='xensonar:package-station:mr03d:disposable-restore-v1';
 let mr03dWrittenInThisFactory=false;
 /** SHA-256 as hex. @param {BufferSource} bytes */
 async function mr03dHash(bytes){
  const value=await env.crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(value),b=>b.toString(16).padStart(2,'0')).join('');
 }
 /** The same for any value a database can hold. @param {any} value */
 async function mr03dHashValue(value){
  const seen=new WeakMap();let next=1;
  /** @param {any} v @param {number} depth @returns {Promise<any[]>} */
  async function visit(v,depth){
   check(depth<=128,'MR03D: archive record too deeply nested.');
   if(v===undefined)return ['undefined'];
   if(v===null||typeof v==='boolean'||typeof v==='string')return [typeof v,v];
   if(typeof v==='number')return ['number',Object.is(v,-0)?'-0':String(v)];
   if(typeof v==='bigint')return ['bigint',String(v)];
   check(typeof v==='object','MR03D: unsupported record type.');
   if(seen.has(v))return ['ref',seen.get(v)];
   const id=next++;seen.set(v,id);
   if(v instanceof Blob)return ['blob',id,v.type,v.size,
    typeof env.File==='function'&&v instanceof env.File?[v.name,v.lastModified]:null,
    await mr03dHash(await v.arrayBuffer())];
   if(v instanceof ArrayBuffer)return ['buffer',id,v.byteLength,await mr03dHash(v)];
   if(ArrayBuffer.isView(v))return ['view',id,v.constructor.name,v.byteOffset,v.byteLength,await mr03dHash(v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength))];
   if(v instanceof Date)return ['date',id,String(v.getTime())];
   if(v instanceof RegExp)return ['regexp',id,v.source,v.flags];
   if(v instanceof Map){const parts=[];for(const [k,x]of v)parts.push([await visit(k,depth+1),await visit(x,depth+1)]);return ['map',id,parts];}
   if(v instanceof Set){const parts=[];for(const x of v)parts.push(await visit(x,depth+1));return ['set',id,parts];}
   const parts=[];for(const k of Object.keys(v).sort())parts.push([k,await visit(v[k],depth+1)]);
   return [Array.isArray(v)?'array':'object',id,Array.isArray(v)?v.length:null,parts];
  }
  return mr03dHash(te.encode(JSON.stringify(await visit(value,0))));
 }
 /** @returns {LabRestoreJournal | null} */
 function mr03dJournal(){
  const raw=env.localStorage.getItem(MR03D_JOURNAL);
  if(raw===null)return null;
  let j;try{j=JSON.parse(raw)}catch{fail('MR03D: unreadable restore intent; do not continue.');}
  check(j&&j.version===1&&typeof j.phase==='string','MR03D: malformed restore intent; do not continue.');
  return j;
 }
 /** @param {LabRestoreJournal} j */
 function mr03dWriteJournal(j){
  env.localStorage.setItem(MR03D_JOURNAL,JSON.stringify(j));
  check(env.localStorage.getItem(MR03D_JOURNAL)===JSON.stringify(j),'MR03D: journal durability readback failed.');
 }
 /** @param {{ confirmDisposableLab?: boolean } | undefined} options @param {'write' | 'read'} mode */
 function mr03dLabGate(options,mode){
  check(env.__XEN_PACKAGE_STATION_TEST__===true&&env.__XMEM_MR03D_DISPOSABLE_LAB__===true&&
   globalThis.__XMEM_MR03_ROOT_PILOT!==true&&globalThis.__XMEM_MR03_ENABLE_MELODIC__!==true,
   'MR03D: isolated disposable TEST environment required; production restore remains blocked.');
  check(options?.confirmDisposableLab===true,'MR03D: explicit disposable-lab confirmation required.');
  check(typeof env.indexedDB?.databases==='function'&&typeof env.navigator?.locks?.request==='function',
   'MR03D: native database inventory and exclusive Web Locks are mandatory.');
  check(typeof env.crypto?.subtle?.digest==='function','MR03D: WebCrypto unavailable.');
  check(!busy,'MR03D: another package operation is running.');
  if(mode==='write')check(!mr03dJournal(),'MR03D: previous/pending restoration detected; never overwrite it.');
 }
 /** @param {LabRestoreJournal} j */
 async function mr03dReadback(j){
  check(j.phase==='awaiting_reopen'||j.phase==='verified_test_only','MR03D: not in readback phase.');
  const names=await env.indexedDB.databases();
  const own=names.filter(x=>dbKey(x.name));
  check(names.length===j.schemas.length&&own.length===j.schemas.length&&j.schemas.every(s=>own.some(d=>d.name===s.name&&d.version===s.version)),
   'MR03D: missing or unexpected database after reopen.');
  for(const scope of ['local','session']){
   const storage=scope==='local'?env.localStorage:env.sessionStorage;
   const actualKeys=localRows(storage).map(([k])=>k).sort();
   const expectedKeys=j.storage.filter(x=>x.scope===scope).map(x=>x.key).sort();
   check(JSON.stringify(actualKeys)===JSON.stringify(expectedKeys),
    'MR03D: extra or missing local/session data after reopen.');
  }
  for(const item of j.storage){
   const actual=(item.scope==='session'?env.sessionStorage:env.localStorage).getItem(item.key);
   check(actual!==null&&await mr03dHash(te.encode(actual))===item.hash,
    'MR03D: browser storage differs after reopen: '+item.key);
  }
  let count=0;
  for(const s of j.schemas){
   const db=await open(s.name);try{
    const live=schema(db);
    check(JSON.stringify(live)===JSON.stringify(s),'MR03D: schema changed for '+s.name);
    for(const storeName of s.stores.map(x=>x.name)){
     const expected=j.records.filter(x=>x.db===s.name&&x.store===storeName);
     const keys=await tx(db,storeName,'readonly',(store,set)=>{
      const /** @type {string[]} */ result=[],q=store.openKeyCursor();q.onsuccess=()=>{const c=q.result;if(!c){set(result);return}result.push(JSON.stringify(c.primaryKey));c.continue()};
     });
     check(keys.length===expected.length&&new Set(keys).size===keys.length&&
      expected.every(x=>keys.includes(x.key)), 'MR03D: extra/missing records in '+s.name+'/'+storeName);
     for(const row of expected){
      const value=await tx(db,storeName,'readonly',(store,set)=>{
       const q=store.get(JSON.parse(row.key));q.onsuccess=()=>set(q.result);
      });
      check(value!==undefined&&await mr03dHashValue(value)===row.digest,
       'MR03D: record corruption after reopen at '+s.name+'/'+storeName+'/'+row.key);
      count++;
     }
    }
   }finally{db.close()}
  }
  check(count===j.records.length,'MR03D: incomplete restored record inventory.');
  const repo=await open(XMEM_REPO);try{
   const /** @type {RepositoryHead | undefined} */ head=await tx(repo,'control','readonly',(store,set)=>{
    const q=store.get('head');q.onsuccess=()=>set(q.result);
   });
   check(head?.version===2&&head?.authority==='xmem-epoch-retained-test-v2'&&
    head?.contentDigest===j.ledger&&head?.count===j.count&&head?.revision===j.revision&&
    head?.epoch?.phase==='retained', 'MR03D: canonical Melodic head does not match archive.');
  }finally{repo.close()}
  return {verifiedRecords:count,databases:j.schemas.length,melodicProjects:j.count,ledger:j.ledger};
 }
 /** @param {Blob} file @param {{ confirmDisposableLab?: boolean }} [options] */
 async function restoreXmemLab(file,options={}){
  mr03dLabGate(options,'write');
  check(file&&Number.isFinite(file.size)&&typeof file.slice==='function','MR03D: no archive file.');
  return env.navigator.locks.request('xensonar:xmem:workspace-writer:v1',
   {mode:'exclusive',ifAvailable:true},async lock=>{
    check(lock,'MR03D: another workspace writer owns the lock.');
    mr03dLabGate(options,'write');
    const prior=await env.indexedDB.databases();
    check(prior.length===0&&env.localStorage.length===0&&env.sessionStorage.length===0,
     'MR03D: target must be completely EMPTY before verification. No existing projects may be touched.');
    const proof=await previewRestore(file,true);
    check(proof.archiveVerified===true&&proof.commitAllowed===false&&proof.epochPhase==='retained'&&
      proof.targetState==='EMPTY','MR03D: independent archive preflight failed or target not empty.');
    let incoming;inPreview=true;try{incoming=await walk(source(file));}finally{inPreview=false}
    check(incoming.version===6&&incoming.scope?.complete===true&&incoming.xmem?.active===true&&
     incoming.xmem?.released!==true&&incoming.names.includes(XMEM_REPO),
     'MR03D: only complete active retained XENPACK-v6 is eligible.');
    check(incoming.records<=2000&&incoming.schemas.length<=30&&
     incoming.storage.local.length<=250&&incoming.storage.session.length<=250,
     'MR03D: disposable lab capacity bound exceeded; production restore not available.');
    const beforeCommit=await env.indexedDB.databases();
    check(beforeCommit.length===0&&env.localStorage.length===0&&env.sessionStorage.length===0,
      'MR03D: target changed while inspecting the archive.');
    const /** @type {LabRestoreJournal} */ journal={version:1,phase:'intent',createdAt:new Date().toISOString(),
     ledger:proof.ledgerSha256,count:proof.projectCount,revision:proof.headRevision,
     schemas:incoming.schemas.map(s=>({name:s.name,version:s.version,stores:s.stores})),records:[],storage:[]};
    // Intent before first DB write. Any failure leaves a blocking marker.
    mr03dWriteJournal(journal);mr03dWrittenInThisFactory=true;
    let /** @type {IDBDatabase} */ db=/** @type {any} */ (null),activeSchema=/** @type {DatabaseSchema} */ (/** @type {any} */ (null)),storeName=/** @type {string} */ (/** @type {any} */ (null));
    try{
     await walk(source(file),{
      database:async s=>{
       check(!db,'MR03D: nested database in archive.');activeSchema=s;
       db=await open(s.name,s.version,d=>{for(const spec of s.stores){
        const os=d.createObjectStore(spec.name,{keyPath:spec.keyPath,autoIncrement:spec.autoIncrement});
        for(const ix of spec.indexes)os.createIndex(ix.name,ix.keyPath,{unique:ix.unique,multiEntry:ix.multiEntry});
       }});
      },
      store:async name=>{storeName=name;},
      record:async row=>{
       const descriptor=activeSchema.stores.find(x=>x.name===storeName);
       check(descriptor&&row&&Object.hasOwn(row,'key')&&Object.hasOwn(row,'value'),
        'MR03D: malformed archive record.');
       const digest=await mr03dHashValue(row.value);
       await tx(db,storeName,'readwrite',s=>{
        if(descriptor.keyPath===null)s.put(row.value,row.key);
        else s.put(row.value);
       });
       journal.records.push({db:activeSchema.name,store:storeName,key:JSON.stringify(row.key),digest});
      },
      databaseEnd:async()=>{db.close();db=/** @type {any} */ (null);activeSchema=/** @type {any} */ (null);storeName=/** @type {any} */ (null);}
     });
     check(journal.records.length===incoming.records,'MR03D: incomplete record commit.');
     for(const [scope,items]of /** @type {['local' | 'session', StoredKey[]][]} */ ([['local',incoming.storage.local],['session',incoming.storage.session]])){
      const storage=scope==='local'?env.localStorage:env.sessionStorage;
      for(const [key,value]of items){
       check(key!==MR03D_JOURNAL,'MR03D: archive cannot overwrite restore intent.');
       storage.setItem(key,value);
       check(storage.getItem(key)===value,'MR03D: storage write readback failed: '+key);
       journal.storage.push({scope,key,hash:await mr03dHash(te.encode(value))});
      }
     }
     journal.phase='awaiting_reopen';mr03dWriteJournal(journal);
     return Object.freeze({status:'COLD_V6_LAB_APPLIED_VERIFY_AFTER_REOPEN',
      productRestoreApproved:false,expectedProjects:proof.projectCount,
      expectedRecords:journal.records.length,databases:journal.schemas.length,
      warning:'Dispose this test origin after independent reopen verification. Not a product restore.'});
    }catch(/** @type {any} */ error){try{journal.phase='blocked';journal.failure=String(error?.message??error).slice(0,350);mr03dWriteJournal(journal)}catch{}
     throw error;
    }finally{try{db?.close()}catch{}}
   });
 }
 /** @param {{ confirmDisposableLab?: boolean }} [options] */
 async function verifyXmemLab(options={}){
  mr03dLabGate(options,'read');
  check(!mr03dWrittenInThisFactory,'MR03D: readback must use a NEW package factory after reload.');
  return env.navigator.locks.request('xensonar:xmem:workspace-writer:v1',
   {mode:'exclusive',ifAvailable:true},async lock=>{
    check(lock,'MR03D: workspace writer lock unavailable.');
    const journal=mr03dJournal();
    check(journal&&journal.phase==='awaiting_reopen','MR03D: no verified-staging journal; broken restores stay blocked.');
    const checked=await mr03dReadback(journal);
    // Verifies persisted bytes but does not assert any audio E2E or productive restore.
    journal.phase='verified_test_only';mr03dWriteJournal(journal);
    return Object.freeze({...checked,status:'COLD_V6_LAB_READBACK_PASS_TEST_ONLY',productRestoreApproved:false,
     warning:'Browser-process restart, actual editor operations and audio have NOT been certified.'});
   });
 }
 /** First half of an import: check, ask, copy, note it in the journal, reload. The second half is `boot`.
     @param {Iterable<File>} files All parts of one package. @param {ImportMode} [mode] @returns {Promise<void>} */
 async function importFiles(files,mode='replace'){
  if(__xmemRootPilotEarly()||globalThis.__XMEM_MR03_ENABLE_MELODIC__===true)throw Error('XMEM-MR03C RESTORE BLOCKED: v6 canonical IDB+assets cold restore not yet proven.');
  check(!busy,'Ein Vorgang läuft bereits.');check(!env.localStorage.getItem(JOURNAL),'Zuerst die ausstehende Wiederherstellung abschließen.');
  check(['replace','merge','differential'].includes(mode),'Unbekannter Importmodus.');
  const sorted=[...files].sort((a,b)=>a.name.localeCompare(b.name));check(sorted.length>0,'Keine Datei gewählt.');
  if(sorted.length>1){const base=sorted[0].name.replace(/\.\d{4}$/,'');check(sorted.every((f,i)=>f.name===base+'.'+String(i+1).padStart(4,'0')),'Alle zusammengehörigen Archivteile in lückenloser Reihenfolge auswählen.');}
  const file=sorted.length===1?sorted[0]:new Blob(sorted);check(await isPackage(file),'Kein vollständiges XenSonar-Archiv.');
  busy=true;aborted=false;const done=progress('Package Station · Import');if(dialog)dialog.text.textContent='Prüfe Paket …';hooks.trace?.begin('import');trace('operation-begin');
  try{
   const info=await walk(source(file));if(info.version>=6)throw Error('XMEM-MR03C RESTORE BLOCKED: v6/v7 archive is verification-only.');trace('import-preflight-complete',{records:info.records,bytes:file.size});
   const partial=!!(info.scope&&!info.scope.complete);
   const rollbackKind=mode==='replace'&&!partial?'full':'scoped';
   const labelMap=Object.fromEntries(__XenPackageSelection41.groups.flatMap(g=>g.items));
   const chosenLabels=partial?Object.entries(/** @type {import('../ts/runtime/packageStation').ArchiveScope} */ (info.scope).selected).filter(([,v])=>v).map(([k])=>labelMap[k]??k):[];
   const scopeLine=partial?'Rubriken: '+(chosenLabels.slice(0,6).join(', ')+(chosenLabels.length>6?' (+'+(chosenLabels.length-6)+' weitere)':'')):'Umfang: Vollständige Sicherung';
   const modeLine=mode==='merge'
    ?'Modus: Additiv — neue Einträge aus dem Paket werden hinzugefügt; bestehende Daten bleiben unverändert erhalten.'
    :mode==='differential'
     ?'Modus: Differenziell — Einträge mit gleicher ID oder gleichem Namen werden aktualisiert, neue hinzugefügt; übrige Daten bleiben erhalten.'
     :partial
      ?'Modus: Ersetzend — nur die ausgewählten Rubriken werden ersetzt; nicht ausgewählte Rubriken bleiben erhalten.'
      :'Modus: Ersetzend — die aktuelle Browser-Arbeitskopie wird vollständig ersetzt.';
   let rollbackLine;
   if(rollbackKind==='scoped'){
    rollbackLine=mode==='merge'
     ?'Rückfallsicherung: nur neue Einträge werden protokolliert (keine Kopie bestehender Browser-Audiodaten).'
     :'Rückfallsicherung: nur direkt betroffene Einträge werden gesichert (übrige Browser-Daten bleiben unberührt).';
   }else{
    let usageNote='';
    try{const est=await env.navigator?.storage?.estimate?.();if(Number.isFinite(est?.usage)&&/** @type {any} */ (est).usage>0)usageNote=' (aktuell ca. '+fmtBytes(/** @type {any} */ (est).usage)+' im Browserspeicher)'}catch{}
    rollbackLine='Rückfallsicherung: vor dem vollständigen Ersetzen wird eine Komplettsicherung des aktuellen Browser-Stands angelegt'+usageNote+'.';
   }
   if(!await confirmStep(modeLine+'\n'+scopeLine+'\n'+rollbackLine+'\n'+info.databases+' Datenbanken, '+info.records+' Datensätze ('+fmtBytes(file.size)+'). XenSonar startet anschließend neu.')){trace('operation-cancelled');hooks.trace?.fail(new DOMException('Cancelled','AbortError'));return;}
   if(dialog)dialog.text.textContent='Übernehme Paket · 0 B / '+fmtBytes(file.size);
   await copyTo(source(file),'incoming','Übernehme Paket');
   let /** @type {WorkspaceRuntime | null | undefined} */ runtime=null;
   if(rollbackKind==='full'){
    if(dialog)dialog.text.textContent='Sichere aktuellen Stand für Rückfall …';
    runtime=await captureRollbackSnapshot();
   }else{
    if(dialog)dialog.text.textContent='Bereite Import vor …';
    await clearScopedUndo();
    await removeSpool('rollback').catch(()=>{});
    await hooks.flush?.(undefined,{operation:'import'});await yieldUI();
    runtime=await hooks.capture?.()??null;
   }
   await transportIO('files','readwrite',s=>s.put({name:'preserved-runtime',value:runtime}));
   env.localStorage.setItem(JOURNAL,JSON.stringify({version:4,phase:'prepared',mode,rollbackKind,startedAt:new Date().toISOString()}));
   trace('import-staged',{records:info.records,bytes:file.size});env.location.reload();
  }catch(e){if(!env.localStorage.getItem(JOURNAL)){await removeSpool('incoming').catch(()=>{});await removeSpool('rollback').catch(()=>{});await clearScopedUndo().catch(()=>{})}trace('operation-failed');hooks.trace?.fail(e);throw e}finally{done();busy=false}
 }
 /** Runs before anything else of the app: finishes a waiting import or takes it back, then hands over the state the rooms still
     have to take over. @returns {Promise<WorkspaceRuntime | null>} */
 async function boot(){
  if(mr03dJournal())throw Error('MR03D DISPOSABLE RESTORE JOURNAL PRESENT: normal boot blocked; use isolated laboratory verification only.');
  if(__xmemRootPilotEarly()||globalThis.__XMEM_MR03_ENABLE_MELODIC__===true)throw Error('XMEM-MR03C RESTORE BLOCKED: legacy boot recovery cannot own the IDB workspace.');
  const raw=env.localStorage.getItem(JOURNAL);
  if(raw){trace('recovery-start');
   let /** @type {RestoreJournal} */ journal;try{journal=JSON.parse(raw);check(journal.version===4&&['prepared','applying','rolling-back'].includes(journal.phase),'Wiederherstellungsjournal ist ungültig.')}catch(e){showRecoveryError(e);throw e}
   aborted=false;const done=progress('Package Station · Restore');if(dialog)dialog.cancel.style.display='none';
   const mode=['replace','merge','differential'].includes(journal.mode)?journal.mode:'replace';
   const rollbackKind=journal.rollbackKind==='scoped'?'scoped':'full';
   const runRollback=async()=>{if(rollbackKind==='scoped')await rollbackScoped();else await applyArchive(await spool('rollback'),'replace')};
   try{
    if(journal.phase==='prepared'){
     const incoming=await spool('incoming');
     if(rollbackKind==='scoped'){await clearScopedUndo();await captureScopedRollbackMeta()}
     journal.phase='applying';env.localStorage.setItem(JOURNAL,JSON.stringify(journal));
     try{const info=await applyArchive(incoming,mode,rollbackKind==='scoped'?createScopedUndo():null);trace('import-committed',{records:info.records});journal.phase='committed'}
     catch(/** @type {any} */ error){journal.phase='rolling-back';env.localStorage.setItem(JOURNAL,JSON.stringify(journal));await runRollback();trace('rollback-complete');journal.phase='rolled-back';await noticeStep('Import nicht abgeschlossen. Der vorherige Arbeitsstand wurde wiederhergestellt.\n'+error.message)}
    }else{journal.phase='rolling-back';env.localStorage.setItem(JOURNAL,JSON.stringify(journal));await runRollback();trace('rollback-complete');journal.phase='rolled-back';await noticeStep('Unterbrochener Import: Der vorherige Arbeitsstand wurde wiederhergestellt.')}
    env.localStorage.removeItem(JOURNAL);await removeSpool('incoming').catch(()=>trace('cleanup-deferred'));await removeSpool('rollback').catch(()=>trace('cleanup-deferred'));await clearScopedUndo().catch(()=>trace('cleanup-deferred'));await transportIO('files','readwrite',s=>s.delete('preserved-runtime')).catch(()=>{});trace('recovery-finished');
   }catch(e){trace('recovery-failed');showRecoveryError(e);throw e}finally{done()}
  }
  // The IDB record, not the localStorage marker, is authoritative for pending runtime.
  const marked=!!env.localStorage.getItem(RUNTIME);
  const /** @type {import('../ts/runtime/packageStation').TransportRuntime | undefined} */ rec=await transportIO('files','readonly',(s,set)=>{const r=s.get('runtime');r.onsuccess=()=>set(r.result)});
  if(rec&&(rec.value===null||typeof rec.value!=='object'||Array.isArray(rec.value)))throw Error('Paketstation: Ungültige Runtime-Übergabe im Transport.');
  const value=rec?.value??null;
  if(value&&Object.keys(value).length){
   if(!marked)try{env.localStorage.setItem(RUNTIME,'1')}catch{note('runtime-marker-repair-deferred')}
   return value;
  }
  if(marked)try{env.localStorage.removeItem(RUNTIME)}catch{note('runtime-marker-repair-deferred')}
  await cleanupStaleSpools().catch(()=>{});
  return null;
 }
 async function cleanupStaleSpools(){
  if(busy||env.localStorage.getItem(JOURNAL))return {skipped:true,removed:[]};
  const removed=[];
  for(const name of ['export','incoming','rollback']){
   try{await removeSpool(name);removed.push(name)}catch{}
  }
  try{await clearScopedUndo();removed.push(SCOPED_UNDO)}catch{}
  try{await transportIO('files','readwrite',s=>s.delete('preserved-runtime'))}catch{}
  try{
   const dbs=typeof env.indexedDB?.databases==='function'?await env.indexedDB.databases():null;
   if(Array.isArray(dbs)&&dbs.some(d=>d?.name==='xensonar-mru01-flac-temp-v1')){
    const fdb=await open('xensonar-mru01-flac-temp-v1');
    try{
     if(fdb.objectStoreNames.contains('chunks')){
      await tx(fdb,'chunks','readwrite',s=>s.clear());
      removed.push('flac-temp');
     }
    }finally{fdb.close()}
   }
  }catch{}
  return {skipped:false,removed};
 }
 /** @param {any} error */
 function showRecoveryError(error){const run=()=>{const x=progress('Package Station · Recovery needed');if(dialog){dialog.cancel.style.display='none';dialog.text.textContent='Wiederherstellung angehalten. '+error.message+' Nach Freigabe des Speichers oder Schließen anderer XenSonar-Tabs diese Datei erneut öffnen.'}};if(env.document?.body)run();else env.document?.addEventListener('DOMContentLoaded',run,{once:true})}
 /** @param {keyof WorkspaceRuntime} field */
 async function consumeRuntime(field){
  if(field!=='main'&&field!=='melodic')return;
  // The read, field removal, and put/delete are ONE serialized IDB readwrite TX.
  const outcome=await transportIO('files','readwrite',(store,set,transaction)=>{
   const request=store.get('runtime');
   request.onsuccess=()=>{
    try{
     const row=request.result;
     if(!row){set({empty:true});return}
     if(!row.value||typeof row.value!=='object'||Array.isArray(row.value)){transaction.abort();return}
     const value=row.value;
     if(!Object.prototype.hasOwnProperty.call(value,field)){
      if(!Object.keys(value).length){store.delete('runtime');set({empty:true})}
      else set({empty:false});
      return;
     }
     const remaining={...value};delete remaining[field];row.value=remaining;
     if(Object.keys(remaining).length){store.put(row);set({empty:false})}
     else{store.delete('runtime');set({empty:true})}
    }catch(error){try{transaction.abort()}catch{}}
   };
  });
  // Best-effort derived marker: it cannot share the IDB commit boundary.
  // A failed marker write must not falsify the already committed IDB result.
  if(outcome?.empty)try{env.localStorage.removeItem(RUNTIME)}catch{note('runtime-marker-repair-deferred')}
 }
 /** Only looks at the magic. @param {Blob | null | undefined} file */
 async function isPackage(file){if(!file||file.size<MAGIC.length)return false;const head=new Uint8Array(await file.slice(0,MAGIC.length).arrayBuffer());return head.every((v,i)=>v===MAGIC.charCodeAt(i))}
 /* ARCHIVE-01: reuse the package inventory and reference closure. Values are
    inspected one at a time; the UI retains metadata and Blob handles only on play. */
 /** The items of a stored library; a value that is not a list counts as one item. @param {any} value @returns {any[]} */
 function catalogueItems(value){
  if(Array.isArray(value)&&value.every(x=>x&&typeof x==='object'&&typeof x.id==='string'))return value;
  if(value&&typeof value==='object')for(const key of ['entries','projects','presets','patterns','items','clips','sessions']){
   const container=value[key],items=Array.isArray(container)?container:container&&typeof container==='object'?Object.values(container):null;
   if(items?.length&&items.every(x=>x&&typeof x==='object'&&(typeof x.id==='string'||typeof x.name==='string')))return items;
  }
  return [value];
 }
 /** The sound inside a record, if it has one. @param {any} value @returns {Blob | null} */
 function catalogueBlob(value){
  if(value instanceof Blob)return value;
  if(!value||typeof value!=='object')return null;
  for(const key of ['blob','audioBlob','file'])if(value[key] instanceof Blob)return value[key];
  if(value.audio?.blob instanceof Blob)return value.audio.blob;
  return null;
 }
 /** @param {any} value @param {unknown} fallback */
 function catalogueTitle(value,fallback){return String(value?.name??value?.title??value?.value?.name??value?.instrument?.name??value?.project?.name??value?.fileName??value?.value?.fileName??value?.id??fallback).slice(0,200)}
 /** Estimated size of a value; buffers that several views share count once. @param {any} value */
 function recordPayloadBytes(value){
  if(value==null)return 0;
  if(typeof value==='string')return value.length*2;
  if(typeof value!=='object')return 8;
  let bytes=0;const seen=new WeakSet(),seenBufs=new WeakSet(),stack=[value];let visited=0;
  while(stack.length&&visited<50000){
   const v=stack.pop();visited++;
   if(v==null)continue;
   if(typeof v==='string'){bytes+=v.length*2;continue}
   if(typeof v!=='object'){bytes+=8;continue}
   if(v instanceof Blob){bytes+=v.size;continue}
   if(v instanceof ArrayBuffer){if(!seenBufs.has(v)){seenBufs.add(v);bytes+=v.byteLength}continue}
   if(ArrayBuffer.isView(v)){if(!seenBufs.has(v.buffer)){seenBufs.add(v.buffer);bytes+=v.byteLength}continue}
   if(seen.has(v))continue;seen.add(v);
   if(Array.isArray(v)){for(let i=0;i<v.length;i++)stack.push(v[i]);continue}
   if(v instanceof Map){for(const [k,x] of v){stack.push(k,x)}continue}
   if(v instanceof Set){for(const x of v)stack.push(x);continue}
   for(const k of Object.keys(v)){bytes+=k.length+4;stack.push(v[k])}
  }
  return bytes;
 }
 /** @param {any} value @returns {import('../ts/runtime/packageStation').ValueSummary} */
 function catalogueDescription(value){
  const kind=(/** @type {any} */ v)=>v instanceof Blob?'Audio/Blob':ArrayBuffer.isView(v)?v.constructor.name:v instanceof ArrayBuffer?'ArrayBuffer':Array.isArray(v)?'Liste ('+v.length+')':v===null?'Null':typeof v==='object'?'Datensatz':typeof v;
  const fields=value&&typeof value==='object'&&!ArrayBuffer.isView(value)&&!(value instanceof Blob)?
   Object.keys(value).slice(0,16).map(k=>k.slice(0,72)+' ('+kind(value[k])+')'):[];
  let blobCount=0,blobBytes=0,binaryCount=0,binaryBytes=0,visited=0,truncated=false;
  const seen=new WeakSet();
  function visit(/** @type {any} */ v,/** @type {number} */ depth){
   if(v===null||typeof v!=='object')return;
   if(v instanceof Blob){blobCount++;blobBytes+=v.size;return}
   if(ArrayBuffer.isView(v)||v instanceof ArrayBuffer){binaryCount++;binaryBytes+=v.byteLength;return}
   if(seen.has(v))return;seen.add(v);
   if(depth>=4||visited++>=96){truncated=true;return}
   const keys=Array.isArray(v)?v.slice(0,8):Object.keys(v).slice(0,24).map(k=>v[k]);
   for(const item of keys)visit(item,depth+1);
   if((Array.isArray(v)?v.length:Object.keys(v).length)>24)truncated=true;
  }
  visit(value,0);
  return {kind:kind(value),fields,blobCount,blobBytes,binaryCount,binaryBytes,truncated};
 }
 /** Reads the value of a line again; it may have changed since the list was made. @param {CatalogueRow} row @returns {Promise<import('../ts/runtime/packageStation').CatalogueDetails>} */
 async function catalogueInspect(row){
  check(row&&typeof row.id==='string','Unbekannter Inventareintrag.');
  let value,location='',owner='';
  if(row.source==='local'){
   const storage=row.id.startsWith('local:')?env.localStorage:row.id.startsWith('session:')?env.sessionStorage:null;
   check(storage,'Unbekannter Browser-Speicher.');
   const raw=/** @type {Storage} */ (storage).getItem(row.key);check(raw!==null,'Eintrag nicht mehr vorhanden; Bestand aktualisieren.');
   let source;try{source=JSON.parse(/** @type {string} */ (raw))}catch{source=raw}
   const items=catalogueItems(source),index=Number(row.id.slice(row.id.lastIndexOf(':')+1));
   check(Number.isSafeInteger(index)&&index>=0&&index<items.length,'Eintrag wurde verschoben; Bestand aktualisieren.');
   value=items[index];
   if(row.itemId!==null&&row.itemId!==undefined)check(value?.id===row.itemId,'Eintrag wurde verändert; Bestand aktualisieren.');
   location=(storage===env.localStorage?'localStorage':'sessionStorage')+' / '+row.key;
   owner=row.owner||'Speichereigentümer nicht zugeordnet';
  }else if(row.source==='database'&&row.db===LONG_MASTER_DB&&row.store==='pcm'){
   value={type:'recording-fragments',recordingId:row.key,batches:row.parts??0};
   location='IndexedDB / '+row.db+' / pcm';owner='Master Recording';
  }else if(row.source==='database'){
   check(dbKey(row.db),'Unbekannte Datenbank.');
   // Opening a deleted database without a version would otherwise recreate it.
   let nonexistent=false,db;
   try{db=await open(row.db,null,(_database,transaction,event)=>{
    if(event.oldVersion===0){nonexistent=true;transaction.abort()}
   })}catch(error){if(nonexistent)fail('Datenbank wurde entfernt; Bestand aktualisieren.');throw error}
   try{
    check(db.objectStoreNames.contains(row.store),'Objektspeicher nicht mehr vorhanden.');
    value=await tx(db,row.store,'readonly',(store,set)=>{const q=store.get(row.key);q.onsuccess=()=>set(q.result)});
    check(value!==undefined,'Eintrag wurde gelöscht; Bestand aktualisieren.');
   }finally{db.close()}
   location='IndexedDB / '+row.db+' / '+row.store;
   owner=row.owner==='sample'?'Sample Database':row.owner==='recording'?'Master Recording':row.managed?'Materialbibliothek':'Kein sicherer Löschpfad für diesen Speicher-Owner im Auge';
  }else if(row.source==='runtime'){
   value={type:'runtime',state:'Aktueller Laufzeitstatus, keine separat gespeicherte Audio-Datei'};
   location='Aktuelle Arbeitssession';owner='Laufzeit';
  }else fail('Unbekannte Eintragsquelle.');
  return {location,owner,key:row.source==='database'?String(row.key):row.key??row.id,category:row.category,
   inPackage:!!row.inPackage,managed:!!row.managed,summary:catalogueDescription(value)};
 }
 const LONG_MASTER_DB='xensonar-master-long-sessions-v1';
 /** One line per recording, not one per PCM block. @param {{ name: string }} entry @param {CatalogueRow[]} rows Receives the lines. @param {boolean} complete @param {Set<string>} chosen */
 async function catalogueLongMaster(entry,rows,complete,chosen){
  const db=await open(entry.name);try{
   const names=db.objectStoreNames,/** @type {Map<string, number>} */ batches=new Map();
   if(names.contains('pcm'))await tx(db,'pcm','readonly',(s,set)=>{const q=s.openKeyCursor();q.onsuccess=()=>{const c=q.result;if(!c){set();return}
    const key=String(c.primaryKey),cut=key.lastIndexOf('-'),take=cut>0?key.slice(0,cut):key;batches.set(take,(batches.get(take)||0)+1);c.continue()}});
   const takes=names.contains('takes')?await tx(db,'takes','readonly',(s,set)=>{const q=s.getAll();q.onsuccess=()=>set(q.result||[])}):[];
   const seen=new Set();
   for(const meta of takes){
    if(!meta||typeof meta.id!=='string')continue;seen.add(meta.id);
    const parts=Math.max(meta.parts||0,batches.get(meta.id)||0),frames=Number(meta.frames)||0,sr=Number(meta.sampleRate)||48000;
    const stem=meta.kind==='stem',finished=meta.status==='ready'||meta.status==='partial';
    const when=Number.isFinite(meta.createdAt)?new Date(meta.createdAt).toLocaleString():'';
    const minutes=frames/sr/60,length=minutes>=1?minutes.toFixed(1)+' min':(frames/sr).toFixed(1)+' s';
    const name=(stem?'Stem archive':'Master recording')+(meta.filenameBase?' · '+String(meta.filenameBase).slice(0,80):'')+(when?' · '+when:'')+' · '+length;
    const id=JSON.stringify([entry.name,'takes',meta.id]);
    rows.push({id:'db:'+id,source:'database',db:entry.name,store:'takes',key:meta.id,name,category:'materials',inPackage:complete||chosen.has(id),previewable:false,
     bytes:frames*8||parts*4194304||null,managed:!stem&&finished&&frames>0,owner:!stem&&finished&&frames>0?'recording':null,itemId:meta.id,parts,recording:{stem,status:meta.status||null}});
   }
   for(const [take,count] of batches){if(seen.has(take))continue;
    const id=JSON.stringify([entry.name,'pcm',take]);
    rows.push({id:'db:'+id,source:'database',db:entry.name,store:'pcm',key:take,name:'Unfinished recording fragments · '+count+' batch'+(count===1?'':'es'),category:'materials',inPackage:complete||chosen.has(id),previewable:false,
     bytes:count*4194304,managed:true,owner:'recording',itemId:take,parts:count,recording:{fragment:true}});
   }
  }finally{db.close()}
 }
 /** Everything that is stored, one line per thing. @param {ArchiveSelection | null} [selection] Decides `inPackage`. @returns {Promise<CatalogueRow[]>} */
 async function catalogue(selection){
  if(__xmemRootPilotEarly()||globalThis.__XMEM_MR03_ENABLE_MELODIC__===true)throw Error('XMEM-MR03C CATALOGUE BLOCKED: canonical IDB categories not yet independently verified.');
  check(!busy,'Ein Vorgang läuft bereits.');
  aborted=false;
  const runtime=await hooks.capture?.(selection)??null,plan=await selectionPlan(selection??__XenPackageSelection41.all(),runtime),/** @type {CatalogueRow[]} */ rows=[];
  const chosen=new Set((plan?.rows??[]).map(row=>JSON.stringify([row.db,row.store,row.key])));
  const chosenLocal=new Set(Object.entries(/** @type {Record<string, StoredKey[]>} */ (plan?.local??{})).flatMap(([storage,list])=>list.map(([key])=>storage+':'+key)));
  const complete=plan?.scope.complete??true;
  /* ROOM4-05: read-only. How many Multitrack clips (and unplaced inbox items) use each Material; shown as 'Used in' and as the basis of the delete warning. */
  const /** @type {Map<string, number>} */ mtUse=new Map();
  try{if((await inventory()).some(e=>e.name==='xensonar-multitrack-v1')){const mdb=await open('xensonar-multitrack-v1');try{
   if(mdb.objectStoreNames.contains('projects')){
    const project=await tx(mdb,'projects','readonly',(s,set)=>{const q=s.get('current');q.onsuccess=()=>set(q.result)});
    for(const t of (Array.isArray(project?.tracks)?project.tracks:[]))for(const c of (Array.isArray(t?.clips)?t.clips:[]))if(typeof c?.materialId==='string')mtUse.set(c.materialId,(mtUse.get(c.materialId)||0)+1);
    const inbox=await tx(mdb,'projects','readonly',(s,set)=>{const q=s.get('inbox');q.onsuccess=()=>set(q.result)});
    for(const it of (Array.isArray(inbox)?inbox:[]))if(typeof it?.materialId==='string')mtUse.set(it.materialId,(mtUse.get(it.materialId)||0)+1);
   }}finally{mdb.close()}}}catch{}
  const usedIn=(/** @type {unknown} */ id)=>{const n=typeof id==='string'?mtUse.get(id):0;return n?'Multitrack · '+n+(n===1?' Clip':' Clips'):null};
  for(const [storage,owner] of /** @type {['local' | 'session', Storage][]} */ ([['local',env.localStorage],['session',env.sessionStorage]]))for(const [key,text]of localRows(owner)){
   let value;try{value=JSON.parse(text)}catch{value=text}
   const category=__XenPackageSelection41.keyCategory(key),items=catalogueItems(value),perItemBytes=items.length?Math.round((text.length*2)/items.length):0;
   items.forEach((item,index)=>{
    const /** @type {CatalogueOwner | null} */ owner=storage!=='local'||typeof item?.id!=='string'?null:
     key==='xensonar-bass-clip-library-v1'?'bass':
     key==='xensonar.nodal.instruments.v1'?'nodal':key==='xensonar.entrophon.instruments.v1'?'entrophon':
     category==='melodicProjects'&&item.composer?'melodicProject':null;
    const /** @type {CatalogueRow['native']} */ native=owner==='bass'?{kind:'bass',id:'clip:'+item.id,name:catalogueTitle(item,item.id)}:null;
    rows.push({usedIn:usedIn(item?.id),id:storage+':'+key+':'+index,source:storage,key,itemId:typeof item?.id==='string'?item.id:null,name:catalogueTitle(item,__XenPackageSelection41.groups.flatMap(group=>group.items).find(pair=>pair[0]===category)?.[1]??'Saved settings'),category,inPackage:complete||chosenLocal.has(storage+':'+key),previewable:false,bytes:perItemBytes||null,managed:!!owner,owner,revision:Number.isInteger(item?.revision)?item.revision:null,native});
   });
  }
  for(const entry of await inventory()){
   /* EYE-03: a master recording is one row (its manifest), not one row per 4 MiB PCM batch. Batches are counted by key only
      (no PCM is read); batches without a manifest are crash leftovers and get one row per recording id. */
   if(entry.name===LONG_MASTER_DB){await catalogueLongMaster(entry,rows,complete,chosen);continue}
   const db=await open(entry.name);try{for(const store of db.objectStoreNames){let /** @type {IDBValidKey | undefined} */ after,first=true;
    while(true){const row=await nextRecord(db,store,after,first);if(!row)break;after=row.key;first=false;
     const category=__XenPackageSelection41.recordCategory(entry.name,store,row.key),blob=catalogueBlob(row.value),id=JSON.stringify([entry.name,store,row.key]);
     const totalBytes=blob?Math.max(blob.size,recordPayloadBytes(row.value)):recordPayloadBytes(row.value);
     const sampleRow=entry.name==='xensonar-melodic-samples'&&store==='samples'&&typeof row.value?.id==='string';
     if(sampleRow){rows.push({id:'db:'+id,source:'database',db:entry.name,store,key:row.key,name:catalogueTitle(row.value,row.key),category,inPackage:complete||chosen.has(id),previewable:!!blob,bytes:totalBytes||null,managed:true,owner:'sample',itemId:row.value.id});if(rows.length%32===0)await yieldUI();continue}
     rows.push({usedIn:entry.name==='xensonar-material-library'&&store==='materials'?usedIn(String(row.value?.id??row.key)):null,id:'db:'+id,source:'database',db:entry.name,store,key:row.key,name:catalogueTitle(row.value,row.key),category,inPackage:complete||chosen.has(id),previewable:!!blob,bytes:totalBytes||null,managed:entry.name==='xensonar-material-library'&&store==='materials',materialId:entry.name==='xensonar-material-library'&&store==='materials'?String(row.value?.id??row.key):null});
     if(rows.length%32===0)await yieldUI();
    }
   }}finally{db.close()}
  }
  for(const field of /** @type {(keyof WorkspaceRuntime)[]} */ (Object.keys(runtime??{})))rows.push({id:'runtime:'+field,source:'runtime',name:field==='main'?'Current main room':'Current Melodic / Forge editor',category:field==='main'?'currentMain':'currentEditor',inPackage:complete||!!plan?.runtime?.[field],previewable:false,managed:false});
  return rows;
 }
 /** Deletes sounds nobody uses, cuts donors down to their mask and drops channels that can be calculated. @returns {Promise<import('../ts/runtime/packageStation').OptimizeResult>} */
 async function optimizeStorage(){
  if(__xmemRootPilotEarly()||globalThis.__XMEM_MR03_ENABLE_MELODIC__===true)throw Error('XMEM-MR03C OPTIMIZE BLOCKED.');
  check(!busy,'Ein Vorgang läuft bereits.');
  check(!env.localStorage.getItem(JOURNAL),'Zuerst die ausstehende Wiederherstellung abschließen.');
  const compactApi=getCompactApi();
  check(compactApi&&typeof compactApi.compactIfRedundant==='function','PCM-Optimierung ist nicht verfügbar.');
  busy=true;aborted=false;
  let beforeBytes=0,afterBytes=0,trimmedDonors=0,compactedAssets=0,prunedOrphans=0;
  try{
   const dbs=await inventory();
   if(dbs.some(d=>d.name==='xensonar-spectral-forge-material-intake-v1')){
    const db=await open('xensonar-spectral-forge-material-intake-v1');
    try{
     if(db.objectStoreNames.contains('records')){
      const keys=await tx(db,'records','readonly',(s,set)=>{const /** @type {IDBValidKey[]} */ found=[],q=s.openKeyCursor();q.onsuccess=()=>{const c=q.result;if(!c){set(found);return}found.push(c.primaryKey);c.continue()}});
      const /** @type {Set<unknown>} */ protectedAssets=new Set(),/** @type {Map<unknown, DonorRow[]>} */ presetsByAsset=new Map();
      for(const k of keys){
       const ks=String(k);
       if(ks.startsWith('workspace:')){
        const row=await tx(db,'records','readonly',(s,set)=>{const q=s.get(k);q.onsuccess=()=>set(q.result)});
        const ref=row?.value?.source?.sourceAsset?.__materialIntakeAssetRef;
        if(typeof ref==='string'&&ref.startsWith('asset:'))protectedAssets.add(ref);
       }else if(ks.startsWith('donor-library:preset:')){
        const row=await tx(db,'records','readonly',(s,set)=>{const q=s.get(k);q.onsuccess=()=>set(q.result)});
        const aid=row?.value?.assetId;
        if(typeof aid==='string'&&aid.startsWith('asset:')){
         const list=presetsByAsset.get(aid)??[];list.push(row);presetsByAsset.set(aid,list);
        }
       }
      }
      for(const k of keys){
       if(!String(k).startsWith('asset:'))continue;
       let /** @type {AssetRow | null} */ assetRow=await tx(db,'records','readonly',(s,set)=>{const q=s.get(k);q.onsuccess=()=>set(q.result)});
       if(!assetRow)continue;
       const b=recordPayloadBytes(assetRow);beforeBytes+=b;
       const isProtected=protectedAssets.has(k),donorPresets=presetsByAsset.get(k)??null;
       if(!isProtected&&(!donorPresets||!donorPresets.length)){
        await tx(db,'records','readwrite',s=>s.delete(k));
        prunedOrphans++;
       }else if(!isProtected&&donorPresets&&typeof compactApi.trimDonorAssetForSelection==='function'&&assetRow.value&&donorPresets.every(p=>p?.value?.selection?.fineLoopRange&&compactApi.shouldTrimDonorAsset(/** @type {AssetRow} */ (assetRow).value,p.value.selection.fineLoopRange))){
        const /** @type {Map<unknown, AssetRow>} */ newAssets=new Map(),/** @type {DonorRow[]} */ updatedPresets=[];
        for(const p of donorPresets){
         const trimmed=/** @type {TrimmedAsset} */ (compactApi.trimDonorAssetForSelection(assetRow.value,p.value.selection.fineLoopRange));
         if(!newAssets.has(trimmed.assetId))newAssets.set(trimmed.assetId,{...assetRow,id:trimmed.assetId,value:trimmed.asset,updatedAt:Date.now()});
         updatedPresets.push(rewriteDonorPresetForTrimmed(p,trimmed));
        }
        await tx(db,'records','readwrite',s=>{
         for(const row of newAssets.values())s.put(row);
         for(const row of updatedPresets)s.put(row);
         if(!newAssets.has(k))s.delete(k);
        });
        for(const row of newAssets.values())afterBytes+=recordPayloadBytes(row);
        trimmedDonors+=updatedPresets.length;
       }else if(assetRow.value&&typeof assetRow.value==='object'){
        const res=compactApi.compactIfRedundant(assetRow.value,{stripWaveHistory:!isProtected,stripWaveMeta:!isProtected});
        if(res.changed){
         const nextRow={...assetRow,value:res.value};
         await tx(db,'records','readwrite',s=>s.put(nextRow));
         afterBytes+=recordPayloadBytes(nextRow);
         compactedAssets++;
        }else afterBytes+=b;
       }else afterBytes+=b;
       assetRow=null;
       await yieldUI();
      }
     }
    }finally{db.close()}
   }
   if(dbs.some(d=>d.name==='xensonar-spectral-forge-experiment-state')){
    const db=await open('xensonar-spectral-forge-experiment-state');
    try{
     if(db.objectStoreNames.contains('records')){
      const keys=await tx(db,'records','readonly',(s,set)=>{const /** @type {IDBValidKey[]} */ found=[],q=s.openKeyCursor();q.onsuccess=()=>{const c=q.result;if(!c){set(found);return}found.push(c.primaryKey);c.continue()}});
      for(const k of keys){
       if(!String(k).startsWith('asset:'))continue;
       let /** @type {AssetRow | null} */ assetRow=await tx(db,'records','readonly',(s,set)=>{const q=s.get(k);q.onsuccess=()=>set(q.result)});
       if(!assetRow)continue;
       const b=recordPayloadBytes(assetRow);beforeBytes+=b;
       if(assetRow.value&&typeof assetRow.value==='object'){
        const res=compactApi.compactIfRedundant(assetRow.value,{stripWaveHistory:false});
        if(res.changed){
         const nextRow={...assetRow,value:res.value};
         await tx(db,'records','readwrite',s=>s.put(nextRow));
         afterBytes+=recordPayloadBytes(nextRow);
         compactedAssets++;
        }else afterBytes+=b;
       }else afterBytes+=b;
       assetRow=null;
       await yieldUI();
      }
     }
    }finally{db.close()}
   }
   await cleanupStaleSpools().catch(()=>{});
   if(trimmedDonors>0&&typeof env.dispatchEvent==='function'&&typeof env.Event==='function'){
    try{env.dispatchEvent(new env.Event('xensonar:donor-library-changed'))}catch{}
   }
   return {beforeBytes,afterBytes,savedBytes:Math.max(0,beforeBytes-afterBytes),trimmedDonors,compactedAssets,prunedOrphans};
  }finally{busy=false}
 }
 /** @param {CatalogueRow} row @returns {Promise<Blob>} */
 async function catalogueAudio(row){
  check(row?.source==='database'&&dbKey(row.db),'Unbekannte Audioquelle.');const db=await open(row.db);
  try{check(db.objectStoreNames.contains(row.store),'Audioarchiv nicht verfügbar.');const value=await tx(db,row.store,'readonly',(store,set)=>{const q=store.get(row.key);q.onsuccess=()=>set(q.result)});const blob=catalogueBlob(value);check(blob&&blob.size>0,'Für diesen Eintrag ist keine Audio-Vorschau gespeichert.');return blob}finally{db.close()}
 }
 return /** @type {Readonly<import('../ts/runtime/packageStation').PackageStation>} */ (Object.freeze({configure:(/** @type {import('../ts/runtime/packageStation').PackageStationHooks} */ v)=>{hooks={...hooks,...v}},catalogue,catalogueAudio,optimizeStorage,prepare,prepareXmemLab,previewRestore,restoreXmemLab,verifyXmemLab,importFiles,isPackage,boot,consumeRuntime,
  inspect:(/** @type {Blob} */ file)=>walk(source(file)),catalogueInspect,stats:()=>({...stats}),diagnostics:()=>({schemaVersion:4,events:[...events],limits:{chunkBytes:CHUNK,recordAtATime:true},stats:{...stats}}),_test:env.__XEN_PACKAGE_STATION_TEST__===true?{encode,decode,writer,reader,source,walk,spool,exportSpool,applyArchive,inventory,localRows,crc,resetStats,JOURNAL,RUNTIME,TRANSPORT,selectionPlan,writeArchive,xmemWitness,cleanupStaleSpools,recordPayloadBytes,optimizeStorage}:undefined}));
}
let __xenPackageStation4Instance;
(__xenPackageStation4Instance=__createXenPackageStation4);
