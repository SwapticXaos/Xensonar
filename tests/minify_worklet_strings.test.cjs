'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compactMarkedWorkletStrings, WORKLET_MARKER } = require('../tools/minify.cjs');

test('compactMarkedWorkletStrings compacts single-quoted, double-quoted, String.raw, and interpolated templates safely', () => {
  const sample = [
    `const a = ${WORKLET_MARKER} '/* comment */\\nfunction foo(x) {\\n  return x + 1;\\n}';`,
    `const b = ${WORKLET_MARKER} "// line\\nconst bar = (v) => { return v * 2; };";`,
    `const c = ${WORKLET_MARKER} String.raw\`// raw comment\nclass Demo { run() { return 42; } }\`;`,
    `const K = 7; const M = "proc"; const d = ${WORKLET_MARKER} \`// tpl\nconst n = \${K};\nregisterProcessor('\${M}', class {});\`;`,
    `${WORKLET_MARKER}\nconst e = '/* lead */\\nfunction baz() { return 9; }';`,
  ].join('\n');

  const compacted = compactMarkedWorkletStrings(sample);
  assert.ok(!compacted.includes(WORKLET_MARKER), 'marker comments must be removed after compaction');
  assert.ok(compacted.length < sample.length, 'compacted output must be smaller than source');

  const box = {};
  vm.runInNewContext(compacted + '\nglobalThis.__out = { a, b, c, d, e };', box);
  assert.doesNotThrow(() => new Function(box.__out.a));
  assert.doesNotThrow(() => new Function(box.__out.b));
  assert.doesNotThrow(() => new Function(box.__out.c));
  assert.doesNotThrow(() => new Function('registerProcessor', box.__out.d));
  assert.doesNotThrow(() => new Function(box.__out.e));
  assert.ok(box.__out.a.includes('function foo(x)'), 'identifiers must be preserved');
  assert.ok(box.__out.c.includes('class Demo'), 'class names must be preserved');
  assert.ok(box.__out.d.includes('const n=7'), 'numeric interpolation must evaluate identically');
  assert.match(box.__out.d, /registerProcessor\(["']proc["']/, 'string interpolation must evaluate identically');
  assert.ok(box.__out.e.includes('function baz()'), 'statement-leading marker must preserve identifiers');
});

test('all marked worklet/worker sources in src/ compact to valid JS and shrink significantly', () => {
  const targets = [
    'src/audio/04_wave_worklet.js',
    'src/audio/entrophon/02_worklet_and_voice_backend.js',
    'src/audio/rfl/01_resident_worklet.js',
    'src/mix/03b_one_shot_assignments_and_worker.js',
    'src/mix/03_quick_menu__before_eq-core.js',
  ];
  let totalSaved = 0;
  for (const rel of targets) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes(WORKLET_MARKER), `${rel} must contain ${WORKLET_MARKER}`);
    const out = compactMarkedWorkletStrings(src);
    assert.ok(!out.includes(WORKLET_MARKER), `${rel} markers must all be processed`);
    const saved = Buffer.byteLength(src, 'utf8') - Buffer.byteLength(out, 'utf8');
    assert.ok(saved > 1000, `${rel} should save >1 KB (saved ${saved} B)`);
    totalSaved += saved;
  }
  assert.ok(totalSaved > 35000, `Expected >35 KB saved across marked worklet sources, got ${totalSaved} B`);
});
