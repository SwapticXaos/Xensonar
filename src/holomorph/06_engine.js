/* HOLOMORPH-01 · AudioWorklet, one engine per lane of the Live Room, and the host the lanes play through.
   An engine enters the lane input (__XenLiveLane): instrument EQ, Loop-Rec and stems hear it like every other synth. */
function holoWorklet(/** @type {typeof createHolomorphKernel} */ create, /** @type {{ lo: number[]; hi: number[]; def: number[] }} */ ranges, /** @type {WebAssembly.Module | null} */ simd) {
  // One silent rehearsal per AudioWorkletGlobalScope. The first real note on ANY
  // lane retires it, so no additional rehearsal voices compete with live audio.
  let primed = false, played = false;
  const audio = /** @type {{currentTime: number}} */ (/** @type {unknown} */ (globalThis));
  /** @typedef {Extract<import('../ts/holomorph/holomorph').HolomorphMessage, {t:'on'}>} Attack */
  class XenHolomorphProcessor extends AudioWorkletProcessor {
    constructor(/** @type {any} */ options) {
      super();
      this.kernel = create(sampleRate, ranges, simd);
      this.kernel.setAll(options?.processorOptions?.params, true);
      this.alive = true;
      this.turn = 0;
      this.scheduled = /** @type {Attack[]} */ ([]);
      this.rehearsal = /** @type {import('../ts/holomorph/holomorph').HolomorphKernel | null} */ (null);
      if (!primed) {
        primed = true;
        this.rehearsal = create(sampleRate, ranges, simd);
        for (let i = 0; i < 5; i++) this.rehearsal.noteOn(i + 1, 110 * (i + 1), 0.8);
      }
      this.port.onmessage = (event) => this.receive(event.data);
    }
    receive(/** @type {import('../ts/holomorph/holomorph').HolomorphMessage | null} */ m) {
      if (!m || !this.alive) return;
      const q = this.scheduled;
      if (m.t === 'dispose') { this.alive = false; q.length = 0; return; }
      if (m.t === 'alloff') q.length = 0;
      if (m.t === 'off') {
        for (let i = q.length - 1; i >= 0; i--) if (q[i].id === m.id) q.splice(i, 1);
      }
      if (m.t === 'on') {
        played = true;
        if (m.when !== undefined && Number.isFinite(m.when) && m.when > audio.currentTime) {
          // Particle collisions arrive up to 20 ms ahead. Sort on receipt, oldest due last.
          let i = q.length;
          while (i && (q[i - 1].when ?? 0) <= m.when) i--;
          q.splice(i, 0, m);
          if (q.length > 64) q.shift();
          return;
        }
      }
      this.kernel.handle(m);
    }
    process(/** @type {Float32Array[][]} */ _inputs, /** @type {Float32Array[][]} */ outputs) {
      if (!this.alive) return false;
      const out = outputs[0], left = out?.[0], right = out?.[1];
      if (!left || !right) return true;
      if (this.rehearsal) {
        if (played || ++this.turn > 1400) this.rehearsal = null;
        else if (this.turn % 4 === 0) {
          if (this.turn >= 20) this.rehearsal.bend(1 + this.turn % 5, 100 + this.turn % 400);
          this.rehearsal.render(left, right, left.length);
          left.fill(0); right.fill(0);
        }
      }
      const q = this.scheduled;
      while (q.length && (q[q.length - 1].when ?? 0) <= audio.currentTime) this.kernel.handle(q.pop());
      this.kernel.render(left, right, left.length);
      return true;
    }
  }
  registerProcessor('xen-holomorph-v1', XenHolomorphProcessor);
}
const holoModuleCode = () => '(' + holoWorklet.toString() + ')(' + createHolomorphKernel.toString() + ',' + JSON.stringify(HOLO_RANGES) + ',(' + __XenTs_wasmModule.wasmFromText.toString() + ')(' + JSON.stringify(HOLO_WASM) + '));';
/** @type {WeakMap<BaseAudioContext, Promise<void>>} */
const holoModules = new WeakMap();
function holoLoadModule(/** @type {BaseAudioContext} */ ctx) {
  let job = holoModules.get(ctx);
  if (!job) {
    job = Promise.resolve(__xenAddWorkletModule(ctx, holoModuleCode())).then(() => {});
    holoModules.set(ctx, job);
    job.catch(() => { if (holoModules.get(ctx) === job) holoModules.delete(ctx); });
  }
  return job;
}

/** @returns {import('../ts/holomorph/holomorph').HolomorphEngine} */
function createHolomorphEngine(/** @type {string} */ lane, /** @type {number[]} */ initial) {
  let /** @type {AudioContext | null} */ ctx = null, /** @type {AudioWorkletNode | null} */ node = null, /** @type {GainNode | null} */ out = null;
  let /** @type {Promise<AudioWorkletNode> | null} */ starting = null, closed = false, level = 1;
  // Notes that arrive while the module is loading. A note that is over by then is not played late.
  /** @typedef {import('../ts/holomorph/holomorph').HolomorphMessage} Message */
  const /** @type {{ at: number; m: Extract<Message, {t:'on'}> }[]} */ queue = [];
  let /** @type {Extract<Message, {t:'tuning'}> | null} */ tuning = null;
  const params = initial.slice();
  async function start() {
    const bridge = __xenMultitrackBridge.current;
    if (!bridge) throw new Error('The audio bridge is not ready: open the Live Room once.');
    const /** @type {AudioContext} */ c = await bridge.ensureAudioReady();
    if (closed) throw new Error('Engine closed.');
    await holoLoadModule(c);
    if (closed) throw new Error('Engine closed.');
    const n = new AudioWorkletNode(c, 'xen-holomorph-v1', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { params: params.slice() } });
    const g = c.createGain();
    g.gain.value = level; n.connect(g);
    let target = bridge.getMasterInput(c);
    try { target = __XenLiveLane.input(c, lane, target, 'holomorph') || target; } catch {}
    g.connect(target);
    ctx = c; node = n; out = g;
    if (tuning) n.port.postMessage(tuning);
    const now = performance.now();
    for (const { at, m } of queue) {
      if (m.gate) {
        const elapsed = m.when !== undefined ? c.currentTime - m.when : (now - at) / 1000;
        if (elapsed >= Math.min(m.gate, 0.35)) continue;
        m.gate -= Math.max(0, elapsed);
      }
      n.port.postMessage(m);
    }
    queue.length = 0;
    return n;
  }
  const api = {
    lane, params,
    ensure() {
      if (node) return Promise.resolve(node);
      if (!starting) { const job = (starting = start()); job.catch(() => {}).finally(() => { if (starting === job) starting = null; }); }
      return starting;
    },
    send(/** @type {import('../ts/holomorph/holomorph').HolomorphMessage} */ m) {
      if (node) { node.port.postMessage(m); return; }
      if (closed) return;
      if (m.t === 'alloff') { queue.length = 0; return; }
      if (m.t === 'off' || m.t === 'bend') {
        const i = queue.findIndex(q => q.m.id === m.id);
        if (i < 0) return;
        if (m.t === 'off') queue.splice(i, 1);
        else {
          const note = queue[i].m;
          if (m.hz > 0) note.hz = m.hz;
          if (m.kin) note.kin = m.kin;
        }
        return;
      }
      if (m.t === 'tuning') tuning = m;
      else if (m.t === 'on') {
        queue.push({ at: performance.now(), m });
        if (queue.length > 64) queue.shift();
      }
      api.ensure().catch(() => {});
    },
    setParam(/** @type {number} */ i, /** @type {number} */ v) { if (params[i] === v) return; params[i] = v; node?.port.postMessage({ t: 'p', i, v }); },
    setAll(/** @type {number[]} */ next) {
      const macro = params[31];
      for (let i = 0; i < HOLO_COUNT; i++) params[i] = next[i];
      params[31] = macro;
      node?.port.postMessage({ t: 'all', v: params.slice() });
    },
    setGain(/** @type {number} */ g, /** @type {boolean | undefined} */ now) {
      if (level === g) return;
      level = g;
      if (!out || !ctx) return;
      try { if (ctx.state !== 'running') out.gain.value = g; else out.gain.setTargetAtTime(g, ctx.currentTime, now ? 0.003 : 0.02); } catch {}
    },
    gain: () => level,
    ready: () => !!node,
    dispose() {
      closed = true; queue.length = 0;
      const n = node, g = out, c = ctx;
      node = null; out = null; ctx = null;
      if (!n || !g || !c) return;
      try { n.port.postMessage({ t: 'alloff' }); g.gain.setTargetAtTime(0, c.currentTime, 0.04); } catch {}
      // the lane input belongs to the Live Room and stays
      setTimeout(() => { try { n.port.postMessage({ t: 'dispose' }); n.disconnect(); g.disconnect(); } catch {} }, 400);
    }
  };
  return api;
}

/** @type {import('../ts/holomorph/holomorph').HolomorphHost} */
const __holoHost = (() => {
  /** @typedef {import('../ts/holomorph/holomorph').HolomorphEngine} Engine */
  /** @typedef {import('../ts/holomorph/holomorph').HolomorphVoice} Voice */
  const /** @type {Map<string, { engine: Engine; id: string; tuning: string }>} */ lanes = new Map();
  const /** @type {Map<string, Voice>} */ voices = new Map();
  const /** @type {Set<string>} */ missing = new Set();
  let serial = 0;
  const keyOf = (/** @type {string} */ lane, /** @type {string} */ keyId) => lane + ':' + keyId;
  const on = (/** @type {string} */ key, /** @type {string | undefined} */ lane) => !lane || key.startsWith(lane + ':');
  // A note never reads storage: the sound of a lane is looked up when its id changes or when it is chosen again.
  function engineFor(/** @type {string} */ lane, /** @type {string} */ id, reload = false) {
    const rec = lanes.get(lane);
    if (rec && rec.id === id && !reload) return rec;
    const known = __holoLibrary.find(id);
    if (!known && !missing.has(id)) { missing.add(id); console.warn('[Holomorph] Sound not found, "Glass Orbit" plays instead:', id); }
    const params = holoParams(known ? __holoLibrary.params(id) : HOLO_FACTORY_SOUNDS[0].params);
    if (rec) { rec.id = id; rec.tuning = ''; rec.engine.setAll(params); return rec; }
    const made = { engine: createHolomorphEngine(lane, params), id, tuning: '' };
    lanes.set(lane, made);
    return made;
  }
  function tune(/** @type {{ engine: Engine; tuning: string }} */ rec, /** @type {ReturnType<typeof holoGrid>} */ grid) {
    const t = holoTuning(grid, rec.engine.params), sign = t.degree + '|' + t.rise;
    if (rec.tuning === sign) return;
    rec.tuning = sign;
    rec.engine.send({ t: 'tuning', degree: t.degree, rise: t.rise });
  }
  function forget() {
    const now = performance.now();
    for (const [key, v] of voices) if (v.until > 0 && v.until < now) voices.delete(key);
  }
  function start(/** @type {string} */ lane, /** @type {string} */ keyId, /** @type {string} */ id, /** @type {number} */ hz, /** @type {number} */ velocity,
    /** @type {number | null | undefined} */ macro, /** @type {import('../ts/holomorph/holomorph').HolomorphNoteOptions | undefined} */ options) {
    const rec = engineFor(lane, id);
    if (!(hz > 0)) return false;
    const e = rec.engine, grid = holoGrid(), key = keyOf(lane, keyId), old = voices.get(key);
    tune(rec, grid);
    if (typeof macro === 'number' && Number.isFinite(macro)) e.setParam(31, holoClamp(macro, 0, 1));
    if (old && old.until === 0) old.engine.send({ t: 'off', id: old.n, fast: 1 });
    const n = ++serial, near = holoNearest(grid, hz), gate = options?.gateMs ? holoClamp(options.gateMs, 30, 8000) / 1000 : 0;
    /** @type {import('../ts/holomorph/holomorph').HolomorphMessage} */
    const m = { t: 'on', id: n, hz, vel: velocity, kin: holoKin(grid, near, e.params) };
    if (gate) m.gate = gate;
    if (options?.cap) m.cap = options.cap;
    if (options?.lite) {
      m.lite = 1;
      if (options.when !== undefined) m.when = options.when;
      if (options.impact) m.impact = options.impact;
    }
    e.send(m);
    voices.set(key, { engine: e, n, near, until: gate ? performance.now() + gate * 1000 : 0 });
    if (voices.size > 48) forget();
    return true;
  }
  function silence(/** @type {string | undefined} */ lane) {
    for (const key of [...voices.keys()]) if (on(key, lane)) voices.delete(key);
    for (const [name, rec] of lanes) if (!lane || name === lane) rec.engine.send({ t: 'alloff' });
  }
  function drop(/** @type {string | undefined} */ lane) {
    for (const key of [...voices.keys()]) if (on(key, lane)) voices.delete(key);
    for (const [name, rec] of [...lanes]) if (!lane || name === lane) { rec.engine.dispose(); lanes.delete(name); }
  }
  return Object.freeze({
    prepare(lane, id) { const rec = engineFor(lane, id, true); rec.engine.ensure().catch(() => {}); return true; },
    start,
    bend(lane, keyId, hz, slide) {
      const v = voices.get(keyOf(lane, keyId));
      if (!v || !(hz > 0)) return;
      const grid = holoGrid(), near = holoNearest(grid, hz);
      /** @type {import('../ts/holomorph/holomorph').HolomorphMessage} */
      const m = { t: 'bend', id: v.n, hz, slide: slide ? 1 : 0 };
      // the relatives change with the grid tone the glissando is passing
      if (near !== v.near) { v.near = near; m.kin = holoKin(grid, near, v.engine.params); }
      v.engine.send(m);
    },
    macro(lane, value) { if (Number.isFinite(value)) lanes.get(lane)?.engine.setParam(31, holoClamp(value, 0, 1)); },
    gain(lane, value, now) { lanes.get(lane)?.engine.setGain(value, now); },
    stop(lane, keyId, fast) {
      const key = keyOf(lane, keyId), v = voices.get(key);
      if (!v) return;
      voices.delete(key);
      v.engine.send(fast ? { t: 'off', id: v.n, fast: 1 } : { t: 'off', id: v.n });
    },
    has: (lane, keyId) => voices.has(keyOf(lane, keyId)),
    keys: (lane) => [...voices].filter(([key, v]) => on(key, lane) && v.until === 0).map(([key]) => key),
    allOff: silence,
    drop,
    // Power off: no tails; the engine is built again with the next note
    panic() { drop(undefined); },
    land(lane, hz, id) {
      const rec = id ? engineFor(lane, id) : lanes.get(lane), want = rec ? rec.engine.params[35] : 1, p = __NodalBallGrid.params();
      if (want <= 0 || !p || __xenGridMuted(p)) return hz;
      return hz * Math.pow(holoNearest(holoGrid(), hz) / hz, want);
    },
    refresh() {
      const grid = holoGrid();
      for (const rec of lanes.values()) {
        rec.engine.setAll(holoParams(__holoLibrary.params(rec.id) ?? HOLO_FACTORY_SOUNDS[0].params)); tune(rec, grid);
        for (const v of voices.values()) if (v.engine === rec.engine && v.until === 0) v.engine.send({ t: 'bend', id: v.n, hz: 0, kin: holoKin(grid, v.near, rec.engine.params) });
      }
    },
    status: () => ({
      lanes: [...lanes.keys()], active: [...voices.values()].filter((v) => v.until === 0).length,
      sounds: Object.fromEntries([...lanes].map(([name, rec]) => [name, rec.id])), ready: [...lanes].filter(([, rec]) => rec.engine.ready()).map(([name]) => name),
      gains: Object.fromEntries([...lanes].map(([name, rec]) => [name, rec.engine.gain()]))
    })
  });
})();
