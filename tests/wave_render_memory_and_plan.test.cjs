'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const PLAN_JS = compileOne(path.join(ROOT, 'src/ts/wave/waveRenderPlan.ts'), { minify: false });
const CORE_SRC = fs.readFileSync(path.join(ROOT, 'src/post-oct/015-xen-wave-editor-w01-modules.js'), 'utf8');
const DSP_SRC = fs.readFileSync(path.join(ROOT, 'src/post-oct/015c-xen-wave-dsp-w01.js'), 'utf8');

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function tick() {
  return new Promise((resolve) => setImmediate(resolve));
}

function bitEqualChannels(a, b) {
  assert.equal(a.length, b.length, 'channel count mismatch');
  for (let c = 0; c < a.length; c++) {
    assert.equal(a[c].length, b[c].length, `channel ${c} length mismatch`);
    const ua = new Uint32Array(a[c].buffer, a[c].byteOffset, a[c].length);
    const ub = new Uint32Array(b[c].buffer, b[c].byteOffset, b[c].length);
    for (let i = 0; i < ua.length; i++) {
      if (ua[i] !== ub[i]) {
        assert.fail(`channel ${c} sample ${i} differs: ${a[c][i]} (0x${ua[i].toString(16)}) !== ${b[c][i]} (0x${ub[i].toString(16)})`);
      }
    }
  }
}

function assertExactMetrics(a, b) {
  assert.equal(a.channels.length, b.channels.length);
  for (let i = 0; i < a.channels.length; i++) {
    assert.ok(Object.is(a.channels[i].peak, b.channels[i].peak), `ch ${i} peak mismatch`);
    assert.ok(Object.is(a.channels[i].rms, b.channels[i].rms), `ch ${i} rms mismatch`);
    assert.ok(Object.is(a.channels[i].clippedCount, b.channels[i].clippedCount), `ch ${i} clippedCount mismatch`);
  }
  assert.ok(Object.is(a.peak, b.peak), 'overall peak mismatch');
  assert.ok(Object.is(a.clippedCount, b.clippedCount), 'overall clippedCount mismatch');
  assert.equal(a.originalFrames, b.originalFrames, 'originalFrames mismatch');
  assert.equal(a.tailMode, b.tailMode, 'tailMode mismatch');
  assert.deepEqual(JSON.parse(JSON.stringify(a.effects)), JSON.parse(JSON.stringify(b.effects)));
}

function makeWave(frames, channels = 2, seed = 1) {
  const out = [];
  for (let c = 0; c < channels; c++) {
    const ch = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      ch[i] = Math.sin((i + 1) * (0.07 + 0.03 * c) + seed) * 0.45 + Math.cos(i * 0.019 + c) * 0.15;
    }
    out.push(ch);
  }
  return out;
}

function createHarness(opts = {}) {
  const manualWorkers = !!opts.manualWorkers;
  const manualGraph = !!opts.manualGraph;
  const trackAllocations = !!opts.trackAllocations;
  const simulateDetach = opts.simulateDetach !== false;
  const fastBenchmarkWorker = !!opts.fastBenchmarkWorker;
  const blobStore = new Map();
  let urlSeq = 0;

  const workers = [];
  const graphCalls = [];
  const vstCalls = [];
  const allocLog = [];
  let peakAbDelta = 0;
  const baseAb = process.memoryUsage().arrayBuffers;

  const sampleMem = () => {
    const delta = Math.max(0, process.memoryUsage().arrayBuffers - baseAb);
    if (delta > peakAbDelta) peakAbDelta = delta;
  };

  class FakeBlob {
    constructor(parts) {
      this.text = parts.map((p) => String(p)).join('');
    }
  }

  const Float32ArrayCtor = trackAllocations
    ? new Proxy(Float32Array, {
        construct(target, args) {
          const arr = Reflect.construct(target, args, target);
          allocLog.push({
            bytes: arr.byteLength,
            frames: arr.length,
            afterFirstWorker: workers.length > 0,
          });
          sampleMem();
          return arr;
        },
      })
    : Float32Array;

  function validateTransferList(transfers) {
    if (!Array.isArray(transfers)) return;
    const seen = new Set();
    for (const buf of transfers) {
      if (!(buf instanceof ArrayBuffer)) throw new TypeError('Transfer entry must be an ArrayBuffer.');
      if (seen.has(buf)) throw new DOMException('Duplicate ArrayBuffer in transfer list.', 'DataCloneError');
      if (buf.byteLength === 0 && opts.rejectZeroTransfer) {
        throw new DOMException('Detached ArrayBuffer in transfer list.', 'DataCloneError');
      }
      seen.add(buf);
    }
  }

  class ControlledWorker {
    constructor(url) {
      const code = blobStore.get(url);
      if (!code) throw new Error('Unknown worker URL: ' + url);
      this.url = url;
      this.code = code;
      this.onmessage = null;
      this.onerror = null;
      this.terminated = false;
      this.posted = [];
      this.transferLists = [];
      this.id = workers.length;
      workers.push(this);
    }

    _executeReal(data, emitProgress) {
      if (fastBenchmarkWorker) {
        // Lightweight worker double that mutates transferred buffers in place (identical
        // buffer-ownership semantics to the real worker without running 14.4M-sample JS loops).
        const chs = data.channels;
        const s = data.range.start;
        const e = data.range.end;
        const effects = [];
        for (const node of data.nodes) {
          if (node.type === 'gain') {
            const g = Math.pow(10, (node.params?.gainDb || 0) / 20);
            for (const ch of chs) for (let i = s; i < e; i++) ch[i] *= g;
          }
          effects.push({ id: node.id, type: node.type, start: s, end: e, tailFrames: 0, tailCapped: false });
        }
        const chMetrics = chs.map((ch) => {
          let peak = 0;
          let sum = 0;
          let clippedCount = 0;
          for (let i = 0; i < ch.length; i++) {
            const v = ch[i];
            if (v - v !== 0) throw new Error('The DSP produced non-finite samples; the result is discarded.');
            const a = v < 0 ? -v : v;
            if (a > peak) peak = a;
            sum += v * v;
            if (a > 1) clippedCount++;
          }
          return { peak, rms: ch.length ? Math.sqrt(sum / ch.length) : 0, clippedCount };
        });
        if (emitProgress) emitProgress({ kind: 'progress', progress: 1 });
        sampleMem();
        return {
          kind: 'result',
          result: {
            jobId: data.jobId,
            documentId: data.documentId,
            revision: data.revision,
            sampleRate: data.sampleRate,
            channels: chs,
            frames: chs[0].length,
            metrics: {
              channels: chMetrics,
              peak: Math.max(...chMetrics.map((m) => m.peak)),
              clippedCount: chMetrics.reduce((acc, m) => acc + m.clippedCount, 0),
              originalFrames: chs[0].length,
              tailMode: data.tailMode,
              effects,
            },
          },
        };
      }

      const workerSelf = {
        onmessage: null,
        postMessage: (msg) => {
          if (msg.kind === 'progress') {
            if (emitProgress) emitProgress(msg);
          } else {
            this._lastRealResult = msg;
          }
        },
      };
      const ctx = vm.createContext({
        self: workerSelf,
        Float32Array,
        Float64Array,
        Int32Array,
        Uint32Array,
        Uint8Array,
        ArrayBuffer,
        Math,
        Number,
        Object,
        Array,
        Map,
        Set,
        JSON,
        Error,
        RangeError,
        TypeError,
        isFinite,
        isNaN,
      });
      vm.runInContext(this.code, ctx, { filename: 'dsp-worker-blob.js' });
      this._lastRealResult = null;
      workerSelf.onmessage({ data });
      return this._lastRealResult;
    }

    postMessage(data, transfer) {
      validateTransferList(transfer);
      this.transferLists.push(Array.isArray(transfer) ? transfer.slice() : []);
      // Simulate real structured-clone transfer: detach original ArrayBuffers on sender side
      // and deliver fresh views pointing to the transferred memory inside the worker.
      let delivered = data;
      if (simulateDetach && Array.isArray(transfer) && transfer.length && Array.isArray(data?.channels)) {
        const specs = data.channels.map((ch) => ({
          buf: ch.buffer,
          byteOffset: ch.byteOffset,
          length: ch.length,
        }));
        const moved = new Map();
        for (const buf of transfer) {
          if (typeof buf.transfer === 'function') {
            moved.set(buf, buf.transfer());
          }
        }
        if (moved.size) {
          delivered = {
            ...data,
            channels: data.channels.map((ch, idx) => {
              const s = specs[idx];
              const nb = moved.get(s.buf);
              return nb ? new Float32Array(nb, s.byteOffset, s.length) : ch;
            }),
          };
        }
      }
      this.posted.push(delivered);
      sampleMem();
      if (manualWorkers || this.terminated) return;
      const out = this._executeReal(delivered, (pMsg) => {
        if (!this.terminated && typeof this.onmessage === 'function') this.onmessage({ data: pMsg });
      });
      if (!this.terminated && out && typeof this.onmessage === 'function') {
        this.onmessage({ data: out });
      }
    }

    resolveReal() {
      const data = this.posted[this.posted.length - 1];
      const out = this._executeReal(data, (pMsg) => {
        if (!this.terminated && typeof this.onmessage === 'function') this.onmessage({ data: pMsg });
      });
      if (!this.terminated && out && typeof this.onmessage === 'function') {
        this.onmessage({ data: out });
      }
      return out;
    }

    terminate() {
      this.terminated = true;
    }
  }

  const psyLabRoom = {
    fxPatches: () => [{ name: 'TestPatch', params: { amount: 1 } }],
    gridRes: () => [220],
    fxRender(args) {
      const compute = () => {
        if (typeof opts.psyLabRun === 'function') return opts.psyLabRun(args);
        const scale = typeof opts.graphScale === 'number' ? opts.graphScale : 0.5;
        return args.channels.map((ch) => {
          const out = new Float32Array(ch.length);
          for (let i = 0; i < ch.length; i++) out[i] = ch[i] * scale;
          return out;
        });
      };
      const rec = { args, gate: null };
      graphCalls.push(rec);
      if (!manualGraph) return Promise.resolve(compute());
      const gate = deferred();
      rec.gate = gate;
      rec.resolveReal = () => gate.resolve(compute());
      return gate.promise;
    },
  };

  const sandbox = {
    window: null,
    globalThis: null,
    Worker: ControlledWorker,
    Blob: FakeBlob,
    URL: {
      createObjectURL(blob) {
        const url = 'blob:n05-' + ++urlSeq;
        blobStore.set(url, blob.text);
        return url;
      },
      revokeObjectURL(url) {
        blobStore.delete(url);
      },
    },
    __xenLoadDeferred(room) {
      return room === 'psylab' ? psyLabRoom : null;
    },
    __XenDesktop: {
      isDesktop: false,
      wavePlugin: {
        async renderOffline(req) {
          vstCalls.push(req);
          if (typeof opts.vstRun === 'function') return opts.vstRun(req);
          const extra = req.tailSec === 0 ? 0 : Math.min(32, Math.max(0, Math.round(req.tailSec > 0 ? req.tailSec * req.sampleRate : 16)));
          const out = req.channels.map((ch) => {
            const y = new Float32Array(ch.length + extra);
            for (let i = 0; i < ch.length; i++) y[i] = ch[i] * 0.75;
            for (let i = 0; i < extra; i++) y[ch.length + i] = 0.05 * (1 - i / Math.max(1, extra));
            return y;
          });
          return { channels: out };
        },
      },
    },
    Float32Array: Float32ArrayCtor,
    Float64Array,
    Int32Array,
    Uint32Array,
    Uint8Array,
    ArrayBuffer,
    Math,
    Number,
    Object,
    Array,
    Map,
    Set,
    JSON,
    Promise,
    Error,
    RangeError,
    TypeError,
    DOMException,
    AbortController,
    console,
    isFinite,
    isNaN,
    performance,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  if (opts.loadPlanner !== false) {
    vm.runInNewContext(PLAN_JS, sandbox, { filename: 'waveRenderPlan.ts' });
  }
  if (opts.loadCore) {
    vm.runInNewContext(CORE_SRC, sandbox, { filename: '015-xen-wave-editor-w01-modules.js' });
  }
  vm.runInNewContext(DSP_SRC, sandbox, { filename: '015c-xen-wave-dsp-w01.js' });

  return {
    dsp: sandbox.__XenWaveDSPW01,
    core: sandbox.__XenWaveCoreW01 || null,
    planApi: sandbox.__XenTs_waveRenderPlan || null,
    workers,
    graphCalls,
    vstCalls,
    allocLog,
    getPeakAbDelta: () => {
      sampleMem();
      return peakAbDelta;
    },
    sandbox,
  };
}

test('N05 · Pure TS planner & exclusive buffer-ownership guards', () => {
  const { planApi } = createHarness();
  assert.ok(planApi, '__XenTs_waveRenderPlan must be installed');

  const isG = (n) => n.type === 'psyLabFx' || n.type === 'vstPlugin';

  // Empty chain -> single empty worker stage
  const empty = planApi.planWaveRenderStages([], isG);
  assert.equal(empty.stages.length, 1);
  assert.equal(empty.stages[0].kind, 'worker');
  assert.equal(empty.stages[0].nodes.length, 0);
  assert.equal(empty.hasGraph, false);
  assert.equal(empty.endsWithGraph, false);

  // Worker-only chain -> 1 worker stage
  const wOnly = planApi.planWaveRenderStages([{ type: 'gain' }, { type: 'lowpass' }], isG);
  assert.equal(wOnly.stages.length, 1);
  assert.equal(wOnly.stages[0].kind, 'worker');
  assert.equal(wOnly.stages[0].nodes.length, 2);
  assert.equal(wOnly.hasGraph, false);
  assert.equal(wOnly.endsWithGraph, false);

  // Graph-only -> 1 graph stage, endsWithGraph = true
  const gOnly = planApi.planWaveRenderStages([{ type: 'psyLabFx' }], isG);
  assert.equal(gOnly.stages.length, 1);
  assert.equal(gOnly.stages[0].kind, 'graph');
  assert.equal(gOnly.hasGraph, true);
  assert.equal(gOnly.endsWithGraph, true);

  // Mixed W->W->G->G->W
  const mixedNodes = [
    { id: '1', type: 'gain' },
    { id: '2', type: 'highpass' },
    { id: '3', type: 'psyLabFx' },
    { id: '4', type: 'vstPlugin' },
    { id: '5', type: 'limiter' },
  ];
  const mixed = planApi.planWaveRenderStages(mixedNodes, isG);
  assert.deepEqual(
    Array.from(mixed.stages, (s) => (s.kind === 'worker' ? `W:${s.nodes.length}` : `G:${s.node.id}`)),
    ['W:2', 'G:3', 'G:4', 'W:1']
  );
  assert.equal(mixed.hasGraph, true);
  assert.equal(mixed.endsWithGraph, false);
  assert.equal(mixed.totalNodes, 5);

  // Exclusivity guards
  const a = new Float32Array(32);
  const b = new Float32Array(32);
  assert.equal(planApi.areExclusiveTransferChannels([a, b]), true);
  assert.equal(planApi.areExclusiveTransferChannels([a, b], new Set([a.buffer])), false, 'source buffer alias rejected');
  assert.equal(planApi.areExclusiveTransferChannels([a, a]), false, 'duplicate channel buffer rejected');

  // Views on shared ArrayBuffer & overlapping subarrays MUST be rejected
  const shared = new Float32Array(128);
  assert.equal(
    planApi.areExclusiveTransferChannels([shared.subarray(0, 64), shared.subarray(64, 128)]),
    false,
    'disjoint views on shared ArrayBuffer rejected'
  );
  assert.equal(
    planApi.areExclusiveTransferChannels([shared.subarray(0, 64), shared.subarray(32, 96)]),
    false,
    'overlapping subarrays rejected'
  );
  assert.equal(
    planApi.areExclusiveTransferChannels([shared.subarray(16, 80)]),
    false,
    'offset sub-view rejected'
  );

  // Detached buffer rejected
  const det = new Float32Array(16);
  if (typeof det.buffer.transfer === 'function') {
    det.buffer.transfer();
    assert.equal(planApi.areExclusiveTransferChannels([det]), false, 'detached buffer rejected');
  }

  // prepareWorkerChannels: owned=false always copies; owned=true transfers zero-copy iff exclusive
  const prepUnowned = planApi.prepareWorkerChannels([a, b], false, null);
  assert.equal(prepUnowned.copied, true);
  assert.notEqual(prepUnowned.channels[0].buffer, a.buffer);

  const prepOwned = planApi.prepareWorkerChannels([a, b], true, null);
  assert.equal(prepOwned.copied, false);
  assert.equal(prepOwned.channels[0].buffer, a.buffer);

  const prepShared = planApi.prepareWorkerChannels([shared.subarray(0, 64), shared.subarray(32, 96)], true, null);
  assert.equal(prepShared.copied, true, 'shared views force safe private copy even when owned=true');
  assert.notEqual(prepShared.channels[0].buffer, prepShared.channels[1].buffer);

  // computeRenderMetrics rejects non-finite samples
  const bad = new Float32Array([0.1, Number.NaN, 0.2]);
  assert.throws(() => planApi.computeRenderMetrics([bad], 3, 'truncate', []), /non-finite/i);
});

test('N05 · Pre-copy validation rejects bad inputs and pre-aborted signals with ZERO buffer copies', async () => {
  const src = makeWave(128, 2, 2);
  const cases = [
    { name: 'empty channels', req: { sampleRate: 48000, channels: [], range: { start: 0, end: 0 }, nodes: [] } },
    { name: 'mismatched lengths', req: { sampleRate: 48000, channels: [new Float32Array(16), new Float32Array(32)], range: { start: 0, end: 16 }, nodes: [] } },
    {
      name: 'PCM limit > 512 MiB',
      req: {
        sampleRate: 48000,
        // Fake oversized Float32Array-like check via two views of length 67,108,865 would allocate;
        // instead check real Float32Array with desktop=false by creating a single 1-frame? No, check
        // exact limit via 2 channels * 67_108_865 would be 512 MiB; test via Proxy? instanceof Float32Array!
        // Use a real range overflow + sampleRate + invalid tailMode + invalid targetRange + aborted signal.
        channels: src,
        range: { start: 10, end: 200 },
        nodes: [],
      },
    },
    { name: 'invalid range start > end', req: { sampleRate: 48000, channels: src, range: { start: 64, end: 32 }, nodes: [] } },
    {
      name: 'invalid per-node targetRange',
      req: {
        sampleRate: 48000,
        channels: src,
        range: { start: 0, end: 128 },
        nodes: [{ id: 'g', type: 'gain', params: { gainDb: 3 }, targetRange: { start: 0, end: 999 } }],
      },
    },
    { name: 'invalid tailMode', req: { sampleRate: 48000, channels: src, range: { start: 0, end: 128 }, tailMode: 'bogus', nodes: [] } },
    {
      name: 'invalid channel selection',
      req: {
        sampleRate: 48000,
        channels: src,
        range: { start: 0, end: 128 },
        nodes: [{ id: 'g', type: 'gain', channels: 'M', params: { gainDb: 3 } }],
      },
    },
    {
      name: 'already aborted signal',
      req: {
        sampleRate: 48000,
        channels: src,
        range: { start: 0, end: 128 },
        nodes: [
          { id: 'w1', type: 'gain', params: { gainDb: 3 } },
          { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 1 } },
        ],
      },
      opts: (() => {
        const ac = new AbortController();
        ac.abort();
        return { signal: ac.signal };
      })(),
    },
  ];

  for (const c of cases) {
    const h = createHarness({ trackAllocations: true });
    await assert.rejects(h.dsp.render(c.req, c.opts || {}));
    assert.equal(h.allocLog.length, 0, `${c.name}: must allocate 0 Float32Arrays before failing validation`);
    assert.equal(h.workers.length, 0, `${c.name}: must spawn 0 workers`);
  }

  // Explicit >512 MiB PCM limit check using a subclass overriding only length (zero memory allocation)
  const hLimit = createHarness({ trackAllocations: true });
  const fakeHuge = Object.create(Float32Array.prototype);
  Object.defineProperty(fakeHuge, 'length', { value: 68 * 1024 * 1024 });
  Object.defineProperty(fakeHuge, 'buffer', { value: new ArrayBuffer(0) });
  await assert.rejects(
    hLimit.dsp.render({
      sampleRate: 48000,
      channels: [fakeHuge, fakeHuge],
      range: { start: 0, end: 10 },
      nodes: [{ id: 'w', type: 'gain', params: { gainDb: 3 } }],
    }),
    /512 MiB/
  );
  assert.equal(hLimit.allocLog.length, 0, 'PCM limit rejection must happen before first copy');
  assert.equal(hLimit.workers.length, 0);
});

test('N05 · Bit-identical equivalence vs legacyCopyPath across mono/stereo, edge/partial selections, all 3 tail modes, and stage shapes', async () => {
  const sr = 8000;
  const mono = makeWave(128, 1, 3);
  const stereo = makeWave(128, 2, 7);

  const scenarios = [
    {
      name: 'mono full truncate W->G',
      channels: mono,
      range: { start: 0, end: 128 },
      tailMode: 'truncate',
      nodes: [
        { id: 'w1', type: 'gain', params: { gainDb: 3 }, automation: {} },
        { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 0.7, crystalOn: 0 }, automation: {} },
      ],
    },
    {
      name: 'stereo partial overlay W->G',
      channels: stereo,
      range: { start: 16, end: 80 },
      tailMode: 'overlay',
      nodes: [
        { id: 'w1', type: 'gain', params: { gainDb: -4 }, automation: {} },
        { id: 'g1', type: 'vstPlugin', pluginId: 'vst-eq', params: { wet: 0.6, outputDb: 1.5, tailSec: 0.002 }, automation: {} },
      ],
    },
    {
      name: 'stereo edge-start extend G alone',
      channels: stereo,
      range: { start: 0, end: 8 },
      tailMode: 'extend',
      nodes: [
        { id: 'g1', type: 'vstPlugin', pluginId: 'vst-verb', params: { wet: 0.85, outputDb: 0, tailSec: 0.004 }, automation: {} },
      ],
    },
    {
      name: 'stereo edge-end extend W->G->W',
      channels: stereo,
      range: { start: 112, end: 128 },
      tailMode: 'extend',
      nodes: [
        { id: 'w1', type: 'gain', params: { gainDb: 4 }, automation: {} },
        { id: 'g1', type: 'vstPlugin', pluginId: 'vst-verb', params: { wet: 0.8, outputDb: -1, tailSec: 0.003 }, automation: {} },
        { id: 'w2', type: 'gain', params: { gainDb: -2 }, automation: {} },
      ],
    },
    {
      name: 'stereo partial overlay G->W',
      channels: stereo,
      range: { start: 24, end: 96 },
      tailMode: 'overlay',
      nodes: [
        { id: 'g1', type: 'vstPlugin', pluginId: 'vst-sat', params: { wet: 0.5, outputDb: 0, tailSec: 0.002 }, automation: {} },
        { id: 'w1', type: 'gain', params: { gainDb: 2.5 }, automation: {} },
      ],
    },
    {
      name: 'neutral/bypassed graph alone',
      channels: stereo,
      range: { start: 0, end: 128 },
      tailMode: 'truncate',
      nodes: [{ id: 'g0', type: 'psyLabFx', bypass: true, params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} }],
    },
  ];

  for (const sc of scenarios) {
    const hNew = createHarness();
    const hLeg = createHarness();
    const reqBase = {
      jobId: 'eq-' + sc.name,
      documentId: 'doc-eq',
      revision: 1,
      sampleRate: sr,
      channels: sc.channels.map((c) => new Float32Array(c)),
      range: sc.range,
      tailMode: sc.tailMode,
      nodes: sc.nodes,
    };
    const reqLeg = {
      ...reqBase,
      channels: sc.channels.map((c) => new Float32Array(c)),
    };

    const resNew = await hNew.dsp.render(reqBase);
    const resLeg = await hLeg.dsp.render(reqLeg, { legacyCopyPath: true });

    bitEqualChannels(resNew.channels, resLeg.channels);
    assertExactMetrics(resNew.metrics, resLeg.metrics);
    // Source channels must stay bit-identical to original input
    bitEqualChannels(reqBase.channels, sc.channels);
    // Returned channels must never alias caller's buffers (even on neutral graph!)
    for (let c = 0; c < reqBase.channels.length; c++) {
      assert.notEqual(resNew.channels[c].buffer, reqBase.channels[c].buffer, `${sc.name}: result aliases source ch ${c}`);
    }
  }
});

test('N05 · Non-deterministic native graph: calibrate tolerance from repeated runs before comparing new vs legacy', async () => {
  // Simulate a native graph with slight run-to-run floating-point variance (<= 2e-6)
  let runSeq = 0;
  const noisyVst = (req) => {
    runSeq++;
    const jitter = ((runSeq % 3) - 1) * 1.5e-6;
    return {
      channels: req.channels.map((ch) => {
        const y = new Float32Array(ch.length);
        for (let i = 0; i < ch.length; i++) y[i] = ch[i] * 0.75 + jitter;
        return y;
      }),
    };
  };

  const src = makeWave(256, 2, 11);
  const makeReq = () => ({
    jobId: 'nd-graph',
    documentId: 'doc-nd',
    revision: 1,
    sampleRate: 48000,
    channels: src.map((c) => new Float32Array(c)),
    range: { start: 0, end: 256 },
    tailMode: 'truncate',
    nodes: [
      { id: 'w1', type: 'gain', params: { gainDb: 3 }, automation: {} },
      { id: 'g1', type: 'vstPlugin', pluginId: 'native-nd', params: { wet: 1, outputDb: 0, tailSec: 0 }, automation: {} },
    ],
  });

  // 1. Calibrate baseline repeat-measurement variance on legacy path
  const hCal = createHarness({ vstRun: noisyVst });
  const refRuns = [];
  for (let r = 0; r < 4; r++) refRuns.push(await hCal.dsp.render(makeReq(), { legacyCopyPath: true }));
  let maxRepeatDelta = 0;
  for (let r = 1; r < refRuns.length; r++) {
    for (let c = 0; c < 2; c++) {
      for (let i = 0; i < 256; i++) {
        maxRepeatDelta = Math.max(maxRepeatDelta, Math.abs(refRuns[r].channels[c][i] - refRuns[0].channels[c][i]));
      }
    }
  }
  const calibratedTolerance = maxRepeatDelta * 2 + 1e-7;
  assert.ok(maxRepeatDelta > 0 && calibratedTolerance < 1e-4, `calibrated tolerance=${calibratedTolerance}`);

  // 2. Compare N05 path against legacy reference within calibrated tolerance
  const hNew = createHarness({ vstRun: noisyVst });
  const resNew = await hNew.dsp.render(makeReq());
  let maxDiff = 0;
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < 256; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(resNew.channels[c][i] - refRuns[0].channels[c][i]));
    }
  }
  assert.ok(
    maxDiff <= calibratedTolerance,
    `new vs legacy diff ${maxDiff} exceeded calibrated tolerance ${calibratedTolerance}`
  );
});

test('N05 · Graph side-effects, views on shared ArrayBuffer, and overlapping subarrays', async () => {
  // 1. Side-effecting vstPlugin that mutates/zeroes its input channels must NOT corrupt caller/document PCM
  {
    const h = createHarness({
      vstRun(req) {
        const out = req.channels.map((ch) => {
          const y = new Float32Array(ch.length);
          for (let i = 0; i < ch.length; i++) y[i] = ch[i] * 0.5;
          ch.fill(-999); // hostile in-place mutation of input channels!
          return y;
        });
        return { channels: out };
      },
    });
    const src = makeWave(128, 2, 5);
    const snapshot = src.map((c) => new Float32Array(c));
    const res = await h.dsp.render({
      jobId: 'vst-mutate',
      documentId: 'doc-mut',
      revision: 1,
      sampleRate: 48000,
      channels: src,
      range: { start: 16, end: 80 },
      tailMode: 'truncate',
      nodes: [{ id: 'v1', type: 'vstPlugin', pluginId: 'hostile', params: { wet: 0.5, outputDb: 0, tailSec: 0 }, automation: {} }],
    });
    bitEqualChannels(src, snapshot);
    // Wet/dry blend inside runGraphNode must also use uncorrupted dryS (not -999!)
    for (let i = 16; i < 80; i++) {
      const expected = snapshot[0][i] * 0.5 + snapshot[0][i] * 0.5 * 0.5;
      assert.ok(Math.abs(res.channels[0][i] - expected) < 1e-5, `dry/wet sample ${i} corrupted by vst mutation`);
    }
  }

  // 2. Neutral/bypassed graph followed by worker: caller buffers must NEVER be detached or mutated
  {
    const h = createHarness();
    const src = makeWave(64, 2, 9);
    const snapshot = src.map((c) => new Float32Array(c));
    const res = await h.dsp.render({
      jobId: 'neutral-then-worker',
      documentId: 'doc-ntw',
      revision: 1,
      sampleRate: 48000,
      channels: src,
      range: { start: 0, end: 64 },
      tailMode: 'truncate',
      nodes: [
        { id: 'g0', type: 'psyLabFx', bypass: true, params: { patch: 0, wet: 1 }, automation: {} },
        { id: 'w1', type: 'gain', params: { gainDb: 6 }, automation: {} },
      ],
    });
    assert.equal(src[0].buffer.byteLength, 64 * 4, 'source buffer 0 must not be detached');
    assert.equal(src[1].buffer.byteLength, 64 * 4, 'source buffer 1 must not be detached');
    bitEqualChannels(src, snapshot);
    assert.ok(Math.abs(res.channels[0][10] - snapshot[0][10] * Math.pow(10, 6 / 20)) < 1e-4);
  }

  // 3. Graph returning two views backed by a single shared ArrayBuffer -> next worker must NOT fail DataCloneError
  {
    const h = createHarness({
      psyLabRun(args) {
        const len = args.channels[0].length;
        const backing = new Float32Array(len * 2);
        for (let i = 0; i < len; i++) {
          backing[i] = args.channels[0][i] * 0.5;
          backing[len + i] = args.channels[1][i] * 0.5;
        }
        return [backing.subarray(0, len), backing.subarray(len, len * 2)];
      },
    });
    const src = makeWave(64, 2, 13);
    const res = await h.dsp.render({
      jobId: 'shared-graph-out',
      documentId: 'doc-sgo',
      revision: 1,
      sampleRate: 8000,
      channels: src,
      range: { start: 0, end: 64 },
      tailMode: 'truncate',
      nodes: [
        { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 1 }, automation: {} },
        { id: 'w1', type: 'gain', params: { gainDb: 6 }, automation: {} },
      ],
    });
    assert.equal(h.workers.length, 1);
    assert.equal(new Set(h.workers[0].transferLists[0]).size, 2, 'transfer list must contain 2 distinct ArrayBuffers');
    assert.equal(res.frames, 64);
  }

  // 4. Caller passing overlapping subarrays on a shared ArrayBuffer AND offset partial view
  {
    const backing = new Float32Array(256);
    for (let i = 0; i < backing.length; i++) backing[i] = Math.sin(i * 0.11) * 0.4;
    const backingSnap = new Float32Array(backing);

    const overlapping = [backing.subarray(0, 128), backing.subarray(64, 192)];
    const independent = [new Float32Array(overlapping[0]), new Float32Array(overlapping[1])];
    const nodes = [
      { id: 'w1', type: 'gain', params: { gainDb: 3 }, automation: {} },
      { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 0.6 }, automation: {} },
      { id: 'w2', type: 'gain', params: { gainDb: -2 }, automation: {} },
    ];

    const hOv = createHarness();
    const hInd = createHarness();
    const resOv = await hOv.dsp.render({
      jobId: 'overlap',
      documentId: 'doc-ov',
      revision: 1,
      sampleRate: 8000,
      channels: overlapping,
      range: { start: 16, end: 96 },
      tailMode: 'truncate',
      nodes,
    });
    const resInd = await hInd.dsp.render({
      jobId: 'indep',
      documentId: 'doc-ind',
      revision: 1,
      sampleRate: 8000,
      channels: independent,
      range: { start: 16, end: 96 },
      tailMode: 'truncate',
      nodes,
    });

    assert.equal(backing.buffer.byteLength, 256 * 4, 'shared backing buffer must never be detached');
    bitEqualChannels([backing], [backingSnap]);
    bitEqualChannels(resOv.channels, resInd.channels);
    assert.equal(new Set(hOv.workers[0].transferLists[0]).size, 2);

    // Also offset partial mono view
    const offsetView = [backing.subarray(32, 160)];
    const resOff = await createHarness().dsp.render({
      jobId: 'offset-mono',
      documentId: 'doc-off',
      revision: 1,
      sampleRate: 8000,
      channels: offsetView,
      range: { start: 0, end: 128 },
      tailMode: 'truncate',
      nodes: [{ id: 'w1', type: 'gain', params: { gainDb: 3 }, automation: {} }],
    });
    bitEqualChannels([backing], [backingSnap]);
    assert.equal(resOff.frames, 128);
  }
});

test('N05 · 5-minute stereo @ 48 kHz benchmark: prove 115,200,000 B less before first worker + log peak memory & runtime', async (t) => {
  const FRAMES = 5 * 60 * 48000; // 14,400,000 frames
  const ONE_FULL_COPY_BYTES = FRAMES * 2 * 4; // 115,200,000 B
  assert.equal(ONE_FULL_COPY_BYTES, 115_200_000);

  const src = [new Float32Array(FRAMES), new Float32Array(FRAMES)];
  for (let i = 0; i < 4096; i++) {
    src[0][i] = 0.25;
    src[1][i] = -0.25;
  }

  async function measure(label, nodes, legacyCopyPath) {
    const h = createHarness({
      trackAllocations: true,
      fastBenchmarkWorker: true,
      simulateDetach: true,
    });
    const t0 = performance.now();
    const res = await h.dsp.render(
      {
        jobId: `bench-${label}-${legacyCopyPath ? 'legacy' : 'n05'}`,
        documentId: 'doc-5min',
        revision: 1,
        sampleRate: 48000,
        channels: src,
        range: { start: 0, end: 4096 },
        tailMode: 'truncate',
        nodes,
      },
      legacyCopyPath ? { legacyCopyPath: true } : {}
    );
    const elapsedMs = Number((performance.now() - t0).toFixed(2));
    const bytesBeforeFirstWorker = h.allocLog
      .filter((a) => !a.afterFirstWorker && a.frames === FRAMES)
      .reduce((s, a) => s + a.bytes, 0);
    const totalFullCopyBytes = h.allocLog
      .filter((a) => a.frames === FRAMES)
      .reduce((s, a) => s + a.bytes, 0);
    return {
      label,
      mode: legacyCopyPath ? 'legacy' : 'n05',
      bytesBeforeFirstWorker,
      totalFullCopyBytes,
      workerCount: h.workers.length,
      peakArrayBuffersDeltaBytes: h.getPeakAbDelta(),
      elapsedMs,
      res,
    };
  }

  const wgNodes = [
    { id: 'w1', type: 'gain', params: { gainDb: 6 }, automation: {} },
    { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} },
  ];
  const wgwNodes = [
    ...wgNodes,
    { id: 'w2', type: 'gain', params: { gainDb: -6 }, automation: {} },
  ];

  const wgLegacy = await measure('W->G', wgNodes, true);
  const wgN05 = await measure('W->G', wgNodes, false);
  const wgwLegacy = await measure('W->G->W', wgwNodes, true);
  const wgwN05 = await measure('W->G->W', wgwNodes, false);

  // Separate diagnostic log of peak memory and runtime
  t.diagnostic(
    `5min stereo 48kHz W->G    | legacy: beforeW1=${wgLegacy.bytesBeforeFirstWorker} B, total=${wgLegacy.totalFullCopyBytes} B, workers=${wgLegacy.workerCount}, peakDelta=${wgLegacy.peakArrayBuffersDeltaBytes} B, time=${wgLegacy.elapsedMs} ms`
  );
  t.diagnostic(
    `5min stereo 48kHz W->G    | n05:    beforeW1=${wgN05.bytesBeforeFirstWorker} B, total=${wgN05.totalFullCopyBytes} B, workers=${wgN05.workerCount}, peakDelta=${wgN05.peakArrayBuffersDeltaBytes} B, time=${wgN05.elapsedMs} ms`
  );
  t.diagnostic(
    `5min stereo 48kHz W->G->W | legacy: beforeW1=${wgwLegacy.bytesBeforeFirstWorker} B, total=${wgwLegacy.totalFullCopyBytes} B, workers=${wgwLegacy.workerCount}, peakDelta=${wgwLegacy.peakArrayBuffersDeltaBytes} B, time=${wgwLegacy.elapsedMs} ms`
  );
  t.diagnostic(
    `5min stereo 48kHz W->G->W | n05:    beforeW1=${wgwN05.bytesBeforeFirstWorker} B, total=${wgwN05.totalFullCopyBytes} B, workers=${wgwN05.workerCount}, peakDelta=${wgwN05.peakArrayBuffersDeltaBytes} B, time=${wgwN05.elapsedMs} ms`
  );

  // Exact N05 acceptance assertions
  assert.equal(wgLegacy.bytesBeforeFirstWorker, 230_400_000);
  assert.equal(wgN05.bytesBeforeFirstWorker, 115_200_000);
  assert.equal(
    wgLegacy.bytesBeforeFirstWorker - wgN05.bytesBeforeFirstWorker,
    ONE_FULL_COPY_BYTES,
    'must save exactly 115,200,000 bytes (one full 5-min stereo copy) before the first worker'
  );
  assert.equal(wgLegacy.workerCount, 2, 'legacy spawns trailing empty worker');
  assert.equal(wgN05.workerCount, 1, 'N05 skips trailing empty worker');
  assert.equal(wgN05.totalFullCopyBytes, ONE_FULL_COPY_BYTES, 'W->G N05 needs only 1 full copy across entire chain');

  assert.equal(wgwLegacy.bytesBeforeFirstWorker - wgwN05.bytesBeforeFirstWorker, ONE_FULL_COPY_BYTES);
  assert.equal(wgwN05.workerCount, 2);
  assert.equal(wgwN05.totalFullCopyBytes, ONE_FULL_COPY_BYTES, 'W->G->W N05 transfers owned buffers directly to worker 2');

  // Document/Undo source channels must remain completely untouched and non-detached
  assert.equal(src[0].buffer.byteLength, FRAMES * 4);
  assert.equal(src[1].buffer.byteLength, FRAMES * 4);
  assert.equal(src[0][0], 0.25);
  assert.equal(src[1][0], -0.25);
});

test('N05 · Abort, Undo, Redo, and replay integration with real WaveDocument (__XenWaveCoreW01)', async () => {
  const h = createHarness({ loadCore: true });
  assert.ok(h.core, '__XenWaveCoreW01 must be loaded');

  const origChannels = makeWave(128, 2, 17);
  const origSnapshot = origChannels.map((c) => new Float32Array(c));
  const doc0 = h.core.createDocument({
    name: 'N05 Test Clip',
    sampleRate: 8000,
    channels: origChannels,
  });

  // 1. Render W -> G and commit
  const res1 = await h.dsp.render({
    jobId: 'doc-render-1',
    documentId: doc0.id,
    revision: doc0.revision,
    sampleRate: doc0.sampleRate,
    channels: doc0.channels,
    range: { start: 16, end: 80 },
    tailMode: 'overlay',
    nodes: [
      { id: 'w1', type: 'gain', params: { gainDb: 6 }, automation: {} },
      { id: 'g1', type: 'vstPlugin', pluginId: 'vst-1', params: { wet: 0.7, outputDb: 0, tailSec: 0.002 }, automation: {} },
    ],
  });
  const doc1 = h.core.commitRender(doc0, res1, 'Apply W->G');
  // Original document & Undo history source buffers remain bit-identical and non-detached
  bitEqualChannels(doc0.channels, origSnapshot);
  bitEqualChannels(doc1.original.channels, origSnapshot);

  // 2. Render W -> G -> W on committed doc1 and commit -> doc2
  const doc1Snapshot = doc1.channels.map((c) => new Float32Array(c));
  const res2 = await h.dsp.render({
    jobId: 'doc-render-2',
    documentId: doc1.id,
    revision: doc1.revision,
    sampleRate: doc1.sampleRate,
    channels: doc1.channels,
    range: { start: 0, end: 128 },
    tailMode: 'truncate',
    nodes: [
      { id: 'w1', type: 'gain', params: { gainDb: -3 }, automation: {} },
      { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 0.5 }, automation: {} },
      { id: 'w2', type: 'gain', params: { gainDb: 2 }, automation: {} },
    ],
  });
  const doc2 = h.core.commitRender(doc1, res2, 'Apply W->G->W');
  const doc2Snapshot = doc2.channels.map((c) => new Float32Array(c));
  bitEqualChannels(doc1.channels, doc1Snapshot);

  // 3. Undo -> doc1, Undo -> doc0, Redo -> doc1 -> doc2, and verify replay readability (no detached buffers)
  const u1 = h.core.undo(doc2);
  bitEqualChannels(u1.channels, doc1Snapshot);
  const u0 = h.core.undo(u1);
  bitEqualChannels(u0.channels, origSnapshot);
  const r1 = h.core.redo(u0);
  bitEqualChannels(r1.channels, doc1Snapshot);
  const r2 = h.core.redo(r1);
  bitEqualChannels(r2.channels, doc2Snapshot);

  // Simulate replay read across all channels of current & original
  for (const ch of [...r2.channels, ...r2.original.channels]) {
    assert.ok(ch.buffer.byteLength === ch.length * 4, 'replay buffer must not be detached');
    let sum = 0;
    for (let i = 0; i < ch.length; i++) sum += ch[i];
    assert.ok(Number.isFinite(sum));
  }

  // 4. Mid-render abort at Graph stage must leave doc2 untouched
  const hManual = createHarness({ manualWorkers: true, manualGraph: true });
  const pAbort = hManual.dsp.render({
    jobId: 'abort-mid',
    documentId: r2.id,
    revision: r2.revision,
    sampleRate: r2.sampleRate,
    channels: r2.channels,
    range: { start: 0, end: 128 },
    tailMode: 'truncate',
    nodes: [
      { id: 'w1', type: 'gain', params: { gainDb: 6 }, automation: {} },
      { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 1 }, automation: {} },
      { id: 'w2', type: 'gain', params: { gainDb: -6 }, automation: {} },
    ],
  });
  await tick();
  hManual.workers[0].resolveReal();
  await tick();
  assert.equal(hManual.graphCalls.length, 1);
  assert.equal(hManual.dsp.cancel('abort-mid'), true);
  await assert.rejects(pAbort, (e) => e && e.name === 'AbortError');
  bitEqualChannels(r2.channels, doc2Snapshot);
});

test('N05 · Isolated rollback switch (__XenWaveDSPLegacyCopyPath / legacyCopyPath) preserves N03 cancel', async () => {
  const h = createHarness({ trackAllocations: true, manualWorkers: true });
  h.sandbox.__XenWaveDSPLegacyCopyPath = true;

  const src = makeWave(256, 2, 23);
  const p = h.dsp.render({
    jobId: 'rollback-job',
    documentId: 'doc-rb',
    revision: 1,
    sampleRate: 8000,
    channels: src,
    range: { start: 0, end: 256 },
    tailMode: 'truncate',
    nodes: [
      { id: 'w1', type: 'gain', params: { gainDb: 3 }, automation: {} },
      { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 1 }, automation: {} },
    ],
  });
  await tick();
  // Legacy path clones twice before first worker (4 channels = 2 full stereo copies)
  const fullCopiesBeforeW1 = h.allocLog.filter((a) => !a.afterFirstWorker && a.frames === 256).length;
  assert.equal(fullCopiesBeforeW1, 4, 'legacy rollback flag restores 2 full copies before first worker');

  // N03 cancel still works cleanly under rollback flag
  assert.equal(h.dsp.cancel('rollback-job'), true);
  assert.equal(h.workers[0].terminated, true);
  await assert.rejects(p, (e) => e && e.name === 'AbortError');
});
