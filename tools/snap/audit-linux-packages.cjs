#!/usr/bin/env node
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
let runtimeDir = '';
let engineFile = '';
const packageFiles = [];

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--runtime' && i + 1 < args.length) {
    runtimeDir = args[++i];
  } else if (arg === '--engine' && i + 1 < args.length) {
    engineFile = args[++i];
  } else {
    packageFiles.push(arg);
  }
}

function fmtMiB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function walkFiles(rootDir) {
  const out = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile()) {
        const st = fs.statSync(full);
        out.push({ path: full, rel: path.relative(rootDir, full).split(path.sep).join('/'), size: st.size });
      }
    }
  }
  return out;
}

const pkgRows = [];
for (const file of packageFiles) {
  if (!fs.existsSync(file)) continue;
  const st = fs.statSync(file);
  pkgRows.push({ name: path.basename(file), size: st.size });
}

let engineSize = null;
if (engineFile && fs.existsSync(engineFile)) {
  engineSize = fs.statSync(engineFile).size;
}

let runtimeFiles = [];
let runtimeTotal = 0;
const dupGroups = [];
const dupMinBytes = 64 * 1024;

if (runtimeDir && fs.existsSync(runtimeDir)) {
  runtimeFiles = walkFiles(runtimeDir);
  runtimeTotal = runtimeFiles.reduce((sum, f) => sum + f.size, 0);

  const bySize = new Map();
  for (const f of runtimeFiles) {
    if (f.size < dupMinBytes) continue;
    const list = bySize.get(f.size) || [];
    list.push(f);
    bySize.set(f.size, list);
  }
  for (const [size, group] of bySize.entries()) {
    if (group.length < 2) continue;
    const byHash = new Map();
    for (const f of group) {
      const hash = crypto.createHash('sha256').update(fs.readFileSync(f.path)).digest('hex');
      const list = byHash.get(hash) || [];
      list.push(f.rel);
      byHash.set(hash, list);
    }
    for (const [hash, rels] of byHash.entries()) {
      if (rels.length >= 2) {
        dupGroups.push({ hash: hash.slice(0, 12), size, wasted: size * (rels.length - 1), files: rels.sort() });
      }
    }
  }
  dupGroups.sort((a, b) => b.wasted - a.wasted);
}

console.log('=== XenSonar Linux Package Size Audit ===');
if (pkgRows.length > 0) {
  console.log('\nArtifacts:');
  for (const row of pkgRows) {
    console.log(`  ${row.name.padEnd(56)} ${fmtMiB(row.size).padStart(10)} (${row.size.toLocaleString('en-US')} bytes)`);
  }
}
if (engineSize !== null) {
  console.log(`\nXenSonar-Engine (stripped): ${fmtMiB(engineSize)} (${engineSize.toLocaleString('en-US')} bytes)`);
}
if (runtimeDir && fs.existsSync(runtimeDir)) {
  console.log(`Uncompressed runtime (${runtimeDir}): ${fmtMiB(runtimeTotal)} (${runtimeTotal.toLocaleString('en-US')} bytes, ${runtimeFiles.length} files)`);
  console.log('\nTop 15 largest files in runtime:');
  for (const f of [...runtimeFiles].sort((a, b) => b.size - a.size).slice(0, 15)) {
    console.log(`  ${fmtMiB(f.size).padStart(10)}  ${f.rel}`);
  }
  console.log('\nDuplicate files (>= 64 KiB, SHA-256):');
  if (dupGroups.length === 0) {
    console.log('  None');
  } else {
    for (const g of dupGroups) {
      console.log(`  ${g.hash}  ${fmtMiB(g.size)} x${g.files.length} (wasted ${fmtMiB(g.wasted)}): ${g.files.join(', ')}`);
    }
  }
}

const summaryPath = process.env.GITHUB_STEP_SUMMARY;
if (summaryPath) {
  const lines = ['### XenSonar Linux Package Size Audit', ''];
  if (pkgRows.length > 0 || engineSize !== null || (runtimeDir && fs.existsSync(runtimeDir))) {
    lines.push('| Artifact / Component | Size (MiB) | Bytes |');
    lines.push('| --- | ---: | ---: |');
    for (const row of pkgRows) {
      lines.push(`| \`${row.name}\` | ${(row.size / (1024 * 1024)).toFixed(2)} | ${row.size.toLocaleString('en-US')} |`);
    }
    if (engineSize !== null) {
      lines.push(`| \`XenSonar-Engine\` (stripped) | ${(engineSize / (1024 * 1024)).toFixed(2)} | ${engineSize.toLocaleString('en-US')} |`);
    }
    if (runtimeDir && fs.existsSync(runtimeDir)) {
      lines.push(`| Uncompressed runtime (${runtimeFiles.length} files) | ${(runtimeTotal / (1024 * 1024)).toFixed(2)} | ${runtimeTotal.toLocaleString('en-US')} |`);
    }
    lines.push('');
  }
  if (dupGroups.length > 0) {
    lines.push(`- **Duplicate files (>= 64 KiB):** ${dupGroups.length} group(s)`);
    for (const g of dupGroups.slice(0, 10)) {
      lines.push(`  - \`${g.hash}\` ${fmtMiB(g.size)} x${g.files.length}: ${g.files.map((f) => `\`${f}\``).join(', ')}`);
    }
    lines.push('');
  } else if (runtimeDir && fs.existsSync(runtimeDir)) {
    lines.push('- **Duplicate files (>= 64 KiB):** None', '');
  }
  fs.appendFileSync(summaryPath, `${lines.join('\n')}\n`, 'utf8');
}
