(()=>{"use strict";
/* Xensonar Variante (room chunk "xenpolar", deferred: evaluated on first open only). Originally ported from reference/ts-400.2. Maintained with the Xenpolar TypeScript modules in the app manifest.
 * Cold by contract while closed. Audio: the live master input via __xenMultitrackBridge (falls back to its own AudioContext), as in the Full build. */
var __xenVariante = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // tools/variante/entry.tsx
  var entry_exports = {};
  __export(entry_exports, {
    XenpolarRoom: () => XenpolarRoom
  });

  // tools/variante/shim/react.js
  var R = P;
  var useState = R.useState;
  var useEffect = R.useEffect;
  var useMemo = R.useMemo;
  var useRef = R.useRef;
  var useCallback = R.useCallback;
  var createElement = R.createElement;
  var Fragment = R.Fragment;
  var memo = R.memo;
  var Suspense = R.Suspense;
  var lazy = R.lazy;

  // tools/variante/refactor/music.ts + types.ts (delegated to __XenTs_xenpolarMusicAndGridMath)
  var {
    WIDTH,
    HEIGHT,
    CENTER_X,
    CENTER_Y,
    TWO_PI,
    BP_STEPS,
    BP_BASE,
    MIN_VISIBLE_FREQ,
    MAX_VISIBLE_FREQ,
    MODE_PATTERNS,
    WESTERN_MODES,
    BP_MODES,
    MODE_LABELS,
    JI_RATIOS,
    DEFAULT_PARAMS,
    clamp,
    lerp,
    hsl,
    seedHue,
    getStepsPerOctave,
    getRowCount,
    getVisibleOctaves,
    yFromFreq,
    ratioForStep,
    yFromAbsoluteStep,
    yFromStep,
    stepFromY,
    falloffValue,
    modeAllowsStep,
    frequencyForStep,
    quantizedTime,
    pitchColor,
    createAgent,
    buildAgents,
    formatFreq,
    getTuningSteps,
    ensureStepOffsetArray,
    buildGridLines,
    nearestGridLine,
    snapYToGrid,
    buildKeyboardWindowFrequencies,
    keyboardWindowFrequency
  } = __XenTs_xenpolarMusicAndGridMath;
  function normalizePointer(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * WIDTH,
      y: (clientY - rect.top) / rect.height * HEIGHT
    };
  }

  // tools/variante/refactor/refucktorPresentation.ts
  var XENSONAR_VARIANTE_LABEL = "Xensonar Variante";
  var XENSONAR_VARIANTE_ACTIVE_LABEL = `${XENSONAR_VARIANTE_LABEL} \xB7 Interaktives Resonanzfeld`;

  // tools/variante/refactor/XensonarRefactorRoomPanels.tsx
  function XensonarRefactorHeader({
    title,
    powered,
    recording,
    onTogglePower,
    onRipple,
    onPulse,
    onToggleRecording
  }) {
    return /* @__PURE__ */ P.createElement("div", { className: "border border-violet-900/60 bg-black/90 rounded-2xl p-5 shadow-[0_0_24px_rgba(120,80,255,0.14)]" }, /* @__PURE__ */ P.createElement("div", { className: "flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4" }, /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("h1", { className: "text-3xl font-semibold tracking-wide text-violet-200" }, title), /* @__PURE__ */ P.createElement("p", { className: "text-sm text-neutral-400 max-w-3xl mt-2" }, "A resonance space made of cursor-steered agent motion, a microtonal grid, click ripples, directed pulse waves and a drone foundation. V1.1 favours freer flow over cauldron drift and keeps its claims more honest.")), /* @__PURE__ */ P.createElement("div", { className: "flex flex-wrap items-center gap-2" }, /* @__PURE__ */ P.createElement(
      "button",
      {
        onClick: onTogglePower,
        "aria-pressed": powered,
        className: `group relative h-14 min-w-[184px] overflow-hidden rounded-2xl border px-4 transition ${powered ? "border-violet-300 bg-[linear-gradient(135deg,rgba(91,33,182,0.96),rgba(76,29,149,0.92),rgba(15,23,42,0.96))] text-white shadow-[0_0_28px_rgba(167,139,250,0.34)]" : "border-fuchsia-500/70 bg-[linear-gradient(135deg,rgba(12,10,24,0.96),rgba(44,12,62,0.98),rgba(16,10,32,0.98))] text-fuchsia-50 shadow-[0_0_28px_rgba(236,72,153,0.18)] hover:border-fuchsia-300 hover:shadow-[0_0_38px_rgba(236,72,153,0.28)]"}`
      },
      /* @__PURE__ */ P.createElement(
        "span",
        {
          "aria-hidden": "true",
          className: `pointer-events-none absolute inset-0 ${powered ? "bg-[radial-gradient(circle_at_24%_35%,rgba(255,255,255,0.24),transparent_34%),radial-gradient(circle_at_80%_30%,rgba(196,181,253,0.18),transparent_26%)]" : "bg-[radial-gradient(circle_at_20%_35%,rgba(251,191,36,0.18),transparent_22%),radial-gradient(circle_at_78%_32%,rgba(244,114,182,0.22),transparent_28%),radial-gradient(circle_at_50%_115%,rgba(56,189,248,0.16),transparent_30%)]"}`
        }
      ),
      /* @__PURE__ */ P.createElement("span", { className: "relative flex items-center gap-3 text-left" }, /* @__PURE__ */ P.createElement(
        "span",
        {
          className: `flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-lg ${powered ? "border-violet-200/70 bg-white/12 shadow-[0_0_16px_rgba(255,255,255,0.18)]" : "border-amber-300/70 bg-amber-400/12 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.3)] animate-pulse"}`
        },
        "\u23FB"
      ), /* @__PURE__ */ P.createElement("span", { className: "flex min-w-0 flex-col leading-tight" }, /* @__PURE__ */ P.createElement("span", { className: `text-[10px] uppercase tracking-[0.3em] ${powered ? "text-violet-100/70" : "text-fuchsia-200/70"}` }, powered ? "Machine on" : "Machine off"), /* @__PURE__ */ P.createElement("span", { className: "text-sm font-semibold tracking-[0.08em]" }, powered ? "Power \xB7 ON" : "\u23FB Start ignition")))
    ), /* @__PURE__ */ P.createElement("button", { onClick: onRipple, className: "px-4 h-11 rounded-xl border border-neutral-700 bg-neutral-900 hover:bg-neutral-800" }, "Ripple"), /* @__PURE__ */ P.createElement("button", { onClick: () => onPulse("left"), className: "px-4 h-11 rounded-xl border border-neutral-700 bg-neutral-900 hover:bg-neutral-800" }, "Y \u2190"), /* @__PURE__ */ P.createElement("button", { onClick: () => onPulse("right"), className: "px-4 h-11 rounded-xl border border-neutral-700 bg-neutral-900 hover:bg-neutral-800" }, "X \u2192"), /* @__PURE__ */ P.createElement("button", { onClick: () => onPulse("up"), className: "px-4 h-11 rounded-xl border border-neutral-700 bg-neutral-900 hover:bg-neutral-800" }, "C \u2191"), /* @__PURE__ */ P.createElement("button", { onClick: () => onPulse("down"), className: "px-4 h-11 rounded-xl border border-neutral-700 bg-neutral-900 hover:bg-neutral-800" }, "V \u2193"), /* @__PURE__ */ P.createElement(
      "button",
      {
        onClick: onToggleRecording,
        className: `px-4 h-11 rounded-xl border ${recording ? "border-red-500 bg-red-950/60" : "border-neutral-700 bg-neutral-900 hover:bg-neutral-800"}`
      },
      recording ? "Stop Rec" : "Rec"
    ))));
  }
  function getTotalRows(params) {
    return __XenTs_xenpolarMusicAndGridMath.getTotalRows(params.tuning);
  }
  function XensonarRefactorControlPanels({
    params,
    setParams,
    showLabels,
    setShowLabels,
    status,
    lastEvent,
    enabledCount,
    cursorStepUi,
    rootStepUi,
    astralActiveUi,
    astralXUi,
    recordingUrl,
    onQuickMode
  }) {
    const activeModeButtons = params.tuning === "bp" ? BP_MODES : WESTERN_MODES;
    return /* @__PURE__ */ P.createElement("div", { className: "space-y-4" }, /* @__PURE__ */ P.createElement("div", { className: "border border-neutral-800 bg-black rounded-2xl p-4 space-y-3" }, /* @__PURE__ */ P.createElement("div", { className: "grid grid-cols-2 gap-3 text-sm" }, /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Status"), /* @__PURE__ */ P.createElement("div", { className: "text-violet-200" }, status)), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Last event"), /* @__PURE__ */ P.createElement("div", { className: "text-violet-100" }, lastEvent)), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Active agents"), /* @__PURE__ */ P.createElement("div", null, enabledCount)), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Cursor step"), /* @__PURE__ */ P.createElement("div", null, cursorStepUi, "/", getTotalRows(params) - 1)), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Cursor mode"), /* @__PURE__ */ P.createElement("div", null, astralActiveUi ? "Astral / Keyboard" : "Mouse")), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Ripple-Root"), /* @__PURE__ */ P.createElement("div", null, rootStepUi, "/", getTotalRows(params) - 1)), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Ghost X"), /* @__PURE__ */ P.createElement("div", null, Math.round(astralXUi), " px")), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Key window"), /* @__PURE__ */ P.createElement("div", null, params.keyboardWindowStart, "\u2013", params.keyboardWindowStart + 19)), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("div", { className: "text-neutral-500" }, "Grid steps/octave"), /* @__PURE__ */ P.createElement("div", null, getTuningSteps(params.tuning)))), recordingUrl && /* @__PURE__ */ P.createElement("div", { className: "pt-2" }, /* @__PURE__ */ P.createElement("audio", { controls: true, src: recordingUrl, className: "w-full" }), /* @__PURE__ */ P.createElement("a", { className: "text-sm text-violet-300 underline", href: recordingUrl, download: "xensonar-recording.webm" }, "Download recording"))), /* @__PURE__ */ P.createElement("div", { className: "border border-neutral-800 bg-black rounded-2xl p-4 space-y-4" }, /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("label", { className: "text-sm text-neutral-400" }, "Tuning"), /* @__PURE__ */ P.createElement("select", { className: "mt-1 w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2", value: params.tuning, onChange: (e) => setParams((prev) => ({ ...prev, tuning: e.target.value })) }, /* @__PURE__ */ P.createElement("option", { value: "12edo" }, "12-EDO"), /* @__PURE__ */ P.createElement("option", { value: "19edo" }, "19-EDO"), /* @__PURE__ */ P.createElement("option", { value: "31edo" }, "31-EDO"), /* @__PURE__ */ P.createElement("option", { value: "bp" }, "Bohlen-Pierce"))), /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("label", { className: "text-sm text-neutral-400" }, "Mode"), /* @__PURE__ */ P.createElement("div", { className: "mt-2 grid grid-cols-2 gap-2" }, activeModeButtons.map((m) => /* @__PURE__ */ P.createElement("button", { key: m, onClick: () => onQuickMode(m), className: `px-3 py-2 rounded-xl border text-sm ${params.mode === m ? "border-violet-400 bg-violet-950/60 text-violet-100" : "border-neutral-700 bg-neutral-900"}` }, MODE_LABELS[m] ?? m)))), /* @__PURE__ */ P.createElement(SelectControl, { label: "Particle Preset", value: params.particlePreset, onChange: (value) => setParams((prev) => ({ ...prev, particlePreset: value })), options: [
      ["glass_ping", "Glass Ping"],
      ["soft_pluck", "Soft Pluck"],
      ["fm_bell", "FM Bell"],
      ["marimba", "Marimba"],
      ["crystal_bowl", "Crystal Bowl"],
      ["woodblock", "Woodblock"]
    ] }), /* @__PURE__ */ P.createElement(SelectControl, { label: "Drone Preset", value: params.dronePreset, onChange: (value) => setParams((prev) => ({ ...prev, dronePreset: value })), options: [
      ["warm_pad", "Warm Pad"],
      ["reed_drone", "Reed Drone"],
      ["pulse_matrix", "Pulse Matrix"],
      ["dark_sub", "Dark Sub"],
      ["ethereal_halo", "Ethereal Halo"]
    ] }), /* @__PURE__ */ P.createElement(SelectControl, { label: "Ripple Falloff", value: params.rippleFalloff, onChange: (value) => setParams((prev) => ({ ...prev, rippleFalloff: value })), options: [
      ["linear", "Linear"],
      ["abrupt", "Abrupt"],
      ["bell", "Bell Curve"],
      ["late", "Late Falloff"],
      ["exponential", "Exponential"]
    ] }), /* @__PURE__ */ P.createElement(SelectControl, { label: "Grid Perspective", value: params.gridPerspective, onChange: (value) => setParams((prev) => ({ ...prev, gridPerspective: value })), options: [["natural", "Natural Octaves"], ["equalized", "Equalized View"]] }), /* @__PURE__ */ P.createElement(SelectControl, { label: "YXCV Mode", value: params.pulseMode, onChange: (value) => setParams((prev) => ({ ...prev, pulseMode: value })), options: [["line", "Line Pulse"], ["sector", "Sector Wave (todo-lite)"]] })), /* @__PURE__ */ P.createElement("div", { className: "border border-neutral-800 bg-black rounded-2xl p-4 space-y-3" }, /* @__PURE__ */ P.createElement(Slider, { label: "Tonic Hz", value: params.tonicHz, min: 55, max: 440, step: 1, onChange: (v) => setParams((prev) => ({ ...prev, tonicHz: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Master Volume", value: params.masterVolume, min: 0, max: 1, step: 0.01, onChange: (v) => setParams((prev) => ({ ...prev, masterVolume: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Drift / Orbit", value: params.drift, min: 0, max: 1, step: 0.01, onChange: (v) => setParams((prev) => ({ ...prev, drift: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Cursor Attraction", value: params.cursorAttraction, min: 5e-3, max: 0.12, step: 1e-3, onChange: (v) => setParams((prev) => ({ ...prev, cursorAttraction: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Ripple Strength", value: params.rippleStrength, min: 0, max: 2, step: 0.01, onChange: (v) => setParams((prev) => ({ ...prev, rippleStrength: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Ripple Width", value: params.rippleWidth, min: 8, max: 80, step: 1, onChange: (v) => setParams((prev) => ({ ...prev, rippleWidth: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Ripple Radius", value: params.rippleRadius, min: 40, max: 560, step: 1, onChange: (v) => setParams((prev) => ({ ...prev, rippleRadius: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Ripple Speed", value: params.rippleSpeed, min: 80, max: 520, step: 1, onChange: (v) => setParams((prev) => ({ ...prev, rippleSpeed: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Density", value: params.density, min: 8, max: 48, step: 1, onChange: (v) => setParams((prev) => ({ ...prev, density: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Quantize BPM", value: params.quantizeBpm, min: 40, max: 180, step: 1, onChange: (v) => setParams((prev) => ({ ...prev, quantizeBpm: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Echo Feedback", value: params.echoFeedback, min: 0, max: 0.85, step: 0.01, onChange: (v) => setParams((prev) => ({ ...prev, echoFeedback: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Echo Mix", value: params.echoMix, min: 0, max: 0.9, step: 0.01, onChange: (v) => setParams((prev) => ({ ...prev, echoMix: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Trail Length", value: params.trailLength, min: 4, max: 72, step: 1, onChange: (v) => setParams((prev) => ({ ...prev, trailLength: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Mode Mask", value: params.modeMaskStrength, min: 0, max: 1, step: 0.01, onChange: (v) => setParams((prev) => ({ ...prev, modeMaskStrength: v })) }), /* @__PURE__ */ P.createElement(Slider, { label: "Shimmer", value: params.shimmer, min: 0, max: 1, step: 0.01, onChange: (v) => setParams((prev) => ({ ...prev, shimmer: v })) })), /* @__PURE__ */ P.createElement("div", { className: "border border-neutral-800 bg-black rounded-2xl p-4 grid grid-cols-2 gap-2 text-sm" }, /* @__PURE__ */ P.createElement(Toggle, { label: "Grid Snap", value: params.gridSnap, onChange: (v) => setParams((prev) => ({ ...prev, gridSnap: v })) }), /* @__PURE__ */ P.createElement(Toggle, { label: "Quantize", value: params.quantizeOn, onChange: (v) => setParams((prev) => ({ ...prev, quantizeOn: v })) }), /* @__PURE__ */ P.createElement(Toggle, { label: "Echo", value: params.echoOn, onChange: (v) => setParams((prev) => ({ ...prev, echoOn: v })) }), /* @__PURE__ */ P.createElement(Toggle, { label: "Drone", value: params.droneOn, onChange: (v) => setParams((prev) => ({ ...prev, droneOn: v })) }), /* @__PURE__ */ P.createElement(Toggle, { label: "Trails", value: params.trailOn, onChange: (v) => setParams((prev) => ({ ...prev, trailOn: v })) }), /* @__PURE__ */ P.createElement(Toggle, { label: "Input Indicator", value: params.inputIndicator, onChange: (v) => setParams((prev) => ({ ...prev, inputIndicator: v })) }), /* @__PURE__ */ P.createElement(Toggle, { label: "Grid Triangles", value: params.showGridTriangles, onChange: (v) => setParams((prev) => ({ ...prev, showGridTriangles: v })) }), /* @__PURE__ */ P.createElement(Toggle, { label: "Labels", value: showLabels, onChange: setShowLabels })), /* @__PURE__ */ P.createElement("div", { className: "border border-neutral-800 bg-black rounded-2xl p-4 text-xs text-neutral-300 flex items-center justify-between gap-3" }, /* @__PURE__ */ P.createElement("div", null, "Left-click the triangles = mute/unmute step. Drag = micro offset per grid step."), /* @__PURE__ */ P.createElement("button", { onClick: () => setParams((prev) => ({ ...prev, manualMutedSteps: [], manualStepOffsets: ensureStepOffsetArray(prev.tuning, []).map(() => 0) })), className: "px-3 py-2 rounded-xl border border-neutral-700 bg-neutral-900 hover:bg-neutral-800" }, "Grid Reset")), /* @__PURE__ */ P.createElement("div", { className: "border border-amber-900/40 bg-amber-950/20 rounded-2xl p-4 text-xs text-amber-100/90 space-y-2" }, /* @__PURE__ */ P.createElement("p", null, /* @__PURE__ */ P.createElement("strong", null, "Note:"), " Quantize Grid stays hidden in V1.1 on purpose until there is a drum beat / clock partner."), /* @__PURE__ */ P.createElement("p", null, 'Natural Grid deliberately shows octaves more "realistically": the lower, the denser the steps. Equalized View only evens out the display, not the tuning itself.'), /* @__PURE__ */ P.createElement("p", null, "Keyboard and arrows steer the astral cursor. Its sound is the wave start: a different timbre and about an octave below the particle voices."), /* @__PURE__ */ P.createElement("p", null, "The mouse takes over the physical cursor again. As soon as it moves, the ghost returns or disappears."), /* @__PURE__ */ P.createElement("p", null, "19-EDO and 31-EDO are sound spaces, but not yet fully worked-out teaching systems of their own. Bohlen-Pierce has its own modes in the UI.")));
  }
  function SelectControl({ label, value, onChange, options }) {
    return /* @__PURE__ */ P.createElement("div", null, /* @__PURE__ */ P.createElement("label", { className: "text-sm text-neutral-400" }, label), /* @__PURE__ */ P.createElement("select", { className: "mt-1 w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2", value, onChange: (event) => onChange(event.target.value) }, options.map(([optionValue, optionLabel]) => /* @__PURE__ */ P.createElement("option", { key: optionValue, value: optionValue }, optionLabel))));
  }
  function Slider({
    label,
    value,
    min,
    max,
    step,
    onChange
  }) {
    return /* @__PURE__ */ P.createElement("label", { className: "block" }, /* @__PURE__ */ P.createElement("div", { className: "flex justify-between text-sm text-neutral-400 mb-1" }, /* @__PURE__ */ P.createElement("span", null, label), /* @__PURE__ */ P.createElement("span", { className: "text-neutral-200" }, typeof value === "number" ? value.toFixed(step < 1 ? 2 : 0) : value)), /* @__PURE__ */ P.createElement(
      "input",
      {
        type: "range",
        min,
        max,
        step,
        value,
        onChange: (e) => onChange(Number(e.target.value)),
        className: "w-full accent-violet-500"
      }
    ));
  }
  function Toggle({
    label,
    value,
    onChange
  }) {
    return /* @__PURE__ */ P.createElement(
      "button",
      {
        onClick: () => onChange(!value),
        className: `px-3 py-2 rounded-xl border text-left ${value ? "border-violet-400 bg-violet-950/60 text-violet-100" : "border-neutral-700 bg-neutral-900 text-neutral-200"}`
      },
      label
    );
  }

  // tools/variante/refactor/rendering.ts
  var TWO_PI2 = Math.PI * 2;
  var _gridCacheCanvas = null;
  var _gridCacheW = 0;
  var _gridCacheH = 0;
  var __xenPolarGridGrads = /* @__PURE__ */ new WeakMap();
  function drawGrid(ctx) {
    if (typeof document !== "undefined" && WIDTH > 0 && HEIGHT > 0) {
      if (!_gridCacheCanvas || _gridCacheW !== WIDTH || _gridCacheH !== HEIGHT) {
        _gridCacheCanvas = document.createElement("canvas");
        _gridCacheCanvas.width = WIDTH;
        _gridCacheCanvas.height = HEIGHT;
        _gridCacheW = WIDTH;
        _gridCacheH = HEIGHT;
        const g = _gridCacheCanvas.getContext("2d");
        if (g) {
          g.fillStyle = "#030308";
          g.fillRect(0, 0, WIDTH, HEIGHT);
          const vertical = g.createLinearGradient(0, 0, 0, HEIGHT);
          vertical.addColorStop(0, "rgba(46, 34, 96, 0.18)");
          vertical.addColorStop(0.35, "rgba(22, 30, 76, 0.1)");
          vertical.addColorStop(1, "rgba(8, 10, 18, 0.04)");
          g.fillStyle = vertical;
          g.fillRect(0, 0, WIDTH, HEIGHT);
          const radial = g.createRadialGradient(CENTER_X, CENTER_Y, 20, CENTER_X, CENTER_Y, WIDTH * 0.52);
          radial.addColorStop(0, "rgba(110, 74, 255, 0.08)");
          radial.addColorStop(0.35, "rgba(40, 80, 180, 0.04)");
          radial.addColorStop(1, "rgba(0, 0, 0, 0)");
          g.fillStyle = radial;
          g.fillRect(0, 0, WIDTH, HEIGHT);
        }
      }
      ctx.drawImage(_gridCacheCanvas, 0, 0);
      return;
    }
    ctx.save();
    ctx.fillStyle = "#030308";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    let cached = __xenPolarGridGrads.get(ctx);
    if (!cached) {
      const vertical = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      vertical.addColorStop(0, "rgba(46, 34, 96, 0.18)");
      vertical.addColorStop(0.35, "rgba(22, 30, 76, 0.1)");
      vertical.addColorStop(1, "rgba(8, 10, 18, 0.04)");
      const radial = ctx.createRadialGradient(CENTER_X, CENTER_Y, 20, CENTER_X, CENTER_Y, WIDTH * 0.52);
      radial.addColorStop(0, "rgba(110, 74, 255, 0.08)");
      radial.addColorStop(0.35, "rgba(40, 80, 180, 0.04)");
      radial.addColorStop(1, "rgba(0, 0, 0, 0)");
      cached = { vertical, radial };
      __xenPolarGridGrads.set(ctx, cached);
    }
    ctx.fillStyle = cached.vertical;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = cached.radial;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }
  function drawRipples(ctx, ripples) {
    ctx.save();
    ripples.forEach((r) => {
      const alpha = clamp(r.energy, 0, 1) * 0.55;
      ctx.strokeStyle = hsl(260 + r.radius * 0.07, 90, 72, alpha);
      ctx.lineWidth = Math.max(1.5, r.width * 0.08);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, TWO_PI2);
      ctx.stroke();
      ctx.strokeStyle = hsl(285 + r.radius * 0.05, 100, 75, alpha * 0.28);
      ctx.lineWidth = Math.max(4, r.width * 0.45);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, TWO_PI2);
      ctx.stroke();
    });
    ctx.restore();
  }
  function drawPulses(ctx, pulses) {
    ctx.save();
    pulses.forEach((p) => {
      ctx.strokeStyle = hsl(30 + p.pos * 0.12, 100, 70, p.energy * 0.7);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (p.direction === "left" || p.direction === "right") {
        ctx.moveTo(p.pos, 0);
        ctx.lineTo(p.pos, HEIGHT);
      } else {
        ctx.moveTo(0, p.pos);
        ctx.lineTo(WIDTH, p.pos);
      }
      ctx.stroke();
    });
    ctx.restore();
  }
  function drawTrails(ctx, trails) {
    ctx.save();
    trails.forEach((points) => {
      if (points.length < 2) return;
      ctx.beginPath();
      points.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      const meanAge = points.reduce((a, p) => a + p.age, 0) / points.length;
      ctx.strokeStyle = `rgba(180, 200, 255, ${clamp(0.16 - meanAge * 3e-3, 0.02, 0.18)})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    });
    ctx.restore();
  }
  var _agentGlowSprites = /* @__PURE__ */ new Map();
  function __xenPolarGlowSprite(hue) {
    if (typeof document === "undefined") return null;
    const bucket = (Math.round(hue / 10) % 36 + 36) % 36;
    let c = _agentGlowSprites.get(bucket);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = 96;
    c.height = 96;
    const g = c.getContext("2d");
    if (g) {
      const hDeg = bucket * 10;
      const grad = g.createRadialGradient(48, 48, 4, 48, 48, 46);
      grad.addColorStop(0, hsl(hDeg, 100, 76, 0.92));
      grad.addColorStop(0.32, hsl(hDeg, 100, 70, 0.48));
      grad.addColorStop(0.68, hsl(hDeg, 96, 62, 0.14));
      grad.addColorStop(1, hsl(hDeg, 96, 56, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, 96, 96);
    }
    _agentGlowSprites.set(bucket, c);
    return c;
  }
  var getAgentGlowSprite = __xenPolarGlowSprite;
  var _astralHaloSprite = null;
  function __xenPolarAstralSprite() {
    if (_astralHaloSprite) return _astralHaloSprite;
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    if (g) {
      const grad = g.createRadialGradient(32, 32, 3, 32, 32, 31);
      grad.addColorStop(0, "rgba(120,220,255,0.95)");
      grad.addColorStop(0.35, "rgba(110,200,255,0.55)");
      grad.addColorStop(0.75, "rgba(110,200,255,0.16)");
      grad.addColorStop(1, "rgba(110,200,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    }
    _astralHaloSprite = c;
    return c;
  }
  function drawAgents(ctx, agents, showLabels, cursor, params) {
    ctx.save();
    agents.forEach((a) => {
      const radius = a.enabled ? 7 + a.energy * 7 : 4 + a.energy * 3;
      const dist = Math.hypot(cursor.x - a.x, cursor.y - a.y);
      const proximity = 1 - clamp(dist / 280, 0, 1);
      const glow = a.energy * 0.7 + proximity * 0.65;
      const hue = (a.hue + params.shimmer * 100 * Math.sin(a.phase)) % 360;
      const disabledFade = a.enabled ? 1 : 1 - params.modeMaskStrength * 0.72;
      const haloR = radius + (16 + glow * 16) * disabledFade;
      const sprite = getAgentGlowSprite(hue);
      if (sprite) {
        ctx.globalAlpha = (a.enabled ? 0.85 : 0.38) * disabledFade;
        ctx.drawImage(sprite, a.x - haloR, a.y - haloR, haloR * 2, haloR * 2);
        ctx.globalAlpha = 1;
      }
      ctx.beginPath();
      ctx.fillStyle = hsl(hue, a.enabled ? 90 : 22, a.enabled ? 72 : 30, (a.enabled ? 0.85 : 0.42) * disabledFade);
      ctx.arc(a.x, a.y, radius, 0, TWO_PI2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      ctx.beginPath();
      ctx.fillStyle = hsl(hue, a.enabled ? 96 : 28, a.enabled ? 78 : 36, (a.enabled ? 0.92 : 0.46) * disabledFade);
      ctx.arc(a.x, a.y, Math.max(3.8, radius * 0.52), 0, TWO_PI2);
      ctx.fill();
      ctx.lineWidth = a.enabled ? 1.4 : 0.8;
      ctx.strokeStyle = hsl(hue, a.enabled ? 100 : 36, a.enabled ? 88 : 50, (a.enabled ? 0.72 : 0.32) * disabledFade);
      ctx.stroke();
      if (showLabels && a.enabled) {
        ctx.fillStyle = "rgba(235,235,255,0.75)";
        ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(a.label, a.x + 10, a.y - 8);
      }
    });
    if (params.inputIndicator) {
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.arc(cursor.x, cursor.y, 12, 0, TWO_PI2);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = "rgba(180,190,255,0.14)";
      ctx.arc(cursor.x, cursor.y, 24, 0, TWO_PI2);
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawAgentCoreOverlay(ctx, agents, cursor, params) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 0;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    agents.forEach((a) => {
      const dist = Math.hypot(cursor.x - a.x, cursor.y - a.y);
      const proximity = 1 - clamp(dist / 280, 0, 1);
      const radius = a.enabled ? 5.6 + a.energy * 4.2 + proximity * 1.8 : 3.2 + a.energy * 2.2;
      const hue = (a.hue + params.shimmer * 80 * Math.sin(a.phase)) % 360;
      const disabledFade = a.enabled ? 1 : 1 - params.modeMaskStrength * 0.62;
      ctx.beginPath();
      ctx.fillStyle = hsl(hue, a.enabled ? 96 : 32, a.enabled ? 82 : 42, (a.enabled ? 0.94 : 0.42) * disabledFade);
      ctx.arc(a.x, a.y, radius, 0, TWO_PI2);
      ctx.fill();
      ctx.beginPath();
      ctx.strokeStyle = `rgba(255,255,255,${(a.enabled ? 0.66 : 0.24) * disabledFade})`;
      ctx.lineWidth = a.enabled ? 1.35 : 0.85;
      ctx.arc(a.x, a.y, radius + 1.4, 0, TWO_PI2);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = hsl(hue, 100, 92, (a.enabled ? 0.42 : 0.18) * disabledFade);
      ctx.lineWidth = a.enabled ? 1.05 : 0.65;
      ctx.moveTo(a.x - radius * 0.82, a.y);
      ctx.lineTo(a.x + radius * 0.82, a.y);
      ctx.moveTo(a.x, a.y - radius * 0.82);
      ctx.lineTo(a.x, a.y + radius * 0.82);
      ctx.stroke();
    });
    ctx.restore();
  }
  function drawInstallationField(ctx, nodes, ball) {
    ctx.save();
    for (const node of nodes) {
      ctx.beginPath();
      ctx.moveTo(node.homeX, node.homeY);
      ctx.lineTo(node.x, node.y);
      ctx.strokeStyle = node.muted ? `rgba(160, 150, 120, ${0.05 + node.energy * 0.08})` : `rgba(255, 225, 150, ${0.12 + node.energy * 0.18})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      const auraRadius = 12 + node.energy * 18;
      const coreRadius = 5 + node.energy * 8;
      ctx.beginPath();
      ctx.arc(node.x, node.y, auraRadius, 0, TWO_PI2);
      ctx.fillStyle = node.muted ? `rgba(160, 150, 120, ${0.03 + node.energy * 0.06})` : `rgba(251, 191, 36, ${0.05 + node.energy * 0.15})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(node.x, node.y, coreRadius, 0, TWO_PI2);
      ctx.fillStyle = node.muted ? `rgba(170, 165, 150, ${0.26 + node.energy * 0.12})` : `rgba(255, 215, 110, ${0.55 + node.energy * 0.25})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(node.x, node.y, coreRadius, 0, TWO_PI2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = node.muted ? `rgba(210, 210, 210, ${0.14 + node.energy * 0.16})` : `rgba(255, 248, 220, ${0.28 + node.energy * 0.4})`;
      ctx.stroke();
      ctx.fillStyle = node.muted ? "rgba(220, 220, 220, 0.42)" : "rgba(255, 248, 220, 0.88)";
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(node.label, node.x + 10, node.y - 8);
    }
    if (ball) {
      const tailX = ball.position.x - ball.velocity.x * 8;
      const tailY = ball.position.y - ball.velocity.y * 8;
      ctx.beginPath();
      ctx.moveTo(ball.position.x, ball.position.y);
      ctx.lineTo(tailX, tailY);
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ball.position.x, ball.position.y, 5, 0, TWO_PI2);
      ctx.fillStyle = "rgba(255,255,255,0.96)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ball.position.x, ball.position.y, 13, 0, TWO_PI2);
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  // tools/variante/refactor/useXensonarSharedFieldRuntime.ts
  function useXensonarSharedFieldRuntime(sharedField) {
    const sharedFieldSnapshotRef = useRef({ snapshot: null, ball: null, nodes: [] });
    const installationNodesRef = useRef(/* @__PURE__ */ new Map());
    const installationDragNodeIdRef = useRef(null);
    const syncSharedField = useCallback(() => {
      if (!sharedField?.active) {
        sharedFieldSnapshotRef.current = { snapshot: null, ball: null, nodes: [] };
        installationNodesRef.current.clear();
        return;
      }
      const snapshot = sharedField.getSnapshot(WIDTH, HEIGHT);
      const nodes = snapshot.entities.filter((entity) => entity.kind === "ji-node");
      const ball = snapshot.entities.find((entity) => entity.kind === "oscillator-ball") ?? null;
      const registry = installationNodesRef.current;
      const alive = /* @__PURE__ */ new Set();
      for (const node of nodes) {
        alive.add(node.id);
        const existing = registry.get(node.id);
        if (!existing) {
          registry.set(node.id, {
            id: node.id,
            label: node.label,
            ratio: node.ratio ?? 1,
            muted: !!node.muted,
            homeX: node.position.x,
            homeY: node.position.y,
            x: node.position.x,
            y: node.position.y,
            vx: 0,
            vy: 0,
            energy: clamp(node.energy, 0, 1),
            lastTrigger: 0
          });
          continue;
        }
        existing.label = node.label;
        existing.ratio = node.ratio ?? existing.ratio;
        existing.muted = !!node.muted;
        existing.homeX = node.position.x;
        existing.homeY = node.position.y;
        existing.energy = Math.max(existing.energy, clamp(node.energy, 0, 1));
      }
      for (const id of Array.from(registry.keys())) {
        if (!alive.has(id)) registry.delete(id);
      }
      sharedFieldSnapshotRef.current = { snapshot, ball, nodes };
    }, [sharedField]);
    const endSharedFieldDrag = useCallback(() => {
      if (!installationDragNodeIdRef.current) return;
      installationDragNodeIdRef.current = null;
      sharedField?.onNodeDragEnd?.();
    }, [sharedField]);
    useEffect(() => {
      if (!sharedField?.interactive) return;
      const handlePointerUp = () => {
        endSharedFieldDrag();
      };
      window.addEventListener("pointerup", handlePointerUp);
      return () => window.removeEventListener("pointerup", handlePointerUp);
    }, [endSharedFieldDrag, sharedField?.interactive]);
    return {
      sharedFieldSnapshotRef,
      installationNodesRef,
      installationDragNodeIdRef,
      syncSharedField,
      endSharedFieldDrag
    };
  }

  // tools/variante/refactor/useXensonarRecordingRuntime.ts
  function useXensonarRecordingRuntime({ setStatus }) {
    const recorderDestinationRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const recordedChunksRef = useRef([]);
    const recordingUrlRef = useRef(null);
    const [recording, setRecording] = useState(false);
    const [recordingUrl, setRecordingUrl] = useState(null);
    useEffect(
      () => () => {
        const rec = mediaRecorderRef.current;
        mediaRecorderRef.current = null;
        if (rec) {
          try {
            rec.ondataavailable = null;
            rec.onstop = null;
            if (rec.state !== "inactive") rec.stop();
          } catch {
          }
        }
        if (recordingUrlRef.current) {
          try {
            URL.revokeObjectURL(recordingUrlRef.current);
          } catch {
          }
          recordingUrlRef.current = null;
        }
      },
      []
    );
    const toggleReadyRecording = useCallback(() => {
      const dest = recorderDestinationRef.current;
      if (!dest) return;
      if (typeof MediaRecorder === "undefined") {
        setStatus("Recording is not supported in this browser");
        return;
      }
      if (!recording) {
        recordedChunksRef.current = [];
        const recorder = new MediaRecorder(dest.stream);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: "audio/webm" });
          const url = URL.createObjectURL(blob);
          recordingUrlRef.current = url;
          setRecordingUrl((prev) => {
            if (prev && prev !== url) URL.revokeObjectURL(prev);
            return url;
          });
          setStatus("Recording ready");
        };
        recorder.start();
        setRecording(true);
        setStatus("Recording");
        return;
      }
      mediaRecorderRef.current?.stop();
      setRecording(false);
    }, [recording, setStatus]);
    return {
      recorderDestinationRef,
      recording,
      recordingUrl,
      toggleReadyRecording
    };
  }

  // tools/variante/refactor/useXensonarRefactorKeyboardScope.ts
  var KEYBOARD_STEP_MAP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  var KEYBOARD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "q", "w", "e", "r", "t", "z", "u", "i", "o", "p"];
  var WINDOW_LEFT_KEYS = ["\xDF", "?"];
  var WINDOW_RIGHT_KEYS = ["\xFC", "plus"];
  function getTotalRows2(params) {
    return getRowCount(params.tuning) * (params.tuning === "bp" ? 3 : 4);
  }
  function useXensonarRefactorKeyboardScope({
    pressedKeysRef,
    astralCursorRef,
    cursorRef,
    paramsRef,
    setParams,
    setAstralActiveUi,
    setAstralXUi,
    setCursorStepUi,
    spawnRipple,
    spawnDirectedPulse,
    triggerWaveStart
  }) {
    useEffect(() => {
      const down = async (ev) => {
        const key = ev.key.toLowerCase();
        if (pressedKeysRef.current.has(key)) return;
        pressedKeysRef.current.add(key);
        const activateAstral = () => {
          if (!astralCursorRef.current.active) {
            astralCursorRef.current.x = cursorRef.current.x;
            astralCursorRef.current.step = stepFromY(cursorRef.current.y, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz);
          }
          astralCursorRef.current.active = true;
          setAstralActiveUi(true);
          setAstralXUi(astralCursorRef.current.x);
          setCursorStepUi(astralCursorRef.current.step);
        };
        if ([" ", "arrowleft", "arrowright", "arrowup", "arrowdown", "home", "end", "pageup", "pagedown"].includes(key)) {
          ev.preventDefault();
        }
        if (key === " ") {
          activateAstral();
          await spawnRipple(
            astralCursorRef.current.x,
            yFromStep(astralCursorRef.current.step, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz)
          );
          return;
        }
        if (key === "y") return void spawnDirectedPulse("left");
        if (key === "x") return void spawnDirectedPulse("right");
        if (key === "c") return void spawnDirectedPulse("up");
        if (key === "v") return void spawnDirectedPulse("down");
        if (key === "arrowleft") {
          activateAstral();
          const nextX = clamp(astralCursorRef.current.x - (paramsRef.current.gridSnap ? 28 : 18), 0, WIDTH);
          astralCursorRef.current.x = nextX;
          setAstralXUi(nextX);
          return;
        }
        if (key === "arrowright") {
          activateAstral();
          const nextX = clamp(astralCursorRef.current.x + (paramsRef.current.gridSnap ? 28 : 18), 0, WIDTH);
          astralCursorRef.current.x = nextX;
          setAstralXUi(nextX);
          return;
        }
        if (key === "arrowup") {
          activateAstral();
          const nextStep = clamp(astralCursorRef.current.step + 1, 0, getTotalRows2(paramsRef.current) - 1);
          astralCursorRef.current.step = nextStep;
          setCursorStepUi(nextStep);
          return;
        }
        if (key === "arrowdown") {
          activateAstral();
          const nextStep = clamp(astralCursorRef.current.step - 1, 0, getTotalRows2(paramsRef.current) - 1);
          astralCursorRef.current.step = nextStep;
          setCursorStepUi(nextStep);
          return;
        }
        if (WINDOW_LEFT_KEYS.includes(key)) {
          activateAstral();
          setParams((prev) => ({ ...prev, keyboardWindowStart: Math.max(0, prev.keyboardWindowStart - 1) }));
          return;
        }
        if (WINDOW_RIGHT_KEYS.includes(key)) {
          activateAstral();
          setParams((prev) => ({ ...prev, keyboardWindowStart: prev.keyboardWindowStart + 1 }));
          return;
        }
        const idx = KEYBOARD_KEYS.indexOf(key);
        if (idx >= 0) {
          activateAstral();
          const line = keyboardWindowFrequency(paramsRef.current, paramsRef.current.keyboardWindowStart, KEYBOARD_STEP_MAP[idx]);
          if (!line) return;
          astralCursorRef.current.step = stepFromY(line.y, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz);
          astralCursorRef.current.x = clamp((idx + 0.5) / KEYBOARD_KEYS.length * WIDTH, 0, WIDTH);
          setAstralXUi(astralCursorRef.current.x);
          setCursorStepUi(astralCursorRef.current.step);
          await triggerWaveStart(
            astralCursorRef.current.step,
            modeAllowsStep(paramsRef.current.mode, line.stepIndex, paramsRef.current.tuning) ? 0.4 : 0.2,
            astralCursorRef.current.x / WIDTH * 2 - 1
          );
          await spawnRipple(
            astralCursorRef.current.x,
            line.y,
            modeAllowsStep(paramsRef.current.mode, line.stepIndex, paramsRef.current.tuning) ? 0.8 : 0.45
          );
        }
      };
      const up = (ev) => {
        pressedKeysRef.current.delete(ev.key.toLowerCase());
      };
      const release = () => {
        pressedKeysRef.current.clear();
      };
      const hidden = () => {
        if (document.hidden) release();
      };
      window.addEventListener("keydown", down, { passive: false });
      window.addEventListener("keyup", up);
      window.addEventListener("blur", release);
      document.addEventListener("visibilitychange", hidden);
      return () => {
        window.removeEventListener("keydown", down);
        window.removeEventListener("keyup", up);
        window.removeEventListener("blur", release);
        document.removeEventListener("visibilitychange", hidden);
        release();
      };
    }, [astralCursorRef, cursorRef, paramsRef, pressedKeysRef, setAstralActiveUi, setAstralXUi, setCursorStepUi, setParams, spawnDirectedPulse, spawnRipple, triggerWaveStart]);
  }

  // tools/variante/refactor/xensonarRefactorSimulationFrame.ts
  function runXensonarRefactorSimulationFrame({
    dt,
    nowMs,
    paramsRef,
    astralCursorRef,
    cursorRef,
    ripplesRef,
    pulsesRef,
    trailsRef,
    startupSilenceUntilRef,
    agentsRef,
    sharedField,
    sharedFieldSnapshotRef,
    installationNodesRef,
    installationDragNodeIdRef,
    triggerInstallationNodeVoice,
    triggerVoice,
    updateTrails,
    audioRef,
    transportBeatRef,
    lastTransportBeatUiCommitRef,
    setTransportBeat
  }) {
    const p = paramsRef.current;
    const cursor = astralCursorRef.current.active ? { x: astralCursorRef.current.x, y: yFromStep(astralCursorRef.current.step, p.tuning, p.gridPerspective, p.tonicHz), active: true } : cursorRef.current;
    const ripples = ripplesRef.current;
    let rw = 0;
    const rDecay = 1 - dt * 0.5;
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      r.radius += r.speed * dt;
      r.energy *= rDecay;
      if (r.radius < r.maxRadius && r.energy > 0.03) ripples[rw++] = r;
    }
    ripples.length = rw;
    const pulses = pulsesRef.current;
    let pw = 0;
    const pDecay = 1 - dt * 0.34;
    const pMax = Math.max(WIDTH, HEIGHT) + 30;
    for (let i = 0; i < pulses.length; i++) {
      const pulse = pulses[i];
      const delta = pulse.speed * dt;
      pulse.pos += pulse.direction === "left" || pulse.direction === "up" ? -delta : delta;
      pulse.energy *= pDecay;
      if (pulse.energy > 0.04 && pulse.pos > -30 && pulse.pos < pMax) pulses[pw++] = pulse;
    }
    pulses.length = pw;
    const maxTrailAge = paramsRef.current.trailLength * 2;
    const ageStep = dt * 60;
    trailsRef.current.forEach((arr) => {
      let drop = 0;
      for (let i = 0; i < arr.length; i++) {
        arr[i].age += ageStep;
        if (drop === i && arr[i].age > maxTrailAge) drop++;
      }
      if (drop > 0) arr.splice(0, drop);
    });
    const allowAudioEvents = nowMs >= startupSilenceUntilRef.current;
    const agents = agentsRef.current;
    for (const a of agents) {
      const baseSpring = 0.028;
      const dxBase = a.baseX - a.x;
      const dyBase = a.baseY - a.y;
      a.vx += dxBase * baseSpring * dt * 60;
      a.vy += dyBase * baseSpring * dt * 60;
      const dxCursor = cursor.x - a.x;
      const dyCursor = cursor.y - a.y;
      const cursorDist = Math.hypot(dxCursor, dyCursor) + 1e-4;
      const cursorForce = p.cursorAttraction * (a.enabled ? 1 : 0.2) * Math.pow(1 - clamp(cursorDist / 360, 0, 1), 1.5);
      a.vx += dxCursor / cursorDist * cursorForce * dt * 60 * 34;
      a.vy += dyCursor / cursorDist * cursorForce * dt * 60 * 34;
      const tangentX = -dyCursor / cursorDist;
      const tangentY = dxCursor / cursorDist;
      const orbitStrength = p.drift * (a.enabled ? 1 : 0.35) * Math.pow(1 - clamp(cursorDist / 400, 0, 1), 1.25);
      a.vx += tangentX * orbitStrength * dt * 60 * 16;
      a.vy += tangentY * orbitStrength * dt * 60 * 16;
      for (const ripple of ripplesRef.current) {
        const dx = a.x - ripple.x;
        const dy = a.y - ripple.y;
        const dist = Math.hypot(dx, dy);
        const edge = Math.abs(dist - ripple.radius);
        if (edge < ripple.width) {
          const edgeHit = 1 - edge / ripple.width;
          const radialProgress = 1 - clamp(dist / Math.max(1, ripple.maxRadius), 0, 1);
          const shaped = falloffValue(ripple.falloff, radialProgress);
          const impulse = edgeHit * shaped * p.rippleStrength * ripple.energy * (a.enabled ? 1 : 0.25);
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);
          a.vx += nx * impulse * dt * 60 * 96;
          a.vy += ny * impulse * dt * 60 * 96;
          if (allowAudioEvents && a.enabled && nowMs - a.lastTrigger > 140) {
            a.lastTrigger = nowMs;
            a.energy = clamp(a.energy + edgeHit * 0.45, 0, 1.6);
            void triggerVoice(ripple.rootStep + a.step, clamp(0.3 + edgeHit * 0.8, 0.2, 1), a.x / WIDTH * 2 - 1);
          }
        }
      }
      for (const pulse of pulsesRef.current) {
        let edge = Infinity;
        let nx = 0;
        let ny = 0;
        let hit = 0;
        if (paramsRef.current.pulseMode === "sector") {
          const originX = astralCursorRef.current.active ? astralCursorRef.current.x : cursorRef.current.x;
          const originY = astralCursorRef.current.active ? yFromStep(astralCursorRef.current.step, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz) : cursorRef.current.y;
          const dx = a.x - originX;
          const dy = a.y - originY;
          const dist = Math.hypot(dx, dy);
          const angle = Math.atan2(dy, dx);
          const target = pulse.direction === "left" ? Math.PI : pulse.direction === "right" ? 0 : pulse.direction === "up" ? -Math.PI / 2 : Math.PI / 2;
          const diff = Math.abs(Math.atan2(Math.sin(angle - target), Math.cos(angle - target)));
          edge = Math.abs(dist - pulse.pos);
          if (diff < Math.PI / 4 && edge < 22) {
            hit = (1 - edge / 22) * (1 - diff / (Math.PI / 4));
            nx = dx / (dist || 1);
            ny = dy / (dist || 1);
          }
        } else {
          if (pulse.direction === "left" || pulse.direction === "right") {
            edge = Math.abs(a.x - pulse.pos);
            nx = pulse.direction === "left" ? -1 : 1;
          } else {
            edge = Math.abs(a.y - pulse.pos);
            ny = pulse.direction === "up" ? -1 : 1;
          }
          if (edge < 18) hit = 1 - edge / 18;
        }
        if (hit > 0) {
          a.vx += nx * hit * pulse.energy * 18;
          a.vy += ny * hit * pulse.energy * 18;
          if (allowAudioEvents && a.enabled && nowMs - a.lastTrigger > 120) {
            a.lastTrigger = nowMs;
            a.energy = clamp(a.energy + 0.25 + hit * 0.4, 0, 1.8);
            const rootOffset = astralCursorRef.current.active ? astralCursorRef.current.step : stepFromY(cursorRef.current.y, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz);
            void triggerVoice(rootOffset + a.step, clamp(0.4 + hit * 0.7, 0.2, 1), a.x / WIDTH * 2 - 1);
          }
        }
      }
      if (!a.enabled) {
        a.vx *= lerp(0.92, 0.8, p.modeMaskStrength);
        a.vy *= lerp(0.92, 0.8, p.modeMaskStrength);
      }
      a.vx += Math.sin(a.phase + nowMs * 1e-3) * p.drift * 0.05;
      a.vy += Math.cos(a.phase * 1.3 + nowMs * 12e-4) * p.drift * 0.05;
      a.vx *= 0.968;
      a.vy *= 0.968;
      a.x += a.vx * dt * 60;
      a.y += a.vy * dt * 60;
      if (a.x < 26 || a.x > WIDTH - 26) a.vx *= -0.82;
      if (a.y < 26 || a.y > HEIGHT - 26) a.vy *= -0.82;
      a.x = clamp(a.x, 26, WIDTH - 26);
      a.y = clamp(a.y, 26, HEIGHT - 26);
      a.phase += dt * (0.8 + a.energy * 0.3);
      a.energy = lerp(a.energy, a.enabled ? 0.42 : 0.14, dt * 1.8);
      a.hue = pitchColor(a.cents);
      updateTrails(a);
    }
    if (sharedField?.active) {
      const externalBall = sharedFieldSnapshotRef.current.ball;
      for (const node of installationNodesRef.current.values()) {
        if (installationDragNodeIdRef.current === node.id) {
          node.x = node.homeX;
          node.y = node.homeY;
          node.vx = 0;
          node.vy = 0;
          continue;
        }
        node.vx += (node.homeX - node.x) * 0.032 * dt * 60;
        node.vy += (node.homeY - node.y) * 0.032 * dt * 60;
        if (node.muted) {
          node.vx *= 0.92;
          node.vy *= 0.92;
        }
        if (sharedField.attractCursor) {
          const dx = cursor.x - node.x;
          const dy = cursor.y - node.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const force = Math.pow(1 - clamp(dist / 360, 0, 1), 1.35) * 0.09;
          node.vx += dx / dist * force * dt * 60 * 28;
          node.vy += dy / dist * force * dt * 60 * 28;
        }
        if (sharedField.attractOscillatorBall && externalBall) {
          const dx = externalBall.position.x - node.x;
          const dy = externalBall.position.y - node.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const force = Math.pow(1 - clamp(dist / 320, 0, 1), 1.4) * 0.11;
          node.vx += dx / dist * force * dt * 60 * 30;
          node.vy += dy / dist * force * dt * 60 * 30;
        }
        if (!node.muted && sharedField.residentBallCouplingEnabled && externalBall) {
          const dx = externalBall.position.x - node.x;
          const dy = externalBall.position.y - node.y;
          const dist = Math.hypot(dx, dy);
          const proximity = clamp(1 - dist / 88, 0, 1);
          if (proximity > 0.04) {
            node.energy = clamp(Math.max(node.energy, 0.14 + proximity * 0.8), 0, 1.8);
          }
        }
        if (!node.muted && sharedField.residentWaveExcitationEnabled) {
          for (const ripple of ripplesRef.current) {
            const dx = node.x - ripple.x;
            const dy = node.y - ripple.y;
            const dist = Math.hypot(dx, dy);
            const edge = Math.abs(dist - ripple.radius);
            const width = ripple.width * 1.15;
            if (edge < width) {
              const edgeHit = 1 - edge / width;
              const radialProgress = 1 - clamp(dist / Math.max(1, ripple.maxRadius), 0, 1);
              const shaped = falloffValue(ripple.falloff, radialProgress);
              const impulse = edgeHit * shaped * p.rippleStrength * ripple.energy * 0.72;
              const nx = dx / (dist || 1);
              const ny = dy / (dist || 1);
              node.vx += nx * impulse * dt * 60 * 82;
              node.vy += ny * impulse * dt * 60 * 82;
              if (allowAudioEvents && nowMs - node.lastTrigger > 150) {
                node.lastTrigger = nowMs;
                node.energy = clamp(node.energy + edgeHit * 0.45, 0, 1.8);
                void triggerInstallationNodeVoice(node.ratio, clamp(0.3 + edgeHit * 0.6, 0.2, 1), node.x / WIDTH * 2 - 1);
              }
            }
          }
          for (const pulse of pulsesRef.current) {
            let edge = Infinity;
            let nx = 0;
            let ny = 0;
            let hit = 0;
            if (paramsRef.current.pulseMode === "sector") {
              const originX = astralCursorRef.current.active ? astralCursorRef.current.x : cursorRef.current.x;
              const originY = astralCursorRef.current.active ? yFromStep(astralCursorRef.current.step, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz) : cursorRef.current.y;
              const dx = node.x - originX;
              const dy = node.y - originY;
              const dist = Math.hypot(dx, dy);
              const angle = Math.atan2(dy, dx);
              const target = pulse.direction === "left" ? Math.PI : pulse.direction === "right" ? 0 : pulse.direction === "up" ? -Math.PI / 2 : Math.PI / 2;
              const diff = Math.abs(Math.atan2(Math.sin(angle - target), Math.cos(angle - target)));
              edge = Math.abs(dist - pulse.pos);
              if (diff < Math.PI / 4 && edge < 24) {
                hit = (1 - edge / 24) * (1 - diff / (Math.PI / 4));
                nx = dx / (dist || 1);
                ny = dy / (dist || 1);
              }
            } else {
              if (pulse.direction === "left" || pulse.direction === "right") {
                edge = Math.abs(node.x - pulse.pos);
                nx = pulse.direction === "left" ? -1 : 1;
              } else {
                edge = Math.abs(node.y - pulse.pos);
                ny = pulse.direction === "up" ? -1 : 1;
              }
              if (edge < 18) hit = 1 - edge / 18;
            }
            if (hit > 0) {
              node.vx += nx * hit * pulse.energy * 17;
              node.vy += ny * hit * pulse.energy * 17;
              if (allowAudioEvents && nowMs - node.lastTrigger > 130) {
                node.lastTrigger = nowMs;
                node.energy = clamp(node.energy + 0.2 + hit * 0.45, 0, 1.8);
                void triggerInstallationNodeVoice(node.ratio, clamp(0.35 + hit * 0.55, 0.2, 1), node.x / WIDTH * 2 - 1);
              }
            }
          }
        }
        node.vx *= 0.964;
        node.vy *= 0.964;
        node.x += node.vx * dt * 60;
        node.y += node.vy * dt * 60;
        node.x = clamp(node.x, 18, WIDTH - 18);
        node.y = clamp(node.y, 18, HEIGHT - 18);
        node.energy = lerp(node.energy, node.muted ? 0.04 : 0.16, dt * 2.2);
      }
    }
    const beat = audioRef.current ? audioRef.current.currentTime * paramsRef.current.quantizeBpm / 60 : 0;
    transportBeatRef.current = beat;
    if (nowMs - lastTransportBeatUiCommitRef.current >= 160) {
      lastTransportBeatUiCommitRef.current = nowMs;
      setTransportBeat(beat);
    }
  }

  // tools/variante/refactor/useXensonarRefactorFrameRuntime.ts
  function useXensonarRefactorFrameRuntime({
    powered,
    syncSharedField,
    stepSimulation,
    draw
  }) {
    const animationRef = useRef(null);
    useEffect(() => {
      let last = performance.now();
      const loop = (now) => {
        if (typeof document !== "undefined" && document.hidden) {
          last = now;
          animationRef.current = requestAnimationFrame(loop);
          return;
        }
        const dt = Math.min(0.033, (now - last) / 1e3);
        last = now;
        syncSharedField();
        if (powered) stepSimulation(dt, now);
        draw();
        animationRef.current = requestAnimationFrame(loop);
      };
      animationRef.current = requestAnimationFrame(loop);
      return () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
      };
    }, [draw, powered, stepSimulation, syncSharedField]);
  }

  // tools/variante/refactor/audioRuntime.ts
  var MIN_AUDIO_GAIN = 1e-4;
  var clamp2 = (value, min, max) => Math.min(max, Math.max(min, value));
  function applyRefucktorMixParams(now, master, echo, params) {
    if (master) {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(clamp2(params.masterVolume, MIN_AUDIO_GAIN, 1.25), now, 0.035);
    }
    if (!echo) return;
    echo.feedback.gain.cancelScheduledValues(now);
    echo.feedback.gain.setTargetAtTime(params.echoOn ? clamp2(params.echoFeedback, 0, 0.92) : 0, now, 0.045);
    echo.wet.gain.cancelScheduledValues(now);
    echo.wet.gain.setTargetAtTime(params.echoOn ? clamp2(params.echoMix, 0, 0.85) : 0, now, 0.045);
    echo.dry.gain.cancelScheduledValues(now);
    echo.dry.gain.setTargetAtTime(1, now, 0.045);
  }
  function openRefucktorPowerGate(powerGate, now, duration = 0.18) {
    if (!powerGate) return;
    powerGate.gain.cancelScheduledValues(now);
    powerGate.gain.setValueAtTime(MIN_AUDIO_GAIN, now);
    powerGate.gain.exponentialRampToValueAtTime(1, now + Math.max(0.03, duration));
  }
  function closeRefucktorPowerGate(powerGate, now, duration = 0.11) {
    if (!powerGate) return;
    powerGate.gain.cancelScheduledValues(now);
    powerGate.gain.setValueAtTime(Math.max(powerGate.gain.value, MIN_AUDIO_GAIN), now);
    powerGate.gain.exponentialRampToValueAtTime(MIN_AUDIO_GAIN, now + Math.max(0.03, duration));
  }

  // tools/variante/shim/globalRecordingCaptureBridge.ts
  async function resolveXensonarSharedAudioOutput() {
    const bridge = __xenMultitrackBridge.current;
    if (!bridge) return null;
    const ctx = await bridge.ensureAudioReady();
    const output = bridge.getMasterInput(ctx);
    return output ? { ctx, output, label: "xensonar-live-master" } : null;
  }

  // tools/variante/refactor/voiceRuntime.ts
  function createEcho(ctx) {
    const input = ctx.createGain();
    const output = ctx.createGain();
    const wet = ctx.createGain();
    const dry = ctx.createGain();
    const feedback = ctx.createGain();
    const delayA = ctx.createDelay(1.5);
    const delayB = ctx.createDelay(1.5);
    delayA.delayTime.value = 0.27;
    delayB.delayTime.value = 0.41;
    feedback.gain.value = 0.28;
    wet.gain.value = 0.22;
    dry.gain.value = 1;
    input.connect(dry);
    input.connect(delayA);
    delayA.connect(delayB);
    delayB.connect(feedback);
    feedback.connect(delayA);
    delayB.connect(wet);
    dry.connect(output);
    wet.connect(output);
    return { input, output, wet, dry, feedback };
  }
  function createMediaRecorderNode(ctx, mix) {
    const dest = ctx.createMediaStreamDestination();
    mix.connect(dest);
    return dest;
  }
  function createEnvelope(gain, now, attack, decay, sustain, peak) {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(Math.max(1e-4, sustain), now + attack + decay);
  }
  function scheduleWaveStartVoice(ctx, destination, frequency, velocity, pan, when) {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner();
    oscA.type = "triangle";
    oscB.type = "sine";
    oscA.frequency.setValueAtTime(frequency, when);
    oscB.frequency.setValueAtTime(frequency * 1.5, when);
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(Math.max(180, frequency * 2.2), when);
    filter.Q.value = 0.8;
    panner.pan.value = clamp(pan, -1, 1);
    oscA.connect(gain);
    oscB.connect(gain);
    gain.connect(filter);
    filter.connect(panner);
    panner.connect(destination);
    createEnvelope(gain, when, 4e-3, 0.12, 1e-4, 0.08 + velocity * 0.12);
    gain.gain.exponentialRampToValueAtTime(1e-4, when + 0.4);
    oscA.start(when);
    oscB.start(when);
    oscA.stop(when + 0.45);
    oscB.stop(when + 0.45);
  }
  function scheduleParticleVoice(ctx, destination, frequency, velocity, preset, pan, when) {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const gain = ctx.createGain();
    const dry = ctx.createGain();
    const panner = ctx.createStereoPanner();
    let attack = 2e-3;
    let decay = 0.28;
    let sustain = 1e-4;
    let peak = 0.12 + velocity * 0.18;
    let duration = 0.9;
    switch (preset) {
      case "glass_ping":
        oscA.type = "sine";
        oscB.type = "triangle";
        oscB.frequency.value = frequency * 2.01;
        peak *= 0.9;
        decay = 0.22;
        duration = 0.95;
        break;
      case "soft_pluck":
        oscA.type = "triangle";
        oscB.type = "sawtooth";
        oscB.frequency.value = frequency * 1.002;
        decay = 0.16;
        duration = 0.55;
        break;
      case "fm_bell": {
        oscA.type = "sine";
        oscB.type = "sine";
        const modGain = ctx.createGain();
        modGain.gain.value = frequency * 0.85;
        oscB.connect(modGain);
        modGain.connect(oscA.frequency);
        decay = 0.45;
        duration = 1.2;
        peak *= 0.95;
        break;
      }
      case "marimba":
        oscA.type = "triangle";
        oscB.type = "square";
        oscB.frequency.value = frequency * 4;
        decay = 0.19;
        duration = 0.6;
        peak *= 0.78;
        break;
      case "crystal_bowl":
        oscA.type = "sine";
        oscB.type = "sine";
        oscB.frequency.value = frequency * 1.5;
        attack = 0.01;
        decay = 0.65;
        duration = 1.6;
        peak *= 0.72;
        break;
      case "woodblock":
        oscA.type = "square";
        oscB.type = "triangle";
        oscB.frequency.value = frequency * 2.8;
        decay = 0.08;
        duration = 0.35;
        peak *= 0.62;
        break;
    }
    oscA.frequency.setValueAtTime(frequency, when);
    if (oscB.frequency.value === 0) oscB.frequency.setValueAtTime(frequency * 1.01, when);
    panner.pan.value = clamp(pan, -1, 1);
    dry.gain.value = 1;
    oscA.connect(gain);
    oscB.connect(gain);
    gain.connect(dry);
    dry.connect(panner);
    panner.connect(destination);
    createEnvelope(gain, when, attack, decay, sustain, peak);
    gain.gain.exponentialRampToValueAtTime(1e-4, when + duration);
    oscA.start(when);
    oscB.start(when);
    oscA.stop(when + duration + 0.05);
    oscB.stop(when + duration + 0.05);
    return { gain, panner, dry };
  }
  function createDroneVoice(ctx, destination, frequency, preset) {
    const root = ctx.createOscillator();
    const upper = ctx.createOscillator();
    const gain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.7;
    root.frequency.value = frequency;
    upper.frequency.value = frequency * 1.5;
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 14;
    lfo.connect(lfoGain);
    lfoGain.connect(root.detune);
    lfoGain.connect(upper.detune);
    switch (preset) {
      case "warm_pad":
        root.type = "triangle";
        upper.type = "sine";
        gain.gain.value = 0.08;
        break;
      case "reed_drone":
        root.type = "sawtooth";
        upper.type = "triangle";
        gain.gain.value = 0.055;
        filter.frequency.value = 1400;
        break;
      case "pulse_matrix":
        root.type = "square";
        upper.type = "square";
        gain.gain.value = 0.03;
        lfo.frequency.value = 1.4;
        lfoGain.gain.value = 22;
        break;
      case "dark_sub":
        root.type = "sine";
        upper.type = "triangle";
        gain.gain.value = 0.11;
        filter.frequency.value = 700;
        break;
      case "ethereal_halo":
        root.type = "sine";
        upper.type = "sine";
        gain.gain.value = 0.06;
        filter.frequency.value = 2200;
        break;
    }
    const targetGain = Math.max(gain.gain.value, 1e-4);
    gain.gain.value = 1e-4;
    root.connect(filter);
    upper.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    const startAt = ctx.currentTime + 0.01;
    gain.gain.cancelScheduledValues(startAt);
    gain.gain.setValueAtTime(1e-4, startAt);
    gain.gain.exponentialRampToValueAtTime(targetGain, startAt + 0.28);
    root.start(startAt);
    upper.start(startAt);
    lfo.start(startAt);
    return {
      gain,
      stop: () => {
        const t = ctx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 1e-4), t);
        gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.45);
        root.stop(t + 0.7);
        upper.stop(t + 0.7);
        lfo.stop(t + 0.7);
      }
    };
  }

  // tools/variante/refactor/useXensonarRefactorAudioRuntime.ts
  function audioSafeNow(ctx) {
    return ctx ? ctx.currentTime : 0;
  }
  function useXensonarRefactorAudioRuntime({
    params,
    paramsRef,
    powered,
    poweredRef,
    sharedField,
    cursorRef,
    astralCursorRef,
    recorderDestinationRef,
    setStatus,
    setLastEvent
  }) {
    const audioRef = useRef(null);
    const ownsAudioContextRef = useRef(false);
    const masterRef = useRef(null);
    const powerGateRef = useRef(null);
    const outputRef = useRef(null);
    const compressorRef = useRef(null);
    const echoRef = useRef(null);
    const droneRef = useRef(null);
    const droneSignatureRef = useRef(null);
    const ensureAudio = useCallback(async () => {
      let ctx = audioRef.current;
      let sharedOutput = null;
      if (!ctx) {
        const shared = await resolveXensonarSharedAudioOutput();
        if (shared) {
          ctx = shared.ctx;
          sharedOutput = shared.output;
          ownsAudioContextRef.current = false;
        } else {
          ctx = new AudioContext();
          ownsAudioContextRef.current = true;
        }
        audioRef.current = ctx;
        const master = ctx.createGain();
        master.gain.value = paramsRef.current.masterVolume;
        masterRef.current = master;
        const powerGate = ctx.createGain();
        powerGate.gain.value = 1e-4;
        powerGateRef.current = powerGate;
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -22;
        compressor.knee.value = 18;
        compressor.ratio.value = 4;
        compressor.attack.value = 3e-3;
        compressor.release.value = 0.18;
        compressorRef.current = compressor;
        const output = ctx.createGain();
        output.gain.value = 0.92;
        outputRef.current = output;
        master.connect(powerGate);
        powerGate.connect(compressor);
        compressor.connect(output);
        output.connect(sharedOutput ?? (globalThis.__XenAudioSafety?.getSafeDestination?.(ctx) || ctx.destination));
        const echo = createEcho(ctx);
        echo.output.connect(master);
        echoRef.current = echo;
        const recorderDest = createMediaRecorderNode(ctx, master);
        recorderDestinationRef.current = recorderDest;
        applyRefucktorMixParams(ctx.currentTime, master, echo, paramsRef.current);
        setStatus("Audio initialised");
      }
      if (ctx.state !== "running") {
        await ctx.resume();
      }
      return ctx;
    }, []);
    useEffect(() => {
      const ctx = audioRef.current;
      if (!ctx) return;
      applyRefucktorMixParams(ctx.currentTime, masterRef.current, echoRef.current, params);
    }, [params.masterVolume, params.echoOn, params.echoFeedback, params.echoMix]);
    const triggerVoice = useCallback(
      async (step, velocity = 0.7, panHint = 0, forceTime) => {
        const ctx = await ensureAudio();
        const dest = echoRef.current?.input ?? masterRef.current;
        if (!dest) return;
        const when = forceTime ?? quantizedTime(audioSafeNow(ctx), paramsRef.current);
        const frequency = frequencyForStep(step, paramsRef.current);
        if (sharedField?.active && sharedField.particleSoundsMuted) return;
        scheduleParticleVoice(ctx, dest, frequency, velocity, paramsRef.current.particlePreset, panHint, when);
        setLastEvent(`Particle ${step} \u2022 ${formatFreq(frequency)}`);
      },
      [ensureAudio, sharedField]
    );
    const triggerWaveStart = useCallback(
      async (step, velocity = 0.45, panHint = 0, forceTime) => {
        const ctx = await ensureAudio();
        const dest = echoRef.current?.input ?? masterRef.current;
        if (!dest) return;
        const when = forceTime ?? quantizedTime(audioSafeNow(ctx), paramsRef.current);
        const frequency = frequencyForStep(step - getRowCount(paramsRef.current.tuning), paramsRef.current);
        scheduleWaveStartVoice(ctx, dest, Math.max(40, frequency), velocity, panHint, when);
        setLastEvent(`Wave start ${step} \u2022 ${formatFreq(Math.max(40, frequency))}`);
      },
      [ensureAudio]
    );
    const triggerInstallationNodeVoice = useCallback(
      async (ratio, velocity = 0.55, panHint = 0, forceTime) => {
        const ctx = await ensureAudio();
        const dest = echoRef.current?.input ?? masterRef.current;
        if (!dest) return;
        const when = forceTime ?? quantizedTime(audioSafeNow(ctx), paramsRef.current);
        const cursorY = astralCursorRef.current.active ? yFromStep(astralCursorRef.current.step, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz) : cursorRef.current.y;
        const baseStep = stepFromY(cursorY, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz);
        const baseFrequency = frequencyForStep(baseStep, paramsRef.current);
        scheduleParticleVoice(ctx, dest, Math.max(40, baseFrequency * Math.max(0.125, ratio)), velocity, paramsRef.current.particlePreset, panHint, when);
        setLastEvent(`Resident ${ratio.toFixed(3)}x \u2022 ${formatFreq(Math.max(40, baseFrequency * Math.max(0.125, ratio)))}`);
      },
      [ensureAudio]
    );
    const stopDrone = useCallback(() => {
      if (droneRef.current) {
        droneRef.current.stop();
        droneRef.current = null;
      }
      droneSignatureRef.current = null;
    }, []);
    const startDrone = useCallback(async () => {
      if (!poweredRef.current || !paramsRef.current.droneOn) {
        stopDrone();
        return;
      }
      const ctx = await ensureAudio();
      const dest = echoRef.current?.input ?? masterRef.current;
      if (!dest) return;
      const baseFreq = frequencyForStep(0, paramsRef.current) * 0.5;
      const nextSignature = `${paramsRef.current.dronePreset}:${baseFreq.toFixed(4)}`;
      if (droneRef.current && droneSignatureRef.current === nextSignature) return;
      stopDrone();
      droneRef.current = createDroneVoice(ctx, dest, baseFreq, paramsRef.current.dronePreset);
      droneSignatureRef.current = nextSignature;
    }, [ensureAudio, stopDrone]);
    useEffect(() => {
      if (!powered) {
        stopDrone();
        return;
      }
      void startDrone();
    }, [params.droneOn, params.dronePreset, params.tuning, params.tonicHz, powered, startDrone, stopDrone]);
    const openPowerGate = useCallback((currentTime) => {
      openRefucktorPowerGate(powerGateRef.current, currentTime, 0.18);
    }, []);
    const closePowerGate = useCallback((currentTime) => {
      closeRefucktorPowerGate(powerGateRef.current, currentTime, 0.11);
    }, []);
    const disposeAudioRuntime = useCallback(() => {
      stopDrone();
      if (audioRef.current && ownsAudioContextRef.current) {
        void audioRef.current.close();
      }
    }, [stopDrone]);
    return {
      audioRef,
      ensureAudio,
      triggerVoice,
      triggerWaveStart,
      triggerInstallationNodeVoice,
      openPowerGate,
      closePowerGate,
      stopDrone,
      disposeAudioRuntime
    };
  }
  function useXensonarRefactorAudioRuntimeCleanup({
    recordingUrl,
    disposeAudioRuntime
  }) {
    useEffect(() => {
      return () => {
        if (recordingUrl) URL.revokeObjectURL(recordingUrl);
        disposeAudioRuntime();
      };
    }, [disposeAudioRuntime, recordingUrl]);
  }

  // tools/variante/refactor/XensonarRefactorRoom.tsx
  var TWO_PI3 = Math.PI * 2;
  function XensonarRefactorRoom({ embedded = false, title = XENSONAR_VARIANTE_LABEL, sharedField = null }) {
    const canvasRef = useRef(null);
    const gridDragStepRef = useRef(null);
    const gridDragStartYRef = useRef(null);
    const gridDragBaseOffsetRef = useRef(0);
    const gridDragMovedRef = useRef(false);
    const agentsRef = useRef([]);
    const ripplesRef = useRef([]);
    const pulsesRef = useRef([]);
    const cursorRef = useRef({ x: CENTER_X, y: CENTER_Y, active: false });
    const astralCursorRef = useRef({ active: false, step: stepFromY(CENTER_Y, DEFAULT_PARAMS.tuning, DEFAULT_PARAMS.gridPerspective, DEFAULT_PARAMS.tonicHz), x: CENTER_X });
    const {
      sharedFieldSnapshotRef,
      installationNodesRef,
      installationDragNodeIdRef,
      syncSharedField,
      endSharedFieldDrag
    } = useXensonarSharedFieldRuntime(sharedField);
    const trailsRef = useRef(/* @__PURE__ */ new Map());
    const seqRef = useRef(0);
    const pressedKeysRef = useRef(/* @__PURE__ */ new Set());
    const [params, setParams] = useState(DEFAULT_PARAMS);
    const paramsRef = useRef(params);
    const [powered, setPowered] = useState(false);
    const poweredRef = useRef(false);
    const startupSilenceUntilRef = useRef(0);
    const [showLabels, setShowLabels] = useState(true);
    const [status, setStatus] = useState("Offline");
    const {
      recorderDestinationRef,
      recording,
      recordingUrl,
      toggleReadyRecording
    } = useXensonarRecordingRuntime({ setStatus });
    const [lastEvent, setLastEvent] = useState("-");
    const [transportBeat, setTransportBeat] = useState(0);
    const transportBeatRef = useRef(0);
    const lastTransportBeatUiCommitRef = useRef(0);
    const [cursorStepUi, setCursorStepUi] = useState(0);
    const [rootStepUi, setRootStepUi] = useState(0);
    const [astralActiveUi, setAstralActiveUi] = useState(false);
    const [astralXUi, setAstralXUi] = useState(CENTER_X);
    useEffect(() => {
      paramsRef.current = params;
    }, [params]);
    useEffect(() => {
      poweredRef.current = powered;
    }, [powered]);
    const rebuildAgents = useCallback(() => {
      const next = buildAgents(paramsRef.current);
      agentsRef.current = next;
      trailsRef.current = new Map(next.map((a) => [a.id, []]));
    }, []);
    useEffect(() => {
      rebuildAgents();
    }, [params.tuning, params.mode, params.density, rebuildAgents]);
    const {
      audioRef,
      ensureAudio,
      triggerVoice,
      triggerWaveStart,
      triggerInstallationNodeVoice,
      openPowerGate,
      closePowerGate,
      stopDrone,
      disposeAudioRuntime
    } = useXensonarRefactorAudioRuntime({
      params,
      paramsRef,
      powered,
      poweredRef,
      sharedField,
      cursorRef,
      astralCursorRef,
      recorderDestinationRef,
      setStatus,
      setLastEvent
    });
    const resetRoomAudioState = useCallback(() => {
      ripplesRef.current = [];
      pulsesRef.current = [];
      trailsRef.current.clear();
      for (const agent of agentsRef.current) {
        agent.lastTrigger = 0;
        agent.energy = lerp(agent.energy, agent.enabled ? 0.24 : 0.08, 1);
      }
      for (const node of installationNodesRef.current.values()) {
        node.lastTrigger = 0;
        node.energy = node.muted ? 0.04 : 0.12;
      }
    }, []);
    const spawnRipple = useCallback(async (x, y, energy = 1) => {
      if (!poweredRef.current) return;
      await ensureAudio();
      const px = x ?? (astralCursorRef.current.active ? astralCursorRef.current.x : cursorRef.current.x);
      const py = y ?? (astralCursorRef.current.active ? yFromStep(astralCursorRef.current.step, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz) : cursorRef.current.y);
      const rootStep = stepFromY(py, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz);
      const ripple = {
        id: seqRef.current++,
        x: px,
        y: py,
        radius: 6,
        maxRadius: paramsRef.current.rippleRadius,
        speed: paramsRef.current.rippleSpeed,
        width: paramsRef.current.rippleWidth,
        energy,
        falloff: paramsRef.current.rippleFalloff,
        rootStep
      };
      ripplesRef.current.push(ripple);
      setRootStepUi(rootStep);
      await triggerWaveStart(rootStep, clamp(energy, 0.2, 1), px / WIDTH * 2 - 1);
      setLastEvent(`Ripple root ${rootStep} @ ${Math.round(ripple.x)},${Math.round(ripple.y)}`);
    }, [ensureAudio, triggerWaveStart]);
    const spawnDirectedPulse = useCallback(async (direction) => {
      if (!poweredRef.current) return;
      await ensureAudio();
      pulsesRef.current.push({
        id: seqRef.current++,
        direction,
        pos: direction === "left" ? WIDTH : direction === "right" ? 0 : direction === "up" ? HEIGHT : 0,
        speed: 420,
        energy: 1
      });
      setLastEvent(`Pulse ${direction}`);
    }, [ensureAudio]);
    const togglePower = useCallback(async () => {
      const ctx = await ensureAudio();
      if (!ctx) return;
      if (!poweredRef.current) {
        resetRoomAudioState();
        startupSilenceUntilRef.current = performance.now() + 340;
        openPowerGate(ctx.currentTime);
        poweredRef.current = true;
        setPowered(true);
        setStatus("Nexus active");
        return;
      }
      poweredRef.current = false;
      startupSilenceUntilRef.current = 0;
      closePowerGate(ctx.currentTime);
      setPowered(false);
      setStatus("Offline");
      resetRoomAudioState();
      stopDrone();
    }, [closePowerGate, ensureAudio, openPowerGate, resetRoomAudioState, stopDrone]);
    const pointerMove = useCallback((clientX, clientY) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { x, y } = normalizePointer(canvas, clientX, clientY);
      const paramsNow = paramsRef.current;
      const snappedY = paramsNow.gridSnap ? snapYToGrid(y, paramsNow) : y;
      cursorRef.current = { x, y: snappedY, active: true };
      astralCursorRef.current.active = false;
      astralCursorRef.current.step = stepFromY(snappedY, paramsNow.tuning, paramsNow.gridPerspective, paramsNow.tonicHz);
      astralCursorRef.current.x = x;
      setAstralActiveUi(false);
      setAstralXUi(x);
      setCursorStepUi(astralCursorRef.current.step);
    }, []);
    const handleCanvasPointerDown = useCallback(async (ev) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { x, y } = normalizePointer(canvas, ev.clientX, ev.clientY);
      const paramsNow = paramsRef.current;
      const lines = buildGridLines(paramsNow);
      if (sharedField?.active && sharedField.interactive) {
        let hitNode = null;
        let bestDistance = Number.POSITIVE_INFINITY;
        for (const node of installationNodesRef.current.values()) {
          const dist = Math.hypot(node.x - x, node.y - y);
          const radius = Math.max(14, 18 + node.energy * 12);
          if (dist <= radius && dist < bestDistance) {
            hitNode = node;
            bestDistance = dist;
          }
        }
        if (hitNode) {
          ev.preventDefault();
          installationDragNodeIdRef.current = hitNode.id;
          sharedField.onNodeDragStart?.(hitNode.id, ev.clientX, ev.clientY, canvas.getBoundingClientRect());
          return;
        }
      }
      if (paramsNow.showGridTriangles && x < 28) {
        const nearest = nearestGridLine(lines, y);
        if (nearest && Math.abs(nearest.y - y) < 12) {
          gridDragStepRef.current = nearest.stepIndex;
          gridDragStartYRef.current = y;
          gridDragBaseOffsetRef.current = paramsNow.manualStepOffsets[nearest.stepIndex] ?? 0;
          gridDragMovedRef.current = false;
          return;
        }
      }
      pointerMove(ev.clientX, ev.clientY);
      if (!poweredRef.current) return;
      await spawnRipple(cursorRef.current.x, cursorRef.current.y);
    }, [pointerMove, sharedField, spawnRipple]);
    const updateTrails = useCallback((agent) => {
      if (!paramsRef.current.trailOn) return;
      const map = trailsRef.current;
      const arr = map.get(agent.id) ?? [];
      arr.push({ x: agent.x, y: agent.y, age: 0 });
      while (arr.length > paramsRef.current.trailLength) arr.shift();
      map.set(agent.id, arr);
    }, []);
    const stepSimulation = useCallback((dt, nowMs) => {
      runXensonarRefactorSimulationFrame({
        dt,
        nowMs,
        paramsRef,
        astralCursorRef,
        cursorRef,
        ripplesRef,
        pulsesRef,
        trailsRef,
        startupSilenceUntilRef,
        agentsRef,
        sharedField,
        sharedFieldSnapshotRef,
        installationNodesRef,
        installationDragNodeIdRef,
        triggerInstallationNodeVoice,
        triggerVoice,
        updateTrails,
        audioRef,
        transportBeatRef,
        lastTransportBeatUiCommitRef,
        setTransportBeat
      });
    }, [sharedField, triggerInstallationNodeVoice, triggerVoice, updateTrails]);
    const draw = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      drawGrid(ctx);
      if (paramsRef.current.trailOn) drawTrails(ctx, trailsRef.current);
      drawRipples(ctx, ripplesRef.current);
      drawPulses(ctx, pulsesRef.current);
      const activeCursor = astralCursorRef.current.active ? { x: astralCursorRef.current.x, y: yFromStep(astralCursorRef.current.step, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz), active: true } : cursorRef.current;
      drawAgents(ctx, agentsRef.current, showLabels, activeCursor, paramsRef.current);
      if (sharedField?.active) drawInstallationField(ctx, Array.from(installationNodesRef.current.values()), sharedFieldSnapshotRef.current.ball);
      drawAgentCoreOverlay(ctx, agentsRef.current, activeCursor, paramsRef.current);
      ctx.save();
      const rootY = yFromStep(rootStepUi, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz);
      const spiritY = yFromStep(cursorStepUi, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz);
      const overlayGrid = buildGridLines(paramsRef.current);
      if (paramsRef.current.showGridTriangles) {
        overlayGrid.forEach((line) => {
          ctx.beginPath();
          ctx.moveTo(15, line.y);
          ctx.lineTo(0, line.y - 5);
          ctx.lineTo(0, line.y + 5);
          ctx.closePath();
          if (line.muted) ctx.fillStyle = "rgba(255,100,100,0.34)";
          else if (Math.abs(line.y - spiritY) <= 1.4) ctx.fillStyle = "rgba(78,164,98,0.92)";
          else ctx.fillStyle = "rgba(150,200,255,0.58)";
          ctx.fill();
          if (Math.abs(line.offset) > 0.01) {
            ctx.fillStyle = "rgba(255,230,180,0.72)";
            ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, monospace";
            ctx.fillText(line.offset > 0 ? `+${line.offset.toFixed(1)}` : line.offset.toFixed(1), 20, line.y - 5);
          }
        });
      }
      ctx.strokeStyle = "rgba(255,210,120,0.28)";
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(0, rootY);
      ctx.lineTo(WIDTH, rootY);
      ctx.stroke();
      ctx.strokeStyle = "rgba(130,190,255,0.24)";
      ctx.beginPath();
      ctx.moveTo(0, spiritY);
      ctx.lineTo(WIDTH, spiritY);
      ctx.stroke();
      const spiritX = astralCursorRef.current.active ? astralCursorRef.current.x : cursorRef.current.x;
      ctx.beginPath();
      ctx.moveTo(spiritX, 0);
      ctx.lineTo(spiritX, HEIGHT);
      ctx.stroke();
      ctx.setLineDash([]);
      if (astralCursorRef.current.active) {
        const y = yFromStep(astralCursorRef.current.step, paramsRef.current.tuning, paramsRef.current.gridPerspective, paramsRef.current.tonicHz);
        const astralHalo = __xenPolarAstralSprite();
        if (astralHalo) ctx.drawImage(astralHalo, astralCursorRef.current.x - 31, y - 31, 62, 62);
        ctx.fillStyle = "rgba(120,220,255,0.95)";
        ctx.beginPath();
        ctx.arc(astralCursorRef.current.x, y, 9, 0, TWO_PI3);
        ctx.fill();
        ctx.strokeStyle = "rgba(180,240,255,0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(astralCursorRef.current.x, y, 18, 0, TWO_PI3);
        ctx.stroke();
        ctx.fillStyle = "rgba(190,240,255,0.85)";
        ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText("GEIST", astralCursorRef.current.x + 14, y - 10);
      }
      ctx.fillStyle = "rgba(255,255,255,0.78)";
      ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(`Tuning: ${paramsRef.current.tuning}`, 18, 24);
      ctx.fillText(`Mode: ${MODE_LABELS[paramsRef.current.mode] ?? paramsRef.current.mode}`, 18, 42);
      ctx.fillText(`Beat: ${transportBeatRef.current.toFixed(2)}`, 18, 60);
      ctx.fillText(powered ? "NEXUS ONLINE" : "OFFLINE", WIDTH - 140, 24);
      ctx.restore();
    }, [powered, rootStepUi, sharedField?.active, showLabels, cursorStepUi]);
    useXensonarRefactorFrameRuntime({
      powered,
      syncSharedField,
      stepSimulation,
      draw
    });
    useXensonarRefactorKeyboardScope({
      pressedKeysRef,
      astralCursorRef,
      cursorRef,
      paramsRef,
      setParams,
      setAstralActiveUi,
      setAstralXUi,
      setCursorStepUi,
      spawnRipple,
      spawnDirectedPulse,
      triggerWaveStart
    });
    useXensonarRefactorAudioRuntimeCleanup({ recordingUrl, disposeAudioRuntime });
    const toggleRecording = useCallback(async () => {
      const ctx = await ensureAudio();
      if (!ctx || !recorderDestinationRef.current) return;
      toggleReadyRecording();
    }, [ensureAudio, recorderDestinationRef, toggleReadyRecording]);
    const setQuickMode = useCallback((mode) => {
      setParams((prev) => ({ ...prev, mode }));
    }, []);
    const enabledCount = useMemo(() => agentsRef.current.filter((a) => a.enabled).length, [params.tuning, params.mode, params.density, transportBeat]);
    return /* @__PURE__ */ P.createElement("div", { className: embedded ? "text-neutral-100" : "min-h-screen bg-neutral-950 text-neutral-100 p-4 md:p-6 overflow-auto" }, /* @__PURE__ */ P.createElement("div", { className: embedded ? "space-y-4" : "max-w-7xl mx-auto space-y-4" }, /* @__PURE__ */ P.createElement(
      XensonarRefactorHeader,
      {
        title,
        powered,
        recording,
        onTogglePower: () => void togglePower(),
        onRipple: () => void spawnRipple(),
        onPulse: (direction) => void spawnDirectedPulse(direction),
        onToggleRecording: () => void toggleRecording()
      }
    ), /* @__PURE__ */ P.createElement("div", { className: "grid grid-cols-1 xl:grid-cols-[1.3fr_0.7fr] gap-4" }, /* @__PURE__ */ P.createElement("div", { className: "border border-neutral-800 bg-neutral-950 rounded-2xl p-3" }, /* @__PURE__ */ P.createElement("div", { className: "relative overflow-hidden rounded-xl border border-neutral-900 bg-black" }, /* @__PURE__ */ P.createElement(
      "canvas",
      {
        ref: canvasRef,
        width: WIDTH,
        height: HEIGHT,
        className: "w-full h-auto block bg-black cursor-crosshair",
        onPointerMove: (ev) => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const { y } = normalizePointer(canvas, ev.clientX, ev.clientY);
          const gridDragStep = gridDragStepRef.current;
          if (gridDragStep !== null && gridDragStartYRef.current !== null) {
            gridDragMovedRef.current = true;
            const delta = (gridDragStartYRef.current - y) / 18;
            setParams((prev) => {
              const nextOffsets = [...ensureStepOffsetArray(prev.tuning, prev.manualStepOffsets)];
              nextOffsets[gridDragStep] = clamp(gridDragBaseOffsetRef.current + delta, -6, 6);
              return { ...prev, manualStepOffsets: nextOffsets };
            });
            return;
          }
          if (installationDragNodeIdRef.current && sharedField?.interactive) {
            sharedField.onNodeDragMove?.(installationDragNodeIdRef.current, ev.clientX, ev.clientY, canvas.getBoundingClientRect());
            return;
          }
          pointerMove(ev.clientX, ev.clientY);
        },
        onPointerDown: (ev) => void handleCanvasPointerDown(ev),
        onPointerUp: () => {
          endSharedFieldDrag();
          if (gridDragStepRef.current !== null) {
            const gridDragStep = gridDragStepRef.current;
            if (!gridDragMovedRef.current && gridDragStep !== null) {
              setParams((prev) => {
                const muted = new Set(prev.manualMutedSteps);
                if (muted.has(gridDragStep)) muted.delete(gridDragStep);
                else muted.add(gridDragStep);
                return { ...prev, manualMutedSteps: [...muted].sort((a, b) => a - b) };
              });
            }
            gridDragStepRef.current = null;
            gridDragStartYRef.current = null;
          }
        },
        onPointerLeave: () => {
          endSharedFieldDrag();
          gridDragStepRef.current = null;
          gridDragStartYRef.current = null;
        }
      }
    )), /* @__PURE__ */ P.createElement("div", { className: "mt-3 text-xs text-neutral-400 flex flex-wrap gap-x-4 gap-y-1" }, /* @__PURE__ */ P.createElement("span", null, "Click Y = ripple root"), /* @__PURE__ */ P.createElement("span", null, "Natural Grid: denser at the bottom, wider at the top"), /* @__PURE__ */ P.createElement("span", null, "Mouse/touch: sets the real wave origin"), /* @__PURE__ */ P.createElement("span", null, "Mouse movement ends the astral journey"), /* @__PURE__ */ P.createElement("span", null, "Click/Space: finite ripple"), /* @__PURE__ */ P.createElement("span", null, "Y/X/C/V: line or sector waves"), /* @__PURE__ */ P.createElement("span", null, "1-0, Q-T, Z-P: 20-step window as astral cursor (QWERTZ)"), /* @__PURE__ */ P.createElement("span", null, "\xDF / \xDC: move window"), /* @__PURE__ */ P.createElement("span", null, "Arrows: move the cursor ghost freely, without scrolling"))), /* @__PURE__ */ P.createElement(
      XensonarRefactorControlPanels,
      {
        params,
        setParams,
        showLabels,
        setShowLabels,
        status,
        lastEvent,
        enabledCount,
        cursorStepUi,
        rootStepUi,
        astralActiveUi,
        astralXUi,
        recordingUrl,
        onQuickMode: setQuickMode
      }
    ))));
  }
  var XensonarRefactorRoom_default = memo(XensonarRefactorRoom);

  // tools/variante/entry.tsx
  function XenpolarRoom({ requestedFamilyActive = null, sharedFieldController = null, onFamilyRequestConsumed, onEnterResonance }) {
    useEffect(() => {
      if (requestedFamilyActive === "melodieQuest") onFamilyRequestConsumed?.();
    }, [requestedFamilyActive, onFamilyRequestConsumed]);
    return /* @__PURE__ */ P.createElement("div", { "data-xen-variante-room": "true", className: "space-y-3" }, /* @__PURE__ */ P.createElement("div", { className: "flex items-center" }, /* @__PURE__ */ P.createElement(
      "button",
      {
        type: "button",
        "data-xen-variante-back": "true",
        onClick: () => onEnterResonance?.(),
        className: "rounded border border-cyan-700/60 bg-cyan-950/30 px-3 py-1 text-xs uppercase tracking-[0.2em] text-cyan-100 hover:bg-cyan-900/40"
      },
      "\u2190 Live Room"
    )), /* @__PURE__ */ P.createElement(XensonarRefactorRoom_default, { embedded: true, title: XENSONAR_VARIANTE_ACTIVE_LABEL, sharedField: sharedFieldController }));
  }
  return __toCommonJS(entry_exports);
})();
return Object.freeze({XenpolarRoom:__xenVariante.XenpolarRoom});
})()
