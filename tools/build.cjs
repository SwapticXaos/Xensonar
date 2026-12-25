#!/usr/bin/env node
'use strict';
/* BUILD-ONE-01: Single canonical build pipeline for XenSonar: sections from source-manifest.json, TypeScript modules via
 * tools/ts_module.cjs (multi-TS sections bundled into one shared esbuild __XenCore subbundle with tree-shaking),
 * compaction via tools/minify.cjs. Both helpers use esbuild 0.25.10 (tools/slim, else the root package.json
 * pins the same version). `tools/build.py` is a thin compatibility wrapper delegating directly to this script so CI, scripts,
 * AI Studio, and server.js always share one exact pipeline. Do not replace this with a separate esbuild pipeline: a different
 * esbuild version or option set yields a different index.html. Check: `node tools/build.cjs --check`. */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { compileOne, compileBundle } = require('./ts_module.cjs');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');
const SEP = '\u2063';

function compileTsModule(filePath) {
  return execFileSync(process.execPath, [path.join(__dirname, 'ts_module.cjs'), filePath], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

function compileTsBatch(filePaths) {
  if (!filePaths.length) return Object.create(null);
  const raw = execFileSync(process.execPath, [path.join(__dirname, 'ts_module.cjs'), '--batch', ...filePaths], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(raw);
}

function compileTsBundle(filePaths, globalName) {
  if (!filePaths.length) return '';
  return execFileSync(
    process.execPath,
    [path.join(__dirname, 'ts_module.cjs'), '--bundle', globalName, ...filePaths],
    {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }
  );
}

function sectionBundleGlobalName(sectionId) {
  if (sectionId === 'js-010-main-bundle') return '__XenCore';
  return '__XenCore_' + String(sectionId).replace(/[^A-Za-z0-9_]/g, '_');
}

function readSectionFiles(sectionId, files, tsCache = null, sectionBundles = null, useBatchTs = true) {
  const tsAbsFiles = [];
  for (const rel of files) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Missing source file in source-manifest.json: ${rel}`);
    }
    if (rel.endsWith('.ts')) {
      tsAbsFiles.push(abs);
    }
  }

  let bundledCode = null;
  let emittedBundle = false;
  if (tsAbsFiles.length >= 2) {
    if (sectionBundles && Object.prototype.hasOwnProperty.call(sectionBundles, sectionId)) {
      bundledCode = sectionBundles[sectionId];
    } else {
      const globalName = sectionBundleGlobalName(sectionId);
      bundledCode = useBatchTs
        ? compileTsBundle(tsAbsFiles, globalName)
        : compileBundle(tsAbsFiles, globalName);
    }
  }

  return files
    .map((rel) => {
      const abs = path.join(ROOT, rel);
      if (rel.endsWith('.ts')) {
        if (bundledCode !== null) {
          if (!emittedBundle) {
            emittedBundle = true;
            return bundledCode;
          }
          return '';
        }
        if (tsCache && Object.prototype.hasOwnProperty.call(tsCache, abs)) {
          return tsCache[abs];
        }
        return useBatchTs ? compileTsModule(abs) : compileOne(abs);
      }
      return fs.readFileSync(abs, 'utf8');
    })
    .join('');
}

function stripDiagScriptElement(html, marker) {
  const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`[ \\t]*<script\\b[^>]*>${escaped}<\\/script>[ \\t]*\\n?`, 'g');
  let count = 0;
  const next = html.replace(pattern, () => {
    count += 1;
    return '';
  });
  if (count !== 1) {
    throw new Error(`diagnostic section must sit alone in its own <script> element: ${marker}`);
  }
  return next;
}

function compactHtml(html) {
  return execFileSync(process.execPath, [path.join(__dirname, 'minify.cjs')], {
    input: Buffer.from(html, 'utf8'),
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

function buildHtml(options = {}) {
  const includeDiag = Boolean(options.diag);
  const includeProbe = Boolean(options.probe);
  const plain = Boolean(options.plain);
  const check = Boolean(options.check);
  const useBatchTs = options.batchTs !== false;

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const templatePath = path.join(ROOT, manifest.template || 'src/index.template.html');
  let html = fs.readFileSync(templatePath, 'utf8');

  const secMap = new Map(manifest.sources.map((s) => [s.id, [...s.files]]));
  let probeCfg = null;
  if (includeProbe) {
    probeCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/probe/probe.json'), 'utf8'));
    for (const [sid, extra] of Object.entries(probeCfg.append || {})) {
      secMap.set(sid, [...(secMap.get(sid) || []), ...extra]);
    }
  }

  let tsCache = null;
  const sectionBundles = Object.create(null);
  if (useBatchTs) {
    const singleTsFiles = [];
    const seenTs = new Set();
    for (const section of manifest.sources) {
      if (section.diag && !includeDiag) continue;
      const sectionFiles = secMap.get(section.id) || section.files;
      const sectionTs = [];
      for (const rel of sectionFiles) {
        if (!rel.endsWith('.ts')) continue;
        const abs = path.join(ROOT, rel);
        if (!fs.existsSync(abs)) {
          throw new Error(`Missing source file in source-manifest.json: ${rel}`);
        }
        sectionTs.push(abs);
      }
      if (sectionTs.length >= 2) {
        sectionBundles[section.id] = compileTsBundle(sectionTs, sectionBundleGlobalName(section.id));
      } else if (sectionTs.length === 1 && !seenTs.has(sectionTs[0])) {
        seenTs.add(sectionTs[0]);
        singleTsFiles.push(sectionTs[0]);
      }
    }
    tsCache = compileTsBatch(singleTsFiles);
  }

  for (const section of manifest.sources) {
    const marker = `${SEP}XEN-SECTION:${section.id}${SEP}`;
    if (!html.includes(marker)) {
      throw new Error(`Template marker not found for section: ${section.id}`);
    }
    if (section.diag && !includeDiag) {
      html = stripDiagScriptElement(html, marker);
      continue;
    }
    const content = readSectionFiles(
      section.id,
      secMap.get(section.id) || section.files,
      tsCache,
      sectionBundles,
      useBatchTs
    );
    html = html.replace(marker, () => content);
  }

  if (html.includes(SEP)) {
    throw new Error('unresolved template token');
  }

  if (!plain) {
    html = compactHtml(html);
  }

  let outRel = includeProbe
    ? probeCfg.output
    : includeDiag
      ? 'dist/XenSonar_DIAG.html'
      : (manifest.output || 'index.html');
  if (plain) {
    outRel = (outRel.startsWith('dist/') ? outRel : 'dist/XenSonar.html').replace('.html', '_PLAIN.html');
  }

  const outPath = path.join(ROOT, outRel);
  const data = Buffer.from(html, 'utf8');
  const sha = crypto.createHash('sha256').update(data).digest('hex');

  if (check) {
    const ok = fs.existsSync(outPath) && fs.readFileSync(outPath).equals(data);
    return { outPath, bytes: data.length, sha, ok };
  }

  if (includeProbe || includeDiag || plain) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
  }
  fs.writeFileSync(outPath, data);
  return { outPath, bytes: data.length, sha, ok: true };
}

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  const res = buildHtml({
    diag: args.has('--diag'),
    probe: args.has('--probe'),
    plain: args.has('--plain'),
    check: args.has('--check'),
  });
  if (args.has('--check')) {
    console.log(`${res.ok ? 'OK' : 'MISMATCH'} ${res.bytes} bytes sha256 ${res.sha}`);
    process.exit(res.ok ? 0 : 1);
  }
  console.log(`${path.basename(res.outPath)} ${res.bytes} bytes sha256 ${res.sha}`);
}

module.exports = { buildHtml, sectionBundleGlobalName };
