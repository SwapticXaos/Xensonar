#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import ts from '/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript/lib/typescript.js';

const repo = process.cwd();
const sourcePath = path.resolve(repo, 'src/features/xensonar/groove/protectedDrumCore.ts');
const outPath = path.resolve(repo, 'reports/B_DRUM_B4_WORKLET_LAB_HARNESS.html');
const src = fs.readFileSync(sourcePath, 'utf8');
let js = ts.transpileModule(src, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
js = js
  .replace(/^import[^;]+;\s*$/gm, '')
  .replace(/\bexport\s+(?=(const|let|var|function|class)\b)/g, '')
  .replace(/\bexport\s*\{[^}]*\};?/g, '');
if (/\bexport\b/.test(js)) throw new Error('unstripped export in protectedDrumCore browser lab bundle');

const esc = (value) => JSON.stringify(value);
const processorSource = `${js}\nclass XensonarProtectedDrumLabProcessor extends AudioWorkletProcessor {\n  constructor(options) {\n    super();\n    const p = options?.processorOptions ?? {};\n    this.core = new ProtectedDrumCore({ sampleRate, maxVoices: p.maxVoices ?? 16 });\n    this.started = this.core.start(p.program);\n  }\n  process(_inputs, outputs) {\n    const out = outputs[0];\n    if (!out || !out[0]) return true;\n    const left = out[0];\n    const right = out[1] ?? out[0];\n    if (this.started) this.core.renderBlock(left, right); else { left.fill(0); right.fill(0); }\n    return true;\n  }\n}\nregisterProcessor('xensonar-protected-drum-lab', XensonarProtectedDrumLabProcessor);`;

const html = `<!doctype html><meta charset="utf-8"><title>B4_RUNNING</title><pre id="o">RUNNING</pre><script type="module">
const Core = (()=>{${js};return {ProtectedDrumCore};})();
const PROCESSOR_SOURCE=${esc(processorSource)};
const SR=48000;
const N=12288;
const body=(key,values)=>({cacheKey:key,sampleRate:SR,samples:Float32Array.from(values)});
const pulse=body('pulse',[1,.5,.25,.125,.0625]);
const tail=body('tail',Array.from({length:97},(_,i)=>Math.exp(-i/17)));
const program={contractVersion:1,revision:1,sampleRate:SR,cycleFrames:1024,bodies:[pulse,tail],requiredVoiceCapacity:8,events:[
 {eventId:'a',offsetFrame:0,bodyIndex:0,pan:-.8,interaction:'none'},
 {eventId:'b',offsetFrame:257,bodyIndex:1,pan:.55,interaction:'none'},
 {eventId:'c',offsetFrame:701,bodyIndex:0,pan:0,interaction:'none'},
]};
function renderReference(){const core=new Core.ProtectedDrumCore({sampleRate:SR,maxVoices:16});if(!core.start(program))throw Error('reference start rejected');const L=new Float32Array(N),R=new Float32Array(N);core.renderBlock(L,R);return {L,R,started:core.totalStartedEvents,dropped:core.totalDroppedEvents,frame:core.currentFrame}}
function diff(a,b){let max=0,sq=0;for(let i=0;i<a.length;i++){const d=a[i]-b[i];max=Math.max(max,Math.abs(d));sq+=d*d}return {maxAbs:max,rms:Math.sqrt(sq/Math.max(1,a.length))}}
async function run(){
 const ref=renderReference();
 const ctx=new OfflineAudioContext(2,N,SR);
 const blob=new Blob([PROCESSOR_SOURCE],{type:'text/javascript'}); const url=URL.createObjectURL(blob);
 try{await ctx.audioWorklet.addModule(url)}finally{URL.revokeObjectURL(url)}
 const node=new AudioWorkletNode(ctx,'xensonar-protected-drum-lab',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{program,maxVoices:16}});
 node.connect(ctx.destination);
 const rendered=await ctx.startRendering();
 const L=new Float32Array(rendered.getChannelData(0)),R=new Float32Array(rendered.getChannelData(1));
 const dl=diff(ref.L,L),dr=diff(ref.R,R);
 const out={ok:dl.maxAbs<=1e-7&&dr.maxAbs<=1e-7,contract:'B-DRUM/B4 worklet lab',frames:N,sampleRate:SR,reference:{started:ref.started,dropped:ref.dropped,frame:ref.frame},left:dl,right:dr,noPostStartMessages:true,programFullyPreparedBeforeWorklet:true,productOwnershipChanged:false};
 document.title=out.ok?'B4_PASS':'B4_FAIL'; document.body.textContent='B4_RESULT='+JSON.stringify(out);
 try{location.href='http://127.0.0.1:9876/result?d='+encodeURIComponent(JSON.stringify({kind:'RESULT',...out}))}catch{}
}
await run().catch(e=>{const out={kind:'ERROR',error:String(e&&e.stack||e)};document.title='B4_ERROR';document.body.textContent='B4_ERROR='+out.error;try{location.href='http://127.0.0.1:9876/result?d='+encodeURIComponent(JSON.stringify(out))}catch{}});
</script>`;
fs.mkdirSync(path.dirname(outPath),{recursive:true});
fs.writeFileSync(outPath,html);
console.log(JSON.stringify({ok:true,outPath,bytes:Buffer.byteLength(html),sourcePath},null,2));
