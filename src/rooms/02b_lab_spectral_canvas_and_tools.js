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
    set(v) {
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
  const output = P.useRef(null),
    redOutput = P.useRef(null),
    latest = P.useRef(frame),
    image = P.useRef(null),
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
      const tint = red.getContext("2d");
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
      scheduled = null,
      sequence = 0,
      buffer = null,
      animation = null,
      swapTimer = null;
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
    function receive(pcm, options) {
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
    for (const [chunkId, getStore] of [
      ["forge-fractalia", () => __Fractalia],
      ["forge-emilia", () => __Emilia]
    ]) {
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
  const ctx = args.canvas.getContext("2d");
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
function __forgeDisplayVisibility(data, field) {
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
      u.jsx("div", { children: "Figur: Energie · schwach → stark" }),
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
  ctx,
  cx,
  cy,
  rx,
  ry,
  eraseMode,
  hideEllipse,
  showGrain,
  grainSize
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
function __xenForgeGetStampCanvas(n, c, d, p, f, b, g, M, ne, ee, ie, de) {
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
  const ctx = canvas.getContext("2d");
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

function N5e({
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
  const N = e.getContext("2d");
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
        oe = N.createLinearGradient(ie, 0, de, 0);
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
  const boxRef = P.useRef(null),
    txtRef = P.useRef(null);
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
function __f333NavigatorSampleEdgeHit(x, width, selected, zone = 9) {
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
function __f333NavigatorSampleResize(edge, opposite, pointer) {
  const minWidth = 0.003;
  const fixed = Math.max(0, Math.min(1, Number.isFinite(opposite) ? opposite : 0));
  const p = Math.max(0, Math.min(1, Number.isFinite(pointer) ? pointer : fixed));
  return edge === "selection-left"
    ? { start: Math.max(0, Math.min(fixed - minWidth, p)), end: fixed }
    : { start: fixed, end: Math.min(1, Math.max(fixed + minWidth, p)) };
}
function __f375ForgeSelectionMainPixel(fraction, geometry) {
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
    dragCleanup = P.useRef(null);
  P.useEffect(
    () => () => {
      dragCleanup.current?.();
      dragCleanup.current = null;
    },
    []
  );
  if (!selected || !Number.isFinite(spectralWidth) || spectralWidth <= 0) return null;
  const canvas = mainCanvasRef.current,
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
  const makeHandle = (edge, position) => {
    if (position === null) return null;
    const beginDrag = (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      dragCleanup.current?.();
      const initial = __ForgeNavigatorSample.current();
      if (!initial) return;
      const fixed = edge === "selection-left" ? initial.end : initial.start;
      const onMove = (pointer) => {
        const c = mainCanvasRef.current,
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
        onMouseMove: (event) => {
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
                state.previewDurationSec > 0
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
function ZO(e) {
  return Number.isFinite(e) ? Math.max(H5e, Math.min(V5e, e)) : 1;
}
function X5e(e) {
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
function Y5e(e, t, n) {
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
function Z5e(e, t, n = U5e) {
  return Math.abs(e - t.leftPx) <= n
    ? "resize-left"
    : Math.abs(e - t.rightPx) <= n
      ? "resize-right"
      : "move";
}
function e4e({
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
      const M = A.getContext("2d");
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
      const _ = M.createLinearGradient(T, 0, T + O, 0);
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
      (A, M) => {
        const v = p.current,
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
    (A) => {
      if (A.button !== 0) return;
      const M = p.current,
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
            ? selection.end
            : selection.start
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
      /* FORGE-SLEEP-01 */ const ratio = (v) => {
        const R = p.current?.getBoundingClientRect();
        return R && R.width ? Math.max(0, Math.min(1, (v - R.left) / R.width)) : 0;
      };
      const A = (v) => {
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
        M = (v) => {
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
    c = P.useRef(null),
    d = P.useRef(() => {}),
    sRef = P.useRef(s),
    ovRef = P.useRef(null),
    kickRef = P.useRef(null),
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
function __forgeResizeViewportProjection(view, previous, size, spectralWidth, spectralHeight) {
  if (!size || size.width <= 0 || size.height <= 0) return view;
  let next = { ...view };
  if (Number.isFinite(view.spanX) || view.autoFitX) {
    const span = view.autoFitX ? 1 : Math.max(0.005, Math.min(1, view.spanX || 1)),
      start = Math.max(0, Math.min(1 - span, view.startX || 0));
    next = {
      ...next,
      zoomX: size.width / (spectralWidth * span),
      offsetX: start * spectralWidth,
      spanX: span,
      startX: start,
      autoFitX: span >= 0.999999
    };
  } else if (previous?.width > 0)
    next.zoomX = Math.max(0.001, (view.zoomX * size.width) / previous.width);
  else
    next = {
      ...next,
      zoomX: size.width / spectralWidth,
      offsetX: 0,
      spanX: 1,
      startX: 0,
      autoFitX: true
    };
  if (view.autoFitY) next = { ...next, zoomY: size.height / spectralHeight, offsetY: 0 };
  else if (previous?.height > 0 && previous.height !== size.height)
    next.zoomY = Math.max(0.001, (view.zoomY * size.height) / previous.height);
  else if (
    !previous?.height &&
    Math.abs((view.zoomY || 1) - 1) < 0.001 &&
    Math.abs(view.offsetY || 0) < 0.001
  )
    next.zoomY = size.height / spectralHeight;
  return __forgeClampHorizontalViewport(next, size.width, spectralWidth);
}
function __forgeClampHorizontalViewport(view, canvasWidth, spectralWidth) {
  const width = Math.max(1, canvasWidth),
    spectral = Math.max(1, spectralWidth),
    span = Number.isFinite(view.spanX)
      ? Math.max(0.005, Math.min(1, view.autoFitX ? 1 : view.spanX))
      : null;
  const zoom = span
      ? width / (spectral * span)
      : Math.max(Number.isFinite(view.zoomX) && view.zoomX > 0 ? view.zoomX : 1, width / spectral),
    offset = span ? (view.startX || 0) * spectral : view.offsetX || 0;
  return {
    ...view,
    zoomX: zoom,
    offsetX: Math.max(0, Math.min(offset, Math.max(0, spectral - width / zoom)))
  };
}
function n4e({
  containerRef,
  mainCanvasRef,
  overlayCanvasRef,
  spectralWidth,
  spectralHeight,
  setViewPort,
  renderMain,
  autoFitY = false,
  viewZoomY = 1,
  viewPort,
  isCarrierCanvas = false
}) {
  const previous = P.useRef({ width: 0, height: 0 });
  const sync = P.useCallback(() => {
    const area = containerRef.current,
      canvas = mainCanvasRef.current,
      overlay = overlayCanvasRef.current;
    if (!area || !canvas || !overlay) return;
    const box = area.getBoundingClientRect(),
      size = { width: Math.floor(box.width), height: Math.floor(box.height) };
    if (size.width < 1 || size.height < 1) return;
    const current = pe.getState().viewPort,
      next = __forgeResizeViewportProjection(
        current,
        previous.current,
        size,
        spectralWidth,
        spectralHeight
      );
    previous.current = size;
    for (const bitmap of [canvas, overlay]) {
      if (bitmap.width !== size.width) bitmap.width = size.width;
      if (bitmap.height !== size.height) bitmap.height = size.height;
    }
    if (isCarrierCanvas && typeof __xenSetForgeCanvasViewport === "function")
      __xenSetForgeCanvasViewport(canvas, size.width);
    if (
      ["zoomX", "zoomY", "offsetX", "offsetY", "spanX", "startX", "autoFitX"].some((k) =>
        typeof next[k] === "number"
          ? Math.abs((current[k] ?? -1) - next[k]) > 0.00001
          : next[k] !== current[k]
      )
    )
      setViewPort(next);
    renderMain(next);
  }, [
    containerRef,
    mainCanvasRef,
    overlayCanvasRef,
    spectralWidth,
    spectralHeight,
    setViewPort,
    renderMain,
    isCarrierCanvas
  ]);
  P.useLayoutEffect(() => {
    sync();
  }, [sync, autoFitY, viewZoomY, viewPort?.spanX, viewPort?.startX, viewPort?.autoFitX]);
  P.useEffect(() => {
    if (!isCarrierCanvas) return;
    const canvas = mainCanvasRef.current;
    if (canvas && typeof __xenSetForgeCanvasViewport === "function")
      __xenSetForgeCanvasViewport(canvas, canvas.width);
    return () => {
      if (typeof __xenClearForgeCanvasViewport === "function")
        __xenClearForgeCanvasViewport(canvas);
    };
  }, [isCarrierCanvas, mainCanvasRef]);
  P.useEffect(() => {
    const area = containerRef.current;
    if (!(area instanceof Element) || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(sync);
    observer.observe(area);
    return () => observer.disconnect();
  }, [containerRef, sync]);
}
function __f35616StampBoundary(clientX, clientY, canvas, toCell, width, height, farEdge) {
  const rect = canvas?.getBoundingClientRect?.();
  if (!rect) return { x: 0, y: 0 };
  const x = Math.max(
    rect.left,
    Math.min(rect.right, Number.isFinite(clientX) ? clientX : rect.left)
  );
  const y = Math.max(
    rect.top,
    Math.min(rect.bottom, Number.isFinite(clientY) ? clientY : rect.top)
  );
  const cell = toCell(x, y);
  const endX = farEdge ? Math.max(0, width) : Math.max(0, width - 1);
  const endY = farEdge ? Math.max(0, height) : Math.max(0, height - 1);
  return {
    x: Math.max(0, Math.min(endX, Math.floor(Number(cell.x) || 0))),
    y: Math.max(0, Math.min(endY, Math.floor(Number(cell.y) || 0)))
  };
}
function r4e({ variant: e = "legacy", forge3Lens: t = "hear", showTraceLayer: n = !1 }) {
  const __forgeShown = P.useContext(__ForgeWorkspaceVisibility);
  P.useEffect(() => {
    if (e !== "forge3") return;
    if (__forgeWorkspaceVisible) __F352Runtime.attach();
    return () => __deactivateForgeWorkspace();
  }, [e]);
  const needsVisibility = e === "forge3" && t !== "hear",
    r = P.useRef(null),
    a = P.useRef(null),
    staticOverlayRef = P.useRef(null),
    o = P.useRef(null),
    i = P.useRef(!1),
    s = P.useRef(null),
    l = P.useRef(!1),
    c = P.useRef(null),
    d = P.useRef(null),
    p = P.useRef(!1),
    f = P.useRef(null),
    b = P.useRef(null),
    spriteRef = P.useRef(null),
    hitLayerRef = P.useRef(null),
    dragRafRef = P.useRef(0),
    pendingDragRef = P.useRef(null),
    dragStepRef = P.useRef(null),
    rectCacheRef = P.useRef({ rect: null, at: 0 }),
    hoverBusRef = P.useRef({ current: null, listeners: new Set() }),
    [x, A] = P.useState(null),
    M = pe((be) => be.spectralData),
    v = pe((be) => be.viewPort),
    w = pe((be) => be.setViewPort),
    R = pe((be) => be.activeTool),
    k = pe((be) => be.toolSettings),
    I = qr(R, k),
    E = pe((be) => (needsVisibility ? be.renderVersion : 0)),
    F = pe((be) => be.triggerRender),
    L = pe((be) => be.setAudioBufferDirty),
    B = pe((be) => be.pushUndo),
    O = pe((be) => be.colorMapName),
    _ = pe((be) => be.isPlaying),
    G = pe((be) => be.showPlayheadMarker),
    j = pe((be) => be.lineStart),
    N = pe((be) => be.setLineStart),
    W = pe((be) => be.waveformMix),
    V = pe((be) => be.showGrainLayer),
    U = pe((be) => be.synthMode),
    H = pe((be) => be.materialExport),
    q = pe((be) => be.carrierDonorV2.skeleton),
    K = pe((be) => be.carrierDonorV2.continuityGraph),
    Y = pe((be) => be.carrierDonorV2.bindingPreview),
    J = pe((be) => be.carrierDonorV2.overlayVisible),
    Z = pe((be) => be.carrierDonorV2.continuityOverlayVisible),
    te = pe((be) => be.carrierDonorV2.bindingOverlayVisible),
    X = pe((be) => be.carrierDonorV2.freshness),
    Q = pe((be) => be.sourceAsset),
    ne = pe((be) => be.forge3EditTarget),
    ee = ys();
  // Only the Body and Source lenses sample these masks. The Hear lens can paint
  // without allocating and scanning two full spectral fields on each revision.
  const ie = P.useMemo(
      () => (needsVisibility ? __forgeDisplayVisibility(M, ee) : null),
      [needsVisibility, M, ee, Q, E]
    ),
    de = ie?.active ?? null,
    oe = ie?.trace ?? null,
    ue = pe((be) => be.stampData),
    fe = pe((be) => be.stampScaleX),
    he = pe((be) => be.stampScaleY),
    re = pe((be) => be.stampRotation),
    le = pe((be) => be.stampFlipX),
    Ae = pe((be) => be.stampFlipY),
    ce = pe((be) => be.stampPhase),
    ge = pe((be) => be.setStampData),
    Ce = pe((be) => be.setStampScale),
    Re = pe((be) => be.setStampPhase),
    se = pe((be) => be.stampSelStart),
    xe = pe((be) => be.setStampSelStart),
    Be = pe((be) => be.setGuideMarker),
    Ie = P.useRef(bE(xO[O]));
  (P.useEffect(() => {
    Ie.current = bE(xO[O]);
  }, [O]),
    P.useEffect(() => {
      e === "forge3" &&
        ee.ensureInitialized(M, pe.getState().sourceAssetContext === "forge3_main" ? Q : null);
    }, [e, M, Q, ee]));
  P.useEffect(() => {
    const inv = () => {
      rectCacheRef.current.rect = null;
    };
    window.addEventListener("resize", inv, { passive: !0 });
    window.addEventListener("scroll", inv, { passive: !0, capture: !0 });
    let ro = null;
    if (o.current instanceof Element && typeof ResizeObserver === "function") {
      ro = new ResizeObserver(inv);
      ro.observe(o.current);
    }
    return () => {
      window.removeEventListener("resize", inv);
      window.removeEventListener("scroll", inv, !0);
      ro?.disconnect();
    };
  }, []);
  const getCanvasRect = P.useCallback(() => {
    const Je = r.current;
    if (!Je) return null;
    const now = performance.now(),
      rc = rectCacheRef.current;
    if (rc.rect && rc.rect.width > 0 && rc.rect.height > 0 && now - rc.at < 1200) return rc.rect;
    const box = Je.getBoundingClientRect();
    rc.rect = box;
    rc.at = now;
    return box;
  }, []);
  const cursorSpec = P.useMemo(
      () =>
        __xenForgeResolveCursor({
          brushSize: I.brushSize,
          zoomX: v.zoomX,
          zoomY: v.zoomY,
          eraseMode: I.eraseMode,
          hideEllipse: R === "stamp" && ce === "selecting",
          showGrain: U === "granular" || V,
          grainSize: I.grainSize
        }),
      [I.brushSize, I.eraseMode, I.grainSize, v.zoomX, v.zoomY, R, ce, U, V]
    ),
    cursorSpecRef = P.useRef(cursorSpec);
  cursorSpecRef.current = cursorSpec;
  P.useLayoutEffect(
    () => __xenForgeMountSprite(spriteRef.current, cursorSpec, d.current),
    [cursorSpec]
  );
  const Qe =
      e === "forge3" &&
      !!Q &&
      pe.getState().sourceAssetContext === "forge3_main" &&
      ne === "linked_body",
    Ne = P.useCallback(
      (be, ve, rectHint = null) => {
        const Oe = rectHint || getCanvasRect();
        if (!Oe) return { x: 0, y: 0 };
        const Xe = be - Oe.left,
          it = ve - Oe.top,
          Ze = Math.floor(Xe / v.zoomX + v.offsetX),
          st = Math.floor(it / v.zoomY + v.offsetY);
        return { x: Ze, y: st };
      },
      [v, getCanvasRect]
    ),
    guideLayout = P.useMemo(() => {
      const be = Math.max(1, H.bars || 1),
        ve = M.width / be,
        Je = (H.guideMarkers || []).filter((Oe) => Number.isFinite(Oe));
      return { safeBars: be, barWidthData: ve, guideMarkers: Je };
    }, [H.bars, H.guideMarkers, M.width]),
    Ye = P.useCallback(
      (be, ve) => {
        const Oe = getCanvasRect();
        if (!Oe) return null;
        const Xe = be - Oe.left,
          it = ve - Oe.top;
        if (it < 0 || it > 18) return null;
        const { safeBars: Ze, barWidthData: st, guideMarkers: ht } = guideLayout;
        if (ht.length === 0) return null;
        let ft = null;
        for (let Ot = 0; Ot < Ze; Ot++) {
          const un = Ot * st;
          for (let Xt = 0; Xt < ht.length; Xt++) {
            const fn = (un + ht[Xt] * st - v.offsetX) * v.zoomX,
              Ut = Math.abs(fn - Xe);
            Ut > 10 ||
              ((!ft || Ut < ft.distance) && (ft = { markerIndex: Xt, barIndex: Ot, distance: Ut }));
          }
        }
        return ft;
      },
      [guideLayout, v.offsetX, v.zoomX, getCanvasRect]
    ),
    Ve = P.useCallback(
      (be) => {
        const ve = r.current;
        ve &&
          D5e({
            canvas: ve,
            spectralData: M,
            renderVersion: pe.getState().renderVersion,
            viewPort: be ?? v,
            colorLut: Ie.current,
            showGrain: V || U === "granular",
            variant: e,
            forge3Lens: t,
            forge3Field: ee,
            activeVisibilityMask: de,
            traceVisibilityMask: oe,
            showTraceLayer: n
          });
      },
      [M, v, V, U, e, t, ee, de, oe, n]
    ),
    tt = P.useMemo(() => {
      const be = new Map();
      if (!q) return be;
      for (const ve of q.anchorsByTime) for (const Je of ve) be.set(Je.id, Je);
      return be;
    }, [q]),
    dt = P.useMemo(() => {
      const be = new Map();
      for (const ve of Y) be.set(ve.carrierAnchorId, ve);
      return be;
    }, [Y]),
    gt = P.useMemo(
      () =>
        J
          ? X.skeletonMeta.status === "dirty"
            ? "Carrier overlay still shows the previous analysis — updating."
            : te && X.bindingMeta.status === "dirty"
              ? "Assignment rings still show the previous mapping — updating."
              : Z && X.continuityMeta.status === "dirty"
                ? "Continuity lines still show the previous carrier reading — updating."
                : ""
          : "",
      [J, te, Z, X]
    );
  function Ge(be, ve) {
    const Je = pe.getState().viewPort;
    return { x: Math.floor(be / Je.zoomX + Je.offsetX), y: Math.floor(ve / Je.zoomY + Je.offsetY) };
  }
  const Te = P.useCallback(() => {
    const __st = pe.getState();
    N5e({
      canvas: a.current,
      staticCanvas: staticOverlayRef.current,
      viewPort: __st.viewPort,
      spectralData: M,
      activeTool: R,
      lineStart: j,
      toolSettings: I,
      stampPhase: ce,
      stampSelStart: se,
      stampSelEnd: f.current,
      stampData: ue,
      stampScaleX: fe,
      stampScaleY: he,
      stampRotation: re,
      stampFlipX: le,
      stampFlipY: Ae,
      mousePos: d.current,
      guideDragMarkerIndex: b.current?.markerIndex ?? null,
      guideLayout,
      colorLut: Ie.current,
      showGrainLayer: V,
      synthMode: U,
      showPlayheadMarker: __st.showPlayheadMarker,
      isPlaying: __st.isPlaying,
      playheadPosition: __st.playheadPosition,
      showCarrierDonorV2Overlay: J,
      showCarrierDonorV2ContinuityOverlay: Z,
      showCarrierDonorV2BindingOverlay: te,
      carrierDonorV2Skeleton: q,
      carrierDonorV2ContinuityGraph: K,
      carrierAnchorMap: tt,
      carrierBindingMap: dt,
      v2OverlayWarning: gt,
      screenToDataFromScreen: Ge,
      skipCursor: !0
    });
  }, [
    v,
    M,
    R,
    j,
    I,
    ce,
    se,
    ue,
    fe,
    he,
    re,
    le,
    Ae,
    V,
    U,
    guideLayout,
    G,
    _,
    J,
    Z,
    te,
    q,
    K,
    tt,
    dt,
    gt
  ]);
  const shouldRedrawOverlayOnMove = P.useCallback(() => {
    if (b.current) return !0;
    if (R === "line" && j) return !0;
    if (R === "stamp" && (ce === "selecting" || ce === "stamping")) return !0;
    return !1;
  }, [R, j, ce]);
  const {
    overviewWrapRef: rt,
    overviewCanvasRef: lt,
    onNavigatorMouseDown: ut,
    renderOverview: __ovDraw
  } = e4e({
    mainCanvasRef: r,
    colorLUTRef: Ie,
    spectralData: M,
    viewPort: v,
    setViewPort: w,
    renderVersion: E,
    showGrainLayer: V,
    synthMode: U,
    isPlaying: _,
    showPlayheadMarker: G
  });
  t4e({
    mainCanvasRef: r,
    spectralWidth: M.width,
    viewPort: v,
    setViewPort: w,
    isPlaying: _,
    renderVersion: E,
    renderMain: Ve,
    renderOverlay: Te,
    renderOverview: __ovDraw,
    shouldRedrawOnMove: shouldRedrawOverlayOnMove
  });
  n4e({
    containerRef: o,
    mainCanvasRef: r,
    overlayCanvasRef: a,
    spectralWidth: M.width,
    spectralHeight: M.height,
    setViewPort: w,
    renderMain: Ve,
    autoFitY: !!v.autoFitY,
    viewZoomY: v.zoomY,
    viewPort: v,
    isCarrierCanvas: e === "forge3"
  });
  P.useEffect(() => {
    const canvas = r.current;
    if (!canvas || canvas.width < 2) return;
    const current = pe.getState().viewPort,
      next = __forgeClampHorizontalViewport(current, canvas.width, M.width);
    if (
      Math.abs(next.zoomX - current.zoomX) > 0.0001 ||
      Math.abs(next.offsetX - current.offsetX) > 0.0001
    )
      w({ zoomX: next.zoomX, offsetX: next.offsetX });
  }, [M.width, v.zoomX, v.offsetX, v.spanX, v.startX, v.autoFitX, w]);
  const at = P.useCallback(
      (be, ve, Je, Oe = "reseed") => {
        e === "forge3" && ee.syncRegionFromSpectralData(M, be, ve, Je, Oe);
      },
      [e, ee, M]
    ),
    qe = P.useCallback(
      (be) => {
        I5e({
          spectralData: M,
          activeTool: R,
          defaultBrushSize: I.brushSize ?? 1,
          dirty: be,
          ports: {
            invalidateAudioBuffer: () => xt.invalidateBuffer(),
            setAudioBufferDirty: L,
            triggerRender: () =>
              F(__forgeBoundedDisplayBrushes.has(R) && !Qe ? { grid: M, dirty: be } : undefined)
          }
        });
      },
      [R, I.brushSize, M, L, F, Qe]
    ),
    mt = P.useCallback(
      (be, ve) => {
        (F5e({
          activeTool: R,
          spectralData: M,
          settings: I,
          forge3Mode: e === "forge3",
          bodyLinkedMode: Qe,
          sourceAsset: Q,
          forge3Field: ee,
          syncForge3Region: at,
          x: be,
          y: ve
        }),
          qe({ x: be, y: ve, radius: I.brushSize, reason: `spectral-forge-${R}-paint` }));
      },
      [R, Qe, ee, Q, I, M, at, qe, e]
    ),
    It = P.useCallback(
      (be) => {
        if (be.button === 0) {
          const Je = Ye(be.clientX, be.clientY);
          if (Je) {
            b.current = { markerIndex: Je.markerIndex, barIndex: Je.barIndex };
            return;
          }
        }
        if (be.button === 1 || (be.button === 0 && be.altKey)) {
          ((l.current = !0),
            (c.current = { x: be.clientX, y: be.clientY, ox: v.offsetX, oy: v.offsetY }));
          return;
        }
        if (be.button !== 0) return;
        const ve = Ne(be.clientX, be.clientY);
        if (R === "stamp") {
          if (ce === "idle" || ce === "selecting") {
            const stampStart = __f35616StampBoundary(
              be.clientX,
              be.clientY,
              r.current,
              Ne,
              M.width,
              M.height,
              !1
            );
            (xe(stampStart), Re("selecting"), (p.current = !0), (f.current = stampStart));
            return;
          }
          if (ce === "stamping" && ue) {
            (B(),
              M.pasteStamp(ve.x, ve.y, ue, I.intensity, I.eraseMode, {
                scaleX: fe,
                scaleY: he,
                rotation: re,
                flipX: le,
                flipY: Ae
              }),
              Qe
                ? (ee.pasteCapturedStampMetadata(M, ue, ve.x, ve.y, I.intensity, I.eraseMode, {
                    scaleX: fe,
                    scaleY: he,
                    rotation: re,
                    flipX: le,
                    flipY: Ae
                  }),
                  at(ve.x, ve.y, Math.max(ue.width, ue.height) * 0.6, "preserve"))
                : at(ve.x, ve.y, Math.max(ue.width, ue.height) * 0.6),
              qe({
                x: ve.x,
                y: ve.y,
                radius: Math.max(ue.width, ue.height) * Math.max(fe, he, 1) * 0.6,
                reason: "spectral-forge-stamp-paste"
              }));
            return;
          }
          return;
        }
        if (R === "line") {
          if (!j) N(ve);
          else {
            B();
            const { brushSize: Je, intensity: Oe, hardness: Xe, eraseMode: it, grainSize: Ze } = I;
            (M.drawLine(j.x, j.y, ve.x, ve.y, Je, Oe, Xe, "brush", it, 0.3, Ze),
              e === "forge3" && at(ve.x, ve.y, Je),
              qe({
                x0: Math.min(j.x, ve.x) - Je,
                x1: Math.max(j.x, ve.x) + Je,
                y0: Math.min(j.y, ve.y) - Je,
                y1: Math.max(j.y, ve.y) + Je,
                reason: "spectral-forge-line-edit"
              }),
              N(null));
          }
          return;
        }
        if (R === "morph") {
          ((i.current = !0),
            (s.current = ve),
            B(),
            I.morphMode !== "push" &&
              (e === "forge3" && Q
                ? (ee.applyMorph(M, ve.x, ve.y, I.brushSize, I.intensity, I.morphMode, 0, 0),
                  at(ve.x, ve.y, I.brushSize, "preserve"))
                : (M.applyMorph(ve.x, ve.y, I.brushSize, I.intensity, I.morphMode, 0, 0),
                  e === "forge3" && at(ve.x, ve.y, I.brushSize)),
              qe({ x: ve.x, y: ve.y, radius: I.brushSize, reason: "spectral-forge-morph-edit" })));
          return;
        }
        if (R === "smudge") {
          ((i.current = !0),
            (s.current = ve),
            B(),
            M.applySmudge(ve.x, ve.y, I.brushSize, I.intensity * 0.6, 0, 0, I.grainSize),
            e === "forge3" && at(ve.x, ve.y, I.brushSize),
            qe({ x: ve.x, y: ve.y, radius: I.brushSize, reason: "spectral-forge-smudge-edit" }));
          return;
        }
        ((i.current = !0), (s.current = ve), B(), mt(ve.x, ve.y));
      },
      [Ne, R, Qe, j, N, B, mt, I, M, qe, v, ce, ue, fe, he, re, le, Ae, xe, Re, ge, Ye, ee, at, e]
    ),
    Ct = P.useCallback(
      (be) => {
        const Je = getCanvasRect();
        if (!Je) return;
        const sx = be.clientX - Je.left,
          sy = be.clientY - Je.top;
        d.current = { sx, sy };
        const cs = cursorSpecRef.current,
          sp = spriteRef.current;
        if (sp && cs.mode === "sprite") {
          if (sp.width <= 1 || sp.height <= 1) __xenForgeMountSprite(sp, cs, d.current);
          sp.style.transform = `translate3d(${(sx - cs.half).toFixed(1)}px,${(sy - cs.half).toFixed(1)}px,0)`;
          if (sp.style.display !== "block") sp.style.display = "block";
        }
        const Oe = Ne(be.clientX, be.clientY, Je),
          Xe = hs(Oe.y, M.height) * __f3565PitchRatio(),
          it = (Oe.x / M.width) * Ar;
        if (e === "forge3") __XenForgePitchHeaderState.update(Xe, M.height);
        else {
          const hi = {
            freq: Math.round(Xe * 10) / 10,
            time: Math.round(it * 1e3) / 1e3,
            note: NFe(Xe)
          };
          hoverBusRef.current.current = hi;
          hoverBusRef.current.listeners.forEach((fn) => fn(hi));
          x && A(null);
        }
        if (b.current) {
          const { barWidthData: st, guideMarkers: ht } = guideLayout,
            ft = b.current,
            Ot = ft.barIndex * st,
            un = (Oe.x - Ot) / Math.max(1, st),
            Xt = ft.markerIndex === 0 ? 0 : (ht[ft.markerIndex - 1] ?? 0),
            hn = ft.markerIndex === ht.length - 1 ? 1 : (ht[ft.markerIndex + 1] ?? 1),
            fn = 1 / (Math.max(1, H.guideSegments) * 8),
            Ut = Math.max(Xt + fn, Math.min(hn - fn, un));
          Be(ft.markerIndex, Ut);
          return;
        }
        if (p.current && R === "stamp") {
          f.current = __f35616StampBoundary(
            be.clientX,
            be.clientY,
            r.current,
            Ne,
            M.width,
            M.height,
            !0
          );
          return;
        }
        if (l.current && c.current) {
          const st = (be.clientX - c.current.x) / v.zoomX,
            ht = (be.clientY - c.current.y) / v.zoomY;
          w({
            offsetX: Math.max(0, c.current.ox - st),
            offsetY: Math.max(0, c.current.oy - ht),
            autoFitY: false
          });
          return;
        }
        if (!i.current) return;
        const runDragStep = (Oe) => {
          const Ze = s.current;
          if (Ze) {
            const {
                brushSize: st,
                intensity: ht,
                hardness: ft,
                eraseMode: Ot,
                sprayDensity: un,
                grainSize: Xt
              } = I,
              hn = Oe.x - Ze.x,
              fn = Oe.y - Ze.y,
              Ut = Math.max(Math.abs(hn), Math.abs(fn), 1),
              He = Math.max(1, Math.floor(Math.max(1, st) * 0.35));
            if (R === "morph") {
              const _e = Oe.x - Ze.x,
                ot = Oe.y - Ze.y;
              Qe
                ? ee.applyMorph(M, Oe.x, Oe.y, st, ht, I.morphMode, _e, ot)
                : M.applyMorph(Oe.x, Oe.y, st, ht, I.morphMode, _e, ot);
            } else if (R === "smudge") {
              const _e = Oe.x - Ze.x,
                ot = Oe.y - Ze.y;
              M.applySmudge(Oe.x, Oe.y, st, ht, _e, ot, Xt);
            } else if (R === "dodgeBurn")
              for (let _e = 0; _e <= Ut; _e += He) {
                const ot = _e / Ut,
                  kt = Math.round(Ze.x + hn * ot),
                  Ke = Math.round(Ze.y + fn * ot);
                M.applyDodgeBurn(kt, Ke, st, ht, ft, Ot, Xt);
              }
            else if (R === "blurSharpen")
              for (let _e = 0; _e <= Ut; _e += He) {
                const ot = _e / Ut,
                  kt = Math.round(Ze.x + hn * ot),
                  Ke = Math.round(Ze.y + fn * ot);
                M.applyBlurSharpen(kt, Ke, st, ht, ft, Ot);
              }
            else if (R === "delaySmear")
              for (let _e = 0; _e <= Ut; _e += He) {
                const ot = _e / Ut,
                  kt = Math.round(Ze.x + hn * ot),
                  Ke = Math.round(Ze.y + fn * ot);
                M.applyDelaySmear(kt, Ke, st, ht, ft, Ot, Xt);
              }
            else if (R === "threshold")
              for (let _e = 0; _e <= Ut; _e += He) {
                const ot = _e / Ut,
                  kt = Math.round(Ze.x + hn * ot),
                  Ke = Math.round(Ze.y + fn * ot);
                M.applyThresholdBrush(kt, Ke, st, ht, ft, Ot, Xt);
              }
            else if (R === "sourceTrace") {
              const _e = Q?.analysisCache;
              if (_e) {
                for (let ot = 0; ot <= Ut; ot += He) {
                  const kt = ot / Ut,
                    Ke = Math.round(Ze.x + hn * kt),
                    Mt = Math.round(Ze.y + fn * kt);
                  (M.applySourceTrace(
                    Ke,
                    Mt,
                    st,
                    ht,
                    ft,
                    _e.data,
                    _e.width,
                    _e.height,
                    _e.transientEnvelope,
                    Ot,
                    Xt
                  ),
                    Qe && Q && ee.applySourceTraceMetadata(M, Q, Ke, Mt, st, ht, ft, Ot));
                }
                /* The shared drag tail reseeds unlinked fields once. Linked traces still
   need their original reseed before the distinct preserve pass. */
                if (Qe) at(Oe.x, Oe.y, st);
              }
            } else if (R === "harmonicBrush")
              for (let _e = 0; _e <= Ut; _e += He) {
                const ot = _e / Ut,
                  kt = Math.round(Ze.x + hn * ot),
                  Ke = Math.round(Ze.y + fn * ot);
                M.applyHarmonicBrush(
                  kt,
                  Ke,
                  st,
                  ht * 0.5,
                  ft,
                  I.numHarmonics,
                  I.harmonicDecay,
                  M.height,
                  Ot,
                  Xt
                );
              }
            else if (R === "formant")
              for (let _e = 0; _e <= Ut; _e += He) {
                const ot = _e / Ut,
                  kt = Math.round(Ze.x + hn * ot),
                  Ke = Math.round(Ze.y + fn * ot);
                M.applyFormantStamp(kt, Ke, I.formantVowel, ht, M.height, st, Ot, Xt);
              }
            else if (R === "noiseBrush")
              for (let _e = 0; _e <= Ut; _e += He) {
                const ot = _e / Ut,
                  kt = Math.round(Ze.x + hn * ot),
                  Ke = Math.round(Ze.y + fn * ot);
                M.applyNoiseBrush(kt, Ke, st, ht, Ot, Xt);
              }
            else if (R === "hardBrush")
              if (Qe)
                for (let _e = 0; _e <= Ut; _e += He) {
                  const ot = _e / Ut,
                    kt = Math.round(Ze.x + hn * ot),
                    Ke = Math.round(Ze.y + fn * ot);
                  ee.applySteinmetz(M, kt, Ke, st, ht, Ot, Xt);
                }
              else M.drawLine(Ze.x, Ze.y, Oe.x, Oe.y, st, ht, 1, "brush", Ot, un, Xt);
            else
              R === "spray"
                ? M.drawLine(Ze.x, Ze.y, Oe.x, Oe.y, st, ht, ft, "spray", Ot, un, Xt)
                : M.drawLine(Ze.x, Ze.y, Oe.x, Oe.y, st, ht, ft, "brush", Ot, un, Xt);
            if (e === "forge3") {
              const _e =
                (R === "morph" && Qe) || (R === "sourceTrace" && Qe) || (R === "hardBrush" && Qe)
                  ? "preserve"
                  : "reseed";
              at(Oe.x, Oe.y, st, _e);
            }
            qe({
              x0: Math.min(Ze.x, Oe.x) - st,
              x1: Math.max(Ze.x, Oe.x) + st,
              y0: Math.min(Ze.y, Oe.y) - st,
              y1: Math.max(Ze.y, Oe.y) + st,
              reason: `spectral-forge-${R}-drag`
            });
          }
          s.current = Oe;
        };
        dragStepRef.current = runDragStep;
        pendingDragRef.current = Oe;
        if (typeof requestAnimationFrame !== "function") {
          pendingDragRef.current = null;
          runDragStep(Oe);
        } else if (!dragRafRef.current) {
          dragRafRef.current = requestAnimationFrame(() => {
            dragRafRef.current = 0;
            const next = pendingDragRef.current;
            pendingDragRef.current = null;
            if (next && i.current && dragStepRef.current) dragStepRef.current(next);
          });
        }
      },
      [
        getCanvasRect,
        Ne,
        v,
        w,
        R,
        Qe,
        Q,
        I,
        M,
        qe,
        guideLayout,
        H.guideSegments,
        Be,
        ee,
        at,
        e,
        x,
        t
      ]
    ),
    St = P.useCallback(
      (be) => {
        if (dragRafRef.current) {
          cancelAnimationFrame(dragRafRef.current);
          dragRafRef.current = 0;
        }
        if (pendingDragRef.current && i.current && dragStepRef.current) {
          const last = pendingDragRef.current;
          pendingDragRef.current = null;
          dragStepRef.current(last);
        } else {
          pendingDragRef.current = null;
        }
        if (p.current && R === "stamp" && se) {
          p.current = !1;
          const ve = __f35616StampBoundary(
              be.clientX,
              be.clientY,
              r.current,
              Ne,
              M.width,
              M.height,
              !0
            ),
            Je = Math.min(se.x, ve.x),
            Oe = Math.min(se.y, ve.y),
            Xe = Math.abs(ve.x - se.x),
            it = Math.abs(ve.y - se.y);
          if (Xe > 1 && it > 1) {
            Qe && ee.captureStampMeta(Je, Oe, Xe, it);
            const Ze = I.eraseMode
              ? (() => {
                  B();
                  const st = M.cutRegion(Je, Oe, Xe, it);
                  return (
                    Qe && ee.excavateCapturedRegion(Je, Oe, Xe, it),
                    qe({
                      x0: Je,
                      x1: Je + Xe,
                      y0: Oe,
                      y1: Oe + it,
                      reason: "spectral-forge-stamp-cut"
                    }),
                    st
                  );
                })()
              : M.copyRegion(Je, Oe, Xe, it);
            (ge(Ze),
              Ce(1, 1),
              Re("stamping"),
              I.eraseMode &&
                pe.getState().activeTool === "stamp" &&
                pe.getState().toolSettings.eraseMode &&
                pe.getState().updateToolSettings({ eraseMode: !1 }));
          } else Re("idle");
          (xe(null), (f.current = null));
        }
        ((b.current = null),
          (i.current = !1),
          (s.current = null),
          (l.current = !1),
          (c.current = null));
      },
      [R, se, M, I.eraseMode, B, qe, ge, Ce, Re, xe, Ne, ee, e]
    ),
    At = P.useCallback(
      (be) => {
        if (i.current || l.current) return;
        if (e === "forge3") __XenForgePitchHeaderState.clear();
        else {
          hoverBusRef.current.current = null;
          hoverBusRef.current.listeners.forEach((fn) => fn(null));
        }
        if (spriteRef.current) spriteRef.current.style.display = "none";
        if (p.current && R === "stamp") {
          f.current = __f35616StampBoundary(
            be.clientX,
            be.clientY,
            r.current,
            Ne,
            M.width,
            M.height,
            !0
          );
          return;
        }
        ((d.current = null),
          (b.current = null),
          (i.current = !1),
          (s.current = null),
          (l.current = !1),
          (c.current = null),
          p.current &&
            ((p.current = !1),
            (f.current = null),
            pe.getState().setStampSelStart(null),
            pe.getState().setStampPhase("idle")));
      },
      [R, Ne, M.width, M.height, e]
    );
  P.useEffect(
    () => () => {
      if (dragRafRef.current) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = 0;
      }
      pendingDragRef.current = null;
      if (e === "forge3") __XenForgePitchHeaderState.clear();
    },
    [e]
  );
  P.useEffect(() => {
    if (!__forgeShown) return;
    /* FORGE-SLEEP-01 */ const track = (event) => {
        if (p.current && pe.getState().activeTool === "stamp") {
          const box = getCanvasRect();
          if (!box) return;
          if (
            event.clientX < box.left ||
            event.clientX >= box.right ||
            event.clientY < box.top ||
            event.clientY >= box.bottom
          )
            Ct(event);
          return;
        }
        if ((i.current || l.current) && event.target !== hitLayerRef.current) {
          Ct(event);
        }
      },
      finish = (event) => {
        if (p.current && pe.getState().activeTool === "stamp") {
          St(event);
          return;
        }
        if (i.current || l.current || b.current) {
          St(event);
          const box = getCanvasRect();
          if (
            box &&
            (event.clientX < box.left ||
              event.clientX >= box.right ||
              event.clientY < box.top ||
              event.clientY >= box.bottom)
          ) {
            if (spriteRef.current) spriteRef.current.style.display = "none";
            d.current = null;
          }
        }
      },
      cancel = () => {
        if (i.current || l.current || b.current) {
          St({ clientX: 0, clientY: 0 });
          if (spriteRef.current) spriteRef.current.style.display = "none";
          d.current = null;
        }
      };
    window.addEventListener("mousemove", track);
    window.addEventListener("mouseup", finish);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("mousemove", track);
      window.removeEventListener("mouseup", finish);
      window.removeEventListener("blur", cancel);
    };
  }, [Ct, St, __forgeShown, getCanvasRect]);
  P.useEffect(() => {
    const be = o.current;
    if (!be) return;
    let ve = 0,
      Je = null;
    const Oe = () => {
        Je = null;
        const it = Math.max(-JO, Math.min(JO, ve));
        if (((ve = 0), Math.abs(it) < 0.01)) return;
        const Ze = pe.getState();
        if (Ze.activeTool !== "stamp" || Ze.stampPhase !== "stamping") return;
        const st = Math.exp(-it * W5e);
        Ze.setStampScale(ZO(Ze.stampScaleX * st), ZO(Ze.stampScaleY * st));
      },
      Xe = (it) => {
        (it.preventDefault(), it.stopPropagation());
        const Ze = pe.getState();
        if (Ze.activeTool === "stamp" && Ze.stampPhase === "stamping") {
          ((ve += X5e(it)), Je === null && (Je = window.requestAnimationFrame(Oe)));
          return;
        }
      };
    return (
      be.addEventListener("wheel", Xe, { passive: !1, capture: !0 }),
      () => {
        (be.removeEventListener("wheel", Xe, !0), Je !== null && window.cancelAnimationFrame(Je));
      }
    );
  }, []);
  const Et = P.useCallback(
      (be) => {
        const ve = Ne(be.clientX, be.clientY);
        (pe.getState().setShowPlayheadMarker(!1), xt.previewColumn(M, ve.x, W, 300));
      },
      [Ne, M, W]
    ),
    Se = P.useCallback(
      (be) => {
        (be.preventDefault(),
          R === "stamp" && (Re("idle"), ge(null), xe(null), (f.current = null), (p.current = !1)),
          R === "line" && j && N(null));
      },
      [R, Re, ge, xe, j, N]
    );
  return u.jsxs("div", {
    className:
      e === "forge3"
        ? "xen-fp9-carrier-grid grid flex-1 min-h-0 bg-black"
        : "grid flex-1 min-h-0 grid-rows-[minmax(0,1fr)_auto] bg-black",
    children: [
      u.jsxs("div", {
        className: "relative min-h-[300px] overflow-hidden",
        ref: o,
        style: { touchAction: "none", overscrollBehavior: "contain" },
        children: [
          u.jsx("canvas", {
            ref: r,
            "data-forge-carrier-canvas": e === "forge3" ? "true" : undefined,
            className: "absolute inset-0",
            style: { imageRendering: "auto" }
          }),
          e === "forge3" &&
            u.jsx(ForgePCMSpectrumView, {
              frame: {
                canvasRef: r,
                spectralData: M,
                renderVersion: E,
                viewPort: v,
                colorLut: Ie.current,
                showGrain: V || U === "granular",
                variant: e,
                forge3Lens: t,
                forge3Field: ee,
                activeVisibilityMask: de,
                traceVisibilityMask: oe,
                showTraceLayer: n
              }
            }),
          u.jsx("canvas", {
            ref: staticOverlayRef,
            "aria-hidden": "true",
            className: "absolute inset-0 pointer-events-none"
          }),
          u.jsx("canvas", { ref: a, className: "absolute inset-0 pointer-events-none" }),
          u.jsx("canvas", {
            ref: spriteRef,
            "data-forge-cursor-sprite": "true",
            "aria-hidden": "true",
            className: "pointer-events-none absolute left-0 top-0",
            style: { willChange: "transform", zIndex: 35 }
          }),
          u.jsx("div", {
            ref: hitLayerRef,
            className: "absolute inset-0",
            "data-forge-cursor-mode": cursorSpec.mode,
            style: { cursor: cursorSpec.css, touchAction: "none" },
            onMouseDown: It,
            onMouseMove: Ct,
            onMouseUp: St,
            onMouseLeave: At,
            onDoubleClick: Et,
            onContextMenu: Se
          }),
          u.jsx(__f375ForgeMainSelectionHandles, {
            mainCanvasRef: r,
            spectralWidth: M.width,
            viewPort: v
          }),
          e !== "forge3" &&
            u.jsx(O5e, { hoverBus: hoverBusRef.current, forge3Hover: x, eraseMode: I.eraseMode }),
          e !== "forge3" && u.jsx(_5e, { isPlaying: _, variant: e, forge3Lens: t }),
          u.jsx(z5e, { activeTool: R, stampPhase: ce, stampScaleX: fe, stampScaleY: he }),
          u.jsx(j5e, { spectralHeight: M.height, viewPort: v, canvasHeight: r.current?.height })
        ]
      }),
      e === "forge3" && u.jsx(__ForgeBottomStatus, {}),
      u.jsx(G5e, {
        overviewWrapRef: rt,
        overviewCanvasRef: lt,
        viewPort: v,
        onNavigatorMouseDown: ut
      })
    ]
  });
}
function o4e(e) {
  return `${e.label} (${e.shortcut})`;
}
function i4e(e, t, n) {
  return [
    "w-9 h-9 flex items-center justify-center rounded text-lg",
    "transition-all duration-100",
    e === t
      ? n && __XenForgeEraseTools.has(t)
        ? "bg-red-600 shadow-lg shadow-red-500/30 scale-105 text-white"
        : "bg-purple-600 shadow-lg shadow-purple-500/30 scale-105"
      : "bg-gray-800 hover:bg-gray-700"
  ].join(" ");
}
function s4e(e) {
  return `Eraser Mode (X) ${e ? "ON" : "OFF"}`;
}
function c4e(e) {
  return [
    "w-9 h-9 flex items-center justify-center rounded text-sm font-bold",
    "transition-all duration-100",
    e
      ? "bg-red-600 shadow-lg shadow-red-500/40 text-white animate-pulse"
      : "bg-gray-800 hover:bg-gray-700 text-gray-400"
  ].join(" ");
}
function qU(e) {
  return Array.from(new Set(e.map((t) => t.category)));
}
function u4e(e, t) {
  return qU(e).filter((n) => t === "all" || t === n);
}
function d4e(e, t) {
  return e.filter((n) => n.category === t);
}
function t_(e, t) {
  return t === e
    ? "bg-cyan-700 text-white"
    : e === "legacy"
      ? "bg-amber-950/40 text-amber-300 hover:bg-amber-900/30"
      : "bg-gray-800 text-gray-400 hover:bg-gray-700";
}
function m4e(e) {
  return e === "legacy" ? "legacy bank" : `core · ${e}`;
}
function p4e(e) {
  return `text-[10px] uppercase tracking-wide px-1 ${e === "legacy" ? "text-amber-500" : "text-gray-500"}`;
}
function h4e(e) {
  return e.legacy
    ? "bg-amber-950/30 hover:bg-amber-900/30 border border-amber-800/40"
    : "bg-gray-800 hover:bg-gray-700";
}
function f4e(e) {
  return e.legacy ? "legacy" : e.category;
}
function g4e(e) {
  return e.legacy ? "text-amber-400/90" : "text-cyan-400/80";
}
function b4e() {
  const e = pe((g) => g.activeTool),
    t = pe((g) => g.setActiveTool),
    n = pe((g) => g.toolSettings.eraseMode),
    r = pe((g) => g.toggleEraseMode),
    a = pe((g) => g.setStampData),
    o = pe((g) => g.setStampPhase),
    i = pe((g) => g.resetStampTransform),
    s = pe((g) => g.updateToolSettings),
    l = P.useRef(null),
    [c, d] = P.useState({ open: !1, x: 0, y: 0 }),
    [p, f] = P.useState("all"),
    [donorOpen, setDonorOpen] = P.useState(false);
  P.useEffect(() => {
    const onState = (event) => setDonorOpen(!!event.detail?.open);
    window.addEventListener("xensonar:forge:donor-library-state", onState);
    return () => window.removeEventListener("xensonar:forge:donor-library-state", onState);
  }, []);
  P.useEffect(() => {
    if (!c.open) return;
    /* FORGE-SLEEP-01: only while the menu is open */ const g = (y) => {
      l.current && (l.current.contains(y.target) || d((x) => ({ ...x, open: !1 })));
    };
    return (
      window.addEventListener("mousedown", g),
      () => window.removeEventListener("mousedown", g)
    );
  }, [c.open]);
  const b = (g) => {
    const y = Wb.find((x) => x.id === g);
    y &&
      (t("stamp"),
      s({ brushSize: y.defaultSize, intensity: y.defaultIntensity }),
      a(__forgePresetStampForTool(y.stamp)),
      i(),
      o("stamping"),
      d((x) => ({ ...x, open: !1 })));
  };
  return u.jsxs("div", {
    className:
      "xen-forge-tool-rail flex flex-col gap-1 p-1.5 bg-gray-900 border-r border-gray-700 w-12",
    children: [
      a4e.map((g) =>
        u.jsx(
          "button",
          {
            title: o4e(g),
            onClick: () => t(g.id),
            onContextMenu: (y) => {
              g.id === "stamp" &&
                (y.preventDefault(), d({ open: !0, x: y.clientX + 8, y: y.clientY + 8 }));
            },
            className: i4e(e, g.id, n),
            children: __XenForgeToolIcon(g)
          },
          g.id
        )
      ),
      u.jsx("button", {
        title: s4e(n),
        onClick: r,
        className: c4e(n),
        children: __XenForgeEraseIcon(n)
      }),
      u.jsxs("button", {
        type: "button",
        className: "xen-donor-library-dock-switch",
        "data-forge-donor-library-dock-toggle": "true",
        "aria-expanded": donorOpen,
        "aria-label": donorOpen ? "Close Donor Library" : "Open Donor Library",
        title: donorOpen
          ? "Close Donor Library"
          : "Donor Library · open between Play Rack and Raw Audio",
        onClick: () => window.dispatchEvent(new CustomEvent("xensonar:forge:donor-library-toggle")),
        children: [
          u.jsxs("span", {
            className: "xen-donor-library-dock-letters",
            "aria-hidden": true,
            children: [
              u.jsx("span", {
                children: Array.from("DONOR", (x) => u.jsx("span", { children: x }))
              }),
              u.jsx("span", {
                children: Array.from("LIBRARY", (x) => u.jsx("span", { children: x }))
              })
            ]
          }),
          u.jsx("svg", {
            className: "xen-donor-library-dock-arrow",
            viewBox: "0 0 40 20",
            "aria-hidden": true,
            children: u.jsx("path", { d: "M2 2 H38 L20 18 Z", fill: "currentColor" })
          })
        ]
      }),
      c.open &&
        u.jsxs("div", {
          ref: l,
          className:
            "fixed z-50 bg-gray-900 border border-gray-700 rounded-md p-1.5 w-72 shadow-2xl",
          style: { left: c.x, top: c.y },
          children: [
            u.jsxs("div", {
              className:
                "text-[10px] text-cyan-300 px-1.5 pb-1.5 border-b border-gray-700 mb-1 flex items-center justify-between",
              children: [
                u.jsx("span", { children: "Stamp Presets" }),
                u.jsxs("span", { className: "text-gray-500", children: [Wb.length, " Entries"] })
              ]
            }),
            u.jsxs("div", {
              className: "px-1.5 pb-1.5 text-[10px] text-gray-500 border-b border-gray-800 mb-2",
              children: [
                u.jsx("span", { className: "text-cyan-400", children: "Core" }),
                " = curated core bank · ",
                u.jsx("span", { className: "text-amber-400", children: "Legacy" }),
                " = older comparison baseline"
              ]
            }),
            u.jsxs("div", {
              className: "mb-2 flex flex-wrap gap-1 px-1",
              children: [
                u.jsx("button", {
                  onClick: () => f("all"),
                  className: `rounded px-2 py-0.5 text-[10px] ${t_("all", p)}`,
                  children: "All"
                }),
                qU(Wb).map((g) =>
                  u.jsx(
                    "button",
                    {
                      onClick: () => f(g),
                      className: `rounded px-2 py-0.5 text-[10px] ${t_(g, p)}`,
                      children: g
                    },
                    g
                  )
                )
              ]
            }),
            u.jsx("div", {
              className: "max-h-[60vh] overflow-y-auto pr-1 flex flex-col gap-2",
              children: u4e(Wb, p).map((g) =>
                u.jsxs(
                  "div",
                  {
                    className: "flex flex-col gap-1",
                    children: [
                      u.jsx("div", { className: p4e(g), children: m4e(g) }),
                      d4e(Wb, g).map((y) =>
                        u.jsxs(
                          "button",
                          {
                            onClick: () => b(y.id),
                            className: `text-left px-2 py-1.5 rounded ${h4e(y)}`,
                            title: y.description,
                            children: [
                              u.jsxs("div", {
                                className: "flex items-center justify-between gap-2",
                                children: [
                                  u.jsx("div", {
                                    className: "text-[11px] text-gray-200 leading-tight",
                                    children: y.name
                                  }),
                                  u.jsx("div", {
                                    className: `text-[9px] uppercase ${g4e(y)}`,
                                    children: f4e(y)
                                  })
                                ]
                              }),
                              u.jsx("div", {
                                className: "text-[10px] text-gray-500 leading-tight",
                                children: y.description
                              }),
                              u.jsxs("div", {
                                className: "mt-1 flex flex-wrap items-center gap-1 text-[9px]",
                                children: [
                                  u.jsx("span", {
                                    className: "rounded px-1.5 py-0.5",
                                    style: {
                                      backgroundColor: `${y.previewColor}22`,
                                      color: y.previewColor
                                    },
                                    children: y.spectralRole
                                  }),
                                  u.jsxs("span", {
                                    className: "text-gray-500",
                                    children: ["Size ", y.defaultSize]
                                  }),
                                  u.jsxs("span", {
                                    className: "text-gray-500",
                                    children: ["Int ", Math.round(y.defaultIntensity * 100), "%"]
                                  }),
                                  u.jsx("span", {
                                    className: "text-gray-500",
                                    children: y.decayType
                                  })
                                ]
                              }),
                              u.jsx("div", {
                                className: "mt-1 flex flex-wrap gap-1 text-[9px] text-gray-500",
                                children: y.tags.map((x) =>
                                  u.jsx(
                                    "span",
                                    { className: "rounded bg-black/20 px-1.5 py-0.5", children: x },
                                    x
                                  )
                                )
                              })
                            ]
                          },
                          y.id
                        )
                      )
                    ]
                  },
                  g
                )
              )
            })
          ]
        })
    ]
  });
}
function v4e(e, t) {
  return (
    {
      brush: "🖌️ Soft Brush",
      hardBrush: "✏️ Hard Brush",
      line: "📐 Line Tool",
      harmonicBrush: "🎵 Harmonic Brush",
      noiseBrush: "🌊 Noise Brush",
      spray: "Spray",
      formant: "🗣️ Formant",
      stamp: "Stamp",
      morph: "Morph",
      smudge: "🫟 Smudge",
      dodgeBurn: t.eraseMode ? "🌘 Burn" : "☀️ Dodge",
      blurSharpen: t.eraseMode ? "≋ Sharpen" : "≋ Blur",
      delaySmear: "⟿ Delay Smear",
      threshold: t.eraseMode ? "🚪 Open Threshold" : "🚪 Threshold gate",
      sourceTrace: "🧬 Source Trace"
    }[e] ?? e
  );
}
function A4e(e) {
  return y4e.has(e);
}
function x4e(e) {
  const t = CB[e.activeTool] ?? "workbench_only";
  return t === "workbench_plus_body" && e.forge3EditTarget === "workbench" ? "workbench_only" : t;
}
function M4e(e) {
  return CB[e] ?? "workbench_only";
}
function w4e(e) {
  return e < 0.2
    ? "Noisy"
    : e < 0.4
      ? "Gritty"
      : e < 0.6
        ? "Neutral"
        : e < 0.8
          ? "Smooth"
          : "Tonal";
}
function R4e(e) {
  switch (e.activeTool) {
    case "smudge":
      return "Intensity = push, Hardness = edge retention";
    case "dodgeBurn":
      return e.eraseMode
        ? "Erase = darken · Intensity = pressure"
        : "Normal = expose · Intensity = pressure";
    case "blurSharpen":
      return e.eraseMode
        ? "Erase = sharpen · Hardness = detail protection"
        : "Normal = blur · Hardness = detail protection";
    case "delaySmear":
      return "Intensity = repeat level, Hardness = trace fidelity";
    case "threshold":
      return e.eraseMode
        ? "Erase = restore material below the gate"
        : "Normal = locally trim quiet material";
    case "sourceTrace":
      return e.eraseMode
        ? "Erase = locally thin out the source trace in the image"
        : "Pull the original audio spectrum into the canvas as a high-resolution trace";
    default:
      return null;
  }
}
function C4e() {
  const e = pe((F) => F.activeTool),
    t = pe((F) => F.toolSettings),
    n = pe((F) => F.updateToolSettings),
    r = pe((F) => F.stampPhase),
    a = pe((F) => F.stampScaleX),
    o = pe((F) => F.stampScaleY),
    i = pe((F) => F.stampRotation),
    s = pe((F) => F.stampFlipX),
    l = pe((F) => F.stampFlipY),
    c = pe((F) => F.setStampScale),
    d = pe((F) => F.rotateStamp),
    p = pe((F) => F.toggleStampFlipX),
    f = pe((F) => F.toggleStampFlipY),
    b = pe((F) => F.resetStampTransform),
    g = pe((F) => F.synthMode),
    y = pe((F) => F.showGrainLayer),
    x = pe((F) => F.spectralData),
    A = pe((F) => F.sourceAssetContext),
    M = pe((F) => F.forge3EditTarget),
    v = pe((F) => F.setForge3EditTarget),
    w = g === "granular" || y,
    R = e === "morph" ? x.height : 80,
    k = M4e(e),
    I = x4e({ activeTool: e, forge3EditTarget: M }),
    E = R4e({ activeTool: e, eraseMode: t.eraseMode });
  return u.jsxs("div", {
    className:
      "bg-gray-900 border-t border-gray-700 px-4 py-2 flex items-center gap-6 text-xs text-gray-300 flex-wrap",
    children: [
      u.jsx("span", {
        className: "text-purple-400 font-semibold",
        children: v4e(e, { eraseMode: t.eraseMode })
      }),
      u.jsx("span", {
        className: "rounded border border-neutral-700 px-2 py-0.5 text-[10px] text-neutral-400",
        title: "Shows which layer this tool actually affects in the current Forge-3 state.",
        children: E5e(I)
      }),
      t.eraseMode &&
        u.jsx("span", {
          className:
            "text-red-400 font-bold flex items-center gap-1 bg-red-900/40 px-2 py-0.5 rounded",
          children: "⊖ Eraser Mode"
        }),
      A === "forge3_main" &&
        k === "workbench_plus_body" &&
        u.jsxs("div", {
          className:
            "flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-1",
          children: [
            u.jsx("span", { className: "text-[10px] text-cyan-200/80", children: "Tool Target" }),
            u.jsx("button", {
              onClick: () => v("workbench"),
              className: `h-6 rounded px-2 text-[10px] ${M === "workbench" ? "bg-cyan-700 text-white" : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"}`,
              title: "Affects only the workbench; the source remains unchanged.",
              children: "Workbench"
            }),
            u.jsx("button", {
              onClick: () => v("linked_body"),
              className: `h-6 rounded px-2 text-[10px] ${M === "linked_body" ? "bg-cyan-700 text-white" : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"}`,
              title: "Affects both workbench and source.",
              children: "Workbench + Source"
            })
          ]
        }),
      u.jsxs("label", {
        className: "flex items-center gap-2",
        children: [
          u.jsx("span", { className: "text-gray-500", children: "Size" }),
          u.jsx("input", {
            type: "range",
            min: 1,
            max: R,
            step: 1,
            value: t.brushSize,
            onChange: (F) => n({ brushSize: Number(F.target.value) }),
            className: "w-24 accent-purple-500",
            ...tA
          }),
          u.jsx("span", { className: "w-10 text-right font-mono", children: t.brushSize })
        ]
      }),
      u.jsxs("label", {
        className: "flex items-center gap-2",
        children: [
          u.jsx("span", { className: "text-gray-500", children: "Intensity" }),
          u.jsx("input", {
            type: "range",
            min: 0.01,
            max: 1,
            step: 0.01,
            value: t.intensity,
            onChange: (F) => n({ intensity: Number(F.target.value) }),
            className: "w-24 accent-purple-500",
            ...tA
          }),
          u.jsxs("span", {
            className: "w-8 text-right font-mono",
            children: [(t.intensity * 100).toFixed(0), "%"]
          })
        ]
      }),
      A4e(e) &&
        u.jsxs("label", {
          className: "flex items-center gap-2",
          children: [
            u.jsx("span", { className: "text-gray-500", children: "Hardness" }),
            u.jsx("input", {
              type: "range",
              min: 0,
              max: 1,
              step: 0.05,
              value: t.hardness,
              onChange: (F) => n({ hardness: Number(F.target.value) }),
              className: "w-20 accent-purple-500",
              ...tA
            }),
            u.jsxs("span", {
              className: "w-8 text-right font-mono",
              children: [(t.hardness * 100).toFixed(0), "%"]
            })
          ]
        }),
      e === "harmonicBrush" &&
        u.jsxs(u.Fragment, {
          children: [
            u.jsxs("label", {
              className: "flex items-center gap-2",
              children: [
                u.jsx("span", { className: "text-gray-500", children: "Overtones" }),
                u.jsx("input", {
                  type: "range",
                  min: 1,
                  max: 16,
                  step: 1,
                  value: t.numHarmonics,
                  onChange: (F) => n({ numHarmonics: Number(F.target.value) }),
                  className: "w-20 accent-amber-500",
                  onPointerUp: PE
                }),
                u.jsx("span", { className: "w-5 text-right font-mono", children: t.numHarmonics })
              ]
            }),
            u.jsxs("label", {
              className: "flex items-center gap-2",
              children: [
                u.jsx("span", { className: "text-gray-500", children: "Decay" }),
                u.jsx("input", {
                  type: "range",
                  min: 0.1,
                  max: 0.95,
                  step: 0.05,
                  value: t.harmonicDecay,
                  onChange: (F) => n({ harmonicDecay: Number(F.target.value) }),
                  className: "w-20 accent-amber-500",
                  onPointerUp: PE
                }),
                u.jsxs("span", {
                  className: "w-8 text-right font-mono",
                  children: [(t.harmonicDecay * 100).toFixed(0), "%"]
                })
              ]
            })
          ]
        }),
      e === "spray" &&
        u.jsxs("label", {
          className: "flex items-center gap-2",
          children: [
            u.jsx("span", { className: "text-gray-500", children: "Density" }),
            u.jsx("input", {
              type: "range",
              min: 0.05,
              max: 1,
              step: 0.05,
              value: t.sprayDensity,
              onChange: (F) => n({ sprayDensity: Number(F.target.value) }),
              className: "w-20 accent-cyan-500"
            }),
            u.jsxs("span", {
              className: "w-8 text-right font-mono",
              children: [(t.sprayDensity * 100).toFixed(0), "%"]
            })
          ]
        }),
      e === "formant" &&
        u.jsxs("div", {
          className: "flex items-center gap-1",
          children: [
            u.jsx("span", { className: "text-gray-500 mr-1", children: "Vowel" }),
            ["a", "e", "i", "o", "u"].map((F) =>
              u.jsx(
                "button",
                {
                  onClick: () => n({ formantVowel: F }),
                  className: `w-7 h-7 rounded font-bold text-sm uppercase
                ${t.formantVowel === F ? "bg-pink-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`,
                  children: F
                },
                F
              )
            )
          ]
        }),
      e === "morph" &&
        u.jsxs(u.Fragment, {
          children: [
            u.jsxs("div", {
              className: "flex items-center gap-1",
              children: [
                u.jsx("span", { className: "text-gray-500 mr-1", children: "Mode" }),
                S4e.map((F) =>
                  u.jsx(
                    "button",
                    {
                      onClick: () => n({ morphMode: F.id }),
                      className: `px-2 h-7 rounded text-[11px] ${t.morphMode === F.id ? "bg-cyan-700 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`,
                      children: F.label
                    },
                    F.id
                  )
                )
              ]
            }),
            u.jsx("span", {
              className: "text-[10px] text-cyan-300/80",
              children: "Radius can extend to the full spectrum height"
            })
          ]
        }),
      E && u.jsx("span", { className: "text-[10px] text-cyan-300/80", children: E }),
      w &&
        u.jsxs("label", {
          className: "flex items-center gap-2",
          children: [
            u.jsx("span", { className: "text-cyan-400", children: "🌾 Grain" }),
            u.jsx("input", {
              type: "range",
              min: 0,
              max: 1,
              step: 0.05,
              value: t.grainSize,
              onChange: (F) => n({ grainSize: Number(F.target.value) }),
              className: "w-24 accent-cyan-400",
              ...tA
            }),
            u.jsx("span", {
              className: "w-14 text-right font-mono text-cyan-300",
              children: w4e(t.grainSize)
            })
          ]
        }),
      e === "stamp" &&
        r === "stamping" &&
        u.jsxs("div", {
          className: "flex items-center gap-3",
          children: [
            u.jsxs("span", {
              className: "text-cyan-400 font-mono",
              children: ["X: ", (a * 100).toFixed(0), "%"]
            }),
            u.jsxs("span", {
              className: "text-cyan-400 font-mono",
              children: ["Y: ", (o * 100).toFixed(0), "%"]
            }),
            u.jsxs("span", {
              className: "text-cyan-400 font-mono",
              children: ["Rot: ", Math.round((i * 180) / Math.PI), "°"]
            }),
            u.jsxs("span", {
              className: "text-cyan-300 text-[11px]",
              children: [s ? "FlipX " : "", l ? "FlipY" : ""]
            }),
            u.jsxs("div", {
              className: "flex items-center gap-1",
              children: [
                u.jsx("button", {
                  onClick: () => c(a + 0.1, o),
                  className: "h-6 px-2 rounded bg-gray-800 hover:bg-gray-700 text-cyan-300",
                  children: "X+"
                }),
                u.jsx("button", {
                  onClick: () => c(a - 0.1, o),
                  className: "h-6 px-2 rounded bg-gray-800 hover:bg-gray-700 text-cyan-300",
                  children: "X-"
                }),
                u.jsx("button", {
                  onClick: () => c(a, o + 0.1),
                  className: "h-6 px-2 rounded bg-gray-800 hover:bg-gray-700 text-cyan-300",
                  children: "Y+"
                }),
                u.jsx("button", {
                  onClick: () => c(a, o - 0.1),
                  className: "h-6 px-2 rounded bg-gray-800 hover:bg-gray-700 text-cyan-300",
                  children: "Y-"
                }),
                u.jsx("button", {
                  onClick: () => d(-Math.PI / 24),
                  className: "h-6 px-2 rounded bg-gray-800 hover:bg-gray-700 text-cyan-300",
                  children: "⟲"
                }),
                u.jsx("button", {
                  onClick: () => d(Math.PI / 24),
                  className: "h-6 px-2 rounded bg-gray-800 hover:bg-gray-700 text-cyan-300",
                  children: "⟳"
                }),
                u.jsx("button", {
                  onClick: p,
                  className: `h-6 px-2 rounded ${s ? "bg-cyan-700 text-white" : "bg-gray-800 hover:bg-gray-700 text-cyan-300"}`,
                  children: "⇋"
                }),
                u.jsx("button", {
                  onClick: f,
                  className: `h-6 px-2 rounded ${l ? "bg-cyan-700 text-white" : "bg-gray-800 hover:bg-gray-700 text-cyan-300"}`,
                  children: "⇵"
                }),
                u.jsx("button", {
                  onClick: b,
                  className: "h-6 px-2 rounded bg-gray-800 hover:bg-gray-700 text-cyan-300",
                  children: "Reset"
                })
              ]
            })
          ]
        })
    ]
  });
}
function sK(e, t) {
  const n = t.length,
    r = n > 0 ? t.reduce((p, f) => p + f.confidence, 0) / n : 0,
    a = n > 0 ? t.reduce((p, f) => p + f.donorCellIds.length, 0) / n : 0,
    o = new Map();
  for (const p of e.anchorsByTime) for (const f of p) o.set(f.id, f);
  let i = null,
    s = -1;
  const l = { low: 0, mid: 0, high: 0 },
    c = { attack: 0, sustain: 0, release: 0 },
    d = { tonal: 0, cluster: 0, noise: 0, transient: 0 };
  for (const p of t)
    ((l[p.dominantRegister] += 1),
      (c[p.dominantPhase] += 1),
      (d[p.dominantRegime] += 1),
      p.confidence > s && ((s = p.confidence), (i = o.get(p.carrierAnchorId)?.centerHz ?? null)));
  return {
    bindingCount: n,
    meanConfidence: r,
    meanCellsPerBinding: a,
    strongestCarrierHz: i,
    dominantRegisterCounts: l,
    dominantPhaseCounts: c,
    dominantRegimeCounts: d
  };
}
function WOe(e, t, n) {
  const r = Math.abs(t.centerBin - e.centerBin);
  if (r > n.maxDeltaBins) return 0;
  const a = Math.max(0, 1 - r / n.maxDeltaBins),
    o =
      1 -
      Math.min(1, Math.abs(e.energy - t.energy) / Math.max(0.001, Math.max(e.energy, t.energy))),
    i = Math.max(1, e.bandwidthBins),
    s = Math.max(1, t.bandwidthBins),
    l = Math.max(i, s) / Math.min(i, s);
  if (l > n.maxBandwidthRatio) return 0;
  const c = Math.max(0, 1 - (l - 1) / Math.max(0.001, n.maxBandwidthRatio - 1)),
    d =
      e.regime === t.regime
        ? 1
        : (e.regime === "tonal" && t.regime === "cluster") ||
            (e.regime === "cluster" && t.regime === "tonal")
          ? 0.74
          : (e.regime === "transient" && t.regime === "tonal") ||
              (e.regime === "tonal" && t.regime === "transient")
            ? 0.56
            : 0.4;
  return a * 0.42 + o * 0.16 + c * 0.18 + d * 0.24;
}
function qOe(e, t) {
  const n = { ...VOe },
    r = [];
  for (let a = 0; a < e.anchorsByTime.length - 1; a += 1) {
    const o = e.anchorsByTime[a] ?? [],
      i = e.anchorsByTime[a + 1] ?? [];
    for (const s of o) {
      const l = i
        .map((c) => {
          const d = WOe(s, c, n);
          return {
            fromAnchorId: s.id,
            toAnchorId: c.id,
            continuityScore: d,
            deltaBins: Math.abs(c.centerBin - s.centerBin)
          };
        })
        .filter((c) => c.continuityScore >= n.minScore)
        .sort((c, d) => d.continuityScore - c.continuityScore || c.deltaBins - d.deltaBins)
        .slice(0, n.maxLinksPerAnchor);
      r.push(...l);
    }
  }
  return { links: r };
}
function QOe(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
}
function UOe(e) {
  const t = new Map();
  if (!e) return t;
  for (const n of e.links)
    (t.set(n.fromAnchorId, (t.get(n.fromAnchorId) ?? 0) + n.continuityScore),
      t.set(n.toAnchorId, (t.get(n.toAnchorId) ?? 0) + n.continuityScore));
  return t;
}
function KOe(e) {
  return {
    id: e.id,
    timeIndex: e.timeIndex,
    centerBin: e.centerBin,
    centerHz: e.centerHz,
    energy: e.energy,
    bandwidthBins: e.bandwidthBins,
    regime: e.regime,
    clusterId: e.clusterId
  };
}
function $Oe(e) {
  if (!e.length) return 0;
  const t = e.length,
    n = e.reduce((o, i) => o + Math.max(0, i.energy), 0),
    r = e.reduce((o, i) => o + Math.max(0, i.bandwidthBins), 0) / t,
    a = t * 0.45 + Math.min(2, n) * 0.35 + Math.min(6, r) * 0.2;
  return QOe(a / 3);
}
function XOe(e) {
  return e.reduce((t, n) => t + Math.max(0, n.energy), 0);
}
function YOe(e, t) {
  return e.length ? e.reduce((r, a) => r + (t.get(a.id) ?? 0), 0) / e.length : 0;
}
function JOe(e, t) {
  const n = UOe(t),
    r = e.anchorsByTime.map((a, o) => {
      const i = a ?? [];
      return {
        timeIndex: o,
        anchors: i.map(KOe),
        density: $Oe(i),
        totalEnergy: XOe(i),
        continuityStrength: YOe(i, n)
      };
    });
  return { width: e.width, height: e.height, durationSec: e.durationSec, slots: r };
}
function ZOe(e) {
  const t = e.slots.length;
  if (!t)
    return {
      slotCount: 0,
      peakPolyphony: 0,
      meanAnchorsPerSlot: 0,
      meanDensity: 0,
      sparseSlotRatio: 0,
      denseSlotRatio: 0
    };
  const n = e.slots.map((c) => c.anchors.length),
    r = e.slots.map((c) => c.density),
    a = n.reduce((c, d) => Math.max(c, d), 0),
    o = n.reduce((c, d) => c + d, 0) / t,
    i = r.reduce((c, d) => c + d, 0) / t,
    s = e.slots.filter((c) => c.density < 0.25).length / t,
    l = e.slots.filter((c) => c.density > 0.66).length / t;
  return {
    slotCount: t,
    peakPolyphony: a,
    meanAnchorsPerSlot: o,
    meanDensity: i,
    sparseSlotRatio: s,
    denseSlotRatio: l
  };
}
function b_(e) {
  return e.length ? e.reduce((t, n) => t + n, 0) / e.length : 0;
}
function e_e(e) {
  if (!e.anchors.length) return "noise";
  const t = { tonal: 0, cluster: 0, noise: 0, transient: 0 };
  for (const n of e.anchors) t[n.regime] += n.energy || 1;
  return Object.entries(t).sort((n, r) => r[1] - n[1])[0]?.[0] ?? "noise";
}
function t_e(e, t, n) {
  const r = n.detail.anchorFocus,
    a = n.detail.inharmonicFreedom;
  return e === t.regime
    ? 0.85 + r * 0.15
    : (e === "cluster" && t.regime === "noise") || (e === "noise" && t.regime === "cluster")
      ? 0.55 + a * 0.25
      : (e === "tonal" && t.kind === "ordered") || (e === "transient" && t.kind === "transient")
        ? 0.65 + r * 0.2
        : 0.2 + a * 0.2;
}
function n_e(e, t, n) {
  switch (t.kind) {
    case "transient":
      return e < 0.3 + n.detail.bandwidthSpread * 0.3 ? 1 : 0.45 + n.detail.transientLoad * 0.2;
    case "residual":
      return e > 0.25 ? 0.65 + n.detail.residualLoad * 0.3 : 0.45 + n.detail.bandwidthSpread * 0.2;
    case "resonant":
      return e > 0.15 ? 0.55 + n.detail.resonanceLoad * 0.35 : 0.45 + n.detail.anchorFocus * 0.15;
    case "ordered":
      return e < 0.75
        ? 0.45 + (1 - n.detail.orderednessPenalty) * 0.4
        : 0.35 + n.detail.zoneCoupling * 0.15;
    case "mixed":
    default:
      return 0.4 + n.detail.zoneCoupling * 0.2 + n.detail.inharmonicFreedom * 0.15;
  }
}
function MK(e, t) {
  const n =
      e.sequenceRecoverability * (0.25 + t.detail.sequenceDecoupling * 0.55) +
      e.prosodicTrace * (0.2 + t.detail.prosodySuppression * 0.65) +
      e.cellEntanglement * (0.1 + t.detail.cellDisentanglement * 0.55),
    r =
      (e.overallLeakRisk ?? 0) * (0.45 + t.detail.orderednessPenalty * 0.35) +
      (e.recommendedSuppression ?? 0) * (0.25 + t.detail.prosodySuppression * 0.35);
  return px((n / 1.75) * 0.45 + r * 0.55);
}
function r_e(e, t, n, r) {
  const a = t_e(t, n, r),
    o = n_e(e.density, n, r),
    i = px(e.totalEnergy / Math.max(1, e.anchors.length)),
    s = px(e.continuityStrength),
    l =
      a * 0.35 +
      o * 0.25 +
      i * 0.2 +
      s * (0.08 + r.detail.continuityFidelity * 0.08) +
      px(e.anchors.length / 6) * (0.06 + r.detail.polyAnchorBlend * 0.12) -
      MK(n, r) * (0.18 + r.detail.orderednessPenalty * 0.32);
  return Math.max(0, l);
}
function a_e(e) {
  const t = e.reduce((n, r) => n + r, 0);
  return t <= 0 ? new Float32Array(e.map(() => 0)) : new Float32Array(e.map((n) => n / t));
}
function wK(e, t, n = JS()) {
  const r = [];
  for (const a of e.slots) {
    if (!a.anchors.length || !t.cells.length) continue;
    const o = e_e(a),
      i = t.cells
        .map((d) => ({ cell: d, score: r_e(a, o, d, n) }))
        .filter((d) => d.score > 0)
        .sort((d, p) => p.score - d.score)
        .slice(0, 3);
    if (!i.length) continue;
    const s = a_e(i.map((d) => d.score)),
      l = b_(i.map((d) => MK(d.cell, n))),
      c = b_(i.map((d) => d.score));
    r.push({
      timeIndex: a.timeIndex,
      anchorIds: a.anchors.map((d) => d.id),
      cellIds: i.map((d) => d.cell.id),
      weights: s,
      confidence: c,
      leakRisk: l
    });
  }
  return { allocations: r };
}
function RK(e) {
  if (!e.allocations.length)
    return { allocationCount: 0, meanConfidence: 0, meanLeakRisk: 0, meanCellsPerAllocation: 0 };
  const t = e.allocations.length,
    n = e.allocations.reduce((o, i) => o + i.confidence, 0) / t,
    r = e.allocations.reduce((o, i) => o + i.leakRisk, 0) / t,
    a = e.allocations.reduce((o, i) => o + i.cellIds.length, 0) / t;
  return { allocationCount: t, meanConfidence: n, meanLeakRisk: r, meanCellsPerAllocation: a };
}
function iA(e) {
  return e8e(e);
}
function i_e(e) {
  const t = e.residualModel
      ? Math.max(
          0,
          e.residualModel.meanResidualStrength *
            (0.55 + e.residualModel.meanResidualFlatness * 0.45)
        )
      : iA(e.meanResidualBands),
    n = e.resonanceModel
      ? Math.max(
          0,
          e.resonanceModel.meanResonanceStrength *
            (0.6 + e.resonanceModel.meanResonanceSharpness * 0.4)
        )
      : iA(e.meanFormantEnvelope),
    r = e.transientModel
      ? Math.max(
          0,
          e.transientModel.meanTransientStrength *
            (0.5 +
              e.transientModel.meanOnsetSharpness * 0.3 +
              e.transientModel.meanDecayTightness * 0.2)
        )
      : iA(e.meanModulationProfile),
    a = e.orderedModel
      ? Math.max(
          0,
          e.orderedModel.meanOrderedness * (1 - e.orderedModel.meanInharmonicSpread * 0.6)
        )
      : iA(e.meanRelativeSpectralEnvelope),
    o = e.leakAuditModel
      ? Math.max(
          e.leakAuditModel.meanRecommendedSuppression,
          e.leakAuditModel.meanOverallLeakRisk * 0.85
        )
      : e.prosodicTrace * 0.45 + e.sequenceRecoverability * 0.35 + e.cellEntanglement * 0.2,
    s = [
      ["ordered", Math.max(0, a - o)],
      ["resonant", n],
      ["residual", t],
      ["transient", r]
    ];
  s.sort((f, b) => b[1] - f[1]);
  const l = s[0];
  if (!l) return "mixed";
  const [c, d] = l,
    p = s[1]?.[1] ?? 0;
  return d <= 0.05 || Math.abs(d - p) < 0.05 ? "mixed" : c;
}
function s_e(e) {
  return {
    id: e.id,
    register: e.register,
    regime: e.regime,
    kind: i_e(e),
    relativeEnvelope: e.meanRelativeSpectralEnvelope,
    residualProfile: e.meanResidualBands,
    resonanceProfile: e.meanFormantEnvelope,
    transientProfile: e.meanModulationProfile,
    sequenceRecoverability: e.sequenceRecoverability,
    prosodicTrace: e.prosodicTrace,
    cellEntanglement: e.cellEntanglement,
    orderedStrength: e.orderedModel?.meanOrderedness,
    orderedInharmonicSpread: e.orderedModel?.meanInharmonicSpread,
    orderedPartialWeights: e.orderedModel?.meanPartialWeights,
    orderedSpectralSlope: e.orderedModel?.meanSpectralSlope,
    orderedOddEvenBalance: e.orderedModel?.meanOddEvenBalance,
    resonanceStrength: e.resonanceModel?.meanResonanceStrength,
    resonanceSharpness: e.resonanceModel?.meanResonanceSharpness,
    resonancePeakCenters: e.resonanceModel?.meanPeakCenters,
    resonancePeakWeights: e.resonanceModel?.meanPeakWeights,
    resonancePeakWidths: e.resonanceModel?.meanPeakWidths,
    resonanceBodyCentroid: e.resonanceModel?.meanBodyCentroid,
    residualStrength: e.residualModel?.meanResidualStrength,
    residualFlatness: e.residualModel?.meanResidualFlatness,
    noiseColorCentroid: e.residualModel?.meanNoiseColorCentroid,
    transientStrength: e.transientModel?.meanTransientStrength,
    onsetSharpness: e.transientModel?.meanOnsetSharpness,
    onsetSpread: e.transientModel?.meanOnsetSpread,
    decayTightness: e.transientModel?.meanDecayTightness,
    overallLeakRisk: e.leakAuditModel?.meanOverallLeakRisk,
    recommendedSuppression: e.leakAuditModel?.meanRecommendedSuppression
  };
}
function l_e(e) {
  return { cells: e.cells.map(s_e) };
}
function c_e(e) {
  const t = { ordered: 0, resonant: 0, residual: 0, transient: 0, mixed: 0 };
  if (!e.cells.length)
    return {
      cellCount: 0,
      kindCounts: t,
      meanSequenceRecoverability: 0,
      meanProsodicTrace: 0,
      meanCellEntanglement: 0,
      meanOrderedStrength: 0,
      strongOrderedRatio: 0,
      meanResonanceStrength: 0,
      strongResonantRatio: 0,
      meanResonanceSharpness: 0,
      meanResidualStrength: 0,
      strongResidualRatio: 0,
      meanResidualFlatness: 0,
      meanNoiseColorCentroid: 0,
      meanTransientStrength: 0,
      strongTransientRatio: 0,
      meanOnsetSharpness: 0,
      meanOnsetSpread: 0,
      meanDecayTightness: 0,
      meanOverallLeakRisk: 0,
      highLeakRatio: 0,
      meanRecommendedSuppression: 0
    };
  const n = e.cells.reduce((I, E) => ((I[E.kind] += 1), I), { ...t }),
    r = e.cells.reduce((I, E) => I + E.sequenceRecoverability, 0) / e.cells.length,
    a = e.cells.reduce((I, E) => I + E.prosodicTrace, 0) / e.cells.length,
    o = e.cells.reduce((I, E) => I + E.cellEntanglement, 0) / e.cells.length,
    i = e.cells.reduce((I, E) => I + (E.orderedStrength ?? 0), 0) / e.cells.length,
    s = e.cells.filter((I) => (I.orderedStrength ?? 0) > 0.55).length / e.cells.length,
    l = e.cells.reduce((I, E) => I + (E.resonanceStrength ?? 0), 0) / e.cells.length,
    c = e.cells.filter((I) => (I.resonanceStrength ?? 0) > 0.48).length / e.cells.length,
    d = e.cells.reduce((I, E) => I + (E.resonanceSharpness ?? 0), 0) / e.cells.length,
    p = e.cells.reduce((I, E) => I + (E.residualStrength ?? 0), 0) / e.cells.length,
    f = e.cells.filter((I) => (I.residualStrength ?? 0) > 0.48).length / e.cells.length,
    b = e.cells.reduce((I, E) => I + (E.residualFlatness ?? 0), 0) / e.cells.length,
    g = e.cells.reduce((I, E) => I + (E.noiseColorCentroid ?? 0), 0) / e.cells.length,
    y = e.cells.reduce((I, E) => I + (E.transientStrength ?? 0), 0) / e.cells.length,
    x = e.cells.filter((I) => (I.transientStrength ?? 0) > 0.48).length / e.cells.length,
    A = e.cells.reduce((I, E) => I + (E.onsetSharpness ?? 0), 0) / e.cells.length,
    M = e.cells.reduce((I, E) => I + (E.onsetSpread ?? 0), 0) / e.cells.length,
    v = e.cells.reduce((I, E) => I + (E.decayTightness ?? 0), 0) / e.cells.length,
    w = e.cells.reduce((I, E) => I + (E.overallLeakRisk ?? 0), 0) / e.cells.length,
    R = e.cells.filter((I) => (I.overallLeakRisk ?? 0) > 0.58).length / e.cells.length,
    k = e.cells.reduce((I, E) => I + (E.recommendedSuppression ?? 0), 0) / e.cells.length;
  return {
    cellCount: e.cells.length,
    kindCounts: n,
    meanSequenceRecoverability: r,
    meanProsodicTrace: a,
    meanCellEntanglement: o,
    meanOrderedStrength: i,
    strongOrderedRatio: s,
    meanResonanceStrength: l,
    strongResonantRatio: c,
    meanResonanceSharpness: d,
    meanResidualStrength: p,
    strongResidualRatio: f,
    meanResidualFlatness: b,
    meanNoiseColorCentroid: g,
    meanTransientStrength: y,
    strongTransientRatio: x,
    meanOnsetSharpness: A,
    meanOnsetSpread: M,
    meanDecayTightness: v,
    meanOverallLeakRisk: w,
    highLeakRatio: R,
    meanRecommendedSuppression: k
  };
}
function du(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
}
function sA(e, t, n, r, a, o, i) {
  const s = Math.max(0, Math.min(t - 1, Math.round(r))),
    l = Math.max(0, Math.min(n - 1, Math.round(a))),
    c = Math.max(0, Math.min(n, Math.round(o))),
    d = Math.max(0, i);
  if (!(d <= 0))
    for (let p = Math.max(0, l - c); p <= Math.min(n - 1, l + c); p += 1) {
      const f = Math.abs(p - l),
        b = c <= 0 ? 1 : 1 - f / Math.max(1, c + 1),
        g = p * t + s;
      e[g] = du((e[g] ?? 0) + d * b);
    }
}
function $f(e) {
  let t = 0;
  for (let n = 0; n < e.length; n += 1) t = Math.max(t, e[n] ?? 0);
  if (t <= 1e-6) return e;
  for (let n = 0; n < e.length; n += 1) e[n] = du((e[n] ?? 0) / t);
  return e;
}
function u_e(e, t) {
  if (!e) return { ordered: t * 0.2, body: t * 0.28, residual: t * 0.22, transient: t * 0.12 };
  const n = Math.max(
      e.kind === "ordered" ? 0.72 : 0,
      e.orderedStrength ?? 0,
      e.regime === "tonal" ? 0.42 : 0
    ),
    r = Math.max(
      e.kind === "resonant" ? 0.72 : 0,
      e.resonanceStrength ?? 0,
      e.resonanceSharpness ? e.resonanceSharpness * 0.55 : 0
    ),
    a = Math.max(
      e.kind === "residual" ? 0.78 : 0,
      e.residualStrength ?? 0,
      e.regime === "noise" ? 0.52 : 0
    ),
    o = Math.max(
      e.kind === "transient" ? 0.82 : 0,
      e.transientStrength ?? 0,
      e.regime === "transient" ? 0.56 : 0
    ),
    i = e.kind === "mixed" ? 0.24 : 0;
  return {
    ordered: t * du(n + i),
    body: t * du(r + i),
    residual: t * du(a + i),
    transient: t * du(o + i)
  };
}
function d_e(e) {
  switch (e.regime) {
    case "tonal":
      return { ordered: 0.74, body: 0.28, residual: 0.08, transient: 0.08 };
    case "cluster":
      return { ordered: 0.22, body: 0.48, residual: 0.36, transient: 0.16 };
    case "noise":
      return { ordered: 0.08, body: 0.22, residual: 0.72, transient: 0.18 };
    case "transient":
      return { ordered: 0.12, body: 0.18, residual: 0.24, transient: 0.78 };
    default:
      return { ordered: 0.25, body: 0.3, residual: 0.25, transient: 0.15 };
  }
}
function m_e(e) {
  const t = Math.max(1, e.skeleton.width || e.spectralData.width || 1),
    n = Math.max(1, e.skeleton.height || e.spectralData.height || 1),
    r = t * n,
    a = ev(e.spectralData).presence,
    o = new Float32Array(r),
    i = new Float32Array(r),
    s = new Float32Array(r),
    l = new Float32Array(r),
    c = new Float32Array(r),
    d = new Float32Array(r);
  for (let g = 0; g < Math.min(r, a.energy.length); g += 1) o[g] = du(a.energy[g] ?? 0);
  const p = new Map((e.materialField?.cells ?? []).map((g) => [g.id, g])),
    f = new Map((e.materialAllocationPreview?.allocations ?? []).map((g) => [g.timeIndex, g])),
    b = [];
  for (const g of e.skeleton.anchorsByTime) for (const y of g) b.push(y);
  for (const g of b) {
    const y = f.get(g.timeIndex),
      x = Math.max(1, Math.min(n / 4, Math.ceil(g.bandwidthBins * 0.75 + 1))),
      A = du(g.energy);
    let M = 0,
      v = 0,
      w = 0,
      R = 0;
    if (y && y.cellIds.length)
      for (let I = 0; I < y.cellIds.length; I += 1) {
        const E = p.get(y.cellIds[I]),
          F = y.weights[I] ?? 0,
          L = u_e(E, F);
        ((M += L.ordered), (v += L.body), (w += L.residual), (R += L.transient));
      }
    else {
      const I = d_e(g);
      ((M = I.ordered), (v = I.body), (w = I.residual), (R = I.transient));
    }
    const k = y ? 0.78 + y.confidence * 0.34 : 0.72;
    (sA(i, t, n, g.timeIndex, g.centerBin, x, A * M * k),
      sA(s, t, n, g.timeIndex, g.centerBin, x + 1, A * v * k),
      sA(l, t, n, g.timeIndex, g.centerBin, x + 2, A * w * (0.72 + (y?.leakRisk ?? 0) * 0.18)),
      sA(c, t, n, g.timeIndex, g.centerBin, Math.max(1, Math.floor(x * 0.6)), A * R * k));
  }
  ($f(o), $f(i), $f(s), $f(l), $f(c));
  for (let g = 0; g < r; g += 1)
    d[g] = du(o[g] * 0.28 + i[g] * 0.28 + s[g] * 0.26 + l[g] * 0.2 + c[g] * 0.24);
  return (
    $f(d),
    {
      width: t,
      height: n,
      durationSec: e.durationSec,
      carrierTrace: o,
      orderedField: i,
      bodyField: s,
      residualField: l,
      transientField: c,
      compositeField: d,
      builtFromSignature: `carrier-donor-v2:${e.sourceSignature}`
    }
  );
}
async function _B(e) {
  const epoch = __f333Epoch,
    revision = pe.getState().renderVersion;
  const rendered = await __f333RenderHearing(
    OB({ ...e, projectName: e.snapshot.materialExport.name, valueSource: "right-override" })
  );
  if (epoch !== __f333Epoch || revision !== pe.getState().renderVersion)
    return {
      played: false,
      reason: "The figure or listening mode has changed.",
      machineId: e.machineId
    };
  const current = () => epoch === __f333Epoch && revision === pe.getState().renderVersion;
  const played = await xt.playBufferInternal(
    rendered.buffer,
    rendered.buffer.duration,
    0,
    (p) => {
      if (current()) e.onAudioPosition?.(p);
    },
    () => {
      if (current()) e.onAudioEnd?.();
    },
    {
      playbackRate: 1,
      volume: e.previewGain ?? 1,
      loopPreview: !!e.loopPreview,
      lifecycleMode: "forge-f333-hearing"
    }
  );
  return { played: played && current(), machineId: e.machineId, cacheHit: rendered.cacheHit };
}
function VE(e, t, n, r = 0.05) {
  const a = Math.max(r, n || r),
    o = Math.max(r, Math.min(t, a));
  return { startSec: Math.max(0, Math.min(a - o, e)), durationSec: o };
}
function $B(e, t, n, r = 2.2) {
  const a = Math.max(0.15, Math.min(n, t * r)),
    o = e + t * 0.5;
  return VE(o - a * 0.5, a, n, 0.15);
}
function pc(e) {
  return e.startSec + e.durationSec;
}
function Ty(e, t) {
  const n = Math.max(e.startSec, t.startSec),
    r = Math.min(pc(e), pc(t));
  return r <= n ? null : { startSec: n, durationSec: r - n };
}
function k6e(e, t) {
  return e.startSec >= t.startSec && pc(e) <= pc(t);
}
/* P30 – Stamp Gallery: a deliberate cross-category first contact, not a text list.
 * The thumbnail is sampled from the REAL stamp intensity matrix, without
 * touching stamp state, altering audio, creating images, or allocating per frame. */
/* P35 – deliberate visual and musical curation: 8 Atlas 2026 forms and
 * 8 short contrasting originals. Older sustained variants remain under All.
 * No preset IDs, stored sessions or Stamp Library contents are deleted. */
const __forgeFeaturedStampIds = [
  "barcode-grid--2026-03", // Rhythm Islands – rhythm
  "diamond-body--2026-06", // Facet Strike – transient
  "spiral-knot--2026-01", // Helix Transit – direction
  "cross-lattice--2026-02", // Counterpoint Relay – interplay
  "fan-bridge--2026-04", // Bloom Fan – harmonic fan
  "glass-orb--2026-05", // Prismatic Echo – echo shape
  "suspended-cloud--2026-07", // Meteor Choir – clouds
  "choir-bloom--2026-08", // Breathing Vowels – phrasing
  "zigzag-pentatonic",
  "mirror-waltz", // concise melody
  "click-ladder",
  "pluck-needle", // attack
  "glass-orb", // Glass Orb - resonant form
  "grain-mist", // texture
  "shimmer-rain", // Shimmer Rain - granular air
  "rising-third-call" // short call
];
/* One visible-content contract for atlas thumbnails and the stamp tool.
 * Cropping changes only preset-load geometry, never the stored atlas or arbitrary user stamps. */
function __forgeStampContentRect(stamp) {
  const W = Math.max(1, Math.floor(stamp?.width || 1)),
    H = Math.max(1, Math.floor(stamp?.height || 1)),
    data = stamp?.data || [];
  let x0 = W,
    y0 = H,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if ((data[y * W + x] || 0) > 0.03) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
  if (x1 < 0) return { x0: 0, y0: 0, x1: W, y1: H };
  const px = Math.max(3, (x1 - x0 + 1) * 0.07),
    py = Math.max(3, (y1 - y0 + 1) * 0.07);
  return {
    x0: Math.max(0, Math.floor(x0 - px)),
    y0: Math.max(0, Math.floor(y0 - py)),
    x1: Math.min(W, Math.ceil(x1 + 1 + px)),
    y1: Math.min(H, Math.ceil(y1 + 1 + py))
  };
}
function __forgePresetStampForTool(stamp) {
  const { x0, y0, x1, y1 } = __forgeStampContentRect(stamp),
    width = x1 - x0,
    height = y1 - y0,
    W = stamp.width;
  if (width === stamp.width && height === stamp.height)
    return { width, height, data: stamp.data.slice(), grainData: stamp.grainData.slice() };
  const data = new Float32Array(width * height),
    grainData = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const start = (y0 + y) * W + x0;
    data.set(stamp.data.subarray(start, start + width), y * width);
    grainData.set(stamp.grainData.subarray(start, start + width), y * width);
  }
  return { width, height, data, grainData };
}
function __forgeStampPreviewPixels(preset, width = 108, height = 72) {
  const stamp = preset?.stamp,
    W = Math.max(1, stamp?.width || 1),
    H = Math.max(1, stamp?.height || 1),
    data = stamp?.data || [],
    pixels = new Uint8ClampedArray(width * height * 4);
  const { x0, y0, x1, y1 } = __forgeStampContentRect(stamp);
  const scale = Math.min((width - 8) / (x1 - x0), (height - 8) / (y1 - y0)),
    left = (width - (x1 - x0) * scale) / 2,
    top = (height - (y1 - y0) * scale) / 2;
  const hex = /^#[0-9a-f]{6}$/i.test(preset?.previewColor || "") ? preset.previewColor : "#79ddd1",
    R = parseInt(hex.slice(1, 3), 16),
    G = parseInt(hex.slice(3, 5), 16),
    B = parseInt(hex.slice(5, 7), 16);
  let activePixels = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const off = (y * width + x) * 4,
        srcX = Math.floor((x - left) / scale + x0),
        srcY = Math.floor((y - top) / scale + y0),
        val =
          srcX >= 0 && srcX < W && srcY >= 0 && srcY < H
            ? Math.max(0, Math.min(1, data[srcY * W + srcX] || 0))
            : 0,
        peak = val > 0.02 ? Math.sqrt(val) : 0,
        grid = x % 24 === 0 || y % 18 === 0 ? 5 : 0;
      if (peak > 0.19) activePixels++;
      pixels[off] = Math.min(255, 7 + grid + R * peak * 0.95 + peak * 24);
      pixels[off + 1] = Math.min(255, 13 + grid + G * peak * 0.98 + peak * 19);
      pixels[off + 2] = Math.min(255, 25 + grid + B * peak + peak * 24);
      pixels[off + 3] = 255;
    }
  return { width, height, pixels, activePixels };
}
function __ForgeStampPreviewCanvas({ preset }) {
  const ref = P.useRef(null);
  P.useEffect(() => {
    const canvas = ref.current,
      ctx = canvas?.getContext?.("2d");
    if (!ctx) return;
    const image = __forgeStampPreviewPixels(preset, canvas.width, canvas.height);
    ctx.putImageData(new ImageData(image.pixels, image.width, image.height), 0, 0);
  }, [preset]);
  return P.createElement("canvas", {
    ref,
    width: 108,
    height: 72,
    className: "xen-stamp-tile-canvas",
    "aria-hidden": true,
    "data-stamp-preview": preset.id
  });
}
const __forgeRevisedStampPresetsP31 = __XenStampAtlas2026.refineSustains(Wb);
function JHe(props) {
  const [open, setOpen] = P.useState(true),
    [tab, setTab] = P.useState("presets"),
    [query, setQuery] = P.useState(""),
    [active, setActive] = P.useState(null),
    [checkSerial, setCheckSerial] = P.useState(0),
    [showAll, setShowAll] = P.useState(false);
  const entries = dB((s) => s.entries),
    h = P.createElement;
  const [atlas, setAtlas] = P.useState([]),
    [atlasError, setAtlasError] = P.useState("");
  const [audition, setAudition] = P.useState({ phase: "idle", text: "" });
  const player = P.useRef(null),
    gallery = P.useRef(null);
  P.useEffect(() => {
    const owner = __XenStampFigureAudition.create({ onState: setAudition });
    player.current = owner;
    const unwatch = __forgeObserveIntakeVisibility(gallery.current, () => owner.clear());
    const hidden = () => {
      if (document.hidden) owner.clear();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      unwatch();
      document.removeEventListener("visibilitychange", hidden);
      owner.dispose();
      player.current = null;
    };
  }, []);
  P.useEffect(() => {
    if (!open) player.current?.clear();
  }, [open]);
  P.useEffect(() => {
    let ready = true;
    __XenStampAtlas2026
      .loadVariants(Wb)
      .then((variants) => {
        if (ready) setAtlas(variants);
      })
      .catch((error) => {
        if (ready) setAtlasError("2026 raster decoding unavailable: " + error.message);
      });
    return () => {
      ready = false;
    };
  }, []);
  const allPresets = P.useMemo(() => [...Wb, ...atlas, ...__forgeRevisedStampPresetsP31], [atlas]);

  const choose = (preset) => {
    const state = pe.getState();
    state.setActiveTool("stamp");
    state.updateToolSettings({ brushSize: preset.defaultSize, intensity: preset.defaultIntensity });
    state.setStampData(__forgePresetStampForTool(preset.stamp));
    state.resetStampTransform();
    state.setStampPhase("stamping");
    setActive(preset.id);
    setCheckSerial((v) => v + 1);
    void player.current?.play(preset).catch((error) => {
      console.warn("[Stamp Library preview]", error.message);
    });
  };
  const featured = __forgeFeaturedStampIds
    .map((id) => allPresets.find((p) => p.id === id))
    .filter(Boolean);
  const ordered = [
    ...featured,
    ...allPresets.filter((p) => !__forgeFeaturedStampIds.includes(p.id))
  ];
  const results = ordered.filter((p) =>
    (p.name + " " + p.description + " " + p.tags.join(" "))
      .toLowerCase()
      .includes(query.toLowerCase())
  );
  const presets = showAll || query.trim() ? results : featured;
  return h(
    "section",
    {
      ref: gallery,
      "data-stamp-library": true,
      "data-stamp-library-expanded": open ? "true" : "false",
      className: "xen-stamp-gallery-section rounded border border-neutral-800 bg-black/20 p-2"
    },
    h(
      "button",
      {
        type: "button",
        "aria-expanded": open,
        onClick: () => setOpen(!open),
        className:
          "xen-stamp-gallery-heading flex w-full items-center justify-between gap-2 text-left"
      },
      h(
        "span",
        { className: "text-[11px] uppercase tracking-[0.2em] text-neutral-300" },
        "Stamp Library"
      ),
      h(
        "span",
        { className: "text-[10px] text-cyan-300" },
        allPresets.length + " Presets · " + entries.length + " Custom " + (open ? "▴" : "▾")
      )
    ),
    open &&
      h(
        "div",
        { className: "xen-stamp-library-body", "data-stamp-library-body": true },
        h(
          "div",
          { className: "xen-stamp-library-tabs" },
          ...["presets", "custom", "all"].map((t) =>
            h(
              "button",
              {
                key: t,
                type: "button",
                "aria-pressed": tab === t,
                onClick: () => setTab(t),
                className: "xen-stamp-library-tab" + (tab === t ? " is-active" : "")
              },
              t === "presets" ? "Presets" : t === "custom" ? "Custom" : "Both"
            )
          )
        ),
        tab !== "custom" &&
          h(
            "div",
            { className: "xen-stamp-library-presets" },
            h(
              "div",
              { className: "xen-stamp-gallery-controls" },
              h(
                "span",
                { className: "xen-stamp-gallery-caption", role: "status", title: audition.text },
                audition.phase === "rendering"
                  ? "RENDERING …"
                  : audition.phase === "error"
                    ? "PREVIEW UNAVAILABLE"
                    : "SPECTRAL FORMS"
              ),
              h(
                "div",
                { className: "xen-stamp-gallery-filter", "data-stamp-gallery-featured": !showAll },
                h("button", {
                  type: "button",
                  "aria-pressed": !showAll,
                  onClick: () => setShowAll(false),
                  children: "Curated · " + featured.length
                }),
                h("button", {
                  type: "button",
                  "aria-pressed": showAll,
                  onClick: () => setShowAll(true),
                  children: "All · " + allPresets.length
                })
              )
            ),
            h("input", {
              type: "search",
              "aria-label": "Search stamp presets",
              placeholder: "Find a shape…",
              value: query,
              onChange: (e) => setQuery(e.target.value),
              className: "xen-stamp-gallery-search"
            }),
            (atlasError || audition.phase === "error") &&
              h(
                "div",
                { className: "text-[10px] text-amber-300", role: "status" },
                atlasError || audition.text
              ),
            h(
              "div",
              {
                "data-stamp-presets": true,
                "data-stamp-gallery-grid": true,
                className: "xen-stamp-gallery-grid"
              },
              ...presets.map((p) =>
                h(
                  "button",
                  {
                    key: p.id,
                    type: "button",
                    "data-stamp-preset": p.id,
                    "aria-pressed": active === p.id,
                    onClick: () => choose(p),
                    title: p.description + " · Select and hear with the current Forge hearing",
                    className: "xen-stamp-gallery-tile" + (active === p.id ? " is-selected" : "")
                  },
                  h(
                    "span",
                    { className: "xen-stamp-tile-copy" },
                    h("span", { className: "xen-stamp-tile-name" }, p.name),
                    h(
                      "span",
                      { className: "xen-stamp-tile-category", style: { color: p.previewColor } },
                      p.category || p.bank || "Stamp"
                    )
                  ),
                  h(
                    "span",
                    { className: "xen-stamp-tile-preview" },
                    h(__ForgeStampPreviewCanvas, { preset: p }),
                    active === p.id &&
                      h(
                        "span",
                        {
                          key: checkSerial,
                          className: "xen-stamp-loaded-check",
                          "aria-hidden": true
                        },
                        h(
                          "svg",
                          {
                            className: "xen-stamp-check-svg",
                            viewBox: "0 0 18 18",
                            fill: "none",
                            focusable: "false"
                          },
                          h("path", {
                            className: "xen-stamp-check-stroke",
                            d: "M2 9 L7 14 L16 4",
                            stroke: "currentColor",
                            strokeWidth: 2.5,
                            strokeLinecap: "round",
                            strokeLinejoin: "round"
                          })
                        )
                      )
                  )
                )
              )
            )
          ),
        tab !== "presets" && h(__CustomStampLibrary, props)
      )
  );
}
