/* Lazy proxies for Fractalia F2/F3/F4 & Donor Ecology (117 KB stays inert until Fractalia is accessed). */
const __Fractalia=__xenLazyObject('forge-fractalia','__Fractalia');
const __FractaliaLiveTransfer=__xenLazyObject('forge-fractalia','__FractaliaLiveTransfer');
const __FractaliaMaterialRuntime=__xenLazyObject('forge-fractalia','__FractaliaMaterialRuntime');
const __FractaliaExperiments=__xenLazyObject('forge-fractalia','__FractaliaExperiments');
/** @param {[]} args */ function fractaliaDonorSnapshot(...args){return __xenLoadChunk('forge-fractalia').fractaliaDonorSnapshot(...args)}
function __xenFractaliaColdSnapshot(){
  if(typeof __xenLazyRuntime==='undefined'||__xenLazyRuntime.isLoaded('chunk','forge-fractalia'))return __Fractalia.snapshot();
  try{
    const raw=typeof localStorage!=='undefined'&&(localStorage.getItem('xensonar.fractalia.f4')||localStorage.getItem('xensonar.fractalia.f3')||localStorage.getItem('xensonar.fractalia.f2'));
    return raw?JSON.parse(raw):null;
  }catch{return null;}
}
