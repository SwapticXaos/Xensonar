import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repo = process.cwd();
const out = mkdtempSync(join(tmpdir(), 'xensonar-drum-recipe-'));
const tscJs = resolve(repo, 'node_modules/typescript/lib/tsc.js');
const compileArgs = [
  'src/features/resonance/drumMachine.ts',
  'src/features/resonance/drumRenderRecipe.ts',
  'src/features/xensonar/groove/resolvedDrumRenderRecipe.ts',
  '--module', 'commonjs', '--target', 'es2020', '--moduleResolution', 'node',
  '--outDir', out, '--rootDir', 'src', '--skipLibCheck', '--esModuleInterop',
  '--noEmitOnError', 'false', '--lib', 'ES2020,DOM',
];

const number = (x) => Number(Number(x).toFixed(12));
const hashFloats = (arr) => createHash('sha256')
  .update(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength))
  .digest('hex');

class FakeAudioParam {
  constructor(owner, name) { this.owner = owner; this.name = name; this.ops = []; }
  add(op, value, time, extra) {
    this.ops.push(extra == null ? [op, number(value), number(time)] : [op, number(value), number(time), number(extra)]);
  }
  cancelScheduledValues(time) { this.ops.push(['cancel', number(time)]); }
  setValueAtTime(value, time) { this.add('set', value, time); }
  linearRampToValueAtTime(value, time) { this.add('linear', value, time); }
  exponentialRampToValueAtTime(value, time) { this.add('exp', value, time); }
  setTargetAtTime(value, time, constant) { this.add('target', value, time, constant); }
}

class FakeAudioBuffer {
  constructor(channels, length, sampleRate) {
    this.numberOfChannels = channels; this.length = length; this.sampleRate = sampleRate;
    this.channels = Array.from({length:channels}, () => new Float32Array(length));
  }
  getChannelData(i) { return this.channels[i]; }
  snapshot() { return { channels:this.numberOfChannels, length:this.length, sampleRate:this.sampleRate, hashes:this.channels.map(hashFloats) }; }
}

class FakeNode {
  constructor(ctx, kind) {
    this.ctx = ctx; this.kind = kind; this.id = ++ctx.nextNodeId; this.connections = []; this.props = {};
    this.starts = []; this.stops = [];
  }
  connect(dest) { this.connections.push(dest?.id ?? 'output'); return dest; }
  start(time) { this.starts.push(number(time)); }
  stop(time) { this.stops.push(number(time)); }
  snapshot() {
    const params = {};
    for (const name of ['gain','frequency','Q','pan']) if (this[name] instanceof FakeAudioParam) params[name] = this[name].ops;
    return { id:this.id, kind:this.kind, props:this.props, params, connections:this.connections, starts:this.starts, stops:this.stops };
  }
}

const defineProp = (node, name, initial = null, map = (v)=>v) => {
  let value = initial;
  Object.defineProperty(node, name, {
    get(){ return value; },
    set(v){ value=v; node.props[name]=map(v); },
    enumerable:true,
  });
};

class FakeAudioContext {
  constructor(sampleRate=48000, stereoPanner=true) {
    this.sampleRate=sampleRate; this.nextNodeId=0; this.nodes=[]; this.buffers=[];
    this.output={id:'output'};
    if (!stereoPanner) this.createStereoPanner = undefined;
  }
  add(kind, setup) { const n=new FakeNode(this,kind); setup?.(n); this.nodes.push(n); return n; }
  createBuffer(channels,length,sampleRate) { const b=new FakeAudioBuffer(channels,length,sampleRate); this.buffers.push(b); return b; }
  createBufferSource() { return this.add('bufferSource', n=>defineProp(n,'buffer',null,b=>b ? {bufferIndex:this.buffers.indexOf(b)} : null)); }
  createOscillator() { return this.add('oscillator', n=>{ defineProp(n,'type'); n.frequency=new FakeAudioParam(n,'frequency'); }); }
  createGain() { return this.add('gain', n=>{ n.gain=new FakeAudioParam(n,'gain'); }); }
  createBiquadFilter() { return this.add('biquad', n=>{ defineProp(n,'type'); n.frequency=new FakeAudioParam(n,'frequency'); n.Q=new FakeAudioParam(n,'Q'); }); }
  createWaveShaper() { return this.add('waveShaper', n=>defineProp(n,'curve',null,v=>v ? {length:v.length,sha256:hashFloats(v)} : null)); }
  createStereoPanner() { return this.add('stereoPanner', n=>{ n.pan=new FakeAudioParam(n,'pan'); }); }
  snapshot() { return { sampleRate:this.sampleRate, buffers:this.buffers.map(b=>b.snapshot()), nodes:this.nodes.map(n=>n.snapshot()) }; }
}

const seededRandom = (seed) => {
  let x = seed >>> 0;
  const fn = () => { x = (Math.imul(x,1664525)+1013904223)>>>0; fn.calls += 1; return x / 0x100000000; };
  fn.calls=0; return fn;
};

const makeDriveCurve = (amount) => {
  const k=Math.min(8,Math.max(0.5,amount)); const samples=1024; const curve=new Float32Array(samples);
  for(let i=0;i<samples;i+=1){ const x=(i/(samples-1))*2-1; curve[i]=Math.tanh(x*k); }
  return curve;
};
const applySoftTransient = (gain,time,e) => {
  gain.gain.cancelScheduledValues(time);
  gain.gain.setValueAtTime(e.initialGain,time);
  gain.gain.linearRampToValueAtTime(e.peakGain,time+e.attackSec);
  gain.gain.setTargetAtTime(e.targetGain,time+e.attackSec,e.targetTimeConstantSec);
};

function createRecipeRenderer(ctx, output, recipeApi, random) {
  const data = recipeApi.createDrumNoiseTableData(ctx.sampleRate, random);
  const noiseBuffer=ctx.createBuffer(1,data.length,ctx.sampleRate); noiseBuffer.getChannelData(0).set(data);
  let activeHatOpenGain=null;
  const connectOutput=(source,pan,time)=>{
    if(typeof ctx.createStereoPanner==='function'){
      const p=ctx.createStereoPanner(); p.pan.setValueAtTime(Math.min(1,Math.max(-1,pan)),time); source.connect(p); p.connect(output); return p;
    }
    source.connect(output); return null;
  };
  const noise=()=>{ const n=ctx.createBufferSource(); n.buffer=noiseBuffer; return n; };
  const release=(gain,time,sec)=>{ if(!gain)return; gain.gain.cancelScheduledValues(time); gain.gain.setTargetAtTime(0.0001,time,Math.max(0.002,sec)); };
  return {
    trigger(recipe,time){
      if(!recipe)return;
      if(recipe.kind==='kick'){
        const osc=ctx.createOscillator(), body=ctx.createGain(), click=noise(), hp=ctx.createBiquadFilter(), clickGain=ctx.createGain(), sum=ctx.createGain(), shaper=ctx.createWaveShaper(), tone=ctx.createBiquadFilter();
        osc.type=recipe.bodyOsc.wave; osc.connect(body); body.connect(sum); click.connect(hp); hp.connect(clickGain); clickGain.connect(sum); sum.connect(shaper); shaper.connect(tone); connectOutput(tone,recipe.pan,time);
        shaper.curve=makeDriveCurve(recipe.driveAmount); tone.type='lowpass'; tone.frequency.setValueAtTime(recipe.lowpass.startHz,time); tone.frequency.exponentialRampToValueAtTime(recipe.lowpass.endHz,time+recipe.lowpass.sweepSec);
        osc.frequency.setValueAtTime(recipe.bodyOsc.frequencyStartHz,time); osc.frequency.exponentialRampToValueAtTime(recipe.bodyOsc.frequencyEndHz,time+recipe.bodyOsc.decaySec);
        body.gain.setValueAtTime(recipe.bodyOsc.gainStart,time); body.gain.exponentialRampToValueAtTime(recipe.bodyOsc.gainEnd,time+recipe.bodyOsc.decaySec);
        hp.type='highpass'; hp.frequency.setValueAtTime(recipe.click.highpassHz,time); clickGain.gain.setValueAtTime(recipe.click.gainStart,time); clickGain.gain.exponentialRampToValueAtTime(recipe.click.gainEnd,time+recipe.click.decaySec);
        osc.start(time); osc.stop(time+recipe.bodyOsc.stopSec); click.start(time); click.stop(time+recipe.click.stopSec); return;
      }
      if(recipe.kind==='snare'){
        const osc=ctx.createOscillator(), body=ctx.createGain(), n=noise(), bp=ctx.createBiquadFilter(), hp=ctx.createBiquadFilter(), ng=ctx.createGain(), shaper=ctx.createWaveShaper(), out=ctx.createGain();
        osc.type=recipe.bodyOsc.wave; osc.connect(body); body.connect(shaper); n.connect(bp); bp.connect(hp); hp.connect(ng); ng.connect(shaper); shaper.connect(out); connectOutput(out,recipe.pan,time);
        shaper.curve=makeDriveCurve(recipe.driveAmount); osc.frequency.setValueAtTime(recipe.bodyOsc.frequencyStartHz,time); osc.frequency.exponentialRampToValueAtTime(recipe.bodyOsc.frequencyEndHz,time+recipe.bodyOsc.frequencyDecaySec);
        body.gain.setValueAtTime(recipe.bodyOsc.gainStart,time); body.gain.exponentialRampToValueAtTime(recipe.bodyOsc.gainEnd,time+recipe.bodyOsc.gainDecaySec);
        bp.type='bandpass'; bp.frequency.setValueAtTime(recipe.noise.bandpassHz,time); bp.Q.setValueAtTime(recipe.noise.bandpassQ,time); hp.type='highpass'; hp.frequency.setValueAtTime(recipe.noise.highpassHz,time);
        ng.gain.setValueAtTime(recipe.noise.gainStart,time); ng.gain.exponentialRampToValueAtTime(recipe.noise.gainEnd,time+recipe.noise.gainDecaySec); out.gain.setValueAtTime(recipe.outputGain.start,time); out.gain.exponentialRampToValueAtTime(recipe.outputGain.end,time+recipe.outputGain.decaySec);
        osc.start(time); osc.stop(time+recipe.bodyOsc.stopSec); n.start(time); n.stop(time+recipe.noise.stopSec); return;
      }
      if(recipe.kind==='hat'){
        const n=noise(), hp=ctx.createBiquadFilter(), bp=ctx.createBiquadFilter(), lp=ctx.createBiquadFilter(), a=ctx.createOscillator(), b=ctx.createOscillator(), mg=ctx.createGain(), ng=ctx.createGain(), sum=ctx.createGain(), shaper=ctx.createWaveShaper(), gain=ctx.createGain();
        n.connect(hp); hp.connect(bp); bp.connect(lp); lp.connect(ng); ng.connect(sum); a.type=recipe.metallic.waveA; b.type=recipe.metallic.waveB; a.connect(mg); b.connect(mg); mg.connect(sum); sum.connect(shaper); shaper.connect(gain); connectOutput(gain,recipe.pan,time);
        hp.type='highpass'; hp.frequency.setValueAtTime(recipe.filters.highpassHz,time); bp.type='bandpass'; bp.frequency.setValueAtTime(recipe.filters.bandpassHz,time); bp.Q.setValueAtTime(recipe.filters.bandpassQ,time); lp.type='lowpass'; lp.frequency.setValueAtTime(recipe.filters.lowpassHz,time); lp.Q.setValueAtTime(recipe.filters.lowpassQ,time); ng.gain.setValueAtTime(recipe.noiseGain,time);
        a.frequency.setValueAtTime(recipe.metallic.frequencyAHz,time); b.frequency.setValueAtTime(recipe.metallic.frequencyBHz,time); applySoftTransient(mg,time,recipe.metallic.envelope); shaper.curve=makeDriveCurve(recipe.driveAmount); applySoftTransient(gain,time,recipe.outputEnvelope);
        if(recipe.runtimeInteraction==='choke-current-open-hat') release(activeHatOpenGain,time,recipe.runtimeChokeReleaseSec ?? 0.01);
        if(recipe.runtimeInteraction==='register-open-hat') activeHatOpenGain=gain;
        n.start(time); n.stop(time+recipe.sourceStopSec); a.start(time); b.start(time); a.stop(time+recipe.sourceStopSec); b.stop(time+recipe.sourceStopSec); return;
      }
      if(recipe.kind==='clap'){
        for(const burst of recipe.bursts){ const n=noise(), hp=ctx.createBiquadFilter(), gain=ctx.createGain(); n.connect(hp); hp.connect(gain); connectOutput(gain,recipe.pan,time); hp.type='highpass'; hp.frequency.setValueAtTime(burst.highpassHz,time+burst.offsetSec); applySoftTransient(gain,time+burst.offsetSec,burst.envelope); n.start(time+burst.offsetSec); n.stop(time+burst.sourceStopSec); }
        return;
      }
      const osc=ctx.createOscillator(), filter=ctx.createBiquadFilter(), gain=ctx.createGain(); osc.type=recipe.oscillator.wave; osc.connect(filter); filter.connect(gain); connectOutput(gain,recipe.pan,time); filter.type='bandpass'; filter.frequency.setValueAtTime(recipe.bandpass.frequencyHz,time); filter.Q.setValueAtTime(recipe.bandpass.q,time); osc.frequency.setValueAtTime(recipe.oscillator.frequencyStartHz,time); osc.frequency.exponentialRampToValueAtTime(recipe.oscillator.frequencyEndHz,time+recipe.oscillator.sweepSec); gain.gain.setValueAtTime(recipe.gain.start,time); gain.gain.exponentialRampToValueAtTime(recipe.gain.end,time+recipe.gain.decaySec); osc.start(time); osc.stop(time+recipe.oscillator.stopSec);
    }
  };
}

try {
  if(existsSync(tscJs)) execFileSync(process.execPath,[tscJs,...compileArgs],{cwd:repo,stdio:'pipe'}); else execFileSync('tsc',compileArgs,{cwd:repo,stdio:'pipe'});
  writeFileSync(join(out,'package.json'),'{'+'"type":"commonjs"'+'}\n');
  const require=createRequire(import.meta.url);
  const legacy=require(join(out,'features/resonance/drumMachine.js'));
  const recipeApi=require(join(out,'features/resonance/drumRenderRecipe.js'));

  const kits=['dusty_tape','membrane_box','glass_metal','asphalt_punch','velvet_breaks','neon_arc','bronze_static','resin_tom','paper_spark'];
  const voices=['kick','snare','hat_open','hat_closed','clap','perc'];
  const styles=[
    {...legacy.DEFAULT_DRUM_STYLE},
    {edge:0,softness:1,air:0,snap:0,swing:0,pan:-1,decayScale:0.25,chokeGroup:'hat'},
    {edge:1,softness:0,air:1,snap:1,swing:1,pan:1,decayScale:2,chokeGroup:'hat'},
    {edge:0.73,softness:0.19,air:0.64,snap:0.82,swing:0.12,pan:-0.31,decayScale:1.37,chokeGroup:'none'},
    // Deliberately out-of-range: both legacy and recipe must clamp identically.
    {edge:1.4,softness:-0.2,air:2,snap:-1,swing:2,pan:3,decayScale:4,chokeGroup:'hat'},
  ];
  const levels=[-0.4,0.00005,0.12,0.73,1.5,2.4];
  let triggerCases=0;
  let graphComparisons=0;
  let randomCallsAtInit=0;
  let randomCallsDuringTriggers=0;

  for(const stereoPanner of [true,false]){
    for(let ki=0;ki<kits.length;ki+=1){
      const kit=kits[ki];
      const legacyCtx=new FakeAudioContext(48000,stereoPanner), recipeCtx=new FakeAudioContext(48000,stereoPanner);
      const lrng=seededRandom(0x12345678 ^ ki ^ (stereoPanner?0x1000:0));
      const rrng=seededRandom(0x12345678 ^ ki ^ (stereoPanner?0x1000:0));
      const originalRandom=Math.random;
      Math.random=lrng;
      const machine=legacy.createDrumMachine(legacyCtx,legacyCtx.output);
      Math.random=originalRandom;
      const initCalls=lrng.calls;
      randomCallsAtInit+=initCalls;
      assert.equal(initCalls,legacyCtx.sampleRate*2,'legacy noise table consumes exactly two random samples per frame');
      const renderer=createRecipeRenderer(recipeCtx,recipeCtx.output,recipeApi,rrng);
      assert.equal(rrng.calls,recipeCtx.sampleRate*2,'recipe noise table consumes exactly two random samples per frame');
      assert.deepEqual(legacyCtx.buffers.map(b=>b.snapshot()),recipeCtx.buffers.map(b=>b.snapshot()),`noise table parity ${kit}`);

      let t=1;
      for(const styleInput of styles){
        // Legacy resolves partial/out-of-range style internally. Mirror that full result for the pure recipe.
        const style={
          edge:Math.min(1,Math.max(0,styleInput.edge ?? legacy.DEFAULT_DRUM_STYLE.edge)),
          softness:Math.min(1,Math.max(0,styleInput.softness ?? legacy.DEFAULT_DRUM_STYLE.softness)),
          air:Math.min(1,Math.max(0,styleInput.air ?? legacy.DEFAULT_DRUM_STYLE.air)),
          snap:Math.min(1,Math.max(0,styleInput.snap ?? legacy.DEFAULT_DRUM_STYLE.snap)),
          swing:Math.min(1,Math.max(0,styleInput.swing ?? legacy.DEFAULT_DRUM_STYLE.swing)),
          pan:Math.min(1,Math.max(-1,styleInput.pan ?? legacy.DEFAULT_DRUM_STYLE.pan)),
          decayScale:Math.min(2,Math.max(0.25,styleInput.decayScale ?? legacy.DEFAULT_DRUM_STYLE.decayScale)),
          chokeGroup:styleInput.chokeGroup==='hat'?'hat':'none',
        };
        for(const level of levels){
          for(const voice of voices){
            const before=lrng.calls;
            machine.trigger(voice,t,level,kit,styleInput);
            randomCallsDuringTriggers += lrng.calls-before;
            const recipe=recipeApi.resolveDrumRenderRecipe({voice,level,kit,style});
            renderer.trigger(recipe,t);
            triggerCases+=1; t+=0.25;
          }
        }
      }
      assert.equal(lrng.calls,initCalls,'trigger path must not consume Math.random after machine initialization');
      assert.deepEqual(recipeCtx.snapshot(),legacyCtx.snapshot(),`full graph parity kit=${kit} stereoPanner=${stereoPanner}`);
      graphComparisons+=1;
    }
  }

  assert.equal(randomCallsDuringTriggers,0,'no random calls during triggers');

  const baseStyle={...legacy.DEFAULT_DRUM_STYLE,chokeGroup:'hat'};
  const base=recipeApi.resolveDrumRenderRecipe({voice:'hat_open',level:0.8,kit:'bronze_static',style:baseStyle});
  const panSwingChoke=recipeApi.resolveDrumRenderRecipe({voice:'hat_open',level:0.8,kit:'bronze_static',style:{...baseStyle,pan:0.9,swing:0.99,chokeGroup:'none'}});
  const edgeChange=recipeApi.resolveDrumRenderRecipe({voice:'hat_open',level:0.8,kit:'bronze_static',style:{...baseStyle,edge:0.9}});
  const levelChange=recipeApi.resolveDrumRenderRecipe({voice:'hat_open',level:0.81,kit:'bronze_static',style:baseStyle});
  assert.equal(base.pcmBodyKey,panSwingChoke.pcmBodyKey,'post-body pan/swing/choke must not fragment PCM body cache');
  assert.notEqual(base.pcmBodyKey,edgeChange.pcmBodyKey,'audible body style must change PCM body key');
  assert.notEqual(base.pcmBodyKey,levelChange.pcmBodyKey,'level must remain in exact PCM body key because nonlinear paths exist');
  assert.equal(base.runtimeInteraction,'register-open-hat');
  const closed=recipeApi.resolveDrumRenderRecipe({voice:'hat_closed',level:0.8,kit:'bronze_static',style:baseStyle});
  assert.equal(closed.runtimeInteraction,'choke-current-open-hat');
  assert.equal(closed.runtimeChokeReleaseSec,0.01);

  console.log(JSON.stringify({
    ok:true,
    contract:'DrumRenderRecipe/v1',
    triggerCases,
    graphComparisons,
    kits:kits.length,
    voices:voices.length,
    styleCases:styles.length,
    levelCases:levels.length,
    stereoPannerModes:2,
    randomCallsAtInit,
    randomCallsDuringTriggers,
    fullLegacyWebAudioGraphParity:true,
    pcmBankFinding:{
      finiteMonoBodies:true,
      panPostBody:true,
      swingOutsideBody:true,
      crossEventState:['hat choke'],
      noiseRandomness:'one shared machine noise table generated at initialization; trigger path consumes no Math.random',
      exactCacheKeyMustInclude:['sampleRate','noiseTableIdentity when used','voice','kit','level','edge','softness','air','snap','decayScale'],
    },
    ownershipChanged:false,
    productAudioPathChanged:false,
  },null,2));
} finally {
  rmSync(out,{recursive:true,force:true});
}
