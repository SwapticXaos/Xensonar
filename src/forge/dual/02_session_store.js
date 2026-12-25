// @ts-check
/* Session restoration contains real PCM, not merely source filenames. */
const __F35636DualStore=(()=>{
  const store=__XenTs_versionedStore.createIdbStore({
    owner:'forge-dual-donor',dbName:'xensonar-dual-donor-material-f35636',storeName:'sessions',openErrorMessage:'Session storage unavailable.'
  });
  /** @param {any} value */
  async function write(value){
    const sources=Object.fromEntries(['A','B'].map(slot=>{const s=value.sources?.[slot];return [slot,s?{...s,samples:s.samples.slice()}:null];}));
    return store.put('current',{...value,sources});
  }
  return Object.freeze({read:()=>store.get('current'),write,health:()=>store.health()});
})();

/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */
