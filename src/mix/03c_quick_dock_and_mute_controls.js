// Split from src/mix/03_quick_menu__after_eq-core__after_eq-ui.js: floating QuickDock drag geometry, QuickDock UI, mute rows, and hotkeys.
/* WAVE-2: shared floating-dock drag hook & symmetrical pot/cup wood handle used by
   both Quickrack (left-side handle) and One-Shot Fills (mirrored right-side handle). */
function __xenClampDockOffset(/** @type {Record<string, any>} */ {
  dx = 0,
  dy = 0,
  baseRect,
  vw = 1280,
  vh = 800,
  scrollY = 0,
  docHeight = 800,
  isFixed = false,
  handleSide = "left",
  mode = "reclamp"
} = {}) {
  const safeDx = Number.isFinite(dx) ? dx : 0,
    safeDy = Number.isFinite(dy) ? dy : 0;
  if (
    !baseRect ||
    !(baseRect.width > 0) ||
    !Number.isFinite(baseRect.left) ||
    !Number.isFinite(baseRect.top)
  ) {
    return { dx: Math.round(safeDx) || 0, dy: Math.round(safeDy) || 0 };
  }
  const safeVw = Math.max(120, Number.isFinite(vw) ? vw : 1280);
  const safeVh = Math.max(120, Number.isFinite(vh) ? vh : 800);
  const safeScrollY = Math.max(0, Number.isFinite(scrollY) ? scrollY : 0);
  const safeDocH = Math.max(safeVh, Number.isFinite(docHeight) ? docHeight : safeVh);
  const minLeftEdge =
    handleSide === "right"
      ? Math.min(8, 96 - baseRect.width)
      : Math.min(38, Math.max(8, safeVw - 104));
  const maxLeftEdge =
    handleSide === "right"
      ? Math.max(minLeftEdge, safeVw - baseRect.width - 34)
      : Math.max(minLeftEdge, safeVw - Math.min(baseRect.width, 96));
  const minDx = minLeftEdge - baseRect.left;
  const maxDx = maxLeftEdge - baseRect.left;
  let /** @type {number} */ minDy, /** @type {number} */ maxDy;
  if (isFixed) {
    minDy = 8 - baseRect.top;
    maxDy = Math.max(minDy, safeVh - 84 - baseRect.top);
  } else {
    const baseDocTop = baseRect.top + safeScrollY;
    const minDocTop = mode === "drag" ? Math.max(8, safeScrollY + 8) : 8;
    const maxDocTop =
      mode === "drag"
        ? Math.max(minDocTop, safeScrollY + safeVh - 84)
        : safeScrollY === 0 && baseDocTop <= safeVh - 84
          ? Math.max(minDocTop, safeVh - 84)
          : Math.max(
              minDocTop,
              Math.min(safeDocH - 84, Math.max(safeVh - 84, safeScrollY + safeVh - 84, baseDocTop))
            );
    minDy = minDocTop - baseDocTop;
    maxDy = maxDocTop - baseDocTop;
  }
  return {
    dx: Math.round(Math.max(minDx, Math.min(maxDx, safeDx))) || 0,
    dy: Math.round(Math.max(minDy, Math.min(maxDy, safeDy))) || 0
  };
}
if (typeof globalThis !== "undefined") globalThis.__xenClampDockOffset = __xenClampDockOffset;
function __xenReadAppliedTranslate(el) {
  try {
    const t = typeof getComputedStyle === "function" && el ? getComputedStyle(el).transform : "";
    if (!t || t === "none") return { tx: 0, ty: 0 };
    const m = t.match(/^matrix\(([^)]+)\)$/);
    if (m) {
      const p = m[1].split(",").map(Number);
      if (p.length === 6 && Number.isFinite(p[4]) && Number.isFinite(p[5]))
        return { tx: p[4], ty: p[5] };
    }
    const m3 = t.match(/^matrix3d\(([^)]+)\)$/);
    if (m3) {
      const p = m3[1].split(",").map(Number);
      if (p.length === 16 && Number.isFinite(p[12]) && Number.isFinite(p[13]))
        return { tx: p[12], ty: p[13] };
    }
  } catch {}
  return { tx: 0, ty: 0 };
}
function __xenUseDraggableDock({
  dockRef,
  measureSelector = /** @type {string | undefined} */ (undefined),
  storageKey,
  cssDx,
  cssDy,
  handleSide = "left",
  collapsed = false,
  moveEvent = /** @type {string | null} */ (null)
}) {
  const [dragOffset, setDragOffset] = P.useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (raw && Number.isFinite(raw.dx) && Number.isFinite(raw.dy))
        return { dx: Math.round(raw.dx) || 0, dy: Math.round(raw.dy) || 0 };
    } catch {}
    return { dx: 0, dy: 0 };
  });
  const [dragging, setDragging] = P.useState(false);
  const dragOffsetRef = P.useRef(dragOffset);
  dragOffsetRef.current = dragOffset;
  const draggingRef = P.useRef(false);
  const emitMove = P.useCallback(() => {
    if (moveEvent)
      try {
        window.dispatchEvent(new Event(moveEvent));
      } catch {}
  }, [moveEvent]);
  const saveDragOffset = P.useCallback(
    (next) => {
      const clean = { dx: Math.round(next.dx) || 0, dy: Math.round(next.dy) || 0 };
      dragOffsetRef.current = clean;
      setDragOffset(clean);
      try {
        if (clean.dx === 0 && clean.dy === 0) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, JSON.stringify(clean));
      } catch {}
      emitMove();
    },
    [storageKey, emitMove]
  );
  const getMeasureEl = P.useCallback(() => {
    const /** @type {HTMLElement} */ dockEl = dockRef.current;
    if (!dockEl) return null;
    return (measureSelector && dockEl.querySelector(measureSelector)) || dockEl;
  }, [dockRef, measureSelector]);
  const measureDockGeometry = P.useCallback(() => {
    const dockEl = dockRef.current,
      rackEl = getMeasureEl();
    if (!dockEl || !rackEl) return null;
    const rect = rackEl.getBoundingClientRect();
    if (!(rect.width > 0)) return null;
    const applied = __xenReadAppliedTranslate(dockEl);
    let isFixed = false;
    try {
      isFixed = getComputedStyle(dockEl).position === "fixed";
    } catch {}
    return {
      dockEl,
      rackEl,
      applied,
      isFixed,
      baseRect: {
        left: rect.left - applied.tx,
        top: rect.top - applied.ty,
        width: rect.width,
        height: rect.height
      }
    };
  }, [dockRef, getMeasureEl]);
  const clampDragOffset = P.useCallback(
    (/** @type {number} */ dx, /** @type {number} */ dy, baseRect, isFixed = false, mode = "drag") => {
      const vw =
        typeof document !== "undefined"
          ? document.documentElement?.clientWidth || window.innerWidth
          : 1280;
      const vh = typeof window !== "undefined" ? window.innerHeight : 800;
      const scrollY = typeof window !== "undefined" ? window.scrollY : 0;
      const docHeight =
        typeof document !== "undefined" ? document.documentElement?.scrollHeight || vh : vh;
      return __xenClampDockOffset({
        dx,
        dy,
        baseRect,
        vw,
        vh,
        scrollY,
        docHeight,
        isFixed,
        handleSide,
        mode
      });
    },
    [handleSide]
  );
  const onPointerDown = P.useCallback(
    (/** @type {Xen.PointerInput} */ e) => {
      if ((e.pointerType === "mouse" || e.pointerType === undefined) && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const geo = measureDockGeometry();
      if (!geo) return;
      const { dockEl, baseRect, applied, isFixed } = geo;
      const startX = e.clientX,
        startY = e.clientY,
        startDx = Math.round(applied.tx) || 0,
        startDy = Math.round(applied.ty) || 0;
      let liveDx = startDx,
        liveDy = startDy,
        moved = false;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      draggingRef.current = true;
      setDragging(true);
      const onMove = (/** @type {Xen.ClientPoint} */ ev) => {
        const next = clampDragOffset(
          startDx + (ev.clientX - startX),
          startDy + (ev.clientY - startY),
          baseRect,
          isFixed,
          "drag"
        );
        if (next.dx !== liveDx || next.dy !== liveDy) {
          if (!moved) emitMove();
          moved = true;
        }
        liveDx = next.dx;
        liveDy = next.dy;
        dockEl.style.setProperty(cssDx, liveDx + "px");
        dockEl.style.setProperty(cssDy, liveDy + "px");
        dockEl.classList.toggle("is-drag-moved", liveDx !== 0 || liveDy !== 0);
      };
      const onEnd = () => {
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", onEnd, true);
        window.removeEventListener("pointercancel", onEnd, true);
        draggingRef.current = false;
        setDragging(false);
        if (moved) saveDragOffset({ dx: liveDx, dy: liveDy });
      };
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerup", onEnd, true);
      window.addEventListener("pointercancel", onEnd, true);
    },
    [measureDockGeometry, clampDragOffset, saveDragOffset, cssDx, cssDy, emitMove]
  );
  const onKeyDown = P.useCallback(
    (/** @type {Xen.KeyInput} */ e) => {
      if (e.key === "Home" || e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        saveDragOffset({ dx: 0, dy: 0 });
        return;
      }
      const step = e.shiftKey ? 48 : 16;
      const map = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step]
      };
      const delta = map[e.key];
      if (!delta) return;
      e.preventDefault();
      e.stopPropagation();
      const geo = measureDockGeometry(),
        cur = dragOffsetRef.current;
      saveDragOffset(
        clampDragOffset(
          cur.dx + delta[0],
          cur.dy + delta[1],
          geo?.baseRect || null,
          !!geo?.isFixed,
          "drag"
        )
      );
    },
    [measureDockGeometry, clampDragOffset, saveDragOffset]
  );
  const dragMoved = dragOffset.dx !== 0 || dragOffset.dy !== 0;
  P.useEffect(() => {
    if (!dragMoved || collapsed) return;
    let raf1 = 0,
      raf2 = 0,
      cancelled = false;
    const reclamp = () => {
      if (cancelled || draggingRef.current) return;
      const cur = dragOffsetRef.current;
      if (cur.dx === 0 && cur.dy === 0) return;
      const geo = measureDockGeometry();
      if (!geo) return;
      const next = clampDragOffset(cur.dx, cur.dy, geo.baseRect, geo.isFixed, "reclamp");
      if (next.dx !== cur.dx || next.dy !== cur.dy) saveDragOffset(next);
    };
    const schedule = () => {
      if (raf1) cancelAnimationFrame(raf1);
      raf1 = requestAnimationFrame(() => {
        raf1 = 0;
        reclamp();
      });
    };
    // Reclamp immediately after mount/uncollapse and once more after stage-layout settles.
    raf1 = requestAnimationFrame(() => {
      raf1 = 0;
      reclamp();
      if (!cancelled)
        raf2 = requestAnimationFrame(() => {
          raf2 = 0;
          reclamp();
        });
    });
    window.addEventListener("resize", schedule);
    let /** @type {MutationObserver | null} */ mo = null,
      /** @type {ResizeObserver | null} */ ro = null;
    try {
      if (typeof MutationObserver !== "undefined" && document.documentElement) {
        mo = new MutationObserver(schedule);
        mo.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["class", "style"]
        });
      }
    } catch {}
    try {
      if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(schedule);
        const parent = dockRef.current?.offsetParent || document.body;
        if (parent instanceof Element) ro.observe(parent);
      }
    } catch {}
    return () => {
      cancelled = true;
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      window.removeEventListener("resize", schedule);
      mo?.disconnect();
      ro?.disconnect();
    };
  }, [dragMoved, collapsed, dockRef, measureDockGeometry, clampDragOffset, saveDragOffset]);
  const reset = P.useCallback(
    (/** @type {Xen.FieldInput} */ e) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      saveDragOffset({ dx: 0, dy: 0 });
    },
    [saveDragOffset]
  );
  return { dragOffset, dragging, dragMoved, saveDragOffset, onPointerDown, onKeyDown, reset };
}
function __xenWoodDragHandle({
  className,
  svgClassName,
  gradPrefix,
  mirrored = false,
  name,
  dock
}) {
  const mId = gradPrefix + "Metal",
    wId = gradPrefix + "Wood",
    bId = gradPrefix + "Brass";
  const shapes = [
    u.jsx("path", {
      d: "M23.5 4.5 H28 V14.5 H23.5 Q22 14.5 22 13 V6 Q22 4.5 23.5 4.5 Z",
      fill: `url(#${mId})`,
      stroke: "#3a7d8c",
      strokeWidth: 1
    }),
    u.jsx("path", {
      d: "M23.5 41.5 H28 V51.5 H23.5 Q22 51.5 22 50 V43 Q22 41.5 23.5 41.5 Z",
      fill: `url(#${mId})`,
      stroke: "#3a7d8c",
      strokeWidth: 1
    }),
    u.jsx("circle", { cx: 25.2, cy: 9.5, r: 1.25, fill: "#8cd8e6", fillOpacity: 0.68 }),
    u.jsx("circle", { cx: 25.2, cy: 46.5, r: 1.25, fill: "#8cd8e6", fillOpacity: 0.68 }),
    u.jsx("path", {
      d: "M23 6.5 H11 C6.8 6.5 5 9.2 5 13.5 V42.5 C5 46.8 6.8 49.5 11 49.5 H23 V43.8 H13.5 C11.4 43.8 10.6 42.6 10.6 40.5 V15.5 C10.6 13.4 11.4 12.2 13.5 12.2 H23 Z",
      fill: `url(#${mId})`,
      stroke: "#468f9e",
      strokeWidth: 1.1,
      strokeLinejoin: "round"
    }),
    u.jsx("path", {
      d: "M22 8.1 H11.5 C8.5 8.1 7 9.8 7 12.8",
      fill: "none",
      stroke: "#9be8f4",
      strokeOpacity: 0.36,
      strokeWidth: 0.8,
      strokeLinecap: "round"
    }),
    u.jsx("path", {
      d: "M22 47.9 H11.5 C8.5 47.9 7 46.2 7 43.2",
      fill: "none",
      stroke: "#9be8f4",
      strokeOpacity: 0.36,
      strokeWidth: 0.8,
      strokeLinecap: "round"
    }),
    u.jsx("rect", {
      x: 3.3,
      y: 13.8,
      width: 9.2,
      height: 2.7,
      rx: 1.2,
      fill: `url(#${bId})`,
      stroke: "#3a220c",
      strokeWidth: 0.65
    }),
    u.jsx("rect", {
      x: 3.3,
      y: 39.5,
      width: 9.2,
      height: 2.7,
      rx: 1.2,
      fill: `url(#${bId})`,
      stroke: "#3a220c",
      strokeWidth: 0.65
    }),
    u.jsx("rect", {
      x: 2.6,
      y: 16.1,
      width: 10.6,
      height: 23.8,
      rx: 3.4,
      fill: `url(#${wId})`,
      stroke: "#d89a64",
      strokeOpacity: 0.62,
      strokeWidth: 0.85
    }),
    u.jsx("line", {
      x1: 4.8,
      y1: 18.5,
      x2: 4.8,
      y2: 37.5,
      stroke: "#ffd8b0",
      strokeOpacity: 0.42,
      strokeWidth: 0.9,
      strokeLinecap: "round"
    }),
    u.jsx("path", {
      d: "M7.5 18 C8.5 23 8.5 33 7.5 38",
      fill: "none",
      stroke: "#2b0904",
      strokeOpacity: 0.55,
      strokeWidth: 0.9,
      strokeLinecap: "round"
    }),
    u.jsx("path", {
      d: "M10.1 18.5 C9.3 23.5 9.3 32.5 10.1 37.5",
      fill: "none",
      stroke: "#220603",
      strokeOpacity: 0.48,
      strokeWidth: 0.8,
      strokeLinecap: "round"
    })
  ];
  return u.jsx("button", {
    type: "button",
    className:
      className + (dock.dragging ? " is-dragging" : "") + (dock.dragMoved ? " is-moved" : ""),
    "aria-label": `Move ${name} (drag to reposition, double-click to reset)`,
    title: dock.dragMoved
      ? `Drag to move ${name} · Double-click to reset to start position`
      : `Drag to move ${name} anywhere · Double-click to reset`,
    onPointerDown: dock.onPointerDown,
    onDoubleClick: dock.reset,
    onKeyDown: dock.onKeyDown,
    children: u.jsxs("svg", {
      className: svgClassName,
      viewBox: "0 0 28 56",
      width: 28,
      height: 56,
      "aria-hidden": true,
      focusable: "false",
      children: [
        u.jsxs("defs", {
          children: [
            u.jsxs("linearGradient", {
              id: mId,
              x1: "0",
              y1: "0",
              x2: "1",
              y2: "0",
              children: [
                u.jsx("stop", { offset: "0%", stopColor: "#205666" }),
                u.jsx("stop", { offset: "48%", stopColor: "#103340" }),
                u.jsx("stop", { offset: "100%", stopColor: "#071b24" })
              ]
            }),
            u.jsxs("linearGradient", {
              id: wId,
              x1: "0",
              y1: "0",
              x2: "1",
              y2: "0",
              children: [
                u.jsx("stop", { offset: "0%", stopColor: "#d4844a" }),
                u.jsx("stop", { offset: "26%", stopColor: "#9e4422" }),
                u.jsx("stop", { offset: "68%", stopColor: "#5c1f10" }),
                u.jsx("stop", { offset: "100%", stopColor: "#2b0b06" })
              ]
            }),
            u.jsxs("linearGradient", {
              id: bId,
              x1: "0",
              y1: "0",
              x2: "1",
              y2: "0",
              children: [
                u.jsx("stop", { offset: "0%", stopColor: "#f2cf94" }),
                u.jsx("stop", { offset: "50%", stopColor: "#b68242" }),
                u.jsx("stop", { offset: "100%", stopColor: "#613e18" })
              ]
            })
          ]
        }),
        u.jsxs("g", {
          transform: mirrored ? "translate(28 0) scale(-1 1)" : undefined,
          children: shapes
        })
      ]
    })
  });
}
/**
 * Musical live-trigger binding for Quick Rack controls (tiles, mute switches,
 * and lane tabs). Fires immediately on primary pointer press (pointerdown),
 * mirroring One-Shot Fills and Wave Starter, while keeping keyboard activation
 * (Enter/Space) and synthetic `.click()` calls working without double-firing.
 */
function __xenQuickPressProps(action) {
  return {
    onPointerDown: (event) => {
      if (event.button !== 0 || event.ctrlKey) return;
      event.currentTarget.__xenQuickPtrDown = true;
      if (event.shiftKey) event.preventDefault();
      action(event);
    },
    onKeyDown: (/** @type {Xen.KeyInput} */ event) => {
      if (event.key === "Enter" || event.key === " ") event.currentTarget.__xenQuickPtrDown = false;
    },
    onClick: (event) => {
      if (event.currentTarget.__xenQuickPtrDown) {
        event.currentTarget.__xenQuickPtrDown = false;
        return;
      }
      if (event.shiftKey) event.preventDefault();
      action(event);
    }
  };
}
function __QuickDock({ params = /** @type {Record<string, any>} */ ({}), update = () => {} } = {}) {
  const displayMode = P.useSyncExternalStore(
    __XenQuickDisplay.subscribe,
    __XenQuickDisplay.snapshot,
    __XenQuickDisplay.snapshot
  );
  const recStatus = P.useSyncExternalStore(
    __XenLoopRec.subscribe,
    __XenLoopRec.snapshot,
    __XenLoopRec.snapshot
  );
  const layerIds = P.useSyncExternalStore(
    __XenMaterialLayers.subscribe,
    __XenMaterialLayers.snapshot,
    __XenMaterialLayers.snapshot
  );
  const primaryOff = P.useSyncExternalStore(
    __XenMaterialPrimarySwitch.subscribe,
    __XenMaterialPrimarySwitch.snapshot,
    __XenMaterialPrimarySwitch.snapshot
  );
  const s = P.useSyncExternalStore(__XenQuick.subscribe, __XenQuick.snapshot, __XenQuick.snapshot),
    [remove, setRemove] = P.useState(null),
    [editor, setEditor] = P.useState(null),
    [message, setMessage] = P.useState(""),
    [saveOpen, setSaveOpen] = P.useState(false);
  const metaState = P.useSyncExternalStore(
    __XenMetaSessions.subscribe,
    __XenMetaSessions.snapshot,
    __XenMetaSessions.snapshot
  );
  const [collapsed, setCollapsed] = P.useState(() => {
    try {
      return localStorage.getItem("xensonar.quickrack.collapsed.v1") === "1";
    } catch {
      return false;
    }
  });
  const dockRef = P.useRef(/** @type {HTMLElement | null} */ (null));
  const dockDrag = __xenUseDraggableDock({
    dockRef,
    measureSelector: ".xen-quick-collection.is-right-docked",
    storageKey: "xensonar.quickrack.offset.v1",
    cssDx: "--xen-quick-dx",
    cssDy: "--xen-quick-dy",
    handleSide: "left",
    collapsed,
    moveEvent: "xensonar:quickrack-move"
  });
  const { dragOffset, dragging, dragMoved } = dockDrag;
  const toggleCollapsed = () => {
    const value = !collapsed;
    try {
      localStorage.setItem("xensonar.quickrack.collapsed.v1", value ? "1" : "0");
    } catch {}
    if (value) {
      setSaveOpen(false);
      setRemove(null);
      setMessage("");
    }
    setCollapsed(value);
  };
  const navigateSaved = (/** @type {number} */ direction) => {
    if (!__XenMetaSessions.ensureHydrated()) {
      setMessage(__XenMetaSessions.snapshot().error);
      return;
    }
    const current = __XenMetaSessions.snapshot(),
      target = __xenMetaNeighbor(current, direction);
    if (!target) return;
    const live = __XenQuick.getItems(),
      active = current.activePalette?.items;
    if (
      (!active ? live.length > 0 : JSON.stringify(live) !== JSON.stringify(active)) &&
      !window.confirm("Discard unsaved Quickrack changes and switch to " + target.name + "?")
    )
      return;
    __XenMetaAudition.stop(); // A session selector must never turn a preview into an accidental note.
    if (!__XenMetaSessions.activateSaved(target.id))
      setMessage(__XenMetaSessions.snapshot().error || "Could not switch session.");
    else {
      setMessage("");
      setRemove(null);
    }
  };
  const columns = P.useMemo(() => {
    const next = { grid: [], material: [], rootFollow: [], drum: [], bass: [] };
    for (const entry of s.items) next[entry.kind]?.push(entry);
    return next;
  }, [s.items]);
  // A pulse is an event observed by THIS mounted room, never restored state.
  const observedPulse = P.useRef(s.pulse),
    [flash, setFlash] = P.useState(0);
  P.useEffect(() => {
    if (observedPulse.current === s.pulse) return;
    observedPulse.current = s.pulse;
    setFlash(s.pulse);
    const timer = setTimeout(() => setFlash(0), 2300);
    return () => clearTimeout(timer);
  }, [s.pulse]);
  /* Do not display the provisional left dock before its first geometry measurement. */
  const [layout, setLayout] = P.useState(() => ({ leftTop: 156, leftHeight: 52, ready: false }));
  /* LANE-FOLLOW-01: the rack is as tall as the LIVE session needs (it used to follow the longest list of every saved session and a stored maximum, so it never shrank back) */
  const universalRows = __xenQuickGlobalRows(null, s.items);
  const universalGridPx = __xenQuickRowsPx(universalRows);
  const sessionLabel = __XenMetaSessions.liveSessionLabel();
  const needed = collapsed
    ? 26
    : 38 + universalGridPx + (remove ? 70 : 0) + (message ? 30 : 0) + (sessionLabel ? 20 : 0);
  P.useLayoutEffect(() => {
    let frame = 0,
      settledFrames = 0,
      lastBootGeometry = "",
      layoutIsReady = false;
    const measure = () => {
      frame = 0;
      const pan = document.querySelector(
        '.xen-performance [aria-label="Keyboard"] .xen-performance-pan'
      );
      const panel = document.querySelector(".xen-performance");
      const bottom = Math.max(
        pan?.getBoundingClientRect().bottom ?? 148,
        panel?.getBoundingClientRect().bottom ?? 148
      );
      const leftTop = Math.max(156, bottom + 8),
        leftAvailable = Math.max(0, Math.floor(window.innerHeight - 72 - leftTop));
      // One canonical fixed-right Quick Rack. The CSS rail variable owns width;
      // this observer only tracks the left landing zone and recorder marker.
      const next = { leftTop, leftHeight: leftAvailable, ready: true };
      // Keep the dock hidden until two consecutive frame measurements agree.
      // Otherwise the first visible frame can briefly expose provisional geometry.
      const signature = [leftTop, leftAvailable, needed, collapsed].join("|");
      if (!layoutIsReady) {
        settledFrames = signature === lastBootGeometry ? settledFrames + 1 : 1;
        lastBootGeometry = signature;
        if (settledFrames < 2) {
          queue();
          return;
        }
        layoutIsReady = true;
      }
      // The recorder marker begins AFTER the rendered rack. Reading its actual
      // bottom avoids crushing the marker when a longer saved session increases
      // the shared grid height; collapsing frees the recorder area again.
      const visibleCollection = collapsed
        ? null
        : document.querySelector(".xen-quick-collection.is-right-docked");
      const markerTop = collapsed
        ? 156
        : Math.ceil(
            Math.max(156, visibleCollection?.getBoundingClientRect().bottom ?? 156 + needed) + 10
          );
      document.documentElement.style.setProperty("--xen-quick-marker-top", markerTop + "px");
      setLayout((old) => (Object.keys(next).every((k) => old[k] === next[k]) ? old : next));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    queue();
    window.addEventListener("resize", queue);
    window.addEventListener("scroll", queue, { passive: true });
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(queue) : null;
    const pan = document.querySelector(
        '.xen-performance [aria-label="Keyboard"] .xen-performance-pan'
      ),
      panel = document.querySelector(".xen-performance");
    if (pan instanceof Element) observer?.observe(pan);
    if (panel instanceof Element) observer?.observe(panel);
    const quickCollection = document.querySelector(".xen-quick-collection.is-right-docked");
    if (quickCollection instanceof Element) observer?.observe(quickCollection);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", queue);
      window.removeEventListener("scroll", queue);
      document.documentElement.style.removeProperty("--xen-quick-marker-top");
    };
  }, [universalRows, needed, collapsed]);
  const dragHandle = __xenWoodDragHandle({
    className: "xen-quick-drag-handle",
    svgClassName: "xen-quick-drag-handle-svg",
    gradPrefix: "xenQh",
    mirrored: false,
    name: "Quickrack",
    dock: dockDrag
  });
  const allColumnsFilled = Object.values(columns).every((entries) => entries.length > 0);
  const collection = u.jsxs("div", {
    className: "xen-quick-collection is-right-docked" + (collapsed ? " is-collapsed" : ""),
    style: {
      right: "var(--xen-side-rail-inset)",
      width: "var(--xen-side-rail-width)",
      "--xen-quick-rows-height": universalGridPx + "px"
    },
    children: [
      u.jsxs("div", {
        className: "xen-quick-mutes-save",
        children: [
          u.jsx(__QuickMuteRow, {
            params,
            update,
            showIcons: displayMode === "title" || !allColumnsFilled,
            titleMode: displayMode === "title"
          }),
          u.jsx("button", {
            type: "button",
            className: "xen-quick-save-trigger",
            "aria-label": "Save Quickrack Session in Meta Menu",
            "aria-haspopup": "dialog",
            onClick: () => {
              if (__XenMetaSessions.ensureHydrated()) setSaveOpen(true);
              else setMessage(__XenMetaSessions.snapshot().error);
            },
            children: "💾"
          }),
          u.jsx("button", {
            type: "button",
            className: "xen-quick-collapse-trigger",
            "aria-label": collapsed ? "Expand Quickrack" : "Collapse Quickrack",
            "aria-expanded": !collapsed,
            onClick: toggleCollapsed,
            children: __xenQuickCollapseArrow(collapsed)
          }),
          dragHandle
        ]
      }),
      u.jsx(__QuickColumns, {
        columns,
        render: (entry, index, kind) =>
          u.jsxs(
            "button",
            {
              type: "button",
              className:
                "xen-quick-tile" +
                (displayMode === "title" ? " is-title-mode" : "") +
                (entry.kind === "material" &&
                params.materialLoopActive &&
                layerIds.includes(entry.id)
                  ? " is-parallel-material"
                  : "") +
                ((entry.kind !== "material" || (params.materialLoopActive && !primaryOff)) &&
                !(__XenQuickSelectableLanes[kind] && __xenQuickSelectionView(params, kind).empty) &&
                s.selectedByKind?.[kind] ===
                  (kind === "grid" ? entry.instanceId || "legacy:" + entry.id : entry.id)
                  ? " is-selected-live"
                  : "") +
                (s.tilePulse?.kind === kind &&
                s.tilePulse?.id ===
                  (kind === "grid" ? entry.instanceId || "legacy:" + entry.id : entry.id)
                  ? " is-key-pulse"
                  : "") +
                (Object.keys(__xenQuickTint(entry)).length ? " is-session-tinted" : ""),
              style: (() => {
                const tint = __xenQuickTint(entry);
                return {
                  "--xen-session-border": tint.border ?? "#285765",
                  "--xen-session-bg": tint.background ?? "#0a2530"
                };
              })(),
              "data-xen-shortcut-kind": kind,
              "data-xen-shortcut-id": entry.instanceId || entry.id,
              "aria-pressed":
                entry.kind === "material"
                  ? !!params.materialLoopActive &&
                    (layerIds.includes(entry.id) ||
                      (s.selectedByKind?.material === entry.id && !primaryOff))
                  : __XenQuickSelectableLanes[kind]
                    ? !__xenQuickSelectionView(params, kind).empty &&
                      s.selectedByKind?.[kind] === entry.id
                    : undefined,
              title:
                __xenQuickEntryTitle(entry) +
                (entry.kind === "material"
                  ? __XenMetaSessions.activeSessionTakeIds().includes(entry.id)
                    ? " · Press: toggle/exclusive · Shift-press: layer · Right-click: delete Session audio (confirmation)."
                    : " · Press: toggle/exclusive · Shift-press: layer · Right-click: remove from Session."
                  : ""),
              "aria-label": __xenMaterialDisplayName(entry),
              ...__xenQuickPressProps((event) => {
                if (
                  entry.kind === "material" &&
                  __XenMetaSessions.activeSessionTakeIds().includes(entry.id)
                )
                  __XenLoopRec.observe("quick-tile-click", {
                    id: entry.id,
                    shift: !!event.shiftKey,
                    active: !!params.materialLoopActive,
                    selected: __XenQuick.adapters.get("material")?.selected ?? null,
                    layerIds: __XenMaterialLayers.snapshot()
                  });
                void __xenQuickTileAction(entry, { shift: !!event.shiftKey, params, update })
                  .then((message) => {
                    if (
                      entry.kind === "material" &&
                      __XenMetaSessions.activeSessionTakeIds().includes(entry.id)
                    )
                      __XenLoopRec.observe("quick-tile-result", {
                        id: entry.id,
                        message: message ?? null,
                        adapterSelected: __XenQuick.adapters.get("material")?.selected ?? null,
                        selectedByKind: __XenQuick.snapshot().selectedByKind?.material ?? null,
                        layerIds: __XenMaterialLayers.snapshot()
                      });
                    if (message !== null) setMessage(message);
                  })
                  .catch((error) => {
                    if (
                      entry.kind === "material" &&
                      __XenMetaSessions.activeSessionTakeIds().includes(entry.id)
                    )
                      __XenLoopRec.observe("quick-tile-failed", {
                        id: entry.id,
                        error: String(error?.message || error)
                      });
                    setMessage("Preparation: " + error.message);
                  });
              }),
              onContextMenu: (e) => {
                e.preventDefault();
                if (entry.kind === "material") {
                  setEditor(entry);
                  return;
                }
                // Shift-click is the additive action; right-click means remove.
                setRemove(entry);
              },
              children: [
                ...(displayMode === "title"
                  ? [
                      u.jsx("span", {
                        className: "xen-quick-title-index",
                        "aria-hidden": true,
                        children: index + 1
                      }),
                      u.jsx("span", {
                        className: "xen-quick-short-title",
                        "aria-hidden": true,
                        style:
                          entry.kind === "material" &&
                          entry.id.startsWith("loop-rec-") &&
                          /^Loop \d{4,}$/.test(entry.name.trim())
                            ? { fontSize: 9 }
                            : undefined,
                        children: __xenQuickShortTitle({
                          ...entry,
                          name: __xenMaterialDisplayName(entry)
                        })
                      }),
                      entry.kind === "grid"
                        ? u.jsx("span", {
                            className: "xen-quick-grid-pattern",
                            "aria-hidden": true,
                            children: __xenQuickGridPatternShort(entry)
                          })
                        : u.jsx(__QuickHotkey, {
                            kind,
                            id: entry.id,
                            params,
                            hotkeys: s.hotkeys,
                            display: "title"
                          })
                    ]
                  : [
                      u.jsx("span", {
                        className:
                          "xen-quick-symbol" +
                          (entry.kind === "rootFollow" ? " xen-quick-rfl" : ""),
                        children: __XenQuick.icons[entry.kind]
                      }),
                      u.jsx("span", { className: "xen-quick-index", children: index + 1 }),
                      u.jsx(__QuickHotkey, { kind, id: entry.id, params, hotkeys: s.hotkeys })
                    ]),
                __xenQuickBassGridFlag(entry)
              ]
            },
            __xenGridKey(entry)
          )
      }),
      sessionLabel &&
        u.jsxs("div", {
          className: "xen-quick-session-controls",
          children: [
            u.jsxs("div", {
              className: "xen-quick-session-stepper",
              children: [
                u.jsx("button", {
                  type: "button",
                  className: "xen-quick-session-nav",
                  "aria-label": "Previous session",
                  title: "Previous session",
                  disabled:
                    Math.max(metaState?.saved?.length ?? 0, metaState?.archiveCount ?? 0) < 2,
                  onClick: () => navigateSaved(-1),
                  children: "‹"
                }),
                u.jsx("button", {
                  type: "button",
                  className: "xen-quick-session-nav",
                  "aria-label": "Next session",
                  title: "Next session",
                  disabled:
                    Math.max(metaState?.saved?.length ?? 0, metaState?.archiveCount ?? 0) < 2,
                  onClick: () => navigateSaved(1),
                  children: "›"
                })
              ]
            }),
            u.jsx("span", {
              className: "xen-quick-session-caption",
              title: "Active saved session",
              children: "Session: " + sessionLabel
            })
          ]
        }),
      editor &&
        u.jsx(__XenLoopRackBarEditor, {
          entry: editor,
          onClose: () => setEditor(null),
          onSaved: (saved) => {
            setMessage(saved.name + " added as a new material. Original preserved.");
          },
          onRemove: () => {
            void __xenReleaseSessionTakeToLibrary(editor)
              .then((ok) => {
                if (ok) {
                  __xenQuickAfterMaterialRemoved(editor, params, update);
                  setMessage(
                    __xenMaterialDisplayName(editor) +
                      " removed from this Session; original retained."
                  );
                  setEditor(null);
                } else
                  setMessage(
                    __XenMetaSessions.snapshot().error ||
                      "Could not remove this material reference."
                  );
              })
              .catch((error) => setMessage("Remove failed: " + error.message));
          },
          onRenamed: (saved) => {
            setEditor((prev) => (prev?.id === saved.id ? { ...prev, name: saved.name } : prev));
            setMessage(
              "Original renamed: " + saved.name + " · Session reference still uses the same ID."
            );
          },
          onDelete: () => {
            if (!__XenMetaSessions.activeSessionTakeIds().includes(editor.id)) {
              setMessage("Loop belongs to another Session; deletion cancelled.");
              return;
            }
            void LI(editor.id)
              .then((deleted) => {
                if (!deleted) return;
                __xenQuickAfterMaterialRemoved(editor, params, update);
                setMessage(editor.name + " permanently deleted from Session.");
                setEditor(null);
              })
              .catch((error) => setMessage("Loop deletion failed: " + error.message));
          }
        }),
      remove &&
        u.jsxs("div", {
          className: "xen-quick-confirm",
          children: [
            u.jsx("span", { children: "„" + remove.name + "“?" }),
            u.jsx("button", {
              type: "button",
              onClick: async () => {
                let ok = false;
                try {
                  ok =
                    remove.kind === "material"
                      ? await __xenReleaseSessionTakeToLibrary(remove)
                      : __XenQuick.remove(remove);
                } catch (error) {
                  setMessage("Quick Rack remove failed: " + error.message);
                  setRemove(null);
                  return;
                }
                if (ok) {
                  if (remove.kind === "material")
                    __xenQuickAfterMaterialRemoved(remove, params, update);
                  setMessage(remove.name + " removed from this Session.");
                } else
                  setMessage(
                    remove.kind === "material"
                      ? __XenMetaSessions.snapshot().error || "Material reference was not removed."
                      : "Quick Rack reference was not found; nothing was removed."
                  );
                setRemove(null);
              },
              children: "Remove"
            }),
            u.jsx("button", { type: "button", onClick: () => setRemove(null), children: "Cancel" })
          ]
        }),
      u.jsx(__XenStarterMaterialStatus, {}),
      (message || s.storageError) &&
        u.jsx("small", { role: "status", children: message || s.storageError }),
      (recStatus.phase !== "idle" || recStatus.message) &&
        u.jsx("small", {
          className: "xen-loop-rec-dock-status",
          role: recStatus.phase === "failed" ? "alert" : "status",
          "aria-live": recStatus.phase === "failed" ? "assertive" : "polite",
          children:
            recStatus.message ||
            {
              arming: "Preparing capture…",
              armed: "Armed · start on next bar",
              recording: "Recording · click Enough to stop",
              finishing: "Closing the selected bars…",
              saving: "Saving audio and Session…"
            }[recStatus.phase] ||
            ""
        }),
      u.jsx(__XenLaneControls, {
        params,
        update,
        primaryId: __XenQuick.adapters.get("material")?.selected,
        extras: layerIds
      })
    ]
  });
  const collapsedTab = u.jsx("button", {
    type: "button",
    className: "xen-quick-collapse-trigger xen-quick-collapse-tab",
    "aria-label": "Expand Quickrack",
    "aria-expanded": false,
    onClick: toggleCollapsed,
    children: __xenQuickCollapseArrow(true)
  });
  P.useEffect(() => () => __XenQuick.cancelActivation(), []);
  const dock = u.jsxs("section", {
    ref: dockRef,
    className:
      "xen-quick-dock" +
      " is-right-docked" +
      (collapsed ? " is-collapsed" : "") +
      (dragMoved ? " is-drag-moved" : "") +
      (dragging ? " is-dragging" : ""),
    "aria-label": "Quick Access",
    "data-xen-quick-hint": __XenQuickHelpText,
    style: {
      top: 156,
      height: collapsed ? 26 : "auto",
      width: collapsed ? 26 : undefined,
      left: "auto",
      right: "var(--xen-side-rail-inset)",
      maxHeight: "none",
      visibility: layout.ready ? "visible" : "hidden",
      pointerEvents: layout.ready ? "auto" : "none",
      "--xen-quick-dx": dragOffset.dx + "px",
      "--xen-quick-dy": dragOffset.dy + "px"
    },
    onPointerDown: (e) => e.stopPropagation(),
    onPointerUp: (e) => e.stopPropagation(),
    onMouseDown: (e) => e.stopPropagation(),
    onMouseUp: (e) => e.stopPropagation(),
    onClick: (e) => e.stopPropagation(),
    children: collapsed ? [collapsedTab] : [collection]
  });
  // Restore the original LEFT Quick Access landing/cue after permanently docking the full rack RIGHT.
  // Its two flashes are the existing xenQuickPulse animation, not a new animation or drag engine.
  const leftLanding =
    !collapsed && layout.ready
      ? u.jsx("div", {
          className: "xen-quick-left-landing" + (flash > 0 ? " is-ready" : ""),
          "data-xen-quick-landing": "left",
          "aria-hidden": true,
          style: { top: layout.leftTop, height: layout.leftHeight },
          children:
            flash > 0 &&
            u.jsx("span", {
              key: "drop-" + flash,
              className: "xen-quick-signal",
              "aria-hidden": true
            })
        })
      : null;
  return typeof document === "undefined"
    ? dock
    : u.jsxs(P.Fragment, {
        children: [
          dock,
          leftLanding,
          ao.createPortal(
            u.jsx("span", {
              className: "xen-quick-hover-info",
              role: "tooltip",
              children: __XenQuickHelpText
            }),
            document.body
          ),
          saveOpen && u.jsx(__XenQuickSaveDialog, { onClose: () => setSaveOpen(false) })
        ]
      });
}
if (typeof document !== "undefined") {
  // The original LEFT drop/flash area remains active after the content rack migrates RIGHT.
  // Both rects feed the SAME existing pointer transaction and __XenQuick.add.
  const landingRects = () =>
    /** @type {DOMRect[]} */ ([".xen-quick-collection.is-right-docked", ".xen-quick-dock", ".xen-quick-left-landing"]
      .map((sel) => document.querySelector(sel)?.getBoundingClientRect())
      .filter(Boolean));
  const inDock = (/** @type {Xen.ClientPoint} */ e) => {
    const special = document.querySelector(".xen-meta-live-drop-target");
    if (special) {
      const r = special.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom)
        return true;
    }
    if (document.querySelector(".xen-quick-dock")?.classList.contains("is-collapsed")) return false;
    return landingRects().some(
      (r) =>
        r.width > 0 &&
        r.height > 0 &&
        e.clientX >= r.left &&
        e.clientX < r.right &&
        e.clientY >= r.top &&
        e.clientY < r.bottom
    );
  };
  /* N19: one pointer transaction for sorting AND quick access. Destination,
    not initial direction, chooses the action. Browser-native dragging never
    takes ownership of these rows; callbacks reuse each library's own session. */
  const __XenQuickPointerDrag = (() => {
    let session = null,
      /** There while something is dragged. @type {HTMLElement} */ ghost = /** @type {any} */ (null),
      suppressClick = false,
      frame = 0;
    const hooks = () => session && (__XenQuickDragBindings.get(session.source) || session.sort);
    function transfer() {
      const data = new Map();
      return {
        effectAllowed: "move",
        dropEffect: "move",
        setData: (k, v) => data.set(k, String(v)),
        getData: (k) => data.get(k) || "",
        clearData: (k) => (k ? data.delete(k) : data.clear()),
        get types() {
          return [...data.keys()];
        },
        setDragImage() {}
      };
    }
    const libraryEvent = (/** @type {Xen.ClientPoint} */ e) => ({
      clientX: e.clientX,
      clientY: e.clientY,
      dataTransfer: session.transfer,
      target: document.elementFromPoint(e.clientX, e.clientY),
      currentTarget: session.source,
      preventDefault() {},
      stopPropagation() {}
    });
    function leaveSort() {
      if (!session?.sorting) return;
      session.sorting = false;
      hooks()?.end?.();
    }
    function clear() {
      if (!session) return;
      const old = session;
      try {
        leaveSort();
      } finally {
        session = null;
        cancelAnimationFrame(frame);
        frame = 0;
        ghost?.remove();
        ghost = /** @type {any} */ (null);
        for (const lane of document.querySelectorAll("[data-xen-fill-column]"))
          lane.classList.remove("is-fill-drop", "is-fill-invalid");
        document.querySelector(".xen-meta-live-drop-target")?.remove();
        document.querySelector(".xen-meta-board")?.classList.remove("is-drop-hover");
        for (const bin of document.querySelectorAll("[data-xen-meta-library-trash]"))
          bin.classList.remove("is-trash-hover");
        for (const lane of document.querySelectorAll(".xen-meta-lane"))
          lane.classList.remove("is-drop-lane");
        for (const lane of document.querySelectorAll(".xen-meta-lane"))
          lane.classList.remove("is-drop-invalid");
        for (const tile of document.querySelectorAll(".xen-meta-tile.is-swap-target"))
          tile.classList.remove("is-swap-target");
        if (typeof __xenMetaRenderDropMarker === "function") __xenMetaRenderDropMarker(null);
        __xenMetaLibraryOrderPaint(null);
        __xenMetaSessionOrderPaint(null);
        document.documentElement.classList.remove("xen-quick-pointer-dragging");
        for (const target of document.querySelectorAll(
          ".xen-quick-dock,.xen-quick-collection.is-right-docked,.xen-quick-left-landing"
        ))
          target.classList.remove("xen-quick-pointer-over");
        if (old.dragging) suppressClick = true;
        try {
          document.documentElement.releasePointerCapture(old.pointerId);
        } catch {}
      }
    }
    function zoneAt(/** @type {Xen.ClientPoint} */ e) {
      const sort = hooks();
      if (!sort?.zone || !session.modal.isConnected) return null;
      const /** @type {HTMLElement} */ zone = session.modal.querySelector('[data-xen-sort-zone="' + sort.zone + '"]');
      if (!zone) return null;
      const r = zone.getBoundingClientRect();
      if (sort.zone === "drum" && session.modal.dataset.xenHeaderMenu === "drum") {
        // The ENTIRE left Drum Lib column (not just its inner scrolling viewport)
        // owns sorting. External transfers start only when the pointer exits it.
        const panel = zone.parentElement?.parentElement;
        const area = panel?.getBoundingClientRect();
        return area &&
          e.clientX >= area.left &&
          e.clientX < area.right &&
          e.clientY >= area.top &&
          e.clientY < area.bottom
          ? zone
          : null;
      }
      // Other native libraries retain their own existing hit-test rules.
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      return e.clientX >= r.left &&
        e.clientX < r.right &&
        e.clientY >= r.top &&
        e.clientY < r.bottom &&
        hit &&
        zone.contains(hit)
        ? zone
        : null;
    }
    function fillAt(/** @type {Xen.ClientPoint} */ e) {
      if (
        session?.modal?.dataset.xenHeaderMenu !== "meta" ||
        session.source.hasAttribute("data-xen-meta-item")
      )
        return null;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const tab = hit?.closest('.xen-fill-tabbar [role="tab"]');
      if (tab?.textContent?.includes("ONE SHOTS") && !session.fillTabOpened) {
        session.fillTabOpened = true;
        window.dispatchEvent(new Event("xensonar:fill-pointer-open-tab"));
      }
      const lane = hit?.closest("[data-xen-fill-column]");
      const role = lane?.getAttribute("data-xen-fill-column");
      if (role !== "drum" && role !== "melodic") return null;
      const expected = session.entry.kind === "drum" ? "drum" : "melodic";
      const allowed = ["drum", "material", "rootFollow"].includes(session.entry.kind);
      return { role, valid: allowed && role === expected, element: lane };
    }
    function update(/** @type {Xen.ClientPoint} */ e) {
      if (!session?.dragging) return;
      session.last = { clientX: e.clientX, clientY: e.clientY };
      const fill = fillAt(e);
      session.fillTarget = fill;
      const trash = __xenMetaTrashAt(e, session);
      session.trashTarget = trash;
      const libraryTarget = !trash && !fill ? __xenMetaLibraryOrderTarget(e, session) : null;
      session.libraryTarget = libraryTarget;
      __xenMetaLibraryOrderPaint(libraryTarget);
      const sessionTarget = !trash && !fill ? __xenMetaSessionOrderTarget(e, session) : null;
      session.sessionTarget = sessionTarget;
      __xenMetaSessionOrderPaint(sessionTarget);
      const meta =
        session.entry.kind !== "session" &&
        !trash &&
        !fill &&
        !libraryTarget &&
        typeof __xenMetaDropTarget === "function"
          ? __xenMetaDropTarget(e, session)
          : null;
      session.metaTarget = meta;
      for (const lane of document.querySelectorAll("[data-xen-fill-column]")) {
        lane.classList.toggle("is-fill-drop", !!fill && fill.element === lane && fill.valid);
        lane.classList.toggle("is-fill-invalid", !!fill && fill.element === lane && !fill.valid);
      }
      const board = document.querySelector(".xen-meta-board");
      board?.classList.toggle("is-drop-hover", !!meta);
      if (typeof __xenMetaRenderDropMarker === "function") __xenMetaRenderDropMarker(meta);
      for (const lane of document.querySelectorAll(".xen-meta-lane"))
        lane.classList.toggle(
          "is-drop-lane",
          !!meta && !meta.swapWith && !meta.invalidReason && lane === meta.column
        );
      for (const lane of document.querySelectorAll(".xen-meta-lane"))
        lane.classList.toggle("is-drop-invalid", !!meta?.invalidReason && lane === meta.column);
      for (const tile of document.querySelectorAll(".xen-meta-tile.is-swap-target"))
        tile.classList.remove("is-swap-target");
      const swapWith = meta?.swapWith;
      if (swapWith) {
        const other = [...document.querySelectorAll(".xen-meta-tile")].find(
          (tile) =>
            tile.dataset.xenQuickKind === swapWith.kind &&
            tile.dataset.xenQuickId === swapWith.id
        );
        other?.classList.add("is-swap-target");
      }
      for (const bin of document.querySelectorAll("[data-xen-meta-library-trash]"))
        bin.classList.toggle("is-trash-hover", bin === trash);
      const nativeZone = zoneAt(e);
      /* GRID-MODES-01: 'gridmode' rows (Grid Workbench · Modes) sort inside their zone and are not Quick Access items */ const inside =
        session.entry.kind !== "session" &&
        session.entry.kind !== "gridmode" &&
        !nativeZone &&
        !sessionTarget &&
        !trash &&
        !meta &&
        !fill &&
        !libraryTarget &&
        inDock(e);
      const zone =
          inside || meta || fill || trash || libraryTarget || sessionTarget ? null : nativeZone,
        sort = hooks();
      session.overDock = inside;
      placeQuickHelp(e, inside && session.modal.dataset.xenHeaderMenu !== "meta");
      if (zone) {
        if (!session.sorting) {
          session.sorting = true;
          sort.start?.(libraryEvent(e));
        }
        sort.over?.(libraryEvent(e));
      } else leaveSort();
      for (const target of document.querySelectorAll(
        ".xen-quick-dock,.xen-quick-collection.is-right-docked,.xen-quick-left-landing"
      )) {
        const r = target.getBoundingClientRect();
        target.classList.toggle(
          "xen-quick-pointer-over",
          inside &&
            r.width > 0 &&
            r.height > 0 &&
            e.clientX >= r.left &&
            e.clientX < r.right &&
            e.clientY >= r.top &&
            e.clientY < r.bottom
        );
      }
      ghost.classList.toggle(
        "is-over",
        inside || (!!meta && !meta.invalidReason) || !!fill || !!trash
      );
      ghost.classList.toggle("is-sorting", !!zone);
      ghost.classList.toggle("is-library-sorting", !!libraryTarget || !!sessionTarget);
      const detail = zone ? sort.preview?.() : "";
      ghost.textContent =
        (session.entry.kind === "session" ? "🎧" : __XenQuick.icons[session.entry.kind] || "") +
        " " +
        session.entry.name +
        (sessionTarget
          ? __xenMetaSessionOrderHud(sessionTarget)
          : libraryTarget
            ? __xenMetaLibraryOrderHud(libraryTarget)
            : trash
              ? " · RELEASE → LIBRARY TRASH"
              : fill
                ? " · " +
                  (fill.valid
                    ? "RELEASE → " + fill.role.toUpperCase() + " FILL"
                    : "WRONG FILL COLUMN")
                : meta
                  ? meta.invalidReason
                    ? " · ✕ CANNOT DROP HERE"
                    : meta.copy
                      ? " · RELEASE → COPY TO ROOT FOLLOW LOOP"
                      : " · RELEASE → SESSION"
                  : inside
                    ? " · RELEASE → LIVE QUICK RACK"
                    : session.entry.kind === "session"
                      ? " · SORT SESSIONS"
                      : session.modal.dataset.xenHeaderMenu === "meta"
                        ? " · DRAG TO QUICK RACK"
                        : detail
                          ? " · " + detail
                          : "");
      ghost.style.left =
        Math.max(4, Math.min(e.clientX + 14, window.innerWidth - ghost.offsetWidth - 4)) + "px";
      ghost.style.top =
        Math.max(4, Math.min(e.clientY - 18, window.innerHeight - ghost.offsetHeight - 4)) + "px";
    }
    function tick() {
      if (!session?.dragging) return;
      if (!session.source.isConnected || !session.modal.isConnected) {
        clear();
        return;
      }
      const /** @type {HTMLElement} */ savedList =
        session.entry.kind === "session"
          ? session.modal.querySelector(".xen-meta-session-list")
          : null;
      const savedArea = savedList?.getBoundingClientRect();
      const savedInside =
        savedArea &&
        session.last.clientX >= savedArea.left &&
        session.last.clientX < savedArea.right &&
        session.last.clientY >= savedArea.top &&
        session.last.clientY < savedArea.bottom;
      const /** @type {HTMLElement} */ zone = savedInside
        ? savedList
        : (session.metaTarget?.column ?? (session.overDock ? null : zoneAt(session.last)));
      if (zone && zone.scrollHeight > zone.clientHeight) {
        const r = zone.getBoundingClientRect(),
          y = session.last.clientY;
        const step =
          y < r.top + 28
            ? -Math.min(12, (r.top + 28 - y) * 0.45)
            : y > r.bottom - 28
              ? Math.min(12, (y - r.bottom + 28) * 0.45)
              : 0;
        if (step) {
          const before = zone.scrollTop;
          zone.scrollTop += step;
          if (zone.scrollTop !== before) update(session.last);
        }
      }
      frame = requestAnimationFrame(tick);
    }
    window.addEventListener(
      "pointerdown",
      (e) => {
        if (e.button !== 0 || e.isPrimary === false) return;
        suppressClick = false;
        clear();
        suppressClick = false;
        const target = e.target instanceof Element ? e.target : null;
        const row = target?.closest("[data-xen-quick-kind][data-xen-quick-id]");
        const modal = row?.closest("[data-xen-header-menu]");
        if (
          !target ||
          !row ||
          !modal ||
          !row.dataset.xenQuickId ||
          target.closest('input,textarea,select,[contenteditable="true"]') ||
          (row.matches(".xen-meta-library-row,.xen-meta-session-row") && target.closest("button"))
        )
          return;
        session = {
          source: row,
          modal,
          sort: __XenQuickDragBindings.get(row),
          pointerId: e.pointerId,
          entry: {
            kind: row.dataset.xenQuickKind,
            id: row.dataset.xenQuickId,
            name: row.dataset.xenQuickName || row.dataset.xenQuickId
          },
          x: e.clientX,
          y: e.clientY,
          last: { clientX: e.clientX, clientY: e.clientY },
          dragging: false,
          sorting: false,
          transfer: transfer()
        };
        // No capture and no cancellation until movement: simple clicks keep selection.
      },
      true
    );
    // Prevent the browser's competing drag/text-selection default at its source.
    // Click still reaches the row. Nothing outside a semantic playlist row changes.
    window.addEventListener(
      "mousedown",
      (e) => {
        if (session && session.source.contains(e.target) && e.button === 0) e.preventDefault();
      },
      true
    );
    window.addEventListener(
      "dragstart",
      (e) => {
        if (e.target instanceof Element && e.target.closest("[data-xen-quick-kind]")) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true
    );
    window.addEventListener(
      "pointermove",
      (e) => {
        if (!session || e.pointerId !== session.pointerId) return;
        if (!(e.buttons & 1)) {
          clear();
          return;
        }
        if (!session.dragging) {
          if (Math.hypot(e.clientX - session.x, e.clientY - session.y) < 5) return;
          session.dragging = true;
          suppressClick = true;
          if (session.modal.dataset.xenHeaderMenu === "meta") {
            const liveTarget = document.createElement("div");
            liveTarget.className = "xen-meta-live-drop-target";
            liveTarget.setAttribute("aria-hidden", "true");
            liveTarget.textContent = "↓ RELEASE HERE · LIVE QUICK RACK";
            Object.assign(liveTarget.style, {
              position: "fixed",
              right: "50px",
              bottom: "38px",
              width: "260px",
              minHeight: "48px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "8px 12px",
              borderRadius: "8px",
              zIndex: "250",
              color: "#d8ffff",
              fontSize: "12px",
              fontWeight: "700",
              letterSpacing: ".05em",
              border: "2px solid #4ed1d5",
              background: "#0c2638",
              boxShadow: "0 8px 24px #000b",
              pointerEvents: "auto"
            });
            document.body.appendChild(liveTarget);
          }
          ghost = document.createElement("div");
          ghost.className = "xen-quick-pointer-ghost";
          ghost.setAttribute("aria-hidden", "true");
          document.body.appendChild(ghost);
          document.documentElement.classList.add("xen-quick-pointer-dragging");
          try {
            document.documentElement.setPointerCapture(session.pointerId);
          } catch {}
          frame = requestAnimationFrame(tick);
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        update(e);
      },
      { capture: true, passive: false }
    );
    window.addEventListener(
      "pointerup",
      (e) => {
        if (!session || e.pointerId !== session.pointerId) return;
        if (!session.dragging) {
          session = null;
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        try {
          update(e);
          if (session.sessionTarget) {
            window.dispatchEvent(
              new CustomEvent("xensonar:meta-session-order-drop", {
                detail: {
                  visibleIds: session.sessionTarget.visibleIds,
                  draggedId: session.sessionTarget.draggedId,
                  targetId: session.sessionTarget.targetId,
                  operation: session.sessionTarget.operation
                }
              })
            );
          } else if (session.libraryTarget) {
            window.dispatchEvent(
              new CustomEvent("xensonar:meta-library-order-drop", {
                detail: {
                  kind: session.libraryTarget.kind,
                  visibleIds: session.libraryTarget.visibleIds,
                  draggedId: session.libraryTarget.draggedId,
                  targetId: session.libraryTarget.targetId,
                  operation: session.libraryTarget.operation
                }
              })
            );
          } else if (session.trashTarget) {
            window.dispatchEvent(
              new CustomEvent("xensonar:meta-trash-drop", {
                detail: { source: { ...session.entry } }
              })
            );
          } else if (session.fillTarget) {
            if (session.fillTarget.valid)
              window.dispatchEvent(
                new CustomEvent("xensonar:meta-fill-drop", {
                  detail: { source: { ...session.entry }, role: session.fillTarget.role }
                })
              );
            else
              window.dispatchEvent(
                new CustomEvent("xensonar:meta-drag-note", {
                  detail: { message: "Wrong Fill column · source unchanged." }
                })
              );
          } else if (session.metaTarget) __xenMetaCommitDrop(session);
          else if (session.entry.kind !== "session" && inDock(e)) {
            if (session.modal.dataset.xenHeaderMenu === "meta") __xenMetaQuickRackCommit(session);
            else __XenQuick.add(session.entry);
          } else if (zoneAt(e) && session.sorting) hooks()?.drop?.(libraryEvent(e));
          else if (session.modal.dataset.xenHeaderMenu === "meta")
            window.dispatchEvent(
              new CustomEvent("xensonar:meta-drag-note", {
                detail: {
                  message:
                    session.entry.kind === "session"
                      ? "Session order unchanged · drop inside Saved Sessions."
                      : "Not placed · source unchanged. Drag onto the Live Quick Rack on the right, or the Session board."
                }
              })
            );
        } finally {
          clear();
        }
      },
      true
    );
    // Captured drags may dispatch click at HTML or the common modal ancestor.
    // Consume that one click regardless of target; next real press resets it.
    window.addEventListener(
      "click",
      (e) => {
        if (!suppressClick) return;
        suppressClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      true
    );
    window.addEventListener(
      "pointercancel",
      (e) => {
        if (e.pointerId === session?.pointerId) clear();
      },
      true
    );
    window.addEventListener(
      "lostpointercapture",
      (e) => {
        if (e.pointerId === session?.pointerId && session.dragging) clear();
      },
      true
    );
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clear();
    });
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape" && session?.dragging) {
          e.preventDefault();
          e.stopImmediatePropagation();
          clear();
        } else if (session && ["ArrowLeft", "ArrowRight"].includes(e.key)) clear();
      },
      true
    );
    return Object.freeze({ clear });
  })();
  // The pointer transaction consumes drag-generated clicks before this listener.
  window.addEventListener(
    "click",
    (e) => {
      const row = e.target?.closest?.("[data-xen-quick-kind][data-xen-quick-id]");
      if (
        !e.defaultPrevented &&
        row?.closest("[data-xen-header-menu]") &&
        !row.closest('[data-xen-header-menu="meta"]')
      )
        __XenQuick.signal();
    },
    true
  );
  let /** @type {HTMLElement | null} */ quickHintEl = null,
    quickHintVisible = false,
    quickHintRaf = 0,
    quickHintPending = null;
  const getQuickHint = () => {
    if (quickHintEl && quickHintEl.isConnected) return quickHintEl;
    quickHintEl = document.querySelector(".xen-quick-hover-info");
    return quickHintEl;
  };
  const hideQuickHint = () => {
    if (quickHintRaf) {
      cancelAnimationFrame(quickHintRaf);
      quickHintRaf = 0;
    }
    quickHintPending = null;
    if (!quickHintVisible) return;
    const hint = getQuickHint();
    if (hint && hint.style.display !== "none") hint.style.display = "none";
    quickHintVisible = false;
  };
  const applyQuickHelp = (/** @type {Xen.PointerInput} */ e, /** @type {boolean=} */ inside) => {
    if (e.pointerType === "touch" || !__XenQuick.snapshot().active) {
      hideQuickHint();
      return;
    }
    const hint = getQuickHint();
    if (!hint) return;
    if (inside === undefined) inside = inDock(e);
    if (!inside) {
      hideQuickHint();
      return;
    }
    if (hint.style.display !== "block") hint.style.display = "block";
    quickHintVisible = true;
    const w = hint.offsetWidth,
      h = hint.offsetHeight;
    hint.style.left = Math.max(8, Math.min(e.clientX + 14, window.innerWidth - w - 8)) + "px";
    hint.style.top = Math.max(8, Math.min(e.clientY - h - 12, window.innerHeight - h - 8)) + "px";
  };
  const placeQuickHelp = (e, /** @type {boolean=} */ inside) => {
    if ((e.pointerType === "touch" || !__XenQuick.snapshot().active) && !quickHintVisible) return;
    if (inside !== undefined) {
      applyQuickHelp(e, inside);
      return;
    }
    quickHintPending = e;
    if (!quickHintRaf) {
      quickHintRaf = requestAnimationFrame(() => {
        quickHintRaf = 0;
        const ev = quickHintPending;
        quickHintPending = null;
        if (ev) applyQuickHelp(ev);
      });
    }
  };
  window.addEventListener("pointermove", (e) => placeQuickHelp(e), { capture: true, passive: true });
  window.addEventListener("blur", hideQuickHint);
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.target?.closest?.(
          '.xen-quick-save-dialog,[data-xen-header-menu="meta"],[data-xen-preset-overlay]'
        )
      )
        return;
      if (!__XenQuick.snapshot().active) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        __XenQuick.dismiss();
        return;
      }
      if (
        !["ArrowLeft", "ArrowRight"].includes(e.key) ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target?.closest?.(
          'input,select,textarea,[contenteditable="true"],[role="slider"],.xen-quick-session-nav'
        )
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) __XenQuick.cycle(e.key === "ArrowRight" ? 1 : -1);
    },
    true
  );
}

// One canonical switch per column; Raster bypasses the RFL impulse timing.
/** Parameter that switches a lane, its label, and whether the parameter means "muted" instead of "on".
 * @type {Readonly<Record<string, [field: string, label: string, inverted?: boolean]>>} */
const __QuickMuteLanes = Object.freeze({
  grid: ["rootFollowImpulsRasterMuted", "Grid", true],
  material: ["materialLoopActive", "Material Track"],
  rootFollow: ["rootFollowLoopActive", "Root Follow Loop"],
  drum: ["drumActive", "Drums"],
  bass: ["bassActive", "Bass"]
});
function __QuickMuteRow(/** @type {Xen.LiveControls} */ { params, update, showIcons = false, titleMode = false }) {
  return u.jsx("div", {
    className: "xen-quick-mutes",
    "aria-label": "Quick track mute",
    children: Object.entries(__QuickMuteLanes).map(([kind, [field, label, inverted]]) => {
      const tileLane = !!__XenQuickSelectableLanes[kind],
        tileView = /** @type {any} */ (tileLane ? __xenQuickSelectionView(params, kind) : null);
      const muted = tileLane ? !tileView.busOn : inverted ? !!params[field] : !params[field];
      return u.jsx(
        "button",
        {
          type: "button",
          "data-quick-mute": kind,
          "aria-label": label + " mute",
          "aria-pressed": muted,
          title:
            kind === "grid"
              ? muted
                ? "Enable grid"
                : "Bypass grid · play RFL continuously"
              : (muted ? "Unmute " : "Mute ") + label,
          className: muted ? "is-muted" : "",
          ...__xenQuickPressProps(() => {
            __XenQuick.cancelActivation();
            if (tileLane)
              update(
                __xenQuickSelectionPatch(params, kind, {
                  empty: tileView.empty,
                  busOn: !tileView.busOn
                })
              );
            else update({ [field]: inverted ? !muted : muted });
          }),
          "aria-description":
            kind === "grid"
              ? "Bypasses the RFL impulse grid; saved pattern and timbre are preserved."
              : undefined,
          children: showIcons
            ? u.jsx("span", {
                className: "xen-quick-mute-icon" + (titleMode ? " is-monochrome" : ""),
                "aria-hidden": true,
                children: titleMode ? __xenMuteTextIcon[kind] : __XenQuick.icons[kind]
              })
            : null
        },
        kind
      );
    })
  });
}

function __QuickHotkey({ kind, id, params, hotkeys, display = "symbol" }) {
  const index = hotkeys[kind]?.indexOf(id) ?? -1,
    key = __XenLoopHotkeys[index];
  if (!key) return null;
  const mode = params.resonanceHotkeyMode ?? "keyboard-extension",
    active = kind === "rootFollow" ? mode === "root-follow" : mode === "material";
  return u.jsx("span", {
    className:
      (display === "title" ? "xen-quick-title-hotkey" : "xen-quick-hotkey") +
      (active ? " is-active" : ""),
    "aria-label": "Hotkey " + key + (active ? " active" : " switch mode to use"),
    children: key
  });
}
