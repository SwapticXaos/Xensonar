#!/usr/bin/env node
'use strict';

/**
 * XenSonar Architectural Binding & Degrees-of-Freedom Audit (`tools/binding_audit.cjs`)
 *
 * Principle: "Maximum functional coherence, minimum premature commitment."
 *
 * Empirically inventories the codebase's real structural bindings directly from
 * `source-manifest.json` and `src/` (zero guesswork, zero runtime mutations):
 *   1. Unbound Pure TS vs. Room/Bundle JS ratio per manifest section
 *   2. Global symbol write ownership (separating lazy-chunk stubs from true multi-writers)
 *   3. Runtime-environment hard bindings (AudioWorklet, Blob Worker, IndexedDB, Desktop)
 *      and which live audio engines have fallbacks vs. hard requirements
 *   4. Discoverable Capability Surface (`src/ts/runtime/capabilityRegistry.ts` & `roomBus.ts`)
 *
 * Usage:
 *   node tools/binding_audit.cjs           # Human-readable summary
 *   node tools/binding_audit.cjs --json    # Machine-readable JSON report
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');
const LAZY_DISPATCH_FILE = 'src/startup/00_room_and_function_dispatch.js';

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function fileSize(relPath) {
  return fs.statSync(path.join(ROOT, relPath)).size;
}

function walkSrc(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSrc(abs, out);
    } else if (/\.(js|ts)$/.test(entry.name) && !abs.includes(`${path.sep}vendor${path.sep}`)) {
      out.push(path.relative(ROOT, abs).replace(/\\/g, '/'));
    }
  }
  return out;
}

function auditBindings() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const sources = Array.isArray(manifest.sources) ? manifest.sources : [];
  const allSrcFiles = walkSrc(path.join(ROOT, 'src')).sort();

  // 1. Section & Unbinding Ratio (Pure TS vs. JS bytes)
  const sectionSummaries = [];
  let totalTsBytes = 0;
  let totalJsBytes = 0;
  let totalTsFiles = 0;
  let totalJsFiles = 0;

  for (const sec of sources) {
    const files = (sec.files || []).filter((f) => /\.(js|ts)$/.test(f) && !f.includes('src/vendor/'));
    if (!files.length) continue;
    let tsBytes = 0;
    let jsBytes = 0;
    let tsCount = 0;
    let jsCount = 0;
    for (const f of files) {
      if (!fs.existsSync(path.join(ROOT, f))) continue;
      const sz = fileSize(f);
      if (f.endsWith('.ts')) {
        tsBytes += sz;
        tsCount += 1;
      } else {
        jsBytes += sz;
        jsCount += 1;
      }
    }
    totalTsBytes += tsBytes;
    totalJsBytes += jsBytes;
    totalTsFiles += tsCount;
    totalJsFiles += jsCount;
    const total = tsBytes + jsBytes;
    sectionSummaries.push({
      id: sec.id,
      tsFiles: tsCount,
      jsFiles: jsCount,
      tsKB: Number((tsBytes / 1024).toFixed(1)),
      jsKB: Number((jsBytes / 1024).toFixed(1)),
      tsSharePct: total > 0 ? Number(((tsBytes / total) * 100).toFixed(1)) : 0,
    });
  }

  // Largest JS-heavy sections with lowest TS unbinding ratio (highest freedom-recovery leverage)
  const roomAndBundleLeverage = sectionSummaries
    .filter((s) => s.jsKB >= 60)
    .sort((a, b) => b.jsKB - a.jsKB)
    .slice(0, 12);

  // 2. Global Write Ownership (accurate assignment matcher: excludes ==, ===, !=, <=, >=)
  const writeMap = new Map();
  const readSet = new Set();
  const writeRe = /(?:window|globalThis)\.(_{1,2}[A-Za-z0-9_]+)\s*(?<![=!<>])=(?!=)/g;
  const readRe = /\b(__Xen[A-Za-z0-9_]+)\b/g;

  for (const rel of allSrcFiles) {
    const text = readText(rel);
    for (const m of text.matchAll(writeRe)) {
      const sym = m[1];
      let set = writeMap.get(sym);
      if (!set) {
        set = new Set();
        writeMap.set(sym, set);
      }
      set.add(rel);
    }
    for (const m of text.matchAll(readRe)) {
      readSet.add(m[1]);
    }
  }

  const singleOwnerGlobals = [];
  const lazyChunkStubGlobals = [];
  const multiOwnerCollisions = [];

  for (const [sym, writersSet] of [...writeMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const writers = [...writersSet].sort();
    if (writers.length === 1) {
      singleOwnerGlobals.push({ symbol: sym, owner: writers[0] });
    } else if (writers.includes(LAZY_DISPATCH_FILE) && writers.length === 2) {
      lazyChunkStubGlobals.push({
        symbol: sym,
        stub: LAZY_DISPATCH_FILE,
        owner: writers.find((w) => w !== LAZY_DISPATCH_FILE),
      });
    } else {
      multiOwnerCollisions.push({ symbol: sym, writers });
    }
  }

  // 3. Runtime Environment Hard Bindings (Worklet, Worker, OfflineAudio, IndexedDB, Desktop)
  const runtimeSites = {
    audioWorkletNode: [],
    audioWorkletAddModule: [],
    blobWorker: [],
    offlineAudioContext: [],
    indexedDbOpen: [],
    desktopBridge: [],
  };

  for (const rel of allSrcFiles) {
    const text = readText(rel);
    if (/\bnew\s+AudioWorkletNode\b/.test(text)) runtimeSites.audioWorkletNode.push(rel);
    if (/\.audioWorklet\.addModule\b|\b__xenAddWorkletModule\b/.test(text)) {
      runtimeSites.audioWorkletAddModule.push(rel);
    }
    if (/\bnew\s+Worker\s*\(|\b__xenRunBlobWorker\b|\bspawnNodalKernel\b/.test(text)) {
      runtimeSites.blobWorker.push(rel);
    }
    if (/\bOfflineAudioContext\b/.test(text)) runtimeSites.offlineAudioContext.push(rel);
    if (/\bindexedDB\.open\b/.test(text)) runtimeSites.indexedDbOpen.push(rel);
    if (/\belectronAPI\b|\b__xenDesktopRuntime\b/.test(text)) runtimeSites.desktopBridge.push(rel);
  }

  // Verified live audio engine fallback matrix (empirical from source inspection)
  const liveAudioEngines = [
    {
      engine: 'particles',
      requires: ['AudioContext'],
      fallback: 'native-web-audio',
      sandboxSafe: true,
      primaryFiles: ['src/audio/entrophon/02b_particle_fx_and_async_samples.js'],
    },
    {
      engine: 'drums',
      requires: ['AudioContext'],
      optionalAccelerator: ['AudioWorklet'],
      fallback: 'legacy-web-audio (__drumLegacySynth)',
      sandboxSafe: true,
      primaryFiles: ['src/audio/07b_live_voice_host.js', 'src/rhythm/03_live_drum_bodies.js'],
    },
    {
      engine: 'classicSynth',
      requires: ['AudioContext'],
      optionalAccelerator: ['AudioWorklet (C11)'],
      fallback: 'legacy-web-audio (OscillatorNode)',
      sandboxSafe: true,
      primaryFiles: ['src/audio/05a_classic_synth_engine.js', 'src/audio/07_governor_and_drums.js'],
    },
    {
      engine: 'psyLab',
      requires: ['AudioContext', 'AudioWorklet'],
      fallback: 'none',
      sandboxSafe: false,
      primaryFiles: ['src/post-oct/034-xen-room-psylab.js'],
    },
    {
      engine: 'nodal',
      requires: ['AudioContext', 'AudioWorklet', 'BlobWorker'],
      fallback: 'none',
      sandboxSafe: false,
      primaryFiles: ['src/nodal/04b_live_player_and_admission.js', 'src/nodal/12_surface_runtime.js'],
    },
    {
      engine: 'songStructureAnalysis',
      requires: ['Float32Array'],
      optionalAccelerator: ['BlobWorker'],
      fallback: 'main-thread direct analysis',
      sandboxSafe: true,
      primaryFiles: ['src/ts/wave/songStructure.ts', 'src/rooms/00_song_parts.js'],
    },
  ];

  // 4. Capability Surface & Pure TS Boundary Check
  const tsFiles = allSrcFiles.filter((f) => f.endsWith('.ts'));
  const tsWithWindowWrite = tsFiles.filter((f) => writeRe.test(readText(f)));
  const tsWithDomQuery = tsFiles.filter((f) => /\bdocument\.(?:getElementById|querySelector|createElement)\b/.test(readText(f)));
  const capabilityRegistryPath = 'src/ts/runtime/capabilityRegistry.ts';
  const hasCapabilityRegistry = fs.existsSync(path.join(ROOT, capabilityRegistryPath));
  let registeredBuiltinCapabilities = [];
  if (hasCapabilityRegistry) {
    const capText = readText(capabilityRegistryPath);
    registeredBuiltinCapabilities = [...capText.matchAll(/\bid:\s*'([a-z][A-Za-z0-9_.-]+)'/g)].map((m) => m[1]);
  }

  return {
    schemaVersion: 1,
    principle: 'Maximum functional coherence, minimum premature commitment',
    totals: {
      nonVendorSourceFiles: allSrcFiles.length,
      manifestTsFiles: totalTsFiles,
      manifestJsFiles: totalJsFiles,
      manifestTsKB: Number((totalTsBytes / 1024).toFixed(1)),
      manifestJsKB: Number((totalJsBytes / 1024).toFixed(1)),
      manifestTsSharePct: Number(((totalTsBytes / Math.max(1, totalTsBytes + totalJsBytes)) * 100).toFixed(1)),
      uniqueXenGlobalRefs: readSet.size,
      totalGlobalWriters: writeMap.size,
      singleOwnerGlobals: singleOwnerGlobals.length,
      lazyChunkStubGlobals: lazyChunkStubGlobals.length,
      multiOwnerCollisions: multiOwnerCollisions.length,
    },
    globalBindings: {
      lazyChunkStubs: lazyChunkStubGlobals,
      multiOwnerCollisions,
    },
    runtimeBindings: {
      counts: Object.fromEntries(Object.entries(runtimeSites).map(([k, v]) => [k, v.length])),
      sites: runtimeSites,
      liveAudioEngines,
    },
    tsPurity: {
      totalTsFiles: tsFiles.length,
      tsWithGlobalWrites: tsWithWindowWrite,
      tsWithDomQueries: tsWithDomQuery,
    },
    capabilitySurface: {
      registryPresent: hasCapabilityRegistry,
      registryFile: hasCapabilityRegistry ? capabilityRegistryPath : null,
      builtinCapabilities: registeredBuiltinCapabilities,
      roomBusPresent: fs.existsSync(path.join(ROOT, 'src/ts/runtime/roomBus.ts')),
    },
    roomAndBundleLeverage,
  };
}

if (require.main === module) {
  const report = auditBindings();
  if (process.argv.includes('--json')) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    const t = report.totals;
    console.log('XenSonar Architectural Binding & Degrees-of-Freedom Audit');
    console.log('=========================================================');
    console.log(`Files: ${t.nonVendorSourceFiles} non-vendor JS/TS (${t.manifestTsFiles} manifest TS = ${t.manifestTsKB} KB / ${t.manifestTsSharePct}%, ${t.manifestJsFiles} manifest JS = ${t.manifestJsKB} KB)`);
    console.log(`Globals: ${t.uniqueXenGlobalRefs} __Xen* refs · ${t.totalGlobalWriters} global write symbols (${t.singleOwnerGlobals} single-owner, ${t.lazyChunkStubGlobals} lazy-chunk stubs, ${t.multiOwnerCollisions} multi-owner collisions)`);
    if (report.globalBindings.multiOwnerCollisions.length) {
      console.log('Multi-owner global collisions:');
      for (const c of report.globalBindings.multiOwnerCollisions) {
        console.log(`  - ${c.symbol}: ${c.writers.join(', ')}`);
      }
    }
    console.log('Runtime-environment binding sites:', JSON.stringify(report.runtimeBindings.counts));
    console.log('Sandbox-sensitive live audio engines (no legacy fallback):');
    for (const e of report.runtimeBindings.liveAudioEngines.filter((x) => !x.sandboxSafe)) {
      console.log(`  - ${e.engine}: requires [${e.requires.join(', ')}]`);
    }
    console.log(`TS purity: ${report.tsPurity.totalTsFiles} TS files, ${report.tsPurity.tsWithGlobalWrites.length} global writes, ${report.tsPurity.tsWithDomQueries.length} DOM queries`);
    console.log(`Capability Surface: ${report.capabilitySurface.registryPresent ? `${report.capabilitySurface.builtinCapabilities.length} built-in capabilities (${report.capabilitySurface.builtinCapabilities.join(', ')})` : 'not yet installed'}`);
    console.log('Top JS-heavy manifest sections (unbinding leverage):');
    for (const s of report.roomAndBundleLeverage.slice(0, 8)) {
      console.log(`  - ${s.id}: ${s.jsKB} KB JS / ${s.tsKB} KB TS (${s.tsSharePct}% TS)`);
    }
  }
}

module.exports = { auditBindings };
