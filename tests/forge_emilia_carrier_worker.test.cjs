'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeFakeAudioBuffer(channels, length, sampleRate) {
  const data = Array.from({ length: channels }, () => new Float32Array(length));
  return {
    numberOfChannels: channels,
    length,
    sampleRate,
    duration: length / sampleRate,
    getChannelData(ch) { return data[ch]; },
    copyToChannel(src, ch) { data[ch].set(src); },
  };
}

function createDrawnGrid(width, height, freqRows) {
  const data = new Float32Array(width * height);
  for (let x = 2; x < width - 2; x++) {
    const frac = (x - 2) / Math.max(1, width - 5);
    for (const spec of freqRows) {
      const centerY = spec.y0 + (spec.y1 - spec.y0) * frac;
      for (let dy = -2; dy <= 2; dy++) {
        const y = Math.round(centerY) + dy;
        if (y >= 0 && y < height) {
          const w = Math.exp(-0.5 * (dy / 0.8) ** 2);
          data[y * width + x] = Math.max(data[y * width + x], spec.amp * w);
        }
      }
    }
  }
  return {
    width,
    height,
    data,
    melodicCarrier: null,
    getColumn(x, out = new Float32Array(height)) {
      if (x < 0 || x >= width) return out.fill(0);
      for (let y = 0; y < height; y++) out[y] = data[y * width + x];
      return out;
    },
  };
}

function createEmiliaHarness({ sampleRate = 24000, workerMode = 'vm' } = {}) {
  const workerRecords = [];
  let holdGate = null;

  const blobMap = new Map();
  let blobSeq = 0;
  const FakeURL = {
    createObjectURL(blob) {
      const url = 'blob:emilia-test-' + (++blobSeq);
      blobMap.set(url, blob.parts.join(''));
      return url;
    },
    revokeObjectURL(url) {
      blobMap.delete(url);
    },
  };
  class FakeBlob {
    constructor(parts) { this.parts = parts; }
  }

  class FakeWorker {
    constructor(url) {
      this.url = url;
      this.terminated = false;
      this.onmessage = null;
      this.onerror = null;
      this.onmessageerror = null;
      this.record = { id: workerRecords.length + 1, terminated: false, messagesIn: 0, messagesOut: 0, progressCount: 0 };
      workerRecords.push(this.record);

      if (workerMode === 'fail-boot') {
        setTimeout(() => {
          if (!this.terminated) this.onerror?.({ message: 'simulated worker boot failure', preventDefault() {} });
        }, 0);
        return;
      }

      const script = blobMap.get(url);
      if (!script) throw new Error('Missing worker blob source for ' + url);

      const selfObj = {
        Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, ArrayBuffer,
        Math, Number, String, Object, Array, Map, Set, Promise, Error, DOMException, JSON, Date,
        performance: { now: () => performance.now() },
        setTimeout, clearTimeout,
        onmessage: null,
        postMessage: (msg) => {
          if (this.terminated) return;
          this.record.messagesOut++;
          if (msg && msg.progress != null) this.record.progressCount++;
          queueMicrotask(() => {
            if (!this.terminated) this.onmessage?.({ data: msg });
          });
        },
      };
      selfObj.self = selfObj;
      selfObj.globalThis = selfObj;
      this._self = selfObj;
      vm.runInNewContext(script, selfObj);
    }

    postMessage(data) {
      if (this.terminated) return;
      this.record.messagesIn++;
      const dispatch = () => {
        if (this.terminated) return;
        this._self.onmessage?.({ data });
      };
      if (holdGate) {
        holdGate.promise.then(dispatch);
      } else {
        setTimeout(dispatch, 0);
      }
    }

    terminate() {
      this.terminated = true;
      this.record.terminated = true;
    }
  }

  const sandbox = {
    Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, ArrayBuffer,
    Math, Number, String, Object, Array, Map, Set, WeakMap, WeakSet, Promise, Error, DOMException, JSON, Date,
    AbortController,
    performance: { now: () => performance.now() },
    setTimeout, clearTimeout, setInterval, clearInterval,
    console,
    Blob: FakeBlob,
    URL: FakeURL,
    Worker: workerMode === 'none' ? undefined : FakeWorker,
    localStorage: { getItem: () => null, setItem: () => {} },
    __f333Epoch: 0,
    __f333ReadCarrier: (grid) => grid?.melodicCarrier?.version === 'melodic-carrier-v1' ? grid.melodicCarrier : null,
    xt: {
      getContext: () => ({
        sampleRate,
        state: 'running',
        currentTime: 0,
        createBuffer: (ch, len, sr) => makeFakeAudioBuffer(ch, len, sr),
      }),
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);

  // Build the real __ForgeF33 carrier-support module bundle (exact production code).
  const bundleSrc = [
    'var __ForgeF33 = (() => {',
    'const __mods = {',
    '"patch-entry.ts": function(module, exports, require) {',
    '  const csf = require("./module-source/src/features/l3lab/spectralForge/donorV2/carrierSupportField");',
    '  exports.buildCarrierSupportPlan = csf.buildCarrierSupportPlan;',
    '},',
    fs.readFileSync('src/forge/module_bundle/02_projectionCarrierPlan.js', 'utf8'),
    fs.readFileSync('src/forge/module_bundle/04_carrierSupportField.js', 'utf8'),
    fs.readFileSync('src/forge/module_bundle/05_carrierContinuity.js', 'utf8'),
    fs.readFileSync('src/forge/module_bundle/99_close.js', 'utf8'),
  ].join('\n');
  vm.runInContext(bundleSrc, ctx);

  // Nodal is an eager dependency. Emilia and the offline runner must not share
  // a lexical context: production evaluates them as separate lazy chunks.
  const files = [
    'src/nodal/01_instrument_model.js',
    'src/nodal/02_synthesis_kernel.js',
  ];
  for (const f of files) {
    vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
  }
  vm.runInContext(`
    if (typeof __NodalOrgans === 'undefined') {
      var __NodalOrgans = {
        sub: { label: 'Sub' }, resonator: { label: 'Resonator' }, formant: { label: 'Formant' },
        fold: { label: 'Fold' }, drive: { label: 'Drive' }, tilt: { label: 'Tilt' }
      };
    }
    if (typeof nodalStarter === 'undefined') {
      var nodalStarter = function() {
        return __XenNodalModel.normalize({
          schema: 'xensonar.nodal-instrument',
          schemaVersion: 1,
          kernelVersion: 'coupled-modal-v1',
          name: 'Glass',
          referenceHz: 220,
          seed: 7,
          coupling: 0.12,
          excitation: { kind: 'tone', level: 0.65 },
          articulation: { attackSec: 0.004, releaseSec: 0.08, durationSec: 1 },
          nodes: [{
            id: 'n0', label: 'Resonator', role: 'resonator',
            x: 0.5, y: 0.5, ratio: 1, cents: 0, radius: 0.25, strength: 1, excitation: 0.7, pickup: 0.9, muted: false
          }]
        });
      };
    }
    if (typeof RR === 'undefined') {
      var RR = function(cfg) {
        const seriesType = cfg?.harmonicXplore?.seriesType || 'natural';
        const count = cfg?.harmonicXplore?.count || 6;
        const rolloff = cfg?.harmonicXplore?.rolloff || 0.7;
        const partials = [];
        for (let i = 0; i < count; i++) {
          const mul = seriesType === 'numOdd' ? (2 * i + 1) : (i + 1);
          partials.push({
            index: i,
            rawRatio: mul,
            renderRatio: mul,
            gain: 0.25 / Math.pow(i + 1, rolloff),
            detune: i * 1.5,
            waveMix: { sine: 0.1, triangle: 0.2, sawtooth: 0.4, square: 0.3 },
            dominantType: 'sawtooth',
          });
        }
        return { configHash: 'hx-' + seriesType + '-' + count, seriesType, partials };
      };
    }
    if (typeof nU === 'undefined') {
      var nU = function(partials, limit = 12) {
        const out = [];
        for (let i = 0; i < limit; i++) {
          const p = partials[i % partials.length];
          out.push({
            type: i % 2 === 0 ? 'sawtooth' : 'triangle',
            gain: p.gain * (i < partials.length ? 0.65 : 0.35),
            freqMul: p.renderRatio,
            detune: p.detune + (i >= partials.length ? -2 : 0),
          });
        }
        return out;
      };
    }
  `, ctx);
  // Use the real loader, the real Emilia chunk (manifest order), the real
  // offline runner and the real forge-engines export expression. Only unrelated
  // engine exports are fixtures, so this test isolates the cross-chunk contract.
  const read = file => fs.readFileSync(file, 'utf8');
  const engineInit = read('src/forge/99_forge_engines_init.js');
  const exportStart = engineInit.lastIndexOf('Object.freeze({');
  assert.ok(exportStart >= 0, 'forge-engines must expose an export object');
  const engineExports = engineInit.slice(exportStart);
  const exportMatch = engineExports.match(/Object\.freeze\(\{([\s\S]+?)\}\);/);
  assert.ok(exportMatch, 'expected a frozen forge-engines export object');
  const bindings = exportMatch[1].split(',').map(p => p.trim().split(':').pop().trim())
    .filter(name => name && name !== '__F35640OfflineJob');
  assert.ok(bindings.every(name => /^[A-Za-z_$][\w$]*$/.test(name)), 'unexpected export shape');
  const fixtures = [...new Set(bindings)].map(name => 'const ' + name + ' = {};').join('\n');
  const manifest = JSON.parse(read('source-manifest.json'));
  const emiliaFiles = manifest.sources.find(s => s.id === 'js-019b-xen-chunk-forge-emilia').files;
  const elements = new Map([
    ['xen-chunk-forge-engines', {
      textContent: read('src/forge/lifecycle/01_offline_jobs.js') + '\n' + fixtures + '\n' + engineExports,
      getAttribute: () => null,
    }],
    ['xen-chunk-forge-emilia', {
      textContent: emiliaFiles.map(read).join('\n'),
      getAttribute: () => null,
    }],
  ]);
  sandbox.document = { getElementById: id => elements.get(id) || null };
  vm.runInContext(read('src/startup/00_room_and_function_dispatch.js'), ctx);
  // Other proxies are intentionally not installed: the existing fixture above
  // supplies the real carrier-support bundle and the hearing-job dependencies.
  const runnerProxy = read('src/forge/00_forge_engines_lazy_proxy.js').split('\n')
    .filter(line => /^const __F35640OfflineJob\s*=/.test(line)).join('\n');
  vm.runInContext(runnerProxy, ctx);
  const loader = sandbox.__XenLazyLoader;
  assert.equal(loader.isLoaded('chunk', 'forge-engines'), false, 'runner proxy must not wake engines at boot');
  const Emilia = loader.loadChunk('forge-emilia').__Emilia;
  assert.equal(loader.isLoaded('chunk', 'forge-engines'), false, 'loading Emilia alone must not wake engines');
  sandbox.__Emilia = Emilia;

  return {
    sandbox,
    ctx,
    Emilia,
    ForgeF33: sandbox.__ForgeF33,
    workerRecords,
    pauseNextWorker() {
      let release;
      const promise = new Promise(r => { release = r; });
      holdGate = { promise, release };
      return () => {
        const g = holdGate;
        holdGate = null;
        g?.release();
      };
    },
  };
}

test('Emilia drawn-figure offline worker matches direct render bit-for-bit across pitch, loop length, snapshot isolation, and separate timings', async () => {
  const h = createEmiliaHarness({ sampleRate: 16000, workerMode: 'vm' });
  assert.equal(typeof h.ForgeF33.carrierSupportWorkerSource, 'function', 'carrierSupportWorkerSource must exist on __ForgeF33');
  assert.ok(!Object.keys(h.ForgeF33).includes('carrierSupportWorkerSource'), 'carrierSupportWorkerSource must be non-enumerable');

  const grid = createDrawnGrid(48, 36, [
    { y0: 20, y1: 16, amp: 0.85 },
    { y0: 13, y1: 10, amp: 0.65 },
  ]);
  const durationSec = 0.2;
  const pitchRatio = 2 ** (3 / 12);
  const progressEvents = [];

  const workerBuf = await h.Emilia.renderCarrier({
    grid,
    durationSec,
    previewPitchRatio: pitchRatio,
    onProgress: p => progressEvents.push(p),
  });
  const workerTimings = h.Emilia.lastRenderTimings();
  assert.equal(h.workerRecords.length, 1, 'drawn figure must run inside one offline worker across production lazy chunks');
  assert.equal(h.sandbox.__XenLazyLoader.isLoaded('chunk', 'forge-engines'), true, 'render must lazily resolve the shared job runner');
  assert.equal(h.workerRecords[0].terminated, true, 'completed offline worker must be terminated cleanly');
  assert.equal(workerTimings.mode, 'worker');
  assert.ok(Number.isFinite(workerTimings.carrierTracksMs) && workerTimings.carrierTracksMs >= 0);
  assert.ok(Number.isFinite(workerTimings.renderPcmMs) && workerTimings.renderPcmMs >= 0);
  assert.ok(workerTimings.tracks >= 1, 'support plan must yield at least one carrier track');

  const directBuf = await h.Emilia.renderCarrier({
    grid,
    durationSec,
    previewPitchRatio: pitchRatio,
    forceDirect: true,
  });
  const directTimings = h.Emilia.lastRenderTimings();
  assert.equal(directTimings.mode, 'direct');
  assert.ok(Number.isFinite(directTimings.carrierTracksMs) && directTimings.carrierTracksMs >= 0);
  assert.ok(Number.isFinite(directTimings.renderPcmMs) && directTimings.renderPcmMs >= 0);

  const expectedFrames = Math.ceil(durationSec * 16000);
  assert.equal(workerBuf.length, expectedFrames, 'loop length must match durationSec * sampleRate');
  assert.equal(directBuf.length, expectedFrames);
  assert.equal(workerBuf.numberOfChannels, 2);

  let maxDiff = 0, energy = 0;
  for (let ch = 0; ch < 2; ch++) {
    const a = workerBuf.getChannelData(ch);
    const b = directBuf.getChannelData(ch);
    for (let i = 0; i < expectedFrames; i++) {
      const d = Math.abs(a[i] - b[i]);
      if (d > maxDiff) maxDiff = d;
      energy += a[i] * a[i];
    }
  }
  const rms = Math.sqrt(energy / (2 * expectedFrames));
  assert.ok(rms > 0.005, 'rendered Emilia audio must be audible (rms=' + rms + ')');
  assert.equal(maxDiff, 0, 'worker stereo PCM must match direct path bit-for-bit');
  assert.ok(progressEvents.length > 0 && progressEvents.every(p => p >= 0 && p <= 1));

  // Verify pitch ratio actually shifts output compared to pitchRatio = 1.0
  const unpitchedBuf = await h.Emilia.renderCarrier({ grid, durationSec, previewPitchRatio: 1 });
  let pitchDiff = 0;
  const uL = unpitchedBuf.getChannelData(0), pL = workerBuf.getChannelData(0);
  for (let i = 0; i < expectedFrames; i++) pitchDiff = Math.max(pitchDiff, Math.abs(uL[i] - pL[i]));
  assert.ok(pitchDiff > 0.01, 'previewPitchRatio must alter rendered pitch');

  // Verify frozen snapshot isolation: mutating grid after start must not change output
  const mutableGrid = createDrawnGrid(48, 36, [{ y0: 20, y1: 16, amp: 0.85 }, { y0: 13, y1: 10, amp: 0.65 }]);
  const release = h.pauseNextWorker();
  const frozenPromise = h.Emilia.renderCarrier({ grid: mutableGrid, durationSec, previewPitchRatio: pitchRatio });
  mutableGrid.data.fill(0); // wipe caller grid while worker is still running!
  release();
  const frozenBuf = await frozenPromise;
  let frozenDiff = 0;
  for (let i = 0; i < expectedFrames; i++) {
    frozenDiff = Math.max(frozenDiff, Math.abs(frozenBuf.getChannelData(0)[i] - workerBuf.getChannelData(0)[i]));
  }
  assert.equal(frozenDiff, 0, 'mutating source grid mid-render must not corrupt frozen snapshot PCM');
});

test('Emilia worker handles melodic carrier parity and falls back cleanly when Worker boot fails', async () => {
  const h = createEmiliaHarness({ sampleRate: 16000, workerMode: 'vm' });
  const grid = createDrawnGrid(32, 32, []);
  grid.melodicCarrier = {
    version: 'melodic-carrier-v1',
    durationBeats: 2,
    notes: [{
      id: 'n1', startBeat: 0.1, durationBeats: 1.5,
      pitchHz: [220, 330], gainCurve: [0.7, 0.8],
      fadeInBeats: 0.05, fadeOutBeats: 0.1,
    }],
  };
  const wBuf = await h.Emilia.renderCarrier({ grid, durationSec: 0.18, previewPitchRatio: 1.25 });
  const dBuf = await h.Emilia.renderCarrier({ grid, durationSec: 0.18, previewPitchRatio: 1.25, forceDirect: true });
  let maxDiff = 0;
  for (let ch = 0; ch < 2; ch++) {
    const a = wBuf.getChannelData(ch), b = dBuf.getChannelData(ch);
    for (let i = 0; i < a.length; i++) maxDiff = Math.max(maxDiff, Math.abs(a[i] - b[i]));
  }
  assert.equal(maxDiff, 0, 'melodic carrier worker output must match direct output bit-for-bit');

  // Worker boot failure fallback
  const hFail = createEmiliaHarness({ sampleRate: 16000, workerMode: 'fail-boot' });
  const drawn = createDrawnGrid(48, 36, [{ y0: 20, y1: 18, amp: 0.8 }]);
  const fbBuf = await hFail.Emilia.renderCarrier({ grid: drawn, durationSec: 0.15, previewPitchRatio: 1 });
  assert.equal(fbBuf.length, Math.ceil(0.15 * 16000));
  assert.equal(hFail.Emilia.lastRenderTimings().mode, 'direct', 'boot failure must fall back cleanly to direct render');
});

test('__f447HearingJobs keeps job ownership, serves cache hits, and aborts in-flight Emilia worker immediately when a gesture resumes', async () => {
  const h = createEmiliaHarness({ sampleRate: 16000, workerMode: 'vm' });
  const auditionSrc = fs.readFileSync('src/forge_and_melodic/10_audition_and_persistence.js', 'utf8');

  // Extract the exact production __f447HearingJobs / __f333RenderHearing / __f333Stop slice into our VM sandbox.
  const startIdx = auditionSrc.indexOf('let __f333Epoch = 0;');
  const endIdx = auditionSrc.indexOf('// F3.56.5: one carrier pitch offset');
  assert.ok(startIdx >= 0 && endIdx > startIdx, 'audition ownership section must exist');
  const slice = auditionSrc.slice(startIdx, endIdx);

  const grids = {
    figA: createDrawnGrid(48, 36, [{ y0: 22, y1: 16, amp: 0.85 }]),
    figB: createDrawnGrid(48, 36, [{ y0: 12, y1: 26, amp: 0.85 }]),
  };
  let activeFigure = 'figA';

  vm.runInContext(`
    const Vt = { getSnapshot: () => ({}), stop: () => {} };
    const __F352Runtime = null;
    const __PureDieter = { cancel: () => {} };
    const __XenStampFigureAudition = { stopAll: () => {} };
    const __Fractalia = { snapshot: () => ({}), semanticKey: () => '' };
    const __ForgeVoices = { is: () => false, snapshot: () => ({}), semanticKey: () => '' };
    const __ForgePassageImplant = { is: () => false };
    const __f3565PitchSemis = () => 0;
    const Ti = v => JSON.stringify(v);
    const ER = snap => snap.id;
    const xK = () => null;
    const IB = req => ({
      durationSec: req.durationSec || 0.16,
      previewPitchRatio: req.previewPitchRatio || 1,
      previewGain: 1,
      auditionSelection: {},
      synthLab: {},
      harmonicXplore: {},
    });
    xt.stop = () => {};
    xt.invalidateBuffer = () => {};
  `, h.ctx);
  h.sandbox.TR = (snap) => grids[snap.id];
  vm.runInContext(slice, h.ctx, { filename: '10_audition_and_persistence.slice.js' });
  const hearingJobs = vm.runInContext('__f447HearingJobs', h.ctx);

  const makeReq = (id, onRenderProgress) => ({
    machineId: 'emilia-nodal-carrier',
    durationSec: 0.16,
    previewPitchRatio: 1,
    snapshot: { id, spectralWidth: 48, spectralHeight: 36, carrierDetune: 0, melodicCarrier: null },
    onRenderProgress,
  });

  // 1) Deduplication: two simultaneous listeners join ONE __f447HearingJobs entry & one worker
  const release1 = h.pauseNextWorker();
  const progA = [], progB = [];
  const p1 = h.sandbox.__f333RenderHearing(makeReq('figA', p => progA.push(p)));
  const p2 = h.sandbox.__f333RenderHearing(makeReq('figA', p => progB.push(p)));
  try {
    await new Promise(r => setTimeout(r, 15));
    assert.equal(hearingJobs.size, 1, 'concurrent requests must share one __f447HearingJobs entry');
    assert.equal(h.workerRecords.length, 1, 'concurrent requests must spawn only one Emilia worker');
  } finally {
    release1();
  }
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.strictEqual(r1.buffer, r2.buffer, 'joined consumers must receive the same AudioBuffer');
  assert.equal(r1.cacheHit, false);
  assert.equal(hearingJobs.size, 0, 'settled job must leave __f447HearingJobs');
  assert.equal(progA.at(-1), 1);
  assert.equal(progB.at(-1), 1);

  // 2) Cache hit: repeated render for identical figure uses __f333HearingCache with zero new workers
  const r3 = await h.sandbox.__f333RenderHearing(makeReq('figA'));
  assert.equal(r3.cacheHit, true, 'unchanged figure must hit __f333HearingCache');
  assert.strictEqual(r3.buffer, r1.buffer);
  assert.equal(h.workerRecords.length, 1, 'cache hit must not spawn a worker');

  // 3) Gesture resumption during render: __f333Stop() aborts in-flight worker immediately & lets new gesture render cleanly
  activeFigure = 'figB';
  const release2 = h.pauseNextWorker();
  const abortedRender = h.sandbox.__f333RenderHearing(makeReq(activeFigure));
  try {
    await new Promise(r => setTimeout(r, 15));
    assert.equal(hearingJobs.size, 1);
    assert.equal(h.workerRecords.length, 2);
    assert.equal(h.workerRecords[1].terminated, false, 'worker should still be running before gesture resumes');

    // Simulate user resuming a brush gesture while rendering (triggers __f333Stop)
    h.sandbox.__f333Stop();
    await assert.rejects(abortedRender, { name: 'AbortError' }, 'resuming gesture must abort in-flight Emilia render');
    assert.equal(h.workerRecords[1].terminated, true, 'abort must terminate in-flight worker immediately');
    assert.equal(hearingJobs.size, 0, 'aborted job must be cleaned from __f447HearingJobs');
  } finally {
    release2();
  }

  // After gesture finishes, a fresh render for figB succeeds cleanly and populates cache
  const fresh = await h.sandbox.__f333RenderHearing(makeReq('figB'));
  assert.equal(fresh.cacheHit, false);
  assert.equal(fresh.buffer.length, Math.ceil(0.16 * 16000));
  assert.equal(h.workerRecords.length, 3);
  const freshHit = await h.sandbox.__f333RenderHearing(makeReq('figB'));
  assert.equal(freshHit.cacheHit, true);
  assert.strictEqual(freshHit.buffer, fresh.buffer);
});
