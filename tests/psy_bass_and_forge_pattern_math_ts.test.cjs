'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/live/psyBassAndForgePatternMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/runtime/instrument/12_rhythm_and_bass_editor.js');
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
  vm.runInContext(code, sandbox, { filename: 'psyBassAndForgePatternMath.ts' });
  return sandbox.__XenTs_psyBassAndForgePatternMath;
}

const M = loadModule();
const plain = (v) => JSON.parse(JSON.stringify(v));

const CALM_DESC = {
  cohesion: 0.4,
  turbulence: 0.2,
  crystallization: 0.4,
  pressure: 0.3,
  fracture: 0.1,
  orbitality: 0.3,
  recurrence: 0.7,
};

test('psyBassAndForgePatternMath: zero-any, zero-DOM, zero-WebAudio source hygiene & wiring', () => {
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
  assert.match(consumer, /__XenTs_psyBassAndForgePatternMath/);
  assert.equal(/globalThis\.__XenTs_psyBassAndForgePatternMath/.test(consumer), false);

  const manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  assert.match(manifest, /"src\/ts\/live\/psyBassAndForgePatternMath\.ts"/);

  const barrel = fs.readFileSync(BARREL_PATH, 'utf8');
  assert.match(
    barrel,
    /export \* as psyBassAndForgePatternMath from '\.\/live\/psyBassAndForgePatternMath'/
  );
});

test('psyBassAndForgePatternMath: createMulberry32Rng is deterministic in [0, 1)', () => {
  const a = M.createMulberry32Rng(123456);
  const b = M.createMulberry32Rng(123456);
  for (let i = 0; i < 16; i++) {
    const va = a();
    const vb = b();
    assert.equal(va, vb);
    assert.ok(va >= 0 && va < 1);
  }
});

test('psyBassAndForgePatternMath: computePsyRatioFromSemitones keeps 12-EDO or snaps to nearest tuning degree', () => {
  // Classic mode stays 12-EDO
  const classic = M.computePsyRatioFromSemitones(7, -2, 'classic-semitone', [0, 386.31, 701.955], 1200);
  assert.ok(Math.abs(classic - Math.pow(2, (7 - 24) / 12)) < 1e-12);

  // Follow-grid snaps 7 semitones (700c) at octave -2 (-2400c) to pure fifth (-2400 + 701.955 = -1698.045c)
  const snapped = M.computePsyRatioFromSemitones(7, -2, 'follow-grid', [0, 386.31, 701.955], 1200);
  const expected = Math.pow(2, (-2400 + 701.955) / 1200);
  assert.ok(Math.abs(snapped - expected) < 1e-12);

  // Non-octave period (Bohlen-Pierce 1901.955c) snaps across period boundary
  const bpPeriod = 1901.955;
  const bpSnapped = M.computePsyRatioFromSemitones(0, 0, 'follow-grid', [0, 146.3, 292.6], bpPeriod);
  assert.ok(Math.abs(bpSnapped - 1) < 1e-12);

  // Invalid grid falls back to 12-EDO
  const fallback = M.computePsyRatioFromSemitones(5, -1, 'follow-grid', [], 1200);
  assert.ok(Math.abs(fallback - Math.pow(2, (5 - 12) / 12)) < 1e-12);
});

test('psyBassAndForgePatternMath: selectPsyBassStyle & buildPsyBassSteps cover all 5 styles and 16/32 steps', () => {
  assert.equal(M.selectPsyBassStyle(CALM_DESC, 0.05, () => 0.9), 'classicOffbeat');
  assert.equal(
    M.selectPsyBassStyle({ ...CALM_DESC, fracture: 0.8, turbulence: 0.7 }, 0.5, () => 0.6),
    'gallop'
  );
  assert.equal(
    M.selectPsyBassStyle({ ...CALM_DESC, fracture: 0.8, turbulence: 0.7 }, 0.5, () => 0.2),
    'darkForest'
  );
  assert.equal(
    M.selectPsyBassStyle({ ...CALM_DESC, orbitality: 0.75, recurrence: 0.3 }, 0.5, () => 0.5),
    'tripletGhost'
  );
  assert.equal(
    M.selectPsyBassStyle({ ...CALM_DESC, cohesion: 0.75, pressure: 0.7 }, 0.5, () => 0.5),
    'rolling'
  );

  for (const style of ['classicOffbeat', 'rolling', 'gallop', 'tripletGhost', 'darkForest']) {
    const steps16 = plain(M.buildPsyBassSteps(style, 16, 0.8, M.createMulberry32Rng(42)));
    const steps32 = plain(M.buildPsyBassSteps(style, 32, 0.8, M.createMulberry32Rng(42)));
    assert.equal(steps16.length, 16);
    assert.equal(steps32.length, 32);
    assert.ok(steps16.some((s) => s.active), `${style} 16-step must have active steps`);
    assert.ok(steps32.some((s) => s.active), `${style} 32-step must have active steps`);
  }
});

test('psyBassAndForgePatternMath: generatePsyBassBar is deterministic and attaches pitchRatio to active steps', () => {
  const req = {
    barIndex: 3,
    seed: 98765,
    stepCount: 16,
    rootHz: 55,
    baseSwing: 0.08,
    density: 0.65,
    styleMorph: 0.5,
    descriptors: { ...CALM_DESC, cohesion: 0.7, pressure: 0.65 },
    pitchMode: 'follow-grid',
    tuningId: 'ji',
  };
  const jiSteps = [0, 203.91, 386.31, 498.04, 701.955, 884.36, 1088.27];
  const barA = plain(M.generatePsyBassBar(req, jiSteps, 1200));
  const barB = plain(M.generatePsyBassBar(req, jiSteps, 1200));
  assert.deepEqual(barA, barB);
  assert.equal(barA.style, 'rolling');
  assert.equal(barA.pitchMode, 'follow-grid');
  assert.equal(barA.tuningId, 'ji');
  assert.equal(barA.steps.length, 16);
  for (const step of barA.steps) {
    if (step.active) {
      assert.equal(typeof step.pitchRatio, 'number');
      assert.ok(step.pitchRatio > 0);
    } else {
      assert.equal(step.pitchRatio, undefined);
    }
  }
});

test('psyBassAndForgePatternMath: Rhythm Forge palettes, drum/bass builders, and generateForgeRhythmBar', () => {
  assert.deepEqual(Array.from(M.selectForgeRatioPalette(CALM_DESC, 'fractured')), [
    1,
    7 / 6,
    11 / 8,
    3 / 2,
    7 / 4,
  ]);
  assert.deepEqual(Array.from(M.selectForgeRatioPalette(CALM_DESC, 'braided')), [
    1,
    10 / 9,
    5 / 4,
    3 / 2,
    5 / 3,
  ]);
  assert.deepEqual(
    Array.from(M.selectForgeRatioPalette({ ...CALM_DESC, pressure: 0.7, crystallization: 0.2 }, 'rooted')),
    [1, 16 / 15, 6 / 5, 4 / 3, 8 / 5]
  );
  assert.deepEqual(Array.from(M.selectForgeRatioPalette(CALM_DESC, 'rooted')), [
    1,
    9 / 8,
    6 / 5,
    4 / 3,
    3 / 2,
  ]);

  const req = {
    barIndex: 2,
    seed: 555111,
    rootHz: 65.41,
    baseSwing: 0.5,
    descriptors: { ...CALM_DESC, pressure: 0.65, fracture: 0.55, turbulence: 0.5, orbitality: 0.65 },
    flavor: 'braided',
  };
  const forgeA = plain(M.generateForgeRhythmBar(req));
  const forgeB = plain(M.generateForgeRhythmBar(req));
  assert.deepEqual(forgeA, forgeB);
  assert.equal(forgeA.kick.length, 16);
  assert.equal(forgeA.snare.length, 16);
  assert.equal(forgeA.hat.length, 16);
  assert.equal(forgeA.bass.length, 16);
  assert.ok(forgeA.bass.some((s) => s.active));
  assert.ok(forgeA.swing >= 0 && forgeA.swing <= 1);
  assert.ok(forgeA.noteLength >= 0 && forgeA.noteLength <= 1);
  assert.equal(forgeA.rootHz, 65.41);
});
