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
/** @param {BaseAudioContext} ctx @param {import('../ts/live/rhythmScheduler').PlayBassNote} playBassNote
 * @param {(id: string) => import('../ts/bass/bassDawTools').BassClipLike | null | undefined} readClip @param {() => Xen.LiveParams} [readParams] */
function __f48BassClipPlayer(ctx, playBassNote, readClip, readParams) {
  const /** Prepared steps by step and time. @type {Map<string, import('../ts/live/rhythmScheduler').ClipStepJob>} */ pending = new Map();
  let disposed = false,
    replacements = 0;
  const prune = () => {
    for (const [key, job] of pending) if (job.time < ctx.currentTime - 0.08) pending.delete(key);
  };
  const render = (/** @type {import('../ts/live/rhythmScheduler').ClipStepJob} */ job) => {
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
  const cancel = (/** @type {import('../ts/live/rhythmScheduler').ClipStepJob} */ job) => {
    for (const voice of job.voices || []) voice?.cancel?.();
  };
  const refresh = (/** @type {Event} */ event) => {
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
    schedule(/** @type {import('../ts/live/rhythmScheduler').ClipStepRequest} */ args) {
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
        const first = /** @type {string} */ (pending.keys().next().value);
        cancel(/** @type {import('../ts/live/rhythmScheduler').ClipStepJob} */ (pending.get(first)));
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
const /** @type {Record<string, string>} */ __xenDrumEchoLaneAlias = { hat_closed: "hatClosed", hat_open: "hatOpen" };
/** @param {string} lane */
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
/** Seconds of a sixteenth; null = the scheduler has not run yet. @type {number | null} */
let __xenDrumEchoStepSec = null;
function __xenDrumEchoStep() {
  return __xenDrumEchoStepSec ?? 0.125;
}
function __xenDrumEchoBpm() {
  return Math.round((15 / __xenDrumEchoStep()) * 10) / 10;
}
/** @param {number} a @param {number} b */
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
/** `key` is the grid or the selection itself: an edit makes a new one. @type {{ key: object | null; grid: import('../ts/live/drumRack').EchoGrid }} */
let __xenDrumEchoGridCache = { key: null, grid: __xenDrumEchoEvenGrid };
/** @returns {import('../ts/live/drumRack').EchoGrid} */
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
/** Marker k as a part of the bar; past the last one it goes on in the next bar. @param {number} k @param {import('../ts/live/drumRack').EchoGrid} [grid] */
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
/** @param {Partial<import('../ts/live/drumRack').RackParams> | null | undefined} params @returns {import('../ts/live/drumRack').EchoTimes} */
function __xenDrumEchoTimes(params) {
  const /** @type {Partial<import('../ts/live/drumRack').RackParams>} */ p = params || {},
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
/** @param {number} sec */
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
/** @param {number} sec @param {number} [maxDen] */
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
/** @param {number} num @param {number} den */
function __xenDrumEchoTupletName(num, den) {
  if (den <= 0) return "";
  const pow2 = (/** @type {number} */ n) => n > 0 && (n & (n - 1)) === 0,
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
  for (const [k, name] of /** @type {[divisor: number, name: string][]} */ ([
    [3, "triplet"],
    [5, "quintuplet"],
    [7, "septuplet"],
    [9, "nonuplet"],
    [11, "11-tuplet"],
    [13, "13-tuplet"]
  ]))
    if (d % k === 0 && pow2(d / k)) return name + (n > 1 ? " ×" + n : "");
  return "free ratio";
}
/** @param {number} stepSec */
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
/** @param {import('../ts/live/drumRack').EchoGesture} mode */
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
let /** Values of a slider that is being moved; lies over the saved ones. @type {Partial<import('../ts/live/drumRack').RackParams> | null} */ __xenDrumEchoOverlay = null,
  /** What the next picture still has to write. @type {Partial<import('../ts/live/drumRack').RackParams> | null} */ __xenDrumEchoPending = null,
  __xenDrumEchoFrame = 0;
/** @param {Partial<import('../ts/live/drumRack').RackParams>} patch */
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
/** @param {(keyof import('../ts/live/drumRack').RackParams)[]} keys */
function __xenDrumEchoReleaseOverlay(keys) {
  if (!__xenDrumEchoOverlay) return;
  for (const key of keys) delete __xenDrumEchoOverlay[key];
  if (!Object.keys(__xenDrumEchoOverlay).length) __xenDrumEchoOverlay = null;
}
const __f48RackKey = "xensonar-rhythm-rack-v1";
// Keep the established default drum excitation; the live mixer scales its output.
const __XenDrumMixReference = 0.52;
const /** @type {import('../ts/live/drumRack').RackParams} */ __f48RackDefaults = {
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
/** Settings from the store or from a session, every value within its bounds.
 * @param {any} value @returns {import('../ts/live/drumRack').RackParams} */
function __f48CleanRack(value) {
  const v = value || {},
    out = /** @type {any} */ ({});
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
      const [lo, hi] = /** @type {Record<string, number[]>} */ (__xenDrumEchoIntLimits)[key];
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
    return __f48CleanRack(JSON.parse(window.localStorage.getItem(__f48RackKey) || "null"));
  } catch {
    return { ...__f48RackDefaults };
  }
}
let __f48RackParams = __f48ReadRack();
const /** @type {Set<import('../ts/live/drumRack').DrumRack>} */ __f48RackDevices = new Set(),
  /** @type {WeakMap<BaseAudioContext, WeakMap<GainNode, import('../ts/live/drumRack').DrumRack>>} */ __f48DrumRacks = new WeakMap();
/** @type {ReturnType<typeof setTimeout> | null} */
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
/** New settings for every rack; saved after a short rest. @param {any} params */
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
/** @type {Float32Array | null} */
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
const /** @type {WeakMap<BaseAudioContext, AudioBuffer>} */ __xenDrumHallIRs = new WeakMap();
function __xenDrumHallIR(/** @type {BaseAudioContext} */ ctx) {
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
/** @param {BaseAudioContext} ctx @param {AudioNode} dest @returns {import('../ts/live/drumRack').HallBranch} */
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
const /** @type {WeakMap<BaseAudioContext, WeakMap<AudioNode, import('../ts/live/drumRack').HallBranch>>} */ __xenDrumHallBuses = new WeakMap();
/** Hall of a bus without a rack. null = this context cannot fold. @param {BaseAudioContext} ctx @param {AudioNode} bus */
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
/** @param {BaseAudioContext} ctx @param {GainNode} destination @returns {import('../ts/live/drumRack').DrumRack} */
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
    pan = /** @type {Xen.PannerStage} */ (
      typeof __xenCreateBalancePanner === "function"
        ? __xenCreateBalancePanner(ctx, 0)
        : ctx.createStereoPanner()
    ),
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
  let /** @type {import('../ts/live/drumRack').PhaserBranch | null} */ phaser = null,
    /** @type {import('../ts/live/drumRack').PunchBranch | null} */ punch = null,
    /** @type {import('../ts/live/drumRack').RoomBranch | null} */ room = null,
    /** @type {import('../ts/live/drumRack').EchoBranch | null} */ echo = null,
    /** @type {import('../ts/live/drumRack').EchoGesture} */ echoMode = null,
    disposed = false,
    /** @type {ReturnType<typeof setTimeout> | null} */ disableTimer = null,
    /** @type {ReturnType<typeof setTimeout> | null} */ echoRetireTimer = null,
    lastParams = __f48RackParams;
  const ramp = (/** @type {AudioParam} */ param, /** @type {number} */ value) => __xenSmoothMixParam(param, value, ctx);
  const release = (/** @type {import('../ts/live/drumRack').RackBranch | null} */ branch) => {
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
  let /** @type {import('../ts/live/drumRack').HallBranch | null} */ hall = null;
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
  /** @param {import('../ts/live/drumRack').RackParams} params @param {boolean} glide false = set at once, the branch is new */
  const applyEcho = (params, glide) => {
    if (!echo) return;
    const now = ctx.currentTime,
      times = __xenDrumEchoTimes(params);
    const /** @type {[line: DelayNode, seconds: number][]} */ lines = [
      [echo.firstL, times.firstLeft],
      [echo.firstR, times.firstRight],
      [echo.delayL, times.left],
      [echo.delayR, times.right]
    ];
    const hold = (/** @type {AudioParam} */ param) => {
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
        const target = /** @type {import('../ts/live/drumRack').EchoBranch} */ (echo).targets.get(d) ?? d.delayTime.value;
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
  const /** @type {import('../ts/live/drumRack').DrumRack} */ device = {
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
      const /** @type {AudioContext} */ context = ensure();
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
function __f48BassSound(/** @type {Xen.LiveControls} */ { params, update }) {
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
                .../** @type {[label: string, key: string, min: number, max: number, step: number, def: number][]} */ ([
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
                ]).map(([label, key, min, max, step, def]) =>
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
  const labelRef = P.useRef(/** @type {HTMLSpanElement | null} */ (null)),
    barRef = P.useRef(/** @type {HTMLDivElement | null} */ (null));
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
  const next = /** @type {any} */ (im(grid)),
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
    field = P.useRef(/** @type {HTMLInputElement | null} */ (null)),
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
    const onKey = (/** @type {Xen.KeyInput} */ event) => {
      if (event.target !== field.current) return;
      if (event.key === "Enter") {
        event.preventDefault();
        latest.current.commit();
        /** @type {HTMLElement} */ (field.current).blur();
      } else if (event.key === "Escape") {
        latest.current.cancel();
        /** @type {HTMLElement} */ (field.current).blur();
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
/** Echo times as fractions of a bar, in groups. @type {[group: string, fractions: [num: number, den: number][]][]} */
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
    timer = P.useRef(/** @type {number | null} */ (null)),
    last = P.useRef(/** @type {number | null} */ (null)),
    live = P.useRef({ patchFor, update });
  live.current = { patchFor, update };
  const commit = P.useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    const v = last.current;
    if (v === null) return;
    last.current = null;
    const patch = live.current.patchFor(v);
    __xenDrumEchoReleaseOverlay(/** @type {(keyof import('../ts/live/drumRack').RackParams)[]} */ (Object.keys(patch)));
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
function __xenDrumEchoPanel(/** @type {Xen.LiveControls} */ { params, update }) {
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
    onPointerDown: (/** @type {Xen.PointerInput} */ event) => {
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
    onKeyDown: (/** @type {Xen.KeyInput} */ event) => {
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
      "Fifth 5:4",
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
      "Septuplet 7:6",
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
                  ...presets.map((/** @type {any[]} */ [label, patch]) =>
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
                                : { drumEchoMode: /** @type {Xen.LiveParams['drumEchoMode']} */ (id) }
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
                                  .../** @type {[warp: number, label: string][]} */ ([
                                    [0.5, "½"],
                                    [2 / 3, "⅔"],
                                    [0.75, "¾"],
                                    [1, "×1"],
                                    [4 / 3, "4/3"],
                                    [1.5, "3/2"],
                                    [2, "2"]
                                  ]).map(([w, label]) =>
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
function __f48DrumRack(/** @type {Xen.LiveControls} */ { params, update }) {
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
          ].map((/** @type {any[]} */ [label, kit, edge, softness, air, snap, phaser, distance, glue, drive, boom]) =>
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

