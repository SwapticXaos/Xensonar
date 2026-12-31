'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(ROOT, 'src/ts/wave/spectralPaintWarpAndTimbre.ts');
  const code = compileOne(tsPath);
  const ctx = {
    Math,
    Number,
    String,
    Array,
    Object,
    Float32Array,
    Float64Array,
    Date,
    RegExp,
    Error,
    isFinite
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx, { filename: 'spectralPaintWarpAndTimbre.ts' });
  return { api: ctx.__XenTs_spectralPaintWarpAndTimbre, raw: fs.readFileSync(tsPath, 'utf8') };
}

test('spectralPaintWarpAndTimbre.ts has strict zero-any source and exports all expected symbols', () => {
  const { api, raw } = loadModule();
  assert.doesNotMatch(raw, /:\s*any\b|\bas\s+any\b|<any>/, 'strict TS wave core must not use any');
  for (const name of [
    'resolveTimbrePeaks',
    'buildCleanTimbreProfile',
    'WARP_CORNERS',
    'WARP_MODES',
    'defaultStampWarp',
    'normalizeStampWarp',
    'mirrorStampWarpData',
    'isStampWarpIdentity',
    'stampWarpKey',
    'compileStampWarp',
    'stampToPcm',
    'pcmToStamp',
    'LOUPE_MS_MIN',
    'LOUPE_MS_MAX',
    'LOUPE_MS_DEF',
    'LOUPE_OCT_MIN',
    'LOUPE_OCT_MAX',
    'LOUPE_OCT_DEF',
    'buildLoupeLoopSamples'
  ]) {
    assert.ok(api[name] !== undefined, `missing export ${name}`);
  }
});

test('TS compileStampWarp handles identity, trapezoid homography, mirror symmetry, and attractor bounds cleanly', () => {
  const { api } = loadModule();
  const idWarp = api.defaultStampWarp();
  assert.equal(api.isStampWarpIdentity(idWarp), true);
  const idCompiled = api.compileStampWarp(idWarp);
  assert.equal(idCompiled.identity, true);
  const uv = { u: 0, v: 0 };
  assert.equal(idCompiled.lookup(0, 0, uv), 1);
  assert.ok(Math.abs(uv.u - 0.5) < 1e-6 && Math.abs(uv.v - 0.5) < 1e-6);

  const trap = api.normalizeStampWarp({
    A: { x: 0.12, y: 0.05 },
    B: { x: 0.88, y: 0.05 },
    C: { x: 0, y: 1 },
    D: { x: 1, y: 1 },
    bendH: 0.35,
    bendMode: 'arch',
    attrX: 0.65,
    attrY: 0.35,
    attrPull: 0.4
  });
  assert.equal(api.isStampWarpIdentity(trap), false);
  const compiled = api.compileStampWarp(trap);
  assert.equal(compiled.identity, false);
  assert.equal(compiled.outline.length, 96);
  const m = compiled.lookup(0, 0, uv);
  assert.ok(m > 0.5 && uv.u >= 0 && uv.u <= 1 && uv.v >= 0 && uv.v <= 1);

  const mirrored = api.mirrorStampWarpData(trap, 'h');
  assert.ok(Math.abs(mirrored.attrX - (1 - trap.attrX)) < 1e-6);
  assert.ok(Math.abs(mirrored.bendH + trap.bendH) < 1e-6);
});

test('TS buildLoupeLoopSamples creates seamless finite raised-cosine loop without clicks', () => {
  const { api } = loadModule();
  const sr = 48000;
  const src = new Float32Array(sr);
  for (let i = 0; i < sr; i++) src[i] = Math.sin((2 * Math.PI * 440 * i) / sr);
  const looped = api.buildLoupeLoopSamples(src, 4800, 19200, sr);
  assert.equal(looped.length, 14400);
  for (let i = 0; i < looped.length; i++) {
    assert.ok(Number.isFinite(looped[i]), `non-finite sample at ${i}`);
  }
  const seamJump = Math.abs(looped[0] - looped[looped.length - 1]);
  assert.ok(seamJump < 0.12, `loupe seam jump too large: ${seamJump}`);
});

test('typecheck_app.cjs covers 100% of js-* sections in source-manifest.json', () => {
  const tc = fs.readFileSync(path.join(ROOT, 'tools/typecheck_app.cjs'), 'utf8');
  assert.match(tc, /isScriptSection\s*=\s*\(id\)\s*=>\s*\/\^js-\/\.test\(id\)/);
  assert.doesNotMatch(tc, /\/\^js-\(01\[5-9\]\|020\)\//);
});
