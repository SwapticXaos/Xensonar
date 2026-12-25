import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(process.env.R10_SOURCE_ROOT || '.');

async function load(rel) {
  const result = await build({
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    entryPoints: [path.join(root, rel)],
  });
  const module = { exports: {} };
  new Function('module', 'exports', result.outputFiles[0].text)(module, module.exports);
  return module.exports;
}

function ensureCounters() {
  const calls = { collective: 0, spiral: 0, transient: 0, enterHold: 0, schwarm: 0, myzel: 0 };
  return {
    calls,
    args: {
      ensureCollectiveMemoryFx: () => { calls.collective += 1; },
      ensurePsychedelicSpiralDevice: () => { calls.spiral += 1; },
      ensureTransientDriveDevice: () => { calls.transient += 1; },
      ensureEnterHoldPsyFxDevice: () => { calls.enterHold += 1; },
      ensureSchwarmdeuterDevice: () => { calls.schwarm += 1; },
      ensureMyzelPostFxRouter: () => { calls.myzel += 1; },
    },
  };
}

const wave = await load('src/features/xensonar/audio/waveStarterFxRouting.ts');
const particle = await load('src/features/xensonar/audio/particleFxRouting.ts');
const ctx = {};

{
  const { calls, args } = ensureCounters();
  wave.ensureWaveStarterFxRoutes({ ctx, essentialWaveOnly: false, enterHoldPsyFxEnabled: false, enterHoldActive: false, ...args });
  assert.equal(calls.enterHold, 0, 'disabled Enter/Hold must not be constructed by a wave attack');
  assert.deepEqual({ ...calls, enterHold: undefined }, { collective: 1, spiral: 1, transient: 1, enterHold: undefined, schwarm: 1, myzel: 1 });
}
{
  const { calls, args } = ensureCounters();
  wave.ensureWaveStarterFxRoutes({ ctx, essentialWaveOnly: false, enterHoldPsyFxEnabled: true, enterHoldActive: false, ...args });
  assert.equal(calls.enterHold, 0, 'enabled but inactive Enter/Hold should be prewarmed by control lifecycle, not created on unrelated wave attack');
}
{
  const { calls, args } = ensureCounters();
  wave.ensureWaveStarterFxRoutes({ ctx, essentialWaveOnly: false, enterHoldPsyFxEnabled: true, enterHoldActive: true, ...args });
  assert.equal(calls.enterHold, 1, 'active Enter/Hold keeps an attack-time fallback if readiness has not run yet');
}
{
  const { calls, args } = ensureCounters();
  wave.ensureWaveStarterFxRoutes({ ctx, essentialWaveOnly: true, enterHoldPsyFxEnabled: true, enterHoldActive: true, ...args });
  assert.deepEqual(calls, { collective: 0, spiral: 0, transient: 0, enterHold: 0, schwarm: 0, myzel: 0 }, 'essential-only wave path stays free of optional FX readiness');
}
{
  const { calls, args } = ensureCounters();
  particle.ensureParticleFxRoutes({ ctx, ...args });
  assert.equal(calls.enterHold, 0, 'particle path must not construct Enter/Hold because particles have no Enter/Hold aux target');
  assert.deepEqual({ ...calls, enterHold: undefined }, { collective: 1, spiral: 1, transient: 1, enterHold: undefined, schwarm: 1, myzel: 1 });
}

const schedulerPath = path.join(root, 'src/features/xensonar/audio/useAppAudioControlSchedulerRuntimeBoundary.ts');
const scheduler = fs.readFileSync(schedulerPath, 'utf8');
assert.match(
  scheduler,
  /if \(args\.enterHoldPsyFxEnabled\)\s+args\.ensureEnterHoldPsyFxDevice\(audioCtx\);/,
  'control lifecycle must prewarm Enter/Hold only when the device is enabled',
);
const depsStart = scheduler.lastIndexOf('}, [');
assert.ok(depsStart >= 0, 'scheduler effect dependency list must be present');
const deps = scheduler.slice(depsStart);
assert.ok(deps.includes('args.enterHoldPsyFxEnabled'), 'OFF→ON must invalidate readiness effect');
assert.ok(deps.includes('args.enterHoldPsyFxUi'), 'Enter/Hold UI changes must refresh scheduler task closure');

console.log(JSON.stringify({
  pass: true,
  case: 'Enter/Hold enable-driven readiness',
  contracts: [
    'disabled wave attacks do not cold-create Enter/Hold',
    'enabled+active wave retains fallback ensure',
    'particle route never creates unused Enter/Hold',
    'enable and UI changes invalidate control scheduler closure',
    'no dispose/tail behavior changed',
  ],
  physicalAudio: false,
}, null, 2));
