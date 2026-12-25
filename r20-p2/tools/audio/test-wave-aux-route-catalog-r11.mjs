import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({
  stdin: { contents: `
    export { buildWaveStarterAuxRouteCatalog } from './src/features/xensonar/audio/waveStarterFxRouting';
    export { createTransientRuntime } from './src/features/resonance/transientRuntime';
  `, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
});
const m = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));

const ctxA = { name: 'ctx-a' };
const ctxB = { name: 'ctx-b' };
const n = (name) => ({ name });
const drive = n('drive');
const spiral = n('spiral');
const collective = n('collective');
const enterHold = n('enter-hold');
const schwarm = n('schwarm');
const myzel = n('myzel');

const args = {
  ctx: ctxA,
  essentialWaveOnly: false,
  transientDriveWaves: drive,
  psychedelicSpiralWaves: spiral,
  collectiveMemoryWaves: collective,
  enterHoldPsyFxWaves: enterHold,
  enterHoldPsyFxEnabled: false,
  enterHoldActive: false,
  schwarmdeuterWaves: schwarm,
  myzelPostFxWaves: myzel,
};

const c1 = m.buildWaveStarterAuxRouteCatalog(args);
const c2 = m.buildWaveStarterAuxRouteCatalog({ ...args });
assert.strictEqual(c2, c1, 'stable context + target identities must reuse one route catalog');
assert.strictEqual(c2.targets, c1.targets, 'stable route targets must retain array identity');
assert.deepEqual(c1.targets, [drive, spiral, collective, schwarm, myzel]);
assert.equal(c1.prefixes.length, c1.targets.length + 1);
assert.deepEqual(c1.prefixes[0], []);
for (let limit = 1; limit <= c1.targets.length; limit += 1) {
  assert.deepEqual(c1.prefixes[limit], c1.targets.slice(0, limit), `prefix ${limit} must match legacy slice semantics`);
}

const cEnter = m.buildWaveStarterAuxRouteCatalog({ ...args, enterHoldPsyFxEnabled: true, enterHoldActive: true });
assert.notStrictEqual(cEnter, c1, 'enable/active topology change must rebuild catalog');
assert.deepEqual(cEnter.targets, [drive, spiral, collective, enterHold, schwarm, myzel]);
const cEnterAgain = m.buildWaveStarterAuxRouteCatalog({ ...args, enterHoldPsyFxEnabled: true, enterHoldActive: true });
assert.strictEqual(cEnterAgain, cEnter, 'stable enabled topology must reuse catalog');

const cChangedNode = m.buildWaveStarterAuxRouteCatalog({ ...args, transientDriveWaves: n('drive-2') });
assert.notStrictEqual(cChangedNode, c1, 'target identity change must invalidate catalog');
const cOtherContext = m.buildWaveStarterAuxRouteCatalog({ ...args, ctx: ctxB });
assert.notStrictEqual(cOtherContext, c1, 'route catalogs must not cross AudioContext ownership');
const cEssential = m.buildWaveStarterAuxRouteCatalog({ ...args, essentialWaveOnly: true });
assert.deepEqual(cEssential.targets, []);
assert.deepEqual(cEssential.prefixes, [[]]);

function selectWithLegacy({ pressure, prominence }) {
  const rt = m.createTransientRuntime({ getExternalPressureBias: () => pressure });
  const plan = rt.beginEvent('wave', 1, 1);
  const ticket = rt.admitVoice(plan, prominence);
  assert(ticket, 'legacy selector ticket must admit');
  const selected = rt.pickTargets(cEnter.targets, ticket);
  const snapshot = rt.getSnapshot();
  rt.releaseVoice(ticket);
  rt.reset();
  return { names: selected.map((x) => x.name), gatedSends: snapshot.gatedSends };
}

function selectPrepared({ pressure, prominence }) {
  const rt = m.createTransientRuntime({ getExternalPressureBias: () => pressure });
  assert.equal(typeof rt.pickPreparedTargets, 'function', 'TransientRuntime must expose prepared target selection');
  const plan = rt.beginEvent('wave', 1, 1);
  const ticket = rt.admitVoice(plan, prominence);
  assert(ticket, 'prepared selector ticket must admit');
  const selected = rt.pickPreparedTargets(cEnter.prefixes, ticket);
  const snapshot = rt.getSnapshot();
  rt.releaseVoice(ticket);
  rt.reset();
  return { names: selected.map((x) => x.name), selectedRef: selected, gatedSends: snapshot.gatedSends };
}

for (const pressure of [0, 0.4, 0.6, 0.75, 0.95]) {
  for (const prominence of [0.3, 0.6, 1]) {
    const legacy = selectWithLegacy({ pressure, prominence });
    const prepared = selectPrepared({ pressure, prominence });
    assert.deepEqual(prepared.names, legacy.names, `prepared target values must match legacy at pressure=${pressure} prominence=${prominence}`);
    assert.equal(prepared.gatedSends, legacy.gatedSends, `gated-send accounting must match at pressure=${pressure} prominence=${prominence}`);
    assert.strictEqual(prepared.selectedRef, cEnter.prefixes[prepared.names.length], 'prepared selector must return cached prefix without per-voice slice');
  }
}

console.log(JSON.stringify({
  pass: true,
  catalogTargets: cEnter.targets.map((x) => x.name),
  cachedPrefixes: cEnter.prefixes.length,
  testedSelectionCases: 15,
  graphOwnershipChanged: false,
  physicalAudio: false,
}, null, 2));
