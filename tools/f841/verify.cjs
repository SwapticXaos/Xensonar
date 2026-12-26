const fs=require('fs'),assert=require('node:assert/strict'),strip=require('node:module').stripTypeScriptTypes,read=f=>fs.readFileSync(f,'utf8');
const F=require('./F.json'),rank=require('./rank.json'),checks=[];
const old=(fn,...names)=>{const a=F.filter(p=>p.endsWith('/'+fn+'.ts'));assert.equal(a.length,1);return Function(strip(read('hist/'+a[0])).replaceAll('export ','')+';return ['+names+']')()};
const path=n=>rank[F.find(p=>p.endsWith('/'+n+'.ts'))][1][0][0];
const js=(p,a,b)=>read('now/'+path(p)).split('\n').slice(a-1,b).join('\n');
const current=(n,a,b,...ids)=>Function(js(n,a,b)+';return ['+ids+']')();
const check=(n,count,desc)=>{console.log(n,count,desc);checks.push([n,count,desc])};
{
let [a]=old('waveStarterExecutionEligibility','resolveWaveStarterExecutionEligibility'),[b]=current('waveStarterExecutionEligibility',91,123,'PCe'),count=0;
for(let i=0;i<64;i++)for(let g of [0,.0001,.000101])for(let s of [0,.02,.02001])for(let m of [undefined,'','fixture']){
 let x={heldLong:!!(i&1),forceSustainExtend:!!(i&2),bodyExciterExpected:!!(i&4),activeWaveAux:!!(i&8),overtonesEnabled:!!(i&16),c11CorePlanReady:!!(i&32),waveGradientAmount:g,swellBlend:s,c11CorePlanReason:m};
 assert.deepStrictEqual(a(x),b(x));count++}
check('eligibility',count,'64 x 3 x 3 x 3')}
{
let a=old('residentPcmBankBudget','RESIDENT_PCM_BANK_BUDGET_BYTES','readResidentPcmBankBudget','reserveResidentPcmBank'),b=current('residentPcmBankBudget',5,17,'Xj','RS','Yj');
assert.equal(a[0],b[0]);let count=0;
function test([limit,get,put]){let out=[],active=[],seed=7;for(let i=0;i<500;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let cost=[0,-1,NaN,1.1,limit,limit+1,1,123,524288,4096][seed%10];const r=put(cost);if(r)active.push(r);if(active.length&&(i%4===0)){let item=active.shift();item.release();item.release()}out.push([!!r,get()])}active.forEach(t=>t.release());assert.equal(get().bytes,0);return out}
assert.deepStrictEqual(test(a),test(b));check('budget',500,'reserve/release')}
{
let [a]=old('donorNoiseBank','createDonorNoiseBank'),[b]=current('donorNoiseBank',8,33,'bU'),count=0;
for(let sr of [8000,22050,44100,48000,96000])for(let n of [1,2,6,12,24,64]){
 let x=a(sr,n),y=b(sr,n);assert.deepStrictEqual(x.poles,y.poles);
 for(let i=0;i<12;i++){let amps=Array.from({length:n},(_,k)=>[NaN,0,-1,1,Math.sin(k+i),k===i?1:0][i%6]);assert.deepStrictEqual(x.coefficientsFor(amps),y.coefficientsFor(amps));count++}
}check('noise',count,'poles + coefficients')}
{
require('./now/src/audio/00_dsp_primitives.js');let [a]=old('donorResidualTexture','createDonorResidualTexture'),[b]=current('donorResidualTexture',34,83,'yU');let n=0,d=0,max=0;
for(let sr of [11025,44100,48000,96000])for(let v of [0,1,17]){
 let x=a(sr,v),y=b(sr,v);
 for(let i=0;i<8192;i++){if(i===4103){x.reset();y.reset()}let args=[[.1,.5,0,.8],[.8,.2,.4,.3],i/8192],e=Math.abs(x.read(...args)-y.read(...args));assert(Number.isFinite(e));if(e)d++;n++;max=Math.max(e,max)}
}assert.equal(d,0);check('texture',n,{d,max,engine:globalThis.__XenFFT.engine})}
{
let a=old('liveMasterBusContract','LIVE_MASTER_BUS_ROLES','LIVE_MASTER_ROLE_FILTER_CONFIGS','LIVE_MASTER_EFFECT_OUTPUT_ROLES','isNoDrumRecordingRole','resolveLiveMasterEffectOutputRole');
let b=Function('const '+js('liveMasterBusContract',862,882)+';return [Qz,WY,QY,qY,UY]')();
assert.deepStrictEqual(a.slice(0,3),b.slice(0,3));for(let r of a[0])assert.equal(a[3](r),b[3](r));for(let r in a[2])assert.equal(a[4](r),b[4](r));check('master',13,'3 tables + 4 roles + 6 routes')}
{
let a=Function(strip(read('hist/src/features/resonance/schwarmdeuter/materials.ts')).replaceAll('export ','')+';return MATERIAL_PROFILES')(),b=Function(read('now/src/runtime/instrument/01_voice_gradients_and_effects.js').split('\n').slice(1491,1499).join('\n')+';return wZ')();assert.deepStrictEqual(a,b);check('materials',Object.keys(a).length,'profiles')}
{
let [a]=old('resonanceAgentTonePlans','BASE_TONE_PLANS'),[b]=current('resonanceAgentTonePlans',437,879,'Hye');assert.deepStrictEqual(a,b);check('plans',Object.keys(a).length,'base only')}
{
let [a,b]=old('colorMap','colorMaps','buildColorLUT'),[c,d]=Function('const lerpScalar=(a,b,t)=>a+(b-a)*t;'+strip(js('colorMap',140,260)).replaceAll('export ','')+';return [SPECTROGRAM_PALETTES,buildPaletteLut]')();
for(let k in a)assert.deepStrictEqual(b(a[k]),d(c[k]));check('colors',Object.keys(a).length,'LUTs')}
{
let a=Function(strip(read('hist/src/features/l3lab/spectralForge/donorV2/donorPitch.ts')).replaceAll('export ','')+';return estimateDonorFundamental')();
let b=Function(read('now/src/app/forge/05_forge_state_and_analysis.js').split('\n').slice(1414,1446).join('\n')+';return cx')();let count=0;
let c=Function(read('now/src/forge/module_bundle/09_donorPitch.js').split('\n').slice(4).join('\n').split('},')[0]+';return estimateDonorFundamental')();
for(let sr of [11025,22050,44100,48000])for(let h of [0,51,110,220,440,443,880,1320,2020]){let s=Float32Array.from({length:Math.floor(sr*.09)},(_,i)=>Math.sin(i*2*Math.PI*h/sr));assert.deepStrictEqual(a(s,sr),c(s,sr));assert.deepStrictEqual(a(s,sr),b(s,sr));count++}check('pitch2',count,'second path')}
{
let [a]=old('waveStarterRequestTimeline','resolveWaveStarterIntendedStartTimeSec'),b=Function(strip(js('waveStarterRequestTimeline',199,216)).replaceAll('export ','')+';return resolveWaveStarterToneAudioStart')();
let x={audioNowSec:10,requestNowMs:1000,requestedAtMs:900,delaySec:.02,audioClockRunning:true};
assert.equal(a(x),b(x));x.audioStartSec=11;assert.deepEqual([a(x),b(x)],[9.92,11.02]);check('timeline',2,[a(x),b(x)])}
(async()=>{
let [a]=old('audioWorkletBlobModule','addAudioWorkletBlobModule'),trace=[],ctx={audioWorklet:{addModule:async url=>trace.push('blob')}};
let make=Function('__xenAddWorkletModule',js('audioWorkletBlobModule',294,320)+';return oW');
await a(ctx,'');await make()(ctx,'');await make(async()=>trace.push('delegate'))(ctx,'');
assert.deepEqual(trace,['blob','blob','delegate']);check('worklet',3,trace);
fs.writeFileSync('tests.json',JSON.stringify(checks))})()
