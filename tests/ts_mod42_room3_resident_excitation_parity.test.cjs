'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod42() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/room3ResidentExcitation.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_room3ResidentExcitation;`)();
  assert.ok(mod, 'must export __XenTs_room3ResidentExcitation');
  return mod;
}

test('TS-MOD-42 independent fixtures: projection, energy decay, and oscillator-ball coupling', () => {
  const mod = loadTsMod42();

  // Hand-computed coordinate projection (400x200 topology -> 800x600 playfield)
  assert.deepEqual(mod.projectResidentPoint({ x: 100, y: 50 }, 400, 200, 800, 600), { x: 200, y: 150 });
  assert.deepEqual(mod.projectResidentPoint({ x: -20, y: 999 }, 400, 200, 800, 600), { x: 0, y: 600 });

  const activeNode = { x: 50, y: 50, freq: 330, label: 'Alpha', residentId: 'res-a', energy: 0.5 };
  const mutedNode = { x: 20, y: 20, freq: 440, label: 'Muted', residentMuted: true, energy: 0.2 };

  // Energy decays even when active === false
  const inactiveFrame = mod.prepareResidentProjectionFrame({
    active: false,
    config: { residentBallCoupling: { oscillatorBall: true } },
    nodes: [activeNode, mutedNode],
    oscillatorBall: { x: 100, y: 100 },
    sourceWidth: 100,
    sourceHeight: 100,
    targetWidth: 200,
    targetHeight: 200,
  });
  assert.equal(inactiveFrame.active, false);
  assert.equal(inactiveFrame.mappedCount, 0);
  assert.equal(inactiveFrame.nodeCount, 2);
  assert.ok(Math.abs(activeNode.energy - (0.5 * 0.965 - 0.0035)) < 1e-12);
  assert.ok(Math.abs(mutedNode.energy - (0.2 * 0.965 - 0.0035)) < 1e-12);

  // Active frame maps unmuted node to (100, 100) and couples oscillator ball at distance 46 px
  // proximity = 1 - 46 / 92 = 0.5 -> energy >= 0.12 + 0.5 * 0.8 = 0.52
  const activeFrame = mod.prepareResidentProjectionFrame({
    active: true,
    config: { residentBallCoupling: { oscillatorBall: true } },
    nodes: [activeNode, mutedNode],
    oscillatorBall: { x: 146, y: 100 },
    sourceWidth: 100,
    sourceHeight: 100,
    targetWidth: 200,
    targetHeight: 200,
  });
  assert.equal(activeFrame.active, true);
  assert.equal(activeFrame.mappedCount, 1);
  assert.equal(activeFrame.residents[0].id, 'res-a');
  assert.deepEqual({ x: activeFrame.residents[0].x, y: activeFrame.residents[0].y }, { x: 100, y: 100 });
  assert.ok(Math.abs(activeNode.energy - 0.52) < 1e-12);
});

test('TS-MOD-42 independent fixtures: ripple 120 ms cooldown, sector 110 ms cooldown, sub-frame timing & re-entry', () => {
  const mod = loadTsMod42();
  const cooldownStore = mod.createResidentCooldownStore();

  const node = {
    x: 100,
    y: 0,
    freq: 440,
    label: 'Root',
    residentId: 'n-1',
    energy: 0,
    isCustomResident: true,
    customResidentSound: 'sample:bell-1',
    customResidentElasticPitch: true,
  };
  const frame = {
    active: true,
    residents: [{ node, x: 100, y: 0, id: 'n-1' }],
    nodeCount: 1,
    mappedCount: 1,
  };
  const config = {
    residentWaveExcitation: { sonarWaves: true },
    residentElasticPitch: false,
  };

  // Hit #1 at t = 1000 ms: ripple sweeps [92 -> 108] across node at distance 100 px
  // Crossing fraction = (100 - 92) / (108 - 92) = 0.5 -> occurredAtMs = 1000 - (1 - 0.5) * 16 = 992 ms
  // normRadius = 100 / 200 = 0.5; linear decay -> waveGain = max(0.04, 1 - 0.5) = 0.5
  // amp = clamp(0.05 + 0.5 * 0.17, 0.04, 0.24) = 0.135
  const firstHits = mod.collectResidentWaveExcitations({
    frame,
    active: true,
    config,
    ripples: [{ x: 0, y: 0, prevRadius: 92, radius: 108, maxRadius: 200, decay: 'linear' }],
    sectorPulses: [{ x: 0, y: 0, prevRadius: 92, radius: 108, maxRadius: 200, decay: 'abrupt', direction: 'right' }],
    nowMs: 1000,
    targetFreq: 220,
    cooldownStore,
  });
  assert.equal(firstHits.length, 1, 'ripple hit must preempt sector pulse for the same resident in the same frame');
  assert.equal(firstHits[0].sourceKind, 'ripple');
  assert.equal(firstHits[0].targetId, 'n-1');
  assert.equal(firstHits[0].occurredAtMs, 992);
  assert.ok(Math.abs(firstHits[0].waveGain - 0.5) < 1e-12);
  assert.ok(Math.abs(firstHits[0].amp - 0.135) < 1e-12);
  assert.equal(firstHits[0].freq, 440);
  assert.equal(firstHits[0].soundSelectionId, 'sample:bell-1');
  assert.equal(firstHits[0].elasticPitchEnabled, true);

  // Within cooldown at t = 1109 ms (109 ms elapsed): both ripple (120 ms) and sector (110 ms) blocked
  const blocked = mod.collectResidentWaveExcitations({
    frame,
    active: true,
    config,
    ripples: [{ x: 0, y: 0, prevRadius: 95, radius: 105, maxRadius: 200, decay: 'abrupt' }],
    sectorPulses: [{ x: 0, y: 0, prevRadius: 95, radius: 105, maxRadius: 200, decay: 'abrupt', direction: 'right' }],
    nowMs: 1109,
    targetFreq: 220,
    cooldownStore,
  });
  assert.equal(blocked.length, 0);

  // At t = 1110 ms (110 ms elapsed): ripple is STILL blocked (< 120 ms), sector pulse CAN re-enter (>= 110 ms)!
  // Angle = atan2(0, 100) = 0, direction 'right' = 0 -> angleDiff = 0 -> amp = (0.06 + 0.15) * 1 = 0.21
  const sectorReentry = mod.collectResidentWaveExcitations({
    frame,
    active: true,
    config,
    ripples: [{ x: 0, y: 0, prevRadius: 95, radius: 105, maxRadius: 200, decay: 'abrupt' }],
    sectorPulses: [{ x: 0, y: 0, prevRadius: 95, radius: 105, maxRadius: 200, decay: 'abrupt', direction: 'right' }],
    nowMs: 1110,
    targetFreq: 220,
    cooldownStore,
  });
  assert.equal(sectorReentry.length, 1);
  assert.equal(sectorReentry[0].sourceKind, 'sector');
  assert.equal(sectorReentry[0].occurredAtMs, 1110 - (1 - 0.5) * 16);
  assert.ok(Math.abs(sectorReentry[0].amp - 0.21) < 1e-12);

  // Sector outside +/- 45 deg cone ('up' = -PI/2 while resident is at 0 rad) must NOT fire even after cooldown
  const outsideCone = mod.collectResidentWaveExcitations({
    frame,
    active: true,
    config,
    ripples: [],
    sectorPulses: [{ x: 0, y: 0, prevRadius: 95, radius: 105, maxRadius: 200, decay: 'abrupt', direction: 'up' }],
    nowMs: 1300,
    targetFreq: 220,
    cooldownStore,
  });
  assert.equal(outsideCone.length, 0);

  // Ripple re-entry at t = 1230 ms (120 ms after t = 1110 ms) succeeds
  const rippleReentry = mod.collectResidentWaveExcitations({
    frame,
    active: true,
    config,
    ripples: [{ x: 0, y: 0, prevRadius: 100, radius: 100, maxRadius: 200, decay: 'abrupt' }],
    sectorPulses: [],
    nowMs: 1230,
    targetFreq: 220,
    cooldownStore,
  });
  assert.equal(rippleReentry.length, 1);
  assert.equal(rippleReentry[0].sourceKind, 'ripple');
  assert.equal(rippleReentry[0].occurredAtMs, 1230); // degenerate prevR===r -> frac=1
});

test('TS-MOD-42 wiring: 02c_entrophon_sample_loader_and_voices.js delegates to __XenTs_room3ResidentExcitation', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js'), 'utf8');
  assert.ok(src.includes('__XenTs_room3ResidentExcitation'), '02c must delegate to __XenTs_room3ResidentExcitation');
  assert.ok(src.includes('prepareResidentProjectionFrame: IRe'), '02c must bind IRe to prepareResidentProjectionFrame');
  assert.ok(src.includes('collectResidentWaveExcitations'), '02c must bind ERe to collectResidentWaveExcitations');
});
