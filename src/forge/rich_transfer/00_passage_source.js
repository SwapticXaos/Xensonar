// @ts-check
/* One sample range for both Rich Transfer modes. PCM arrays are owned by the
   audio asset and replaced when edited. The tokens are local to this session. */

/**
 * @typedef {{
 *   key: string;
 *   source: any;
 *   kind: string;
 *   label: string;
 *   startSec: number;
 *   durationSec: number;
 *   rate: number;
 *   left: Float32Array;
 *   right: Float32Array;
 * }} ForgeResolvedPassage
 * @typedef {{
 *   passage: ForgeResolvedPassage | null;
 *   promise: Promise<ForgeResolvedPassage> | null;
 * }} ForgeLibraryEntry
 * @typedef {{ kind?: string; id?: any }} ForgePassageSpec
 */

/**
 * @param {{
 *   readMask: () => any;
 *   readDonor: () => any;
 *   readMaterial: () => any;
 *   loadLibrary: (id: any) => Promise<any>;
 *   prepareDonor: (source: any, isAborted: () => boolean) => Promise<any>;
 * }} deps
 */
function __createForgeTransferPassages({readMask, readDonor, readMaterial, loadLibrary, prepareDonor}){
 /** @type {WeakMap<object, number>} */
 const arrayIds=new WeakMap();
 /** @type {Map<any, ForgeLibraryEntry>} */
 const library=new Map();
 /** @type {WeakMap<object, Readonly<ForgeResolvedPassage>>} */
 const descriptors=new WeakMap();
 let nextArrayId=0,libraryRevision=0;
 /** @param {Float32Array | null | undefined} samples @returns {number} */
 function arrayId(samples){
  if(!samples)return 0;
  if(!arrayIds.has(samples))arrayIds.set(samples,++nextArrayId);
  return /** @type {number} */ (arrayIds.get(samples));
 }
 /**
  * @param {any} asset
  * @param {{ startSec?: number; durationSec?: number } | null | undefined} range
  * @param {string} kind
  * @param {string} [label]
  * @returns {Readonly<ForgeResolvedPassage> | null}
  */
 function describe(asset,range,kind,label){
  /** @type {Float32Array | undefined} */
  const left=asset?.leftSamples?.length?asset.leftSamples:asset?.monoSamples;
  const rate=asset?.sampleRate;
  if(!left?.length||!Number.isFinite(rate)||rate<=0)return null;
  /** @type {Float32Array} */
  const right=asset.rightSamples?.length===left.length&&asset.channelCount!==1?asset.rightSamples:left;
  const start=Math.min(left.length,Math.max(0,Math.round((range?.startSec??asset.importStartSec??0)*rate)));
  const seconds=range?.durationSec??asset.importDurationSec;
  const length=Math.min(left.length-start,seconds>0?Math.round(seconds*rate):left.length-start,30*rate);
  if(!Number.isFinite(start)||!(length>=16))return null;
  const key=JSON.stringify([arrayId(left),arrayId(right),arrayId(asset.monoSamples),rate,start,length]);
  const cached=descriptors.get(asset);
  if(cached?.key===key&&cached.kind===kind&&cached.label===(label||asset.fileName||'Audio Passage'))return cached;
  const startSec=start/rate,durationSec=length/rate;
  // Keep the original Donor source key when quantizing the same selection.
  const exact=Math.round(asset.importStartSec*rate)===start&&Math.round(asset.importDurationSec*rate)===length;
  const source=exact?asset:{...asset,importStartSec:startSec,importDurationSec:durationSec,analysisCache:undefined};
  const leftRange=left.subarray(start,start+length);
  const passage=Object.freeze({
   key,
   source,kind,label:label||asset.fileName||'Audio Passage',startSec,durationSec,rate,
   left:leftRange,
   right:right===left?leftRange:right.subarray(start,start+length)
  });
  descriptors.set(asset,passage);
  return passage;
 }
 function preparedDonor(){
  const donor=readDonor();
  if(!donor?.model?.hybrid)return null;
  const passage=describe(donor.source,null,'donor');
  return passage?{passage,model:donor.model,revision:donor.sourceRevision,modelRevision:donor.modelRevision}:null;
 }
 /** @param {ForgePassageSpec | null | undefined} [spec] */
 function peek(spec){
  if(spec?.kind==='library')return library.get(spec.id)?.passage??null;
  if(spec?.kind!=='mask'){
   const donor=preparedDonor();
   if(donor)return donor.passage;
  }
  const mask=readMask();
  const masked=describe(mask?.sourceAsset, mask, 'mask', mask?.label);
  return spec?.kind==='mask'?masked:masked??describe(readMaterial(),null,'material');
 }
 /** @param {ForgePassageSpec | null | undefined} [spec] @returns {string} */
 function token(spec){
  if(spec?.kind==='library')return JSON.stringify(['library',spec.id,libraryRevision]);
  const passage=peek(spec);
  return JSON.stringify([spec?.kind??'active',passage?.kind,passage?.key,passage?.label]);
 }
 function clearLibrary(){libraryRevision++;library.clear();}
 /** @param {ForgePassageSpec | null | undefined} spec @param {() => void} [check] */
 async function resolve(spec,check=()=>{}){
  check();
  const requested=token(spec);
  if(spec?.kind==='library'&&!library.has(spec.id)){
   /** @type {ForgeLibraryEntry} */
   const entry={passage:null,promise:null};
   entry.promise=Promise.resolve().then(()=>loadLibrary(spec.id)).then(item=>{
    const passage=describe(item?.source?.sourceAsset,item?.selection?.fineLoopRange,'library',item?.name);
    if(!passage)throw Error('The saved Donor has no playable passage.');
    entry.passage=passage;
    return passage;
   }).catch(error=>{
    if(library.get(spec.id)===entry)library.delete(spec.id);
    throw error;
   });
   library.set(spec.id,entry);
   while(library.size>3)library.delete(library.keys().next().value);
  }
  const ensureCurrent=()=>{
   check();
   if(requested!==token(spec))throw new DOMException('Rich Transfer passage changed','AbortError');
  };
  /** @type {Readonly<ForgeResolvedPassage> | null} */
  let passage;
  try{passage=spec?.kind==='library'?await /** @type {Promise<ForgeResolvedPassage>} */ (library.get(spec.id)?.promise):peek(spec);}
  catch(error){ensureCurrent();throw error;}
  ensureCurrent();
  if(!passage)throw Error(spec?.kind==='mask'?'Select a purple mask in Sound Material.':
   'Load audio in Sound Material or choose a saved Donor for Rich Transfer.');
  return passage;
 }
 /** @param {ForgePassageSpec | null | undefined} spec @param {() => void} [check] */
 async function preparePhrase(spec,check=()=>{}){
  const requested=token(spec);
  const passage=await resolve(spec,check);
  if(passage.durationSec<.025||passage.durationSec>8)throw Error('Phrase needs a passage between 25 ms and 8 seconds. Select a shorter purple mask or saved Donor.');
  const current=preparedDonor();
  const model=current?.passage.key===passage.key?current.model:
   await prepareDonor(passage.source,()=>{
    try{check();return requested!==token(spec);}catch{return true;}
   });
  check();
  if(requested!==token(spec))throw new DOMException('Rich Transfer passage changed','AbortError');
  if(!model?.hybrid)throw Error('The selected passage could not be analyzed for Phrase.');
  const reused=current?.passage.key===passage.key;
  return {passage,model,revision:reused?current.revision:null,modelRevision:reused?current.modelRevision:null};
 }
 return Object.freeze({peek,resolve,token,clearLibrary,preparePhrase,preparedDonor});
}
/** @param {any} params @returns {boolean} */
function __forgeRichActive(params){
 return !!(params?.gestaltPilot && params.gestaltMode==='phrase' && params.variantRevision==='revised');
}

