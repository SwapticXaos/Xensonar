#!/usr/bin/env node
'use strict';
const fs = require('node:fs'), path = require('node:path');
const esbuild = require('../../tools/slim/node_modules/esbuild');
const bundle = (file, define = {}) => esbuild.buildSync({ entryPoints: [path.join(__dirname, file)], bundle: true, format: 'iife', target: 'es2020', write: false, define, charset: 'utf8' }).outputFiles[0].text;
const ui = bundle('ui.ts', { __WORKLET__: JSON.stringify(bundle('worklet.ts')) });
const html = fs.readFileSync(path.join(__dirname, 'instrument.html'), 'utf8').replace('<!--app-->', () => `<script>\n${ui.replace(/<\/script/gi, '<\\/script')}</script>`);
fs.mkdirSync(path.join(__dirname, 'build'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'build/Schwebwerk.html'), html);
console.log(`build/Schwebwerk.html ${(html.length / 1024).toFixed(0)} KB`);
