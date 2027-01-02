/**
 * SpectralForge viewport projection, stamp boundary, main interactive canvas renderer (r4e), and overlays.
 * Sequential IIFE slice of js-019-xen-room-lab split from 02b_lab_spectral_canvas_and_tools.js.
 */
const __CB = __XenTs_carrierBindingAndViewportMath;
const {
  clampForgeHorizontalViewport: __forgeClampHorizontalViewport,
  summarizeAnchorBindings: sK,
  buildAnchorContinuityGraph: qOe,
  buildAnchorSlots: JOe,
  summarizeAnchorSlots: ZOe,
  summarizeCellAllocations: RK,
  buildBindingCellsFromAtlas: l_e,
  summarizeBindingCells: c_e,
  clampTimeWindow: VE,
  expandTimeWindow: $B,
  isTimeWindowContained: k6e
} = __CB;
function __forgeResizeViewportProjection(/** @type {import('../ts/forge/forgeStateReducers').ForgeViewportState} */ view, previous, size, spectralWidth, spectralHeight) {
  return __CB.resizeForgeViewportProjection(view, previous, size, spectralWidth, spectralHeight);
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
    const /** @type {HTMLElement} */ area = containerRef.current,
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
function __f35616StampBoundary(/** @type {number} */ clientX, /** @type {number} */ clientY, /** @type {HTMLElement | null} */ canvas, toCell, /** @type {number} */ width, /** @type {number} */ height, /** @type {boolean} */ farEdge) {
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
    r = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    a = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    staticOverlayRef = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    o = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    i = P.useRef(!1),
    s = P.useRef(null),
    l = P.useRef(!1),
    c = P.useRef(/** @type {{ x: number; y: number; ox: number; oy: number; } | null} */ (null)),
    d = P.useRef(/** @type {{ sx: number; sy: number; } | null} */ (null)),
    p = P.useRef(!1),
    f = P.useRef(/** @type {{ x: number; y: number; } | null} */ (null)),
    b = P.useRef(/** @type {{ markerIndex: number; barIndex: number; } | null} */ (null)),
    spriteRef = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    hitLayerRef = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    dragRafRef = P.useRef(0),
    pendingDragRef = P.useRef(/** @type {{ x: number; y: number; } | null} */ (null)),
    dragStepRef = P.useRef(null),
    rectCacheRef = P.useRef({ rect: /** @type {DOMRect | null} */ (null), at: 0 }),
    hoverBusRef = P.useRef(/** @type {import('../ts/forge/labState').HoverBus} */ ({ current: null, listeners: new Set() })),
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
    let /** @type {ResizeObserver | null} */ ro = null;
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
    () => __xenForgeMountSprite(/** @type {HTMLCanvasElement} */ (spriteRef.current), cursorSpec, d.current),
    [cursorSpec]
  );
  const Qe =
      e === "forge3" &&
      !!Q &&
      pe.getState().sourceAssetContext === "forge3_main" &&
      ne === "linked_body",
    Ne = P.useCallback(
      (/** @type {number} */ be, /** @type {number} */ ve, rectHint = null) => {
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
      (/** @type {number} */ be, /** @type {number} */ ve) => {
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
      (/** @type {number} */ be, /** @type {number} */ ve, /** @type {number} */ Je, Oe = "reseed") => {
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
      (/** @type {number} */ be, /** @type {number} */ ve) => {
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
      (/** @type {Xen.ClientPoint} */ be) => {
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
      (/** @type {Xen.ClientPoint} */ be) => {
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
      (/** @type {Xen.ClientPoint} */ be) => {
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
      (/** @type {Xen.ClientPoint} */ be) => {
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
    /* FORGE-SLEEP-01 */ const track = (/** @type {Xen.MouseInput} */ event) => {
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
      finish = (/** @type {Xen.ClientPoint} */ event) => {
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
      /** @type {number | null} */ Je = null;
    const Oe = () => {
        Je = null;
        const it = Math.max(-JO, Math.min(JO, ve));
        if (((ve = 0), Math.abs(it) < 0.01)) return;
        const Ze = pe.getState();
        if (Ze.activeTool !== "stamp" || Ze.stampPhase !== "stamping") return;
        const st = Math.exp(-it * W5e);
        Ze.setStampScale(ZO(Ze.stampScaleX * st), ZO(Ze.stampScaleY * st));
      },
      Xe = (/** @type {Xen.WheelInput} */ it) => {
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
      (/** @type {Xen.ClientPoint} */ be) => {
        const ve = Ne(be.clientX, be.clientY);
        (pe.getState().setShowPlayheadMarker(!1), xt.previewColumn(M, ve.x, W, 300));
      },
      [Ne, M, W]
    ),
    Se = P.useCallback(
      (/** @type {Xen.FieldInput} */ be) => {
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
function i4e(/** @type {string} */ e, /** @type {string} */ t, /** @type {boolean} */ n) {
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
function s4e(/** @type {boolean} */ e) {
  return `Eraser Mode (X) ${e ? "ON" : "OFF"}`;
}
function c4e(/** @type {boolean} */ e) {
  return [
    "w-9 h-9 flex items-center justify-center rounded text-sm font-bold",
    "transition-all duration-100",
    e
      ? "bg-red-600 shadow-lg shadow-red-500/40 text-white animate-pulse"
      : "bg-gray-800 hover:bg-gray-700 text-gray-400"
  ].join(" ");
}
function qU(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset[]} */ e) {
  return Array.from(new Set(e.map((t) => t.category)));
}
function u4e(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset[]} */ e, /** @type {string} */ t) {
  return qU(e).filter((n) => t === "all" || t === n);
}
function d4e(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset[]} */ e, /** @type {import('../ts/runtime/spectralGridRaster').StampPresetCategory} */ t) {
  return e.filter((n) => n.category === t);
}
function t_(/** @type {string | import('../ts/runtime/spectralGridRaster').StampPresetCategory} */ e, /** @type {string} */ t) {
  return t === e
    ? "bg-cyan-700 text-white"
    : e === "legacy"
      ? "bg-amber-950/40 text-amber-300 hover:bg-amber-900/30"
      : "bg-gray-800 text-gray-400 hover:bg-gray-700";
}
function m4e(/** @type {import('../ts/runtime/spectralGridRaster').StampPresetCategory} */ e) {
  return e === "legacy" ? "legacy bank" : `core · ${e}`;
}
function p4e(/** @type {import('../ts/runtime/spectralGridRaster').StampPresetCategory} */ e) {
  return `text-[10px] uppercase tracking-wide px-1 ${e === "legacy" ? "text-amber-500" : "text-gray-500"}`;
}
function h4e(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset} */ e) {
  return e.legacy
    ? "bg-amber-950/30 hover:bg-amber-900/30 border border-amber-800/40"
    : "bg-gray-800 hover:bg-gray-700";
}
function f4e(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset} */ e) {
  return e.legacy ? "legacy" : e.category;
}
function g4e(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset} */ e) {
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
    l = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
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
  /** @param {string} g */ const b = g => {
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
        children: __XenForgeEraseIcon()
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
function v4e(/** @type {string} */ e, t) {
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
function A4e(/** @type {string} */ e) {
  return y4e.has(e);
}
function x4e(e) {
  const t = CB[e.activeTool] ?? "workbench_only";
  return t === "workbench_plus_body" && e.forge3EditTarget === "workbench" ? "workbench_only" : t;
}
function M4e(/** @type {string} */ e) {
  return CB[e] ?? "workbench_only";
}
function w4e(/** @type {number} */ e) {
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
/** @returns {import('../ts/forge/carrierBinding').CellAllocations} */
function wK(/** @type {import('../ts/forge/carrierBinding').AnchorSlots} */ e, /** @type {import('../ts/forge/carrierBinding').BindingCells} */ t, n = JS()) { return __CB.allocateBindingCellsToSlots(e, t, n); }
function iA(e) { return e8e(e); }
function m_e(/** @type {Xen.Props<'spectralData'>} */ e) {
  return __CB.buildCarrierDonorMaterialField({
    width: Math.max(1, e.skeleton.width || e.spectralData.width || 1),
    height: Math.max(1, e.skeleton.height || e.spectralData.height || 1),
    durationSec: e.durationSec,
    sourceSignature: e.sourceSignature,
    presenceEnergy: ev(e.spectralData).presence.energy,
    anchorsByTime: e.skeleton.anchorsByTime,
    materialFieldCells: e.materialField?.cells,
    allocations: e.materialAllocationPreview?.allocations
  });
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
function pc(/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ e) { return e.startSec + e.durationSec; }
function Ty(/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ e, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ t) { const n = Math.max(e.startSec, t.startSec), r = Math.min(pc(e), pc(t)); return r <= n ? null : { startSec: n, durationSec: r - n }; }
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
function __forgeStampContentRect(/** @type {import('../ts/runtime/spectralGridRaster').SpectralRasterGrid} */ stamp) {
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
function __forgePresetStampForTool(/** @type {import('../ts/runtime/spectralGridRaster').SpectralRasterGrid} */ stamp) {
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
      /** @type {CanvasRenderingContext2D} */ ctx = canvas?.getContext?.("2d");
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
    gallery = P.useRef(/** @type {HTMLElement | null} */ (null));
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
