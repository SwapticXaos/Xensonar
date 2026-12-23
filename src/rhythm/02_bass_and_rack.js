/**
 * Bass Synth, Drum Rack & Live Stage Controls
 *
 * Part 1 of the live rhythm/stage runtime (split with 02b_room_shell_and_playfield_handlers.js).
 * Implements bass synthesis/grid presets, drum rack triggers, Loop Rec visibility, and power/contour controls.
 */
// F3.56.48: editor-side state and shared drum effects; no timers in the rhythm clock.
const __f48BassLibrary = { state: null, byId: new Map(), listening: false };
function __f48IndexBass(state) {
  __f48BassLibrary.state = state;
  __f48BassLibrary.byId = new Map(state.clips.map((clip) => [clip.id, clip]));
  return state;
}
function __f48BassStorageListener() {
  if (__f48BassLibrary.listening || typeof window === "undefined") return;
  __f48BassLibrary.listening = true;
  window.addEventListener("storage", (event) => {
    if (event.key !== MT && event.key !== null) return;
    __f48BassLibrary.state = null;
    sc();
    kce();
  });
}
/* A named song may keep an independent snapshot of its selected Bass Pattern.
 * It does not create a second player, oscillator, or library entry. */
let __xenSessionBassClip = null;
function __xenBassSessionClipInstall(clip, sourceId) {
  if (
    !clip ||
    typeof sourceId !== "string" ||
    clip.id !== sourceId ||
    !Array.isArray(clip.events) ||
    clip.events.length > 512
  ) {
    __xenSessionBassClip = null;
    return false;
  }
  try {
    __xenSessionBassClip = Pr(clip);
    return true;
  } catch {
    __xenSessionBassClip = null;
    return false;
  }
}
const __f48BassParamsEvent = "xensonar:bass-voice-updated";
function __xenSetBassPlayhead(next) {
  globalThis.__XenBassPlayhead = next
    ? { ...next, updatedAt: typeof performance !== "undefined" ? performance.now() : Date.now() }
    : null;
}
function __xenClearBassPlayhead(match) {
  const cur = globalThis.__XenBassPlayhead;
  if (!cur) return;
  if (!match || (typeof match === "string" ? cur.source === match : cur === match))
    globalThis.__XenBassPlayhead = null;
}
// Steps already handed to Web Audio are replaced only while their whole step is still ahead.
// Playing notes keep their natural release; the common drum clock never restarts.
function __f48BassClipPlayer(ctx, playBassNote, readClip, readParams) {
  const pending = new Map();
  let disposed = false,
    replacements = 0;
  const prune = () => {
    for (const [key, job] of pending) if (job.time < ctx.currentTime - 0.08) pending.delete(key);
  };
  const render = (job) => {
    const params = readParams?.(),
      clip = readClip(params?.bassPatternMode === "clip" ? params.bassClipId : job.clip.id);
    if (
      !clip ||
      (params &&
        (!params.bassActive || params.bassPatternMode !== "clip" || params.bassClipId !== clip.id))
    ) {
      job.voices = [];
      return;
    }
    job.clip = clip;
    const root =
      clip.generatorMeta.rootBinding === "free"
        ? (clip.generatorMeta.rootHz ?? job.rootHz)
        : job.rootHz;
    __xenSetBassPlayhead({
      ctx,
      step: job.step,
      time: job.time,
      bars: clip.bars || 1,
      bpm: job.quantizeBpm || 120,
      clipId: clip.id,
      source: "live"
    });
    job.voices = lce({ ...job, clip, rootHz: root, playBassNote, normalized: true });
  };
  const cancel = (job) => {
    for (const voice of job.voices || []) voice?.cancel?.();
  };
  const refresh = (event) => {
    if (disposed || ctx.state === "closed") return;
    prune();
    // A change to a generator follows the common lookahead. Keep prepared clip notes
    // until its first generator step arrives, rather than introducing a silent gap.
    const params = readParams?.();
    if (params?.bassActive && params.bassPatternMode !== "clip") return;
    // BASS-DRAG-01: replace only steps with >= 120 ms preparation time; what is about to sound keeps its prepared version.
    for (const job of pending.values())
      if (job.time >= ctx.currentTime + 0.12) {
        if (event?.type === Cce && job.clip === readClip(job.clip.id)) continue;
        cancel(job);
        render(job);
        replacements++;
      }
  };
  if (typeof window !== "undefined") {
    window.addEventListener(Cce, refresh);
    window.addEventListener(__f48BassParamsEvent, refresh);
  }
  return {
    schedule(args) {
      if (disposed) return;
      prune();
      const key = args.step + ":" + args.time;
      const old = pending.get(key);
      if (old) cancel(old);
      const job = { ...args, voices: [] };
      pending.set(key, job);
      render(job);
      // A protected scheduling window is finite, including at the fastest supported tempo.
      if (pending.size > 128) {
        const first = pending.keys().next().value;
        cancel(pending.get(first));
        pending.delete(first);
      }
    },
    refresh,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (typeof window !== "undefined") {
        window.removeEventListener(Cce, refresh);
        window.removeEventListener(__f48BassParamsEvent, refresh);
      }
      for (const job of pending.values()) cancel(job);
      pending.clear();
      __xenClearBassPlayhead("live");
    },
    diagnostics() {
      return { pendingSteps: pending.size, replacements, disposed };
    }
  };
}
/* DUB-ECHO-03: the drum echo follows XenSonar's time model.
 * The BAR is the fixed unit of the main room (16 clock ticks); every drum hit is
 * placed at barStart + startRatio * barLength. Echo time is therefore expressed
 * in bar ratios:
 *  - Bar ratio n/d: any fraction of the bar (tuplets are denominators, odd
 *    lengths are numerators, n/d > 1 reaches over the bar line).
 *  - Beat marker k: the k-th segment boundary of the ACTIVE beat, read live from
 *    its (possibly shifted) segment markers. Moving a marker moves the echo.
 *  - Free ms: leaves the grid; the nearest bar ratio / marker stays visible.
 * Feel pushes or drags every repeat against that grid (up to 1/32 bar) without
 * letting the offset pile up: only the first tap is shifted, the loop keeps the
 * grid period. The right side runs at a rate ratio L:R, as XenSonar treats pitch.
 * Repeats pass a band-limited, unity-gain saturating loop, so throws stay musical. */
/* DRUM-ECHO-LANES-01: which drums feed the Dub Echo; bit per lane (12 bits = all, as before) */
const __xenDrumEchoLaneOrder = [
  "kick",
  "snare",
  "hatClosed",
  "hatOpen",
  "clap",
  "perc",
  "sample1",
  "sample2",
  "sample3",
  "sample4",
  "sample5",
  "sample6"
];
const __xenDrumEchoLaneAll = (1 << __xenDrumEchoLaneOrder.length) - 1;
const __xenDrumEchoLaneAlias = { hat_closed: "hatClosed", hat_open: "hatOpen" };
function __xenDrumEchoLaneBit(lane) {
  const i = __xenDrumEchoLaneOrder.indexOf(__xenDrumEchoLaneAlias[lane] || lane);
  return i < 0 ? 0 : 1 << i;
}
const __xenDrumEchoIntLimits = {
  drumEchoLanes: [0, 4095],
  drumEchoMarker: [1, 256],
  drumEchoMode: [0, 2],
  drumEchoNum: [1, 64],
  drumEchoDen: [1, 128],
  drumEchoPolyL: [1, 16],
  drumEchoPolyR: [1, 16]
};
const __xenDrumEchoLegacy = [
  [1, 16],
  [1, 12],
  [1, 8],
  [1, 6],
  [3, 16],
  [1, 4],
  [3, 8],
  [1, 2]
];
const __xenDrumEchoMaxSec = 3.9;
let __xenDrumEchoStepSec = null;
function __xenDrumEchoStep() {
  return __xenDrumEchoStepSec ?? 0.125;
}
function __xenDrumEchoBpm() {
  return Math.round((15 / __xenDrumEchoStep()) * 10) / 10;
}
function __xenDrumEchoGcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a || 1;
}
/* Segment layout of the beat that is playing now: [0, ...markers, 1] of one bar. */
const __xenDrumEchoEvenGrid = {
  seg: 16,
  cuts: Array.from({ length: 17 }, (_, i) => i / 16),
  shifted: false
};
let __xenDrumEchoGridCache = { key: null, grid: __xenDrumEchoEvenGrid };
function __xenDrumEchoGrid() {
  try {
    const m = typeof __mlSharedDrumMachine !== "undefined" ? __mlSharedDrumMachine : null;
    const key = m?.liveEdit?.grid || m?.snapshot || null;
    if (key && key === __xenDrumEchoGridCache.key) return __xenDrumEchoGridCache.grid;
    const g = m?.liveEdit?.grid || (m?.snapshot ? __mlGridFromSelection(m.snapshot) : null);
    if (g) {
      const seg = Math.max(1, Math.min(256, Math.round(g.segmentsPerBar || 16))),
        cuts = [0, ...sl(g.segmentMarkers, seg), 1];
      const grid = { seg, cuts, shifted: cuts.some((c, i) => Math.abs(c - i / seg) > 1e-4) };
      __xenDrumEchoGridCache = { key, grid };
      return grid;
    }
  } catch {}
  return __xenDrumEchoEvenGrid;
}
function __xenDrumEchoMarkerRatio(k, grid = __xenDrumEchoGrid()) {
  const kk = Math.max(1, Math.min(grid.seg * 2, Math.round(k || 1)));
  return Math.floor(kk / grid.seg) + grid.cuts[kk % grid.seg];
}
let __xenDrumEchoGridWatch = false;
function __xenDrumEchoWatchGrid() {
  if (__xenDrumEchoGridWatch || typeof __mlSharedDrumMachine === "undefined") return;
  __xenDrumEchoGridWatch = true;
  const retime = () => {
    for (const device of __f48RackDevices) device.retimeEcho?.();
    if (typeof window !== "undefined") window.dispatchEvent(new Event("xensonar:drum-echo-tempo"));
  };
  try {
    __mlSharedDrumMachine.subscribe?.(retime);
    __mlSharedDrumMachine.subscribeEdits?.(retime);
  } catch {}
}
function __xenDrumEchoTimes(params) {
  const p = params || {},
    bar = __xenDrumEchoStep() * 16,
    mode = p.drumEchoMode ?? 0;
  const num = p.drumEchoNum ?? 3,
    den = p.drumEchoDen ?? 16,
    l = p.drumEchoPolyL ?? 1,
    r = p.drumEchoPolyR ?? 1;
  const ratio = mode === 2 ? __xenDrumEchoMarkerRatio(p.drumEchoMarker ?? 3) : num / den;
  // Time Warp (from DUB02): continuous factor that stays tempo-synced; Free ms is not warped.
  const warp = mode === 1 ? 1 : Math.max(0.25, Math.min(4, p.drumEchoWarp ?? 1));
  const base = mode === 1 ? (p.drumEchoMs ?? 375) / 1000 : bar * ratio * warp;
  const feel = (Math.max(-1, Math.min(1, p.drumEchoFeel ?? 0)) * bar) / 32;
  const left = Math.max(0.005, Math.min(__xenDrumEchoMaxSec, base)),
    rawRight = (left * l) / r,
    right = Math.max(0.005, Math.min(__xenDrumEchoMaxSec, rawRight));
  const firstLeft = Math.max(0.005, Math.min(__xenDrumEchoMaxSec, left + feel)),
    firstRight = Math.max(0.005, Math.min(__xenDrumEchoMaxSec, right + feel));
  return {
    left,
    right,
    firstLeft,
    firstRight,
    feel,
    warp,
    base,
    bar,
    ratioOfBar: base / bar,
    beats: base / (bar / 4),
    clamped: base > __xenDrumEchoMaxSec || rawRight > __xenDrumEchoMaxSec
  };
}
/* nearest boundary of the active beat, for reading Free mode against the markers */
function __xenDrumEchoNearestMarker(sec) {
  const grid = __xenDrumEchoGrid(),
    x = sec / (__xenDrumEchoStep() * 16);
  let best = 1,
    err = Infinity;
  for (let k = 1; k <= grid.seg * 2; k++) {
    const e = Math.abs(__xenDrumEchoMarkerRatio(k, grid) - x);
    if (e < err) {
      err = e;
      best = k;
    }
  }
  return { k: best, seg: grid.seg, error: err / Math.max(1e-6, x) };
}
/* nearest small fraction of a whole note, for reading Free mode against the grid */
function __xenDrumEchoNearest(sec, maxDen = 32) {
  const x = sec / (__xenDrumEchoStep() * 16);
  let best = [1, 16],
    err = Infinity;
  for (let d = 1; d <= maxDen; d++) {
    const n = Math.max(1, Math.round(x * d));
    const e = Math.abs(n / d - x) / x;
    if (e < err - 1e-9) {
      err = e;
      best = [n, d];
    }
  }
  const g = __xenDrumEchoGcd(best[0], best[1]);
  return { num: best[0] / g, den: best[1] / g, error: err };
}
function __xenDrumEchoTupletName(num, den) {
  if (den <= 0) return "";
  const pow2 = (n) => n > 0 && (n & (n - 1)) === 0,
    g = __xenDrumEchoGcd(num, den),
    n = num / g,
    d = den / g;
  if (pow2(d))
    return n === 1
      ? "straight"
      : n === 3
        ? "dotted"
        : n === 7
          ? "double-dotted"
          : "odd " + n + "/" + d;
  for (const [k, name] of [
    [3, "triplet"],
    [5, "quintuplet"],
    [7, "septuplet"],
    [9, "nonuplet"],
    [11, "11-tuplet"],
    [13, "13-tuplet"]
  ])
    if (d % k === 0 && pow2(d / k)) return name + (n > 1 ? " ×" + n : "");
  return "free ratio";
}
function __xenDrumEchoTempo(stepSec) {
  if (!Number.isFinite(stepSec) || stepSec <= 0) return;
  if (
    __xenDrumEchoStepSec !== null &&
    Math.abs(stepSec - __xenDrumEchoStepSec) < __xenDrumEchoStepSec * 0.002
  )
    return;
  __xenDrumEchoStepSec = stepSec;
  for (const device of __f48RackDevices) device.retimeEcho?.();
  if (typeof window !== "undefined") window.dispatchEvent(new Event("xensonar:drum-echo-tempo"));
}
function __xenDrumEchoThrow(mode) {
  for (const device of __f48RackDevices)
    if (!(typeof OfflineAudioContext !== "undefined" && device.ctx instanceof OfflineAudioContext))
      device.throwEcho?.(mode);
}
function __xenDrumEchoCurve() {
  return globalThis.__XenCurves.tanh(1, 1024, false);
}
/* HOT-PATH GUARD: while a slider moves, only AudioParams are touched (coalesced to
 * one write per animation frame). App state, React tree and storage are committed
 * once the gesture rests, so the drum scheduler never competes with a fader. */
let __xenDrumEchoOverlay = null,
  __xenDrumEchoPending = null,
  __xenDrumEchoFrame = 0;
function __xenDrumEchoPreview(patch) {
  __xenDrumEchoOverlay = { ...__xenDrumEchoOverlay, ...patch };
  __xenDrumEchoPending = { ...__xenDrumEchoPending, ...patch };
  if (__xenDrumEchoFrame) return;
  // The whole drum rack shares this path: phaser, distance and decay included.
  // __f48RackParams is updated in memory so new drum voices pick up Drum Decay at once.
  const flush = () => {
    __xenDrumEchoFrame = 0;
    const next = __xenDrumEchoPending;
    __xenDrumEchoPending = null;
    if (!next) return;
    __f48RackParams = { ...__f48RackParams, ...next };
    for (const device of __f48RackDevices)
      if (device.ctx.state !== "closed") device.update(__f48RackParams);
  };
  __xenDrumEchoFrame =
    typeof requestAnimationFrame === "function"
      ? requestAnimationFrame(flush)
      : setTimeout(flush, 16);
}
function __xenDrumEchoReleaseOverlay(keys) {
  if (!__xenDrumEchoOverlay) return;
  for (const key of keys) delete __xenDrumEchoOverlay[key];
  if (!Object.keys(__xenDrumEchoOverlay).length) __xenDrumEchoOverlay = null;
}
const __f48RackKey = "xensonar-rhythm-rack-v1";
// Keep the established default drum excitation; the live mixer scales its output.
const __XenDrumMixReference = 0.52;
const __f48RackDefaults = {
  bassVoice: "classic",
  bassResonance: 0,
  bassEnvelope: 1,
  bassDecay: 1,
  bassSub: 1,
  bassVoiceRecipe: null,
  bassVoiceUserId: "",
  bassVoiceUserName: "",
  drumPhaser: 0,
  drumPhaserRate: 0.28,
  drumPhaserDepth: 0.55,
  drumDistance: 0,
  drumPan: 0,
  drumDecay: 1,
  drumVolume: __XenDrumMixReference,
  drumGlue: 0,
  drumDrive: 0,
  drumBoom: 0,
  drumEcho: 0,
  drumEchoLanes: 4095,
  drumEchoMode: 0,
  drumEchoNum: 3,
  drumEchoDen: 16,
  drumEchoMarker: 3,
  drumEchoFeel: 0,
  drumEchoWarp: 1,
  drumEchoMs: 375,
  drumEchoPolyL: 1,
  drumEchoPolyR: 1,
  drumEchoCross: 1,
  drumEchoFeedback: 0.45,
  drumEchoTone: 0.45,
  drumEchoSpread: 0.6
};
function __f48CleanRack(value) {
  const v = value || {},
    out = {};
  for (const [key, fallback] of Object.entries(__f48RackDefaults)) {
    if (key === "bassVoice") {
      out[key] =
        v.bassVoice === "custom" && __xenBassVoiceRecipeClean(v.bassVoiceRecipe)
          ? "custom"
          : Object.hasOwn(__f48BassVoices, v[key])
            ? v[key]
            : "classic";
      continue;
    }
    if (key === "bassVoiceRecipe") {
      out[key] = out.bassVoice === "custom" ? __xenBassVoiceRecipeClean(v[key]) : null;
      continue;
    }
    if (key === "bassVoiceUserId" || key === "bassVoiceUserName") {
      out[key] =
        out.bassVoice === "custom" && typeof v[key] === "string"
          ? v[key].slice(0, key === "bassVoiceUserId" ? 95 : 60)
          : "";
      continue;
    }
    if (Object.hasOwn(__xenDrumEchoIntLimits, key)) {
      const [lo, hi] = __xenDrumEchoIntLimits[key];
      let raw = v[key];
      if (
        !Number.isFinite(raw) &&
        (key === "drumEchoNum" || key === "drumEchoDen") &&
        Number.isFinite(v.drumEchoDivision)
      ) {
        const legacy =
          __xenDrumEchoLegacy[Math.max(0, Math.min(7, Math.round(v.drumEchoDivision)))];
        raw = key === "drumEchoNum" ? legacy[0] : legacy[1];
      }
      out[key] = Number.isFinite(raw) ? Math.max(lo, Math.min(hi, Math.round(raw))) : fallback;
      continue;
    }
    const limits =
      key === "drumEchoWarp"
        ? [0.25, 4]
        : key === "drumEchoFeel"
          ? [-1, 1]
          : key === "drumEchoMs"
            ? [10, 3900]
            : key === "drumEchoFeedback"
              ? [0, 0.92]
              : key === "drumPhaserRate"
                ? [0.05, 2]
                : key === "bassDecay" || key === "drumDecay"
                  ? [0.25, 2]
                  : key === "bassEnvelope"
                    ? [0, 2]
                    : key === "bassSub"
                      ? [0, 1.5]
                      : key === "drumPan"
                        ? [-1, 1]
                        : [0, 1];
    out[key] = Number.isFinite(v[key])
      ? Math.max(limits[0], Math.min(limits[1], v[key]))
      : fallback;
  }
  return out;
}
function __f48ReadRack() {
  try {
    return __f48CleanRack(JSON.parse(window.localStorage.getItem(__f48RackKey)));
  } catch {
    return { ...__f48RackDefaults };
  }
}
let __f48RackParams = __f48ReadRack();
const __f48RackDevices = new Set(),
  __f48DrumRacks = new WeakMap();
let __f48RackSaveTimer = null;
function __f48PersistRack() {
  __f48RackSaveTimer = null;
  try {
    window.localStorage.setItem(__f48RackKey, JSON.stringify(__f48RackParams));
  } catch {}
}
if (typeof window !== "undefined")
  window.addEventListener?.("pagehide", () => {
    if (__f48RackSaveTimer !== null) {
      clearTimeout(__f48RackSaveTimer);
      __f48PersistRack();
    }
  });
function __f48PatchRack(params) {
  __f48RackParams = __f48CleanRack(params);
  for (const device of __f48RackDevices)
    if (device.ctx.state === "closed") device.dispose();
    else device.update(__f48RackParams);
  clearTimeout(__f48RackSaveTimer);
  __f48RackSaveTimer = setTimeout(__f48PersistRack, 220);
  try {
    if (typeof __xenDrumEchoCompanionSync === "function") __xenDrumEchoCompanionSync();
  } catch {}
}
let __xenDrumBusDriveCurveCache = null;
function __xenDrumBusDriveCurve() {
  if (__xenDrumBusDriveCurveCache) return __xenDrumBusDriveCurveCache;
  const c = new Float32Array(1024);
  for (let i = 0; i < c.length; i++) {
    const x = (i / (c.length - 1)) * 2 - 1;
    c[i] = Math.tanh(x * 1.15 + 0.06 * x * x) / Math.tanh(1.21);
  }
  return (__xenDrumBusDriveCurveCache = c);
}
/* DRUM-HALL-01: one long hall (~7 s generated stereo impulse, 35 ms pre-delay, 180 Hz–7.2 kHz) – the live rack's hall and,
   for native/offline drum hits (stem renders), a hall per (context, bus). */
const __xenDrumHallIRs = new WeakMap();
function __xenDrumHallIR(ctx) {
  let ir = __xenDrumHallIRs.get(ctx);
  if (ir) return ir;
  const sr = ctx.sampleRate,
    len = Math.round(sr * 7.2);
  ir = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let seed = c ? 7919 : 104729;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const t = i / sr,
        n = seed / 1073741823.5 - 1;
      d[i] = n * Math.exp(-t * 0.96) * (t < 0.012 ? t / 0.012 : 1) * (1 - 0.35 * Math.exp(-t * 3));
    }
  }
  __xenDrumHallIRs.set(ctx, ir);
  return ir;
}
function __xenDrumHallChain(ctx, dest) {
  const input = ctx.createGain(),
    pre = ctx.createDelay(0.2),
    hp = ctx.createBiquadFilter(),
    conv = ctx.createConvolver(),
    lp = ctx.createBiquadFilter(),
    wet = ctx.createGain();
  pre.delayTime.value = 0.035;
  hp.type = "highpass";
  hp.frequency.value = 180;
  lp.type = "lowpass";
  lp.frequency.value = 7200;
  conv.normalize = true;
  conv.buffer = __xenDrumHallIR(ctx);
  wet.gain.value = 1.5;
  input.connect(pre);
  pre.connect(hp);
  hp.connect(conv);
  conv.connect(lp);
  lp.connect(wet);
  wet.connect(dest);
  return { input, nodes: [input, pre, hp, conv, lp, wet] };
}
const __xenDrumHallBuses = new WeakMap();
function __xenDrumHallFor(ctx, bus) {
  if (!ctx || !bus || typeof ctx.createConvolver !== "function") return null;
  let byBus = __xenDrumHallBuses.get(ctx);
  if (!byBus) {
    byBus = new WeakMap();
    __xenDrumHallBuses.set(ctx, byBus);
  }
  let h = byBus.get(bus);
  if (!h) {
    h = __xenDrumHallChain(ctx, bus);
    byBus.set(bus, h);
  }
  return h.input;
}
function __f48GetDrumRack(ctx, destination) {
  let buses = __f48DrumRacks.get(ctx);
  if (!buses) {
    buses = new WeakMap();
    __f48DrumRacks.set(ctx, buses);
  }
  const existing = buses.get(destination);
  if (existing) return existing;
  const input = ctx.createGain(),
    dry = ctx.createGain(),
    sum = ctx.createGain(),
    busBypass = ctx.createGain(),
    postBus = ctx.createGain(),
    bypass = ctx.createGain(),
    pan =
      typeof __xenCreateBalancePanner === "function"
        ? __xenCreateBalancePanner(ctx, 0)
        : ctx.createStereoPanner(),
    panIn = pan.input ?? pan,
    panOut = pan.output ?? pan,
    level = ctx.createGain();
  input.connect(dry);
  dry.connect(sum);
  sum.connect(busBypass);
  busBypass.connect(postBus);
  postBus.connect(bypass);
  bypass.connect(panIn);
  panOut.connect(level);
  level.connect(destination);
  let volumeOwned = false,
    outputLevel = 1;
  let phaser = null,
    punch = null,
    room = null,
    echo = null,
    echoMode = null,
    disposed = false,
    disableTimer = null,
    echoRetireTimer = null,
    lastParams = __f48RackParams;
  const ramp = (param, value) => __xenSmoothMixParam(param, value, ctx);
  const release = (branch) => {
    if (!branch) return;
    try {
      branch.lfo?.stop();
    } catch {}
    for (const node of branch.nodes)
      try {
        node.disconnect();
      } catch {}
    try {
      (branch.source || postBus).disconnect(branch.first);
    } catch {}
  };
  const makePhaser = () => {
    const first = ctx.createGain(),
      wet = ctx.createGain(),
      lfo = ctx.createOscillator(),
      depth = ctx.createGain();
    const filters = Array.from({ length: 4 }, () => ctx.createBiquadFilter());
    input.connect(first);
    let previous = first;
    for (const [i, filter] of filters.entries()) {
      filter.type = "allpass";
      filter.frequency.value = 480 + i * 310;
      filter.Q.value = 0.55;
      previous.connect(filter);
      depth.connect(filter.frequency);
      previous = filter;
    }
    previous.connect(wet);
    wet.gain.value = 0;
    wet.connect(sum);
    lfo.type = "sine";
    lfo.connect(depth);
    lfo.start();
    return {
      source: input,
      first,
      wet,
      lfo,
      depth,
      filters,
      nodes: [first, wet, lfo, depth, ...filters]
    };
  };
  const makePunch = () => {
    const hpf = ctx.createBiquadFilter(),
      boom = ctx.createBiquadFilter(),
      preDrive = ctx.createGain(),
      shaper = ctx.createWaveShaper(),
      postDrive = ctx.createGain(),
      warmth = ctx.createBiquadFilter();
    const glueDry = ctx.createGain(),
      comp = ctx.createDynamicsCompressor(),
      glueWet = ctx.createGain(),
      out = ctx.createGain();
    hpf.type = "highpass";
    hpf.frequency.value = 28;
    hpf.Q.value = 0.7;
    boom.type = "lowshelf";
    boom.frequency.value = 62;
    boom.gain.value = 0;
    preDrive.gain.value = 1;
    shaper.curve = __xenDrumBusDriveCurve();
    postDrive.gain.value = 1;
    warmth.type = "highshelf";
    warmth.frequency.value = 6500;
    warmth.gain.value = 0;
    comp.attack.value = 0.01;
    comp.release.value = 0.095;
    comp.knee.value = 10;
    comp.threshold.value = -6;
    comp.ratio.value = 2;
    glueDry.gain.value = 1;
    glueWet.gain.value = 0;
    out.gain.value = 0;
    sum.connect(hpf);
    hpf.connect(boom);
    boom.connect(preDrive);
    preDrive.connect(shaper);
    shaper.connect(postDrive);
    postDrive.connect(warmth);
    warmth.connect(glueDry);
    glueDry.connect(out);
    warmth.connect(comp);
    comp.connect(glueWet);
    glueWet.connect(out);
    out.connect(postBus);
    return {
      source: sum,
      first: hpf,
      hpf,
      boom,
      preDrive,
      shaper,
      postDrive,
      warmth,
      glueDry,
      comp,
      glueWet,
      out,
      nodes: [hpf, boom, preDrive, shaper, postDrive, warmth, glueDry, comp, glueWet, out]
    };
  };
  const makeRoom = () => {
    const first = ctx.createBiquadFilter(),
      direct = ctx.createGain(),
      delayA = ctx.createDelay(0.2),
      delayB = ctx.createDelay(0.2),
      damp = ctx.createBiquadFilter(),
      reflections = ctx.createGain();
    first.type = "lowpass";
    first.frequency.value = 20000;
    first.Q.value = 0.4;
    direct.gain.value = 0;
    reflections.gain.value = 0;
    delayA.delayTime.value = 0.027;
    delayB.delayTime.value = 0.061;
    damp.type = "lowpass";
    damp.frequency.value = 3200;
    postBus.connect(first);
    first.connect(direct);
    direct.connect(panIn);
    first.connect(delayA);
    delayA.connect(damp);
    delayA.connect(delayB);
    delayB.connect(damp);
    damp.connect(reflections);
    reflections.connect(panIn);
    return {
      source: postBus,
      first,
      direct,
      reflections,
      nodes: [first, direct, delayA, delayB, damp, reflections]
    };
  };
  /* Per side: a first tap (period + feel) feeds a node; the node is heard and
   * re-enters the loop line (exact period) through filter/saturation, either on
   * its own side (self) or the other side (cross). Cross 1 = classic ping-pong;
   * Cross 0 = two independent echoes at the L:R rate ratio. */
  const makeEcho = () => {
    __xenDrumEchoWatchGrid();
    const tap = ctx.createGain(),
      send = ctx.createGain(),
      inR = ctx.createGain(),
      firstL = ctx.createDelay(4),
      firstR = ctx.createDelay(4),
      delayL = ctx.createDelay(4),
      delayR = ctx.createDelay(4),
      nodeL = ctx.createGain(),
      nodeR = ctx.createGain(),
      merger = ctx.createChannelMerger(2),
      ret = ctx.createGain();
    const hop = () => {
      const hp = ctx.createBiquadFilter(),
        lp = ctx.createBiquadFilter(),
        shape = ctx.createWaveShaper(),
        self = ctx.createGain(),
        cross = ctx.createGain();
      hp.type = "highpass";
      hp.frequency.value = 140;
      hp.Q.value = 0.5;
      lp.type = "lowpass";
      lp.Q.value = 0.6;
      shape.curve = __xenDrumEchoCurve();
      shape.oversample = "2x";
      self.gain.value = 0;
      cross.gain.value = 0;
      hp.connect(lp);
      lp.connect(shape);
      shape.connect(self);
      shape.connect(cross);
      return { hp, lp, shape, self, cross };
    };
    const a = hop(),
      b = hop(),
      outLL = ctx.createGain(),
      outRR = ctx.createGain(),
      outLR = ctx.createGain(),
      outRL = ctx.createGain();
    send.gain.value = 0;
    inR.gain.value = 0;
    ret.gain.value = 0.72;
    postBus.connect(send);
    tap.connect(send);
    send.connect(firstL);
    firstL.connect(nodeL);
    send.connect(inR);
    inR.connect(firstR);
    firstR.connect(nodeR);
    nodeL.connect(a.hp);
    a.self.connect(delayL);
    a.cross.connect(delayR);
    delayL.connect(nodeL);
    nodeR.connect(b.hp);
    b.self.connect(delayR);
    b.cross.connect(delayL);
    delayR.connect(nodeR);
    nodeL.connect(outLL);
    outLL.connect(merger, 0, 0);
    nodeL.connect(outLR);
    outLR.connect(merger, 0, 1);
    nodeR.connect(outRR);
    outRR.connect(merger, 0, 1);
    nodeR.connect(outRL);
    outRL.connect(merger, 0, 0);
    merger.connect(ret);
    ret.connect(panIn);
    return {
      tap,
      fromBus: true,
      send,
      inR,
      firstL,
      firstR,
      delayL,
      delayR,
      nodeL,
      nodeR,
      targets: new Map(),
      a,
      b,
      outLL,
      outRR,
      outLR,
      outRL,
      ret,
      nodes: [
        tap,
        send,
        inR,
        firstL,
        firstR,
        delayL,
        delayR,
        nodeL,
        nodeR,
        merger,
        ret,
        outLL,
        outRR,
        outLR,
        outRL,
        a.hp,
        a.lp,
        a.shape,
        a.self,
        a.cross,
        b.hp,
        b.lp,
        b.shape,
        b.self,
        b.cross
      ]
    };
  };
  /* DRUM-HALL-01: a long hall for single hits (shared builder); built on first use */
  let hall = null;
  const makeHall = () => __xenDrumHallChain(ctx, panIn);
  const releaseEcho = () => {
    if (!echo) return;
    for (const node of echo.nodes)
      try {
        node.disconnect();
      } catch {}
    try {
      postBus.disconnect(echo.send);
    } catch {}
    echo = null;
  };
  const scheduleEchoRetire = () => {
    if (echoRetireTimer !== null) {
      clearTimeout(echoRetireTimer);
      echoRetireTimer = null;
    }
    if (echo && !(lastParams.drumEcho > 0.001) && !echoMode) {
      echoRetireTimer = setTimeout(() => {
        echoRetireTimer = null;
        if (echo && !(lastParams.drumEcho > 0.001) && !echoMode) releaseEcho();
      }, 2400);
    }
  };
  const applyEcho = (params, glide) => {
    if (!echo) return;
    const now = ctx.currentTime,
      times = __xenDrumEchoTimes(params);
    const lines = [
      [echo.firstL, times.firstLeft],
      [echo.firstR, times.firstRight],
      [echo.delayL, times.left],
      [echo.delayR, times.right]
    ];
    const hold = (param) => {
      if (typeof param.cancelAndHoldAtTime === "function") param.cancelAndHoldAtTime(now);
      else {
        const v = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(v, now);
      }
    };
    // Small moves bend like tape. A big jump would sweep the pitch wildly and write a
    // discontinuity into the loop, so the line is muted for ~40 ms, re-placed, and faded back.
    const jump =
      glide &&
      lines.some(([d, time]) => {
        const target = echo.targets.get(d) ?? d.delayTime.value;
        return Math.abs(Math.log(Math.max(0.005, time) / Math.max(0.005, target))) > Math.log(1.12);
      });
    if (jump) {
      for (const node of [echo.nodeL, echo.nodeR]) {
        const v = node.gain.value;
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(v, now);
        node.gain.linearRampToValueAtTime(0, now + 0.035);
      }
      for (const [d, time] of lines) {
        hold(d.delayTime);
        d.delayTime.setValueAtTime(time, now + 0.04);
        echo.targets.set(d, time);
      }
      for (const node of [echo.nodeL, echo.nodeR]) {
        node.gain.setValueAtTime(0, now + 0.04);
        node.gain.linearRampToValueAtTime(1, now + 0.11);
      }
    } else
      for (const [d, time] of lines) {
        if (glide && Math.abs((echo.targets.get(d) ?? d.delayTime.value) - time) < 1e-4) continue;
        hold(d.delayTime);
        if (glide) d.delayTime.setTargetAtTime(time, now, 0.09);
        else d.delayTime.setValueAtTime(time, now);
        echo.targets.set(d, time);
      }
    const tone = params.drumEchoTone ?? 0.45,
      cutoff = 700 * Math.pow(2, tone * 4.4),
      spread = params.drumEchoSpread ?? 0.6,
      cross = params.drumEchoCross ?? 1;
    const send = echoMode === "throw" ? 1 : params.drumEcho,
      fb = echoMode === "spin" ? 0.96 : params.drumEchoFeedback;
    // DRUM-ECHO-LANES-01: all drums = the processed drum bus as before; a selection = only the ticked lanes (fed per hit into echo.tap)
    const all =
      ((params.drumEchoLanes ?? __xenDrumEchoLaneAll) & __xenDrumEchoLaneAll) ===
      __xenDrumEchoLaneAll;
    if (all !== echo.fromBus) {
      try {
        if (all) postBus.connect(echo.send);
        else postBus.disconnect(echo.send);
      } catch {}
      echo.fromBus = all;
    }
    ramp(echo.send.gain, send);
    ramp(echo.inR.gain, 1 - cross);
    for (const h of [echo.a, echo.b]) {
      ramp(h.self.gain, fb * (1 - cross));
      ramp(h.cross.gain, fb * cross);
      ramp(h.lp.frequency, cutoff);
      ramp(h.hp.frequency, echoMode === "spin" ? 260 : 140);
    }
    ramp(echo.outLL.gain, 0.5 + spread * 0.5);
    ramp(echo.outRR.gain, 0.5 + spread * 0.5);
    ramp(echo.outLR.gain, 0.5 - spread * 0.5);
    ramp(echo.outRL.gain, 0.5 - spread * 0.5);
    scheduleEchoRetire();
  };
  const onContextState = () => {
    if (ctx.state === "closed") device.dispose();
  };
  const device = {
    ctx,
    input,
    retimeEcho() {
      if (!disposed && echo && ctx.state !== "closed") applyEcho(lastParams, true);
    },
    hallTap() {
      if (disposed || ctx.state === "closed") return null;
      if (!hall) hall = makeHall();
      return hall.input;
    },
    // DRUM-ECHO-LANES-01: the echo input for a lane-filtered companion stem (preview playback)
    echoInput() {
      if (disposed || ctx.state === "closed") return null;
      if (!echo) {
        echo = makeEcho();
        applyEcho(lastParams, false);
      }
      return echo.tap;
    },
    // the echo input for one hit of this lane, or null (all lanes: the bus feeds the echo; lane not ticked; no echo)
    echoTapFor(lane) {
      if (disposed || !echo || echo.fromBus) return null;
      return (lastParams.drumEchoLanes ?? __xenDrumEchoLaneAll) & __xenDrumEchoLaneBit(lane)
        ? echo.tap
        : null;
    },
    previewEcho(patch) {
      if (disposed || ctx.state === "closed") return;
      lastParams = { ...lastParams, ...patch };
      if (lastParams.drumEcho > 0.001 && !echo) {
        echo = makeEcho();
        applyEcho(lastParams, false);
      } else applyEcho(lastParams, true);
    },
    throwEcho(mode) {
      if (disposed || ctx.state === "closed") return;
      echoMode = mode === "throw" || mode === "spin" ? mode : null;
      if (echoMode && !echo) {
        echo = makeEcho();
        applyEcho(lastParams, false);
      }
      if (echo) applyEcho(lastParams, true);
    },
    update(params) {
      if (disposed || ctx.state === "closed") return;
      if (__xenDrumEchoOverlay) params = { ...params, ...__xenDrumEchoOverlay };
      lastParams = params;
      if (disableTimer !== null) {
        clearTimeout(disableTimer);
        disableTimer = null;
      }
      const mix = params.drumPhaser * 0.48,
        distance = params.drumDistance,
        placed = distance > 0.001;
      const glue = params.drumGlue ?? 0,
        drive = params.drumDrive ?? 0,
        boom = params.drumBoom ?? 0,
        punchOn = glue > 0.001 || drive > 0.001 || boom > 0.001;
      ramp(pan.pan, params.drumPan);
      if (volumeOwned) device.setVolume(params.drumVolume);
      if (mix > 0.001 && !phaser) phaser = makePhaser();
      if (punchOn && !punch) punch = makePunch();
      if (placed && !room) room = makeRoom();
      if (params.drumEcho > 0.001 && !echo) {
        echo = makeEcho();
        applyEcho(params, false);
      } else applyEcho(params, true);
      ramp(dry.gain, 1 - mix);
      ramp(busBypass.gain, punchOn ? 0 : 1);
      ramp(bypass.gain, placed ? 0 : 1);
      if (phaser) {
        ramp(phaser.wet.gain, mix);
        ramp(phaser.lfo.frequency, params.drumPhaserRate);
        ramp(phaser.depth.gain, params.drumPhaserDepth * 400);
      }
      if (punch) {
        ramp(punch.out.gain, punchOn ? 1 : 0);
        ramp(punch.boom.gain, boom * 7.5);
        ramp(punch.preDrive.gain, 1 + drive * 3);
        ramp(punch.postDrive.gain, 1 / (1 + drive * 0.58));
        ramp(punch.warmth.gain, -drive * 2.4);
        ramp(punch.comp.threshold, -6 - glue * 20);
        ramp(punch.comp.ratio, 2 + glue * 4.5);
        ramp(punch.glueDry.gain, 1 - glue * 0.65);
        ramp(punch.glueWet.gain, glue * (0.68 + glue * 0.35));
      }
      if (room) {
        ramp(room.first.frequency, 20000 * Math.pow(0.2, distance));
        ramp(room.direct.gain, placed ? 1 - distance * 0.36 : 0);
        ramp(room.reflections.gain, placed ? distance * 0.14 : 0);
      }
      if ((phaser && mix <= 0.001) || (punch && !punchOn) || (room && !placed))
        disableTimer = setTimeout(() => {
          disableTimer = null;
          if (phaser && lastParams.drumPhaser <= 0.001) {
            release(phaser);
            phaser = null;
          }
          if (
            punch &&
            (lastParams.drumGlue ?? 0) <= 0.001 &&
            (lastParams.drumDrive ?? 0) <= 0.001 &&
            (lastParams.drumBoom ?? 0) <= 0.001
          ) {
            release(punch);
            punch = null;
          }
          if (room && lastParams.drumDistance <= 0.001) {
            release(room);
            room = null;
          }
        }, 160);
    },
    setVolume(value) {
      if (disposed || !Number.isFinite(value)) return;
      volumeOwned = true;
      outputLevel = Math.max(0, Math.min(1, value));
      ramp(level.gain, outputLevel / __XenDrumMixReference);
    },
    diagnostics() {
      return {
        panStages: 1,
        levelStages: 1,
        level: outputLevel,
        phaserNodes: phaser?.nodes.length || 0,
        punchNodes: punch?.nodes.length || 0,
        placementNodes: room?.nodes.length || 0,
        echoNodes: echo?.nodes.length || 0,
        echoSec: echo
          ? [
              echo.firstL.delayTime.value,
              echo.firstR.delayTime.value,
              echo.delayL.delayTime.value,
              echo.delayR.delayTime.value
            ]
          : null,
        echoMode,
        lfo: !!phaser,
        disposed
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(disableTimer);
      clearTimeout(echoRetireTimer);
      release(phaser);
      release(punch);
      release(room);
      releaseEcho();
      if (hall) {
        for (const n of hall.nodes)
          try {
            n.disconnect();
          } catch {}
        hall = null;
      }
      phaser = punch = room = null;
      for (const node of [input, dry, sum, busBypass, postBus, bypass, pan, level])
        node.disconnect();
      ctx.removeEventListener?.("statechange", onContextState);
      buses.delete(destination);
      __f48RackDevices.delete(device);
    }
  };
  buses.set(destination, device);
  __f48RackDevices.add(device);
  ctx.addEventListener?.("statechange", onContextState);
  device.update(__f48RackParams);
  return device;
}
function __f48Range({
  label,
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.01,
  suffix = "",
  digits = 2
}) {
  return u.jsxs("label", {
    className: "xen-rhythm-control",
    children: [
      u.jsxs("span", { children: [label, " ", Number(value).toFixed(digits), suffix] }),
      u.jsx("input", {
        "aria-label": label,
        type: "range",
        min,
        max,
        step,
        value,
        onChange: (event) => onChange(Number(event.target.value))
      })
    ]
  });
}
/* BVA-02: independent one-shot listening context; OPe is the actual Bass synthesis owner.
 * No rhythm transport, session state, voice-library write or live bus is borrowed. */
function __xenBassAuditionCreate(onState) {
  let ctx = null,
    master = null,
    route = null,
    active = null,
    pendingTimer = null,
    retireTimers = new Map(),
    revision = 0,
    disposed = false,
    lastStart = 0,
    lastRequested = null;
  const status = (state, message) => {
    if (!disposed) onState?.(state, message);
  };
  const fade = (voice) => {
    if (!voice) return;
    const { gate } = voice;
    try {
      const now = ctx?.currentTime ?? 0;
      gate.gain.cancelScheduledValues(now);
      gate.gain.setValueAtTime(Math.max(0, gate.gain.value), now);
      gate.gain.linearRampToValueAtTime(0, now + 0.018);
    } catch {}
    const timer = setTimeout(() => {
      retireTimers.delete(timer);
      try {
        gate.disconnect();
      } catch {}
    }, 90);
    retireTimers.set(timer, gate);
  };
  const ensure = () => {
    if (ctx && ctx.state !== "closed") return ctx;
    const Constructor = window.AudioContext || window.webkitAudioContext;
    if (typeof Constructor !== "function")
      throw Error("AudioContext is not supported in this browser.");
    ctx = new Constructor();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -18;
    limiter.knee.value = 12;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.13;
    master = ctx.createGain();
    master.gain.value = 0.17;
    master.connect(limiter);
    limiter.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(ctx) || ctx.destination);
    // Canonical Bass Pan + EQ; these are not a second DSP or the active master bus.
    route = __XenPan.route(ctx, "bass", master);
    return ctx;
  };
  async function play(params, hz = 82.406889) {
    if (disposed) return;
    const token = ++revision;
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    lastRequested = null;
    try {
      const context = ensure();
      if (context.state === "suspended") await context.resume();
      if (disposed || token !== revision || context.state !== "running") return;
      if (active) fade(active);
      active = null;
      const gate = context.createGain();
      gate.gain.value = 0;
      gate.connect(route);
      const now = context.currentTime;
      gate.gain.setValueAtTime(0, now);
      gate.gain.linearRampToValueAtTime(1, now + 0.012);
      const owner = OPe({
        audioCtx: context,
        nexusParamsRef: { current: { ...params } },
        bassDestination: gate,
        bassVoiceAudition: true,
        applyLiveAttack: false
      });
      const note = owner.playBassNote(
        now + 0.025,
        Math.min(220, Math.max(40, Number(hz) || 82.406889)),
        0.3,
        0.64,
        0.72,
        { ghost: false }
      );
      if (!note) {
        gate.disconnect();
        status("error", "Preview note could not be started.");
        return;
      }
      active = { gate, note };
      lastStart = Date.now();
      status("playing", "Audition · current sound (including Bass EQ). No save required.");
    } catch (error) {
      status("error", "Audition unavailable: " + (error?.message || String(error)));
    }
  }
  function request(params, hz) {
    if (disposed || !ctx || ctx.state !== "running") return;
    lastRequested = { params: { ...params }, hz };
    if (pendingTimer !== null) return;
    const elapsed = Date.now() - lastStart;
    const delay = elapsed >= 180 ? 0 : Math.max(16, 180 - elapsed);
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      const next = lastRequested;
      lastRequested = null;
      if (next) void play(next.params, next.hz);
    }, delay);
  }
  function stop() {
    revision++;
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    lastRequested = null;
    fade(active);
    active = null;
    status("idle", "Preview stopped. No Voice or Pattern was saved.");
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    revision++;
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    lastRequested = null;
    for (const [timer, gate] of retireTimers) {
      clearTimeout(timer);
      try {
        gate.disconnect();
      } catch {}
    }
    retireTimers.clear();
    try {
      active?.gate.disconnect();
    } catch {}
    if (ctx) {
      try {
        ctx.close();
      } catch {}
    }
    ctx = master = route = active = null;
  }
  return { play, request, stop, dispose, ready: () => !!ctx && ctx.state === "running" };
}
/* BVE-01: this is the existing Bass Workshop sound panel, not a second instrument UI. */
function __f48BassSound({ params, update }) {
  const [expanded, setExpanded] = P.useState(false),
    [newName, setNewName] = P.useState(""),
    [notice, setNotice] = P.useState(""),
    [libraryRevision, refreshLibrary] = P.useReducer((v) => v + 1, 0),
    [auditionHz, setAuditionHz] = P.useState(82),
    [previewError, setPreviewError] = P.useState("");
  const auditionRef = P.useRef(null);
  if (!auditionRef.current)
    auditionRef.current = __xenBassAuditionCreate((state, message) => {
      setPreviewError(state === "error" ? message : "");
    });
  P.useEffect(() => () => auditionRef.current?.dispose(), []);
  // The preview is explicitly click-only. Editing a Voice never plays or saves it.
  const applyVoice = (patch) => update(patch);
  const previewVoice = () => {
    void auditionRef.current.play(params, auditionHz);
  };
  P.useEffect(() => {
    const refresh = () => refreshLibrary();
    window.addEventListener(__xenBassUserVoicesChanged, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(__xenBassUserVoicesChanged, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const library = __xenBassUserVoicesLoad(),
    recipe = __xenBassVoiceResolve(params),
    selectedSaved = library.find((v) => v.id === params.bassVoiceUserId) || null,
    clean = __xenBassVoiceRecipeClean(params.bassVoiceRecipe),
    isSavedExact =
      !!selectedSaved && !!clean && JSON.stringify(clean) === JSON.stringify(selectedSaved.recipe),
    selection =
      params.bassVoice === "custom"
        ? isSavedExact
          ? "user:" + selectedSaved.id
          : "custom"
        : (params.bassVoice ?? "classic"),
    changeVoice = (value) => {
      setNotice("");
      if (value.startsWith("user:")) {
        const saved = library.find((v) => "user:" + v.id === value);
        if (!saved) {
          setNotice("Saved Voice is no longer available.");
          return;
        }
        applyVoice({
          bassVoice: "custom",
          bassVoiceRecipe: { ...saved.recipe },
          bassVoiceUserId: saved.id,
          bassVoiceUserName: saved.name
        });
      } else if (value !== "custom" && Object.hasOwn(__f48BassVoices, value)) {
        applyVoice({
          bassVoice: value,
          bassVoiceRecipe: null,
          bassVoiceUserId: "",
          bassVoiceUserName: ""
        });
      }
    },
    edit = (key, value) => {
      const next = { ...recipe, [key]: value };
      // Disabling the legacy Grit-dependent main oscillator is required when manually choosing a wave.
      if (key === "wave" && next.classicMode) next.classicMode = false;
      const valid = __xenBassVoiceRecipeClean(next);
      if (valid) {
        applyVoice({
          bassVoice: "custom",
          bassVoiceRecipe: valid,
          bassVoiceUserId: params.bassVoiceUserId || "",
          bassVoiceUserName: params.bassVoiceUserName || ""
        });
        setNotice("Working copy · Save Voice As or Update Voice to store the recipe.");
      }
    },
    saveAs = () => {
      try {
        const saved = __xenBassUserVoiceSaveAs(newName, recipe);
        applyVoice({
          bassVoice: "custom",
          bassVoiceRecipe: { ...saved.recipe },
          bassVoiceUserId: saved.id,
          bassVoiceUserName: saved.name
        });
        setNewName("");
        setNotice(
          "Saved new Voice: " + saved.name + " · Bass Pattern still needs Save As / Update."
        );
      } catch (error) {
        setNotice(error.message);
      }
    },
    updateSaved = () => {
      try {
        const saved = __xenBassUserVoiceUpdate(params.bassVoiceUserId, recipe);
        applyVoice({
          bassVoice: "custom",
          bassVoiceRecipe: { ...saved.recipe },
          bassVoiceUserId: saved.id,
          bassVoiceUserName: saved.name
        });
        setNotice(
          "Updated saved Voice: " +
            saved.name +
            " · Existing Bass Pattern snapshots were not overwritten."
        );
      } catch (error) {
        setNotice(error.message);
      }
    },
    deleteSaved = () => {
      if (
        !selectedSaved ||
        !window.confirm(
          'Delete saved Voice "' +
            selectedSaved.name +
            '"? Existing Bass Pattern and Session snapshots keep their sound.'
        )
      )
        return;
      try {
        __xenBassUserVoiceRemove(selectedSaved.id);
        applyVoice({
          bassVoice: "custom",
          bassVoiceRecipe: { ...recipe },
          bassVoiceUserId: "",
          bassVoiceUserName: ""
        });
        setNotice("Saved Voice deleted. Current sound remains as an unsaved working copy.");
      } catch (error) {
        setNotice(error.message);
      }
    },
    range = (label, key, min, max, step = 0.01) =>
      u.jsx(
        __f48Range,
        { label, value: recipe[key], min, max, step, onChange: (v) => edit(key, v) },
        key
      ),
    waveOptions = [
      u.jsx("option", { value: "", children: "Off" }, "off"),
      ...__xenBassVoiceWaves.map((w) => u.jsx("option", { value: w, children: w }, w))
    ];
  return u.jsxs("section", {
    className: "xen-bass-sound",
    "data-xen-bass-voice-section": true,
    children: [
      u.jsx("div", { className: "xen-rhythm-title", children: "Bass Voice & Envelope" }),
      u.jsxs("label", {
        className: "xen-rhythm-control",
        children: [
          u.jsx("span", { children: "Voice" }),
          u.jsx("select", {
            "aria-label": "Bass Voice",
            value: selection,
            onChange: (e) => changeVoice(e.target.value),
            children: [
              ...Object.entries(__f48BassVoices).map(([id, voice]) =>
                u.jsx("option", { value: id, children: voice.label }, id)
              ),
              ...library.map((v) =>
                u.jsx("option", { value: "user:" + v.id, children: "★ " + v.name }, v.id)
              ),
              ...(params.bassVoice === "custom" && !isSavedExact
                ? [
                    u.jsx(
                      "option",
                      { value: "custom", children: "✎ Unsaved Custom / working copy" },
                      "custom"
                    )
                  ]
                : [])
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className: "xen-bva-inline",
        "data-xen-bass-audition": true,
        children: [
          u.jsxs("label", {
            className: "xen-bva-hz",
            children: [
              "Hz",
              u.jsx("input", {
                type: "range",
                min: 40,
                max: 220,
                step: 1,
                value: auditionHz,
                "aria-label": "Hz",
                onChange: (e) => setAuditionHz(Number(e.target.value))
              })
            ]
          }),
          u.jsx("button", {
            type: "button",
            "data-xen-audition-play": true,
            onClick: previewVoice,
            children: "▶ Preview"
          }),
          previewError
            ? u.jsx("small", { className: "xen-bva-error", role: "alert", children: previewError })
            : null
        ]
      }),
      u.jsxs("div", {
        className: "xen-bve-toolbar",
        children: [
          u.jsx("button", {
            type: "button",
            "aria-expanded": expanded,
            "aria-controls": "xen-bve-editor",
            "data-xen-bass-edit-toggle": true,
            onClick: () => setExpanded((v) => !v),
            children: expanded ? "▾ Hide Voice Editor" : "▸ Edit Voice"
          }),
          u.jsx("span", {
            className: "xen-bve-caption",
            children:
              params.bassVoice === "custom"
                ? isSavedExact
                  ? "Saved · " + selectedSaved.name
                  : params.bassVoiceUserName
                    ? "Edited copy · " + params.bassVoiceUserName
                    : "Unsaved Custom"
                : "Factory · read-only"
          })
        ]
      }),
      expanded &&
        u.jsxs("div", {
          id: "xen-bve-editor",
          className: "xen-bve-editor",
          "data-xen-bass-voice-editor": true,
          children: [
            u.jsx("div", {
              className: "xen-bve-hint",
              children:
                "Factory recipes remain unchanged. Editing makes a working copy. Your existing Tone, Grit, Envelope and EQ stay separate."
            }),
            u.jsxs("label", {
              className: "xen-rhythm-control",
              children: [
                u.jsx("span", { children: "Primary Wave" }),
                u.jsx("select", {
                  "aria-label": "Primary Wave",
                  value: recipe.wave,
                  onChange: (e) => edit("wave", e.target.value),
                  children: __xenBassVoiceWaves.map((w) =>
                    u.jsx("option", { value: w, children: w }, w)
                  )
                })
              ]
            }),
            u.jsxs("label", {
              className: "xen-rhythm-control",
              children: [
                u.jsx("span", { children: "Secondary Wave" }),
                u.jsx("select", {
                  "aria-label": "Secondary Wave",
                  value: recipe.second || "",
                  onChange: (e) => edit("second", e.target.value || null),
                  children: waveOptions
                })
              ]
            }),
            u.jsxs("label", {
              className: "xen-rhythm-control" + (!recipe.second ? " xen-bve-muted" : ""),
              children: [
                u.jsxs("span", {
                  children: ["Secondary Frequency Ratio ", recipe.detune.toFixed(3)]
                }),
                u.jsx(__XenRange, {
                  type: "range",
                  "aria-label": "Secondary Frequency Ratio",
                  min: 0.25,
                  max: 4,
                  step: 0.001,
                  value: recipe.detune,
                  disabled: !recipe.second,
                  onChange: (e) => edit("detune", Number(e.target.value))
                })
              ]
            }),
            u.jsx("small", {
              children:
                "Second oscillator ratio: 1.000 = unison, 1.500 = fifth, 2.000 = octave. The stored code field is detune."
            }),
            range("Sub Layer", "sub", 0, 1.5),
            range("Filter Color", "color", 0.2, 2.5),
            range("Voice Gain", "gain", 0.05, 1.25),
            u.jsxs("label", {
              className: "xen-bve-classic",
              children: [
                u.jsx("input", {
                  type: "checkbox",
                  "aria-label": "Classic Grit Excitation",
                  checked: recipe.classicMode,
                  onChange: (e) => edit("classicMode", e.target.checked)
                }),
                u.jsx("span", {
                  children: "Classic Grit Excitation (legacy oscillator & glide behavior)"
                })
              ]
            }),
            /* BASS-V2-01 / BASS-DAW-01: modern shaping. Every control starts at the value that equals the classic behaviour. */
            u.jsxs("div", {
              className: "xen-bve-modern",
              "data-xen-bass-v2": true,
              children: [
                u.jsx("div", {
                  className: "xen-rhythm-title",
                  children: "Modern shaping & FM / ADSR"
                }),
                u.jsxs("label", {
                  className: "xen-rhythm-control",
                  children: [
                    u.jsx("span", { children: "Filter Mode" }),
                    u.jsx("select", {
                      "aria-label": "Filter Mode",
                      value: recipe.ftype || "lowpass",
                      onChange: (e) => edit("ftype", e.target.value),
                      children: [
                        u.jsx("option", { value: "lowpass", children: "Lowpass" }, "lowpass"),
                        u.jsx("option", { value: "bandpass", children: "Bandpass" }, "bandpass"),
                        u.jsx("option", { value: "notch", children: "Notch" }, "notch")
                      ]
                    })
                  ]
                }),
                u.jsxs("label", {
                  className: "xen-rhythm-control",
                  children: [
                    u.jsx("span", { children: "Filter Slope" }),
                    u.jsx("select", {
                      "aria-label": "Filter Slope",
                      value: String(recipe.poles === 4 ? 4 : 2),
                      onChange: (e) => edit("poles", Number(e.target.value)),
                      children: [
                        u.jsx("option", { value: "2", children: "12 dB / octave" }, "2"),
                        u.jsx("option", { value: "4", children: "24 dB / octave" }, "4")
                      ]
                    })
                  ]
                }),
                u.jsxs("label", {
                  className: "xen-rhythm-control",
                  children: [
                    u.jsx("span", { children: "Sub Wave" }),
                    u.jsx("select", {
                      "aria-label": "Sub Wave",
                      value: recipe.subWave || "sine",
                      onChange: (e) => edit("subWave", e.target.value),
                      children: __xenBassVoiceWaves.map((w) =>
                        u.jsx("option", { value: w, children: w }, w)
                      )
                    })
                  ]
                }),
                ...[
                  ["Attack (s)", "att", 0, 0.08, 0.001, 0],
                  ["Amp Sustain", "sus", 0.05, 1, 0.01, 1],
                  ["Amp Release (s)", "rel", 0.005, 0.5, 0.005, 0.035],
                  ["FM Depth (Osc B → A)", "fm", 0, 1, 0.01, 0],
                  ["Filter Keytrack", "ftrack", 0, 1, 0.02, 1],
                  ["Filter Env Depth", "fenv", 0, 2.5, 0.01, 1],
                  ["Filter Decay (share of note)", "fdec", 0.04, 1.2, 0.01, 0.58],
                  ["Extra Resonance", "res", 0, 1, 0.01, 0],
                  ["Pitch Drop (start ratio)", "pdrop", 1, 4, 0.01, 1],
                  ["Pitch Drop Time (s)", "pdec", 0.005, 0.25, 0.001, 0.04],
                  ["Unison Voices", "uni", 1, 3, 1, 1],
                  ["Unison Spread", "spread", 0, 0.02, 0.0005, 0],
                  ["Drive", "drive", 0, 1, 0.01, 0],
                  ["Glide Time (s)", "glide", 0, 0.3, 0.005, 0.08]
                ].map(([label, key, min, max, step, def]) =>
                  u.jsx(
                    __f48Range,
                    {
                      label,
                      value: recipe[key] ?? def,
                      min,
                      max,
                      step,
                      digits: step < 0.01 ? 3 : step >= 1 ? 0 : 2,
                      onChange: (v) => edit(key, v)
                    },
                    key
                  )
                )
              ]
            }),
            u.jsxs("div", {
              className: "xen-bve-save",
              children: [
                u.jsx("input", {
                  type: "text",
                  value: newName,
                  maxLength: 60,
                  placeholder: "Name for a new Voice",
                  "aria-label": "New Voice Name",
                  onChange: (e) => setNewName(e.target.value)
                }),
                u.jsx("button", { type: "button", onClick: saveAs, children: "Save Voice As" }),
                u.jsx("button", {
                  type: "button",
                  disabled: !selectedSaved || isSavedExact,
                  onClick: updateSaved,
                  children: "Update Voice"
                }),
                u.jsx("button", {
                  type: "button",
                  disabled: !selectedSaved,
                  onClick: deleteSaved,
                  children: "Delete Voice"
                })
              ]
            }),
            u.jsx("small", {
              className: "xen-bve-saved-help",
              children:
                "Saving a Voice stores its recipe in your user library. To store the sound with this Bass Pattern, also choose Bass Pattern Save As / Update. Session Save carries the active recipe snapshot."
            }),
            u.jsx("div", { "aria-live": "polite", className: "xen-bve-notice", children: notice })
          ]
        }),
      ...[
        ["Filter Resonance", "bassResonance", 0, 1],
        ["Filter Envelope", "bassEnvelope", 0, 2],
        ["Bass Decay", "bassDecay", 0.25, 2],
        ["Sub Weight", "bassSub", 0, 1.5]
      ].map(([label, key, min, max]) =>
        u.jsx(
          __f48Range,
          {
            label,
            value: params[key] ?? __f48RackDefaults[key],
            min,
            max,
            onChange: (value) => applyVoice({ [key]: value })
          },
          key
        )
      ),
      typeof __XenBassDuck !== "undefined" && u.jsx(__xenBassDuckPanel, {}),
      u.jsx("button", {
        type: "button",
        onClick: () => {
          applyVoice({
            bassVoice: "classic",
            bassVoiceRecipe: null,
            bassVoiceUserId: "",
            bassVoiceUserName: "",
            bassResonance: 0,
            bassEnvelope: 1,
            bassDecay: 1,
            bassSub: 1
          });
          setNotice("Reset to factory Classic Forge.");
        },
        children: "Reset Bass Voice"
      })
    ]
  });
}
function __xenBassDuckPanel() {
  const duck = P.useSyncExternalStore(
    __XenBassDuck.subscribe,
    __XenBassDuck.snapshot,
    __XenBassDuck.snapshot
  );
  const labelRef = P.useRef(null),
    barRef = P.useRef(null);
  P.useEffect(() => {
    const on = duck.depth > 1e-4;
    if (!on) {
      if (labelRef.current) labelRef.current.textContent = "Off";
      if (barRef.current) barRef.current.style.transform = "scaleX(0)";
      return;
    }
    let raf = 0,
      lastPct = -1;
    const tick = () => {
      if (typeof document === "undefined" || !document.hidden) {
        const pct = Math.round(__XenBassDuck.reduction() * 100);
        if (pct !== lastPct) {
          lastPct = pct;
          if (labelRef.current) labelRef.current.textContent = `-${pct}%`;
          if (barRef.current) barRef.current.style.transform = `scaleX(${(pct * 0.01).toFixed(3)})`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [duck.depth]);
  return u.jsxs("div", {
    className: "xen-bass-duck",
    "data-xen-bass-duck": true,
    children: [
      u.jsxs("div", {
        className: "xen-bass-duck-head",
        children: [
          u.jsx("span", { className: "xen-rhythm-title", children: "Kick Sidechain Duck" }),
          u.jsx("span", {
            ref: labelRef,
            className: "xen-bass-duck-gr",
            children: duck.depth > 0.001 ? "-0%" : "Off"
          })
        ]
      }),
      u.jsx("div", {
        className: "xen-bass-duck-meter",
        "aria-hidden": "true",
        children: u.jsx("div", {
          ref: barRef,
          className: "xen-bass-duck-meter-bar",
          style: {
            width: "100%",
            transformOrigin: "left center",
            transform: "scaleX(0)",
            willChange: "transform"
          }
        })
      }),
      u.jsx(__f48Range, {
        label: "Duck Depth",
        value: duck.depth,
        min: 0,
        max: 0.95,
        step: 0.01,
        onChange: (v) => __XenBassDuck.set({ depth: v })
      }),
      u.jsx(__f48Range, {
        label: "Duck Release (s)",
        value: duck.release,
        min: 0.03,
        max: 0.45,
        step: 0.01,
        onChange: (v) => __XenBassDuck.set({ release: v })
      })
    ]
  });
}
function __f48TransformBeat(grid, kind) {
  const next = im(grid),
    steps = next.stepCount,
    seg = next.segmentsPerBar || 16;
  if (kind === "double") {
    const curBars = Math.max(1, next.bars || 1),
      maxBars = typeof __xenMaxPatternBars === "number" ? __xenMaxPatternBars : 8;
    if (curBars >= maxBars) return next;
    const newBars = Math.min(maxBars, curBars * 2),
      newSteps = newBars * seg;
    next.bars = newBars;
    next.stepCount = newSteps;
    for (const lane of next.laneOrder || zT) {
      const src = next.laneSteps[lane] || [];
      next.laneSteps[lane] = Array.from({ length: newSteps }, (_, i) => src[i % steps] || 0);
    }
    const nextProgs = {};
    if (next.stepPrograms)
      for (const lane of Object.keys(next.stepPrograms)) {
        const src = next.stepPrograms[lane] || {},
          out = {};
        for (let rep = 0; rep * steps < newSteps; rep++) {
          for (const [idx, prog] of Object.entries(src)) {
            const t = rep * steps + Number(idx);
            if (t < newSteps && (next.laneSteps[lane]?.[t] || 0) > 0)
              out[t] = {
                ...prog,
                stepIndex: t,
                layers: (prog.layers || []).map((l) => ({ ...l }))
              };
          }
        }
        if (Object.keys(out).length) nextProgs[lane] = out;
      }
    next.stepPrograms = nextProgs;
    next.useCustom = true;
    return next;
  }
  if (kind === "humanize") {
    next.stepPrograms = next.stepPrograms || {};
    for (const lane of next.laneOrder || zT) {
      const src = next.laneSteps[lane] || [],
        progs = { ...(next.stepPrograms[lane] || {}) };
      const isKick = lane === "kick",
        isHat = lane === "hatClosed" || lane === "hatOpen";
      for (let i = 0; i < steps; i++) {
        const v = src[i] || 0;
        if (v <= 0) continue;
        const isDownbeat = i % seg === 0;
        const velJitter =
          isDownbeat && isKick ? 1 : 1 + (Math.random() * 2 - 1) * (isHat ? 0.16 : 0.11);
        const nv = Math.max(0.18, Math.min(1.2, Math.round(v * velJitter * 100) / 100));
        src[i] = nv;
        const p = WH(progs[i], lane, i, nv);
        const maxShift = isDownbeat && isKick ? 0.012 : isHat ? 0.065 : 0.045;
        p.value = nv;
        p.microOffsetRatio = Math.max(
          -0.45,
          Math.min(
            0.45,
            Math.round((p.microOffsetRatio + (Math.random() * 2 - 1) * maxShift) * 100) / 100
          )
        );
        progs[i] = p;
      }
      next.laneSteps[lane] = src;
      next.stepPrograms[lane] = progs;
    }
    next.useCustom = true;
    return next;
  }
  if (kind === "ghost") {
    const sn = next.laneSteps.snare || Array(steps).fill(0),
      kk = next.laneSteps.kick || [];
    const ghosts = [
      Math.round((seg * 3) / 16),
      Math.round((seg * 7) / 16),
      Math.round((seg * 9) / 16),
      Math.round((seg * 15) / 16)
    ];
    next.stepPrograms = next.stepPrograms || {};
    const snProgs = { ...(next.stepPrograms.snare || {}) };
    for (let bar = 0; bar < Math.max(1, next.bars || 1); bar++) {
      for (const g of ghosts) {
        const i = bar * seg + Math.max(0, Math.min(seg - 1, g));
        if (i < steps && !(sn[i] > 0) && !(kk[i] > 0)) {
          const v = Math.round((0.26 + Math.random() * 0.1) * 100) / 100;
          sn[i] = v;
          const p = WH(snProgs[i], "snare", i, v);
          p.value = v;
          p.decayLock = 0.65;
          p.toneLock = 0.72;
          snProgs[i] = p;
        }
      }
    }
    next.laneSteps.snare = sn;
    next.stepPrograms.snare = snProgs;
    next.useCustom = true;
    return next;
  }
  for (const lane of next.laneOrder || zT) {
    const source = next.laneSteps[lane] || [];
    next.laneSteps[lane] = Array.from({ length: steps }, (_, i) => {
      if (kind === "right" || kind === "left")
        return source[(i + (kind === "right" ? -1 : 1) + steps) % steps] || 0;
      if (kind === "sparse") return i % 2 === 0 ? source[i] || 0 : 0;
      if (kind === "pulse" && (lane === "hatClosed" || lane === "hatOpen"))
        return lane === "hatClosed" && i % 2 === 0 ? 0.65 : 0;
      if (kind === "backbeat" && (lane === "snare" || lane === "clap"))
        return lane === "snare" && i % seg === Math.floor(seg / 2) ? 0.85 : 0;
      return source[i] || 0;
    });
  }
  // Step programs belong to their original cells and must move with rotated hits.
  if (next.stepPrograms)
    for (const lane of Object.keys(next.stepPrograms)) {
      const source = next.stepPrograms[lane],
        programs = {};
      for (const [index, program] of Object.entries(source)) {
        const target = ["left", "right"].includes(kind)
          ? (Number(index) + (kind === "right" ? 1 : -1) + steps) % steps
          : Number(index);
        if ((next.laneSteps[lane]?.[target] || 0) > 0)
          programs[target] = { ...program, stepIndex: target };
      }
      next.stepPrograms[lane] = programs;
    }
  next.useCustom = true;
  return next;
}
/* DRUM-GLOBAL-EQ-ENTRY-01: reveal the already routed __XenEQ drum owner.
 * The same source key, A/B curve editor, pattern store and LoopRec signal chain
 * are used as in the main room. No second global EQ instance is created. */
function __f48DrumGlobalEQ() {
  const [open, setOpen] = P.useState(false),
    [expanded, setExpanded] = P.useState(true),
    [geometry, setGeometry] = P.useState(null),
    ref = P.useRef(null);
  const sourceKey = __XenEQ.keyFor("drum");
  P.useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(expanded ? 720 : 380, Math.max(250, window.innerWidth - 24)),
        height = Math.min(expanded ? 700 : 520, Math.max(180, window.innerHeight - 24));
      const left = Math.max(12, Math.min(window.innerWidth - width - 12, r.right - width));
      const top = Math.max(12, Math.min(window.innerHeight - height - 12, r.top));
      const next = {
        left,
        top,
        width,
        maxHeight: height,
        zIndex: 155,
        "--xen-eq-canvas-height": Math.max(65, Math.min(210, (height - 330) / 2)) + "px"
      };
      setGeometry((old) =>
        old && Object.keys(next).every((key) => old[key] === next[key]) ? old : next
      );
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, expanded]);
  return u.jsxs(u.Fragment, {
    children: [
      u.jsx("button", {
        ref,
        type: "button",
        className: "xen-rhythm-control xen-drum-global-eq-trigger",
        /* occupy the real sixth grid cell without increasing either grid-row height */
        style: {
          height: 26,
          minHeight: 0,
          width: "max-content",
          maxWidth: "100%",
          boxSizing: "border-box",
          padding: "3px 12px",
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          alignSelf: "start",
          justifySelf: "center",
          whiteSpace: "nowrap",
          margin: "0 0 8px",
          border: "1px solid #655071",
          borderRadius: 4,
          background: "#25192d",
          color: "#e3d5e9",
          textAlign: "center",
          fontSize: 11,
          lineHeight: "16px",
          cursor: "pointer"
        },
        "aria-label": "Drum Global EQ",
        "aria-expanded": open,
        title: "Global drum EQ with A/B morphing",
        onClick: () => setOpen((v) => !v),
        children: "Drum EQ · A/B"
      }),
      u.jsx(__XenEqFlyout, {
        open: open && !!geometry,
        sourceKey,
        owner: "Drums",
        onClose: () => setOpen(false),
        expanded,
        setExpanded,
        style: geometry,
        extraProps: { "data-drum-global-eq-flyout": true }
      })
    ]
  });
}
function __xenDrumEchoStepper({ label, value, min, max, onChange, title }) {
  const [draft, setDraft] = P.useState(null),
    field = P.useRef(null),
    latest = P.useRef(null);
  const set = (n) => {
    if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, Math.round(n))));
  };
  const commit = () => {
    if (draft !== null) {
      if (draft.trim() !== "") set(Number(draft));
      setDraft(null);
    }
  };
  latest.current = { commit, cancel: () => setDraft(null) };
  // The instrument's keyboard guard stops key events at window level before they reach
  // inputs, so Enter/Escape are read there too, but only while this field has focus.
  P.useEffect(() => {
    const onKey = (event) => {
      if (event.target !== field.current) return;
      if (event.key === "Enter") {
        event.preventDefault();
        latest.current.commit();
        field.current.blur();
      } else if (event.key === "Escape") {
        latest.current.cancel();
        field.current.blur();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return u.jsxs("span", {
    className: "xen-echo-stepper",
    title,
    children: [
      u.jsx("em", { children: label }),
      u.jsx("button", {
        type: "button",
        "aria-label": label + " minus",
        disabled: value <= min,
        onClick: () => set(value - 1),
        children: "−"
      }),
      u.jsx("input", {
        ref: field,
        type: "number",
        "aria-label": label,
        min,
        max,
        step: 1,
        value: draft ?? value,
        onChange: (event) => setDraft(event.target.value),
        onBlur: commit,
        onKeyDown: (event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setDraft(null);
            event.currentTarget.blur();
          }
        },
        onFocus: (event) => event.target.select()
      }),
      u.jsx("button", {
        type: "button",
        "aria-label": label + " plus",
        disabled: value >= max,
        onClick: () => set(value + 1),
        children: "+"
      })
    ]
  });
}
const __xenDrumEchoChips = [
  [
    "Straight",
    [
      [1, 32],
      [1, 16],
      [1, 8],
      [1, 4],
      [1, 2]
    ]
  ],
  [
    "Dotted",
    [
      [3, 32],
      [3, 16],
      [3, 8],
      [3, 4]
    ]
  ],
  [
    "Triplet",
    [
      [1, 24],
      [1, 12],
      [1, 6],
      [1, 3]
    ]
  ],
  [
    "Quintuplet",
    [
      [1, 20],
      [1, 10],
      [1, 5],
      [3, 20],
      [2, 5]
    ]
  ],
  [
    "Septuplet",
    [
      [1, 28],
      [1, 14],
      [1, 7],
      [3, 14],
      [2, 7]
    ]
  ],
  [
    "Odd",
    [
      [5, 16],
      [7, 16],
      [9, 16],
      [11, 16],
      [5, 8],
      [7, 8]
    ]
  ],
  [
    "Over the bar",
    [
      [1, 1],
      [5, 4],
      [3, 2],
      [7, 4],
      [9, 8],
      [11, 8]
    ]
  ]
];
const __xenDrumEchoPolyChips = [
  [1, 1],
  [2, 1],
  [3, 2],
  [4, 3],
  [5, 4],
  [5, 3],
  [6, 5],
  [7, 4],
  [7, 5],
  [7, 6],
  [8, 5],
  [9, 8],
  [11, 8],
  [13, 8]
];
/* A slider that plays the audio directly while it moves and commits to app state
 * (React tree, session, storage) only when the hand rests or lets go. */
function __xenDrumEchoLiveRange({ label, aria, value, min, max, step = 0.01, patchFor, update }) {
  const [local, setLocal] = P.useState(null),
    timer = P.useRef(null),
    last = P.useRef(null),
    live = P.useRef({ patchFor, update });
  live.current = { patchFor, update };
  const commit = P.useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    const v = last.current;
    if (v === null) return;
    last.current = null;
    const patch = live.current.patchFor(v);
    __xenDrumEchoReleaseOverlay(Object.keys(patch));
    live.current.update(patch);
    setLocal(null);
  }, []);
  P.useEffect(() => () => commit(), [commit]);
  const shown = local ?? value;
  return u.jsxs("label", {
    className: "xen-rhythm-control",
    children: [
      u.jsx("span", { children: label(shown) }),
      u.jsx("input", {
        "aria-label": aria,
        type: "range",
        min,
        max,
        step,
        value: shown,
        onChange: (event) => {
          const v = Number(event.target.value);
          setLocal(v);
          last.current = v;
          __xenDrumEchoPreview(patchFor(v));
          clearTimeout(timer.current);
          timer.current = setTimeout(commit, 450);
        },
        onPointerUp: commit,
        onKeyUp: commit,
        onBlur: commit
      })
    ]
  });
}
function __xenDrumEchoMarkerStrip({ grid, k, onPick }) {
  const t = Math.max(1, Math.min(grid.seg, k > grid.seg ? k - grid.seg : k));
  return u.jsx("div", {
    className: "xen-echo-strip",
    role: "group",
    "aria-label": "Segment boundaries of the active drum beat",
    children: Array.from({ length: grid.seg }, (_, i) => {
      const w = Math.max(0.002, grid.cuts[i + 1] - grid.cuts[i]),
        even = Math.abs(grid.cuts[i + 1] - (i + 1) / grid.seg) < 1e-4;
      return u.jsx(
        "button",
        {
          type: "button",
          className:
            "xen-echo-seg" +
            (i + 1 <= t ? " is-in" : "") +
            (i + 1 === t ? " is-target" : "") +
            (even ? "" : " is-shifted"),
          style: { flexGrow: w * 1000 },
          title:
            "Boundary " +
            (i + 1) +
            " at " +
            Math.round(grid.cuts[i + 1] * 10000) / 10000 +
            " of the bar" +
            (even ? "" : " (shifted marker)"),
          "aria-label": "Echo to boundary " + (i + 1),
          onClick: () => onPick(i + 1)
        },
        i
      );
    })
  });
}
/* N in M (from DUB02): N even repeats across M beats. A main-room bar has 4 beats,
 * so one repeat lasts M/N beats = M/(4N) bar; it is written into Bar ratio n/d. */
function __xenDrumEchoNinM({ onSet }) {
  const [n, setN] = P.useState(5),
    [m, setM] = P.useState(4);
  const g = __xenDrumEchoGcd(m, 4 * n);
  return u.jsxs("div", {
    className: "xen-rack-actions xen-echo-ratio",
    children: [
      u.jsx("span", { children: "N in M" }),
      u.jsx(__xenDrumEchoStepper, {
        label: "N",
        value: n,
        min: 1,
        max: 32,
        title: "Repeats",
        onChange: setN
      }),
      u.jsx("b", { className: "xen-echo-slash", children: "in" }),
      u.jsx(__xenDrumEchoStepper, {
        label: "M",
        value: m,
        min: 1,
        max: 32,
        title: "Beats",
        onChange: setM
      }),
      u.jsx("button", {
        type: "button",
        title: "Set the echo to " + n + " even repeats across " + m + " beats",
        onClick: () => onSet(m / g, (4 * n) / g),
        children: "Set → " + m / g + "/" + (4 * n) / g + " bar"
      }),
      u.jsx("i", {
        className: "xen-echo-readout",
        children:
          n +
          " repeats across " +
          m +
          " beats = " +
          Math.round((m / n) * 1000) / 1000 +
          " beats each"
      })
    ]
  });
}
function __xenDrumEchoPanel({ params, update }) {
  const [, refresh] = P.useReducer((x) => x + 1, 0),
    [held, setHeld] = P.useState(null);
  const [open, setOpen] = P.useState(false),
    [matrixOpen, setMatrixOpen] = P.useState(false);
  const lastSendRef = P.useRef(0.38);
  P.useEffect(() => {
    __xenDrumEchoWatchGrid();
    window.addEventListener("xensonar:drum-echo-tempo", refresh);
    const off =
      typeof __mlSharedDrumMachine !== "undefined"
        ? __mlSharedDrumMachine.subscribeEdits?.(() => refresh())
        : null;
    return () => {
      window.removeEventListener("xensonar:drum-echo-tempo", refresh);
      off?.();
      __xenDrumEchoThrow(null);
    };
  }, []);
  const D = __f48RackDefaults,
    val = (key) => params[key] ?? D[key];
  const sendVal = val("drumEcho"),
    echoOn = sendVal > 0.001;
  if (echoOn) lastSendRef.current = sendVal;
  const toggleEcho = () => {
    if (echoOn) update({ drumEcho: 0 });
    else update({ drumEcho: Math.max(0.12, Math.min(1, lastSendRef.current || 0.38)) });
  };
  const mode = val("drumEchoMode"),
    num = val("drumEchoNum"),
    den = val("drumEchoDen"),
    polyL = val("drumEchoPolyL"),
    polyR = val("drumEchoPolyR"),
    freeMs = val("drumEchoMs"),
    feel = val("drumEchoFeel");
  const grid = __xenDrumEchoGrid(),
    marker = Math.max(1, Math.min(grid.seg * 2, val("drumEchoMarker")));
  const times = __xenDrumEchoTimes(params),
    ms = (x) => Math.round(x * 1000),
    near = __xenDrumEchoNearest(times.base),
    nearMarker = __xenDrumEchoNearestMarker(times.base);
  const r4 = (x) => Math.round(x * 10000) / 10000,
    g = __xenDrumEchoGcd(num, den),
    reduced = g > 1 ? " (= " + num / g + "/" + den / g + ")" : "";
  const feelMs = ms(times.feel);
  const hold = (m) => ({
    onPointerDown: (event) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setHeld(m);
      __xenDrumEchoThrow(m);
    },
    onPointerUp: () => {
      setHeld(null);
      __xenDrumEchoThrow(null);
    },
    onPointerCancel: () => {
      setHeld(null);
      __xenDrumEchoThrow(null);
    },
    onKeyDown: (event) => {
      if ((event.key === " " || event.key === "Enter") && !event.repeat) {
        event.preventDefault();
        setHeld(m);
        __xenDrumEchoThrow(m);
      }
    },
    onKeyUp: (event) => {
      if (event.key === " " || event.key === "Enter") {
        setHeld(null);
        __xenDrumEchoThrow(null);
      }
    },
    onBlur: () => {
      if (held === m) {
        setHeld(null);
        __xenDrumEchoThrow(null);
      }
    }
  });
  // Free-mode slider is logarithmic: equal travel = equal time ratio, like a pitch fader.
  const msToPos = (x) => Math.round((1000 * Math.log(x / 10)) / Math.log(390)),
    posToMs = (x) => Math.round(10 * Math.pow(390, x / 1000));
  const base = {
    drumEchoPolyL: 1,
    drumEchoPolyR: 1,
    drumEchoCross: 1,
    drumEchoFeel: 0,
    drumEchoWarp: 1
  };
  const presets = [
    [
      "Dub 3/16",
      {
        ...base,
        drumEcho: 0.38,
        drumEchoMode: 0,
        drumEchoNum: 3,
        drumEchoDen: 16,
        drumEchoFeedback: 0.55,
        drumEchoTone: 0.38,
        drumEchoSpread: 0.7
      }
    ],
    [
      "Laid-back 3/16",
      {
        ...base,
        drumEcho: 0.38,
        drumEchoMode: 0,
        drumEchoNum: 3,
        drumEchoDen: 16,
        drumEchoFeel: 0.4,
        drumEchoFeedback: 0.58,
        drumEchoTone: 0.32,
        drumEchoSpread: 0.75
      }
    ],
    [
      "Slap 1/16",
      {
        ...base,
        drumEcho: 0.28,
        drumEchoMode: 0,
        drumEchoNum: 1,
        drumEchoDen: 16,
        drumEchoFeel: -0.3,
        drumEchoFeedback: 0.18,
        drumEchoTone: 0.6,
        drumEchoSpread: 0.2
      }
    ],
    [
      "Tape 1/4",
      {
        ...base,
        drumEcho: 0.32,
        drumEchoMode: 0,
        drumEchoNum: 1,
        drumEchoDen: 4,
        drumEchoFeedback: 0.62,
        drumEchoTone: 0.28,
        drumEchoSpread: 0.5
      }
    ],
    [
      "Marker 3",
      {
        ...base,
        drumEcho: 0.34,
        drumEchoMode: 2,
        drumEchoMarker: 3,
        drumEchoFeedback: 0.5,
        drumEchoTone: 0.4,
        drumEchoSpread: 0.7
      }
    ],
    [
      "Quint 5:4",
      {
        ...base,
        drumEcho: 0.3,
        drumEchoMode: 0,
        drumEchoNum: 1,
        drumEchoDen: 10,
        drumEchoPolyL: 5,
        drumEchoPolyR: 4,
        drumEchoCross: 0.35,
        drumEchoFeedback: 0.5,
        drumEchoTone: 0.45,
        drumEchoSpread: 0.85
      }
    ],
    [
      "Septole 7:6",
      {
        ...base,
        drumEcho: 0.26,
        drumEchoMode: 0,
        drumEchoNum: 2,
        drumEchoDen: 7,
        drumEchoPolyL: 7,
        drumEchoPolyR: 6,
        drumEchoCross: 0.2,
        drumEchoFeedback: 0.58,
        drumEchoTone: 0.3,
        drumEchoSpread: 0.9
      }
    ],
    [
      "Fifth 3:2",
      {
        ...base,
        drumEcho: 0.3,
        drumEchoMode: 0,
        drumEchoNum: 3,
        drumEchoDen: 16,
        drumEchoPolyL: 3,
        drumEchoPolyR: 2,
        drumEchoCross: 0,
        drumEchoFeedback: 0.5,
        drumEchoTone: 0.42,
        drumEchoSpread: 1
      }
    ],
    [
      "Free 333 ms",
      {
        ...base,
        drumEcho: 0.3,
        drumEchoMode: 1,
        drumEchoMs: 333,
        drumEchoFeedback: 0.5,
        drumEchoTone: 0.4,
        drumEchoSpread: 0.7
      }
    ]
  ];
  /* DRUM-ECHO-LANES-01: which drums feed the echo */
  const laneMask = (val("drumEchoLanes") ?? __xenDrumEchoLaneAll) & __xenDrumEchoLaneAll;
  const laneNames = typeof __f52DrumLaneNames !== "undefined" ? __f52DrumLaneNames : {};
  const laneLabel = (l) => laneNames[l] || l;
  const picked = __xenDrumEchoLaneOrder.filter((l) => laneMask & __xenDrumEchoLaneBit(l));
  const laneSummary = picked.length
    ? picked.length <= 3
      ? picked.map(laneLabel).join(", ")
      : picked.length + " drums"
    : "no drum";
  const toggleLane = (l) => update({ drumEchoLanes: laneMask ^ __xenDrumEchoLaneBit(l) });
  const laneBox = (l) =>
    u.jsxs(
      "label",
      {
        className: "xen-echo-lane" + (laneMask & __xenDrumEchoLaneBit(l) ? " is-on" : ""),
        "data-drum-echo-lane": l,
        title: "Send " + laneLabel(l) + " into the echo",
        children: [
          u.jsx("input", {
            type: "checkbox",
            checked: !!(laneMask & __xenDrumEchoLaneBit(l)),
            onChange: () => toggleLane(l)
          }),
          u.jsx("span", { children: laneLabel(l) })
        ]
      },
      l
    );
  const section = (title, hint) =>
    u.jsxs("div", {
      className: "xen-echo-section-title",
      children: [u.jsx("b", { children: title }), hint ? u.jsx("i", { children: hint }) : null]
    });
  const shortSummary =
    mode === 1
      ? `${ms(times.base)} ms`
      : mode === 2
        ? `M${marker}/${grid.seg} · ${ms(times.left)} ms`
        : `${num}/${den} · ${ms(times.left)} ms`;
  return u.jsxs("div", {
    className: "xen-drum-echo" + (echoOn ? " is-on" : ""),
    "data-drum-echo-panel": true,
    "data-echo-on": echoOn ? "true" : "false",
    "aria-label": "Dub Echo",
    children: [
      u.jsxs("div", {
        className: "xen-drum-echo-head",
        children: [
          u.jsxs("button", {
            type: "button",
            "data-drum-echo-toggle": true,
            "aria-pressed": echoOn,
            className: "xen-echo-power" + (echoOn ? " is-on" : ""),
            title: echoOn
              ? "Switch Dub Echo off (remembers current Send level)"
              : "Switch Dub Echo on",
            onClick: toggleEcho,
            children: [
              u.jsx("span", { className: "xen-echo-led", "aria-hidden": "true" }),
              u.jsx("strong", { children: "Dub Echo" }),
              u.jsx("em", { children: echoOn ? "ON" : "OFF" })
            ]
          }),
          u.jsxs("span", {
            className: "xen-echo-summary",
            children: [
              shortSummary,
              polyL !== polyR ? ` · L:R ${polyL}:${polyR}` : "",
              echoOn ? ` · Send ${Math.round(sendVal * 100)}%` : "",
              laneMask !== __xenDrumEchoLaneAll ? ` · ${laneSummary}` : ""
            ]
          }),
          u.jsxs("div", {
            className: "xen-echo-head-actions",
            children: [
              u.jsx("button", {
                type: "button",
                className: "xen-drum-echo-hold" + (held === "throw" ? " is-active" : ""),
                title: "Hold: throw the beat fully into the echo (works even when OFF)",
                ...hold("throw"),
                children: "Throw"
              }),
              u.jsx("button", {
                type: "button",
                className: "xen-drum-echo-hold" + (held === "spin" ? " is-active" : ""),
                title: "Hold: raise feedback, the echo circles and darkens",
                ...hold("spin"),
                children: "Spin"
              }),
              u.jsx("button", {
                type: "button",
                "data-drum-echo-collapse": true,
                "aria-expanded": open,
                className: "xen-echo-collapse-btn" + (open ? " is-open" : ""),
                title: open ? "Collapse Dub Echo controls" : "Expand Dub Echo controls",
                onClick: () => setOpen((v) => !v),
                children: open ? "▾ Less" : "▸ More"
              })
            ]
          })
        ]
      }),
      open
        ? u.jsxs("div", {
            className: "xen-drum-echo-body",
            "data-drum-echo-body": true,
            children: [
              section("Which drums", "ticked drums feed the echo; all ticked = the whole drum bus"),
              u.jsxs("div", {
                className: "xen-echo-lanes",
                "data-drum-echo-lanes": true,
                children: [
                  ...__xenDrumEchoLaneOrder.slice(0, 6).map(laneBox),
                  u.jsx("button", {
                    type: "button",
                    className: "xen-echo-lane-all",
                    disabled: laneMask === __xenDrumEchoLaneAll,
                    onClick: () => update({ drumEchoLanes: __xenDrumEchoLaneAll }),
                    children: "All"
                  }),
                  u.jsx("button", {
                    type: "button",
                    className: "xen-echo-lane-all",
                    disabled: laneMask === 0,
                    onClick: () => update({ drumEchoLanes: 0 }),
                    children: "None"
                  })
                ]
              }),
              u.jsxs("div", {
                className: "xen-echo-lanes is-samples",
                children: [
                  u.jsx("span", { className: "xen-echo-lanes-label", children: "Samples" }),
                  ...__xenDrumEchoLaneOrder.slice(6).map(laneBox)
                ]
              }),
              section("Scenes"),
              u.jsxs("div", {
                className: "xen-rack-actions xen-echo-scenes",
                children: [
                  u.jsx("span", { children: "Echo scenes" }),
                  ...presets.map(([label, patch]) =>
                    u.jsx(
                      "button",
                      { type: "button", onClick: () => update(patch), children: label },
                      label
                    )
                  )
                ]
              }),
              section("Send & sound"),
              u.jsx("div", {
                className: "xen-drum-rack-controls",
                children: [
                  ["Echo Send", "drumEcho", 0, 1],
                  ["Feedback", "drumEchoFeedback", 0, 0.92],
                  ["Tone (dark→bright)", "drumEchoTone", 0, 1],
                  ["Width", "drumEchoSpread", 0, 1],
                  ["Cross-Feed", "drumEchoCross", 0, 1]
                ].map(([label, key, min, max]) =>
                  u.jsx(
                    __xenDrumEchoLiveRange,
                    {
                      aria: label,
                      label: (v) => label + " " + Number(v).toFixed(2),
                      value: val(key),
                      min,
                      max,
                      update,
                      patchFor: (v) => ({ [key]: v })
                    },
                    key
                  )
                )
              }),
              section("Time", "bar ratio, beat marker or free milliseconds"),
              u.jsxs("div", {
                className: "xen-rack-actions",
                role: "radiogroup",
                "aria-label": "Echo clock",
                children: [
                  u.jsx("span", { children: "Clock" }),
                  ...[
                    [
                      0,
                      "Bar ratio n/d",
                      "Echo time as a fraction of the bar, the fixed time unit of the main room"
                    ],
                    [
                      2,
                      "Beat marker",
                      "Echo time snaps to a segment boundary of the active beat and follows its shifted markers"
                    ],
                    [1, "Free ms", "Echo time in milliseconds, off the grid"]
                  ].map(([id, label, title]) =>
                    u.jsx(
                      "button",
                      {
                        type: "button",
                        role: "radio",
                        "aria-checked": mode === id,
                        className: mode === id ? "is-active" : "",
                        title,
                        onClick: () =>
                          update(
                            id === 1
                              ? { drumEchoMode: 1, drumEchoMs: ms(times.left) }
                              : id === 2 && mode !== 2
                                ? { drumEchoMode: 2, drumEchoMarker: nearMarker.k }
                                : { drumEchoMode: id }
                          ),
                        children: label
                      },
                      id
                    )
                  ),
                  u.jsx("i", {
                    className: "xen-echo-readout",
                    children: `@ ${__xenDrumEchoBpm()} BPM${Math.abs(feelMs) >= 1 ? " · " + (feelMs > 0 ? "+" : "") + feelMs + " ms" : ""}`
                  })
                ]
              }),
              mode === 0
                ? u.jsxs("div", {
                    className: "xen-rack-actions xen-echo-ratio",
                    children: [
                      u.jsx("span", { children: "Time" }),
                      u.jsx(__xenDrumEchoStepper, {
                        label: "n",
                        value: num,
                        min: 1,
                        max: 64,
                        title: "Numerator: how many parts of the bar",
                        onChange: (value) => update({ drumEchoNum: value })
                      }),
                      u.jsx("b", { className: "xen-echo-slash", children: "/" }),
                      u.jsx(__xenDrumEchoStepper, {
                        label: "d",
                        value: den,
                        min: 1,
                        max: 128,
                        title:
                          "Denominator: parts per bar (12 = triplet 8ths, 20 = quintuplet 16ths, 28 = septuplet 16ths)",
                        onChange: (value) => update({ drumEchoDen: value })
                      }),
                      u.jsx("i", {
                        className: "xen-echo-readout",
                        children:
                          "of a bar" +
                          reduced +
                          " · " +
                          __xenDrumEchoTupletName(num, den) +
                          " · " +
                          Math.round(times.beats * 1000) / 1000 +
                          " beats" +
                          (times.clamped ? " · capped at 3.9 s" : "")
                      })
                    ]
                  })
                : mode === 2
                  ? u.jsxs(u.Fragment, {
                      children: [
                        u.jsxs("div", {
                          className: "xen-rack-actions xen-echo-ratio",
                          children: [
                            u.jsx("span", { children: "Marker" }),
                            u.jsx(__xenDrumEchoStepper, {
                              label: "k",
                              value: marker,
                              min: 1,
                              max: grid.seg * 2,
                              title:
                                "Segment boundary of the active beat; above " +
                                grid.seg +
                                " reaches into the next bar",
                              onChange: (value) => update({ drumEchoMarker: value })
                            }),
                            u.jsx("i", {
                              className: "xen-echo-readout",
                              children:
                                "of " +
                                grid.seg +
                                " segments" +
                                (marker > grid.seg ? " · next bar" : "") +
                                " · " +
                                r4(times.ratioOfBar) +
                                " bar" +
                                (grid.shifted ? " · follows shifted markers" : "") +
                                (times.clamped ? " · capped at 3.9 s" : "")
                            })
                          ]
                        }),
                        u.jsxs("div", {
                          className: "xen-rack-actions xen-echo-strip-row",
                          children: [
                            u.jsx("span", { children: "Active beat" }),
                            u.jsx(__xenDrumEchoMarkerStrip, {
                              grid,
                              k: marker,
                              onPick: (value) =>
                                update({
                                  drumEchoMarker: marker > grid.seg ? value + grid.seg : value
                                })
                            }),
                            u.jsx("button", {
                              type: "button",
                              className: marker > grid.seg ? "is-active" : "",
                              title: "Reach the same boundary in the next bar",
                              onClick: () =>
                                update({
                                  drumEchoMarker:
                                    marker > grid.seg
                                      ? marker - grid.seg
                                      : Math.min(grid.seg * 2, marker + grid.seg)
                                }),
                              children: "+1 bar"
                            })
                          ]
                        })
                      ]
                    })
                  : u.jsxs("div", {
                      className: "xen-rack-actions xen-echo-free",
                      children: [
                        u.jsx("span", { children: "Time" }),
                        u.jsx(__xenDrumEchoLiveRange, {
                          aria: "Free echo time",
                          min: 0,
                          max: 1000,
                          step: 1,
                          value: msToPos(freeMs),
                          update,
                          patchFor: (v) => ({ drumEchoMs: posToMs(v) }),
                          label: (v) => {
                            const m = posToMs(v),
                              bar = __xenDrumEchoStep() * 16;
                            return (
                              m +
                              " ms · " +
                              r4(m / 1000 / bar) +
                              " bar · " +
                              Math.round((m / 1000 / (bar / 4)) * 1000) / 1000 +
                              " beats"
                            );
                          }
                        }),
                        u.jsx("button", {
                          type: "button",
                          title:
                            "Snap to the nearest bar ratio (denominator up to 32) and follow the tempo again",
                          onClick: () =>
                            update({
                              drumEchoMode: 0,
                              drumEchoNum: near.num,
                              drumEchoDen: near.den
                            }),
                          children: "Snap → " + near.num + "/" + near.den + " bar"
                        }),
                        u.jsx("button", {
                          type: "button",
                          title: "Snap to the nearest boundary of the active beat",
                          onClick: () => update({ drumEchoMode: 2, drumEchoMarker: nearMarker.k }),
                          children: "Snap → marker " + nearMarker.k
                        })
                      ]
                    }),
              u.jsxs("div", {
                className: "xen-echo-matrix-wrap",
                children: [
                  u.jsx("button", {
                    type: "button",
                    "data-drum-echo-matrix-toggle": true,
                    "aria-expanded": matrixOpen,
                    className: "xen-echo-subtoggle" + (matrixOpen ? " is-open" : ""),
                    onClick: () => setMatrixOpen((v) => !v),
                    children:
                      (matrixOpen ? "▾ " : "▸ ") +
                      "Rhythm Matrix, Warp, Feel & L:R Polyrhythm" +
                      (polyL !== polyR ? ` (${polyL}:${polyR})` : "")
                  }),
                  matrixOpen
                    ? u.jsxs("div", {
                        className: "xen-echo-matrix-body",
                        "data-drum-echo-matrix": true,
                        children: [
                          mode === 0
                            ? u.jsxs(u.Fragment, {
                                children: [
                                  ...__xenDrumEchoChips.map(([group, list]) =>
                                    u.jsxs(
                                      "div",
                                      {
                                        className: "xen-rack-actions xen-echo-chips",
                                        children: [
                                          u.jsx("span", { children: group }),
                                          ...list.map(([n, d]) =>
                                            u.jsx(
                                              "button",
                                              {
                                                type: "button",
                                                className: n * den === d * num ? "is-active" : "",
                                                title: __xenDrumEchoTupletName(n, d),
                                                onClick: () =>
                                                  update({
                                                    drumEchoMode: 0,
                                                    drumEchoNum: n,
                                                    drumEchoDen: d
                                                  }),
                                                children: n + "/" + d
                                              },
                                              n + "/" + d
                                            )
                                          )
                                        ]
                                      },
                                      group
                                    )
                                  ),
                                  u.jsx(__xenDrumEchoNinM, {
                                    onSet: (n, d) =>
                                      update({ drumEchoMode: 0, drumEchoNum: n, drumEchoDen: d })
                                  })
                                ]
                              })
                            : null,
                          mode !== 1
                            ? u.jsxs("div", {
                                className: "xen-rack-actions xen-echo-feel",
                                children: [
                                  u.jsx("span", { children: "Warp" }),
                                  u.jsx(__xenDrumEchoLiveRange, {
                                    aria: "Time warp, tempo-synced factor",
                                    min: -1,
                                    max: 1,
                                    step: 0.001,
                                    value: Math.log(val("drumEchoWarp")) / Math.log(4),
                                    update,
                                    patchFor: (v) => ({
                                      drumEchoWarp:
                                        Math.abs(v) < 0.015
                                          ? 1
                                          : Math.round(Math.pow(4, v) * 1000) / 1000
                                    }),
                                    label: (v) => {
                                      const w = Math.abs(v) < 0.015 ? 1 : Math.pow(4, v);
                                      return (
                                        "× " +
                                        Math.round(w * 1000) / 1000 +
                                        (w === 1 ? " (on the ratio)" : " · stays in tempo")
                                      );
                                    }
                                  }),
                                  ...[
                                    [0.5, "½"],
                                    [2 / 3, "⅔"],
                                    [0.75, "¾"],
                                    [1, "×1"],
                                    [4 / 3, "4/3"],
                                    [1.5, "3/2"],
                                    [2, "2"]
                                  ].map(([w, label]) =>
                                    u.jsx(
                                      "button",
                                      {
                                        type: "button",
                                        className:
                                          Math.abs(val("drumEchoWarp") - w) < 0.002
                                            ? "is-active"
                                            : "",
                                        onClick: () =>
                                          update({ drumEchoWarp: Math.round(w * 1000) / 1000 }),
                                        children: label
                                      },
                                      label
                                    )
                                  )
                                ]
                              })
                            : null,
                          u.jsxs("div", {
                            className: "xen-rack-actions xen-echo-feel",
                            children: [
                              u.jsx("span", { children: "Feel" }),
                              u.jsx(__xenDrumEchoLiveRange, {
                                aria: "Echo feel, ahead or behind the grid",
                                min: -1,
                                max: 1,
                                step: 0.01,
                                value: feel,
                                update,
                                patchFor: (v) => ({ drumEchoFeel: Math.abs(v) < 0.03 ? 0 : v }),
                                label: (v) => {
                                  const f =
                                    Math.abs(v) < 0.03
                                      ? 0
                                      : Math.round(((v * __xenDrumEchoStep() * 16) / 32) * 1000);
                                  return f === 0
                                    ? "on the grid"
                                    : f > 0
                                      ? "+" + f + " ms drag"
                                      : f + " ms push";
                                }
                              }),
                              u.jsx("button", {
                                type: "button",
                                disabled: feel === 0,
                                title: "Put the repeats back on the grid",
                                onClick: () => update({ drumEchoFeel: 0 }),
                                children: "On grid"
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "xen-rack-actions xen-echo-ratio",
                            children: [
                              u.jsx("span", { children: "Rate L:R" }),
                              u.jsx(__xenDrumEchoStepper, {
                                label: "L",
                                value: polyL,
                                min: 1,
                                max: 16,
                                title: "Left repeat rate",
                                onChange: (value) => update({ drumEchoPolyL: value })
                              }),
                              u.jsx("b", { className: "xen-echo-slash", children: ":" }),
                              u.jsx(__xenDrumEchoStepper, {
                                label: "R",
                                value: polyR,
                                min: 1,
                                max: 16,
                                title: "Right repeat rate",
                                onChange: (value) => update({ drumEchoPolyR: value })
                              }),
                              u.jsx("i", {
                                className: "xen-echo-readout",
                                children:
                                  polyL === polyR
                                    ? "both sides in step"
                                    : "left repeats " +
                                      polyL +
                                      "× while right repeats " +
                                      polyR +
                                      "×"
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "xen-rack-actions xen-echo-chips",
                            children: [
                              u.jsx("span", { children: "Ratios" }),
                              ...__xenDrumEchoPolyChips.map(([l, r]) =>
                                u.jsx(
                                  "button",
                                  {
                                    type: "button",
                                    className: l * polyR === r * polyL ? "is-active" : "",
                                    onClick: () => update({ drumEchoPolyL: l, drumEchoPolyR: r }),
                                    children: l + ":" + r
                                  },
                                  l + ":" + r
                                )
                              )
                            ]
                          }),
                          u.jsx("div", {
                            className: "xen-rhythm-note",
                            children:
                              "n/d = bar fraction · Beat marker tracks shifted shuffle markers · Feel shifts only the first tap · Cross-Feed 0 = dual independent, 1 = ping-pong."
                          })
                        ]
                      })
                    : null
                ]
              })
            ]
          })
        : null
    ]
  });
}
function __f48DrumRack({ params, update }) {
  const [, refresh] = P.useReducer((x) => x + 1, 0);
  const [phaserOpen, setPhaserOpen] = P.useState(false);
  const lastPhaserRef = P.useRef(0.35);
  P.useEffect(() => __mlSharedDrumMachine.subscribe(() => refresh()), []);
  const phaserVal = params.drumPhaser ?? __f48RackDefaults.drumPhaser,
    phaserOn = phaserVal > 0.001;
  if (phaserOn) lastPhaserRef.current = phaserVal;
  const transform = (kind) => {
    const bridge = __mlSharedDrumMachine,
      snapshot = bridge.snapshot,
      current = bridge.liveEdit;
    const grid = __f52EnsureDrumGrid(current?.grid || __mlGridFromSelection(snapshot));
    bridge.setLiveEdit({
      ...current,
      grid: __f48TransformBeat(grid, kind),
      kit: current?.kit || snapshot?.kit,
      laneKitOverrides: current?.laneKitOverrides || snapshot?.laneKitOverrides || {},
      laneSettings: current?.laneSettings || snapshot?.laneSettings || {}
    });
  };
  return u.jsxs("section", {
    className: "xen-drum-rack",
    "aria-label": "Drum Rack",
    children: [
      u.jsxs("div", {
        className: "xen-drum-rack-head",
        children: [
          u.jsx("div", {
            className: "xen-rhythm-title",
            style: { marginBottom: 0 },
            children: "Drum Rack · Bus Punch & Space"
          }),
          u.jsxs("div", {
            className: "xen-drum-rack-head-actions",
            children: [
              u.jsx(__f48DrumGlobalEQ, {}),
              u.jsx("button", {
                type: "button",
                className: "xen-rack-reset-btn",
                onClick: () =>
                  update({
                    drumPhaser: 0,
                    drumDistance: 0,
                    drumPan: 0,
                    drumDecay: 1,
                    drumGlue: 0,
                    drumDrive: 0,
                    drumBoom: 0,
                    drumVolume: __XenDrumMixReference,
                    drumEcho: 0,
                    drumEchoLanes: 4095,
                    drumEchoMode: 0,
                    drumEchoNum: 3,
                    drumEchoDen: 16,
                    drumEchoMarker: 3,
                    drumEchoFeel: 0,
                    drumEchoWarp: 1,
                    drumEchoMs: 375,
                    drumEchoPolyL: 1,
                    drumEchoPolyR: 1,
                    drumEchoCross: 1,
                    drumEchoFeedback: 0.45,
                    drumEchoTone: 0.45,
                    drumEchoSpread: 0.6
                  }),
                children: "Reset Rack"
              })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className: "xen-drum-rack-controls",
        children: [
          ...[
            ["Bus Glue", "drumGlue", 0, 1],
            ["Tape Drive", "drumDrive", 0, 1],
            ["Sub Boom", "drumBoom", 0, 1],
            ["Drum Decay", "drumDecay", 0.25, 2],
            ["Distance · Room", "drumDistance", 0, 1]
          ].map(([label, key, min, max, suffix]) =>
            u.jsx(
              __xenDrumEchoLiveRange,
              {
                aria: label,
                label: (v) => label + " " + Number(v).toFixed(2) + (suffix || ""),
                value: params[key] ?? __f48RackDefaults[key],
                min,
                max,
                update,
                patchFor: (v) => ({ [key]: v })
              },
              key
            )
          ),
          u.jsxs("div", {
            className: "xen-phaser-cell",
            children: [
              u.jsxs("button", {
                type: "button",
                "data-drum-phaser-toggle": true,
                "aria-pressed": phaserOn,
                className: "xen-echo-power" + (phaserOn ? " is-on" : ""),
                onClick: () =>
                  update({
                    drumPhaser: phaserOn ? 0 : Math.max(0.15, lastPhaserRef.current || 0.35)
                  }),
                children: [
                  u.jsx("span", { className: "xen-echo-led", "aria-hidden": "true" }),
                  u.jsx("strong", { children: "Phaser" }),
                  u.jsx("em", { children: phaserOn ? `${Math.round(phaserVal * 100)}%` : "OFF" })
                ]
              }),
              u.jsx("button", {
                type: "button",
                "data-drum-phaser-collapse": true,
                "aria-expanded": phaserOpen,
                className: "xen-echo-collapse-btn" + (phaserOpen ? " is-open" : ""),
                onClick: () => setPhaserOpen((v) => !v),
                children: phaserOpen ? "▾" : "▸"
              })
            ]
          })
        ]
      }),
      phaserOpen
        ? u.jsx("div", {
            className: "xen-drum-rack-controls xen-phaser-drawer",
            "data-drum-phaser-body": true,
            children: [
              ["Phaser Mix", "drumPhaser", 0, 1],
              ["Phaser Rate", "drumPhaserRate", 0.05, 2, " Hz"],
              ["Phaser Depth", "drumPhaserDepth", 0, 1]
            ].map(([label, key, min, max, suffix]) =>
              u.jsx(
                __xenDrumEchoLiveRange,
                {
                  aria: label,
                  label: (v) => label + " " + Number(v).toFixed(2) + (suffix || ""),
                  value: params[key] ?? __f48RackDefaults[key],
                  min,
                  max,
                  update,
                  patchFor: (v) => ({ [key]: v })
                },
                key
              )
            )
          })
        : null,
      u.jsx(__xenDrumEchoPanel, { params, update }),
      u.jsxs("div", {
        className: "xen-rack-actions",
        children: [
          u.jsx("span", { children: "Sound scenes" }),
          ...[
            ["Club Glue", "909_reactor", 0.58, 0.32, 0.56, 0.78, 0, 0.08, 0.55, 0.28, 0.42],
            ["Dry Punch", "asphalt_punch", 0.65, 0.3, 0.5, 0.8, 0, 0, 0.38, 0.22, 0.2],
            ["Dub Pressure", "808_sub_chamber", 0.42, 0.58, 0.4, 0.52, 0, 0.32, 0.48, 0.35, 0.65],
            ["Velvet Room", "velvet_breaks", 0.3, 0.8, 0.35, 0.4, 0, 0.65, 0.25, 0.15, 0.15],
            ["Metal Sweep", "glass_metal", 0.65, 0.3, 0.8, 0.55, 0.5, 0.2, 0.3, 0.18, 0],
            ["Tape Drift", "dusty_tape", 0.4, 0.7, 0.4, 0.35, 0.32, 0.35, 0.32, 0.42, 0.25]
          ].map(([label, kit, edge, softness, air, snap, phaser, distance, glue, drive, boom]) =>
            u.jsx(
              "button",
              {
                type: "button",
                onClick: () =>
                  update({
                    drumKit: kit,
                    drumLaneKits: {},
                    drumEdge: edge,
                    drumSoftness: softness,
                    drumAir: air,
                    drumSnap: snap,
                    drumPhaser: phaser,
                    drumDistance: distance,
                    drumGlue: glue,
                    drumDrive: drive,
                    drumBoom: boom
                  }),
                children: label
              },
              label
            )
          )
        ]
      }),
      u.jsxs("div", {
        className: "xen-rack-actions",
        children: [
          u.jsx("span", { children: "Beat moves" }),
          ...[
            ["Rotate ←", "left"],
            ["Rotate →", "right"],
            ["Humanize", "humanize"],
            ["Ghost Snares", "ghost"],
            ["×2 Bars", "double"],
            ["Thin Beat", "sparse"],
            ["Hat Pulse", "pulse"],
            ["Half-time Snare", "backbeat"]
          ].map(([label, kind]) =>
            u.jsx(
              "button",
              { type: "button", onClick: () => transform(kind), children: label },
              kind
            )
          ),
          u.jsx("button", {
            type: "button",
            disabled: !__mlSharedDrumMachine.canUndo(),
            onClick: () => __mlSharedDrumMachine.undo(),
            children: "Undo"
          }),
          u.jsx("button", {
            type: "button",
            disabled: !__mlSharedDrumMachine.canRedo(),
            onClick: () => __mlSharedDrumMachine.redo(),
            children: "Redo"
          })
        ]
      })
    ]
  });
}

function sc() {
  __f48BassStorageListener();
  if (__f48BassLibrary.state) return __f48BassLibrary.state;
  if (typeof window === "undefined") return __f48IndexBass(I2());
  try {
    const raw = window.localStorage.getItem(MT);
    return __f48IndexBass(raw ? AI(JSON.parse(raw)) : I2());
  } catch {
    return __f48IndexBass(I2());
  }
}
function gg(value) {
  const state = AI(value);
  if (typeof window !== "undefined") window.localStorage.setItem(MT, JSON.stringify(state));
  __f48IndexBass(state);
  if (typeof window !== "undefined") kce();
  return state;
}
function ZG(e = sc()) {
  const t = new Map(e.clips.map((n) => [n.id, n]));
  return e.order.map((n) => t.get(n)).filter((n) => !!n);
}
function eH(id) {
  if (!id) return null;
  if (__xenSessionBassClip?.id === id) return __xenSessionBassClip;
  if (id === __f351BassScratchId) return __f351BassDraft?.clip || null;
  sc();
  return __f48BassLibrary.byId.get(id) || null;
}
function Pce(e, t) {
  const n = sc(),
    r = Kle({
      ...e,
      timbre: __xenBassTimbreCapture(t?.params ?? {}),
      ...(typeof __XenBassGrid !== "undefined" && __XenBassGrid.captureTuning
        ? { tuning: __XenBassGrid.captureTuning() }
        : {})
    });
  if (t?.name?.trim()) r.name = t.name.trim();
  return (
    gg({ clips: [...n.clips, r], order: [...n.order.filter((a) => a !== r.id), r.id] }).clips.find(
      (a) => a.id === r.id
    ) ?? r
  );
}
function Ice(e, params) {
  const t = sc(),
    n = Pr({
      ...e,
      timbre: params ? __xenBassTimbreCapture(params) : e.timbre,
      ...(typeof __XenBassGrid !== "undefined" && __XenBassGrid.captureTuning
        ? { tuning: __XenBassGrid.captureTuning() }
        : {})
    }),
    r = t.clips.some((a) => a.id === n.id);
  return gg({
    clips: r ? t.clips.map((a) => (a.id === n.id ? n : a)) : [...t.clips, n],
    order: t.order.includes(n.id) ? t.order : [...t.order, n.id]
  });
}
function Ece(e, t) {
  const n = sc(),
    r = t.trim();
  return !e || !r
    ? n
    : gg({ ...n, clips: n.clips.map((a) => (a.id === e ? { ...a, name: r } : a)) });
}
async function Fce(e, ask) {
  const entry = eH(e);
  if (!entry) return false;
  const deleted = await __xenDeleteLibraryEntry(
    { kind: "bass", id: "clip:" + e, name: entry.name },
    () => {
      const t = sc();
      gg({ clips: t.clips.filter((n) => n.id !== e), order: t.order.filter((n) => n !== e) });
      return true;
    },
    ask
  );
  if (deleted && __XenMainRoomSessionBridge.activeBassClipId?.() === e) {
    try {
      __XenMainRoomSessionBridge.patch({
        bassPatternMode: "preset",
        bassClipId: "",
        bassActive: false
      });
      __xenBassSessionClipInstall(null, null);
    } catch (error) {
      console.warn("[xensonar][bass-delete] Live Bass role could not be stopped:", error);
    }
  }
  return deleted;
}
function Tce(e) {
  const t = sc(),
    n = t.order.filter((i) => t.clips.some((s) => s.id === i)),
    r = n.indexOf(e.draggedId),
    a = n.indexOf(e.targetId);
  if (r < 0 || a < 0 || e.draggedId === e.targetId) return t;
  const o = [...n];
  if (e.operation === "swap") [o[r], o[a]] = [o[a], o[r]];
  else {
    const [i] = o.splice(r, 1),
      s = o.indexOf(e.targetId),
      l = s < 0 ? o.length : e.operation === "insert-after" ? s + 1 : s;
    o.splice(l, 0, i);
  }
  return gg({ ...t, order: o });
}
function Lce(e) {
  const {
      nParamsUI: t,
      updateNParams: n,
      exportedDrumConfigs: r,
      drumPatterns: a,
      bassPatterns: o
    } = e,
    [i, s] = P.useState(() => Yl()),
    [l, c] = P.useState(!1),
    [d, p] = P.useState(!1),
    [f, b] = P.useState(() => sc()),
    [g, y] = P.useState(""),
    [x, A] = P.useState(""),
    [M, v] = P.useState(null),
    [w, R] = P.useState(""),
    [k, I] = P.useState("");
  /* M2a: focus is an ephemeral entry intent, not persisted session state. */
  const [__metaDrumFocus, __setMetaDrumFocus] = P.useState(null),
    __metaDrumCounter = P.useRef(0),
    __metaDrumContext = P.useRef(null);
  __metaDrumContext.current = { drumPatterns: a, exportedDrumConfigs: r, update: n };
  P.useEffect(() => {
    if (typeof window > "u") return;
    const __openFocused = (event) => {
      const requested = event?.detail?.entryId;
      if (typeof requested !== "string" || !requested) return;
      const ctx = __metaDrumContext.current;
      const entries = nM({
        drumPatterns: ctx.drumPatterns,
        exportedDrumConfigs: ctx.exportedDrumConfigs,
        state: Yl()
      });
      const entry = entries.find((row) => row.id === requested);
      if (!entry) {
        window.dispatchEvent(
          new CustomEvent("xensonar:meta-drum-edit-unavailable", { detail: { entryId: requested } })
        );
        return;
      }
      /* The native grid works on the selected LIVE pattern. This change is an
     explicit Edit action, never a mutation of the Meta draft or source library. */
      ctx.update(YG(entry));
      s(Yl());
      __setMetaDrumFocus({ id: entry.id, nonce: ++__metaDrumCounter.current });
      c(true);
    };
    window.addEventListener("xensonar:meta-drum-edit-focus", __openFocused);
    return () => window.removeEventListener("xensonar:meta-drum-edit-focus", __openFocused);
  }, []);
  P.useEffect(() => {
    if (typeof window > "u") return;
    const ee = () => s(Yl()),
      ie = () => {
        ee();
        __setMetaDrumFocus(null);
        c(!0);
      },
      de = () => p(!0),
      oe = QG(ee);
    return (
      window.addEventListener(lI, ie),
      window.addEventListener(cI, de),
      window.addEventListener("storage", ee),
      () => {
        (oe(),
          window.removeEventListener(lI, ie),
          window.removeEventListener(cI, de),
          window.removeEventListener("storage", ee));
      }
    );
  }, []);
  const E = P.useMemo(() => nM({ drumPatterns: a, exportedDrumConfigs: r, state: i }), [a, r, i]),
    F = P.useMemo(
      () =>
        JG({
          entries: E,
          drumConfigMode: t.drumConfigMode,
          drumPattern: t.drumPattern,
          drumConfigId: t.drumConfigId
        }),
      [E, t.drumConfigMode, t.drumPattern, t.drumConfigId]
    ),
    L = o.find((ee) => ee.value === t.bassPattern) ?? null,
    B = P.useMemo(() => ZG(f), [f]),
    O = (ee) => {
      ee && n(YG(ee));
    },
    T = () => s(Yl()),
    _ = (ee, ie) => {
      (xce(ee, ie), T());
    },
    G = async (ee) => {
      try {
        if (
          !(await __xenDeleteLibraryEntry(
            { kind: "drum", id: ee, name: E.find((x) => x.id === ee)?.name },
            () => Mce(ee)
          ))
        )
          return;
      } catch (error) {
        globalThis.__XenNotice?.show?.(error.message, { title: "Drum Library" });
        return;
      }
      const ie = Yl();
      s(ie);
      const oe = nM({ drumPatterns: a, exportedDrumConfigs: r, state: ie })[0] ?? null;
      oe && F?.id === ee && O(oe);
    },
    j = (ee, ie) => {
      ((ee.dataTransfer.effectAllowed = "move"),
        ee.dataTransfer.setData("text/plain", ie),
        Q0(ee.dataTransfer),
        R(ie),
        I(""));
    },
    N = (ee, ie, de) => {
      (ee.preventDefault(), (ee.dataTransfer.dropEffect = "move"), I(Hy(de, ie)));
    },
    W = (ee, ie, de, oe, ue) => {
      ee.preventDefault();
      const fe = ue || w || ee.dataTransfer.getData("text/plain");
      (R(""),
        I(""),
        !(!fe || fe === ie || !oe?.length) &&
          (Rce({ draggedId: fe, targetId: ie, operation: de, currentIds: oe }), T()));
    },
    V = () => {
      (R(""), I(""));
    },
    U = () => b(sc());
  return {
    drumManagerOpen: l,
    setDrumManagerOpen: c,
    metaDrumFocus: __metaDrumFocus,
    bassManagerOpen: d,
    setBassManagerOpen: p,
    drumPlaylistEntries: E,
    activeDrumEntry: F,
    activeBassEntry: L,
    bassClipEntries: B,
    drumDragId: w,
    drumDropId: k,
    bassDragId: g,
    bassDropId: x,
    bassDragHud: M,
    setBassDragHud: v,
    selectDrumEntry: O,
    handleRenameDrumEntry: _,
    handleDeleteDrumEntry: G,
    handleDrumDragStart: j,
    handleDrumDragOver: N,
    handleDrumDrop: W,
    handleDrumDragEnd: V,
    handleSaveBassClip: (ee, ne) => {
      const sound = __XenMainRoomSessionBridge.available()
        ? __XenMainRoomSessionBridge.readBassTimbre()
        : t;
      const ie = Pce(ee, { name: ne, params: sound });
      return (U(), ie);
    },
    handleUpdateBassClip: (ee) => {
      (Ice(
        ee,
        __XenMainRoomSessionBridge.available() ? __XenMainRoomSessionBridge.readBassTimbre() : t
      ),
        U());
    },
    handleRenameBassClip: (ee, ie) => {
      (Ece(ee, ie), U());
    },
    handleRemoveBassClip: async (ee) => {
      try {
        if (!(await Fce(ee))) return;
        U();
        t.bassClipId === ee && n({ bassPatternMode: "preset", bassClipId: "" });
      } catch (error) {
        globalThis.__XenNotice?.show?.(error.message, { title: "Bass Library" });
      }
    },
    handleSelectBassPreset: (ee) => {
      __xenBassSessionClipInstall(null);
      __f351ClearBassDraft();
      n({ bassPatternMode: "preset", bassClipId: "", bassPattern: ee });
    },
    handleSelectBassClip: (ee) => {
      __xenBassSessionClipInstall(null);
      __f351ClearBassDraft();
      const currentClip = eH(ee.id) ?? ee;
      if (currentClip.tuning && typeof __XenBassGrid !== "undefined")
        __XenBassGrid.applyTuning(currentClip.tuning, t);
      n({
        bassPatternMode: "clip",
        bassClipId: currentClip.id,
        ...(__XenMetaSessions.bassTimbreForTile("clip:" + currentClip.id) ??
          __xenBassTimbreCapture(currentClip.timbre))
      });
    },
    handleBassClipDragStart: (ee, ie) => {
      ((ee.dataTransfer.effectAllowed = "move"),
        ee.dataTransfer.setData("text/plain", ie),
        Q0(ee.dataTransfer),
        y(ie),
        A(""));
    },
    handleBassClipDragOver: (ee, ie, de) => {
      !g || g === ie || (ee.preventDefault(), (ee.dataTransfer.dropEffect = "move"), A(Hy(de, ie)));
    },
    handleBassClipDrop: (ee, ie, de) => {
      ee.preventDefault();
      const oe = g || ee.dataTransfer.getData("text/plain");
      (y(""),
        A(""),
        !(!oe || oe === ie) && (Tce({ draggedId: oe, targetId: ie, operation: de }), U()));
    },
    handleBassClipDragEnd: () => {
      (y(""), A(""));
    }
  };
}
function Bce({
  nParamsUI: e,
  updateNParams: t,
  onOpenTempWorkspace: n,
  exportedDrumConfigs: r,
  drumPatterns: a,
  drumKits: o,
  bassPatterns: __bassPatterns,
  bassPreviewContext: s,
  materialLoopPanelProps: l
}) {
  const [, __setBassPresetOrderRevision] = P.useState(0);
  P.useEffect(() => {
    const onOrder = () => __setBassPresetOrderRevision((n) => n + 1);
    window.addEventListener("xensonar:bass-preset-order-changed", onOrder);
    return () => window.removeEventListener("xensonar:bass-preset-order-changed", onOrder);
  }, []);
  const i = __xenBassPresetCanonicalOrder(__bassPatterns);
  const c = Lce({
    nParamsUI: e,
    updateNParams: t,
    exportedDrumConfigs: r,
    drumPatterns: a,
    bassPatterns: i
  });
  __useSessionRhythmAuditions({
    params: e,
    drumEntries: c.drumPlaylistEntries,
    exportedDrums: r,
    bassPatterns: i,
    bassContext: s,
    bassClips: c.bassClipEntries
  });
  /* M2b: Meta Edit selects a VERIFIED source, never the nearest surviving preset.
   This opens the existing LIVE Bass editor; no Meta draft/library writer is called. */
  const [__bassFocus, __setBassFocus] = P.useState(null),
    __bassFocusNonce = P.useRef(0),
    __bassFocusContext = P.useRef(null);
  __bassFocusContext.current = {
    patterns: i,
    clips: c.bassClipEntries,
    selectPreset: c.handleSelectBassPreset,
    selectClip: c.handleSelectBassClip,
    open: c.setBassManagerOpen
  };
  P.useEffect(() => {
    if (typeof window > "u") return;
    const focused = (event) => {
      const id = event?.detail?.entryId;
      if (typeof id !== "string" || !id) return;
      const ctx = __bassFocusContext.current;
      if (!ctx) return;
      if (id.startsWith("preset:")) {
        const preset = ctx.patterns.find((p) => "preset:" + p.value === id);
        if (!preset) {
          window.dispatchEvent(
            new CustomEvent("xensonar:meta-bass-edit-unavailable", { detail: { entryId: id } })
          );
          return;
        }
        ctx.selectPreset(preset.value);
      } else if (id.startsWith("clip:")) {
        const clip = ctx.clips.find((p) => "clip:" + p.id === id);
        if (!clip) {
          window.dispatchEvent(
            new CustomEvent("xensonar:meta-bass-edit-unavailable", { detail: { entryId: id } })
          );
          return;
        }
        ctx.selectClip(clip);
      } else {
        window.dispatchEvent(
          new CustomEvent("xensonar:meta-bass-edit-unavailable", { detail: { entryId: id } })
        );
        return;
      }
      __setBassFocus({ id, nonce: ++__bassFocusNonce.current });
      ctx.open(true);
    };
    const normal = () => __setBassFocus(null);
    window.addEventListener("xensonar:meta-bass-edit-focus", focused);
    window.addEventListener(cI, normal);
    return () => {
      window.removeEventListener("xensonar:meta-bass-edit-focus", focused);
      window.removeEventListener(cI, normal);
    };
  }, []);
  __useQuickAdapter(
    "drum",
    c.drumPlaylistEntries.map((x) => ({
      id: x.id,
      name: x.name,
      bars: __xenTimedBarsFromRecord(x)
    })),
    c.activeDrumEntry?.id,
    (id) => c.selectDrumEntry(c.drumPlaylistEntries.find((x) => x.id === id))
  );
  __useQuickAdapter(
    "bass",
    [
      ...i.map((x) => ({
        id: "preset:" + x.value,
        name: x.label,
        bars: __xenTimedBarsFromRecord(x)
      })),
      ...c.bassClipEntries.map((x) => ({
        id: "clip:" + x.id,
        name: x.name,
        bars: __xenTimedBarsFromRecord(x)
      }))
    ],
    e.bassPatternMode === "clip" ? "clip:" + e.bassClipId : "preset:" + e.bassPattern,
    (id) => {
      if (id.startsWith("preset:")) c.handleSelectBassPreset(id.slice(7));
      else {
        const x = c.bassClipEntries.find((x) => x.id === id.slice(5));
        if (x) c.handleSelectBassClip(x);
      }
    }
  );
  const d = e.drumLaneKits ?? {},
    p = u.jsx(mce, { nParamsUI: e, updateNParams: t, drumKits: o, drumLaneKitOverrides: d });
  return u.jsxs(u.Fragment, {
    children: [
      u.jsx(gle, { ...l }),
      c.drumManagerOpen
        ? u.jsx(
            pce,
            {
              focusFromMeta: !!c.metaDrumFocus,
              entries: c.drumPlaylistEntries,
              activeEntry: c.activeDrumEntry,
              dragId: c.drumDragId,
              dropId: c.drumDropId,
              headerControl: u.jsx(__PanVolume, {
                kind: "drum",
                label: "Drum",
                pan: e.drumPan ?? 0,
                onPan: (v) => t({ drumPan: v }),
                volume: u.jsx(WG, {
                  label: "Drum Volume",
                  value: e.drumVolume,
                  onChange: (f) => t({ drumVolume: f })
                })
              }),
              detailControls: p,
              rackControls: u.jsx(__f48DrumRack, { params: e, update: t }),
              onClose: () => c.setDrumManagerOpen(!1),
              onSelectEntry: c.selectDrumEntry,
              onRenameEntry: c.handleRenameDrumEntry,
              onDeleteEntry: c.handleDeleteDrumEntry,
              onDragStart: c.handleDrumDragStart,
              onDragOver: c.handleDrumDragOver,
              onDrop: c.handleDrumDrop,
              onDragEnd: c.handleDrumDragEnd,
              onOpenDrumMachine: () => {
                (yce(), c.setDrumManagerOpen(!1), n());
              }
            },
            c.metaDrumFocus?.nonce ?? "normal-drum-manager"
          )
        : null,
      c.bassManagerOpen
        ? u.jsx(
            uce,
            {
              focusFromMeta: !!__bassFocus,
              activeName: c.activeBassEntry?.label ?? "No Bass Pattern",
              nParamsUI: e,
              updateNParams: t,
              bassPatterns: i,
              bassPreviewContext: s,
              bassClips: c.bassClipEntries,
              dragId: c.bassDragId,
              dropId: c.bassDropId,
              dragHud: c.bassDragHud,
              setDragHud: c.setBassDragHud,
              onDragStart: c.handleBassClipDragStart,
              onDragOver: c.handleBassClipDragOver,
              onDrop: c.handleBassClipDrop,
              onDragEnd: c.handleBassClipDragEnd,
              onSaveClip: c.handleSaveBassClip,
              onUpdateClip: c.handleUpdateBassClip,
              onRenameClip: c.handleRenameBassClip,
              onRemoveClip: c.handleRemoveBassClip,
              onSelectPreset: c.handleSelectBassPreset,
              onSelectClip: c.handleSelectBassClip,
              onClose: () => {
                __setBassFocus(null);
                c.setBassManagerOpen(!1);
              }
            },
            __bassFocus?.nonce ?? "normal-bass-manager"
          )
        : null
    ]
  });
}
function Dce(e, t) {
  e.clearRect(0, 0, t.width, t.height);
  const n = t.entities.filter((a) => a.kind === "ji-node"),
    r = t.entities.find((a) => a.kind === "oscillator-ball");
  for (const a of n) {
    const o = Math.min(1, Math.max(0, a.energy)),
      i = 6 + o * 16,
      s = i + 8 + o * 12;
    (e.beginPath(),
      e.arc(a.position.x, a.position.y, s, 0, Math.PI * 2),
      (e.fillStyle = `rgba(251, 191, 36, ${0.08 + o * 0.18})`),
      e.fill(),
      e.beginPath(),
      e.arc(a.position.x, a.position.y, i, 0, Math.PI * 2),
      (e.fillStyle = `rgba(251, 191, 36, ${0.48 + o * 0.36})`),
      e.fill(),
      (e.lineWidth = 1),
      (e.strokeStyle = `rgba(255, 245, 200, ${0.3 + o * 0.45})`),
      e.stroke(),
      (e.fillStyle = "rgba(255, 248, 220, 0.85)"),
      (e.font = "10px monospace"),
      e.fillText(a.label, a.position.x + 10, a.position.y - 8));
  }
  if (r && r.kind === "oscillator-ball") {
    const a = r.position.x - r.velocity.x * 8,
      o = r.position.y - r.velocity.y * 8;
    (e.beginPath(),
      e.moveTo(r.position.x, r.position.y),
      e.lineTo(a, o),
      (e.lineWidth = 1.25),
      (e.strokeStyle = "rgba(255,255,255,0.35)"),
      e.stroke(),
      e.beginPath(),
      e.arc(r.position.x, r.position.y, 5, 0, Math.PI * 2),
      (e.fillStyle = "rgba(255,255,255,0.96)"),
      e.fill(),
      e.beginPath(),
      e.arc(r.position.x, r.position.y, 13, 0, Math.PI * 2),
      (e.strokeStyle = "rgba(255,255,255,0.18)"),
      (e.lineWidth = 1),
      e.stroke());
  }
}
function Nce({
  width: e,
  height: t,
  controller: n,
  active: r = n?.active ?? !1,
  interactive: a = n?.interactive ?? !1
}) {
  const o = P.useRef(null),
    i = P.useRef(null),
    s = P.useRef(null),
    lastSigRef = P.useRef(""),
    [l, c] = P.useState({ width: e, height: t, entities: [] });
  (P.useEffect(() => {
    const p = o.current;
    if (!p) return;
    const f = p.getContext("2d");
    if (!f) return;
    if (!r || !n) {
      f.clearRect(0, 0, e, t);
      if (lastSigRef.current !== "") {
        lastSigRef.current = "";
        c({ width: e, height: t, entities: [] });
      }
      return;
    }
    let b = 0,
      g = !0;
    const y = () => {
      if (!g) return;
      const x = n.getSnapshot(e, t);
      Dce(f, x);
      if (a) {
        let sig = `${x.width}|${x.height}`;
        for (let idx = 0; idx < x.entities.length; idx++) {
          const ent = x.entities[idx];
          if (ent.kind === "ji-node")
            sig += `|${ent.id}:${Math.round(ent.position.x)},${Math.round(ent.position.y)},${Math.round(ent.energy * 20)}`;
        }
        if (sig !== lastSigRef.current) {
          lastSigRef.current = sig;
          c(x);
        }
      }
      b = requestAnimationFrame(y);
    };
    return (
      (b = requestAnimationFrame(y)),
      () => {
        ((g = !1), cancelAnimationFrame(b), f.clearRect(0, 0, e, t));
      }
    );
  }, [r, n, t, e, a]),
    P.useEffect(() => {
      if (!a || !n) return;
      const p = (b) => {
          const g = s.current,
            y = i.current?.getBoundingClientRect();
          !g || !y || n.onNodeDragMove?.(g, b.clientX, b.clientY, y);
        },
        f = () => {
          s.current && ((s.current = null), n.onNodeDragEnd?.());
        };
      return (
        window.addEventListener("mousemove", p),
        window.addEventListener("mouseup", f),
        () => {
          (window.removeEventListener("mousemove", p), window.removeEventListener("mouseup", f));
        }
      );
    }, [n, a]));
  const d = P.useMemo(() => l.entities.filter((p) => p.kind === "ji-node"), [l]);
  return u.jsxs("div", {
    ref: i,
    className: "pointer-events-none absolute inset-0 h-full w-full",
    "aria-hidden": "true",
    children: [
      u.jsx("canvas", {
        ref: o,
        width: e,
        height: t,
        className: "pointer-events-none absolute inset-0 h-full w-full"
      }),
      r && a && n
        ? d.map((p) => {
            const f = Math.max(22, 26 + p.energy * 18);
            return u.jsx(
              "button",
              {
                type: "button",
                "aria-label": `Move Resident Node ${p.label}`,
                title: `Move Resident ${p.label}`,
                className:
                  "pointer-events-auto absolute rounded-full border-0 bg-transparent p-0 cursor-crosshair",
                "data-xen-resident-hit": p.id,
                style: {
                  left: `${(p.position.x / Math.max(1, l.width)) * 100}%`,
                  top: `${(p.position.y / Math.max(1, l.height)) * 100}%`,
                  width: f,
                  height: f,
                  transform: "translate(-50%, -50%)",
                  outline: "none",
                  background: "transparent"
                },
                onMouseDown: (b) => {
                  (b.preventDefault(), b.stopPropagation());
                  const g = i.current?.getBoundingClientRect();
                  g && ((s.current = p.id), n.onNodeDragStart?.(p.id, b.clientX, b.clientY, g));
                }
              },
              p.id
            );
          })
        : null
    ]
  });
}
function __f447TogglePower(e) {
  const owner = e.nexusRefs;
  if (owner.__f447PowerPromise) {
    // POWER D3: a second trusted click rescues a pending POWER init too.
    if (navigator.userActivation?.isActive === true) {
      try {
        Promise.resolve(e.ensureAudioReady()).catch((error) =>
          console.warn("[xensonar][power][gesture-rescue]", error)
        );
      } catch (error) {
        console.warn("[xensonar][power][gesture-rescue]", error);
      }
    }
    return owner.__f447PowerPromise;
  }
  if (e.nexusActive) {
    e.retireParticleTraffic?.();
    e.updateNParams({ echoOn: false });
    const feedback = e.nexusRefs?.current?.delayFeedback;
    if (feedback?.gain) {
      try {
        const now = feedback.context?.currentTime ?? e.audioCtx?.currentTime ?? 0;
        feedback.gain.cancelScheduledValues(now);
        feedback.gain.setValueAtTime(0, now);
        e.nexusRefs.current.__xenEchoForceResync = true;
      } catch (error) {
        console.warn("[xensonar][power][echo-reset]", error);
      }
    }
    e.resetResonanceTransientState();
    e.setNexusActive(false);
    return Promise.resolve();
  }
  const work = (async () => {
    const ready = e.ensureAudioReady(); // begin resume inside user activation
    const ctx = await ready;
    await e.prewarmAudioRuntime(ctx);
    if (ctx.state !== "running") throw Error("Audio context stopped before POWER");
    owner.current.__xenParticlePowerActive = true;
    e.resetResonanceTransientState();
    e.setNexusActive(true);
    window.__XenOperaPowerD3?.log("Power ON requested", { context: ctx });
  })();
  const owned = work.finally(() => {
    if (owner.__f447PowerPromise === owned) owner.__f447PowerPromise = null;
  });
  owner.__f447PowerPromise = owned;
  return owned;
}
/* Power and Loop-Rec share one measured contour, without sharing their hit boxes.
   The path follows the mounted controls; no duplicate transport or power owner. */
/* Presentation-only state. The recorder and its take lifecycle remain owned by
   __XenLoopRec; visibility never changes a recording or its session. */
const __XenLoopRecVisibility = (() => {
  const key = "xensonar.looprec.presentation.hidden.v1";
  let hidden = false;
  const listeners = new Set();
  try {
    hidden = localStorage.getItem(key) === "true";
  } catch {}
  const publish = () => {
    for (const notify of listeners) notify();
  };
  return {
    snapshot: () => hidden,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    hide: () => {
      if (hidden) return;
      hidden = true;
      try {
        localStorage.setItem(key, "true");
      } catch {}
      publish();
    },
    show: () => {
      if (!hidden) return;
      hidden = false;
      try {
        localStorage.setItem(key, "false");
      } catch {}
      publish();
    }
  };
})();
function __XenPowerRecContour() {
  const recStatus = P.useSyncExternalStore(
    __XenLoopRec.subscribe,
    __XenLoopRec.snapshot,
    __XenLoopRec.snapshot
  );
  const phase = recStatus.phase;
  const recording = phase === "recording";
  const clickable = !["arming", "finishing", "saving"].includes(phase);
  P.useEffect(() => {
    const svg = document.querySelector(".xen-power-loop-dock>.xen-power-rec-contour");
    const dock = svg?.parentElement;
    if (!dock) return;
    const path = svg.querySelector("path");
    let pending = 0;
    const redraw = () => {
      pending = 0;
      syncRecObserver();
      const rec = dock.querySelector("[data-xen-loop-rec]");
      const power = dock.querySelector("[data-xen-power-button]");
      if (!power) return;
      const d = dock.getBoundingClientRect();
      const b = power.getBoundingClientRect();
      const restore = dock.querySelector("[data-xen-loop-rec-restore]");
      if (restore && d.width && b.width) {
        const chipWidth = restore.getBoundingClientRect().width;
        restore.style.left = `${(b.left - d.left + b.width / 2 - chipWidth / 2).toFixed(2)}px`;
        restore.style.top = `${(b.bottom - d.top + 6).toFixed(2)}px`;
        restore.style.right = "auto";
        restore.style.bottom = "auto";
      }
      if (!rec) return;
      const a = rec.getBoundingClientRect();
      if (!d.width || !a.width || !b.width) return;
      const left = a.left - d.left,
        top = a.top - d.top,
        bottom = a.bottom - d.top;
      const recRight = a.right - d.left;
      const r = b.width / 2 + 2.4,
        cx = b.left - d.left + b.width / 2,
        cy = b.top - d.top + b.height / 2;
      // The ramp and circular arc share one tangent, like a continuous sled slope.
      // Never join the circle in its lower-left quadrant: that reverses the path.
      const clearance = Math.min(12, Math.max(7, r * 0.28));
      const riseNeeded = Math.max(0, (cy - top + clearance) / r);
      const theta = Math.PI + Math.asin(Math.min(0.97, riseNeeded));
      const joinX = cx + r * Math.cos(theta),
        joinY = cy + r * Math.sin(theta);
      const outX = cx + r;
      const rampWidth = Math.max(36, Math.min(82, r * 1.6));
      const curveStart = Math.max(left + 8, Math.min(recRight - 12, joinX - rampWidth));
      const rampDx = Math.max(0, joinX - curveStart);
      // Unit tangent of a clockwise SVG circle at the attachment point.
      const tangentX = -Math.sin(theta),
        tangentY = Math.cos(theta);
      const rise = Math.max(0, top - joinY);
      const finalHandle = Math.min(rampDx * 0.38, (rise / Math.max(0.05, -tangentY)) * 0.62);
      const c1x = curveStart + rampDx * 0.55,
        c1y = top;
      const c2x = joinX - tangentX * finalHandle,
        c2y = joinY - tangentY * finalHandle;
      const fmt = (n) => Number(n.toFixed(2));
      const gap = outX - recRight;
      const closeRight =
        gap > 10
          ? `C ${fmt(outX)} ${fmt(bottom - 1)} ${fmt(recRight + Math.min(30, gap / 2))} ${fmt(bottom)} ${fmt(recRight)} ${fmt(bottom)}`
          : `L ${fmt(outX)} ${fmt(bottom - 5)} Q ${fmt(outX)} ${fmt(bottom)} ${fmt(outX - 5)} ${fmt(bottom)}`;
      // Extend the lower-left edge only into the reserved space beside the prose.
      const copy = dock.previousElementSibling?.getBoundingClientRect();
      const sharesVerticalBand = !!copy && copy.top < a.bottom && copy.bottom > a.top;
      const freeLeft = sharesVerticalBand
        ? Math.max(0, d.left - copy.right - 12)
        : Math.max(0, d.left - 8);
      const prow = Math.min(48, freeLeft);
      const prowX = left - prow;
      const edge =
        `M ${fmt(left + 5)} ${fmt(top)} L ${fmt(curveStart)} ${fmt(top)} ` +
        `C ${fmt(c1x)} ${fmt(c1y)} ` +
        `${fmt(c2x)} ${fmt(c2y)} ${fmt(joinX)} ${fmt(joinY)} ` +
        `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(outX)} ${fmt(cy)} ` +
        closeRight +
        ` L ${fmt(prowX)} ${fmt(bottom)} Z`;
      path.setAttribute("d", edge);
      // Decorative parallel traces follow the ORIGINAL slanted edge on each resize.
      // They are not hit targets and do not change the Loop-Rec silhouette.
      const echoes = svg.querySelectorAll(".xen-looprec-slope-echo");
      if (echoes.length === 3) {
        const y1 = top,
          y2 = bottom;
        const xAt = (y) => left + 5 + (prowX - left - 5) * ((y - top) / Math.max(1, bottom - top));
        echoes.forEach((line, i) =>
          line.setAttribute(
            "d",
            `M ${fmt(xAt(y1) + (i + 1) * 6)} ${fmt(y1)} L ${fmt(xAt(y2) + (i + 1) * 6)} ${fmt(y2)}`
          )
        );
      }
      // The running Enough light lives behind the SAME hit path. The clipPath's
      // <use> targets that path by ID, so the aurora and pointer boundary cannot drift.
      const auroraLayer = svg.querySelector(".xen-rec-aurora-foreign");
      if (auroraLayer) {
        const topY = Math.min(-72, Math.floor(joinY) - 12);
        auroraLayer.setAttribute("x", String(fmt(-prow)));
        auroraLayer.setAttribute("y", String(topY));
        auroraLayer.setAttribute("width", String(fmt(d.width + prow)));
        // Cover the path's full vertical extent even when it extends below the dock.
        const shapeBottom = Math.max(bottom, cy, joinY);
        auroraLayer.setAttribute("height", String(fmt(shapeBottom - topY + 8)));
      }
      // SVG hit-testing and the visible contour use the same downward prow.
      svg.style.left = `${fmt(-prow)}px`;
      svg.style.width = `calc(100% + ${fmt(prow)}px)`;
      svg.setAttribute("viewBox", `${fmt(-prow)} 0 ${fmt(d.width + prow)} ${fmt(d.height)}`);
    };
    const schedule = () => {
      if (!pending) pending = requestAnimationFrame(redraw);
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    if (observer && dock instanceof Element) observer.observe(dock);
    const power = dock.querySelector(".xen-qc-wrap");
    if (observer && power instanceof Element) observer.observe(power);
    // Observe the currently mounted transport after each visibility switch.
    let observedRec = null;
    const syncRecObserver = () => {
      const current = dock.querySelector("[data-xen-loop-rec]");
      if (current === observedRec) return;
      if (observedRec) observer.unobserve(observedRec);
      observedRec = current;
      if (observedRec instanceof Element) observer.observe(observedRec);
    };
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("xen-loop-rec-layout", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("xen-loop-rec-layout", schedule);
      cancelAnimationFrame(pending);
    };
  }, [recording]);
  return u.jsxs("svg", {
    className: "xen-power-rec-contour",
    viewBox: "0 0 100 48",
    preserveAspectRatio: "none",
    "data-xen-recording": recording ? "true" : "false",
    "aria-hidden": "true",
    focusable: "false",
    children: [
      u.jsx("defs", {
        children: u.jsx("clipPath", {
          id: "xen-looprec-silhouette-clip",
          clipPathUnits: "userSpaceOnUse",
          children: u.jsx("use", { href: "#xen-looprec-silhouette" })
        })
      }),
      // Clip at the SVG group (native silhouette coordinates), not the XHTML foreignObject rectangle.
      // Both painted aurora and pointer hit route use #xen-looprec-silhouette.
      recording &&
        u.jsx("g", {
          clipPath: "url(#xen-looprec-silhouette-clip)",
          children: u.jsx("foreignObject", {
            className: "xen-rec-aurora-foreign",
            x: 0,
            y: -72,
            width: "100%",
            height: 160,
            style: { pointerEvents: "none" },
            children: u.jsxs("div", {
              className: "xen-rec-aurora",
              children: [
                u.jsx("span", {
                  className: "xen-enough-veil xen-enough-veil--left",
                  "aria-hidden": true
                }),
                u.jsx("span", {
                  className: "xen-enough-veil xen-enough-veil--right",
                  "aria-hidden": true
                }),
                u.jsx("span", { className: "xen-enough-ripples", "aria-hidden": true }),
                u.jsx("span", { className: "xen-enough-filaments", "aria-hidden": true })
              ]
            })
          })
        }),
      u.jsx("path", {
        id: "xen-looprec-silhouette",
        className: "xen-power-rec-hit",
        onClick: (e) => {
          e.stopPropagation();
          if (!clickable) return;
          if (e.shiftKey && (phase === "idle" || phase === "failed")) {
            void __XenLoopRec.retryPending();
            return;
          }
          void __XenLoopRec.toggle();
        },
        children: u.jsx("title", {
          children:
            (recStatus.message ? recStatus.message + " · " : "") +
            "Record Keyboard, Wave Starter, Particles and active Root Follow Loop. Right-click: hide Loop-Rec shape; Shift-click: recover pending Session Takes. After a failure a click retries (takes over the working session from another tab, recovers retained audio)."
        }),
        onContextMenu: (e) => {
          e.preventDefault();
          e.stopPropagation();
          __XenLoopRecVisibility.hide();
        }
      }),
      u.jsxs("g", {
        className: "xen-looprec-slope-echoes",
        "aria-hidden": true,
        children: [
          u.jsx("path", { className: "xen-looprec-slope-echo" }),
          u.jsx("path", { className: "xen-looprec-slope-echo" }),
          u.jsx("path", { className: "xen-looprec-slope-echo" })
        ]
      })
    ]
  });
}
/* Quiet Core / power appearance only. The original onToggle still owns audio lifecycle. */
function __XenQuietCorePower({ on, onToggle }) {
  const [burst, setBurst] = P.useState(0),
    ready = P.useRef(false);
  P.useEffect(() => {
    __XenOneShotLivePort.setPower(on === true);
  }, [on]);
  P.useEffect(() => {
    __mlSharedDrumMachine.setMainPower(on === true);
  }, [on]);
  P.useEffect(() => {
    const dock = document.querySelector(".xen-power-loop-dock");
    dock?.classList.remove("xen-looprec-revealed");
    // The recorder is revealed by the SAME completion event as the final spark.
    // Until then it must not appear or receive pointer/keyboard focus.
    if (!ready.current) {
      ready.current = true;
      if (!on) return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const raf = on ? requestAnimationFrame(() => dock?.classList.add("xen-looprec-revealed")) : 0;
      return () => {
        if (raf) cancelAnimationFrame(raf);
        dock?.classList.remove("xen-looprec-revealed");
      };
    }
    setBurst((v) => v + 1);
    const timer = window.setTimeout(() => {
      setBurst(0);
      if (on) dock?.classList.add("xen-looprec-revealed");
    }, 930);
    return () => {
      window.clearTimeout(timer);
      dock?.classList.remove("xen-looprec-revealed");
    };
  }, [on]);

  P.useEffect(() => {
    const wrap = document.querySelector(".xen-power-loop-dock>.xen-qc-wrap");
    const dock = wrap?.parentElement;
    const quickDock = document.querySelector(".xen-quick-dock");
    if (!wrap || !dock) return;
    let raf = 0;
    const align = () => {
      raf = 0;
      if (window.innerWidth < 1024) {
        wrap.style.removeProperty("--xen-qc-size");
        return;
      }
      // React replaces the Quick Rack save button when collapsing/expanding.
      // Measure only the current, connected disk; preserve size while hidden.
      const disk = document.querySelector(".xen-quick-save-trigger");
      const k = disk?.getBoundingClientRect();
      if (!disk?.isConnected || !k?.width || !k?.height) {
        const size = parseFloat(wrap.style.getPropertyValue("--xen-qc-size"));
        if (!Number.isFinite(size) || size > 77) wrap.style.removeProperty("--xen-qc-size");
        return;
      }
      const d = dock.getBoundingClientRect();
      const desired = d.top + 30 - k.top;
      const size = Math.max(60, Math.min(desired, d.width, 77));
      wrap.style.setProperty("--xen-qc-size", size.toFixed(2) + "px");
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(align);
    };
    const obs = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    if (obs && dock instanceof Element) obs.observe(dock);
    // Stable owner survives React's save-button replacement.
    if (obs && quickDock instanceof Element) obs.observe(quickDock);
    const contentChanges =
      quickDock instanceof Element && typeof MutationObserver === "function"
        ? new MutationObserver(schedule)
        : null;
    if (contentChanges) contentChanges.observe(quickDock, { childList: true, subtree: true });
    window.addEventListener("resize", schedule, { passive: true });
    schedule();
    return () => {
      window.removeEventListener("resize", schedule);
      obs.disconnect();
      contentChanges?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  const powerGlyph = u.jsx("svg", {
    className: "xen-qc-glyph",
    viewBox: "0 0 100 100",
    "aria-hidden": "true",
    children: u.jsx("path", { d: "M50 10V48M27 27A34 34 0 1 0 73 27" })
  });
  return u.jsxs("div", {
    className: "xen-qc-wrap",
    children: [
      u.jsx("button", {
        type: "button",
        "data-xen-power-button": true,
        "aria-label": "Power",
        "aria-pressed": !!on,
        title: on ? "Power – ON" : "Power – OFF",
        onClick: onToggle,
        className: "xen-qc-switch" + (on ? " is-on" : ""),
        children: powerGlyph
      }),
      burst > 0 &&
        u.jsxs("span", {
          key: burst,
          className: "xen-qc-burst",
          "aria-hidden": "true",
          children: [
            u.jsx("svg", {
              className: "xen-qc-electric",
              viewBox: "0 0 180 180",
              children: u.jsxs("g", {
                fill: "none",
                stroke: "#ffea9c",
                strokeLinecap: "round",
                children: [
                  u.jsx("path", { d: "M19 113L31 104 21 95 39 86 32 69 46 61", strokeWidth: "2" }),
                  u.jsx("path", {
                    d: "M145 58L158 66 149 81 169 87 157 101 165 110",
                    strokeWidth: "2"
                  }),
                  u.jsx("path", {
                    d: "M44 56L34 37 49 45 56 25",
                    stroke: "#f8ffff",
                    strokeWidth: "1.3"
                  })
                ]
              })
            }),
            u.jsx("i", { className: "xen-qc-flash" }),
            u.jsx("i", { className: "xen-qc-particle xen-qc-particle-one" }),
            u.jsx("i", { className: "xen-qc-particle xen-qc-particle-two" })
          ]
        })
    ]
  });
}
function Oce({
  nexusActive: e,
  resonanceInputIndicator: t,
  nexusCanvasRef: n,
  gameWidth: r,
  gameHeight: a,
  installationSharedFieldActive: o,
  installationSharedFieldController: i,
  onTogglePower: s,
  onCanvasContextMenu: l,
  onCanvasMouseMove: c,
  onCanvasMouseDown: d,
  onCanvasMouseUp: p,
  onCanvasMouseLeave: f
}) {
  const ballRef = P.useRef(null);
  P.useLayoutEffect(() => {
    window.__xnoIdlePrototype?.setPower(!!e);
    return () => window.__xnoIdlePrototype?.detach();
  }, [e]);
  P.useLayoutEffect(() => {
    const cv = n.current,
      el = ballRef.current;
    if (!cv || !el) return;
    if (!e) {
      el.style.display = "none";
      delete cv.__xenSyncGpuBall;
      return;
    }
    let lastScale = 1;
    cv.__xenSyncGpuBall = (lx, ly, gw, gh, sc) => {
      if (typeof sc === "number" && Number.isFinite(sc)) lastScale = sc;
      const rect = __xenGetCachedRect(cv);
      if (!rect || !(rect.width > 0 && rect.height > 0)) return;
      const px = (lx / (gw || r || 1100)) * rect.width,
        py = (ly / (gh || a || 580)) * rect.height;
      if (el.style.display !== "block") el.style.display = "block";
      el.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scale(${lastScale.toFixed(3)})`;
    };
    return () => {
      el.style.display = "none";
      delete cv.__xenSyncGpuBall;
    };
  }, [e, n, r, a]);
  return u.jsxs("div", {
    className: "xen-h1-tonal-stage border border-neutral-800 bg-black p-5",
    children: [
      u.jsxs("div", {
        className:
          "relative mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between",
        children: [
          u.jsxs("div", {
            children: [
              u.jsxs("div", {
                className: "xta-live-wrap",
                children: [
                  u.jsx("div", {
                    className: "xta-live-eyebrow",
                    children: "ROOM I · LIVE PERFORMANCE"
                  }),
                  u.jsx("h2", {
                    className: "text-2xl text-purple-200",
                    children: window.__XenTitleArt
                      ? u.jsx(window.__XenTitleArt.Title, {
                          react: P,
                          room: "live",
                          text: "Live Room",
                          height: 33,
                          smallHeight: 26
                        })
                      : "Live Room"
                  })
                ]
              }),
              /* LIVE-HEAD-02: the description text is gone, its BOX stays (invisible, same classes, same wrapping at every width) so the head keeps its height and the power button / Loop-Rec dock and the playfield keep their place. Do not remove this element without moving the dock on purpose. */ u.jsx(
                "p",
                {
                  className: "text-sm text-neutral-400",
                  "aria-hidden": "true",
                  style: { visibility: "hidden" },
                  children:
                    "Move the mouse/touch or arrow keys as a focus vector through harmonic space. A click creates a resonance ripple. Thin crosshair = focus cursor, bright ball = Wave Starter ball. Reference-pitch keys: 1-0, Q-P (descending). Directed waves: Y left, X right, C up, V down."
                }
              )
            ]
          }),
          u.jsxs("div", {
            className: "xen-power-loop-dock",
            children: [
              u.jsx(__XenPowerRecContour, {}),
              u.jsx(__XenQuietCorePower, { on: e, onToggle: s }),
              u.jsx(__XenLoopRecButton, {})
            ]
          })
        ]
      }),
      u.jsx("div", {
        className: "mb-4 flex flex-col gap-4",
        children: u.jsxs("div", {
          className:
            "relative overflow-hidden border border-neutral-800 bg-neutral-900 cursor-crosshair",
          onMouseMove: (g) => {
            const stage = n.current;
            stage &&
              c?.({
                clientX: g.clientX,
                clientY: g.clientY,
                buttons: g.buttons,
                currentTarget: stage
              });
          },
          onMouseLeave: (g) => f?.({ currentTarget: n.current ?? g.currentTarget }),
          children: [
            !e &&
              u.jsx("div", {
                className:
                  "pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-neutral-700",
                children: "[ OFFLINE - ENABLE FOR AUDIO & DRIFT ]"
              }),
            u.jsx("canvas", {
              ref: n,
              "data-xen-play-area": true,
              width: r,
              height: a,
              className: "block h-auto w-full",
              onContextMenu: l,
              onMouseDown: d,
              onMouseUp: p
            }),
            u.jsx("div", {
              ref: ballRef,
              "data-xen-wave-starter-ball": "true",
              "aria-hidden": "true",
              style: {
                display: "none",
                position: "absolute",
                left: 0,
                top: 0,
                width: "10px",
                height: "10px",
                marginLeft: "-5px",
                marginTop: "-5px",
                borderRadius: "9999px",
                background: "rgba(6, 8, 12, 0.98)",
                border: "1.2px solid rgba(214, 226, 242, 0.68)",
                boxShadow: "0 0 8px rgba(220, 180, 255, 0.30)",
                pointerEvents: "none",
                zIndex: 4,
                willChange: "transform",
                backfaceVisibility: "hidden"
              }
            }),
            o && u.jsx(Nce, { width: r, height: a, controller: i, active: !0, interactive: !0 })
          ]
        })
      })
    ]
  });
}
new Date().toISOString();
const Vd = new Map(),
  O4 = new Map(),
  E1 = [];
let _4 = 1;
function Dw() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function _ce(e) {
  if (e.id?.trim()) return e.id.trim();
  const t = _4;
  return ((_4 += 1), `${e.subsystem}:${e.kind}:${e.label}:${t}`);
}
function zce(e) {
  if (e) return { ...e };
}
function Xy(e, t = 220) {
  (E1.push({ ...e, meta: e.meta ? { ...e.meta } : void 0 }),
    E1.length > t && E1.splice(0, E1.length - t));
}
function jce(e) {
  const t = O4.get(e);
  if (t) return t;
  const n = {
    registered: 0,
    active: 0,
    released: 0,
    replaced: 0,
    unknown: 0,
    failed: 0,
    lastPerfNowMs: 0
  };
  return (O4.set(e, n), n);
}
function Yy(e, t, n) {
  const r = jce(e);
  ((t === "registered" || t === "active") && (r.registered += 1),
    t === "released" && (r.released += 1),
    t === "replaced" && (r.replaced += 1),
    t === "unknown" && (r.unknown += 1),
    t === "failed" && (r.failed += 1),
    (r.lastPerfNowMs = n));
}
function Gce(e) {
  return {
    id: e.id,
    kind: e.kind,
    subsystem: e.subsystem,
    label: e.label,
    markReleased: (t) => si(e.id, t),
    markUnknown: (t) => Hce(e.id, t),
    isActive: () => Vd.has(e.id)
  };
}
function Ya(e) {
  const t = Dw(),
    n = _ce(e),
    r = e.owner?.trim() || "unknown",
    a = Vd.get(n);
  if (a) {
    const i = {
      ...a,
      status: "replaced",
      lastPerfNowMs: t,
      releasedAtPerfNowMs: t,
      releaseReason: "replaced-by-new-registration"
    };
    (Vd.delete(n), Yy(a.label, "replaced", t), Xy(i));
  }
  const o = {
    id: n,
    kind: e.kind,
    subsystem: e.subsystem,
    label: e.label,
    owner: r,
    status: "active",
    createdAtPerfNowMs: t,
    lastPerfNowMs: t,
    releasedAtPerfNowMs: null,
    meta: zce(e.meta)
  };
  return (Vd.set(n, o), Yy(e.label, "registered", t), Xy(o), Gce(o));
}
function si(e, t = "caller-released") {
  if (!e) return !1;
  const n = Vd.get(e);
  if (!n) return !1;
  const r = Dw();
  Vd.delete(e);
  const a = {
    ...n,
    status: "released",
    lastPerfNowMs: r,
    releasedAtPerfNowMs: r,
    releaseReason: t
  };
  return (Yy(n.label, "released", r), Xy(a), !0);
}
function Hce(e, t = "unknown-native-or-external-release") {
  if (!e) return !1;
  const n = Vd.get(e);
  if (!n) return !1;
  const r = Dw();
  Vd.delete(e);
  const a = { ...n, status: "unknown", lastPerfNowMs: r, releasedAtPerfNowMs: r, releaseReason: t };
  return (Yy(n.label, "unknown", r), Xy(a), !0);
}
function tH(e) {
  const t = Dw(),
    n = {
      id: e.id ?? `${e.subsystem}:${e.kind}:${e.label}:failed:${t}`,
      kind: e.kind,
      subsystem: e.subsystem,
      label: e.label,
      owner: e.owner ?? "unknown",
      status: "failed",
      createdAtPerfNowMs: t,
      lastPerfNowMs: t,
      releasedAtPerfNowMs: t,
      releaseReason: e.reason ?? "registration-or-runtime-failed"
    };
  (Yy(n.label, "failed", t), Xy(n));
}
const nH = "quantized-traffic:particle-loop-raf",
  rH = "quantized-traffic:flush-loop-interval",
  Vce = "quantized-traffic.particle-loop.raf",
  Wce = "quantized-traffic.flush-loop.interval";
let xI = !1,
  MI = !1;
function aH(e, t, n = {}) {
  Fn(e.trafficRef?.current, {
    kind: "stop-cleanup",
    subsystem: "quantized-traffic",
    audioNowSec: null,
    detail: { stage: t, queueLength: e.waveCollisionQueueRef?.current?.length ?? null, ...n }
  });
}
function qce(e, t = {}) {
  xI ||
    ((xI = !0),
    Ya({
      id: nH,
      kind: "animation-frame",
      subsystem: "quantized-traffic",
      label: Vce,
      owner:
        "audioTraffic/quantizedTrafficTimerRegistry.ensureQuantizedTrafficParticleLoopRegistered",
      meta: { queueLength: e.waveCollisionQueueRef?.current?.length ?? null, ...t }
    }));
}
function Qce(e, t, n = {}) {
  MI ||
    ((MI = !0),
    Ya({
      id: rH,
      kind: "interval",
      subsystem: "quantized-traffic",
      label: Wce,
      owner:
        "audioTraffic/quantizedTrafficTimerRegistry.ensureQuantizedTrafficFlushIntervalRegistered",
      meta: { intervalMs: t, queueLength: e.waveCollisionQueueRef?.current?.length ?? null, ...n }
    }));
}
function E2(e, t, n = {}) {
  qce(e, n);
  const r = requestAnimationFrame(t);
  return ((e.particleQuantizeRafRef.current = r), r);
}
function Uce(e, t = "quantized-traffic-raf-cancelled") {
  const n = e.particleQuantizeRafRef.current;
  if (n === null) return !1;
  (cancelAnimationFrame(n), (e.particleQuantizeRafRef.current = null), (xI = !1));
  const r = si(nH, t);
  return (aH(e, t, { rafId: n }), r);
}
function Kce(e, t, n = 20, r = {}) {
  Qce(e, n, r);
  const a = window.setInterval(t, n);
  return ((e.particleQuantizeTimerRef.current = a), a);
}
function rM(e, t = "quantized-traffic-interval-cleared") {
  const n = e.particleQuantizeTimerRef.current;
  if (n === null) return !1;
  (window.clearInterval(n), (e.particleQuantizeTimerRef.current = null), (MI = !1));
  const r = si(rH, t);
  return (aH(e, t, { intervalId: n }), r);
}
function $ce(e) {
  return {
    isRecording:
      e.isRecording || (typeof __XenSoundTrace !== "undefined" && __XenSoundTrace.enabled),
    recordingActive: e.isRecording,
    sideMarkerPulses: e.sideMarkerPulses,
    scrollbarInsetPx: e.scrollbarInsetPx,
    onAddLeftMarker: () => {
      e.addSideMarker("left") && e.triggerSideMarkerPulse("left");
    },
    onAddRightMarker: () => {
      e.addSideMarker("right") && e.triggerSideMarkerPulse("right");
    }
  };
}
function Xce(e) {
  return e === "RESONANCE" || e === "MAIN" || e === "NEXUS";
}
function Yce(e) {
  const t = () => {
    e.quantizeAnchorRef.current = null;
  };
  return {
    nParamsUI: e.nParamsUI,
    droneVolume: e.droneVolume,
    transientDriveUi: e.transientDriveUi,
    quantizeGrid: e.quantizeGrid,
    particleQuantizeReferenceBars: e.particleQuantizeReferenceBars,
    gridTempoBpm: e.gridTempoBpm,
    quantizeStepMs: e.quantizeStepMs,
    myzelEnabled: e.myzelEnabled,
    myzelStep16ths: e.myzelStep16ths,
    updateNParams: e.updateNParams,
    setParticleSystem: e.setParticleSystem,
    setChurchMode: e.setChurchMode,
    changeGridTuning: e.changeGridTuning,
    setGridMode: e.setGridMode,
    onResetGrid: () => {
      const n = e.getTuningSteps(e.nParamsUI.gridTuning);
      (e.updateNParams({
        manualGridMutedSteps: [],
        manualGridStepOffsets: Array.from({ length: n }, () => 0)
      }),
        e.nParamsUI.lockCursorToGrid &&
          e.commitResonanceCursorY(e.nexusRefs.current.cursorY, { syncHud: !1 }));
    },
    onCursorSnapModeChange: (n) => {
      (e.updateNParams({ lockCursorToGrid: n !== "free", cursorSnapAll: n === "grid" }),
        n !== "free" && e.commitResonanceCursorY(e.nexusRefs.current.cursorY, { syncHud: !1 }));
    },
    onLockCursorToGridChange: (n) => {
      (e.updateNParams({ lockCursorToGrid: n }),
        n && e.commitResonanceCursorY(e.nexusRefs.current.cursorY, { syncHud: !1 }));
    },
    onQuantizeToggle: (n) => {
      (t(), e.updateNParams({ quantizeOn: n }));
    },
    onQuantizeBpmChange: (n) => e.setGridTempoBpm(n),
    setDroneVolume: e.setDroneVolume,
    onDroneTimbreChange: (n) => {
      (e.updateNParams({ droneTimbre: n }), e.applyRealtimeDroneOvertones(void 0, n));
    },
    updateTransientDriveSource: e.updateTransientDriveSource,
    onQuantizeGridChange: (n) => {
      (t(),
        (e.nexusRefs.current.nextAbsoluteStep = null),
        (e.waveCollisionQueueRef.current = []),
        (e.particleQuantizeSeenRef.current = []),
        e.setQuantizeGrid(n));
    },
    onQuantizeReferenceBarsChange: (n) => {
      (t(),
        (e.nexusRefs.current.nextAbsoluteStep = null),
        (e.waveCollisionQueueRef.current = []),
        (e.particleQuantizeSeenRef.current = []),
        e.setParticleQuantizeReferenceBars(n));
    },
    onGridTempoBpmChange: (n) => e.setGridTempoBpm(n),
    toggleMyzelEnabled: e.toggleMyzelEnabled,
    setMyzelStep16ths: e.setMyzelStep16ths,
    residentEnabled: e.installationFieldConfig.residentsEnabled,
    residentVolume: e.installationFieldConfig.residentVolume,
    residentSystem: e.installationFieldConfig.residentSystem,
    residentMode: e.installationFieldConfig.residentMode,
    onToggleResidentEnabled: e.toggleInstallResidents,
    onResidentVolumeChange: e.setInstallResidentVolumeLevel,
    onResidentSystemChange: e.setInstallResidentSystemValue,
    onResidentModeChange: e.setInstallResidentModeValue,
    onOpenInstallationRoom: e.openInstallationTopologyRoom
  };
}
function Jce(e) {
  const wave = {
    preset: e.waveSoundPreset,
    enabled: e.waveSoundEnabled,
    volume: e.waveSoundVolume
  };
  const changeWave = (field, setter, value) => {
    wave[field] = value;
    setter(value);
    __XenMetaSessions.scheduleWorkingCopy();
  };
  return {
    nParamsUI: e.nParamsUI,
    updateNParams: e.updateNParams,
    setParticleSystem: e.setParticleSystem,
    setChurchMode: e.setChurchMode,
    getSongParams: () => e.nexusParamsRef.current,
    getSongWave: () => ({ ...wave }),
    getSongDroneVolume: () => e.droneVolume,
    setSongDroneVolume: e.setDroneVolume,
    setWaveSoundPreset: (value) => changeWave("preset", e.setWaveSoundPreset, value),
    dronePresets: e.dronePresets,
    particlePresets: e.particlePresets,
    waveSoundPresets: e.waveSoundPresets,
    waveTimbreGradientPresets: e.waveTimbreGradientPresets,
    waveVolumeGradientPresets: e.waveVolumeGradientPresets,
    particleGradientPresets: e.particleGradientPresets,
    waveOvertoneModes: [...e.waveOvertoneModes],
    waveOvertoneArpRates: [...e.waveOvertoneArpRates],
    waveOvertoneArpPatterns: [...e.waveOvertoneArpPatterns],
    droneJiOvertones: e.droneJiOvertones,
    waveOvertoneMixPresets: [...e.waveOvertoneMixPresets],
    waveDecayPresets: e.waveDecayPresets,
    activeParticleNodes: e.activeParticleNodes,
    agentKeys: [...e.agentKeys],
    particleVolumeMax: e.particleVolumeMax,
    waveSoundPreset: e.waveSoundPreset,
    waveSoundEnabled: e.waveSoundEnabled,
    setWaveSoundEnabled: (value) => changeWave("enabled", e.setWaveSoundEnabled, value),
    waveSoundVolume: e.waveSoundVolume,
    setWaveSoundVolume: (value) => changeWave("volume", e.setWaveSoundVolume, value),
    holdTunePreviewRuntime: e.holdTunePreviewRuntime || {
      getContext: () => __XenHPM03LivePreviewBridge.current?.getContext?.(),
      ensureReady: () => __XenHPM03LivePreviewBridge.current?.ensureReady?.(),
      getDestination: (ctx, lane) =>
        __XenHPM03LivePreviewBridge.current?.getDestination?.(ctx, lane),
      sourceForLane: (lane) => __XenHPM03LivePreviewBridge.current?.sourceForLane?.(lane)
    },
    activeOvertoneMixer: e.activeOvertoneMixer ?? "waves",
    setActiveOvertoneMixer: (t) => e.setActiveOvertoneMixer(t),
    selectedWaveOvertonePreset: e.selectedWaveOvertonePreset,
    setSelectedWaveOvertonePreset: e.setSelectedWaveOvertonePreset,
    onDronePresetChange: (t) => {
      (e.setDronePreset(t),
        requestAnimationFrame(() => {
          const n = e.nexusParamsRef.current,
            r = n.droneJIOvertonesByPreset?.[t] ?? n.droneJIOvertones;
          e.applyRealtimeDroneOvertones(r, n.droneTimbre);
        }));
    },
    particleSampleProfileMode: e.nParamsUI.particleSampleProfileMode ?? "current_db_v2",
    onParticleSampleProfileModeChange: (t) => {
      e.updateNParams({ particleSampleProfileMode: t });
    },
    previewParticleSound: e.previewParticlePresetSelection,
    previewWaveSound: e.previewWavePresetSelection,
    onParticlePresetChange: (t) => {
      if (typeof __xenChooseParticleSource === "function")
        __xenChooseParticleSource(t, {
          setNParams: e.updateNParams,
          preview: e.previewParticlePresetSelection
        });
      else {
        (e.updateNParams({ particlePreset: t }), e.previewParticlePresetSelection(t));
      }
    },
    onWaveSoundPresetChange: (t) => {
      (changeWave("preset", e.setWaveSoundPreset, t), e.previewWavePresetSelection(t));
    },
    onApplyWaveOvertonePreset: (t) => e.applyWaveOvertonePreset(t),
    onSetWaveOvertone: e.setWaveOvertone,
    onSetDroneOvertone: (t, n) => {
      (e.setDroneOvertone(t, n),
        e.applyRealtimeDroneOvertones({ ...e.nexusParamsRef.current.droneJIOvertones, [t]: n }));
    },
    onToggleNexusAgent: e.toggleNexusAgent,
    onSetAllNexusAgents: e.setAllNexusAgents,
    onHotkeyModeChange: (t) => e.updateNParams({ resonanceHotkeyMode: t }),
    onSetNexusAgentVolume: e.setNexusAgentVolume,
    hexToRgba: e.hexToRgba
  };
}
function Zce(e) {
  return {
    nParamsUI: e.nParamsUI,
    updateNParams: e.updateNParams,
    metronomePulse: e.metronomePulse,
    onOpenTempWorkspace: () => e.enterArenaWorkspace(3),
    exportedDrumConfigs: e.exportedDrumConfigs,
    selectedExportedDrumConfig: e.selectedExportedDrumConfig,
    renameSelectedDrumConfig: () => {
      e.renameSelectedDrumConfig();
    },
    removeSelectedDrumConfig: () => {
      e.removeSelectedDrumConfig();
    },
    drumPatterns: e.drumPatterns,
    drumKits: e.drumKits,
    bassPatterns: e.bassPatterns,
    bassPreviewContext: e.bassPreviewContext,
    materialLoopPanelProps: e.materialLoopPanelProps
  };
}
const eue = null,
  tue = null,
  z4 = P.lazy(() =>
    new Promise((__r) => window.requestAnimationFrame(() => window.setTimeout(__r, 80)))
      .then(() => yy(() => Promise.resolve().then(() => qWe), void 0, import.meta.url))
      .then((e) => ({ default: e.Level3LabRoom }))
  );
function nue(e) {
  const __xenForgeWasOpened = P.useRef(e.room === "L3LAB");
  const [__xenPendingForgeIntent, __xenSetPendingForgeIntent] = P.useState(null);
  if (e.room === "L3LAB") __xenForgeWasOpened.current = true;
  P.useEffect(() => {
    const jump = (event) => {
      const room = event.detail?.room;
      if (room !== "L3LAB" && room !== "MULTITRACK" && room !== "RESONANCE") return;
      e.setRoom(room);
      if (room === "L3LAB")
        window.dispatchEvent(new Event("xensonar:open-carrier-integral-editor"));
    };
    window.addEventListener("xensonar:multitrack:roundtrip-navigate", jump);
    return () => window.removeEventListener("xensonar:multitrack:roundtrip-navigate", jump);
  }, [e.setRoom]);
  P.useEffect(() => {
    const intents = [
      ["xensonar:open-canonical-melodic-loop", "canonical", "melodic"],
      ["xensonar:open-synthetic-forge-drum-machine", "canonical", "drums"],
      ["xensonar:nodal-open-melodic", "canonical", "melodic"],
      ["xensonar:open-carrier-integral-editor", "experimental", null]
    ];
    const handlers = intents.map(([event, mode, view]) => {
      const handler = (event) => {
        // Only Wheel discovery asks the main-room host to navigate to Forge.
        // Other callers of this established event retain their prior behavior.
        if (
          [
            "wheel-melodic-discovery",
            "meta-melodic-project",
            "meta-melodic-derived",
            "meta-edit-field"
          ].includes(event.detail?.source)
        ) {
          if (typeof e.setRoom !== "function") {
            console.error("[xensonar][wheel] Missing room navigator");
            return;
          }
          e.setRoom("L3LAB");
        }
        if (window.__XenForgeBridgeReady) return;
        __xenForgeWasOpened.current = true;
        __xenSetPendingForgeIntent({ mode, view, token: performance.now() });
      };
      window.addEventListener(event, handler);
      return [event, handler];
    });
    return () => {
      for (const [event, handler] of handlers) window.removeEventListener(event, handler);
    };
  }, [e.setRoom]);
  return u.jsxs("main", {
    className: "flex-1 p-6 relative",
    children: [
      u.jsx(Poe, {
        room: e.room,
        mainRoomProps: e.mainRoomProps,
        topologyPanelProps: e.topologyPanelProps,
        xenpolarRoomProps: e.xenpolarRoomProps,
        irrlichtArenaPanelProps: e.irrlichtArenaPanelProps
      }),
      e.room === "RESONANCE" && u.jsx(Noe, { ...e.resonanceStatusStripProps }),
      u.jsxs("div", {
        "data-xensonar-global-manager-window-host": "true",
        children: [
          u.jsx(Bce, { ...e.resonanceGrooveBassPanelProps }),
          u.jsx(__XenGridWorkbenchHost, { ...e.resonanceControlCorePanelProps })
        ]
      }),
      Xce(e.room) &&
        u.jsxs(u.Fragment, {
          children: [
            u.jsxs("div", {
              className: "xen-mainroom-shell max-w-6xl mx-auto space-y-4",
              children: [
                u.jsx(Ioe, {
                  ...e.recordingMarkerSideRailsProps,
                  soundPaletteProps: e.resonanceSoundPalettePanelProps
                }),
                /* UI-LIQUID-01: play surface + Mixing Desk share one split container (same tree in both docks, no canvas remount) */ u.jsx(
                  __XenStageSplit,
                  {
                    stage: u.jsx(Oce, { ...e.resonanceStagePanelProps }),
                    desk:
                      typeof window !== "undefined" && window.__XenDjStage
                        ? u.jsx(window.__XenDjStage.Stage, {
                            params: e.resonanceControlCorePanelProps.nParamsUI,
                            update: e.resonanceControlCorePanelProps.updateNParams,
                            bpm: e.resonanceControlCorePanelProps.gridTempoBpm
                          })
                        : null
                  }
                ),
                u.jsx(Rie, {
                  ...e.resonanceControlCorePanelProps,
                  onDronePresetChange: e.resonanceSoundPalettePanelProps.onDronePresetChange
                }),
                u.jsx(fse, { ...e.resonanceSoundPalettePanelProps }),
                u.jsx(Lie, { ...e.resonanceParallelEffectsPanelProps }),
                u.jsx(Iie, { ...e.recordingTakePanelProps }),
                u.jsx(Foe, {}),
                eue,
                tue
              ]
            })
          ]
        }),
      e.room === "COMMONS" && u.jsx(Wae, { ...e.auxiliaryRoomProps.commonsRoomProps }),
      z4 &&
        __xenForgeWasOpened.current &&
        u.jsx("div", {
          className: e.room === "L3LAB" ? void 0 : "sr-only pointer-events-none",
          "aria-hidden": e.room === "L3LAB" ? void 0 : !0,
          "data-package-station-keepalive": e.room === "L3LAB" ? void 0 : "true",
          inert:
            e.room === "L3LAB"
              ? void 0
              : !0 /* FORGE-SLEEP-01: parked = not focusable, not clickable */,
          "data-xen-forge-room": "true",
          children: u.jsx(P.Suspense, {
            fallback:
              e.room === "L3LAB"
                ? u.jsx("div", {
                    className: "p-6 text-sm text-neutral-500",
                    children: "Loading Material Forge …"
                  })
                : null,
            children: u.jsx(z4, {
              ...e.auxiliaryRoomProps.level3LabRoomProps,
              __xenFirstForgeIntent: __xenPendingForgeIntent
            })
          })
        })
    ]
  });
}
