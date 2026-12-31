'use strict';
const path = require('node:path');
let esbuild;
try { esbuild = require('../../tools/slim/node_modules/esbuild'); } catch { esbuild = require('esbuild'); }
exports.load = (file) => {
  const code = esbuild.buildSync({ entryPoints: [path.join(__dirname, file)], bundle: true, write: false, platform: 'node', format: 'cjs' }).outputFiles[0].text;
  const m = { exports: {} };
  new Function('require', 'module', 'exports', code)(require, m, m.exports);
  return m.exports;
};
exports.cents = (a, b) => 1200 * Math.log2(a / b);
