/**
 * SpectralForge viewport projection, stamp boundary, main interactive canvas renderer (r4e), and overlays.
 * Sequential IIFE slice of js-019-xen-room-lab split from 02b_lab_spectral_canvas_and_tools.js.
 */
function __forgeResizeViewportProjection(/** @type {import('../ts/forge/forgeStateReducers').ForgeViewportState} */ view, previous, size, spectralWidth, spectralHeight) {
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
function __forgeClampHorizontalViewport(/** @type {import('../ts/forge/forgeStateReducers').ForgeViewportState} */ view, canvasWidth, spectralWidth) {
  const width = Math.max(1, canvasWidth),
    spectral = Math.max(1, spectralWidth),
    span = Number.isFinite(view.spanX)
      ? Math.max(0.005, Math.min(1, view.autoFitX ? 1 : /** @type {number} */ (view.spanX)))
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
function __f35616StampBoundary(clientX, clientY, /** @type {HTMLElement | null} */ canvas, toCell, width, height, farEdge) {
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
    () => __xenForgeMountSprite(/** @type {HTMLCanvasElement} */ (spriteRef.current), cursorSpec, d.current),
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
function qU(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset[]} */ e) {
  return Array.from(new Set(e.map((t) => t.category)));
}
function u4e(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset[]} */ e, t) {
  return qU(e).filter((n) => t === "all" || t === n);
}
function d4e(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset[]} */ e, t) {
  return e.filter((n) => n.category === t);
}
function t_(e, t) {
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
function sK(e, /** @type {import('../ts/forge/donorTimbreAtlas').AnchorBinding[]} */ t) {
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
function UOe(/** @type {{ links: import('../ts/forge/carrierBinding').AnchorLink[] } | null | undefined} */ e) {
  const /** @type {Map<string, number>} */ t = new Map();
  if (!e) return t;
  for (const n of e.links)
    (t.set(n.fromAnchorId, (t.get(n.fromAnchorId) ?? 0) + n.continuityScore),
      t.set(n.toAnchorId, (t.get(n.toAnchorId) ?? 0) + n.continuityScore));
  return t;
}
function KOe(/** @type {import('../ts/forge/carrierBinding').SlotAnchor} */ e) {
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
function $Oe(/** @type {import('../ts/forge/carrierBinding').SlotAnchor[]} */ e) {
  if (!e.length) return 0;
  const t = e.length,
    n = e.reduce((o, i) => o + Math.max(0, i.energy), 0),
    r = e.reduce((o, i) => o + Math.max(0, i.bandwidthBins), 0) / t,
    a = t * 0.45 + Math.min(2, n) * 0.35 + Math.min(6, r) * 0.2;
  return QOe(a / 3);
}
function XOe(/** @type {import('../ts/forge/carrierBinding').SlotAnchor[]} */ e) {
  return e.reduce((t, n) => t + Math.max(0, n.energy), 0);
}
function YOe(/** @type {import('../ts/forge/carrierBinding').SlotAnchor[]} */ e, /** @type {Map<string, number>} */ t) {
  return e.length ? e.reduce((r, a) => r + (t.get(a.id) ?? 0), 0) / e.length : 0;
}
/** @returns {import('../ts/forge/carrierBinding').AnchorSlots} */
function JOe(/** @type {{ width: number; height: number; durationSec: number; anchorsByTime: import('../ts/forge/carrierBinding').SlotAnchor[][] }} */ e, /** @type {{ links: import('../ts/forge/carrierBinding').AnchorLink[] } | null | undefined} */ t) {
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
function ZOe(/** @type {import('../ts/forge/carrierBinding').AnchorSlots} */ e) {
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
function b_(/** @type {number[]} */ e) {
  return e.length ? e.reduce((t, n) => t + n, 0) / e.length : 0;
}
function e_e(/** @type {import('../ts/forge/carrierBinding').AnchorSlot} */ e) {
  if (!e.anchors.length) return "noise";
  const t = { tonal: 0, cluster: 0, noise: 0, transient: 0 };
  for (const n of e.anchors) t[n.regime] += n.energy || 1;
  return Object.entries(t).sort((n, r) => r[1] - n[1])[0]?.[0] ?? "noise";
}
function t_e(e, /** @type {import('../ts/forge/carrierBinding').BindingCell} */ t, /** @type {import('../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ n) {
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
function n_e(e, /** @type {import('../ts/forge/carrierBinding').BindingCell} */ t, /** @type {import('../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ n) {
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
function MK(/** @type {import('../ts/forge/carrierBinding').BindingCell} */ e, /** @type {import('../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ t) {
  const n =
      e.sequenceRecoverability * (0.25 + t.detail.sequenceDecoupling * 0.55) +
      e.prosodicTrace * (0.2 + t.detail.prosodySuppression * 0.65) +
      e.cellEntanglement * (0.1 + t.detail.cellDisentanglement * 0.55),
    r =
      (e.overallLeakRisk ?? 0) * (0.45 + t.detail.orderednessPenalty * 0.35) +
      (e.recommendedSuppression ?? 0) * (0.25 + t.detail.prosodySuppression * 0.35);
  return clampUnit((n / 1.75) * 0.45 + r * 0.55);
}
function r_e(/** @type {import('../ts/forge/carrierBinding').AnchorSlot} */ e, t, /** @type {import('../ts/forge/carrierBinding').BindingCell} */ n, /** @type {import('../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ r) {
  const a = t_e(t, n, r),
    o = n_e(e.density, n, r),
    i = clampUnit(e.totalEnergy / Math.max(1, e.anchors.length)),
    s = clampUnit(e.continuityStrength),
    l =
      a * 0.35 +
      o * 0.25 +
      i * 0.2 +
      s * (0.08 + r.detail.continuityFidelity * 0.08) +
      clampUnit(e.anchors.length / 6) * (0.06 + r.detail.polyAnchorBlend * 0.12) -
      MK(n, r) * (0.18 + r.detail.orderednessPenalty * 0.32);
  return Math.max(0, l);
}
function a_e(/** @type {number[]} */ e) {
  const t = e.reduce((n, r) => n + r, 0);
  return t <= 0 ? new Float32Array(e.map(() => 0)) : new Float32Array(e.map((n) => n / t));
}
/** @returns {import('../ts/forge/carrierBinding').CellAllocations} */
function wK(/** @type {import('../ts/forge/carrierBinding').AnchorSlots} */ e, /** @type {import('../ts/forge/carrierBinding').BindingCells} */ t, n = JS()) {
  const /** @type {import('../ts/forge/carrierBinding').CellAllocation[]} */ r = [];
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
function RK(/** @type {import('../ts/forge/carrierBinding').CellAllocations} */ e) {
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
/** @returns {import('../ts/forge/carrierBinding').CellKind} */
function i_e(/** @type {import('../ts/forge/donorTimbreAtlas').DonorTimbreCell} */ e) {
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
    s = /** @type {[kind: import('../ts/forge/carrierBinding').CellKind, share: number][]} */ ([
      ["ordered", Math.max(0, a - o)],
      ["resonant", n],
      ["residual", t],
      ["transient", r]
    ]);
  s.sort((f, b) => b[1] - f[1]);
  const l = s[0];
  if (!l) return "mixed";
  const [c, d] = l,
    p = s[1]?.[1] ?? 0;
  return d <= 0.05 || Math.abs(d - p) < 0.05 ? "mixed" : c;
}
/** @returns {import('../ts/forge/carrierBinding').BindingCell} */
function s_e(/** @type {import('../ts/forge/donorTimbreAtlas').DonorTimbreCell} */ e) {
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
function l_e(/** @type {import('../ts/forge/donorTimbreAtlas').DonorTimbreAtlas} */ e) {
  return { cells: e.cells.map(s_e) };
}
function c_e(/** @type {import('../ts/forge/carrierBinding').BindingCells} */ e) {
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
function sA(/** @type {Float32Array} */ e, t, n, r, a, o, i) {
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
function $f(/** @type {Float32Array} */ e) {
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
function m_e(/** @type {Xen.Props<'spectralData'>} */ e) {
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
