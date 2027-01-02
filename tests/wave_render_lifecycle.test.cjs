'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const DSP_SRC = fs.readFileSync(path.join(ROOT, 'src/post-oct/015c-xen-wave-dsp-w01.js'), 'utf8');
const FX_SRC = fs.readFileSync(path.join(ROOT, 'src/post-oct/015d-xen-wave-ui-fx-and-transport-w01.js'), 'utf8');
const OVERLAY_SRC = fs.readFileSync(path.join(ROOT, 'src/post-oct/015d-xen-wave-ui-overlays-and-edits-w01.js'), 'utf8');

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

function createHarness(opts = {}) {
  const manualWorkers = !!opts.manualWorkers;
  const manualGraph = !!opts.manualGraph;
  const includeAbortController = opts.includeAbortController !== false;
  const blobStore = new Map();
  let urlSeq = 0;

  const workers = [];
  const graphCalls = [];
  const revokedUrls = [];

  class FakeBlob {
    constructor(parts) {
      this.text = parts.map((p) => String(p)).join('');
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
      this.savedOnMessage = null;
      this.terminated = false;
      this.posted = [];
      this.id = workers.length;
      workers.push(this);
    }

    _executeReal(data, emitProgress) {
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

    postMessage(data) {
      this.posted.push(data);
      if (this.onmessage) this.savedOnMessage = this.onmessage;
      if (manualWorkers) return;
      if (this.terminated) return;
      const out = this._executeReal(data, (pMsg) => {
        if (!this.terminated && typeof this.onmessage === 'function') this.onmessage({ data: pMsg });
      });
      if (!this.terminated && out && typeof this.onmessage === 'function') {
        this.onmessage({ data: out });
      }
    }

    emitProgress(progress, forceSaved = false) {
      const handler = forceSaved ? this.savedOnMessage : this.onmessage;
      if (typeof handler === 'function') handler({ data: { kind: 'progress', progress } });
    }

    resolveReal(forceSaved = false) {
      const data = this.posted[this.posted.length - 1];
      const out = this._executeReal(data, (pMsg) => {
        const h = forceSaved ? this.savedOnMessage : this.onmessage;
        if (typeof h === 'function') h({ data: pMsg });
      });
      const handler = forceSaved ? this.savedOnMessage : this.onmessage;
      if (typeof handler === 'function') handler({ data: out });
      return out;
    }

    resolveCustom(result, forceSaved = false) {
      const handler = forceSaved ? this.savedOnMessage : this.onmessage;
      if (typeof handler === 'function') handler({ data: { kind: 'result', result } });
    }

    terminate() {
      this.terminated = true;
    }
  }

  const psyLabRoom = {
    fxPatches: () => [{ name: 'TestPatch', params: { amount: 1 } }],
    gridRes: () => [220],
    fxRender(args) {
      const scale = typeof opts.graphScale === 'number' ? opts.graphScale : 0.5;
      const compute = () =>
        args.channels.map((ch) => {
          const out = new Float32Array(ch.length);
          for (let i = 0; i < ch.length; i++) out[i] = ch[i] * scale;
          return out;
        });
      const record = { args, gate: null, settled: false };
      graphCalls.push(record);
      if (!manualGraph) {
        record.settled = true;
        return Promise.resolve(compute());
      }
      const gate = deferred();
      record.gate = gate;
      record.resolveReal = () => {
        record.settled = true;
        gate.resolve(compute());
      };
      record.rejectLate = (err) => {
        record.settled = true;
        gate.reject(err || new Error('Late graph failure'));
      };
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
        const url = 'blob:w01-' + ++urlSeq;
        blobStore.set(url, blob.text);
        return url;
      },
      revokeObjectURL(url) {
        revokedUrls.push(url);
        blobStore.delete(url);
      },
    },
    __xenLoadDeferred(room) {
      return room === 'psylab' ? psyLabRoom : null;
    },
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
    Promise,
    Error,
    RangeError,
    TypeError,
    DOMException,
    console,
    isFinite,
    isNaN,
  };
  if (includeAbortController) sandbox.AbortController = AbortController;
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  vm.runInNewContext(DSP_SRC, sandbox, { filename: '015c-xen-wave-dsp-w01.js' });
  return { dsp: sandbox.__XenWaveDSPW01, workers, graphCalls, revokedUrls, sandbox };
}

function makeSignal(frames = 64, val = 0.4) {
  const ch = new Float32Array(frames);
  for (let i = 0; i < frames; i++) ch[i] = val;
  return ch;
}

function makeRequest(overrides = {}) {
  const channels = overrides.channels || [makeSignal(64, 0.5)];
  const frames = channels[0].length;
  return {
    jobId: 'job-1',
    documentId: 'doc-A',
    revision: 1,
    sampleRate: 48000,
    channels,
    range: { start: 0, end: frames },
    tailMode: 'truncate',
    nodes: [{ id: 'g1', type: 'gain', params: { gainDb: 6 }, automation: {} }],
    ...overrides,
  };
}

test('N03 · Worker alone: cancel(id), external signal, cancelDocument, dispose, and late worker messages', async () => {
  const h = createHarness({ manualWorkers: true });
  const progress = [];

  // 1. cancel(publicId)
  const p1 = h.dsp.render(makeRequest({ jobId: 'solo-1' }), {
    onProgress: (ev) => progress.push(ev),
  });
  await tick();
  assert.equal(h.workers.length, 1);
  const w1 = h.workers[0];
  w1.emitProgress(0.3);
  assert.equal(progress.length, 1);
  assert.equal(progress[0].jobId, 'solo-1');

  assert.equal(h.dsp.cancel('solo-1'), true);
  assert.equal(h.dsp.cancel('solo-1'), false, 'second cancel must be a no-op');
  assert.equal(w1.terminated, true);
  await assert.rejects(p1, (e) => e && e.name === 'AbortError');

  // Late progress & late result after terminate must be ignored
  w1.emitProgress(0.9, true);
  w1.resolveReal(true);
  assert.equal(progress.length, 1, 'no late progress after cancel');

  // 2. external AbortSignal
  const ac = new AbortController();
  const p2 = h.dsp.render(makeRequest({ jobId: 'solo-2' }), {
    signal: ac.signal,
    onProgress: (ev) => progress.push(ev),
  });
  await tick();
  const w2 = h.workers[1];
  ac.abort();
  assert.equal(w2.terminated, true);
  await assert.rejects(p2, (e) => e && e.name === 'AbortError');
  w2.emitProgress(0.7, true);
  assert.equal(progress.length, 1);

  // 3. cancelDocument isolates doc-A from doc-B
  const pA = h.dsp.render(makeRequest({ jobId: 'doc-job-a', documentId: 'doc-A' }));
  const pB = h.dsp.render(makeRequest({ jobId: 'doc-job-b', documentId: 'doc-B' }));
  await tick();
  const wA = h.workers[2];
  const wB = h.workers[3];
  h.dsp.cancelDocument('doc-A');
  assert.equal(wA.terminated, true);
  assert.equal(wB.terminated, false, 'doc-B must not be cancelled');
  await assert.rejects(pA, (e) => e && e.name === 'AbortError');
  wB.resolveReal();
  const resB = await pB;
  assert.equal(resB.jobId, 'doc-job-b');
  assert.equal(wB.terminated, true);

  // 4. dispose cancels active job and revokes URL
  const p3 = h.dsp.render(makeRequest({ jobId: 'solo-dispose' }));
  await tick();
  const w3 = h.workers[4];
  h.dsp.dispose();
  assert.equal(w3.terminated, true);
  assert.equal(h.revokedUrls.length, 1);
  await assert.rejects(p3, (e) => e && e.name === 'AbortError');
});

test('N03 · Graph alone: cancel while non-abortable graph runs rejects immediately, late finish has no side effects', async () => {
  const h = createHarness({ manualWorkers: true, manualGraph: true });
  const progress = [];
  const unhandled = [];
  const onUnhandled = (err) => unhandled.push(err);
  process.on('unhandledRejection', onUnhandled);

  try {
    const req = makeRequest({
      jobId: 'graph-only',
      documentId: 'doc-G',
      nodes: [{ id: 'psy1', type: 'psyLabFx', params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} }],
    });
    const p = h.dsp.render(req, { onProgress: (ev) => progress.push(ev) });
    await tick();

    assert.equal(h.workers.length, 0, 'no worker spawned before lone graph stage');
    assert.equal(h.graphCalls.length, 1);

    assert.equal(h.dsp.cancel('graph-only'), true);
    await assert.rejects(p, (e) => e && e.name === 'AbortError');

    // Non-abortable graph completes late -> must not publish progress or launch final worker
    h.graphCalls[0].resolveReal();
    await tick();
    assert.equal(h.workers.length, 0, 'late graph completion must not spawn final worker');
    assert.equal(progress.length, 0, 'late graph completion must not publish progress');

    // Also test late graph rejection after cancel -> zero unhandled rejections
    const p2 = h.dsp.render(makeRequest({
      jobId: 'graph-late-err',
      documentId: 'doc-G',
      nodes: [{ id: 'psy2', type: 'psyLabFx', params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} }],
    }));
    await tick();
    assert.equal(h.graphCalls.length, 2);
    h.dsp.cancelDocument('doc-G');
    await assert.rejects(p2, (e) => e && e.name === 'AbortError');
    h.graphCalls[1].rejectLate(new Error('late graph crash'));
    await tick();
    assert.equal(unhandled.length, 0, 'late graph error after cancel must not trigger unhandledRejection');
    assert.equal(h.workers.length, 0);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

test('N03 · Worker -> Graph -> Worker: pause, cancel, and late response at every single stage', async () => {
  const stagedNodes = [
    { id: 'w-pre', type: 'gain', params: { gainDb: 6 }, automation: {} },
    { id: 'g-mid', type: 'psyLabFx', params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} },
    { id: 'w-post', type: 'gain', params: { gainDb: -6 }, automation: {} },
  ];

  // Stage 0 (first worker): pause -> cancel -> late answer
  {
    const h = createHarness({ manualWorkers: true, manualGraph: true });
    const progress = [];
    const p = h.dsp.render(makeRequest({ jobId: 'chain-s0', nodes: stagedNodes }), {
      onProgress: (ev) => progress.push(ev),
    });
    await tick();
    assert.equal(h.workers.length, 1);
    assert.equal(h.graphCalls.length, 0);

    h.workers[0].emitProgress(0.25);
    assert.equal(progress.length, 1);
    assert.equal(progress[0].jobId, 'chain-s0');

    assert.equal(h.dsp.cancel('chain-s0'), true);
    assert.equal(h.workers[0].terminated, true);
    await assert.rejects(p, (e) => e && e.name === 'AbortError');

    h.workers[0].resolveReal(true);
    await tick();
    assert.equal(h.graphCalls.length, 0, 'graph must not start after stage 0 cancel');
    assert.equal(h.workers.length, 1, 'no second worker after stage 0 cancel');
    assert.equal(progress.length, 1);
  }

  // Stage 1 (middle graph): let worker 0 finish -> pause graph -> cancel -> late graph finish
  {
    const h = createHarness({ manualWorkers: true, manualGraph: true });
    const progress = [];
    const p = h.dsp.render(makeRequest({ jobId: 'chain-s1', nodes: stagedNodes }), {
      onProgress: (ev) => progress.push(ev),
    });
    await tick();
    assert.equal(h.workers.length, 1);
    h.workers[0].resolveReal();
    await tick();

    assert.equal(h.workers[0].terminated, true);
    assert.equal(h.graphCalls.length, 1);
    const progBeforeCancel = progress.length;

    assert.equal(h.dsp.cancel('chain-s1'), true);
    await assert.rejects(p, (e) => e && e.name === 'AbortError');

    h.graphCalls[0].resolveReal();
    await tick();
    assert.equal(h.workers.length, 1, 'stage 2 worker must never start after graph cancel');
    assert.equal(progress.length, progBeforeCancel, 'no progress emitted after graph cancel');
  }

  // Stage 2 (final worker): let worker 0 and graph finish -> pause worker 2 -> cancel -> late worker 2 answer
  {
    const h = createHarness({ manualWorkers: true, manualGraph: true });
    const progress = [];
    const p = h.dsp.render(makeRequest({ jobId: 'chain-s2', nodes: stagedNodes }), {
      onProgress: (ev) => progress.push(ev),
    });
    await tick();
    h.workers[0].resolveReal();
    await tick();
    h.graphCalls[0].resolveReal();
    await tick();

    assert.equal(h.workers.length, 2, 'stage 2 worker should be active');
    assert.equal(h.workers[1].terminated, false);
    const progBeforeCancel = progress.length;
    assert.ok(progress.every((ev) => ev.jobId === 'chain-s2'), 'all progress uses public jobId');

    assert.equal(h.dsp.cancel('chain-s2'), true);
    assert.equal(h.workers[1].terminated, true);
    await assert.rejects(p, (e) => e && e.name === 'AbortError');

    h.workers[1].emitProgress(0.99, true);
    h.workers[1].resolveReal(true);
    await tick();
    assert.equal(progress.length, progBeforeCancel, 'no late progress from stage 2');
  }
});

test('N03 · Public vs internal ID isolation: real job "mix-0" never collides with staged job "mix"', async () => {
  const h = createHarness({ manualWorkers: true, manualGraph: true });
  const stagedNodes = [
    { id: 'w1', type: 'gain', params: { gainDb: 3 }, automation: {} },
    { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} },
  ];

  // Start independent job literally named "mix-0" first
  const pMix0 = h.dsp.render(makeRequest({ jobId: 'mix-0', documentId: 'doc-0' }));
  await tick();
  assert.equal(h.workers.length, 1);
  const wMix0 = h.workers[0];

  // Now start staged job named "mix" (old code created internal child "mix-0" and killed real "mix-0"!)
  const pMix = h.dsp.render(makeRequest({ jobId: 'mix', documentId: 'doc-M', nodes: stagedNodes }));
  await tick();
  assert.equal(h.workers.length, 2);
  const wMix = h.workers[1];

  assert.equal(wMix0.terminated, false, 'staged job "mix" must NOT cancel independent job "mix-0"');
  assert.equal(wMix.terminated, false);

  // Cancelling "mix" must cancel only "mix", leaving "mix-0" alive
  assert.equal(h.dsp.cancel('mix'), true);
  assert.equal(wMix.terminated, true);
  assert.equal(wMix0.terminated, false);
  await assert.rejects(pMix, (e) => e && e.name === 'AbortError');

  // "mix-0" completes cleanly with its own public jobId
  wMix0.resolveReal();
  const res0 = await pMix0;
  assert.equal(res0.jobId, 'mix-0');
  assert.equal(wMix0.terminated, true);
});

test('N03 · Replacement by same public ID and generation-safe finally cleanup', async () => {
  const h = createHarness({ manualWorkers: true, manualGraph: true, includeAbortController: false });
  const prog1 = [];
  const prog2 = [];
  const stagedNodes = [
    { id: 'g1', type: 'psyLabFx', params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} },
  ];

  // Generation 1 paused in graph stage
  const p1 = h.dsp.render(makeRequest({ jobId: 'mix', documentId: 'doc-1', nodes: stagedNodes }), {
    onProgress: (ev) => prog1.push(ev),
  });
  await tick();
  assert.equal(h.graphCalls.length, 1);

  // Generation 2 replaces "mix" with a worker job
  const p1Rejected = assert.rejects(p1, (e) => e && e.name === 'AbortError');
  const p2 = h.dsp.render(makeRequest({ jobId: 'mix', documentId: 'doc-2' }), {
    onProgress: (ev) => prog2.push(ev),
  });
  await p1Rejected;
  await tick();
  assert.equal(h.workers.length, 1);
  const w2 = h.workers[0];

  // Generation 1's non-abortable graph finishes late -> its finally MUST NOT delete gen 2 from jobs
  h.graphCalls[0].resolveReal();
  await tick();
  assert.equal(prog1.length, 0);
  assert.equal(w2.terminated, false);

  // Public cancel('mix') must STILL find and cancel generation 2!
  assert.equal(h.dsp.cancel('mix'), true, 'gen 1 late cleanup must not delete gen 2 entry');
  assert.equal(w2.terminated, true);
  await assert.rejects(p2, (e) => e && e.name === 'AbortError');
  assert.equal(h.dsp.cancel('mix'), false);
});

test('N03 · Success parity: Worker alone, Graph alone, and Worker -> Graph -> Worker keep samples, effects, tail, and public ID', async () => {
  const h = createHarness({ manualWorkers: false, manualGraph: false, graphScale: 0.5 });

  // 1. Worker alone (+6 dB => ~1.99526x on 0.25 => ~0.4988)
  const progW = [];
  const resW = await h.dsp.render(
    makeRequest({
      jobId: 'ok-worker',
      channels: [makeSignal(64, 0.25)],
      nodes: [{ id: 'g1', type: 'gain', params: { gainDb: 6 }, automation: {} }],
    }),
    { onProgress: (ev) => progW.push(ev) }
  );
  assert.equal(resW.jobId, 'ok-worker');
  assert.equal(resW.frames, 64);
  assert.equal(resW.metrics.effects.length, 1);
  assert.equal(resW.metrics.effects[0].id, 'g1');
  assert.ok(Math.abs(resW.channels[0][10] - 0.25 * Math.pow(10, 6 / 20)) < 1e-4);
  assert.ok(progW.every((ev) => ev.jobId === 'ok-worker'));

  // 2. Graph alone with tailMode: 'extend' (psyLabFx tail = 8 s at 8000 Hz => 64000 tail frames)
  const progG = [];
  const resG = await h.dsp.render(
    makeRequest({
      jobId: 'ok-graph',
      sampleRate: 8000,
      channels: [makeSignal(100, 0.4)],
      range: { start: 0, end: 100 },
      tailMode: 'extend',
      nodes: [{ id: 'psy1', type: 'psyLabFx', params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} }],
    }),
    { onProgress: (ev) => progG.push(ev) }
  );
  assert.equal(resG.jobId, 'ok-graph');
  assert.equal(resG.frames, 100 + 8 * 8000, 'extend tail length preserved');
  assert.equal(resG.metrics.effects.length, 1);
  assert.equal(resG.metrics.effects[0].id, 'psy1');
  assert.equal(resG.metrics.effects[0].tailFrames, 8 * 8000);
  assert.ok(Math.abs(resG.channels[0][20] - 0.2) < 1e-5, 'graph sample output preserved');
  assert.ok(progG.length > 0 && progG.every((ev) => ev.jobId === 'ok-graph'));

  // 3. Worker (+6 dB) -> Graph (0.5x) -> Worker (-6 dB): net ~0.5x on 0.4 => ~0.2
  const progWGW = [];
  const resWGW = await h.dsp.render(
    makeRequest({
      jobId: 'ok-wgw',
      sampleRate: 8000,
      channels: [makeSignal(100, 0.4)],
      range: { start: 0, end: 100 },
      tailMode: 'truncate',
      nodes: [
        { id: 'w-pre', type: 'gain', params: { gainDb: 6 }, automation: {} },
        { id: 'g-mid', type: 'psyLabFx', params: { patch: 0, wet: 1, crystalOn: 0 }, automation: {} },
        { id: 'w-post', type: 'gain', params: { gainDb: -6 }, automation: {} },
      ],
    }),
    { onProgress: (ev) => progWGW.push(ev) }
  );
  assert.equal(resWGW.jobId, 'ok-wgw');
  assert.equal(resWGW.frames, 100);
  assert.deepEqual(
    Array.from(resWGW.metrics.effects, (e) => e.id),
    ['w-pre', 'g-mid', 'w-post']
  );
  assert.ok(Math.abs(resWGW.channels[0][20] - 0.2) < 1e-4, 'Worker -> Graph -> Worker PCM preserved');
  assert.ok(progWGW.length > 0 && progWGW.every((ev) => ev.jobId === 'ok-wgw'));
});

test('N03 · UI commit guard (015d): history, selection, and document mutate only on valid commit', async () => {
  // Extract the exact render(), applyChain(), and abort() methods from 015d slices into a test class
  const renderMatch = FX_SRC.match(/async render\(\)\{[\s\S]*?^\s\}\n/m);
  const applyMatch = FX_SRC.match(/async applyChain\(\)\{[\s\S]*?setStatus\(error\.message\)\}\}/m);
  const scopeMatch = FX_SRC.match(/renderScope\(\)\{[\s\S]*?cachedRender\(\)\{[^\n]+\}/m);
  const abortMatch = OVERLAY_SRC.match(/abort\(reason = "replace"\) \{[\s\S]*?^\s{4}\}/m);
  assert.ok(renderMatch && applyMatch && scopeMatch && abortMatch, '015d methods must be present');

  const h = createHarness({ manualWorkers: true });
  const commits = [];
  const publishes = [];
  const cancelledIds = [];
  const origCancel = h.dsp.cancel;
  const wrappedDsp = {
    ...h.dsp,
    cancel(id) {
      cancelledIds.push(id);
      return origCancel(id);
    },
  };

  let serial = 0;
  const coreMock = {
    commitRender(doc, result) {
      commits.push({ docId: doc.id, rev: doc.revision, jobId: result.jobId });
      return {
        ...doc,
        revision: doc.revision + 1,
        channels: result.channels,
        frames: result.frames,
        history: { past: [...doc.history.past, doc.revision], future: [] },
      };
    },
  };

  const sandbox = {
    AbortController,
    DOMException,
    Error,
    Object,
    Math,
    JSON,
    dsp: () => wrappedDsp,
    core: () => coreMock,
    publishes,
    serial,
  };
  const HostClass = vm.runInNewContext(
    `(class UIHost {
      constructor(doc) {
        this.doc = doc;
        this.nodes = [{ id: 'g1', type: 'gain', params: { gainDb: 6 }, automation: {} }];
        this.bypass = false;
        this.activeWorkspace = 'project';
        this.renderToken = 0;
        this.controller = null;
        this.activeJobId = null;
        this.computeJob = null;
        this.lastResult = null;
        this.lastResultScope = null;
        this.progressElement = { value: 0 };
        this.tailSelect = { value: 'truncate' };
        this.statuses = [];
      }
      range() { return { start: this.doc.selection.start, end: this.doc.selection.end }; }
      target() { return 'all'; }
      offlineDSPNodes() { return this.nodes; }
      syncFxTargetsToSelection() {}
      beginComputeFeedback(token) { this.computeJob = { token }; }
      finishComputeFeedback(token) { if (this.computeJob?.token === token) this.computeJob = null; }
      setStatus(s) { this.statuses.push(s); }
      async publish(next, msg) { this.doc = next; publishes.push({ id: next.id, rev: next.revision, msg }); }
      ${scopeMatch[0]}
      ${abortMatch[0]}
      ${renderMatch[0]}
      ${applyMatch[0]}
    })`,
    sandbox,
    { filename: '015d-commit-guard-harness.js' }
  );

  const docA = {
    id: 'doc-A',
    revision: 1,
    sampleRate: 48000,
    frames: 64,
    channels: [makeSignal(64, 0.25)],
    selection: { start: 0, end: 64 },
    history: { past: [], future: [] },
  };
  const docB = {
    id: 'doc-B',
    revision: 1,
    sampleRate: 48000,
    frames: 64,
    channels: [makeSignal(64, 0.1)],
    selection: { start: 0, end: 64 },
    history: { past: [], future: [] },
  };
  const host = new HostClass(docA);

  // Case 1: abort during applyChain() cancels public jobId and never mutates doc/history/selection
  const apply1 = host.applyChain();
  await tick();
  assert.equal(h.workers.length, 1);
  assert.ok(host.activeJobId, 'activeJobId tracked while rendering');
  const firstJobId = host.activeJobId;
  host.abort('manual');
  await apply1;
  assert.ok(cancelledIds.includes(firstJobId), 'abort() must cancel tracked public jobId');
  assert.equal(h.workers[0].terminated, true);
  assert.equal(commits.length, 0);
  assert.equal(publishes.length, 0);
  assert.equal(host.doc.revision, 1);
  assert.equal(host.doc.history.past.length, 0);
  assert.deepEqual(host.doc.selection, { start: 0, end: 64 });

  // Case 2: selection changes mid-render -> stale result rejected, history/doc unchanged
  const apply2 = host.applyChain();
  await tick();
  assert.equal(h.workers.length, 2);
  host.doc.selection = { start: 8, end: 32 };
  h.workers[1].resolveReal();
  await apply2;
  assert.equal(commits.length, 0, 'selection change mid-render must block commit');
  assert.equal(publishes.length, 0);
  assert.equal(host.doc.revision, 1);
  assert.equal(host.doc.history.past.length, 0);

  // Case 3: document switches mid-render (doc-A -> doc-B) -> doc-B never mutated by doc-A's render
  const apply3 = host.applyChain();
  await tick();
  assert.equal(h.workers.length, 3);
  host.doc = docB;
  h.workers[2].resolveReal();
  await apply3;
  assert.equal(commits.length, 0, 'document switch mid-render must block commit');
  assert.equal(publishes.length, 0);
  assert.equal(host.doc.id, 'doc-B');
  assert.equal(host.doc.revision, 1);

  // Case 4: valid render + commit updates document & history once
  const apply4 = host.applyChain();
  await tick();
  assert.equal(h.workers.length, 4);
  h.workers[3].emitProgress(0.5);
  assert.equal(host.progressElement.value, 0.5);
  h.workers[3].resolveReal();
  await apply4;
  assert.equal(commits.length, 1);
  assert.equal(publishes.length, 1);
  assert.equal(host.doc.id, 'doc-B');
  assert.equal(host.doc.revision, 2);
  assert.deepEqual(host.doc.history.past, [1]);
  assert.equal(host.activeJobId, null);
});
