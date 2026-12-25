import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
export async function load(baselinePath, settingsBaselinePath) {
  const result = await build({ stdin: { contents: `
    export { scheduleRootFollowMaterialWindow } from './src/features/xensonar/rootFollow/rootFollowMaterialRenderer';
    export { DirtyRootFollowWalze, disposeAllDirtyRootFollowWalzen } from './src/features/xensonar/rootFollow/rootFollowDirtyMaschine';
    export { ROOT_FOLLOW_GRANULAR_PRESETS } from './src/features/xensonar/rootFollow/rootFollowGranularSettings';
  `, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser',
    plugins: baselinePath || settingsBaselinePath ? [{ name: 'independent-baseline', setup(b) {
      b.onLoad({ filter: /(?:rootFollowDirtyMaschine|rootFollowGranularSettings)\.ts$/ }, ({ path }) => {
        const baseline = path.endsWith('rootFollowDirtyMaschine.ts') ? baselinePath : settingsBaselinePath;
        return baseline ? { contents: fs.readFileSync(baseline, 'utf8'), loader: 'ts', resolveDir: path.slice(0, path.lastIndexOf('/')) } : null;
      });
    }}] : [],
  });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
}
export function context() {
  const nodes = [];
  function node(kind) {
    const n = { kind, connections: [], disconnected: false, starts: [], stops: [], automation: [],
      connect(target) { this.connections.push(target); }, disconnect() { this.disconnected = true; },
      start(...a) { this.starts.push(a); }, stop(...a) { this.stops.push(a); },
    };
    for (const key of ['gain', 'pan', 'frequency', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release']) {
      n[key] = { value: 0 };
      for (const method of ['cancelScheduledValues', 'setValueAtTime', 'setTargetAtTime', 'linearRampToValueAtTime', 'setValueCurveAtTime']) {
        n[key][method] = (...a) => n.automation.push([key, method, ...a.map(x => ArrayBuffer.isView(x) ? [...x] : x)]);
      }
    }
    nodes.push(n); return n;
  }
  return { currentTime: 0, sampleRate: 48000, nodes,
    createGain: () => node('gain'), createStereoPanner: () => node('pan'),
    createOscillator: () => node('oscillator'), createDynamicsCompressor: () => node('compressor'),
    createBufferSource: () => node('source'),
  };
}
export async function schedule(m, mode, options = {}) {
  const ctx = context(), target = ctx.createGain();
  const pcm = new Float32Array(48000);
  const buffer = { duration: 1, sampleRate: 48000, length: 48000, numberOfChannels: 1,
    getChannelData: () => pcm, copyFromChannel: (out, _ch, start = 0) => out.set(pcm.subarray(start, start + out.length)),
  };
  const entry = { id: 'raw-rfl', name: 'raw', bars: 1, rootHz: 220, role: 'loop' };
  const refs = { cacheRef: { current: new Map([[entry.id, buffer]]) }, gainRef: { current: target },
    activeNodesRef: { current: new Set() }, activeSynthVoicesRef: { current: new Map() }, tokenRef: { current: 1 }, timerRef: { current: null },
  };
  let root = 220;
  const dynamicRefs = { volumeRef: { current: .3 }, granulationModeRef: { current: mode },
    granularSettingsRef: { current: options.settings ?? m.ROOT_FOLLOW_GRANULAR_PRESETS[mode] },
    getCurrentRootHzRef: { current: () => root }, getForgeSendRef: { current: () => null },
  };
  let state = { nextSliceStart: .03, sessionAnchorHz: null, materialSmoothedRootHz: null };
  const results = [];
  for (let i = 0; i < 12; i++) {
    ctx.currentTime = i * .035; root = options.fixedRoot ? 220 : 220 * 2 ** ((i % 7) / 12);
    state = await m.scheduleRootFollowMaterialWindow({ ctx, entry, quantizeBpm: 120,
      rootFollowLoopTimeMode: 'normal', refs, dynamicRefs, transportAnchor: 0, rootFollowPolicy: options.policy, audioPressureBias: options.pressure ?? 0, ...state });
    results.push(state);
  }
  const sources = ctx.nodes.filter(n => n.kind === 'source');
  // Audible destination stays elasticInput -> outputBus -> compressor -> target.
  const elastic = sources[0].connections[0].connections[0];
  const output = elastic.connections[0], compressor = output.connections[0];
  assert.equal(compressor.kind, 'compressor'); assert.equal(compressor.connections[0], target);
  assert.equal(output.gain.value, .72);
  assert.deepEqual([compressor.threshold.value, compressor.knee.value, compressor.ratio.value, compressor.attack.value, compressor.release.value], [-14, 6, 6, .004, .09]);
  const signature = { results, elastic: elastic.automation, outputGain: output.gain.value,
    grains: sources.map(s => ({ starts: s.starts, stops: s.stops, rate: s.automation,
      gain: s.connections[0].automation })),
  };
  const automationCount = ctx.nodes.reduce((n, node) => n + node.automation.length, 0);
  m.disposeAllDirtyRootFollowWalzen();
  assert.ok(elastic.disconnected && output.disconnected && compressor.disconnected);
  return { ctx, signature, grainCount: sources.length, automationCount };
}
