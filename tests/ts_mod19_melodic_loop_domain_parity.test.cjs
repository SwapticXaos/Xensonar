'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod19() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/melodicLoopDomain.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_melodicLoopDomain;`)();
  assert.ok(mod, 'must export __XenTs_melodicLoopDomain');
  return mod;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// Exact pre-TS-MOD-19 legacy baseline from src/app/forge/02_boot_and_workspace_tools.js
function createLegacyBaseline() {
  const Da = (e, maxBars = 32) => Math.max(1, Math.min(maxBars, Math.round(e || 1)));
  const cc = (e) => Math.max(1, Math.min(16, Math.round(e || 1)));
  const yu = (e) => {
    const t = cc(e);
    return t <= 1 ? [] : Array.from({ length: t - 1 }, (n, r) => (r + 1) / t);
  };
  const nR = (e, t) => {
    const n = cc(t);
    if (n <= 1) return [];
    const r = 1 / (n * 8);
    const a = Array.from({ length: n - 1 }, (o, i) => {
      const s = (i + 1) / n;
      const l = e[i];
      return typeof l === 'number' && Number.isFinite(l) ? l : s;
    })
      .sort((o, i) => o - i)
      .slice();
    for (let o = 0; o < a.length; o += 1) {
      const i = o === 0 ? r : a[o - 1] + r;
      const s = o === a.length - 1 ? 1 - r : a[o + 1] - r;
      a[o] = Math.max(i, Math.min(s, a[o]));
    }
    return a;
  };
  const Zp = (e, t, n = 4, maxBars = 32) => {
    const r = Da(e, maxBars);
    const a = Math.max(1, Number.isFinite(t) ? t : 1);
    const o = Math.max(1, Math.min(16, Math.round(n || 4)));
    return (r * o * 60) / a;
  };
  const i7 = (e, t) => {
    if (!t) return -1;
    const n = new RegExp(`${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)`).exec(t);
    return n ? Number(n[1]) : -1;
  };
  const s7 = (e) => Math.max(0.25, Math.max(1, e.stepsPerBar) / Math.max(1, e.beatsPerBar || 4));
  const PEe = (e) => Math.max(1, e.stepsPerBar * Math.max(1, e.bars));
  const IEe = (e, t = 4, n = 4) => {
    const r = Math.max(1, Math.round(e));
    const a = Math.max(1, Math.round(t));
    const o = Math.max(1, Math.round(n));
    const i = [];
    for (let s = 0; s <= r; s += 1)
      i.push({ id: `bar-${s}`, beat: s * a, kind: 'bar', repeatPerBar: false, locked: true, muted: false });
    if (o <= 1) return i;
    for (let s = 0; s < r; s += 1)
      for (let l = 1; l < o; l += 1) {
        const c = l / o;
        i.push({
          id: `guide-${s}-${l - 1}`,
          beat: (s + c) * a,
          kind: 'guide',
          repeatPerBar: true,
          locked: false,
          muted: false,
        });
      }
    return i;
  };
  const EEe = (e) => {
    if (typeof e.segmentCount === 'number' && Number.isFinite(e.segmentCount))
      return Math.max(1, Math.min(16, Math.round(e.segmentCount ?? 4)));
    const t = Math.max(1, Math.round(e.bars ?? 1));
    const n = (e.timeGuideMarkers ?? []).filter((a) => a.kind === 'guide').length;
    const r = n > 0 ? Math.round(n / t) : 0;
    return Math.max(1, Math.min(16, r + 1 || 4));
  };
  const FEe = (e, t) => {
    const n = Math.max(0, t);
    const r = s7(e);
    const a = n / r;
    const o = Math.max(1, e.beatsPerBar || 4);
    const i = Math.floor(a / o) + 1;
    const s = a - Math.floor(a / o) * o;
    const l = Math.floor(s) + 1;
    const c = Math.round((s - Math.floor(s)) * 100);
    return `${i}.${String(l).padStart(2, '0')}${c > 0 ? `+${c}` : ''}`;
  };
  const l7 = (e) => typeof e === 'string' && (e === 'material-base' || e.startsWith('material-base:'));
  const fsFn = (e) => !!e && (l7(e.trackId) || e.noteClass === 'material-base' || e.noteClass === 'material-fragment');
  const u7 = (e) => e?.noteClass === 'material-fragment';
  const _L = (e, t) =>
    t
      ? (typeof t.instrumentPresetOverride === 'string' && t.instrumentPresetOverride.trim()
          ? t.instrumentPresetOverride
          : null) || e.tracks?.find((n) => n.id === t.trackId)?.instrumentPreset
      : undefined;
  const oR = (e, t) => {
    const n = _L(e, t);
    return typeof n !== 'string' || !n.startsWith('sample:') ? null : n.slice(7) || null;
  };
  const h7 = (e) =>
    e === 'synth-live' || e === 'synth-frozen-sample' || e === 'material-import' || e === 'sample-block'
      ? e
      : null;
  const f7 = (e, t) => {
    const n = h7(t?.renderSourceKind);
    if (n) return n;
    if (fsFn(t)) return 'material-import';
    const r = _L(e, t);
    return typeof r === 'string' && r.startsWith('sample:') ? 'sample-block' : 'synth-live';
  };
  const Su = (e) => e.hz * Math.pow(2, (e.offsetCents ?? 0) / 1200);
  const p7 = (e) => [...e].sort((t, n) => Su(n) - Su(t)).map((t, n) => ({ ...t, id: `line-${n}` }));
  const wa = (e, t) => {
    const n = i7('line-', t.lineId);
    const r = Number.isFinite(t.channelIndex) ? t.channelIndex : i7('step-', t.stepId);
    const a = n >= 0 ? n : r >= 0 ? r : 0;
    const o = Math.max(0, Math.min(e.pitchLines.length || e.pitchSteps.length, e.pitchSteps.length) - 1);
    return Math.max(0, Math.min(o, a));
  };
  const cn = (e, t) => {
    const n = s7(e);
    const r = Number.isFinite(t.startUnit) ? t.startUnit : null;
    const a = Number.isFinite(t.startStep) ? t.startStep : null;
    const o = Number.isFinite(t.startBeat) ? t.startBeat * n : null;
    const i = r ?? a ?? o ?? 0;
    return Math.max(0, Math.min(PEe(e), i));
  };
  const yr = (e, t) => {
    const n = t.carrierGeometryVersion === 1 ? 1e-6 : 0.125;
    const r = s7(e);
    const a = Number.isFinite(t.durationUnits) ? t.durationUnits : null;
    const o = Number.isFinite(t.lengthSteps) ? t.lengthSteps : null;
    const i =
      Number.isFinite(t.startBeat) && Number.isFinite(t.endBeat)
        ? Math.max(n, (t.endBeat - t.startBeat) * r)
        : null;
    const s = a ?? o ?? i ?? 1;
    return Math.max(n, Math.min(PEe(e), s));
  };
  const QS = (e, t, ai) => {
    const n = wa(e, t);
    const r = cn(e, t);
    const a = yr(e, t);
    const o = Math.max(0, Number.isFinite(t.fadeInUnits) ? t.fadeInUnits : t.fadeInSteps ?? 0);
    const i = Math.max(0, Number.isFinite(t.fadeOutUnits) ? t.fadeOutUnits : t.fadeOutSteps ?? 0);
    const s = s7(e);
    return {
      ...t,
      channelIndex: n,
      octaveOffset: 0,
      lineId: e.pitchLines[n]?.id ?? `line-${n}`,
      stepId: e.pitchSteps[n]?.id ?? `step-${n}`,
      startUnit: r,
      startStep: Math.round(r),
      durationUnits: a,
      lengthSteps: Math.max(1, Math.round(a)),
      startBeat: r / s,
      endBeat: (r + a) / s,
      fadeInUnits: o,
      fadeInSteps: Math.round(o),
      fadeOutUnits: i,
      fadeOutSteps: Math.round(i),
      renderSourceKind: h7(t.renderSourceKind),
      localField: t.localField ? ai(t.localField) : null,
    };
  };
  const VL = (e, t, n) => {
    const r = e.pitchLines?.length
      ? e.pitchLines
      : (e.pitchSteps ?? []).map((u, h) => ({
          id: `line-${h}`,
          label: u.label,
          hz: 220 * Math.max(0.1, u.ratio || 1),
          ratio: u.ratio,
          cents: u.cents,
          offsetCents: u.offsetCents,
          muted: u.muted,
          presetIndex: h,
        }));
    const a = n + 18;
    const o = Math.max(a + 40, t - 18);
    const i = Math.max(40, o - a);
    if (!r.length)
      return {
        bodyTop: a,
        bodyBottom: o,
        lineYs: [],
        nearestLineIndex: () => -1,
        bandTop: () => a,
        bandBottom: () => o,
      };
    const s = r.map((u) => Math.max(1, Su(u)));
    const l = Math.log2(Math.min(...s));
    const c = Math.log2(Math.max(...s));
    const d = Math.max(1e-6, c - l);
    const p = 1 / Math.max(1, Math.min(12, e.zoomY ?? 1));
    const m = Math.max(0, 1 - p);
    const f = Math.max(0, Math.min(m, (e.scrollY ?? 0) * m));
    const g = s.map((u) => {
      const h = ((Math.log2(u) - l) / d - f) / Math.max(1e-6, p);
      return o - h * i;
    });
    return { bodyTop: a, bodyBottom: o, lineYs: g };
  };
  const anchorSliderToRate = (p) => Math.pow(2, (Math.max(0, Math.min(1000, Number(p) || 0)) - 500) / 250);
  const tailFade = (d, h) => {
    const H = Number.isFinite(h) ? Math.max(0, Math.min(100, h)) : 50;
    return Math.min(Math.max(0.0005, d * 0.45), Math.max(0.001, (50 - (49 * H) / 100) / 1000));
  };
  const lenSliderToSec = (p) =>
    Math.round(0.05 * Math.pow(100, Math.max(0, Math.min(1000, Number(p) || 0)) / 1000) * 1000) / 1000;
  const audibleBudget = ({ nominalSec, fadeOutSec, extraSec, maxAudibleSec }) => {
    const nom = Math.max(0.001, nominalSec);
    const fade = Math.max(0, fadeOutSec);
    const ext = Math.max(0, extraSec);
    if (maxAudibleSec === null || maxAudibleSec === undefined || nom + fade + ext <= maxAudibleSec)
      return { nominalSec: nom, fadeOutSec: fade, endOffsetSec: nom + fade + ext, capped: false };
    const lim = Math.max(0.001, Math.min(nom, maxAudibleSec));
    return { nominalSec: lim, fadeOutSec: 0, endOffsetSec: lim, capped: true };
  };
  return {
    Da,
    cc,
    yu,
    nR,
    Zp,
    i7,
    s7,
    PEe,
    IEe,
    EEe,
    FEe,
    l7,
    fsFn,
    u7,
    _L,
    oR,
    h7,
    f7,
    Su,
    p7,
    wa,
    cn,
    yr,
    QS,
    VL,
    anchorSliderToRate,
    tailFade,
    lenSliderToSec,
    audibleBudget,
  };
}

test('TS-MOD-19 melodicLoopDomain 500-case randomized differential parity across domain, viewport & sample helpers', () => {
  const tsMod = loadTsMod19();
  const leg = createLegacyBaseline();
  const rnd = makeRng(0x19d0a101);
  const pick = (lo, hi) => lo + (hi - lo) * rnd();
  const pickInt = (lo, hi) => Math.floor(pick(lo, hi + 1));

  const mockSanitize = (lf) => ({ ...lf, sanitized: true });

  for (let i = 0; i < 500; i += 1) {
    const bars = pickInt(-2, 40);
    const maxBars = i % 3 === 0 ? 16 : 32;
    const bpm = i % 17 === 0 ? Number.NaN : pick(-5, 240);
    const bpb = pickInt(0, 12);
    const segs = pickInt(-1, 20);
    assert.equal(tsMod.clampPatternBars(bars, maxBars), leg.Da(bars, maxBars));
    assert.equal(tsMod.clampSegmentCount(segs), leg.cc(segs));
    assert.deepEqual(tsMod.buildUniformSegmentMarkers(segs), leg.yu(segs));
    const rawMarkers = Array.from({ length: Math.max(0, segs) }, () => (rnd() < 0.15 ? Number.NaN : pick(-0.3, 1.3)));
    assert.deepEqual(tsMod.normalizeSegmentMarkers(rawMarkers, segs), leg.nR(rawMarkers, segs));
    assert.equal(tsMod.computeLoopDurationSeconds(bars, bpm, bpb, maxBars), leg.Zp(bars, bpm, bpb, maxBars));

    const stepsPerBar = pickInt(1, 32);
    const safeBars = Math.max(1, Math.min(8, bars));
    const safeBpb = Math.max(1, Math.min(8, bpb || 4));
    const safeSegs = Math.max(1, Math.min(8, segs));
    const guides = tsMod.buildTimeGuideMarkers(safeBars, safeBpb, safeSegs);
    assert.deepEqual(guides, leg.IEe(safeBars, safeBpb, safeSegs));

    const pitchCount = pickInt(2, 12);
    const rawLines = Array.from({ length: pitchCount }, (_, k) => ({
      id: `line-${k}`,
      label: `Deg ${k} (${(110 * Math.pow(2, k / 7)).toFixed(1)}Hz)`,
      hz: 110 * Math.pow(2, pick(0, 2.5)),
      cents: k * 100,
      offsetCents: pick(-40, 40),
      muted: rnd() < 0.2,
    }));
    const sortedLines = tsMod.sortPitchLinesDescending(rawLines);
    assert.deepEqual(sortedLines, leg.p7(rawLines));
    const pitchSteps = tsMod.buildPitchStepsFromLines(sortedLines, pick(55, 440));
    const state = {
      bars: safeBars,
      beatsPerBar: safeBpb,
      stepsPerBar,
      segmentCount: i % 4 === 0 ? undefined : safeSegs,
      timeGuideMarkers: guides,
      pitchLines: sortedLines,
      pitchSteps,
      zoomY: pick(1, 6),
      scrollY: pick(0, 1),
      tracks: [
        { id: 'bass', instrumentPreset: 'sample:kick-01' },
        { id: 'companion', instrumentPreset: 'saw-lead' },
        { id: 'material-base:sub1', instrumentPreset: 'raw-mat' },
      ],
    };

    assert.equal(tsMod.inferSegmentCount(state), leg.EEe(state));
    const stepPos = pick(-2, safeBars * stepsPerBar + 4);
    assert.equal(tsMod.formatStepPositionLabel(state, stepPos), leg.FEe(state, stepPos));

    const trackIds = ['bass', 'companion', 'material-base', 'material-base:sub1', 'aux'];
    const noteClasses = [undefined, 'material-base', 'material-fragment', 'melodic'];
    const note = {
      id: `n-${i}`,
      trackId: trackIds[pickInt(0, trackIds.length - 1)],
      lineId: rnd() < 0.5 ? `line-${pickInt(0, pitchCount + 2)}` : undefined,
      stepId: `step-${pickInt(0, pitchCount + 2)}`,
      channelIndex: rnd() < 0.4 ? pickInt(-2, pitchCount + 2) : Number.NaN,
      startUnit: rnd() < 0.4 ? pick(-2, safeBars * stepsPerBar + 2) : Number.NaN,
      startStep: rnd() < 0.4 ? pickInt(0, safeBars * stepsPerBar) : Number.NaN,
      startBeat: pick(0, safeBars * safeBpb),
      endBeat: pick(0.5, safeBars * safeBpb + 2),
      durationUnits: rnd() < 0.4 ? pick(-1, 10) : Number.NaN,
      lengthSteps: rnd() < 0.4 ? pickInt(1, 8) : Number.NaN,
      fadeInUnits: rnd() < 0.5 ? pick(-1, 2) : Number.NaN,
      fadeInSteps: pickInt(0, 2),
      fadeOutUnits: rnd() < 0.5 ? pick(-1, 2) : Number.NaN,
      fadeOutSteps: pickInt(0, 2),
      noteClass: noteClasses[pickInt(0, noteClasses.length - 1)],
      instrumentPresetOverride: rnd() < 0.3 ? 'sample:snare-02' : rnd() < 0.3 ? '  ' : undefined,
      renderSourceKind: rnd() < 0.25 ? 'synth-frozen-sample' : rnd() < 0.25 ? 'invalid-kind' : null,
      carrierGeometryVersion: rnd() < 0.2 ? 1 : 0,
      localField: rnd() < 0.3 ? { gain: 0.5 } : null,
    };

    assert.equal(tsMod.isMaterialNote(note), leg.fsFn(note));
    assert.equal(tsMod.isMaterialFragmentNote(note), leg.u7(note));
    assert.equal(tsMod.resolveNoteInstrumentPreset(state, note), leg._L(state, note));
    assert.equal(tsMod.resolveNoteSampleId(state, note), leg.oR(state, note));
    assert.equal(tsMod.resolveNoteRenderSourceKind(state, note), leg.f7(state, note));
    assert.deepEqual(tsMod.normalizeMelodicNote(state, note, mockSanitize), leg.QS(state, note, mockSanitize));

    const layout = tsMod.computePitchLaneViewportLayout(state, 420, 32);
    const legLayout = leg.VL(state, 420, 32);
    assert.equal(layout.bodyTop, legLayout.bodyTop);
    assert.equal(layout.bodyBottom, legLayout.bodyBottom);
    assert.deepEqual(layout.lineYs, legLayout.lineYs);
    const rect = tsMod.computeMelodicNoteRect(state, note, layout, {
      gutterW: 96,
      scrollStart: 0,
      cellW: 24,
      visibleSteps: 16,
    });
    assert.ok(rect.w >= 6 && rect.noteH >= 6 && rect.noteH <= 14);

    // Sample anchor & audible budget parity
    const slider = pick(-50, 1050);
    assert.equal(tsMod.anchorSliderToRate(slider), leg.anchorSliderToRate(slider));
    assert.equal(tsMod.sampleLengthSliderToSec(slider), leg.lenSliderToSec(slider));
    const dur = pick(0.001, 4);
    const hard = rnd() < 0.1 ? Number.NaN : pick(-10, 120);
    assert.equal(tsMod.computeSampleTailFadeSec(dur, hard), leg.tailFade(dur, hard));
    const budgetIn = {
      nominalSec: pick(0, 4),
      fadeOutSec: pick(0, 1),
      extraSec: pick(0, 1),
      maxAudibleSec: rnd() < 0.3 ? null : pick(0.05, 5),
    };
    assert.deepEqual(tsMod.computeSampleAudibleBudget(budgetIn), leg.audibleBudget(budgetIn));
  }

  // Deterministic checks for voicing, drum velocity, movement & sample settings
  assert.equal(tsMod.cycleDrumVelocity(0), 0.62);
  assert.equal(tsMod.cycleDrumVelocity(0.62), 0.86);
  assert.equal(tsMod.cycleDrumVelocity(0.86), 1);
  assert.equal(tsMod.cycleDrumVelocity(1), 0);
  assert.equal(tsMod.periodFactorForFamily('tritave'), 3);
  assert.equal(tsMod.periodFactorForFamily('octave'), 2);
  assert.deepEqual(tsMod.buildCenteredPeriodOffsets(3), [-1, 0, 1]);
  assert.equal(tsMod.stripPitchLineHzSuffix('3/2 (330.0Hz)'), '3/2');
  assert.deepEqual(tsMod.normalizeSamplePlaybackSettings({ pitchMode: 'vb-tape', speedPitchAnchor: 2, maxAudibleSec: 1.5, tailEdgeHardness: 88.4 }), {
    schemaVersion: 2,
    pitchMode: 'vb-tape',
    speedPitchAnchor: 2,
    maxAudibleSec: 1.5,
    tailEdgeHardness: 88,
  });
  assert.equal(tsMod.anchorRateToSlider(tsMod.anchorSliderToRate(750)), 750);
  assert.equal(tsMod.sampleSecToLengthSlider(tsMod.sampleLengthSliderToSec(500)), 500);
});

test('TS-MOD-19 source-manifest and consumer wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const tsIdx = manifest.indexOf('"src/ts/runtime/melodicLoopDomain.ts"');
  const bootIdx = manifest.indexOf('"src/app/forge/02_boot_and_workspace_tools.js"');
  assert.ok(tsIdx > 0 && bootIdx > tsIdx, 'TS-MOD-19 must load before 02_boot_and_workspace_tools.js');

  const tsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/melodicLoopDomain.ts'), 'utf8');
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/, 'runtime TS must have zero window.__* writes');

  const bootSrc = fs.readFileSync(path.join(ROOT, 'src/app/forge/02_boot_and_workspace_tools.js'), 'utf8');
  for (const sym of [
    '__XenTs_melodicLoopDomain.clampPatternBars',
    '__XenTs_melodicLoopDomain.normalizeMelodicNote',
    '__XenTs_melodicLoopDomain.computePitchLaneViewportLayout',
    '__XenTs_melodicLoopDomain.buildChordPreviewSlots',
    '__XenTs_melodicLoopDomain.normalizeSamplePlaybackSettings',
    '__XenTs_melodicLoopDomain.computeSampleAudibleBudget',
  ]) {
    assert.ok(bootSrc.includes(sym), `02_boot_and_workspace_tools.js must delegate ${sym}`);
  }
  for (const fn of [
    '__xenNormalizeSpeedPitchAnchor',
    '__xenAnchorSliderToRate',
    '__xenAnchorRateToSlider',
    '__mlNormalizeSamplePlaybackSettings',
    '__xenSampleTailFadeSec',
    '__xenSampleLengthSliderToSec',
    '__xenSampleSecToLengthSlider',
    '__mlSampleAudibleBudget',
  ]) {
    assert.match(
      bootSrc,
      new RegExp(`function\\s+${fn}\\s*\\(`),
      `${fn} must remain a hoisted function declaration (called by earlier IIFEs in js-010-main-bundle)`
    );
  }
});
