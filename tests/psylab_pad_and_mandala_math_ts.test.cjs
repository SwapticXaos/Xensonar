'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/psylab/psylabPadAndMandalaMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/post-oct/034b-xen-room-psylab-ui.js');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Float32Array,
    Uint8Array,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'psylabPadAndMandalaMath.ts' });
  return sandbox.__XenTs_psylabPadAndMandalaMath;
}

const M = loadModule();

const SAMPLE_PARAMS = [
  [0, 'ratioB', 'B ratio', 0.125, 16, 2, 'exp', '×', 'hydra'],
  [1, 'fmAB', 'B → A', 0, 8, 1.2, 'lin', '', 'hydra'],
  [2, 'delayFb', 'Feedback', 0, 0.99, 0.4, 'lin', '', 'spiral'],
  [3, 'level', 'Level', 0, 1, 0.75, 'lin', '', 'out'],
  [37, 'macro', 'Pad Y', 0, 1, 0, 'lin', '', 'hidden'],
];

test('psylabPadAndMandalaMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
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
});

test('psylabPadAndMandalaMath: manifest placement and bare consumer bridge', () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const sec = manifest.sources.find((s) => s.id === 'js-020c-xen-room-psylab');
  assert.ok(sec, 'js-020c-xen-room-psylab section must exist');
  const tsIdx = sec.files.indexOf('src/ts/psylab/psylabPadAndMandalaMath.ts');
  const jsIdx = sec.files.indexOf('src/post-oct/034b-xen-room-psylab-ui.js');
  assert.ok(tsIdx >= 0 && jsIdx > tsIdx, 'TS module must precede 034b UI consumer');

  const src = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.ok(src.includes('const _pm=__XenTs_psylabPadAndMandalaMath;'));
  assert.equal(src.includes('globalThis.__XenTs_psylabPadAndMandalaMath'), false);
});

test('updateMandalaPetals & stepMandalaQuality: smooths FFT petals and enforces frame-rate hysteresis', () => {
  assert.equal(M.MANDALA_QUALITY_LEVELS.length, 4);
  const spec = new Uint8Array(64).fill(255);
  const petals = new Float32Array(32);
  M.updateMandalaPetals(spec, petals, 24);
  assert.ok(Math.abs(petals[0] - 0.18) < 1e-6);
  assert.ok(Math.abs(petals[24] - 0.18) < 1e-6);

  const st = { level: 2, dt: 30, changed: 0, upAt: 1000, holdUp: 0 };
  assert.equal(M.stepMandalaQuality(st, 35, 2000), true);
  assert.equal(st.level, 1);
  assert.equal(st.holdUp, 32000, 'dropping shortly after stepping up engages 30s holdUp');

  st.dt = 14;
  assert.equal(M.stepMandalaQuality(st, 14, 10000), false, 'blocked by holdUp');
  assert.equal(M.stepMandalaQuality(st, 14, 33000), true, 'steps back up once holdUp expires');
  assert.equal(st.level, 2);
});

test('createPadGeometry, clientPointToPadLocal, resolvePadTarget, computePadIntensity: linear/log & live/piano', () => {
  for (const orient of ['live', 'piano']) {
    for (const flip of [false, true]) {
      for (const log of [false, true]) {
        const geo = M.createPadGeometry(orient, flip, log, 55, 880, 1100, 580);
        for (const f of [55, 110, 220, 440, 880]) {
          const y = geo.yOf(f);
          const back = geo.freqOf(y);
          assert.ok(Math.abs(back - f) < 1e-5, `round-trip failed (${orient}, flip=${flip}, log=${log}, f=${f})`);
        }
      }
    }
  }

  const rect = { left: 100, top: 50, width: 1100, height: 580 };
  assert.deepEqual({ ...M.clientPointToPadLocal(200, 150, rect, false) }, { x: 100, y: 100 });
  assert.deepEqual({ ...M.clientPointToPadLocal(200, 150, rect, true) }, { x: 100, y: 1000 });

  const geoLive = M.createPadGeometry('live', false, true, 55, 880, 1100, 580);
  const rows = [
    { freq: 220, manualMuted: false },
    { freq: 330, manualMuted: true },
    { freq: 440, manualMuted: false },
  ];
  const y330 = geoLive.yOf(330);
  const snapScale = M.resolvePadTarget(true, false, rows, y330, geoLive);
  assert.notEqual(snapScale.freq, 330, 'muted step skipped when cursorSnapAll is false');
  const snapAll = M.resolvePadTarget(true, true, rows, y330, geoLive);
  assert.equal(snapAll.freq, 330, 'muted step allowed when cursorSnapAll is true');
  const free = M.resolvePadTarget(false, false, rows, y330, geoLive);
  assert.ok(Math.abs(free.freq - 330) < 1e-5);

  assert.equal(M.computePadIntensity(false, 1100, 550), 0.5);
  assert.equal(M.computePadIntensity(true, 580, 0), 1);
  assert.equal(M.computePadIntensity(true, 580, 580), 0);
});

test('declutterKeyLabelLines, stepTapTempoWindow, formatPsyLabPitchReadout, computePadBackingScale, computePsyLabBounceNotes', () => {
  const kept = M.declutterKeyLabelLines(
    [
      { y: 100, hz: 220, cap: 'Q' },
      { y: 104, hz: 225, cap: 'W' },
      { y: 112, hz: 240, cap: 'E' },
      { y: 20, hz: 440, cap: '1' },
    ],
    9.5
  );
  assert.deepEqual(
    Array.from(kept, (k) => k.cap),
    ['1', 'Q', 'E']
  );

  const taps = [];
  assert.equal(M.stepTapTempoWindow(taps, 1000), null);
  assert.equal(M.stepTapTempoWindow(taps, 1500), 120);
  assert.equal(M.stepTapTempoWindow(taps, 2000), 120);
  assert.equal(M.stepTapTempoWindow(taps, 5000), null, 'gap > 2000 ms resets tap buffer');

  assert.equal(M.formatPsyLabPitchReadout(0, 440, 1200, 'ji', null, null), '');
  assert.equal(M.formatPsyLabPitchReadout(440, 440, 1200, 'ji', [{ cents: 702, label: '3/2' }], null), '440.00 Hz · 1/1 · +0 ct');
  assert.equal(
    M.formatPsyLabPitchReadout(660, 440, 1200, 'ji', [{ cents: 701.955, label: '3/2' }], null, ' !'),
    '660.00 Hz · 3/2 · +702 ct !'
  );
  assert.equal(
    M.formatPsyLabPitchReadout(440 * Math.pow(2, 7 / 12), 440, 1200, '12edo', null, { '700': '7\\12' }),
    '659.26 Hz · 7\\12 · +700 ct'
  );

  assert.equal(M.computePadBackingScale(1100, 1, 1100), 1);
  assert.equal(M.computePadBackingScale(1100, 2, 1100), 1.5);
  assert.equal(M.computePadBackingScale(1375, 1, 1100), 1.25);

  assert.deepEqual([...M.computePsyLabBounceNotes([], 220, 0)], [110]);
  const latched = [...M.computePsyLabBounceNotes([1200, 2400, 3600, 4800, 6000, 7200, 8400], 220, 0)];
  assert.equal(latched.length, 6);
  assert.ok(Math.abs(latched[0] - 2) < 1e-9);
});

test('computeMutatedPatchParams & computeMorphedPatchParams: respects locks, hidden/level guards, and delayFb <= 0.95', () => {
  const base = new Array(40).fill(0);
  base[0] = 2;
  base[1] = 1.2;
  base[2] = 0.98;
  base[3] = 0.75;
  base[37] = 0.5;

  let seq = 0;
  const fixedRng = () => {
    seq += 1;
    return seq % 2 === 1 ? 0.1 : 1.0; // triggers mutation (< 0.55) and pushes upward (+0.5)
  };
  const mut = M.computeMutatedPatchParams(base, SAMPLE_PARAMS, { hydra: true }, 1.0, 2, fixedRng);
  assert.equal(mut.moved, 1, 'only unlocked non-level non-hidden spiral param moves');
  assert.equal(mut.params[0], 2, 'locked hydra param unchanged');
  assert.equal(mut.params[3], 0.75, 'level param never mutated');
  assert.ok(mut.params[2] <= 0.95, 'delayFb capped at 0.95');

  const allLocked = M.computeMutatedPatchParams(base, SAMPLE_PARAMS, { hydra: true, spiral: true, out: true }, 1.0, 2, fixedRng);
  assert.equal(allLocked.moved, 0);

  const pA = base.slice();
  const pB = base.slice();
  pA[0] = 0.5;
  pB[0] = 8;
  pA[1] = 0;
  pB[1] = 8;
  pA[2] = 0.2;
  pB[2] = 0.8;
  const defaults = new Array(40).fill(0);
  const morphed = M.computeMorphedPatchParams(base, pA, pB, defaults, SAMPLE_PARAMS, { spiral: true }, 0.5);
  assert.ok(Math.abs(morphed[0] - 2) < 1e-6, 'exp curve geometric midpoint between 0.5 and 8 is 2');
  assert.ok(Math.abs(morphed[1] - 4) < 1e-6, 'linear midpoint between 0 and 8 is 4');
  assert.equal(morphed[2], 0.98, 'locked spiral group retains current value');
  assert.equal(morphed[37], 0, 'hidden macro stays at default 0');
});
