'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('../tools/slim/node_modules/esbuild');

const ROOT = path.resolve(__dirname, '..');

function loadTs(relPath) {
  const code = esbuild.buildSync({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
  }).outputFiles[0].text;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', code)(require, mod, mod.exports);
  return mod.exports;
}

test('sector wave launcher guards audio when sectorPulses cap is full and rate-limits OS key-repeat', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/rhythm/04_workspace_and_transport.js'), 'utf8');
  assert.match(src, /if \(refs\.sectorPulses\.length >= cap\)[\s\S]{0,140}capped:\s*true/);
  assert.match(src, /function J2e\([\s\S]{0,260}if \(n\.capped\) return n;[\s\S]{0,40}return V9\(e, n\);/);
  assert.match(src, /__XEN_DIRECTED_PULSE_REPEAT_MIN_MS\s*=\s*95/);
  assert.match(src, /if \(event\?\.repeat && nowMs - __xenLastDirectedPulseRepeatMs < __XEN_DIRECTED_PULSE_REPEAT_MIN_MS\)/);

  const canvasSrc = fs.readFileSync(path.join(ROOT, 'src/rhythm/03b_drum_agents_and_canvas_ui.js'), 'utf8');
  const renderBlock = canvasSrc.slice(canvasSrc.indexOf('for (let si = 0; si < n.sectorPulses.length; si++)'), canvasSrc.indexOf('function H2e('));
  assert.doesNotMatch(renderBlock, /t\.save\(\)/, 'sector pulse render loop must not call t.save() per pulse per frame');
  assert.doesNotMatch(renderBlock, /t\.restore\(\)/, 'sector pulse render loop must not call t.restore() per pulse per frame');
});

test('Schwebwerk host reuses pitch-bucketed voice slots for rapid gated sector waves', () => {
  const hostSrc = fs.readFileSync(path.join(ROOT, 'src/ts/schwebwerk/host.ts'), 'utf8');
  assert.match(hostSrc, /wave:sector@\$\{Math\.round\(24 \* Math\.log2\(first\)\)\}/);
});

test('Schwebwerk engine (Radix-2 FFT) stays fast and click/NaN-free', () => {
  const { Engine, BLOCK } = loadTs('src/ts/schwebwerk/engine.ts');
  const { FACTORY, toEngine } = loadTs('src/ts/schwebwerk/sounds.ts');
  assert.ok(BLOCK === 32 || BLOCK === 64, `unexpected Schwebwerk BLOCK: ${BLOCK}`);

  const gahjer = FACTORY.find((f) => f.name === 'Gahjer World');
  const e = new Engine(48000, toEngine(gahjer.params, 220));
  for (let i = 0; i < 12; i++) e.noteOn(i, 110 * 2 ** ((i * 3) / 31), 0.7);
  const o = Array.from({ length: 6 }, () => new Float32Array(128));
  const inputs = [[new Float32Array(128)], [new Float32Array(128)]];

  // Warmup
  for (let b = 0; b < 50; b++) e.renderHands(o, 0, 128, inputs);

  const t0 = performance.now();
  let peak = 0;
  for (let b = 0; b < 375; b++) {
    e.renderHands(o, 0, 128, inputs);
    for (let i = 0; i < 128; i++) {
      const a = Math.abs(o[0][i]);
      assert.ok(Number.isFinite(a), 'non-finite output sample');
      if (a > peak) peak = a;
    }
  }
  const msPerSec = performance.now() - t0;
  assert.ok(peak > 0.01 && peak <= 1.0, `unexpected Gahjer World peak: ${peak}`);
  assert.ok(msPerSec < 500, `Gahjer World 12v regressed beyond budget: ${msPerSec.toFixed(1)} ms/s`);

  // view() must reuse pooled arrays without throwing (Gahjer World spawns companion voices up to 20)
  const v1 = e.view();
  const v2 = e.view();
  assert.ok(v1.length >= 12 && v1.length === v2.length);
});

test('desktop.yml filters dist/* to regular files before gh release upload/create', () => {
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/desktop.yml'), 'utf8');
  assert.match(wf, /RELEASE_FILES=\(\)/);
  assert.match(wf, /\[ -f "\$f" \] && RELEASE_FILES\+=\("\$f"\)/);
  assert.match(wf, /gh release upload "\$TAG" "\$\{RELEASE_FILES\[@\]\}" --clobber/);
  assert.match(wf, /gh release create "\$TAG" "\$\{RELEASE_FILES\[@\]\}"/);
  assert.doesNotMatch(wf, /gh release (upload|create) "\$TAG" dist\/\*/);
});
