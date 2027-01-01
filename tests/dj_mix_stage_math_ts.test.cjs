'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/live/djMixStageMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/ui/07_dj_mix_stage.js');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');
const BARREL_PATH = path.join(ROOT, 'src/ts/index.ts');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Error,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'djMixStageMath.ts' });
  return sandbox.__XenTs_djMixStageMath;
}

const M = loadModule();
const plain = (v) => JSON.parse(JSON.stringify(v));

test('djMixStageMath: zero-any, zero-DOM, zero-WebAudio source hygiene & wiring', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(
    /\b(window|document|HTMLElement|AudioContext|CanvasRenderingContext2D|localStorage)\b/.test(stripped),
    false,
    'module must remain pure'
  );

  const consumer = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.match(consumer, /__XenTs_djMixStageMath/);
  assert.equal(/globalThis\.__XenTs_djMixStageMath/.test(consumer), false);

  const manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  assert.match(manifest, /"src\/ts\/live\/djMixStageMath\.ts"/);

  const barrel = fs.readFileSync(BARREL_PATH, 'utf8');
  assert.match(barrel, /export \* as djMixStageMath from '\.\/live\/djMixStageMath'/);
});

test('djMixStageMath: cleanEqCurve validates length 360 and clamps to [-1, 1]', () => {
  assert.equal(M.cleanEqCurve(null), null);
  assert.equal(M.cleanEqCurve([0, 0]), null);
  const raw = Array.from({ length: 360 }, (_, i) => (i === 0 ? -3.5 : i === 1 ? 2.4 : i === 2 ? Number.NaN : 0.25));
  const cleaned = Array.from(M.cleanEqCurve(raw));
  assert.equal(cleaned.length, 360);
  assert.equal(cleaned[0], -1);
  assert.equal(cleaned[1], 1);
  assert.equal(cleaned[2], 0);
  assert.equal(cleaned[3], 0.25);
});

test('djMixStageMath: cleanDeskScene & cleanDeskState sanitize routing, allowlist, cues, and scenes', () => {
  const curveA = Array.from({ length: 360 }, () => 0.2);
  const curveB = Array.from({ length: 360 }, () => -0.4);
  const allow = new Set(['d1', 'd2']);
  const desk = plain(
    M.cleanDeskState(
      {
        crossfade: 1.8,
        curve: 'cut',
        buses: { d1: 'A', d2: 'INVALID', d3: 'B' },
        baseVolumes: { d1: 1.8, d2: -0.5, d3: 0.7 },
        muted: { d1: 1, d2: false, d3: true },
        soloId: 'd3',
        fadeUnit: 'cycle',
        quantizeFade: 1,
        linkEqMorph: true,
        cues: {
          d1: [4, -1, 5000, 12.5],
          d2: [null, null, null, null],
          d3: [8, null, null, null],
        },
        scenes: [
          {
            crossfade: 0.25,
            curve: 'linear',
            buses: { d1: 'B' },
            baseVolumes: { d1: 0.8 },
            muted: {},
            soloId: 'd1',
            eqSnapshots: {
              d1: { a: curveA, b: curveB, morph: 0.6, enabled: false },
              d2: { a: [0], b: curveB, morph: 0.5 },
            },
          },
          null,
        ],
      },
      allow
    )
  );

  assert.equal(desk.crossfade, 1);
  assert.equal(desk.curve, 'cut');
  assert.deepEqual(desk.buses, { d1: 'A' });
  assert.deepEqual(desk.baseVolumes, { d1: 1.5, d2: 0 });
  assert.deepEqual(desk.muted, { d1: true });
  assert.equal(desk.soloId, null);
  assert.equal(desk.fadeUnit, 'cycle');
  assert.equal(desk.quantizeFade, true);
  assert.equal(desk.linkEqMorph, true);
  assert.deepEqual(desk.cues, { d1: [4, null, null, 12.5] });
  assert.equal(desk.scenes.length, 4);
  assert.equal(desk.scenes[0].soloId, 'd1');
  assert.equal(desk.scenes[0].eqSnapshots.d1.enabled, false);
  assert.equal(desk.scenes[0].eqSnapshots.d1.morph, 0.6);
  assert.equal(desk.scenes[0].eqSnapshots.d2, undefined);
  assert.equal(desk.scenes[1], null);
  assert.equal(desk.scenes[3], null);
});

test('djMixStageMath: buildDeskPayload & parseSavedDeskView migrate legacy activeTab', () => {
  const payload = plain(
    M.buildDeskPayload(
      {
        crossfade: 0.4,
        curve: 'smooth',
        buses: { a: 'A', b: 'B' },
        baseVolumes: { a: 0.9, b: 0.5 },
        muted: { a: false, b: true },
        soloId: 'a',
        fadeUnit: 'sec',
        quantizeFade: false,
        linkEqMorph: true,
        cues: { a: [1, null, null, null], b: [2, null, null, null] },
        scenes: [null, null, null, null],
      },
      new Set(['a'])
    )
  );
  assert.deepEqual(payload.buses, { a: 'A' });
  assert.deepEqual(payload.muted, {});
  assert.deepEqual(payload.cues, { a: [1, null, null, null] });

  const legacyView = plain(
    M.parseSavedDeskView({
      activeTab: 'buses',
      monitorMode: 'time',
      crateOpen: false,
      crateTab: 'library',
    })
  );
  assert.deepEqual(legacyView, {
    showTracks: false,
    showBuses: { rootFollow: true, bass: true, drum: true },
    monitorMode: 'time',
    crateOpen: false,
    crateTab: 'library',
  });
});

test('djMixStageMath: planMorphTimeWindow quantizes to next 4-beat bar and honors beats vs ms', () => {
  const bpm = 120;
  const beatAt = (t) => (t * bpm) / 60;
  const timeAt = (b) => (b * 60) / bpm;

  const w1 = plain(M.planMorphTimeWindow(1.0, beatAt, timeAt, { quantize: true, beats: 8 }));
  // t0 = 1.03s -> beat 2.06 -> ceil(2.06 / 4) * 4 = beat 4 -> 2.0s; + 8 beats = beat 12 -> 6.0s
  assert.ok(Math.abs(w1.t0 - 2.0) < 1e-9);
  assert.ok(Math.abs(w1.t1 - 6.0) < 1e-9);

  const w2 = plain(M.planMorphTimeWindow(5.0, beatAt, timeAt, { quantize: false, ms: 50 }));
  // lead 0.03 -> t0 = 5.03; min duration 0.12 -> t1 = 5.15
  assert.ok(Math.abs(w2.t0 - 5.03) < 1e-9);
  assert.ok(Math.abs(w2.t1 - 5.15) < 1e-9);
});

test('djMixStageMath: linked EQ morph, scene volume interpolation, and external volume adoption', () => {
  assert.equal(M.computeLinkedEqMorphTarget('A', 0.35), 0.35);
  assert.ok(Math.abs(M.computeLinkedEqMorphTarget('B', 0.35) - 0.65) < 1e-9);
  assert.equal(M.computeLinkedEqMorphTarget('THRU', 0.35), null);

  const vols = plain(
    M.computeSceneVolumesAt(['a', 'b', 'c'], { a: 0.2, c: 0.5 }, { a: 1.0, b: 0.8 }, 0.5)
  );
  assert.ok(Math.abs(vols.a - 0.6) < 1e-9);
  assert.ok(Math.abs(vols.b - 0.8) < 1e-9);
  assert.equal(vols.c, 0.5);

  // Within deadband
  assert.deepEqual(plain(M.resolveAdoptedBaseVolume(0.8, 0.4, 0.402, 0.5, false)), {
    wroteChanged: false,
    nextBase: null,
  });
  // Unobservable when crossfaded out (mult < 0.05)
  assert.deepEqual(plain(M.resolveAdoptedBaseVolume(0.8, 0.01, 0.02, 0.02, false)), {
    wroteChanged: true,
    nextBase: null,
  });
  // External change adopted and clamped for primary (max 1) vs layer (max 1.5)
  assert.deepEqual(plain(M.resolveAdoptedBaseVolume(0.5, 0.25, 0.7, 0.5, true)), {
    wroteChanged: true,
    nextBase: 1,
  });
  assert.deepEqual(plain(M.resolveAdoptedBaseVolume(0.5, 0.25, 0.7, 0.5, false)), {
    wroteChanged: true,
    nextBase: 1.4,
  });
});

test('djMixStageMath: SVG EQ curve paths, rotary knob geometry, and formatters', () => {
  const flat = Array.from({ length: 360 }, () => 0);
  const boost = Array.from({ length: 360 }, () => 1);
  const openPath = M.curveArrayToSvgPath(flat, 100, 40, false);
  assert.ok(openPath.startsWith('M0.0,20.0 '));
  assert.equal(openPath.endsWith('Z'), false);

  const closedPath = M.curveConfigToSvgPath({ a: flat, b: boost, morph: 0.5, enabled: true }, 100, 40, true);
  assert.ok(closedPath.startsWith('M0.0,11.4 '));
  assert.ok(closedPath.endsWith('L100.0,20.0 L0,20.0 Z'));

  const disabledPath = M.curveConfigToSvgPath({ a: boost, b: boost, morph: 1, enabled: false }, 100, 40, false);
  assert.ok(disabledPath.startsWith('M0.0,20.0 '));

  const knob = plain(M.computeRotaryKnobGeometry(0.5, -1, 1, 0));
  assert.equal(knob.norm, 0.75);
  assert.equal(knob.zeroNorm, 0.5);
  assert.equal(knob.angle, 67.5);
  assert.equal(knob.zeroAngle, 0);
  assert.ok(knob.trackPath.startsWith('M'));
  assert.ok(knob.activePath.startsWith('M'));

  const atDefault = plain(M.computeRotaryKnobGeometry(0, -1, 1, 0));
  assert.equal(atDefault.activePath, '');

  assert.equal(M.formatDjCents(0.2), '0c');
  assert.equal(M.formatDjCents(12.6), '+13c');
  assert.equal(M.formatDjCents(-7.2), '-7c');
  assert.equal(M.formatDjPan(0.01), 'C');
  assert.equal(M.formatDjPan(-0.5), 'L50');
  assert.equal(M.formatDjPan(0.84), 'R84');
  assert.equal(M.formatDjPct(-0.2), '0%');
  assert.equal(M.formatDjPct(0.736), '74%');
});
