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

test('interpolations preserve braces in strings, regexes, comments and nested templates', () => {
  const source = [
    'const tags = [];',
    'const slot = (label, value) => (tags.push(label), JSON.stringify(value));',
    'const worker = ' + WORKLET_MARKER + ' `',
    ' globalThis.payload = [',
    ' ${(slot("string", "{"))},',
    ' ${slot("regexp", /}/.test("}"))},',
    ' ${slot("template", `x${6 /* } */}`)},',
    ' ${slot("comment", (() => { // }',
    '   return "ok";',
    ' })())},',
    ' ];',
    '`;',
    'globalThis.result = { worker, tags };',
  ].join('\n');

  function run(script) {
    const { worker, tags } = vm.runInNewContext(script);
    const context = {};
    vm.runInNewContext(worker, context);
    return JSON.stringify({ tags, payload: context.payload });
  }

  assert.equal(run(compactMarkedWorkletStrings(source)), run(source));
});

test('marker text in strings and line comments is ordinary source text', () => {
  const sample = 'const literal = ' + JSON.stringify(WORKLET_MARKER) +
    '; // Example: ' + WORKLET_MARKER;
  assert.equal(compactMarkedWorkletStrings(sample), sample);
});

test('all manifest JavaScript with worklet markers compacts and retains total size savings', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
  const scripts = new Set(manifest.sources.flatMap(({ files }) => files).filter(file => file.endsWith('.js')));
  let totalSaved = 0;
  let marked = 0;
  for (const rel of scripts) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (!src.includes(WORKLET_MARKER)) continue;
    marked++;
    const out = compactMarkedWorkletStrings(src);
    assert.ok(!out.includes(WORKLET_MARKER), `${rel} markers must all be processed`);
    totalSaved += Buffer.byteLength(src, 'utf8') - Buffer.byteLength(out, 'utf8');
  }
  assert.ok(marked > 0, 'found no worklet sources in the manifest');
  assert.ok(totalSaved > 35000, `Expected >35 KB saved across marked worklet sources, got ${totalSaved} B`);
});
