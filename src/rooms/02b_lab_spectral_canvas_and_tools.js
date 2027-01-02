/**
 * Material Forge — Spectral Canvas, PCM Spectrum Owner, Tool Rail & Stamp Gallery
 *
 * Part of the js-019-xen-room-lab IIFE. Owns:
 *   - Heard-spectrum silhouette toggle (__ForgeSpectrumShow / __ForgeSpectrumToggle)
 *   - ForgePCMSpectrumOwner (real-time PCM spectrum rendering over the carrier canvas)
 *   - r4e (primary SpectralForge interactive paint canvas)
 *   - b4e & C4e (vertical tool rail, brush/morph/stamp parameter bar, curated Stamp Gallery)
 */
/* FORGE-SPEC-TOGGLE-01 (WARM, view only): one switch for the cyan "heard spectrum" silhouette over the carrier. Default on, in memory only.
   Off = the layer is hidden and no new measurement runs; the last measured image is kept, so switching on shows it again at once. */
const __ForgeSpectrumShow = (() => {
  let on = true;
  const subs = new Set();
  return {
    get: () => on,
    subscribe: (f) => (subs.add(f), () => subs.delete(f)),
    /** @param {boolean} v */ set(v) {
      v = !!v;
      if (v === on) return;
      on = v;
      for (const f of subs)
        try {
          f();
        } catch {}
    },
    toggle() {
      this.set(!on);
    }
  };
})();
function __ForgeSpectrumToggle() {
  const on = P.useSyncExternalStore(
    __ForgeSpectrumShow.subscribe,
    __ForgeSpectrumShow.get,
    __ForgeSpectrumShow.get
  );
  const red = "#f54c52",
    cyan = "#2dd4bf";
  /* Miniature of the display: the carrier line in red; the overtone silhouettes (the same line shifted up by octave-like steps) in cyan above it. */
  const line = "M2 17.5C7 17.5 9 12.5 14 11.5S23 12.5 30 8";
  return u.jsx("button", {
    type: "button",
    "data-forge-spectrum-toggle": on ? "on" : "off",
    "aria-pressed": on,
    onClick: () => __ForgeSpectrumShow.toggle(),
    "aria-label": on
      ? "Hide heard overtones (cyan), keep the carrier only"
      : "Show heard overtones (cyan) over the carrier",
    title: on
      ? "Heard overtones shown (cyan) · click to hide them and keep only the carrier"
      : "Only the carrier is shown · click to show the heard overtones (cyan)",
    className: "h-7 rounded bg-gray-800 px-1.5 hover:bg-gray-700 " + (on ? "" : "opacity-80"),
    children: u.jsxs("svg", {
      width: 32,
      height: 22,
      viewBox: "0 0 32 22",
      "aria-hidden": true,
      style: { display: "block" },
      fill: "none",
      strokeLinecap: "round",
      children: [
        on &&
          u.jsxs("g", {
            stroke: cyan,
            children: [
              u.jsx("path", {
                d: line,
                transform: "translate(0 -4.5)",
                strokeWidth: 3.4,
                opacity: 0.55
              }),
              u.jsx("path", {
                d: line,
                transform: "translate(0 -8.5)",
                strokeWidth: 2.6,
                opacity: 0.38
              }),
              u.jsx("path", {
                d: line,
                transform: "translate(0 -11.5)",
                strokeWidth: 1.9,
                opacity: 0.26
              })
            ]
          }),
        /* The carrier like on the canvas: red edge, orange body, yellow core. */
        u.jsx("path", { d: line, stroke: red, strokeWidth: 3 }),
        u.jsx("path", { d: line, stroke: "#fb923c", strokeWidth: 1.9 }),
        u.jsx("path", { d: line, stroke: "#fde047", strokeWidth: 0.9 })
      ]
    })
  });
}
function ForgePCMSpectrumOwner({ frame }) {
  const output = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    redOutput = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    latest = P.useRef(frame),
    image = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    drawRaf = P.useRef(0),
    animating = P.useRef(false);
  const [status, setStatus] = P.useState("Play to measure"),
    shown = P.useSyncExternalStore(
      __ForgeSpectrumShow.subscribe,
      __ForgeSpectrumShow.get,
      __ForgeSpectrumShow.get
    );
  latest.current = frame;
  function draw() {
    const target = output.current,
      args = {
        ...latest.current,
        renderVersion: pe.getState().renderVersion,
        canvas: latest.current.canvasRef.current
      },
      base = args.canvas;
    if (!target || !base) return;
    if (target.width !== base.width) target.width = base.width;
    if (target.height !== base.height) target.height = base.height;
    const context = target.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, target.width, target.height);
    if (!image.current || !(args.viewPort.zoomX > 0 && args.viewPort.zoomY > 0)) return;
    const { offsetX, offsetY, zoomX, zoomY } = args.viewPort,
      sx = image.current.width / args.spectralData.width,
      sy = image.current.height / args.spectralData.height;
    context.globalCompositeOperation = "source-over";
    context.imageSmoothingEnabled = true;
    context.drawImage(
      image.current,
      offsetX * sx,
      offsetY * sy,
      (target.width / zoomX) * sx,
      (target.height / zoomY) * sy,
      0,
      0,
      target.width,
      target.height
    );
    // Reuse the pre-4.3.4 editor's cached carrier mask; never write into the grid.
    context.globalCompositeOperation = "destination-out";
    __forgeDisplayDraw(context, __forgeDisplayCarrierLayers(args).protection, args);
    context.globalCompositeOperation = "source-over";
    const red = redOutput.current;
    if (red && (animating.current || red.width !== target.width || red.height !== target.height)) {
      if (red.width !== target.width || red.height !== target.height) {
        red.width = target.width;
        red.height = target.height;
      }
      const tint = /** @type {CanvasRenderingContext2D} */ (red.getContext("2d"));
      tint.globalCompositeOperation = "source-over";
      tint.clearRect(0, 0, red.width, red.height);
      tint.drawImage(target, 0, 0);
      tint.globalCompositeOperation = "source-in";
      tint.fillStyle = "rgb(245,76,82)";
      tint.fillRect(0, 0, red.width, red.height);
    }
  }
  function scheduleDraw() {
    if (!image.current) return;
    if (typeof requestAnimationFrame !== "function") {
      draw();
      return;
    }
    if (drawRaf.current) return;
    drawRaf.current = requestAnimationFrame(() => {
      drawRaf.current = 0;
      draw();
    });
  }
  P.useEffect(() => {
    scheduleDraw();
  }, [frame]);
  P.useEffect(
    () => () => {
      if (drawRaf.current) {
        cancelAnimationFrame(drawRaf.current);
        drawRaf.current = 0;
      }
      image.current = null;
    },
    []
  );
  P.useEffect(() => {
    if (!shown) return;
    setStatus(image.current ? "Previous spectrum · awaiting preview" : "Play to measure");
    let alive = true,
      worker = null,
      url = null,
      /** @type {number | null} */ scheduled = null,
      sequence = 0,
      /** @type {AudioBuffer | null} */ buffer = null,
      /** @type {Animation | null} */ animation = null,
      /** @type {number | null} */ swapTimer = null;
    const removers = [];
    const identity = () => {
      const s = pe.getState(),
        m = s.materialExport,
        d = Vt.getSnapshot();
      return [
        s.spectralData,
        s.renderVersion,
        s.synthMode,
        s.waveformMix,
        s.carrierIntegralSelection,
        s.carrierIntegralSynthLab,
        s.carrierIntegralHarmonicXplore,
        s.sourceAsset,
        s.sourceAssetContext,
        s.sourcePreviewMode,
        m.bars,
        m.beatsPerBar,
        m.bpm,
        __ForgeListeningMode.value(),
        d.sourceRevision,
        d.selected,
        __F3564Master.getSnapshot().tuning,
        __xenLazyRuntime.isLoaded("chunk", "forge-fractalia") ? __Fractalia.snapshot() : null,
        __xenLazyRuntime.isLoaded("chunk", "forge-emilia") ? __Emilia.snapshot() : null,
        __F341Workbench.fingerprint(),
        __F352Session.getSnapshot().recipe
      ];
    };
    let stamp = identity();
    function cancel() {
      sequence++;
      buffer = null;
      if (swapTimer !== null) {
        clearTimeout(swapTimer);
        swapTimer = null;
      }
      if (scheduled !== null) {
        if (typeof cancelIdleCallback === "function") cancelIdleCallback(scheduled);
        else clearTimeout(scheduled);
        scheduled = null;
      }
      if (worker) {
        worker.onmessage = worker.onerror = null;
        worker.terminate();
        worker = null;
      }
      if (url) {
        if (typeof globalThis.__XenWorker?.revokeUrl === "function")
          globalThis.__XenWorker.revokeUrl(url);
        else URL.revokeObjectURL(url);
        url = null;
      }
    }
    function pulse() {
      if (image.current && !animation && redOutput.current) {
        animating.current = true;
        scheduleDraw();
        animation = redOutput.current.animate([{ opacity: 0 }, { opacity: 0.82 }, { opacity: 0 }], {
          duration: 2800,
          iterations: Infinity
        });
      }
    }
    let lastPlayhead = pe.getState().playheadPosition;
    function invalidate() {
      const st = pe.getState();
      if (
        st.playheadPosition !== lastPlayhead &&
        st.renderVersion === stamp[1] &&
        st.spectralData === stamp[0] &&
        st.synthMode === stamp[2] &&
        st.waveformMix === stamp[3]
      ) {
        lastPlayhead = st.playheadPosition;
        return;
      }
      lastPlayhead = st.playheadPosition;
      const next = identity();
      if (next.every((v, i) => Object.is(v, stamp[i]))) return;
      stamp = next;
      cancel();
      if (image.current) scheduleDraw();
      pulse();
      if (alive)
        setStatus(image.current ? "Previous spectrum · awaiting preview" : "Play to measure");
    }
    function enqueue(fn) {
      const run = () => {
        scheduled = null;
        if (alive) fn();
      };
      scheduled =
        typeof requestIdleCallback === "function"
          ? requestIdleCallback(run, { timeout: 100 })
          : setTimeout(run, 0);
    }
    function receive(/** @type {AudioBuffer | null | undefined} */ pcm, options) {
      if (!alive || !pcm?.getChannelData) return;
      if (!/^(forge-f333-|forge-f352-hybrid$|donor-projection$)/.test(options.lifecycleMode || ""))
        return;
      invalidate();
      cancel();
      pulse();
      // At most 64 MiB of PCM, copied in 256 KiB idle slices. Never detach AudioBuffer data.
      if (pcm.length * pcm.numberOfChannels > 16777216) {
        setStatus("Preview too long for spectrum");
        return;
      }
      const token = sequence;
      buffer = pcm;
      setStatus(image.current ? "Previous spectrum · measuring" : "Measuring heard audio…");
      enqueue(() => {
        if (token !== sequence || !buffer) return;
        try {
          const fftPrelude =
            typeof globalThis.__XenFFT?.workerSource === "function"
              ? globalThis.__XenFFT.workerSource() + "\n"
              : "";
          const code = fftPrelude + "(" + forgePCMMeasurementWorker.toString() + ")()";
          if (typeof globalThis.__XenWorker?.spawn === "function") {
            const spawned = globalThis.__XenWorker.spawn(code, { name: "forge-pcm-view" });
            worker = spawned.worker;
            url = spawned.url;
          } else {
            url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
            worker = new Worker(url, { name: "forge-pcm-view" });
          }
          worker.onerror = () => {
            if (alive && token === sequence) {
              cancel();
              setStatus("Spectrum unavailable");
            }
          };
          worker.onmessage = ({ data }) => {
            if (!alive || token !== sequence) return;
            if (data.type === "error") {
              cancel();
              setStatus("Spectrum unavailable");
              return;
            }
            if (data.type !== "image") return;
            try {
              const bitmap = document.createElement("canvas");
              bitmap.width = data.width;
              bitmap.height = data.height;
              const bctx = bitmap.getContext("2d");
              if (!bctx) {
                cancel();
                setStatus("Spectrum unavailable");
                return;
              }
              bctx.putImageData(new ImageData(data.pixels, data.width, data.height), 0, 0);
              cancel();
              const commitToken = sequence;
              const commit = () => {
                swapTimer = null;
                if (!alive || commitToken !== sequence) return;
                animation?.cancel();
                animation = null;
                animating.current = false;
                image.current = bitmap;
                draw();
                setStatus("Cyan · heard spectrum");
              };
              // Commit only at the cyan end of the red pulse. Web Animations owns the
              // pulse; one view-scoped timeout replaces the former repaint loop.
              const phase = animation ? (Number(animation.currentTime) || 0) % 2800 : 0;
              if (phase > 35) swapTimer = setTimeout(commit, 2800 - phase);
              else commit();
            } catch {
              cancel();
              setStatus("Spectrum unavailable");
            }
          };
          worker.postMessage({
            type: "begin",
            length: buffer.length,
            channels: buffer.numberOfChannels,
            sampleRate: buffer.sampleRate,
            rate: Math.max(0.05, options.playbackRate ?? 1)
          });
          let channel = 0,
            offset = 0;
          function transfer() {
            if (token !== sequence || !buffer || !worker) return;
            try {
              const end = Math.min(buffer.length, offset + 65536),
                samples = buffer.getChannelData(channel).slice(offset, end);
              worker.postMessage({ type: "chunk", channel, offset, samples }, [samples.buffer]);
              offset = end;
              if (offset === buffer.length) {
                channel++;
                offset = 0;
              }
              if (channel === buffer.numberOfChannels) {
                buffer = null;
                worker.postMessage({ type: "finish" });
              } else enqueue(transfer);
            } catch {
              cancel();
              if (alive) setStatus("Spectrum unavailable");
            }
          }
          transfer();
        } catch {
          cancel();
          if (alive) setStatus("Spectrum unavailable");
        }
      });
    }
    removers.push(observeForgePreviewPCM(xt, receive));
    for (const store of [
      pe,
      Vt,
      __ForgeListeningMode,
      __F3564Master,
      __F341Workbench,
      __F352Session
    ])
      removers.push(store.subscribe(invalidate));
    for (const [chunkId, getStore] of /** @type {[chunkId: string, getStore: () => any][]} */ ([
      ["forge-fractalia", () => __Fractalia],
      ["forge-emilia", () => __Emilia]
    ])) {
      let unsub = null;
      const off = __xenLazyRuntime.onLoad("chunk", chunkId, () => {
        if (alive) unsub = getStore().subscribe(invalidate);
      });
      removers.push(() => {
        off();
        unsub?.();
      });
    }
    const resize =
        typeof MutationObserver === "function" ? new MutationObserver(scheduleDraw) : null,
      base = latest.current.canvasRef.current;
    if (resize && base instanceof Node)
      resize.observe(base, { attributes: true, attributeFilter: ["width", "height"] });
    return () => {
      alive = false;
      cancel();
      animation?.cancel();
      animation = null;
      animating.current = false;
      for (const remove of removers) remove();
      resize?.disconnect();
      scheduleDraw();
    };
  }, [shown]);
  return u.jsxs(u.Fragment, {
    children: [
      u.jsx("canvas", {
        ref: output,
        "data-forge-pcm-spectrum": status,
        className: "absolute inset-0 pointer-events-none",
        style: { display: shown ? "block" : "none", opacity: 0.88 }
      }),
      u.jsx("canvas", {
        ref: redOutput,
        "data-forge-spectrum-transition": true,
        className: "absolute inset-0 pointer-events-none",
        style: { display: shown ? "block" : "none", opacity: 0 }
      }),
      null
    ]
  });
}
function __F33BaseFrame(args) {
  const /** @type {CanvasRenderingContext2D} */ ctx = args.canvas.getContext("2d");
  if (!ctx) return;
  const layer = __forgeDisplayLayers(args),
    lut = args.colorLut;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgb(${lut[0]},${lut[1]},${lut[2]})`;
  ctx.fillRect(0, 0, args.canvas.width, args.canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  __forgeDisplayDraw(ctx, layer.raster, args);
  ctx.restore();
}
function __forgeDisplayVisibility(/** @type {Xen.SpectralGrid} */ data, /** @type {xDe} */ field) {
  const count = data.width * data.height,
    active = new Float32Array(count),
    trace = new Float32Array(count);
  const energy = data.data,
    weights = field?.sourceWeight ?? [],
    bias = field?.traceBias ?? [],
    mass = field?.bodyMass ?? [];
  for (let i = 0; i < count; i++) {
    const amp = energy[i] ?? 0;
    if (amp > 0.003) {
      active[i] = amp;
      continue;
    }
    const value = Math.max(bias[i] ?? 0, (weights[i] ?? 0) * 0.24, (mass[i] ?? 0) * 0.12);
    if (value > 0.02) trace[i] = Math.min(1, value);
  }
  return { active, trace };
}
function __ForgeVisualKey({ colorMapName, showGrain, onGrain }) {
  const gradient = P.useMemo(() => {
    const lut = bE(xO[colorMapName] ?? xO.magma),
      stops = [];
    for (let i = 0; i <= 8; i++) {
      const at = Math.round((i / 8) * 255) * 3;
      stops.push(`rgb(${lut[at]},${lut[at + 1]},${lut[at + 2]}) ${(i / 8) * 100}%`);
    }
    return `linear-gradient(90deg,${stops.join(",")})`;
  }, [colorMapName]);
  return u.jsxs("div", {
    "data-forge-visual-key": "true",
    style: { margin: "7px 0", fontSize: 10, lineHeight: 1.5, color: "#aeb9c9" },
    children: [
      u.jsx("div", {
        style: { height: 5, borderRadius: 3, background: gradient, marginBottom: 3 },
        "aria-hidden": true
      }),
      u.jsx("div", { children: "Figure: energy · weak → strong" }),
      u.jsxs("label", {
        style: { display: "flex", alignItems: "center", gap: 5, marginTop: 5, cursor: "pointer" },
        title:
          "Shows saved granularity as a color. Its audible effect depends on the selected listening mode.",
        children: [
          u.jsx("input", {
            type: "checkbox",
            checked: showGrain,
            onChange: (event) => onGrain(event.currentTarget.checked),
            "aria-label": "Show Grain Colors",
            style: { accentColor: "#63c8d2" }
          }),
          u.jsx("span", { children: "Grain Colors (G)" })
        ]
      }),
      showGrain &&
        u.jsx("div", { style: { color: "#91a5ba" }, children: "Red: short · Turquoise: long" }),
      u.jsx("div", {
        style: { marginTop: 3, color: "#91a5ba" },
        children: "Body / Source: parameters of the selected lens"
      })
    ]
  });
}
function D5e(args) {
  const display =
    args.variant === "forge3" && !__f333WorkingSource(pe.getState())
      ? { ...args, forge3Lens: "hear", showTraceLayer: false }
      : args;
  __F33BaseFrame(display);
}
function __xenForgeLinePreviewCells(x0, y0, x1, y1, brushSize, visit) {
  const dx = Math.abs(x1 - x0),
    dy = Math.abs(y1 - y0),
    sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  let error = dx - dy,
    x = x0,
    y = y0;
  const limit = Math.max(dx, dy, 1),
    spacing = Math.max(1, Math.floor(brushSize * 0.3));
  for (let step = 0; ; step++) {
    if (step % spacing === 0) visit(x, y);
    if (x === x1 && y === y1) break;
    const doubled = 2 * error;
    if (doubled > -dy) {
      error -= dy;
      x += sx;
    }
    if (doubled < dx) {
      error += dx;
      y += sy;
    }
    if (step > limit + 1) break;
  }
}
const __xenForgeHwCursorCache = new Map();
let __xenForgeStampCache = null;
function __xenForgeDrawCursorShape(
  /** @type {CanvasRenderingContext2D} */ ctx,
  /** @type {number} */ cx,
  /** @type {number} */ cy,
  /** @type {number} */ rx,
  /** @type {number} */ ry,
  /** @type {boolean} */ eraseMode,
  /** @type {boolean} */ hideEllipse,
  /** @type {boolean} */ showGrain,
  /** @type {number} */ grainSize
) {
  ctx.save();
  ctx.strokeStyle = eraseMode ? "rgba(255, 80, 80, 0.78)" : "rgba(255, 255, 255, 0.68)";
  ctx.lineWidth = 1;
  if (!hideEllipse) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const gap = Math.max(rx, ry) + 6,
    tick = 14;
  ctx.strokeStyle = eraseMode ? "rgba(255, 100, 100, 0.92)" : "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, cy - gap - tick);
  ctx.lineTo(cx, cy - gap);
  ctx.moveTo(cx, cy + gap);
  ctx.lineTo(cx, cy + gap + tick);
  ctx.moveTo(cx - gap - tick, cy);
  ctx.lineTo(cx - gap, cy);
  ctx.moveTo(cx + gap, cy);
  ctx.lineTo(cx + gap + tick, cy);
  ctx.stroke();
  ctx.fillStyle = eraseMode ? "#ff4444" : "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
  ctx.fill();
  if (eraseMode) {
    ctx.strokeStyle = "rgba(255, 80, 80, 0.92)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy);
    ctx.lineTo(cx + 4, cy);
    ctx.stroke();
  }
  if (showGrain) {
    const [r, g, b] = kB(grainSize);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.arc(cx + gap + 4, cy + gap + 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
  ctx.restore();
}
function __xenForgeResolveCursor(spec) {
  const rx = Math.max(1, Number(spec.brushSize || 1) * Number(spec.zoomX || 1)),
    ry = Math.max(1, Number(spec.brushSize || 1) * Number(spec.zoomY || 1));
  const gap = Math.max(rx, ry) + 6,
    half = Math.ceil(gap + 14 + 3),
    size = half * 2 + 1;
  const eraseMode = !!spec.eraseMode,
    hideEllipse = !!spec.hideEllipse,
    showGrain = !!spec.showGrain,
    grainSize = Number(spec.grainSize ?? 0.5);
  const key = `${Math.round(rx * 2)}|${Math.round(ry * 2)}|${eraseMode ? 1 : 0}|${hideEllipse ? 1 : 0}|${showGrain ? 1 : 0}|${showGrain ? Math.round(grainSize * 20) : 0}`;
  const isLinuxDesktop =
    typeof window !== "undefined" &&
    Boolean(window.__XenDesktop?.isDesktop) &&
    window.__XenDesktop?.shell !== "chromium" &&
    /Linux/i.test(
      (typeof navigator !== "undefined" && (navigator.platform || navigator.userAgent)) || ""
    );
  const maxHwSize = isLinuxDesktop ? 48 : 124;
  if (
    size <= maxHwSize &&
    typeof document !== "undefined" &&
    typeof document.createElement === "function"
  ) {
    let cached = __xenForgeHwCursorCache.get(key);
    if (!cached) {
      const cv = document.createElement("canvas");
      cv.width = size;
      cv.height = size;
      const ctx = cv.getContext("2d");
      if (ctx) {
        __xenForgeDrawCursorShape(
          ctx,
          half + 0.5,
          half + 0.5,
          rx,
          ry,
          eraseMode,
          hideEllipse,
          showGrain,
          grainSize
        );
        try {
          const url = cv.toDataURL("image/png");
          if (url && url.startsWith("data:image/png")) {
            cached = {
              mode: "hw",
              css: `url("${url}") ${half} ${half}, crosshair`,
              half,
              size,
              key,
              rx,
              ry,
              eraseMode,
              hideEllipse,
              showGrain,
              grainSize
            };
            if (__xenForgeHwCursorCache.size >= 96) {
              const first = __xenForgeHwCursorCache.keys().next().value;
              __xenForgeHwCursorCache.delete(first);
            }
            __xenForgeHwCursorCache.set(key, cached);
          }
        } catch {}
      }
    }
    if (cached) return cached;
  }
  return {
    mode: "sprite",
    css: "none",
    half,
    size,
    key,
    rx,
    ry,
    eraseMode,
    hideEllipse,
    showGrain,
    grainSize
  };
}
// A zoomed brush can be much larger than the clipped editor. Never allocate its
// entire DPR-scaled square. Keep the hotspot and the ellipse in CSS pixels.
/**
 * @param {import('../ts/forge/labState').BrushCursor} spec
 * @param {number} width visible part of the editor
 * @param {number} height
 * @param {number} dpr pixels of the screen per CSS pixel
 */
function __xenForgeSpriteRaster(spec, width, height, dpr) {
  const safeW = width > 0 ? width : Math.min(spec.size, 1024),
    safeH = height > 0 ? height : Math.min(spec.size, 1024);
  const w = Math.min(spec.size, 2 * Math.ceil(safeW) + 1),
    h = Math.min(spec.size, 2 * Math.ceil(safeH) + 1);
  const scale = Math.min(2, dpr, 2048 / Math.max(w, h));
  return {
    w,
    h,
    left: (spec.size - w) / 2,
    top: (spec.size - h) / 2,
    bw: Math.max(1, Math.round(w * scale)),
    bh: Math.max(1, Math.round(h * scale))
  };
}
/**
 * Draws the cursor into its canvas, or hides it when the system draws it. Returns the end of the observation.
 * @param {HTMLCanvasElement} sp
 * @param {import('../ts/forge/labState').BrushCursor} spec
 * @param {{ sx: number, sy: number } | null | undefined} position centre, in CSS pixels of the editor
 */
function __xenForgeMountSprite(sp, spec, position) {
  if (!sp) return;
  if (spec.mode !== "sprite") {
    sp.style.display = "none";
    if (sp.width > 1024 || sp.height > 1024) {
      sp.width = 1;
      sp.height = 1;
    }
    return;
  }
  const parent = sp.parentElement,
    large = spec.size > 1024;
  let last = "";
  function paint() {
    const pw = large ? parent?.clientWidth || 0 : spec.size,
      ph = large ? parent?.clientHeight || 0 : spec.size;
    const { w, h, left, top, bw, bh } = __xenForgeSpriteRaster(
      spec,
      pw,
      ph,
      window.devicePixelRatio || 1
    );
    const key = [spec.key, w, h, bw, bh].join("|");
    if (last === key && sp.width === bw && sp.height === bh) return;
    last = key;
    if (sp.width !== bw) sp.width = bw;
    if (sp.height !== bh) sp.height = bh;
    Object.assign(sp.style, {
      width: w + "px",
      height: h + "px",
      left: left + "px",
      top: top + "px"
    });
    const ctx = sp.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(bw / w, 0, 0, bh / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    __xenForgeDrawCursorShape(
      ctx,
      w / 2,
      h / 2,
      spec.rx,
      spec.ry,
      spec.eraseMode,
      spec.hideEllipse,
      spec.showGrain,
      spec.grainSize
    );
  }
  paint();
  if (position) {
    sp.style.transform = `translate3d(${(position.sx - spec.half).toFixed(1)}px,${(position.sy - spec.half).toFixed(1)}px,0)`;
    sp.style.display = "block";
  } else {
    sp.style.display = "none";
  }
  if (
    large &&
    parent &&
    (typeof Element === "undefined" || parent instanceof Element) &&
    typeof ResizeObserver === "function"
  ) {
    const ro = new ResizeObserver(paint);
    ro.observe(parent);
    return () => ro.disconnect();
  }
}
function __xenForgeGetStampCanvas(/** @type {Xen.SpectralGrid} */ n, c, d, p, f, b, g, M, ne, ee, ie, de) {
  if (
    __xenForgeStampCache &&
    __xenForgeStampCache.stamp === c &&
    __xenForgeStampCache.sx === d &&
    __xenForgeStampCache.sy === p &&
    __xenForgeStampCache.rot === f &&
    __xenForgeStampCache.fx === b &&
    __xenForgeStampCache.fy === g &&
    __xenForgeStampCache.lut === M &&
    __xenForgeStampCache.w === ie &&
    __xenForgeStampCache.h === de
  )
    return __xenForgeStampCache.cv;
  const le = document.createElement("canvas");
  le.width = ie;
  le.height = de;
  const Ae = le.getContext("2d");
  if (!Ae) return null;
  const re = { scaleX: d, scaleY: p, rotation: f, flipX: b, flipY: g };
  const ce = Ae.createImageData(ie, de),
    ge = ce.data;
  for (let Ce = 0; Ce < de; Ce++)
    for (let Re = 0; Re < ie; Re++) {
      const xe = n.sampleStampTransformed(c, Re - ne, Ce - ee, re).amp;
      if (xe <= 0.01) continue;
      const Be = Math.round(xe * 255) * 3,
        Ie = (Ce * ie + Re) * 4;
      ((ge[Ie] = M[Be]), (ge[Ie + 1] = M[Be + 1]), (ge[Ie + 2] = M[Be + 2]), (ge[Ie + 3] = 115));
    }
  Ae.putImageData(ce, 0, 0);
  __xenForgeStampCache = {
    stamp: c,
    sx: d,
    sy: p,
    rot: f,
    fx: b,
    fy: g,
    lut: M,
    w: ie,
    h: de,
    cv: le
  };
  return le;
}
const __xenForgeStaticOverlayKeys = new WeakMap();
const __xenForgeActivePreviews = new WeakSet();

function __xenForgeDrawStaticOverlay({
  canvas,
  width,
  height,
  view,
  spectralHeight,
  guideLayout,
  guideDragIndex,
  showAnchors,
  showContinuity,
  showBinding,
  skeleton,
  continuityGraph,
  anchors,
  bindings,
  warning
}) {
  if (!canvas) return;
  const { offsetX, offsetY, zoomX, zoomY } = view;
  const keys = [
    offsetX,
    offsetY,
    zoomX,
    zoomY,
    spectralHeight,
    guideLayout,
    guideDragIndex,
    showAnchors,
    showContinuity,
    showBinding,
    skeleton,
    continuityGraph,
    anchors,
    bindings,
    warning
  ];
  const previous = __xenForgeStaticOverlayKeys.get(canvas);
  if (
    canvas.width === width &&
    canvas.height === height &&
    previous &&
    keys.every((value, index) => Object.is(value, previous[index]))
  )
    return;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const /** @type {CanvasRenderingContext2D} */ ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  for (const hz of [
    55, 110, 220, 440, 880, 1760, 3520, 7040, 14080, 65.41, 130.81, 261.63, 523.25, 1046.5, 2093,
    4186, 8372
  ]) {
    const y = (WU(hz, spectralHeight) - offsetY) * zoomY;
    if (y < 0 || y > height) continue;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  const { safeBars, barWidthData, guideMarkers } = guideLayout;
  ctx.strokeStyle = "rgba(103, 232, 249, 0.14)";
  for (let bar = 0; bar < safeBars; bar++) {
    const start = bar * barWidthData;
    for (let marker = 0; marker < guideMarkers.length; marker++) {
      const x = (start + guideMarkers[marker] * barWidthData - offsetX) * zoomX;
      if (x < 0 || x > width) continue;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
      ctx.fillStyle =
        guideDragIndex === marker ? "rgba(34, 211, 238, 0.95)" : "rgba(125, 211, 252, 0.82)";
      ctx.beginPath();
      ctx.moveTo(x, 10);
      ctx.lineTo(x - 4, 3);
      ctx.lineTo(x + 4, 3);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = "rgba(34, 211, 238, 0.30)";
  ctx.lineWidth = 1.3;
  for (let bar = 0; bar <= safeBars; bar++) {
    const x = (bar * barWidthData - offsetX) * zoomX;
    if (x < 0 || x > width) continue;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  ctx.lineWidth = 1;

  if (showAnchors && skeleton) {
    if (showContinuity && continuityGraph && anchors.size > 0) {
      ctx.save();
      ctx.lineCap = "round";
      for (const link of continuityGraph.links) {
        const from = anchors.get(link.fromAnchorId),
          to = anchors.get(link.toAnchorId);
        if (!from || !to) continue;
        const x0 = (from.timeIndex - offsetX) * zoomX,
          y0 = (from.centerBin - offsetY) * zoomY;
        const x1 = (to.timeIndex - offsetX) * zoomX,
          y1 = (to.centerBin - offsetY) * zoomY;
        if (
          (x0 < -14 && x1 < -14) ||
          (x0 > width + 14 && x1 > width + 14) ||
          (y0 < -14 && y1 < -14) ||
          (y0 > height + 14 && y1 > height + 14)
        )
          continue;
        ctx.strokeStyle = L5e(link);
        ctx.lineWidth = 0.8 + link.continuityScore * 1.5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const column of skeleton.anchorsByTime) {
      for (const anchor of column) {
        const x = (anchor.timeIndex - offsetX) * zoomX,
          y = (anchor.centerBin - offsetY) * zoomY;
        if (x < -10 || x > width + 10 || y < -10 || y > height + 10) continue;
        const radius = Math.max(2, Math.min(6, 1.6 + anchor.energy * 6));
        const bandRadius = Math.max(1, (anchor.bandwidthBins * zoomY) / 2);
        const color = T5e(anchor);
        ctx.strokeStyle = color;
        ctx.lineWidth = anchor.regime === "tonal" ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(x, y - bandRadius);
        ctx.lineTo(x, y + bandRadius);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        if (showBinding) {
          const binding = bindings.get(anchor.id),
            bindingColor = B5e(binding);
          if (binding && bindingColor) {
            ctx.strokeStyle = bindingColor;
            ctx.lineWidth = 1 + binding.confidence * 2.2;
            ctx.beginPath();
            ctx.arc(x, y, radius + 2.6, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    }
    ctx.lineWidth = 1;
  }
  if (warning) {
    ctx.save();
    ctx.font = "11px sans-serif";
    const boxWidth = ctx.measureText(warning).width + 16,
      x = Math.max(8, width - boxWidth - 8);
    ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
    ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
    ctx.lineWidth = 1;
    ctx.fillRect(x, 8, boxWidth, 24);
    ctx.strokeRect(x + 0.5, 8.5, boxWidth - 1, 23);
    ctx.fillStyle = "rgba(253, 224, 71, 0.95)";
    ctx.fillText(warning, x + 8, 23);
    ctx.restore();
  }
  __xenForgeStaticOverlayKeys.set(canvas, keys);
}

function N5e(/** @type {Xen.Props<'spectralData'>} */ {
  canvas: e,
  staticCanvas,
  viewPort: t,
  spectralData: n,
  activeTool: r,
  lineStart: a,
  toolSettings: o,
  stampPhase: i,
  stampSelStart: s,
  stampSelEnd: l,
  stampData: c,
  stampScaleX: d,
  stampScaleY: p,
  stampRotation: f,
  stampFlipX: b,
  stampFlipY: g,
  mousePos: y,
  guideDragMarkerIndex: x,
  guideLayout: A,
  colorLut: M,
  showGrainLayer: v,
  synthMode: w,
  showPlayheadMarker: R,
  isPlaying: k,
  playheadPosition: I,
  showCarrierDonorV2Overlay: E,
  showCarrierDonorV2ContinuityOverlay: F,
  showCarrierDonorV2BindingOverlay: L,
  carrierDonorV2Skeleton: B,
  carrierDonorV2ContinuityGraph: O,
  carrierAnchorMap: T,
  carrierBindingMap: _,
  v2OverlayWarning: G,
  screenToDataFromScreen: j,
  skipCursor: SC = !1
}) {
  if (!e) return;
  const W = e.width,
    V = e.height;
  __xenForgeDrawStaticOverlay({
    canvas: staticCanvas,
    width: W,
    height: V,
    view: t,
    spectralHeight: n.height,
    guideLayout: A,
    guideDragIndex: x,
    showAnchors: E,
    showContinuity: F,
    showBinding: L,
    skeleton: B,
    continuityGraph: O,
    anchors: T,
    bindings: _,
    warning: G
  });
  const hasPreview =
    k ||
    R ||
    (r === "line" && a) ||
    (r === "stamp" && ((i === "selecting" && s && l) || (i === "stamping" && c && y))) ||
    (y && !SC);
  if (!hasPreview && !__xenForgeActivePreviews.has(e)) return;
  const /** @type {CanvasRenderingContext2D} */ N = e.getContext("2d");
  if (!N) return;
  N.clearRect(0, 0, W, V);
  if (!hasPreview) {
    __xenForgeActivePreviews.delete(e);
    return;
  }
  __xenForgeActivePreviews.add(e);
  const { offsetX: U, zoomX: H, offsetY: q, zoomY: K } = t;
  if (k || R) {
    const X = (I * n.width - U) * H,
      Q = Math.max(24, H * 10),
      ne = X - Q * 0.5,
      ee = X + Q * 0.5;
    if (ee >= 0 && ne <= W) {
      const ie = Math.max(0, ne),
        de = Math.min(W, ee),
        /** @type {CanvasGradient} */ oe = N.createLinearGradient(ie, 0, de, 0);
      (oe.addColorStop(0, "rgba(0, 255, 136, 0.00)"),
        oe.addColorStop(0.12, "rgba(0, 255, 136, 0.18)"),
        oe.addColorStop(0.5, "rgba(90, 255, 180, 0.40)"),
        oe.addColorStop(0.88, "rgba(0, 255, 136, 0.18)"),
        oe.addColorStop(1, "rgba(0, 255, 136, 0.00)"),
        (N.fillStyle = oe),
        N.fillRect(ie, 0, Math.max(0, de - ie), V),
        (N.strokeStyle = "rgba(0,255,136,0.34)"),
        (N.lineWidth = 1.2),
        N.strokeRect(ie + 0.5, 0.5, Math.max(0, de - ie - 1), V - 1));
    }
    if (X >= 0 && X <= W)
      (N.save(),
        (N.strokeStyle = "rgba(0, 255, 136, 0.16)"),
        (N.lineWidth = 14),
        N.beginPath(),
        N.moveTo(X, 0),
        N.lineTo(X, V),
        N.stroke(),
        (N.strokeStyle = "rgba(0, 255, 136, 0.34)"),
        (N.lineWidth = 7),
        N.beginPath(),
        N.moveTo(X, 0),
        N.lineTo(X, V),
        N.stroke(),
        (N.strokeStyle = "#00ff88"),
        (N.lineWidth = 3.5),
        N.beginPath(),
        N.moveTo(X, 0),
        N.lineTo(X, V),
        N.stroke(),
        N.restore(),
        (N.fillStyle = "#7dffbf"),
        N.beginPath(),
        N.moveTo(X - 6, 0),
        N.lineTo(X + 6, 0),
        N.lineTo(X, 10),
        N.closePath(),
        N.fill());
    else {
      const ie = X < 0 ? 0 : W,
        de = X < 0 ? 1 : -1;
      ((N.fillStyle = "rgba(0,255,136,0.9)"),
        N.beginPath(),
        N.moveTo(ie, 18),
        N.lineTo(ie + de * 10, 12),
        N.lineTo(ie + de * 10, 24),
        N.closePath(),
        N.fill());
    }
  }
  if (r === "line" && a) {
    if (y) {
      const endpoint = j(y.sx, y.sy),
        spanX = Math.max(1, H),
        spanY = Math.max(1, K);
      N.save();
      N.fillStyle = "rgba(252, 211, 77, 0.88)";
      N.beginPath();
      __xenForgeLinePreviewCells(a.x, a.y, endpoint.x, endpoint.y, o.brushSize, (px, py) => {
        const left = Math.floor((px - U) * H),
          top = Math.floor((py - q) * K);
        if (left > W || top > V || left + spanX < 0 || top + spanY < 0) return;
        N.rect(left, top, spanX, spanY);
      });
      N.fill();
      N.restore();
    }
    const X = (a.x - U) * H,
      Q = (a.y - q) * K;
    ((N.fillStyle = "#ff0"), N.beginPath(), N.arc(X, Q, 4, 0, Math.PI * 2), N.fill());
  }
  if (r === "stamp" && i === "selecting" && s && l) {
    const X = (Math.min(s.x, l.x) - U) * H,
      Q = (Math.min(s.y, l.y) - q) * K,
      ne = Math.abs(l.x - s.x) * H,
      ee = Math.abs(l.y - s.y) * K;
    ((N.strokeStyle = "#ff0"),
      (N.lineWidth = 1),
      N.setLineDash([4, 4]),
      N.strokeRect(X, Q, ne, ee),
      N.setLineDash([]),
      (N.fillStyle = "rgba(255, 255, 0, 0.05)"),
      N.fillRect(X, Q, ne, ee));
  }
  if (r === "stamp" && i === "stamping" && c && y) {
    const X = j(y.sx, y.sy),
      Q = n.getStampBounds(c, { scaleX: d, scaleY: p, rotation: f, flipX: b, flipY: g }),
      { halfW: ne, halfH: ee, outW: ie, outH: de } = Q,
      oe = (X.x - ne - U) * H,
      ue = (X.y - ee - q) * K,
      fe = ie * H,
      he = de * K;
    ((N.strokeStyle = "#0ff"),
      (N.lineWidth = 1),
      N.setLineDash([3, 3]),
      N.strokeRect(oe, ue, fe, he),
      N.setLineDash([]),
      (N.fillStyle = "rgba(0, 255, 255, 0.08)"),
      N.fillRect(oe, ue, fe, he));
    if (fe > 1 && he > 1 && ie > 1 && de > 1) {
      const le = __xenForgeGetStampCanvas(n, c, d, p, f, b, g, M, ne, ee, ie, de);
      le &&
        (N.save(),
        (N.imageSmoothingEnabled = !0),
        (N.imageSmoothingQuality = "high"),
        N.drawImage(le, oe, ue, fe, he),
        N.restore());
    }
  }
  if (y && !SC) {
    const { sx: X, sy: Q } = y;
    __xenForgeDrawCursorShape(
      N,
      X,
      Q,
      o.brushSize * H,
      o.brushSize * K,
      o.eraseMode,
      r === "stamp" && i === "selecting",
      w === "granular" || v,
      o.grainSize
    );
  }
}
function O5e({ hoverInfo: e, forge3Hover: t, eraseMode: n, hoverBus: hb }) {
  const boxRef = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    txtRef = P.useRef(/** @type {HTMLSpanElement | null} */ (null));
  P.useEffect(() => {
    if (!hb) return;
    const apply = (info) => {
      const box = boxRef.current,
        txt = txtRef.current;
      if (!box || !txt) return;
      if (!info) {
        box.style.display = "none";
        return;
      }
      const next = `${info.note} (${info.freq} Hz) | ${info.time.toFixed(3)}s`;
      if (txt.textContent !== next) txt.textContent = next;
      if (box.style.display !== "block") box.style.display = "block";
    };
    apply(hb.current);
    hb.listeners.add(apply);
    return () => {
      hb.listeners.delete(apply);
    };
  }, [hb]);
  if (hb)
    return u.jsxs("div", {
      ref: boxRef,
      style: { display: "none" },
      className:
        "absolute bottom-1 right-1 bg-black/70 text-xs text-gray-300 px-2 py-1 rounded font-mono pointer-events-none",
      children: [
        u.jsx("span", { ref: txtRef }),
        t && u.jsx("span", { className: "ml-2 text-emerald-300", children: t }),
        n && u.jsx("span", { className: "ml-2 text-red-400", children: "⊖ ERASE" })
      ]
    });
  return e
    ? u.jsxs("div", {
        className:
          "absolute bottom-1 right-1 bg-black/70 text-xs text-gray-300 px-2 py-1 rounded font-mono pointer-events-none",
        children: [
          e.note,
          " (",
          e.freq,
          " Hz) | ",
          e.time.toFixed(3),
          "s",
          t && u.jsx("span", { className: "ml-2 text-emerald-300", children: t }),
          n && u.jsx("span", { className: "ml-2 text-red-400", children: "⊖ ERASE" })
        ]
      })
    : null;
}
function _5e({ isPlaying: e, variant: n, forge3Lens: r }) {
  const ref = P.useRef(null);
  P.useEffect(() => {
    if (!e) return;
    const apply = () => {
      const el = ref.current;
      if (!el) return;
      const txt =
        "Scan " + Math.max(0, Math.min(100, pe.getState().playheadPosition * 100)).toFixed(1) + "%";
      if (el.textContent !== txt) el.textContent = txt;
    };
    apply();
    return pe.subscribe(apply);
  }, [e]);
  return u.jsxs(u.Fragment, {
    children: [
      e &&
        u.jsx("div", {
          ref,
          className:
            "absolute top-2 right-3 bg-black/65 text-[10px] text-emerald-300 px-2 py-1 rounded pointer-events-none font-mono",
          children: "Scan 0.0%"
        }),
      n === "forge3" &&
        u.jsxs("div", {
          className:
            "absolute top-2 right-3 translate-y-6 bg-black/65 text-[10px] text-cyan-200 px-2 py-1 rounded pointer-events-none font-mono",
          children: ["Lens:", r === "body" ? "Body" : r === "source" ? "Source" : "Listen"]
        })
    ]
  });
}
function z5e({ activeTool: e, stampPhase: t, stampScaleX: n, stampScaleY: r }) {
  return e !== "stamp"
    ? null
    : u.jsxs("div", {
        className:
          "absolute top-2 left-14 bg-black/80 text-xs text-cyan-300 px-3 py-1.5 rounded pointer-events-none",
        children: [
          t === "idle" && "📋 Drag a rectangle around the desired area",
          t === "selecting" && "📋 Select area... (release to confirm)",
          t === "stamping" &&
            `📋 Click = Stamp | Scroll = Uniform Scale | Arrow Keys = Stretch | X: ${(n * 100).toFixed(0)}% Y: ${(r * 100).toFixed(0)}%`
        ]
      });
}
function j5e({ spectralHeight: e, viewPort: t, canvasHeight: n }) {
  const tune = P.useSyncExternalStore(
    __F3564Master.subscribe,
    __F3564Master.getSnapshot,
    __F3564Master.getSnapshot
  );
  const pitchRatio = 2 ** (tune.tuning / 12);
  /* FORGE-DETUNE: with Detune on, a label names the rendered Hz of its row: it sits where the drawn Hz that sounds as this number is */ const detuneGrid =
      pe((state) => state.spectralData),
    detuneAmount = pe((state) => __forgeDetuneAmount(state.spectralData?.carrierDetune)),
    detuneRoute = pe((state) => __f333Route(state)),
    detuneMode = __useForgeListeningMode(),
    detuneOn =
      detuneMode.value !== "donor" &&
      ["carrier", "hearing"].includes(detuneRoute) &&
      detuneAmount !== 0,
    detuneMapper = detuneOn ? __forgeDetuneMapper(detuneGrid, detuneAmount) : null;
  return u.jsxs("div", {
    className:
      "absolute left-0 top-0 bottom-0 w-12 pointer-events-none flex flex-col justify-between py-1",
    children: [
      [2e4, 1e4, 5e3, 2e3, 1e3, 500, 200, 100, 50, 20].map((r) => {
        const drawn = detuneMapper
          ? __forgeDetuneInverse(detuneMapper, r / pitchRatio)
          : r / pitchRatio;
        if (drawn === null) return null;
        const o = (WU(drawn, e) - t.offsetY) * t.zoomY;
        return !n || o < 0 || o > n
          ? null
          : u.jsx(
              "div",
              {
                className: "absolute text-[9px] text-gray-500 font-mono",
                style: { top: Math.min(Math.max(0, n - 12), Math.max(0, o)), left: 2 },
                children: r >= 1e3 ? `${r / 1e3}k` : r
              },
              r
            );
      }),
      t.autoFitY
        ? null
        : u.jsxs("div", {
            className:
              "absolute left-1 bottom-1 max-w-11 leading-[9px] text-[8px] text-gray-500 font-mono",
            children: ["Tuned Hz", u.jsx("br", {}), "A/B/C root-rel."]
          }),
      detuneOn
        ? u.jsx("div", {
            "data-forge-detune-axis": "true",
            className:
              "absolute left-1 top-0 max-w-11 leading-[9px] text-[8px] text-amber-300 font-mono",
            children: "detuned Hz"
          })
        : null
    ]
  });
}
function __f333NavigatorSampleEdgeHit(/** @type {number} */ x, /** @type {number} */ width, /** @type {import('../ts/forge/forgeState').NavigatorSelection | null} */ selected, zone = 9) {
  if (
    !selected ||
    !Number.isFinite(x) ||
    !Number.isFinite(width) ||
    width <= 0 ||
    typeof zone !== "number" ||
    !Number.isFinite(zone) ||
    zone <= 0
  )
    return null;
  const left = selected.start * width,
    right = selected.end * width;
  const dl = Math.abs(x - left),
    dr = Math.abs(x - right);
  return dl <= zone || dr <= zone ? (dl <= dr ? "selection-left" : "selection-right") : null;
}
function __f333NavigatorSampleResize(/** @type {string} */ edge, /** @type {number} */ opposite, /** @type {number} */ pointer) {
  const minWidth = 0.003;
  const fixed = Math.max(0, Math.min(1, Number.isFinite(opposite) ? opposite : 0));
  const p = Math.max(0, Math.min(1, Number.isFinite(pointer) ? pointer : fixed));
  return edge === "selection-left"
    ? { start: Math.max(0, Math.min(fixed - minWidth, p)), end: fixed }
    : { start: fixed, end: Math.min(1, Math.max(fixed + minWidth, p)) };
}
function __f375ForgeSelectionMainPixel(/** @type {number} */ fraction, geometry) {
  if (
    !geometry ||
    !Number.isFinite(fraction) ||
    !Number.isFinite(geometry.width) ||
    geometry.width <= 0 ||
    !Number.isFinite(geometry.zoomX) ||
    geometry.zoomX <= 0 ||
    !Number.isFinite(geometry.offsetX) ||
    !Number.isFinite(geometry.rectWidth) ||
    geometry.rectWidth <= 0
  )
    return null;
  const canvasWidth =
    Number.isFinite(geometry.canvasWidth) && geometry.canvasWidth > 0
      ? geometry.canvasWidth
      : geometry.rectWidth;
  const pixel =
    ((fraction * geometry.width - geometry.offsetX) * geometry.zoomX * geometry.rectWidth) /
    canvasWidth;
  return pixel >= 0 && pixel <= geometry.rectWidth ? pixel : null;
}
function __f375ForgeMainSelectionHandles({ mainCanvasRef, spectralWidth, viewPort }) {
  const snapshot = P.useSyncExternalStore(
    __ForgeNavigatorSample.subscribe,
    __ForgeNavigatorSample.snapshot,
    __ForgeNavigatorSample.snapshot
  );
  const selected = __ForgeNavigatorSample.current(),
    dragCleanup = P.useRef(/** @type {(() => void) | null} */ (null));
  P.useEffect(
    () => () => {
      dragCleanup.current?.();
      dragCleanup.current = null;
    },
    []
  );
  if (!selected || !Number.isFinite(spectralWidth) || spectralWidth <= 0) return null;
  const /** @type {HTMLCanvasElement} */ canvas = mainCanvasRef.current,
    rect = canvas?.getBoundingClientRect?.();
  if (!canvas || !rect || rect.width <= 0) return null;
  const geom = {
    width: spectralWidth,
    zoomX: viewPort.zoomX,
    offsetX: viewPort.offsetX,
    rectWidth: rect.width,
    canvasWidth: canvas.width
  };
  const start = __f375ForgeSelectionMainPixel(selected.start, geom),
    end = __f375ForgeSelectionMainPixel(selected.end, geom);
  const makeHandle = (/** @type {string} */ edge, /** @type {number | null} */ position) => {
    if (position === null) return null;
    const beginDrag = (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      dragCleanup.current?.();
      const initial = __ForgeNavigatorSample.current();
      if (!initial) return;
      const fixed = edge === "selection-left" ? initial.end : initial.start;
      const onMove = (/** @type {MouseEvent} */ pointer) => {
        const /** @type {HTMLCanvasElement} */ c = mainCanvasRef.current,
          box = c?.getBoundingClientRect?.();
        if (!c || !box || box.width <= 0) return;
        const x = Math.max(0, Math.min(box.width, pointer.clientX - box.left));
        const dataX =
          viewPort.offsetX + (x * c.width) / box.width / Math.max(0.00001, viewPort.zoomX);
        const fraction = Math.max(0, Math.min(1, dataX / spectralWidth));
        const span = __f333NavigatorSampleResize(edge, fixed, fraction);
        __ForgeNavigatorSample.select(span.start, span.end);
      };
      const done = () => {
        dragCleanup.current?.();
        dragCleanup.current = null;
      };
      const onBlur = () => done();
      const cleanup = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", done);
        window.removeEventListener("blur", onBlur);
      };
      dragCleanup.current = cleanup;
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", done);
      window.addEventListener("blur", onBlur);
    };
    return u.jsxs("div", {
      ...(edge === "selection-left"
        ? { "data-forge-main-sample-start": true }
        : { "data-forge-main-sample-end": true }),
      "aria-label": edge === "selection-left" ? "Trim sample start" : "Trim sample end",
      title:
        edge === "selection-left"
          ? "Drag violet triangle to trim sample start"
          : "Drag violet triangle to trim sample end",
      style: {
        position: "absolute",
        top: 0,
        bottom: 0,
        left: position + "px",
        width: "14px",
        transform: "translateX(-50%)",
        cursor: "ew-resize",
        zIndex: 30,
        touchAction: "none"
      },
      onMouseDown: beginDrag,
      children: [
        u.jsx("span", {
          style: {
            pointerEvents: "none",
            position: "absolute",
            left: "50%",
            top: 0,
            bottom: 0,
            width: "1px",
            transform: "translateX(-50%)",
            background: "rgba(192,132,252,.9)"
          }
        }),
        u.jsx("span", {
          style: {
            pointerEvents: "none",
            position: "absolute",
            left: "50%",
            top: 0,
            transform: "translateX(-50%)",
            width: 0,
            height: 0,
            borderLeft: "5px solid transparent",
            borderRight: "5px solid transparent",
            borderTop: "8px solid #d8a0f5"
          }
        })
      ]
    });
  };
  return u.jsxs(P.Fragment, {
    children: [makeHandle("selection-left", start), makeHandle("selection-right", end)]
  });
}
function G5e({ overviewWrapRef: e, overviewCanvasRef: t, viewPort: n, onNavigatorMouseDown: r }) {
  const state = P.useSyncExternalStore(
    __ForgeNavigatorSample.subscribe,
    __ForgeNavigatorSample.snapshot,
    __ForgeNavigatorSample.snapshot
  );
  const selected = __ForgeNavigatorSample.current();
  return u.jsxs("div", {
    className:
      "z-10 border-t border-gray-800 bg-gray-950 px-3 py-2 shadow-[0_-10px_24px_rgba(0,0,0,0.45)]",
    children: [
      u.jsxs("div", {
        className: "flex items-center gap-3 text-[10px] text-gray-500 mb-1.5",
        children: [
          u.jsx("span", { className: "text-cyan-300 font-semibold", children: "Navigator" }),
          u.jsx("button", {
            type: "button",
            onClick: () =>
              pe.getState().setViewPort({ autoFitX: true, spanX: 1, startX: 0, offsetX: 0 }),
            className: "rounded border border-cyan-900 px-2 py-0.5 text-cyan-200",
            "data-forge-fit-drawing": true,
            children: "Whole Drawing"
          }),
          u.jsx("span", {
            children: "Click = playback position · Drag = select sample · Alt+Drag = move"
          }),
          u.jsx("span", {
            title:
              "Violet selection edges trim the sample, also via the matching triangles and lines above the magnified painting. Cyan viewport edges zoom the drawing.",
            children: "Violet trim · Cyan zoom"
          }),
          selected &&
            u.jsx("button", {
              type: "button",
              onClick: __ForgeNavigatorSample.clear,
              className: "rounded border border-violet-800 px-1 text-violet-200",
              title: "Clear sample selection",
              children: "✕"
            }),
          u.jsxs("span", {
            className: "ml-auto font-mono text-gray-400",
            children: ["X ", n.zoomX.toFixed(1), "x"]
          })
        ]
      }),
      u.jsxs("div", {
        ref: e,
        className:
          "relative h-14 min-w-0 rounded-md overflow-hidden border border-gray-800 bg-black cursor-crosshair",
        "data-forge-navigator": "full-drawing",
        style: { width: "100%" },
        onMouseDown: r,
        onMouseMove: (/** @type {Xen.MouseInput} */ event) => {
          const box = event.currentTarget.getBoundingClientRect(),
            geometry = t.current?.__navigatorViewport;
          const pointer = Math.max(0, Math.min(box.width, event.clientX - box.left));
          const sampleEdge = !event.altKey
            ? __f333NavigatorSampleEdgeHit(pointer, box.width, __ForgeNavigatorSample.current())
            : null;
          const mode = geometry ? Z5e(pointer, geometry) : "move";
          event.currentTarget.style.cursor = sampleEdge
            ? "ew-resize"
            : mode === "move"
              ? event.altKey
                ? "grab"
                : "crosshair"
              : "ew-resize";
        },
        children: [
          u.jsx("canvas", {
            ref: t,
            className: "block w-full h-full",
            style: { imageRendering: "pixelated", width: "100%", height: "100%" }
          }),
          selected &&
            u.jsx("div", {
              "data-forge-navigator-sample-selection": true,
              "aria-label": "One-shot sample selection",
              className:
                "pointer-events-none absolute inset-y-0 rounded border-x-2 border-violet-200 bg-violet-400/30",
              style: {
                left: selected.start * 100 + "%",
                width: (selected.end - selected.start) * 100 + "%",
                background: "rgba(167,139,250,0.32)",
                borderLeft: "2px solid rgba(221,214,254,0.96)",
                borderRight: "2px solid rgba(221,214,254,0.96)"
              },
              children:
                state.previewing &&
                Number.isFinite(state.previewDurationSec) &&
                /** @type {number} */ (state.previewDurationSec) > 0
                  ? u.jsx("span", {
                      "data-forge-navigator-region-playhead": true,
                      "aria-hidden": true,
                      className: "forge-navigator-region-sweep",
                      style: { "--forge-region-preview-duration": state.previewDurationSec + "s" },
                      children: u.jsx("span", { className: "forge-navigator-region-playhead" })
                    })
                  : null
            })
        ]
      })
    ]
  });
}
function ZO(/** @type {number} */ e) {
  return Number.isFinite(e) ? Math.max(H5e, Math.min(V5e, e)) : 1;
}
function X5e(/** @type {Xen.WheelInput} */ e) {
  const t = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 160 : e.deltaY;
  return Number.isFinite(t) ? Math.max(-YO, Math.min(YO, t)) : 0;
}
function e_(e) {
  const t = Math.max(1, e.spectralWidth),
    n = Math.max(1, Math.min(t, e.mainCanvasWidth / e.zoomX)),
    r = (e.offsetX / t) * e.containerWidth,
    a = Math.max(e.minWidthPx ?? 10, (n / t) * e.containerWidth);
  return { visibleWidth: n, leftPx: r, widthPx: a, rightPx: r + a };
}
function Y5e(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  return Math.max(0, Math.min(e - t, n));
}
function J5e(e) {
  const t = Math.max(1, Math.min(e.spectralWidth, e.mainCanvasWidth / e.zoomX)),
    n = Math.max(16, e.spectralWidth * 0.015),
    r = e.offsetX,
    a = r + t,
    o = (e.pointerX / e.containerWidth) * e.spectralWidth;
  if (e.mode === "resize-left") {
    const l = Math.max(0, Math.min(o, a - n)),
      c = Math.max(n, a - l),
      d = Math.max(0.1, Math.min(20, e.mainCanvasWidth / c));
    return { offsetX: l, zoomX: d };
  }
  if (e.mode === "resize-right") {
    const l = Math.max(r + n, Math.min(e.spectralWidth, o)),
      c = Math.max(n, l - r);
    return { zoomX: Math.max(0.1, Math.min(20, e.mainCanvasWidth / c)) };
  }
  const i = o - t * 0.5,
    s = Math.max(0, e.spectralWidth - t);
  return { offsetX: Math.max(0, Math.min(s, i)) };
}
function Z5e(/** @type {number} */ e, t, n = U5e) {
  return Math.abs(e - t.leftPx) <= n
    ? "resize-left"
    : Math.abs(e - t.rightPx) <= n
      ? "resize-right"
      : "move";
}
function e4e(/** @type {Xen.Props<'spectralData'>} */ {
  mainCanvasRef: e,
  colorLUTRef: t,
  spectralData: n,
  viewPort: r,
  setViewPort: a,
  renderVersion: o,
  showGrainLayer: i,
  synthMode: s,
  isPlaying: c,
  showPlayheadMarker: d
}) {
  const __forgeShown = P.useContext(__ForgeWorkspaceVisibility),
    p = P.useRef(null),
    f = P.useRef(null),
    b = P.useRef(null),
    sizeRef = P.useRef({ w: 0, h: 0 }),
    gRef = P.useRef(() => {}),
    g = P.useCallback(() => {
      const A = f.current;
      if (!A) return;
      const /** @type {CanvasRenderingContext2D} */ M = A.getContext("2d");
      if (!M) return;
      let v = sizeRef.current.w,
        w = sizeRef.current.h;
      if (v < 2 || w < 2) {
        const box = A.parentElement?.getBoundingClientRect?.();
        if (box && box.width > 0 && box.height > 0) {
          v = Math.max(1, Math.round(box.width));
          w = Math.max(1, Math.round(box.height));
          sizeRef.current = { w: v, h: w };
        } else {
          v = Math.max(1, A.width || 1);
          w = Math.max(1, A.height || 1);
        }
      }
      if (A.width !== v) A.width = v;
      if (A.height !== w) A.height = w;
      const __ovLive = pe.getState(),
        __liveRev = __ovLive.renderVersion,
        cache = __forgeOverviewRaster(
          M,
          A.__fullOverview,
          n,
          __liveRev,
          t.current,
          i || s === "granular",
          v,
          w
        );
      A.__fullOverview = cache;
      if (cache.canvas) M.drawImage(cache.canvas, 0, 0);
      else M.putImageData(cache.pixels, 0, 0);
      const __liveState = __ovLive,
        __liveViewport = __liveState.viewPort,
        l = __liveState.playheadPosition,
        B = e_({
          spectralWidth: n.width,
          mainCanvasWidth: e.current?.width ?? n.width,
          containerWidth: v,
          offsetX: __liveViewport.offsetX,
          zoomX: __liveViewport.zoomX
        }),
        { widthPx: O } = B,
        T = Y5e(v, O, B.leftPx);
      A.__navigatorViewport = B;
      ((M.fillStyle = "rgba(0, 0, 0, 0.28)"),
        M.fillRect(0, 0, T, w),
        M.fillRect(T + O, 0, v - (T + O), w));
      const /** @type {CanvasGradient} */ _ = M.createLinearGradient(T, 0, T + O, 0);
      if (
        (_.addColorStop(0, "rgba(34, 211, 238, 0.18)"),
        _.addColorStop(0.5, "rgba(34, 211, 238, 0.08)"),
        _.addColorStop(1, "rgba(34, 211, 238, 0.18)"),
        (M.fillStyle = _),
        M.fillRect(T, 0, O, w),
        (M.strokeStyle = "rgba(103, 232, 249, 0.95)"),
        (M.lineWidth = 2),
        M.strokeRect(T + 0.5, 0.5, Math.max(1, O - 1), w - 1),
        (M.fillStyle = "rgba(103, 232, 249, 0.95)"),
        M.fillRect(T - 1, 2, 4, w - 4),
        M.fillRect(T + O - 3, 2, 4, w - 4),
        c || d)
      ) {
        const G = l * v;
        ((M.strokeStyle = "rgba(0,255,136,0.95)"),
          (M.lineWidth = 1.5),
          M.beginPath(),
          M.moveTo(G, 0),
          M.lineTo(G, w),
          M.stroke());
      }
    }, [t, c, e, i, d, n, s, r, o]),
    y = P.useCallback(
      (/** @type {number} */ A, M) => {
        const /** @type {HTMLElement} */ v = p.current,
          w = e.current;
        if (!v || !w) return;
        const R = v.getBoundingClientRect(),
          k = Math.max(0, Math.min(R.width, A - R.left));
        a(
          J5e({
            mode: M,
            pointerX: k,
            containerWidth: R.width,
            spectralWidth: n.width,
            mainCanvasWidth: w.width,
            offsetX: r.offsetX,
            zoomX: r.zoomX
          })
        );
      },
      [e, a, n.width, r.offsetX, r.zoomX]
    );
  gRef.current = g;
  P.useEffect(() => {
    if (typeof requestAnimationFrame !== "function") {
      g();
      return;
    }
    const id = requestAnimationFrame(() => {
      gRef.current();
    });
    return () => cancelAnimationFrame(id);
  }, [g, o]);
  /*navigator-bitmap-fit*/ P.useEffect(() => {
    const wrap = p.current,
      bitmap = f.current;
    if (!(wrap instanceof Element) || !bitmap || typeof ResizeObserver !== "function") return;
    let frame = 0;
    const sync = () => {
      const box = wrap.getBoundingClientRect(),
        width = Math.max(1, Math.round(box.width)),
        height = Math.max(1, Math.round(box.height));
      if (!box.width || !box.height) return;
      sizeRef.current = { w: width, h: height };
      if (bitmap.width !== width) bitmap.width = width;
      if (bitmap.height !== height) bitmap.height = height;
      gRef.current();
    };
    const queue = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = 0;
        sync();
      });
    };
    const observer = new ResizeObserver(queue);
    if (wrap instanceof Element) observer.observe(wrap);
    queue();
    return () => {
      observer.disconnect();
      frame && cancelAnimationFrame(frame);
    };
  }, []);
  const x = P.useCallback(
    (/** @type {Xen.ClientPoint} */ A) => {
      if (A.button !== 0) return;
      const /** @type {HTMLElement} */ M = p.current,
        v = e.current;
      if (!M || !v) return;
      const w = M.getBoundingClientRect(),
        R = Math.max(0, Math.min(w.width, A.clientX - w.left)),
        k = e_({
          spectralWidth: n.width,
          mainCanvasWidth: v.width,
          containerWidth: w.width,
          offsetX: r.offsetX,
          zoomX: r.zoomX
        }),
        { leftPx: I } = k,
        E = Z5e(R, k),
        selection = __ForgeNavigatorSample.current(),
        selectionResize = !A.altKey ? __f333NavigatorSampleEdgeHit(R, w.width, selection) : null;
      b.current = {
        mode: E,
        selectionResize,
        fixedRatio: selectionResize
          ? selectionResize === "selection-left"
            ? /** @type {NonNullable<typeof selection>} */ (selection).end
            : /** @type {NonNullable<typeof selection>} */ (selection).start
          : 0,
        select: !A.altKey && !selectionResize && E === "move",
        startRatio: w.width ? R / w.width : 0,
        grabOffsetPx: R - I,
        startLeftPx: I,
        startRightPx: k.rightPx,
        rectWidth: w.width,
        pointerDownX: A.clientX,
        moved: !1
      };
    },
    [e, n.width, r.offsetX, r.zoomX]
  );
  return (
    P.useEffect(() => {
      if (!__forgeShown) {
        b.current = null;
        return;
      }
      /* FORGE-SLEEP-01 */ const ratio = (/** @type {number} */ v) => {
        const R = p.current?.getBoundingClientRect();
        return R && R.width ? Math.max(0, Math.min(1, (v - R.left) / R.width)) : 0;
      };
      const A = (/** @type {MouseEvent} */ v) => {
          const w = b.current;
          if (!w) return;
          if (!w.moved && Math.abs(v.clientX - w.pointerDownX) > 3) w.moved = !0;
          if (!w.moved) return;
          if (w.selectionResize) {
            const span = __f333NavigatorSampleResize(
              w.selectionResize,
              w.fixedRatio,
              ratio(v.clientX)
            );
            __ForgeNavigatorSample.select(span.start, span.end);
          } else if (w.select) __ForgeNavigatorSample.select(w.startRatio, ratio(v.clientX));
          else y(v.clientX, w.mode);
        },
        M = (/** @type {MouseEvent} */ v) => {
          const w = b.current;
          if (!w) return;
          if (!w.moved) {
            if (!w.selectionResize) {
              __ForgeNavigatorSample.clear();
              __f340SeekFromNavigator(ratio(v.clientX));
            }
          } else if (w.selectionResize) {
            const span = __f333NavigatorSampleResize(
              w.selectionResize,
              w.fixedRatio,
              ratio(v.clientX)
            );
            __ForgeNavigatorSample.select(span.start, span.end);
          } else if (w.select) __ForgeNavigatorSample.select(w.startRatio, ratio(v.clientX));
          b.current = null;
        };
      const cancel = () => {
        b.current = null;
      };
      return (
        window.addEventListener("mousemove", A),
        window.addEventListener("mouseup", M),
        window.addEventListener("blur", cancel),
        () => {
          (window.removeEventListener("mousemove", A),
            window.removeEventListener("mouseup", M),
            window.removeEventListener("blur", cancel));
        }
      );
    }, [y, __forgeShown]),
    { overviewWrapRef: p, overviewCanvasRef: f, onNavigatorMouseDown: x, renderOverview: g }
  );
}
function t4e({
  mainCanvasRef: e,
  spectralWidth: t,
  viewPort: n,
  setViewPort: r,
  isPlaying: a,
  renderVersion: i,
  renderMain: s,
  renderOverlay: l,
  renderOverview: ov,
  shouldRedrawOnMove: sm
}) {
  const __forgeVisible = P.useContext(__ForgeWorkspaceVisibility),
    c = P.useRef(/** @type {number | null} */ (null)),
    d = P.useRef(() => {}),
    sRef = P.useRef(s),
    ovRef = P.useRef(null),
    kickRef = P.useRef(/** @type {(() => void) | null} */ (null)),
    followRef = P.useRef({ t, r }),
    movePredRef = P.useRef(sm);
  sRef.current = s;
  ovRef.current = ov;
  followRef.current = { t, r };
  movePredRef.current = sm;
  (P.useEffect(() => {
    d.current = l;
    if (__forgeVisible && !a) kickRef.current?.();
  }, [l, __forgeVisible, a]),
    P.useEffect(() => {
      if (!__forgeVisible) {
        kickRef.current = null;
        return;
      }
      let alive = !0,
        revRaf = 0,
        lastRev = pe.getState().renderVersion;
      const scheduleRev = () => {
        if (!alive || revRaf) return;
        revRaf = requestAnimationFrame(() => {
          revRaf = 0;
          if (!alive) return;
          sRef.current?.();
          ovRef.current?.();
        });
      };
      const unsubRev = pe.subscribe(() => {
        const rv = pe.getState().renderVersion;
        if (rv !== lastRev) {
          lastRev = rv;
          scheduleRev();
        }
      });
      const kick = () => {
        if (!alive || c.current) return;
        c.current = requestAnimationFrame(() => {
          c.current = null;
          if (alive) d.current();
        });
      };
      const onMove = () => {
        if (!movePredRef.current || movePredRef.current()) kick();
      };
      kickRef.current = kick;
      kick();
      if (a) {
        let loopId = 0;
        const f = () => {
          if (!alive) return;
          const p = e.current,
            st = pe.getState();
          if (p && p.width > 0) {
            const vp = st.viewPort,
              { t: sw, r: setVp } = followRef.current,
              fw = Math.max(1, p.width / vp.zoomX),
              mx = Math.max(0, sw - fw),
              gx = st.playheadPosition * sw,
              px = (gx - vp.offsetX) * vp.zoomX,
              mg = Math.max(36, p.width * 0.14);
            if (px < mg || px > p.width - mg) {
              const next = Math.max(0, Math.min(mx, gx - fw * 0.5));
              Math.abs(next - vp.offsetX) > 0.5 && setVp({ offsetX: next });
            }
          }
          d.current();
          ovRef.current?.();
          loopId = requestAnimationFrame(f);
        };
        loopId = requestAnimationFrame(f);
        return () => {
          alive = !1;
          kickRef.current = null;
          unsubRev();
          if (revRaf) {
            cancelAnimationFrame(revRaf);
            revRaf = 0;
          }
          if (c.current) {
            cancelAnimationFrame(c.current);
            c.current = null;
          }
          if (loopId) cancelAnimationFrame(loopId);
        };
      }
      let lastPos = pe.getState().playheadPosition,
        lastMk = pe.getState().showPlayheadMarker;
      const unsub = pe.subscribe(() => {
        const st = pe.getState();
        if (st.playheadPosition !== lastPos || st.showPlayheadMarker !== lastMk) {
          lastPos = st.playheadPosition;
          lastMk = st.showPlayheadMarker;
          kick();
          ovRef.current?.();
        }
      });
      const host = e.current?.parentElement || e.current;
      const moveEvs = ["pointermove", "mousemove"],
        clickEvs = [
          "pointerdown",
          "pointerup",
          "pointerleave",
          "mousedown",
          "mouseup",
          "mouseleave"
        ];
      if (host) {
        for (const ev of moveEvs) host.addEventListener(ev, onMove, { passive: !0 });
        for (const ev of clickEvs) host.addEventListener(ev, kick, { passive: !0 });
      }
      return () => {
        alive = !1;
        kickRef.current = null;
        unsubRev();
        unsub();
        if (revRaf) {
          cancelAnimationFrame(revRaf);
          revRaf = 0;
        }
        if (c.current) {
          cancelAnimationFrame(c.current);
          c.current = null;
        }
        if (host) {
          for (const ev of moveEvs) host.removeEventListener(ev, onMove);
          for (const ev of clickEvs) host.removeEventListener(ev, kick);
        }
      };
    }, [__forgeVisible, a, e]),
    P.useEffect(() => {
      if (__forgeVisible) s();
    }, [s, i, __forgeVisible]));
}
