'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function walkJs(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'vendor' || ent.name === 'node_modules' || ent.name === 'dist') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkJs(full, out);
    else if (ent.isFile() && ent.name.endsWith('.js')) out.push(full);
  }
  return out;
}

function loadRuntimeHygiene(extra = {}) {
  const code = read('src/startup/02_runtime_hygiene.js');
  const sandbox = {
    console,
    Math,
    Number,
    Date,
    Object,
    Array,
    Float32Array,
    WeakMap,
    Set,
    Promise,
    Error,
    DOMException,
    setTimeout,
    clearTimeout,
    performance: { now: () => 1000 },
    ...extra,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'src/startup/02_runtime_hygiene.js' });
  return sandbox;
}

test('XRAY-01: Zero window.alert() or window.open() calls remain anywhere in src/', () => {
  const files = walkJs(path.join(ROOT, 'src'));
  const offenders = [];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    if (/\bwindow\.(alert|open)\s*\(/.test(text)) {
      offenders.push(path.relative(ROOT, file));
    }
  }
  assert.deepEqual(offenders, [], `Found forbidden window.alert/window.open in: ${offenders.join(', ')}`);
});

test('XRAY-02: __XenNotice renders a non-blocking dismissible alert banner and cleans up on Escape', () => {
  const listeners = new Map();
  let appended = null;
  let removed = false;
  function makeEl(tag) {
    return {
      tagName: tag.toUpperCase(),
      attrs: {},
      dataset: {},
      style: {},
      children: [],
      textContent: '',
      listeners: {},
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
      append(...nodes) { this.children.push(...nodes); },
      remove() { removed = true; },
    };
  }
  const document = {
    body: { appendChild(el) { appended = el; } },
    createElement: makeEl,
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type, fn) { if (listeners.get(type) === fn) listeners.delete(type); },
  };
  const sb = loadRuntimeHygiene({ document, setTimeout: () => 42, clearTimeout: () => {} });
  assert.equal(typeof sb.__XenNotice?.show, 'function');
  assert.equal(sb.__XenNotice.show('Engine starting up', { title: 'Runtime Diagnostics', timeoutMs: 0 }), true);
  assert.ok(appended, 'Notice banner should be appended to document.body');
  assert.equal(appended.attrs.role, 'alert');
  assert.equal(appended.dataset.xenNotice, 'true');
  assert.equal(appended._title.textContent, 'Runtime Diagnostics');
  assert.equal(appended._msg.textContent, 'Engine starting up');
  assert.ok(listeners.has('keydown'), 'Escape listener should be registered');

  // Escape dismisses and unregisters listener cleanly
  listeners.get('keydown')({ key: 'Escape' });
  assert.equal(removed, true);
  assert.equal(listeners.has('keydown'), false);
});

test('XRAY-03: Melodic sample previews i7e & l7e close AudioContext on missing buffer or decode error and route through __XenAudioSafety', async () => {
  const src = read('src/rooms/03b_canonical_preview_audition_and_export.js');
  const extractFn = (source, sig) => {
    const start = source.indexOf(sig);
    if (start < 0) return null;
    let depth = 0;
    for (let i = source.indexOf('{', start); i < source.length; i++) {
      if (source[i] === '{') depth++;
      else if (source[i] === '}') {
        depth--;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    return null;
  };
  const i7eLine = extractFn(src, 'async function i7e(');
  const l7eLine = extractFn(src, 'async function l7e(');
  assert.ok(i7eLine, 'i7e must exist');
  assert.ok(l7eLine, 'l7e must exist');

  let closedCount = 0;
  let safeDestCalls = 0;
  let lastConnectedTarget = null;
  const safeDestToken = { __isSafeDest: true };

  class FakeAudioContext {
    constructor() {
      this.currentTime = 1.0;
      this.destination = { __isRawDest: true };
    }
    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        playbackRate: { setValueAtTime() {} },
        connect() {},
        start() {},
        stop() {},
      };
    }
    createBiquadFilter() {
      return { type: '', frequency: { setValueAtTime() {} }, connect() {} };
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect(target) { lastConnectedTarget = target; },
      };
    }
    close() {
      closedCount++;
      return Promise.resolve();
    }
  }

  let pgBehavior = async () => null;
  const statuses = [];
  const timers = [];
  const sandbox = {
    console: { warn() {} },
    Math,
    Number,
    window: {
      AudioContext: FakeAudioContext,
      setTimeout(fn) { timers.push(fn); return timers.length; },
    },
    pg: (...args) => pgBehavior(...args),
    vg: () => ({ playbackRate: 1, shouldLoop: false, targetDurationSec: 0.4 }),
    __XenAudioSafety: {
      getSafeDestination() {
        safeDestCalls++;
        return safeDestToken;
      },
    },
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(`${i7eLine}\n${l7eLine}`, sandbox);

  // 1) Missing buffer -> must close AudioContext immediately (no leak!)
  await sandbox.i7e({ sampleId: 's1', melodicSampleEntries: [], setStatus: (m) => statuses.push(m) });
  await sandbox.l7e({ sampleId: 's1', melodicSampleEntries: [], playbackDurationSec: 0.2, setStatus: (m) => statuses.push(m) });
  assert.equal(closedCount, 2, 'Both i7e and l7e must close AudioContext when pg() returns null');

  // 2) Thrown error -> must close AudioContext (exactly once per call)
  pgBehavior = async () => { throw new Error('decode boom'); };
  await sandbox.i7e({ sampleId: 's2', melodicSampleEntries: [], setStatus: (m) => statuses.push(m) });
  await sandbox.l7e({ sampleId: 's2', melodicSampleEntries: [], playbackDurationSec: 0.2, setStatus: (m) => statuses.push(m) });
  assert.equal(closedCount, 4, 'Both i7e and l7e must close AudioContext on decode failure');

  // 3) Valid buffer -> must connect to __XenAudioSafety.getSafeDestination, not raw destination
  pgBehavior = async () => ({ buffer: { duration: 0.5 }, baseHz: 220 });
  lastConnectedTarget = null;
  await sandbox.i7e({ sampleId: 's3', melodicSampleEntries: [], setStatus: (m) => statuses.push(m) });
  assert.equal(lastConnectedTarget, safeDestToken, 'i7e must connect through __XenAudioSafety.getSafeDestination');
  lastConnectedTarget = null;
  await sandbox.l7e({ sampleId: 's3', melodicSampleEntries: [], playbackDurationSec: 0.2, setStatus: (m) => statuses.push(m) });
  assert.equal(lastConnectedTarget, safeDestToken, 'l7e must connect through __XenAudioSafety.getSafeDestination');
  assert.ok(safeDestCalls >= 2);
});

test('XRAY-04: PsyLab Metronome cancels stale beat timers via runId, aligns beat flashes to audibleNow, and routes through __XenAudioSafety', async () => {
  const src = require('./helpers/load_section.cjs').readPsyLabRoom();
  const startIdx = src.indexOf('class Metronome{');
  const endIdx = src.indexOf('\nconst CSS=`', startIdx);
  assert.ok(startIdx > 0 && endIdx > startIdx, 'Metronome class block should be locatable');
  const classCode = src.slice(startIdx, endIdx);

  const safeDest = { __safe: true };
  const connectedDests = [];
  const scheduledTimers = [];
  const fakeCtx = {
    currentTime: 10.0,
    outputLatency: 0.06,
    destination: { __raw: true },
    createGain() {
      return {
        gain: { value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect(dest) { connectedDests.push(dest); },
        disconnect() {},
      };
    },
    createOscillator() {
      return {
        type: '',
        frequency: { value: 0 },
        connect() {},
        start() {},
        stop() {},
        onended: null,
      };
    },
  };

  const sandbox = {
    Math,
    Error,
    setTimeout(fn, ms) {
      const entry = { fn, ms, cleared: false };
      scheduledTimers.push(entry);
      return entry;
    },
    clearTimeout(handle) {
      if (handle && typeof handle === 'object') handle.cleared = true;
    },
    __xenMultitrackBridge: { current: { ensureAudioReady: async () => fakeCtx } },
    __XenAudioSafety: { getSafeDestination: () => safeDest },
    __XenVisualClock: { audibleNow: (c) => c.currentTime - c.outputLatency },
  };
  sandbox.globalThis = sandbox;
  const math = require('../tools/ts_module.cjs').compileOne(path.join(__dirname, '../src/ts/psylab/psylabPatchAndParamMath.ts'));
  vm.runInNewContext(`${math}\nconst PM=__XenTs_psylabPatchAndParamMath;\n${classCode}\nthis.Metronome = Metronome;`, sandbox);

  const m = new sandbox.Metronome();
  // Safe to stop before start (ctx === null)
  assert.doesNotThrow(() => m.stop());

  const beats = [];
  m.onBeat = (hi) => beats.push(hi);
  await m.start();
  assert.ok(connectedDests.includes(safeDest), 'Metronome must connect to __XenAudioSafety.getSafeDestination');
  assert.ok(!connectedDests.includes(fakeCtx.destination), 'Metronome must not connect directly to raw ctx.destination');

  // Beat timer delay should account for 60ms outputLatency: (10.08 - (10.0 - 0.06)) * 1000 = 140ms (not 80ms!)
  const beatTimer = scheduledTimers.find((t) => t.ms >= 130 && t.ms <= 150);
  assert.ok(beatTimer, `Expected speaker-aligned beat flash delay ~140ms, saw delays: ${scheduledTimers.map((t) => t.ms).join(', ')}`);

  // Stop BEFORE the beat timer fires -> flushing all pending timers must produce ZERO stale beats!
  m.stop();
  for (const t of scheduledTimers) {
    if (!t.cleared) t.fn();
  }
  assert.equal(beats.length, 0, 'No stale onBeat callbacks may fire after Metronome.stop()');
});

test('XRAY-05: Quickrack __xenRackCreatePreviewTransport prevents AudioContext leak when dispose() races start() and uses safe destination + VSync clock', async () => {
  const src = read('src/mix/03_quick_menu__after_eq-core__after_eq-ui.js');
  const startIdx = src.indexOf('function __xenRackCreatePreviewTransport(');
  const endIdx = src.indexOf('/* XLRBE1 AUDIO PREVIEW END */', startIdx);
  assert.ok(startIdx > 0 && endIdx > startIdx, '__xenRackCreatePreviewTransport block should be locatable');
  const fnCode = src.slice(startIdx, endIdx);

  let created = [];
  let releaseResume = null;
  const safeDest = { __safe: true };

  class RacingAudioContext {
    constructor() {
      this.currentTime = 5.0;
      this.destination = { __raw: true };
      this.closed = false;
      this.connectedDests = [];
      created.push(this);
    }
    resume() {
      if (releaseResume === 'PENDING') {
        return new Promise((res) => { releaseResume = res; });
      }
      return Promise.resolve();
    }
    createGain() {
      const self = this;
      return {
        gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} },
        connect(dest) { self.connectedDests.push(dest); },
        disconnect() {},
      };
    }
    createBuffer(ch, len, sr) {
      return {
        duration: len / sr,
        copyToChannel() {},
        getChannelData: () => new Float32Array(len),
      };
    }
    createBufferSource() {
      return { buffer: null, loop: false, connect() {}, start() {}, stop() {}, disconnect() {}, onended: null };
    }
    close() {
      this.closed = true;
      return Promise.resolve();
    }
  }

  const sandbox = {
    Math,
    Error,
    Promise,
    Float32Array,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    window: { AudioContext: RacingAudioContext },
    __XenAudioSafety: { getSafeDestination: () => safeDest },
    __XenVisualClock: { smoothTime: () => 4.94 },
    __xenRackPhaseHandoff: () => ({ at: 5.5, barSec: 2, offset: 0 }),
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fnCode, sandbox);

  const draft = { pcm: { left: new Float32Array(128), right: new Float32Array(128), rate: 48000 } };

  // Case 1: dispose() races during await localCtx.resume() -> orphaned context MUST be closed!
  releaseResume = 'PENDING';
  const p1 = sandbox.__xenRackCreatePreviewTransport();
  const startPromise = p1.start(draft, { bpm: 120, beatsPerBar: 4 });
  p1.dispose();
  assert.equal(typeof releaseResume, 'function');
  releaseResume();
  await startPromise;
  assert.equal(created.length, 1);
  assert.equal(created[0].closed, true, 'Orphaned AudioContext must be closed when dispose() fires mid-resume()');
  assert.equal(p1.running(), false);

  // Case 2: normal start -> safe destination + VSync speaker-aligned clock()
  created = [];
  releaseResume = null;
  const p2 = sandbox.__xenRackCreatePreviewTransport();
  await p2.start(draft, { bpm: 120, beatsPerBar: 4 });
  assert.ok(created[0].connectedDests.includes(safeDest), '__xenRackCreatePreviewTransport output must connect through __XenAudioSafety.getSafeDestination');
  assert.ok(!created[0].connectedDests.includes(created[0].destination), '__xenRackCreatePreviewTransport must not bypass __XenAudioSafety');
  assert.equal(p2.clock().currentTime, 4.94, '__xenRackCreatePreviewTransport.clock() must use __XenVisualClock.smoothTime');
  await p2.dispose();
});

test('XRAY-06: All audited preview/audition destinations route through __XenAudioSafety.getSafeDestination and r9e/o9e use __XenVisualClock', () => {
  const safeFiles = [
    'src/rooms/03b_canonical_preview_audition_and_export.js',
    'src/post-oct/034-xen-room-psylab.js',
    'src/mix/03_quick_menu__after_eq-core__after_eq-ui.js',
    'src/forge/editor/09_workflow_controls.js',
    'src/forge/emilia/01_nodal_carrier.js',
    'src/forge/stamps/02_atlas_audition.js',
    'src/handoff/00_chat_feature_addons.js',
    'src/mix/03_session_auditions.js',
    'src/post-oct/035-xen-room-xenpolar.js',
    'src/rhythm/02_bass_and_rack.js',
    'src/rooms/04_lab_dual_donor_workbench.js',
  ];
  for (const rel of safeFiles) {
    const text = read(rel);
    assert.match(text, /__XenAudioSafety\?\.getSafeDestination/, `${rel} must route output through __XenAudioSafety.getSafeDestination`);
  }

  const melodicSrc = read('src/rooms/03b_canonical_preview_audition_and_export.js');
  const extractFn = (source, sig) => {
    const start = source.indexOf(sig);
    if (start < 0) return '';
    let depth = 0;
    for (let i = source.indexOf('{', start); i < source.length; i++) {
      if (source[i] === '{') depth++;
      else if (source[i] === '}') {
        depth--;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    return '';
  };
  const r9eLine = extractFn(melodicSrc, 'async function r9e(');
  const o9eLine = extractFn(melodicSrc, 'async function o9e(');
  assert.match(r9eLine, /__XenVisualClock/, 'r9e playhead must use __XenVisualClock');
  assert.match(r9eLine, /stepAudible/, 'r9e playhead must use speaker-aligned stepAudible');
  assert.match(o9eLine, /__XenVisualClock/, 'o9e playhead must use __XenVisualClock');
  assert.match(o9eLine, /stepAudible/, 'o9e playhead must use speaker-aligned stepAudible');
});

test('XRAY-07: Cleaned preview/status strings have no residual German phrasing', () => {
  const checks = [
    ['src/app/forge/06_donor_audio_and_audition.js', /Donor-Vorschau abgebrochen|Carrier-Projektion verlor/],
    ['src/forge/module_bundle/12_renderDonorHybrid.js', /Donor-Vorschau abgebrochen/],
    ['src/forge/module_bundle/15_renderContinuousDonor.js', /Donor-Vorschau abgebrochen/],
    ['src/forge/module_bundle/17_renderCarrierSupport.js', /Donor-Vorschau abgebrochen/],
    ['src/forge/editor/07_composition_and_preview_ui.js', /Vorschau fehlgeschlagen/],
    ['src/rooms/03_canonical_melodic_samples_and_export.js', /Stamp geleert|Roh-\/Carrier-Material|Block-Kopie/],
  ];
  for (const [rel, pattern] of checks) {
    assert.doesNotMatch(read(rel), pattern, `Residual German phrase remained in ${rel}`);
  }
});
