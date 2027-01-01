'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/forge/dualDonorWorkbenchMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/rooms/04_lab_dual_donor_workbench.js');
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
    Map,
    Error,
    Uint8Array,
    Float32Array,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'dualDonorWorkbenchMath.ts' });
  return sandbox.__XenTs_dualDonorWorkbenchMath;
}

const M = loadModule();

const BASE_PLAN = {
  revision: 'aligned',
  schema: 'xensonar-dual-donor-ui-v2',
  name: 'Untitled Hybrid',
  sources: { A: null, B: null },
  regions: [],
  links: [],
  operation: 'cross',
  imprintDirection: 'A_to_B',
  remainder: 'undecided',
  updatedAt: 0,
};

test('dualDonorWorkbenchMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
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

test('dualDonorWorkbenchMath: manifest placement and bare consumer bridge', () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const sec = manifest.sources.find((s) => s.id === 'js-019-xen-room-lab');
  assert.ok(sec, 'js-019-xen-room-lab section must exist');
  const tsIdx = sec.files.indexOf('src/ts/forge/dualDonorWorkbenchMath.ts');
  const jsIdx = sec.files.indexOf('src/rooms/04_lab_dual_donor_workbench.js');
  assert.ok(tsIdx >= 0 && jsIdx > tsIdx, 'TS module must precede its JS consumer in manifest');

  const src = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.ok(src.includes('const _dd = __XenTs_dualDonorWorkbenchMath;'));
  assert.equal(src.includes('globalThis.__XenTs_dualDonorWorkbenchMath'), false);
});

test('cleanDualDonorPlan: rejects unknown schemas, clamps regions, and drops orphan or mismatched links', () => {
  assert.strictEqual(M.cleanDualDonorPlan(null, BASE_PLAN), BASE_PLAN);
  assert.strictEqual(M.cleanDualDonorPlan({ schema: 'wrong' }, BASE_PLAN), BASE_PLAN);

  const cleaned = M.cleanDualDonorPlan(
    {
      schema: 'xensonar-dual-donor-ui-v1',
      name: '  Custom  ',
      sources: {
        A: { kind: 'library', id: 'lib-1', label: 'Glass', revision: 'rev-a' },
        B: { kind: 'invalid', id: 'x', label: 'Bad' },
      },
      regions: [
        { id: 'rA', slot: 'A', x0: -0.2, x1: 0.6, y0: 0.1, y1: 1.4, feature: 'resonance' },
        { id: 'rB', slot: 'B', x0: 0.2, x1: 0.8, y0: 0.2, y1: 0.9, feature: 'bogus' },
        { id: 'rEmpty', slot: 'A', x0: 0.5, x1: 0.5, y0: 0.1, y1: 0.8, feature: 'all' },
      ],
      links: [
        { id: 'ok', a: 'rA', b: 'rB', mode: 'imprint', direction: 'B_to_A' },
        { id: 'swapped', a: 'rB', b: 'rA', mode: 'cross', direction: null },
        { id: 'orphan', a: 'rA', b: 'missing', mode: 'cross', direction: null },
      ],
      operation: 'interlock',
      imprintDirection: 'B_to_A',
      remainder: 'keep_A',
      updatedAt: 1234,
    },
    BASE_PLAN
  );

  assert.equal(cleaned.schema, BASE_PLAN.schema);
  assert.equal(cleaned.sources.A.id, 'lib-1');
  assert.equal(cleaned.sources.B, null);
  assert.equal(cleaned.regions.length, 2);
  assert.equal(cleaned.regions[0].x0, 0);
  assert.equal(cleaned.regions[0].y1, 1);
  assert.equal(cleaned.regions[1].feature, 'all');
  assert.equal(cleaned.links.length, 1);
  assert.equal(cleaned.links[0].id, 'ok');
  assert.equal(cleaned.links[0].direction, 'B_to_A');
  assert.equal(cleaned.operation, 'interlock');
  assert.equal(cleaned.remainder, 'keep_A');
});

test('computeFnv32Digest: deterministic FNV-1a output for empty and non-empty buffers', () => {
  assert.equal(M.computeFnv32Digest(new Uint8Array(0)), 'fnv32:0:811c9dc5');
  const d1 = M.computeFnv32Digest(new Uint8Array([1, 2, 3, 4]));
  const d2 = M.computeFnv32Digest(new Uint8Array([1, 2, 3, 4]));
  const d3 = M.computeFnv32Digest(new Uint8Array([1, 2, 3, 5]));
  assert.equal(d1, d2);
  assert.notEqual(d1, d3);
  assert.match(d1, /^fnv32:4:[0-9a-f]+$/);
});

test('buildAutomaticDualDonorRecipe: builds whole-A-to-whole-B pair and guards missing sources or 24-mark cap', () => {
  assert.throws(
    () => M.buildAutomaticDualDonorRecipe(BASE_PLAN, { A: null, B: null }, BASE_PLAN, 500),
    /Load both original recordings first/
  );

  const srcA = { samples: new Float32Array(512), sampleRate: 48000, duration: 1, revision: 'revA' };
  const srcB = { samples: new Float32Array(512), sampleRate: 48000, duration: 1, revision: 'revB' };
  const planWithSources = {
    ...BASE_PLAN,
    operation: 'imprint',
    imprintDirection: 'B_to_A',
    sources: {
      A: { kind: 'file', id: 'fA', label: 'A', revision: null },
      B: { kind: 'file', id: 'fB', label: 'B', revision: null },
    },
  };
  const recipe = M.buildAutomaticDualDonorRecipe(planWithSources, { A: srcA, B: srcB }, BASE_PLAN, 9999);
  assert.equal(recipe.regions.length, 2);
  assert.equal(recipe.links.length, 1);
  assert.equal(recipe.links[0].a, 'auto-A');
  assert.equal(recipe.links[0].b, 'auto-B');
  assert.equal(recipe.links[0].direction, 'B_to_A');
  assert.equal(recipe.remainder, 'linked_only');
  assert.equal(recipe.sources.A.revision, 'revA');
  assert.equal(recipe.updatedAt, 9999);

  const fullA = Array.from({ length: 24 }, (_, i) => ({
    id: 'm-' + i,
    slot: 'A',
    x0: 0.01 * i,
    x1: 0.01 * i + 0.005,
    y0: 0.1,
    y1: 0.2,
    feature: 'all',
  }));
  assert.throws(
    () => M.buildAutomaticDualDonorRecipe({ ...planWithSources, regions: fullA }, { A: srcA, B: srcB }, BASE_PLAN, 1000),
    /already has 24 marks/
  );
});

test('sliceDonorAssetPcm: returns subarray view, respects bounds, and throws on invalid or too-short assets', () => {
  assert.throws(() => M.sliceDonorAssetPcm(null, 0, 1), /no readable PCM/);
  assert.throws(() => M.sliceDonorAssetPcm({ monoSamples: new Float32Array(100), sampleRate: 48000 }, 0, 1), /too little audio/);

  const pcm = new Float32Array(48000 * 2);
  pcm[24000] = 0.75;
  const sliced = M.sliceDonorAssetPcm({ monoSamples: pcm, sampleRate: 48000 }, 0.5, 0.5);
  assert.equal(sliced.samples.length, 24000);
  assert.equal(sliced.samples[0], 0.75);
  assert.equal(sliced.samples.buffer, pcm.buffer, 'must return subarray view without copying');
  assert.equal(sliced.truncated, true);
});

test('spectrum frequency mapping, region formatting, geometry, hit-testing, numeric validation, and badges', () => {
  const sr = 48000;
  for (const f of [35, 140, 1600, 10000]) {
    const y = M.freqHzToSpectrumY(f, sr);
    const back = M.spectrumYToFreqHz(y, sr);
    assert.ok(Math.abs(back - f) < 1e-6, `round-trip failed for ${f} Hz`);
  }

  assert.equal(M.formatDualDonorRegionText({ x0: 0, x1: 1, y0: 0, y1: 1 }, null), 'Source unavailable');
  const mark = M.validateNumericRegionMark('0.1', '0.45', '140', '1600', 2.0, sr, 'texture');
  assert.equal(mark.ok, true);
  assert.equal(mark.box.feature, 'texture');
  assert.equal(M.formatDualDonorRegionText(mark.box, { duration: 2.0, sampleRate: sr }), '0.10–0.45s · 140Hz–1.6k');

  const badMark = M.validateNumericRegionMark('0.5', '0.2', '140', '1600', 2.0, sr, 'all');
  assert.equal(badMark.ok, false);

  const grid = M.computeSpectrumGridRect(600, 250);
  assert.deepEqual({ ...grid }, { left: 45, top: 8, width: 543, height: 216 });
  const p = M.computeSpectrumPointerNorm(10 + 45 + 271.5, 20 + 8 + 108, { left: 10, top: 20 }, grid);
  assert.ok(Math.abs(p.x - 0.5) < 1e-6 && Math.abs(p.y - 0.5) < 1e-6);

  const box = M.normalizeSpectrumDragBox({ x: 0.8, y: 0.7 }, { x: 0.2, y: 0.1 });
  assert.deepEqual({ ...box }, { x0: 0.2, x1: 0.8, y0: 0.1, y1: 0.7 });

  const regions = [
    { id: 'bottom', slot: 'A', x0: 0.1, x1: 0.9, y0: 0.1, y1: 0.9, feature: 'all' },
    { id: 'top', slot: 'A', x0: 0.3, x1: 0.7, y0: 0.3, y1: 0.7, feature: 'motion' },
  ];
  assert.equal(M.hitTestSpectrumRegion(regions, { x: 0.5, y: 0.5 }).id, 'top');
  assert.equal(M.hitTestSpectrumRegion(regions, { x: 0.15, y: 0.15 }).id, 'bottom');
  assert.equal(M.hitTestSpectrumRegion(regions, { x: 0.01, y: 0.01 }), null);

  const badges = M.collectRegionLinkBadges(
    [
      { id: 'l1', a: 'r1', b: 'b1', mode: 'cross', direction: null },
      { id: 'l2', a: 'r2', b: 'b1', mode: 'cross', direction: null },
      { id: 'l3', a: 'r1', b: 'b2', mode: 'imprint', direction: 'A_to_B' },
    ],
    'A',
    'r1',
    'l3'
  );
  assert.deepEqual([...badges.labels], ['01', '03']);
  assert.equal(badges.active, true);
});
