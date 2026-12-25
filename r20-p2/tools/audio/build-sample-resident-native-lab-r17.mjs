import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
const out=path.resolve(process.argv[2]??'dist/XENSONAR_R17_SAMPLE_NATIVE_COMPARISON.html');
const source=await build({stdin:{contents:`
export * from './src/features/xensonar/rootFollow/sampleResident/sampleResidentCore';
export {prepareRawFragment} from './src/features/xensonar/rootFollow/rawResident/rawFragmentPrepared';
export {prepareRootFollowGainFields,buildRootFollowLocalPitchSemitoneCurve} from './src/features/xensonar/rootFollow/rootFollowLocalFieldAutomation';
export {createDefaultLocalFieldState} from './src/features/l3lab/canonicalForge/localField';`,resolveDir:process.cwd()},
 bundle:true,write:false,format:'iife',globalName:'lab',platform:'browser',minify:true});
// Freeze the field implementation for the reference through an isolated second
// bundle: otherwise the shared current sampler would weaken the native oracle.
const reference=await build({stdin:{contents:`export {scheduleRootFollowSampleDirectBody as render} from './src/features/xensonar/rootFollow/rootFollowSampleVoiceRuntime';`,resolveDir:process.cwd()},
 bundle:true,write:false,format:'iife',globalName:'r16',platform:'browser',minify:true,
 plugins:[{name:'fully-frozen-r16',setup(b){b.onLoad({filter:/rootFollow(SampleVoiceRuntime|SampleElasticPlan|LocalFieldAutomation)\.ts$/},({path:p})=>({
 contents:fs.readFileSync('tools/audio/fixtures/r16-sample/'+path.basename(p)+'.txt','utf8'),loader:'ts',resolveDir:path.dirname(p)}));}}]});
const runtime=String.raw`
const $=id=>document.getElementById(id);let report=null,preview=null,playing=null,listenContext=null;
const combinations=[];
for(const sourceRate of [8000,44100,48000,96000])for(const channels of [1,2])for(const mode of ['flowing','grainy'])for(const rate of [.125,1,8])combinations.push({sourceRate,channels,mode,rate,pan:.15});
for(const channels of [1,2])for(const pan of [-1,0,1])for(const mode of ['flowing','grainy'])combinations.push({sourceRate:48000,channels,mode,rate:1,pan});
function measure(a,b){let reference=0,difference=0,peak=0,cross=0,test=0,nonfinite=0;
 for(let c=0;c<2;c++)for(let i=0;i<a[c].length;i++){const x=a[c][i],y=b[c][i];if(!Number.isFinite(x)||!Number.isFinite(y)){nonfinite++;continue;}
 reference+=x*x;test+=y*y;cross+=x*y;difference+=(x-y)**2;peak=Math.max(peak,Math.abs(x-y));}
 return {relativeRmsDb:20*Math.log10(Math.max(1e-15,Math.sqrt(difference/Math.max(1e-30,reference)))),
 peakAbsoluteError:peak,correlation:cross/Math.max(1e-30,Math.sqrt(reference*test)),nonfinite};}
async function compare(spec){const sr=48000,length=Math.ceil(.7*sr),ctx=new OfflineAudioContext(2,length,sr);
 const buffer=ctx.createBuffer(spec.channels,Math.round(spec.sourceRate*.6),spec.sourceRate),pcm=[];
 for(let c=0;c<spec.channels;c++){const a=buffer.getChannelData(c);for(let i=0;i<a.length;i++)a[i]=.22*Math.sin(i/spec.sourceRate*2*Math.PI*(c?337:223))+.04*Math.sin(i/spec.sourceRate*2*Math.PI*(c?3211:2873));pcm.push(a.slice());}
 const local=spec.rate===1?null:lab.createDefaultLocalFieldState(),pitch=spec.rate===1?null:lab.createDefaultLocalFieldState();
 if(local){local.range={startRatio:.17,endRatio:.89};local.deformation.curve=local.deformation.curve.map((_,i,a)=>.6*Math.sin(i/(a.length-1)*Math.PI*2));
 pitch.interpreterKind='pitch-elastic';pitch.deformation.curve=pitch.deformation.curve.map((_,i,a)=>i/(a.length-1)*.4-.2);}
 const tuning=spec.mode==='grainy'?{grainWindowScale:.72,grainSpacingScale:.52,jitterScale:1.2,maxGrains:24,microCutSafety:true,
 microCutSearchRadiusMs:4,sourceDurationScale:1,sourceStartGuardMs:0,grainTimeDitherMs:0,grainSourceDitherMs:0}:null;
 const p={id:'native-lab',noteStart:.0137,noteDuration:.42,firstIndex:0,effectiveSec:.0137,safeOffsetSec:.024,sliceDurationSec:.24,
 basePlaybackRate:spec.rate,peak:.8,fadeInSec:.02,fadeOutSec:.04,trackPan:spec.pan,quality:'base',mode:spec.mode,tuning,
 pitchCurves:[local,pitch].map(lab.buildRootFollowLocalPitchSemitoneCurve).filter(Boolean),gainFields:lab.prepareRootFollowGainFields([null,local])};
 const core=new lab.SampleResidentCore(sr);core.load(pcm,spec.sourceRate,lab.prepareRawFragment(pcm,spec.sourceRate,1));
 const reason=core.arm(p,0,1);if(reason)throw Error(reason);
 const quantum=[new Float32Array(128),new Float32Array(128)],actual=[new Float32Array(length),new Float32Array(length)];
 for(let f=0;f<length;f+=128){core.render(f,quantum);for(let c=0;c<2;c++)actual[c].set(quantum[c].subarray(0,Math.min(128,length-f)),f);}
 for(let at=p.noteStart;at<p.noteStart+p.noteDuration-.004;at+=.12)r16.render({ctx,destination:ctx.destination,registerNode(){},
 noteId:p.id,noteStart:p.noteStart,noteDuration:p.noteDuration,resolved:{kind:'sample',buffer,baseHz:220,pitchEnvelope:pitch},
 baseFrequency:220,targetFrequency:220*spec.rate,peak:p.peak,fadeInSec:p.fadeInSec,fadeOutSec:p.fadeOutSec,trackPan:p.trackPan,
 noteClass:'material',sampleOffsetSec:p.safeOffsetSec,samplePlaybackDurationSec:p.sliceDurationSec,localField:local,
 renderStart:at,renderEnd:Math.min(at+.12,p.noteStart+p.noteDuration),granulationMode:spec.mode,granularQualityMode:'base',granularTuning:tuning});
 const rendered=await ctx.startRendering(),native=[rendered.getChannelData(0).slice(),rendered.getChannelData(1).slice()];
 return {spec,metrics:measure(native,actual),native,actual};}
$('run').onclick=async()=>{$('run').disabled=true;$('save').disabled=true;report=null;preview=null;$('rows').textContent='';
 try{if(typeof OfflineAudioContext!=='function')throw Error('Dieser Browser unterstützt OfflineAudioContext nicht.');
 report={format:'xensonar-r17-native-sample-comparison-v1',created:new Date().toISOString(),userAgent:navigator.userAgent,outputRate:48000,
 reference:'Frozen R16 native BufferSource + Gain + StereoPanner',candidate:'R17 DSP core, Float32 linear PCM interpolation',qualification:'Measurements only; listening and physical live tests remain separate',cases:[]};
 for(let i=0;i<combinations.length;i++){const r=await compare(combinations[i]);report.cases.push({spec:r.spec,...r.metrics});
 if(!preview||r.metrics.relativeRmsDb>preview.metrics.relativeRmsDb)preview=r;
 const tr=document.createElement('tr');for(const value of [r.spec.sourceRate,r.spec.channels,r.spec.mode,r.spec.rate,r.spec.pan,r.metrics.relativeRmsDb.toFixed(2),r.metrics.peakAbsoluteError.toExponential(3),r.metrics.correlation.toFixed(6)]){const td=document.createElement('td');td.textContent=value;tr.append(td);}$('rows').append(tr);
 $('status').textContent=(i+1)+' / '+combinations.length+' Vergleiche berechnet';await new Promise(resolve=>setTimeout(resolve,0));}
 $('status').textContent='60 Vergleiche fertig. Größere RMS-Werte bedeuten mehr Abweichung; −∞ dB wäre identisch. Hörvergleich: Fall mit größter relativer Abweichung.';
 $('save').disabled=false;$('native').disabled=$('dsp').disabled=false;
 }catch(e){$('status').textContent=e.message;}finally{$('run').disabled=false;}};
async function listen(which){if(!preview)return;playing?.stop();listenContext??=new AudioContext();await listenContext.resume();
 const b=listenContext.createBuffer(2,preview[which][0].length,48000);for(let c=0;c<2;c++)b.copyToChannel(preview[which][c],c);
 const s=listenContext.createBufferSource(),g=listenContext.createGain();g.gain.value=.5;s.buffer=b;s.connect(g);g.connect(listenContext.destination);s.start();playing=s;}
$('native').onclick=()=>listen('native');$('dsp').onclick=()=>listen('actual');
$('save').onclick=()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='XENSONAR_R17_NATIVE_COMPARISON_RESULT.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
`;
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>XenSonar R17 – Sample-Klangvergleich</title><style>body{background:#111a22;color:#e7eef5;font:16px system-ui;margin:32px auto;padding:0 22px;max-width:1040px}p{line-height:1.55;max-width:850px}button{padding:10px 16px;margin:4px;border:1px solid #478495;border-radius:6px;background:#213b48;color:inherit;cursor:pointer}button:disabled{opacity:.45;cursor:default}table{font:13px ui-monospace,monospace;border-collapse:collapse;width:100%}td,th{text-align:right;padding:8px;border-bottom:1px solid #30414c}th{color:#7fd7d2}#status{color:#7fd7d2}.table{overflow:auto}</style><h1>Sample-Klangvergleich · R17</h1><p>Diese Datei vergleicht den nativen Sample-Renderer aus R16 mit dem neuen persistenten Sample-DSP. Sie berechnet 60 kurze Stereo-Ausgaben direkt in deinem Browser: unterschiedliche Sampleraten, Pitch, Granular-Modi, Felder und Pan. Es werden keine Daten übertragen.</p><p>Ein Klick startet den Vergleich. Anschließend lassen sich der Fall mit der größten relativen Abweichung anhören und die Messwerte als JSON speichern. Die Werte messen Klangabweichungen; sie bestätigen noch keine Live-Performance oder allgemeine klangliche Gleichwertigkeit.</p><button id="run">Vergleich starten</button><button id="save" disabled>Ergebnis speichern</button><button id="native" disabled>R16 anhören</button><button id="dsp" disabled>R17 anhören</button><p id="status">Bereit. Der Vergleich erzeugt zunächst keinen hörbaren Ton.</p><div class="table"><table><thead><tr><th>Quellrate</th><th>Kanäle</th><th>Modus</th><th>Pitch</th><th>Pan</th><th>Rel. RMS dB</th><th>Max. Fehler</th><th>Korrelation</th></tr></thead><tbody id="rows"></tbody></table></div><script>${source.outputFiles[0].text.replaceAll('</script','<\\/script')}${reference.outputFiles[0].text.replaceAll('</script','<\\/script')}${runtime}</script></html>`);
console.log(JSON.stringify({path:out,bytes:fs.statSync(out).size,cases:60,reference:'independent frozen R16',executedInNativeBrowser:false}));
