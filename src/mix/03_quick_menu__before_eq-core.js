/**
 * Quick Menu Core, Performance Presets & Nudge Feedback
 *
 * Part 1 of the Quick Menu runtime (split with 03b_one_shot_assignments_and_worker.js).
 * Manages Quick Rack preset catalogs, immediate live switching, and audio-owned nudge feedback.
 */
const __XenSongKinds = Object.freeze(["grid", "material", "rootFollow", "drum", "bass"]);
/* P7.38 — per-session Grid Profiles; tune ID and tile instance ID are separate. */
const __xenGridUid = () =>
  "grid-profile-" + (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2));
const __xenGridKey = (e) =>
  e?.kind === "grid"
    ? "grid\0" + (e.instanceId?.startsWith("legacy:") ? e.id : e.instanceId || e.id)
    : e.kind + "\0" + e.id;
const __xenGridCompatibleMode = (/** @type {string} */ tuningId, /** @type {string} */ mode) =>
  typeof Ka === "function" && !Ka(tuningId).some((m) => m.value === mode)
    ? "chromatic"
    : mode || "chromatic";
const __xenGridModeName = (/** @type {string | undefined} */ id) =>
  (typeof yF !== "undefined" ? yF : []).find((m) => m.value === id)?.label ||
  String(id || "Chromatic");
/** @param {any} raw @returns {import('../ts/live/quickRack').GridProfile & { bassConfig: import('../ts/live/bassSound').BassGridConfig }} */
function __xenGridProfile(raw) {
  const v = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const degrees = (a) =>
    [
      ...new Set(
        (Array.isArray(a) ? a : []).filter((n) => Number.isInteger(n) && n >= 0 && n < 256)
      )
    ].sort((a, b) => a - b);
  const offsets = Array.isArray(v.mainStepOffsets)
    ? v.mainStepOffsets
        .slice(0, 256)
        .map((x) => (Number.isFinite(Number(x)) ? Math.max(-120, Math.min(120, Number(x))) : 0))
    : [];
  const bc = __XenBassGrid.normalize(v.bassConfig);
  return {
    modeId: typeof v.modeId === "string" && v.modeId.length < 80 ? v.modeId : "chromatic",
    mainMutedDegrees: degrees(v.mainMutedDegrees),
    mainStepOffsets: offsets,
    bassEnabled: v.bassEnabled === true,
    bassConfig: { ...bc, bassUsesGrid: v.bassConfig?.bassUsesGrid !== false }
  };
}
/** Tiles from storage or from another part, checked and without doubles. Throws on anything unknown.
 * @param {any} value @returns {Xen.SessionItem[]} */
function __xenValidateQuickItems(value) {
  if (!Array.isArray(value)) throw Error("Invalid quick-access references.");
  // LR8: session inventory is independent of the pinned-library allowance.
  const takes = value.filter(
    (e) => e?.kind === "material" && String(e.id).startsWith("loop-rec-")
  ).length;
  if (value.length - takes > 240 || takes > 2000)
    throw Error("A constellation supports 240 pinned references and 2000 Session Takes.");
  const seen = new Set(),
    out = /** @type {Xen.SessionItem[]} */ ([]);
  for (const entry of value) {
    if (
      !entry ||
      Object.getPrototypeOf(entry) !== Object.prototype ||
      !["grid", "material", "rootFollow", "drum", "bass"].includes(entry.kind) ||
      typeof entry.id !== "string" ||
      !entry.id.trim() ||
      entry.id.length > 1024 ||
      typeof entry.name !== "string" ||
      entry.name.length > 1024
    )
      throw Error("Invalid quick-access reference.");
    if (entry.kind === "grid") {
      if (
        Object.keys(entry).some(
          (k) => !["kind", "id", "name", "instanceId", "gridProfile"].includes(k)
        )
      )
        throw Error("Invalid grid profile fields.");
      const instanceId =
        typeof entry.instanceId === "string" &&
        entry.instanceId.length > 0 &&
        entry.instanceId.length < 160
          ? entry.instanceId
          : "legacy:" + entry.id;
      const key = "grid\0" + instanceId;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        kind: "grid",
        id: entry.id,
        name: __xenStarterGridCanonicalName(instanceId, entry.name),
        instanceId,
        gridProfile: entry.gridProfile ? __xenGridProfile(entry.gridProfile) : null
      });
    } else {
      if (Object.keys(entry).some((k) => !["kind", "id", "name"].includes(k)))
        throw Error("Invalid quick-access reference.");
      const key = entry.kind + "\0" + entry.id;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ kind: entry.kind, id: entry.id, name: entry.name });
    }
  }
  return out;
}

/* P7.39.XX: Quickrack display preference, not a session parameter or a library edit.
   Both the Meta Menu and the live Quickrack use the same tiny external store. */
const __XenQuickDisplay = (() => {
  const KEY = "xensonar.quickrack.display-mode.v1",
    listeners = new Set();
  let mode = "symbol";
  try {
    if (localStorage.getItem(KEY) === "title") mode = "title";
  } catch {}
  return Object.freeze({
    snapshot: () => mode,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    /** @param {string} next */ set(next) {
      if ((next !== "symbol" && next !== "title") || next === mode) return false;
      mode = next;
      try {
        localStorage.setItem(KEY, next);
      } catch {}
      for (const fn of listeners) fn();
      return true;
    }
  });
})();
/* Preserve the title-as-identity view while using the musical metric for grid tunings.
   Bohlen-Pierce and Just Intonation are named systems; do not reduce BP to 13EDT. */
function __xenQuickShortTitle(entry) {
  const item = typeof entry === "string" ? { name: entry } : entry || {};
  const name = String(item.name || "").trim();
  if (item.kind === "material" && item.id?.startsWith("loop-rec-") && /^Loop \d+$/.test(name))
    return "L" + name.slice(5);
  if (item.kind === "grid") {
    const id = String(item.id || "")
      .trim()
      .toLowerCase();
    if (id === "bp" || /^bohlen\b.*pierce\b/i.test(name) || /^BP(?:$|[\s·:—-])/i.test(name))
      return "BP";
    if (id === "ji" || /^just\s+intonation\b/i.test(name) || /^JI(?:$|[\s·:—-])/i.test(name))
      return "JI";
    // Respect the Grid Workbench classification: customizing steps converts EDO/EDT
    // into CDO/CDT even if the original tuning ID still refers to equal division.
    const metric =
      name.match(/^(\d{1,3})[\s\u2010-\u2015-]*(edo|edt|cdo|cdt|cji)\b/i) ||
      id.match(/^(\d{1,3})(edo|edt|cdo|cdt|cji)$/i);
    if (metric) {
      const family = metric[2].toLowerCase();
      return metric[1] + family;
    }
  }
  return Array.from(name).slice(0, 5).join("") || "—";
}
/* N3.3: tuning is the tile identity; mute pattern is secondary information.
   If a saved mask differs from its named pattern, do not mislabel it as that mode. */
const __XenGridPatternAbbrev = Object.freeze({
  chromatic: "CHR",
  ionian: "ION",
  dorian: "DOR",
  ukr_dorian: "UDR",
  phrygian: "PHR",
  lydian: "LYD",
  mixolydian: "MIX",
  aeolian: "AEO",
  harmonic_minor: "HMI",
  chromatic_12: "C12",
  locrian: "LOC",
  bp_lambda: "BPL",
  bp_major: "BPD",
  bp_minor: "BPM"
});
function __xenQuickGridPatternShort(/** @type {import('../ts/live/quickRack').LibraryRef} */ entry) {
  if (entry?.kind !== "grid") return "";
  const mode = entry.gridProfile?.modeId || "chromatic";
  if (!Object.hasOwn(__XenGridPatternAbbrev, mode)) return "CUS";
  if (typeof Ka === "function" && !Ka(entry.id).some((item) => item.value === mode)) return "CUS";
  const assigned = entry.gridProfile?.mainMutedDegrees;
  if (Array.isArray(assigned) && typeof xF === "function") {
    const expected = xF(mode, entry.id),
      a = [...new Set(assigned)].sort((x, y) => x - y);
    if (a.length !== expected.length || a.some((degree, i) => degree !== expected[i])) return "CUS";
  }
  return __XenGridPatternAbbrev[mode];
}
/* Emoji text presentation is a preference, not a second icon identity.
   VS15 requests the monochrome/text glyph where the installed font has one. */
const __xenMuteTextIcon = Object.freeze({
  grid: "🪜\uFE0E",
  material: "📀\uFE0E",
  rootFollow: "♬",
  drum: "🥁\uFE0E",
  bass: "🎸\uFE0E"
});
/* END Quickrack display preference */
function __QuickColumns({ columns, render }) {
  return u.jsx("div", {
    className: "xen-quick-grid",
    children: __XenSongKinds.map((kind) =>
      u.jsx(
        "div",
        {
          className: "xen-quick-column",
          "data-xen-quick-column": kind,
          children: (columns[kind] || []).map((entry, index) => render(entry, index, kind))
        },
        kind
      )
    )
  });
}

/* P4C2 UI: semantic menu adapters, shared selections and source octave offsets. */
const __XenOctaves = (() => {
  let state = { particle: 0, wave: 0, keyboard: 0 };
  const listeners = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem("xensonar.source-octaves.v1") || "{}");
    for (const k of Object.keys(state))
      if (Number.isInteger(saved[k])) state[k] = Math.max(-3, Math.min(3, saved[k]));
  } catch {}
  return {
    snapshot: () => state,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    /** @param {string} lane */ factor: (lane) => 2 ** (state[lane] ?? 0),
    set(/** @type {string} */ lane, /** @type {number} */ value) {
      if (!(lane in state)) return;
      state = { ...state, [lane]: Math.max(-3, Math.min(3, value)) };
      if (typeof __XenNodalSurfaces !== "undefined") __XenNodalSurfaces.refreshPitch?.();
      try {
        localStorage.setItem("xensonar.source-octaves.v1", JSON.stringify(state));
      } catch {}
      for (const fn of listeners) fn();
    }
  };
})();
function __SourceOctave({ lane, title }) {
  const state = P.useSyncExternalStore(
      __XenOctaves.subscribe,
      __XenOctaves.snapshot,
      __XenOctaves.snapshot
    ),
    v = state[lane];
  return u.jsxs("span", {
    className: "xen-source-octave",
    children: [
      u.jsx("span", { children: "Oct" }),
      u.jsx("button", {
        type: "button",
        title: title + " one octave down",
        "aria-label": title + " octave down",
        disabled: v <= -3,
        onClick: () => __XenOctaves.set(lane, v - 1),
        children: "−"
      }),
      u.jsx("output", { "aria-label": title + " octave", children: v > 0 ? "+" + v : String(v) }),
      u.jsx("button", {
        type: "button",
        title: title + " one octave up",
        "aria-label": title + " octave up",
        disabled: v >= 3,
        onClick: () => __XenOctaves.set(lane, v + 1),
        children: "+"
      })
    ]
  });
}
/* P7.38.21: Material Track layering is a separate live state, NOT a new
   primary selection. Each audio source owns its own timing metadata and node.
   All streams share a bar reference but never share a loop duration/phase. */
const __XenMaterialLayers = (() => {
  let /** @type {readonly string[]} */ ids = Object.freeze([]),
    /** @type {readonly string[]} */ order = Object.freeze([]),
    /** @type {string | null} */ observedPrimary = null,
    listeners = new Set();
  let maxVoices = 3;
  try {
    const saved = Number(localStorage.getItem("xensonar.material.maxVoices.v1"));
    if (Number.isFinite(saved) && saved >= 3 && saved <= 6) maxVoices = Math.round(saved);
  } catch {}
  const maxExtras = () => Math.max(2, maxVoices - 1);
  const emit = () => {
    for (const f of listeners) f();
  };
  const touch = (/** @type {string} */ id) => {
    if (id) order = Object.freeze([...order.filter((x) => x !== id), id]);
  };
  const oldestFirst = (/** @type {string | undefined | null} */ primaryId, primaryMuted = false) => {
    const audible = [
      ...(primaryId && !primaryMuted ? [primaryId] : []),
      ...ids.filter((id) => id !== primaryId)
    ];
    const live = new Set(audible);
    return [...audible.filter((id) => !order.includes(id)), ...order.filter((id) => live.has(id))];
  };
  return Object.freeze({
    snapshot: () => ids,
    maxVoices: () => maxVoices,
    setMaxVoices(/** @type {number} */ n) {
      const next = Math.max(3, Math.min(6, Math.round(Number(n) || 3)));
      if (next === maxVoices) return maxVoices;
      maxVoices = next;
      if (ids.length > maxExtras()) {
        ids = Object.freeze(ids.slice(-maxExtras()));
        const live = new Set([observedPrimary, ...ids]);
        order = Object.freeze(order.filter((id) => live.has(id)));
      }
      emit();
      return maxVoices;
    },
    subscribe: (f) => (listeners.add(f), () => listeners.delete(f)),
    toggle(/** @type {string} */ id, /** @type {string[]} */ validIds, /** @type {string | undefined | null} */ primaryId) {
      if (!validIds.includes(id) || id === primaryId) return false;
      if (ids.includes(id)) {
        ids = Object.freeze(ids.filter((x) => x !== id));
        order = Object.freeze(order.filter((x) => x !== id));
      } else {
        if (ids.length >= maxExtras()) return false; // Primary + up to (maxVoices - 1) additional audible voices.
        ids = Object.freeze([...ids, id]);
        touch(id);
      }
      emit();
      return true;
    },
    restore(/** @type {string[] | readonly string[]} */ values, /** @type {string[]} */ allowed, /** @type {string | null} */ primaryId) {
      const next = [...new Set(values)]
        .filter((id) => allowed.includes(id) && id !== primaryId)
        .slice(0, maxExtras());
      const changed = next.length !== ids.length || next.some((id, i) => id !== ids[i]);
      ids = Object.freeze(next);
      const active = new Set([primaryId, ...next]);
      order = Object.freeze(order.filter((id) => active.has(id)));
      if (changed) emit();
    },
    oldestFirst,
    notePrimary(/** @type {string} */ id) {
      if (id && observedPrimary !== id) {
        observedPrimary = id;
        touch(id);
      }
    },
    restoreOrder(/** @type {string[] | undefined} */ values, /** @type {string | null} */ primaryId, primaryMuted = false) {
      const audible = [
        ...(primaryId && !primaryMuted ? [primaryId] : []),
        ...ids.filter((id) => id !== primaryId)
      ];
      const saved = Array.isArray(values)
        ? [...new Set(values)].filter((id) => audible.includes(id))
        : [];
      order = Object.freeze([...audible.filter((id) => !saved.includes(id)), ...saved]);
      observedPrimary = primaryId;
    },
    // LR9 and Non-Looper use the SAME canonical audible chronology.
    // Recorder auto-activation and manual Shift-activation must not diverge.
    autoPromote(/** @type {string} */ id, /** @type {string | undefined | null} */ primaryId, /** @type {boolean} */ primaryMuted, /** @type {string[]} */ validIds) {
      if (!validIds.includes(id)) return null;
      return oldestFirst(primaryId, primaryMuted)
        .filter((x) => x !== id && validIds.includes(x))
        .slice(-maxExtras());
    },
    restoreActivationOrder(values, primaryId, primaryMuted = false) {
      this.restoreOrder(values, primaryId, primaryMuted);
    },
    // A shift-click beyond maxVoices displaces only the oldest audible voice. It never
    // deletes a sample, a Quick-Rack tile, or a Session-owned WAV.
    rolloverKeep(/** @type {string} */ id, /** @type {string[]} */ validIds, /** @type {string | undefined | null} */ primaryId, /** @type {boolean} */ primaryMuted) {
      if (!validIds.includes(id) || id === primaryId || ids.includes(id)) return null;
      return oldestFirst(primaryId, primaryMuted)
        .filter((x) => x !== id && validIds.includes(x))
        .slice(-maxExtras());
    },
    touch,
    clear() {
      ids = Object.freeze([]);
      order = Object.freeze([]);
      observedPrimary = null;
      emit();
    },
    dropPrimary(/** @type {string} */ id) {
      if (ids.includes(id)) {
        ids = Object.freeze(ids.filter((value) => value !== id));
        emit();
      }
    },
    prune(/** @type {string[]} */ allowed) {
      const next = ids.filter((id) => allowed.includes(id));
      order = Object.freeze(order.filter((id) => allowed.includes(id)));
      if (next.length !== ids.length) {
        ids = Object.freeze(next);
        emit();
      }
    },
    has: (/** @type {string} */ id) => ids.includes(id)
  });
})();
function __xenMaterialPolyPlan(records, selectedId, /** @type {readonly string[]} */ secondaryIds) {
  const available = new Map(
    (records || []).filter((row) => row?.id && row.blob).map((row) => [row.id, row])
  );
  const unique = [...new Set(secondaryIds || [])];
  return unique
    .filter((id) => id !== selectedId && available.has(id))
    .map((id) => ({
      id,
      entry: available.get(id),
      bars: Math.max(1, Number(available.get(id).bars) || 1)
    }));
}
/* LR7 Material selection contract: a normal click on an INACTIVE tile
   replaces ALL active voices; clicking an already active tile toggles only
   that voice. Shift-click/right-click adds or removes a parallel voice up to
   THREE total. Loop-Rec session takes and library material behave identically. */
function __xenDrumSampleHover(/** @type {string} */ name) {
  return [
    (name || "Select sample") + " · If you need more slots, it’s no crime",
    "to drop percussive samples to a Melodic Loop project, which can",
    "then be used for Material Track or Root Follow Loop."
  ].join("\n");
}
function __xenQuickMaterialClickIntent({ kind, isSecondary, shift, isPrimary }) {
  if (kind !== "material") return "select";
  if (isSecondary) return "toggle-secondary";
  if (isPrimary) return "toggle-primary";
  return shift ? "toggle-secondary" : "select";
}
/* Primary voice gain state is separate from the Material bus mute.
   Muting the primary must NOT mute the parallel, polymetric voices. */
const __XenMaterialPrimarySwitch = (() => {
  let muted = false,
    /** @type {string | null} */ restoredSelection = null,
    listeners = new Set();
  const emit = () => {
    for (const callback of listeners) callback();
  };
  return Object.freeze({
    snapshot: () => muted,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    restore(/** @type {boolean} */ value, /** @type {string} */ selectedId) {
      restoredSelection = selectedId;
      this.setMuted(value);
    },
    selectionChanged(/** @type {string} */ id) {
      if (restoredSelection === id) {
        restoredSelection = null;
        return;
      }
      restoredSelection = null;
      this.reset();
    },
    toggle() {
      muted = !muted;
      emit();
      return muted;
    },
    reset() {
      if (muted) {
        muted = false;
        emit();
      }
    },
    setMuted(/** @type {boolean} */ value) {
      const next = !!value;
      if (muted !== next) {
        muted = next;
        emit();
      }
    }
  });
})();
/* P7.39.25: Per-source live trims, keyed by stable material ID, never by
   quickrack position. The primary voice uses the existing primary gain/pan;
   extras use per-source gain/pan. Song Save captures these owners explicitly. */
/* P7.39.31: time-preserving relative pitch for looped PCM and hybrid RFL bus.
   A native worklet keeps output frame time intact. This is a low-latency dual-head
   granular shifter; processing is bypassed at 0 cents. Do not use playbackRate.
   All implementation/caches are per AudioContext and per lane, not per note. */
/* RFL-PITCH-REENTRY-D1: opt-out, bounded correlation only; no PCM capture or new AudioNodes. */
const __XenRFLPitchReentryProbe = (() => {
  const max = 1800,
    events = [],
    connections = new Set();
  let dropped = 0,
    enabled = (() => {
      try {
        return new URLSearchParams(location.search).get("xenProbe") === "1";
      } catch {
        return false;
      }
    })(),
    seq = 0;
  const stamp = (/** @type {BaseAudioContext | null} */ ctx) => ({
    perfMs: performance.now(),
    iso: new Date().toISOString(),
    audioSec: ctx?.currentTime ?? null
  });
  function event(/** @type {string} */ type, detail = {}, ctx = /** @type {BaseAudioContext | null} */ (null)) {
    const row = { seq: ++seq, type, ...stamp(ctx), detail };
    if (events.length === max) {
      events.shift();
      dropped++;
    }
    events.push(row);
  }
  function attach(/** @type {BaseAudioContext} */ ctx, /** @type {AudioWorkletNode} */ node) {
    if (!node?.port) return () => {};
    const link = { ctx, node };
    connections.add(link);
    const onMessage = (e) => {
      const data = e?.data;
      if (data?.type === "xen-rfl-pitch-probe-report") event("rfl-prepost-pcm-metrics", data, ctx);
    };
    node.port.addEventListener("message", onMessage);
    node.port.start?.();
    try {
      node.port.postMessage({ type: "xen-rfl-pitch-probe", enabled });
    } catch {}
    event("rfl-pitch-worklet-connected", { sampleRate: ctx?.sampleRate ?? null, enabled }, ctx);
    return () => {
      connections.delete(link);
      try {
        node.port.removeEventListener("message", onMessage);
      } catch {}
      event("rfl-pitch-worklet-detached", {}, ctx);
    };
  }
  function setEnabled(/** @type {boolean} */ value) {
    const next = !!value;
    if (next === enabled) return enabled;
    enabled = next;
    event("probe-enabled", { enabled });
    for (const link of connections)
      try {
        link.node.port.postMessage({ type: "xen-rfl-pitch-probe", enabled });
      } catch {}
    return enabled;
  }
  function read() {
    return {
      schema: "xensonar-rfl-pitch-reentry-d1",
      version: 1,
      enabled,
      events: [...events],
      dropped,
      connectedPitchNodes: connections.size,
      recordingScope: "RFL bus after pan, before EQ; pitch-node input/output only; no PCM",
      limits:
        "Finite 1800-event ring; 250 ms worklet reports; pre/post step metrics are click candidates not proof of audible artifacts."
    };
  }
  // Distinguish physical canvas boundary crossings from the semantic RFL playfield gate.
  if (typeof document !== "undefined") {
    const boundary = (/** @type {string} */ name, /** @type {Xen.PointerInput} */ e) => {
      if (!enabled) return;
      const canvas = e.target?.closest?.("[data-xen-play-area]");
      if (!canvas || canvas.contains(e.relatedTarget)) return;
      event(name, { pointerType: e.pointerType || null, buttons: e.buttons ?? null });
    };
    document.addEventListener("pointerout", (e) => boundary("canvas-pointer-exit", e), {
      capture: true,
      passive: true
    });
    document.addEventListener("pointerover", (e) => boundary("canvas-pointer-enter", e), {
      capture: true,
      passive: true
    });
  }
  const api = Object.freeze({ event, attach, setEnabled, read, isEnabled: () => enabled });
  if (typeof globalThis !== "undefined") globalThis.__XenRFLPitchReentryProbe = api;
  return api;
})();
const __XenTimeStablePitch = (() => {
  /* @xen-minify-worklet */
  const code = `// Shared per AudioWorkletGlobalScope, not allocated per voice or render quantum.
// 4096 interpolated Hann intervals preserve the phase and complementary weights.
const XEN_PITCH_HANN=new Float32Array(4097);
for(let j=0;j<=4096;j++)XEN_PITCH_HANN[j]=.5-.5*Math.cos(2*Math.PI*j/4096);
class XenLaneShift extends AudioWorkletProcessor {
  constructor(options={}){super();this.materialWarmup=options.processorOptions?.materialWarmup===true;this.startAtFrame=options.processorOptions?.startAtFrame||0;this.size=32768;this.mask=this.size-1;this.buffers=[new Float32Array(this.size),new Float32Array(this.size)];this.write=0;this.filled=0;this.quietFrames=this.size;this.phase=0;this.cents=0;this.targetRatio=1;this.smoothed=1;this.wet=0;this.span=Math.max(128,Math.min(4096,Math.floor(sampleRate*.055)));this.base=this.span*.62+4;this.warmFrames=Math.ceil(this.base+this.span*.5)+2;this.probeEnabled=false;this.probeHave=[false,false];this.probeLastInput=new Float32Array(2);this.probeLastOutput=new Float32Array(2);
    this.probePeakIn=0;this.probePeakOut=0;this.probeStepIn=0;this.probeStepOut=0;
    this.probeStepInFrame=null;this.probeStepOutFrame=null;this.probeCandidateIn=0;this.probeCandidateOut=0;this.probeClipsIn=0;this.probeClipsOut=0;
    this.probeNextReportFrame=0;this.probeFrames=0;this.probeThreshold=.32;
    this.port.onmessage=e=>{const m=e.data;
      if(m?.type==='xen-rfl-pitch-probe'){
        this.probeEnabled=m.enabled===true;this.probeHave[0]=false;this.probeHave[1]=false;this.probeNextReportFrame=0;
        this.probeReset();return;
      }
      if(m&&Number.isFinite(m.cents)){const next=Math.max(-1200,Math.min(1200,m.cents));if(next!==this.cents){this.cents=next;this.targetRatio=Math.pow(2,next/1200)}}
    };}
  probeReset(){this.probePeakIn=0;this.probePeakOut=0;this.probeStepIn=0;this.probeStepOut=0;
    this.probeStepInFrame=null;this.probeStepOutFrame=null;this.probeCandidateIn=0;this.probeCandidateOut=0;
    this.probeClipsIn=0;this.probeClipsOut=0;this.probeFrames=0;}
  probeSample(channel,input,output,frame){
    const ch=Math.min(1,channel), ai=Math.abs(input),ao=Math.abs(output);
    if(ai>this.probePeakIn)this.probePeakIn=ai;if(ao>this.probePeakOut)this.probePeakOut=ao;
    if(ai>=.995)this.probeClipsIn++;if(ao>=.995)this.probeClipsOut++;
    if(this.probeHave[ch]){
      const di=Math.abs(input-this.probeLastInput[ch]),doo=Math.abs(output-this.probeLastOutput[ch]);
      if(di>this.probeStepIn){this.probeStepIn=di;this.probeStepInFrame=frame;}
      if(doo>this.probeStepOut){this.probeStepOut=doo;this.probeStepOutFrame=frame;}
      if(di>=this.probeThreshold)this.probeCandidateIn++;
      if(doo>=this.probeThreshold)this.probeCandidateOut++;
    }
    this.probeLastInput[ch]=input;this.probeLastOutput[ch]=output;this.probeHave[ch]=true;
  }
  probeFlush(frame,n){
    if(!this.probeEnabled)return;
    this.probeFrames+=n;
    if(frame===null||frame===undefined)return;
    if(!this.probeNextReportFrame)this.probeNextReportFrame=frame+Math.max(128,Math.round(sampleRate*.25));
    if(frame+n<this.probeNextReportFrame)return;
    // No PCM leaves the processor; metrics are a bounded scalar summary.
    this.port.postMessage({type:'xen-rfl-pitch-probe-report',atAudioSec:(frame+n)/sampleRate,
      frameStart:frame,frameEnd:frame+n,framesMeasured:this.probeFrames,cents:this.cents,
      inputPeak:this.probePeakIn,outputPeak:this.probePeakOut,inputMaxStep:this.probeStepIn,outputMaxStep:this.probeStepOut,
      inputMaxStepAudioSec:this.probeStepInFrame===null?null:this.probeStepInFrame/sampleRate,
      outputMaxStepAudioSec:this.probeStepOutFrame===null?null:this.probeStepOutFrame/sampleRate,
      inputJumpCandidates:this.probeCandidateIn,outputJumpCandidates:this.probeCandidateOut,
      inputNearFullScaleSamples:this.probeClipsIn,outputNearFullScaleSamples:this.probeClipsOut,
      threshold:this.probeThreshold,wet:this.wet,ratio:this.smoothed});
    this.probeNextReportFrame=frame+n+Math.max(128,Math.round(sampleRate*.25));this.probeReset();
  }
  process(inputs,outputs){const ins=inputs[0]||[],out=outputs[0]||[];if(!out.length)return true;const n=out[0].length,span=this.span,base=this.base;
   const ratio=this.targetRatio;
   const __xenProbeFrame=typeof currentFrame==='number'?currentFrame:null;
   // Exact native pass-through, no trig or granular CPU while at zero pitch.
   const warming=this.materialWarmup&&this.filled<this.warmFrames;
   if(warming||(Math.abs(this.cents)<.05&&this.wet<.0001&&Math.abs(this.smoothed-1)<.0002)){
    // WORKLET-FUSE-01: block copy instead of a per-sample, per-channel JS loop when no probe listens.
    // Same result as the loop below: output = input, ring buffer gets the same samples, NaN -> 0.
    if(!this.probeEnabled){
     const w=this.write,first=Math.min(n,this.size-w);
     let anyNonZero=false;
     for(let ch=0;ch<out.length;ch++){
      const input=ins.length>ch?ins[ch]:(ins.length===1?ins[0]:null),o=out[ch];
      if(!input){o.fill(0)}
      else if(input.length<n){for(let i=0;i<n;i++){const v=input[i]||0;o[i]=v;if(v!==0)anyNonZero=true}}
      else{o.set(input.length===n?input:input.subarray(0,n));for(let i=0;i<n;i++){const v=o[i];if(v!==v)o[i]=0;else if(v!==0)anyNonZero=true}}
     }
     if(anyNonZero){
      this.quietFrames=0;
      for(let ch=0;ch<out.length;ch++){const o=out[ch],buf=this.buffers[ch===0?0:1];buf.set(first===n?o:o.subarray(0,first),w);if(first<n)buf.set(o.subarray(first),0)}
     }else if(this.quietFrames<this.size){
      for(let ch=0;ch<out.length;ch++){const buf=this.buffers[ch===0?0:1];buf.fill(0,w,w+first);if(first<n)buf.fill(0,0,n-first)}
      this.quietFrames=Math.min(this.size,this.quietFrames+n);
     }
     this.write=(w+n)&this.mask;
    }else{this.quietFrames=0;
    for(let i=0;i<n;i++){for(let ch=0;ch<out.length;ch++){const input=ins.length>ch?ins[ch]:(ins.length===1?ins[0]:null),dry=input?input[i]||0:0;out[ch][i]=dry;if(this.probeEnabled)this.probeSample(ch,dry,dry,__xenProbeFrame===null?null:__xenProbeFrame+i);this.buffers[ch===0?0:1][this.write]=dry;}this.write=(this.write+1)&this.mask;}}const frame=typeof currentFrame==='number'?currentFrame:0;this.filled=Math.min(this.size,this.filled+Math.max(0,n-Math.max(0,this.startAtFrame-frame)));this.probeFlush(__xenProbeFrame,n);return true;
   }
   const wanted=Math.abs(this.cents)>.05?1:0;
   for(let i=0;i<n;i++){
    this.smoothed+= (ratio-this.smoothed)*.0017;
    const delta=this.smoothed-1;
    // pitch conversion by moving two periodic read-heads in a delay ring;
    // output sample count never changes and each loop retains its bar duration.
    this.phase+=delta/span;if(this.phase<0)this.phase+=1;if(this.phase>=1)this.phase-=1;
    const phase0=this.phase,phase1=(phase0+.5)%1;
    const d0=base-(phase0-.5)*span,d1=base-(phase1-.5)*span;
    // One table interpolation per sample (shared across channels).
    const u=phase0*4096,k=u|0,blend=u-k;
    const w0=XEN_PITCH_HANN[k]+(XEN_PITCH_HANN[k+1]-XEN_PITCH_HANN[k])*blend,w1=1-w0;
    this.wet+= (wanted-this.wet)*.0024;
    // These read locations depend only on the shared ring clock, never channel PCM.
    let i0=0,i1=0,f0=0,f1=0;
    if(this.wet>.0001){const p0=this.write-d0,p1=this.write-d1;i0=Math.floor(p0);f0=p0-i0;i1=Math.floor(p1);f1=p1-i1;}
    for(let ch=0;ch<out.length;ch++){
      const input=ins.length>ch?ins[ch]:(ins.length===1?ins[0]:null),dry=input?input[i]||0:0;
      const buf=this.buffers[ch===0?0:1];buf[this.write]=dry;
      let shifted=dry;
      if(this.wet>.0001){const a0=buf[i0&this.mask],a1=buf[i1&this.mask];shifted=(a0+(buf[(i0+1)&this.mask]-a0)*f0)*w0+(a1+(buf[(i1+1)&this.mask]-a1)*f1)*w1;}
      out[ch][i]=dry*(1-this.wet)+shifted*this.wet;if(this.probeEnabled)this.probeSample(ch,dry,out[ch][i],__xenProbeFrame===null?null:__xenProbeFrame+i);
    }
    this.write=(this.write+1)&this.mask;
   }this.quietFrames=0;this.filled=Math.min(this.size,this.filled+n);this.probeFlush(__xenProbeFrame,n);return true;
  }
 }
 registerProcessor('xen-lane-time-pitch-v1',XenLaneShift);`;
  const contexts = new WeakMap();
  // Reuse C11's proven scheme order for standalone file:// builds: data: first,
  // blob: fallback. A rejected attempt must never poison this AudioContext forever.
  /** @type {Record<string, any>} */
  const diagnostics = {
    version: 1,
    loader: "xen-lane-time-pitch-v1",
    state: "idle",
    via: null,
    /** @type {{ scheme: string; result: string }[]} */ attempts: [],
    material: {}
  };
  if (typeof globalThis !== "undefined") globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__ = diagnostics;
  function ensure(/** @type {BaseAudioContext | null | undefined} */ ctx) {
    if (!ctx?.audioWorklet || typeof AudioWorkletNode === "undefined") {
      diagnostics.state = "unavailable";
      diagnostics.reason = "audioWorklet/AudioWorkletNode missing";
      return Promise.resolve(false);
    }
    let task = contexts.get(ctx);
    if (task) return task;
    task = (async () => {
      const isFile = typeof location !== "undefined" && location.protocol === "file:";
      const schemes = isFile ? ["data", "blob"] : ["blob", "data"];
      diagnostics.state = "loading";
      diagnostics.attempts = [];
      diagnostics.via = null;
      for (const scheme of schemes) {
        let /** @type {string | null} */ url = null;
        try {
          diagnostics.attempts.push({ scheme, result: "started" });
          if (scheme === "data")
            url = "data:application/javascript;charset=utf-8," + encodeURIComponent(code);
          else url = URL.createObjectURL(new Blob([code], { type: "application/javascript" }));
          await ctx.audioWorklet.addModule(url);
          diagnostics.attempts[diagnostics.attempts.length - 1].result = "loaded";
          diagnostics.state = "ready";
          diagnostics.via = scheme;
          delete diagnostics.reason;
          return true;
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          diagnostics.attempts[diagnostics.attempts.length - 1].result = "failed";
          diagnostics.attempts[diagnostics.attempts.length - 1].reason = reason;
        } finally {
          if (scheme === "blob" && url)
            try {
              URL.revokeObjectURL(url);
            } catch {}
        }
      }
      diagnostics.state = "unavailable";
      diagnostics.reason = diagnostics.attempts.map((a) => a.scheme + ": " + a.reason).join(" | ");
      console.warn(
        "[xensonar][lane-pitch] both Worklet module URL schemes failed:",
        diagnostics.reason
      );
      return false;
    })();
    contexts.set(ctx, task);
    task.then(
      (ok) => {
        if (!ok && contexts.get(ctx) === task) contexts.delete(ctx);
      },
      () => {
        if (contexts.get(ctx) === task) contexts.delete(ctx);
      }
    );
    return task;
  }
  function create(/** @type {BaseAudioContext} */ ctx, cents = 0, materialWarmup = true, startAtSec = 0) {
    try {
      try {
        globalThis.__XenRenderMonitor?.mark("pitch-node-create", { material: materialWarmup }, ctx);
      } catch {}
      const node = new AudioWorkletNode(ctx, "xen-lane-time-pitch-v1", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        channelCount: 2,
        channelCountMode: "explicit",
        channelInterpretation: "speakers",
        processorOptions: {
          materialWarmup,
          startAtFrame: Math.ceil(Math.max(0, startAtSec) * ctx.sampleRate)
        }
      });
      tune(node, cents);
      return node;
    } catch (error) {
      console.warn("[xensonar][lane-pitch] cannot create", error);
      return null;
    }
  }
  const tune = (/** @type {AudioWorkletNode} */ node, /** @type {number} */ cents) => {
    if (!node || !Number.isFinite(cents)) return;
    const target = Math.max(-1200, Math.min(1200, cents));
    if (node.__xenPitchCents === target) return;
    try {
      node.port.postMessage({ cents: target });
      node.__xenPitchCents = target;
    } catch {}
  };
  // P9-C3: every pitch lane warms its delay history before the wet crossfade.
  // This includes RFL's shared bus, which can be inserted at nonzero pitch.
  const createMaterial = (/** @type {AudioContext} */ ctx, cents = 0, startAtSec = 0) => create(ctx, cents, true, startAtSec);
  return Object.freeze({ ensure, create, createMaterial, tune });
})();
/* One Root Follow pitch offset for the entire Root Follow output (synthetic
   and PCM parts together), independent of every Material and Bass pitch. */
const __XenRootFollowPitch = (() => {
  let cents = 0,
    listeners = new Set(),
    devices = new Set();
  function set(/** @type {number} */ raw) {
    if (!Number.isFinite(raw)) return;
    const next = Math.max(-1200, Math.min(1200, raw));
    if (next === cents) return;
    __XenRFLPitchReentryProbe.event(
      "rfl-pitch-set",
      { previousCents: cents, nextCents: next },
      devices.values().next().value?.ctx
    );
    cents = next;
    for (const item of devices) __XenTimeStablePitch.tune(item.node, cents);
    for (const cb of listeners) cb();
  }
  function register(/** @type {BaseAudioContext} */ ctx, /** @type {AudioWorkletNode} */ node) {
    const device = { ctx, node };
    devices.add(device);
    const offProbe = __XenRFLPitchReentryProbe.attach(ctx, node);
    __XenTimeStablePitch.tune(node, cents);
    return () => {
      offProbe();
      devices.delete(device);
    };
  }
  return Object.freeze({
    snapshot: () => cents,
    subscribe: (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    set,
    register
  });
})();

/* P3: Beat-relative Attack for the RFL and Bass timing machines.
   Same live gesture as Material, but neither lane borrows Material's PCM phase. */
const __XenAttackLanes = (() => {
  let state = Object.freeze({ bass: 0, rootFollow: 0 }),
    listeners = new Set();
  const snapshot = () => state;
  const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
  function set(/** @type {string} */ lane, /** @type {number} */ raw) {
    if (!Object.hasOwn(state, lane) || !Number.isFinite(raw)) return;
    const value = Math.max(-2, Math.min(2, raw));
    if (value === state[lane]) return;
    state = Object.freeze({ ...state, [lane]: value });
    for (const cb of listeners) cb();
  }
  function seconds(/** @type {string} */ lane, /** @type {number} */ bpm) {
    return ((state[lane] ?? 0) * 60) / Math.max(40, Number(bpm) || 108);
  }
  function bassHorizon(/** @type {number} */ bpm) {
    const step = 60 / Math.max(40, Number(bpm) || 108) / 4;
    const standard = Math.max(0.36, Math.min(0.72, step * 6));
    return Math.max(standard, Math.max(0, -seconds("bass", bpm)) + 0.16);
  }
  function phaseRfl(runtime, now, /** @type {number} */ cycleSec, bpm) {
    if (!Number.isFinite(runtime.transportAnchor ?? NaN)) {
      /* LIVE-TEMPO-01: the bar line of the Live Room tempo map (the classic formula when no ramp has run) */
      runtime.transportAnchor = __XenLiveTempo.alignBar(now + 0.02, cycleSec, bpm);
      runtime.__xenAttackAppliedSec = 0;
    }
    const next = seconds("rootFollow", bpm),
      prior = runtime.__xenAttackAppliedSec ?? 0;
    const delta = next - prior;
    if (Math.abs(delta) > 1e-9) {
      runtime.transportAnchor += delta;
      if (Number.isFinite(runtime.nextSliceStart ?? NaN)) runtime.nextSliceStart += delta;
    }
    runtime.__xenAttackAppliedSec = next;
  }
  return Object.freeze({ snapshot, subscribe, set, seconds, bassHorizon, phaseRfl });
})();
/* LIVE-CONTROL14: UI observation and storage run at bounded control rate.
 * Runtime snapshots and AudioParam owners remain synchronous. No note queue. */
function __xenControlNotifier(listeners) {
  let /** @type {number | null} */ timer = null;
  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
  const now = () => {
    cancel();
    for (const fn of listeners) fn();
  };
  const queue = () => {
    if (timer === null) timer = setTimeout(now, 16);
  };
  return { now, queue, cancel };
}
function __xenCreateControlPersistence(commit, /** @type {string[]} */ keys) {
  const allowed = new Set(keys);
  let /** @type {Xen.LiveParams | null} */ previous = null,
    /** @type {Xen.LiveParams | null} */ pending = null,
    /** @type {number | null} */ timer = null;
  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    pending = null;
  };
  const flush = () => {
    const latest = pending;
    cancel();
    if (latest) commit(latest);
  };
  if (typeof window !== "undefined") window.addEventListener?.("pagehide", flush);
  return (/** @type {Xen.LiveParams} */ state) => {
    // Preview state must never become a delayed write after preview ends.
    if (typeof __f351PreviewActive !== "undefined" && __f351PreviewActive) {
      cancel();
      previous = state;
      return;
    }
    let changed = false,
      controls = previous !== null;
    if (previous)
      for (const key in state) {
        if (!Object.hasOwn(state, key) || Object.is(state[key], previous[key])) continue;
        changed = true;
        if (!allowed.has(key)) controls = false;
      }
    if (controls && changed)
      for (const key in previous)
        if (Object.hasOwn(previous, key) && !Object.hasOwn(state, key)) {
          controls = false;
          break;
        }
    controls = controls && changed;
    previous = state;
    if (controls) {
      pending = state;
      if (timer === null) timer = setTimeout(flush, 80);
      return;
    }
    // A discrete/session update is a barrier: commit its coherent latest state now.
    cancel();
    commit(state);
  };
}
/* R2: VoiceMix as a factory. The Live Room keeps its single instance
   (__XenMaterialVoiceMix, keyed by material ID, persisted by Song Save);
   Room IV creates its own instance keyed by clip/track ID. */
function __xenCreateMaterialVoiceMix() {
  const neutral = Object.freeze({
    volume: 1,
    pan: 0,
    pitch: 0,
    att: 0,
    attApplied: 0,
    nudgeMode: "granular",
    nudgeFeel: "soft"
  });
  let state = Object.freeze({}),
    listeners = new Set(),
    attTimers = new Map(),
    transports = new Map(),
    revisions = new Map(),
    pending = new Map(),
    gestures = new Set();
  const invalidate = (/** @type {string} */ id) => {
    revisions.set(id, (revisions.get(id) ?? 0) + 1);
    for (const key of pending.keys()) if (key.id === id) pending.delete(key);
  };
  const isSettling = (/** @type {import('../ts/live/quickRack').LibraryRef[]} */ items) => {
    const ids = items
      ? new Set(items.filter((item) => item?.kind === "material").map((item) => item.id))
      : null;
    return (
      [...gestures].some(
        (id) =>
          (!ids || ids.has(id)) && get(id).nudgeMode === "vinyl" && get(id).nudgeFeel === "hard"
      ) || [...pending.keys()].some((key) => !ids || ids.has(key.id))
    );
  };
  const uiListeners = new Set(),
    uiNotify = __xenControlNotifier(uiListeners);
  const snapshot = () => state,
    subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
  const subscribeUi = (fn) => (uiListeners.add(fn), () => uiListeners.delete(fn));
  const notify = (continuous = false) => {
    for (const fn of listeners) fn();
    if (continuous) uiNotify.queue();
    else uiNotify.now();
  };
  const get = (/** @type {string | undefined} */ id, source = state) => source?.[String(id ?? "")] ?? neutral;
  function set(/** @type {string} */ id, /** @type {string} */ field, /** @type {number} */ raw, /** @type {string=} */ interaction) {
    if (
      typeof id !== "string" ||
      !id ||
      !["volume", "pan", "pitch", "att"].includes(field) ||
      !Number.isFinite(raw)
    )
      return;
    const value =
      field === "volume"
        ? Math.max(0, Math.min(1.5, raw))
        : field === "pan"
          ? Math.max(-1, Math.min(1, raw))
          : field === "pitch"
            ? Math.max(-1200, Math.min(1200, raw))
            : Math.max(-64, Math.min(64, raw));
    const before = get(id);
    if (before[field] === value) return;
    state = Object.freeze({ ...state, [id]: Object.freeze({ ...before, [field]: value }) });
    notify(field === "volume" || field === "pan");
    if (field === "att") {
      invalidate(id);
      clearTimeout(attTimers.get(id));
      const owners = transports.get(id);
      if (owners?.size) {
        attTimers.delete(id);
        for (const owner of owners) owner.target(value, interaction);
        if (interaction === "drag" && get(id).nudgeFeel === "hard" && get(id).nudgeMode !== "vinyl")
          __XenNudgeFeedback.preview(id, value);
        return;
      }
      // UI tracks fingers immediately, while onset rephase is coalesced to avoid
      // repeated decoder work or audio restarts during a continuous drag.
      attTimers.set(
        id,
        setTimeout(() => {
          attTimers.delete(id);
          const current = get(id);
          if (current.attApplied === current.att) return;
          state = Object.freeze({
            ...state,
            [id]: Object.freeze({ ...current, attApplied: current.att })
          });
          notify();
        }, 85)
      );
    }
  }
  function setMode(/** @type {string} */ id, /** @type {string} */ mode) {
    if (!id || !["granular", "vinyl"].includes(mode)) return;
    const before = get(id);
    if (before.nudgeMode === mode) return;
    invalidate(id);
    __XenNudgeFeedback.endPreview(id, true);
    state = Object.freeze({ ...state, [id]: Object.freeze({ ...before, nudgeMode: mode }) });
    for (const owner of transports.get(id) ?? []) owner.mode(mode);
    notify();
  }
  function registerTransport(/** @type {string} */ id, owner) {
    let owners = transports.get(id);
    if (!owners) {
      owners = new Set();
      transports.set(id, owners);
    }
    owners.add(owner);
    clearTimeout(attTimers.get(id));
    attTimers.delete(id);
    owner.target(get(id).att, "restore");
    owner.mode(get(id).nudgeMode);
    owner.feel?.(get(id).nudgeFeel);
    return () => {
      invalidate(id);
      gestures.delete(id);
      owners.delete(owner);
      owner.releaseMotion?.();
      if (!owners.size) transports.delete(id);
    };
  }
  function beginGesture(/** @type {string} */ id, /** @type {string} */ interaction) {
    if (interaction !== "drag") return;
    gestures.add(id);
    invalidate(id);
    for (const owner of transports.get(id) ?? []) owner.beginGesture?.("drag");
  }
  function endGesture(/** @type {string} */ id, /** @type {string} */ interaction) {
    if (interaction !== "drag") return;
    gestures.delete(id);
    const revision = revisions.get(id) ?? 0,
      owners = [...(transports.get(id) ?? [])],
      canonical = owners[owners.length - 1];
    for (const owner of owners) {
      const result = owner.endGesture?.("drag");
      if (
        owner !== canonical ||
        get(id).nudgeMode !== "vinyl" ||
        get(id).nudgeFeel !== "hard" ||
        !result?.then
      ) {
        if (result?.then) Promise.resolve(result).catch(() => {});
        continue;
      }
      const key = { id };
      const task = Promise.resolve(result)
        .then((attack) => {
          if (
            !Number.isFinite(attack) ||
            (revisions.get(id) ?? 0) !== revision ||
            !transports.get(id)?.has(owner)
          )
            return;
          const current = get(id);
          state = Object.freeze({ ...state, [id]: Object.freeze({ ...current, att: attack }) });
          notify();
        })
        .catch(() => {})
        .finally(() => pending.delete(key));
      pending.set(key, task);
    }
    __XenNudgeFeedback.endPreview(id);
  }
  function setFeel(/** @type {string} */ id, /** @type {string} */ feel) {
    if (!id || !["soft", "hard"].includes(feel)) return;
    const before = get(id);
    if (before.nudgeFeel === feel) return;
    invalidate(id);
    if (feel !== "hard") __XenNudgeFeedback.endPreview(id, true);
    state = Object.freeze({ ...state, [id]: Object.freeze({ ...before, nudgeFeel: feel }) });
    for (const owner of transports.get(id) ?? []) owner.feel?.(feel);
    notify();
  }
  // P0 SONG PERFORMANCE: commit one coherent mixer snapshot on song activation.
  // The ordinary set()/drag path is deliberately unchanged (no extra storage writes).
  function restoreSession(/** @type {import('../ts/live/quickRack').LibraryRef[]} */ items, values = {}) {
    const next = { ...state };
    for (const item of items || []) {
      if (item?.kind !== "material") continue;
      const id = item.id,
        raw = values?.[id] ?? neutral;
      gestures.delete(id);
      invalidate(id);
      clearTimeout(attTimers.get(id));
      attTimers.delete(id);
      __XenNudgeFeedback.endPreview(id, true);
      const bounded = (/** @type {string} */ field, /** @type {number} */ low, /** @type {number} */ high, /** @type {number} */ defaultValue) =>
        Number.isFinite(raw[field]) ? Math.min(high, Math.max(low, raw[field])) : defaultValue;
      const cfg = Object.freeze({
        volume: bounded("volume", 0, 1.5, 1),
        pan: bounded("pan", -1, 1, 0),
        pitch: bounded("pitch", -1200, 1200, 0),
        att: Number.isFinite(raw.att) ? raw.att : 0,
        attApplied: Number.isFinite(raw.att) ? raw.att : 0,
        nudgeMode: raw.nudgeMode === "vinyl" ? "vinyl" : "granular",
        nudgeFeel: raw.nudgeFeel === "hard" ? "hard" : "soft"
      });
      next[id] = cfg;
      for (const owner of transports.get(id) ?? []) {
        owner.mode(cfg.nudgeMode);
        owner.feel?.(cfg.nudgeFeel);
        owner.target(cfg.att, "restore");
      }
    }
    state = Object.freeze(next);
    notify();
  }
  // DJ-CUE-01: transport messages (loop roll) for the voice's phase worklet. Returns how many players took it.
  function transport(id, msg) {
    let n = 0;
    for (const owner of transports.get(id) ?? [])
      if (typeof owner.transport === "function") {
        owner.transport(msg);
        n++;
      }
    return n;
  }
  return Object.freeze({
    get,
    snapshot,
    subscribe,
    subscribeUi,
    set,
    setMode,
    setFeel,
    beginGesture,
    endGesture,
    registerTransport,
    restoreSession,
    isSettling,
    transport
  });
}
const __XenMaterialVoiceMix = __xenCreateMaterialVoiceMix();
/* P9-N3: material PCM phase owner. No UI/render timer owns audio motion. */
const __XenMaterialPhase = (() => {
  /* @xen-minify-worklet */
  const code = "/* LIVE-TEMPO-01: Live Room tempo map for a gliding loop: tempo at time t / the loop's own tempo (no allocation) */\nfunction xenPhaseWarpRate(w,t){const S=w.segs;for(let j=S.length-1;j>=0;j--){const s=S[j];if(t>=s.t0)return (t>=s.t1?s.to:s.k===0?s.f:s.f*Math.exp(s.k*(t-s.t0)/60))/w.key}return w.base/w.key}\n/* Material phase transport. Audio-time motion, bounded forward rates, per-lane PCM.\n * User pitch remains downstream. Idle and Vinyl use the direct PCM reader;\n * Granular motion uses two overlapping, phase-aligned Hann readers.\n */\nclass XenHardPhaseMotion {\n constructor(attack=0){this.phase=-attack;this.target=-attack;this.rate=1;this.velocity=0;this.lastGesture=-1;this.lastTime=0;this.active=false;this.dragging=false;this.clicking=false;}\n targetAttack(attack,time,interaction){\n  const target=interaction==='restore'?-attack:-Math.max(-64,Math.min(64,attack));\n  if(interaction==='drag'){\n   // Follow the thumb's absolute position, not a second lagging transport.\n   this.dragging=true;this.clicking=false;this.phase=this.target=target;\n   this.rate=1;this.velocity=0;this.active=true;this.lastGesture=time;return;\n  }\n  if(interaction==='click'){\n   this.dragging=false;this.clicking=true;this.target=target;\n   this.active=Math.abs(this.target-this.phase)>1e-9;this.lastGesture=time;\n   return;\n  }\n  this.dragging=false;this.clicking=false;\n  if(target===this.target)return;\n  const dt=this.lastGesture<0?.08:Math.max(.012,Math.min(.5,time-this.lastGesture));\n  this.velocity=Math.max(-16,Math.min(16,(target-this.target)/dt));\n  this.target=target;this.lastGesture=time;this.active=true;\n }\n step(dt,bpm,time){\n  if(!this.active)return 1;\n  if(this.dragging){this.rate=1;return 1;}\n  const beat=60/Math.max(40,Math.min(240,bpm));\n  if(this.clicking){\n   // One fixed, bounded travel velocity for a rail click, independent of distance.\n   const remain=this.target-this.phase;\n   if(Math.abs(remain)<1e-12){this.phase=this.target;this.active=this.clicking=false;this.rate=1;return 1;}\n   const signedSpeed=remain>0?.5:-.5;\n   const delta=Math.sign(remain)*Math.min(Math.abs(remain),Math.abs(signedSpeed)*dt/beat);\n   this.phase+=delta;this.rate=1+delta*beat/dt;\n   if(Math.abs(this.target-this.phase)<1e-12){this.phase=this.target;this.active=this.clicking=false;}\n   this.lastTime=time;return this.rate;\n  }\n  const error=(this.target-this.phase)*beat;\n  const speed=Math.min(1,Math.abs(this.velocity)/8),accel=8+speed*12;\n  const feed=this.velocity*beat*.22*Math.exp(-Math.max(0,time-this.lastGesture)/.07);\n  const brake=Math.sqrt(Math.max(0,2*accel*Math.abs(error)));\n  let desired=Math.max(-brake,Math.min(brake,error*10+feed));\n  desired=Math.max(-.5,Math.min(1,desired));\n  const delta=Math.max(-accel*dt,Math.min(accel*dt,1+desired-this.rate));this.rate+=delta;\n  const movement=(this.rate-1)*dt/beat;\n  if(Math.sign(movement)===Math.sign(this.target-this.phase)&&Math.abs(movement)>=Math.abs(this.target-this.phase)){\n   this.phase=this.target;this.rate=1;this.active=false;\n  }else{\n   this.phase+=movement;\n   if(Math.abs(this.target-this.phase)<1e-7&&Math.abs(this.rate-1)<1e-4){this.phase=this.target;this.rate=1;this.active=false;}\n  }\n  this.lastTime=time;return this.rate;\n }\n}\n\n/* Hard Vinyl: continuous sample-rate playback follows thumb velocity.\n * The user supplies a live phase-offset target. Every audio sample advances\n * the ONE PCM playhead by the signed rate, including reverse movement.\n * No pointer-message phase teleport and no second competing PCM reader.\n */\nclass XenVinylScratchMotion extends XenHardPhaseMotion {\n beginDrag(time){\n  this.dragging=true;this.clicking=false;this.active=true;\n  this.target=this.phase;this.rate=1;this.velocity=0;this.lastGesture=time;\n }\n targetAttack(attack,time,interaction){\n  if(interaction==='drag'){\n   this.dragging=true;this.clicking=false;this.active=true;\n   this.target=-Math.max(-64,Math.min(64,attack));this.lastGesture=time;\n   return;\n  }\n  super.targetAttack(attack,time,interaction);\n }\n endDrag(){\n  this.dragging=false;this.clicking=false;this.active=false;\n  // Let go of the record: resume base speed at its *reached* PCM position.\n  this.target=this.phase;this.rate=1;this.velocity=0;\n }\n step(dt,bpm,time){\n  if(!this.dragging)return super.step(dt,bpm,time);\n  const beat=60/Math.max(40,Math.min(240,bpm));\n  const error=this.target-this.phase;\n  if(Math.abs(error)<1e-10){this.phase=this.target;this.rate=1;return 1;}\n  // 8 ms hand-following time scale. Pitch deviation includes reverse playback;\n  // the bounded slew avoids instantaneous rate changes within one audio sample.\n  const desired=1+Math.max(-4,Math.min(4,error*beat/.008));\n  const nextRate=this.rate+Math.max(-1500*dt,Math.min(1500*dt,desired-this.rate));\n  let movement=(this.rate+nextRate-2)*.5*dt/beat;\n  const arrived=Math.abs(movement)>=Math.abs(error)&&Math.sign(movement)===Math.sign(error);\n  if(arrived)movement=error;\n  this.phase+=movement;\n  const actualRate=1+movement*beat/dt;\n  this.rate=arrived?1:nextRate;\n  this.lastTime=time;\n  return actualRate;\n }\n}\n\n/* N3: finite C2 strokes. Phase is in beats; velocity is the rate deviation.\n * Replanning keeps phase, velocity and acceleration. Infeasible reversals first\n * use a bounded braking segment, then travel to the latest target from rest.\n */\nclass XenPhaseMotion {\n constructor(attack=0){this.phase=-attack;this.target=-attack;this.rate=1;this.velocity=0;this.acceleration=0;this.active=false;this.dirty=false;this.curve=null;this.beat=60/108;this.lastBpm=NaN;}\n targetAttack(attack,time,interaction){const target=interaction==='restore'?-attack:-Math.max(-64,Math.min(64,attack));if(target===this.target)return;this.target=target;this.active=true;this.dirty=true;}\n within(a,b,c,d,e,depth=0){\n  const lo=Math.min(a,b,c,d,e),hi=Math.max(a,b,c,d,e);\n  if(lo>=-.5-1e-12&&hi<=1+1e-12)return true;\n  if(a<-.5-1e-12||a>1+1e-12||e<-.5-1e-12||e>1+1e-12||depth===5)return false;\n  // Bernstein subdivision bounds the entire rate curve, including between samples.\n  const ab=(a+b)/2,bc=(b+c)/2,cd=(c+d)/2,de=(d+e)/2;\n  const abc=(ab+bc)/2,bcd=(bc+cd)/2,cde=(cd+de)/2;\n  const abcd=(abc+bcd)/2,bcde=(bcd+cde)/2,mid=(abcd+bcde)/2;\n  return this.within(a,ab,abc,abcd,mid,depth+1)&&this.within(mid,bcde,cde,de,e,depth+1);\n }\n install(duration,c1,c2,c3,c4,c5,end,stage){this.curve={duration,elapsed:0,c0:this.phase,c1,c2,c3,c4,c5,beat:this.beat,end,stage};this.dirty=false;}\n plan(){\n  const D=this.target-this.phase,v=this.velocity,a=this.acceleration,beat=this.beat;\n  let T=.18+2.1*Math.abs(D)*beat/(D<0?.46:.92);\n  for(let attempt=0;attempt<10;attempt++,T*=1.18){\n   const b0=v,b1=v+a*T/4,b2=5*D*beat/T-2*v-a*T/4;\n   const a0=a,a1=4*(b2-b1)/T,a2=-4*b2/T;\n   const accelOK=Math.max(Math.abs(a0),Math.abs(a1),Math.abs(a2))<=12;\n   const jerkOK=Math.max(Math.abs(3*(a1-a0)/T),Math.abs(3*(a2-a1)/T),Math.abs(3*a2/T))<=500;\n   if(accelOK&&jerkOK&&this.within(b0,b1,b2,0,0)){\n    const vt=v*T/beat,at=a*T*T/beat;\n    this.install(T,vt,at/2,10*D-6*vt-1.5*at,-15*D+8*vt+1.5*at,6*D-3*vt-.5*at,this.target,'travel');return;\n   }\n  }\n  // A single polynomial cannot satisfy every abrupt reversal within rate limits.\n  // Complete a short continuous brake rather than clipping its speed or position.\n  if(this.curve?.stage==='brake'){this.dirty=false;return;}\n  T=.26;\n  for(let attempt=0;attempt<24;attempt++,T*=.7){\n   const b1=v+a*T/3;\n   if(this.within(v,(v+3*b1)/4,b1/2,0,0))break;\n  }\n  const vt=v*T/beat,at=a*T*T/beat,end=this.phase+vt/2+at/12;\n  this.install(T,vt,at/2,-vt-2*at/3,vt/2+at/4,0,end,'brake');\n }\n step(dt,bpm){\n  if(!this.active)return 1;\n  if(this.lastBpm!==bpm){const beat=60/Math.max(40,Math.min(240,bpm));this.lastBpm=bpm;if(beat!==this.beat){this.beat=beat;this.dirty=true;}}\n  const beat=this.beat;\n  if(this.dirty||!this.curve)this.plan();\n  const k=this.curve,previous=this.phase;k.elapsed=Math.min(k.duration,k.elapsed+dt);\n  const u=k.elapsed/k.duration;\n  this.phase=k.c0+u*(k.c1+u*(k.c2+u*(k.c3+u*(k.c4+u*k.c5))));\n  this.velocity=beat/k.duration*(k.c1+u*(2*k.c2+u*(3*k.c3+u*(4*k.c4+5*u*k.c5))));\n  this.acceleration=beat/(k.duration*k.duration)*(2*k.c2+u*(6*k.c3+u*(12*k.c4+20*u*k.c5)));\n  if(k.elapsed===k.duration){\n   this.phase=k.end;this.velocity=this.acceleration=0;\n   if(k.stage==='brake'){this.curve=null;this.plan();}else{this.active=false;this.curve=null;}\n  }\n  const outputRate=1+(this.phase-previous)*beat/dt;\n  this.rate=this.active?outputRate:1;\n  return outputRate;\n }\n}\n\n/* XPERF-12B: immutable PCM bank residence in this AudioWorkletGlobalScope.\n * No extra clone: these are already transferred player source arrays.  Entries\n * are LRU-bounded; live players retain their source even after cache eviction.\n * The bank contains ONLY source PCM, never per-voice motion or DSP state. */\nconst XEN_PHASE_BANK_LIMIT=16*1024*1024,XEN_PHASE_BANK_MAX=2;\nconst XEN_PHASE_BANKS=new Map();let XEN_PHASE_BANK_BYTES=0;\nfunction xenPhaseBankFind(id,sr,length,nch){\n const row=XEN_PHASE_BANKS.get(id);\n if(!row||row.sampleRate!==sr||row.length!==length||row.nch!==nch)return null;\n XEN_PHASE_BANKS.delete(id);XEN_PHASE_BANKS.set(id,row);return row;\n}\nfunction xenPhaseBankStore(id,sr,channels){\n if(typeof id!=='string'||!channels||!channels.length)return;\n const size=channels.reduce((n,ch)=>n+ch.byteLength,0);\n if(size>XEN_PHASE_BANK_LIMIT)return;\n const old=XEN_PHASE_BANKS.get(id);\n if(old){XEN_PHASE_BANK_BYTES-=old.bytes;XEN_PHASE_BANKS.delete(id);}\n const row={sampleRate:sr,channels,nch:channels.length,length:channels[0].length,bytes:size};\n XEN_PHASE_BANKS.set(id,row);XEN_PHASE_BANK_BYTES+=size;\n while(XEN_PHASE_BANKS.size>XEN_PHASE_BANK_MAX||XEN_PHASE_BANK_BYTES>XEN_PHASE_BANK_LIMIT){\n  const oldest=XEN_PHASE_BANKS.keys().next().value,evicted=XEN_PHASE_BANKS.get(oldest);\n  XEN_PHASE_BANKS.delete(oldest);XEN_PHASE_BANK_BYTES-=evicted.bytes;\n }\n}\nconst XEN_PHASE_HANN=new Float32Array(1025);\nfor(let i=0;i<XEN_PHASE_HANN.length;i++)XEN_PHASE_HANN[i]=.5-.5*Math.cos(2*Math.PI*i/1024);\nclass XenMaterialPhase extends AudioWorkletProcessor {\n constructor(){super();this.channels=null;this.sourceRate=48000;this.started=false;this.ended=false;this.stopFrame=Infinity;this.startFrame=Infinity;this.motion=new XenPhaseMotion();this.mode='granular';this.feel='soft';this.motionAcceleration=0;this.wet=0;this.head0=0;this.head1=0;this.grainPhase=0;this.frameSpan=Math.max(512,Math.min(8192,Math.round(sampleRate*.048)));this.position=0;this.baseRate=1;this.bpm=108;this.cropStart=0;this.cropEnd=0;this.lastActive=false;this.nextReportFrame=0;this.reportedActive=false;this.reportPending=false;this.wetCoefficient=1-Math.exp(-1/(sampleRate*.012));this.dragFadeFrames=Math.max(1,Math.round(sampleRate*.004));this.dragFadeLeft=0;this.fadeLen=this.dragFadeFrames;this.jumpFadeFrames=Math.max(1,Math.round(sampleRate*.012));this.roll=null;this.rollFadeFrames=Math.max(1,Math.round(sampleRate*.003));this.dragFadeFrom=0;this.alignReference=new Float64Array(32);this.natStart=0;this.natEnd=0;this.seamOn=false;this.seamFrom=0;this.seamLeft=0;this.seamLen=Math.max(16,Math.round(sampleRate*.008));this.lastRaw=0;this.pendingCrop=null;this.li=new Int32Array(4);this.lj=new Int32Array(4);this.lf=new Float64Array(4);\n  this.port.onmessage=event=>{const m=event.data;if(!m)return;\n   if(m.type==='bank-probe'&&!this.channels){\n    const row=xenPhaseBankFind(m.bankId,m.sampleRate,m.length,m.nch);\n    if(row){this.channels=row.channels;this.sourceRate=row.sampleRate;this.port.postMessage({type:'ready',cacheHit:true});}\n    else this.port.postMessage({type:'bank-miss'});\n   }\n   else if(m.type==='load'&&!this.channels){this.channels=m.channels;this.sourceRate=m.sampleRate;\n    xenPhaseBankStore(m.bankId,m.sampleRate,m.channels);\n    this.port.postMessage({type:'ready',cacheHit:false});}\n   else if(m.type==='tempo-warp'){this.warp=m.warp||null;}\n   else if(m.type==='start'&&this.channels){this.cropStart=m.loopStart*this.sourceRate;this.cropEnd=Math.min(this.channels[0].length,m.loopEnd*this.sourceRate);this.setNatural(m.naturalStart,m.naturalEnd);this.position=m.offset*this.sourceRate;this.lastRaw=this.position;this.baseRate=m.baseRate;this.bpm=m.bpm;this.configure(m.mode,m.feel,m.attack);this.startFrame=Math.ceil(m.when*sampleRate);this.head0=this.head1=this.position;this.started=true;this.reportPending=true;}\n   /* LOOP-TRIM-LIVE-01: new loop bounds on the RUNNING player at an audio time (the next room bar): no new player, no PCM, no handoff.\n    * The latest message replaces an unapplied one. */\n   else if(m.type==='crop'&&this.channels&&Number.isFinite(m.loopStart)&&Number.isFinite(m.loopEnd)&&Number.isFinite(m.offset)){\n    this.pendingCrop={start:m.loopStart*this.sourceRate,end:m.loopEnd*this.sourceRate,naturalStart:m.naturalStart,naturalEnd:m.naturalEnd,target:m.offset*this.sourceRate,frame:Math.ceil((Number.isFinite(m.when)?m.when:0)*sampleRate)};\n   }\n   else if(m.type==='gesture-begin'&&m.interaction==='drag'&&this.mode==='vinyl'&&this.feel==='hard'){\n    this.motion.beginDrag(currentFrame/sampleRate);this.reportPending=true;\n   }\n   else if(m.type==='roll-begin'&&this.channels&&this.started&&Number.isFinite(m.lenBeats)&&m.lenBeats>0){\n    // DJ-CUE-01: loop roll. Repeat the current musical cell sample-exactly; the slip position runs on underneath,\n    // so releasing continues exactly where the loop would be without the roll (stays in sync with the room).\n    const spb=(60/this.bpm)*this.baseRate*this.sourceRate,warp=this.warp?xenPhaseWarpRate(this.warp,currentFrame/sampleRate):1;\n    const now=currentFrame/sampleRate,lag=Math.max(0,now-(Number.isFinite(m.at)?m.at:now))*this.baseRate*this.sourceRate*warp;\n    const len=Math.max(64,m.lenBeats*spb),span=this.cropEnd-this.cropStart;\n    if(len<span){const back=((Math.max(0,Number(m.backBeats)||0)*spb+lag)%len+len)%len;\n     this.roll={start:this.wrap(this.position-back),len,phase:back,slip:this.roll?this.roll.slip:this.position};this.reportPending=true;}\n   }\n   else if(m.type==='roll-end'&&this.roll){\n    const r=this.roll;this.roll=null;\n    this.dragFadeFrom=this.position;this.dragFadeLeft=this.fadeLen=this.rollFadeFrames;\n    this.position=r.slip;this.head0=this.head1=this.position;this.grainPhase=0;this.reportPending=true;\n   }\n   else if(m.type==='target'&&Number.isFinite(m.attack)&&m.interaction==='jump'){\n    // DJ-SEEK-01: quantised bar / segment jump. One discrete PCM move with a short de-click\n    // crossfade instead of a transport glide: no tempo or pitch excursion, the room grid is kept.\n    const mo=this.motion,target=-Math.max(-64,Math.min(64,m.attack)),delta=target-mo.phase;\n    mo.phase=mo.target=target;mo.rate=1;mo.velocity=0;mo.acceleration=0;mo.active=false;mo.dragging=false;mo.clicking=false;mo.curve=null;mo.dirty=false;\n    if(delta!==0&&this.channels&&this.started){\n     const previousPosition=this.position;\n     const shift=delta*(60/this.bpm)*this.baseRate*this.sourceRate;\n     this.position=this.wrap(this.position+shift);\n     if(this.roll){this.roll.slip=this.wrap(this.roll.slip+shift);this.roll.start=this.wrap(this.roll.start+shift);}\n     this.dragFadeFrom=previousPosition;this.dragFadeLeft=this.fadeLen=this.jumpFadeFrames;\n     this.head0=this.head1=this.position;this.grainPhase=0;this.wet=0;\n    }\n    this.reportPending=true;\n   }\n   else if(m.type==='target'&&Number.isFinite(m.attack)){\n    const before=this.motion.phase;\n    this.motion.targetAttack(m.attack,Number.isFinite(m.time)?m.time:currentFrame/sampleRate,m.interaction);\n    if(this.feel==='hard'&&this.mode==='granular'&&m.interaction==='drag'){\n     // The audible PCM pointer must follow the thumb too, not only the display.\n     const delta=this.motion.phase-before;\n     if(delta!==0&&this.channels){\n      const previousPosition=this.position;\n      this.position=this.wrap(this.position+delta*(60/this.bpm)*this.baseRate*this.sourceRate);\n      this.dragFadeFrom=previousPosition;this.dragFadeLeft=this.fadeLen=this.dragFadeFrames;\n      // Keep granular grains aligned to the newly selected source position.\n      this.head0=this.head1=this.position;this.grainPhase=0;\n     }\n     this.reportPending=true;\n    }\n   }\n   else if(m.type==='gesture-end'&&m.interaction==='drag'&&this.feel==='hard'){\n    if(this.mode==='vinyl')this.motion.endDrag();\n    else{this.motion.dragging=false;this.motion.active=false;this.motion.rate=1;}\n    this.reportPending=true;\n    if(m.token!==undefined)this.port.postMessage({type:'gesture-settled',token:m.token,attack:-this.motion.phase});\n   }\n   else if(m.type==='mode'){this.configure(m.mode,m.feel);this.reportPending=true;}\n   else if(m.type==='stop'){this.stopFrame=Math.ceil(Math.max(0,m.when??currentFrame/sampleRate)*sampleRate);}\n  };\n }\n configure(mode,feel,initialAttack=null){\n  const nextMode=mode==='vinyl'?'vinyl':'granular',nextFeel=feel==='hard'?'hard':'soft';\n  const Motion=nextFeel==='soft'?XenPhaseMotion:nextMode==='vinyl'?XenVinylScratchMotion:XenHardPhaseMotion;\n  if(initialAttack!==null||this.motion.constructor!==Motion){\n   const previous=this.motion;\n   const next=new Motion(initialAttack??0);\n   if(initialAttack===null){\n    next.phase=previous.phase;next.target=previous.target;next.rate=previous.rate;next.active=previous.active||Math.abs(previous.rate-1)>1e-9;\n    if(nextFeel==='soft'){next.velocity=previous.rate-1;next.acceleration=0;next.dirty=next.active;}\n   }\n   this.motion=next;this.dragFadeLeft=0;\n  }\n  this.mode=nextMode;this.feel=nextFeel;\n }\n /* LOOP-TRIM-LIVE-01: the natural region is the take's own loop; a crop inside it is a trim. Its wrap is blended from what REALLY follows the\n  * crop end in the take (or, past the take's own loop end, from the take's loop start, where the untrimmed loop goes on) into the crop start:\n  * the same continuation idea as the Wave Editor's Loop Mask, done at the wrap instead of in a copied buffer. An untrimmed loop is untouched. */\n setNatural(a,b){const len=this.channels[0].length;this.natStart=Number.isFinite(a)?Math.max(0,a*this.sourceRate):this.cropStart;this.natEnd=Number.isFinite(b)?Math.min(len,b*this.sourceRate):this.cropEnd;\n  if(!(this.natEnd>this.natStart)){this.natStart=this.cropStart;this.natEnd=this.cropEnd}\n  this.seamOn=Math.abs(this.cropStart-this.natStart)>.5||Math.abs(this.cropEnd-this.natEnd)>.5;}\n natural(channel,position){let p=position;const span=this.natEnd-this.natStart;if(p>=this.natEnd||p<this.natStart)p=this.natStart+((p-this.natStart)%span+span)%span;\n  const i=Math.floor(p),f=p-i,buffer=this.channels[Math.min(channel,this.channels.length-1)],j=i+1<this.natEnd?i+1:Math.floor(this.natStart);return buffer[i]+(buffer[j]-buffer[i])*f;}\n applyCrop(live){const c=this.pendingCrop;this.pendingCrop=null;const len=this.channels[0].length;\n  const s1=Math.max(0,Math.min(len-1,c.start)),e1=Math.max(s1+1,Math.min(len,c.end)),x=this.position,raw=this.lastRaw;\n  this.cropStart=s1;this.cropEnd=e1;this.setNatural(c.naturalStart,c.naturalEnd);\n  const t=this.wrap(c.target),near=(a,b)=>{const span=e1-s1,d=Math.abs(a-b)%span;return Math.min(d,span-d)<=2};\n  // The loop goes on where it is when the new bounds keep that place (the usual case: a trim never moves the playhead); otherwise it jumps to the mapped place with a short blend.\n  let p=t;if(raw>=s1&&raw<e1&&near(raw,t))p=raw;else if(x>=s1&&x<e1&&near(x,t))p=x;\n  if(this.roll){this.roll=null}\n  if(live&&Math.abs(p-x)>.5){this.seamFrom=x;this.seamLeft=this.seamLen}\n  this.position=p;this.lastRaw=p;this.head0=this.head1=p;this.grainPhase=0;this.reportPending=true;}\n wrap(position){const span=this.cropEnd-this.cropStart;return this.cropStart+((position-this.cropStart)%span+span)%span;}\n // DJ-CUE-01: one playhead step; inside a loop roll the cell repeats (3 ms de-click at each repeat), the slip runs on.\n advance(step){const r=this.roll;if(!r){const raw=this.position+step;this.lastRaw=raw;if(this.seamOn&&step>0&&raw>=this.cropEnd&&this.seamLeft===0){this.seamFrom=raw;this.seamLeft=this.seamLen}this.position=this.wrap(raw);return;}\n  r.slip=this.wrap(r.slip+step);r.phase+=step;\n  if(r.phase>=r.len){r.phase-=r.len;this.dragFadeFrom=this.wrap(this.position+step);this.dragFadeLeft=this.fadeLen=this.rollFadeFrames;}\n  else if(r.phase<0)r.phase+=r.len;\n  this.position=this.wrap(r.start+r.phase);}\n read(channel,position){const p=this.wrap(position),i=Math.floor(p),f=p-i,buffer=this.channels[Math.min(channel,this.channels.length-1)];const j=i+1<this.cropEnd?i+1:Math.floor(this.cropStart);return buffer[i]+(buffer[j]-buffer[i])*f;}\n // GA1: exact float64-equivalent wrap for samples strictly inside the crop.\n // The original wrap uses ((t % span) + span) % span; in 0 <= t < span,\n // the first remainder is t. The second is (t+span)-span except when\n // addition rounds to exactly 2*span, where the remainder is zero.\n // All boundary/outside-crop positions use the original wrap untouched.\n readAlign0(position){\n  const start=this.cropStart,span=this.cropEnd-start,t=position-start;\n  let p;\n  if(t>=0&&t<span){const y=t+span;p=start+(y>=span+span?0:y-span);}\n  else p=this.wrap(position);\n  const i=Math.floor(p),f=p-i,buffer=this.channels[0];\n  const j=i+1<this.cropEnd?i+1:Math.floor(start);\n  return buffer[i]+(buffer[j]-buffer[i])*f;\n }\n loc(position,k){const p=this.wrap(position),i=Math.floor(p);this.li[k]=i;this.lj[k]=i+1<this.cropEnd?i+1:Math.floor(this.cropStart);this.lf[k]=p-i;}\n at(channel,k){const buffer=this.channels[Math.min(channel,this.channels.length-1)],i=this.li[k];return buffer[i]+(buffer[this.lj[k]]-buffer[i])*this.lf[k];}\n align(desired,reference,step){\n  // Bounded waveform match once per half grain, independent of output channels.\n  const stride=Math.max(1,Math.round(this.sourceRate/6000)),radius=this.sourceRate*.008;\n  const ref=reference,center=desired;let best=center,bestScore=-2,energy=0;\n  for(let i=0;i<32;i++){const x=this.readAlign0(ref+i*stride*step);this.alignReference[i]=x;energy+=x*x;}\n  if(energy<1e-9)return center;\n  for(let shift=-radius;shift<=radius;shift+=stride){let dot=0,power=0;for(let i=0;i<32;i++){const x=this.readAlign0(center+shift+i*stride*step),y=this.alignReference[i];dot+=x*y;power+=x*x;}const score=dot/Math.sqrt(Math.max(1e-20,energy*power))-.006*Math.abs(shift)/Math.max(1,radius);if(score>bestScore){bestScore=score;best=center+shift;}}\n  return best;\n }\n process(inputs,outputs){const out=outputs[0]??[];if(!out.length)return !this.ended;\n  // A full running quantum overwrites every output sample. Preserve zero-fill\n  // for pre-start, stopped, missing-source and partial boundary quanta.\n  if(this.ended||!this.started||!this.channels||currentFrame<this.startFrame||currentFrame+out[0].length>this.stopFrame)\n   for(let ch=0;ch<out.length;ch++)out[ch].fill(0);\n  if(this.ended)return false;\n  const frames=out[0].length;if(currentFrame>=this.stopFrame){this.ended=true;this.port.postMessage({type:'ended'});return false;}if(!this.started||!this.channels)return true;\n  const baseStep=this.baseRate*this.sourceRate/sampleRate*(this.warp?xenPhaseWarpRate(this.warp,currentFrame/sampleRate):1),dt=1/sampleRate;\n  // A plain loop is the common instrument path. Keep exact source arithmetic,\n  // crop wrapping and frame boundaries, without running dormant motion/grains.\n  // A gesture or residual crossfade takes the original complete path below.\n  const cropDue=this.pendingCrop!==null&&this.pendingCrop.frame<currentFrame+frames;\n  if(!cropDue&&this.seamLeft===0&&!(this.seamOn&&this.position+frames*baseStep>=this.cropEnd)&&!this.roll&&(!this.motion.active||(this.mode==='granular'&&this.feel==='hard'&&this.motion.dragging))&&this.motion.rate===1&&this.wet===0&&this.dragFadeLeft===0){\n   {const nch=out.length,channels=this.channels,left=channels[0],right=channels[Math.min(1,channels.length-1)];\n    const cropEnd=this.cropEnd,cropStartFloor=Math.floor(this.cropStart),stopFrame=this.stopFrame,startFrame=this.startFrame;\n    const hasRenderedFrames=Math.max(currentFrame,startFrame)<Math.min(currentFrame+frames,stopFrame);\n    if(hasRenderedFrames){this.lastActive=this.motion.active;this.motionAcceleration=this.feel==='soft'?this.motion.acceleration:0;}\n    let pos=this.position;\n    // Whole-frame PCM within 32-bit source bounds has exact integer wrap math.\n    // pos is already canonical after the prior advance; retain the original\n    // interpolation expression, including signed-zero/NaN behavior.\n    const wholeFrames=Number.isInteger(cropEnd)&&Number.isInteger(this.cropStart)&&Number.isInteger(pos)&&Number.isInteger(baseStep)&&Math.abs(baseStep)<=4294967296&&this.cropStart>=0&&cropEnd<=4294967296&&pos>=this.cropStart&&pos<cropEnd;\n    for(let i=0;i<frames;i++){\n     const frame=currentFrame+i;if(frame>=stopFrame){if(hasRenderedFrames){this.position=pos;this.head0=this.head1=pos;this.grainPhase=0;}this.ended=true;this.port.postMessage({type:'ended'});return false;}if(frame<startFrame)continue;\n     const position=wholeFrames?pos:this.wrap(pos),index=Math.floor(position),fraction=position-index;\n     const next=index+1<cropEnd?index+1:cropStartFloor;\n     out[0][i]=left[index]+(left[next]-left[index])*fraction;\n     if(nch>1)out[1][i]=right[index]+(right[next]-right[index])*fraction;\n     for(let ch=2;ch<nch;ch++){const buffer=channels[Math.min(ch,channels.length-1)];out[ch][i]=buffer[index]+(buffer[next]-buffer[index])*fraction;}\n     const raw=pos+baseStep;this.lastRaw=raw;pos=this.wrap(raw);\n    }\n    if(hasRenderedFrames){this.position=pos;this.head0=this.head1=pos;this.grainPhase=0;}}\n  }else{\n  for(let i=0;i<frames;i++){\n   const frame=currentFrame+i;if(frame>=this.stopFrame){this.ended=true;this.port.postMessage({type:'ended'});return false;}\n   if(this.pendingCrop!==null&&frame>=this.pendingCrop.frame)this.applyCrop(frame>this.startFrame);\n   if(frame<this.startFrame)continue;\n   const previousRate=this.motion.rate,rate=this.motion.step(dt,this.bpm,frame/sampleRate),active=this.motion.active;this.motionAcceleration=this.feel==='soft'?this.motion.acceleration:(rate-previousRate)/dt;\n   if(active&&!this.lastActive&&this.wet<.0001){this.head0=this.head1=this.position;this.grainPhase=0;}\n   this.lastActive=active;\n   const wanted=this.mode==='granular'&&active&&!this.motion.dragging?1:0;this.wet+=(wanted-this.wet)*this.wetCoefficient;if(this.wet<.00001&&wanted===0)this.wet=0;\n   // GA2: no grains are audible in the strictly dry motion path.\n   // Preserve motion, dry interpolation, sample clock and state, but\n   // bypass unused Hann lookup and wet/grain readers.\n   if(this.wet===0&&this.dragFadeLeft===0&&this.seamLeft===0){\n    this.loc(this.position,0);\n    for(let ch=0;ch<out.length;ch++)out[ch][i]=this.at(ch,0);\n    this.advance(baseStep*rate);\n    this.head0=this.head1=this.position;this.grainPhase=0;\n    continue;\n   }\n   const phase=this.grainPhase/this.frameSpan,wi=phase*1024,index=Math.floor(wi),fraction=wi-index,w0=XEN_PHASE_HANN[index]+(XEN_PHASE_HANN[index+1]-XEN_PHASE_HANN[index])*fraction;\n   for(let ch=0;ch<out.length;ch++){\n    if(ch===0){this.loc(this.position,0);if(this.wet!==0){this.loc(this.head0,1);this.loc(this.head1,2);}if(this.dragFadeLeft>0)this.loc(this.dragFadeFrom,3);}const dry=this.at(ch,0);\n    let output=this.wet===0?dry:dry*(1-this.wet)+(this.at(ch,1)*w0+this.at(ch,2)*(1-w0))*this.wet;\n    // Very short, allocation-free de-click after discrete browser pointer events.\n    if(this.dragFadeLeft>0){const fade=1-this.dragFadeLeft/this.fadeLen;output=this.at(ch,3)*(1-fade)+output*fade;}\n    if(this.seamLeft>0){const u=(1-this.seamLeft/this.seamLen)*1.5707963267948966;output=this.natural(ch,this.seamFrom)*Math.cos(u)+output*Math.sin(u);}\n    out[ch][i]=output;\n   }\n   if(this.dragFadeLeft>0){this.dragFadeFrom=this.wrap(this.dragFadeFrom+baseStep);this.dragFadeLeft--;}\n   if(this.seamLeft>0){this.seamFrom+=baseStep*rate;this.seamLeft--;}\n   this.advance(baseStep*rate);\n   if(this.wet>0){this.head0=this.wrap(this.head0+baseStep);this.head1=this.wrap(this.head1+baseStep);this.grainPhase++;\n    if(this.grainPhase===Math.floor(this.frameSpan/2))this.head1=this.align(this.position,this.head0,baseStep);\n    if(this.grainPhase>=this.frameSpan){this.grainPhase=0;this.head0=this.align(this.position,this.head1,baseStep);}\n   }else{this.head0=this.head1=this.position;this.grainPhase=0;}\n  }\n  }\n  const reportFrame=currentFrame+frames;\n  if(reportFrame>this.startFrame&&(((this.reportPending||this.motion.active)&&reportFrame>=this.nextReportFrame)||(!this.motion.active&&this.reportedActive))){\n   this.port.postMessage({type:'motion',phase:this.motion.phase,target:this.motion.target,rate:this.motion.rate,acceleration:this.motionAcceleration,active:this.motion.active,mode:this.mode,feel:this.feel,curve:this.feel==='soft'&&this.motion.curve?{...this.motion.curve}:null,audioTime:reportFrame/sampleRate});\n   this.nextReportFrame=reportFrame+Math.ceil(sampleRate/30);this.reportedActive=this.motion.active;this.reportPending=false;\n  }\n  return true;\n }\n}\nregisterProcessor('xen-material-phase-v1',XenMaterialPhase);\n";
  /* Each identity is a private decoded AudioBuffer in the material cache.
   * Never key by material ID: re-imports/new decoding need a new source bank.
   * Keys are scoped to AudioContext; an obsolete Context never shares PCM. */
  const sourceKeys = new WeakMap();
  let nextSourceKey = 0;
  function bankKey(ctx, /** @type {AudioBuffer} */ buffer) {
    let byCtx = sourceKeys.get(buffer);
    if (!byCtx) {
      byCtx = new WeakMap();
      sourceKeys.set(buffer, byCtx);
    }
    let key = byCtx.get(ctx);
    if (!key) {
      key = "bank-" + (++nextSourceKey).toString(36);
      byCtx.set(ctx, key);
    }
    return key;
  }
  const contexts = new WeakMap(),
    failed = new WeakSet();
  const diagnostics = {
    version: 3,
    state: "idle",
    materials: {},
    banks: { hits: 0, misses: 0, transferredBytes: 0 }
  };
  if (typeof globalThis !== "undefined")
    globalThis.__XEN_MATERIAL_PHASE_DIAGNOSTICS__ = diagnostics;
  async function ensure(/** @type {BaseAudioContext | null | undefined} */ ctx) {
    if (failed.has(/** @type {BaseAudioContext} */ (ctx)) || !ctx?.audioWorklet || typeof AudioWorkletNode !== "function")
      return false;
    let task = contexts.get(ctx);
    if (task) return task;
    task = (async () => {
      try {
        if (typeof __xenAddWorkletModule === "function") await __xenAddWorkletModule(ctx, code);
        else
          await ctx.audioWorklet.addModule(
            "data:application/javascript;charset=utf-8," + encodeURIComponent(code)
          );
        diagnostics.state = "ready";
        return true;
      } catch (error) {
        diagnostics.reason = String(error?.message ?? error);
        diagnostics.state = "unavailable";
        return false;
      }
    })();
    contexts.set(ctx, task);
    if (!(await task)) contexts.delete(ctx);
    return task;
  }
  /* XPERF-12A: prioritize real browser task yield over clamped nested timers.
   * Do not use a microtask: it would starve input and transport scheduling.
   * A per-preparation MessageChannel serves unsupported schedulers (Firefox);
   * periodic timer turns remain the task-source fairness fallback. */
  async function __xenMaterialPrepYield(/** @type {number} */ sequence, messageYield) {
    /* Every fourth yield uses a timer to avoid starving browser task sources. */
    if (
      sequence % 4 !== 0 &&
      typeof scheduler !== "undefined" &&
      typeof scheduler.yield === "function"
    ) {
      try {
        await scheduler.yield();
        return;
      } catch {}
    }
    if (sequence % 4 !== 0 && messageYield) {
      try {
        const task = messageYield();
        if (task) {
          await task;
          return;
        }
      } catch {}
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  /* RT guard: clone large source banks in bounded chunks. A material selection must
   * not monopolize the main thread that schedules the Drum/Bass transport.
   * This is preparation, NEVER a second audio clock; audio output remains worklet-owned.
   * A superseded selection releases its incomplete bank before a new PCM post. */
  async function copyChannelsCooperatively(/** @type {AudioBuffer} */ buffer, stillCurrent) {
    const channels = [];
    let prepYieldSequence = 0,
      channel = /** @type {MessageChannel | null} */ (null),
      receive = null;
    const postMessageYield = () => {
      if (typeof MessageChannel !== "function") return null;
      if (!channel) {
        channel = new MessageChannel();
        channel.port1.onmessage = () => {
          const fn = receive;
          receive = null;
          fn?.();
        };
      }
      return new Promise((resolve) => {
        receive = resolve;
        /** @type {MessageChannel} */ (channel).port2.postMessage(0);
      });
    };
    try {
      for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        if (!stillCurrent()) return null;
        const src = buffer.getChannelData(ch),
          copy = new Float32Array(src.length);
        for (let i = 0; i < src.length; i += 32768) {
          copy.set(src.subarray(i, Math.min(i + 32768, src.length)), i);
          if (!stillCurrent()) return null;
          if (i + 32768 < src.length && ((i >>> 15) & 1) === 1) {
            await __xenMaterialPrepYield(++prepYieldSequence, postMessageYield);
            if (!stillCurrent()) return null;
          }
        }
        channels.push(copy);
      }
      return channels;
    } finally {
      if (channel) {
        channel.port1.onmessage = null;
        channel.port1.close();
        channel.port2.close();
      }
    }
  }
  async function create(ctx, /** @type {AudioBuffer} */ buffer, stillCurrent = () => true) {
    const __xm0 = performance.now();
    if (
      !stillCurrent() ||
      ctx.state === "closed" ||
      buffer.numberOfChannels > 2 ||
      buffer.length * buffer.numberOfChannels * 4 > 64 * 1024 * 1024 ||
      !(await ensure(ctx))
    )
      return null;
    if (!stillCurrent()) return null;
    let node,
      /** @type {number | undefined} */ timer,
      /** @type {number | undefined} */ probeTimer,
      resolveProbe,
      /** @type {string | null} */ voiceId = null,
      selectedMode = "granular",
      granularFeel = "soft",
      gestureToken = 0;
    const bankId = bankKey(ctx, buffer);
    let cacheHit = false;
    const settlements = new Map();
    const cancelSettlements = () => {
      for (const resolve of settlements.values()) resolve(null);
      settlements.clear();
    };
    try {
      node = new AudioWorkletNode(ctx, "xen-material-phase-v1", {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2]
      });
      let finish;
      const ready = new Promise((resolve) => {
        finish = resolve;
        timer = setTimeout(() => resolve(false), 10000);
      });
      const player = {
        node,
        /** @type {(() => void) | null} */ onFault: null,
        ended: false,
        start(plan, /** @type {number} */ offset, attack, mode, /** @type {string} */ id, feel = "soft") {
          try {
            globalThis.__XenRenderMonitor?.mark("material-player-start", { id, mode }, ctx);
          } catch {}
          voiceId = id;
          selectedMode = mode;
          granularFeel = feel === "hard" ? "hard" : "soft";
          __XenNudgeFeedback.begin(id, player, attack, ctx, /** @type {any} */ (granularFeel));
          diagnostics.materials[id] = { state: "phase-transport", mode, attack };
          node.port.postMessage({
            type: "tempo-warp",
            warp: __XenLiveTempo.clockWarp(ctx.sampleRate)
          });
          if (!player.__xenTempoOff)
            player.__xenTempoOff = __XenLiveTempo.subscribe(() => {
              if (player.ended) return;
              try {
                node.port.postMessage({
                  type: "tempo-warp",
                  warp: __XenLiveTempo.clockWarp(ctx.sampleRate)
                });
              } catch {}
            });
          node.port.postMessage({
            type: "start",
            when: plan.startAtSec,
            offset,
            baseRate: plan.playbackRate,
            bpm: plan.bpm,
            loopStart: plan.loopStartSec,
            loopEnd: plan.loopEndSec,
            naturalStart: plan.naturalStartSec,
            naturalEnd: plan.naturalEndSec,
            attack,
            mode,
            feel: granularFeel
          });
        },
        /* LOOP-TRIM-LIVE-01: move the loop bounds of this running player at audio time `when` (offset = the source place the loop is at then). */
        crop(region, when, offset) {
          if (player.ended) return false;
          try {
            node.port.postMessage({
              type: "crop",
              loopStart: region.loopStartSec,
              loopEnd: region.loopEndSec,
              naturalStart: region.naturalStartSec,
              naturalEnd: region.naturalEndSec,
              when,
              offset
            });
            return true;
          } catch {
            return false;
          }
        },
        target(attack, interaction) {
          cancelSettlements();
          node.port.postMessage({ type: "target", attack, time: ctx.currentTime, interaction });
        },
        transport(msg) {
          if (msg && (msg.type === "roll-begin" || msg.type === "roll-end"))
            node.port.postMessage({ ...msg });
        },
        beginGesture(interaction) {
          cancelSettlements();
          node.port.postMessage({ type: "gesture-begin", interaction, time: ctx.currentTime });
        },
        endGesture(interaction) {
          if (selectedMode !== "vinyl" || granularFeel !== "hard") {
            node.port.postMessage({ type: "gesture-end", interaction });
            return;
          }
          const token = ++gestureToken;
          return new Promise((resolve) => {
            settlements.set(token, resolve);
            node.port.postMessage({ type: "gesture-end", interaction, token });
          });
        },
        mode(mode) {
          cancelSettlements();
          selectedMode = mode;
          node.port.postMessage({ type: "mode", mode, feel: granularFeel });
        },
        feel(feel) {
          cancelSettlements();
          granularFeel = feel === "hard" ? "hard" : "soft";
          node.port.postMessage({ type: "mode", mode: selectedMode, feel: granularFeel });
        },
        releaseMotion() {
          cancelSettlements();
          if (voiceId !== null) __XenNudgeFeedback.release(voiceId, player);
        },
        dispose() {
          if (player.ended) return;
          try {
            globalThis.__XenRenderMonitor?.mark("material-player-dispose", null, ctx);
          } catch {}
          player.ended = true;
          try {
            player.__xenTempoOff?.();
          } catch {}
          player.releaseMotion();
          clearTimeout(timer);
          clearTimeout(probeTimer);
          resolveProbe?.(false);
          resolveProbe = null;
          try {
            node.port.postMessage({ type: "stop", when: ctx.currentTime });
          } catch {}
          try {
            node.disconnect();
          } catch {}
          try {
            node.port.close();
          } catch {}
        }
      };
      node.stop = (when) => {
        try {
          node.port.postMessage({ type: "stop", when: when ?? ctx.currentTime });
        } catch {}
      };
      node.port.onmessage = (event) => {
        if (event.data?.type === "ready") {
          cacheHit = event.data.cacheHit === true;
          clearTimeout(probeTimer);
          resolveProbe?.(cacheHit);
          resolveProbe = null;
          finish(true);
        } else if (event.data?.type === "bank-miss") {
          clearTimeout(probeTimer);
          resolveProbe?.(false);
          resolveProbe = null;
        } else if (event.data?.type === "gesture-settled") {
          const m = event.data,
            resolve = settlements.get(m.token);
          settlements.delete(m.token);
          resolve?.(m.attack);
        } else if (event.data?.type === "motion") {
          if (!player.ended && voiceId !== null)
            __XenNudgeFeedback.push(voiceId, player, event.data);
        } else if (event.data?.type === "ended") {
          node.__xenMaterialTransportOff?.();
          node.__xenMaterialTransportOff = null;
          node.onended?.();
          player.dispose();
        }
      };
      node.onprocessorerror = () => {
        failed.add(ctx);
        diagnostics.state = "processor-error";
        finish(false);
        resolveProbe?.(false);
        resolveProbe = null;
        player.onFault?.();
        player.dispose();
      };
      /* Worklet probes the bank before any main-thread PCM copy. A missing or
       * evicted bank runs the exact XPERF-12A cooperative copy-and-transfer path. */
      const probe = new Promise((resolve) => {
        resolveProbe = resolve;
        probeTimer = setTimeout(() => {
          resolveProbe = null;
          resolve(false);
        }, 40);
      });
      node.port.postMessage({
        type: "bank-probe",
        bankId,
        sampleRate: buffer.sampleRate,
        length: buffer.length,
        nch: buffer.numberOfChannels
      });
      const found = await probe;
      if (!stillCurrent() || ctx.state === "closed" || player.ended) {
        player.dispose();
        return null;
      }
      if (!found) {
        const channels = await copyChannelsCooperatively(buffer, stillCurrent);
        if (!channels || !stillCurrent() || ctx.state === "closed" || player.ended) {
          player.dispose();
          return null;
        }
        diagnostics.banks.transferredBytes += channels.reduce((sum, ch) => sum + ch.byteLength, 0);
        node.port.postMessage(
          { type: "load", bankId, sampleRate: buffer.sampleRate, channels },
          channels.map((ch) => ch.buffer)
        );
      }
      const ok = await ready;
      clearTimeout(timer);
      clearTimeout(probeTimer);
      if (ok) {
        if (cacheHit) diagnostics.banks.hits++;
        else diagnostics.banks.misses++;
      }
      try {
        globalThis.__XenRenderMonitor?.mark(
          "material-player-create",
          {
            ms: performance.now() - __xm0,
            frames: buffer.length,
            ch: buffer.numberOfChannels,
            ok,
            cacheHit
          },
          ctx
        );
      } catch {}
      if (!ok || ctx.state === "closed") {
        player.dispose();
        return null;
      }
      return player;
    } catch (error) {
      clearTimeout(timer);
      clearTimeout(probeTimer);
      /** @type {any} */ (resolveProbe)?.(false);
      try {
        node?.disconnect();
      } catch {}
      try {
        node?.port.close();
      } catch {}
      diagnostics.state = "fallback";
      diagnostics.reason = String(error?.message ?? error);
      return null;
    }
  }
  return Object.freeze({ ensure, create });
})();

/* P9-N3: audio-owned, per-material display feedback. No display timer drives DSP. */
const __XenNudgeFeedback = (() => {
  const /** @type {Readonly<import('../ts/live/materialPlayer').NudgeMotion>} */ idle = Object.freeze({
    live: false,
    active: false,
    phase: 0,
    target: 0,
    rate: 1,
    acceleration: 0,
    feel: "soft",
    audioTime: 0,
    curve: null
  });
  const /** @type {Map<string, any>} */ owners = new Map(),
    /** @type {Map<string, BaseAudioContext>} */ contexts = new Map(),
    /** @type {Map<string, Readonly<import('../ts/live/materialPlayer').NudgeMotion>>} */ states = new Map(),
    /** @type {Map<string, Set<() => void>>} */ listeners = new Map(),
    /** @type {Map<string, { phase: number; released: boolean }>} */ previews = new Map();
  function emit(/** @type {string} */ id) {
    for (const fn of listeners.get(id) ?? []) fn();
  }
  /** @param {string} id @param {any} owner the voice; only it may push and release @param {number} attack beats @param {BaseAudioContext} ctx
   * @param {import('../ts/live/materialPlayer').NudgeMotion['feel']} [feel] */
  function begin(id, owner, attack, ctx, feel = "soft") {
    previews.delete(id);
    owners.set(id, owner);
    contexts.set(id, ctx);
    states.set(id, Object.freeze({ ...idle, live: true, phase: -attack, target: -attack, feel }));
    emit(id);
  }
  function push(/** @type {string} */ id, /** @type {any} */ owner, /** @type {import('../ts/live/materialPlayer').NudgeMotion} */ m) {
    if (
      owners.get(id) !== owner ||
      ![m.phase, m.target, m.rate, m.acceleration].every(Number.isFinite)
    )
      return;
    const k = m.curve,
      curve =
        k &&
        [k.c0, k.c1, k.c2, k.c3, k.c4, k.c5, k.duration, k.elapsed, k.beat, k.end].every(
          Number.isFinite
        ) &&
        k.duration > 0 &&
        k.elapsed >= 0 &&
        k.elapsed <= k.duration &&
        k.beat > 0
          ? Object.freeze({ ...k })
          : null;
    states.set(
      id,
      Object.freeze({
        live: true,
        active: m.active === true,
        phase: m.phase,
        target: m.target,
        rate: m.rate,
        acceleration: m.acceleration,
        feel: m.feel === "hard" ? "hard" : "soft",
        audioTime: Number.isFinite(m.audioTime) ? m.audioTime : 0,
        curve
      })
    );
    emit(id);
  }
  function release(/** @type {string} */ id, /** @type {any} */ owner) {
    if (owners.get(id) !== owner) return;
    previews.delete(id);
    owners.delete(id);
    contexts.delete(id);
    states.delete(id);
    emit(id);
  }
  function preview(/** @type {string} */ id, /** @type {number} */ attack) {
    if (!owners.has(id)) return;
    previews.set(id, { phase: -attack, released: false });
    emit(id);
  }
  function endPreview(/** @type {string} */ id, force = false) {
    const p = previews.get(id);
    if (!p) return;
    if (force) previews.delete(id);
    else previews.set(id, { ...p, released: true });
    emit(id);
  }
  /** @param {string} id @returns {Readonly<import('../ts/live/materialPlayer').NudgeMotion>} */
  function get(id) {
    const state = states.get(id) ?? idle,
      p = previews.get(id);
    return p === undefined
      ? state
      : {
          ...state,
          phase: p.phase,
          target: p.phase,
          rate: 1,
          active: !p.released,
          curve: null,
          feel: "hard"
        };
  }
  function subscribe(/** @type {string} */ id, /** @type {() => void} */ fn) {
    let set = listeners.get(id);
    if (!set) {
      set = new Set();
      listeners.set(id, set);
    }
    set.add(fn);
    return () => {
      set.delete(fn);
      if (!set.size) listeners.delete(id);
    };
  }
  return Object.freeze({
    begin,
    push,
    release,
    preview,
    endPreview,
    get,
    subscribe,
    context: (/** @type {string} */ id) => contexts.get(id)
  });
})();
