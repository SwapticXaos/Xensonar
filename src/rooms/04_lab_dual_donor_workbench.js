/**
 * Material Forge — Dual Donor A + B Assembly Workbench
 *
 * Extracted from `src/rooms/lab.js` (executes inside the `js-019-xen-room-lab` IIFE).
 * Owns Dual Donor session validation/autosave, spectrum region editing, numeric
 * frequency/time marking, and the Dual Donor A + B assembly view.
 *
 * Zone: COLD (offline DSP orchestration & studio dialog UI).
 */

// ============================================================================
// 1. Dual Donor Session Schema, Storage & Draft Autosave
// ============================================================================
/**
 * The one way in for a blueprint from storage or a file: keeps what is valid, drops links without their regions.
 * @param {any} data
 * @returns {import('../ts/forge/dualDonor').DualDonorPlan}
 */
function __f35634Clean(data) {
  const base = /** @type {import('../ts/forge/dualDonor').DualDonorPlan} */ (__F35634Default());
  if (!data || !["xensonar-dual-donor-ui-v1", base.schema].includes(data.schema)) return base;
  const cleanSource = (/** @type {any} */ s) => s && ["active", "library", "file"].includes(s.kind) ? { kind: s.kind, id: typeof s.id === "string" ? s.id : null, label: String(s.label || "Donor").slice(0, 140), revision: typeof s.revision === "string" ? s.revision.slice(0, 110) : null } : null;
  const regions = (Array.isArray(data.regions) ? data.regions : []).slice(0, 48).filter((/** @type {any} */ r) => r && ["A", "B"].includes(r.slot) && typeof r.id === "string").map((/** @type {any} */ r) => ({ id: r.id.slice(0, 64), slot: r.slot, x0: __F341Workbench.clamp(Number(r.x0), 0, 1), x1: __F341Workbench.clamp(Number(r.x1), 0, 1), y0: __F341Workbench.clamp(Number(r.y0), 0, 1), y1: __F341Workbench.clamp(Number(r.y1), 0, 1), feature: ["all", "resonance", "texture", "motion"].includes(r.feature) ? r.feature : "all" })).filter((r) => r.x1 > r.x0 && r.y1 > r.y0);
  const ids = new Set(regions.map((r) => r.id));
  const links = (Array.isArray(data.links) ? data.links : []).slice(0, 48).filter((l) => l && ids.has(l.a) && ids.has(l.b) && regions.some((r) => r.id === l.a && r.slot === "A") && regions.some((r) => r.id === l.b && r.slot === "B")).map((l) => ({ id: String(l.id || "link").slice(0, 64), a: l.a, b: l.b, mode: ["cross", "imprint", "interlock"].includes(l.mode) ? l.mode : "cross", direction: ["A_to_B", "B_to_A"].includes(l.direction) ? l.direction : null }));
  return { revision: "aligned", schema: base.schema, name: String(data.name || base.name).slice(0, 100), sources: { A: cleanSource(data.sources?.A), B: cleanSource(data.sources?.B) }, regions, links, operation: ["cross", "imprint", "interlock"].includes(data.operation) ? data.operation : "cross", imprintDirection: ["A_to_B", "B_to_A"].includes(data.imprintDirection) ? data.imprintDirection : "A_to_B", remainder: ["undecided", "linked_only", "keep_A", "keep_B"].includes(data.remainder) ? data.remainder : "undecided", updatedAt: Number(data.updatedAt) || 0 };
}
/**
 * The blueprint of the last visit.
 * @returns {import('../ts/forge/dualDonor').DualDonorPlan}
 */
function __f35634Load() {
  try {
    return __f35634Clean(JSON.parse(localStorage.getItem(__F35634Key) || localStorage.getItem(__F35634LegacyKey) || "null"));
  } catch {
    return /** @type {import('../ts/forge/dualDonor').DualDonorPlan} */ (__F35634Default());
  }
}
async function __f35635Digest(/** @type {any} */ bufferLike) {
  const bytes = bufferLike instanceof Uint8Array ? bufferLike : new Uint8Array(bufferLike.buffer || bufferLike, bufferLike.byteOffset || 0, bufferLike.byteLength || bufferLike.length);
  if (globalThis.crypto?.subtle) {
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return "sha256:" + Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, "0")).join("");
  }
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return "fnv32:" + bytes.length + ":" + (h >>> 0).toString(16);
}
/**
 * Fingerprint of a recording: content, rate, length.
 * @param {import('../ts/forge/dualDonor').DonorRecording} pcm
 */
async function __f35635PCMRevision(pcm) {
  const raw = new Uint8Array(pcm.samples.buffer, pcm.samples.byteOffset, pcm.samples.byteLength);
  return await __f35635Digest(raw) + ":" + pcm.sampleRate + ":" + pcm.samples.length;
}
function __f35646CarrierStamp(/** @type {Xen.ForgeWorkspace} */ s) {
  return [s.renderVersion, s.spectralData, s.materialExport, s.viewPort, s.activeTool, s.toolProfiles, s.synthMode, s.waveformMix, s.colorMapName, s.showGrainLayer, s.logScale, s.stampScaleX, s.stampScaleY, s.stampRotation, s.stampFlipX, s.stampFlipY, s.carrierIntegralSelection, s.carrierIntegralSynthLab, s.carrierIntegralHarmonicXplore];
}
/**
 * Saves `delay` ms after the last change, one save after the other. `capture()` = null: nothing worth saving.
 * @param {() => import('../ts/forge/dualDonor').DualDonorSession | null} capture
 * @param {(session: import('../ts/forge/dualDonor').DualDonorSession) => Promise<any>} write
 * @param {(saved: boolean, error?: any) => void} [onState]
 * @param {number} [delay]
 */
function __f35646DraftSaver(capture, write, onState = () => {
}, delay = 300) {
  let /** @type {ReturnType<typeof setTimeout> | null} */ timer = null, pending = false, closed = false, /** @type {Promise<any>} */ queue = Promise.resolve();
  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!pending) return queue;
    pending = false;
    let value;
    try {
      value = capture();
    } catch (e) {
      onState(false, e);
      return queue;
    }
    if (!value) return queue;
    queue = queue.catch(() => {
    }).then(() => write(value)).then(() => onState(true), (e) => onState(false, e));
    return queue;
  }
  return Object.freeze({ schedule() {
    if (closed) return;
    pending = true;
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }, flush, close() {
    if (closed) return queue;
    closed = true;
    return flush();
  } });
}
// ============================================================================
// 2. Automatic Recipe Planning & Source PCM / Frequency Helpers
// ============================================================================
/**
 * Without links the whole of A meets the whole of B.
 * @param {import('../ts/forge/dualDonor').DualDonorPlan} plan
 * @param {import('../ts/forge/labState').DonorPair<import('../ts/forge/dualDonor').DonorRecording | null>} sources
 * @returns {import('../ts/forge/dualDonor').DualDonorPlan}
 */
function __f35637AutomaticRecipe(plan, sources) {
  if (!sources?.A?.revision || !sources?.B?.revision) throw Error("Load both original recordings first.");
  if (plan.links?.length) return __f35634Clean(plan);
  const mode = ["cross", "imprint", "interlock"].includes(plan.operation) ? plan.operation : "cross";
  const direction = mode === "imprint" ? plan.imprintDirection === "B_to_A" ? "B_to_A" : "A_to_B" : null;
  const regions = [...plan.regions ?? []], ids = /** @type {any} DonorPair<string>, filled below */ ({});
  for (const slot of /** @type {import('../ts/forge/dualDonor').DonorSlot[]} */ (["A", "B"])) {
    const id = "auto-" + slot;
    ids[slot] = id;
    if (!regions.some((r) => r.id === id) && regions.filter((r) => r.slot === slot).length >= 24) throw Error("Donor " + slot + " already has 24 marks. Connect your existing regions or remove a mark before automatic creation.");
    if (!regions.some((r) => r.id === id)) regions.push({ id, slot, x0: 0, x1: 1, y0: 0, y1: 1, feature: "all" });
  }
  const recipe = {
    ...plan,
    sources: { ...plan.sources, A: { ...plan.sources.A, revision: sources.A.revision }, B: { ...plan.sources.B, revision: sources.B.revision } },
    regions,
    links: [{ id: "auto-pair-1", a: ids.A, b: ids.B, mode, direction }],
    remainder: "linked_only",
    operation: mode,
    revision: plan.revision,
    updatedAt: Date.now()
  };
  return __f35634Clean(recipe);
}
/** The chosen stretch of a recording as mono sound. The samples are a view, not a copy. */
function __f35634PCM(/** @type {Xen.SourceAsset | null | undefined} */ asset, start = 0, /** @type {number | null} */ duration = null) {
  const pcm = asset?.monoSamples?.length ? asset.monoSamples : asset?.leftSamples?.length ? asset.leftSamples : null;
  const sampleRate = Number(asset?.sampleRate) || 0;
  if (!pcm || !sampleRate || sampleRate < 8e3) throw new Error("This source has no readable PCM.");
  const first = Math.max(0, Math.min(pcm.length - 1, Math.floor(Number(start || 0) * sampleRate)));
  const count = Math.min(pcm.length - first, Math.floor(Math.max(0.025, Math.min(60, Number(duration) || 60)) * sampleRate));
  if (count < 256) throw new Error("The saved selection contains too little audio.");
  return { samples: pcm.subarray(first, first + count), sampleRate, duration: count / sampleRate, originalDuration: pcm.length / sampleRate, truncated: Number(duration) > 60 || pcm.length - first > count + 1 };
}
function __f35634CurrentPCM(/** @type {Xen.SourceAsset | null | undefined} */ source) {
  if (!source) return null;
  return __f35634PCM(source, source.importStartSec ?? 0, source.importDurationSec ?? 60);
}
function __f35634Freq(/** @type {number} */ yy, /** @type {number} */ sampleRate) {
  return 35 * Math.pow(sampleRate * 0.46 / 35, 1 - yy);
}
/** "0.10–0.45s · 140Hz–1.6k" */
function __f35634RegionText(/** @type {import('../ts/forge/dualDonor').DonorRegion} */ r, /** @type {import('../ts/forge/dualDonor').DonorRecording | null} */ src) {
  if (!src) return "Source unavailable";
  const t0 = r.x0 * src.duration, t1 = r.x1 * src.duration;
  const high = __f35634Freq(r.y0, src.sampleRate), low = __f35634Freq(r.y1, src.sampleRate);
  const hz = (/** @type {number} */ f) => f >= 1e3 ? (f / 1e3).toFixed(1) + "k" : Math.round(f) + "Hz";
  return t0.toFixed(2) + "\u2013" + t1.toFixed(2) + "s \xB7 " + hz(low) + "\u2013" + hz(high);
}
// ============================================================================
// 3. Interactive Dual Spectrum Canvas & Numeric Region Marker
// ============================================================================
/**
 * Spectrogram of one donor with its regions. Drag = new region, click = choose.
 * @param {object} props
 * @param {import('../ts/forge/dualDonor').DonorSlot} props.slot
 * @param {import('../ts/forge/dualDonor').DonorRecording | null} props.source
 * @param {import('../ts/forge/dualDonor').DonorRegion[]} props.regions
 * @param {string | null} [props.selected]
 * @param {(id: string) => void} props.onPick
 * @param {(box: import('../ts/forge/dualDonor').SpectrumBox) => void} props.onAdd
 * @param {import('../ts/forge/dualDonor').RegionMeaning} props.feature meaning of the next region
 * @param {import('../ts/forge/dualDonor').DonorLink[]} props.links
 * @param {string | null} [props.activeLink]
 * @param {boolean} [props.editable] false = the finished hybrid
 * @param {number | null} [props.scanProgress] 0…1 while a hybrid is built
 */
function __F35634Spectrum({ slot, source, regions, selected, onPick, onAdd, feature, links, activeLink, editable = true, scanProgress = null }) {
  const canvas = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)), draw = P.useRef(/** @type {{ left: number; top: number; width: number; height: number; } | null} */ (null)), paintRef = P.useRef(/** @type {(() => void) | null} */ (null)), [heat, setHeat] = P.useState(/** @type {import('../ts/forge/dualDonor').SpectrumHeat | null} */ (null)), [draft, setDraft] = P.useState(/** @type {import('../ts/forge/dualDonor').SpectrumBox | null} */ (null)), drag = P.useRef(/** @type {{ x: number; y: number; } | null} */ (null)), [analysisState, setAnalysisState] = P.useState("");
  P.useEffect(() => {
    let disposed = false;
    setHeat(null);
    setAnalysisState(source ? "Preparing spectrum\u2026" : "Choose a source to view its real spectrum.");
    if (!source) return;
    __f341Spectrogram(source.samples, source.sampleRate, () => disposed).then((h) => {
      if (!disposed) {
        setHeat(h);
        setAnalysisState(h ? "" : "Spectrum unavailable.");
      }
    }).catch((e) => {
      if (!disposed) setAnalysisState("Spectrum: " + (e.message || e));
    });
    return () => {
      disposed = true;
    };
  }, [source]);
  const paint = () => {
    const c = canvas.current;
    if (!c) return;
    const w = c.clientWidth || 600, h = c.clientHeight || 250, ratio = Math.min(2, window.devicePixelRatio || 1), pw = Math.round(w * ratio), ph = Math.round(h * ratio);
    if (c.width !== pw || c.height !== ph) {
      c.width = pw;
      c.height = ph;
    }
    const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = "#07111e";
    ctx.fillRect(0, 0, w, h);
    const g = { left: 45, top: 8, width: Math.max(50, w - 57), height: Math.max(60, h - 34) };
    draw.current = g;
    if (heat) __f341Heatmap(ctx, heat, g.left, g.top, g.width, g.height);
    else {
      ctx.fillStyle = "#101e30";
      ctx.fillRect(g.left, g.top, g.width, g.height);
      ctx.fillStyle = "#7790a9";
      ctx.font = "12px system-ui";
      ctx.fillText(analysisState || "Awaiting source", g.left + 18, g.top + g.height / 2);
    }
    ctx.lineWidth = 1;
    ctx.font = "10px system-ui";
    ctx.textBaseline = "middle";
    for (const f of [100, 500, 2e3, 8e3]) {
      if (!source || f >= source.sampleRate * 0.46) continue;
      const y = g.top + g.height * (1 - Math.log(f / 35) / Math.log(source.sampleRate * 0.46 / 35));
      ctx.strokeStyle = "#ffffff15";
      ctx.beginPath();
      ctx.moveTo(g.left, y);
      ctx.lineTo(g.left + g.width, y);
      ctx.stroke();
      ctx.fillStyle = "#90a7bf";
      ctx.textAlign = "right";
      ctx.fillText(f >= 1e3 ? f / 1e3 + "k" : String(f), g.left - 6, y);
    }
    for (let i = 0; i <= 4; i++) {
      const x = g.left + g.width * i / 4;
      ctx.strokeStyle = "#ffffff14";
      ctx.beginPath();
      ctx.moveTo(x, g.top);
      ctx.lineTo(x, g.top + g.height);
      ctx.stroke();
      ctx.fillStyle = "#8ca9c1";
      ctx.textAlign = "center";
      ctx.fillText(source ? (source.duration * i / 4).toFixed(1) + "s" : i * 25 + "%", x, h - 12);
    }
    const fill = slot === "A" ? "rgba(62,220,195,.23)" : "rgba(249,165,104,.22)", stroke = slot === "A" ? "#61ead5" : "#ffbb83";
    const box = (/** @type {import('../ts/forge/dualDonor').SpectrumBox & { id?: string }} */ r, active = false, provisional = false) => {
      const x = g.left + r.x0 * g.width, y = g.top + r.y0 * g.height, bw = (r.x1 - r.x0) * g.width, bh = (r.y1 - r.y0) * g.height;
      const involved = links.some((l) => (slot === "A" ? l.a : l.b) === r.id && l.id === activeLink);
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, bw, bh);
      ctx.lineWidth = involved ? 3.5 : active ? 2.5 : 1.5;
      ctx.strokeStyle = involved ? "#f6ffbd" : stroke;
      ctx.setLineDash(provisional ? [5, 4] : []);
      ctx.strokeRect(x, y, bw, bh);
      ctx.setLineDash([]);
    };
    regions.filter((r) => editable || !String(r.id).startsWith("auto-")).forEach((r) => {
      box(r, r.id === selected, false);
      const indices = links.map((l, i) => (slot === "A" ? l.a : l.b) === r.id ? String(i + 1).padStart(2, "0") : null).filter(Boolean);
      if (indices.length) {
        const x = g.left + r.x0 * g.width, y = g.top + r.y0 * g.height, txt = indices.join(" \xB7 ");
        ctx.font = "bold 11px system-ui";
        const tw = ctx.measureText(txt).width + 13;
        ctx.fillStyle = links.some((l) => l.id === activeLink && (slot === "A" ? l.a : l.b) === r.id) ? "#f3e8a0" : "#122837";
        ctx.fillRect(x + 2, y + 2, tw, 19);
        ctx.fillStyle = links.some((l) => l.id === activeLink && (slot === "A" ? l.a : l.b) === r.id) ? "#1b1b20" : "#e4fffc";
        ctx.fillText(txt, x + 8, y + 15);
      }
    });
    if (draft) box(draft, true, true);
    if (scanProgress != null && source) {
      const x = g.left + g.width * Math.max(0, Math.min(1, scanProgress));
      ctx.beginPath();
      ctx.moveTo(x, g.top);
      ctx.lineTo(x, g.top + g.height);
      ctx.strokeStyle = "#e9f1bb";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  };
  paintRef.current = paint;
  P.useEffect(() => {
    paintRef.current?.();
  }, [heat, source, regions, selected, draft, analysisState, links, activeLink, scanProgress, editable]);
  P.useEffect(() => {
    const obs = typeof ResizeObserver === "function" ? new ResizeObserver(() => paintRef.current?.()) : null;
    if (obs && canvas.current instanceof Element) obs.observe(canvas.current);
    return () => obs?.disconnect();
  }, []);
  const point = (/** @type {Xen.ClientPoint} */ e) => {
    const g = draw.current, c = canvas.current;
    if (!g || !c) return null;
    const b = c.getBoundingClientRect(), x = (e.clientX - b.left - g.left) / g.width, y = (e.clientY - b.top - g.top) / g.height;
    return { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
  };
  const down = (/** @type {Xen.PointerInput} */ e) => {
    if (!source || !editable || e.button !== 0) return;
    const p = point(e);
    if (!p) return;
    drag.current = p;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraft(null);
  };
  const move = (/** @type {Xen.PointerInput} */ e) => {
    if (!drag.current) return;
    const p = point(e);
    if (!p) return;
    setDraft({ x0: Math.min(p.x, drag.current.x), x1: Math.max(p.x, drag.current.x), y0: Math.min(p.y, drag.current.y), y1: Math.max(p.y, drag.current.y) });
  };
  const up = (/** @type {Xen.PointerInput} */ e) => {
    if (!drag.current) return;
    const p = point(e);
    const start = drag.current;
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setDraft(null);
    if (!p) return;
    const box = { x0: Math.min(p.x, start.x), x1: Math.max(p.x, start.x), y0: Math.min(p.y, start.y), y1: Math.max(p.y, start.y) };
    if (box.x1 - box.x0 < 0.015 || box.y1 - box.y0 < 0.025) {
      const hit = [...regions].reverse().find((r) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1);
      if (hit) onPick(hit.id);
      return;
    }
    onAdd({ ...box, feature });
  };
  return u.jsxs("div", { className: "f35634-spectrum", children: [u.jsx("canvas", { ref: canvas, "aria-label": `Donor ${slot} \xB7 logarithmic time-frequency spectrum; draw a rectangle with mouse or touch`, onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: () => {
    drag.current = null;
    setDraft(null);
  }, style: { touchAction: "none" }, tabIndex: 0 }), u.jsxs("div", { className: "f35634-spectrum-caption", children: [u.jsx("span", { children: "VERTICAL: HIGH \u2191 / LOW \u2193 \xB7 HORIZONTAL: TIME \u2192" }), u.jsx("span", { role: "status", children: analysisState })] })] });
}
/**
 * The same region by keyboard: seconds and Hz.
 * @param {{ slot: import('../ts/forge/dualDonor').DonorSlot, source: import('../ts/forge/dualDonor').DonorRecording | null, feature: import('../ts/forge/dualDonor').RegionMeaning, onAdd: (box: import('../ts/forge/dualDonor').SpectrumBox) => void, disabled: boolean }} props
 */
function __F35635NumericMark({ slot, source, feature, onAdd, disabled }) {
  const [t0, setT0] = P.useState("0"), [t1, setT1] = P.useState("0.4"), [f0, setF0] = P.useState("140"), [f1, setF1] = P.useState("1600"), [err, setErr] = P.useState("");
  const create = () => {
    if (!source || disabled) return;
    const first = Number(t0), last = Number(t1), low = Number(f0), high = Number(f1), nyquist = source.sampleRate * 0.46;
    if (!(first >= 0 && last > first && last <= source.duration && low >= 35 && high > low && high <= nyquist)) {
      setErr("Time or frequency is outside the selected audio.");
      return;
    }
    const y = (/** @type {number} */ f) => 1 - Math.log(f / 35) / Math.log(nyquist / 35);
    setErr("");
    onAdd({ x0: first / source.duration, x1: last / source.duration, y0: y(high), y1: y(low), feature });
  };
  return u.jsxs("details", { className: "f35635-numeric", children: [u.jsx("summary", { children: "Mark by numbers / keyboard" }), u.jsxs("div", { className: "f35635-numeric-fields", children: [u.jsx("label", { children: ["From (s)", u.jsx("input", { type: "number", min: 0, step: ".01", value: t0, onChange: (/** @type {Xen.FieldInput} */ e) => setT0(e.currentTarget.value) })] }), u.jsx("label", { children: ["To (s)", u.jsx("input", { type: "number", min: 0, step: ".01", value: t1, onChange: (/** @type {Xen.FieldInput} */ e) => setT1(e.currentTarget.value) })] }), u.jsx("label", { children: ["Low (Hz)", u.jsx("input", { type: "number", min: 35, step: 1, value: f0, onChange: (/** @type {Xen.FieldInput} */ e) => setF0(e.currentTarget.value) })] }), u.jsx("label", { children: ["High (Hz)", u.jsx("input", { type: "number", min: 35, step: 1, value: f1, onChange: (/** @type {Xen.FieldInput} */ e) => setF1(e.currentTarget.value) })] }), u.jsx("button", { type: "button", disabled: !source || disabled, onClick: create, children: "Add region" })] }), err ? u.jsx("p", { role: "alert", children: err }) : null] });
}
// ============================================================================
// 4. Dual Donor A + B Assembly Workbench Component
// ============================================================================
/**
 * The Dual Donor screen. Kept mounted while hidden, so that nothing is lost.
 * Three counters make late answers void: `tokens` (loading of one slot), `intentEpoch` (which session or blueprint), `bodyEpoch` (which build).
 * @param {{ activeSource: Xen.SourceAsset | null | undefined, visible?: boolean }} props
 */
function __F35634DualWorkbench({ activeSource, visible = true }) {
  const [plan, setPlan] = P.useState(__f35634Load), [library, setLibrary] = P.useState(/** @type {any[]} rows of the Donor Library */ ([])), [fetchError, setFetchError] = P.useState(""), [notice, setNotice] = P.useState(""), [sources, setSources] = P.useState(/** @type {import('../ts/forge/labState').DonorPair<import('../ts/forge/dualDonor').DonorRecording | null>} */ ({ A: null, B: null })), [loading, setLoading] = P.useState({ A: false, B: false }), [feature, setFeature] = P.useState(/** @type {import('../ts/forge/labState').DonorPair<import('../ts/forge/dualDonor').RegionMeaning>} */ ({ A: "all", B: "all" })), [selected, setSelected] = P.useState(/** @type {import('../ts/forge/labState').DonorPair<string | null>} */ ({ A: null, B: null }));
  const [refreshLibrary, setRefreshLibrary] = P.useState(0), [saved, setSaved] = P.useState(true), [activeLink, setActiveLink] = P.useState(/** @type {string | null} */ (null)), [audition, setAudition] = P.useState(/** @type {import('../ts/forge/dualDonor').BenchAudition | null} */ (null));
  const fileA = P.useRef(/** @type {HTMLInputElement | null} */ (null)), fileB = P.useRef(/** @type {HTMLInputElement | null} */ (null)), importRef = P.useRef(/** @type {HTMLInputElement | null} */ (null)), tokens = P.useRef({ A: 0, B: 0 }), intentEpoch = P.useRef(0), active = P.useRef(true), resolved = P.useRef(/** @type {import('../ts/forge/labState').DonorPair<{ key: string, source: Xen.SourceAsset | null | undefined } | null>} */ ({ A: null, B: null })), sessionAudio = P.useRef(/** @type {Map<string | null | undefined, import('../ts/forge/dualDonor').DonorRecording>} by DonorChoice.id */ (/* @__PURE__ */ new Map())), preview = P.useRef(/** @type {import('../ts/forge/labState').DonorPreview} */ ({ ctx: null, node: null, gain: null, token: 0 })), buffers = P.useRef(/** @type {WeakMap<object, AudioBuffer>} */ (/* @__PURE__ */ new WeakMap()));
  const [body, setBody] = P.useState(/** @type {import('../ts/forge/dualDonor').HybridBody | null} */ (null)), [bodySettings, setBodySettings] = P.useState(/** @type {Required<import('../ts/forge/dualDonor').DualDonorSettings>} */ ({ duration: 2, strength: 0.8, balance: 0.5, balanceEnd: 0.5, alignment: "events" })), [bodyJob, setBodyJob] = P.useState({ busy: false, progress: 0, label: "" }), [audioSaved, setAudioSaved] = P.useState(""), [savedFigure, setSavedFigure] = P.useState(/** @type {any} DualDonorSession.carrier */ (null)), [savedWorkbench, setSavedWorkbench] = P.useState(/** @type {import('../ts/forge/dualDonor').WorkshopRecipe | null} */ (null)), [savedCombination, setSavedCombination] = P.useState(/** @type {Record<string, any> | null} */ (null));
  const [hydrated, setHydrated] = P.useState(false), [renderContext, setRenderContext] = P.useState(/** @type {import('../ts/forge/dualDonor').DualDonorSession['renderContext']} */ (null));
  const [transferredKey, setTransferredKey] = P.useState(/** @type {string | null} */ (null)), [actionFeedback, setActionFeedback] = P.useState(/** @type {import('../ts/forge/dualDonor').HandoverFeedback | null} */ (null)), [carrierPreviewBusy, setCarrierPreviewBusy] = P.useState(false);
  const latest = P.useRef(/** @type {{ plan: import('../ts/forge/dualDonor').DualDonorPlan, sources: import('../ts/forge/labState').DonorPair<import('../ts/forge/dualDonor').DonorRecording | null>, body: import('../ts/forge/dualDonor').HybridBody | null, bodySettings: import('../ts/forge/dualDonor').DualDonorSettings, renderContext: any }} what is on screen, for code that runs later */ (/** @type {unknown} */ (null))), persist = P.useRef(/** @type {ReturnType<typeof __f35646DraftSaver> | null} */ (null)), pendingCarrier = P.useRef(/** @type {any} the saved figure, as long as nobody painted since */ (null)), restoreEpoch = P.useRef(0);
  latest.current = { plan, sources, body, bodySettings, renderContext };
  const autoHearKey = P.useRef(/** @type {string | null} the build that plays by itself when it is ready */ (null)), bodyEpoch = P.useRef(0), bodyCapture = P.useRef(/** @type {{ key: string, ticket: number, recipe: import('../ts/forge/dualDonor').DualDonorPlan } | null} the running build */ (null)), sessionImport = P.useRef(/** @type {HTMLInputElement | null} */ (null)), bodyRestore = P.useRef(false), bodySession = P.useRef(null);
  let bodyKey = "", bodyProblem = "";
  try {
    bodyKey = __F35636DualDSP.key(plan, sources, bodySettings);
  } catch (e) {
    bodyProblem = e.message;
  }
  const bodyCurrent = !!body && body.manifest.key === bodyKey, bodyRef = P.useRef(/** @type {import('../ts/forge/dualDonor').HybridBody | null} */ (null));
  bodyRef.current = body;
  const transferReady = bodyCurrent && transferredKey === bodyKey;
  const feedback = actionFeedback?.key === bodyKey ? actionFeedback : null;
  const reportAction = (/** @type {string} */ kind, /** @type {string} */ text) => {
    setActionFeedback({ key: bodyKey, kind, text });
    setNotice(text);
  };
  P.useEffect(() => {
    if (bodyCapture.current && (bodyCapture.current.key !== bodyKey || !visible)) {
      bodyEpoch.current++;
      bodyCapture.current = null;
      setBodyJob({ busy: false, progress: 0, label: "" });
    }
    preview.current.token++;
    try {
      preview.current.node?.stop();
    } catch {
    }
    preview.current.node = null;
    setAudition(null);
  }, [bodyKey, visible]);
  P.useEffect(() => {
    let live = true;
    const ticket = ++restoreEpoch.current, initial = latest.current, initialPlan = initial.plan, initialCarrier = __f35646CarrierStamp(pe.getState());
    const initialWorkbench = __F341Workbench.getSnapshot(), initialCombination = __F352Session.getSnapshot();
    bodyRestore.current = false;
    __F35636DualStore.read().then((/** @type {import('../ts/forge/dualDonor').DualDonorSession | null | undefined} */ value) => {
      if (!live || ticket !== restoreEpoch.current || !value || latest.current.plan !== initialPlan) return;
      const clean = __f35634Clean(value.plan), same = ["A", "B"].every((slot) => clean.sources[slot]?.revision === initialPlan.sources[slot]?.revision && clean.sources[slot]?.id === initialPlan.sources[slot]?.id);
      if (!same) return;
      for (const slot of /** @type {import('../ts/forge/dualDonor').DonorSlot[]} */ (["A", "B"])) if (clean.sources[slot]?.kind === "file" && value.sources?.[slot]) {
        sessionAudio.current.set(clean.sources[slot].id, value.sources[slot]);
        setSources((s) => ({ ...s, [slot]: value.sources[slot] }));
      }
      if (value.settings && latest.current.bodySettings === initial.bodySettings) setBodySettings(/** @type {Required<import('../ts/forge/dualDonor').DualDonorSettings>} */ (value.settings));
      if (value.result && latest.current.body === initial.body) setBody(value.result);
      if (value.carrier) {
        setSavedFigure(value.carrier);
        if (!__f35646CarrierStamp(pe.getState()).some((v, i) => v !== initialCarrier[i])) pendingCarrier.current = value.carrier;
      }
      if (value.workbench) {
        setSavedWorkbench(value.workbench);
        if (__F341Workbench.getSnapshot() === initialWorkbench) __F341Workbench.restore(value.workbench);
      }
      if (value.combination) {
        setSavedCombination(value.combination);
        if (__F352Session.getSnapshot() === initialCombination) __F352Session.restore(value.combination);
      }
      setRenderContext(value.renderContext ?? null);
      setAudioSaved("Original audio and editable experiment restored.");
    }).catch(() => {
      if (live) setAudioSaved("Audio storage unavailable \xB7 export a complete session to keep the recordings.");
    }).finally(() => {
      if (live && ticket === restoreEpoch.current) {
        bodyRestore.current = true;
        setHydrated(true);
      }
    });
    return () => {
      live = false;
    };
  }, []);
  const captureFigure = () => {
    const s = pe.getState(), snapshot = s.createProjectSnapshot();
    return { ...snapshot, spectralSnapshot: snapshot.spectralSnapshot.slice(), donorWorkbench: null };
  };
  const captureDraft = /** @type {() => import('../ts/forge/dualDonor').DualDonorSession | null} */ () => {
    const v = latest.current;
    if (!["A", "B"].some((slot) => v.sources[slot]) || ["A", "B"].some((slot) => v.sources[slot] ? v.plan.sources[slot]?.revision !== v.sources[slot].revision : !!v.plan.sources[slot]?.revision)) return null;
    return {
      schema: "xensonar-dual-donor-session-v2",
      stateContractVersion: 3,
      plan: v.plan,
      sources: v.sources,
      settings: v.bodySettings,
      result: v.body,
      carrier: pendingCarrier.current ?? captureFigure(),
      workbench: __F341Workbench.export(),
      combination: __F352Session.export(),
      renderContext: v.renderContext
    };
  };
  const experiment = () => captureDraft();
  P.useEffect(() => {
    if (!hydrated) return;
    let live = true;
    const saver = __f35646DraftSaver(captureDraft, __F35636DualStore.write, (/** @type {boolean} */ ok) => {
      if (live) setAudioSaved(ok ? "Original recordings and current experiment saved in this browser." : "Audio storage unavailable \xB7 export a complete session.");
    });
    persist.current = saver;
    let stamp = __f35646CarrierStamp(pe.getState());
    const schedule = () => saver.schedule(), unsubWorkbench = __F341Workbench.subscribe(schedule), unsubCombination = __F352Session.subscribe(schedule);
    const unsubCarrier = pe.subscribe(() => {
      const next = __f35646CarrierStamp(pe.getState());
      if (next.some((v, i) => v !== stamp[i])) {
        stamp = next;
        pendingCarrier.current = null;
        schedule();
      }
    });
    const flush = () => void saver.flush();
    window.addEventListener("pagehide", flush);
    schedule();
    return () => {
      live = false;
      unsubWorkbench();
      unsubCombination();
      unsubCarrier();
      window.removeEventListener("pagehide", flush);
      if (persist.current === saver) persist.current = null;
      void saver.close();
    };
  }, [hydrated]);
  P.useEffect(() => {
    persist.current?.schedule();
  }, [plan, sources, body, bodySettings, renderContext]);
  P.useEffect(() => () => {
    bodyEpoch.current++;
  }, []);
  const cancelBody = () => {
    intentEpoch.current++;
    bodyCapture.current = null;
    autoHearKey.current = null;
    bodyEpoch.current++;
    setBodyJob({ busy: false, progress: 0, label: "" });
    stopPreview();
  };
  const synthesize = async (recipe = plan, settings = bodySettings, hearWhenReady = false) => {
    stopPreview();
    const ticket = ++bodyEpoch.current, figure = pendingCarrier.current ?? captureFigure(), context = { workbench: __F341Workbench.export(), combination: __F352Session.export() };
    let key = "";
    try {
      key = __F35636DualDSP.key(recipe, sources, settings);
    } catch (e) {
      setNotice(e.message);
      return;
    }
    autoHearKey.current = hearWhenReady ? key : null;
    bodyCapture.current = { key, ticket, recipe };
    setBodyJob({ busy: true, progress: 0, label: "Building shared sound body\u2026" });
    setNotice("");
    try {
      const next = await __F35636DualWorker.render(recipe, sources, settings, { isCancelled: () => !active.current || ticket !== bodyEpoch.current, onProgress: (/** @type {number} */ p) => {
        if (active.current && ticket === bodyEpoch.current) setBodyJob({ busy: true, progress: p, label: "Building shared sound body\u2026" });
      } });
      next.revision = await __f35635PCMRevision(next);
      if (!active.current || ticket !== bodyEpoch.current || next.manifest.key !== key) return;
      setBody(next);
      setRenderContext(context);
      setSavedFigure(figure);
      setSavedWorkbench(context.workbench);
      setSavedCombination(context.combination);
      setNotice("Hybrid ready. Play it, keep it, or hear how your painted Carrier shapes it.");
    } catch (e) {
      if (active.current && ticket === bodyEpoch.current && e.name !== "AbortError") setNotice("Synthesis: " + e.message);
    } finally {
      if (bodyCapture.current?.ticket === ticket) bodyCapture.current = null;
      if (active.current && ticket === bodyEpoch.current) setBodyJob({ busy: false, progress: 1, label: "" });
    }
  };
  const saveBody = async () => {
    if (!bodyCurrent) {
      setNotice("Render the current recipe before saving this donor.");
      return;
    }
    if (!body) {
      setNotice("Create a hybrid before saving.");
      return;
    }
    const result = body, asset = __f35636Asset(result, plan.name), libraryEntry = __F35638DonorBridge.entryFromAsset(asset, plan.name);
    setNotice("Saving the completed hybrid to Donor Library\u2026");
    try {
      await __DonorLibraryF36.donorLibrary.save(plan.name, "dual donor, articulation", { source: libraryEntry.source, selection: libraryEntry.selection, readMode: "hybrid", sourceAdapterId: "local-file" });
      window.dispatchEvent(new Event("xensonar:donor-library-changed"));
      setNotice("Hybrid saved as an independent donor in the Donor Library.");
    } catch (e) {
      setNotice("Could not save in Donor Library: " + String(e.message || e).replace(/\.+$/, "") + ". You can still export the completed hybrid as WAV.");
    }
  };
  const useBody = async () => {
    if (!bodyCurrent) {
      setNotice("Render the current recipe before transferring this donor.");
      return;
    }
    if (!body) return;
    stopPreview();
    const result = body, epoch = ++bodyEpoch.current, asset = __f35636Asset(result, plan.name), currentWorkbench = __F341Workbench.export(), currentCombination = __F352Session.export();
    let ticket = null, committed = false;
    bodyCapture.current = { key: bodyKey, ticket: epoch, recipe: plan };
    setTransferredKey(null);
    setBodyJob({ busy: true, progress: 0, label: "Preparing donor for Forge\u2026" });
    reportAction("info", "Transferring hybrid to Forge\u2026");
    try {
      for (const slot of /** @type {import('../ts/forge/dualDonor').DonorSlot[]} */ (["A", "B"])) {
        if (plan.sources[slot]?.kind === "active" && sources[slot]) {
          const id = "file:captured:" + sources[slot].revision;
          sessionAudio.current.set(id, sources[slot]);
          change((p) => ({ ...p, sources: { ...p.sources, [slot]: { kind: "file", id, label: /** @type {import('../ts/forge/dualDonor').DonorChoice} */ (p.sources[slot]).label + " (frozen)", revision: /** @type {import('../ts/forge/dualDonor').DonorRecording} */ (sources[slot]).revision } } }));
          resolved.current[slot] = null;
        }
      }
      __F352Runtime.stop();
      ticket = Vt.beginReplacement(asset);
      const model = await kE(asset, () => !active.current || bodyEpoch.current !== epoch || Vt.getSnapshot().generation !== ticket);
      if (!active.current || bodyEpoch.current !== epoch || Vt.getSnapshot().generation !== ticket) return;
      if (!Vt.commitExtraction(ticket, asset, model)) throw Error("A newer donor action superseded this transfer.");
      committed = true;
      const forgeEntry = __F35638DonorBridge.entryFromAsset(asset, plan.name);
      const accepted = await new Promise((resolve) => {
        const request = { entry: forgeEntry, handled: false, resolve: () => resolve(true), reject: () => resolve(false) };
        window.dispatchEvent(new CustomEvent("xensonar:forge:accept-prepared-donor", { detail: request }));
        if (!request.handled) resolve(false);
      });
      if (!active.current || epoch !== bodyEpoch.current || Vt.getSnapshot().generation !== ticket) return;
      if (!accepted) {
        try {
          F6e("spectral-forge3", { ...forgeEntry, repairResult: null, status: "Hybrid donor transferred to Forge." });
        } catch {
        }
      }
      pe.getState().setSpectralEmbodimentSourceAsset(asset);
      __F341Workbench.sourceChanged(asset);
      __F341Workbench.preset("gestalt-articulation");
      __F352Session.patch({ enabled: false });
      if (currentWorkbench?.params?.gestaltMode === "articulation") {
        __F341Workbench.restore({ ...currentWorkbench, sourceKey: __F341Workbench.sourceKey(asset) });
        __F352Session.restore(currentCombination);
      }
      setSavedWorkbench(__F341Workbench.export());
      setSavedCombination(__F352Session.export());
      if (!Vt.selectDonor()) throw Error("Hybrid donor could not be activated.");
      pe.getState().setCarrierDonorV2DonorUseMode("timbre_projection");
      setTransferredKey(bodyKey);
      reportAction("success", "\u2713 Hybrid transferred to Forge \xB7 Ready in Audio Import Rack. Return to Forge to inspect it, or hear it in your Carrier here.");
    } catch (e) {
      if (!committed && ticket != null && Vt.getSnapshot().generation === ticket) Vt.failExtraction(ticket, e);
      if (active.current && epoch === bodyEpoch.current && e.name !== "AbortError") reportAction("error", "Transfer failed: " + e.message);
    } finally {
      if (bodyCapture.current?.ticket === epoch) bodyCapture.current = null;
      if (active.current && epoch === bodyEpoch.current) setBodyJob({ busy: false, progress: 1, label: "" });
    }
  };
  const hearHybridInCarrier = async () => {
    if (!transferReady) {
      reportAction("info", "Use Hybrid in Forge first, then preview it in the Carrier.");
      return;
    }
    const s = pe.getState(), grid = s.spectralData?.data;
    if (!grid?.some?.((v) => v > 1e-4)) {
      reportAction("info", "\u2713 Hybrid is in Forge. Your Carrier drawing is empty. Draw a figure in Spectral Forge before playing it.");
      return;
    }
    setCarrierPreviewBusy(true);
    reportAction("info", "Playing the transferred hybrid through your painted Carrier\u2026");
    try {
      await LU(s.spectralData, Zp(s.materialExport.bars, s.materialExport.bpm, s.materialExport.beatsPerBar), { loopPreview: s.materialExport.loopPreview });
      reportAction("success", "\u25B6 Carrier preview started with your transferred hybrid.");
    } catch (e) {
      reportAction("error", "Carrier preview failed: " + (e.message || e) + ". The hybrid remains available in Forge.");
    } finally {
      setCarrierPreviewBusy(false);
    }
  };
  const exportSession = async () => {
    if (!sources.A || !sources.B) {
      setNotice("Load both recordings before exporting a complete session.");
      return;
    }
    try {
      const value = experiment();
      // null: a recording changed, and the marks in the plan still belong to the old one.
      if (!value) {
        setNotice("A recording has changed. Confirm its marks before exporting a complete session.");
        return;
      }
      __f35636Download(await __f35636SessionFile(value), plan.name + ".xds");
      setNotice("Complete session exported with both recordings, recipe and carrier figure.");
    } catch (e) {
      setNotice("Session export: " + e.message);
    }
  };
  const importSession = async (/** @type {File | undefined} */ file) => {
    if (!file) return;
    cancelBody();
    const intent = ++intentEpoch.current;
    tokens.current.A++;
    tokens.current.B++;
    setLoading({ A: false, B: false });
    const epoch = ++bodyEpoch.current;
    try {
      const value = await __f35636ReadSession(file);
      if (!active.current || epoch !== bodyEpoch.current || intent !== intentEpoch.current) return;
      for (const slot of /** @type {import('../ts/forge/dualDonor').DonorSlot[]} */ (["A", "B"])) sessionAudio.current.set(/** @type {import('../ts/forge/dualDonor').DonorChoice} */ (value.plan.sources[slot]).id, value.sources[slot]);
      resolved.current = { A: null, B: null };
      tokens.current.A++;
      tokens.current.B++;
      pendingCarrier.current = value.carrier ?? null;
      setRenderContext(value.renderContext ?? null);
      if (value.workbench) __F341Workbench.restore(value.workbench);
      if (value.combination) __F352Session.restore(value.combination);
      setPlan(value.plan);
      setSources(value.sources);
      setBodySettings(/** @type {Required<import('../ts/forge/dualDonor').DualDonorSettings> | undefined} */ (value.settings) ?? { duration: 2, strength: 0.8, balance: 0.5, balanceEnd: 0.5, alignment: "events" });
      setBody(value.result);
      setSavedFigure(value.carrier ?? null);
      setSavedWorkbench(value.workbench ?? null);
      setSavedCombination(value.combination ?? null);
      setSelected({ A: null, B: null });
      setActiveLink(null);
      setNotice("Complete session loaded. Use Restore saved figure when you want its exact carrier and tempo.");
    } catch (e) {
      if (active.current && epoch === bodyEpoch.current && intent === intentEpoch.current) setNotice("Session import: " + e.message);
    }
  };
  const restoreFigure = () => {
    if (!savedFigure) return;
    try {
      __F352Runtime.stop();
      __F341Workbench.withSnapshotRestore(() => pe.getState().loadProjectSnapshot({ ...savedFigure, spectralSnapshot: new Float32Array(savedFigure.spectralSnapshot) }));
      if (savedWorkbench) __F341Workbench.restore(savedWorkbench);
      if (savedCombination) __F352Session.restore(savedCombination);
      setNotice("Saved carrier, bars, tempo and render settings restored.");
    } catch (e) {
      setNotice("Figure restore: " + e.message);
    }
  };
  P.useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      tokens.current.A++;
      tokens.current.B++;
      preview.current.token++;
      try {
        preview.current.node?.stop();
      } catch {
      }
      preview.current.node = null;
      void preview.current.ctx?.close().catch(() => {
      });
    };
  }, []);
  P.useEffect(() => {
    if (!visible) {
      preview.current.token++;
      try {
        preview.current.node?.stop();
      } catch {
      }
      preview.current.node = null;
      setAudition(null);
    }
  }, [visible]);
  const stopPreview = () => {
    preview.current.token++;
    try {
      preview.current.node?.stop();
    } catch {
    }
    preview.current.node = null;
    setAudition(null);
  };
  const listen = async (/** @type {import('../ts/forge/dualDonor').BenchAudition['slot']} */ slot, selectedOnly = false, /** @type {import('../ts/forge/dualDonor').HybridBody | null} */ provided = null) => {
    if (!provided && audition?.slot === slot && audition?.selection === selectedOnly) {
      stopPreview();
      return;
    }
    const source = slot === "result" ? bodyRef.current : sources[slot];
    if (!source) return;
    Id.stop();
    globalThis.__XenWaveUIW01?.stopAllAudio?.();
    try {
      Vt?.stop?.();
      xt?.stop?.();
    } catch {
    }
    const token = ++preview.current.token;
    try {
      preview.current.node?.stop();
    } catch {
    }
    preview.current.node = null;
    setAudition(null);
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error("AudioContext unavailable");
      let ctx = preview.current.ctx;
      if (!ctx || ctx.state === "closed") {
        ctx = new AC();
        preview.current.ctx = ctx;
        buffers.current = /* @__PURE__ */ new WeakMap();
      }
      await ctx.resume();
      if (token !== preview.current.token) return;
      let audioBuffer = buffers.current.get(source);
      if (!audioBuffer) {
        audioBuffer = ctx.createBuffer(1, source.samples.length, source.sampleRate);
        audioBuffer.copyToChannel(source.samples, 0);
        buffers.current.set(source, audioBuffer);
      }
      const region = selectedOnly ? plan.regions.find((r) => r.id === selected[slot] && r.slot === slot) : null;
      if (selectedOnly && !region) throw new Error("Select a marked region first");
      const from = region ? region.x0 * source.duration : 0, to = region ? region.x1 * source.duration : source.duration;
      if (to - from < 0.01) throw new Error("Selection too short");
      const node = ctx.createBufferSource(), gain = ctx.createGain();
      node.buffer = audioBuffer;
      gain.gain.value = 0.72;
      node.connect(gain);
      gain.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(ctx) || ctx.destination);
      node.onended = () => {
        if (preview.current.node === node) {
          preview.current.node = null;
          setAudition(null);
        }
        try {
          node.disconnect();
          gain.disconnect();
        } catch {
        }
      };
      preview.current.node = node;
      setAudition({ slot, selection: selectedOnly });
      node.start(0, from, to - from);
    } catch (e) {
      if (token === preview.current.token) setNotice("Audition: " + (e.message || e));
    }
  };
  P.useEffect(() => {
    if (body && bodyCurrent && autoHearKey.current === bodyKey) {
      autoHearKey.current = null;
      void listen("result", false, body);
    }
  }, [body, bodyCurrent, bodyKey]);
  const autoReady = Boolean(sources.A && sources.B && ["A", "B"].every((slot) => plan.sources[slot]?.revision === sources[slot]?.revision));
  const autoBuild = () => {
    if (!autoReady) {
      setNotice("Load two recordings first.");
      return;
    }
    if (plan.links.length) {
      void synthesize(plan, bodySettings, true);
      return;
    }
    let recipe;
    try {
      recipe = __f35637AutomaticRecipe(plan, sources);
    } catch (e) {
      setNotice(e.message);
      return;
    }
    setPlan(recipe);
    setSelected({ A: "auto-A", B: "auto-B" });
    setActiveLink(recipe.links[0].id);
    void synthesize(recipe, bodySettings, true);
  };
  /** Every edit of the blueprint goes through here and is checked again. */
  const change = (/** @type {(plan: import('../ts/forge/dualDonor').DualDonorPlan) => any} */ fn) => {
    intentEpoch.current++;
    setPlan((current) => {
      const next = __f35634Clean({ ...fn(current), updatedAt: Date.now() });
      return next;
    });
  };
  P.useEffect(() => {
    try {
      localStorage.setItem(__F35634Key, JSON.stringify(plan));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [plan]);
  P.useEffect(() => {
    let live = true;
    const read = () => __DonorLibraryF36.donorLibrary.list().then((items) => {
      if (live) {
        setLibrary(items);
        setFetchError("");
        setRefreshLibrary((n) => n + 1);
      }
    }).catch((e) => {
      if (live) setFetchError("Library unavailable: " + (e.message || e));
    });
    void read();
    window.addEventListener("xensonar:donor-library-changed", read);
    return () => {
      live = false;
      window.removeEventListener("xensonar:donor-library-changed", read);
    };
  }, []);
  P.useEffect(() => {
    for (const slot of /** @type {import('../ts/forge/dualDonor').DonorSlot[]} */ (["A", "B"])) {
      const descriptor = plan.sources[slot], key = descriptor ? descriptor.kind + ":" + descriptor.id + (descriptor.kind === "library" ? ":" + refreshLibrary : "") : "empty";
      if (resolved.current[slot]?.key === key && (descriptor?.kind !== "active" || resolved.current[slot]?.source === activeSource)) continue;
      resolved.current[slot] = { key, source: activeSource };
      const ticket = ++tokens.current[slot];
      if (descriptor?.kind !== "file") setSources((old) => ({ ...old, [slot]: null }));
      if (!descriptor) {
        setLoading((old) => ({ ...old, [slot]: false }));
        continue;
      }
      if (descriptor.kind === "file") {
        const remembered = sessionAudio.current.get(descriptor.id);
        if (remembered) setSources((old) => ({ ...old, [slot]: remembered }));
        setLoading((old) => ({ ...old, [slot]: false }));
        continue;
      }
      setLoading((old) => ({ ...old, [slot]: true }));
      (async () => {
        try {
          let pcm;
          if (descriptor.kind === "active") pcm = __f35634CurrentPCM(activeSource);
          else {
            const entry = await __DonorLibraryF36.donorLibrary.load(/** @type {string} */ (descriptor.id));
            const a = entry.source?.sourceAsset;
            const region = entry.selection?.fineLoopRange;
            pcm = __f35634PCM(a, region?.startSec ?? 0, region?.durationSec ?? 60);
          }
          if (!active.current || tokens.current[slot] !== ticket) return;
          if (pcm) {
            pcm.revision = await __f35635PCMRevision(pcm);
            if (!active.current || tokens.current[slot] !== ticket) return;
          }
          setSources((old) => ({ ...old, [slot]: pcm }));
          if (pcm && !plan.regions.some((r) => r.slot === slot) && descriptor.revision !== pcm.revision) change((p) => ({ ...p, sources: { ...p.sources, [slot]: { ...p.sources[slot], revision: pcm.revision } } }));
          if (!pcm) setNotice("The active Forge donor has not been extracted. Load a source first.");
        } catch (e) {
          if (active.current && tokens.current[slot] === ticket) setNotice("Donor " + slot + ": " + (e.message || e));
        } finally {
          if (active.current && tokens.current[slot] === ticket) setLoading((old) => ({ ...old, [slot]: false }));
        }
      })();
    }
  }, [plan.sources.A?.kind, plan.sources.A?.id, plan.sources.B?.kind, plan.sources.B?.id, activeSource, refreshLibrary]);
  const choose = (/** @type {import('../ts/forge/dualDonor').DonorSlot} */ slot, /** @type {import('../ts/forge/dualDonor').DonorChoice['kind'] | null} */ kind, /** @type {string | null} */ id, /** @type {string} */ label) => {
    stopPreview();
    tokens.current[slot]++;
    resolved.current[slot] = null;
    setSources((old) => ({ ...old, [slot]: null }));
    setSelected((s) => ({ ...s, [slot]: null }));
    setActiveLink(null);
    setNotice("");
    change((p) => {
      const removed = new Set(p.regions.filter((r) => r.slot === slot).map((r) => r.id));
      return { ...p, sources: { ...p.sources, [slot]: kind ? { kind, id, label, revision: null } : null }, regions: p.regions.filter((r) => r.slot !== slot), links: p.links.filter((l) => !removed.has(l.a) && !removed.has(l.b)) };
    });
  };
  const localFile = async (/** @type {import('../ts/forge/dualDonor').DonorSlot} */ slot, /** @type {File | undefined} */ file) => {
    if (!file) return;
    intentEpoch.current++;
    const token = ++tokens.current[slot];
    setLoading((x) => ({ ...x, [slot]: true }));
    setNotice("");
    try {
      if (file.size > 2e7) throw new Error("File exceeds 20 MB; please select a shorter recording.");
      const bytes = await file.arrayBuffer();
      const digest = await __f35635Digest(new Uint8Array(bytes));
      const buffer = globalThis.__XenAudioDecode?.decode ? await globalThis.__XenAudioDecode.decode(file, { name: file.name, type: file.type }) : await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes);
      const rate = buffer.sampleRate, channel = buffer.getChannelData(0), length = Math.min(channel.length, Math.floor(rate * 60));
      const samples = new Float32Array(length);
      samples.set(channel.subarray(0, length));
      if (length < 256) throw new Error("No readable sound samples.");
      if (!active.current || tokens.current[slot] !== token) return;
      const data = { samples, sampleRate: rate, duration: length / rate, originalDuration: buffer.duration, truncated: buffer.duration > length / rate + 0.01, revision: digest };
      setSources((s) => ({ ...s, [slot]: data }));
      const audioId = "file:" + digest;
      sessionAudio.current.set(audioId, data);
      stopPreview();
      change((p) => {
        const same = p.sources[slot]?.kind === "file" && p.sources[slot]?.id === audioId;
        const legacy = !!(p.sources[slot]?.kind === "file" && !p.sources[slot]?.revision && p.regions.some((r) => r.slot === slot));
        const keep = same || legacy;
        return { ...p, sources: { ...p.sources, [slot]: { kind: "file", id: audioId, label: file.name, revision: legacy ? "legacy:unverified" : digest } }, regions: keep ? p.regions : p.regions.filter((r) => r.slot !== slot), links: keep ? p.links : p.links.filter((l) => !p.regions.some((r) => r.slot === slot && (r.id === l.a || r.id === l.b))) };
      });
      if (data.truncated) setNotice("Only the first 60 seconds are shown. Choose shorter source material to work beyond this window.");
    } catch (e) {
      if (active.current && tokens.current[slot] === token) setNotice("Cannot read file: " + (e.message || e));
    } finally {
      if (active.current && tokens.current[slot] === token) setLoading((s) => ({ ...s, [slot]: false }));
    }
  };
  const mismatched = (/** @type {import('../ts/forge/dualDonor').DonorSlot} */ slot) => Boolean(sources[slot] && plan.regions.some((r) => r.slot === slot) && plan.sources[slot]?.revision !== sources[slot]?.revision);
  const bindRevision = (/** @type {import('../ts/forge/dualDonor').DonorSlot} */ slot, /** @type {boolean} */ keep) => {
    if (!sources[slot]) return;
    stopPreview();
    change((p) => {
      const removed = new Set(keep ? [] : p.regions.filter((r) => r.slot === slot).map((r) => r.id));
      return { ...p, sources: { ...p.sources, [slot]: { ...p.sources[slot], revision: /** @type {import('../ts/forge/dualDonor').DonorRecording} */ (sources[slot]).revision } }, regions: p.regions.filter((r) => !removed.has(r.id)), links: p.links.filter((l) => !removed.has(l.a) && !removed.has(l.b)) };
    });
    setNotice(keep ? "Marks deliberately reinterpreted against the current audio." : "Old marks cleared for the new audio.");
  };
  const add = (/** @type {import('../ts/forge/dualDonor').DonorSlot} */ slot, /** @type {import('../ts/forge/dualDonor').SpectrumBox} */ box) => {
    if (mismatched(slot)) {
      setNotice("Confirm the new source revision before editing marks.");
      return;
    }
    const autoLink = plan.links.find((l) => ["auto-cross-1", "auto-pair-1"].includes(l.id)), autoId = autoLink?.[slot === "A" ? "a" : "b"];
    if (autoLink && plan.regions.some((r) => r.id === autoId && r.x0 === 0 && r.x1 === 1 && r.y0 === 0 && r.y1 === 1) && plan.regions.filter((r) => r.slot === slot).length === 1) {
      change((p) => ({ ...p, regions: p.regions.map((r) => r.id === autoId ? { ...r, ...box } : r) }));
      setSelected((a) => ({ ...a, [slot]: autoId }));
      setActiveLink(autoLink.id);
      setNotice("Automatic pair refined for Donor " + slot + ". The pair stays connected. Build the edited version when ready.");
      return;
    }
    if (plan.regions.filter((r) => r.slot === slot).length >= 24) {
      setNotice("24 marks per donor maximum. Remove a mark before adding another.");
      return;
    }
    const id = slot + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
    change((p) => ({ ...p, regions: [...p.regions, { id, slot, ...box }] }));
    setSelected((a) => ({ ...a, [slot]: id }));
  };
  const remove = (/** @type {string} */ id) => {
    change((p) => ({ ...p, regions: p.regions.filter((r) => r.id !== id), links: p.links.filter((l) => l.a !== id && l.b !== id) }));
    setSelected((s) => ({ A: s.A === id ? null : s.A, B: s.B === id ? null : s.B }));
  };
  const link = () => {
    const a = selected.A, b = selected.B;
    if (!a || !b || mismatched("A") || mismatched("B")) return;
    const id = "link-" + Date.now().toString(36);
    change((p) => ({ ...p, remainder: p.remainder === "undecided" ? "linked_only" : p.remainder, links: [...p.links.filter((l) => l.a !== a || l.b !== b), { id, a, b, mode: p.operation, direction: p.operation === "imprint" ? p.imprintDirection : null }] }));
    setActiveLink(id);
    setNotice("Regions connected. The main build action will use this relationship. Unlinked material remains excluded for now.");
  };
  const exportPlan = () => {
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }), url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url;
    a.download = "XenSonar_Dual_Donor_Blueprint.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1e3);
  };
  const importPlan = async (/** @type {File | undefined} */ f) => {
    if (!f) return;
    cancelBody();
    const intent = ++intentEpoch.current;
    tokens.current.A++;
    tokens.current.B++;
    setLoading({ A: false, B: false });
    try {
      if (f.size > 1e6) throw new Error("Blueprint is too large.");
      const parsed = JSON.parse(await f.text());
      if (!active.current || intent !== intentEpoch.current) return;
      if (!["xensonar-dual-donor-ui-v1", "xensonar-dual-donor-ui-v2"].includes(parsed.schema)) throw new Error("Not a supported Dual Donor blueprint.");
      const next = __f35634Clean(parsed);
      stopPreview();
      setSelected({ A: null, B: null });
      setActiveLink(null);
      setSources((old) => ({ A: old.A?.revision === next.sources.A?.revision ? old.A : sessionAudio.current.get(next.sources.A?.id) || null, B: old.B?.revision === next.sources.B?.revision ? old.B : sessionAudio.current.get(next.sources.B?.id) || null }));
      resolved.current = { A: null, B: null };
      setPlan(next);
      setNotice("Blueprint loaded. Audio already available in this session is reused; other sources can be reconnected.");
    } catch (e) {
      if (active.current && intent === intentEpoch.current) setNotice("Import failed: " + (e.message || e));
    }
  };
  const sourceCard = (/** @type {import('../ts/forge/dualDonor').DonorSlot} */ slot) => {
    const descriptor = plan.sources[slot], selectedRows = plan.regions.filter((r) => r.slot === slot), ready = !!sources[slot], stale = mismatched(slot), color = slot === "A" ? "teal" : "amber";
    return u.jsxs("article", { className: "f35634-source-card " + color, children: [
      u.jsxs("div", { className: "f35634-card-title", children: [u.jsxs("div", { children: [u.jsx("span", { className: "f35634-overline", children: "01 \xB7 SOURCE " + slot }), u.jsx("h3", { children: "Sound " + slot })] }), u.jsx("span", { className: "f35634-state " + (ready ? "ready" : ""), children: loading[slot] ? "Loading\u2026" : ready ? stale ? "Source changed \xB7 marks need confirmation" : "Spectrum ready" : descriptor?.kind === "file" ? "Reconnect audio" : "Awaiting source" })] }),
      u.jsxs("div", { className: "f35634-source-picker", children: [u.jsx("select", { "aria-label": "Choose donor " + slot, value: descriptor?.kind === "library" ? "lib:" + descriptor.id : descriptor?.kind === "active" ? "active" : descriptor?.kind === "file" ? "file" : "", onChange: (/** @type {Xen.FieldInput} */ e) => {
        const value = e.currentTarget.value;
        if (value === "active") choose(slot, "active", null, "Current Forge donor");
        else if (value.startsWith("lib:")) {
          const id = value.slice(4), row = library.find((x) => x.id === id);
          choose(slot, "library", id, row?.name || "Saved donor");
        } else if (value === "file") slot === "A" ? fileA.current?.click() : fileB.current?.click();
        else choose(slot, null, null, "");
      }, children: [u.jsx("option", { value: "", children: "Select sound source\u2026" }), u.jsx("option", { value: "active", children: "Current Forge donor" }), descriptor?.kind === "file" ? u.jsx("option", { value: "file", children: "Local file \xB7 " + descriptor.label }) : null, ...library.map((row) => u.jsx("option", { value: "lib:" + row.id, children: row.name + " \xB7 " + row.sourceLabel }, row.id))] }), u.jsx("button", { type: "button", onClick: () => slot === "A" ? fileA.current?.click() : fileB.current?.click(), children: "Import audio\u2026" }), u.jsx("input", { ref: slot === "A" ? fileA : fileB, type: "file", accept: "audio/*,.wav,.mp3,.ogg,.flac", hidden: true, onChange: (/** @type {Xen.FieldInput} */ e) => {
        const f = e.currentTarget.files?.[0];
        e.currentTarget.value = "";
        void localFile(slot, f);
      } })] }),
      u.jsxs("div", { className: "f35634-source-caption", children: [u.jsx("strong", { children: descriptor?.label || "No donor selected" }), u.jsx("span", { children: ready ? `${/** @type {import('../ts/forge/dualDonor').DonorRecording} */ (sources[slot]).duration.toFixed(2)} s \xB7 ${/** @type {import('../ts/forge/dualDonor').DonorRecording} */ (sources[slot]).sampleRate} Hz` : "Choose or import a sound" })] }),
      u.jsxs("div", { className: "f35635-audition", children: [u.jsx("button", { type: "button", disabled: !ready, onClick: () => void listen(slot, false), children: audition?.slot === slot && !audition.selection ? "\u25A0 Stop" : "\u25B6 Hear source" }), u.jsx("button", { type: "button", disabled: !ready || !selected[slot], onClick: () => void listen(slot, true), children: audition?.slot === slot && audition.selection ? "\u25A0 Stop" : "\u25B6 Hear marked time" }), u.jsx("small", { children: "Dry \xB7 time crop only" })] }),
      stale ? u.jsxs("div", { className: "f35635-stale", role: "alert", children: [u.jsx("strong", { children: "Source audio changed. Old marks need explicit confirmation." }), u.jsx("button", { type: "button", onClick: () => bindRevision(slot, true), children: "Reinterpret old marks" }), u.jsx("button", { type: "button", onClick: () => bindRevision(slot, false), children: "Clear old marks" })] }) : null,
      u.jsxs("div", { className: "f35634-mark-controls", children: [u.jsx("span", { children: "Draw a region as" }), u.jsx("select", { "aria-label": "Feature of new " + slot + " area", value: feature[slot], onChange: (/** @type {Xen.FieldInput} */ e) => {
        const value = e.currentTarget.value;
        setFeature((s) => ({ ...s, [slot]: value }));
      }, children: [["all", "Full sound character"], ["resonance", "Resonance / tonal body"], ["texture", "Texture / noise"], ["motion", "Temporal movement"]].map(([v, label]) => u.jsx("option", { value: v, children: label }, v)) }), u.jsx("small", { title: "These labels express artistic intent. They do not claim automatic extraction of a sound feature.", children: "Drag over the spectrum \xB7 meaning is your intent" })] }),
      u.jsx(__F35634Spectrum, { slot, source: sources[slot], regions: selectedRows, selected: selected[slot], feature: feature[slot], links: plan.links, activeLink, editable: true, scanProgress: bodyJob.busy ? bodyJob.progress : null, onPick: (/** @type {string} */ id) => {
        setActiveLink(null);
        setSelected((s) => ({ ...s, [slot]: id }));
      }, onAdd: (/** @type {import('../ts/forge/dualDonor').SpectrumBox} */ box) => add(slot, box) }),
      u.jsx(__F35635NumericMark, { slot, source: sources[slot], feature: feature[slot], onAdd: (/** @type {import('../ts/forge/dualDonor').SpectrumBox} */ box) => add(slot, box), disabled: stale }),
      u.jsxs("div", { className: "f35634-region-heading", children: [u.jsx("strong", { children: "Regions" }), u.jsx("span", { children: selectedRows.length + " / 24" })] }),
      selectedRows.length ? u.jsx("div", { className: "f35634-region-list", children: selectedRows.map((r, i) => u.jsxs("div", { className: "f35634-region-row" + (selected[slot] === r.id ? " chosen" : ""), children: [u.jsx("button", { type: "button", "aria-pressed": selected[slot] === r.id, onClick: () => setSelected((s) => ({ ...s, [slot]: r.id })), children: i + 1 + ". " + __f35634RegionText(r, sources[slot]) + (plan.links.some((l) => (slot === "A" ? l.a : l.b) === r.id) ? "  \u2197 " + plan.links.map((l, j) => (slot === "A" ? l.a : l.b) === r.id ? String(j + 1).padStart(2, "0") : "").filter(Boolean).join(", ") : "") }), u.jsx("select", { "aria-label": "Region " + (i + 1) + " characteristic donor " + slot, value: r.feature, onChange: (/** @type {Xen.FieldInput} */ e) => {
        const value = e.currentTarget.value;
        change((p) => ({ ...p, regions: p.regions.map((x) => x.id === r.id ? { ...x, feature: value } : x) }));
      }, children: [["all", "Full"], ["resonance", "Resonance"], ["texture", "Texture"], ["motion", "Motion"]].map(([id, name]) => u.jsx("option", { value: id, children: name }, id)) }), u.jsx("button", { type: "button", "aria-label": "Remove region " + (i + 1) + " on donor " + slot, onClick: () => remove(r.id), children: "\xD7" })] }, r.id)) }) : u.jsx("p", { className: "f35634-empty-regions", children: "No regions yet. Drag a rectangle over the spectrum to define material." })
    ] });
  };
  const countA = plan.regions.filter((r) => r.slot === "A").length, countB = plan.regions.filter((r) => r.slot === "B").length, linked = plan.links.length;
  const methods = [["cross", "Cross", "One shared body: A and B meet on a single pitch, with the resonances of both."], ["imprint", "Imprint", "One shapes the other: a property of the source (set by its region meaning) is applied to the target."], ["interlock", "Interlock", "Mutual bend: each is shaped through the other, then each owns the bands where it is stronger."]];
  const methodName = plan.operation === "imprint" ? "Imprint" : plan.operation === "interlock" ? "Interlock" : "Cross";
  const steps = [["Sources", autoReady ? "done" : "active", autoReady ? "A + B ready" : "Load A and B"], ["Relationship", autoReady ? "done" : "todo", linked ? linked + " connection" + (linked > 1 ? "s" : "") : "Automatic"], ["Build", bodyJob.busy ? "active" : bodyCurrent ? "done" : autoReady ? "active" : "todo", bodyJob.busy ? Math.round(bodyJob.progress * 100) + " %" : bodyCurrent ? "Hybrid ready" : "Not built yet"], ["Use", transferReady ? "done" : bodyCurrent ? "active" : "todo", transferReady ? "In Forge" : "Hear \xB7 use"]];
  const pairA = selected.A ? __f35635FeatureName[plan.regions.find((r) => r.id === selected.A)?.feature] || "Selected" : null, pairB = selected.B ? __f35635FeatureName[plan.regions.find((r) => r.id === selected.B)?.feature] || "Selected" : null;
  return u.jsxs("section", { id: "f35634-dual-panel", role: "tabpanel", className: "f35634-stage xdd", style: { display: visible ? "block" : "none" }, "data-f35634-dual-workshop": "true", "aria-label": "Dual Donor Assembly", children: [
    u.jsxs("header", { className: "xdd-head", children: [
      u.jsxs("div", { className: "xdd-title", children: [u.jsx("h2", { children: "Dual Donor" }), u.jsx("p", { children: "Two sounds become one new donor. Mark what matters, say how they meet, build, hear." })] }),
      u.jsx("ol", { className: "xdd-steps", "aria-label": "Progress", children: steps.map(([name, state, detail], i) => u.jsxs("li", { className: state, "aria-current": state === "active" ? "step" : void 0, children: [u.jsx("b", { children: state === "done" ? "\u2713" : i + 1 }), u.jsxs("span", { children: [u.jsx("strong", { children: name }), u.jsx("small", { children: detail })] })] }, name)) }),
      u.jsxs("div", { className: "xdd-namebar", children: [u.jsxs("label", { children: [u.jsx("span", { children: "Name" }), u.jsx("input", { "aria-label": "Name hybrid donor", value: plan.name, maxLength: 100, onChange: (/** @type {Xen.FieldInput} */ e) => {
        const value = e.currentTarget.value;
        change((p) => ({ ...p, name: value }));
      } })] }), u.jsx("span", { className: "xdd-autosave" + (saved ? "" : " off"), role: "status", title: saved ? "Blueprint autosaved in this browser" : "Browser storage unavailable \xB7 export the blueprint to keep your work", children: saved ? "\u25CF autosaved" : "\u25CF not saved" })] })
    ] }),
    notice ? u.jsx("p", { className: "xdd-notice f35634-notice", role: "status", children: notice }) : null,
    fetchError ? u.jsx("p", { className: "xdd-notice f37-library-warning", role: "status", children: fetchError }) : null,
    u.jsxs("div", { className: "xdd-sources", children: [sourceCard("A"), sourceCard("B")] }),
    u.jsxs("section", { className: "xdd-panel xdd-relation", "aria-label": "Relationship editor", children: [
      u.jsx("div", { className: "xdd-panel-head", children: u.jsxs("div", { children: [u.jsx("span", { className: "xdd-over", children: "02 \xB7 RELATIONSHIP" }), u.jsx("h3", { children: "How should A and B meet?" })] }) }),
      u.jsx(__F35657Segmented, { label: "Synthesis method for Donor A and B", className: "xdd-methods", value: plan.operation, onChange: (/** @type {import('../ts/forge/dualDonor').MeetingMode} */ operation) => change((p) => ({ ...p, operation })), options: methods }),
      plan.operation === "imprint" ? u.jsxs("div", { className: "xdd-direction", children: [u.jsx("span", { children: "Direction" }), u.jsx(__F35657Segmented, { label: "Imprint direction", value: plan.imprintDirection, onChange: (/** @type {import('../ts/forge/dualDonor').ImprintDirection} */ imprintDirection) => change((p) => ({ ...p, imprintDirection })), options: [["A_to_B", "A shapes B"], ["B_to_A", "B shapes A"]] })] }) : null,
      u.jsxs("div", { className: "xdd-marking", children: [
        u.jsxs("div", { className: "xdd-marking-text", children: [u.jsx("strong", { children: "Optional: connect specific regions" }), u.jsx("p", { className: "f35642-bridge-guide", role: "status", children: !selected.A ? "Draw or choose a region in Donor A\u2019s spectrum. Without regions, the whole sounds are used." : !selected.B ? "A is chosen. Now choose or draw a region in Donor B." : "Both regions are chosen. Connect them with " + methodName + "." })] }),
        u.jsxs("div", { className: "xdd-pair", children: [u.jsx("span", { className: "a" + (pairA ? " on" : ""), children: "A \xB7 " + (pairA || "\u2014") }), u.jsx("i", { children: "\u2194" }), u.jsx("span", { className: "b" + (pairB ? " on" : ""), children: "B \xB7 " + (pairB || "\u2014") })] }),
        u.jsx("button", { type: "button", className: "xdd-connect f35642-connect", disabled: !selected.A || !selected.B || mismatched("A") || mismatched("B") || plan.links.length >= 12, onClick: link, children: selected.A && selected.B ? "Connect regions" : "Choose A + B" })
      ] }),
      u.jsx("div", { className: "xdd-links f35634-links", children: plan.links.length ? plan.links.map((l, i) => {
        const a = plan.regions.find((r) => r.id === l.a), b = plan.regions.find((r) => r.id === l.b);
        return u.jsxs("div", { className: "xdd-link f35634-link" + (activeLink === l.id ? " active" : ""), children: [u.jsx("button", { type: "button", className: "xdd-link-name f35635-link-focus", "aria-pressed": activeLink === l.id, onClick: () => {
          setActiveLink(l.id);
          setSelected({ A: l.a, B: l.b });
          change((p) => ({ ...p, operation: l.mode, imprintDirection: l.direction || p.imprintDirection }));
        }, children: [u.jsx("b", { children: String(i + 1).padStart(2, "0") }), u.jsx("span", { children: "A " + (__f35635FeatureName[a?.feature] || "?") + (l.mode === "imprint" ? l.direction === "A_to_B" ? " \u2192 " : l.direction === "B_to_A" ? " \u2190 " : " ? " : " \u2194 ") + "B " + (__f35635FeatureName[b?.feature] || "?") })] }), u.jsxs("select", { "aria-label": "Connection " + (i + 1) + " synthesis rule", value: l.mode, onChange: (/** @type {Xen.FieldInput} */ e) => {
          const value = e.currentTarget.value;
          change((p) => ({ ...p, links: p.links.map((x) => x.id === l.id ? { ...x, mode: value, direction: value === "imprint" ? x.direction || "A_to_B" : null } : x) }));
        }, children: [u.jsx("option", { value: "cross", children: "Cross" }), u.jsx("option", { value: "imprint", children: "Imprint" }), u.jsx("option", { value: "interlock", children: "Interlock" })] }), l.mode === "imprint" ? u.jsxs("select", { "aria-label": "Connection " + (i + 1) + " imprint direction", value: l.direction || "", onChange: (/** @type {Xen.FieldInput} */ e) => {
          const value = e.currentTarget.value;
          change((p) => ({ ...p, links: p.links.map((x) => x.id === l.id ? { ...x, direction: value } : x) }));
        }, children: [u.jsx("option", { value: "", children: "Set direction!" }), u.jsx("option", { value: "A_to_B", children: "A \u2192 B" }), u.jsx("option", { value: "B_to_A", children: "B \u2192 A" })] }) : null, u.jsx("button", { type: "button", className: "xdd-x", "aria-label": "Remove connection " + (i + 1), onClick: () => {
          setActiveLink(null);
          change((p) => ({ ...p, links: p.links.filter((x) => x.id !== l.id) }));
        }, children: "\xD7" })] }, l.id);
      }) : u.jsx("p", { className: "xdd-none", children: "No connections: the build uses the whole of A and B with " + methodName + "." }) }),
      u.jsxs("label", { className: "xdd-remainder f35635-remainder", children: [u.jsx("span", { children: "Unlinked sound material" }), u.jsxs("select", { "aria-label": "Treatment of unlinked material", value: plan.remainder, onChange: (/** @type {Xen.FieldInput} */ e) => {
        const value = e.currentTarget.value;
        change((p) => ({ ...p, remainder: value }));
      }, children: [u.jsx("option", { value: "undecided", children: "Undecided" }), u.jsx("option", { value: "linked_only", children: "Use only linked properties" }), u.jsx("option", { value: "keep_A", children: "Keep the rest of A" }), u.jsx("option", { value: "keep_B", children: "Keep the rest of B" })] }), u.jsx("small", { children: "Unlinked frequency bands stay from A or B at the same moment as the first connection, blended seamlessly at band edges." })] })
    ] }),
    u.jsx(__F35636Output, { body, current: bodyCurrent, problem: bodyProblem, settings: bodySettings, onSettings: setBodySettings, job: bodyJob, buildReady: autoReady, buildLabel: linked ? "Build & hear" : "Auto-" + methodName + " & hear", hasLinks: linked > 0, onBuild: autoBuild, onCancel: cancelBody, onListen: () => void listen("result"), audition, onSave: () => void saveBody(), onUse: () => void useBody(), onHearCarrier: () => void hearHybridInCarrier(), transferReady, actionFeedback: feedback, carrierPreviewBusy, onExport: () => bodyRef.current && __f35636Download(__f35636Wav(bodyRef.current), plan.name + ".wav") }),
    u.jsxs("details", { className: "xdd-keep", children: [
      u.jsx("summary", { children: "Keep, share and restore this experiment" }),
      u.jsx("p", { children: audioSaved || "A complete session holds the original recordings, marks, connections, settings and the saved carrier. The blueprint JSON holds no audio." }),
      u.jsxs("div", { className: "xdd-keep-actions", children: [
        u.jsx("button", { type: "button", onClick: exportSession, children: "Export complete session" }),
        u.jsx("button", { type: "button", onClick: () => sessionImport.current?.click(), children: "Import complete session" }),
        u.jsx("button", { type: "button", disabled: !savedFigure, onClick: restoreFigure, children: "Restore saved figure" }),
        u.jsx("button", { type: "button", onClick: exportPlan, children: "Export blueprint \u2193" }),
        u.jsx("button", { type: "button", onClick: () => importRef.current?.click(), children: "Import blueprint \u2191" }),
        u.jsx("input", { ref: sessionImport, type: "file", accept: ".xds", hidden: true, onChange: (/** @type {Xen.FieldInput} */ e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          void importSession(file);
        } }),
        u.jsx("input", { ref: importRef, type: "file", accept: ".json,application/json", hidden: true, onChange: (/** @type {Xen.FieldInput} */ e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          void importPlan(f);
        } })
      ] })
    ] })
  ] });
}
