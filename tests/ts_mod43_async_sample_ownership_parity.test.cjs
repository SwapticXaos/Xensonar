'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod43() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/asyncSampleOwnership.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_asyncSampleOwnership;`)();
  assert.ok(mod, 'must export __XenTs_asyncSampleOwnership');
  return mod;
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('TS-MOD-43 independent fixtures: sample source invalidation during outstanding decode drops stale PCM', async () => {
  const mod = loadTsMod43();
  const pending = [];
  let invalidateCount = 0;

  const cache = mod.createDecodedSampleCache({
    decodeSample: (sampleId) => {
      const d = deferred();
      pending.push({ sampleId, ...d });
      return d.promise;
    },
    estimateBytes: (loaded) => loaded.bytes,
    maxEntries: 3,
    maxBytes: 1000,
    onInvalidate: () => {
      invalidateCount += 1;
    },
  });

  const ctx = { currentTime: 10, state: 'running' };

  // Start decode for sample-A and deduplicate concurrent request on same generation
  const p1 = cache.decode('sample-A', ctx);
  const p2 = cache.decode('sample-A', ctx);
  assert.equal(p1, p2, 'concurrent decode for same (ctx, id, generation) must deduplicate');
  assert.equal(pending.length, 1);
  assert.equal(cache.generationOf('sample-A'), '0:0');

  // Source changes for sample-A BEFORE first decode settles
  cache.invalidate('sample-A');
  assert.equal(invalidateCount, 1);
  assert.equal(cache.generationOf('sample-A'), '0:1');

  // Start a new decode on the fresh generation while the stale decode is still in flight
  const pFresh = cache.decode('sample-A', ctx);
  assert.equal(pending.length, 2);

  // Stale decode finishes first -> MUST resolve null and MUST NOT populate cache!
  pending[0].resolve({ tag: 'stale-v1', bytes: 100 });
  assert.equal(await p1, null);
  assert.equal(cache.touch('sample-A'), null);

  // Fresh decode finishes -> resolves and populates cache
  pending[1].resolve({ tag: 'fresh-v2', bytes: 120 });
  assert.deepEqual(await pFresh, { tag: 'fresh-v2', bytes: 120 });
  assert.deepEqual(cache.touch('sample-A'), { tag: 'fresh-v2', bytes: 120 });
  assert.deepEqual(cache.stats(), { entryCount: 1, totalBytes: 120, globalGeneration: 0 });

  // Global invalidate bumps global generation and drops everything
  cache.invalidate();
  assert.equal(cache.generationOf('sample-A'), '1:1');
  assert.equal(cache.touch('sample-A'), null);
  assert.deepEqual(cache.stats(), { entryCount: 0, totalBytes: 0, globalGeneration: 1 });
});

test('TS-MOD-43 independent fixtures: LRU & byte-budget eviction and scheduled-start lead time gate', async () => {
  const mod = loadTsMod43();
  const decoded = new Map([
    ['s1', { id: 's1', bytes: 400 }],
    ['s2', { id: 's2', bytes: 400 }],
    ['s3', { id: 's3', bytes: 400 }],
    ['huge', { id: 'huge', bytes: 1200 }],
  ]);

  const cache = mod.createDecodedSampleCache({
    decodeSample: async (id) => decoded.get(id) ?? null,
    estimateBytes: (loaded) => loaded.bytes,
    maxEntries: 3,
    maxBytes: 1000,
  });

  const ctx = { currentTime: 5.0, state: 'running' };

  // Decode s1 (400B) and s2 (400B) -> 800B total
  await cache.decode('s1', ctx);
  await cache.decode('s2', ctx);
  assert.deepEqual(cache.stats(), { entryCount: 2, totalBytes: 800, globalGeneration: 0 });

  // Touch s1 so s2 becomes LRU, then decode s3 (400B -> 1200B > 1000B budget -> evicts s2!)
  assert.equal(cache.touch('s1')?.id, 's1');
  await cache.decode('s3', ctx);
  assert.equal(cache.touch('s2'), null, 'LRU entry s2 must be evicted to stay within maxBytes');
  assert.equal(cache.touch('s1')?.id, 's1');
  assert.equal(cache.touch('s3')?.id, 's3');

  // Entry larger than maxBytes is returned by decode but never cached
  assert.equal((await cache.decode('huge', ctx))?.id, 'huge');
  assert.equal(cache.touch('huge'), null);

  // prepareForScheduledStart: cache hit returns immediately even with tiny lead time
  const hit = await cache.prepareForScheduledStart({
    sampleId: 's1',
    ctx,
    scheduledStartTime: 5.01,
    minPreparationLeadSec: 0.06,
  });
  assert.equal(hit?.id, 's1');

  // Cache miss with lead time < 0.06s returns null immediately (while warming cache in background)
  const missTooSoon = await cache.prepareForScheduledStart({
    sampleId: 's2',
    ctx,
    scheduledStartTime: 5.02,
    minPreparationLeadSec: 0.06,
  });
  assert.equal(missTooSoon, null);

  // Cache miss with sufficient lead time (>= 0.06s) awaits and returns decoded sample
  cache.evict('s2');
  const missWithLead = await cache.prepareForScheduledStart({
    sampleId: 's2',
    ctx,
    scheduledStartTime: 5.1,
    minPreparationLeadSec: 0.06,
  });
  assert.equal(missWithLead?.id, 's2');
});

test('TS-MOD-43 independent fixtures: Ω1-C / Ω1-D async ownership fence rejects A->B->A and context swaps', () => {
  const mod = loadTsMod43();

  const ctxA = { state: 'running' };
  const ctxB = { state: 'running' };
  let liveCtx = ctxA;
  let livePreset = 'sample:alpha';
  let liveGen = 7;

  const capturedRequest = {
    ctx: ctxA,
    getLiveContext: () => liveCtx,
    sourceFenceId: 'sample:alpha',
    getLiveParticlePreset: () => livePreset,
    sourceFenceGeneration: 7,
    getLiveParticleSourceGeneration: () => liveGen,
  };

  // Matching everything -> owned
  assert.deepEqual(mod.evaluateAsyncSampleOwnership(capturedRequest), { owned: true, reason: 'owned' });
  assert.equal(mod.isAsyncSampleOwned(capturedRequest), true);

  // Preset switches A -> B -> A: ID matches again, but generation bumped (7 -> 9)! Must reject (Ω1-D).
  livePreset = 'sample:beta';
  liveGen = 8;
  assert.deepEqual(mod.evaluateAsyncSampleOwnership(capturedRequest), { owned: false, reason: 'preset-changed' });

  livePreset = 'sample:alpha';
  liveGen = 9;
  assert.deepEqual(mod.evaluateAsyncSampleOwnership(capturedRequest), { owned: false, reason: 'generation-changed' });
  assert.equal(mod.isAsyncSampleOwned(capturedRequest), false);

  // Reset generation, then swap AudioContext
  liveGen = 7;
  liveCtx = ctxB;
  assert.deepEqual(mod.evaluateAsyncSampleOwnership(capturedRequest), { owned: false, reason: 'context-replaced' });

  // Suspended AudioContext rejected
  liveCtx = ctxA;
  ctxA.state = 'suspended';
  assert.deepEqual(mod.evaluateAsyncSampleOwnership(capturedRequest), { owned: false, reason: 'context-not-running' });
});

test('TS-MOD-43 independent fixtures: sample pitch anchor octave folding and source precedence', () => {
  const mod = loadTsMod43();

  assert.equal(mod.clampSampleAnchorHz(10), null);
  assert.equal(mod.clampSampleAnchorHz(9000), 6000);
  assert.equal(mod.foldSampleAnchorToRoot(110, 440), 440);

  // Manual sample pitch folds by octaves to root
  assert.deepEqual(
    mod.resolveSampleAnchor({ loadedBaseHz: 110, loadedBaseHzSource: 'manual', rootFreq: 440, baseFreq: 220 }),
    { anchorHz: 440, source: 'sample-manual-octaved' },
  );

  // Estimated pitch within 0.35 octaves of root uses sample-estimated-octaved
  assert.deepEqual(
    mod.resolveSampleAnchor({ loadedBaseHz: 240, loadedBaseHzSource: 'estimated', rootFreq: 220, baseFreq: 180 }),
    { anchorHz: 240, source: 'sample-estimated-octaved' },
  );

  // Estimated pitch far (> 0.35 octaves) from root falls back to wave-root (tritone = 0.5 octaves)
  assert.deepEqual(
    mod.resolveSampleAnchor({
      loadedBaseHz: 220 * Math.SQRT2,
      loadedBaseHzSource: 'estimated',
      rootFreq: 220,
      baseFreq: 180,
    }),
    { anchorHz: 220, source: 'wave-root' },
  );

  // No sample pitch and no root falls back to particle-freq
  assert.deepEqual(mod.resolveSampleAnchor({ baseFreq: 330 }), { anchorHz: 330, source: 'particle-freq' });
});

test('TS-MOD-43 wiring: both JS owners delegate to __XenTs_asyncSampleOwnership', () => {
  const s1 = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/03_selection_and_recording_tools.js'), 'utf8');
  const s2 = fs.readFileSync(path.join(ROOT, 'src/audio/entrophon/02b_particle_fx_and_async_samples.js'), 'utf8');
  assert.ok(s1.includes('__XenTs_asyncSampleOwnership.createDecodedSampleCache'), '03_selection must use TS-MOD-43 cache');
  assert.ok(s2.includes('__XenTs_asyncSampleOwnership'), '02b_particle_fx must delegate ownership/anchor to TS-MOD-43');
});
