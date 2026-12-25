// @ts-check
/* Session restoration contains real PCM, not merely source filenames. */
const __F35636DualStore=(()=>{
  const DB_NAME='xensonar-dual-donor-material-f35636';
  const v2=typeof __XenTs_versionedStore!=='undefined'&&__XenTs_versionedStore.createIdbStore?.({
    owner:'forge-dual-donor',dbName:DB_NAME,storeName:'sessions',version:1,openErrorMessage:'Session storage unavailable.'
  });
  /** @type {Promise<IDBDatabase> | null} */ let opening=null;
  const open=()=>v2?v2.open():(opening||(opening=globalThis.__XenIDB.open(DB_NAME,1,{
    onUpgrade:(/** @type {IDBDatabase} */ db)=>{if(!db.objectStoreNames.contains('sessions'))db.createObjectStore('sessions');},
    onVersionChange:()=>{opening=null;},openErrorMessage:'Session storage unavailable.'
  }).catch((/** @type {any} */ e)=>{opening=null;throw e;})));
  async function read(){
    if(v2)return v2.get('current');
    const db=await open();
    return globalThis.__XenIDB.tx(db,'sessions','readonly',(/** @type {IDBTransaction} */ tx, /** @type {(v: any) => void} */ set)=>{const r=tx.objectStore('sessions').get('current');r.onsuccess=()=>set(r.result??null);});
  }
  /** @param {any} value */
  async function write(value){
    const sources=Object.fromEntries(['A','B'].map(slot=>{const s=value.sources?.[slot];return [slot,s?{...s,samples:s.samples.slice()}:null];}));
    const payload={...value,sources};
    if(v2)return v2.put('current',payload);
    const db=await open();
    return globalThis.__XenIDB.tx(db,'sessions','readwrite',(/** @type {IDBTransaction} */ tx)=>{tx.objectStore('sessions').put(payload,'current');});
  }
  return Object.freeze({read,write,health:v2?()=>v2.health():undefined});
})();

/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */
