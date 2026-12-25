import { prepareParticleWaveBank } from './particleResidentPrepared';
declare const self:{onmessage:((event:MessageEvent)=>void)|null;postMessage:(message:unknown,transfer?:Transferable[])=>void;close:()=>void};
self.onmessage=event=>{
  const m=event.data;
  if(m?.type!=='prepare' || !Number.isSafeInteger(m.session) || m.session<1)return;
  try {
    const bank=prepareParticleWaveBank();
    self.postMessage({type:'prepared',session:m.session,bank},[bank.buffer]);
  } catch (error) {self.postMessage({type:'fault',session:m.session,reason:'wave-bank',
    message:error instanceof Error?error.message:String(error)});}
  self.close();
};
// The host starts the expensive bank build only after this script has loaded
// and installed its handler. Cold musical attacks keep their existing owner.
self.postMessage({type:'worker-ready'});
