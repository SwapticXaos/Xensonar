/**
 * Material Forge — Donor Workshop Visuals, Miniatures & Control Panels
 *
 * Extracted from `src/rooms/lab.js` (executes inside the `js-019-xen-room-lab` IIFE).
 * See `CONTRIBUTING.md` for the shared room symbol glossary (`P`, `u`, `pe`, `Vt`, `xt`).
 *
 * Zone: COLD (studio UI & offline inspection; must not run while Live Room is playing).
 */

// ============================================================================
// 1. Donor Selection, Canvas Setup & Spectrogram / Waveform Painting
// ============================================================================
function __f341Selection(/** @type {Pick<Xen.SourceAsset, 'monoSamples' | 'leftSamples' | 'rightSamples' | 'sampleRate' | 'importStartSec' | 'importDurationSec'>} */ source, /** @type {import('../ts/forge/forgeState').ForgeFigure} */ model) {
  const preferred = model.bodyV3?.sourceChannelIndex === 1 ? source.rightSamples : source.leftSamples;
  const pcm = preferred?.length ? preferred : source.monoSamples;
  const start = Math.max(0, Math.round(source.importStartSec * source.sampleRate)), end = Math.min(pcm.length, start + Math.round(source.importDurationSec * source.sampleRate));
  return { samples: pcm.subarray(start, end), sampleRate: source.sampleRate, duration: (end - start) / source.sampleRate, eventStart: __F341Workbench.getConfig().params.materialPilot ? 0 : model.bodyV3?.eventStartSec ?? 0, eventDuration: __F341Workbench.getConfig().params.materialPilot ? (end - start) / source.sampleRate : model.hybrid.samples.length / model.hybrid.sampleRate };
}
function __f341CanvasSetup(/** @type {HTMLCanvasElement} */ canvas) {
  const box = canvas.getBoundingClientRect(), ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(box.width)), h = canvas.dataset.output ? 160 : canvas.dataset.f350Sample ? Math.max(280, Math.round(box.height) || 380) : 520;
  const pw = Math.round(w * ratio), ph = Math.round(h * ratio);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}
function __f341Heatmap(/** @type {CanvasRenderingContext2D} */ ctx, /** @type {import('../ts/forge/dualDonor').SpectrumHeat | null | undefined} */ heat, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) {
  if (!heat) return;
  let small = __F343HeatCanvas.get(heat);
  if (!small) {
    small = document.createElement("canvas");
    small.width = heat.width;
    small.height = heat.height;
    const /** @type {CanvasRenderingContext2D} */ c = small.getContext("2d"), image = c.createImageData(heat.width, heat.height);
    for (let i = 0; i < heat.values.length; i++) {
      const db = 20 * Math.log10(Math.max(1e-12, heat.values[i]) / Math.max(1e-12, heat.maximum)), t = Math.max(0, Math.min(1, (db + 66) / 66));
      image.data[i * 4] = Math.round(10 + 245 * t ** 2);
      image.data[i * 4 + 1] = Math.round(18 + 185 * Math.sin(t * Math.PI * 0.7));
      image.data[i * 4 + 2] = Math.round(35 + 130 * Math.sin(t * Math.PI));
      image.data[i * 4 + 3] = 255;
    }
    c.putImageData(image, 0, 0);
    __F343HeatCanvas.set(heat, small);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(small, x, y, w, h);
}
/**
 * @param {Float32Array} samples
 * @returns {import('../ts/forge/dualDonor').WaveformPeaks}
 */
function __f343WaveIndex(samples) {
  let index = __F343WaveIndices.get(samples);
  if (index) return index;
  const step = 128, count = Math.ceil(samples.length / step), min = new Float32Array(count), max = new Float32Array(count);
  let peak = 0;
  for (let block = 0; block < count; block++) {
    let lo = 0, hi = 0;
    const first = block * step, last = Math.min(samples.length, first + step);
    for (let i = first; i < last; i++) {
      const s = samples[i];
      if (s < lo) lo = s;
      if (s > hi) hi = s;
      peak = Math.max(peak, Math.abs(s));
    }
    min[block] = lo;
    max[block] = hi;
  }
  index = { step, min, max, peak };
  __F343WaveIndices.set(samples, index);
  return index;
}
/**
 * Lowest and highest sample between `a` and `b`.
 * @param {Float32Array} samples
 * @param {import('../ts/forge/dualDonor').WaveformPeaks} index
 * @param {number} a
 * @param {number} b
 */
function __f343WaveRange(samples, index, a, b) {
  const step = index.step, n = samples.length;
  a = Math.max(0, Math.min(n, a));
  b = Math.max(a, Math.min(n, b));
  let low = 0, high = 0;
  const firstBlock = Math.min(index.min.length, Math.ceil(a / step));
  const endBlock = Math.min(index.min.length, Math.floor(b / step));
  const firstEnd = Math.min(b, firstBlock * step);
  for (let i = a; i < firstEnd; i++) {
    const s = samples[i];
    low = Math.min(low, s);
    high = Math.max(high, s);
  }
  for (let j = firstBlock; j < endBlock; j++) {
    low = Math.min(low, index.min[j]);
    high = Math.max(high, index.max[j]);
  }
  for (let i = Math.max(firstEnd, endBlock * step); i < b; i++) {
    const s = samples[i];
    low = Math.min(low, s);
    high = Math.max(high, s);
  }
  return [low, high];
}
/**
 * Draws the donor in the Workshop: spectrogram, waveform, rows of measurements, marks and what the figure reads. x = 0…1 of the selection.
 * @param {HTMLCanvasElement | null} canvas
 * @param {import('../ts/forge/dualDonor').WorkshopSelection | null} selection
 * @param {any} body measurements of the analysed part (frames)
 * @param {any} model the donor model with its `sourceIndex`
 * @param {import('../ts/forge/dualDonor').SpectrumHeat | null} heat
 * @param {import('../ts/forge/dualDonor').WorkshopRecipe} config
 * @param {import('../ts/forge/dualDonor').AnalysisLayer} layer
 * @param {[number, number] | null} range marked by dragging
 * @param {number | null} point looked at
 * @param {number[]} [viewport] visible part
 * @param {import('../ts/forge/dualDonor').MaterialRun[]} [runs]
 * @param {number | null} [selectedRun]
 */
function __f341Paint(canvas, selection, body, model, heat, config, layer, range, point, viewport = [0, 1], runs = [], selectedRun = null) {
  if (!canvas || !selection) return;
  const setup = __f341CanvasSetup(canvas), { ctx, w } = setup, sy = canvas.dataset?.f350Sample ? setup.h / 520 : 1, h = setup.h / sy;
  ctx.scale(1, sy);
  const left = w < 500 ? 64 : 84, right = 14, iw = Math.max(1, w - left - right), lo = viewport[0], hi = viewport[1], duration = selection.duration;
  const xpos = (/** @type {number} */ f) => left + (f - lo) / (hi - lo) * iw;
  ctx.fillStyle = "#080d18";
  ctx.fillRect(0, 0, w, h);
  ctx.font = "11px system-ui";
  ctx.fillStyle = "#8394ae";
  ctx.fillText("Frequenz", 9, 25);
  ctx.fillText("Wellenform", 9, 287);
  __f341Heatmap(ctx, heat, xpos(0), 28, iw / (hi - lo), 218);
  ctx.fillStyle = "#080d18";
  ctx.fillRect(0, 0, left, h);
  ctx.fillRect(w - right, 0, right, h);
  ctx.fillStyle = "#8394ae";
  for (const hz of [1e4, 3e3, 1e3, 300, 100]) if (hz < selection.sampleRate * 0.46) {
    const y = 28 + 218 * (1 - Math.log(hz / 35) / Math.log(selection.sampleRate * 0.46 / 35));
    ctx.fillText(hz >= 1e3 ? hz / 1e3 + " kHz" : hz + " Hz", 9, y);
  }
  const waveIndex = __f343WaveIndex(selection.samples), peak = waveIndex.peak;
  ctx.strokeStyle = "#62cdd2";
  ctx.beginPath();
  for (let px = 0; px < iw; px++) {
    const a = Math.floor((lo + px / iw * (hi - lo)) * selection.samples.length), b = Math.max(a + 1, Math.floor((lo + (px + 1) / iw * (hi - lo)) * selection.samples.length));
    const [low, high] = __f343WaveRange(selection.samples, waveIndex, a, b);
    ctx.moveTo(left + px, 291 - low / Math.max(1e-9, peak) * 30);
    ctx.lineTo(left + px, 291 - high / Math.max(1e-9, peak) * 30);
  }
  ctx.stroke();
  const eventLo = selection.eventStart / duration, eventHi = (selection.eventStart + selection.eventDuration) / duration;
  ctx.fillStyle = "#02040a99";
  if (xpos(eventLo) > left) ctx.fillRect(left, 28, Math.min(iw, xpos(eventLo) - left), 298);
  if (xpos(eventHi) < left + iw) ctx.fillRect(Math.max(left, xpos(eventHi)), 28, left + iw - Math.max(left, xpos(eventHi)), 298);
  const frames = body.frames ?? [], hop = Math.max(body.frameHopSec ?? 0.0125, selection.eventDuration / Math.max(1, frames.length - 1));
  if (layer === "pitch") {
    ctx.strokeStyle = "#bef264";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let continuing = false;
    for (const f of frames) {
      const x = xpos((selection.eventStart + f.timeSec) / duration), hz = f.f0Hz;
      if (x < left || x > left + iw) {
        continuing = false;
        continue;
      }
      if (!(hz > 0) || f.pitchConfidence < 0.45) {
        continuing = false;
        continue;
      }
      const y = 28 + 218 * (1 - Math.log(hz / 35) / Math.log(selection.sampleRate * 0.46 / 35));
      if (continuing) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      continuing = true;
    }
    ctx.stroke();
  }
  if (layer === "resonance") {
    ctx.fillStyle = "#fbbf24";
    for (const f of frames) {
      const x = xpos((selection.eventStart + f.timeSec) / duration);
      if (x < left || x > left + iw) continue;
      for (const peak2 of (f.spectralPeaks ?? []).slice(0, 8)) {
        const hz = peak2.hz;
        if (!(hz > 35)) continue;
        const y = 28 + 218 * (1 - Math.log(hz / 35) / Math.log(selection.sampleRate * 0.46 / 35));
        ctx.globalAlpha = Math.max(0.2, Math.min(1, peak2.amplitude ?? 0.5));
        ctx.fillRect(x - 1, y - 1, 3, 3);
      }
    }
    ctx.globalAlpha = 1;
  }
  const rowTop = 338, rowHeight = 22;
  for (let r = 0; r < __F341Workbench.layers.length; r++) {
    const l = __F341Workbench.layers[r], y = rowTop + r * rowHeight;
    ctx.fillStyle = l.id === layer ? "#172639" : "#101925";
    ctx.fillRect(left, y, iw, rowHeight - 3);
    ctx.fillStyle = l.id === layer ? l.color : "#8b9bb0";
    ctx.font = "10px system-ui";
    ctx.fillText({ material: "Material", noise: "Noise", pitch: "Pitch", resonance: "Resonances", dynamics: "Level", attack: "Onset" }[l.id], 5, y + 13);
    if (l.id === "material") {
      for (const win of model.sourceIndex?.windows ?? []) {
        const a = xpos((selection.eventStart + win.startSample / model.sampleRate) / duration), b = xpos((selection.eventStart + win.endSample / model.sampleRate) / duration);
        ctx.fillStyle = "#2dd4bf66";
        ctx.fillRect(Math.max(left, a), y, Math.max(0, Math.min(left + iw, b) - Math.max(left, a)), rowHeight - 3);
        ctx.fillStyle = "#b6ffed";
        if (b - a > 20) ctx.fillText(String(win.id + 1), Math.max(left, a) + 4, y + 13);
      }
    } else for (const f of frames) {
      const a = xpos((selection.eventStart + f.timeSec - hop * 0.5) / duration), b = xpos((selection.eventStart + f.timeSec + hop * 0.5) / duration);
      if (a > left + iw || b < left) continue;
      const entry = body.onsetEvidence, observed = l.id === "attack" && (model.atlas ? f.role === "attack" : entry && ["transient", "level-rise"].includes(entry.kind) && f.timeSec + hop * 0.5 >= entry.startSec && f.timeSec - hop * 0.5 <= entry.endSec);
      let v = l.id === "noise" ? f.aperiodicity : l.id === "pitch" ? f.pitchConfidence : l.id === "dynamics" ? f.relativeLevel : l.id === "attack" ? observed ? model.atlas ? model.atlas.attacks.find((a2) => f.center >= a2.start && f.center <= a2.end)?.confidence ?? 0 : entry.confidence : 0 : Math.min(1, (f.spectralPeaks?.length ?? 0) / 16);
      ctx.fillStyle = l.id === "attack" ? observed ? model.atlas || entry.kind === "transient" ? l.color : "#e2b65b" : "#64748b" : l.color;
      ctx.globalAlpha = 0.06 + Math.max(0, Math.min(1, v ?? 0)) * 0.85;
      ctx.fillRect(Math.max(left, a), y, Math.max(1, Math.min(left + iw, b) - Math.max(left, a)), rowHeight - 3);
    }
    ctx.globalAlpha = 1;
  }
  for (const d of model.sourceIndex?.frameDecisions ?? []) {
    const f = frames[d.frame];
    if (!f) continue;
    const x = xpos((selection.eventStart + f.timeSec) / duration);
    if (x < left || x > left + iw) continue;
    ctx.fillStyle = d.reasons.includes("manual") || d.reasons.includes("source-state") ? "#2dd4bf" : d.reasons.includes("evolving") ? "#38bdf8" : d.reasons.includes("accepted") ? "#34d399" : d.reasons.includes("air") || d.reasons.includes("shape") ? "#fb7185" : "#64748b";
    ctx.fillRect(x, rowTop + rowHeight - 6, 3, 3);
  }
  const colors = { include: "#2dd4bf", exclude: "#fb7185", texture: "#f472b6", tonal: "#a3e635" };
  for (const region of config.regions) {
    const a = Math.max(left, xpos(region.start)), b = Math.min(left + iw, xpos(region.end));
    if (b <= a) continue;
    ctx.strokeStyle = colors[region.role];
    ctx.lineWidth = 2;
    ctx.strokeRect(a, 28, b - a, 298);
    ctx.fillStyle = colors[region.role] + "33";
    ctx.fillRect(a, 28, b - a, 298);
  }
  if (range) {
    const a = Math.max(left, xpos(range[0])), b = Math.min(left + iw, xpos(range[1]));
    ctx.fillStyle = "#c4b5fd33";
    ctx.fillRect(a, 28, b - a, 445);
    ctx.strokeStyle = "#c4b5fd";
    ctx.lineWidth = 1;
    ctx.strokeRect(a, 28, b - a, 445);
  }
  if (point != null) {
    ctx.strokeStyle = "#e2e8f0aa";
    ctx.beginPath();
    ctx.moveTo(xpos(point), 28);
    ctx.lineTo(xpos(point), 473);
    ctx.stroke();
  }
  ctx.fillStyle = "#a6b3c6";
  ctx.font = "10px system-ui";
  for (let i = 0; i <= 6; i++) {
    const f = lo + (hi - lo) * i / 6, x = xpos(f);
    ctx.fillText((f * duration).toFixed(2) + " s", x - 9, 493);
  }
  ctx.fillStyle = "#637891";
  ctx.fillText("Click = inspect \xB7 Drag = mark region \xB7 analysis and editing are separate", left, 515);
  const params = config.params;
  const visibleRuns = selectedRun == null ? runs : runs.filter((_, i) => i === selectedRun);
  for (const run of visibleRuns) {
    const g = run.workbenchRead;
    if (!g) continue;
    const a = xpos((selection.eventStart + g.safeLo / model.sampleRate) / duration), b = xpos((selection.eventStart + g.safeHi / model.sampleRate) / duration);
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.max(left, a), 330);
    ctx.lineTo(Math.min(left + iw, b), 330);
    ctx.stroke();
    const f = (selection.eventStart + g.firstSourceCenter / model.sampleRate) / duration, x = xpos(f);
    if (x < left || x > left + iw) continue;
    ctx.fillStyle = "#e2fef6";
    ctx.beginPath();
    ctx.moveTo(x, 332);
    ctx.lineTo(x - 4, 325);
    ctx.lineTo(x + 4, 325);
    ctx.fill();
  }
  {
    ctx.font = "10px system-ui";
    ctx.fillStyle = "#f472b6";
    ctx.fillText("Weight \xD7" + params.noise.toFixed(2), Math.max(left, w - 165), rowTop + rowHeight + 13);
  }
  ctx.fillStyle = "#c4b5fd";
  ctx.fillText(params.motion === 0 ? "Materialposition gehalten" : params.direction === "pendulum" ? "Pendulum \xD7" + params.motion.toFixed(2) : params.direction === "reverse" ? "Backward \xD7" + params.motion.toFixed(2) : "Forward \xD7" + params.motion.toFixed(2), Math.max(left, w - 165), rowTop + 13);
  canvas.__f341Geometry = { left, width: iw, lo, hi, rowTop: rowTop * sy, rowHeight: rowHeight * sy };
}
// ============================================================================
// 2. Material Planning, Decision Readouts & Preview Progress
// ============================================================================
/**
 * A slider of the recipe with "Base" / "Auto" (= null: the analysis decides).
 * @param {import('../ts/forge/dualDonor').WorkshopControl} props
 */
function __F341Control({ label, name, min, max, step = 0.01, unit = "", help }) {
  const state = P.useSyncExternalStore(__F341Workbench.subscribe, __F341Workbench.getSnapshot, __F341Workbench.getSnapshot), value = state.config.params[name], base = __F341Workbench.defaults[name];
  const automatic = value == null, effective = automatic ? name === "mapping" ? 0.5 : 1 : value;
  return u.jsxs("label", { className: "f341-control", children: [u.jsxs("span", { className: "f341-control-title", children: [u.jsx("span", { children: label }), u.jsx("button", { type: "button", className: automatic || value === base ? "f341-auto selected" : "f341-auto", onClick: (/** @type {Xen.MouseInput} */ e) => {
    e.preventDefault();
    __F341Workbench.patch({ [name]: base });
  }, children: base == null ? "Auto" : "Base" })] }), name === "detail" ? u.jsx("select", { "aria-label": label, value: effective, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ [name]: Number(e.currentTarget.value) }), children: [u.jsx("option", { value: 1, children: "Auto window \xB7 full length" }), u.jsx("option", { value: 0.5, children: "Half Length" }), u.jsx("option", { value: 0.25, children: "Quarter Length" })] }) : u.jsx("input", { type: "range", "aria-label": label, min, max, step, value: effective, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ [name]: Number(e.currentTarget.value) }) }), u.jsxs("span", { className: "f341-control-value", children: [automatic ? "Automatisch" : Number(value).toFixed(step < 0.1 ? 2 : 1) + unit, u.jsx("span", { children: help })] })] });
}
/**
 * Which part of the donor each stroke of the figure will read.
 * @param {Xen.SpectralGrid} grid
 * @param {any} model
 * @param {import('../ts/forge/dualDonor').WorkshopRecipe} config
 * @param {number} durationSec
 * @param {number} sampleRate
 * @returns {import('../ts/forge/dualDonor').MaterialPlan}
 */
function __f342Plan(grid, model, config, durationSec, sampleRate) {
  const plan = __ForgeF33.buildCarrierSupportPlan(grid, durationSec);
  if (config.params.gestaltPilot) return { ...(config.params.variantRevision === "original" ? __F356GestaltOriginal : __F356Gestalt).plan(plan, model, sampleRate, durationSec, config), error: "" };
  if (config.params.materialPilot) return { ...(config.params.variantRevision === "original" ? __F356MaterialOriginal : __F356Material).plan(plan, model, sampleRate, durationSec, config), error: "" };
  const { material } = __ForgeF33.planDonorMaterial(plan, model, sampleRate, durationSec);
  for (const voice of new Set(material.runs.map((r) => r.voice))) {
    const runs = material.runs.filter((r) => r.voice === voice), size = __F347FilmSize(model, runs, sampleRate, config.params);
    for (const run of runs) {
      const g = __ForgeF33.spectralFilmGeometry(model, run, sampleRate, size);
      run.workbenchRead = { ...g, firstSourceCenter: __F341Workbench.readPosition(g.safeLo, g.safeHi, 0, config.params) };
    }
  }
  return { ...material, error: "" };
}
/** Why a moment of the donor may or may not be used. */
function __f342DecisionText(/** @type {any} */ decision) {
  const /** @type {Record<string, string>} */ names = { "source-state": "Audible source state in the sound atlas", manual: "Allowed by direct window selection or marking", outside: "Outside the selected material windows", evolving: "Allowed in varying motion", accepted: "Similarity accepted", attack: "Before the measured attack end", tail: "Beyond the analysis boundary", quiet: "Level below 8%", pitch: "Pitch confidence too low", air: "Aperiodicity outside donor tolerance", shape: "Spectral shape outside donor tolerance" };
  return decision?.reasons?.map((/** @type {string} */ r) => names[r] ?? r).join(" \xB7 ") ?? "No decision data for this frame.";
}
/**
 * What the computer is doing while a preview is rendered; null = nothing.
 * @param {import('../ts/forge/forgeState').ForgeStoreState} runtime
 * @param {boolean} pending
 * @param {import('../ts/forge/dualDonor').MaterialPlan} planned
 * @param {any} model
 * @param {any} body
 */
function __f344PreviewProgress(runtime, pending, planned, model, body) {
  if (!pending && runtime.phase !== "rendering") return null;
  const runs = planned?.runs ?? [], voices = new Set(runs.map((run) => run.voice)).size;
  const windows = model?.sourceIndex?.windows?.length ?? 0, frames = body?.frames?.length ?? 0;
  const facts = runs.length + " carrier runs \xB7 " + voices + " voices \xB7 " + windows + " source windows";
  const p = runtime.phase === "rendering" && Number.isFinite(runtime.renderProgress) ? Math.max(0, Math.min(1, runtime.renderProgress)) : null;
  let label;
  if (p === null || p < 0.02) label = "Preparing: mapping donor to current carrier figure \xB7 " + facts;
  else if (p < 0.06) label = "Preparing donor model \xB7 " + frames + " analysis frames available";
  else if (p < 0.08) label = "Preparing material plan for transfer \xB7 " + facts;
  else if (p < 1) label = "Computing sound transfer \xB7 approx. " + Math.floor(p * 20) * 5 + " % \xB7 " + facts;
  else label = "Audio buffer computed \xB7 sending to playback \xB7 " + facts;
  return { text: label, progress: p };
}
// ============================================================================
// 3. Combination Rack, Cecilia Controls & Hybrid Result Panel
// ============================================================================
function __F351CombinationRack() {
  const session = P.useSyncExternalStore(__F352Session.subscribe, __F352Session.getSnapshot, __F352Session.getSnapshot), render = P.useSyncExternalStore(__F352Runtime.subscribe, __F352Runtime.getSnapshot, __F352Runtime.getSnapshot), wb = P.useSyncExternalStore(__F341Workbench.subscribe, __F341Workbench.getSnapshot, __F341Workbench.getSnapshot);
  const runtime = cU(), recipe = session.recipe, [error, setError] = P.useState("");
  const current = render.result?.key === __F352Runtime.identity(), supported = wb.config.params.materialPilot;
  const slider = (/** @type {'amount' | 'coupling' | 'color'} */ name, /** @type {string} */ label, /** @type {string} */ help, enabled = true) => u.jsxs("label", { className: "f351-control", children: [u.jsxs("span", { className: "f351-control-head", children: [u.jsx("span", { children: label }), u.jsx("output", { htmlFor: "f351-" + name, children: Math.round(recipe[name] * 100) + " %" })] }), u.jsx("input", { id: "f351-" + name, type: "range", min: 0, max: 100, step: 1, value: Math.round(recipe[name] * 100), disabled: !enabled, "aria-label": "Kombinieren: " + label, "aria-describedby": "f351-explain-" + name, onChange: (/** @type {Xen.FieldInput} */ e) => __F352Session.patch({ [name]: Number(e.currentTarget.value) / 100 }) }), u.jsx("small", { id: "f351-explain-" + name, children: help })] }, name);
  const audition = async () => {
    setError("");
    try {
      if (!Vt.selectDonor()) throw Error("Please load a donor first.");
      await __F352Runtime.play();
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    }
  };
  const exportAudio = async (/** @type {string} */ format) => {
    setError("");
    try {
      if (!Vt.selectDonor()) throw Error("Please load a donor first.");
      const state = pe.getState(), blob = format === "flac" ? await __f345ExportFlacCurrent(state) : await __f333ExportCurrent(state);
      Yk(blob, Xk(state.materialExport.name) + "_Donor_Cecilia." + format, "spectralForge/HybridRack");
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    }
  };
  const mode = __F352Session.modes.find((m) => m.id === recipe.mode);
  const phase = render.phase === "rendering" ? "Calculated \xB7 " + render.stage : current ? "Result up to date" : render.result ? "Recipe changed \xB7 recalculate result" : "Ready to Render";
  return u.jsxs("div", { className: "f351-combination", "data-f351-combination-rack": "true", children: [
    u.jsxs("div", { className: "f351-combo-heading", children: [u.jsx("div", { className: "f351-overline", children: "SOUND BODY" }), u.jsx("h3", { children: "Combine with" }), u.jsx("p", { children: "Donor and Cecilia. One shared musical figure." })] }),
    u.jsxs("label", { className: "f352-enable", children: [u.jsx("input", { type: "checkbox", checked: recipe.enabled, "aria-label": "Klangkombination aktivieren", onChange: (/** @type {Xen.FieldInput} */ e) => __F352Session.patch({ enabled: e.currentTarget.checked }) }), " Kombination aktiv"] }),
    u.jsxs("label", { className: "f351-selector", children: [u.jsx("span", { children: "Klangerzeugung" }), u.jsx("select", { "aria-label": "Combine with Sound Generator", value: "cecilia", children: __F352Session.providers.map((p) => u.jsx("option", { value: p.id, disabled: !p.readyForPilot, children: p.label + (p.readyForPilot ? "" : " \xB7 later") }, p.id)) })] }),
    u.jsxs("label", { className: "f351-selector", children: [u.jsx("span", { children: "Cecilia \xB7 connection method" }), u.jsx("select", { "aria-label": "Cecilia connection method", value: recipe.mode + "|" + (recipe.variantRevision === "original" ? "original" : "revised"), onChange: (/** @type {Xen.FieldInput} */ e) => {
      const parts = e.currentTarget.value.split("|");
      __F352Session.patch({ mode: parts[0], variantRevision: parts[1] });
    }, children: __F352Session.modes.flatMap((m) => ["original", "revised"].map((revision) => u.jsx("option", { value: m.id + "|" + revision, children: m.label + " \xB7 " + (revision === "original" ? "1" : "2") }, m.id + "|" + revision))) })] }),
    u.jsxs("p", { className: "f351-method-hint", children: [mode.description, " \xB7 ", recipe.variantRevision === "original" ? "Variant 1: previous rendering." : "Variant 2: recalculated coloration/coupling (\xDC)."] }),
    u.jsxs("div", { className: "f351-meter", role: "img", "aria-label": "Sound identity: Donor " + Math.round((1 - recipe.amount) * 100) + " Prozent, Cecilia " + Math.round(recipe.amount * 100) + " percent", children: [u.jsx("span", { style: { width: (1 - recipe.amount) * 100 + "%" } }), u.jsx("span", { style: { width: recipe.amount * 100 + "%" } })] }),
    slider("amount", "Sound Identity", "0%: Donor Sustain. 100%: Cecilia. Between them: loudness-aware crossfade."),
    slider("coupling", "Zustandskopplung", recipe.mode === "state" ? "Noisiness and brightness of selected donor states shape Cecilia; time and pitch remain carrier-controlled." : "Active in States mode.", recipe.mode === "state"),
    slider("color", "Spectral Complement", recipe.mode === "spectral" ? "0: blend freely. 100: gently reduce Cecilia in occupied frequency regions. Donor material remains intact." : "Active in Spectral mode.", recipe.mode === "spectral"),
    u.jsx(__F352CeciliaControls, {}),
    !supported ? u.jsx("p", { className: "f341-error", role: "status", children: "For blending, choose the \u201CSound Material \xB7 Motion\u201D listening mode. Historical spectral modes remain available separately." }) : null,
    u.jsxs("div", { className: "f351-status", role: "status", children: [u.jsx("strong", { children: phase }), render.phase === "rendering" ? u.jsx("progress", { max: 1, value: render.progress, "aria-label": "Klangkombination Fortschritt" }) : null, u.jsx("p", { children: recipe.enabled ? "Playback, result image and export use the same rendered sound." : "Activate links the recipe to playback and export." })] }),
    u.jsxs("div", { className: "f352-rack-actions", children: [u.jsx("button", { type: "button", className: "f341-primary", disabled: !recipe.enabled || !supported || !runtime.model, onClick: () => runtime.phase === "playing" || render.phase === "rendering" ? __F352Runtime.stop() : void audition(), children: runtime.phase === "playing" || render.phase === "rendering" ? "Stop / Cancel" : "Listen to Combination" }), ...["wav", "flac"].map((format) => u.jsx("button", { type: "button", disabled: !recipe.enabled || !supported || !runtime.model || render.phase === "rendering", onClick: () => void exportAudio(format), children: format.toUpperCase() }, format))] }),
    error || render.error ? u.jsx("p", { role: "alert", className: "f341-error", children: error || render.error }) : null,
    u.jsx("button", { type: "button", className: "f351-reset", onClick: () => __F352Session.reset(), children: "Reset Combination Recipe" })
  ] });
}
function __F352CeciliaControls() {
  const readerSettings = pe((s) => s.carrierIntegralSynthLab?.readerSettings), p = xR("vocal", readerSettings);
  const change = (/** @type {string} */ name, /** @type {number} */ value) => {
    const s = pe.getState(), lab = s.carrierIntegralSynthLab;
    s.setCarrierIntegralSynthLab({ ...lab, readerSettings: { ...lab.readerSettings, vocal: { ...lab.readerSettings?.vocal, [name]: value } }, updatedAt: Date.now() });
  };
  return u.jsxs("details", { className: "f352-cecilia", children: [u.jsx("summary", { children: "Cecilia tone colour" }), ...[
    ["vowel", "Vowel Shape", 0, 4, 0.05],
    ["formantShift", "Formant position", -10, 10, 0.5],
    ["breath", "Hauch", 0, 0.45, 0.01],
    ["presence", "Presence", 0, 1, 0.01]
  ].map(([name, label, min, max, step]) => u.jsxs("label", { className: "f351-control", children: [u.jsxs("span", { className: "f351-control-head", children: [label, u.jsx("output", { children: p[name].toFixed(name === "formantShift" ? 1 : 2) })] }), u.jsx("input", { type: "range", min, max, step, value: p[name], "aria-label": "Cecilia " + label, onChange: (/** @type {Xen.FieldInput} */ e) => change(/** @type {string} */ (name), Number(e.currentTarget.value)) })] }, name)), u.jsx("small", { children: "The carrier figure controls pitch motion, onsets and rests. Vowel shape, formant position, breath and presence shape Cecilia." })] });
}
function __F352ResultPanel() {
  const rendering = P.useSyncExternalStore(__F352Runtime.subscribe, __F352Runtime.getSnapshot, __F352Runtime.getSnapshot), session = P.useSyncExternalStore(__F352Session.subscribe, __F352Session.getSnapshot, __F352Session.getSnapshot);
  pe((s) => s.renderVersion);
  const canvas = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)), artifact = rendering.result, current = !!artifact && artifact.key === __F352Runtime.identity();
  P.useEffect(() => {
    if (!canvas.current || !artifact?.spectrum) return;
    const node = canvas.current;
    let pending = 0;
    const paint = () => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        const { ctx, w, h } = __f341CanvasSetup(node);
        ctx.fillStyle = "#080d18";
        ctx.fillRect(0, 0, w, h);
        __f341Heatmap(ctx, artifact.spectrum, 0, 0, w, h);
      });
    };
    paint();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(paint) : null;
    if (observer && node instanceof Element) observer.observe(node);
    return () => {
      observer?.disconnect();
      if (pending) cancelAnimationFrame(pending);
    };
  }, [artifact]);
  return u.jsxs("section", { className: "f352-result-panel", "data-f352-result-panel": "true", children: [
    u.jsxs("div", { className: "f352-result-header", children: [u.jsx("strong", { children: !session.recipe.enabled || session.recipe.amount === 0 ? __F341Workbench.getConfig().params.gestaltPilot ? "Sound Form \xB7 Rendered Result" : __F341Workbench.getConfig().params.materialPilot ? "Sound Material \xB7 Combined Result" : "Donor Sustain \xB7 Combined Result" : "Donor + Cecilia \xB7 combined result" }), u.jsx("span", { role: "status", children: rendering.phase === "rendering" ? rendering.stage : current ? "Current" : artifact ? "Recipe changed \xB7 previous result" : "Not calculated yet" })] }),
    rendering.phase === "rendering" ? u.jsx("progress", { max: 1, value: rendering.progress, "aria-label": "Forge Klangberechnung Fortschritt" }) : null,
    artifact?.spectrum ? u.jsx("canvas", { ref: canvas, "aria-label": "Spectrum of the Audible Forge Result" }) : u.jsx("p", { children: "The carrier figure controls the donor. An enabled blend adds Cecilia." }),
    artifact ? u.jsx("p", { className: "f352-result-note", children: "Output: " + (artifact.manifest.audioOrigin === "SOURCE_ONLY" ? "original donor audio only" : "original donor audio + Cecilia") + " \xB7 " + artifact.durationSec.toFixed(2) + " s \xB7 " + artifact.sampleRate + " Hz \xB7 " + artifact.material.runs.length + " sound events" }) : null,
    rendering.error ? u.jsx("p", { role: "alert", className: "f341-error", children: rendering.error }) : null
  ] });
}
/**
 * One job at a time in the Workshop (preview, original, new analysis). `begin` gives a ticket; an answer counts only while `isCurrent(ticket)`.
 * @param {{ operation: Xen.Ref<number>, activity: Xen.Ref<import('../ts/forge/dualDonor').WorkshopActivity | null>, disposed: Xen.Ref<boolean>, setBusy: (busy: boolean) => void, setPreviewPending: (pending: boolean) => void, setError: (text: string) => void }} props
 */
function __f35624WorkbenchActivity({ operation, activity, disposed, setBusy, setPreviewPending, setError }) {
  const isCurrent = (/** @type {number | null} */ token) => token != null && !disposed.current && operation.current === token && activity.current?.token === token;
  const begin = (/** @type {import('../ts/forge/dualDonor').WorkshopActivity['kind']} */ kind) => {
    if (disposed.current) return null;
    if (activity.current) Vt.stop();
    const token = ++operation.current;
    activity.current = { token, kind };
    setBusy(true);
    setPreviewPending(kind === "preview");
    setError("");
    return token;
  };
  const finish = (/** @type {number | null} */ token) => {
    if (!isCurrent(token)) return;
    activity.current = null;
    setBusy(false);
    setPreviewPending(false);
  };
  const cancel = (stopAudio = true) => {
    if (disposed.current) return;
    operation.current++;
    activity.current = null;
    setBusy(false);
    setPreviewPending(false);
    if (stopAudio) Vt.stop();
  };
  const dispose = () => {
    if (disposed.current) return;
    const owned = !!activity.current;
    disposed.current = true;
    operation.current++;
    activity.current = null;
    if (owned) Vt.stop();
  };
  const error = (/** @type {number | null} */ token, /** @type {any} */ e) => {
    if (isCurrent(token) && e?.name !== "AbortError") setError(e?.message ?? String(e));
  };
  return { begin, isCurrent, finish, cancel, dispose, error };
}
// ============================================================================
// 4. Carrier Miniature, Gestalt & Material Inspection Panels
// ============================================================================
function __F3564CarrierMiniature({ material = null }) {
  const ref = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)), grid = pe((state) => state.spectralData);
  const donor = Vt.getSnapshot(), artifact = __F352Runtime.current(), active = !!donor.source && !!donor.model;
  P.useEffect(() => {
    let timer = 0, raf = 0, lastPaint = 0, alive = true;
    const paint = () => {
      lastPaint = performance.now();
      const canvas = /** @type {HTMLCanvasElement & { __miniImg?: ImageData } | null} the picture buffer is kept on the element */ (ref.current), ctx = canvas?.getContext("2d");
      if (!canvas || !ctx || !grid?.data) return;
      const w = canvas.width, h = canvas.height, top = h - 24;
      ctx.fillStyle = "#07111b";
      ctx.fillRect(0, 0, w, h);
      let image = canvas.__miniImg;
      if (!image || image.width !== w || image.height !== top) image = canvas.__miniImg = ctx.createImageData(w, top);
      const iw = grid.width, ih = grid.height, src = grid.data, d = image.data, cR = active ? 38 : 213, cG = active ? 186 : 102, cB = active ? 171 : 48;
      for (let y = 0; y < top; y++) {
        const sy = Math.min(ih - 1, y * ih / top | 0) * iw, row = y * w;
        for (let x = 0; x < w; x++) {
          const sx = Math.min(iw - 1, x * iw / w | 0), raw = src[sy + sx] || 0, v = raw <= 0 ? 0 : raw >= 1 ? 1 : raw, i = (row + x) * 4;
          d[i] = 7 + v * cR + 0.5 | 0;
          d[i + 1] = 15 + v * cG + 0.5 | 0;
          d[i + 2] = 26 + v * cB + 0.5 | 0;
          d[i + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
      ctx.fillStyle = "#0b1c29";
      ctx.fillRect(0, top, w, h - top);
      ctx.strokeStyle = active ? "#2dd4bf" : "#b9a579";
      ctx.lineWidth = 1.3;
      const pcm = artifact?.pcm;
      if (pcm?.length) {
        ctx.beginPath();
        const mid = top + 12;
        for (let x = 0; x < w; x++) {
          const a = Math.floor(x / w * pcm.length), b = Math.max(a + 1, Math.floor((x + 1) / w * pcm.length));
          let peak = 0;
          for (let i = a; i < Math.min(b, pcm.length); i += Math.max(1, Math.floor((b - a) / 15))) peak = Math.max(peak, Math.abs(pcm[i]));
          const span = Math.min(10, peak * 10);
          ctx.moveTo(x + 0.5, mid - span);
          ctx.lineTo(x + 0.5, mid + span);
        }
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, top + 12);
        ctx.lineTo(w, top + 12);
        ctx.stroke();
      }
    };
    const schedule = () => {
      if (!alive) return;
      if (typeof requestAnimationFrame !== "function") {
        paint();
        return;
      }
      const wait = 120 - (performance.now() - lastPaint);
      if (wait <= 0) {
        if (!raf) raf = requestAnimationFrame(() => {
          raf = 0;
          if (alive) paint();
        });
      } else if (!timer) {
        timer = setTimeout(() => {
          timer = 0;
          if (alive && !raf) raf = requestAnimationFrame(() => {
            raf = 0;
            if (alive) paint();
          });
        }, wait);
      }
    };
    schedule();
    let lastRev = pe.getState().renderVersion;
    const unsub = pe.subscribe(() => {
      const rv = pe.getState().renderVersion;
      if (rv !== lastRev) {
        lastRev = rv;
        schedule();
      }
    });
    return () => {
      alive = false;
      unsub();
      if (timer) clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [grid, active, artifact?.key, material]);
  return u.jsxs("div", { className: "f3564-carrier-mini", "data-f3564-mini": "true", children: [
    u.jsx("strong", { children: "Carrier miniature" }),
    u.jsx("canvas", { ref, width: 320, height: 120, "aria-label": "Miniature carrier figure with current donor PCM motion" }),
    u.jsx("small", { children: active ? artifact ? "Orange: carrier \xB7 below: actual donor audio motion" : "Orange: carrier with loaded donor \xB7 sound motion after rendering" : "Carrier Figure \xB7 Donor Not Loaded Yet" })
  ] });
}
/** @param {{ range: [number, number] | null, selection: import('../ts/forge/dualDonor').WorkshopSelection | null, material: any }} props `material` = what the last render used */
function __F356GestaltPanel({ range, selection, material }) {
  const wb = P.useSyncExternalStore(
    __F341Workbench.subscribe,
    __F341Workbench.getSnapshot,
    __F341Workbench.getSnapshot
  ), p = wb.config.params;
  if (__forgeRichActive(p)) {
    return u.jsxs("section", { className: "dw-phrase-layout", "data-f356-gestalt": "true", children: [
      u.jsx("div", { className: "dw-phrase-main", children: u.jsx(__ForgeRichTransfer, { params: p }) }),
      u.jsxs("div", { className: "dw-phrase-side", children: [
        u.jsx(__F3564CarrierMiniature, { material }),
        u.jsx("div", { className: "dw-card", children: u.jsx(__F341Control, { label: "Transpose Carrier Together", name: "carrierTranspose", min: -48, max: 48, step: 0.1, unit: " st", help: "Shift all painted voices together without breaking their intervals." }) })
      ] })
    ] });
  }
  const info = material?.gestaltTransform;
  const names = { imprint: "Resonant Imprint", motion: "Timbre Motion", weave: "Material States", articulation: "Articulation", signature: "Donor signature", film: "Spectral film", air: "Breath & friction", freeze: "Still image", wander: "Wandering" };
  return u.jsxs("section", {
    className: "f347-control-group",
    "data-f356-gestalt": "true",
    children: [
      u.jsx("h3", { children: "Sound Form \xB7 " + names[p.gestaltMode] + (p.variantRevision === "original" ? " \xB7 1" : " \xB7 2") }),
      u.jsx("p", {
        children: "Your drawing leads pitch, voices, rhythm and dynamics. The donor lends its resonance colour and its own internal motion. Thin lines focus the pitch; wider strokes can preserve the source\u2019s irregular spectral spacing. Glissandi and changes of width or intensity shape the journey through the recording."
      }),
      u.jsxs("div", {
        className: "f3564-carrier-layout",
        children: [
          u.jsxs("div", {
            className: "f3564-carrier-controls",
            children: [
              u.jsxs("div", {
                className: "f341-controls f3564-three-cards",
                children: [
                  u.jsx(__F341Control, {
                    label: "Resonance Identity",
                    name: "gestaltIdentity",
                    min: 0,
                    max: 1,
                    step: 0.01,
                    help: "0: resonance colour moves with pitch. 1: preserve more of the donor\u2019s original resonance frequencies and spectral troughs. Most effective with a stable tonal source."
                  }),
                  u.jsx(__F341Control, {
                    label: "Internal Motion",
                    name: "gestaltMotion",
                    min: 0,
                    max: 1,
                    step: 0.01,
                    help: "0: hold a source state at the chosen position. 1: travel farther through the allowed recording. Short dots use short excerpts and an observed source attack where available."
                  }),
                  u.jsx(__F341Control, {
                    label: "Gesture Response",
                    name: "gestaltGesture",
                    min: 0,
                    max: 1,
                    step: 0.01,
                    help: "0: even source-time motion. 1: pitch movement, stroke width and changes of intensity reshape source time. Broad strokes also retain more original irregular partial spacing."
                  })
                ]
              }),
              u.jsxs("div", {
                className: "f341-controls",
                children: [
                  u.jsx(__F341Control, {
                    label: "Source Position",
                    name: "position",
                    min: 0,
                    max: 1,
                    step: 0.01,
                    help: "Choose where a held or partial source journey begins. Material States also uses this position as a gentle preference."
                  }),
                  u.jsx(__F341Control, {
                    label: "Tune Carrier Together",
                    name: "carrierTranspose",
                    min: -48,
                    max: 48,
                    step: 0.1,
                    unit: " st",
                    help: "Shift all painted voices together, keeping their intervals."
                  }),
                  u.jsxs("label", {
                    className: "f341-control",
                    children: [
                      u.jsx("span", { children: "Reference for Unpitched Material" }),
                      u.jsx("input", {
                        type: "number",
                        min: 20,
                        max: 2e4,
                        step: 1,
                        value: p.carrierNeutralHz,
                        "aria-label": "Sound Form unpitched reference",
                        onChange: (/** @type {Xen.FieldInput} */ e) => {
                          if (e.currentTarget.value)
                            __F341Workbench.patch({
                              carrierNeutralHz: Number(e.currentTarget.value)
                            });
                        }
                      }),
                      u.jsx("small", {
                        children: "Hz. Confident tonal material follows its observed fundamental; textures and uncertain passages use the source region\u2019s tonal reference, or this value when no reliable pitch is available."
                      })
                    ]
                  })
                ]
              })
            ]
          }),
          u.jsx(__F3564CarrierMiniature, { material })
        ]
      }),
      p.gestaltMode === "articulation" ? u.jsx(__F341Control, { label: "Articulation Transfer", name: "articulationAmount", min: 0, max: 1, step: 0.01, help: "Use the observed donor beginning, sustained body and ending within each painted phrase. Connected glissandi stay connected; pauses remain silent." }) : null,
      u.jsxs("label", {
        children: [
          "Source Journey ",
          u.jsx("select", {
            "aria-label": "Sound Form source journey",
            value: p.planning === "reference" ? "reference" : "neutral",
            onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ planning: e.currentTarget.value }),
            children: [
              u.jsx("option", { value: "neutral", children: "Use Allowed Source Regions" }),
              u.jsx("option", { value: "reference", children: "Use a Marked Reference Journey" })
            ]
          })
        ]
      }),
      p.planning === "reference" ? u.jsxs("div", {
        children: [
          u.jsx("span", {
            children: selection ? " Reference " + (p.referenceStart * selection.duration).toFixed(2) + "\u2013" + (p.referenceEnd * selection.duration).toFixed(2) + " s " : ""
          }),
          u.jsx("button", {
            type: "button",
            disabled: !range,
            onClick: () => __F341Workbench.patch({ referenceStart: /** @type {[number, number]} */ (range)[0], referenceEnd: /** @type {[number, number]} */ (range)[1] }),
            children: "Use Marking as Reference"
          })
        ]
      }) : null,
      u.jsx("p", {
        className: "f341-muted",
        children: p.gestaltMode === "weave" ? "Observed donor states combine level, spectral envelope, brightness and aperiodicity. Phrase selection also considers observed transitions. Include/Exclude markings remain boundaries." : p.gestaltMode === "motion" ? "Signed pitch movement and changes in the stroke shape move source time forward or backward with reflected boundaries. Pitch and pauses continue to follow the drawing." : "The original recording supplies every audible component. Resonance identity changes its spectral colouring without adding a second voice or a noise layer."
      }),
      material?.stateField ? u.jsx("p", { role: "status", children: "Observed Donor States: " + material.stateField.states.length + " \xB7 " + material.stateField.analyzedFrames + " contained analysis frames \xB7 transitions refer to source order." }) : null,
      info ? u.jsx("p", {
        role: "status",
        children: "Rendered: " + names[info.mode] + " \xB7 " + Math.round(info.identity * 100) + "% resonance identity \xB7 " + Math.round(info.motion * 100) + "% internal motion. Playback and export use this same result."
      }) : null
    ]
  });
}
/** @param {{ range: [number, number] | null, selection: import('../ts/forge/dualDonor').WorkshopSelection | null, material: any }} props `material` = what the last render used */
function __F356MaterialPanel({ range, selection, material }) {
  const wb = P.useSyncExternalStore(__F341Workbench.subscribe, __F341Workbench.getSnapshot, __F341Workbench.getSnapshot), p = wb.config.params;
  const info = material?.materialTransform;
  return u.jsxs("section", { className: "f347-control-group", "data-f356-material": "true", children: [
    u.jsx("h3", { children: "Sound Material \xB7 Carrier Moves the Recording" + (p.variantRevision === "original" ? " \xB7 1" : " \xB7 2") }),
    u.jsx("p", { children: "An experiment with the full recording: each carrier voice draws its own sound motion through the figure. Choose how source time advances and experiment with a shared pitch reference." }),
    u.jsxs("div", { className: "f3564-carrier-layout", children: [u.jsxs("div", { className: "f3564-carrier-controls", children: [
      u.jsxs("div", { className: "f341-controls f3564-three-cards", children: [
        u.jsx(__F341Control, { label: "Tune Carrier Together", name: "carrierTranspose", min: -48, max: 48, step: 0.1, unit: " st", help: "Continuously shifts all carrier voices together." }),
        u.jsxs("label", { className: "f341-control", children: [u.jsx("span", { children: "Unchanged Pitch at Carrier Position" }), u.jsx("input", { type: "number", min: 20, max: 2e4, step: 1, value: p.carrierNeutralHz, "aria-label": "Carrier Position for Unchanged Pitch", onChange: (/** @type {Xen.FieldInput} */ e) => {
          if (e.currentTarget.value) __F341Workbench.patch({ carrierNeutralHz: Number(e.currentTarget.value) });
        } }), u.jsx("small", { children: "Hz on the canvas. Fixed reference independent of the donor; above this position the entire recording shifts up, below it shifts down." })] }),
        u.jsxs("label", { className: "f341-control", children: [u.jsx("span", { children: "Source time" }), u.jsx("select", { "aria-label": "Sound Material Source Time", value: p.materialTime, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ materialTime: e.currentTarget.value, ...e.currentTarget.value === "hold" && p.position === 0 ? { position: 0.5 } : {} }), children: [u.jsx("option", { value: "stretch", children: "Full Motion \xB7 Stretch to Event Length" }), u.jsx("option", { value: "loop", children: "Independent tempo \xB7 repeat" }), u.jsx("option", { value: "hold", children: "Hold sound state" })] }), u.jsx("small", { children: p.materialTime === "stretch" ? "One continuous source region runs through each carrier event once. Its own timing variations are stretched along with it." : p.materialTime === "loop" ? "Source time runs at the original tempo; only the loop boundary is crossfaded. Pitch transposition may introduce reconstruction artifacts." : "One excerpt stays fixed. This also freezes its internal motion." })] })
      ] }),
      p.materialTime !== "stretch" ? u.jsx("div", { className: "f3564-position-row", children: u.jsx(__F341Control, { label: "Source position", name: "position", min: 0, max: 1, step: 0.01, help: "Start position within the allowed continuous source region." }) }) : null
    ] }), u.jsx(__F3564CarrierMiniature, { material })] }),
    u.jsxs("label", { children: ["Choose Source Motion ", u.jsx("select", { "aria-label": "Choose Sound Material Motion", value: p.planning === "reference" ? "reference" : "neutral", onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ planning: e.currentTarget.value }), children: [u.jsx("option", { value: "neutral", children: "Use Allowed Source Range" }), u.jsx("option", { value: "reference", children: "Fest markierter Referenzverlauf" })] })] }),
    p.planning === "reference" ? u.jsxs("div", { children: [u.jsx("span", { children: selection ? " Referenz " + (p.referenceStart * selection.duration).toFixed(2) + "\u2013" + (p.referenceEnd * selection.duration).toFixed(2) + " s " : "" }), u.jsx("button", { type: "button", disabled: !range, onClick: () => __F341Workbench.patch({ referenceStart: /** @type {[number, number]} */ (range)[0], referenceEnd: /** @type {[number, number]} */ (range)[1] }), children: "Use Marking as Reference" })] }) : null,
    u.jsx("p", { className: "f341-muted", children: "Include/Exclude limits original material. Each carrier event remains within a continuous source region. Quiet states are not individually boosted. Playback and export use the same audio buffer." }),
    info ? u.jsx("p", { role: "status", children: "Last Auditioned State: " + ({ stretch: "Motion stretched", loop: "Independent tempo", hold: "Sound state held" }[info.timeMode] ?? "Sound Material") + " \xB7 shared pitch " + info.transpose.toFixed(1) + " semitones." }) : null
  ] });
}
// ============================================================================
// 5. Workshop Visual Lifecycle, Pointer & Keyboard Interactions
// ============================================================================
/**
 * The plan for the figure on screen; computed again only when the figure, the donor or the recipe changed.
 * @param {{ effectiveModel: any, carrierState: Xen.ForgeWorkspace, duration: number, planRate: number, config: import('../ts/forge/dualDonor').WorkshopRecipe }} props
 * @returns {import('../ts/forge/dualDonor').MaterialPlan}
 */
function __F341UseMaterialPlan({ effectiveModel, carrierState, duration, planRate, config }) {
  return P.useMemo(() => {
    try {
      return effectiveModel ? __f342Plan(carrierState.spectralData, effectiveModel, config, duration, planRate) : { runs: [], error: "" };
    } catch (e) {
      return { runs: [], error: e.message };
    }
  }, [effectiveModel, config, carrierState.spectralData, carrierState.renderVersion, duration, planRate]);
}
/**
 * Draws the donor and, on demand, the spectrum of the result.
 * @param {object} props
 * @param {import('../ts/forge/dualDonor').WorkshopSelection | null} props.selection
 * @param {any} props.source
 * @param {(heat: import('../ts/forge/dualDonor').SpectrumHeat | null) => void} props.setHeat
 * @param {(text: string) => void} props.setError
 * @param {any} props.body
 * @param {Xen.Ref<HTMLCanvasElement | null>} props.canvas
 * @param {any} props.effectiveModel null = the marks leave nothing to read
 * @param {any} props.hybrid
 * @param {import('../ts/forge/dualDonor').SpectrumHeat | null} props.heat
 * @param {import('../ts/forge/dualDonor').WorkshopRecipe} props.config
 * @param {import('../ts/forge/dualDonor').AnalysisLayer} props.layer
 * @param {[number, number] | null} props.range
 * @param {number | null} props.point
 * @param {number[]} props.viewport
 * @param {string} props.materialError
 * @param {'source' | 'carrier' | string} props.linkMode source = show the strokes that read the clicked moment
 * @param {import('../ts/forge/dualDonor').MaterialRun[]} props.runs
 * @param {number | null} props.selectedRun
 * @param {boolean} props.showOutput
 * @param {Xen.Ref<HTMLCanvasElement | null>} props.outputCanvas
 * @param {{ mantle?: import('../ts/forge/dualDonor').SpectrumHeat, [detail: string]: any } | null} props.output
 * @param {string} props.workshopMode
 */
function __F341UseWorkshopVisuals({ selection, source, setHeat, setError, body, canvas, effectiveModel, hybrid, heat, config, layer, range, point, viewport, materialError, linkMode, runs, selectedRun, showOutput, outputCanvas, output, workshopMode }) {
  P.useEffect(() => {
    let cancelled = false;
    setHeat(null);
    if (selection) {
      const cached = __F341Spectrograms.get(source);
      if (cached) setHeat(cached);
      else __f341Spectrogram(selection.samples, selection.sampleRate, () => cancelled).then((value) => {
        if (value && !cancelled) {
          __F341Spectrograms.set(source, value);
          setHeat(value);
        }
      }).catch((e) => {
        if (!cancelled) setError(String(e.message ?? e));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [selection, source]);
  P.useEffect(() => {
    const node = canvas.current;
    if (!selection || !body || !node) return;
    let pending = 0;
    const paint = () => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        if (!node.isConnected) return;
        __f341Paint(node, selection, body, effectiveModel ?? { ...hybrid, sourceIndex: { ...hybrid.sourceIndex, windows: [] } }, heat, config, layer, range, point, viewport, materialError ? [] : linkMode === "source" ? runs.filter((run) => point != null && (point * selection.duration - selection.eventStart) * hybrid.sampleRate >= /** @type {number} */ (run.sourceStart) && (point * selection.duration - selection.eventStart) * hybrid.sampleRate <= /** @type {number} */ (run.sourceEnd)) : runs, linkMode === "source" ? null : selectedRun);
      });
    };
    paint();
    const obs = typeof ResizeObserver !== "undefined" ? new ResizeObserver(paint) : null;
    if (obs && node instanceof Element) obs.observe(node);
    return () => {
      obs?.disconnect();
      if (pending) cancelAnimationFrame(pending);
    };
  }, [selection, body, effectiveModel, heat, config, layer, range, point, viewport, runs, selectedRun, materialError, linkMode, workshopMode]);
  P.useEffect(() => {
    const c = outputCanvas.current;
    if (!showOutput || !c || !output?.mantle) return;
    let pending = 0;
    const paint = () => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        if (!c.isConnected) return;
        const { ctx, w, h } = __f341CanvasSetup(c);
        ctx.fillStyle = "#080d18";
        ctx.fillRect(0, 0, w, h);
        __f341Heatmap(ctx, output.mantle, 0, 0, w, h);
      });
    };
    paint();
    const obs = typeof ResizeObserver !== "undefined" ? new ResizeObserver(paint) : null;
    if (obs && c instanceof Element) obs.observe(c);
    return () => {
      obs?.disconnect();
      if (pending) cancelAnimationFrame(pending);
    };
  }, [showOutput, output, workshopMode]);
}
/**
 * Click = look at a moment, drag = mark a stretch, click on a row = choose what is measured.
 * @param {object} props
 * @param {Xen.Ref<{ start: number, x: number } | null>} props.drag
 * @param {Xen.Ref<number | null>} props.keyboardAnchor
 * @param {(layer: import('../ts/forge/dualDonor').AnalysisLayer) => void} props.setLayer
 * @param {(mode: string) => void} props.setLinkMode
 * @param {(point: number) => void} props.setPoint
 * @param {(range: [number, number] | null) => void} props.setRange
 * @param {import('../ts/forge/dualDonor').WorkshopSelection} props.selection
 * @param {any} props.hybrid
 * @param {import('../ts/forge/dualDonor').MaterialRun[]} props.runs
 * @param {(run: number | null) => void} props.setSelectedRun
 */
function __f35623WorkbenchCanvasInteractions({ drag, keyboardAnchor, setLayer, setLinkMode, setPoint, setRange, selection, hybrid, runs, setSelectedRun }) {
  const setFromPointer = (/** @type {Xen.MouseInput} */ e) => {
    const /** @type {HTMLCanvasElement} */ c = e.currentTarget, box = c.getBoundingClientRect(), g = c.__f341Geometry;
    if (!g) return null;
    return __F341Workbench.clamp(g.lo + (e.clientX - box.left - g.left) / g.width * (g.hi - g.lo), g.lo, g.hi);
  };
  const down = (/** @type {Xen.PointerInput} */ e) => {
    if (e.button !== 0) return;
    const f = setFromPointer(e);
    if (f == null) return;
    const box = e.currentTarget.getBoundingClientRect(), g = e.currentTarget.__f341Geometry, y = e.clientY - box.top;
    if (y >= g.rowTop && y < g.rowTop + g.rowHeight * 6) setLayer(__F341Workbench.layers[Math.floor((y - g.rowTop) / g.rowHeight)].id);
    drag.current = { start: f, x: e.clientX };
    keyboardAnchor.current = null;
    setLinkMode("source");
    setPoint(f);
    setRange(null);
    const sample = (f * selection.duration - selection.eventStart) * hybrid.sampleRate;
    const linked = runs.findIndex((run) => sample >= /** @type {number} */ (run.sourceStart) && sample <= /** @type {number} */ (run.sourceEnd));
    setSelectedRun(linked < 0 ? null : linked);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (/** @type {Xen.PointerInput} */ e) => {
    if (!drag.current) return;
    const f = setFromPointer(e);
    if (f == null) return;
    setPoint(f);
    if (Math.abs(e.clientX - drag.current.x) > 4) setRange([Math.min(f, drag.current.start), Math.max(f, drag.current.start)]);
  };
  const up = (/** @type {Xen.PointerInput} */ e) => {
    if (drag.current) {
      move(e);
      drag.current = null;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  return { down, move, up };
}
/**
 * Arrows move the point (with Shift: mark), Space plays, Ctrl/Cmd+Z undoes, Esc closes; Tab stays inside the dialog.
 * @param {object} props
 * @param {Xen.Ref<HTMLCanvasElement | null>} props.canvas
 * @param {import('../ts/forge/dualDonor').WorkshopSelection | null} props.selection
 * @param {number | null} props.point
 * @param {number[]} props.viewport
 * @param {(point: number) => void} props.setPoint
 * @param {(mode: string) => void} props.setLinkMode
 * @param {Xen.Ref<number | null>} props.keyboardAnchor
 * @param {(range: [number, number] | null) => void} props.setRange
 * @param {() => void} props.close
 * @param {Xen.Ref<HTMLElement | null>} props.dialog
 * @param {import('../ts/forge/forgeState').ForgeStoreState} props.runtime
 * @param {() => Promise<void>} props.preview
 * @param {() => void} props.stopPreview
 * @param {boolean} props.previewPending
 */
function __f35623WorkbenchKeyboard({ canvas, selection, point, viewport, setPoint, setLinkMode, keyboardAnchor, setRange, close, dialog, runtime, preview, stopPreview, previewPending }) {
  const keydown = (/** @type {Xen.KeyInput} */ e) => {
    if (e.target === canvas.current && selection && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      const start = point ?? viewport[0], next = __F341Workbench.clamp(start + (e.key === "ArrowLeft" ? -1 : 1) * 0.01 / selection.duration, 0, 1);
      setPoint(next);
      setLinkMode("source");
      if (e.shiftKey) {
        if (keyboardAnchor.current == null) keyboardAnchor.current = start;
        setRange([Math.min(keyboardAnchor.current, next), Math.max(keyboardAnchor.current, next)]);
      } else {
        keyboardAnchor.current = null;
        setRange(null);
      }
    }
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) {
      e.preventDefault();
      e.shiftKey ? __F341Workbench.redo() : __F341Workbench.undo();
    }
    if (e.key === "Tab") {
      const nodes = [.../** @type {NodeListOf<HTMLInputElement>} */ (/** @type {HTMLElement} */ (dialog.current).querySelectorAll('button,input,select,[tabindex="0"]'))].filter((n) => !n.disabled && n.offsetParent !== null), first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }
    if ((e.key === " " || e.code === "Space") && e.target === dialog.current) {
      e.preventDefault();
      if (e.repeat) return;
      runtime.phase === "playing" || runtime.phase === "rendering" || previewPending ? stopPreview() : void preview();
    }
    e.stopPropagation();
  };
  return keydown;
}
// ============================================================================
// 6. Analysis View, Expert Controls, A/B Compare & Output Card
// ============================================================================
/**
 * The donor with its measurements, and the rules for what may be used.
 * @param {{ action: import('../ts/forge/dualDonor').WorkshopButton, config: import('../ts/forge/dualDonor').WorkshopRecipe, layer: import('../ts/forge/dualDonor').AnalysisLayer, setLayer: (layer: import('../ts/forge/dualDonor').AnalysisLayer) => void, point: number | null, range: [number, number] | null, selection: import('../ts/forge/dualDonor').WorkshopSelection, availableRoles: Record<string, string>, mark: (role: string) => void, reanalyse: () => Promise<void>, setViewport: (viewport: number[]) => void, drag: Xen.Ref<any>, [detail: string]: any }} props
 */
function __f35623WorkbenchAnalysisView({ action, analysisText, availableRoles, body, busy, canvas, choiceIndex, config, down, drag, frame, frameIndex, hybrid, layer, mark, materialMode, metrics, move, point, range, reanalyse, selection, setLayer, setViewport, source, sourceMode, up }) {
  return u.jsxs("div", { className: "f341-main", children: [u.jsxs("div", { className: "f341-source", children: [
    u.jsxs("div", { className: "f341-viewtools", children: [u.jsx("strong", { children: "Donor Selection \xB7 Spectrum & Time" }), action("Entire Selection", () => setViewport([0, 1])), action("Enlarge Marking", () => range && setViewport(range), !range)] }),
    u.jsx("canvas", { ref: canvas, className: "f341-canvas", "data-f350-sample": "true", "aria-label": "Donor Spectrum with Analysis Layers", tabIndex: 0, onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: () => {
      drag.current = null;
    } }),
    u.jsxs("div", { className: "f341-layerbuttons", children: __F341Workbench.layers.map((item) => action(item.label, () => setLayer(item.id), false, { key: item.id, "aria-pressed": layer === item.id, style: { borderColor: layer === item.id ? item.color : void 0, color: layer === item.id ? item.color : void 0 } })) }),
    u.jsx("p", { className: "f341-explanation", children: config.params.gestaltPilot ? layer === "material" ? "Turquoise marks the allowed original source regions. Each carrier phrase stays in one connected region." : "The original PCM supplies the sound. Confident pitch observations guide tonal transport; resonance colour and gesture-shaped source time form this listening mode." : materialMode ? layer === "material" ? "Turquoise shows allowed continuous source regions. The recording is not filtered here by sound similarity." : "Analysis describes the source; it does not determine transposition or split sound into tone and noise here." : sourceMode ? layer === "dynamics" ? "The measured donor level acts as a sound-state index: quieter carrier passages select softer source states, louder passages select stronger states." : layer === "material" ? "All audible sound states are available; your Include and Exclude markings restrict the source." : analysisText[layer] : analysisText[layer] }),
    u.jsx("p", { className: "f341-muted", children: materialMode ? "The entire selected recording is available. Drag to mark a region; Include and Exclude shape source motion." : sourceMode ? "The entire marked source is available. Quiet and strong states provide different Donor Sustain material. Drag to mark, use arrow keys to inspect." : "Dimmed regions lie outside the automatically analyzed sound event. A marking there can be analyzed as a new donor selection. Sample keyboard: arrows inspect, Shift + arrows select." })
  ] }), u.jsxs("aside", { className: "f341-inspector", children: [
    u.jsx("h3", { children: "Material & Examined Position" }),
    u.jsx("p", { children: point == null ? "Click the sequence or an analysis row." : (point * selection.duration).toFixed(3) + " s in selection \xB7 " + (source.importStartSec + point * selection.duration).toFixed(3) + " s in file" }),
    u.jsxs("details", { className: "f350-analysis-details", children: [u.jsx("summary", { children: "Measured Analysis Values" }), frame ? u.jsxs("dl", { children: [["Fundamental Frequency", metrics.pitchHz > 0 ? metrics.pitchHz.toFixed(1) + " Hz" : "not reliable"], ["Pitch Confidence", (metrics.confidence * 100).toFixed(0) + " %"], ["Noise indicator", (metrics.noise * 100).toFixed(1) + " %"], ["Relative Level", (metrics.level * 100).toFixed(0) + " %"], ["Spectral peaks", String(frame.spectralPeaks?.length ?? 0)], ["Materialentscheidung", __f342DecisionText(choiceIndex?.frameDecisions?.[frameIndex])], ["Analysevorschlag", hybrid.kind === "periodic" ? "periodisch" : hybrid.kind === "modal" ? "Resonant material" : "Textur"]].map(([a, b]) => u.jsxs("div", { children: [u.jsx("dt", { children: a }), u.jsx("dd", { children: b })] }, a)) }) : u.jsx("p", { className: "f341-muted", children: point == null ? "Analysis values appear here." : "This position lies outside the current event analysis." })] }),
    u.jsx("h3", { children: sourceMode ? "Observed Attacks" : "Onset & Material Rules" }),
    u.jsx("p", { className: "f341-muted", children: sourceMode ? (hybrid.atlas?.attacks?.length ?? 0) + " brief level rises observed. A selection boundary with ongoing sound counts as sustained sound." : __F347OnsetText(body) }),
    !sourceMode && !materialMode && u.jsxs("div", { className: "f347-choice", children: [
      u.jsxs("label", { children: ["Material Strategy", u.jsxs("select", { "aria-label": "Donor Materialstrategie", disabled: config.params.windowMode !== "auto" || config.regions.some((r) => r.role === "include"), value: config.params.materialPolicy, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ materialPolicy: e.currentTarget.value }), children: [u.jsx("option", { value: "similar", children: "Prefer Similar States" }), u.jsx("option", { value: "evolving", children: "Allow Varying Motion" })] })] }),
      u.jsx("p", { children: config.params.windowMode !== "auto" || config.regions.some((r) => r.role === "include") ? "Direct window selection or your Include markings determine the material here." : config.params.materialPolicy === "similar" ? "Aperiodicity, spectral shape, level and, for periodic material, pitch confidence restrict the candidate pool. Adjust tolerance or choose motion mode." : "Local changes in spectral shape, level and aperiodicity divide the motion into material segments. Noisy or changing frames are not rejected solely for their sound class." }),
      u.jsxs("label", { children: [(config.params.materialPolicy === "similar" ? "Similarity Tolerance" : "Sensitivity to Segment Changes") + " \xB7 " + config.params.selectionTolerance.toFixed(2) + "\xD7", u.jsx("input", { type: "range", "aria-label": "Donor selection tolerance", min: 0.5, max: 2.5, step: 0.05, value: config.params.selectionTolerance, disabled: config.params.windowMode !== "auto" || config.regions.some((r) => r.role === "include"), onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ selectionTolerance: Number(e.currentTarget.value) }) })] }),
      u.jsx("p", { children: config.params.materialPolicy === "similar" ? "Higher = wider similarity tolerance. Level and pitch limits remain part of this strategy." : "Higher = more sensitive to local changes; more material segments. This is a segmentation choice, not a rating of the sound." }),
      u.jsx("p", { children: (choiceIndex?.windows?.length ?? 0) + " permitted material windows \xB7 " + (choiceIndex?.acceptedFrames?.length ?? 0) + " accepted analysis frames" + (choiceIndex?.fallback ? " \xB7 automatic fallback region" : "") })
    ] }),
    u.jsx("h3", { children: "Edit Material" }),
    u.jsx("p", { children: range ? "Markiert: " + (range[0] * selection.duration).toFixed(3) + "\u2013" + (range[1] * selection.duration).toFixed(3) + " s" : "Drag to select a region directly in the sequence." }),
    u.jsx("div", { className: "f341-mark-actions", children: Object.entries(availableRoles).map(([id, label]) => action(label, () => mark(id), !range, { key: id, "data-f341-mark": id })) }),
    action("Reanalyze Region as Donor", () => void reanalyse(), !range || busy),
    !sourceMode && !materialMode && u.jsxs("label", { className: "f341-select", children: [u.jsx("span", { children: "Direkte Fensterwahl" }), u.jsx("select", { "aria-label": "Donor material window", value: config.params.windowMode, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ windowMode: e.currentTarget.value }), children: [u.jsx("option", { value: "auto", children: "Choose by Material Strategy" }), u.jsx("option", { value: "all", children: "Allow Entire Analyzed Sound Body" }), u.jsx("option", { value: "pin", children: "Lock One Original Auto Window" })] })] }),
    !sourceMode && !materialMode && config.params.windowMode === "pin" ? u.jsx("select", { "aria-label": "Hold auto window", value: config.params.windowId, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ windowId: Number(e.currentTarget.value) }), children: (hybrid.sourceIndex?.windows ?? []).map((win) => u.jsx("option", { value: win.id, children: "Window " + (win.id + 1) + " \xB7 " + ((win.endSample - win.startSample) / hybrid.sampleRate).toFixed(2) + " s" }, win.id)) }) : null,
    u.jsx("p", { className: "f341-muted", children: materialMode ? "Include selects source regions, Exclude removes them. Without markings, the entire selection is available." : sourceMode ? "Include limits the source; Exclude removes regions. Without these markings, all audible states remain available." : config.regions.some((r) => r.role === "include") ? "Manual Include regions replace automatic window selection. Excluded regions are then subtracted." : "Noise/Tonal markings weight the spectrum used there. They do not change measured analysis values." })
  ] })] });
}
/** @param {{ materialMode: boolean, sourceMode: boolean, config: import('../ts/forge/dualDonor').WorkshopRecipe, controls: import('../ts/forge/dualDonor').WorkshopControl[], runs: import('../ts/forge/dualDonor').MaterialRun[], outputCurrent: boolean, output: any, planned: import('../ts/forge/dualDonor').MaterialPlan }} props */
function __f35631WorkbenchExpertControls({ materialMode, sourceMode, config, controls, runs, outputCurrent, output, planned }) {
  return !materialMode && u.jsxs("details", { className: "f350-specialist", children: [
    u.jsx("summary", { children: sourceMode ? "Source Motion & Formant Position" : "Spectral Projection Controls" }),
    u.jsxs("div", { className: "f341-controls-header", children: [u.jsxs("div", { children: [u.jsx("h3", { children: "03 \xB7 Design Transfer" }), u.jsx("p", { children: "The carrier figure controls time, pitch motion and rests. Control changes stop the preview. The current recipe is rendered on the next play. Apply activates it in Forge." })] }), u.jsxs("label", { className: "f341-select", children: [u.jsx("span", { children: "Material direction" }), u.jsx("select", { "aria-label": "Donor material direction", value: config.params.direction, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ direction: e.currentTarget.value }), children: [u.jsx("option", { value: "pendulum", children: "Pendulum" }), u.jsx("option", { value: "forward", children: "Forward" }), u.jsx("option", { value: "reverse", children: "Backward" })] })] })] }),
    ...[
      ["Project Spectrum onto Carrier Figure", ["mapping", "resonance", "formant", "spread"]],
      ["Read Material & Transfer Dynamics", ["motion", "position", "dynamics"]],
      ["Weight existing spectral components", ["noise", "tonal"]]
    ].filter(([, names]) => !sourceMode || names.includes("motion")).map(([title, names]) => u.jsxs("div", { className: "f347-control-group", children: [u.jsx("h4", { children: title }), u.jsx("div", { className: "f341-controls", children: controls.filter((c) => names.includes(c.name) && (!sourceMode || ["resonance", "formant", "position"].includes(c.name) || c.name === "motion" && config.params.sustainFlavor === "motion")).map((item) => u.jsx(__F341Control, item, item.name)) })] }, title)),
    !sourceMode && config.params.signaturePilot && u.jsx("p", { className: "f341-muted", children: "Donor-fidelity experiments: Preserve Spectrum opens the carrier mask; Preserve Source Motion avoids local pitch normalization. All three at 0 = baseline engine without experiments. Scale Peak Neighbors also changes analysis-window lobes; its quality depends on the material. With a static image, the second control cannot preserve moving vibrato. Neither experiment changes the saved original samples." }),
    !sourceMode && u.jsx("p", { className: "f341-muted", children: "Noise and tonal weights both default to 1: no additional separation. The weights are a spectral interpretation, not isolated breath/noise or tonal tracks. With textures lacking reliable partial frequencies, their separate effects may be subtle." }),
    !sourceMode && u.jsxs("div", { className: "f347-window-controls", children: [
      u.jsxs("label", { children: ["Spectral Grain Windows \xB7 Rule", u.jsxs("select", { "aria-label": "Donor Fensterregel", value: config.params.windowStrategy, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ windowStrategy: e.currentTarget.value }), children: [u.jsx("option", { value: "capacity", children: "F3-45 \xB7 By Available Material Span" }), u.jsx("option", { value: "structure", children: "By Periods & Local Changes" }), u.jsx("option", { value: "duration", children: "Custom Target Duration" })] })] }),
      u.jsx(__F341Control, controls.find((c) => c.name === "detail")),
      config.params.windowStrategy === "duration" ? u.jsxs("label", { children: ["Target duration \xB7 " + config.params.windowMs.toFixed(0) + " ms", u.jsx("input", { type: "range", "aria-label": "Donor window target duration", min: 8, max: 170, step: 1, value: config.params.windowMs, onChange: (/** @type {Xen.FieldInput} */ e) => __F341Workbench.patch({ windowMs: Number(e.currentTarget.value) }) })] }) : null,
      u.jsx("p", { children: config.params.windowStrategy === "capacity" ? "The established F3-45 rule remains the baseline: the shortest allowed material span per voice limits window length." : config.params.windowStrategy === "structure" ? "The rule estimates duration from observed periods and local changes. Stronger changes shorten windows; available material span still limits their length." : "Target duration is rounded to a power-of-two FFT size and limited by available material span." }),
      u.jsx("p", { "data-f347-window-summary": "true", children: runs.length ? "Actual " + [...new Set(runs.filter((r) => r.workbenchRead).map((r) => /** @type {NonNullable<import('../ts/forge/dualDonor').MaterialRun['workbenchRead']>} */ (r.workbenchRead).size))].sort((a, b) => a - b).map((n) => n + " Samples / " + (n / (outputCurrent ? output.buffer.sampleRate : planned.sampleRate) * 1e3).toFixed(1) + " ms \xB7 grid " + ((outputCurrent ? output.buffer.sampleRate : planned.sampleRate) / n).toFixed(1) + " Hz").join(" \xB7 ") + " \xB7 " + (outputCurrent ? "gerendert" : "geplant") : "Window sizes appear once the figure contains a carrier run." }),
      u.jsx("p", { children: "Short windows track changes more closely but resolve frequency more coarsely. Long windows preserve finer spectral structure. Original PCM excerpts are read with overlap and projected spectrally in full; analysis values do not replace the audio." })
    ] }),
    sourceMode && u.jsx(__F341Control, { label: "Formant position", name: "formant", min: -12, max: 12, step: 0.5, unit: " st", help: "0 preserves the original source pitch. This shift is an intentional timbral change." })
  ] });
}
/** @param {{ action: import('../ts/forge/dualDonor').WorkshopButton, wb: any, busy: boolean }} props */
function __f35631WorkbenchABCompare({ action, wb, busy }) {
  return u.jsxs("details", { className: "f347-recipe-compare", children: [u.jsx("summary", { children: "Optional: Compare Two Transfer Recipes" }), u.jsxs("div", { children: [action("Remember Recipe A", () => __F341Workbench.storeA(), busy), action(wb.compareSide === "A" ? "Switch to Recipe B" : "Load Recipe A", () => __F341Workbench.toggleAB(), !wb.hasA || busy)] }), u.jsx("p", { className: "f341-muted", children: "Only controls and markings change. Source, carrier and tempo remain the same. Each side is heard with the normal Play control; no finished audio take is saved." })] });
}
/**
 * A parameter preset fits every donor; a donor variant also keeps the marks and fits only this one.
 * @param {{ presetName: string, setPresetName: (name: string) => void, setError: (text: string) => void, config: import('../ts/forge/dualDonor').WorkshopRecipe, materialError: string, action: import('../ts/forge/dualDonor').WorkshopButton }} props
 */
function __f35631WorkbenchPresetSave({ presetName, setPresetName, setError, config, materialError, action }) {
  return u.jsxs("footer", { className: "f341-footer", children: [u.jsx("input", { "aria-label": "Name your custom recipe", placeholder: "Name Preset or Donor Variant", value: presetName, onChange: (/** @type {Xen.FieldInput} */ e) => setPresetName(e.currentTarget.value) }), action("Save Parameter Preset", () => {
    try {
      const item = __F341Workbench.savePreset(presetName);
      __F341Workbench.set({ ...config, preset: item.id });
      setPresetName("");
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, !presetName.trim()), action("Save Donor Variant", () => {
    try {
      const item = __F341Workbench.savePreset(presetName, true);
      __F341Workbench.set({ ...config, preset: item.id });
      setPresetName("");
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, !presetName.trim() || !!materialError)] });
}
/**
 * @param {{ hybrid: any, sourceMode: boolean }} props
 * @returns {import('../ts/forge/dualDonor').WorkshopControl[]}
 */
function __f35631WorkbenchControlDescriptors({ hybrid, sourceMode }) {
  return [
    { label: "Projection \xB7 Partial Structure \u2194 Canvas", name: "mapping", min: 0, max: 1, help: "Auto follows the analysis suggestion and figure width. You can override this assumption with the control." },
    { label: "Preserve resonances", name: "resonance", min: 0, max: 1, help: hybrid?.kind === "periodic" ? "Periodic donor \xB7 active resonance correction." : "Inactive for this donor \xB7 requires periodic material." },
    { label: "Donor spectrum preserved \xB7 experiment", name: "sourceSpectrum", min: 0, max: 1, step: 0.05, help: "0 = exactly the previous sound. Higher values retain more of the original donor frequencies instead of cutting them with the carrier canvas. Pitch, glissandi and voices remain carrier-controlled. Noise components may also become more pronounced." },
    { label: "Original motion preserved \xB7 experiment", name: "sourceMotion", min: 0, max: 1, step: 0.05, help: hybrid?.kind === "periodic" ? "0 = previous normalization. 1 = preserve natural vibrato and source pitch motion relative to the carrier melody; playback remains tied to source motion. To isolate the effect, set Donor Spectrum to 1 and Material Motion to Forward." : "The source was not recognized as stably tonal: this experiment does not change pitch mapping here." },
    { label: "Scale peak neighbourhood \xB7 experiment", name: "spectralCohesion", min: 0, max: 1, step: 0.05, help: "0 = previous sound. 1 = when transposing, frequency spacings immediately around spectral peaks shift proportionally too. This may preserve rough or complex sounds differently, but can also create blur. Active only in this experimental listening mode." },
    { label: "Resonance position", name: "formant", min: -12, max: 12, step: 0.5, unit: " st", help: hybrid?.kind === "periodic" ? "Shifts resonance correction." : "Inactive for this donor \xB7 requires periodic material." },
    { label: "Spectral width", name: "spread", min: 0.5, max: 2, help: "Affects the broad-area component." },
    { label: sourceMode ? "Body Change Speed" : "Material motion", name: "motion", min: 0, max: 3, help: sourceMode ? "Motion only: pace of slow, phase-compatible loop changes. 0 holds the same body." : "0 holds the source position." },
    { label: sourceMode ? "Preferred source position" : "Start position in window", name: "position", min: 0, max: 1, help: sourceMode ? "When seam quality is similar, prefer a loop body closer to this source position." : "Start center within the yellow FFT-safe span for each carrier run." },
    { label: "Noise Component Weight", name: "noise", min: 0, max: 2, help: hybrid?.kind === "texture" ? "Texture: no separate partial structure. Energy correction can balance relative weighting." : "Relative weight; total energy is compensated." },
    { label: "Weight tonal parts", name: "tonal", min: 0, max: 2, help: hybrid?.kind === "texture" ? "Texture: no separate partial structure; effect may be absent." : "Weight around partial frequencies; not an isolated tonal stem." },
    { label: "Balance Donor Level", name: "dynamics", min: 0, max: 1, help: "0 retains more microdynamics." },
    { label: "Shorten Windows", name: "detail", min: 0.25, max: 1, step: 0.25, help: "Powers of two: full, half or quarter length of the selected window rule." }
  ];
}
/**
 * The hybrid as a recording like any other: from here on the Forge does not know that it was made of two.
 * @param {import('../ts/forge/dualDonor').HybridBody} result
 * @param {string} name
 */
function __f35636Asset(result, name) {
  const pcm = result.samples, duration = pcm.length / result.sampleRate;
  return {
    id: "dual-" + result.revision,
    kind: "audio",
    fileName: (name || "Hybrid Donor") + ".wav",
    sampleRate: result.sampleRate,
    monoSamples: pcm,
    leftSamples: pcm,
    rightSamples: pcm,
    midSamples: pcm,
    sideSamples: new Float32Array(pcm.length),
    channelCount: 1,
    numberOfChannels: 1,
    waveformPreview: E4e(pcm, 1024),
    stereoWidthPreview: new Float32Array(1024),
    durationSec: duration,
    originalDuration: duration,
    importStartSec: 0,
    importDurationSec: duration,
    dualDonorManifest: result.manifest,
    contentRevision: result.revision
  };
}
/** @param {import('../ts/forge/dualDonor').DonorRecording} source */
function __f35636Wav(source) {
  return /** @type {NonNullable<typeof globalThis.__XenWaveCoreW01>} */ (globalThis.__XenWaveCoreW01).exportWav({ channels: [source.samples], sampleRate: source.sampleRate, frames: source.samples.length }, { format: "float32" });
}
function __f35636Download(/** @type {Blob} */ blob, /** @type {string} */ name) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url;
  a.download = name.replace(/[^a-z0-9._ -]/gi, "_");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1e3);
}
function __f35636PortableRevision(/** @type {Uint8Array} */ bytes) {
  let a = 2166136261, b = 2246822519;
  for (let i = 0; i < bytes.length; i++) {
    a = Math.imul(a ^ bytes[i], 16777619);
    b = Math.imul(b ^ bytes[i], 3266489917);
  }
  return "pcm64:" + bytes.length + ":" + (a >>> 0).toString(16) + ":" + (b >>> 0).toString(16);
}
async function __f35636RevisionMatches(/** @type {Uint8Array} */ bytes, /** @type {unknown} */ expected, /** @type {number | null} */ sr = null, /** @type {number | null} */ count = null) {
  if (typeof expected !== "string") return false;
  if (expected.startsWith("pcm64:")) return __f35636PortableRevision(bytes) === expected;
  const digest = await __f35635Digest(bytes);
  return (sr == null ? digest : digest + ":" + sr + ":" + count) === expected;
}
/**
 * The .xds file: "XDS1", length of the header, header (JSON), then the samples of A, B, result and figure.
 * @param {import('../ts/forge/dualDonor').DualDonorSession} value
 */
async function __f35636SessionFile(value) {
  const entries = [];
  for (const slot of /** @type {import('../ts/forge/dualDonor').BenchAudition['slot'][]} */ (["A", "B", "result"])) {
    const s = slot === "result" ? value.result : value.sources[slot];
    if (s) entries.push({ slot, sampleRate: s.sampleRate, length: s.samples.length, revision: s.revision, duration: s.duration, pcmRevision: __f35636PortableRevision(new Uint8Array(s.samples.buffer, s.samples.byteOffset, s.samples.byteLength)) });
  }
  const grid = value.carrier?.spectralSnapshot ? new Float32Array(value.carrier.spectralSnapshot) : null;
  if (grid) entries.push({ slot: "carrier-grid", length: grid.length, pcmRevision: __f35636PortableRevision(new Uint8Array(grid.buffer)) });
  const encoder = new TextEncoder(), header = encoder.encode(JSON.stringify({
    schema: "xensonar-dual-donor-session-v2",
    plan: value.plan,
    settings: value.settings,
    carrier: value.carrier ? { ...value.carrier, spectralSnapshot: null } : null,
    workbench: value.workbench ?? null,
    combination: value.combination ?? null,
    stateContractVersion: 3,
    renderContext: value.renderContext ?? null,
    resultManifest: value.result?.manifest ?? null,
    resultRevision: value.result?.revision ?? null,
    pcm: entries
  }));
  const size = new ArrayBuffer(4);
  new DataView(size).setUint32(0, header.length, true);
  return new Blob([new Uint8Array([88, 68, 83, 49]), size, header, .../** @type {BlobPart[]} */ (/** @type {import('../ts/forge/dualDonor').BenchAudition['slot'][]} */ (["A", "B", "result"]).map((slot) => slot === "result" ? value.result?.samples : value.sources[slot]?.samples).filter(Boolean)), ...grid ? [grid] : []], { type: "application/octet-stream" });
}
/**
 * Reads an .xds file. Every recording must match its fingerprint, otherwise nothing is loaded.
 * @param {File} file
 * @returns {Promise<import('../ts/forge/dualDonor').DualDonorSession & { sources: import('../ts/forge/labState').DonorPair<import('../ts/forge/dualDonor').DonorRecording> }>}
 */
async function __f35636ReadSession(file) {
  if (file.size > 72 * 1024 * 1024 || file.size < 12) throw Error("Invalid session size.");
  const bytes = await file.arrayBuffer(), v = new DataView(bytes);
  if (v.getUint32(0, false) !== 1480872753) throw Error("Not a Dual Donor audio session.");
  const len = v.getUint32(4, true);
  if (len > 12 * 1024 * 1024 || len + 8 > bytes.byteLength) throw Error("Invalid session header.");
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, len)));
  if (!["xensonar-dual-donor-session-v1", "xensonar-dual-donor-session-v2"].includes(h.schema)) throw Error("Unsupported audio session.");
  const sources = /** @type {import('../ts/forge/labState').DonorPair<import('../ts/forge/dualDonor').DonorRecording>} */ (/** @type {unknown} */ ({ A: null, B: null })), slots = /* @__PURE__ */ new Set();
  let /** @type {import('../ts/forge/dualDonor').HybridBody | null} */ result = null, at = 8 + len;
  for (const /** @type {{ slot: string, length: number, sampleRate: number, revision: string, pcmRevision: string }} */ p of h.pcm) {
    const grid = p.slot === "carrier-grid";
    if (!["A", "B", "result", "carrier-grid"].includes(p.slot) || !Number.isSafeInteger(p.length) || p.length < (grid ? 1 : 256) || p.length > 12e6 || !grid && !(p.sampleRate >= 8e3 && p.sampleRate <= 192e3) || at + p.length * 4 > bytes.byteLength) throw Error("Invalid session audio.");
    if (slots.has(p.slot)) throw Error("Duplicate session audio.");
    slots.add(p.slot);
    const samples = new Float32Array(bytes.slice(at, at + p.length * 4));
    at += p.length * 4;
    for (const x of samples) if (!Number.isFinite(x)) throw Error("Session contains invalid audio.");
    if (grid) {
      if (!h.carrier || !await __f35636RevisionMatches(new Uint8Array(samples.buffer), p.pcmRevision)) throw Error("Carrier figure does not match its content revision.");
      h.carrier.spectralSnapshot = samples;
      continue;
    }
    const source = { samples, sampleRate: p.sampleRate, duration: p.length / p.sampleRate, revision: p.revision };
    if (!await __f35636RevisionMatches(new Uint8Array(samples.buffer), p.pcmRevision, p.sampleRate, p.length)) throw Error("Session audio does not match its saved content revision.");
    if (p.slot === "result") result = { ...source, manifest: h.resultManifest };
    else sources[/** @type {import('../ts/forge/dualDonor').DonorSlot} */ (p.slot)] = source;
  }
  if (at !== bytes.byteLength) throw Error("Unexpected trailing session data.");
  if (!sources.A || !sources.B) throw Error("Session needs both original donor recordings.");
  if (result && (!h.resultManifest?.recipe || !Array.isArray(h.resultManifest.recipe.links) || typeof h.resultManifest.key !== "string")) throw Error("Completed audio has no valid saved render recipe.");
  if (result) result.manifest = { ...result.manifest, recipe: __f35634Clean(result.manifest.recipe) };
  const plan = __f35634Clean(h.plan);
  let current = false;
  if (result && h.resultManifest) {
    try {
      current = h.resultManifest.version === __F35636DualDSP.forPlan(plan).version && h.resultManifest.key === __F35636DualDSP.key(plan, sources, h.settings ?? {});
    } catch {
    }
  }
  for (const slot of /** @type {import('../ts/forge/dualDonor').DonorSlot[]} */ (["A", "B"])) {
    const revision = await __f35635PCMRevision(sources[slot]);
    sources[slot].revision = revision;
    plan.sources[slot] = { .../** @type {import('../ts/forge/dualDonor').DonorChoice} */ (plan.sources[slot]), kind: "file", id: "session:" + revision, revision };
  }
  if (result) {
    result.revision = await __f35635PCMRevision(result);
    result.manifest = current ? { ...result.manifest, key: __F35636DualDSP.key(plan, sources, h.settings ?? {}), sourceRevisions: { A: /** @type {string} */ (sources.A.revision), B: /** @type {string} */ (sources.B.revision) }, recipe: plan } : { ...result.manifest, key: "last-render:" + (result.manifest?.key ?? result.revision) };
  }
  return { plan, sources, result, settings: h.settings, carrier: h.carrier, workbench: h.workbench, combination: h.combination, renderContext: h.renderContext ?? null };
}
/** @param {import('../ts/forge/dualDonor').HybridBody | null} body */
function __f35657AnalysisText(body) {
  const a = body?.manifest?.analysis;
  if (!Array.isArray(a) || !a.length) return "";
  const pitch = (/** @type {import('../ts/forge/dualDonor').LinkReport['A']} */ x) => x?.f0 ? Math.round(x.f0) + " Hz" : "no stable pitch";
  return a.map((l, i) => "Connection " + (i + 1) + ": A " + pitch(l.A) + " \xB7 B " + pitch(l.B) + (l.alignment === "events" ? " \xB7 attacks A/B " + l.A.onsets + "/" + l.B.onsets + (l.A.onsets && l.B.onsets ? ", " + l.matchedOnsets + " aligned" : "") : " \xB7 linear time")).join("  \xB7  ");
}
/**
 * A row of buttons, one of them chosen.
 * @param {{ label: string, value: string, options: string[][], onChange: (value: any) => void, className?: string }} props `options`: value, text, hint
 */
function __F35657Segmented({ label, value, options, onChange, className = "" }) {
  return u.jsx("div", { role: "radiogroup", "aria-label": label, className: "xdd-seg " + className, children: options.map(([v, text, hint]) => u.jsxs("button", { type: "button", role: "radio", "aria-checked": value === v, "data-value": v, className: value === v ? "on" : "", onClick: () => onChange(v), children: [u.jsx("strong", { children: text }), hint ? u.jsx("small", { children: hint }) : null] }, v)) });
}
/**
 * Build, hear, hand over. "Use in Forge" and "Save" need `current` = the hybrid still belongs to the recipe on screen.
 * @param {{ body: import('../ts/forge/dualDonor').HybridBody | null, current: boolean, problem: string, settings: Required<import('../ts/forge/dualDonor').DualDonorSettings>, onSettings: (settings: Required<import('../ts/forge/dualDonor').DualDonorSettings>) => void, job: import('../ts/forge/dualDonor').HybridBuild, buildReady: boolean, buildLabel: string, hasLinks: boolean, onBuild: () => void, onCancel: () => void, onListen: () => void, audition: import('../ts/forge/dualDonor').BenchAudition | null, onSave: () => void, onUse: () => void, onHearCarrier: () => void, onExport: () => void, transferReady: boolean, actionFeedback: import('../ts/forge/dualDonor').HandoverFeedback | null, carrierPreviewBusy: boolean }} props
 */
function __F35636Output({ body, current, problem, settings, onSettings, job, onBuild, buildLabel, buildReady, onCancel, onListen, audition, onSave, onUse, onHearCarrier, transferReady, actionFeedback, carrierPreviewBusy, onExport, hasLinks }) {
  const set = (/** @type {import('../ts/forge/dualDonor').DualDonorSettings} */ patch) => onSettings({ ...settings, ...patch }), pct = (/** @type {number} */ v) => Math.round(v * 100) + "%", bal = settings.balance ?? 0.5, balEnd = settings.balanceEnd ?? bal;
  const analysis = __f35657AnalysisText(body);
  const slider = (label, aria, min, max, step, value, onChange, readout, hint) => u.jsxs("label", { className: "xdd-field", children: [u.jsxs("span", { className: "xdd-field-head", children: [u.jsx("span", { children: label }), u.jsx("output", { children: readout })] }), u.jsx("input", { type: "range", "aria-label": aria, min, max, step, value, onChange: (/** @type {Xen.FieldInput} */ e) => onChange(Number(e.currentTarget.value)) }), hint ? u.jsx("small", { children: hint }) : null] });
  return u.jsxs("section", { className: "xdd-panel xdd-build f35636-output", "aria-label": "Hybrid donor output", children: [
    u.jsx("div", { className: "xdd-panel-head", children: u.jsxs("div", { children: [u.jsx("span", { className: "xdd-over", children: "03 \xB7 BUILD" }), u.jsx("h3", { children: "One new donor" })] }) }),
    u.jsxs("div", { className: "xdd-build-grid", children: [
      u.jsxs("div", { className: "xdd-controls", role: "group", "aria-label": "Hybrid settings", children: [
        u.jsxs("label", { className: "xdd-field", children: [u.jsxs("span", { className: "xdd-field-head", children: [u.jsx("span", { children: "Length" }), u.jsx("output", { children: settings.duration.toFixed(1) + " s" })] }), u.jsx("input", { type: "number", "aria-label": "Hybrid duration", min: 0.1, max: 8, step: 0.1, value: settings.duration, onChange: (/** @type {Xen.FieldInput} */ e) => set({ duration: Number(e.currentTarget.value) }) }), u.jsx("small", { children: "0.1 \u2013 8 s" })] }),
        slider("Strength", "Relationship strength", 0, 1, 0.01, settings.strength, (v) => set({ strength: v }), pct(settings.strength), "0 layers both aligned sounds \xB7 100 % is the full morph"),
        slider("Morph start", "Morph balance at the start", 0, 1, 0.01, bal, (v) => set({ balance: v }), pct(1 - bal) + " A / " + pct(bal) + " B", "Where Cross begins"),
        slider("Morph end", "Morph balance at the end", 0, 1, 0.01, balEnd, (v) => set({ balanceEnd: v }), pct(1 - balEnd) + " A / " + pct(balEnd) + " B", "Where Cross ends \xB7 equal = fixed blend"),
        u.jsxs("label", { className: "xdd-field", children: [u.jsx("span", { className: "xdd-field-head", children: u.jsx("span", { children: "Time alignment" }) }), u.jsxs("select", { "aria-label": "Time alignment of linked windows", value: settings.alignment === "linear" ? "linear" : "events", onChange: (/** @type {Xen.FieldInput} */ e) => set({ alignment: e.currentTarget.value }), children: [u.jsx("option", { value: "events", children: "Align attacks and loudness" }), u.jsx("option", { value: "linear", children: "Linear progress" })] }), u.jsx("small", { children: "Attacks of A and B land together, or both simply run start to end" })] })
      ] }),
      u.jsxs("div", { className: "xdd-result" + (body && !current ? " stale" : ""), children: [
        u.jsxs("div", { className: "xdd-result-bar", children: [
          u.jsx("button", { type: "button", className: "xdd-primary", "data-dual-action": "build", disabled: !buildReady || job.busy, onClick: onBuild, children: job.busy ? "Building " + Math.round(job.progress * 100) + "%" : buildLabel }),
          job.busy ? u.jsx("button", { type: "button", onClick: onCancel, children: "Cancel" }) : null,
          u.jsx("button", { type: "button", disabled: !body || job.busy, onClick: onListen, children: audition?.slot === "result" ? "\u25A0 Stop" : "\u25B6 Hear" }),
          u.jsx("button", { type: "button", "data-dual-action": "use-in-forge", disabled: !body || !current || job.busy, onClick: onUse, title: body && !current ? "Rebuild the current recipe first" : "Give this hybrid to Forge", children: "Use in Forge" }),
          u.jsx("button", { type: "button", "data-dual-action": "hear-in-carrier", disabled: !transferReady || job.busy || carrierPreviewBusy, onClick: onHearCarrier, title: !transferReady ? "Use in Forge first" : "Play your painted Carrier with this hybrid", children: "\u25B6 In Carrier" }),
          u.jsx("button", { type: "button", disabled: !body || !current || job.busy, onClick: onSave, children: "Save to Library" }),
          u.jsx("button", { type: "button", disabled: !body || job.busy, onClick: onExport, children: "Export WAV" })
        ] }),
        job.busy ? u.jsx("progress", { max: 1, value: job.progress, "aria-label": "Hybrid preparation progress" }) : null,
        body ? u.jsxs("div", { className: "xdd-hybrid", children: [u.jsx("div", { className: "xdd-hybrid-title", children: u.jsxs("span", { role: "status", children: ["Hybrid \xB7 " + body.duration.toFixed(2) + " s \xB7 " + body.manifest.recipe.links.length + " connection" + (body.manifest.recipe.links.length === 1 ? "" : "s") + " \xB7 one sound body", body && !current ? " \xB7 previous render" : ""] }) }), u.jsx(__F35634Spectrum, { slot: "H", source: body, regions: [], selected: null, feature: "all", links: [], activeLink: null, editable: false, onPick: () => {
        }, onAdd: () => {
        } })] }) : u.jsx("div", { className: "xdd-hybrid empty", children: u.jsx("p", { children: buildReady ? "Nothing built yet. The hybrid appears here as a spectrogram." : "Load a sound into A and B to begin." }) }),
        analysis ? u.jsx("p", { className: "xdd-analysis", "data-dual-analysis": "true", children: analysis }) : null,
        problem && hasLinks ? u.jsx("p", { className: "xdd-warn", role: "alert", children: problem }) : null,
        body && !current ? u.jsx("p", { className: "xdd-note", children: "The recipe changed. The last completed hybrid stays available; build again for the current recipe." }) : null,
        transferReady ? u.jsx("p", { className: "xdd-ok f35637-transfer-confirm", "data-dual-transfer-ready": "true", role: "status", children: "\u2713 In Forge \xB7 available in the Audio Import Rack" }) : null,
        actionFeedback ? u.jsx("p", { className: "xdd-note " + actionFeedback.kind, role: "status", "aria-live": "polite", children: actionFeedback.text }) : null
      ] })
    ] })
  ] });
}
