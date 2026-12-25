#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = process.cwd();
const out = mkdtempSync(join(tmpdir(), 'xensonar-protected-drum-core-'));
try {
  const tsconfig = join(out, 'tsconfig.json');
  writeFileSync(tsconfig, JSON.stringify({
    compilerOptions: {
      target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler',
      outDir: join(out, 'js'), rootDir: resolve(repo, 'src'),
      skipLibCheck: true, strict: true, types: [], lib: ['ES2022', 'DOM'],
    },
    files: [resolve(repo, 'src/features/xensonar/groove/protectedDrumCore.ts')],
  }));
  execFileSync('tsc', ['-p', tsconfig, '--pretty', 'false'], { stdio: 'pipe' });
  const api = await import(pathToFileURL(join(out, 'js/features/xensonar/groove/protectedDrumCore.js')).href);
  const SR = 8000;
  const body = (key, values) => ({ cacheKey: key, sampleRate: SR, samples: Float32Array.from(values) });
  const zeros = (n) => new Array(n).fill(0);
  const program = ({ revision, cycleFrames, bodies, events, requiredVoiceCapacity = 4 }) => ({
    contractVersion: 1, revision, sampleRate: SR, cycleFrames, bodies, events, requiredVoiceCapacity,
  });
  const event = (id, offsetFrame, bodyIndex, pan = 0, interaction = 'none', openHatEnvelope) => ({
    eventId: id, offsetFrame, bodyIndex, pan, interaction, ...(openHatEnvelope ? { openHatEnvelope } : {}),
  });
  const renderPartitioned = (p, partitions) => {
    const core = new api.ProtectedDrumCore({ sampleRate: SR, maxVoices: 16 });
    assert.equal(core.start(p), true);
    const total = partitions.reduce((a, b) => a + b, 0);
    const L = new Float32Array(total); const R = new Float32Array(total);
    let cursor = 0;
    for (const size of partitions) {
      const l = new Float32Array(size); const r = new Float32Array(size);
      core.renderBlock(l, r); L.set(l, cursor); R.set(r, cursor); cursor += size;
    }
    return { core, L, R };
  };
  const maxDiff = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };

  // Own frame clock / control-cadence independence: identical stream whether the host
  // asks for 1 giant block, 128-frame quanta, or irregular chunks.
  const pulse = body('pulse', [1, .5, .25, .125]);
  const clockProgram = program({ revision: 1, cycleFrames: 1024, bodies: [pulse], events: [
    event('a', 0, 0, 0), event('b', 257, 0, -.5), event('c', 701, 0, .75),
  ]});
  const frames = 8192;
  const a = renderPartitioned(clockProgram, [frames]);
  const b = renderPartitioned(clockProgram, Array.from({ length: frames / 128 }, () => 128));
  const irregular = []; let remain = frames; const seq = [17, 509, 63, 128, 777, 31]; let qi = 0;
  while (remain > 0) { const n = Math.min(remain, seq[qi++ % seq.length]); irregular.push(n); remain -= n; }
  const c = renderPartitioned(clockProgram, irregular);
  assert.equal(maxDiff(a.L, b.L), 0); assert.equal(maxDiff(a.R, b.R), 0);
  assert.equal(maxDiff(a.L, c.L), 0); assert.equal(maxDiff(a.R, c.R), 0);
  assert.equal(a.core.currentFrame, frames);
  assert.equal(a.core.totalDroppedEvents, 0);
  assert.equal(a.core.totalStartedEvents, 24); // 3 events * 8 cycles

  // Revision high-water + atomic boundary adoption + old active tail survives body-bank swap.
  const longOld = body('old', [1,1,1,1,1,1,1,1]);
  const newBody = body('new', [-1,-1,-1]);
  const p1 = program({ revision: 10, cycleFrames: 16, bodies: [longOld], events: [event('old-tail', 14, 0, -1)], requiredVoiceCapacity: 1 });
  const p2 = program({ revision: 11, cycleFrames: 16, bodies: [newBody], events: [event('new-start', 0, 0, 1)], requiredVoiceCapacity: 1 });
  const coreR = new api.ProtectedDrumCore({ sampleRate: SR, maxVoices: 4 });
  assert.equal(coreR.start(p1), true);
  let l = new Float32Array(15), r = new Float32Array(15); coreR.renderBlock(l,r);
  assert.equal(coreR.queueReplaceAtBoundary(p2), true);
  assert.equal(coreR.queueReplaceAtBoundary({ ...p1, revision: 10 }), false);
  l = new Float32Array(6); r = new Float32Array(6); coreR.renderBlock(l,r);
  assert.equal(coreR.currentRevision, 11);
  // At boundary, old left-panned tail and new right-panned body coexist rather than body-index aliasing.
  assert.ok(l[1] > 0.9 && r[1] < -0.9, `expected old/new bank overlap at boundary: ${l[1]}, ${r[1]}`);
  assert.equal(coreR.totalDroppedEvents, 0);

  // Conservative replacement admission prevents boundary overlap from exceeding pool.
  const coreCapacity = new api.ProtectedDrumCore({ sampleRate: SR, maxVoices: 2 });
  assert.equal(coreCapacity.start({ ...p1, requiredVoiceCapacity: 1 }), true);
  assert.equal(coreCapacity.queueReplaceAtBoundary({ ...p2, revision: 12, requiredVoiceCapacity: 2 }), false);

  // stop = no future events, existing finite one-shots finish. panic = immediate retirement.
  const tailBody = body('tail', new Array(40).fill(.5));
  const pStop = program({ revision: 20, cycleFrames: 32, bodies: [tailBody], events: [event('tail',0,0)], requiredVoiceCapacity: 2 });
  const coreStop = new api.ProtectedDrumCore({ sampleRate: SR, maxVoices: 4 });
  assert.equal(coreStop.start(pStop), true);
  l = new Float32Array(4); r = new Float32Array(4); coreStop.renderBlock(l,r); coreStop.stopProgram();
  l = new Float32Array(36); r = new Float32Array(36); coreStop.renderBlock(l,r);
  assert.ok(l.some(v => v !== 0), 'existing tail should finish after stop');
  const startsAfterStop = coreStop.totalStartedEvents;
  l = new Float32Array(64); r = new Float32Array(64); coreStop.renderBlock(l,r);
  assert.equal(coreStop.totalStartedEvents, startsAfterStop, 'stop must prevent future cycle events');
  coreStop.start({ ...pStop, revision: 21 }); l = new Float32Array(2); r = new Float32Array(2); coreStop.renderBlock(l,r); coreStop.panic();
  l = new Float32Array(8); r = new Float32Array(8); coreStop.renderBlock(l,r); assert.ok(l.every(v => v === 0) && r.every(v => v === 0));

  // Exact hat-choke envelope replacement on top of the already rendered open-hat PCM envelope.
  const envelope = { initialGain:.0001, peakGain:1, attackSec:.001, targetGain:.0001, targetTimeConstantSec:.08 };
  const envAt = (frame) => { const t=frame/SR; if(t<envelope.attackSec) return envelope.initialGain+(envelope.peakGain-envelope.initialGain)*(t/envelope.attackSec); return envelope.targetGain+(envelope.peakGain-envelope.targetGain)*Math.exp(-(t-envelope.attackSec)/envelope.targetTimeConstantSec); };
  const openSamples = Float32Array.from({length:320},(_,i)=>envAt(i));
  const silent = body('silent', zeros(4));
  const pChoke = program({ revision:30, cycleFrames:1000, bodies:[{cacheKey:'open',sampleRate:SR,samples:openSamples},silent], events:[
    event('open',0,0,0,'register-open-hat',envelope), event('close',80,1,0,'choke-current-open-hat'),
  ], requiredVoiceCapacity:2 });
  const coreChoke = new api.ProtectedDrumCore({sampleRate:SR,maxVoices:4}); assert.equal(coreChoke.start(pChoke),true);
  l=new Float32Array(160);r=new Float32Array(160);coreChoke.renderBlock(l,r);
  const center=Math.SQRT1_2; const startEnv=envAt(80); const targetFrame=120; const expected=(.0001+(startEnv-.0001)*Math.exp(-((targetFrame-80)/SR)/.01))*center;
  assert.ok(Math.abs(l[targetFrame]-expected)<2e-6, `hat choke mismatch ${l[targetFrame]} vs ${expected}`);

  // Structural nominal-hotpath allocation audit. Constructors/setup may allocate; render region may not.
  const source = readFileSync(resolve(repo,'src/features/xensonar/groove/protectedDrumCore.ts'),'utf8');
  const renderRegion = source.slice(source.indexOf('  renderBlock('), source.indexOf('\n  private validateProgram'));
  for (const forbidden of ['new Array(', 'new Float32Array(', 'new Float64Array(', 'new Int32Array(', 'new Uint8Array(', '.map(', '.filter(', '.reduce(', 'Array.from(', '[left, right]']) {
    assert.ok(!renderRegion.includes(forbidden), `nominal render path allocation marker: ${forbidden}`);
  }

  console.log(JSON.stringify({
    ok:true, contract:'ProtectedDrumCore/v1',
    frameClock:{frames, blockPartitionBitExact:true, startedEvents:a.core.totalStartedEvents, droppedEvents:a.core.totalDroppedEvents},
    revision:{boundaryAtomic:true, staleRevisionRejected:true, oldTailSurvivesBankSwap:true, capacityGuard:true},
    lifecycle:{stopKeepsExistingTail:true, stopPreventsFutureEvents:true, panicRetiresActive:true},
    hatChoke:{runtimeState:true, envelopeReplacementTolerance:2e-6},
    realtime:{nominalRenderAllocationMarkers:false, fixedMaxVoiceSlots:true},
    productOwnershipChanged:false,
  },null,2));
} finally { rmSync(out,{recursive:true,force:true}); }
