import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import ts from './typescript-runtime.mjs';
const option = (name, fallback) => { const i = process.argv.indexOf(name); return i < 0 ? fallback : process.argv[i + 1]; };
const root = path.resolve(option('--source', process.cwd()));
const out = path.resolve(option('--out', 'reports/spectralforge-donor-hybrid-f3')); fs.mkdirSync(out, { recursive: true });
const cache = new Map();
function load(file) {
  file = path.resolve(file); if (cache.has(file)) return cache.get(file).exports;
  const m = { exports: {} }; cache.set(file, m);
  new Function('module', 'exports', 'require', ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)
    (m, m.exports, id => id.startsWith('.') ? load(path.resolve(path.dirname(file), id + '.ts')) : createRequire(file)(id));
  return m.exports;
}
const { analyzeDonorProjection, renderDonorProjection, renderDonorProjectionReference, donorProjectionUsesHybrid } = load(path.join(root, 'src/features/l3lab/spectralForge/donorV2/donorProjection.ts'));
const { estimateDonorFundamental } = load(path.join(root, 'src/features/l3lab/spectralForge/donorV2/donorPitch.ts'));
const { evaluateDonorReconstruction } = load(path.join(root, 'src/features/l3lab/spectralForge/donorV3/donorReconstructionMetrics.ts'));
const sr = 48000;
const plan = (hz, gains = [.6,.6]) => ({ rootReferenceHz: 1, bands: [{ centerRatioCurve: gains.map(() => hz), gainCurve: gains }] });
const rms = x => Math.sqrt(x.reduce((s,v) => s+v*v,0) / Math.max(1,x.length));
const correlation = (a,b) => {
  let xy=0,xx=0,yy=0; const edge=Math.round(Math.min(a.length,b.length)*.06);
  for(let i=edge;i<Math.min(a.length,b.length)-edge;i++){xy+=a[i]*b[i];xx+=a[i]*a[i];yy+=b[i]*b[i];}
  return xy/Math.sqrt(xx*yy);
};
const wav = (name,pcm,rate=sr) => {
  const b=Buffer.alloc(44+pcm.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(pcm.length*2,40);pcm.forEach((v,i)=>b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+2*i));fs.writeFileSync(path.join(out,name+'.wav'),b);
};
function readWav(file) {
  const b=fs.readFileSync(file);assert.equal(b.toString('ascii',0,4),'RIFF');let rate=0,channels=0,bits=0,data;
  for(let offset=12;offset+8<=b.length;){const name=b.toString('ascii',offset,offset+4),n=b.readUInt32LE(offset+4);if(name==='fmt '){channels=b.readUInt16LE(offset+10);rate=b.readUInt32LE(offset+12);bits=b.readUInt16LE(offset+22);}if(name==='data')data=b.subarray(offset+8,offset+8+n);offset+=8+n+(n&1);}
  assert.equal(bits,16);assert.equal(channels,1);return {rate,pcm:Float32Array.from({length:data.length/2},(_,i)=>data.readInt16LE(2*i)/32768)};
}
const result={scope:'hybrid signal preservation and carrier contracts; listening acceptance pending',checks:[],controls:{},recordings:[]};
const melody={rootReferenceHz:1,bands:[{centerRatioCurve:Array.from({length:100},(_,i)=>i<24?220:i<49?277.1826:i<76?329.6276:246.9417),gainCurve:Array.from({length:100},(_,i)=>i>=3&&i<22||i>=27&&i<47||i>=52&&i<74||i>=81&&i<96?.55:0)}]};
fs.writeFileSync(path.join(out,'carrier-melody.json'),JSON.stringify({durationSec:3.2,plan:melody},null,2));
const source=Float32Array.from({length:sr*.6},(_,i)=>.2*(Math.sin(2*Math.PI*196*i/sr+.27)+.34*Math.sin(2*Math.PI*588*i/sr+.65)+.15*Math.sin(2*Math.PI*1176*i/sr+1.4)));
const model=await analyzeDonorProjection([source],sr);
assert.ok(donorProjectionUsesHybrid(model));assert.equal(model.hybrid.kind,'periodic');assert.notEqual(model.hybrid.samples.buffer,source.buffer);
const native=await renderDonorProjectionReference(model,sr),identity=correlation(source,native);
assert.ok(identity>.96,`native identity ${identity}`);
result.controls.nativeWaveCorrelation=identity;result.checks.push('owned selected-event PCM reaches the native overlap/add reference');
const missingPitchFrames={...model,bodyV3:{...model.bodyV3,frames:model.bodyV3.frames.map((frame,i)=>i%4===0?{...frame,f0Hz:0}:frame)}};
const uncertainReference=await renderDonorProjectionReference(missingPitchFrames,sr);
assert.ok(correlation(native,uncertainReference)>.99,'uncertain analytic F0 muted parts of the retained waveform');
result.checks.push('missing analytic pitch frames do not mute the hybrid original-body comparison');
wav('controlled_original',source);wav('controlled_hybrid_native',native);
for(const ratio of [.5,1,2**(7/12),2]){
  const pcm=await renderDonorProjection(plan(196*ratio),model,sr,.9),pitch=estimateDonorFundamental(pcm.subarray(sr*.15,sr*.22),sr);
  console.log('pitch',ratio,pitch);
  assert.ok(pitch.hz>0&&Math.abs(Math.log2(pitch.hz/(196*ratio)))<.025,`carrier pitch ${ratio}: ${pitch.hz}`);
  result.controls['pitch_'+ratio]=pitch;wav('controlled_carrier_'+ratio.toFixed(3),pcm);
}
result.checks.push('carrier pitch reaches half, native, +7 and octave registers');
const decaying=Float32Array.from({length:sr*.8},(_,i)=>source[i%source.length]*Math.exp(-4*i/sr));
const decay=await analyzeDonorProjection([decaying],sr),held=await renderDonorProjection(plan(196),decay,sr,1.6);
const hold=rms(held.subarray(sr*1.3,sr*1.4))/rms(held.subarray(sr*.2,sr*.3));
console.log('held',hold);
assert.ok(hold>.88&&hold<1.12,`donor decay overrode hold: ${hold}`);result.controls.heldTailRatio=hold;
const pause=await renderDonorProjection(plan(196,[.6,.6,0,0,.6,.6]),decay,sr,.8);
assert.ok(pause.subarray(sr*.25,sr*.55).every(x=>x===0));
const fade=await renderDonorProjection(plan(196,Array.from({length:100},(_,i)=>.6*(1-i/99))),decay,sr,1.2);
assert.ok(rms(fade.subarray(sr*.9,sr*1))<rms(fade.subarray(sr*.1,sr*.2))*.35);
wav('controlled_decay_original',decaying);wav('controlled_carrier_hold',held);wav('controlled_carrier_pause',pause);wav('controlled_carrier_fade',fade);
result.checks.push('carrier holds through donor decay, owns fade, exact silent cells');
const lowRich=Float32Array.from({length:sr*.5},(_,i)=>Array.from({length:10},(_,h)=>.12*Math.sin(2*Math.PI*(h+1)*80*i/sr)/(h+1)).reduce((s,x)=>s+x,0));
const lowModel=await analyzeDonorProjection([lowRich],sr);
const shortPlan={rootReferenceHz:1,bands:[{centerRatioCurve:[220,220,220,320,320,320],gainCurve:[.1,.1,0,.1,.1,.1]}]};
const short=await renderDonorProjection(shortPlan,lowModel,sr,.04),isolated=await renderDonorProjection({...shortPlan,bands:[{...shortPlan.bands[0],gainCurve:[0,0,0,.1,.1,.1]}]},lowModel,sr,.04);
let bleed=0;for(let i=Math.round(sr*.022);i<Math.round(sr*.038);i++)bleed=Math.max(bleed,Math.abs(short[i]-isolated[i]));
assert.ok(bleed<1e-6,`previous grain response crossed the short pause: ${bleed}`);result.controls.shortPauseBleed=bleed;
result.checks.push('grain responses cannot cross a short pause into the next carrier note');
const oneCell=await renderDonorProjection({rootReferenceHz:1,bands:[{centerRatioCurve:[196],gainCurve:[.6]}]},model,sr,.2);
assert.ok(rms(oneCell.subarray(sr*.14,sr*.18))>.1,'single-column carrier was truncated');
result.checks.push('a single-column carrier remains active for its full duration');
const polyPlan={rootReferenceHz:1,bands:[{centerRatioCurve:[196,196],gainCurve:[.45,.45]},{centerRatioCurve:[293.6648,293.6648],gainCurve:[.45,.45]}]};
const poly=await renderDonorProjection(polyPlan,model,sr,.7);
const amplitude=(pcm,hz)=>{let a=0,b=0;for(let i=sr*.15;i<sr*.55;i++){a+=pcm[i]*Math.sin(2*Math.PI*hz*i/sr);b+=pcm[i]*Math.cos(2*Math.PI*hz*i/sr);}return Math.hypot(a,b)/(sr*.4);};
assert.ok(amplitude(poly,196)>.025&&amplitude(poly,293.6648)>.025);
const glissPlan={rootReferenceHz:1,bands:[{centerRatioCurve:[196,392],gainCurve:[.6,.6]}]};
const gliss=await renderDonorProjection(glissPlan,model,sr,1.2);
const early=estimateDonorFundamental(gliss.subarray(sr*.1,sr*.15),sr),late=estimateDonorFundamental(gliss.subarray(sr*.95,sr*1),sr);
assert.ok(early.hz>200&&early.hz<225&&late.hz>325&&late.hz<365);
wav('controlled_polyphony',poly);wav('controlled_glissando',gliss);
result.checks.push('two simultaneous carrier pitches and continuous log-Hz glissando');
for(const rate of [44100,48000]){
  const pcm=await renderDonorProjection(plan(196),model,rate,.4),pitch=estimateDonorFundamental(pcm.subarray(Math.round(rate*.15),Math.round(rate*.21)),rate);
  assert.ok(pcm.every(Number.isFinite)&&Math.abs(Math.log2(pitch.hz/196))<.025);
}
result.checks.push('48 kHz donor reaches both 44.1 and 48 kHz output without pitch-rate drift');
const twice=await renderDonorProjection(plan(196),model,sr,.9),again=await renderDonorProjection(plan(196),model,sr,.9);assert.deepEqual(twice,again);
await assert.rejects(()=>renderDonorProjection(plan(196),model,sr,.9,()=>true),e=>e.name==='AbortError');
const silent=await renderDonorProjection(plan(196,[0,0]),model,sr,.1);assert.ok(silent.every(x=>x===0));
result.checks.push('deterministic renderer, cancellable job, silent carrier');
const runtime=load(path.join(root,'src/features/l3lab/spectralForge/donorV2/donorHearingRuntime.ts')).createDonorHearingRuntime();
const asset={monoSamples:source,sampleRate:sr,importStartSec:0,importDurationSec:.6};const token=runtime.beginExtraction(asset);assert.ok(runtime.commitExtraction(token,asset,model));
let released=false;runtime.setPlaybackStopHandler(()=>{released=true});const generation=runtime.beginRender();runtime.setPlaybackStopHandler(()=>{released=true});assert.ok(runtime.setRenderMethod('spectral'));assert.ok(released);assert.ok(runtime.getSnapshot().generation>generation);assert.equal(model.renderMethod,'hybrid');assert.ok(runtime.setRenderMethod('hybrid'));
result.checks.push('method switch stops playback, invalidates stale render, leaves preparation immutable');
const fixtures=option('--fixtures',null);
if(fixtures){
  const specs=JSON.parse(fs.readFileSync(path.join(fixtures,'fixtures.json'),'utf8'));
  for(const spec of specs){
    const {rate,pcm:full}=readWav(path.join(fixtures,spec.file)),pcm=full.slice(Math.round(spec.start*rate),Math.round((spec.start+spec.duration)*rate));
    const m=await analyzeDonorProjection([pcm],rate);assert.ok(donorProjectionUsesHybrid(m));
    const event=pcm.slice(Math.round(m.bodyV3.eventStartSec*rate),Math.round((m.bodyV3.eventStartSec+m.bodyV3.eventDurationSec)*rate));
    const proof=await renderDonorProjectionReference(m,rate),spectral=await renderDonorProjectionReference({...m,renderMethod:'spectral'},rate);
    const plus=await renderDonorProjectionReference(m,rate,2**(7/12));
    const target=m.hybrid.referenceHz,figure=await renderDonorProjection(plan(target),m,rate,1.4);
    const figureSpectral=await renderDonorProjection(plan(target),{...m,renderMethod:'spectral'},rate,1.4);
    const figPlus=await renderDonorProjection(plan(target*2**(7/12)),m,rate,1.4);
    const fixed=await renderDonorProjection(plan(220),m,rate,1.4),fixedSpectral=await renderDonorProjection(plan(220),{...m,renderMethod:'spectral'},rate,1.4);
    const musical=await renderDonorProjection(melody,m,rate,3.2);
    const plusPartials=await renderDonorProjection(plan(target*2**(7/12)),{...m,bodyV3:{...m.bodyV3,registerPolicy:'partials'}},rate,1.4);
    wav(spec.id+'_original',event,rate);wav(spec.id+'_native',proof,rate);wav(spec.id+'_spectral',spectral,rate);wav(spec.id+'_plus7',plus,rate);wav(spec.id+'_figure',figure,rate);wav(spec.id+'_figure_spectral',figureSpectral,rate);wav(spec.id+'_figure_plus7',figPlus,rate);
    wav(spec.id+'_fixed_hybrid',fixed,rate);wav(spec.id+'_fixed_spectral',fixedSpectral,rate);wav(spec.id+'_melody',musical,rate);wav(spec.id+'_figure_plus7_partials',plusPartials,rate);
    const metrics=evaluateDonorReconstruction(event,proof),before=evaluateDonorReconstruction(event,spectral);
    const markPitch=m.hybrid.marks.length>3?estimateDonorFundamental(figure.subarray(Math.round(rate*.6),Math.round(rate*.66)),rate):null;
    const shiftPitch=m.hybrid.marks.length>3?estimateDonorFundamental(figPlus.subarray(Math.round(rate*.6),Math.round(rate*.66)),rate):null;
    const item={...spec,kind:m.hybrid.kind,referenceHz:target,richHarmonics:m.hybrid.richHarmonics,bodyRangeSec:[m.hybrid.bodyStart/rate,m.hybrid.bodyEnd/rate],nativeWaveCorrelation:correlation(event,proof),metrics,before,periodicFrames:m.bodyV3.voicedFrameRatio,carrierPitch:markPitch,shiftedCarrierPitch:shiftPitch};
    console.log(JSON.stringify(item));result.recordings.push(item);
    assert.ok(proof.every(Number.isFinite)&&plus.every(Number.isFinite)&&figure.every(Number.isFinite));
    assert.ok(item.nativeWaveCorrelation>.95,`recorded native body lost: ${spec.id}`);
    assert.ok(Math.abs(Math.log2(markPitch.hz/target))<.025&&Math.abs(Math.log2(shiftPitch.hz/(target*2**(7/12))))<.025,`recorded carrier pitch ${spec.id}`);
  }
  result.checks.push('actual recorded donors rendered through native, transposed and held carrier routes');
}
const reference=option('--reference-wav',null);
if(reference){const {rate,pcm}=readWav(reference),m=await analyzeDonorProjection([pcm],rate);const proof=await renderDonorProjectionReference(m,rate);wav('preferred_reference_hybrid',proof,rate);result.preferredReference={input:path.basename(reference),eventDuration:m.bodyV3.eventDurationSec};}
result.ok=true;fs.writeFileSync(path.join(out,'hybrid-results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
