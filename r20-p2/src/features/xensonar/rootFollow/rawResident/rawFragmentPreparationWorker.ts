import { prepareRawFragment, validRawFragmentMap, type RawFragmentMap } from './rawFragmentPrepared';
type PrepareMessage = {type:'prepare'; session:number; token:number; asset:string; sourceId:number; sampleRate:number; channels:Float32Array[]};
const workerScope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<PrepareMessage>) => void) | null;
  postMessage: (message: object, transfer?: Transferable[]) => void;
  close: () => void;
};
let preparing = false;
export function rawFragmentTransfers(channels: Float32Array[], map: RawFragmentMap): Transferable[] {
  return [...channels.map(c=>c.buffer as ArrayBuffer),map.amp.buffer as ArrayBuffer,map.slope.buffer as ArrayBuffer,
    map.energy.buffer as ArrayBuffer,map.peak.buffer as ArrayBuffer,map.base.buffer as ArrayBuffer,map.cross.buffer as ArrayBuffer];
}
workerScope.onmessage = event => {
  const m=event.data;
  if(preparing || m?.type!=='prepare')return;
  preparing=true;
  try {
    const map=prepareRawFragment(m.channels,m.sampleRate,m.sourceId);
    if(!validRawFragmentMap(map,m.sampleRate,m.channels[0].length,m.sourceId,true))throw new Error('fragment-map-values');
    workerScope.postMessage({type:'prepared',session:m.session,token:m.token,asset:m.asset,sourceId:m.sourceId,
      sampleRate:m.sampleRate,channels:m.channels,map},rawFragmentTransfers(m.channels,map));
  } catch(error) {
    workerScope.postMessage({type:'fault',session:m.session,token:m.token,asset:m.asset,sourceId:m.sourceId,
      reason:error instanceof Error ? error.message : 'fragment-preparation-failed'});
  }
  workerScope.onmessage=null;workerScope.close();
};
