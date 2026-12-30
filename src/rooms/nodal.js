/**
 * Nodal Synth Room (js-020-xen-room-nodal)
 *
 * Lazy-loaded Nodal synthesis room UI and interactive modal/string network editor.
 * Connects node/edge physical modeling parameters, excitation presets, and live
 * playfield auditioning to the Nodal DSP engine.
 */

(() => {
  "use strict";
  /**
   * The instrument of an existing note, edited here and put back. `sourcePreset` = the preset the note had when it was opened;
   * if it has another one by now, nothing is replaced.
   * @param {Xen.NodalInstrument} instrument
   * @param {{ noteId: string, trackId: string, sourcePreset: string }} target
   */
  function nodalUpdateMelodicInstrument(instrument, target) {
    if (!target || !target.noteId || !target.trackId || !target.sourcePreset)
      throw new Error("No Melodic note block selected for updating.");
    const state = EQ();
    if (!state?.loopComposer) throw new Error("Melodic session is unavailable.");
    /** @type {any} */
    const composer = $n(state.loopComposer);
    const track = composer.tracks.find((t) => t.id === target.trackId);
    const note = composer.notes.find((n) => n.id === target.noteId && n.trackId === target.trackId);
    if (!track || !note || yW(track, note) !== target.sourcePreset)
      throw new Error("The original note block has changed. Reopen it from Melodic Loop.");
    const prior = nodalFindInstrument(target.sourcePreset, composer);
    if (!prior) throw new Error("The original Nodal instrument is no longer available.");
    // Persist the edited recipe as an immutable source revision, never as PCM.
    const normalized = __XenNodalModel.normalize(instrument);
    const entry = __XenNodalLibrary.save(normalized);
    const preset = "nodal:" + entry.id + "@" + entry.revision;
    composer.nodalInstruments = { ...composer.nodalInstruments, [preset]: entry.instrument };
    for (const lane of composer.tracks) {
      if (lane.instrumentPreset === target.sourcePreset) {
        lane.instrumentPreset = preset;
        if (lane.label === prior.name) lane.label = entry.instrument.name;
      }
    }
    for (const block of composer.notes)
      if (block.instrumentPresetOverride === target.sourcePreset)
        block.instrumentPresetOverride = preset;
    // Keep only snapshots still referenced by any track or note. Otherwise repeated
    // revisions of the same sound would eventually exhaust the embedded source cap.
    const usedPresets = new Set(composer.tracks.map((lane) => lane.instrumentPreset));
    for (const block of composer.notes)
      if (block.instrumentPresetOverride) usedPresets.add(block.instrumentPresetOverride);
    for (const key of Object.keys(composer.nodalInstruments))
      if (!usedPresets.has(key)) delete composer.nodalInstruments[key];
    // Keep the original note focused. Never add a reference note or another lane.
    composer.selectedTrackId = target.trackId;
    composer.selectedNoteId = target.noteId;
    OLe({
      ...state,
      loopComposer: composer,
      activeWorkspace: "microtonal-logic",
      logicView: "melodic",
      status: "Instrument updated: " + entry.instrument.name
    });
    window.dispatchEvent(new CustomEvent("xensonar:nodal-melodic-changed", { detail: composer }));
    return { updated: true, entry, preset, trackId: target.trackId, noteId: target.noteId };
  }
  /**
   * A new track of the Melodic Loop with this instrument; it is saved to the library first.
   * @param {Xen.NodalInstrument} instrument
   * @param {boolean} [withReference] one note at the base pitch, so that there is something to hear
   */
  function nodalSendToMelodic(instrument, withReference = true) {
    const entry = __XenNodalLibrary.save(instrument),
      preset = "nodal:" + entry.id + "@" + entry.revision;
    const state = EQ() ?? Oqe({ initialSession: null, externalLogicView: "melodic" }),
      composer = /** @type {any} */ ($n(state.loopComposer)),
      trackId =
        "nodal-track-" + Date.now().toString(36) + "-" + (++__NodalTransferSequence).toString(36);
    composer.nodalInstruments = { ...composer.nodalInstruments, [preset]: entry.instrument };
    const track = uR(
      {
        id: trackId,
        label: entry.instrument.name,
        color: "#72ddd0",
        volume: 0.85,
        instrumentRole: "texture",
        instrumentPreset: preset,
        patternPresetId: null,
        pan: 0,
        enabled: true
      },
      composer.tracks.length
    );
    composer.tracks.push(track);
    composer.selectedTrackId = trackId;
    composer.activeTrackIds = Array.from(new Set([...composer.activeTrackIds, trackId]));
    if (withReference) {
      const index = composer.pitchSteps.findIndex((step) => Math.abs((step.ratio ?? 0) - 1) < 1e-8),
        channelIndex = Math.max(0, index);
      const stepSec = lD({ composer, bpm: state.materialExport.bpm }) / iD(composer);
      const note = pr(composer, {
        id: trackId + "-note",
        trackId,
        channelIndex,
        lineId: composer.pitchLines[channelIndex]?.id,
        startUnit: 0,
        durationUnits: Math.max(
          1,
          Math.min(iD(composer), entry.instrument.articulation.durationSec / stepSec)
        ),
        velocity: 0.8,
        fadeInUnits: 0,
        fadeOutUnits: 0
      });
      composer.notes.push(note);
      composer.selectedNoteId = note.id;
    }
    OLe({
      ...state,
      loopComposer: composer,
      activeWorkspace: "microtonal-logic",
      logicView: "melodic",
      status: entry.instrument.name + " · Nodal instrument in Melodic Loop"
    });
    window.dispatchEvent(new CustomEvent("xensonar:nodal-melodic-changed", { detail: composer }));
    return { entry, preset, trackId };
  }
  /** The ratio as the player typed it, else as a fraction, else as a number. */
  function nodalRatioText(/** @type {Xen.NodalNode} */ node) {
    if (node.ratioText) {
      const a = node.ratioText.split("/").map(Number),
        v = a.length === 2 ? a[0] / a[1] : a[0];
      if (Math.abs(v - node.ratio) < 1e-10) return node.ratioText;
    }
    for (let d = 1; d <= 32; d++) {
      const n = Math.round(node.ratio * d);
      if (Math.abs(n / d - node.ratio) < 1e-10) return n + "/" + d;
    }
    return Number(node.ratio.toPrecision(7)).toString();
  }
  function nodalPresetGlyphSvg(/** @type {import('../ts/runtime/react').ElementFactory} */ h, /** @type {string} */ id) {
    const common = {
      className: "nd-preset-glyph-svg",
      viewBox: "0 0 28 28",
      width: 24,
      height: 24,
      fill: "none",
      "aria-hidden": true
    };
    switch (id) {
      case "prism":
        return h(
          "svg",
          common,
          h("polygon", {
            points: "14,3 24,14 14,25 4,14",
            stroke: "#88efe4",
            strokeWidth: 1.6,
            fill: "#78d9d018"
          }),
          h("path", {
            d: "M14 3 L14 25 M4 14 L24 14",
            stroke: "#9cf6ec",
            strokeOpacity: 0.42,
            strokeWidth: 1
          }),
          h("circle", { cx: 14, cy: 14, r: 2.5, fill: "#dffdf9" })
        );
      case "ember":
        return h(
          "svg",
          common,
          h("path", {
            d: "M14 3.5 C19 8.5 22 12.6 22 16.8 A8 8 0 0 1 6 16.8 C6 12.6 9 8.5 14 3.5 Z",
            stroke: "#f3a67e",
            strokeWidth: 1.6,
            fill: "#e4895c24"
          }),
          h("path", {
            d: "M14 10.5 C16.6 13.4 17.8 15.2 17.8 17.4 A3.8 3.8 0 0 1 10.2 17.4 C10.2 15.2 11.4 13.4 14 10.5 Z",
            stroke: "#ffd2a8",
            strokeWidth: 1.1,
            fill: "#f7b88740"
          })
        );
      case "hollow":
        return h(
          "svg",
          common,
          h("circle", {
            cx: 14,
            cy: 14,
            r: 10,
            stroke: "#caaee8",
            strokeWidth: 1.6,
            fill: "#b49acb14"
          }),
          h("circle", {
            cx: 14,
            cy: 14,
            r: 5.6,
            stroke: "#e1cdf6",
            strokeWidth: 1.2,
            strokeDasharray: "3 3"
          }),
          h("circle", { cx: 14, cy: 14, r: 2, fill: "#ecdcf9" })
        );
      case "filament":
        return h(
          "svg",
          common,
          h("path", {
            d: "M4 19 Q10 6 14 14 T24 9",
            stroke: "#d5ea8f",
            strokeWidth: 1.8,
            strokeLinecap: "round"
          }),
          h("path", {
            d: "M4 19 Q11 12 14 14 T24 9",
            stroke: "#f0f9c8",
            strokeOpacity: 0.45,
            strokeWidth: 1,
            strokeLinecap: "round"
          }),
          h("circle", { cx: 4.5, cy: 18.8, r: 2.2, fill: "#d5ea8f" }),
          h("circle", { cx: 23.5, cy: 9.2, r: 2.2, fill: "#f0f9c8" })
        );
      case "reed":
        return h(
          "svg",
          common,
          h("path", {
            d: "M9 23 V9 C9 5.5 11.4 4 14 4 C16.6 4 19 5.5 19 9 V23",
            stroke: "#7de0d4",
            strokeWidth: 1.6,
            fill: "#78d9d018"
          }),
          h("path", {
            d: "M14 7 V22 M11.5 12 H16.5 M11.5 16 H16.5",
            stroke: "#b6f5ec",
            strokeWidth: 1.15,
            strokeLinecap: "round"
          })
        );
      case "obsidian":
        return h(
          "svg",
          common,
          h("polygon", {
            points: "14,2.5 22,8.5 19,24.5 9,24.5 6,8.5",
            stroke: "#9ab6ea",
            strokeWidth: 1.6,
            fill: "#4a608833"
          }),
          h("path", {
            d: "M14 2.5 L14 24.5 M6 8.5 L14 13 L22 8.5",
            stroke: "#d8e6ff",
            strokeOpacity: 0.55,
            strokeWidth: 1
          })
        );
      default: // troodle
        return h(
          "svg",
          common,
          h("circle", {
            cx: 14,
            cy: 14,
            r: 9.5,
            stroke: "#e6a4e8",
            strokeWidth: 1.3,
            strokeOpacity: 0.55,
            strokeDasharray: "2.5 3"
          }),
          h("path", {
            d: "M14 5 L21.5 11 L18.5 21 L9.5 21 L6.5 11 Z",
            stroke: "#f0bef2",
            strokeWidth: 1.2,
            fill: "#b468c824"
          }),
          h("circle", { cx: 14, cy: 5.5, r: 1.9, fill: "#ffd7ff" }),
          h("circle", { cx: 21.2, cy: 11.2, r: 1.7, fill: "#8eece2" }),
          h("circle", { cx: 18.4, cy: 20.6, r: 1.7, fill: "#f5c790" }),
          h("circle", { cx: 9.6, cy: 20.6, r: 1.7, fill: "#f5c790" }),
          h("circle", { cx: 6.8, cy: 11.2, r: 1.7, fill: "#8eece2" }),
          h("circle", { cx: 14, cy: 14, r: 2.3, fill: "#ffe8ff" })
        );
    }
  }
  /* NODAL-FACTORY-01: nodalOpenStarter moved to src/nodal/07_sound_designer.js (global), the Melodic Loop menu needs it too */
  /**
   * Two settings of the material on one pad: across = stretch −1…1, up = balance 0…1. A drag is one step of the undo history.
   * @param {{ material: import('../ts/nodal/instrument').NodalMaterial, onChange: (patch: Partial<import('../ts/nodal/instrument').NodalMaterial>) => void, onGestureStart?: () => void, onGestureEnd?: () => void }} props
   */
  function NodalModalMap({ material, onChange, onGestureStart, onGestureEnd }) {
    const h = P.createElement,
      ref = P.useRef(/** @type {SVGSVGElement | null} */ (null)),
      active = P.useRef(false);
    function move(/** @type {Xen.ClientPoint} */ e) {
      if (!active.current) return;
      const r = /** @type {SVGSVGElement} */ (ref.current).getBoundingClientRect();
      onChange({
        stretch: Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)),
        balance: Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height))
      });
    }
    const px = (material.stretch + 1) * 200,
      py = (1 - material.balance) * 140;
    return h(
      "div",
      { className: "nd-modal-space" },
      h(
        "div",
        { className: "nd-section-label" },
        "MODAL STRUCTURE",
        h(
          "span",
          null,
          "stretch " +
            (material.stretch >= 0 ? "+" : "") +
            material.stretch.toFixed(2) +
            " · upper " +
            Math.round(material.balance * 100) +
            "%"
        )
      ),
      h(
        "svg",
        {
          ref,
          viewBox: "0 0 400 140",
          preserveAspectRatio: "none",
          role: "group",
          "aria-label": "Modal structure pad",
          tabIndex: 0,
          onPointerDown: (e) => {
            if (e.button !== 0) return;
            onGestureStart?.();
            active.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            move(e);
          },
          onPointerMove: move,
          onPointerUp: () => {
            active.current = false;
            onGestureEnd?.();
          },
          onPointerCancel: () => {
            active.current = false;
            onGestureEnd?.();
          },
          onKeyUp: () => onGestureEnd?.(),
          onBlur: () => onGestureEnd?.(),
          onKeyDown: (e) => {
            if (e.key.startsWith("Arrow")) {
              e.preventDefault();
              if (!e.repeat) onGestureStart?.();
              onChange({
                stretch: Math.max(
                  -1,
                  Math.min(
                    1,
                    material.stretch +
                      (e.key === "ArrowRight" ? 0.04 : e.key === "ArrowLeft" ? -0.04 : 0)
                  )
                ),
                balance: Math.max(
                  0,
                  Math.min(
                    1,
                    material.balance +
                      (e.key === "ArrowUp" ? 0.02 : e.key === "ArrowDown" ? -0.02 : 0)
                  )
                )
              });
            }
          }
        },
        h(
          "defs",
          null,
          h(
            "radialGradient",
            { id: "nd-pad-glow", cx: px / 400, cy: py / 140, r: 0.42 },
            h("stop", { offset: "0%", stopColor: "#f4b98d", stopOpacity: 0.34 }),
            h("stop", { offset: "48%", stopColor: "#64d2c7", stopOpacity: 0.12 }),
            h("stop", { offset: "100%", stopColor: "#081720", stopOpacity: 0 })
          )
        ),
        h("rect", { width: 400, height: 140, fill: "url(#nd-pad-glow)" }),
        ...[0, 1, 2, 3, 4].map((i) =>
          h("path", {
            key: i,
            d: "M" + i * 100 + " 0V140 M0 " + i * 35 + "H400",
            stroke: "#6cb1af",
            strokeOpacity: i === 2 ? 0.24 : 0.11,
            fill: "none"
          })
        ),
        /* Visual partial-spacing harmonic arcs responding live to stretch & balance */
        ...[1, 2, 3, 4, 5].map((k) => {
          const x = Math.max(8, Math.min(392, 52 + k * 58 * Math.pow(2, material.stretch * 0.45)));
          const hBar = Math.max(
            12,
            (18 + material.balance * 92) / Math.pow(k, 0.55 - material.balance * 0.32)
          );
          return h("line", {
            key: "arc-" + k,
            x1: x,
            x2: x,
            y1: 140,
            y2: 140 - hBar,
            stroke: k === 1 ? "#f4c3a6" : "#7ce5d8",
            strokeOpacity: 0.26,
            strokeWidth: 2,
            strokeLinecap: "round"
          });
        }),
        h("line", {
          x1: px,
          x2: px,
          y1: 0,
          y2: 140,
          stroke: "#f2c19e",
          strokeOpacity: 0.38,
          strokeDasharray: "3 4"
        }),
        h("line", {
          x1: 0,
          x2: 400,
          y1: py,
          y2: py,
          stroke: "#f2c19e",
          strokeOpacity: 0.38,
          strokeDasharray: "3 4"
        }),
        h("circle", {
          cx: px,
          cy: py,
          r: 22,
          fill: "#e9ad8a",
          fillOpacity: 0.09,
          stroke: "#f4c3a6",
          strokeOpacity: 0.32
        }),
        h("circle", {
          cx: px,
          cy: py,
          r: 10,
          fill: "none",
          stroke: "#9bf3e8",
          strokeOpacity: 0.5,
          strokeWidth: 1.2
        }),
        h("circle", {
          cx: px,
          cy: py,
          r: 4.8,
          fill: "#ffe0c6",
          stroke: "#172f34",
          strokeWidth: 1.2
        })
      ),
      h(
        "div",
        { className: "nd-map-labels" },
        h("span", null, "compressed"),
        h("span", null, "harmonic"),
        h("span", null, "stretched / inharmonic")
      ),
      h(
        "div",
        { className: "nd-map-sliders" },
        h(
          "label",
          null,
          "Mode spacing",
          h("input", {
            type: "range",
            min: -1,
            max: 1,
            step: 0.01,
            value: material.stretch,
            "aria-label": "Modal stretch",
            onDoubleClick: () => onChange({ stretch: 0 }),
            onPointerDown: onGestureStart,
            onPointerUp: onGestureEnd,
            onPointerCancel: onGestureEnd,
            onKeyDown: (e) => {
              if (!e.repeat) onGestureStart?.();
            },
            onKeyUp: onGestureEnd,
            onBlur: onGestureEnd,
            onChange: (e) => onChange({ stretch: +e.target.value })
          })
        ),
        h(
          "label",
          null,
          "Low → upper modes",
          h("input", {
            type: "range",
            min: 0,
            max: 1,
            step: 0.01,
            value: material.balance,
            "aria-label": "Spectral balance",
            onDoubleClick: () => onChange({ balance: 0.5 }),
            onPointerDown: onGestureStart,
            onPointerUp: onGestureEnd,
            onPointerCancel: onGestureEnd,
            onKeyDown: (e) => {
              if (!e.repeat) onGestureStart?.();
            },
            onKeyUp: onGestureEnd,
            onBlur: onGestureEnd,
            onChange: (e) => onChange({ balance: +e.target.value })
          })
        )
      )
    );
  }
  /**
   * Lines = the resonances the plan has; area = what the preview really sounds like, afterwards its peaks; brown = the preview before.
   * @param {{ analyser: AnalyserNode | null, plan: Xen.NodalPlan | null, instrument: Xen.NodalInstrument }} props
   */
  function NodalAuditionSpectrum({ analyser, plan, instrument }) {
    const h = P.createElement,
      canvas = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
      last = P.useRef(/** @type {Float32Array | null} */ (null)),
      held = P.useRef(/** @type {Float32Array | null} */ (null)),
      reference = P.useRef(/** @type {Float32Array | null} */ (null));
    P.useEffect(() => {
      let frame = 0,
        sizeW = 0,
        sizeH = 0,
        /** @type {CanvasGradient | null} */ cachedGrad = null,
        gradH = 0;
      const buffer = /** @type {Float32Array} */ (analyser ? new Float32Array(analyser.frequencyBinCount) : null);
      const binA = analyser ? new Int32Array(64) : null,
        binB = analyser ? new Int32Array(64) : null;
      const minHz = 40,
        maxHz = 16000,
        logSpan = Math.log(maxHz / minHz);
      if (analyser) {
        const sr = analyser.context.sampleRate,
          fftN = analyser.fftSize,
          maxIdx = buffer.length - 1;
        for (let i = 0; i < 64; i++) {
          const low = minHz * Math.pow(400, i / 64),
            high = minHz * Math.pow(400, (i + 1) / 64);
          /** @type {Int32Array} */ (binA)[i] = Math.max(1, Math.floor((low / sr) * fftN));
          /** @type {Int32Array} */ (binB)[i] = Math.min(maxIdx, Math.ceil((high / sr) * fftN));
        }
        if (held.current) reference.current = held.current.slice();
        held.current = null;
      } else if (held.current) last.current = held.current.slice();
      const liveScratch = /** @type {Float32Array} */ (analyser ? new Float32Array(64) : null);
      const freqToX = (/** @type {number} */ f, /** @type {number} */ w) =>
        Math.max(
          0,
          Math.min(w, (Math.log(Math.max(minHz, Math.min(maxHz, f)) / minHz) / logSpan) * w)
        );
      function measure() {
        const c = canvas.current;
        if (!c) return;
        const r = c.getBoundingClientRect();
        if (r.width >= 1 && r.height >= 1) {
          sizeW = r.width;
          sizeH = r.height;
        }
      }
      measure();
      function draw() {
        cancelAnimationFrame(frame);
        const c = canvas.current;
        if (!c) return;
        if (sizeW < 1 || sizeH < 1) {
          measure();
          if (sizeW < 1 || sizeH < 1) return;
        }
        const dpr = Math.min(2, window.devicePixelRatio || 1),
          W = sizeW,
          H = sizeH;
        const width = Math.round(W * dpr),
          height = Math.round(H * dpr);
        if (c.width !== width || c.height !== height) {
          c.width = width;
          c.height = height;
          cachedGrad = null;
        }
        const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        // Subtle studio logarithmic frequency grid
        ctx.strokeStyle = "rgba(120,217,208,0.1)";
        ctx.lineWidth = 1;
        for (const f of [100, 400, 1000, 4000, 10000]) {
          const x = Math.round(freqToX(f, W)) + 0.5;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (const g of [0.33, 0.66]) {
          const y = Math.round(H * g) + 0.5;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
        // Layer 1: Live compiled eigenmode pins (always visible & reactive while shaping!)
        if (plan?.bands?.length && instrument) {
          const refHz = instrument.referenceHz || 220,
            regGain = Math.pow(2, instrument.material?.register ?? 0);
          const bw = plan.bandWeights || [1, 0.5, 0.25];
          const bandColors = [
            "rgba(244,195,152,0.58)",
            "rgba(122,232,216,0.52)",
            "rgba(164,205,244,0.44)"
          ];
          for (let b = 0; b < plan.bands.length; b++) {
            const band = plan.bands[b];
            if (!band?.frequencies) continue;
            ctx.strokeStyle = bandColors[b] || bandColors[1];
            ctx.lineWidth = b === 0 ? 2 : 1.3;
            for (let j = 0; j < band.frequencies.length; j++) {
              const f = refHz * band.frequencies[j] * (b === 0 ? 1 : regGain);
              if (f < minHz || f > maxHz) continue;
              const x = freqToX(f, W),
                amp = Math.min(1, Math.abs(band.pickup?.[j] ?? 0.5) * bw[b] * 0.82 + 0.12),
                y = H * (1 - amp * 0.86);
              ctx.beginPath();
              ctx.moveTo(x, H);
              ctx.lineTo(x, y);
              ctx.stroke();
              ctx.fillStyle = bandColors[b];
              ctx.beginPath();
              ctx.arc(x, y, b === 0 ? 2.2 : 1.6, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // Layer 1b: Filter contour indicator when Tone / Resonance active
          const m = instrument.material || {};
          const mTone = m.tone ?? 0,
            mRes = m.resonance ?? 0;
          if (mTone !== 0 || mRes > 0) {
            const keyBase = Math.max(45, Math.min(3200, refHz));
            const fc =
              mTone <= 0
                ? keyBase * Math.pow(2, 1.1 + (1 + mTone) * 5.2)
                : keyBase * Math.pow(2, 1.35 + mTone * 3.6);
            const fcX = freqToX(fc, W);
            ctx.save();
            ctx.strokeStyle = "rgba(250,196,136,0.52)";
            ctx.lineWidth = 1.25;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            for (let px = 0; px <= W; px += 4) {
              const f = minHz * Math.pow(maxHz / minHz, px / W),
                ratio = f / Math.max(40, fc);
              let mag = 1;
              if (mTone <= 0) {
                const lp = 1 / Math.sqrt(1 + Math.pow(ratio, 4));
                const peak = mRes * 0.58 * Math.exp(-Math.pow(Math.log2(ratio) / 0.36, 2));
                mag = Math.min(1.18, lp + peak);
              } else {
                const bp = Math.exp(-Math.pow(Math.log2(ratio) / (0.9 - mRes * 0.55), 2));
                const hp = ratio / (1 + ratio);
                mag = Math.min(
                  1.18,
                  (bp * (1 - mTone * 0.45) + hp * mTone * 0.45) * (1 + mRes * 0.35)
                );
              }
              const y = H * (1 - Math.max(0.04, Math.min(0.95, mag * 0.74)));
              if (px === 0) ctx.moveTo(px, y);
              else ctx.lineTo(px, y);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = "rgba(255,212,160,0.85)";
            ctx.beginPath();
            ctx.arc(fcX, H * 0.26, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        // Layer 2: Live / peak-hold FFT spectrum (zero per-frame heap allocations)
        if (analyser) {
          analyser.getFloatFrequencyData(buffer);
          for (let i = 0; i < 64; i++) {
            let db = -100;
            const a = /** @type {Int32Array} */ (binA)[i],
              b = /** @type {Int32Array} */ (binB)[i];
            for (let k = a; k <= b; k++) if (buffer[k] > db) db = buffer[k];
            const v = (db + 90) / 75;
            liveScratch[i] = v <= 0 ? 0 : v >= 1 ? 1 : v;
          }
          last.current = liveScratch;
          if (!held.current) held.current = liveScratch.slice();
          else
            for (let i = 0; i < 64; i++)
              if (liveScratch[i] > held.current[i]) held.current[i] = liveScratch[i];
        }
        const stepW = W / 64;
        if (reference.current) {
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let i = 0; i < 64; i++)
            ctx.lineTo((i + 0.5) * stepW, H * (1 - reference.current[i] * 0.92));
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.fillStyle = "rgba(170,132,118,0.16)";
          ctx.fill();
        }
        if (last.current) {
          if (!cachedGrad || gradH !== H) {
            cachedGrad = ctx.createLinearGradient(0, 0, 0, H);
            cachedGrad.addColorStop(0, "rgba(148,246,232,0.52)");
            cachedGrad.addColorStop(1, "rgba(64,176,172,0.06)");
            gradH = H;
          }
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let i = 0; i < 64; i++)
            ctx.lineTo((i + 0.5) * stepW, H * (1 - last.current[i] * 0.94));
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.fillStyle = cachedGrad;
          ctx.fill();
          ctx.beginPath();
          for (let i = 0; i < 64; i++) {
            const x = (i + 0.5) * stepW,
              y = H * (1 - last.current[i] * 0.94);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = "#9cf5e7";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        if (analyser) frame = requestAnimationFrame(draw);
      }
      draw();
      const ro =
        typeof ResizeObserver === "function"
          ? new ResizeObserver(() => {
              measure();
              draw();
            })
          : null;
      if (ro && canvas.current instanceof Element) ro.observe(canvas.current);
      return () => {
        cancelAnimationFrame(frame);
        ro?.disconnect();
      };
    }, [analyser, plan, instrument]);
    return h(
      "div",
      { className: "nd-spectrum" },
      h(
        "div",
        { className: "nd-section-label" },
        "MODAL & AUDITION SPECTRUM",
        h(
          "span",
          null,
          analyser
            ? "live output + eigenmodes"
            : last.current
              ? "peak hold + eigenmodes"
              : "eigenmodes · preview to measure"
        )
      ),
      h("canvas", { ref: canvas, "aria-label": "Measured preview spectrum" }),
      h(
        "div",
        { className: "nd-map-labels" },
        h("span", null, "40 Hz"),
        h("span", null, "200 Hz"),
        h("span", null, "1 kHz"),
        h("span", null, "5 kHz"),
        h("span", null, "16 kHz")
      )
    );
  }
  /**
   * The Nodal Sound Designer. `current` is the instrument, `commit` the only way to change it: checked, recorded for undo,
   * saved as a draft, shown, and previewed if wanted.
   * @param {{ onModeChange?: (mode: string) => void, [own: string]: any }} props
   */
  function NodalSoundDesigner({ onModeChange }) {
    const h = P.createElement,
      backend = __XenNodalInstallation.current,
      source = P.useRef(/** @type {any} */ (null));
    if (!source.current) {
      try {
        source.current = backend.capture();
      } catch {
        source.current = nodalStarter();
      }
    }
    const [initial] = P.useState(() => {
      let /** @type {any} */ restored = null;
      try {
        const raw = localStorage.getItem(__NodalDraftKey);
        if (raw && raw.length < 250000) restored = JSON.parse(raw);
      } catch {}
      let /** @type {any} */ instrument = __NodalPendingDesign;
      __NodalPendingDesign = null;
      restored = __NodalSessionDraft ?? restored;
      if (!instrument && restored?.instrument)
        try {
          instrument = __XenNodalModel.normalize(restored.instrument);
        } catch {}
      instrument = instrument ?? nodalOpenStarter();
      const editTarget = __NodalPendingEditTarget;
      __NodalPendingEditTarget = null;
      const libraryEntry = __NodalPendingLibraryEntry;
      __NodalPendingLibraryEntry = null;
      return {
        instrument,
        editTarget,
        libraryEntry,
        selectedId: instrument.nodes.some((n) => n.id === restored?.selectedId)
          ? restored.selectedId
          : instrument.nodes[0].id,
        tab: restored?.tab === "pitch" ? "pitch" : "volume"
      };
    });
    const [dragView, setDragView] = P.useState(/** @type {{ id: string, x: number, y: number } | null} */ (null));
    const [instrument, setInstrument] = P.useState(/** @type {Xen.NodalInstrument} */ (initial.instrument)),
      [selectedId, setSelectedId] = P.useState(
        initial.selectedId ?? initial.instrument.nodes[0].id
      );
    const [tab, setTab] = P.useState(initial.tab),
      [phase, setPhase] = P.useState(/** @type {'idle' | 'preparing' | 'playing'} */ ("idle")),
      [progress, setProgress] = P.useState(0);
    const [autoPreview, setAutoPreview] = P.useState(false); // Per editor opening: opt in explicitly.
    const [message, setMessage] = P.useState("Move nodes, adjust sound settings, or preview."),
      [saved, setSaved] = P.useState(/** @type {any[]} entries of the Nodal library */ ([])),
      [ratioDraft, setRatioDraft] = P.useState("1");
    const [soundTab, setSoundTab] = P.useState("material"),
      [analyser, setAnalyser] = P.useState(/** @type {AnalyserNode | null} */ (null));
    const [withReference, setWithReference] = P.useState(true),
      [exported, setExported] = P.useState(null);
    const [editTarget, setEditTarget] = P.useState(initial.editTarget ?? null);
    const libraryEdit = initial.libraryEntry && !initial.editTarget;
    const current = P.useRef(instrument),
      history = P.useRef(/** @type {any} */ (null)),
      /* A node under the pointer; it is committed when it is let go. dx, dy = distance to the pointer. */
      drag = P.useRef(
        /** @type {{ id: string, dx: number, dy: number, x: number, y: number, inv: DOMMatrix | undefined, raf: number, pending: { id: string, x: number, y: number } | null } | null} */ (
          null
        )
      ),
      /* Counts up with every stop: a preview that is ready later is no longer wanted. */
      generation = P.useRef(0),
      timer = P.useRef(/** @type {number | null} */ (null)),
      phaseRef = P.useRef("idle");
    const autoPreviewEnabled = P.useRef(false),
      autoPreviewTimer = P.useRef(/** @type {number | null} */ (null));
    const svg = P.useRef(/** @type {SVGSVGElement | null} */ (null)),
      playStarted = P.useRef(0);
    const fileInput = P.useRef(/** @type {HTMLInputElement | null} */ (null)),
      libraryIdentity = P.useRef(initial.libraryEntry ?? null);
    const nodeFunctionMemory = P.useRef(/** @type {Map<string, { excitation: number, pickup: number }>} levels a node had before it became only exciter or only listener */ (new Map()));
    const [, refreshHistory] = P.useState(0);
    if (!history.current) history.current = __XenNodalEditing.createHistory();
    const [contextNode, setContextNode] = P.useState(/** @type {{ id: string, x: number, y: number } | null} */ (null)),
      menu = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
      stage = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
      inspector = P.useRef(/** @type {HTMLDivElement | null} */ (null));
    const draft = P.useRef(/** @type {any} */ (null));
    if (!draft.current)
      draft.current = __XenNodalEditing.createDraftStore(
        { setItem: (/** @type {string} */ key, /** @type {string} */ value) => localStorage.setItem(key, value) },
        __NodalDraftKey,
        (/** @type {Error} */ error) => setMessage("Could not save work: " + error.message)
      );
    function beginGesture() {
      history.current.begin(current.current);
    }
    function endGesture() {
      const undo = history.current.canUndo,
        redo = history.current.canRedo;
      history.current.end(current.current);
      if (undo !== history.current.canUndo || redo !== history.current.canRedo)
        refreshHistory((v) => v + 1);
    }
    function persist(next = current.current) {
      const payload = {
        instrument: next,
        selectedId: next.nodes.some((n) => n.id === selectedId) ? selectedId : next.nodes[0].id,
        tab
      };
      __NodalSessionDraft = payload;
      draft.current.update(payload);
    }
    function applyHistory(/** @type {'undo' | 'redo'} */ direction) {
      setContextNode(null);
      const next = history.current[direction](current.current);
      refreshHistory((v) => v + 1);
      if (next) commit(next, false);
    }
    function removeNode(id = selected.id) {
      const before = current.current,
        index = before.nodes.findIndex((n) => n.id === id);
      const next = __XenNodalEditing.removeNode(before, id);
      if (next === before) return;
      commit(next);
      if (selectedId === id) setSelectedId(next.nodes[Math.min(index, next.nodes.length - 1)].id);
      nodeFunctionMemory.current.delete(id);
      setContextNode(null);
    }
    function duplicateNode(/** @type {string} */ id) {
      const before = current.current,
        node = before.nodes.find((n) => n.id === id);
      if (!node || before.nodes.length >= 7) return;
      const copyId = freshNodeId(),
        copy = {
          ...node,
          id: copyId,
          x: Math.min(0.96, node.x + 0.06),
          y: Math.min(0.96, node.y + 0.06)
        };
      commit({ ...before, nodes: [...before.nodes, copy] });
      setSelectedId(copyId);
      setContextNode(null);
    }
    function freshNodeId() {
      let id;
      do {
        id = "organ-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
      } while (current.current.nodes.some((n) => n.id === id));
      return id;
    }
    function openNodeMenu(/** @type {Xen.AnyInput} */ event, /** @type {Xen.NodalNode} */ node) {
      event.preventDefault();
      event.stopPropagation();
      endGesture();
      setSelectedId(node.id);
      const r = /** @type {HTMLElement} */ (stage.current).getBoundingClientRect();
      setContextNode({
        id: node.id,
        x: event.clientX ? event.clientX - r.left : node.x * r.width,
        y: event.clientY ? event.clientY - r.top : node.y * r.height
      });
    }
    P.useLayoutEffect(() => {
      if (!contextNode || !menu.current || !stage.current) return;
      const r = stage.current.getBoundingClientRect(),
        m = menu.current.getBoundingClientRect();
      menu.current.style.left = Math.max(4, Math.min(contextNode.x, r.width - m.width - 4)) + "px";
      menu.current.style.top = Math.max(4, Math.min(contextNode.y, r.height - m.height - 4)) + "px";
      menu.current.querySelector("button:not(:disabled)")?.focus();
    }, [contextNode]);
    P.useEffect(() => {
      if (!contextNode) return;
      const close = (/** @type {PointerEvent} */ e) => {
        if (!menu.current?.contains(/** @type {Node} */ (e.target))) setContextNode(null);
      };
      const resize = () => setContextNode(null);
      document.addEventListener("pointerdown", close);
      window.addEventListener("resize", resize);
      return () => {
        document.removeEventListener("pointerdown", close);
        window.removeEventListener("resize", resize);
      };
    }, [contextNode]);
    function setNodeFunction(/** @type {'Exciter' | 'Listener' | 'Both' | string} */ kind, id = selectedId) {
      const n = current.current.nodes.find((n) => n.id === id);
      if (!n) return;
      if (n.excitation > 0 && n.pickup > 0)
        nodeFunctionMemory.current.set(n.id, { excitation: n.excitation, pickup: n.pickup });
      const original = nodeFunctionMemory.current.get(n.id) ?? { excitation: 0.7, pickup: 0.7 };
      const patch =
        kind === "Both"
          ? original
          : kind === "Exciter"
            ? { excitation: original.excitation, pickup: 0 }
            : { excitation: 0, pickup: original.pickup };
      commit({
        ...current.current,
        nodes: current.current.nodes.map((v) => (v.id === id ? { ...v, ...patch } : v))
      });
    }
    const [libraryChoice, setLibraryChoice] = P.useState(initial.libraryEntry?.id ?? "");
    current.current = instrument;
    phaseRef.current = phase;
    const selected = instrument.nodes.find((n) => n.id === selectedId) ?? instrument.nodes[0];
    const plan = P.useMemo(() => __XenNodalModel.compile(instrument), [instrument]);
    const activeNodes = instrument.nodes.filter((n) => !n.muted);
    function stop() {
      if (autoPreviewTimer.current !== null) {
        clearTimeout(autoPreviewTimer.current);
        autoPreviewTimer.current = null;
      }
      generation.current++;
      backend.stop();
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setPhase("idle");
      setProgress(0);
      setAnalyser(null);
    }
    P.useEffect(() => {
      document.body.dataset.nodalSounddesign = "true";
      try {
        setSaved(__XenNodalLibrary.list());
      } catch (error) {
        setMessage(error.message);
      }
      return () => {
        generation.current++;
        if (autoPreviewTimer.current !== null) clearTimeout(autoPreviewTimer.current);
        backend.stop();
        if (timer.current) clearInterval(timer.current);
        delete document.body.dataset.nodalSounddesign;
      };
    }, []);
    P.useEffect(() => {
      setRatioDraft(nodalRatioText(selected));
    }, [selected.id, selected.ratio]);
    P.useLayoutEffect(() => {
      persist(instrument);
    }, [instrument, selectedId, tab]);
    P.useLayoutEffect(() => {
      const flush = () => draft.current.flush();
      const hidden = () => {
        if (document.visibilityState === "hidden") flush();
      };
      window.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", hidden);
      return () => {
        flush();
        window.removeEventListener("pagehide", flush);
        document.removeEventListener("visibilitychange", hidden);
      };
    }, []);
    function commit(/** @type {Xen.NodalInstrument} */ next, record = true) {
      const normalized = __XenNodalModel.normalize(next);
      if (__XenNodalEditing.same(normalized, current.current)) return;
      if (record) history.current.record(current.current, normalized);
      if (phaseRef.current !== "idle") stop();
      current.current = normalized;
      persist(normalized);
      setInstrument(normalized);
      setExported(null);
      if (!normalized.nodes.some((n) => n.id === selectedId)) setSelectedId(normalized.nodes[0].id);
      // Changes are already committed/persisted. Avoid redundant costly previews
      // while a slider is being moved; the latest committed snapshot always wins.
      if (autoPreviewTimer.current !== null) clearTimeout(autoPreviewTimer.current);
      if (autoPreviewEnabled.current)
        autoPreviewTimer.current = setTimeout(() => {
          autoPreviewTimer.current = null;
          if (autoPreviewEnabled.current) audition();
        }, 180);
    }
    function editNode(/** @type {Partial<Xen.NodalNode>} */ patch, record = true) {
      commit(
        {
          ...current.current,
          nodes: current.current.nodes.map((n) => (n.id === selected.id ? { ...n, ...patch } : n))
        },
        record
      );
    }
    function editArticulation(/** @type {Partial<import('../ts/nodal/instrument').NodalArticulation>} */ patch) {
      commit({ ...current.current, articulation: { ...current.current.articulation, ...patch } });
    }
    async function audition(ratio = 1) {
      stop();
      const turn = generation.current,
        snapshot = current.current;
      setPhase("preparing");
      setMessage("Preparing preview…");
      try {
        // The sound designer uses its own deterministic, ephemeral PCM audition.
        // The saved instrument and Melodic notes remain direct synthetic recipes.
        const handle = await backend.preview(snapshot, {
          frequency: snapshot.referenceHz * ratio,
          velocity: 0.8
        });
        if (!handle) throw new Error("Could not start Nodal audio preview.");
        await handle.started;
        if (turn !== generation.current) return;
        setPhase("playing");
        setAnalyser(handle.analyser ?? null);
        playStarted.current = performance.now();
        setMessage("Preview playing · " + (snapshot.referenceHz * ratio).toFixed(1) + " Hz");
        timer.current = setInterval(() => {
          const elapsed = (performance.now() - playStarted.current) / 1000,
            length = snapshot.articulation.durationSec;
          setProgress(Math.min(1, elapsed / length));
          if (elapsed >= (handle.durationSec ?? length + snapshot.articulation.releaseSec) + 0.08) {
            stop();
            setMessage("Preview finished.");
          }
        }, 32);
      } catch (error) {
        if (turn === generation.current) {
          stop();
          setMessage(error.message);
        }
      }
    }
    function position(/** @type {Xen.ClientPoint} */ event, /** @type {DOMMatrix | undefined} */ inv) {
      const m = inv || svg.current?.getScreenCTM()?.inverse();
      if (!m) return null;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(m);
      return { x: Math.max(0.04, Math.min(0.96, point.x / 1000)), y: Math.max(0.04, Math.min(0.96, point.y / 1000)) };
    }
    function startDrag(/** @type {Xen.PointerInput} */ event, /** @type {Xen.NodalNode} */ node) {
      if (event.button !== 0) return;
      event.preventDefault();
      setContextNode(null);
      setSelectedId(node.id);
      const inv = svg.current?.getScreenCTM()?.inverse(), point = position(event, inv);
      if (!point) return;
      drag.current = { id: node.id, dx: node.x - point.x, dy: node.y - point.y, x: node.x, y: node.y, inv, raf: 0, pending: null };
      /** @type {SVGSVGElement} */ (svg.current).setPointerCapture(event.pointerId);
    }
    function moveDrag(/** @type {Xen.PointerInput} */ event) {
      const moving = drag.current, point = moving && position(event, moving.inv);
      if (!moving || !point) return;
      moving.pending = { id: moving.id, x: Math.max(0.04, Math.min(0.96, point.x + moving.dx)), y: Math.max(0.04, Math.min(0.96, point.y + moving.dy)) };
      if (!moving.raf) moving.raf = requestAnimationFrame(() => { moving.raf = 0; if (drag.current === moving && moving.pending) setDragView(moving.pending); });
    }
    function cancelDrag() {
      const m = drag.current;
      if (m?.raf) cancelAnimationFrame(m.raf);
      drag.current = null;
      setDragView(null);
    }
    function finishDrag() {
      const moving = drag.current, view = moving?.pending;
      if (moving?.raf) cancelAnimationFrame(moving.raf);
      if (view && Math.hypot(view.x - moving.x, view.y - moving.y) > 0.001) {
        commit({ ...current.current, nodes: current.current.nodes.map((n) => (n.id === view.id ? { ...n, x: view.x, y: view.y } : n)) });
      }
      drag.current = null;
      setDragView(null);
    }
    /** Coupled → coupled with the opposite sign → apart → coupled. Version 1 knows only coupled and apart. */
    function toggleEdge(/** @type {string} */ a, /** @type {string} */ b) {
      if (current.current.schemaVersion === 2) {
        const pair = /** @type {import('../ts/nodal/instrument').NodalEdge} */ ([a, b].sort()),
          matches = (/** @type {import('../ts/nodal/instrument').NodalEdge} */ p) => p[0] === pair[0] && p[1] === pair[1],
          negative = current.current.edgePolarities.some(matches),
          blocked = current.current.blockedEdges.some(matches);
        commit({
          ...current.current,
          edgePolarities:
            negative || blocked
              ? current.current.edgePolarities.filter((p) => !matches(p))
              : [...current.current.edgePolarities, pair],
          blockedEdges: negative
            ? [...current.current.blockedEdges, pair]
            : current.current.blockedEdges.filter((p) => !matches(p))
        });
        return;
      }
      const pair = /** @type {import('../ts/nodal/instrument').NodalEdge} */ ([a, b].sort()),
        blocked = current.current.blockedEdges;
      const exists = blocked.some((p) => p[0] === pair[0] && p[1] === pair[1]);
      commit({
        ...current.current,
        blockedEdges: exists
          ? blocked.filter((p) => p[0] !== pair[0] || p[1] !== pair[1])
          : [...blocked, pair]
      });
    }
    function addNode(/** @type {import('../ts/nodal/instrument').NodalRole} */ role) {
      if (instrument.nodes.length >= 7) return;
      const id = freshNodeId(),
        /** @type {Xen.NodalNode} */ node = {
          id,
          label: __NodalOrgans[role].label,
          role,
          x: 0.48,
          y: 0.52,
          ratio: 1,
          cents: 0,
          radius: 0.22,
          strength: 1,
          excitation: 0.5,
          pickup: 0.65,
          muted: false,
          excitationSeed: 913,
          excitationKind: "inherit",
          wave: "inherit"
        };
      commit({ ...instrument, nodes: [...instrument.nodes, node] });
      setSelectedId(id);
    }
    function save() {
      try {
        const identity = libraryIdentity.current;
        // A changed name creates an independent saved instrument. Only explicit
        // edits under the same name update the existing revision.
        const sameName =
          identity && String(identity.instrument.name).trim() === String(instrument.name).trim();
        const options = sameName ? { id: identity.id, expectedRevision: identity.revision } : {};
        const entry = __XenNodalLibrary.save(instrument, options);
        libraryIdentity.current = entry;
        setLibraryChoice(entry.id);
        setSaved(__XenNodalLibrary.list());
        setMessage(
          (identity && !sameName ? "Saved as new instrument · " : "Saved · ") +
            entry.instrument.name +
            " · Revision " +
            entry.revision
        );
      } catch (error) {
        setMessage(error.message);
      }
    }
    function removeSaved() {
      const entry = libraryIdentity.current;
      if (!entry) return;
      try {
        __XenNodalLibrary.remove(entry.id, entry.revision);
        libraryIdentity.current = null;
        setLibraryChoice("");
        setSaved(__XenNodalLibrary.list());
        setMessage("Removed from library. Draft and Melodic copies remain available.");
      } catch (error) {
        setMessage(error.message);
      }
    }
    function download() {
      const url = URL.createObjectURL(
        new Blob([__XenNodalModel.serialize(instrument)], { type: "application/json" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = instrument.name.replace(/[^a-zA-Z0-9äöüÄÖÜß_-]+/g, "_") + ".xen-nodal.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Instrument file exported.");
    }
    async function importFile(/** @type {Xen.FieldInput} */ event) {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      try {
        if (file.size > 250000) throw new Error("Instrument file is too large.");
        const next = __XenNodalModel.deserialize(await file.text());
        libraryIdentity.current = null;
        setLibraryChoice("");
        commit(next);
        setSelectedId(next.nodes[0].id);
        setMessage(next.name + " imported");
      } catch (error) {
        setMessage("Import: " + error.message);
      }
    }
    function send() {
      try {
        stop();
        if (editTarget) {
          const result = nodalUpdateMelodicInstrument(current.current, editTarget);
          setSaved(__XenNodalLibrary.list());
          setExported(result);
          setMessage("Instrument updated in existing note block · " + result.entry.instrument.name);
          // Explicit apply completes the edit and goes back to the original block.
          window.dispatchEvent(new CustomEvent("xensonar:nodal-open-melodic"));
          return;
        }
        const result = nodalSendToMelodic(current.current, withReference);
        setExported(result);
        setSaved(__XenNodalLibrary.list());
        setMessage(
          "New Melodic track · " +
            result.entry.instrument.name +
            " · saved to Nodal Library" +
            (withReference ? " · with reference note" : "")
        );
      } catch (error) {
        setMessage(error.message);
      }
    }
    function backToMelodic() {
      stop();
      window.dispatchEvent(new CustomEvent("xensonar:nodal-open-melodic"));
    }
    P.useEffect(() => {
      const el = stage.current;
      if (!el) return;
      if (!analyser) {
        el.style.setProperty("--nd-energy", "0");
        return;
      }
      let raf = 0;
      const buf = new Float32Array(analyser.fftSize);
      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i += 4) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / (buf.length / 4));
        el.style.setProperty("--nd-energy", Math.min(1, rms * 3.8).toFixed(3));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(raf);
        el.style.setProperty("--nd-energy", "0");
      };
    }, [analyser]);
    /** A slider; the whole drag is one step of the undo history. A double click sets `resetValue`. */
    function range(/** @type {string} */ label, /** @type {number} */ value, /** @type {number} */ min, /** @type {number} */ max, /** @type {number} */ step, /** @type {(value: number) => void} */ callback, display = value.toFixed(2), /** @type {number=} */ resetValue) {
      return h(
        "label",
        { className: "nd-slider" },
        h("span", null, label, h("output", null, display)),
        h("input", {
          type: "range",
          min,
          max,
          step,
          value,
          onDoubleClick: resetValue !== undefined ? () => callback(resetValue) : undefined,
          onPointerDown: beginGesture,
          onPointerUp: endGesture,
          onPointerCancel: endGesture,
          onKeyDown: (e) => {
            if (!e.repeat && /^(Arrow|Home|End|Page)/.test(e.key)) beginGesture();
          },
          onKeyUp: endGesture,
          onBlur: endGesture,
          "aria-label": label,
          onChange: (event) => callback(Number(event.target.value))
        })
      );
    }
    const modern = instrument.schemaVersion === 2,
      m = instrument.material;
    const hasSculptValues =
      modern &&
      ((m.tone ?? 0) !== 0 ||
        (m.resonance ?? 0) > 0 ||
        (m.envMod ?? 0) > 0 ||
        (m.drive ?? 0) > 0 ||
        (m.motion ?? 0) > 0 ||
        (m.space ?? 0) > 0);
    function editMaterial(/** @type {Partial<import('../ts/nodal/instrument').NodalMaterial>} */ patch, record = true) {
      const base = __XenNodalModel.upgrade(current.current);
      commit({ ...base, material: { ...base.material, ...patch } }, record);
    }
    function loadPreset(/** @type {string} */ id) {
      nodeFunctionMemory.current.clear();
      const next = nodalOpenStarter(id);
      libraryIdentity.current = null;
      setLibraryChoice("");
      commit(next);
      setSelectedId(next.nodes[0].id);
      setMessage(next.name + " · ready to shape");
    }
    const envelopeKey = tab === "volume" ? "volumeEnvelope" : "pitchEnvelope";
    const controls = h(
      "div",
      { className: "nd-inspector", ref: inspector },
      h(
        "div",
        { className: "nd-inspector-heading" },
        h(
          "select",
          {
            value: selectedId,
            "aria-label": "Select node",
            onChange: (e) => setSelectedId(e.target.value)
          },
          ...instrument.nodes.map((node, i) =>
            h(
              "option",
              { key: node.id, value: node.id },
              i + 1 + " · " + __NodalOrgans[node.role].label
            )
          )
        ),
        h(
          "select",
          {
            value: selected.role,
            "aria-label": "Node role",
            onChange: (e) =>
              editNode({ role: /** @type {import('../ts/nodal/instrument').NodalRole} */ (e.target.value), label: __NodalOrgans[e.target.value].label })
          },
          ...Object.entries(__NodalOrgans).map(([role, o]) =>
            h("option", { key: role, value: role }, o.label)
          )
        ),
        h(
          "button",
          { "aria-pressed": selected.muted, onClick: () => editNode({ muted: !selected.muted }) },
          selected.muted ? "Muted" : "Active"
        ),
        h(
          "button",
          {
            "aria-label": "Remove selected node",
            className: "nd-remove-node",
            disabled: instrument.nodes.length === 1,
            onClick: () => removeNode()
          },
          "× Remove node"
        )
      ),
      modern
        ? h(
            "div",
            { className: "nd-function-row" },
            h("span", null, "NODE FUNCTION"),
            ...["Exciter", "Listener", "Both"].map((kind) =>
              h(
                "button",
                {
                  key: kind,
                  "aria-pressed":
                    kind === "Exciter"
                      ? selected.excitation > 0 && selected.pickup === 0
                      : kind === "Listener"
                        ? selected.excitation === 0 && selected.pickup > 0
                        : selected.excitation > 0 && selected.pickup > 0,
                  onClick: () => setNodeFunction(kind)
                },
                kind
              )
            ),
            h(
              "details",
              { className: "nd-node-source" },
              h("summary", null, "Node source"),
              h(
                "select",
                {
                  "aria-label": "Node excitation",
                  value: selected.excitationKind,
                  onChange: (e) => editNode({ excitationKind: /** @type {Xen.NodalNode['excitationKind']} */ (e.target.value) })
                },
                ...["inherit", "tone", "impulse", "breath"].map((kind) =>
                  h(
                    "option",
                    { key: kind, value: kind },
                    kind === "inherit" ? "Global source" : kind
                  )
                )
              ),
              h(
                "select",
                {
                  "aria-label": "Node material",
                  value: selected.wave,
                  onChange: (e) => editNode({ wave: /** @type {Xen.NodalNode['wave']} */ (e.target.value) })
                },
                ...["inherit", "sine", "triangle", "saw", "hollow", "pulse"].map((w) =>
                  h("option", { key: w, value: w }, w === "inherit" ? "Global wave" : w)
                )
              )
            )
          )
        : null,
      h(
        "div",
        { className: "nd-parameters" },
        h(
          "label",
          { className: "nd-ratio" },
          h(
            "span",
            null,
            "Ratio · " +
              (
                instrument.referenceHz *
                selected.ratio *
                Math.pow(2, selected.cents / 1200)
              ).toFixed(2) +
              " Hz"
          ),
          h("input", {
            value: ratioDraft,
            "aria-label": "Pitch ratio",
            onChange: (e) => setRatioDraft(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            },
            onBlur: () => {
              const a = ratioDraft.split("/").map(Number),
                v = a.length === 2 ? a[0] / a[1] : a.length === 1 ? a[0] : NaN;
              if (Number.isFinite(v) && v > 0 && v <= 32)
                editNode({ ratio: v, ratioText: ratioDraft });
              else setRatioDraft(nodalRatioText(selected));
            }
          })
        ),
        range(
          "Aura",
          selected.radius,
          0.04,
          0.6,
          0.005,
          (radius) => editNode({ radius }),
          selected.radius.toFixed(2),
          0.3
        ),
        range(
          "Coupling",
          instrument.coupling,
          0,
          0.2,
          0.001,
          (coupling) => commit({ ...instrument, coupling }),
          instrument.coupling.toFixed(3),
          0.12
        ),
        range(
          "Excitation level",
          selected.excitation,
          0,
          1,
          0.01,
          (excitation) => editNode({ excitation }),
          selected.excitation.toFixed(2),
          0.7
        ),
        range(
          "Pickup",
          selected.pickup,
          0,
          1,
          0.01,
          (pickup) => editNode({ pickup }),
          selected.pickup.toFixed(2),
          0.7
        ),
        range(
          "Strength",
          selected.strength,
          0,
          2,
          0.01,
          (strength) => editNode({ strength }),
          selected.strength.toFixed(2),
          1
        )
      )
    );
    const libraryControls = h(
      "div",
      { className: "nd-library-row" },
      h(
        "label",
        { className: "nd-saved" },
        h("span", null, "SAVED INSTRUMENTS"),
        h(
          "select",
          {
            "aria-label": "Load instrument",
            value: libraryChoice,
            onChange: (e) => {
              const entry = saved.find((v) => v.id === e.target.value);
              if (entry) {
                libraryIdentity.current = entry;
                setLibraryChoice(entry.id);
                commit(entry.instrument);
                setSelectedId(entry.instrument.nodes[0].id);
                setMessage(entry.instrument.name + " loaded");
              }
            }
          },
          h("option", { value: "" }, saved.length ? "Select instrument…" : "No saved instruments"),
          ...saved.map((e) =>
            h("option", { key: e.id, value: e.id }, nodalLibraryEntryLabel(e, saved))
          )
        )
      ),
      h("button", { onClick: download, "aria-label": "Export instrument file" }, "↓ File"),
      h(
        "button",
        { onClick: () => /** @type {HTMLInputElement} */ (fileInput.current).click(), "aria-label": "Import instrument file" },
        "↑"
      ),
      h(
        "button",
        { onClick: removeSaved, disabled: !libraryChoice, "aria-label": "Remove saved instrument" },
        "×"
      ),
      h("input", {
        ref: fileInput,
        type: "file",
        accept: ".json,.xen-nodal",
        hidden: true,
        onChange: importFile
      })
    );
    return h(
      "div",
      {
        className: "nd-designer-body nd-open-workshop",
        "data-nodal-designer": true,
        onFocusCapture: (e) => {
          if (e.target.matches("input:not([type=checkbox])")) beginGesture();
        },
        onBlurCapture: (e) => {
          if (e.target.matches("input")) endGesture();
        },
        onKeyDown: (e) => {
          if (
            !e.defaultPrevented &&
            (e.ctrlKey || e.metaKey) &&
            !e.altKey &&
            e.key.toLowerCase() === "z" &&
            !e.target.matches("input,textarea,[contenteditable=true]")
          ) {
            e.preventDefault();
            applyHistory(e.shiftKey ? "redo" : "undo");
          }
        }
      },
      h(
        "div",
        { className: "nd-toolbar" },
        h(
          "div",
          { className: "nd-name nd-current-name" },
          h("span", null, "INSTRUMENT:"),
          " ",
          h("strong", null, instrument.name)
        ),
        h(
          "label",
          null,
          h("span", null, "EXCITATION"),
          h(
            "select",
            {
              value: instrument.excitation.kind,
              "aria-label": "Excitation",
              onChange: (e) =>
                commit({
                  ...instrument,
                  excitation: { ...instrument.excitation, kind: /** @type {import('../ts/nodal/instrument').NodalExcitationKind} */ (e.target.value) }
                })
            },
            ...["tone", "impulse", "breath"].map((k) =>
              h("option", { key: k, value: k }, k[0].toUpperCase() + k.slice(1))
            )
          )
        ),
        h(
          "label",
          null,
          h("span", null, "REFERENCE · Hz"),
          h("input", {
            type: "number",
            min: 10,
            max: 4000,
            step: 0.1,
            value: instrument.referenceHz,
            "aria-label": "Reference pitch",
            onChange: (e) => {
              const v = +e.target.value;
              if (v >= 10 && v <= 4000) commit({ ...instrument, referenceHz: v });
            }
          })
        ),
        h(
          "label",
          null,
          h("span", null, "DURATION · s"),
          h("input", {
            type: "number",
            min: 0.1,
            max: 30,
            step: 0.1,
            value: instrument.articulation.durationSec,
            "aria-label": "Duration",
            onChange: (e) => {
              const v = +e.target.value;
              if (v >= 0.1 && v <= 30) editArticulation({ durationSec: v });
            }
          })
        ),
        h(
          "div",
          { className: "nd-preview-control" },
          h(
            "button",
            {
              className: "nd-play " + (phase !== "idle" ? "is-playing" : ""),
              "aria-label":
                phase === "preparing"
                  ? "Cancel preparation"
                  : phase === "playing"
                    ? "Stop preview"
                    : "Preview sound",
              onClick: () => {
                if (autoPreviewTimer.current !== null) {
                  clearTimeout(autoPreviewTimer.current);
                  autoPreviewTimer.current = null;
                }
                phase === "idle" ? audition() : stop();
              }
            },
            phase === "idle" ? "▶ Preview" : phase === "preparing" ? "■ Cancel" : "■ Stop"
          ),
          h(
            "label",
            { className: "nd-auto-switch" },
            h("span", null, "Auto:"),
            h("input", {
              type: "checkbox",
              "aria-label": "Auto preview",
              checked: autoPreview,
              onChange: (e) => {
                const enabled = e.target.checked;
                autoPreviewEnabled.current = enabled;
                setAutoPreview(enabled);
                if (!enabled && autoPreviewTimer.current !== null) {
                  clearTimeout(autoPreviewTimer.current);
                  autoPreviewTimer.current = null;
                }
              }
            })
          )
        )
      ),
      h(
        "div",
        { className: "nd-preset-bank" },
        ...__NodalOpenPresets.map((p) =>
          h(
            "button",
            {
              key: p.id,
              onClick: () => loadPreset(p.id),
              title: p.hint,
              "aria-pressed":
                instrument.name === (p.id === "troodle" ? "troodle" : p.name + " Network")
            },
            h(
              "span",
              { className: "nd-preset-glyph nd-glyph-" + p.id },
              nodalPresetGlyphSvg(h, p.id)
            ),
            h("span", null, p.name),
            h("small", null, p.hint.split(" · ")[0])
          )
        )
      ),
      h(
        "div",
        { className: "nd-layout" },
        h(
          "div",
          { className: "nd-body-panel" },
          h(
            "div",
            { className: "nd-stage-heading" },
            h("span", null, "RESONANCE CONSTELLATION"),
            h("span", null, instrument.nodes.length + " nodes · " + plan.edges.length + " links")
          ),
          h(
            "div",
            { ref: stage, className: "nd-stage " + (phase === "playing" ? "is-sounding" : "") },
            h("div", { className: "nd-axis nd-axis-top" }, "short resonance"),
            h("div", { className: "nd-axis nd-axis-bottom" }, "long resonance"),
            h(
              "svg",
              {
                ref: svg,
                viewBox: "0 0 1000 1000",
                role: "application",
                "aria-label": "Nodal configuration: drag nodes or use arrow keys",
                tabIndex: 0,
                onPointerMove: moveDrag,
                onPointerUp: finishDrag,
                onPointerCancel: cancelDrag,
                onLostPointerCapture: cancelDrag,
                onKeyUp: endGesture,
                onBlur: endGesture,
                onKeyDown: (e) => {
                  if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
                    openNodeMenu(e, selected);
                    return;
                  }
                  if (e.key === "Delete" || e.key === "Backspace") {
                    e.preventDefault();
                    removeNode();
                    return;
                  }
                  if (e.key.startsWith("Arrow") && !e.repeat) beginGesture();
                  const d = {
                    ArrowLeft: [-0.012, 0],
                    ArrowRight: [0.012, 0],
                    ArrowUp: [0, -0.012],
                    ArrowDown: [0, 0.012]
                  }[e.key];
                  if (d) {
                    e.preventDefault();
                    editNode({
                      x: Math.max(0.04, Math.min(0.96, selected.x + d[0])),
                      y: Math.max(0.04, Math.min(0.96, selected.y + d[1]))
                    });
                  }
                }
              },
              h(
                "defs",
                null,
                h(
                  "radialGradient",
                  { id: "nd-open-field", cx: "50%", cy: "46%", r: "64%" },
                  h("stop", { offset: "0%", stopColor: "#1c444c" }),
                  h("stop", { offset: "52%", stopColor: "#0e242e" }),
                  h("stop", { offset: "100%", stopColor: "#061017" })
                ),
                h(
                  "radialGradient",
                  { id: "nd-node-glass", cx: "35%", cy: "28%", r: "70%" },
                  h("stop", { offset: "0%", stopColor: "#1c3e48" }),
                  h("stop", { offset: "55%", stopColor: "#0a1c24" }),
                  h("stop", { offset: "100%", stopColor: "#050e14" })
                ),
                h(
                  "pattern",
                  { id: "nd-open-grid", width: 100, height: 100, patternUnits: "userSpaceOnUse" },
                  h("path", {
                    d: "M100 0H0V100",
                    fill: "none",
                    stroke: "#8fd4ca",
                    strokeOpacity: 0.065,
                    strokeWidth: 1
                  })
                )
              ),
              h("rect", { width: 1000, height: 1000, rx: 26, fill: "url(#nd-open-field)" }),
              h("rect", { width: 1000, height: 1000, fill: "url(#nd-open-grid)" }),
              /* Subtle polar acoustic chamber rings */
              ...[180, 320, 450].map((rad) =>
                h("circle", {
                  key: "chamber-" + rad,
                  cx: 500,
                  cy: 500,
                  r: rad,
                  fill: "none",
                  stroke: "#89d8cc",
                  strokeOpacity: 0.075,
                  strokeWidth: 1.2,
                  strokeDasharray: rad === 320 ? "6 10" : undefined,
                  pointerEvents: "none"
                })
              ),
              ...instrument.nodes.map((/** @type {Xen.NodalNode} */ node) =>
                h("circle", {
                  key: "aura-" + node.id,
                  className: "nd-node-aura",
                  cx: node.x * 1000,
                  cy: node.y * 1000,
                  r: node.radius * 1000,
                  fill: __NodalOrgans[node.role].color,
                  fillOpacity: node.id === selected.id ? 0.055 : 0.024,
                  stroke: __NodalOrgans[node.role].color,
                  strokeOpacity: node.id === selected.id ? 0.34 : 0.12,
                  strokeWidth: node.id === selected.id ? 1.8 : 1.1,
                  strokeDasharray: "4 11",
                  pointerEvents: "none"
                })
              ),
              ...plan.edges.map((edge) => {
                const a = /** @type {Xen.NodalNode} */ (activeNodes.find((v) => v.id === plan.nodes[edge.a].id)),
                  b = /** @type {Xen.NodalNode} */ (activeNodes.find((v) => v.id === plan.nodes[edge.b].id)),
                  negative = edge.polarity === -1;
                return h(
                  "g",
                  {
                    key: a.id + b.id,
                    className: "nd-contact",
                    "data-edge": a.id + "|" + b.id,
                    onClick: () => toggleEdge(a.id, b.id),
                    opacity: instrument.coupling > 0 ? 1 : 0.15
                  },
                  h("line", {
                    className: "nd-edge-glow",
                    x1: a.x * 1000,
                    y1: a.y * 1000,
                    x2: b.x * 1000,
                    y2: b.y * 1000,
                    stroke: negative ? "#f2a57c" : "#74e2d3",
                    strokeWidth: 6 + edge.weight * 16,
                    strokeOpacity: 0.16,
                    strokeLinecap: "round"
                  }),
                  h("line", {
                    className: "nd-edge-core",
                    x1: a.x * 1000,
                    y1: a.y * 1000,
                    x2: b.x * 1000,
                    y2: b.y * 1000,
                    stroke: negative ? "#f4b08b" : "#96efe1",
                    strokeWidth: 2 + edge.weight * 9,
                    strokeOpacity: 0.74,
                    strokeDasharray: negative ? "14 8" : undefined,
                    strokeLinecap: "round"
                  }),
                  h("line", {
                    x1: a.x * 1000,
                    y1: a.y * 1000,
                    x2: b.x * 1000,
                    y2: b.y * 1000,
                    stroke: "transparent",
                    strokeWidth: 35
                  }),
                  modern
                    ? h(
                        "g",
                        { pointerEvents: "none" },
                        h("circle", {
                          cx: (a.x + b.x) * 500,
                          cy: (a.y + b.y) * 500,
                          r: 14,
                          fill: "#081720",
                          stroke: negative ? "#f4b08b" : "#86dbcc",
                          strokeWidth: 1.4,
                          strokeOpacity: 0.85
                        }),
                        h(
                          "text",
                          {
                            x: (a.x + b.x) * 500,
                            y: (a.y + b.y) * 500 + 7,
                            fill: negative ? "#f7bfa0" : "#a8f7ea",
                            fontSize: 22,
                            fontWeight: 700,
                            textAnchor: "middle"
                          },
                          negative ? "−" : "+"
                        )
                      )
                    : null,
                  h(
                    "title",
                    null,
                    modern
                      ? negative
                        ? "Negative coupling · click to disconnect"
                        : "Positive coupling · click to invert"
                      : "Disconnect nodes"
                  )
                );
              }),
              ...instrument.blockedEdges.map(([aid, bid]) => {
                const a = /** @type {Xen.NodalNode} */ (instrument.nodes.find((n) => n.id === aid)),
                  b = /** @type {Xen.NodalNode} */ (instrument.nodes.find((n) => n.id === bid));
                return h(
                  "g",
                  { key: aid + bid, className: "nd-contact", onClick: () => toggleEdge(aid, bid) },
                  h("line", {
                    x1: a.x * 1000,
                    y1: a.y * 1000,
                    x2: b.x * 1000,
                    y2: b.y * 1000,
                    stroke: "#6d7b85",
                    strokeWidth: 3,
                    strokeDasharray: "5 16"
                  }),
                  h("line", {
                    x1: a.x * 1000,
                    y1: a.y * 1000,
                    x2: b.x * 1000,
                    y2: b.y * 1000,
                    stroke: "transparent",
                    strokeWidth: 35
                  }),
                  h("title", null, "Reconnect nodes")
                );
              }),
              ...instrument.nodes.map((raw) => {
                const node = dragView?.id === raw.id ? { ...raw, ...dragView } : raw,
                  o = __NodalOrgans[node.role];
                return h(
                  "g",
                  {
                    key: node.id,
                    "data-node-id": node.id,
                    className:
                      "nd-organ " +
                      (node.id === selected.id ? "is-selected " : "") +
                      (node.muted ? "is-muted" : ""),
                    transform: "translate(" + node.x * 1000 + " " + node.y * 1000 + ")",
                    onPointerDown: (e) => startDrag(e, node),
                    onContextMenu: (e) => openNodeMenu(e, node)
                  },
                  h("circle", { r: 67, fill: "transparent" }),
                  ...[0, 1, 2].map((b) =>
                    h("circle", {
                      key: b,
                      className: "nd-organ-ring nd-organ-ring-" + b,
                      r: 43 + b * 15,
                      fill: "none",
                      stroke: o.color,
                      strokeOpacity: node.muted
                        ? 0.14
                        : 0.26 + (modern ? plan.bandWeights[b] : [1, 0.22, 0.08][b]) * 0.48,
                      strokeWidth: modern ? 1.1 + plan.bandWeights[b] * 3 : 2,
                      strokeDasharray: b === 1 ? "4 7" : undefined
                    })
                  ),
                  h("circle", {
                    r: 35,
                    fill: "url(#nd-node-glass)",
                    stroke: o.color,
                    strokeWidth: node.id === selected.id ? 3 : 2.1
                  }),
                  h("path", {
                    d: "M-22 -16 A26 26 0 0 1 18 -20",
                    fill: "none",
                    stroke: "#ffffff",
                    strokeOpacity: 0.22,
                    strokeWidth: 2.2,
                    strokeLinecap: "round",
                    pointerEvents: "none"
                  }),
                  __xenNodalOrganSigil(h, node.role, o.color),
                  h(
                    "text",
                    {
                      y: node.y > 0.78 ? -126 : 108,
                      textAnchor: "middle",
                      fill: "#edf6f1",
                      fontSize: 28,
                      fontWeight: 600
                    },
                    o.label
                  ),
                  h(
                    "text",
                    {
                      y: node.y > 0.78 ? -96 : 139,
                      textAnchor: "middle",
                      fill: "#9ec4c4",
                      fontSize: 24
                    },
                    nodalRatioText(node)
                  ),
                  modern
                    ? h(
                        "g",
                        { transform: "translate(46,-46)", pointerEvents: "none" },
                        h("rect", {
                          x: -18,
                          y: -12,
                          width: 36,
                          height: 22,
                          rx: 11,
                          fill: "#081720",
                          fillOpacity: 0.88,
                          stroke: o.color,
                          strokeOpacity: 0.45,
                          strokeWidth: 1.2
                        }),
                        h(
                          "text",
                          { y: 5, textAnchor: "middle", fill: "#eff6dc", fontSize: 16 },
                          node.excitation === 0 ? "◉" : node.pickup === 0 ? "↗" : "↗◉"
                        )
                      )
                    : null,
                  h(
                    "title",
                    null,
                    o.label +
                      " · " +
                      nodalRatioText(node) +
                      " · " +
                      (instrument.referenceHz * node.ratio).toFixed(2) +
                      " Hz"
                  )
                );
              })
            ),
            h(
              "div",
              { className: "nd-material-labels" },
              h("span", null, "dark / absorptive"),
              h("span", null, "bright / transmissive")
            ),
            contextNode
              ? h(
                  "div",
                  {
                    ref: menu,
                    className: "nd-node-menu",
                    role: "menu",
                    "aria-label": "Node actions",
                    style: { left: contextNode.x, top: contextNode.y },
                    onKeyDown: (e) => {
                      const buttons = [.../** @type {HTMLElement} */ (menu.current).querySelectorAll("button:not(:disabled)")],
                        index = buttons.indexOf(/** @type {HTMLElement} */ (document.activeElement));
                      if (e.key === "Escape") {
                        e.preventDefault();
                        setContextNode(null);
                        svg.current?.focus();
                      } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
                        e.preventDefault();
                        buttons[
                          e.key === "Home"
                            ? 0
                            : e.key === "End"
                              ? buttons.length - 1
                              : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) %
                                buttons.length
                        ]?.focus();
                      } else if (e.key === "Tab") setContextNode(null);
                    }
                  },
                  h(
                    "div",
                    { className: "nd-menu-title" },
                    "NODE " + (instrument.nodes.findIndex((n) => n.id === contextNode.id) + 1)
                  ),
                  h(
                    "button",
                    {
                      role: "menuitem",
                      onClick: () => {
                        setContextNode(null);
                        /** @type {HTMLElement} */ (inspector.current).querySelector("select")?.focus();
                      }
                    },
                    "Edit in inspector"
                  ),
                  h(
                    "button",
                    {
                      role: "menuitem",
                      disabled: instrument.nodes.length >= 7,
                      onClick: () => duplicateNode(contextNode.id)
                    },
                    "Duplicate node"
                  ),
                  h(
                    "button",
                    {
                      role: "menuitem",
                      onClick: () => {
                        const n = /** @type {Xen.NodalNode} */ (current.current.nodes.find((n) => n.id === contextNode.id));
                        commit({
                          ...current.current,
                          nodes: current.current.nodes.map((v) =>
                            v.id === n.id ? { ...v, muted: !v.muted } : v
                          )
                        });
                        setContextNode(null);
                      }
                    },
                    instrument.nodes.find((n) => n.id === contextNode.id)?.muted
                      ? "Activate node"
                      : "Mute node"
                  ),
                  ...(modern
                    ? ["Exciter", "Listener", "Both"].map((kind) =>
                        h(
                          "button",
                          {
                            key: kind,
                            role: "menuitem",
                            onClick: () => {
                              setNodeFunction(kind, contextNode.id);
                              setContextNode(null);
                            }
                          },
                          kind
                        )
                      )
                    : []),
                  h(
                    "button",
                    {
                      role: "menuitem",
                      className: "nd-menu-remove",
                      disabled: instrument.nodes.length === 1,
                      onClick: () => removeNode(contextNode.id)
                    },
                    "Remove node"
                  )
                )
              : null
          ),
          h(
            "div",
            { className: "nd-node-actions" },
            h(
              "select",
              {
                "aria-label": "Add node",
                defaultValue: "",
                disabled: instrument.nodes.length >= 7,
                onChange: (e) => {
                  if (e.target.value) addNode(/** @type {import('../ts/nodal/instrument').NodalRole} */ (e.target.value));
                  e.target.value = "";
                }
              },
              h("option", { value: "", disabled: true }, "+ Node"),
              ...Object.entries(__NodalOrgans).map(([r, o]) =>
                h("option", { key: r, value: r }, o.label)
              )
            ),
            h(
              "button",
              { disabled: !history.current.canUndo, onClick: () => applyHistory("undo") },
              "↶ Undo"
            ),
            h(
              "button",
              { disabled: !history.current.canRedo, onClick: () => applyHistory("redo") },
              "↷ Redo"
            ),
            ...(modern ? instrument.previewRatios : ["1/1", "5/4", "3/2", "2/1"]).map(
              (text, index) =>
                h(
                  "button",
                  {
                    key: index,
                    className: "nd-audition-pad",
                    "aria-label": "Preview " + text,
                    onClick: () => {
                      const a = text.split("/").map(Number),
                        v = a.length === 2 ? a[0] / a[1] : a[0];
                      if (Number.isFinite(v) && v > 0) audition(v);
                    }
                  },
                  "♪ " + text
                )
            )
          ),
          controls,
          libraryControls
        ),
        h(
          "div",
          { className: "nd-editor-panel" },
          h(
            "div",
            { className: "nd-sound-tabs", role: "tablist", "aria-label": "Sound design panels" },
            h(
              "button",
              {
                role: "tab",
                "aria-selected": soundTab === "material",
                onClick: () => setSoundTab("material")
              },
              "Material & Body"
            ),
            h(
              "button",
              {
                role: "tab",
                "aria-selected": soundTab === "envelope",
                onClick: () => setSoundTab("envelope")
              },
              "Envelopes"
            ),
            h(
              "span",
              { className: "nd-engine-tag" },
              modern ? "Nodal Engine v2+" : "Original sound"
            )
          ),
          soundTab === "material"
            ? h(
                "div",
                { className: "nd-material-panel" },
                modern
                  ? h(
                      P.Fragment,
                      null,
                      h(
                        "div",
                        { className: "nd-section-label" },
                        "WAVE MATERIAL",
                        h("span", null, "source → body → pickup")
                      ),
                      h(
                        "div",
                        { className: "nd-wave-bank" },
                        ...["sine", "triangle", "saw", "hollow", "pulse"].map((w) =>
                          h(
                            "button",
                            {
                              key: w,
                              "aria-pressed": m.wave === w,
                              onClick: () => editMaterial({ wave: /** @type {import('../ts/nodal/instrument').NodalWave} */ (w) }, true),
                              title: w
                            },
                            h(
                              "svg",
                              { viewBox: "0 0 50 22", "aria-hidden": true },
                              h("path", {
                                d:
                                  w === "sine"
                                    ? "M1 11C9 -3 16 -3 25 11S41 25 49 11"
                                    : w === "triangle"
                                      ? "M1 11L13 1 37 21 49 11"
                                      : w === "saw"
                                        ? "M1 20L24 2V20L48 2V20"
                                        : w === "hollow"
                                          ? "M1 18V4H25V18H49"
                                          : "M1 18V4H12V18H49",
                                fill: "none",
                                stroke: "currentColor",
                                strokeWidth: 2
                              })
                            ),
                            h("span", null, w[0].toUpperCase() + w.slice(1))
                          )
                        )
                      ),
                      h(
                        "div",
                        { className: "nd-material-row" },
                        range(
                          "Material richness",
                          m.richness,
                          0,
                          1,
                          0.01,
                          (richness) => editMaterial({ richness }),
                          Math.round(m.richness * 100) + "%",
                          0.85
                        ),
                        range(
                          "Body · direct → resonant",
                          m.body,
                          0,
                          1,
                          0.01,
                          (body) => editMaterial({ body }),
                          Math.round(m.body * 100) + "%",
                          0.72
                        )
                      ),
                      h(NodalModalMap, {
                        material: m,
                        onChange: editMaterial,
                        onGestureStart: beginGesture,
                        onGestureEnd: endGesture
                      }),
                      h(
                        "div",
                        { className: "nd-material-row nd-time-controls" },
                        range(
                          "Natural resonance",
                          m.natural,
                          0,
                          1,
                          0.01,
                          (natural) => editMaterial({ natural }),
                          m.natural === 0 ? "Gated" : (m.natural * 1.8).toFixed(2) + " s",
                          0.35
                        ),
                        range(
                          "Spectral damping",
                          m.damping,
                          0,
                          1,
                          0.01,
                          (damping) => editMaterial({ damping }),
                          m.damping < 0.5 ? "shimmering" : "absorptive",
                          0.45
                        )
                      ),
                      h(
                        "div",
                        { className: "nd-sculpt-card" },
                        h(
                          "div",
                          { className: "nd-section-label" },
                          "ENGINE SCULPTURE",
                          h(
                            "span",
                            { className: "nd-sculpt-meta" },
                            hasSculptValues
                              ? "active · double-click resets"
                              : "neutral bypass (raw)",
                            hasSculptValues
                              ? h(
                                  "button",
                                  {
                                    type: "button",
                                    className: "nd-sculpt-reset",
                                    title: "Reset all sculpture controls to neutral 0",
                                    onClick: () =>
                                      editMaterial(
                                        {
                                          tone: 0,
                                          resonance: 0,
                                          envMod: 0,
                                          drive: 0,
                                          motion: 0,
                                          space: 0
                                        },
                                        true
                                      )
                                  },
                                  "Reset"
                                )
                              : null
                          )
                        ),
                        h(
                          "div",
                          { className: "nd-sculpt-grid" },
                          range(
                            "Filter tone",
                            m.tone ?? 0,
                            -1,
                            1,
                            0.01,
                            (tone) => editMaterial({ tone }),
                            (m.tone ?? 0) === 0
                              ? "Open"
                              : (m.tone ?? 0) < 0
                                ? "LP " + Math.round(Math.abs(/** @type {number} */ (m.tone)) * 100) + "%"
                                : "BP/HP " + Math.round(/** @type {number} */ (m.tone) * 100) + "%",
                            0
                          ),
                          range(
                            "Resonance",
                            m.resonance ?? 0,
                            0,
                            1,
                            0.01,
                            (resonance) => editMaterial({ resonance }),
                            Math.round((m.resonance ?? 0) * 100) + "%",
                            0
                          ),
                          range(
                            "Transient env",
                            m.envMod ?? 0,
                            0,
                            1,
                            0.01,
                            (envMod) => editMaterial({ envMod }),
                            Math.round((m.envMod ?? 0) * 100) + "%",
                            0
                          ),
                          range(
                            "Drive & fold",
                            m.drive ?? 0,
                            0,
                            1,
                            0.01,
                            (drive) => editMaterial({ drive }),
                            Math.round((m.drive ?? 0) * 100) + "%",
                            0
                          ),
                          range(
                            "Organic motion",
                            m.motion ?? 0,
                            0,
                            1,
                            0.01,
                            (motion) => editMaterial({ motion }),
                            Math.round((m.motion ?? 0) * 100) + "%",
                            0
                          ),
                          range(
                            "Body space",
                            m.space ?? 0,
                            0,
                            1,
                            0.01,
                            (space) => editMaterial({ space }),
                            Math.round((m.space ?? 0) * 100) + "%",
                            0
                          )
                        )
                      ),
                      h(
                        "details",
                        { className: "nd-fine-controls" },
                        h("summary", null, "Body tuning · stereo · audition notes"),
                        h(
                          "div",
                          { className: "nd-material-row" },
                          range(
                            "Body pitch follow",
                            m.follow,
                            0,
                            1,
                            0.01,
                            (follow) => editMaterial({ follow }),
                            Math.round(m.follow * 100) + "%",
                            1
                          ),
                          range(
                            "Body register",
                            m.register ?? 0,
                            -2,
                            2,
                            0.01,
                            (register) => editMaterial({ register }),
                            ((m.register ?? 0) >= 0 ? "+" : "") +
                              (m.register ?? 0).toFixed(2) +
                              " oct",
                            0
                          ),
                          range(
                            "Pickup width",
                            m.width,
                            0,
                            1,
                            0.01,
                            (width) => editMaterial({ width }),
                            Math.round(m.width * 100) + "%",
                            0.35
                          )
                        ),
                        h(
                          "div",
                          { className: "nd-preview-ratios" },
                          ...instrument.previewRatios.map((v, index) =>
                            h(
                              "label",
                              { key: index },
                              "Note " + (index + 1),
                              h("input", {
                                value: v,
                                "aria-label": "Audition ratio " + (index + 1),
                                onChange: (e) =>
                                  commit({
                                    ...instrument,
                                    previewRatios: instrument.previewRatios.map((old, i) =>
                                      i === index ? e.target.value : old
                                    )
                                  })
                              })
                            )
                          )
                        ),
                        h(
                          "p",
                          null,
                          "Links: + → − → disconnected. Upper modes can hold their register; the played root keeps following the note."
                        )
                      )
                    )
                  : h(
                      "div",
                      { className: "nd-legacy-invitation" },
                      h(
                        "p",
                        null,
                        "This instrument keeps its original synthesis. Open its material, modal structure and resonant lifetime as a new editable sound."
                      ),
                      h(
                        "button",
                        {
                          onClick: () => {
                            commit(__XenNodalModel.upgrade(instrument));
                            setMessage("Open sound space enabled · Undo restores the original.");
                          }
                        },
                        "Open sound space"
                      )
                    ),
                h(NodalAuditionSpectrum, { analyser, plan, instrument })
              )
            : h(
                "div",
                {
                  className: "nd-envelope-panel",
                  onPointerDownCapture: (e) => {
                    if (e.button === 0 && e.target.tagName === "CANVAS") beginGesture();
                  },
                  onPointerUp: endGesture,
                  onPointerCancel: endGesture,
                  onLostPointerCapture: endGesture
                },
                h(
                  "div",
                  { className: "nd-curve-tabs" },
                  h(
                    "div",
                    null,
                    h("span", null, "ENVELOPE"),
                    h("small", null, "Carrier-controlled articulation")
                  ),
                  h(
                    "div",
                    { role: "tablist", "aria-label": "Instrument envelope" },
                    ...["volume", "pitch"].map((id) =>
                      h(
                        "button",
                        {
                          key: id,
                          role: "tab",
                          "aria-selected": tab === id,
                          onClick: () => setTab(id)
                        },
                        id === "volume" ? "Volume" : "Pitch"
                      )
                    )
                  )
                ),
                h(G$, {
                  fieldInput: instrument.articulation[envelopeKey],
                  volumeScale: tab === "volume",
                  historyController: {
                    undo: () => applyHistory("undo"),
                    canUndo: history.current.canUndo
                  },
                  historyKey: "nodal-" + envelopeKey,
                  fixedTarget: tab === "volume" ? "dynamic-fade" : "pitch-elastic",
                  title: "",
                  description: "",
                  statusDescription: "",
                  compact: true,
                  onCommit: (field) => {
                    editArticulation({ [envelopeKey]: field });
                    setMessage(
                      tab === "volume" ? "Volume envelope updated" : "Pitch envelope updated"
                    );
                  }
                }),
                h(
                  "div",
                  { className: "nd-contour-time" },
                  h("span", null, "0 s"),
                  h(
                    "div",
                    { className: "nd-progress" },
                    h("i", { style: { width: progress * 100 + "%" } })
                  ),
                  h("span", null, instrument.articulation.durationSec.toFixed(1) + " s")
                ),
                h(
                  "div",
                  { className: "nd-articulation" },
                  range(
                    "Attack",
                    instrument.articulation.attackSec,
                    0.001,
                    0.4,
                    0.001,
                    (attackSec) => editArticulation({ attackSec }),
                    Math.round(instrument.articulation.attackSec * 1000) + " ms"
                  ),
                  range(
                    "Release",
                    instrument.articulation.releaseSec,
                    0.01,
                    1.5,
                    0.01,
                    (releaseSec) => editArticulation({ releaseSec }),
                    Math.round(instrument.articulation.releaseSec * 1000) + " ms"
                  )
                )
              ),
          h(
            "details",
            { className: "nd-origin-presets" },
            h("summary", null, "Original presets & installation import"),
            h(
              "div",
              { className: "nd-starters" },
              ...["glass", "ember", "breath"].map((id) =>
                h(
                  "button",
                  {
                    key: id,
                    onClick: () => {
                      const next = nodalStarter(id);
                      libraryIdentity.current = null;
                      setLibraryChoice("");
                      commit(next);
                      setSelectedId(next.nodes[0].id);
                      setMessage("Original " + id + " instrument loaded");
                    }
                  },
                  id[0].toUpperCase() + id.slice(1)
                )
              ),
              h(
                "button",
                {
                  onClick: () => {
                    const next = source.current;
                    libraryIdentity.current = null;
                    setLibraryChoice("");
                    commit(next);
                    setSelectedId(next.nodes[0].id);
                    const d = backend.status().diagnostics;
                    setMessage(
                      d.length
                        ? "Installation imported · " +
                            d.map((x) => x.legacyModule + " → " + x.mappedRole).join(", ")
                        : "Installation captured as a static instrument"
                    );
                  }
                },
                "Installation"
              )
            )
          )
        )
      ),
      h(
        "footer",
        { className: "nd-footer" },
        h(
          "div",
          { className: "nd-status", role: "status", "aria-live": "polite" },
          h("i", { className: phase === "playing" ? "is-playing" : "" }),
          h("span", null, message)
        ),
        h(
          "div",
          { className: "nd-export" },
          h(
            "label",
            { className: "nd-name nd-save-name" },
            h("span", null, "INSTRUMENT NAME"),
            h("input", {
              value: instrument.name,
              "aria-label": "Instrument name",
              onChange: (e) => commit({ ...instrument, name: e.target.value })
            })
          ),
          h("button", { onClick: () => save() }, "Save Instrument"),
          editTarget
            ? h("button", { onClick: backToMelodic }, "Cancel · Back to Melodic Loop")
            : libraryEdit
              ? h("button", { onClick: backToMelodic }, "Back to Melodic Loop")
              : h(
                  "label",
                  { className: "nd-reference-check" },
                  h("input", {
                    type: "checkbox",
                    checked: withReference,
                    onChange: (e) => setWithReference(e.target.checked)
                  }),
                  "Add reference note"
                ),
          libraryEdit
            ? null
            : h(
                "button",
                {
                  className: "nd-send",
                  "data-nd-send-melodic": editTarget ? undefined : "true",
                  onClick: send
                },
                editTarget ? "Apply Changes" : "Send to Melodic Loop"
              ),
          !editTarget && !libraryEdit
            ? h("button", { disabled: !exported, onClick: backToMelodic }, "Open Loop ↗")
            : null
        )
      )
    );
  }
  /* MYZEL-COSMOS-01: names the sound world of the current constellation (computed by
   myzelGConstellation while the hum runs). Reads a plain global twice a second. */
  function MyzelCosmosReadout({ revision }) {
    /** @returns {string | null} null = nothing sounds */
    const read = () => {
      const view = typeof __myzelCosmosView !== "undefined" ? __myzelCosmosView : null;
      return view && Date.now() - (view.wall ?? 0) < 1500 ? view.cosmos.summary : null;
    };
    const [summary, setSummary] = P.useState(read);
    P.useEffect(() => {
      const sync = () => {
        if (!document.hidden) {
          const next = read();
          setSummary((prev) => (prev === next ? prev : next));
        }
      };
      sync();
      const id = setInterval(sync, 500);
      return () => clearInterval(id);
    }, [revision]);
    return u.jsxs("div", {
      "data-myzel-cosmos": true,
      className: "rounded border border-sky-900/50 bg-sky-950/10 px-3 py-2 text-xs text-sky-100",
      title:
        "Each Rebuild Layout makes a new constellation and with it a new sound world: how far impulses travel along the lines, how long they ring, plucked or swelling, glassy or metallic, registers and islands.",
      children: [
        u.jsx("span", {
          className: "mr-2 uppercase tracking-[0.2em] text-sky-300/80",
          children: "Constellation cosmos"
        }),
        u.jsx("span", {
          "data-myzel-cosmos-summary": true,
          children: summary ?? "open the gate (and Hum) to hear this constellation"
        })
      ]
    });
  }
