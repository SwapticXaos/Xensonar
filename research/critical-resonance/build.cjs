#!/usr/bin/env node
'use strict';

/**
 * Standalone Single-File HTML Builder for Klangfeld · Critical Resonance
 * Uses XenSonar's bundled esbuild (`tools/slim/node_modules/esbuild`) with zero external deps.
 */

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('../../tools/slim/node_modules/esbuild');

const DIR = __dirname;

function bundle(entry, define = {}) {
  return esbuild.buildSync({
    entryPoints: [path.join(DIR, entry)],
    bundle: true,
    format: 'iife',
    target: 'es2020',
    minify: false,
    write: false,
    define,
  }).outputFiles[0].text;
}

const workletCode = bundle('worklet.ts');
const uiCode = bundle('ui.ts', {
  __CRITICAL_WORKLET_CODE__: JSON.stringify(workletCode),
});

const template = fs.readFileSync(path.join(DIR, 'instrument.html'), 'utf8');
const html = template.replace(
  '<!--app-->',
  () => `<script>\n${uiCode.replace(/<\/script/gi, '<\\/script')}\n</script>`
);

const outFile = process.argv[2] || path.join(DIR, 'build', 'CriticalResonance.html');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html, 'utf8');
console.log(`Built ${path.relative(process.cwd(), outFile)} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
