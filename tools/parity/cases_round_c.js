/* Cases for tools/parity/compare_builds.cjs: Round C (TS-MOD-42..45), room 3 topology, particle tone planner,
   FX curves and taps, room registry and commons field. Runs inside the bundle scope under the legacy names, so the
   same text works before and after a function moved to TypeScript. Every case reseeds Math.random. */
(()=>{
let s=20261229;const R=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};Math.random=R;
const r=(a,b)=>a+(b-a)*R(),pick=a=>a[Math.floor(R()*a.length)],n01=()=>R()<.12?pick([0,1,-.2,1.3,.5]):R();
const ser=v=>JSON.stringify(v,(k,x)=>k==='exportedAt'||k==='generatedAtIso'?'t':typeof x==='function'?'fn':x===undefined?'~u':typeof x==='number'?(Number.isNaN(x)?'~nan':x===Infinity?'~inf':x===-Infinity?'~-inf':Object.is(x,-0)?'~-0':x):x instanceof Map?{m:[...x]}:x instanceof Set?{s:[...x]}:ArrayBuffer.isView(x)?{a:Array.from(x)}:x);
const out={},T=(name,n,f)=>{const a=out[name]=[];for(let i=0;i<n;i++){s=(i*7919+[...name].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7))>>>0;R();R();let v;try{v=ser(f(i))}catch(e){v='THROW '+e.name}a.push(v===undefined?'~u':v)}};
const C=(name,f)=>T(name,1,f);
// constants
C('constants',()=>({iwe,uwe,dwe,mwe,pwe,Ft,hwe,ywe,__xenPureSampleTonePlan,Iwe,eE,tRe,D8,tE,__xenRoom3SnapshotKeys,__xenRoom3ControlKeys,bZ,x6,cae,p4,uae,P6,b4,Fae,Tae,Bae,Oae}));
const types=[...tRe,'drive','nope',null,undefined,3],presets=[...Object.keys(tE),'nope',null,undefined],fam=[...new Set(Object.values(eE).map(x=>x.family))];
const labels=['1/1','3/2','5/4','7/4','9/8','13/8','15/8','27/16','a','','7/5'];
const node=i=>{const o={label:pick(labels),freq:pick([110,220,330,r(60,900)]),x:r(-20,820),y:r(-20,620),energy:n01(),pulse:R()};if(R()<.7)o.residentId='r'+i;if(R()<.6)o.myzelAuraRadius=r(10,300);if(R()<.6)o.myzelEffectStrength=n01();if(R()<.5)o.myzelEffectModuleType=pick(types);if(R()<.4)o.myzelEffectPresetId=pick(presets);if(R()<.2)o.isCustomResident=true;if(R()<.3)o.id='id'+i;return o};
const nodes=()=>Array.from({length:pick([0,1,2,3,5,9,14])},(_,i)=>node(i));
const cur=()=>({x:r(0,800),y:r(0,600),vx:r(-9,9),vy:r(-9,9)});
T('A9',30,i=>A9(types[i%types.length]));T('x9',30,i=>x9(types[i%types.length]));T('nRe',30,i=>nRe(types[i%types.length]));T('M9',30,i=>M9(presets[i%presets.length]));T('w9',30,i=>w9(presets[i%presets.length]));T('iRe',30,i=>iRe(presets[i%presets.length]));T('p0',30,i=>p0(presets[i%presets.length]));
T('wn',200,()=>wn(pick(types),pick(fam),n01(),r(0,400),r(0,5),R()<.5?undefined:{q:R()}));
T('oRe',200,i=>oRe(node(i),i));T('lRe',300,i=>lRe(node(i),i));T('cRe',800,i=>cRe(node(i),i,800,600));
const timbre=()=>({brightness:n01(),roughness:n01(),metallicity:n01(),breath:n01(),body:n01(),formant:n01(),partialBias:n01()});
T('rRe',300,()=>rRe(pick(types),{normalizedX:n01(),normalizedY:n01(),energy:n01(),freq:r(50,900),timbre:timbre()}));
T('sRe',400,()=>sRe({presetId:pick(presets),effectId:R()<.5?undefined:pick(tRe),normalizedX:n01(),normalizedY:n01(),energy:n01(),freq:r(50,900),timbre:timbre(),source:R()<.5?undefined:'x'}));
T('lk',200,()=>lk(Array.from({length:Math.floor(r(0,8))},R).sort(),n01()));T('Jwe',300,()=>Jwe(nodes(),800,600));T('R9',200,()=>R9(pick(fam),pick(fam)));T('_8',300,()=>[_8(r(0,400),r(-5,300),r(.3,4)),_8(r(0,99),r(1,99)),z1(r(0,400),r(-5,300),r(.3,4))]);
T('hRe',200,()=>hRe({x:R(),y:R()},{x:R(),y:R()},R()<.1?{x:.5,y:.5}:{x:R(),y:R()}));T('SRe',200,()=>SRe(R(),R(),R()));T('h0',50,i=>[h0(node(i),i),f0(node(i)),j8(node(i)),bRe(node(i))]);
const cfgs=ns=>ns.length?yRe({nodes:ns,ball:cur(),width:800,height:600}).nodeConfigs:[];
T('dRe',200,()=>dRe(cfgs(nodes())));T('mRe',200,()=>mRe(cfgs(nodes()),800,600));T('yRe',250,()=>yRe({nodes:nodes(),ball:cur(),width:800,height:600}));T('fRe',150,()=>{const n=nodes();return fRe({ball:cur(),nodes:n,nodeConfigs:cfgs(n)})});
T('ARe',300,()=>ARe({nodes:nodes(),width:800,height:600,rootPoint:{x:400,y:492}}));T('MRe',200,()=>MRe(yRe({nodes:nodes(),ball:cur(),width:800,height:600}),R()<.5?undefined:3));
T('mix',200,()=>{const m=N8();let w=0;for(let i=0;i<5;i++){const c=cRe(node(i),i,800,600);for(const x of c.modules??[]){const k=R();w+=k;ck(m,x,k)}}return [m,uRe(m,w)]});
T("vMbd",200,i=>{const c=cfgs([node(1),node(2)])[0].config;return [vM(c),fam.map(f=>bd(c,f))]});
T('CRe chain',60,()=>{const n=nodes(),c=cur(),p={tension:n01(),slimLayers:n01(),rawReality:n01(),intensityGlobal:R()};let prev={...Jwe(n,800,600),flux:0};const o=[];for(let k=0;k<40;k++){if(R()<.1&&n.length)pick(n).energy=1;const f=CRe({nodes:n,cursor:c,params:p,width:800,height:600,targetGameHeight:500,previousConstellation:prev});prev=f.constellationState;if(k%8===0)o.push(f,structuredClone(c),n.map(x=>x.energy))}return o});
T('room3Body',30,()=>{const n=nodes(),snap=CRe({nodes:n,cursor:cur(),params:{tension:R(),slimLayers:R(),rawReality:R()},width:800,height:600,targetGameHeight:500,previousConstellation:{...Jwe(n,800,600),flux:0}}).snapshot;const c={values:[]},k={roughness:R(),air:R(),coupling:R(),material:R(),resonance:R()};const a=__xenPrepareRoom3Body(c,snap,1,k,220,'x'),b=__xenPrepareRoom3Body(c,snap,1,k,220,'x');const d=__xenPrepareRoom3Body(c,snap,1,{...k,air:.123},r(60,400),'y');return [a,b,d,a===b,Object.keys(c).sort()]});
// particles
const pp=['glass_ping','marimba','soft_pluck','fm_bell','pizzicato','steel_pan','crystal_bowl','velvet_bloom','shimmer_pad','dust_chime','kalimba','sitar','psy_pluck','unknown',...Object.keys((typeof particlePresets==='object'&&particlePresets)||{})];
const allP=[...new Set([...pp,...(()=>{try{return j_presets}catch{return[]}})()])];
const axes=()=>({brightness:n01(),attackHardness:n01()});
const tone=(p)=>Awe({preset:p,freq:r(40,2400),offset:R(),volume:R(),axes:axes(),sampleRoute:R()<.3,...(R()<.5?{random:()=>.3}:{})});
T('Awe',900,i=>tone(allP[i%allP.length]));T('stretch',150,()=>__f35655StretchParticleTonePlan(R()<.1?null:tone(pick(allP)),R()<.7));T('zt',20,()=>zt(1,2,3,'x',4,5,6,7));
const sel=()=>R()<.7?pick(allP):pick(['sample:x','shared:abc','sample:1:2']);
const plan=()=>xwe({currentTimeSec:10},{presetOverride:R()<.3?sel():undefined,particlePreset:sel(),when:R()<.5?undefined:r(9,12),impactPosition:R()<.6?{x:r(0,1100),y:r(0,600)}:undefined,particleGradientX:pick(['none','left_quiet_right_loud','brightness']),particleGradientY:pick(['none','x']),sourceKind:pick(['particle','resident','preview']),freq:r(40,2400),volume:R(),sustainExtended:R()<.4});
T('xwe',600,plan);
T('swe',50,()=>[swe({bodyScale:R()}),lwe(R(),R(),R()),Tf(pick([R(),null,NaN,'x',1/3])),lp(R()*1e4,pick([null,R()*1e4]))]);
T('cwe',500,()=>{const log=[];const t={freq:r(40,2400),rootFreq:220,volume:R(),requestedAtMs:5,when:R(),sourceKind:pick(['particle','resident','preview']),sustainExtended:pick([true,false,undefined]),targetDestinations:[1],sampleProfileMode:R()<.5?undefined:'m',previewDurationSec:R()<.5?undefined:2,tonePlanning:plan()};const o=cwe({beginTransientEvent:(...a)=>{log.push(a);return{bodyScale:(a[2]*7)%1,intensity:a[2]}}},t);return[o,log]});
T('admission',300,i=>{const log=[];const o=vwe({guardState:globalThis.__fg??=(()=>{try{return structuredClone({totalCount:0,particleCount:0,residentCount:0,windowStartSec:0,recent:[],events:[]})}catch{return{}}})(),recordAudioPressureCount:(...a)=>log.push(a)},{nowSec:i*.003,sourceKind:pick(['particle','resident']),volume:pick([R(),0,4e-4]),traceId:'t'});return[o,log]});
C('Ft after',()=>({...Ft,lastIntentAtMs:0,lastAdmissionAtMs:Ft.lastAdmissionAtMs!=null,lastRejectAtMs:Ft.lastRejectAtMs!=null,lastThinAtMs:Ft.lastThinAtMs!=null}));
C('gwe/bwe',()=>{for(let i=0;i<60;i++){gwe({sourceKind:pick(['particle','resident','preview']),requestedVolume:R(),freq:pick([R()*400,NaN,undefined])});bwe({sourceKind:'particle',dispatchKind:pick(['sample','synth']),volume:R()*.3,freq:200,bodyVoiceBudget:pick([1,2,4]),transientIntensity:R(),sampleProfileMode:pick([undefined,'q'])})}return[Ft.counters,Ft.lastFreq,Ft.lastDispatchKind,Ft.lastSampleProfileMode,Ft.lastTransientIntensity]});
T('Swe',3,i=>Swe(['particle','resident','x'][i]));
C('Mwe',()=>{const l=[];Mwe((...a)=>l.push(a))({freq:1,offset:2,dur:3,type:'t',volume:4,q:5,cutoff:6},'a','b');return l});C('wwe',()=>wwe({ctx:1,getMainOutput:2,playScheduledTone:()=>0,playNoiseAccent:3,triggerBodyExciter:4,recordAudioPressureCount:5,transientRuntime:6,getLiveContext:7,getLiveParticlePreset:8,getLiveParticleSourceGeneration:9,extra:1}));
C('Rwe',()=>{const l=[];const f=n=>x=>l.push([n,x]);Rwe({ctx:'c',ensureCollectiveMemoryFx:f('a'),ensurePsychedelicSpiralDevice:f('b'),ensureTransientDriveDevice:f('c'),ensureSchwarmdeuterDevice:f('d'),ensureMyzelPostFxRouter:f('e')});return l});
T('Cwe',40,()=>{const v=()=>pick([null,undefined,{connect(){},x:R()},0]);return Cwe({targetDestination:v(),transientDriveParticles:v(),psychedelicSpiralParticles:v(),collectiveMemoryParticles:v(),schwarmdeuterParticles:v(),myzelPostFxParticles:v()})});
T('grain',200,()=>[Dwe(r(-1,12),R()),Owe({noteStart:R(),nominalDur:R(),grainSpacing:R()*.02},Math.floor(R()*90)),Hwe({a:1},R(),R(),pick([true,false,undefined])),Vwe({when:pick([undefined,NaN,R()]),offset:R()},{offset:R()})]);
C('ML',()=>{const a=[];let n=0;const m=new ML(3,k=>({k,n:++n}));for(const k of [1,2,3,1,4,1,2,NaN,-0,0,0,5,3])a.push(m.get(k));let e1='';try{new ML(0,()=>0)}catch(e){e1=e.name+e.message}return[a,m.size,e1,m.capacity]});
C('P3C',()=>{const l=[],mk=()=>({transientDriveParticles:{},psychedelicSpiralParticles:{},collectiveMemoryParticles:{},schwarmdeuterParticles:{},myzelPostFxParticles:{}});let n=mk();const f=k=>()=>l.push(k),e={ctx:{state:'running'},ensureCollectiveMemoryFx:f(1),ensurePsychedelicSpiralDevice:f(2),ensureTransientDriveDevice:f(3),ensureSchwarmdeuterDevice:f(4),ensureMyzelPostFxRouter:f(5)};const g=()=>n,P=__XenP3CPrepareParticleFX,M=__XenP3CParticleFXMatches;const o=[P(null,g),P({...e,ctx:{state:'suspended'}},g),P(e),M(e.ctx,n),P(e,g),M(e.ctx,n),M(e.ctx,null),P(e,g)];n={...n,schwarmdeuterParticles:{}};o.push(M(e.ctx,n),P(e,g),M(e.ctx,n));return[o,l]});
// curves
T('curves',60,()=>{const e=pick([0,.1,.35,1,1.6,3,R()*4]);return[RP(e),Tx(e),yZ(R(),R(),pick([undefined,64])),SZ(pick([undefined,33])),DZ(e,pick([undefined,50])),BZ(r(-.5,1.5)),RP(),Tx()]});
T('loud',200,()=>[iZ(r(-50,1300),R()<.8,pick(['none','left_quiet_right_loud','left_loud_right_quiet','zz'])),Ex(r(-.2,1.2),pick(['abrupt','linear','bellcurve','exponential','late_falloff','q'])),bj(pick(['bp','ji']),Math.floor(r(0,14)),Math.floor(r(0,14)))]);
T('taps',150,()=>{const mk=()=>({tap:pick(['pre_fx','post_fx','monitor']),activeVoices:Math.floor(r(0,9)),timestampSec:R(),rms:R()*.3,peak:R()});let e={latestTapSnapshots:[],z:1};for(let i=0;i<Math.floor(r(0,30));i++)e=fZ(e,mk(),R()<.5?undefined:4);const an={getByteTimeDomainData(b){for(let i=0;i<b.length;i++)b[i]=R()*256}};return[e,gZ(e.latestTapSnapshots),vj(e),pZ(an,new Uint8Array(32)),hZ('pre_fx',an,new Uint8Array(16),1,2),hZ('x',null,1,1,1)]});
// rooms
const ids=x6.map(x=>x.id??x.room??x);
T('rooms',40,i=>{const id=[...ids,'NOPE',null][i%(ids.length+2)];let z;try{z=Zre(id)}catch(e){z=e.message}return[Vx(id),Jre(id),z,mae(id),mae(id,{limit:2})]});
T('worlds',p4.length+5,i=>{const w=p4[i];return[w?dae(w):0,k6(w?.id??'edo17_foo_bar'),hae(w?.id??null),uae.map(j=>pae(j,w?.id??null)),k6(['a_b','edo31_x_y','q'][i%3])]});
T('commons',30,()=>{const kind=pick(['edo12','ji']);const f=Hae();f.agents=zae(kind,1100,560);const log=[],o=[];f.integrity=pick([100,40]);for(let k=0;k<120;k++){if(R()<.15)f.pulses.push({x:R()*1100,y:R()*560,r:0,life:1});f.cursorX=R()<.1?f.wispX:f.cursorX;o.push(jae(f,.016,k*16,{bpm:120,grooveOn:R()<.5,pulsePower:1,width:1100,height:560},(...a)=>log.push(a)))}return[o,f,log]});
T('commons2',30,i=>[Pae(['a','S','ArrowUp','x','L'][i%5]),Iae({clientX:r(-9,900),clientY:r(-9,900),rectLeft:3,rectTop:4,rectWidth:pick([0,500]),rectHeight:300,canvasWidth:1100,canvasHeight:560}),wae({quantizeOn:i%2,quantizeBpm:119.6,quantizeSubdivision:16}),Dae(['ji','bp','edo17',undefined,'zz'][i%5]),Nae(...[[null,'ji'],[null,'q'],[null,undefined],[{gridTuning:'bp'},0],[{gridTuning:'ji',label:'L'},0]][i%5]),_ae(['edo12','ji'][i%2]),C1(R(),R(),R(),R())]);
return JSON.stringify(out);
})()
