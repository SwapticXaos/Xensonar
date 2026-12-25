'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod14() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/rootFollowBufferPlan.ts'));
  const box = { Math, Number, String, Object, Array, WeakMap, Float32Array };
  vm.runInNewContext(code, box, { filename: 'rootFollowBufferPlan.ts' });
  assert.ok(box.__XenTs_rootFollowBufferPlan, 'must export __XenTs_rootFollowBufferPlan');
  return box.__XenTs_rootFollowBufferPlan;
}

// Exact pre-TS-MOD-14 legacy baseline from src/audio/02_rfl_worklet.js Section 5
function createLegacyBaseline() {
  const ei = (e, t, n) => Math.max(t, Math.min(n, Number.isFinite(e) ? e : t));
  function Gbe(e) {
    return {
      version: 1,
      lane: 'root-follow-material-granular',
      mode: e.mode,
      entryId: e.entryId,
      audioNowSec: e.audioNowSec,
      transportAnchorSec: e.transportAnchorSec,
      desiredLoopDurationSec: e.desiredLoopDurationSec,
      sourceDurationSec: e.sourceDurationSec,
      loopStartSec: e.loopStartSec,
      loopEndSec: e.loopEndSec,
      crisis: {
        densityScale: e.envelope.densityScale,
        lateGrainStrategy: e.envelope.lateGrainStrategy,
        staleWindowMs: e.envelope.staleWindowMs,
        preventCatchUpStorm: e.envelope.preventCatchUpStorm,
        sourcePresetId: e.envelope.sourcePresetId,
      },
      tuning: {
        grainWindowMs: ei(e.settings.windowMs, 4, 240),
        grainStepMs: ei(e.settings.stepMs, 2, 240),
        maxGrainsPerWindow: Math.round(ei(e.settings.maxGrainsPerWindow, 1, 256)),
        microDensity: ei(e.settings.microDensity, 0, 8),
        jitter: ei(e.settings.jitter, 0, 1),
        sourceSpread: ei(e.settings.sourceSpread, 0, 1),
      },
      windows: [],
      preservesLegacyMaterialPath: true,
      hasSampleBufferTransfer: e.hasSampleBufferTransfer === true,
      activeAudioPath: e.activeAudioPath === true,
    };
  }
  function F3(e, t) {
    if (e.windows.length >= 96) return;
    const n = ei(t.windowStartSec, 0, Number.MAX_SAFE_INTEGER);
    const r = ei(t.windowDurationSec, 0.001, 8);
    const a = ei(t.sourceOffsetSec, 0, Number.MAX_SAFE_INTEGER);
    const o = ei(t.sourceDurationSec, 0.001, 8);
    const i = ei(t.playbackRate, 0.03125, 32);
    const s = ei(t.targetHz, 1, 2e4);
    const l = ei(t.anchorHz, 1, 2e4);
    e.windows.push({
      id: t.id || `${e.entryId}:${e.mode}:${Math.round(n * 1e3)}:${e.windows.length}`,
      mode: t.mode,
      quality: t.quality,
      windowStartSec: n,
      windowDurationSec: r,
      sourceOffsetSec: a,
      sourceDurationSec: o,
      playbackRate: i,
      targetHz: s,
      anchorHz: l,
      densityScale: ei(t.densityScale, 0, 1),
    });
  }
  const L3 = new WeakMap();
  let Hbe = 1;
  function Vbe(e) {
    const t = L3.get(e);
    if (t) return t;
    const n = Hbe++;
    L3.set(e, n);
    return n;
  }
  function Wbe(e) {
    return [
      e.entryId,
      Vbe(e.buffer),
      Math.max(1, Math.round(e.buffer.sampleRate || 44100)),
      Math.max(0, e.buffer.length || 0),
      Math.round(e.loopStartSec * 1e5),
      Math.round(e.loopEndSec * 1e5),
    ].join(':');
  }
  function qbe(e) {
    let t = 0;
    let n = 0;
    let r = 0;
    const a = Math.max(1, Math.floor(e.length / 512));
    for (let i = 0; i < e.length; i += 1) {
      const s = Number.isFinite(e[i]) ? e[i] : 0;
      const l = Math.abs(s);
      if (l > t) t = l;
      n += s * s;
      if (i % a === 0) r = (r + Math.round((s + 1) * 1000003) + i) % 2147483647;
    }
    const o = e.length > 0 ? Math.sqrt(n / e.length) : 0;
    return { peak: Math.round(t * 1e6) / 1e6, rms: Math.round(o * 1e6) / 1e6, checksum: r };
  }
  function Qbe(e, t, n, r) {
    const a = new Float32Array(r);
    if (typeof e.copyFromChannel === 'function') {
      e.copyFromChannel(a, t, n);
      return a;
    }
    const o = e.getChannelData(t);
    a.set(o.subarray(n, Math.min(o.length, n + r)));
    return a;
  }
  function B3(e) {
    const t = Math.max(1, Math.round(e.buffer.sampleRate || 44100));
    const n = Math.max(0, e.buffer.length || 0);
    const r = Math.max(0, e.buffer.duration || n / t);
    const a = ei(e.loopStartSec, 0, Math.max(0, r - 0.001));
    const o = ei(e.loopEndSec, a + 0.001, Math.max(a + 0.001, r));
    const i = Math.max(512, Math.min(4194304, Math.round(e.maxTransferFrames ?? 8192)));
    const s = Math.max(0, Math.min(n, Math.floor(a * t)));
    const l = Math.max(0, n - s);
    const c = Math.max(1, Math.floor((o - a) * t));
    const d = Math.max(1, Math.min(i, l || i, c || i));
    const p = Math.max(0, e.buffer.numberOfChannels || 0);
    const f = Math.max(1, Math.min(2, Math.round(e.maxChannels ?? 2)));
    const b = [];
    const g = e.diagnosticStats !== false;
    for (let M = 0; M < Math.min(p, f); M += 1) {
      const v = Qbe(e.buffer, M, s, d);
      const w = g ? qbe(v) : { peak: 0, rms: 0, checksum: 0 };
      b.push({ channelIndex: M, frameCount: v.length, data: v, ...w });
    }
    const y = b.reduce((M, v) => M + v.data.byteLength, 0);
    const x = b.reduce((M, v) => (M + v.checksum + v.channelIndex) % 2147483647, 0);
    const A = [e.entryId, t, p, n, Math.round(a * 1e3), Math.round(o * 1e3), s, d, x].join(':');
    return {
      version: 1,
      lane: 'root-follow-material-buffer-shadow',
      entryId: e.entryId,
      audioNowSec: e.audioNowSec,
      sampleRate: t,
      numberOfChannels: p,
      sourceFrameCount: n,
      durationSec: r,
      loopStartSec: a,
      loopEndSec: o,
      transferStartFrame: s,
      transferFrameCount: d,
      transferDurationSec: d / t,
      transferByteLength: y,
      transferSignature: A,
      transferKind: 'bounded-shadow-window',
      channels: b,
      preservesLegacyMaterialPath: true,
      activeAudioPath: false,
      hasSampleBufferTransfer: true,
      transfersFullSourceBuffer: false,
    };
  }
  function rL(e) {
    return {
      version: 1,
      lane: e.lane,
      entryId: e.entryId,
      sampleRate: e.sampleRate,
      numberOfChannels: e.numberOfChannels,
      sourceFrameCount: e.sourceFrameCount,
      durationSec: Math.round(e.durationSec * 1e4) / 1e4,
      loopStartSec: Math.round(e.loopStartSec * 1e4) / 1e4,
      loopEndSec: Math.round(e.loopEndSec * 1e4) / 1e4,
      transferStartFrame: e.transferStartFrame,
      transferFrameCount: e.transferFrameCount,
      transferDurationSec: Math.round(e.transferDurationSec * 1e4) / 1e4,
      transferByteLength: e.transferByteLength,
      transferSignature: e.transferSignature,
      channelSummaries: e.channels.map((t) => ({
        channelIndex: t.channelIndex,
        frameCount: t.frameCount,
        peak: t.peak,
        rms: t.rms,
        checksum: t.checksum,
      })),
      preservesLegacyMaterialPath: e.preservesLegacyMaterialPath,
      activeAudioPath: e.activeAudioPath,
      hasSampleBufferTransfer: e.hasSampleBufferTransfer,
      transfersFullSourceBuffer: e.transfersFullSourceBuffer,
    };
  }
  return { Gbe, F3, Wbe, B3, rL };
}

test('TS-MOD-14 differential parity: 200 randomized render plans, 96-window cap, cache keys & PCM shadow transfers match legacy exactly', () => {
  const mod = loadTsMod14();
  const leg = createLegacyBaseline();
  const plain = (v) => JSON.parse(JSON.stringify(v));

  let seed = 0x14b0ffee;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 200; i++) {
    const planArgs = {
      mode: i % 2 === 0 ? 'flowing' : 'fragment',
      entryId: `mat-${i}`,
      audioNowSec: i * 0.25,
      transportAnchorSec: 0,
      desiredLoopDurationSec: 2 + rnd() * 4,
      sourceDurationSec: 3 + rnd() * 5,
      loopStartSec: rnd() * 0.5,
      loopEndSec: 1.5 + rnd() * 1.5,
      envelope: {
        densityScale: 0.4 + rnd() * 0.6,
        lateGrainStrategy: 'short-catch-up',
        staleWindowMs: 38,
        preventCatchUpStorm: true,
        sourcePresetId: 'balanced',
      },
      settings: {
        windowMs: i % 10 === 0 ? Number.NaN : rnd() * 300,
        stepMs: rnd() * 260,
        maxGrainsPerWindow: rnd() * 300,
        microDensity: rnd() * 10,
        jitter: rnd() * 1.5 - 0.2,
        sourceSpread: rnd() * 1.5 - 0.2,
      },
      hasSampleBufferTransfer: i % 3 === 0,
      activeAudioPath: i % 4 === 0,
    };

    const planA = mod.createRootFollowGranularWorkletRenderPlan(planArgs);
    const planB = leg.Gbe(planArgs);
    assert.deepEqual(plain(planA), plain(planB));

    const winCount = i === 0 ? 110 : 1 + (i % 6);
    for (let w = 0; w < winCount; w++) {
      const winArgs = {
        mode: planArgs.mode,
        quality: w % 2 === 0 ? 'base' : 'fragment',
        windowStartSec: w * 0.05,
        windowDurationSec: 0.02 + rnd() * 0.1,
        sourceOffsetSec: rnd() * 1.5,
        sourceDurationSec: 0.02 + rnd() * 0.2,
        playbackRate: 0.25 + rnd() * 4,
        targetHz: 50 + rnd() * 4000,
        anchorHz: 110 + rnd() * 440,
        densityScale: rnd() * 1.2,
      };
      mod.appendRootFollowGranularWorkletWindow(planA, winArgs);
      leg.F3(planB, winArgs);
    }
    if (i === 0) assert.equal(planA.windows.length, 96, 'must cap at 96 windows');
    assert.deepEqual(plain(planA.windows), plain(planB.windows));

    // Randomized stereo/mono AudioBuffer shadow transfer + checksum parity
    const sr = i % 2 === 0 ? 48000 : 44100;
    const len = 1024 + (i % 5) * 512;
    const chCount = 1 + (i % 2);
    const chData = Array.from({ length: chCount }, (_, c) => {
      const arr = new Float32Array(len);
      for (let k = 0; k < len; k++) {
        arr[k] = k === 7 && i % 15 === 0 ? Number.NaN : Math.sin((k + c * 17) * 0.07) * 0.8;
      }
      return arr;
    });
    const fakeBuffer = {
      sampleRate: sr,
      length: len,
      duration: len / sr,
      numberOfChannels: chCount,
      getChannelData: (c) => chData[c],
    };

    const keyArgs = { entryId: `mat-${i}`, buffer: fakeBuffer, loopStartSec: 0.005, loopEndSec: 0.02 };
    assert.equal(mod.buildRootFollowBufferCacheKey(keyArgs), leg.Wbe(keyArgs));
    // Stable WeakMap identity on repeated lookup
    assert.equal(mod.buildRootFollowBufferCacheKey(keyArgs), mod.buildRootFollowBufferCacheKey(keyArgs));

    const trArgs = {
      entryId: `mat-${i}`,
      audioNowSec: i * 0.1,
      buffer: fakeBuffer,
      loopStartSec: 0.003 * (i % 4),
      loopEndSec: 0.018 + 0.002 * (i % 3),
      maxTransferFrames: 1024,
      diagnosticStats: i % 5 !== 0,
    };
    const trA = mod.buildRootFollowBufferShadowTransfer(trArgs);
    const trB = leg.B3(trArgs);
    assert.deepEqual(plain(mod.summarizeRootFollowBufferShadowTransfer(trA)), plain(leg.rL(trB)));
    assert.equal(trA.transferSignature, trB.transferSignature);
    assert.equal(trA.channels.length, trB.channels.length);
    for (let c = 0; c < trA.channels.length; c++) {
      assert.deepEqual(Array.from(trA.channels[c].data), Array.from(trB.channels[c].data));
    }
  }
});

test('TS-MOD-14 is wired into source-manifest.json and 02_rfl_worklet.js delegates Section 5 cleanly', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  assert.match(manifest, /"src\/ts\/runtime\/rootFollowBufferPlan\.ts"/);

  const rflSrc = fs.readFileSync(path.join(ROOT, 'src/audio/02_rfl_worklet.js'), 'utf8');
  assert.match(rflSrc, /__XenTs_rootFollowBufferPlan\.createRootFollowGranularWorkletRenderPlan/);
  assert.match(rflSrc, /__XenTs_rootFollowBufferPlan\.buildRootFollowBufferShadowTransfer/);
  assert.match(rflSrc, /__XenTs_rootFollowBufferPlan\.summarizeRootFollowBufferShadowTransfer/);
});
