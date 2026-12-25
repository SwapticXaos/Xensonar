import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';

const sourcePath='src/features/xensonar/rootFollow/rootFollowSampleVoiceRuntime.ts';
const baselinePath='tools/audio/fixtures/r14-sample-grain/rootFollowSampleVoiceRuntime.ts.txt';
const sourceText=fs.readFileSync(sourcePath,'utf8');
assert.doesNotMatch(sourceText,/Float32Array\.from\(ROOT_FOLLOW_SAMPLE_WINDOW_CURVE/,
  'R15 must not allocate a fresh 160-point Float32Array for every sample grain');
assert.match(sourceText,/gainCurve:\s*new Float32Array\(ROOT_FOLLOW_SAMPLE_WINDOW_CURVE\.length\)/,
  'R15 should keep one bounded gain-curve scratch buffer per sample session');

async function load(baseline=false){
  const compiled=await build({stdin:{contents:`export { scheduleRootFollowSampleDirectBody } from './src/features/xensonar/rootFollow/rootFollowSampleVoiceRuntime';\nexport { ROOT_FOLLOW_SAMPLE_WINDOW_CURVE } from './src/features/xensonar/rootFollow/rootFollowSampleElasticPlan';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',plugins:baseline?[{name:'r14-sample-oracle',setup(b){b.onLoad({filter:/rootFollowSampleVoiceRuntime\.ts$/},({path})=>({contents:fs.readFileSync(baselinePath,'utf8'),loader:'ts',resolveDir:path.slice(0,path.lastIndexOf('/'))}));}}]:[]});
  return import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
}
function param(owner,key){return {value:0,setValueAtTime(v,t){owner.automation.push([key,'setValueAtTime',v,t]);},setValueCurveAtTime(curve,t,d){owner.automation.push([key,'setValueCurveAtTime',[...curve],t,d]);},cancelScheduledValues(...a){owner.automation.push([key,'cancelScheduledValues',...a]);},setTargetAtTime(...a){owner.automation.push([key,'setTargetAtTime',...a]);},linearRampToValueAtTime(...a){owner.automation.push([key,'linearRampToValueAtTime',...a]);}};}
function context(){const nodes=[];function node(kind){const n={kind,automation:[],connections:[],starts:[],stops:[],connect(x){this.connections.push(x);},disconnect(){},start(...a){this.starts.push(a);},stop(...a){this.stops.push(a);}};n.gain=param(n,'gain');n.pan=param(n,'pan');n.playbackRate=param(n,'playbackRate');nodes.push(n);return n;}return {currentTime:0,sampleRate:48000,nodes,createGain:()=>node('gain'),createStereoPanner:()=>node('pan'),createBufferSource:()=>node('source')};}
function run(m){
  const ctx=context(),destination=ctx.createGain();
  const pcm=new Float32Array(48000),buffer={duration:1,sampleRate:48000,length:48000,numberOfChannels:1,getChannelData:()=>pcm};
  const resolved={kind:'sample',sampleId:'s',baseHz:220,baseHzSource:'manual',tempoPitchLinked:false,playbackDurationSec:1,volumeEnvelope:null,pitchEnvelope:null,buffer};
  const registered=[];
  m.scheduleRootFollowSampleDirectBody({ctx,destination,registerNode:({node})=>registered.push(ctx.nodes.indexOf(node)),resolved,noteId:'n',peak:.8,fadeInSec:.02,fadeOutSec:.04,noteStart:.1,noteDuration:.8,baseFrequency:220,targetFrequency:220,trackPan:.15,noteClass:'material',materialAnchorHz:220,sampleOffsetSec:0,samplePlaybackDurationSec:.8,localField:null,renderStart:.1,renderEnd:.9,granulationMode:'flowing',granularQualityMode:'base',granularTuning:null});
  return {registered,nodes:ctx.nodes.map(n=>({kind:n.kind,automation:n.automation,starts:n.starts,stops:n.stops,connections:n.connections.map(x=>ctx.nodes.indexOf(x))}))};
}
const candidate=await load(false),baseline=await load(true);
const candidateTrace=run(candidate),baselineTrace=run(baseline);
assert.deepEqual(candidateTrace,baselineTrace,'R15 must preserve the complete R14 sample scheduling/automation/graph trace');
const gains=candidateTrace.nodes.filter(n=>n.kind==='gain').slice(1);
assert.ok(gains.length>2,'fixture should schedule several sample grains');
const curves=gains.map(g=>g.automation.find(x=>x[1]==='setValueCurveAtTime')).filter(Boolean);
assert.equal(curves.length,gains.length);
console.log(JSON.stringify({pass:true,grains:gains.length,curvePoints:curves[0][2].length,oracle:'frozen R14 sample voice runtime',scope:'R15 one bounded JS curve scratch per sample session; full scheduling trace unchanged'},null,2));
