const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadDspEngine() {
  const dspSrc = fs.readFileSync(path.resolve(__dirname, '../src/post-oct/015c-xen-wave-dsp-w01.js'), 'utf8');
  const blobStore = new Map();
  let nextUrlId = 0;

  class FakeBlob {
    constructor(parts) {
      this.text = parts.map((p) => String(p)).join('');
    }
  }

  class FakeWorker {
    constructor(url) {
      const code = blobStore.get(url);
      if (!code) throw new Error('Unknown worker URL: ' + url);
      this.onmessage = null;
      this.onerror = null;
      this._terminated = false;
      const workerSelf = {
        onmessage: null,
        postMessage: (data) => {
          if (this._terminated) return;
          if (typeof this.onmessage === 'function') this.onmessage({ data });
        },
      };
      this._self = workerSelf;
      const workerCtx = vm.createContext({
        self: workerSelf,
        Float32Array,
        Float64Array,
        Int32Array,
        Uint32Array,
        Uint8Array,
        ArrayBuffer,
        Math,
        Number,
        Object,
        Array,
        Map,
        Set,
        JSON,
        Error,
        RangeError,
        TypeError,
        isFinite,
        isNaN,
      });
      vm.runInContext(code, workerCtx, { filename: 'dsp-worker-blob.js' });
    }
    postMessage(data) {
      if (this._terminated) return;
      if (typeof this._self.onmessage === 'function') {
        this._self.onmessage({ data });
      }
    }
    terminate() {
      this._terminated = true;
    }
  }

  const sandbox = {
    window: null,
    globalThis: null,
    Float32Array,
    Float64Array,
    Int32Array,
    Uint32Array,
    Uint8Array,
    ArrayBuffer,
    Math,
    Number,
    Object,
    Array,
    Map,
    Set,
    JSON,
    Promise,
    Error,
    RangeError,
    TypeError,
    Blob: FakeBlob,
    Worker: FakeWorker,
    URL: {
      createObjectURL(blob) {
        const id = 'blob:test-' + (++nextUrlId);
        blobStore.set(id, blob.text);
        return id;
      },
      revokeObjectURL(id) {
        blobStore.delete(id);
      },
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInContext(dspSrc, vm.createContext(sandbox), { filename: '015c-xen-wave-dsp-w01.js' });
  return sandbox.__XenWaveDSPW01;
}

function rms(buf, start = 0, end = buf.length) {
  let sum = 0;
  const n = Math.max(1, end - start);
  for (let i = start; i < end; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / n);
}

function peakAbs(buf, start = 0, end = buf.length) {
  let m = 0;
  for (let i = start; i < end; i++) {
    const a = Math.abs(buf[i]);
    if (a > m) m = a;
  }
  return m;
}

function assertAllFinite(channels) {
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      assert.ok(Number.isFinite(ch[i]), `Non-finite sample at index ${i}: ${ch[i]}`);
    }
  }
}

test('Reverb 8-line modulated FDN: pre-delay, low-cut, stereo width, neutral bypass, and mono safety', async () => {
  const dsp = loadDspEngine();
  const sr = 48000;
  const frames = 24000;

  // 1. Neutral at wet = 0
  const dryL = new Float32Array(frames);
  const dryR = new Float32Array(frames);
  dryL[100] = 0.8;
  dryR[100] = 0.8;
  const neutralRes = await dsp.render({
    sampleRate: sr,
    channels: [dryL, dryR],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'rev0', type: 'reverb', enabled: true, params: { wet: 0, roomSize: 0.7 } }],
  });
  assert.equal(neutralRes.metrics.effects[0].neutral, true);
  assert.equal(neutralRes.channels[0][100], dryL[100]);

  // 2. Pre-delay delays wet onset cleanly
  const preRes = await dsp.render({
    sampleRate: sr,
    channels: [dryL, dryR],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'rev1', type: 'reverb', enabled: true, params: { roomSize: 0.65, preDelayMs: 50, damping: 0.3, lowCutHz: 80, modulation: 0.3, width: 1, wet: 1 } }],
  });
  assertAllFinite(preRes.channels);
  const preSamples = Math.round(0.05 * sr); // 2400 samples
  const earlyEnergy = rms(preRes.channels[0], 100, 100 + preSamples - 64);
  const lateEnergy = rms(preRes.channels[0], 100 + preSamples + 200, 100 + preSamples + 8000);
  assert.ok(earlyEnergy < 1e-6, `Expected silence during pre-delay, got RMS=${earlyEnergy}`);
  assert.ok(lateEnergy > 0.001, `Expected lush FDN tail after pre-delay, got RMS=${lateEnergy}`);

  // 3. Stereo width: width=0 collapses wet stereo difference to 0; width=1.2 yields wide stereo decorrelation
  const monoWidthRes = await dsp.render({
    sampleRate: sr,
    channels: [dryL, dryR],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'revW0', type: 'reverb', enabled: true, params: { roomSize: 0.7, preDelayMs: 0, damping: 0.3, lowCutHz: 60, modulation: 0.25, width: 0, wet: 1 } }],
  });
  const wideRes = await dsp.render({
    sampleRate: sr,
    channels: [dryL, dryR],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'revW1', type: 'reverb', enabled: true, params: { roomSize: 0.7, preDelayMs: 0, damping: 0.3, lowCutHz: 60, modulation: 0.25, width: 1.2, wet: 1 } }],
  });
  let diffMono = 0, diffWide = 0;
  for (let i = 0; i < frames; i++) {
    diffMono = Math.max(diffMono, Math.abs(monoWidthRes.channels[0][i] - monoWidthRes.channels[1][i]));
    diffWide += (wideRes.channels[0][i] - wideRes.channels[1][i]) ** 2;
  }
  diffWide = Math.sqrt(diffWide / frames);
  assert.ok(diffMono < 1e-6, `Expected width=0 wet reverb to be mono, got max |L-R|=${diffMono}`);
  assert.ok(diffWide > 0.001, `Expected width=1.2 wet reverb to have stereo decorrelation, got diff RMS=${diffWide}`);

  // 4. Input lowCutHz attenuates 60 Hz rumble in the reverb tail
  const bass = new Float32Array(frames);
  for (let i = 0; i < 6000; i++) bass[i] = 0.5 * Math.sin(2 * Math.PI * 60 * i / sr);
  const lowCutOff = await dsp.render({
    sampleRate: sr,
    channels: [bass, bass],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'revLC0', type: 'reverb', enabled: true, params: { roomSize: 0.7, preDelayMs: 0, damping: 0.3, lowCutHz: 20, modulation: 0.1, width: 1, wet: 1 } }],
  });
  const lowCutOn = await dsp.render({
    sampleRate: sr,
    channels: [bass, bass],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'revLC1', type: 'reverb', enabled: true, params: { roomSize: 0.7, preDelayMs: 0, damping: 0.3, lowCutHz: 400, modulation: 0.1, width: 1, wet: 1 } }],
  });
  const bassTailOff = rms(lowCutOff.channels[0], 6000, frames);
  const bassTailOn = rms(lowCutOn.channels[0], 6000, frames);
  assert.ok(bassTailOn < bassTailOff * 0.45, `Expected lowCutHz=400 to cut 60 Hz mud significantly (on=${bassTailOn}, off=${bassTailOff})`);

  // 5. Mono channel input + tailMode='extend'
  const monoOut = await dsp.render({
    sampleRate: sr,
    channels: [dryL],
    range: { start: 0, end: 4096 },
    tailMode: 'extend',
    nodes: [{ id: 'revMono', type: 'reverb', enabled: true, params: { roomSize: 0.4, preDelayMs: 10, wet: 0.5 } }],
  });
  assert.equal(monoOut.channels.length, 1);
  assert.ok(monoOut.frames > 4096, 'Expected reverb extend tail');
  assertAllFinite(monoOut.channels);
});

test('Delay Ping-Pong, Feedback Tone/Low-Cut, 4-voice cubic Chorus, and cubic Flanger', async () => {
  const dsp = loadDspEngine();
  const sr = 48000;
  const frames = 48000;

  // Ping-pong test: Left-only impulse at t=0, delayMs=100ms (4800 samples)
  const impL = new Float32Array(frames);
  const impR = new Float32Array(frames);
  impL[0] = 0.9;
  const pp = await dsp.render({
    sampleRate: sr,
    channels: [impL, impR],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'delPP', type: 'delay', enabled: true, params: { delayMs: 100, feedback: 0.6, pingPong: 1, toneHz: 18000, lowCutHz: 20, stereoSpread: 0, wet: 1 } }],
  });
  assertAllFinite(pp.channels);
  const d1 = Math.round(0.1 * sr);
  const d2 = d1 * 2;
  const d3 = d1 * 3;
  const tap1L = peakAbs(pp.channels[0], d1 - 12, d1 + 12);
  const tap1R = peakAbs(pp.channels[1], d1 - 12, d1 + 12);
  const tap2L = peakAbs(pp.channels[0], d2 - 12, d2 + 12);
  const tap2R = peakAbs(pp.channels[1], d2 - 12, d2 + 12);
  const tap3L = peakAbs(pp.channels[0], d3 - 12, d3 + 12);
  const tap3R = peakAbs(pp.channels[1], d3 - 12, d3 + 12);
  assert.ok(tap1L > 0.3 && tap1R < 0.02, `Expected 1st ping-pong tap on L (L=${tap1L}, R=${tap1R})`);
  assert.ok(tap2R > 0.15 && tap2L < 0.02, `Expected 2nd ping-pong tap to bounce to R (L=${tap2L}, R=${tap2R})`);
  assert.ok(tap3L > 0.08 && tap3R < 0.02, `Expected 3rd ping-pong tap to bounce back to L (L=${tap3L}, R=${tap3R})`);

  // Feedback toneHz darkens high-frequency burst
  const hiBurst = new Float32Array(frames);
  for (let i = 0; i < 1200; i++) hiBurst[i] = 0.6 * Math.sin(2 * Math.PI * 7000 * i / sr);
  const brightDel = await dsp.render({
    sampleRate: sr,
    channels: [hiBurst, hiBurst],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'delB', type: 'delay', enabled: true, params: { delayMs: 80, feedback: 0.65, pingPong: 0, toneHz: 18000, lowCutHz: 20, wet: 1 } }],
  });
  const darkDel = await dsp.render({
    sampleRate: sr,
    channels: [hiBurst, hiBurst],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'delD', type: 'delay', enabled: true, params: { delayMs: 80, feedback: 0.65, pingPong: 0, toneHz: 1000, lowCutHz: 20, wet: 1 } }],
  });
  const brightTail = rms(brightDel.channels[0], 6000, 24000);
  const darkTail = rms(darkDel.channels[0], 6000, 24000);
  assert.ok(darkTail < brightTail * 0.4, `Expected toneHz=1000 to darken 7 kHz repeats (dark=${darkTail}, bright=${brightTail})`);

  // Chorus (4-voice cubic) & Flanger (cubic + HPF)
  const tone = new Float32Array(12000);
  for (let i = 0; i < tone.length; i++) tone[i] = 0.4 * Math.sin(2 * Math.PI * 440 * i / sr);
  const chorusRes = await dsp.render({
    sampleRate: sr,
    channels: [tone, tone],
    range: { start: 0, end: tone.length },
    tailMode: 'truncate',
    nodes: [{ id: 'ch1', type: 'chorus', enabled: true, params: { rateHz: 1.2, depthMs: 4, delayMs: 14, feedback: 0.25, wet: 0.6 } }],
  });
  assertAllFinite(chorusRes.channels);
  let stereoDiff = 0;
  for (let i = 1000; i < tone.length; i++) stereoDiff += Math.abs(chorusRes.channels[0][i] - chorusRes.channels[1][i]);
  assert.ok(stereoDiff / tone.length > 0.01, 'Expected 4-voice quadrature chorus to create rich stereo movement');

  const flangerRes = await dsp.render({
    sampleRate: sr,
    channels: [tone, tone],
    range: { start: 0, end: tone.length },
    tailMode: 'truncate',
    nodes: [{ id: 'fl1', type: 'flanger', enabled: true, params: { rateHz: 0.8, depthMs: 2.5, delayMs: 3, feedback: 0.7, wet: 0.5 } }],
  });
  assertAllFinite(flangerRes.channels);
  assert.ok(peakAbs(flangerRes.channels[0]) < 2.5, 'Expected flanger feedback to remain bounded');
});

test('Lookahead Limiter: 4x True-Peak catches inter-sample peaks and smooth lookahead ramp prevents step clicks', async () => {
  const dsp = loadDspEngine();
  const sr = 48000;
  const frames = 8192;

  // Inter-sample peak test: cosine at fs/4 sampled at 45°, 135°, 225°, 315° -> sample peak = 0.92, true inter-sample peak = 0.92 * sqrt(2) ≈ 1.30
  const isp = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    isp[i] = 1.30 * Math.cos(Math.PI * 0.5 * i + Math.PI * 0.25);
  }
  const rawSamplePeak = peakAbs(isp);
  assert.ok(rawSamplePeak < 0.95 && rawSamplePeak > 0.90, `Sanity: sample peak should be ~0.92, got ${rawSamplePeak}`);

  const samplePeakLim = await dsp.render({
    sampleRate: sr,
    channels: [isp, isp],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'limSP', type: 'limiter', enabled: true, params: { ceilingDb: -0.2, lookaheadMs: 5, releaseMs: 80, truePeak: 0 } }],
  });
  const truePeakLim = await dsp.render({
    sampleRate: sr,
    channels: [isp, isp],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'limTP', type: 'limiter', enabled: true, params: { ceilingDb: -0.2, lookaheadMs: 5, releaseMs: 80, truePeak: 1 } }],
  });
  assertAllFinite(samplePeakLim.channels);
  assertAllFinite(truePeakLim.channels);
  const spRms = rms(samplePeakLim.channels[0], 1000, frames - 500);
  const tpRms = rms(truePeakLim.channels[0], 1000, frames - 500);
  assert.ok(tpRms < spRms * 0.88, `Expected 4x True-Peak limiter to attenuate inter-sample peaks (tpRms=${tpRms}, spRms=${spRms})`);

  // Hard transient peak capping + smooth lookahead ramp (no overshoot past ceilingDb)
  const stepSig = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    // Low steady DC/sine before i=2000, sudden 4x loud burst at i=2000
    stepSig[i] = i < 2000 ? 0.2 : 2.0 * Math.sin(2 * Math.PI * 1000 * i / sr);
  }
  const ceilingDb = -1.0;
  const ceilingLin = Math.pow(10, ceilingDb / 20);
  const smoothLim = await dsp.render({
    sampleRate: sr,
    channels: [stepSig, stepSig],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'limS', type: 'limiter', enabled: true, params: { ceilingDb, lookaheadMs: 5, releaseMs: 100, truePeak: 0 } }],
  });
  assertAllFinite(smoothLim.channels);
  const outPeak = peakAbs(smoothLim.channels[0]);
  assert.ok(outPeak <= ceilingLin + 1e-4, `Expected limiter peak <= ${ceilingLin}, got ${outPeak}`);
  // Check that lookahead smoothly began ramping down BEFORE i=2000 (not jumping instantaneously at i=2000)
  const beforeRamp = smoothLim.channels[0][1500];
  const midRamp = smoothLim.channels[0][1950];
  assert.ok(midRamp < beforeRamp * 0.92 && midRamp > beforeRamp * 0.2, `Expected smooth pre-transient lookahead ramp (before=${beforeRamp}, mid=${midRamp})`);
});

test('Compressor: sidechain HPF, Peak vs RMS detector blend, and parallel dry/wet mix', async () => {
  const dsp = loadDspEngine();
  const sr = 48000;
  const frames = 24000;

  // 1. Neutral at wet = 0
  const tone = new Float32Array(frames);
  for (let i = 0; i < frames; i++) tone[i] = 0.7 * Math.sin(2 * Math.PI * 500 * i / sr);
  const bypassComp = await dsp.render({
    sampleRate: sr,
    channels: [tone, tone],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'c0', type: 'compressor', enabled: true, params: { thresholdDb: -24, ratio: 8, wet: 0 } }],
  });
  assert.equal(bypassComp.metrics.effects[0].neutral, true);

  // 2. Parallel dry/wet mix (wet=0.5 sits strictly between wet=1 and dry)
  const fullComp = await dsp.render({
    sampleRate: sr,
    channels: [tone, tone],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'cFull', type: 'compressor', enabled: true, params: { thresholdDb: -24, ratio: 8, attackMs: 5, releaseMs: 80, makeupDb: 0, sidechainHpHz: 20, rmsBlend: 0, wet: 1 } }],
  });
  const halfComp = await dsp.render({
    sampleRate: sr,
    channels: [tone, tone],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'cHalf', type: 'compressor', enabled: true, params: { thresholdDb: -24, ratio: 8, attackMs: 5, releaseMs: 80, makeupDb: 0, sidechainHpHz: 20, rmsBlend: 0, wet: 0.5 } }],
  });
  const dryRms = rms(tone, 4000, frames);
  const fullRms = rms(fullComp.channels[0], 4000, frames);
  const halfRms = rms(halfComp.channels[0], 4000, frames);
  assert.ok(fullRms < halfRms && halfRms < dryRms, `Expected parallel mix RMS between full and dry (full=${fullRms}, half=${halfRms}, dry=${dryRms})`);

  // 3. Sidechain HPF prevents 60 Hz sub-bass from triggering heavy gain reduction
  const subBass = new Float32Array(frames);
  for (let i = 0; i < frames; i++) subBass[i] = 0.7 * Math.sin(2 * Math.PI * 60 * i / sr);
  const scOff = await dsp.render({
    sampleRate: sr,
    channels: [subBass, subBass],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'cSC0', type: 'compressor', enabled: true, params: { thresholdDb: -24, ratio: 8, attackMs: 5, releaseMs: 100, makeupDb: 0, sidechainHpHz: 20, rmsBlend: 0.5, wet: 1 } }],
  });
  const scHigh = await dsp.render({
    sampleRate: sr,
    channels: [subBass, subBass],
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'cSC1', type: 'compressor', enabled: true, params: { thresholdDb: -24, ratio: 8, attackMs: 5, releaseMs: 100, makeupDb: 0, sidechainHpHz: 300, rmsBlend: 0.5, wet: 1 } }],
  });
  const scOffRms = rms(scOff.channels[0], 6000, frames);
  const scHighRms = rms(scHigh.channels[0], 6000, frames);
  assert.ok(scHighRms > scOffRms * 1.4, `Expected sidechainHpHz=300 to avoid compressing 60 Hz sub-bass (scHigh=${scHighRms}, scOff=${scOffRms})`);

  // 4. Peak vs RMS detector blend on a brief 2 ms transient burst
  const spike = new Float32Array(8000);
  for (let i = 0; i < spike.length; i++) spike[i] = 0.05 * Math.sin(2 * Math.PI * 400 * i / sr);
  for (let i = 2000; i < 2096; i++) spike[i] = 0.95; // 2 ms burst
  const peakMode = await dsp.render({
    sampleRate: sr,
    channels: [spike, spike],
    range: { start: 0, end: spike.length },
    tailMode: 'truncate',
    nodes: [{ id: 'cPk', type: 'compressor', enabled: true, params: { thresholdDb: -20, ratio: 10, attackMs: 0.2, releaseMs: 100, makeupDb: 0, sidechainHpHz: 20, rmsBlend: 0, wet: 1 } }],
  });
  const rmsMode = await dsp.render({
    sampleRate: sr,
    channels: [spike, spike],
    range: { start: 0, end: spike.length },
    tailMode: 'truncate',
    nodes: [{ id: 'cRms', type: 'compressor', enabled: true, params: { thresholdDb: -20, ratio: 10, attackMs: 0.2, releaseMs: 100, makeupDb: 0, sidechainHpHz: 20, rmsBlend: 1, wet: 1 } }],
  });
  const peakPost = rms(peakMode.channels[0], 2024, 2096);
  const rmsPost = rms(rmsMode.channels[0], 2024, 2096);
  assert.ok(rmsPost > peakPost * 1.15, `Expected RMS detector to react more gently to 2 ms transient than Peak detector (rms=${rmsPost}, peak=${peakPost})`);
});

test('Offline Effect Chain UI renders tactile synced sliders, log scaling, double-click reset, and automation lane focus', () => {
  const dsp = loadDspEngine();
  const uiSrc = fs.readFileSync(path.resolve(__dirname, '../src/post-oct/015d-xen-wave-ui-w01.js'), 'utf8');

  class MiniEl {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.attributes = new Map();
      this.dataset = {};
      this.children = [];
      this.parentElement = null;
      this.className = '';
      this.listeners = new Map();
      this.styleProps = new Map();
      this.style = {
        setProperty: (k, v) => this.styleProps.set(k, String(v)),
        getPropertyValue: (k) => this.styleProps.get(k) || '',
      };
      this.value = '';
      this.checked = false;
      this.hidden = false;
      this.disabled = false;
      this._text = '';
      this.classList = {
        _s: new Set(),
        add(...cs) { cs.forEach((c) => this._s.add(c)); },
        remove(...cs) { cs.forEach((c) => this._s.delete(c)); },
        contains(c) { return this._s.has(c); },
        toggle(c, f) { const on = f === undefined ? !this._s.has(c) : !!f; if (on) this._s.add(c); else this._s.delete(c); return on; },
      };
    }
    closest() { return null; }
    matches() { return false; }
    remove() {}
    set textContent(v) { this._text = String(v ?? ''); }
    get textContent() { return this._text || this.children.map((c) => c.textContent).join(''); }
    get options() { return this.children.filter((c) => c.tagName === 'OPTION'); }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'class') this.className = String(v);
      if (k === 'value') this.value = String(v);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    }
    getAttribute(k) { return k === 'class' ? this.className : (this.attributes.get(k) ?? null); }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { this._text += n; continue; }
        n.parentElement = this;
        this.children.push(n);
      }
    }
    replaceChildren(...nodes) { this.children = []; this._text = ''; this.append(...nodes); }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    dispatch(type, ev = {}) {
      const e = { type, target: this, preventDefault() {}, stopPropagation() {}, ...ev };
      const prop = this['on' + type];
      if (typeof prop === 'function') prop.call(this, e);
      for (const fn of (this.listeners.get(type) || []).slice()) fn.call(this, e);
    }
    _all() {
      const out = [];
      const walk = (n) => { for (const c of n.children) { out.push(c); walk(c); } };
      walk(this);
      return out;
    }
    querySelectorAll(sel) {
      return this._all().filter((el) => {
        if (sel.startsWith('[data-xwe-param-row]')) return el.attributes.has('data-xwe-param-row');
        const m = sel.match(/^\[([^=\]]+)="([^"]+)"\]$/);
        if (m) return el.getAttribute(m[1]) === m[2];
        if (sel.startsWith('.')) return el.className.split(/\s+/).includes(sel.slice(1));
        return false;
      });
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  const fakeDoc = {
    body: new MiniEl('body'),
    head: new MiniEl('head'),
    documentElement: new MiniEl('html'),
    createElement: (tag) => new MiniEl(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const win = {
    document: fakeDoc,
    window: null,
    globalThis: null,
    __XenWaveDSPW01: dsp,
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    cancelAnimationFrame: clearTimeout,
    Float32Array,
    Math,
    Number,
    Object,
    Array,
    Map,
    Set,
    JSON,
    Intl,
    console,
    navigator: { userAgent: 'node-test' },
    localStorage: { getItem: () => null, setItem: () => {} },
    WeakMap,
    DOMException: Error,
    CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    performance: { now: () => 100 },
    innerWidth: 1280,
    innerHeight: 800,
    __XenWaveCoreW01: {
      create(src) {
        const chs = [src.sourceAsset.leftSamples, src.sourceAsset.rightSamples];
        return {
          id: 'doc-1',
          revision: 1,
          sampleRate: src.sourceAsset.sampleRate,
          frames: chs[0].length,
          channels: chs,
          original: { channels: chs, sampleRate: src.sourceAsset.sampleRate },
          selection: { start: 0, end: chs[0].length },
          viewport: { start: 0, end: chs[0].length },
          history: { past: [], future: [], bytes: 0, maxBytes: 1e8 },
        };
      },
      setSelection(doc, start, end) { return { ...doc, selection: { start, end } }; },
      setViewport(doc, start, end) { return { ...doc, viewport: { start, end } }; },
    },
  };
  win.window = win;
  win.globalThis = win;
  vm.runInContext(uiSrc, vm.createContext(win), { filename: '015d-xen-wave-ui-w01.js' });

  const detailCanvas = new MiniEl('canvas');
  detailCanvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 120, right: 600, bottom: 120 });
  const overviewCanvas = new MiniEl('canvas');
  overviewCanvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 40, right: 600, bottom: 40 });
  const container = new MiniEl('div');
  container.append(overviewCanvas, detailCanvas);
  fakeDoc.body.append(container);

  const buf = new Float32Array(48000);
  const source = { sourceAsset: { sampleRate: 48000, leftSamples: buf, rightSamples: buf, channelCount: 2 } };
  const selection = { detailViewport: { startSec: 0, durationSec: 1 }, fineLoopRange: { startSec: 0, durationSec: 1 } };
  win.__XenWaveUIW01.attach({
    source,
    selection,
    detailCanvas,
    overviewCanvas,
    onCommit() {},
    onViewChange() {},
  });
  const mockEd = win.__XenWaveUIW01.getEditor(detailCanvas);
  assert.ok(mockEd, 'Expected attached WaveEditor instance');
  mockEd.doc = win.__XenWaveCoreW01.create(source);
  mockEd.parametersElement = new MiniEl('div');
  mockEd.laneSelect = new MiniEl('select');
  mockEd.laneSelect.onchange = () => {
    mockEd.activeParam = mockEd.laneSelect.value;
    mockEd.syncParamLaneHighlights();
  };
  mockEd.laneHead = new MiniEl('div');
  mockEd.curveHint = new MiniEl('div');
  mockEd.invalidateCount = 0;
  mockEd.invalidate = () => { mockEd.invalidateCount++; };
  mockEd.requestMorphRefresh = () => {};

  // Mount a Delay node (has both linear and log-scaled params)
  const delayNode = {
    id: 'n-del',
    type: 'delay',
    enabled: true,
    channels: 'all',
    targetRange: { start: 0, end: 48000 },
    params: { delayMs: 280, feedback: 0.42, pingPong: 0, toneHz: 6500, lowCutHz: 90, stereoSpread: 0, wet: 0.3 },
    automation: {},
  };
  mockEd.nodes = [delayNode];
  mockEd.activeNode = delayNode.id;
  mockEd.activeParam = 'delayMs';
  mockEd.currentNode = () => delayNode;

  mockEd.drawParameters();

  // Verify every numeric parameter renders a slider + numeric input, and toneHz uses log scaling
  const toneSlider = mockEd.parametersElement.querySelector('[data-xwe-param-slider="toneHz"]');
  const toneNum = mockEd.parametersElement.querySelector('[data-xwe-param="toneHz"]');
  assert.ok(toneSlider, 'Expected range slider for toneHz');
  assert.ok(toneNum, 'Expected numeric input for toneHz');

  // Move toneHz slider to midpoint (500/1000) -> geometric mean of [500, 20000] ≈ 3162 Hz (not linear 10250 Hz!)
  toneSlider.value = '500';
  toneSlider.dispatch('input');
  assert.ok(delayNode.params.toneHz > 3050 && delayNode.params.toneHz < 3250, `Expected log-midpoint ~3162 Hz, got ${delayNode.params.toneHz}`);
  assert.equal(Number(toneNum.value), delayNode.params.toneHz);
  assert.ok(toneSlider.style.getPropertyValue('--xwe-pct').startsWith('50'), 'Expected --xwe-pct synced near 50%');

  // Double-click resets to registry default (12000 Hz)
  const expectedDefaultTone = dsp.registry.delay.params.toneHz.default;
  toneSlider.dispatch('dblclick');
  assert.equal(delayNode.params.toneHz, expectedDefaultTone);
  assert.equal(Number(toneNum.value), expectedDefaultTone);

  // Clicking parameter label focuses automation lane and updates data-lane-active
  const toneRow = mockEd.parametersElement.querySelector('[data-xwe-param-row="toneHz"]');
  const delayRow = mockEd.parametersElement.querySelector('[data-xwe-param-row="delayMs"]');
  assert.equal(delayRow.dataset.laneActive, 'true');
  assert.equal(toneRow.dataset.laneActive, 'false');
  const toneLabelBtn = toneRow.querySelector('.xwe-param-label');
  toneLabelBtn.dispatch('click');
  assert.equal(mockEd.activeParam, 'toneHz');
  assert.equal(mockEd.laneSelect.value, 'toneHz');
  assert.equal(toneRow.dataset.laneActive, 'true');
  assert.equal(delayRow.dataset.laneActive, 'false');

  // Switching laneSelect dropdown also syncs data-lane-active highlights
  mockEd.laneSelect.value = 'delayMs';
  mockEd.laneSelect.dispatch('change');
  assert.equal(delayRow.dataset.laneActive, 'true');
  assert.equal(toneRow.dataset.laneActive, 'false');

  // Verify Limiter renders <select> for truePeak alongside sliders for numeric params
  const limNode = {
    id: 'n-lim',
    type: 'limiter',
    enabled: true,
    channels: 'all',
    targetRange: { start: 0, end: 48000 },
    params: { ceilingDb: -1, lookaheadMs: 5, releaseMs: 120, truePeak: 1 },
    automation: {},
  };
  mockEd.nodes = [limNode];
  mockEd.activeNode = limNode.id;
  mockEd.activeParam = 'ceilingDb';
  mockEd.currentNode = () => limNode;
  mockEd.drawParameters();
  const tpSelect = mockEd.parametersElement.querySelector('[data-xwe-param="truePeak"]');
  assert.equal(tpSelect.tagName, 'SELECT');
  assert.equal(tpSelect.options.length, 2);
  assert.equal(tpSelect.value, '1');
});
