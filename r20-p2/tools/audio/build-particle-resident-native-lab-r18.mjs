import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {build} from 'esbuild';
const output=path.resolve(process.argv[2]??'dist/XENSONAR_R18_PARTICLE_NATIVE_COMPARISON.html');
const source=await build({stdin:{contents:`export * from './src/features/xensonar/audio/particleResident/particleResidentCore';export * from './src/features/xensonar/audio/particleResident/particleResidentPrepared';`,resolveDir:process.cwd()},
 bundle:true,write:false,format:'iife',globalName:'lab',platform:'browser',minify:true});
const reference=await build({stdin:{contents:`export {playScheduledToneWithLifecycle as tone} from './src/features/xensonar/audio/scheduledTonePlaybackBoundary';export {triggerRoom3BodyExciterPlayback as body} from './src/features/xensonar/audio/room3BodyExciterPlaybackBoundary';`,resolveDir:process.cwd()},
 bundle:true,write:false,format:'iife',globalName:'r17',platform:'browser',minify:true,define:{'import.meta.env':'{}'},plugins:[{name:'frozen-r17',setup(b){b.onLoad({filter:/\/(scheduledTonePlaybackBoundary|room3BodyExciterPlaybackBoundary)\.ts$/},({path:p})=>({
  contents:fs.readFileSync('tools/audio/fixtures/r17-particle/'+path.basename(p)+'.txt','utf8'),loader:'ts',resolveDir:path.dirname(p)}));}}]});
const runtime=String.raw`
const $=id=>document.getElementById(id);let report=null,preview=null,playing=null,listenContext=null;
const specs=[];for(const kind of ['tone','body'])for(const rate of [44100,48000])for(const wave of ['sine','triangle','square','sawtooth'])for(const frequency of [65,220,1300])for(const q of [1,8])specs.push({kind,rate,wave,frequency,q});
function shell(rate){const nodes=[];function node(kind){const n={kind,automation:[],starts:[],stops:[],connect(){},disconnect(){},start(t){n.starts.push(t);},stop(t){n.stops.push(t);}};
 for(const key of ['gain','frequency','detune','Q']){n[key]={value:key==='gain'||key==='Q'?1:0};for(const method of ['cancelScheduledValues','setValueAtTime','setTargetAtTime','linearRampToValueAtTime','exponentialRampToValueAtTime'])n[key][method]=(...a)=>n.automation.push([key,method,...a]);}nodes.push(n);return n;}
 return {nodes,sampleRate:rate,currentTime:0,state:'running',destination:{},createGain:()=>node('gain'),createBiquadFilter:()=>node('filter'),createOscillator:()=>node('oscillator')};}
function nativeRender(ctx,spec){if(spec.kind==='tone')r17.tone({ctx,getMainOutput:()=>ctx.destination,activeScheduledTonesRef:{current:[]},transientRuntime:{releaseVoice(){},pickTargets:t=>t},recordCount(){},recordAdaptiveAction(){}},
 {freq:spec.frequency,offset:.0137,dur:.18,type:spec.wave,volume:.35,q:spec.q,cutoff:2800,options:{source:'particle'}});
 else r17.body({audioCtx:ctx,enabled:true,bodyEnabled:true,topologyMode:'performance',destination:ctx.destination,noiseBuffer:null,modal:{modes:[{freq:220},{freq:330}]},controls:{coupling:.7},recordAudioPressureCount(){}},
 {attack:.0023,duration:.19,q:spec.q,highpassHz:110,lowpassHz:4200,bodyGain:.9,noiseGain:0,voices:[{type:spec.wave,ratio:1,gain:.5,delay:.0137,detuneCents:8}]},spec.frequency,.7);}
function compileFromFrozen(spec){const ctx=shell(spec.rate);nativeRender(ctx,spec);const osc=ctx.nodes.find(n=>n.kind==='oscillator'),g=ctx.nodes.find(n=>n.kind==='gain'),filters=ctx.nodes.filter(n=>n.kind==='filter');
 const peak=g.automation.find(a=>a[1]==='linearRampToValueAtTime'),target=g.automation.find(a=>a[1]==='setTargetAtTime'),end=g.automation.find(a=>a[1]==='exponentialRampToValueAtTime');
 const parameter=(n,key)=>n.automation.find(a=>a[0]===key&&a[1]==='setValueAtTime')?.[2]??n[key].value;
 return {frequency:parameter(osc,'frequency')*2**(parameter(osc,'detune')/1200),type:spec.wave,
 filters:filters.map(n=>({type:n.type,frequency:parameter(n,'frequency'),q:parameter(n,'Q')})),
 envelope:{start:osc.starts[0],peakAt:peak[3],releaseAt:target?target[3]:peak[3],stop:osc.stops[0],floor:.0001,peak:peak[2],
 mode:target?'target':'exponential',timeConstant:target?.[4],floorAt:end?end[3]:osc.stops[0]}};}
function metrics(a,b,spec){let power=0,other=0,cross=0,error=0,attackPower=0,attackError=0,peak=0,nonfinite=0,firstNative=-1,firstDsp=-1;
 for(let i=0;i<a.length;i++){const x=a[i],y=b[i];if(!Number.isFinite(x)||!Number.isFinite(y)){nonfinite++;continue;}
 power+=x*x;other+=y*y;cross+=x*y;error+=(x-y)**2;peak=Math.max(peak,Math.abs(x-y));
 if(i<spec.rate*.04){attackPower+=x*x;attackError+=(x-y)**2;}if(firstNative<0&&Math.abs(x)>1e-7)firstNative=i;if(firstDsp<0&&Math.abs(y)>1e-7)firstDsp=i;}
 return {relativeRmsDb:20*Math.log10(Math.max(1e-15,Math.sqrt(error/Math.max(1e-30,power)))),attackRmsDb:20*Math.log10(Math.max(1e-15,Math.sqrt(attackError/Math.max(1e-30,attackPower)))),
 peakError:peak,correlation:cross/Math.max(1e-30,Math.sqrt(power*other)),onsetDifferenceFrames:firstDsp-firstNative,nonfinite};}
async function compare(spec,bank){const frames=Math.ceil(.45*spec.rate),ctx=new OfflineAudioContext(1,frames,spec.rate);nativeRender(ctx,spec);const actual=new Float32Array(frames),core=new lab.ParticleResidentCore(spec.rate),r=new Float64Array(lab.PARTICLE_RECORD_WORDS);
 core.load(bank);lab.encodeParticleOscillator(r,1,1,compileFromFrozen(spec),spec.rate,0);const refused=core.arm(r,0);if(refused)throw Error(refused);const quantum=[[new Float32Array(128)]];
 for(let f=0;f<frames;f+=128){core.render(f,quantum);actual.set(quantum[0][0].subarray(0,Math.min(128,frames-f)),f);}
 const rendered=await ctx.startRendering(),native=rendered.getChannelData(0).slice();return {spec,metrics:metrics(native,actual,spec),native,actual};}
$('run').onclick=async()=>{$('run').disabled=true;$('save').disabled=true;$('native').disabled=$('dsp').disabled=true;$('rows').textContent='';report=null;preview=null;
 try {if(typeof OfflineAudioContext!=='function')throw Error('OfflineAudioContext fehlt in diesem Browser.');
 const bank=lab.prepareParticleWaveBank();report={format:'xensonar-r18-native-particle-comparison-v1',created:new Date().toISOString(),userAgent:navigator.userAgent,
 reference:'Frozen R17 OscillatorNode + BiquadFilterNode(s) + GainNode',candidate:'R18 product DSP core, cold 2048-phase / 127-harmonic tables',qualification:'Offline measurements only; live Worklet deadlines and device performance remain separate',cases:[]};
 for(let i=0;i<specs.length;i++){const result=await compare(specs[i],bank);report.cases.push({spec:result.spec,...result.metrics});if(!preview||result.metrics.relativeRmsDb>preview.metrics.relativeRmsDb)preview=result;
 const tr=document.createElement('tr');for(const value of [result.spec.kind,result.spec.rate,result.spec.wave,result.spec.frequency,result.spec.q,result.metrics.relativeRmsDb.toFixed(2),result.metrics.attackRmsDb.toFixed(2),result.metrics.onsetDifferenceFrames,result.metrics.correlation.toFixed(6)]){const td=document.createElement('td');td.textContent=value;tr.append(td);}$('rows').append(tr);
 $('status').textContent=(i+1)+' / '+specs.length+' Fälle berechnet';await new Promise(resolve=>setTimeout(resolve,0));}
 $('status').textContent=specs.length+' Fälle berechnet. Der Hörvergleich spielt den Fall mit der größten relativen Abweichung. '+JSON.stringify(preview.spec);$('save').disabled=$('native').disabled=$('dsp').disabled=false;
 }catch(e){$('status').textContent=e.message;}finally{$('run').disabled=false;}};
async function listen(which){if(!preview)return;playing?.stop();listenContext??=new AudioContext();await listenContext.resume();const data=preview[which],b=listenContext.createBuffer(1,data.length,preview.spec.rate);b.copyToChannel(data,0);
 const s=listenContext.createBufferSource(),gain=listenContext.createGain();gain.gain.value=.5;s.buffer=b;s.connect(gain);gain.connect(listenContext.destination);s.start();playing=s;}
$('native').onclick=()=>listen('native');$('dsp').onclick=()=>listen('actual');
$('save').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='XENSONAR_R18_PARTICLE_NATIVE_RESULT.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
`;
// Syntax verification is explicit, separate from executing native browser audio.
new vm.Script(source.outputFiles[0].text+reference.outputFiles[0].text+runtime);
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>XenSonar R18 · Partikel-Klangvergleich</title><style>body{background:#111a22;color:#e7eef5;font:16px system-ui;margin:32px auto;padding:0 22px;max-width:1080px}p{line-height:1.55;max-width:860px}button{padding:10px 16px;margin:4px;border:1px solid #478495;border-radius:6px;background:#213b48;color:inherit;cursor:pointer}button:disabled{opacity:.45}table{font:13px ui-monospace,monospace;border-collapse:collapse;width:100%}td,th{text-align:right;padding:8px;border-bottom:1px solid #30414c}th,#status{color:#7fd7d2}.table{overflow:auto}</style><h1>Partikel-Klangvergleich · R18</h1><p>96 kurze Ausgaben vergleichen den bisherigen Partikel- und Körperrenderer mit dem neuen DSP: vier Wellenformen, zwei Sampleraten, drei Tonhöhen und zwei Filterresonanzen. Attack-Abweichung und Anfangszeit werden gesondert ausgewiesen. Die Berechnung läuft lokal in deinem Browser.</p><p>Ein Klick berechnet die Vergleichswerte ohne hörbaren Ton. Danach lassen sich die größte Abweichung anhören und das Ergebnis speichern. Eine niedrige Abweichung ersetzt keinen Live-Spieltest.</p><button id="run">Vergleich starten</button><button id="save" disabled>Ergebnis speichern</button><button id="native" disabled>Bisherigen Klang hören</button><button id="dsp" disabled>Neuen Klang hören</button><p id="status">Bereit.</p><div class="table"><table><thead><tr><th>Pfad</th><th>Rate</th><th>Welle</th><th>Hz</th><th>Q</th><th>Rel. RMS dB</th><th>Attack RMS dB</th><th>Start Δ Frames</th><th>Korrelation</th></tr></thead><tbody id="rows"></tbody></table></div><script>${(source.outputFiles[0].text+reference.outputFiles[0].text+runtime).replaceAll('</script','<\\/script')}</script></html>`);
console.log(JSON.stringify({path:output,bytes:fs.statSync(output).size,cases:96,reference:'independent frozen R17',syntaxChecked:true,executedInNativeBrowser:false}));
