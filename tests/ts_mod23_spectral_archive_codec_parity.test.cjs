'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsModule() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/spectralArchiveCodec.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_spectralArchiveCodec;`)();
  assert.ok(mod, 'must export __XenTs_spectralArchiveCodec');
  return mod;
}

function makePrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

// Legacy reference implementations from src/app/forge/03_spectral_grid_and_archives.js
const LEGACY = (() => {
  const Yr = (e, t, n) => e + (t - e) * n;
  function JTe(e, t, n) {
    const r = e / 360;
    const a = t / 100;
    const o = n / 100;
    let i, s, l;
    if (a === 0) i = s = l = o;
    else {
      const c = (f, h, y) => (
        y < 0 && (y += 1),
        y > 1 && (y -= 1),
        y < 1 / 6 ? f + (h - f) * 6 * y : y < 0.5 ? h : y < 2 / 3 ? f + (h - f) * (2 / 3 - y) * 6 : f
      );
      const d = o < 0.5 ? o * (1 + a) : o + a - o * a;
      const p = 2 * o - d;
      i = c(p, d, r + 1 / 3);
      s = c(p, d, r);
      l = c(p, d, r - 1 / 3);
    }
    return [Math.round(i * 255), Math.round(s * 255), Math.round(l * 255)];
  }
  function fQ(e) {
    const t = Math.max(0, Math.min(1, e));
    if (t < 0.01) return [0, 0, 0];
    if (t < 0.25) {
      const r = t / 0.25;
      return [Math.round(Yr(10, 90, r)), Math.round(Yr(0, 20, r)), Math.round(Yr(20, 100, r))];
    }
    if (t < 0.5) {
      const r = (t - 0.25) / 0.25;
      return [Math.round(Yr(90, 200, r)), Math.round(Yr(20, 50, r)), Math.round(Yr(100, 100, r))];
    }
    if (t < 0.75) {
      const r = (t - 0.5) / 0.25;
      return [Math.round(Yr(200, 250, r)), Math.round(Yr(50, 140, r)), Math.round(Yr(100, 40, r))];
    }
    const n = (t - 0.75) / 0.25;
    return [Math.round(Yr(250, 255, n)), Math.round(Yr(140, 255, n)), Math.round(Yr(40, 100, n))];
  }
  function KTe(e) {
    const t = Math.max(0, Math.min(1, e));
    if (t < 0.01) return [0, 0, 0];
    if (t < 0.33) return [Math.round(255 * (t / 0.33)), 0, 0];
    if (t < 0.66) return [255, Math.round(255 * ((t - 0.33) / 0.33)), 0];
    return [255, 255, Math.round(255 * ((t - 0.66) / 0.34))];
  }
  function $Te(e) {
    const t = Math.max(0, Math.min(1, e));
    if (t < 0.01) return [0, 0, 0];
    if (t < 0.33) return [0, 0, Math.round(Yr(30, 150, t / 0.33))];
    if (t < 0.66) {
      const r = (t - 0.33) / 0.33;
      return [0, Math.round(Yr(30, 200, r)), Math.round(Yr(150, 255, r))];
    }
    const n = (t - 0.66) / 0.34;
    return [Math.round(Yr(50, 255, n)), Math.round(Yr(200, 255, n)), 255];
  }
  function XTe(e) {
    const t = Math.max(0, Math.min(1, e));
    return t < 0.01
      ? [0, 0, 0]
      : [Math.round(Yr(0, 100, t)), Math.round(Yr(20, 255, Math.pow(t, 0.7))), Math.round(Yr(0, 80, t))];
  }
  function YTe(e) {
    const t = Math.max(0, Math.min(1, e));
    return t < 0.01 ? [0, 0, 0] : JTe((1 - t) * 270, 100, Math.round(Yr(20, 55, t)));
  }
  const Wp = (e) => e.trim().replace(/[/:*?"<>|]/g, '-').slice(0, 80) || 'canonical-forge-material';
  const dp = (e, t) => (e == null || !Number.isFinite(e) ? 'null' : Number(e).toFixed(t));
  const mp = (e) => (e ?? '').trim().toLocaleLowerCase();
  const wQ = (e) =>
    [
      mp(e.name),
      e.role,
      String(e.sizeBytes ?? 0),
      dp(e.durationSec, 4),
      dp(e.bpm, 3),
      String(e.bars ?? 0),
      String(e.guideSegments ?? 0),
      (e.guideMarkers ?? []).map((t) => dp(t, 4)).join(','),
      dp(e.loopStartSec, 4),
      dp(e.loopEndSec, 4),
      dp(e.rootHz, 3),
      e.sourceVersion ?? '',
      e.renderMode ?? '',
      dp(e.intendedLoopDurationSec, 4),
      e.rootFollowPreferred ? 'root-follow-preferred' : 'root-follow-neutral',
      mp(e.workspaceOrigin),
      mp(e.rootFollowGranularProfile),
      mp(e.spectralGranularBridge),
      mp(e.audioPaintImportDetailJson),
      mp(e.audioIdentityKey),
      mp(e.audioIdentitySource),
    ].join('|');
  const LQ = (e) =>
    [
      mp(e.name),
      String(e.sizeBytes ?? 0),
      dp(e.durationSec, 4),
      dp(e.baseHz, 3),
      e.baseHzSource ?? '',
      e.tempoPitchLinked === false ? 'tempo-free' : 'tempo-linked',
      dp(e.playbackDurationSec, 4),
    ].join('|');
  return { Yr, JTe, fQ, KTe, $Te, XTe, YTe, Wp, dp, mp, wQ, LQ };
})();

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  [PASS]', name);
}

console.log('TS-MOD-23 Spectral Archive Codec, Palettes & Identity Keys Parity');
const mod = loadTsModule();

test('500 randomized cases: spectrogram palettes, HSL conversion, and 256-entry LUTs', () => {
  const rand = makePrng(0x23cafe01);
  for (let i = 0; i < 500; i += 1) {
    const v = rand() * 1.4 - 0.2;
    assert.deepEqual(mod.magmaPalette(v), LEGACY.fQ(v));
    assert.deepEqual(mod.hotPalette(v), LEGACY.KTe(v));
    assert.deepEqual(mod.icePalette(v), LEGACY.$Te(v));
    assert.deepEqual(mod.phosphorPalette(v), LEGACY.XTe(v));
    assert.deepEqual(mod.rainbowPalette(v), LEGACY.YTe(v));
    const h = rand() * 360;
    const s = rand() * 100;
    const l = rand() * 100;
    assert.deepEqual(mod.hslToRgb(h, s, l), LEGACY.JTe(h, s, l));
  }
  for (const name of ['magma', 'hot', 'ice', 'phosphor', 'rainbow']) {
    const lut = mod.buildPaletteLut(mod.SPECTROGRAM_PALETTES[name]);
    assert.equal(lut.length, 768);
    const [r, g, b] = mod.SPECTROGRAM_PALETTES[name](1);
    assert.deepEqual([lut[255 * 3], lut[255 * 3 + 1], lut[255 * 3 + 2]], [r, g, b]);
  }
});

test('Float32 Base64, raw audio source, stamp grid, workspace shared-raw & full roundtrips', () => {
  const rand = makePrng(0x23beef02);
  const f32 = (n) => Float32Array.from({ length: n }, () => (rand() * 2 - 1) * 10);

  // Float32 subarray with non-zero byteOffset
  const backing = new Float32Array([1, 2, 3, 4, 5, 6]);
  const sub = backing.subarray(2, 5);
  const enc = mod.encodeFloat32Base64(sub);
  assert.equal(enc.encoding, 'f32-base64-v1');
  assert.equal(enc.length, 3);
  const dec = mod.decodeFloat32Base64(enc);
  assert.deepEqual(Array.from(dec), [3, 4, 5]);
  assert.equal(mod.decodeFloat32Base64({ encoding: 'wrong', dataBase64: '' }), null);

  const raw = {
    kind: 'audio',
    fileName: 'donor.wav',
    projectionReadMode: 'hybrid',
    monoSamples: f32(32),
    leftSamples: f32(32),
    rightSamples: f32(32),
    midSamples: f32(32),
    sideSamples: f32(32),
    sampleRate: 48000,
    originalDuration: 1.25,
    channelCount: 2,
    importStartSec: 0,
    importDurationSec: 1.25,
    waveformPreview: f32(16),
    stereoWidthPreview: f32(16),
    analysisCache: { width: 4, height: 4, data: f32(16), transientEnvelope: f32(4) },
  };
  assert.equal(mod.hasValidMonoAudioSource(raw), true);
  assert.equal(mod.hasValidMonoAudioSource(null), false);
  const reset = mod.resetRawSourceImportWindow(raw);
  assert.equal(reset.importStartSec, 0);
  assert.equal(reset.importDurationSec, 1.25);

  // Shared-raw workspace roundtrip
  const sharedSource = { ...raw, importStartSec: 0.2, importDurationSec: 0.8 };
  assert.equal(mod.sharesRawAudioBuffers(raw, sharedSource), true);
  const stamp = { width: 4, height: 4, data: f32(16), grainData: f32(16) };
  const snapshot = f32(16);
  const ws = {
    bpm: 120,
    bars: 2,
    rawSourceAsset: raw,
    sourceAsset: sharedSource,
    bundle: { transient: true },
    spectralSnapshot: snapshot,
    stampData: stamp,
  };
  const serWs = mod.serializeSyntheticForgeWorkspace(ws);
  assert.equal(serWs.sourceAsset.mode, 'shared-raw');
  assert.ok(mod.validateCurrentWorkspaceEnvelope(serWs));
  let builderCalls = 0;
  const decWs = mod.deserializeSyntheticForgeWorkspace(serWs, (asset) => {
    builderCalls += 1;
    return { width: asset.analysisCache.width };
  });
  assert.equal(builderCalls, 1);
  assert.equal(decWs.bpm, 120);
  assert.equal(decWs.sourceAsset.importStartSec, 0.2);
  assert.deepEqual(decWs.sourceAsset.monoSamples, raw.monoSamples);
  assert.deepEqual(decWs.spectralSnapshot, snapshot);
  assert.deepEqual(decWs.stampData.data, stamp.data);

  // Project record roundtrip with snapshot codec
  const codec = {
    encode: (s) => ({ ...s, encoded: true }),
    decode: (s) => ({ ...s, decoded: true }),
  };
  const proj = {
    id: 'p1',
    name: 'Test Project',
    createdAt: 100,
    updatedAt: 200,
    bpm: 112,
    bars: 4,
    activeTool: 'brush',
    snapshot: { grid: 'ok', sourceAsset: raw, spectralSnapshot: snapshot, stampData: stamp },
  };
  const encProj = mod.encodeSyntheticForgeProjectRecord(proj, codec);
  assert.equal(encProj.snapshot.encoded, true);
  const decProj = mod.decodeSyntheticForgeProjectRecord(encProj, codec);
  assert.equal(decProj.hasSourceAudio, true);
  assert.equal(decProj.sourceDurationSec, 1.25);
  assert.equal(decProj.snapshot.decoded, true);
  assert.deepEqual(decProj.snapshot.sourceAsset.monoSamples, raw.monoSamples);

  // Saved workspaces envelope & record import planner
  const env = mod.validateSavedWorkspacesEnvelope({ schemaVersion: 1, projects: [{ id: 'a' }, null, 42] });
  assert.equal(env.projects.length, 1);
  const current = [{ id: 'a', v: 1 }, { id: 'b', v: 1 }];
  const incoming = [{ id: 'b', v: 2 }, { id: 'c', v: 3 }];
  const mergePlan = mod.planWorkspaceRecordImport({ current, incoming, mode: 'merge' });
  assert.deepEqual(mergePlan.result, { present: true, importedCount: 1, skippedCount: 1, replacedCount: 0 });
  const diffPlan = mod.planWorkspaceRecordImport({ current, incoming, mode: 'differential' });
  assert.deepEqual(diffPlan.result, { present: true, importedCount: 1, skippedCount: 0, replacedCount: 1 });
  const repPlan = mod.planWorkspaceRecordImport({ current, incoming, mode: 'replace' });
  assert.deepEqual(repPlan.result, { present: true, importedCount: 2, skippedCount: 0, replacedCount: 2 });
});

test('Binary-safe archive JSON replacer and 500 randomized identity key cases', () => {
  const ab = new ArrayBuffer(16);
  const dv = new DataView(ab);
  const fa = new Float32Array([1.5, NaN, -2.5]);
  const longNums = new Array(mod.MAX_ARCHIVE_NUMBER_ARRAY_LENGTH + 5).fill(7);
  const longMixed = new Array(mod.MAX_ARCHIVE_NUMBER_ARRAY_LENGTH + 5).fill(7);
  longMixed[10] = 'x';

  assert.equal(mod.archiveJsonReplacer('k', ab).format, 'arraybuffer-metadata');
  assert.equal(mod.archiveJsonReplacer('k', dv).format, 'dataview-metadata');
  const taMeta = mod.archiveJsonReplacer('k', fa);
  assert.equal(taMeta.xensonarArchiveOmittedTypedArray, true);
  assert.deepEqual(taMeta.preview, [1.5, 0, -2.5]);
  const trunc = mod.archiveJsonReplacer('k', longNums);
  assert.equal(trunc.xensonarArchiveTruncatedNumberArray, true);
  assert.equal(trunc.values.length, mod.MAX_ARCHIVE_NUMBER_ARRAY_LENGTH);
  assert.equal(mod.archiveJsonReplacer('k', longMixed), longMixed);

  const rand = makePrng(0x23face03);
  for (let i = 0; i < 500; i += 1) {
    const rawName = `  Track/${i}:*"?<>|  `;
    assert.equal(mod.sanitizeForgeMaterialName(rawName), LEGACY.Wp(rawName));

    const mat = {
      name: `  Mat ${i} `,
      role: rand() > 0.5 ? 'loop' : 'donor',
      sizeBytes: Math.floor(rand() * 500000),
      durationSec: rand() > 0.1 ? rand() * 12 : null,
      bpm: rand() > 0.2 ? 60 + rand() * 140 : null,
      bars: Math.floor(rand() * 16),
      guideSegments: Math.floor(rand() * 32),
      guideMarkers: [rand(), null, rand() * 4],
      loopStartSec: rand(),
      loopEndSec: 1 + rand() * 4,
      rootHz: rand() > 0.2 ? 110 + rand() * 440 : null,
      sourceVersion: 'v2',
      renderMode: 'granular',
      intendedLoopDurationSec: 2 + rand(),
      rootFollowPreferred: rand() > 0.5,
      workspaceOrigin: 'Forge ',
      rootFollowGranularProfile: 'warm',
      spectralGranularBridge: 'b1',
      audioPaintImportDetailJson: null,
      audioIdentityKey: `k-${i}`,
      audioIdentitySource: 'src',
    };
    assert.equal(mod.buildMaterialIdentityKey(mat), LEGACY.wQ(mat));
    assert.equal(
      mod.buildMaterialRowIdentityKey({ ...mat, blob: { size: 999 } }),
      LEGACY.wQ({ ...mat, sizeBytes: 999 })
    );
    assert.equal(mod.buildMaterialArchiveIdentityKey(mat), LEGACY.wQ(mat));

    const smp = {
      name: ` Sample ${i} `,
      sizeBytes: Math.floor(rand() * 100000),
      durationSec: rand() * 5,
      baseHz: rand() > 0.3 ? 220 + rand() * 220 : null,
      baseHzSource: rand() > 0.5 ? 'manual' : 'estimated',
      tempoPitchLinked: rand() > 0.5,
      playbackDurationSec: rand() > 0.5 ? rand() * 5 : null,
    };
    assert.equal(mod.buildSampleIdentityKey(smp), LEGACY.LQ(smp));
    assert.equal(
      mod.buildArchivedSampleIdentityKey({
        ...smp,
        legacyMeta: { tempoPitchLinked: smp.tempoPitchLinked, playbackDurationSec: smp.playbackDurationSec },
      }),
      LEGACY.LQ(smp)
    );
    assert.equal(mod.buildSampleDedupKey({ contentHash: `h${i}` }), `hash:h${i}`);
    assert.equal(
      mod.buildSampleDedupKey({ name: smp.name, sizeBytes: smp.sizeBytes, durationSec: smp.durationSec }),
      `meta:${LEGACY.mp(smp.name)}|${smp.sizeBytes}|${LEGACY.dp(smp.durationSec, 4)}`
    );
    assert.equal(mod.normalizeProjectNameKey({ name: `  Proj ${i} ` }), LEGACY.mp(`  Proj ${i} `));
  }
});

test('Manifest ordering and consumer wiring in 03_spectral_grid_and_archives.js', () => {
  const manifestText = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const tsIdx = manifestText.indexOf('"src/ts/runtime/spectralArchiveCodec.ts"');
  const consumerIdx = manifestText.indexOf('"src/app/forge/03_spectral_grid_and_archives.js"');
  assert.ok(tsIdx > 0 && consumerIdx > 0);
  assert.ok(tsIdx < consumerIdx, 'spectralArchiveCodec.ts must precede 03_spectral_grid_and_archives.js');

  const consumerSrc = fs.readFileSync(
    path.join(ROOT, 'src/app/forge/03_spectral_grid_and_archives.js'),
    'utf8'
  );
  assert.ok(consumerSrc.includes('__XenTs_spectralArchiveCodec'));
  for (const sym of [
    'magmaPalette: fQ',
    'buildPaletteLut: bE',
    'encodeFloat32Base64: Ri',
    'decodeFloat32Base64: Ci',
    'serializeSyntheticForgeWorkspace: rLe',
    'deserializeSyntheticForgeWorkspace',
    'planWorkspaceRecordImport: cLe',
    'archiveJsonReplacer: pLe',
    'buildMaterialIdentityKey: wQ',
    'buildSampleIdentityKey: LQ',
  ]) {
    assert.ok(consumerSrc.includes(sym), `consumer must delegate to ${sym}`);
  }
});

console.log(`ALL ${passed} TS-MOD-23 parity tests passed.`);
