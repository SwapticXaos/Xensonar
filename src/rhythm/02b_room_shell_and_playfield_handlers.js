/**
 * Room Error Boundary, App Shell Adapters & Playfield Pointer Runtime
 *
 * Part 2 of the live rhythm/stage runtime (continues 02_bass_and_rack.js).
 * Isolates lazy room render failures, adapts shared shell navigation, and drives playfield grid gestures.
 */
/* WS-GUARD-01: errors in lazy rooms must never unmount the shared header/navigation.
   Deliberately leave room chunks, audio owners, archive keys, and existing keepalive behavior unchanged. */
class __XenRoomErrorBoundary extends P.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false, message: "" };
  }
  static getDerivedStateFromError(error) {
    return {
      failed: true,
      message: String(error?.message || error || "Unknown error").slice(0, 240)
    };
  }
  componentDidCatch(error, info) {
    console.error("[xensonar][room-guard]", {
      room: this.props.room,
      error,
      componentStack: info?.componentStack
    });
    try {
      const history = window.__XenRoomCrashLog ?? (window.__XenRoomCrashLog = []);
      history.push({
        at: new Date().toISOString(),
        room: this.props.room,
        name: String(error?.name || "Error"),
        message: String(error?.message || error).slice(0, 600),
        stack: String(error?.stack || "").slice(0, 4000)
      });
      if (history.length > 12) history.splice(0, history.length - 12);
    } catch {}
  }
  componentDidUpdate(prevProps) {
    if (prevProps.room !== this.props.room && this.state.failed)
      this.setState({ failed: false, message: "" });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const label =
      this.props.room === "TOPOLOGY"
        ? "Nodal Center"
        : this.props.room === "L3LAB"
          ? "Material Forge"
          : this.props.room === "RESONANCE"
            ? "Live Room"
            : String(this.props.room || "Current room");
    return u.jsxs("main", {
      className: "flex-1 p-6 relative",
      children: [
        u.jsxs("section", {
          role: "alert",
          "data-xen-room-recovery": "true",
          className:
            "max-w-3xl mx-auto my-8 rounded-md border border-amber-500/70 bg-neutral-950 p-6 text-neutral-200 space-y-3",
          children: [
            u.jsx("h2", {
              className: "text-lg font-semibold text-amber-200",
              children: "Room error isolated"
            }),
            u.jsxs("p", {
              className: "text-sm",
              children: [
                label,
                " could not finish loading or rendering. The shared navigation is still available."
              ]
            }),
            u.jsx("p", {
              className: "text-xs text-neutral-400 break-words",
              children: this.state.message || "No error detail available."
            }),
            u.jsx("p", {
              className: "text-xs text-neutral-400",
              children:
                "No automatic reload or session reset was performed. A failed lazy module may require a manual reload after saving your work."
            }),
            u.jsxs("div", {
              className: "flex flex-wrap gap-3",
              children: [
                u.jsx("button", {
                  type: "button",
                  onClick: () => this.props.onMain(),
                  className:
                    "px-4 py-2 border border-emerald-400/60 bg-emerald-950/40 rounded text-emerald-100",
                  children: "Back to Live Room"
                }),
                u.jsx("button", {
                  type: "button",
                  onClick: () => this.setState({ failed: false, message: "" }),
                  className: "px-4 py-2 border border-neutral-500 rounded text-neutral-100",
                  children: "Retry this room"
                })
              ]
            })
          ]
        })
      ]
    });
  }
}
/**
 * The page: shared header, and the open room behind a boundary that catches its errors.
 * @param {{ appHeaderProps: any, mainContentProps: any }} e
 */
function rue(e) {
  return u.jsxs("div", {
    className: "min-h-screen bg-neutral-950 text-neutral-300 font-mono flex flex-col",
    children: [
      u.jsx("style", { children: Ore }),
      u.jsx(Nre, { ...e.appHeaderProps }),
      u.jsx(__XenRoomErrorBoundary, {
        room: e.mainContentProps.room,
        onMain: e.appHeaderProps.onOpenResonance,
        children: u.jsx(nue, { ...e.mainContentProps })
      })
    ]
  });
}
/**
 * From here on many functions only hand state on: from the hooks of the app (src/app/forge/01_room_shell.js) to the panels,
 * renamed for the reader on the other side. They decide nothing; every name keeps its meaning.
 */
function aue(e) {
  return {
    appHeaderProps: e.appHeaderProps,
    mainContentProps: {
      room: e.room,
      setRoom: e.setRoom,
      mainRoomProps: e.mainRoomProps,
      topologyPanelProps: e.topologyPanelProps,
      xenpolarRoomProps: e.xenpolarRoomProps,
      resonanceStatusStripProps: e.resonanceStatusStripProps,
      recordingMarkerSideRailsProps: e.recordingMarkerSideRailsProps,
      resonanceStagePanelProps: e.resonanceStagePanelProps,
      resonanceControlCorePanelProps: e.resonanceControlCorePanelProps,
      resonanceSoundPalettePanelProps: e.resonanceSoundPalettePanelProps,
      resonanceParallelEffectsPanelProps: e.resonanceParallelEffectsPanelProps,
      resonanceGrooveBassPanelProps: e.resonanceGrooveBassPanelProps,
      recordingTakePanelProps: e.recordingTakePanelProps,
      auxiliaryRoomProps: e.auxiliaryRoomProps
    }
  };
}
function oue(e) {
  return {
    appHeader: {
      room: e.room,
      recordingActive: e.recordingActive,
      logoMarkerPulses: e.logoMarkerPulses,
      recordingDurationLabel: e.recordingDurationLabel,
      xenpolarShortcutActive: e.xenpolarShortcutActive,
      onLogoClick: e.onLogoClick,
      onToggleRecordingFromHeader: e.onToggleRecordingFromHeader,
      onDiscardRecordingFromHeader: e.onDiscardRecordingFromHeader,
      setFamilyRequestedActive: e.setFamilyRequestedActive,
      setRoom: e.setRoom,
      setXenpolarView: e.setXenpolarView
    },
    resonanceStatusStrip: {
      particleSystemLabel: e.particleSystemLabel,
      particleDisplayModeLabel: e.particleDisplayModeLabel,
      cursorHudHzLabel: e.cursorHudHzLabel,
      gridTuningLabel: e.gridTuningLabel,
      gridModeLabel: e.gridModeLabel,
      gridBaseHzLabel: e.gridBaseHzLabel,
      keyboardWindowRangeLabel: e.keyboardWindowRangeLabel,
      keyboardWindowFirstHzLabel: e.keyboardWindowFirstHzLabel,
      keyboardWindowLastHzLabel: e.keyboardWindowLastHzLabel,
      hotkeyModeLabel: e.hotkeyModeLabel,
      materialLoopNameLabel: e.materialLoopNameLabel,
      rootFollowLoopNameLabel: e.rootFollowLoopNameLabel,
      drumPatternNameLabel: e.drumPatternNameLabel,
      bassPatternNameLabel: e.bassPatternNameLabel,
      onOpenMaterialLoopManager: e.onOpenMaterialLoopManager,
      onOpenRootFollowLoopManager: e.onOpenRootFollowLoopManager,
      onOpenDrumPatternManager: e.onOpenDrumPatternManager,
      onOpenBassPatternManager: e.onOpenBassPatternManager,
      onOpenGridTuningRack: e.onOpenGridTuningRack,
      materialLoopActive: e.materialLoopActive,
      rootFollowLoopActive: e.rootFollowLoopActive,
      materialLoopHotkeysActive: e.materialLoopHotkeysActive,
      rootFollowLoopHotkeysActive: e.rootFollowLoopHotkeysActive,
      octaveActive: e.octaveActive,
      sustainActive: e.sustainActive,
      swellActive: e.swellActive,
      dampActive: e.dampActive,
      expressionMode: e.expressionMode,
      echoActive: e.echoActive,
      drumActive: e.drumActive,
      bassActive: e.bassActive,
      gridActive: e.gridActive,
      onToggleEcho: e.onToggleEcho,
      driveActive: e.driveActive
    },
    recordingMarkerSideRails: {
      isRecording: e.isRecording,
      sideMarkerPulses: e.sideMarkerPulses,
      scrollbarInsetPx: e.scrollbarInsetPx,
      addSideMarker: e.addSideMarker,
      triggerSideMarkerPulse: e.triggerSideMarkerPulse
    }
  };
}
const wT = "xensonar-level3lab-mode",
  RT = "xensonar-level3lab-mode-session",
  aM = "xensonar-level3lab-last-regular-mode",
  oH = "xensonar-external-dock-view";
function iH() {
  if (typeof window > "u") return "legacy";
  const e = window.sessionStorage.getItem(RT);
  if (e === "canonical" || e === "experimental" || e === "external") return e;
  const t = window.localStorage.getItem(wT);
  return t === "canonical" || t === "experimental" || t === "external" ? t : "legacy";
}
function iue() {
  if (typeof window > "u") return null;
  const e = window.sessionStorage.getItem(aM);
  if (e === "canonical" || e === "experimental") return e;
  const t = window.localStorage.getItem(aM);
  return t === "canonical" || t === "experimental" ? t : null;
}
function sH() {
  return typeof window > "u"
    ? "host"
    : window.localStorage.getItem(oH) === "microto"
      ? "microto"
      : "host";
}
/**
 * Remembers which Forge was open, for this tab and for the next visit.
 * @param {string} e
 */
function CT(e) {
  typeof window > "u" ||
    (window.localStorage.setItem(wT, e),
    window.sessionStorage.setItem(RT, e),
    (e === "canonical" || e === "experimental") &&
      (window.localStorage.setItem(aM, e), window.sessionStorage.setItem(aM, e)));
}
/** @param {'host' | 'microto'} e */
function lH(e) {
  typeof window > "u" || window.localStorage.setItem(oH, e);
}
/** @param {(room: string) => void} e */
function cH(e) {
  const t = sH(),
    n = iue();
  (CT(n ?? "legacy"), t === "microto" && lH("host"), e("L3LAB"));
}
function sue(/** @type {string} */ e) {
  return e === "L3LAB" && iH() === "external" && sH() === "microto";
}
function Jy(e) {
  (e.setFamilyRequestedActive?.(null), e.setRoom("RESONANCE"));
}
function lue(e, t) {
  return e === "XENPOLAR" || e === "MAIN" || t;
}
function cue(e) {
  return {
    room: e.room,
    recordingActive: e.recordingActive,
    logoMarkerPulses: e.logoMarkerPulses,
    recordingDurationLabel: e.recordingDurationLabel,
    xenpolarShortcutActive: e.xenpolarShortcutActive,
    xenpolarButtonActive: lue(e.room, e.xenpolarShortcutActive),
    onLogoClick: e.onLogoClick,
    onToggleRecordingFromHeader: e.onToggleRecordingFromHeader,
    onDiscardRecordingFromHeader: e.onDiscardRecordingFromHeader,
    onOpenResonance: () =>
      Jy({ setRoom: e.setRoom, setFamilyRequestedActive: e.setFamilyRequestedActive }),
    onOpenTopology: () => {
      (e.setFamilyRequestedActive(null),
        window.dispatchEvent(new CustomEvent("xensonar:nodal-open-designer")));
    },
    onOpenMaterialschmiede: () => cH(e.setRoom),
    onOpenXenpolar: () => {
      (e.setFamilyRequestedActive(null), e.setXenpolarView("launcher"), e.setRoom("XENPOLAR"));
    },
    onOpenMultitrack: () => {
      (e.setFamilyRequestedActive(null), e.setRoom("MULTITRACK"));
    },
    onOpenPsylab: () => {
      (e.setFamilyRequestedActive(null), e.setRoom("PSYLAB"));
    }
  };
}
function uue(e) {
  return {
    appHeaderProps: cue(e.appHeader),
    resonanceStatusStripProps: e.resonanceStatusStrip,
    recordingMarkerSideRailsProps: $ce(e.recordingMarkerSideRails)
  };
}
/**
 * Place of an element on screen without asking the browser each time (see CachedRect).
 * @type {(element: HTMLElement) => import('../ts/live/playfield').ScreenRect}
 */
const __xenLiveRectCache = (() => {
  const map = /** @type {WeakMap<Element, import('../ts/live/playfield').CachedRect>} */ (new WeakMap());
  let epoch = 1;
  let /** @type {ResizeObserver | null} */ sharedRo = null;
  const ensureObserver = () => {
    if (sharedRo || typeof ResizeObserver !== "function") return sharedRo;
    try {
      sharedRo = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const target = entry.target;
          if (!target || target.isConnected === false) {
            try {
              /** @type {ResizeObserver} */ (sharedRo).unobserve(target);
            } catch {}
            if (target) map.delete(target);
            continue;
          }
          const rec = map.get(target);
          if (rec) rec.rect = null;
        }
      });
    } catch {
      sharedRo = null;
    }
    return sharedRo;
  };
  try {
    window.addEventListener(
      "resize",
      () => {
        epoch++;
      },
      { passive: !0 }
    );
    window.addEventListener(
      "scroll",
      () => {
        epoch++;
      },
      { passive: !0, capture: !0 }
    );
  } catch {}
  return function (/** @type {HTMLElement} */ el) {
    if (!el || typeof el.getBoundingClientRect !== "function")
      return { left: 0, top: 0, width: 1, height: 1 };
    if (typeof ResizeObserver === "undefined") return el.getBoundingClientRect();
    let rec = map.get(el);
    const now = Dw();
    if (
      rec &&
      rec.epoch === epoch &&
      rec.rect &&
      rec.rect.width > 0 &&
      rec.rect.height > 0 &&
      now - rec.at < 1200
    )
      return rec.rect;
    const rect = el.getBoundingClientRect();
    if (!rec) {
      rec = { rect, epoch, at: now, observed: !1 };
      try {
        const ro = ensureObserver();
        if (ro && el instanceof Element && el.isConnected !== !1) {
          ro.observe(el);
          rec.observed = !0;
        }
      } catch {}
      map.set(el, rec);
    } else {
      rec.rect = rect;
      rec.epoch = epoch;
      rec.at = now;
    }
    return rect;
  };
})();
function __xenGetCachedRect(/** @type {HTMLElement} */ el) {
  return __xenLiveRectCache(el);
}
/** Pointer → pixels of the field, `t` × `n` = its own width and height. */
function j4(/** @type {Pick<Xen.MouseInput, 'currentTarget' | 'clientX' | 'clientY'>} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = __xenGetCachedRect(e.currentTarget),
    a = t / r.width,
    o = n / r.height;
  return { x: (e.clientX - r.left) * a, y: (e.clientY - r.top) * o };
}
function __xenMainRootFromGridLine(/** @type {{ freq?: number } | null | undefined} */ line) {
  const frequency = Number(line?.freq);
  return Number.isFinite(frequency) && frequency >= 10 && frequency <= 10000 ? frequency * 2 : null;
}
/* ROOM5-02: thresholds of the Main Room grid handles (the blue triangles at the left edge) in ONE place, shared with Room V.
   Triangle zone = the first 30 px of a line, reach = 12 px around a line, drag = 1 offset unit per 25 px (up raises). */
/* GRID-DRAG-SEL: the step and grabbed octave frequency whose triangle is being dragged (Live Room and Room V);
   while set, the selection highlight stays anchored to that exact octave line instead of jumping to the lowest octave or chasing the pointer */
const __XenGridHandles = Object.freeze({
  zone: 30,
  reach: 12,
  perPixel: 25,
  drag: {
    step: /** @type {number | null} */ (null),
    freq: /** @type {number | null} */ (null)
  },
  beginDrag(/** @type {{ stepIndex: number, freq: number } | null | undefined} */ row) {
    if (!row) return;
    this.drag.step = row.stepIndex;
    this.drag.freq = Number.isFinite(row.freq) && row.freq > 0 ? row.freq : null;
  },
  endDrag() {
    this.drag.step = null;
    this.drag.freq = null;
  },
  activeRow(/** @type {readonly import('../ts/live/playfield').GrabbableLine[]} */ rows) {
    const step = this.drag.step;
    if (step === null) return null;
    const anchorFreq = this.drag.freq;
    let best = /** @type {import('../ts/live/playfield').GrabbableLine | null} */ (null);
    let bestDist = Number.POSITIVE_INFINITY;
    for (const row of rows) {
      if (row.stepIndex !== step) continue;
      if (anchorFreq === null || !(anchorFreq > 0) || !(row.freq > 0)) {
        return row;
      }
      const dist = Math.abs(Math.log2(row.freq / anchorFreq));
      if (dist < bestDist) {
        bestDist = dist;
        best = row;
      }
    }
    if (best && Number.isFinite(best.freq) && best.freq > 0) {
      this.drag.freq = best.freq;
    }
    return best;
  },
  hit(/** @type {readonly import('../ts/live/playfield').GrabbableLine[]} */ rows, /** @type {(hz: number) => number} */ yOf, /** @type {number} */ x, /** @type {number} */ y) {
    if (x < 0 || x >= 30) return null;
    let best = /** @type {{ freq: number, stepIndex: number } | null} */ (null),
      bd = 12;
    for (const row of rows) {
      if (row.stepIndex === undefined) continue;
      const d = Math.abs(yOf(row.freq) - y);
      if (d < bd) {
        bd = d;
        best = /** @type {{ freq: number, stepIndex: number }} */ (row);
      }
    }
    return best;
  },
  near(/** @type {readonly import('../ts/live/playfield').GrabbableLine[]} */ rows, /** @type {(hz: number) => number} */ yOf, /** @type {number} */ x, /** @type {number} */ y) {
    return (
      x >= 0 &&
      x < 30 &&
      rows.some((row) => row.stepIndex !== undefined && Math.abs(yOf(row.freq) - y) < 12)
    );
  },
  dragOffset(/** @type {number} */ baseOffset, /** @type {number} */ startY, /** @type {number} */ y) {
    return baseOffset + -(y - startY) / 25;
  }
});
function __xenMainRootHit(/** @type {import('../ts/live/playfield').PlayfieldStage} */ e, /** @type {Xen.MouseInput} */ event) {
  const { x, y } = j4(event, e.gameWidth, e.gameHeight);
  return __XenGridHandles.hit(e.getVisibleGridLines(), e.yFromFreq, x, y);
}
/* RFL-SOFT: leaving the playfield only closes the Root-Follow gate after a grace time; coming back inside before it ends cancels it (no stop, no restart of the loop). The grace is a function so that probe builds can override it. */
let __xenRflLeaveTimer = 0;
function __xenRflPlayfieldLeave(/** @type {(inside: boolean) => void} */ set) {
  if (__xenRflLeaveTimer) {
    clearTimeout(__xenRflLeaveTimer);
    __xenRflLeaveTimer = 0;
  }
  const g = __xenRflLeaveGraceMs();
  if (!(g > 0)) {
    set(!1);
    return;
  }
  __xenRflLeaveTimer = setTimeout(() => {
    __xenRflLeaveTimer = 0;
    set(!1);
  }, g);
}
function __xenRflPlayfieldEnter(/** @type {(inside: boolean) => void} */ set) {
  if (__xenRflLeaveTimer) {
    clearTimeout(__xenRflLeaveTimer);
    __xenRflLeaveTimer = 0;
  }
  set(!0);
}
/**
 * What the pointer does on the playfield: the path from a press to a sounding voice is described in src/ts/live/playfield.d.ts.
 * @param {import('../ts/live/playfield').PlayfieldStage} e
 */
function due(e) {
  const pointer = __resonancePointerMotionFor(e);
  let clearGridWindowDrag = /** @type {(() => void) | null} */ (null);
  const stopGridDrag = () => {
    if (clearGridWindowDrag) {
      const fn = clearGridWindowDrag;
      clearGridWindowDrag = null;
      fn();
    }
    e.activeGridDragStepRef.current = null;
    __XenGridHandles.endDrag();
    e.activeGridDragStartYRef.current = null;
  };
  const applyGridDragY = (/** @type {number} */ y) => {
    if (e.activeGridDragStepRef.current === null || e.activeGridDragStartYRef.current === null)
      return false;
    if (!e.activeGridDragMovedRef.current && Math.abs(y - e.activeGridDragStartYRef.current) < 2)
      return true;
    e.activeGridDragMovedRef.current = !0;
    e.setManualGridStepOffset(
      e.activeGridDragStepRef.current,
      __XenGridHandles.dragOffset(
        e.activeGridDragBaseOffsetRef.current,
        e.activeGridDragStartYRef.current,
        y
      )
    );
    return true;
  };
  const syncBall = (/** @type {any} */ target, /** @type {number} */ lx, /** @type {number} */ ly) => {
    const fn = target?.__xenSyncGpuBall;
    if (!fn) return;
    const sy =
      typeof YCe === "function" && typeof lZ !== "undefined"
        ? YCe(ly, e.nexusParamsRef.current, e.gameHeight, lZ)
        : ly;
    fn(lx, sy, e.gameWidth, e.gameHeight);
  };
  return {
    nexusActive: e.nexusActive,
    resonanceInputIndicator: e.resonanceInputIndicator,
    nexusCanvasRef: e.nexusCanvasRef,
    gameWidth: e.gameWidth,
    gameHeight: e.gameHeight,
    installationSharedFieldActive: e.installationSharedFieldActive,
    installationSharedFieldController: e.installationSharedFieldController,
    onTogglePower: () => {
      window.__xnoIdlePrototype?.setPower(true);
      void __f447TogglePower(e).catch((error) => {
        window.__xnoIdlePrototype?.setPower(false);
        hr("audio", "nexus-power-start", error);
      });
    },
    onCanvasContextMenu: (/** @type {Xen.MouseInput} */ t) => {
      t.preventDefault();
      /* UI-HOLD-INTERVAL-01 */ const rcAct = __xenRightClickAction(e.nexusParamsRef.current);
      if (rcAct === "interval") {
        __XenHoldInterval.toggle();
        return;
      }
      if (rcAct === "echo") {
        e.updateNParams({ echoOn: !e.nexusParamsRef.current.echoOn });
        return;
      }
      const hit = __xenMainRootHit(e, t);
      if (hit) {
        const reference = __xenMainRootFromGridLine(hit);
        if (reference !== null && Math.abs(reference - e.nexusParamsRef.current.gridBase) > 1e-7)
          e.updateNParams({ gridBase: reference });
        return;
      }
      const { y: r } = j4(t, e.gameWidth, e.gameHeight);
      const snappedY = YCe(
        r,
        __xenRightClickSnapParams(e.nexusParamsRef.current),
        e.gameHeight,
        lZ
      );
      const reference = __xenMainRootFromGridLine({ freq: Qa(snappedY) });
      if (reference !== null && Math.abs(reference - e.nexusParamsRef.current.gridBase) > 1e-7)
        e.updateNParams({ gridBase: reference });
    },
    onCanvasMouseMove: (/** @type {Xen.MouseInput} */ t) => {
      (__xenRflPlayfieldEnter(e.setPlayfieldCursorInside),
        e.audioCtx && e.audioCtx.state !== "running" && e.audioCtx.resume());
      const { x: n, y: r } = j4(t, e.gameWidth, e.gameHeight);
      /* HOLD-GLISS-01: while a Keyboard/Enter Hold is held, a mouse drag drives the Avalanche morph of the held note AND, in parallel, the ball (focus cursor: Wave Starter, its glissando, the root) exactly as without a Hold. Before, the morph consumed the move and the ball froze on its line. Grid tuning handles and the bass grid pointer are left out during the morph, so a drag never grabs a grid line on its way. */ if (
        __XenAvalanche.move(t, e)
      ) {
        e.updateFocusCursor(n, r, "mouse");
        syncBall(t.currentTarget, n, r);
        pointer.move(n, r);
        return;
      }
      __XenAvalanche.hoverX(n, e);
      const gridTuningHandle =
        n >= 0 && n < 30 && __XenGridHandles.near(e.getVisibleGridLines(), e.yFromFreq, n, r);
      const bassGridTuningHandle =
        e.nexusActive &&
        n >= e.gameWidth - 30 &&
        n <= e.gameWidth &&
        __XenBassGrid.visualRows().some((o) => Math.abs(e.yFromFreq(o.freq) - r) < 12);
      const nextCursor =
        gridTuningHandle ||
        bassGridTuningHandle ||
        e.activeGridDragStepRef.current !== null ||
        (e.nexusActive && __XenBassGridPointer.isActive())
          ? "ns-resize"
          : "";
      if (t.currentTarget.style.cursor !== nextCursor) t.currentTarget.style.cursor = nextCursor;
      if (__XenBassGridPointer.move(r)) return;
      if (applyGridDragY(r)) return;
      e.updateFocusCursor(n, r, "mouse");
      syncBall(t.currentTarget, n, r);
      pointer.move(n, r);
    },
    onCanvasMouseDown: (/** @type {Xen.MouseInput} */ t) => {
      if ((__xenRflPlayfieldEnter(e.setPlayfieldCursorInside), t.button !== 0)) return;
      t.preventDefault();
      const { x: n, y: r } = j4(t, e.gameWidth, e.gameHeight);
      const gridHit =
        n < 30 &&
        e
          .getVisibleGridLines()
          .some((a) => a.stepIndex !== void 0 && Math.abs(e.yFromFreq(a.freq) - r) < 12);
      const bassHit =
        e.nexusActive &&
        n >= e.gameWidth - 30 &&
        __XenBassGrid
          .visualRows()
          .some(
            (a) => Math.abs(e.yFromFreq(a.freq) - r) < 12
          ); /* ROOM5-09: while a Hold gesture is held (Keyboard / Enter), the press used to be swallowed by the morph gesture and never reached the Wave Starter. It now does both: the morph drag starts as before and the click launches the Wave Starter like without a held note. */
      if (
        e.activeGridDragStepRef.current === null &&
        !gridHit &&
        !bassHit &&
        __XenAvalanche.begin(t, e)
      ) {
        pointer.cancel();
      }
      if (__XenBassGridPointer.begin(n, r, e.gameWidth, e.yFromFreq)) {
        /** @type {HTMLElement | null} */ (document.activeElement)?.blur();
        return;
      }
      if (n < 30) {
        const a = __XenGridHandles.hit(e.getVisibleGridLines(), e.yFromFreq, n, r);
        if (a) {
          /* ROOM5-09: the same nearest-handle rule as the hover highlight and the right click */
          pointer.cancel();
          stopGridDrag();
          e.activeGridDragStepRef.current = a.stepIndex;
          __XenGridHandles.beginDrag(a);
          e.activeGridDragStartYRef.current = r;
          e.activeGridDragBaseOffsetRef.current =
            e.nexusParamsRef.current.manualGridStepOffsets[a.stepIndex] ?? 0;
          e.activeGridDragMovedRef.current = !1;
          const stageEl = t.currentTarget;
          const onWinMove = (/** @type {MouseEvent} */ ev) => {
            if (ev.target === stageEl) return;
            const { y: wy } = j4(
              { clientX: ev.clientX, clientY: ev.clientY, currentTarget: stageEl },
              e.gameWidth,
              e.gameHeight
            );
            applyGridDragY(wy);
          };
          const onWinUp = () => {
            stopGridDrag();
          };
          window.addEventListener("mousemove", onWinMove);
          window.addEventListener("mouseup", onWinUp, { once: !0 });
          clearGridWindowDrag = () => {
            window.removeEventListener("mousemove", onWinMove);
            window.removeEventListener("mouseup", onWinUp);
          };
          /** @type {HTMLElement | null} */ (document.activeElement)?.blur();
          return;
        }
      }
      e.updateFocusCursor(n, r, "mouse");
      pointer.cancel();
      e.nexusRefs.current.cursorX = n;
      const cursorAtClick = { x: n, y: e.commitResonanceCursorY(r, { primeSource: "resonance" }) };
      if (e.audioCtx?.state === "running") {
        __xenPsyLabKeyCtx.pointer = true;
        try {
          e.spawnNexusRipple(void 0, cursorAtClick);
        } finally {
          __xenPsyLabKeyCtx.pointer = false;
        }
      } else
        e.ensureAudioReady()
          .then(() => {
            __xenPsyLabKeyCtx.pointer = true;
            try {
              e.spawnNexusRipple(void 0, cursorAtClick);
            } finally {
              __xenPsyLabKeyCtx.pointer = false;
            }
          })
          .catch((a) => hr("audio", "stage-canvas-ripple-audio-ready", a));
      t.currentTarget?.__xenSyncGpuBall?.(
        cursorAtClick.x,
        cursorAtClick.y,
        e.gameWidth,
        e.gameHeight
      );
      /** @type {HTMLElement | null} */ (document.activeElement)?.blur();
    },
    onCanvasMouseUp: () => {
      if (__XenAvalanche.dragging()) {
        __XenAvalanche.end();
        return;
      }
      if (__XenBassGridPointer.finish()) return;
      if (e.activeGridDragStepRef.current !== null) {
        const step = e.activeGridDragStepRef.current;
        const moved = e.activeGridDragMovedRef.current;
        stopGridDrag();
        if (!moved) e.toggleManualGridStepMute(step);
      }
    },
    onCanvasMouseLeave: (/** @type {Xen.FieldInput} */ t) => {
      t.currentTarget.style.cursor = "";
      if (__XenAvalanche.dragging()) {
        pointer.cancel();
        return;
      }
      if (e.activeGridDragStepRef.current !== null) {
        pointer.cancel();
        return;
      }
      pointer.flush();
      __xenRflPlayfieldLeave(e.setPlayfieldCursorInside);
    }
  };
}
function mue(e) {
  return {
    resonanceStagePanelProps: due(e.stage),
    resonanceControlCorePanelProps: Yce(e.controlCore),
    resonanceSoundPalettePanelProps: Jce(e.soundPalette),
    resonanceParallelEffectsPanelProps: e.parallelEffects,
    resonanceGrooveBassPanelProps: Zce(e.grooveBass),
    recordingTakePanelProps: e.recordingTake
  };
}
function pue(e) {
  const t = uue(e.chrome),
    n = mue(e.resonancePanels);
  return { ...t, ...n };
}
/** The Forge as a room: what the Live Room hands over to it (a recording, where to scroll), and the way back. */
function hue(e) {
  return {
    commonsRoomProps: { onBack: e.onBackToHauptraum },
    level3LabRoomProps: {
      onBack: e.onBackToHauptraum,
      packageStationKeepAlive: !0,
      externalAudioUploadFile: e.externalAudioUploadFile ?? null,
      externalAudioUploadOrigin: e.externalAudioUploadOrigin ?? null,
      entryScrollIntent: e.entryScrollIntent ?? null,
      onExternalAudioUploadConsumed: e.onExternalAudioUploadConsumed,
      onEntryScrollIntentConsumed: e.onEntryScrollIntentConsumed
    }
  };
}
function fue(e) {
  return {
    onEnterResonance: () =>
      Jy({ setRoom: e.setRoom, setFamilyRequestedActive: e.setFamilyRequestedActive }),
    requestedActive: e.familyRequestedActive,
    sharedFieldController: e.installationSharedFieldController
  };
}
function gue(/** @type {string} */ e, /** @type {(room: string) => void} */ t, /** @type {(view: string) => void} */ n) {
  (e === "xenpolar3" && lH("microto"), t("XENPOLAR"), n(e));
}
function bue(e) {
  return {
    view: e.xenpolarView,
    onBackToLauncher: () => e.setXenpolarView("launcher"),
    onOpen: (t) => gue(t, e.setRoom, e.setXenpolarView),
    requestedFamilyActive: e.familyRequestedActive,
    sharedFieldController: e.installationSharedFieldController,
    onFamilyRequestConsumed: () => e.setFamilyRequestedActive(null),
    onEnterResonance: () =>
      Jy({ setRoom: e.setRoom, setFamilyRequestedActive: e.setFamilyRequestedActive }),
    onOpenMaterialschmiede: () => cH(e.setRoom)
  };
}
function Sue(e) {
  return {
    mode: e.mode,
    onModeChange: e.onModeChange,
    installationSoundEnabled: e.installationSoundEnabled,
    onToggleInstallationSound: e.onToggleInstallationSound,
    myzelEnabled: e.myzelEnabled,
    onToggleMyzel: e.onToggleMyzel,
    onResetLayout: e.onResetLayout,
    getMyzelEffectNodes: e.getMyzelEffectNodes,
    onSetMyzelEffect: e.onSetMyzelEffect,
    systemState: e.systemState,
    rootHz: e.rootHz,
    statusLine: e.statusLine,
    canvasRef: e.canvasRef,
    onCanvasMouseDown: e.onCanvasMouseDown,
    onCanvasMouseMove: e.onCanvasMouseMove,
    onCanvasMouseUp: e.onCanvasMouseUp,
    onCanvasMouseLeave: (t) => {
      e.onCanvasMouseUp(t);
      e.onCanvasMouseLeave?.(t);
    },
    onCanvasContextMenu: e.onCanvasContextMenu,
    tParams: e.tParams,
    onTParamChange: (t, n) => e.setTParams((r) => ({ ...r, [t]: n })),
    postFxGroup: e.postFxGroup,
    onPostFxGroupChange: e.onPostFxGroupChange,
    postFxEnabled: e.postFxEnabled,
    onTogglePostFxEnabled: () => e.setPostFxEnabled((t) => !t),
    followForgeHandoff: e.followForgeHandoff,
    onFollowForgeHandoffChange: e.onFollowForgeHandoffChange,
    postFxDepth: e.postFxDepth,
    onPostFxDepthChange: e.onPostFxDepthChange,
    postFxParallel: e.postFxParallel,
    onPostFxParallelChange: e.onPostFxParallelChange,
    activeGroupSummary: e.activeGroupSummary,
    activeGroupReceivesFrom: e.activeGroupReceivesFrom,
    activeGroupKeepsStableBy: e.activeGroupKeepsStableBy,
    handoffSummary: e.handoffSummary,
    handoffBalanceCarrier: e.handoffBalanceCarrier,
    myzelPattern: e.myzelPattern,
    onMyzelPatternChange: e.onMyzelPatternChange,
    myzelBallMode: e.myzelBallMode,
    onMyzelBallModeChange: e.onMyzelBallModeChange,
    myzelNodeMode: e.myzelNodeMode,
    onMyzelNodeModeChange: e.onMyzelNodeModeChange,
    myzelStep16ths: e.myzelStep16ths,
    onMyzelStep16thsChange: e.onMyzelStep16thsChange,
    myzelDriveEnabled: e.myzelDriveEnabled,
    onToggleMyzelDriveEnabled: () => e.setMyzelDriveEnabled((t) => !t),
    room3BodyEnabled: e.room3BodyEnabled,
    onToggleRoom3BodyEnabled: () => e.setRoom3BodyEnabled((t) => !t),
    onResetEnhancerMix: () => {
      (e.setMyzelInterpreterMix({
        hybridBlend: 0.64,
        weaveBlend: 0.58,
        constellationBlend: 0.74,
        driveAmount: 0.22,
        driveResponse: 0.68
      }),
        e.setMyzelCentralColorMixer({
          enabled: !0,
          volume: 0.72,
          carrier: 0.78,
          sub: 0.55,
          formant: 0.7,
          overtone: 0.62,
          drive: 0.58,
          air: 0.5
        }),
        e.setMyzelDriveEnabled(!0),
        e.setRoom3BodyControls(e.defaultRoom3BodyControls),
        e.setRoom3BodyEnabled(!0));
    },
    myzelInterpreterMix: e.myzelInterpreterMix,
    onMyzelInterpreterMixChange: (t, n) => e.setMyzelInterpreterMix((r) => ({ ...r, [t]: n })),
    myzelCentralColorMixer: e.myzelCentralColorMixer,
    onMyzelCentralColorMixerChange: (t, n) =>
      e.setMyzelCentralColorMixer((r) => ({ ...r, [t]: n })),
    nodalDeviceMatrix: e.nodalDeviceMatrix,
    onNodalDeviceEnabledChange: e.onNodalDeviceEnabledChange,
    onNodalDeviceAmountChange: e.onNodalDeviceAmountChange,
    onNodalDeviceTargetChange: e.onNodalDeviceTargetChange,
    room3BodyControls: e.room3BodyControls,
    onRoom3BodyControlsChange: (t, n) => e.setRoom3BodyControls((r) => ({ ...r, [t]: n })),
    installationMix: e.installationMix,
    onInstallationMixChange: (t, n) => e.setMyzelInstallationMix((r) => ({ ...r, [t]: n })),
    room3MaterialLabel: e.room3MaterialLabel,
    installationFieldConfig: e.installationFieldConfig,
    particleSoundsMuted: e.particleSoundsMuted,
    onToggleInstallNomadAttractor: e.onToggleInstallNomadAttractor,
    onToggleInstallResidents: e.onToggleInstallResidents,
    onSetInstallResidentVolume: e.onSetInstallResidentVolume,
    onSetInstallResidentSystem: e.onSetInstallResidentSystem,
    onSetInstallResidentMode: e.onSetInstallResidentMode,
    onToggleInstallResidentWaveExcitation: e.onToggleInstallResidentWaveExcitation,
    onToggleInstallResidentBallCoupling: e.onToggleInstallResidentBallCoupling,
    onSetParticleSoundMode: e.onSetParticleSoundMode,
    onSetInstallationResidentSound: e.onSetInstallationResidentSound,
    onSetInstallationResidentElasticPitch: e.onSetInstallationResidentElasticPitch,
    customResidentSoundPreset: e.customResidentSoundPreset,
    customResidentElasticPitch: e.customResidentElasticPitch,
    onSetCustomResidentSound: e.onSetCustomResidentSound,
    onSetCustomResidentElasticPitch: e.onSetCustomResidentElasticPitch,
    onPreviewPendingCustomResident: e.onPreviewPendingCustomResident,
    selectedResidentLabel: e.selectedResidentLabel,
    selectedResidentFrequencyHz: e.selectedResidentFrequencyHz,
    residentRootHz: e.residentRootHz,
    residentAddFrequencyHz: e.residentAddFrequencyHz,
    onResidentAddFrequencySliderChange: e.onResidentAddFrequencySliderChange,
    onAddResident: e.onAddResident,
    residentConstellationName: e.residentConstellationName,
    onResidentConstellationNameChange: e.onResidentConstellationNameChange,
    savedResidentConstellations: e.savedResidentConstellations,
    onSaveResidentConstellation: e.onSaveResidentConstellation,
    onLoadResidentConstellation: e.onLoadResidentConstellation,
    onDeleteResidentConstellation: e.onDeleteResidentConstellation,
    selectedResidentSystemReading: null,
    onOpenClassicField: e.onOpenClassicField,
    onOpenRefactorField: e.onOpenRefactorField
  };
}
function vue(e) {
  return {
    mainRoomProps: fue(e.mainRoom),
    xenpolarRoomProps: bue(e.xenpolarRoom),
    auxiliaryRoomProps: hue(e.auxiliaryRooms)
  };
}
/**
 * Status line of the installation.
 * @param {{ snapshot: any, room3BodyEnabled: boolean, materialLabel: string, primedY: number | null, primedSource: string | null, freqFromY: (y: number) => number }} e
 */
function Aue(e) {
  const {
    snapshot: t,
    room3BodyEnabled: n,
    materialLabel: r,
    primedY: a,
    primedSource: o,
    freqFromY: i
  } = e;
  return `Mycelium: ${t.activeNodeLabel ?? "-"} · Energy ${t.maxEnergy.toFixed(2)} · Drift ${t.myceliumBallSpeed.toFixed(2)} · constellation ${t.constellationRatios.map((s) => s.toFixed(2)).join("/")} · pull ${t.constellationTension.toFixed(2)} · Flux ${t.constellationFlux.toFixed(2)} · body ${n ? r : "Bypass"} · Prime ${a !== null ? `${Math.round(i(a))}Hz/${o}` : "-"}`;
}
// TS-MOD-32: exciter profiles and drone body -> src/ts/runtime/resonanceBody.ts
const {
  DEFAULT_BODY_CONTROLS: ay,
  materialLabel: uH,
  deriveModField: RH,
  deriveBodyTimbre: dH,
  deriveModalBody: PH,
  partialGainFor: Vpe,
  waveExciterProfile: CH,
  particleExciterProfile: kH
} = __XenTs_resonanceBody;
function Mue(e) {
  return {
    topologyStatusLine: Aue({
      snapshot: e.snapshot,
      room3BodyEnabled: e.room3BodyEnabled,
      materialLabel: e.materialLabel,
      primedY: e.primedY,
      primedSource: e.primedSource,
      freqFromY: e.freqFromY
    }),
    room3MaterialLabel: uH(e.room3BodyMaterial, e.constellationTension, e.constellationBrightness),
    handoffSummary: e.selectedLoopHandoffProfile
      ? e.summarizeHandoffProfile(e.selectedLoopHandoffProfile)
      : "No active Forge material with a handoff profile selected yet.",
    handoffBalanceCarrier: (() => {
      const t =
        e.selectedLoopMaterial?.balanceCarrier ??
        e.selectedLoopHandoffProfile?.balanceCarrier ??
        null;
      return typeof t == "number" ? t.toFixed(2) : null;
    })()
  };
}
function wue(e) {
  return {
    openClassicField: () => {
      (e.setFamilyRequestedActive(null), e.setRoom("RESONANCE"));
    },
    openRefactorField: () => {
      (e.setFamilyRequestedActive("melodieQuest"), e.setRoom("XENPOLAR"));
    }
  };
}
function Rue(e) {
  const t = Mue(e.displayState),
    n = wue(e.navigationActions);
  return Sue({
    ...e.panel,
    statusLine: t.topologyStatusLine,
    room3MaterialLabel: t.room3MaterialLabel,
    handoffSummary: t.handoffSummary,
    handoffBalanceCarrier: t.handoffBalanceCarrier,
    onOpenClassicField: n.openClassicField,
    onOpenRefactorField: n.openRefactorField
  });
}
function Cue(e) {
  const t = Rue(e.topology),
    n = vue(e.viewport);
  return { topologyPanelProps: t, ...n };
}
function kue(e) {
  return {
    topology: {
      displayState: {
        snapshot: e.topologySnapshot,
        room3BodyEnabled: e.room3BodyEnabled,
        materialLabel: e.room3MaterialLabel,
        primedY: e.primedY,
        primedSource: e.primedSource,
        freqFromY: e.freqFromY,
        room3BodyMaterial: e.room3BodyMaterial,
        constellationTension: e.topologySnapshot.constellationTension ?? 0,
        constellationBrightness: e.topologySnapshot.constellationBrightness ?? 0.5,
        selectedLoopHandoffProfile: e.selectedLoopHandoffProfile,
        selectedLoopMaterial: e.selectedLoopMaterial,
        summarizeHandoffProfile: e.summarizeHandoffProfile
      },
      navigationActions: {
        setFamilyRequestedActive: e.setFamilyRequestedActive,
        setRoom: e.setRoom
      },
      panel: {
        mode: e.myzelTopologyMode,
        onModeChange: e.setMyzelModeAndPower,
        installationSoundEnabled: e.installationSoundEnabled,
        onToggleInstallationSound: e.onToggleInstallationSound,
        myzelEnabled: e.myzelEnabled,
        onToggleMyzel: e.toggleMyzelEnabled,
        onResetLayout: e.resetMyzelTopologyNodes,
        getMyzelEffectNodes: e.getMyzelEffectNodes,
        onSetMyzelEffect: e.onSetMyzelEffect,
        systemState: e.systemState,
        rootHz: e.activeMyzelRootHz,
        canvasRef: e.topologyCanvasRef,
        onCanvasMouseDown: e.handleTopologyCanvasMouseDown,
        onCanvasMouseMove: e.handleTopologyCanvasMouseMove,
        onCanvasMouseUp: e.handleTopologyCanvasMouseUp,
        onCanvasContextMenu: e.handleTopologyCanvasContextMenu,
        tParams: e.tParams,
        setTParams: e.setTParams,
        postFxGroup: e.myzelPostFxGroup,
        onPostFxGroupChange: e.setMyzelPostFxGroup,
        postFxEnabled: e.myzelPostFxEnabled,
        setPostFxEnabled: e.setMyzelPostFxEnabled,
        followForgeHandoff: e.myzelFollowForgeHandoff,
        onFollowForgeHandoffChange: e.setMyzelFollowForgeHandoff,
        postFxDepth: e.myzelPostFxDepth,
        onPostFxDepthChange: e.setMyzelPostFxDepth,
        postFxParallel: e.myzelPostFxParallel,
        onPostFxParallelChange: e.setMyzelPostFxParallel,
        activeGroupSummary: e.activeMyzelPostFxGroupSummary,
        activeGroupReceivesFrom: e.activeMyzelPostFxGroupReceivesFrom,
        activeGroupKeepsStableBy: e.activeMyzelPostFxGroupKeepsStableBy,
        myzelPattern: e.myzelPattern,
        onMyzelPatternChange: e.setMyzelPattern,
        myzelBallMode: e.myzelBallMode,
        onMyzelBallModeChange: e.setMyzelBallMode,
        myzelNodeMode: e.myzelNodeMode,
        onMyzelNodeModeChange: e.setMyzelNodeMode,
        myzelStep16ths: e.myzelStep16ths,
        onMyzelStep16thsChange: e.setMyzelStep16ths,
        myzelDriveEnabled: e.myzelDriveEnabled,
        setMyzelDriveEnabled: e.setMyzelDriveEnabled,
        room3BodyEnabled: e.room3BodyEnabledState,
        setRoom3BodyEnabled: e.setRoom3BodyEnabled,
        setMyzelInterpreterMix: e.setMyzelInterpreterMix,
        setMyzelCentralColorMixer: e.setMyzelCentralColorMixer,
        nodalDeviceMatrix: e.nodalDeviceMatrix,
        onNodalDeviceEnabledChange: e.onNodalDeviceEnabledChange,
        onNodalDeviceAmountChange: e.onNodalDeviceAmountChange,
        onNodalDeviceTargetChange: e.onNodalDeviceTargetChange,
        setRoom3BodyControls: e.setRoom3BodyControls,
        defaultRoom3BodyControls: ay,
        myzelInterpreterMix: e.myzelInterpreterMix,
        myzelCentralColorMixer: e.myzelCentralColorMixer,
        room3BodyControls: e.room3BodyControls,
        setMyzelInstallationMix: e.setMyzelInstallationMix,
        installationMix: e.myzelInstallationMix,
        installationFieldConfig: e.installationFieldConfig,
        particleSoundsMuted: e.particleSoundsMuted,
        onToggleInstallNomadAttractor: e.toggleInstallNomadAttractor,
        onToggleInstallResidents: e.toggleInstallResidents,
        onSetInstallResidentVolume: e.setInstallResidentVolumeLevel,
        onSetInstallResidentSystem: e.setInstallResidentSystemValue,
        onSetInstallResidentMode: e.setInstallResidentModeValue,
        onToggleInstallResidentWaveExcitation: e.toggleInstallResidentWaveExcitation,
        onToggleInstallResidentBallCoupling: e.toggleInstallResidentBallCoupling,
        onSetParticleSoundMode: e.setInstallParticleSoundMode,
        onSetInstallationResidentSound: e.setInstallResidentSoundPreset,
        onSetInstallationResidentElasticPitch: e.setInstallResidentElasticPitch,
        customResidentSoundPreset: e.customResidentSoundPreset,
        customResidentElasticPitch: e.customResidentElasticPitch,
        onSetCustomResidentSound: e.setCustomResidentSoundPreset,
        onSetCustomResidentElasticPitch: e.setCustomResidentElasticPitch,
        onPreviewPendingCustomResident: e.previewPendingCustomResident,
        selectedResidentLabel: e.selectedResidentLabel,
        selectedResidentFrequencyHz: e.selectedResidentFrequencyHz,
        residentRootHz: e.residentBaseHz,
        residentAddFrequencyHz: e.residentAddFrequencyHz,
        onResidentAddFrequencySliderChange: e.setResidentAddFrequencySlider,
        onAddResident: e.addInstallationResident,
        residentConstellationName: e.residentConstellationName,
        onResidentConstellationNameChange: e.setResidentConstellationName,
        savedResidentConstellations: e.savedResidentConstellations,
        onSaveResidentConstellation: e.saveCurrentResidentConstellation,
        onLoadResidentConstellation: e.loadResidentConstellation,
        onDeleteResidentConstellation: e.deleteResidentConstellation
      }
    },
    viewport: {
      mainRoom: {
        familyRequestedActive: e.familyRequestedActive,
        installationSharedFieldController: e.installationSharedFieldController,
        setFamilyRequestedActive: e.setFamilyRequestedActive,
        setRoom: e.setRoom
      },
      xenpolarRoom: {
        xenpolarView: e.xenpolarView,
        setRoom: e.setRoom,
        setXenpolarView: e.setXenpolarView,
        familyRequestedActive: e.familyRequestedActive,
        installationSharedFieldController: e.installationSharedFieldController,
        setFamilyRequestedActive: e.setFamilyRequestedActive
      },
      auxiliaryRooms: {
        onBackToHauptraum: e.returnToXensonarHauptraum,
        externalAudioUploadFile: e.externalAudioUploadFile ?? null,
        externalAudioUploadOrigin: e.externalAudioUploadOrigin ?? null,
        entryScrollIntent: e.entryScrollIntent ?? null,
        onExternalAudioUploadConsumed: e.onExternalAudioUploadConsumed,
        onEntryScrollIntentConsumed: e.onEntryScrollIntentConsumed
      }
    }
  };
}
function Pue(e) {
  return {
    installationSoundEnabled: e.installationSoundEnabled,
    onToggleInstallationSound: e.onToggleInstallationSound,
    topologySnapshot: e.topologySnapshot,
    room3BodyEnabled: e.room3BodyEnabled,
    room3MaterialLabel: e.room3MaterialLabel,
    primedY: e.primedY,
    primedSource: e.primedSource,
    freqFromY: e.freqFromY,
    room3BodyMaterial: e.room3BodyMaterial,
    selectedLoopHandoffProfile: e.selectedLoopHandoffProfile,
    selectedLoopMaterial: e.selectedLoopMaterial,
    summarizeHandoffProfile: e.summarizeHandoffProfile,
    setFamilyRequestedActive: e.setFamilyRequestedActive,
    setRoom: e.setRoom,
    myzelTopologyMode: e.myzelTopologyMode,
    setMyzelModeAndPower: e.setMyzelModeAndPower,
    myzelEnabled: e.myzelEnabled,
    toggleMyzelEnabled: e.toggleMyzelEnabled,
    resetMyzelTopologyNodes: e.resetMyzelTopologyNodes,
    getMyzelEffectNodes: e.getMyzelEffectNodes,
    onSetMyzelEffect: e.onSetMyzelEffect,
    systemState: e.systemState,
    activeMyzelRootHz: e.activeMyzelRootHz,
    topologyCanvasRef: e.topologyCanvasRef,
    handleTopologyCanvasMouseDown: e.handleTopologyCanvasMouseDown,
    handleTopologyCanvasMouseMove: e.handleTopologyCanvasMouseMove,
    handleTopologyCanvasMouseUp: e.handleTopologyCanvasMouseUp,
    handleTopologyCanvasContextMenu: e.handleTopologyCanvasContextMenu,
    tParams: e.tParams,
    setTParams: e.setTParams,
    myzelPostFxGroup: e.myzelPostFxGroup,
    setMyzelPostFxGroup: e.setMyzelPostFxGroup,
    myzelPostFxEnabled: e.myzelPostFxEnabled,
    setMyzelPostFxEnabled: e.setMyzelPostFxEnabled,
    myzelFollowForgeHandoff: e.myzelFollowForgeHandoff,
    setMyzelFollowForgeHandoff: e.setMyzelFollowForgeHandoff,
    myzelPostFxDepth: e.myzelPostFxDepth,
    setMyzelPostFxDepth: e.setMyzelPostFxDepth,
    myzelPostFxParallel: e.myzelPostFxParallel,
    setMyzelPostFxParallel: e.setMyzelPostFxParallel,
    activeMyzelPostFxGroupSummary: e.activeMyzelPostFxGroupSummary,
    activeMyzelPostFxGroupReceivesFrom: e.activeMyzelPostFxGroupReceivesFrom,
    activeMyzelPostFxGroupKeepsStableBy: e.activeMyzelPostFxGroupKeepsStableBy,
    myzelPattern: e.myzelPattern,
    setMyzelPattern: e.setMyzelPattern,
    myzelBallMode: e.myzelBallMode,
    setMyzelBallMode: e.setMyzelBallMode,
    myzelNodeMode: e.myzelNodeMode,
    setMyzelNodeMode: e.setMyzelNodeMode,
    myzelStep16ths: e.myzelStep16ths,
    setMyzelStep16ths: e.setMyzelStep16ths,
    myzelDriveEnabled: e.myzelDriveEnabled,
    setMyzelDriveEnabled: e.setMyzelDriveEnabled,
    room3BodyEnabledState: e.room3BodyEnabledState,
    setRoom3BodyEnabled: e.setRoom3BodyEnabled,
    setMyzelInterpreterMix: e.setMyzelInterpreterMix,
    setMyzelCentralColorMixer: e.setMyzelCentralColorMixer,
    nodalDeviceMatrix: e.nodalDeviceMatrix,
    onNodalDeviceEnabledChange: e.onNodalDeviceEnabledChange,
    onNodalDeviceAmountChange: e.onNodalDeviceAmountChange,
    onNodalDeviceTargetChange: e.onNodalDeviceTargetChange,
    setRoom3BodyControls: e.setRoom3BodyControls,
    myzelInterpreterMix: e.myzelInterpreterMix,
    myzelCentralColorMixer: e.myzelCentralColorMixer,
    room3BodyControls: e.room3BodyControls,
    setMyzelInstallationMix: e.setMyzelInstallationMix,
    myzelInstallationMix: e.myzelInstallationMix,
    installationFieldConfig: e.installationFieldConfig,
    particleSoundsMuted: e.particleSoundsMuted,
    toggleInstallNomadAttractor: e.toggleInstallNomadAttractor,
    toggleInstallResidents: e.toggleInstallResidents,
    setInstallResidentVolumeLevel: e.setInstallResidentVolumeLevel,
    setInstallResidentSystemValue: e.setInstallResidentSystemValue,
    setInstallResidentModeValue: e.setInstallResidentModeValue,
    toggleInstallResidentWaveExcitation: e.toggleInstallResidentWaveExcitation,
    toggleInstallResidentBallCoupling: e.toggleInstallResidentBallCoupling,
    setInstallParticleSoundMode: e.setInstallParticleSoundMode,
    setInstallResidentSoundPreset: e.setInstallResidentSoundPreset,
    setInstallResidentElasticPitch: e.setInstallResidentElasticPitch,
    customResidentSoundPreset: e.customResidentSoundPreset,
    customResidentElasticPitch: e.customResidentElasticPitch,
    setCustomResidentSoundPreset: e.setCustomResidentSoundPreset,
    setCustomResidentElasticPitch: e.setCustomResidentElasticPitch,
    previewPendingCustomResident: e.previewPendingCustomResident,
    selectedResidentLabel: e.selectedResidentLabel,
    selectedResidentFrequencyHz: e.selectedResidentFrequencyHz,
    residentBaseHz: e.residentBaseHz,
    residentAddFrequencyHz: e.residentAddFrequencyHz,
    setResidentAddFrequencySlider: e.setResidentAddFrequencySlider,
    addInstallationResident: e.addInstallationResident,
    residentConstellationName: e.residentConstellationName,
    setResidentConstellationName: e.setResidentConstellationName,
    savedResidentConstellations: e.savedResidentConstellations,
    saveCurrentResidentConstellation: e.saveCurrentResidentConstellation,
    loadResidentConstellation: e.loadResidentConstellation,
    deleteResidentConstellation: e.deleteResidentConstellation,
    familyRequestedActive: e.familyRequestedActive,
    installationSharedFieldController: e.installationSharedFieldController,
    xenpolarView: e.xenpolarView,
    setXenpolarView: e.setXenpolarView,
    returnToXensonarHauptraum: e.returnToXensonarHauptraum,
    externalAudioUploadFile: e.externalAudioUploadFile ?? null,
    externalAudioUploadOrigin: e.externalAudioUploadOrigin ?? null,
    entryScrollIntent: e.entryScrollIntent ?? null,
    onExternalAudioUploadConsumed: e.onExternalAudioUploadConsumed,
    onEntryScrollIntentConsumed: e.onEntryScrollIntentConsumed
  };
}
/** @param {Xen.Props<'updateNParams' | 'nexusParamsRef' | 'nexusRefs' | 'nParamsUI'>} e */
function Iue(e) {
  return {
    stage: {
      nexusActive: e.nexusActive,
      resonanceInputIndicator: e.resonanceInputIndicator,
      nexusCanvasRef: e.nexusCanvasRef,
      gameWidth: e.gameWidth,
      gameHeight: e.gameHeight,
      installationSharedFieldActive: e.installationSharedFieldActive,
      installationSharedFieldController: e.installationSharedFieldController,
      ensureAudioReady: e.ensureAudioReady,
      prewarmAudioRuntime: e.prewarmAudioRuntime,
      resetResonanceTransientState: e.resetResonanceTransientState,
      retireParticleTraffic: e.retireParticleTraffic,
      setNexusActive: e.setNexusActive,
      updateNParams: e.updateNParams,
      nexusParamsRef: e.nexusParamsRef,
      audioCtx: e.audioCtx,
      updateFocusCursor: e.updateFocusCursor,
      activeGridDragStepRef: e.activeGridDragStepRef,
      activeGridDragStartYRef: e.activeGridDragStartYRef,
      activeGridDragBaseOffsetRef: e.activeGridDragBaseOffsetRef,
      activeGridDragMovedRef: e.activeGridDragMovedRef,
      getVisibleGridLines: e.getVisibleGridLines,
      yFromFreq: e.yFromFreq,
      setManualGridStepOffset: e.setManualGridStepOffset,
      nexusRefs: e.nexusRefs,
      commitResonanceCursorY: e.commitResonanceCursorY,
      toggleManualGridStepMute: e.toggleManualGridStepMute,
      spawnNexusRipple: e.spawnNexusRipple,
      setPlayfieldCursorInside: e.setPlayfieldCursorInside
    },
    controlCore: {
      nParamsUI: e.nParamsUI,
      droneVolume: e.droneVolume,
      transientDriveUi: e.transientDriveUi,
      quantizeGrid: e.quantizeGrid,
      particleQuantizeReferenceBars: e.particleQuantizeReferenceBars,
      gridTempoBpm: e.gridTempoBpm,
      quantizeStepMs: e.quantizeStepMs,
      myzelEnabled: e.myzelEnabled,
      myzelStep16ths: e.myzelStep16ths,
      updateNParams: e.updateNParams,
      setParticleSystem: e.setParticleSystem,
      setChurchMode: e.setChurchMode,
      changeGridTuning: e.changeGridTuning,
      setGridMode: e.setGridMode,
      getTuningSteps: e.getTuningSteps,
      commitResonanceCursorY: e.commitResonanceCursorY,
      nexusRefs: e.nexusRefs,
      quantizeAnchorRef: e.quantizeAnchorRef,
      waveCollisionQueueRef: e.waveCollisionQueueRef,
      particleQuantizeSeenRef: e.particleQuantizeSeenRef,
      particleQuantizeTimerRef: e.particleQuantizeTimerRef,
      setQuantizeGrid: e.setQuantizeGrid,
      setParticleQuantizeReferenceBars: e.setParticleQuantizeReferenceBars,
      setGridTempoBpm: e.setGridTempoBpm,
      setDroneVolume: e.setDroneVolume,
      applyRealtimeDroneOvertones: e.applyRealtimeDroneOvertones,
      updateTransientDriveSource: e.updateTransientDriveSource,
      toggleMyzelEnabled: e.toggleMyzelEnabled,
      setMyzelStep16ths: e.setMyzelStep16ths,
      installationFieldConfig: e.installationFieldConfig,
      toggleInstallResidents: e.toggleInstallResidents,
      setInstallResidentVolumeLevel: e.setInstallResidentVolumeLevel,
      setInstallResidentSystemValue: e.setInstallResidentSystemValue,
      setInstallResidentModeValue: e.setInstallResidentModeValue,
      openInstallationTopologyRoom: e.openInstallationTopologyRoom
    },
    soundPalette: {
      nParamsUI: e.nParamsUI,
      updateNParams: e.updateNParams,
      setParticleSystem: e.setParticleSystem,
      setChurchMode: e.setChurchMode,
      /* SESSION-DRONE-VOL-01: the session bridge owner (Jce) reads droneVolume/setDroneVolume from this group; they were only passed to controlCore, so drone volume was never stored per session */ droneVolume:
        e.droneVolume,
      setDroneVolume: e.setDroneVolume,
      dronePresets: e.dronePresets,
      particlePresets: e.particlePresets,
      waveSoundPresets: e.waveSoundPresets,
      waveTimbreGradientPresets: e.waveTimbreGradientPresets,
      waveVolumeGradientPresets: e.waveVolumeGradientPresets,
      particleGradientPresets: e.particleGradientPresets,
      waveOvertoneModes: e.waveOvertoneModes,
      waveOvertoneArpRates: e.waveOvertoneArpRates,
      waveOvertoneArpPatterns: e.waveOvertoneArpPatterns,
      droneJiOvertones: e.droneJiOvertones,
      waveOvertoneMixPresets: e.waveOvertoneMixPresets,
      waveDecayPresets: e.waveDecayPresets,
      activeParticleNodes: e.activeParticleNodes,
      agentKeys: e.agentKeys,
      particleVolumeMax: e.particleVolumeMax,
      waveSoundPreset: e.waveSoundPreset,
      waveSoundEnabled: e.waveSoundEnabled,
      setWaveSoundEnabled: e.setWaveSoundEnabled,
      waveSoundVolume: e.waveSoundVolume,
      setWaveSoundVolume: e.setWaveSoundVolume,
      activeOvertoneMixer: e.activeOvertoneMixer,
      setActiveOvertoneMixer: e.setActiveOvertoneMixer,
      selectedWaveOvertonePreset: e.selectedWaveOvertonePreset,
      setSelectedWaveOvertonePreset: e.setSelectedWaveOvertonePreset,
      setDronePreset: e.setDronePreset,
      nexusParamsRef: e.nexusParamsRef,
      applyRealtimeDroneOvertones: e.applyRealtimeDroneOvertones,
      previewParticlePresetSelection: e.previewParticlePresetSelection,
      setWaveSoundPreset: e.setWaveSoundPreset,
      previewWavePresetSelection: e.previewWavePresetSelection,
      applyWaveOvertonePreset: e.applyWaveOvertonePreset,
      setWaveOvertone: e.setWaveOvertone,
      setDroneOvertone: e.setDroneOvertone,
      toggleNexusAgent: e.toggleNexusAgent,
      setAllNexusAgents: e.setAllNexusAgents,
      setNexusAgentVolume: e.setNexusAgentVolume,
      hexToRgba: e.hexToRgba
    },
    parallelEffects: {
      collectiveMemoryEnabled: e.collectiveMemoryEnabled,
      setCollectiveMemoryEnabled: e.setCollectiveMemoryEnabled,
      collectiveMemoryWindow: e.collectiveMemoryWindow,
      setCollectiveMemoryWindow: e.setCollectiveMemoryWindow,
      collectiveMemoryUi: e.collectiveMemoryUi,
      updateCollectiveMemoryUi: e.updateCollectiveMemoryUi,
      collectiveMemoryMonitor: e.collectiveMemoryMonitor,
      formatHzCompact: e.formatHzCompact,
      psychedelicSpiralEnabled: e.psychedelicSpiralEnabled,
      setPsychedelicSpiralEnabled: e.setPsychedelicSpiralEnabled,
      psychedelicSpiralUi: e.psychedelicSpiralUi,
      setPsychedelicSpiralUi: e.setPsychedelicSpiralUi,
      psychedelicSpiralFollow: e.psychedelicSpiralFollow,
      setPsychedelicSpiralFollow: e.setPsychedelicSpiralFollow,
      updatePsychedelicSpiralSource: e.updatePsychedelicSpiralSource,
      psychedelicSpiralMonitor: e.psychedelicSpiralMonitor,
      enterHoldPsyFxEnabled: e.enterHoldPsyFxEnabled,
      setEnterHoldPsyFxEnabled: e.setEnterHoldPsyFxEnabled,
      enterHoldPsyFxUi: e.enterHoldPsyFxUi,
      setEnterHoldPsyFxUi: e.setEnterHoldPsyFxUi,
      schwarmEnabled: e.schwarmEnabled,
      setSchwarmEnabled: e.setSchwarmEnabled,
      schwarmUi: e.schwarmUi,
      setSchwarmUi: e.setSchwarmUi,
      schwarmMaterialOptions: e.schwarmMaterialOptions,
      controlPerfMonitor: e.controlPerfMonitor,
      transientRuntimeMonitor: e.transientRuntimeMonitor,
      updateSchwarmSource: e.updateSchwarmSource,
      schwarmMonitor: e.schwarmMonitor,
      liveMasteringEnabled: e.liveMasteringEnabled,
      setLiveMasteringEnabled: e.setLiveMasteringEnabled,
      liveMasteringStrength: e.liveMasteringStrength,
      setLiveMasteringStrength: e.setLiveMasteringStrength,
      liveMasteringGlue: e.liveMasteringGlue,
      setLiveMasteringGlue: e.setLiveMasteringGlue,
      liveMasteringAir: e.liveMasteringAir,
      setLiveMasteringAir: e.setLiveMasteringAir,
      liveMasterMonitor: e.liveMasterMonitor
    },
    grooveBass: {
      nParamsUI: e.nParamsUI,
      updateNParams: e.updateNParams,
      metronomePulse: e.metronomePulse,
      openForgeRoom: e.openForgeRoom,
      exportedDrumConfigs: e.exportedDrumConfigs,
      selectedExportedDrumConfig: e.selectedExportedDrumConfig,
      renameSelectedDrumConfig: e.renameSelectedDrumConfig,
      removeSelectedDrumConfig: e.removeSelectedDrumConfig,
      drumPatterns: e.drumPatterns,
      drumKits: e.drumKits,
      bassPatterns: e.bassPatterns,
      bassPreviewContext: e.bassPreviewContext,
      materialLoopPanelProps: e.materialLoopPanelProps
    },
    recordingTake: {
      recordingSourceMode: e.recordingSourceMode,
      setRecordingSourceMode: e.setRecordingSourceMode,
      recordingState: e.recordingState,
      stopRecording: e.stopRecording,
      discardRecording: e.discardRecording,
      startRecording: e.startRecording,
      formatDuration: e.formatDuration,
      addRecordingMarker: e.addRecordingMarker,
      setRecordingState: e.setRecordingState,
      recordingMarkers: e.recordingMarkers,
      maxRecordingMs: e.maxRecordingMs,
      downloadRecordingWav: e.downloadRecordingWav,
      downloadRecordingCropWav: e.downloadRecordingCropWav,
      downloadRecordingFlac: e.downloadRecordingFlac,
      flacBusy: e.flacBusy,
      sendRecordingToMaterialForge: e.sendRecordingToMaterialForge,
      recordingCrop: e.recordingCrop,
      setRecordingCrop: e.setRecordingCrop,
      recordingPreviewUrl: e.recordingPreviewUrl,
      recordingPreviewAudioRef: e.recordingPreviewAudioRef,
      recordingTimelineRef: e.recordingTimelineRef,
      handleTimelinePointerDown: e.handleTimelinePointerDown,
      recordingWaveform: e.recordingWaveform,
      recordingStereoPeaks: e.recordingStereoPeaks,
      recordingCropDraft: e.recordingCropDraft,
      setRecordingCropDraft: e.setRecordingCropDraft,
      recordingPlayheadMs: e.recordingPlayheadMs,
      savedCrops: e.savedCrops,
      addSavedCrop: e.addSavedCrop,
      toggleSavedCrop: e.toggleSavedCrop,
      renameSavedCrop: e.renameSavedCrop,
      removeSavedCrop: e.removeSavedCrop,
      clearSavedCrops: e.clearSavedCrops,
      snapMode: e.snapMode,
      setSnapMode: e.setSnapMode,
      gridBpm: e.gridBpm,
      setGridBpm: e.setGridBpm,
      countsPerBar: e.countsPerBar,
      setCountsPerBar: e.setCountsPerBar,
      gridOriginSec: e.gridOriginSec,
      setGridOriginSec: e.setGridOriginSec,
      analyzingGrid: e.analyzingGrid,
      analyzeTakeGrid: e.analyzeTakeGrid,
      takeAnalysis: e.takeAnalysis,
      microCorrectCrop: e.microCorrectCrop,
      addSongPartsAsCrops: e.addSongPartsAsCrops,
      seekTake: e.seekTake,
      auditionRange: e.auditionRange,
      cropLooping: e.cropLooping,
      stopCropLoop: e.stopCropLoop,
      getRecordedBuffer: e.getRecordedBuffer,
      longSessionMode: e.longSessionMode,
      setLongSessionMode: e.setLongSessionMode,
      downloadLongSessionPart: e.downloadLongSessionPart,
      downloadLongSessionMarkers: e.downloadLongSessionMarkers,
      deleteLongSessionTake: e.deleteLongSessionTake,
      longArchiveList: e.longArchiveList,
      selectLongArchive: e.selectLongArchive,
      onLongPreviewEnded: e.onLongPreviewEnded,
      longStreamPlayer: e.longStreamPlayer
    }
  };
}
function Eue(e) {
  return pue({ chrome: oue(e.chrome), resonancePanels: Iue(e.resonancePanels) });
}
function Fue(e) {
  return Cue(kue(Pue(e)));
}
/** Part of the grid that lies under the computer keyboard. */
function Lue(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = Math.max(0, t),
    a = Math.max(0, Math.min(Math.round(e), Math.max(0, r - 1))),
    o = Math.max(a, Math.min(r - 1, a + n - 1));
  return { start: a, end: o };
}
function Bue(/** @type {number[]} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  return { firstHz: e[t] ?? null, lastHz: e[n] ?? null };
}
/** @param {Pick<Xen.LiveParams, 'gridBase' | 'gridTuning' | 'manualGridMutedSteps' | 'manualGridStepOffsets'> & { keyboardWindowOffset: number, windowSize: number }} e */
function Due(e) {
  const t = uw(e.gridBase, e.gridTuning, e.manualGridMutedSteps, e.manualGridStepOffsets),
    { start: n, end: r } = Lue(e.keyboardWindowOffset, t.length, e.windowSize),
    { firstHz: a, lastHz: o } = Bue(t, n, r);
  return {
    keyboardGridDesc: t,
    keyboardWindowStart: n,
    keyboardWindowEnd: r,
    keyboardWindowFirstHz: a,
    keyboardWindowLastHz: o
  };
}
const kT = ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  Gue = ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  Vue = [
    { value: "direct", label: "Direct" },
    { value: "arp", label: "Arpeggio" },
    { value: "hybrid", label: "Hybrid" }
  ],
  Wue = [
    { value: "up", label: "Up" },
    { value: "down", label: "Down" },
    { value: "updown", label: "Up/Down" },
    { value: "random", label: "Random" }
  ],
  que = [16, 32, 64],
  Tb = (e) => {
    const t = Ud();
    return (
      e.forEach(([n, r]) => {
        t[n] = Math.min(1, Math.max(0, r));
      }),
      t
    );
  },
  mH = [
    { value: "empty", label: "Empty", globalLevel: 1, mix: Tb([]) },
    {
      value: "fifth_bloom",
      label: "Fifths Bloom",
      globalLevel: 1.04,
      mix: Tb([
        ["4/3", 0.42],
        ["3/2", 1],
        ["15/8", 0.34]
      ])
    },
    {
      value: "bright_ladder",
      label: "Bright Ladder",
      globalLevel: 1.08,
      mix: Tb([
        ["11/8", 0.28],
        ["3/2", 0.56],
        ["8/5", 0.78],
        ["13/8", 0.86],
        ["5/3", 0.62],
        ["15/8", 1]
      ])
    },
    {
      value: "dissonant_flares",
      label: "Iridescent",
      globalLevel: 0.94,
      mix: Tb([
        ["7/6", 0.52],
        ["11/8", 0.74],
        ["13/8", 0.92],
        ["7/4", 0.46]
      ])
    },
    {
      value: "gentle_choir",
      label: "Gentle Choir",
      globalLevel: 0.92,
      mix: Tb([
        ["4/3", 0.34],
        ["3/2", 0.58],
        ["8/5", 0.22],
        ["15/8", 0.18]
      ])
    }
  ];
function Kue(/** @type {Xen.LiveParams & { activeParticleNodeCount: number }} */ e) {
  const t =
      e.particleSystem === "ji"
        ? "Just Intonation"
        : e.particleSystem === "bp"
          ? "Bohlen-Pierce"
          : ti(j0, `${e.particleSystem}`),
    n = ti(Ka(e.particleSystem), e.churchMode),
    r = ti(j0, e.gridTuning),
    a = new Set(xF(e.gridMode, e.gridTuning)),
    s =
      (e.manualGridStepOffsets ?? []).some((f) => Math.abs(f) > 0.02) ||
      (e.manualGridMutedSteps ?? []).some((f) => !a.has(f))
        ? "Custom"
        : ti(Ka(e.gridTuning), e.gridMode),
    l = Au(e.churchMode, e.particleSystem).slice(0, e.activeParticleNodeCount),
    c = Array.from({ length: e.activeParticleNodeCount }, (f, b) => !!e.agentEnabled[b]),
    p = !GJ(l, c) ? `${n}*` : n;
  return {
    particleSystemLabel: t,
    particleDisplayModeLabel: p,
    gridTuningLabel: r,
    gridModeLabel: s
  };
}
function $ue(e) {
  const t = e.bassRootMode === "fixed" ? e.bassRootHz : e.getInterpreterMyzelBaseHz(),
    n = Ka(e.residentSystem),
    r = e.selectedResidentId
      ? (e.topologyNodes.find((i) => i.residentId === e.selectedResidentId) ?? null)
      : null,
    a = Math.min(440, Math.max(55, t || 220)),
    o = CS(hoe(e.residentAddFrequencySlider));
  return {
    activeMyzelRootHz: t,
    residentModeOptions: n,
    selectedResidentNode: r,
    residentBaseHz: a,
    residentAddFrequencyHz: o
  };
}
function Xue(e) {
  return { ...Kue(e.resonanceStatus), ...$ue(e.topologyResident), ...Due(e.keyboardWindow) };
}
function Yue(e) {
  return {
    resonanceStatus: {
      particleSystem: e.particleSystem,
      churchMode: e.churchMode,
      gridTuning: e.gridTuning,
      gridMode: e.gridMode,
      manualGridMutedSteps: e.manualGridMutedSteps,
      manualGridStepOffsets: e.manualGridStepOffsets,
      activeParticleNodeCount: e.activeParticleNodeCount,
      agentEnabled: e.agentEnabled
    },
    topologyResident: {
      bassRootMode: e.bassRootMode,
      bassRootHz: e.bassRootHz,
      getInterpreterMyzelBaseHz: e.getInterpreterMyzelBaseHz,
      residentSystem: e.residentSystem,
      selectedResidentId: e.selectedResidentId,
      topologyNodes: e.topologyNodes,
      residentAddFrequencySlider: e.residentAddFrequencySlider
    },
    keyboardWindow: {
      gridBase: e.gridBase,
      gridTuning: e.gridTuning,
      manualGridMutedSteps: e.manualGridMutedSteps,
      manualGridStepOffsets: e.manualGridStepOffsets,
      keyboardWindowOffset: e.keyboardWindowOffset,
      windowSize: __xenMainKeyboardWindowSize(e.resonanceHotkeyMode)
    }
  };
}
function Jue(e) {
  return { ...e.resonanceStatus, ...e.topologyResident, ...e.keyboardWindow };
}
function Zue(e) {
  return Xue(Yue(Jue(e)));
}
function ede(e) {
  return { ...e.topologyScene, ...e.installationScene, ...e.viewportScene };
}
function tde(e) {
  return Fue(ede(e));
}
const nde = (/** @type {number} */ e) => Math.min(1, Math.max(0, e));
/**
 * @param {import('../ts/live/playfield').Resident[]} e
 * @param {import('../ts/runtime/room3TopologyEngine').TopologyCursor} t the ball
 * @param {import('../ts/live/playfield').FieldScale} n
 * @returns {import('../ts/live/playfield').ResidentFieldView}
 */
function rde(e, t, n) {
  const r = n.targetWidth / Math.max(1, n.sourceWidth),
    a = n.targetHeight / Math.max(1, n.sourceHeight),
    /** @type {import('../ts/live/playfield').ResidentFieldView['entities']} */
    o = e.map((s) => ({
      id: s.residentId ?? s.label,
      label: s.label,
      kind: "ji-node",
      position: { x: s.x * r, y: s.y * a },
      energy: nde(s.energy ?? 0),
      ratio: s.ratio,
      muted: !!s.residentMuted
    })),
    /** @type {import('../ts/live/playfield').ResidentFieldView['entities'][number]} */
    i = {
      id: "oscillator-ball",
      kind: "oscillator-ball",
      position: { x: t.x * r, y: t.y * a },
      velocity: { x: t.vx * r, y: t.vy * a }
    };
  return (o.push(i), { width: n.targetWidth, height: n.targetHeight, entities: o });
}
/**
 * Grabs the topmost resident under the pointer. `n` × `r` = field, `a`, `o` = pointer on screen.
 * @param {Xen.Ref<import('../ts/live/playfield').ResidentField>} e
 * @param {Xen.Ref<import('../ts/live/playfield').ResidentDrag>} t
 * @param {number} n
 * @param {number} r
 * @param {number} a
 * @param {number} o
 * @param {import('../ts/live/playfield').ScreenRect} i
 */
function ade(e, t, n, r, a, o, i) {
  const s = n / i.width,
    l = r / i.height,
    c = (a - i.left) * s,
    d = (o - i.top) * l,
    p = e.current.nodes;
  let /** @type {number | null} */ f = null;
  for (let g = p.length - 1; g >= 0; g -= 1) {
    const y = p[g],
      x = 10 + y.energy * 28;
    if (Math.hypot(y.x - c, y.y - d) <= x) {
      f = g;
      break;
    }
  }
  if (f === null) return;
  const b = p[f];
  t.current = { nodeIndex: f, offsetX: c - b.x, offsetY: d - b.y };
}
/**
 * Grabs the resident with the id `a`.
 * @param {Xen.Ref<import('../ts/live/playfield').ResidentField>} e
 * @param {Xen.Ref<import('../ts/live/playfield').ResidentDrag>} t
 * @param {number} n
 * @param {number} r
 * @param {string} a
 * @param {number} o
 * @param {number} i
 * @param {import('../ts/live/playfield').ScreenRect} s
 */
function ode(e, t, n, r, a, o, i, s) {
  const l = n / s.width,
    c = r / s.height,
    d = (o - s.left) * l,
    p = (i - s.top) * c,
    f = e.current.nodes,
    b = f.findIndex((y) => (y.residentId ?? y.label) === a);
  if (b === -1) return;
  const g = f[b];
  t.current = { nodeIndex: b, offsetX: d - g.x, offsetY: p - g.y };
}
/**
 * Moves the grabbed resident with the pointer.
 * @param {Xen.Ref<import('../ts/live/playfield').ResidentField>} e
 * @param {Xen.Ref<import('../ts/live/playfield').ResidentDrag>} t
 * @param {number} n
 * @param {number} r
 * @param {number} a
 * @param {number} o
 * @param {import('../ts/live/playfield').ScreenRect} i
 */
function hH(e, t, n, r, a, o, i) {
  const s = t.current;
  if (s.nodeIndex === null) return;
  const l = n / i.width,
    c = r / i.height,
    d = (a - i.left) * l,
    p = (o - i.top) * c,
    f = e.current.nodes[s.nodeIndex];
  f && ((f.x = clampNum(d - s.offsetX, 16, n - 16)), (f.y = clampNum(p - s.offsetY, 16, r - 16)));
}
function fH(/** @type {Xen.Ref<import('../ts/live/playfield').ResidentDrag>} */ e) {
  e.current = { nodeIndex: null, offsetX: 0, offsetY: 0 };
}
/**
 * The installation field for the Live Room: a view in its pixels, and hands to move the residents.
 * @param {import('../ts/live/playfield').FieldScale & { topologyRefs: Xen.Ref<import('../ts/live/playfield').ResidentField>, topologyDragRef: Xen.Ref<import('../ts/live/playfield').ResidentDrag>, active: boolean, interactive?: boolean, attractCursor?: boolean, attractOscillatorBall?: boolean, residentWaveExcitationEnabled?: boolean, residentBallCouplingEnabled?: boolean, particleSoundsMuted?: boolean }} field
 */
function ide({
  topologyRefs: e,
  topologyDragRef: t,
  sourceWidth: n,
  sourceHeight: r,
  targetWidth: a,
  targetHeight: o,
  active: i,
  interactive: s = !1,
  attractCursor: l = !1,
  attractOscillatorBall: c = !1,
  residentWaveExcitationEnabled: d = !1,
  residentBallCouplingEnabled: p = !0,
  particleSoundsMuted: f = !1
}) {
  return {
    active: i,
    interactive: s,
    attractCursor: l,
    attractOscillatorBall: c,
    residentWaveExcitationEnabled: d,
    residentBallCouplingEnabled: p,
    particleSoundsMuted: f,
    getSnapshot: (b = a, g = o) =>
      rde(e.current.nodes, e.current.cursor, {
        sourceWidth: n,
        sourceHeight: r,
        targetWidth: b,
        targetHeight: g
      }),
    onNodeDragStart: (/** @type {string} */ b, /** @type {number} */ g, /** @type {number} */ y, /** @type {import('../ts/live/playfield').ScreenRect} */ x) => {
      ode(e, t, n, r, b, g, y, x);
    },
    onNodeDragMove: (/** @type {string} */ b, /** @type {number} */ g, /** @type {number} */ y, /** @type {import('../ts/live/playfield').ScreenRect} */ x) => {
      hH(e, t, n, r, g, y, x);
    },
    onNodeDragEnd: () => {
      fH(t);
    }
  };
}
function sde(/** @type {Xen.MouseInput} */ e, /** @type {Xen.Ref<import('../ts/live/playfield').ResidentField>} */ t, /** @type {Xen.Ref<import('../ts/live/playfield').ResidentDrag>} */ n, /** @type {number} */ r, /** @type {number} */ a) {
  ade(t, n, r, a, e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
}
function lde(/** @type {Xen.MouseInput} */ e, /** @type {Xen.Ref<import('../ts/live/playfield').ResidentField>} */ t, /** @type {Xen.Ref<import('../ts/live/playfield').ResidentDrag>} */ n, /** @type {number} */ r, /** @type {number} */ a) {
  hH(t, n, r, a, e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
}
function cde(/** @type {Xen.Ref<import('../ts/live/playfield').ResidentDrag>} */ e) {
  fH(e);
}
function ude(e) {
  const {
    topologyRefs: t,
    topologyDragRef: n,
    sourceWidth: r,
    sourceHeight: a,
    targetWidth: o,
    targetHeight: i,
    active: s,
    attractCursor: l,
    attractOscillatorBall: c,
    residentWaveExcitationEnabled: d,
    residentBallCouplingEnabled: p,
    particleSoundsMuted: f
  } = e;
  return ide({
    topologyRefs: t,
    topologyDragRef: n,
    sourceWidth: r,
    sourceHeight: a,
    targetWidth: o,
    targetHeight: i,
    active: s,
    interactive: s,
    attractCursor: l,
    attractOscillatorBall: c,
    residentWaveExcitationEnabled: d,
    residentBallCouplingEnabled: p,
    particleSoundsMuted: f
  });
}
function dde(e) {
  return {
    topologyRefs: e.topologyRefs,
    topologyDragRef: e.topologyDragRef,
    sourceWidth: e.sourceWidth,
    sourceHeight: e.sourceHeight,
    targetWidth: e.targetWidth,
    targetHeight: e.targetHeight,
    active: e.installationSharedFieldActive,
    attractCursor: e.installAttractCursor,
    attractOscillatorBall: e.installAttractOscillatorBall,
    residentWaveExcitationEnabled:
      e.installResidentsEnabled && e.installResidentWaveExcitationEnabled,
    residentBallCouplingEnabled: e.installResidentsEnabled && e.installResidentBallCouplingEnabled,
    particleSoundsMuted: e.particleSoundsMuted
  };
}
function mde(e) {
  return { ...e, topologyWidth: mu, topologyHeight: tc };
}
function pde(e) {
  return { ...e, sourceWidth: mu, sourceHeight: tc, targetWidth: vr, targetHeight: ir };
}
function hde(e) {
  return {
    ...e.refs,
    ...e.selection,
    ...e.system,
    ...e.residentRuntime,
    ...e.installationField,
    ...e.residentConfigActions
  };
}
function fde(e) {
  return { ...e.refs, ...e.installState, ...e.particleState };
}
/** @type {import('../ts/live/playfield').InstallationFieldConfig} */
const VA = {
    residentsEnabled: !0,
    residentVolume: fte,
    residentSystem: "ji",
    residentMode: "chromatic",
    nomadAttractors: { cursor: !0, oscillatorBall: !0 },
    residentWaveExcitation: { sonarWaves: !0 },
    residentBallCoupling: { oscillatorBall: !0 },
    residentSound: "glass_needle",
    residentElasticPitch: !1
  },
  gde = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e, /** @type {'cursor' | 'oscillatorBall'} */ t) => ({ ...e, nomadAttractors: { ...e.nomadAttractors, [t]: !e.nomadAttractors[t] } }),
  bde = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e) => ({ ...e, residentsEnabled: !e.residentsEnabled }),
  yde = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e, /** @type {number} */ t) => ({ ...e, residentVolume: Math.min(1, Math.max(0, t)) }),
  Sde = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e, /** @type {string} */ t) => {
    const n = Ka(t).some((r) => r.value === e.residentMode)
      ? e.residentMode
      : (Ka(t)[0]?.value ?? "chromatic");
    return { ...e, residentSystem: t, residentMode: n };
  },
  vde = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e, /** @type {string} */ t) => ({ ...e, residentMode: t }),
  Ade = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e, /** @type {'sonarWaves'} */ t) => ({
    ...e,
    residentWaveExcitation: { ...e.residentWaveExcitation, [t]: !e.residentWaveExcitation[t] }
  }),
  xde = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e, /** @type {'oscillatorBall'} */ t) => ({
    ...e,
    residentBallCoupling: { ...e.residentBallCoupling, [t]: !e.residentBallCoupling[t] }
  }),
  Mde = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e, /** @type {string} */ t) => ({ ...e, residentSound: t }),
  wde = (/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ e, /** @type {boolean} */ t) => ({ ...e, residentElasticPitch: !!t });
function Rde(/** @type {Xen.Props<'updateNParams'>} */ e) {
  return {
    toggleInstallNomadAttractor: (t) => {
      e.setInstallationFieldConfig((n) => gde(n, t));
    },
    toggleInstallResidents: () => {
      e.setInstallationFieldConfig((t) => bde(t));
    },
    setInstallResidentVolumeLevel: (t) => {
      e.setInstallationFieldConfig((n) => yde(n, t));
    },
    setInstallResidentSystemValue: (t) => {
      e.setInstallationFieldConfig((n) => {
        const r = Sde(n, t);
        return (e.retuneResidentsForConfig(r), r);
      });
    },
    setInstallResidentModeValue: (t) => {
      e.setInstallationFieldConfig((n) => {
        const r = vde(n, t);
        return (e.applyResidentModeForConfig(r), r);
      });
    },
    toggleInstallResidentWaveExcitation: (t) => {
      e.setInstallationFieldConfig((n) => Ade(n, t));
    },
    toggleInstallResidentBallCoupling: (t) => {
      e.setInstallationFieldConfig((n) => xde(n, t));
    },
    setInstallParticleSoundMode: (t) => {
      e.updateNParams({ particleMute: t === "all_off" });
    },
    setInstallResidentSoundPreset: (t) => {
      e.setInstallationFieldConfig((n) => Mde(n, t));
    },
    setInstallResidentElasticPitch: (t) => {
      e.setInstallationFieldConfig((n) => wde(n, t));
    },
    openInstallationTopologyRoom: () => {
      (e.setMyzelModeAndPower("installation"),
        e.setRoom("TOPOLOGY"),
        __xenScrollToResidentControls());
    }
  };
}
/**
 * Id of the resident at x, y; null = none, or one that has no id and cannot be removed.
 * @param {import('../ts/live/playfield').Resident[]} e
 * @param {number} t
 * @param {number} n
 */
function Cde(e, t, n) {
  for (let r = e.length - 1; r >= 0; r -= 1) {
    const a = e[r],
      o = 10 + a.energy * 28;
    if (Math.hypot(a.x - t, a.y - n) <= o) return a.residentId ?? null;
  }
  return null;
}
/**
 * @param {import('../ts/live/playfield').Resident[]} e
 * @param {number} t
 * @param {number} n
 */
function kde(e, t, n) {
  for (let r = e.length - 1; r >= 0; r -= 1) {
    const a = e[r],
      o = 10 + a.energy * 28;
    if (Math.hypot(a.x - t, a.y - n) <= o) return a.residentId ?? a.label;
  }
  return null;
}
/**
 * Pointer on the installation field: press selects and grabs, right click removes.
 * @param {{ topologyRefs: Xen.Ref<import('../ts/live/playfield').ResidentField>, topologyDragRef: Xen.Ref<import('../ts/live/playfield').ResidentDrag>, topologyWidth: number, topologyHeight: number, setSelectedResidentId: import('../ts/runtime/react').SetState<string | null>, setSystemState: (text: string) => void }} e
 */
function Pde(e) {
  return {
    handleTopologyCanvasMouseDown: (/** @type {Xen.MouseInput} */ t) => {
      if (t.button !== 0) return;
      const { x: n, y: r } = j4(t, e.topologyWidth, e.topologyHeight),
        a = kde(e.topologyRefs.current.nodes, n, r);
      (e.setSelectedResidentId(a),
        sde(t, e.topologyRefs, e.topologyDragRef, e.topologyWidth, e.topologyHeight));
    },
    handleTopologyCanvasContextMenu: (/** @type {Xen.MouseInput} */ t) => {
      t.preventDefault();
      const { x: n, y: r } = j4(t, e.topologyWidth, e.topologyHeight),
        a = Cde(e.topologyRefs.current.nodes, n, r);
      a &&
        (e.topologyRefs.current.nodes.length <= 1 ||
          ((e.topologyRefs.current.nodes = e.topologyRefs.current.nodes.filter(
            (o) => o.residentId !== a
          )),
          e.setSelectedResidentId((o) =>
            o === a ? (e.topologyRefs.current.nodes[0]?.residentId ?? null) : o
          ),
          e.setSystemState("Resident removed")));
    },
    handleTopologyCanvasMouseMove: (/** @type {Xen.MouseInput} */ t) => {
      lde(t, e.topologyRefs, e.topologyDragRef, e.topologyWidth, e.topologyHeight);
    },
    handleTopologyCanvasMouseUp: () => {
      cde(e.topologyDragRef);
    }
  };
}
const PT = "xensonar.resident.constellations.v1",
  gH = 12,
  Ide = (/** @type {import('../ts/live/playfield').Resident[]} */ e) =>
    e.map((t) => ({
      x: t.x,
      y: t.y,
      freq: t.freq,
      energy: 0,
      label: t.label,
      ratio: t.ratio,
      tuningCents: t.tuningCents ?? 0,
      residentId: t.residentId,
      residentSystem: t.residentSystem,
      residentMode: t.residentMode,
      residentStepIndex: t.residentStepIndex,
      residentMuted: !!t.residentMuted,
      isCustomResident: !!t.isCustomResident,
      customResidentSound: t.customResidentSound,
      customResidentElasticPitch: !!t.customResidentElasticPitch,
      ...nodalPersistedNodeFields(t)
    }));
function Zm(/** @type {unknown} */ e, t = 0) {
  const n = Number(e);
  return Number.isFinite(n) ? n : t;
}
function jl(/** @type {unknown} */ e) {
  return typeof e == "string" && e.trim() ? e : void 0;
}
/**
 * Constellation from storage or a file; null = not usable.
 * @param {any} e
 * @returns {import('../ts/live/playfield').ResidentConstellation | null}
 */
function Ede(e) {
  if (!vt(e)) return null;
  const t =
      jl(e.id) ??
      `resident-constellation-import-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    n = jl(e.name) ?? "Imported constellation",
    r = vt(e.config) ? e.config : {},
    a = Array.isArray(e.nodes)
      ? e.nodes
          .filter(vt)
          .map((o) => ({
            x: Zm(o.x, 0.5),
            y: Zm(o.y, 0.5),
            freq: Zm(o.freq, 220),
            energy: 0,
            label: jl(o.label) ?? "Resident",
            ratio: Zm(o.ratio, 1),
            tuningCents: Zm(o.tuningCents, 0),
            residentId: jl(o.residentId),
            residentSystem: jl(o.residentSystem),
            residentMode: jl(o.residentMode),
            residentStepIndex: Number.isFinite(Number(o.residentStepIndex))
              ? Math.trunc(Number(o.residentStepIndex))
              : void 0,
            residentMuted: o.residentMuted === !0,
            isCustomResident: o.isCustomResident === !0,
            customResidentSound: jl(o.customResidentSound),
            customResidentElasticPitch: o.customResidentElasticPitch === !0,
            ...nodalPersistedNodeFields(o)
          }))
      : [];
  return {
    ...nodalPersistedInstrument(e),
    id: t,
    name: n,
    createdAt: Zm(e.createdAt, Date.now()),
    config: {
      residentsEnabled: r.residentsEnabled === !0,
      residentSystem: jl(r.residentSystem) ?? "ji",
      residentMode: jl(r.residentMode) ?? "chromatic",
      residentSound: jl(r.residentSound) ?? "glass_needle",
      residentVolume: Zm(r.residentVolume, 0.5),
      residentElasticPitch: r.residentElasticPitch === !0
    },
    nodes: a
  };
}
/**
 * @param {unknown} e
 * @returns {import('../ts/live/playfield').ResidentConstellation[]}
 */
function Nw(e) {
  if (!Array.isArray(e)) return [];
  const /** @type {import('../ts/live/playfield').ResidentConstellation[]} */ t = [],
    n = new Set();
  for (const r of e) {
    const a = Ede(r);
    if (!(!a || n.has(a.id)) && (n.add(a.id), t.push(a), t.length >= gH)) break;
  }
  return t;
}
/**
 * Two constellations with the same text here are the same, whatever their id.
 * @param {import('../ts/live/playfield').ResidentConstellation} e
 */
function W4(e) {
  return JSON.stringify({
    name: e.name.trim().toLocaleLowerCase(),
    config: e.config,
    nodes: e.nodes.map((t) => ({
      x: Number(t.x).toFixed(3),
      y: Number(t.y).toFixed(3),
      freq: Number(t.freq).toFixed(3),
      label: t.label,
      ratio: Number(t.ratio).toFixed(5),
      tuningCents: Number(t.tuningCents ?? 0).toFixed(3),
      residentSystem: t.residentSystem,
      residentMode: t.residentMode,
      residentStepIndex: t.residentStepIndex,
      residentMuted: !!t.residentMuted,
      isCustomResident: !!t.isCustomResident,
      customResidentSound: t.customResidentSound,
      customResidentElasticPitch: !!t.customResidentElasticPitch,
      ...nodalPersistedNodeFields(t)
    }))
  });
}
/**
 * @param {{ name: string, nodes: import('../ts/live/playfield').Resident[], config: import('../ts/live/playfield').InstallationFieldConfig }} e
 * @returns {import('../ts/live/playfield').ResidentConstellation}
 */
function Fde(e) {
  const { name: t, nodes: n, config: r } = e;
  return {
    id: `resident-constellation-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name:
      t.trim() ||
      `Constellation ${new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`,
    createdAt: Date.now(),
    config: {
      residentsEnabled: r.residentsEnabled,
      residentSystem: r.residentSystem,
      residentMode: r.residentMode,
      residentSound: r.residentSound,
      residentVolume: r.residentVolume,
      residentElasticPitch: !!r.residentElasticPitch
    },
    nodes: Ide(n)
  };
}
/**
 * @param {import('../ts/live/playfield').ResidentConstellation} e
 * @returns {import('../ts/live/playfield').Resident[]}
 */
function Tde(e) {
  return e.nodes.map((t) => ({
    x: t.x,
    y: t.y,
    freq: t.freq,
    energy: 0,
    label: t.label,
    ratio: t.ratio,
    tuningCents: t.tuningCents ?? 0,
    residentId: t.residentId,
    residentSystem: t.residentSystem,
    residentMode: t.residentMode,
    residentStepIndex: t.residentStepIndex,
    residentMuted: !!t.residentMuted,
    isCustomResident: !!t.isCustomResident,
    customResidentSound: t.customResidentSound,
    customResidentElasticPitch: !!t.customResidentElasticPitch,
    ...nodalPersistedNodeFields(t)
  }));
}
function Ow() {
  if (typeof window > "u" || typeof localStorage > "u") return [];
  try {
    const e = localStorage.getItem(PT);
    return e ? Nw(JSON.parse(e)) : [];
  } catch {
    return [];
  }
}
function bH(/** @type {unknown} */ e) {
  if (!(typeof window > "u" || typeof localStorage > "u"))
    try {
      localStorage.setItem(PT, JSON.stringify(Nw(e)));
    } catch {}
}
function yH() {
  return { schemaVersion: 1, entries: Ow() };
}
function SH(/** @type {any} */ e) {
  return vt(e) ? { schemaVersion: 1, entries: Nw(e.entries) } : null;
}
/**
 * Constellations from a backup. `merge` keeps what is there and skips equal ones.
 * @param {{ payload: unknown, mode: 'merge' | 'replace' | string }} e
 * @returns {import('../ts/live/playfield').ConstellationImport}
 */
function Lde(e) {
  const t = SH(e.payload),
    n = { present: !!t, importedCount: 0, skippedCount: 0, replacedCount: 0 };
  if (!t) return n;
  const r = Nw(t.entries),
    a = e.mode === "replace" ? [] : Ow(),
    o = new Map(a.map((l) => [l.id, l])),
    i = new Set(a.map(W4)),
    s = [...a];
  for (const l of r) {
    const c = s.findIndex((p) => p.id === l.id),
      d = W4(l);
    if (e.mode === "merge" && (c >= 0 || i.has(d))) {
      n.skippedCount += 1;
      continue;
    }
    c >= 0
      ? ((s[c] = l), o.set(l.id, l), i.add(d), (n.replacedCount += 1))
      : o.has(l.id) || (s.unshift(l), o.set(l.id, l), i.add(d), (n.importedCount += 1));
  }
  return (bH(s.slice(0, gH)), n);
}
/**
 * Residents one by one, and whole constellations.
 * @param {{ topologyRefs: Xen.Ref<import('../ts/live/playfield').ResidentField>, installationFieldConfigRef: Xen.Ref<import('../ts/live/playfield').InstallationFieldConfig>, savedResidentConstellations: import('../ts/live/playfield').ResidentConstellation[], setSavedResidentConstellations: import('../ts/runtime/react').SetState<import('../ts/live/playfield').ResidentConstellation[]>, setInstallationFieldConfig: import('../ts/runtime/react').SetState<import('../ts/live/playfield').InstallationFieldConfig>, setSelectedResidentId: import('../ts/runtime/react').SetState<string | null>, setSystemState: (text: string) => void, residentConstellationName: string, setResidentConstellationName: (name: string) => void, residentBaseHz: number, residentAddFrequencyHz: number, topologyWidth: number, topologyHeight: number, customResidentSoundPreset: string, customResidentElasticPitch: boolean }} e
 */
function Bde(e) {
  return {
    addInstallationResident: () => {
      const t = /** @type {any} */ (voe({
        nodes: e.topologyRefs.current.nodes,
        baseFreq: e.residentBaseHz,
        width: e.topologyWidth,
        height: e.topologyHeight,
        system: e.installationFieldConfigRef.current.residentSystem,
        mode: e.installationFieldConfigRef.current.residentMode,
        frequencyHz: e.residentAddFrequencyHz
      }));
      ((t.customResidentSound = e.customResidentSoundPreset),
        (t.customResidentElasticPitch = !!e.customResidentElasticPitch),
        e.setSelectedResidentId(t.residentId ?? null),
        e.setSystemState(`Resident added: ${t.freq.toFixed(1)} Hz`));
    },
    saveCurrentResidentConstellation: () => {
      const t = Fde({
        name: e.residentConstellationName,
        nodes: e.topologyRefs.current.nodes,
        config: e.installationFieldConfigRef.current
      });
      __XenNodalInstallation.checkpoint(e.topologyRefs, t);
      e.setSavedResidentConstellations((n) => [t, ...n.filter((r) => r.id !== t.id)].slice(0, 12));
    },
    loadResidentConstellation: (/** @type {string} */ t) => {
      const n = e.savedResidentConstellations.find((r) => r.id === t);
      n &&
        ((e.topologyRefs.current.nodes = Tde(n)),
        __XenNodalInstallation.restore(e.topologyRefs, /** @type {any} */ (n)),
        kS(
          e.topologyRefs.current.nodes,
          e.residentBaseHz,
          n.config.residentSystem,
          n.config.residentMode
        ),
        e.setInstallationFieldConfig((r) => ({
          ...r,
          residentsEnabled: n.config.residentsEnabled,
          residentSystem: n.config.residentSystem,
          residentMode: n.config.residentMode,
          residentSound: n.config.residentSound,
          residentVolume: n.config.residentVolume,
          residentElasticPitch: !!n.config.residentElasticPitch
        })),
        e.setSelectedResidentId(e.topologyRefs.current.nodes[0]?.residentId ?? null),
        e.setResidentConstellationName(n.name),
        e.setSystemState(`Resident constellation loaded: ${n.name}`));
    },
    deleteResidentConstellation: (/** @type {string} */ t) => {
      e.setSavedResidentConstellations((n) => n.filter((r) => r.id !== t));
    }
  };
}
function Dde(e) {
  return {
    ...Pde(e.canvasHandlers),
    ...Bde(e.residentActions),
    ...Rde(e.installationFieldActions)
  };
}
function Nde(/** @type {Xen.Props<'updateNParams'>} */ e) {
  return Dde({
    canvasHandlers: {
      topologyRefs: e.topologyRefs,
      topologyDragRef: e.topologyDragRef,
      topologyWidth: e.topologyWidth,
      topologyHeight: e.topologyHeight,
      setSelectedResidentId: e.setSelectedResidentId,
      setSystemState: e.setSystemState
    },
    residentActions: {
      topologyRefs: e.topologyRefs,
      residentBaseHz: e.residentBaseHz,
      topologyWidth: e.topologyWidth,
      topologyHeight: e.topologyHeight,
      installationFieldConfigRef: e.installationFieldConfigRef,
      residentAddFrequencyHz: e.residentAddFrequencyHz,
      customResidentSoundPreset: e.customResidentSoundPreset,
      customResidentElasticPitch: e.customResidentElasticPitch,
      residentConstellationName: e.residentConstellationName,
      savedResidentConstellations: e.savedResidentConstellations,
      setSavedResidentConstellations: e.setSavedResidentConstellations,
      setInstallationFieldConfig: e.setInstallationFieldConfig,
      setSelectedResidentId: e.setSelectedResidentId,
      setResidentConstellationName: e.setResidentConstellationName,
      setSystemState: e.setSystemState
    },
    installationFieldActions: {
      setInstallationFieldConfig: e.setInstallationFieldConfig,
      retuneResidentsForConfig: e.retuneResidentsForConfig,
      applyResidentModeForConfig: e.applyResidentModeForConfig,
      updateNParams: e.updateNParams,
      setMyzelModeAndPower: e.setMyzelModeAndPower,
      setRoom: e.setRoom
    }
  });
}
function Ode(e) {
  return { topologyNodes: e.topologyNodes, residentBaseHz: e.residentBaseHz };
}
function _de(/** @type {Xen.Props<'updateNParams'>} */ e) {
  return {
    topologyRefs: e.topologyRefs,
    topologyDragRef: e.topologyDragRef,
    setSelectedResidentId: e.setSelectedResidentId,
    setSystemState: e.setSystemState,
    residentBaseHz: e.residentBaseHz,
    installationFieldConfigRef: e.installationFieldConfigRef,
    residentAddFrequencyHz: e.residentAddFrequencyHz,
    customResidentSoundPreset: e.customResidentSoundPreset,
    customResidentElasticPitch: e.customResidentElasticPitch,
    residentConstellationName: e.residentConstellationName,
    savedResidentConstellations: e.savedResidentConstellations,
    setSavedResidentConstellations: e.setSavedResidentConstellations,
    setInstallationFieldConfig: e.setInstallationFieldConfig,
    setResidentConstellationName: e.setResidentConstellationName,
    retuneResidentsForConfig: e.retuneResidentsForConfig,
    applyResidentModeForConfig: e.applyResidentModeForConfig,
    updateNParams: e.updateNParams,
    setMyzelModeAndPower: e.setMyzelModeAndPower,
    setRoom: e.setRoom
  };
}
function zde(e) {
  return {
    topologyRefs: e.topologyRefs,
    topologyDragRef: e.topologyDragRef,
    installationSharedFieldActive: e.installationSharedFieldActive,
    installAttractCursor: e.installAttractCursor,
    installAttractOscillatorBall: e.installAttractOscillatorBall,
    installResidentsEnabled: e.installResidentsEnabled,
    installResidentWaveExcitationEnabled: e.installResidentWaveExcitationEnabled,
    installResidentBallCouplingEnabled: e.installResidentBallCouplingEnabled,
    particleSoundsMuted: e.particleSoundsMuted
  };
}
function jde(/** @type {{ topologyNodes: import('../ts/live/playfield').Resident[], residentBaseHz: number }} */ e) {
  return {
    retuneResidentsForConfig(/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ t) {
      const n = aI(t.residentSystem, t.residentMode);
      boe(e.topologyNodes, e.residentBaseHz, t.residentSystem, n);
    },
    applyResidentModeForConfig(/** @type {import('../ts/live/playfield').InstallationFieldConfig} */ t) {
      const n = aI(t.residentSystem, t.residentMode);
      kS(e.topologyNodes, e.residentBaseHz, t.residentSystem, n);
    }
  };
}
function Gde(e) {
  return jde(Ode(e));
}
function Hde(e) {
  return Gde(e);
}
function Vde(e) {
  return Nde(mde(_de(e)));
}
function Wde(e) {
  return Vde(hde(e));
}
function qde(e) {
  return ude(dde(pde(zde(e))));
}
function Qde(e) {
  return qde(fde(e));
}
function Ude(e) {
  const t = Hde(e.residentConfig),
    n = Wde({ ...e.roomSupport, residentConfigActions: t }),
    r = Qde(e.installationSharedField);
  return { ...t, ...n, installationSharedFieldController: r };
}
function Kde(e) {
  return {
    ...e.header,
    particleSystemLabel: e.status.particleSystemLabel,
    particleDisplayModeLabel: e.status.particleDisplayModeLabel,
    cursorHudHzLabel:
      e.status.cursorHudHz !== null ? e.status.formatHzCompact(e.status.cursorHudHz) : "-",
    gridTuningLabel: e.status.gridTuningLabel,
    gridModeLabel: e.status.gridModeLabel,
    gridBaseHzLabel: e.status.formatHzCompact(e.status.gridBaseHz, 1),
    keyboardWindowRangeLabel: `${e.status.keyboardWindowStart + 1}-${e.status.keyboardWindowEnd + 1}`,
    keyboardWindowFirstHzLabel:
      e.status.keyboardWindowFirstHz !== null
        ? e.status.formatHzCompact(e.status.keyboardWindowFirstHz)
        : "-",
    keyboardWindowLastHzLabel:
      e.status.keyboardWindowLastHz !== null
        ? e.status.formatHzCompact(e.status.keyboardWindowLastHz)
        : "-",
    hotkeyModeLabel: e.status.hotkeyModeLabel,
    materialLoopNameLabel: e.status.materialLoopName?.trim() || "no Material Track",
    rootFollowLoopNameLabel: e.status.rootFollowLoopName?.trim() || "no Root Follow",
    drumPatternNameLabel: e.status.drumPatternName?.trim() || "no Drum Pattern",
    bassPatternNameLabel: e.status.bassPatternName?.trim() || "no Bass Pattern",
    onOpenMaterialLoopManager: e.status.onOpenMaterialLoopManager,
    onOpenRootFollowLoopManager: e.status.onOpenRootFollowLoopManager,
    onOpenDrumPatternManager: e.status.onOpenDrumPatternManager,
    onOpenBassPatternManager: e.status.onOpenBassPatternManager,
    onOpenGridTuningRack: e.status.onOpenGridTuningRack,
    materialLoopActive: e.status.materialLoopActive,
    rootFollowLoopActive: e.status.rootFollowLoopActive,
    materialLoopHotkeysActive: e.status.materialLoopHotkeysActive,
    rootFollowLoopHotkeysActive: e.status.rootFollowLoopHotkeysActive,
    octaveActive: e.status.octaveActive,
    sustainActive: e.status.sustainActive,
    swellActive: e.status.swellActive,
    dampActive: e.status.dampActive,
    expressionMode: e.status.expressionMode,
    echoActive: e.status.echoActive,
    drumActive: e.status.drumActive,
    bassActive: e.status.bassActive,
    gridActive: e.status.gridActive,
    onToggleEcho: e.status.onToggleEcho,
    driveActive: e.status.driveActive,
    ...e.sideRails
  };
}
function $de({ display: e, header: t, status: n, sideRails: r, grooveStatus: a }) {
  const o = P.useMemo(() => Zue(e), [e]),
    i = P.useMemo(
      () =>
        JG({
          entries: nM({ drumPatterns: sw, exportedDrumConfigs: a.exportedDrumConfigs }),
          drumConfigMode: a.drumConfigMode,
          drumPattern: a.drumPattern,
          drumConfigId: a.drumConfigId
        }),
      [a.exportedDrumConfigs, a.drumConfigMode, a.drumPattern, a.drumConfigId]
    ),
    s = P.useMemo(() => fF.find((d) => d.value === a.bassPattern) ?? null, [a.bassPattern]),
    l = P.useMemo(
      () => (a.bassPatternMode === "clip" ? eH(a.bassClipId) : null),
      [a.bassPatternMode, a.bassClipId]
    ),
    c = P.useMemo(
      () =>
        Kde({
          header: t,
          status: {
            ...n,
            particleSystemLabel: o.particleSystemLabel,
            particleDisplayModeLabel: o.particleDisplayModeLabel,
            gridTuningLabel: o.gridTuningLabel,
            gridModeLabel: o.gridModeLabel,
            gridBaseHz: e.keyboardWindow.gridBase,
            keyboardWindowStart: o.keyboardWindowStart,
            keyboardWindowEnd: o.keyboardWindowEnd,
            keyboardWindowFirstHz: o.keyboardWindowFirstHz,
            keyboardWindowLastHz: o.keyboardWindowLastHz,
            drumPatternName: i?.name ?? null,
            bassPatternName: l?.name ?? s?.label ?? null
          },
          sideRails: r
        }),
      [t, n, r, o, e.keyboardWindow.gridBase, i, l, s]
    );
  return { ...o, appResonanceChromeRuntimeArgs: c };
}
/** What waits for the Forge while its room is not open yet: a recording, where it comes from, and where to scroll. */
function Xde() {
  const [e, t] = P.useState(/** @type {File | null} */ (null)),
    [n, r] = P.useState(/** @type {any} */ (null)),
    [a, o] = P.useState(/** @type {any} */ (null)),
    i = P.useRef(0),
    s = P.useRef(/** @type {number[]} */ ([]));
  return {
    spectralForgeExternalAudioFile: e,
    setSpectralForgeExternalAudioFile: t,
    spectralForgeExternalAudioOrigin: n,
    setSpectralForgeExternalAudioOrigin: r,
    spectralForgeEntryScrollIntent: a,
    setSpectralForgeEntryScrollIntent: o,
    spectralForgeCutUploadSequenceRef: i,
    spectralForgeCutUploadRafIdsRef: s
  };
}
