import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(process.env.R9_SOURCE_ROOT || '.');
const moduleRel = 'src/features/xensonar/room3/room3NodeDeviceAudioPath.ts';
const modulePath = path.join(root, moduleRel);
const fixturePath = path.join(root, 'tools/audio/fixtures/r8-room3-data-prep/room3NodeDeviceAudioPath.ts.txt');

async function load(reference = false) {
  const options = { bundle: true, write: false, format: 'cjs', platform: 'node' };
  const result = reference
    ? await build({
        ...options,
        stdin: {
          contents: fs.readFileSync(fixturePath, 'utf8'),
          resolveDir: path.dirname(modulePath),
          sourcefile: modulePath,
          loader: 'ts',
        },
      })
    : await build({ ...options, entryPoints: [modulePath] });
  const module = { exports: {} };
  new Function('module', 'exports', result.outputFiles[0].text)(module, module.exports);
  return module.exports;
}

function makeParam(trace, label) {
  return {
    value: 0,
    setTargetAtTime(value, time, timeConstant) {
      trace.push([label, value, time, timeConstant]);
      return this;
    },
  };
}

function makeRefs(trace) {
  const node = (label, params) => Object.fromEntries(params.map((name) => [name, makeParam(trace, `${label}.${name}`)]));
  return {
    _semanticDevice: null,
    _topologicalResonator: null,
    myzelCarrierOsc: node('myzelCarrierOsc', ['frequency']),
    myzelSubOsc: node('myzelSubOsc', ['frequency']),
    myzelCarrierGain: node('myzelCarrierGain', ['gain']),
    myzelSubGain: node('myzelSubGain', ['gain']),
    myzelBodyGain: node('myzelBodyGain', ['gain']),
    myzelLowpass: node('myzelLowpass', ['frequency', 'Q']),
    myzelPan: null,
    myzelDriveGain: node('myzelDriveGain', ['gain']),
    myzelColorPostGain: node('myzelColorPostGain', ['gain']),
    myzelMasterGain: node('myzelMasterGain', ['gain']),
    myzelAirSend: node('myzelAirSend', ['gain']),
    myzelAirWetGain: node('myzelAirWetGain', ['gain']),
    myzelAirDelay: node('myzelAirDelay', ['delayTime']),
    myzelAirFeedback: node('myzelAirFeedback', ['gain']),
    myzelAirHighpass: node('myzelAirHighpass', ['frequency']),
    myzelFormantFilters: Array.from({ length: 3 }, (_, i) => node(`myzelFormantFilters[${i}]`, ['frequency', 'Q'])),
    myzelFormantGains: Array.from({ length: 3 }, (_, i) => node(`myzelFormantGains[${i}]`, ['gain'])),
    myzelOvertoneOscs: Array.from({ length: 3 }, (_, i) => node(`myzelOvertoneOscs[${i}]`, ['frequency', 'detune'])),
    myzelOvertoneGains: Array.from({ length: 3 }, (_, i) => node(`myzelOvertoneGains[${i}]`, ['gain'])),
    myzelConstellationFilter: node('myzelConstellationFilter', ['frequency', 'Q']),
    myzelConstellationOscs: Array.from({ length: 3 }, (_, i) => node(`myzelConstellationOscs[${i}]`, ['frequency', 'detune'])),
    myzelConstellationGains: Array.from({ length: 3 }, (_, i) => node(`myzelConstellationGains[${i}]`, ['gain'])),
  };
}

function matrix(scale = 1) {
  const row = (enabled, amount, myzelColorVoice) => ({ enabled, amount, targets: { myzelColorVoice } });
  return {
    schwarmdeuter: row(true, 0.62 * scale, 1),
    memoryFenster: row(true, 0.48 * scale, 0.72),
    psychedelicSpiral: row(true, 0.42 * scale, 0.62),
    clusterGlue: row(true, 0.38 * scale, 0.68),
    semanticFriction: row(true, 0.24 * scale, 0.72),
    topologicalResonator: row(true, 0.26 * scale, 0.74),
  };
}

function snapshot(seed) {
  const f = (n, d = 1) => ((seed * (n * 37 + 11)) % 997) / 997 * d;
  return {
    constellationTension: f(1), constellationFlux: f(2), constellationBrightness: f(3),
    constellationCentroidX: f(4), constellationCentroidY: f(5),
    myzelRelationTension: f(6), myzelVoidPressure: f(7), myzelLocalRoughness: f(8),
    myzelLocalBody: f(9), myzelLocalFormant: f(10), myzelSpatialWavefolder: f(11),
    myzelSpatialBitcrusher: f(12), myzelSpatialFormant: f(13), myzelSpatialShimmer: f(14),
    myzelSpatialSub: f(15), myzelSpatialResonator: f(16), myzelSpatialGrainBlur: f(17),
    myzelSpatialDrive: f(18), myzelSpatialChorus: f(19), myzelSpatialSpectralTilt: f(20),
    myzelSpatialQ: f(21), myzelClusterMass: seed % 3 === 0 ? undefined : f(22),
    myzelGestaltAsymmetry: f(23), myzelGestaltLinearity: f(24), myzelPaletteGlassAir: f(25),
    myzelPaletteMetalCluster: f(26), myzelPaletteReedFormant: f(27), myzelPaletteUnstableNoise: f(28),
    myzelPaletteWarmChoir: f(29), nearestNodeEnergy: f(30), maxEnergy: f(31), myceliumBallSpeed: f(32, 15),
    myzelPrimaryRelationInterference: f(33), myzelPrimaryRelationSparkle: f(34), myzelTopologicalRelationCount: seed % 4,
    constellationRatios: seed % 2 ? [1.25 + f(35), 1.5 + f(36), 1.875 + f(37), 2.5] : [],
    myzelTopologicalRelations: [],
  };
}

function run(api, seed) {
  const trace = [];
  const refs = makeRefs(trace);
  const nodeDeviceEnvelope = api.createRoom3NodeDeviceAudioEnvelope();
  const semanticEnvelope = { obs: 0.07, raw: 0.11 };
  const topologicalEnvelope = { relationEnergy: 0.09, interference: 0.05, sparkle: 0.03 };
  const audioCtx = { currentTime: 0.25 + seed * 0.031 };
  const result = api.updateRoom3NodeDeviceAudioFrame({
    audioCtx,
    refs,
    snapshot: snapshot(seed),
    baseHz: 82 + seed * 7.3,
    enabled: true,
    colorMixer: { enabled: true, volume: 0.83, carrier: 0.74, sub: 0.61, formant: 0.68, overtone: 0.57, drive: 0.66, air: 0.52 },
    nodalMatrix: matrix(0.72 + (seed % 5) * 0.06),
    nodeDeviceEnvelope,
    semanticEnvelope,
    topologicalEnvelope,
    layerMod: { masterGain: 0.63, overtoneRatios: [1.2, 1.48, 1.82] },
    interpreterMix: { constellationBlend: 0.71, driveAmount: 0.23, driveResponse: 0.67 },
    myzelDriveEnabled: seed % 4 !== 0,
    gate: 0.76,
    minFreq: 22,
    maxFreq: 2200,
  });
  return { result, trace, nodeDeviceEnvelope, semanticEnvelope, topologicalEnvelope };
}

const currentSource = fs.readFileSync(modulePath, 'utf8');
assert.ok(
  !currentSource.includes('deriveNodalConstellationFingerprint(snapshot, nodalMatrix)'),
  'Room III frame hotpath must not build the full constellation fingerprint when it consumes only scalar fields',
);

const current = await load(false);
const reference = await load(true);
for (let seed = 1; seed <= 24; seed += 1) {
  const actual = run(current, seed);
  const expected = run(reference, seed);
  assert.deepEqual(actual, expected, `R8 command/telemetry/envelope parity for deterministic frame ${seed}`);
}

console.log(JSON.stringify({
  pass: true,
  case: 'Room III scalar data preparation',
  framesCompared: 24,
  oracle: 'frozen R8 room3NodeDeviceAudioPath source',
  preserved: ['AudioParam command order', 'targets', 'times', 'time constants', 'telemetry', 'envelope state'],
  removedFromFrameHotpath: 'full nodal constellation fingerprint including unused dominantTargets derivation',
  physicalAudio: false,
}, null, 2));
