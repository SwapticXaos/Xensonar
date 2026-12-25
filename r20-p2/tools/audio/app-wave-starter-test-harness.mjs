import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { build, transform } from 'esbuild';

const root = path.resolve(import.meta.dirname, '../..');
export const appSource = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

// Select declarations by their AST identity, not by adjacent source markers.
// The functions under test are the current App implementation, not a fixture or
// a rewritten route. React/AudioContext shells and renderer ingress are ports.
export function extractAppWaveStarterFunctions(source = appSource) {
  const file = ts.createSourceFile('App.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  assert.equal(file.parseDiagnostics.length, 0, 'App fixture must parse');
  const names = ['getWaveStarterDirectSafeLane', 'allowLiveGestureStart', 'playWaveStartSound', 'emitWaveStartSound'];
  const declarations = new Map(names.map(name => [name, []]));
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && declarations.has(node.name.text)) {
      assert(node.initializer && ts.isArrowFunction(node.initializer), `${node.name.text}: expected executable arrow function`);
      declarations.get(node.name.text).push(node.initializer.getText(file));
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return names.map(name => {
    const matches = declarations.get(name);
    assert.equal(matches.length, 1, `${name}: expected exactly one App declaration`);
    return `const ${name} = ${matches[0]};`;
  }).join('\n');
}

const exports = {
  'audio/waveStarter9061DirectContract': '*',
  'audio/waveStarterDirectSafeLane': 'createWaveStarterDirectSafeLane',
  'audio/liveGestureStartGate': 'createLiveGestureStartGate',
  'audio/waveStarterEmitState': 'resolveWaveStarterEmitState',
  'audio/waveStarterResolvedDirectCorePlan': 'assessWaveStarterDirectCorePlan',
  'audio/waveStarterExecutionEligibility': 'resolveWaveStarterExecutionEligibility',
  'bluefield/waveStarterImmediateOwnerBoundary': 'routeWaveStarterImmediateOwner',
  'bluefield/waveStarterDirectExecutorSelection': 'resolveWaveStarterNormalDirectExecutor',
};
const contents = Object.entries(exports).map(([module, name]) =>
  `export ${name === '*' ? '*' : `{${name}}`} from './src/features/xensonar/${module}';`).join('\n') +
  "\nexport {resolveWaveStarterPlaybackSelection} from './src/features/soundLibrary/waveStarterSoundAdapter';";
const bundle = await build({ stdin: { contents, resolveDir: root }, bundle: true, write: false,
  format: 'esm', platform: 'browser', logLevel: 'silent' });
export const routingApi = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const compiled = new Map();

export async function createAppWaveStarterRig({ source = appSource, executor = 'browser-c11', c11Accept = true } = {}) {
  if (!compiled.has(source)) {
    const result = await transform(extractAppWaveStarterFunctions(source) +
      '\nglobalThis.play=playWaveStartSound;globalThis.emit=emitWaveStartSound;', { loader: 'ts' });
    compiled.set(source, result.code);
  }
  let now = 1000, voiceAvailable = true, entrophon = false;
  const calls = { c11: [], native: [], xrg: [], pilot: [], legacy: [], modern: [], bypass: [], prime: [], fx: [] };
  const ref = current => ({ current });
  const forbiddenGraph = () => { throw new Error('App routing built an AudioNode before renderer ingress'); };
  const ctx = { state: 'running', sampleRate: 48000, get currentTime() { return now / 1000; },
    createGain: forbiddenGraph, createOscillator: forbiddenGraph, createBiquadFilter: forbiddenGraph };
  const realm = {
    ...routingApi,
    createWaveStarterDirectSafeLane: deps => routingApi.createWaveStarterDirectSafeLane({ ...deps, nowMs: () => now }),
    audioCtx: ctx, audioCtxRef: ref(ctx), waveStarterDirectSafeLaneRef: ref(null),
    waveStarterDirectEmitRef: ref(null), activeScheduledTonesRef: ref([]),
    transientRuntimeRef: ref({ canAdmitVoice: () => voiceAvailable }),
    liveGestureStartGate: routingApi.createLiveGestureStartGate(),
    snapshotAudioPressureMap: () => ({}), resolveAudioPressureBiasFromSnapshot: () => ({ pressureBias: 0 }),
    waveSoundRuntimeRef: ref({ enabled: true, preset: 'glass_ping', volume: .3 }),
    readResonanceCursorSnapshot: () => ({ cursorX: 0, cursorY: .5 }), nexusRefs: ref({}),
    primeMyzelFromY: (...args) => calls.prime.push(args),
    waveStartOctaveHoldRef: ref(false), waveSoundSwellRef: ref(0), longToneHoldRef: ref(false),
    nexusParamsRef: ref({ waveTimbreGradientEnabled: false, waveTimbreGradientX: 'none',
      waveVolumeGradientEnabled: false, waveVolumeGradientX: 'none', waveOvertonesEnabled: false,
      waveOvertones: {}, waveOvertoneWaveform: 'sine', waveOvertoneMode: 'direct', waveOvertoneGlobalLevel: 1 }),
    myzelEnabled: false, room3BodyEnabledRef: ref(false), myzelTopologyModeRef: ref('field'),
    collectiveMemoryEnabled: false, collectiveMemoryUi: { waves: { enabled: false, send: 0, wet: 0 } },
    psychedelicSpiralEnabled: false, psychedelicSpiralUi: { waves: { enabled: false, send: 0 } },
    nParamsUI: { droneDriveOn: false, rootFollowLoopActive: false },
    transientDriveUi: { waves: { enabled: false, send: 0 } }, enterHoldPsyFxEnabled: false,
    enterHoldRef: ref(false), enterHoldPsyFxUi: { waveSend: 0 },
    schwarmEnabled: false, schwarmUi: { waves: { enabled: false, send: 0 } },
    myzelPostFxEnabled: false, myzelPostFxParallel: 0,
    browserWaveStarterImplant: { enabled: true, tryAttack: a => { calls.c11.push(a); return c11Accept; },
      noteLegacyBypass: (...args) => calls.bypass.push(args) },
    nativeWaveStarterPilot: { enabled: true, tryAttack: a => { calls.pilot.push(a); return false; } },
    nativePlayerOwner: { ownerRef: ref({ state: 'open', playerAction: a => { calls.native.push(a); return -1; } }) },
    xrgGovernor: { governorRef: ref({ presets: { index: () => 0 }, playerAction: a => { calls.xrg.push(a); return -1; } }) },
    waveStarterNormalDirectExecutor: executor, NO_WAVE_AUX_TARGETS: [],
    isEntrophonWaveVoiceActive: () => entrophon,
    emitWaveStarterAttack: a => calls.legacy.push(a),
    getWaveStarterLaneRuntimeBridgeDeps: () => ({}), requestWaveStarterLaneAttack: (...a) => calls.modern.push(a),
    ensureWaveStarterFxRoutes: () => calls.fx.push('ensure'), buildWaveStarterAuxTargets: () => [],
    beginTransientEvent() {}, getLiveMasterBus: () => null, playScheduledTone() {},
    triggerRoom3BodyExciter() {}, enqueueWaveOvertoneArp() {},
  };
  for (const name of ['ensureCollectiveMemoryFx', 'ensurePsychedelicSpiralDevice', 'ensureTransientDriveDevice',
    'ensureEnterHoldPsyFxDevice', 'ensureSchwarmdeuterDevice', 'ensureMyzelPostFxRouter']) realm[name] = () => calls.fx.push(name);
  for (const name of ['transientDriveSendsRef', 'psychedelicSpiralSendsRef', 'collectiveFxRef',
    'enterHoldPsyFxSendsRef', 'schwarmdeuterSendsRef', 'myzelPostFxSendsRef']) realm[name] = ref({ waves: null });
  vm.runInNewContext(compiled.get(source), realm, { filename: 'current-App-wave-routing.js' });
  realm.waveStarterDirectEmitRef.current = realm.emit;
  return { realm, ctx, calls, play: (...args) => realm.play(...args),
    get now() { return now; }, advance: ms => { now += ms; },
    setVoiceAvailable: value => { voiceAvailable = value; }, setEntrophon: value => { entrophon = value; },
    dispose: () => realm.waveStarterDirectSafeLaneRef.current?.dispose() };
}
