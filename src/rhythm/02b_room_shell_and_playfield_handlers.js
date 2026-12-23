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
function aue(e) {
  return {
    appHeaderProps: e.appHeaderProps,
    mainContentProps: {
      room: e.room,
      setRoom: e.setRoom,
      mainRoomProps: e.mainRoomProps,
      topologyPanelProps: e.topologyPanelProps,
      xenpolarRoomProps: e.xenpolarRoomProps,
      irrlichtArenaPanelProps: e.irrlichtArenaPanelProps,
      resonanceStatusStripProps: e.resonanceStatusStripProps,
      recordingMarkerSideRailsProps: e.recordingMarkerSideRailsProps,
      resonanceStagePanelProps: e.resonanceStagePanelProps,
      resonanceControlCorePanelProps: e.resonanceControlCorePanelProps,
      resonanceSoundPalettePanelProps: e.resonanceSoundPalettePanelProps,
      resonanceParallelEffectsPanelProps: e.resonanceParallelEffectsPanelProps,
      resonanceGrooveBassPanelProps: e.resonanceGrooveBassPanelProps,
      recordingTakePanelProps: e.recordingTakePanelProps,
      resonanceBurstDiagnosticsPanelProps: e.resonanceBurstDiagnosticsPanelProps,
      performanceCrisisPanelProps: e.performanceCrisisPanelProps,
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
function CT(e) {
  typeof window > "u" ||
    (window.localStorage.setItem(wT, e),
    window.sessionStorage.setItem(RT, e),
    (e === "canonical" || e === "experimental") &&
      (window.localStorage.setItem(aM, e), window.sessionStorage.setItem(aM, e)));
}
function lH(e) {
  typeof window > "u" || window.localStorage.setItem(oH, e);
}
function cH(e) {
  const t = sH(),
    n = iue();
  (CT(n ?? "legacy"), t === "microto" && lH("host"), e("L3LAB"));
}
function sue(e) {
  return e === "L3LAB" && iH() === "external" && sH() === "microto";
}
function Jy(e) {
  (e.setFamilyRequestedActive?.(null), e.setRoom("RESONANCE"));
}
function lue(e, t) {
  return e === "XENPOLAR" || e === "GAME" || e === "MAIN" || t;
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
const __xenLiveRectCache = (() => {
  const map = new WeakMap();
  let epoch = 1;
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
  return function (el) {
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
      rec = { rect, epoch, at: now, ro: null };
      try {
        if (el instanceof Element && typeof ResizeObserver === "function") {
          const ro = new ResizeObserver(() => {
            rec.rect = null;
          });
          ro.observe(el);
          rec.ro = ro;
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
function __xenGetCachedRect(el) {
  return __xenLiveRectCache(el);
}
function j4(e, t, n) {
  const r = __xenGetCachedRect(e.currentTarget),
    a = t / r.width,
    o = n / r.height;
  return { x: (e.clientX - r.left) * a, y: (e.clientY - r.top) * o };
}
function __xenMainRootFromGridLine(line) {
  const frequency = Number(line?.freq);
  return Number.isFinite(frequency) && frequency >= 10 && frequency <= 10000 ? frequency * 2 : null;
}
/* ROOM5-02: thresholds of the Main Room grid handles (the blue triangles at the left edge) in ONE place, shared with Room V.
   Triangle zone = the first 30 px of a line, reach = 12 px around a line, drag = 1 offset unit per 25 px (up raises). */
/* GRID-DRAG-SEL: the step whose triangle is being dragged (Live Room and Room V); while it is set, the selection highlight belongs to that triangle, not to the one nearest to the pointer */
const __XenGridHandles = Object.freeze({
  zone: 30,
  reach: 12,
  perPixel: 25,
  drag: { step: null },
  hit(rows, yOf, x, y) {
    if (x < 0 || x >= 30) return null;
    let best = null,
      bd = 12;
    for (const row of rows) {
      if (row.stepIndex === undefined) continue;
      const d = Math.abs(yOf(row.freq) - y);
      if (d < bd) {
        bd = d;
        best = row;
      }
    }
    return best;
  },
  near(rows, yOf, x, y) {
    return (
      x >= 0 &&
      x < 30 &&
      rows.some((row) => row.stepIndex !== undefined && Math.abs(yOf(row.freq) - y) < 12)
    );
  },
  dragOffset(baseOffset, startY, y) {
    return baseOffset + -(y - startY) / 25;
  }
});
function __xenMainRootHit(e, event) {
  const { x, y } = j4(event, e.gameWidth, e.gameHeight);
  return __XenGridHandles.hit(e.getVisibleGridLines(), e.yFromFreq, x, y);
}
/* RFL-SOFT: leaving the playfield only closes the Root-Follow gate after a grace time; coming back inside before it ends cancels it (no stop, no restart of the loop). The grace is a function so that probe builds can override it. */
let __xenRflLeaveTimer = 0;
function __xenRflPlayfieldLeave(set) {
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
function __xenRflPlayfieldEnter(set) {
  if (__xenRflLeaveTimer) {
    clearTimeout(__xenRflLeaveTimer);
    __xenRflLeaveTimer = 0;
  }
  set(!0);
}
function due(e) {
  const pointer = __resonancePointerMotionFor(e);
  const syncBall = (target, lx, ly) => {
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
    onCanvasContextMenu: (t) => {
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
    onCanvasMouseMove: (t) => {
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
      e.updateFocusCursor(n, r, "mouse");
      if (e.activeGridDragStepRef.current !== null && e.activeGridDragStartYRef.current !== null) {
        e.activeGridDragMovedRef.current = !0;
        e.setManualGridStepOffset(
          e.activeGridDragStepRef.current,
          __XenGridHandles.dragOffset(
            e.activeGridDragBaseOffsetRef.current,
            e.activeGridDragStartYRef.current,
            r
          )
        );
      }
      syncBall(t.currentTarget, n, r);
      pointer.move(n, r);
    },
    onCanvasMouseDown: (t) => {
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
        document.activeElement?.blur();
        return;
      }
      e.updateFocusCursor(n, r, "mouse");
      pointer.cancel();
      e.nexusRefs.current.cursorX = n;
      const cursorAtClick = { x: n, y: e.commitResonanceCursorY(r, { primeSource: "resonance" }) };
      if (n < 30) {
        const a = __XenGridHandles.hit(e.getVisibleGridLines(), e.yFromFreq, n, r);
        if (a) {
          /* ROOM5-09: the same nearest-handle rule as the hover highlight and the right click */ ((e.activeGridDragStepRef.current =
            a.stepIndex),
            (__XenGridHandles.drag.step = a.stepIndex),
            (e.activeGridDragStartYRef.current = r),
            (e.activeGridDragBaseOffsetRef.current =
              e.nexusParamsRef.current.manualGridStepOffsets[a.stepIndex] ?? 0),
            (e.activeGridDragMovedRef.current = !1),
            window.addEventListener(
              "mouseup",
              () => {
                e.activeGridDragStepRef.current = null;
                __XenGridHandles.drag.step = null;
                e.activeGridDragStartYRef.current = null;
              },
              { once: !0 }
            ));
          document.activeElement?.blur();
          return;
        }
      }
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
      document.activeElement?.blur();
    },
    onCanvasMouseUp: () => {
      if (__XenAvalanche.dragging()) {
        __XenAvalanche.end();
        return;
      }
      if (__XenBassGridPointer.finish()) return;
      e.activeGridDragStepRef.current !== null &&
        (e.activeGridDragMovedRef.current ||
          e.toggleManualGridStepMute(e.activeGridDragStepRef.current),
        (e.activeGridDragStepRef.current = null),
        (__XenGridHandles.drag.step = null),
        (e.activeGridDragStartYRef.current = null));
    },
    onCanvasMouseLeave: (t) => {
      t.currentTarget.style.cursor = "";
      if (__XenAvalanche.dragging()) {
        pointer.cancel();
        return;
      }
      pointer.flush();
      (__xenRflPlayfieldLeave(e.setPlayfieldCursorInside),
        (e.activeGridDragStepRef.current = null),
        (__XenGridHandles.drag.step = null),
        (e.activeGridDragStartYRef.current = null));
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
    recordingTakePanelProps: e.recordingTake,
    resonanceBurstDiagnosticsPanelProps: e.burstDiagnostics
  };
}
function pue(e) {
  const t = uue(e.chrome),
    n = mue(e.resonancePanels);
  return { ...t, ...n };
}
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
function gue(e, t, n) {
  if (e === "arena") {
    (n("launcher"), t("GAME"));
    return;
  }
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
    onOpenMaterialschmiede: () => cH(e.setRoom),
    resonanzwandererStatus: e.resonanzwandererStatus,
    resonanzwandererBusy: e.resonanzwandererBusy,
    resonanzwandererCanExport: e.resonanzwandererCanExport,
    onResonanzwandererExportToXensonar: () => {
      e.onResonanzwandererExportToXensonar();
    },
    onResonanzwandererExportToSpectralForge: () => {
      e.onResonanzwandererExportToSpectralForge();
    },
    onResonanzwandererExportToSyntheticForge: () => {
      e.onResonanzwandererExportToSyntheticForge();
    }
  };
}
function yue(e) {
  return {
    gameActive: e.gameActive,
    gameHud: e.gameHud,
    gameCanvasRef: e.gameCanvasRef,
    arenaSeedStatus: e.arenaSeedStatus,
    onBackToLauncher: () => {
      (e.setXenpolarView("launcher"), e.setRoom("XENPOLAR"));
    },
    onArenaSeedExport: e.handleArenaSeedExport,
    onStartRun: e.startGameRun,
    gameWidth: e.gameWidth,
    gameHeight: e.gameHeight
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
    irrlichtArenaPanelProps: yue(e.irrlichtArenaPanel),
    auxiliaryRoomProps: hue(e.auxiliaryRooms)
  };
}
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
const ay = { coupling: 0.72, material: 0.58, air: 0.34, roughness: 0.42, resonance: 0.64 },
  zr = (e, t, n) => Math.min(n, Math.max(t, e)),
  xue = (e, t, n) => e + (t - e) * n,
  uH = (e, t, n) => {
    const r = zr(e * 0.54 + n * 0.26 + t * 0.2, 0, 1);
    return r < 0.22
      ? "Membran"
      : r < 0.42
        ? "Holz"
        : r < 0.62
          ? "Tube"
          : r < 0.8
            ? "Metal"
            : "Glass";
  },
  dH = (e, t, n) => {
    const r = zr(e.constellationTension ?? e.tensionField ?? 0, 0, 1),
      a = zr(e.constellationFlux ?? 0, 0, 1),
      o = zr(e.constellationBrightness ?? 0.5, 0, 1),
      i = zr(n.material, 0, 1),
      s = zr(n.resonance, 0, 1),
      l = zr(e.coherence ?? 0, 0, 1),
      c = zr(t.density, 0, 1),
      d = zr(t.roughness, 0, 1),
      p = zr(t.air, 0, 1),
      f = zr(0.16 + r * 0.24 + a * 0.32 + i * 0.18 + d * 0.12, 0, 1),
      b = zr(0.08 + p * 0.5 + a * 0.18 + (1 - c) * 0.1, 0, 1),
      g = zr(xue(0.22, 0.88, 1 - s * 0.74 - o * 0.1 + c * 0.08), 0.12, 0.96),
      y = zr(0.02 + r * 0.22 + d * 0.28 + i * 0.16, 0, 0.74),
      x = zr(0.06 + f * 0.32 + d * 0.24, 0.04, 0.82),
      A = zr(0.04 + i * 0.2 + o * 0.16 + d * 0.18, 0.03, 0.76),
      M = zr(1 - (t.drift * 0.52 + (1 - l) * 0.34 + y * 0.18), 0.08, 1),
      v = zr(n.coupling * 0.54 + s * 0.22 + a * 0.14 + r * 0.1, 0, 1),
      w = zr(s * 0.58 + o * 0.18 + c * 0.14 + l * 0.1, 0, 1),
      R = {
        fundamental: zr(0.52 + c * 0.24 + l * 0.14 - p * 0.12, 0.25, 1.2),
        formant: zr(0.42 + w * 0.42 + o * 0.14, 0.18, 1.15),
        shimmer: zr(0.2 + o * 0.46 + p * 0.3 + a * 0.1, 0.1, 1.25),
        roughness: zr(0.1 + d * 0.58 + y * 0.24, 0.06, 1.2)
      };
    return {
      materialLabel: uH(i, r, o),
      exciterHardness: f,
      exciterNoise: b,
      damping: g,
      inharmonicity: y,
      air: p,
      saturationPre: x,
      saturationPost: A,
      driftCoherence: M,
      bodyMix: v,
      resonanceFocus: w,
      partialGroups: R
    };
  };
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
        resonanzwandererStatus: e.resonanzwandererStatus,
        resonanzwandererBusy: e.resonanzwandererBusy,
        resonanzwandererCanExport: e.resonanzwandererCanExport,
        onResonanzwandererExportToXensonar: e.handleResonanzwandererExportToXensonar,
        onResonanzwandererExportToSpectralForge: e.handleResonanzwandererExportToSpectralForge,
        onResonanzwandererExportToSyntheticForge: e.handleResonanzwandererExportToSyntheticForge,
        familyRequestedActive: e.familyRequestedActive,
        installationSharedFieldController: e.installationSharedFieldController,
        setFamilyRequestedActive: e.setFamilyRequestedActive
      },
      irrlichtArenaPanel: {
        gameActive: e.gameActive,
        gameHud: e.gameHud,
        gameCanvasRef: e.gameCanvasRef,
        arenaSeedStatus: e.arenaSeedStatus,
        handleArenaSeedExport: e.handleArenaSeedExport,
        startGameRun: e.startGameRun,
        setRoom: e.setRoom,
        setXenpolarView: e.setXenpolarView,
        gameWidth: vr,
        gameHeight: ir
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
    resonanzwandererStatus: e.resonanzwandererStatus,
    resonanzwandererBusy: e.resonanzwandererBusy,
    resonanzwandererCanExport: e.resonanzwandererCanExport,
    handleResonanzwandererExportToXensonar: e.handleResonanzwandererExportToXensonar,
    handleResonanzwandererExportToSpectralForge: e.handleResonanzwandererExportToSpectralForge,
    handleResonanzwandererExportToSyntheticForge: e.handleResonanzwandererExportToSyntheticForge,
    gameActive: e.gameActive,
    gameHud: e.gameHud,
    gameCanvasRef: e.gameCanvasRef,
    arenaSeedStatus: e.arenaSeedStatus,
    handleArenaSeedExport: e.handleArenaSeedExport,
    startGameRun: e.startGameRun,
    returnToXensonarHauptraum: e.returnToXensonarHauptraum,
    externalAudioUploadFile: e.externalAudioUploadFile ?? null,
    externalAudioUploadOrigin: e.externalAudioUploadOrigin ?? null,
    entryScrollIntent: e.entryScrollIntent ?? null,
    onExternalAudioUploadConsumed: e.onExternalAudioUploadConsumed,
    onEntryScrollIntentConsumed: e.onEntryScrollIntentConsumed
  };
}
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
      enterArenaWorkspace: e.enterArenaWorkspace,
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
    },
    burstDiagnostics: {
      audioTapMonitor: e.audioTapMonitor,
      audioBurstRecorder: e.audioBurstRecorder,
      audioPairTherapistStatus: e.audioPairTherapistStatus,
      rootFollowHealth: e.rootFollowHealth,
      workspacePackageActivationReport: e.workspacePackageActivationReport,
      activeStressScenarioId: e.activeStressScenarioId,
      onChangeStressScenarioId: e.onChangeStressScenarioId,
      onStartAudioBurstRecorder: e.onStartAudioBurstRecorder,
      onStopAudioBurstRecorder: e.onStopAudioBurstRecorder,
      onClearAudioBurstRecorder: e.onClearAudioBurstRecorder,
      onExportAudioBurstRecorder: e.onExportAudioBurstRecorder,
      onRunAudioPairTherapistReset: e.onRunAudioPairTherapistReset,
      onClearRootFollowBrowserState: e.onClearRootFollowBrowserState,
      onReactivateRootFollowFromPackage: e.onReactivateRootFollowFromPackage
    }
  };
}
function Eue(e) {
  return pue({ chrome: oue(e.chrome), resonancePanels: Iue(e.resonancePanels) });
}
function Fue(e) {
  return Cue(kue(Pue(e)));
}
function Tue(e) {
  return aue(e);
}
function Lue(e, t, n) {
  const r = Math.max(0, t),
    a = Math.max(0, Math.min(Math.round(e), Math.max(0, r - 1))),
    o = Math.max(a, Math.min(r - 1, a + n - 1));
  return { start: a, end: o };
}
function Bue(e, t, n) {
  return { firstHz: e[t] ?? null, lastHz: e[n] ?? null };
}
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
    { value: "up", label: "Auf" },
    { value: "down", label: "Ab" },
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
      label: "Schillernd",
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
function Kue(e) {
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
const nde = (e) => Math.min(1, Math.max(0, e));
function rde(e, t, n) {
  const r = n.targetWidth / Math.max(1, n.sourceWidth),
    a = n.targetHeight / Math.max(1, n.sourceHeight),
    o = e.map((s) => ({
      id: s.residentId ?? s.label,
      label: s.label,
      kind: "ji-node",
      position: { x: s.x * r, y: s.y * a },
      energy: nde(s.energy ?? 0),
      ratio: s.ratio,
      muted: !!s.residentMuted
    })),
    i = {
      id: "oscillator-ball",
      kind: "oscillator-ball",
      position: { x: t.x * r, y: t.y * a },
      velocity: { x: t.vx * r, y: t.vy * a }
    };
  return (o.push(i), { width: n.targetWidth, height: n.targetHeight, entities: o });
}
const H4 = (e, t, n) => Math.min(n, Math.max(t, e));
function ade(e, t, n, r, a, o, i) {
  const s = n / i.width,
    l = r / i.height,
    c = (a - i.left) * s,
    d = (o - i.top) * l,
    p = e.current.nodes;
  let f = null;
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
function hH(e, t, n, r, a, o, i) {
  const s = t.current;
  if (s.nodeIndex === null) return;
  const l = n / i.width,
    c = r / i.height,
    d = (a - i.left) * l,
    p = (o - i.top) * c,
    f = e.current.nodes[s.nodeIndex];
  f && ((f.x = H4(d - s.offsetX, 16, n - 16)), (f.y = H4(p - s.offsetY, 16, r - 16)));
}
function fH(e) {
  e.current = { nodeIndex: null, offsetX: 0, offsetY: 0 };
}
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
    onNodeDragStart: (b, g, y, x) => {
      ode(e, t, n, r, b, g, y, x);
    },
    onNodeDragMove: (b, g, y, x) => {
      hH(e, t, n, r, g, y, x);
    },
    onNodeDragEnd: () => {
      fH(t);
    }
  };
}
function sde(e, t, n, r, a) {
  ade(t, n, r, a, e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
}
function lde(e, t, n, r, a) {
  hH(t, n, r, a, e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
}
function cde(e) {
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
  gde = (e, t) => ({ ...e, nomadAttractors: { ...e.nomadAttractors, [t]: !e.nomadAttractors[t] } }),
  bde = (e) => ({ ...e, residentsEnabled: !e.residentsEnabled }),
  yde = (e, t) => ({ ...e, residentVolume: Math.min(1, Math.max(0, t)) }),
  Sde = (e, t) => {
    const n = Ka(t).some((r) => r.value === e.residentMode)
      ? e.residentMode
      : (Ka(t)[0]?.value ?? "chromatic");
    return { ...e, residentSystem: t, residentMode: n };
  },
  vde = (e, t) => ({ ...e, residentMode: t }),
  Ade = (e, t) => ({
    ...e,
    residentWaveExcitation: { ...e.residentWaveExcitation, [t]: !e.residentWaveExcitation[t] }
  }),
  xde = (e, t) => ({
    ...e,
    residentBallCoupling: { ...e.residentBallCoupling, [t]: !e.residentBallCoupling[t] }
  }),
  Mde = (e, t) => ({ ...e, residentSound: t }),
  wde = (e, t) => ({ ...e, residentElasticPitch: !!t });
function Rde(e) {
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
function Cde(e, t, n) {
  for (let r = e.length - 1; r >= 0; r -= 1) {
    const a = e[r],
      o = 10 + a.energy * 28;
    if (Math.hypot(a.x - t, a.y - n) <= o) return a.residentId ?? null;
  }
  return null;
}
function kde(e, t, n) {
  for (let r = e.length - 1; r >= 0; r -= 1) {
    const a = e[r],
      o = 10 + a.energy * 28;
    if (Math.hypot(a.x - t, a.y - n) <= o) return a.residentId ?? a.label;
  }
  return null;
}
function Pde(e) {
  return {
    handleTopologyCanvasMouseDown: (t) => {
      if (t.button !== 0) return;
      const { x: n, y: r } = j4(t, e.topologyWidth, e.topologyHeight),
        a = kde(e.topologyRefs.current.nodes, n, r);
      (e.setSelectedResidentId(a),
        sde(t, e.topologyRefs, e.topologyDragRef, e.topologyWidth, e.topologyHeight));
    },
    handleTopologyCanvasContextMenu: (t) => {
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
    handleTopologyCanvasMouseMove: (t) => {
      lde(t, e.topologyRefs, e.topologyDragRef, e.topologyWidth, e.topologyHeight);
    },
    handleTopologyCanvasMouseUp: () => {
      cde(e.topologyDragRef);
    }
  };
}
const PT = "xensonar.resident.constellations.v1",
  gH = 12,
  Ide = (e) =>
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
function Zm(e, t = 0) {
  const n = Number(e);
  return Number.isFinite(n) ? n : t;
}
function jl(e) {
  return typeof e == "string" && e.trim() ? e : void 0;
}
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
function Nw(e) {
  if (!Array.isArray(e)) return [];
  const t = [],
    n = new Set();
  for (const r of e) {
    const a = Ede(r);
    if (!(!a || n.has(a.id)) && (n.add(a.id), t.push(a), t.length >= gH)) break;
  }
  return t;
}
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
function bH(e) {
  if (!(typeof window > "u" || typeof localStorage > "u"))
    try {
      localStorage.setItem(PT, JSON.stringify(Nw(e)));
    } catch {}
}
function yH() {
  return { schemaVersion: 1, entries: Ow() };
}
function SH(e) {
  return vt(e) ? { schemaVersion: 1, entries: Nw(e.entries) } : null;
}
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
function Bde(e) {
  return {
    addInstallationResident: () => {
      const t = voe({
        nodes: e.topologyRefs.current.nodes,
        baseFreq: e.residentBaseHz,
        width: e.topologyWidth,
        height: e.topologyHeight,
        system: e.installationFieldConfigRef.current.residentSystem,
        mode: e.installationFieldConfigRef.current.residentMode,
        frequencyHz: e.residentAddFrequencyHz
      });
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
    loadResidentConstellation: (t) => {
      const n = e.savedResidentConstellations.find((r) => r.id === t);
      n &&
        ((e.topologyRefs.current.nodes = Tde(n)),
        __XenNodalInstallation.restore(e.topologyRefs, n),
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
    deleteResidentConstellation: (t) => {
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
function Nde(e) {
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
function _de(e) {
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
function jde(e) {
  return {
    retuneResidentsForConfig(t) {
      const n = aI(t.residentSystem, t.residentMode);
      boe(e.topologyNodes, e.residentBaseHz, t.residentSystem, n);
    },
    applyResidentModeForConfig(t) {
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
function Xde() {
  const [e, t] = P.useState(null),
    [n, r] = P.useState(null),
    [a, o] = P.useState(null),
    i = P.useRef(0),
    s = P.useRef([]);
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
} /* LIVEZONE-02: setRoom asks the shell's leave guard first (e.g. a running recording
   before the live zone is switched off). Functional updates bypass the guard. */
const __XEN_ACTIVE_ROOM_KEY = "xensonar.ui.active-room.v1",
  __XEN_ROOM_SCROLL_KEY = "xensonar.ui.room-scroll.v1",
  __XEN_PERSISTABLE_ROOMS = new Set([
    "RESONANCE",
    "L3LAB",
    "MULTITRACK",
    "PSYLAB",
    "TOPOLOGY",
    "COMMONS",
    "XENPOLAR"
  ]);
if (typeof history < "u" && "scrollRestoration" in history) {
  try {
    history.scrollRestoration = "manual";
  } catch {}
}
function __xenReadSavedRoom() {
  try {
    const v = window.localStorage.getItem(__XEN_ACTIVE_ROOM_KEY);
    return v && __XEN_PERSISTABLE_ROOMS.has(v) ? v : "RESONANCE";
  } catch {
    return "RESONANCE";
  }
}
function __xenReadRoomScrollMap() {
  try {
    const raw = window.localStorage.getItem(__XEN_ROOM_SCROLL_KEY),
      obj = raw ? JSON.parse(raw) : null;
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}
function __xenSaveRoomScroll(rm, y) {
  if (!rm || !__XEN_PERSISTABLE_ROOMS.has(rm)) return;
  try {
    const map = __xenReadRoomScrollMap();
    map[rm] = Math.max(0, Math.round(Number(y) || 0));
    window.localStorage.setItem(__XEN_ROOM_SCROLL_KEY, JSON.stringify(map));
  } catch {}
}
function Yde() {
  /* ROOM-BOOT-01: the Song session (drums, tempo, sources) is restored by the Live Room. Boot there, then hop to the remembered room once it is restored: otherwise the Forge / Melodic Loop showed the default beat and edits made before visiting the Live Room were dropped. */ const bootHopRef =
    P.useRef(void 0);
  if (bootHopRef.current === void 0) {
    const saved = __xenReadSavedRoom();
    bootHopRef.current = saved !== "RESONANCE" ? saved : null;
  }
  const [e, rawSetRoom] = P.useState("RESONANCE"),
    leaveGuard = P.useRef(null),
    roomRef = P.useRef(e),
    restoringRef = P.useRef(!1),
    t = P.useCallback((next) => {
      if (typeof next !== "function" && leaveGuard.current && leaveGuard.current(next) === false)
        return;
      bootHopRef.current = null;
      if (typeof window < "u" && !restoringRef.current)
        __xenSaveRoomScroll(roomRef.current, window.scrollY || 0);
      rawSetRoom(next);
    }, []),
    [n, r] = P.useState(null),
    a = Xde(),
    o = sue(e);
  roomRef.current = e;
  P.useEffect(() => {
    const target = bootHopRef.current;
    if (!target || typeof window > "u") return;
    let raf = 0,
      dead = !1,
      frames = 0;
    const t0 = performance.now(),
      tick = () => {
        if (dead || bootHopRef.current !== target) return;
        if (typeof __XenMainRoomSessionBridge > "u" || __XenMainRoomSessionBridge.bootDone?.())
          frames++;
        if (frames >= 3 || performance.now() - t0 > 5e3) {
          bootHopRef.current = null;
          rawSetRoom(target);
          return;
        }
        raf = requestAnimationFrame(tick);
      };
    raf = requestAnimationFrame(tick);
    return () => {
      dead = !0;
      cancelAnimationFrame(raf);
    };
  }, []);
  P.useEffect(() => {
    if (typeof window > "u") return;
    try {
      if (__XEN_PERSISTABLE_ROOMS.has(e) && !bootHopRef.current)
        window.localStorage.setItem(__XEN_ACTIVE_ROOM_KEY, e);
    } catch {}
    if (a.spectralForgeEntryScrollIntent) return;
    const map = __xenReadRoomScrollMap(),
      savedY = Number(map[e]),
      targetY = Number.isFinite(savedY) && savedY > 0 ? Math.round(savedY) : 0;
    if (targetY <= 0) {
      restoringRef.current = !1;
      window.scrollTo(0, 0);
      return;
    }
    restoringRef.current = !0;
    let cancelled = !1,
      rafId = 0;
    const start = performance.now(),
      stop = () => {
        cancelled = !0;
        restoringRef.current = !1;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener("wheel", stop);
        window.removeEventListener("touchstart", stop);
        window.removeEventListener("pointerdown", stop);
        window.removeEventListener("keydown", stop);
      };
    window.addEventListener("wheel", stop, { passive: !0 });
    window.addEventListener("touchstart", stop, { passive: !0 });
    window.addEventListener("pointerdown", stop, { passive: !0 });
    window.addEventListener("keydown", stop, { passive: !0 });
    const attempt = () => {
      if (cancelled) return;
      const maxScroll = Math.max(
        0,
        (document.documentElement.scrollHeight || 0) - window.innerHeight
      );
      if (maxScroll >= targetY - 12) {
        window.scrollTo(0, targetY);
        stop();
        return;
      }
      if (performance.now() - start > 1400) {
        if (maxScroll > 0) window.scrollTo(0, Math.min(targetY, maxScroll));
        stop();
        return;
      }
      rafId = requestAnimationFrame(attempt);
    };
    rafId = requestAnimationFrame(attempt);
    return stop;
  }, [e]);
  P.useEffect(() => {
    if (typeof window > "u") return;
    let timer = 0;
    const flush = () => {
        if (restoringRef.current) return;
        __xenSaveRoomScroll(roomRef.current, window.scrollY || 0);
      },
      onScroll = () => {
        if (restoringRef.current) return;
        if (timer) return;
        timer = window.setTimeout(() => {
          timer = 0;
          flush();
        }, 160);
      };
    window.addEventListener("scroll", onScroll, { passive: !0 });
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, []);
  return {
    room: e,
    setRoom: t,
    roomLeaveGuardRef: leaveGuard,
    familyRequestedActive: n,
    setFamilyRequestedActive: r,
    spectralForgeEntryUploadState: a,
    xenpolarShortcutActive: o
  };
}
function Jde({ chrome: e, auxPanels: t, soundPaletteActions: n, corePanels: r }) {
  return { chrome: e, auxPanels: t, soundPaletteActions: n, resonancePanels: r };
}
function Zde({ presetMenus: e, waveControls: n, overtoneControls: r }) {
  return { ...e, ...n, ...r };
}
function eme({ activity: e, canvas: t, audioReadiness: n, gridCursor: r, installationGate: a }) {
  return { ...e, ...t, ...n, ...r, ...a };
}
function tme({
  resonanceFxUiState: e,
  sharedFormatters: t,
  schwarmMaterialOptions: n,
  liveMastering: r
}) {
  return {
    collectiveMemory: {
      collectiveMemoryEnabled: e.collectiveMemoryEnabled,
      setCollectiveMemoryEnabled: e.setCollectiveMemoryEnabled,
      collectiveMemoryWindow: e.collectiveMemoryWindow,
      setCollectiveMemoryWindow: e.setCollectiveMemoryWindow,
      collectiveMemoryUi: e.collectiveMemoryUi,
      updateCollectiveMemoryUi: e.updateCollectiveMemoryUi,
      collectiveMemoryMonitor: e.collectiveMemoryMonitor
    },
    sharedFormatters: t,
    psychedelicSpiral: {
      psychedelicSpiralEnabled: e.psychedelicSpiralEnabled,
      setPsychedelicSpiralEnabled: e.setPsychedelicSpiralEnabled,
      psychedelicSpiralUi: e.psychedelicSpiralUi,
      setPsychedelicSpiralUi: e.setPsychedelicSpiralUi,
      psychedelicSpiralFollow: e.psychedelicSpiralFollow,
      setPsychedelicSpiralFollow: e.setPsychedelicSpiralFollow,
      updatePsychedelicSpiralSource: e.updatePsychedelicSpiralSource,
      psychedelicSpiralMonitor: e.psychedelicSpiralMonitor
    },
    enterHoldPsyFx: {
      enterHoldPsyFxEnabled: e.enterHoldPsyFxEnabled,
      setEnterHoldPsyFxEnabled: e.setEnterHoldPsyFxEnabled,
      enterHoldPsyFxUi: e.enterHoldPsyFxUi,
      setEnterHoldPsyFxUi: e.setEnterHoldPsyFxUi
    },
    schwarm: {
      schwarmEnabled: e.schwarmEnabled,
      setSchwarmEnabled: e.setSchwarmEnabled,
      schwarmUi: e.schwarmUi,
      setSchwarmUi: e.setSchwarmUi,
      schwarmMaterialOptions: n,
      updateSchwarmSource: e.updateSchwarmSource,
      schwarmMonitor: e.schwarmMonitor
    },
    runtimeMonitors: {
      controlPerfMonitor: e.controlPerfMonitor,
      transientRuntimeMonitor: e.transientRuntimeMonitor
    },
    liveMastering: r
  };
}
function nme(e) {
  return "resonanceFxUiState" in e ? tme(e) : e;
}
function rme(e) {
  const {
    collectiveMemory: t,
    sharedFormatters: n,
    psychedelicSpiral: r,
    enterHoldPsyFx: a,
    schwarm: o,
    runtimeMonitors: i,
    liveMastering: s
  } = nme(e);
  return { ...t, ...n, ...r, ...a, ...o, ...i, ...s };
}
function ame(e) {
  return "source" in e && "session" in e && "exportActions" in e && "timeline" in e;
}
function ime(e) {
  if (!e || typeof e !== "object") return e;
  if (ame(e)) {
    const { source: t, session: n, exportActions: r, timeline: a, ...rest } = e;
    return { ...rest, ...t, ...n, ...r, ...a };
  }
  return { ...e };
}
function sme(e) {
  return "resonanceFxUiState" in e || "collectiveMemory" in e;
}
function lme(e) {
  return sme(e) ? rme(e) : e;
}
function cme(e) {
  return {
    parallelEffects: lme(e.parallelEffects),
    grooveBass: e.grooveBass,
    recordingTake: ime(e.recordingTake),
    burstDiagnostics: e.burstDiagnostics
  };
}
function ume(e) {
  const t = cme(e),
    { nParamsUI: n, updateNParams: r, ...a } = t.grooveBass;
  return { ...t.parallelEffects, ...a, ...t.recordingTake, ...t.burstDiagnostics };
}
function dme({ stage: e, resonanceControl: t, particleSystem: n, soundPalette: r }) {
  return { ...e, ...t, ...n, ...r };
}
function mme() {
  return {
    dronePresets: dg,
    waveTimbreGradientPresets: uj,
    waveVolumeGradientPresets: dj,
    waveOvertoneModes: Vue,
    waveOvertoneArpRates: que,
    waveOvertoneArpPatterns: Wue,
    droneJiOvertones: oc,
    waveOvertoneMixPresets: mH,
    waveDecayPresets: mj
  };
}
function pme(e) {
  return { setSelectedWaveOvertonePreset: (t) => e.setSelectedWaveOvertonePreset(t) };
}
function hme({ corePanelSource: e, soundPaletteActions: t, auxPanelArgs: n }) {
  const r = dme(e),
    a = mme(),
    o = pme(t);
  return { ...r, ...a, ...o, ...n };
}
function fme({ chrome: e, resonancePanels: t, auxPanels: n, soundPaletteActions: r }) {
  const a = ume(n),
    o = hme({ corePanelSource: t, soundPaletteActions: r, auxPanelArgs: a });
  return Eue({ chrome: e, resonancePanels: o });
}
function gme({
  chrome: e,
  auxPanels: t,
  soundPaletteActions: n,
  stage: r,
  soundPalette: a,
  corePanels: o
}) {
  const i = eme(r),
    s = Zde(a),
    l = Jde({
      chrome: e,
      auxPanels: t,
      soundPaletteActions: n,
      corePanels: {
        stage: i,
        resonanceControl: o.resonanceControl,
        particleSystem: o.particleSystem,
        soundPalette: s
      }
    });
  return fme(l);
}
function bme({ contracts: e, topology: t, installation: n, viewport: r }) {
  return {
    room3Topology: e.room3Topology,
    room3RuntimeEntry: e.room3RuntimeEntry,
    topologyScene: { ...t.handoffScene, ...t.runtimeScene },
    installationScene: { ...n.deviceScene, ...n.residentScene },
    viewportScene: { ...r.xenpolarScene, ...r.gameArenaScene, ...r.spectralForgeEntryScene }
  };
}
function yme(e) {
  return {
    externalAudioUploadFile: e.spectralForgeExternalAudioFile,
    externalAudioUploadOrigin: e.spectralForgeExternalAudioOrigin,
    entryScrollIntent: e.spectralForgeEntryScrollIntent,
    onExternalAudioUploadConsumed: () => {
      (e.setSpectralForgeExternalAudioFile(null), e.setSpectralForgeExternalAudioOrigin(null));
    },
    onEntryScrollIntentConsumed: (t) => {
      e.setSpectralForgeEntryScrollIntent((n) => (n?.token === t ? null : n));
    }
  };
}
function Sme({ contracts: e, topology: t, installation: n, viewport: r }) {
  return bme({
    contracts: e,
    topology: t,
    installation: n,
    viewport: {
      xenpolarScene: r.xenpolarScene,
      gameArenaScene: r.gameArenaScene,
      spectralForgeEntryScene: yme(r.spectralForgeEntryUploadState)
    }
  });
}
function vme(e) {
  return e === "root-follow"
    ? "Root-Follow-Loop"
    : e === "particle-classic"
      ? "Particle Mute Pattern"
      : e === "keyboard-extension"
        ? "Keyboard Extension"
        : "Material Track";
}
function Ame({
  nParamsUI: e,
  cursorHudHz: t,
  materialLoopName: n,
  rootFollowLoopName: r,
  onOpenMaterialLoopManager: a,
  onOpenRootFollowLoopManager: o,
  onOpenDrumPatternManager: i,
  onOpenBassPatternManager: s,
  resonanceActionBadges: l,
  driveActive: c,
  formatHzCompact: d,
  onToggleEcho: __onToggleEcho
}) {
  return {
    cursorHudHz: t,
    hotkeyModeLabel: vme(e.resonanceHotkeyMode),
    materialLoopName: n,
    rootFollowLoopName: r,
    onOpenMaterialLoopManager: a,
    onOpenRootFollowLoopManager: o,
    onOpenDrumPatternManager: i,
    onOpenBassPatternManager: s,
    materialLoopActive: e.materialLoopActive,
    rootFollowLoopActive: e.rootFollowLoopActive,
    materialLoopHotkeysActive: e.resonanceHotkeyMode === "material",
    rootFollowLoopHotkeysActive: e.resonanceHotkeyMode === "root-follow",
    octaveActive: l.octave,
    sustainActive: l.sustain,
    swellActive: l.swell,
    dampActive: l.damp,
    expressionMode: l.expressionMode,
    echoActive: e.echoOn,
    /* STRIP-ACTIVE-01: Drums / Bass / Fretboard on → green like Material and Root Follow */ drumActive:
      e.drumActive === true,
    bassActive: e.bassActive === true,
    gridActive: e.gridOn === true && !(typeof __xenGridMuted === "function" && __xenGridMuted(e)),
    onToggleEcho: __onToggleEcho,
    driveActive: c,
    formatHzCompact: d
  };
}
function xme({ addLogoMarker: e, ...t }) {
  return {
    ...t,
    onLogoClick: () => {
      t.recordingActive && e();
    }
  };
}
function Mme({ addSideMarker: e, ...t }) {
  return { ...t, addSideMarker: e };
}
function wme({ exportedDrumConfigs: e, nParamsUI: t }) {
  return {
    exportedDrumConfigs: e,
    drumConfigMode: t.drumConfigMode,
    drumPattern: t.drumPattern,
    drumConfigId: t.drumConfigId,
    bassPattern: t.bassPattern,
    bassPatternMode: t.bassPatternMode,
    bassClipId: t.bassClipId
  };
}
function Rme({
  audioTapMonitor: e,
  audioBurstRecorder: t,
  audioPairTherapistStatus: n,
  rootFollowHealth: r,
  activeStressScenarioId: a,
  onChangeStressScenarioId: o,
  workspacePackageActivationReport: i,
  audioBurstRuntime: s,
  exportContext: l,
  rootFollowRecoveryActions: c
}) {
  return {
    audioTapMonitor: e,
    audioBurstRecorder: t,
    audioPairTherapistStatus: n,
    rootFollowHealth: r,
    activeStressScenarioId: a,
    onChangeStressScenarioId: o,
    workspacePackageActivationReport: i,
    onStartAudioBurstRecorder: s.start,
    onStopAudioBurstRecorder: s.stop,
    onClearAudioBurstRecorder: s.clear,
    onExportAudioBurstRecorder: () => s.exportLog(l),
    ...c
  };
}
const ep = (e) => Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0));
function vH(e, t) {
  const n = ep(
      e.coherence * 0.7 + (1 - e.ballToNearestNodeNormDist) * 0.15 + e.layoutSpread * 0.15
    ),
    r = ep(e.constellationFlux * 0.7 + e.myceliumBallSpeed * 0.3),
    a = ep((1 - e.layoutSpread) * 0.45 + e.coherence * 0.35 + e.constellationBrightness * 0.2),
    o = ep(e.maxEnergy * 0.55 + e.nearestNodeEnergy * 0.25 + e.tension * 0.2),
    i = ep(e.constellationTension * 0.5 + e.tensionField * 0.35 + e.rawReality * 0.15),
    s = ep(
      e.myceliumBallSpeed * 0.55 +
        Math.abs(e.constellationCentroidX - 0.5) * 0.25 +
        Math.abs(e.constellationCentroidY - 0.5) * 0.2
    ),
    l = ep(
      e.coherence * 0.4 +
        (1 - e.ballToNearestNodeNormDist) * 0.35 +
        (1 - e.constellationFlux) * 0.25
    );
  return {
    time: t,
    descriptors: {
      cohesion: n,
      turbulence: r,
      crystallization: a,
      pressure: o,
      fracture: i,
      orbitality: s,
      recurrence: l
    },
    spectralCentroidHz: e.dominantFreq
  };
}
function Cme(e) {
  return "previewSource" in e;
}
function kme(e) {
  return {
    myceliumSnapshot: e.myceliumSnapshotRef.current,
    currentTimeSec: e.audioCtx?.currentTime ?? 0,
    nextAbsoluteStep: e.nexusRefs.current.nextAbsoluteStep ?? 0,
    rhythmForgeSeed: e.rhythmForgeSeedRef.current
  };
}
function Pme({ myceliumSnapshot: e, currentTimeSec: t, nextAbsoluteStep: n, rhythmForgeSeed: r }) {
  const a = vH(e, t);
  return {
    seed: r,
    barIndex: Math.max(0, Math.floor((n ?? 0) / 16)),
    descriptors: { ...a.descriptors }
  };
}
function Ime(e) {
  const t = Cme(e) ? kme(e.previewSource) : e.preview,
    { preview: n, previewSource: r, ...a } = { ...e, preview: t };
  return { ...a, drumPatterns: sw, drumKits: Ny, bassPatterns: fF, bassPreviewContext: Pme(t) };
}
function Eme({ selection: e, presetCatalogSource: t, agentActions: n }) {
  return { ...e, ...t, particleGradientPresets: MP, agentKeys: ej, particleVolumeMax: hF, ...n };
}
function Fme(e) {
  const { updateNParams: t, commitResonanceCursorY: n, nexusRefs: r, ...a } = e;
  return a;
}
function Tme({ state: e, gridAndTuning: t, trafficRefs: n, toneActions: r, myzelInstallation: a }) {
  return { ...e, ...t, ...n, ...r, ...a };
}
const Rf = {
    open: Jr(
      {
        ...ou.grainy,
        preset: "custom",
        powerMode: "rich",
        windowMs: 46,
        stepMs: 18,
        leadMs: 76,
        startLeadMs: 26,
        microDensity: 1.42,
        sourceSpread: 1.14,
        jitter: 0.46,
        maxGrainsPerWindow: 58
      },
      "grainy"
    ),
    balanced: Jr(
      {
        ...ou.flowing,
        preset: "custom",
        powerMode: "balanced",
        leadMs: 108,
        startLeadMs: 34,
        stepMs: 34,
        maxGrainsPerWindow: 18
      },
      "flowing"
    ),
    pressureSafe: Jr(
      {
        ...ou.flowing,
        preset: "custom",
        powerMode: "safe",
        windowMs: 72,
        stepMs: 34,
        leadMs: 92,
        startLeadMs: 34,
        microDensity: 0.84,
        sourceSpread: 0.82,
        jitter: 0.16,
        maxGrainsPerWindow: 22
      },
      "flowing"
    ),
    studioDensity: Jr(
      {
        ...ou.grainy,
        preset: "custom",
        powerMode: "rich",
        windowMs: 44,
        stepMs: 16,
        leadMs: 90,
        startLeadMs: 30,
        microDensity: 1.66,
        sourceSpread: 1.18,
        jitter: 0.54,
        maxGrainsPerWindow: 64
      },
      "grainy"
    ),
    diagnosticStrict: Jr(
      {
        ...ou.flowing,
        preset: "custom",
        powerMode: "safe",
        windowMs: 78,
        stepMs: 38,
        leadMs: 104,
        startLeadMs: 38,
        microDensity: 0.76,
        sourceSpread: 0.78,
        jitter: 0.08,
        maxGrainsPerWindow: 18
      },
      "flowing"
    )
  },
  Lme = { protectMaterialTrack: !0, protectDrums: !0, protectBass: !0, avoidCatchUpBursts: !0 },
  AH = {
    burstRecorderSensitivity: "normal",
    exposeBrowserAppTherapist: !0,
    exposeRejectedEvents: !0
  },
  Bme = { ...AH, burstRecorderSensitivity: "strict" },
  wI = {
    holdGestureLoopWorkletBridge: !0,
    holdGestureLegacyFallback: !0,
    deferredSlot: !0,
    staleFailoverCandidates: !0,
    workletShadowMirroring: !0,
    liveReports: !0
  },
  Dme = { ...wI, workletShadowMirroring: !1 },
  RI = {
    holdGestureLoopWorkletBridge: !0,
    holdGestureLegacyFallback: !1,
    deferredSlot: !1,
    staleFailoverCandidates: !1,
    workletShadowMirroring: !1,
    liveReports: !1
  },
  Nme = { ...RI, holdGestureLoopWorkletBridge: !1, liveReports: !0 };
function Qc(e, t, n, r, a, o) {
  return {
    mode: e,
    grid: t,
    customSegmentsPerBar: Number(t),
    fallbackPressureFloor: n,
    fallbackFullPressure: r,
    holdLastValidUnderLoad: a,
    catchUpOnGrid: o
  };
}
const $i = {
  off64: Qc("off", "64", 0.9, 1, !1, !1),
  fallback32Balanced: Qc("fallback", "32", 0.72, 0.94, !0, !0),
  fallback32Pressure: Qc("fallback", "32", 0.66, 0.92, !0, !0),
  fallback32ParticlePressure: Qc("fallback", "32", 0.68, 0.92, !0, !0),
  fallback16Live: Qc("fallback", "16", 0.62, 0.88, !0, !0),
  fallback32LiveParticle: Qc("fallback", "32", 0.62, 0.88, !0, !0),
  fallback64BalancedParticle: Qc("fallback", "64", 0.72, 0.94, !0, !0),
  fallback64StudioParticle: Qc("fallback", "64", 0.78, 0.98, !0, !0),
  strict16: Qc("strict", "16", 0.5, 0.82, !0, !0)
};
function Cf(e) {
  return {
    ...e,
    preventCatchUpStorm: !0,
    preserveTransportContinuity: !0,
    preserveLastValidPitch: !0,
    voiceEngineMode: "legacy"
  };
}
function kf(e, t, n, r, a, o) {
  return {
    mode: e,
    enabled: t,
    minAmbientMotionScale: n,
    attackMs: r,
    releaseMs: a,
    preserveRingWaveMotion: !0,
    preserveImpactImpulse: !0,
    impactPreserveWindowMs: o
  };
}
function Pf(e, t, n, r, a, o) {
  return {
    mode: e,
    enabled: t,
    pressureFloor: n,
    fullEffectPressure: r,
    minAudioIntentScale: a,
    minFlushAdmissionScale: o,
    preserveStrongImpacts: !0,
    smoothAfterCrisisDistribution: !0
  };
}
function If(e) {
  return { timeBasis: "hybrid", preserveStrongImpacts: !0, ...e };
}
function Ef(e, t, n, r, a) {
  return {
    admissionMode: e,
    maxDeferralMs: t,
    staleDropMs: n,
    preserveStrongAttacks: r,
    specialPathIsolation: a
  };
}
function Ff(e) {
  return { ...e, stableLanes: Lme, diagnostics: e.diagnostics ?? AH };
}
const CI = {
    "open-687": Ff({
      id: "open-687",
      label: "Open",
      lineage: "6.8.7-style openness",
      summary:
        "More events are allowed to sound; suitable when musical density matters more than strict pressure safety.",
      granularRootFollow: Cf({
        mode: "grainy",
        settings: Rf.open,
        quantization: $i.off64,
        densityReductionUnderLoad: 0.12,
        lateGrainStrategy: "short-catch-up",
        staleWindowMs: 42,
        overloadStrategy: "reduce-density"
      }),
      particles: If({
        intentMode: "open",
        catchUpStrategy: "smear",
        crisisMode: "off",
        smoothBeforeThin: !0,
        maxMicroDelayMs: 18,
        pyramidMaxSubdivision: 2,
        liberationMaxEventsPerWindow: 8,
        maxAudioIntentsPerFrame: 14,
        ambientMotion: kf("off", !1, 1, 600, 900, 180),
        loadReduction: Pf("off", !1, 1, 1, 1, 1),
        quantization: $i.off64,
        preferDiverseImpacts: !1
      }),
      waveStarter: Ef("open", 14, 30, !0, wI)
    }),
    balanced: Ff({
      id: "balanced",
      label: "Balanced",
      lineage: "gemeinsamer Ausgangspunkt",
      summary:
        "Preserves Root Follow flow and protects particles/Wave Starter without heavy thinning.",
      granularRootFollow: Cf({
        mode: "flowing",
        settings: Rf.balanced,
        quantization: $i.fallback32Balanced,
        densityReductionUnderLoad: 0.12,
        lateGrainStrategy: "smear",
        staleWindowMs: 96,
        overloadStrategy: "continue-last-valid"
      }),
      particles: If({
        intentMode: "diverse",
        catchUpStrategy: "smear",
        crisisMode: "quantization-loosening",
        smoothBeforeThin: !0,
        maxMicroDelayMs: 14,
        pyramidMaxSubdivision: 2,
        liberationMaxEventsPerWindow: 6,
        maxAudioIntentsPerFrame: 10,
        ambientMotion: kf("gentle", !0, 0.82, 650, 1100, 180),
        loadReduction: Pf("soft-taper", !0, 0.78, 0.96, 0.78, 0.78),
        quantization: $i.fallback64BalancedParticle,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("defer", 8, 18, !0, Dme)
    }),
    "pressure-safe-6879": Ff({
      id: "pressure-safe-6879",
      label: "Drucksicher",
      lineage: "6.8.79-artige Entlastung",
      summary:
        "Reduces pressure and catch-up waves; particles are shaped more aggressively as audio intents.",
      granularRootFollow: Cf({
        mode: "flowing",
        settings: Rf.pressureSafe,
        quantization: $i.fallback32Pressure,
        densityReductionUnderLoad: 0.42,
        lateGrainStrategy: "drop",
        staleWindowMs: 22,
        overloadStrategy: "continue-last-valid"
      }),
      particles: If({
        intentMode: "pressure-safe",
        catchUpStrategy: "drop",
        crisisMode: "quantization-pyramid",
        smoothBeforeThin: !0,
        maxMicroDelayMs: 12,
        pyramidMaxSubdivision: 4,
        liberationMaxEventsPerWindow: 4,
        maxAudioIntentsPerFrame: 7,
        ambientMotion: kf("gentle", !0, 0.76, 520, 950, 190),
        loadReduction: Pf("adaptive-thin", !0, 0.72, 0.96, 0.62, 0.64),
        quantization: $i.fallback32ParticlePressure,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("pressure-gated", 7, 14, !0, RI)
    }),
    "live-protection": Ff({
      id: "live-protection",
      label: "Live-Schutz",
      lineage: "Stabile Lanes zuerst",
      summary:
        "Material Track, drum/bass, and Root Follow continuity are protected; particles sacrifice detail early.",
      granularRootFollow: Cf({
        mode: "flowing",
        settings: Rf.pressureSafe,
        quantization: $i.fallback16Live,
        densityReductionUnderLoad: 0.48,
        lateGrainStrategy: "freeze",
        staleWindowMs: 20,
        overloadStrategy: "continue-last-valid"
      }),
      particles: If({
        intentMode: "soloistic",
        catchUpStrategy: "jump",
        crisisMode: "stability-first",
        smoothBeforeThin: !1,
        maxMicroDelayMs: 8,
        pyramidMaxSubdivision: 2,
        liberationMaxEventsPerWindow: 3,
        maxAudioIntentsPerFrame: 5,
        ambientMotion: kf("viscous", !0, 0.66, 420, 900, 220),
        loadReduction: Pf("adaptive-thin", !0, 0.68, 0.94, 0.58, 0.6),
        quantization: $i.fallback32LiveParticle,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("pressure-gated", 6, 12, !0, RI)
    }),
    "studio-density": Ff({
      id: "studio-density",
      label: "Studio Density",
      lineage: "Dichte bewusst erlauben",
      summary:
        "Allows more grains and particles but raises diagnostic warnings earlier for browser/app pressure.",
      granularRootFollow: Cf({
        mode: "grainy",
        settings: Rf.studioDensity,
        quantization: $i.off64,
        densityReductionUnderLoad: 0.16,
        lateGrainStrategy: "short-catch-up",
        staleWindowMs: 38,
        overloadStrategy: "reduce-density"
      }),
      particles: If({
        intentMode: "textural",
        catchUpStrategy: "smear",
        crisisMode: "quantization-liberation",
        smoothBeforeThin: !0,
        maxMicroDelayMs: 20,
        pyramidMaxSubdivision: 2,
        liberationMaxEventsPerWindow: 9,
        maxAudioIntentsPerFrame: 15,
        ambientMotion: kf("gentle", !0, 0.86, 700, 1250, 170),
        loadReduction: Pf("soft-taper", !0, 0.84, 0.99, 0.82, 0.84),
        quantization: $i.fallback64StudioParticle,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("defer", 10, 22, !0, wI)
    }),
    "diagnostic-strict": Ff({
      id: "diagnostic-strict",
      label: "Diagnostic Strict",
      lineage: "Strict-Test-/Vergleichsmodus",
      summary: "Strict drop/reject visibility for harness and browser/app comparisons.",
      granularRootFollow: Cf({
        mode: "flowing",
        settings: Rf.diagnosticStrict,
        quantization: $i.strict16,
        densityReductionUnderLoad: 0.55,
        lateGrainStrategy: "drop",
        staleWindowMs: 16,
        overloadStrategy: "continue-last-valid"
      }),
      particles: If({
        intentMode: "pressure-safe",
        catchUpStrategy: "drop",
        crisisMode: "stability-first",
        smoothBeforeThin: !1,
        maxMicroDelayMs: 6,
        pyramidMaxSubdivision: 1,
        liberationMaxEventsPerWindow: 2,
        maxAudioIntentsPerFrame: 4,
        ambientMotion: kf("viscous", !0, 0.6, 360, 820, 240),
        loadReduction: Pf("emergency-thin", !0, 0.62, 0.9, 0.44, 0.46),
        quantization: $i.strict16,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("pressure-gated", 5, 10, !1, Nme),
      diagnostics: Bme
    })
  },
  Ome = [
    "open-687",
    "balanced",
    "pressure-safe-6879",
    "live-protection",
    "studio-density",
    "diagnostic-strict"
  ];
function F2(e) {
  return CI[e ?? "balanced"] ?? CI.balanced;
}
const T2 = (e) => (CI[e] ? e : "balanced");
function _me(e) {
  const t = F2(e.activePresetId),
    n = F2(e.particlePresetId),
    r = F2(e.waveStarterPresetId);
  return {
    activePresetId: t.id,
    particlePresetId: n.id,
    waveStarterPresetId: r.id,
    particleCrisisMode: e.particleCrisisMode,
    particleAmbientMotionMode: e.particleAmbientMotionMode,
    particleLoadReductionMode: e.particleLoadReductionMode,
    rootFollowQuantizationMode: e.rootFollowQuantizationMode,
    rootFollowQuantizationGrid: e.rootFollowQuantizationGrid,
    rootFollowQuantizationCustomSegments: e.rootFollowQuantizationCustomSegments,
    rootFollowVoiceEngineMode: e.rootFollowVoiceEngineMode,
    particleQuantizationMode: e.particleQuantizationMode,
    particleQuantizationGrid: e.particleQuantizationGrid,
    particleQuantizationCustomSegments: e.particleQuantizationCustomSegments,
    presetIds: Ome,
    selectedPreset: t,
    selectedParticlePreset: n,
    selectedWaveStarterPreset: r,
    currentGranularMode: e.currentGranularMode,
    currentGranularSettings: e.currentGranularSettings,
    audioBurstRecorder: e.audioBurstRecorder,
    onPresetChange: (a) => {
      const o = T2(a);
      (e.setActivePresetId(o), e.setParticlePresetId(o), e.setWaveStarterPresetId(o));
    },
    onParticlePresetChange: (a) => e.setParticlePresetId(T2(a)),
    onWaveStarterPresetChange: (a) => e.setWaveStarterPresetId(T2(a)),
    onParticleCrisisModeChange: (a) => e.setParticleCrisisMode(a),
    onParticleAmbientMotionModeChange: (a) => e.setParticleAmbientMotionMode(a),
    onParticleLoadReductionModeChange: (a) => e.setParticleLoadReductionMode(a),
    onRootFollowQuantizationModeChange: (a) => e.setRootFollowQuantizationMode(a),
    onRootFollowQuantizationGridChange: (a) => e.setRootFollowQuantizationGrid(a),
    onRootFollowQuantizationCustomSegmentsChange: (a) =>
      e.setRootFollowQuantizationCustomSegments(a),
    onRootFollowVoiceEngineModeChange: (a) => e.setRootFollowVoiceEngineMode(a),
    onParticleQuantizationModeChange: (a) => e.setParticleQuantizationMode(a),
    onParticleQuantizationGridChange: (a) => e.setParticleQuantizationGrid(a),
    onParticleQuantizationCustomSegmentsChange: (a) => e.setParticleQuantizationCustomSegments(a),
    onApplyGranularRootFollowPreset: () =>
      e.applyGranularRootFollowSettings(t.granularRootFollow.settings, t.granularRootFollow.mode)
  };
}
function zme({ nParamsUI: e, updateNParams: t }) {
  return {
    rootFollowGranulation: {
      mode: e.rootFollowLoopGranulationMode,
      settings: e.rootFollowGranularSettings
    },
    updateRootFollowGranularSettings: (n, r) =>
      t({ rootFollowGranularSettings: n, rootFollowLoopGranulationMode: r })
  };
}
function jme({ uiPolicyState: e, rootFollowGranulationSource: t, audioBurstRecorder: n }) {
  const { rootFollowGranulation: r, updateRootFollowGranularSettings: a } = zme(t);
  return {
    activePresetId: e.performanceCrisisPresetId,
    particlePresetId: e.particleCrisisPresetId,
    waveStarterPresetId: e.waveStarterCrisisPresetId,
    particleCrisisMode: e.particleCrisisMode,
    particleAmbientMotionMode: e.particleAmbientMotionMode,
    particleLoadReductionMode: e.particleLoadReductionMode,
    rootFollowQuantizationMode: e.rootFollowQuantizationMode,
    rootFollowQuantizationGrid: e.rootFollowQuantizationGrid,
    rootFollowQuantizationCustomSegments: e.rootFollowQuantizationCustomSegments,
    rootFollowVoiceEngineMode: e.rootFollowVoiceEngineMode,
    particleQuantizationMode: e.particleQuantizationMode,
    particleQuantizationGrid: e.particleQuantizationGrid,
    particleQuantizationCustomSegments: e.particleQuantizationCustomSegments,
    currentGranularMode: r.mode,
    currentGranularSettings: Jr(r.settings, r.mode),
    audioBurstRecorder: n,
    setActivePresetId: e.setPerformanceCrisisPresetId,
    setParticlePresetId: e.setParticleCrisisPresetId,
    setWaveStarterPresetId: e.setWaveStarterCrisisPresetId,
    setParticleCrisisMode: e.setParticleCrisisMode,
    setParticleAmbientMotionMode: e.setParticleAmbientMotionMode,
    setParticleLoadReductionMode: e.setParticleLoadReductionMode,
    setRootFollowQuantizationMode: e.setRootFollowQuantizationMode,
    setRootFollowQuantizationGrid: e.setRootFollowQuantizationGrid,
    setRootFollowQuantizationCustomSegments: e.setRootFollowQuantizationCustomSegments,
    setRootFollowVoiceEngineMode: e.setRootFollowVoiceEngineMode,
    setParticleQuantizationMode: e.setParticleQuantizationMode,
    setParticleQuantizationGrid: e.setParticleQuantizationGrid,
    setParticleQuantizationCustomSegments: e.setParticleQuantizationCustomSegments,
    applyGranularRootFollowSettings: a
  };
}
function Gme(e) {
  return "drumPatterns" in e && "drumKits" in e && "bassPatterns" in e && "bassPreviewContext" in e;
}
function Hme(e) {
  return Gme(e) ? e : Ime(e);
}
function Vme(e) {
  return (
    "onStartAudioBurstRecorder" in e &&
    "onStopAudioBurstRecorder" in e &&
    "onExportAudioBurstRecorder" in e
  );
}
function Wme(e) {
  return Vme(e) ? e : Rme(e);
}
function qme(e) {
  return (
    "activePresetId" in e &&
    "currentGranularSettings" in e &&
    "applyGranularRootFollowSettings" in e
  );
}
function Qme(e) {
  return qme(e) ? e : jme(e);
}
function Ume(e) {
  return "particleGradientPresets" in e && "agentKeys" in e && "particleVolumeMax" in e;
}
function Kme(e) {
  return Ume(e) ? e : Eme(e);
}
function $me(e) {
  return "nParamsUI" in e && "gridTempoBpm" in e && !("trafficRefs" in e) && !("toneActions" in e);
}
function Xme(e) {
  return $me(e) ? e : Tme(e);
}
function Yme({
  materialTrack: e,
  burstDiagnostics: t,
  performanceCrisis: n,
  resonanceControl: r,
  particleSystem: a
}) {
  return {
    materialTrackPanelProps: Hme(e),
    burstDiagnosticsPanelProps: Wme(t),
    performanceCrisisPanelProps: _me(Qme(n)),
    resonanceControlRuntimeProps: Fme(Xme(r)),
    particleSystemRuntimeProps: Kme(a)
  };
}
function Jme({
  roomGate: e,
  resonanceScreenMount: t,
  roomSceneMount: n,
  performanceCrisisPanelMount: r
}) {
  return { ...e, ...t, ...n, ...r };
}
function Zme({
  room: e,
  setRoom: xsSetRoom,
  resonanceScreen: t,
  roomScenes: n,
  performanceCrisisPanelProps: r
}) {
  return Tue({ ...t, room: e, ...n, setRoom: xsSetRoom, performanceCrisisPanelProps: r });
}
function epe({
  room: e,
  setRoom: xsSetRoom,
  resonanceScreen: t,
  roomScenes: n,
  performanceCrisisPanelProps: r
}) {
  const a = Jme({
    roomGate: { room: e, setRoom: xsSetRoom },
    resonanceScreenMount: { resonanceScreen: t },
    roomSceneMount: { roomScenes: n },
    performanceCrisisPanelMount: { performanceCrisisPanelProps: r }
  });
  return Zme(a);
}
function tpe({ exportContextSource: e, recovery: t, ...n }) {
  return { ...n, exportContext: e, rootFollowRecoveryActions: t };
}
function npe({ selection: e, particlePresets: t, agentActions: n }) {
  return { selection: e, presetCatalogSource: { particlePresets: t }, agentActions: n };
}
function rpe({
  materialTrack: e,
  burstDiagnostics: t,
  performanceCrisis: n,
  resonanceControl: r,
  particleSystem: a
}) {
  return {
    materialTrack: e,
    burstDiagnostics: tpe(t),
    performanceCrisis: n,
    resonanceControl: r,
    particleSystem: npe(a)
  };
}
const Wl = {
    enabled: !0,
    volume: 0.72,
    carrier: 0.78,
    sub: 0.55,
    formant: 0.7,
    overtone: 0.62,
    drive: 0.58,
    air: 0.5
  },
  tp = (e, t = 1.5) => (Number.isFinite(e) ? Math.max(0, Math.min(t, e)) : 0),
  ape = (e) => ({
    enabled: e?.enabled ?? Wl.enabled,
    volume: tp(e?.volume ?? Wl.volume, 1.5),
    carrier: tp(e?.carrier ?? Wl.carrier),
    sub: tp(e?.sub ?? Wl.sub),
    formant: tp(e?.formant ?? Wl.formant),
    overtone: tp(e?.overtone ?? Wl.overtone),
    drive: tp(e?.drive ?? Wl.drive),
    air: tp(e?.air ?? Wl.air)
  }),
  ipe = () => ({ obs: 0, raw: 0 }),
  spe = (e) => {
    const t = e.createBuffer(1, Math.max(1, e.sampleRate), e.sampleRate),
      n = t.getChannelData(0);
    for (let r = 0; r < n.length; r += 1) n[r] = Math.random() * 2 - 1;
    return t;
  };
function lpe(e, t, n, r) {
  if (t._semanticDevice) return t._semanticDevice;
  if (!e || !n || typeof n.connect != "function") return null;
  const a = e.createOscillator(),
    o = e.createOscillator(),
    i = e.createGain(),
    s = e.createGain(),
    l = e.createOscillator(),
    c = e.createBufferSource(),
    d = e.createBiquadFilter(),
    p = e.createGain(),
    f = e.createGain();
  ((a.type = "triangle"),
    (o.type = "square"),
    (l.type = "sawtooth"),
    (i.gain.value = 1e-4),
    (s.gain.value = 0),
    (p.gain.value = 1e-4),
    (f.gain.value = 1e-4),
    (c.buffer = r ?? spe(e)),
    (c.loop = !0),
    (d.type = "lowpass"),
    (d.frequency.value = 120),
    (d.Q.value = 0.5),
    a.connect(s),
    s.connect(o.frequency),
    o.connect(i),
    l.connect(d),
    c.connect(d),
    d.connect(p),
    i.connect(f),
    p.connect(f),
    f.connect(n),
    a.start(),
    o.start(),
    l.start(),
    c.start());
  const b = {
    modulatorA: a,
    modulatorB: o,
    fmOutput: i,
    crossModIndex: s,
    rawSub: l,
    rawNoise: c,
    rawFilter: d,
    rawOutput: p,
    deviceMaster: f
  };
  return ((t._semanticDevice = b), b);
}
const upe = (e, t = 0) => (Number.isFinite(e) ? Number(e) : t),
  co = (e, t = 0, n = 1, r = t) => {
    const a = upe(e, r);
    return Math.max(t, Math.min(n, a));
  },
  dpe = () => {
    const t = new Float32Array(1024);
    for (let n = 0; n < 1024; n += 1) {
      const r = (n / 1023) * 2 - 1;
      t[n] = Math.tanh(Math.sin(r * Math.PI * 2.1) * 1.45 + r * 0.58) * 0.92;
    }
    return t;
  },
  mpe = () => ({ relationEnergy: 0, interference: 0, sparkle: 0 });
function hpe(e, t, n) {
  if (t._topologicalResonator) return t._topologicalResonator;
  if (!e || !n || typeof n.connect != "function") return null;
  const r = [];
  for (let p = 0; p < 3; p += 1) {
    const f = e.createOscillator(),
      b = e.createGain();
    ((f.type = p === 0 ? "sine" : p === 1 ? "triangle" : "sine"),
      (b.gain.value = 1e-4),
      f.connect(b),
      r.push({ osc: f, gain: b, fmSends: [] }));
  }
  r.forEach((p, f) => {
    r.forEach((b, g) => {
      if (f === g) return;
      const y = e.createGain();
      ((y.gain.value = 0), p.osc.connect(y), y.connect(b.osc.frequency), (p.fmSends[g] = y));
    });
  });
  const a = e.createGain();
  a.gain.value = 1e-4;
  const o = e.createWaveShaper();
  ((o.curve = dpe()), (o.oversample = "2x"), a.connect(o));
  const i = e.createGain();
  i.gain.value = 1e-4;
  const l = [0.014, 0.021, 0.031, 0.043].map((p) => {
      const f = e.createDelay(0.12),
        b = e.createGain(),
        g = e.createGain();
      return (
        (f.delayTime.value = p),
        (b.gain.value = 0.22),
        (g.gain.value = 1e-4),
        f.connect(b),
        b.connect(f),
        f.connect(g),
        g.connect(i),
        o.connect(f),
        { delay: f, feedback: b, wet: g }
      );
    }),
    c = e.createGain();
  ((c.gain.value = 1e-4),
    r.forEach((p) => {
      (p.gain.connect(c), p.gain.connect(a));
    }),
    i.connect(c),
    c.connect(n),
    r.forEach((p) => p.osc.start()));
  const d = {
    voices: r,
    interferenceInput: a,
    interferenceShaper: o,
    combFilters: l,
    combSum: i,
    masterGain: c
  };
  return ((t._topologicalResonator = d), d);
}
function gpe(e, t, n, r) {
  return { semantic: lpe(e, t, n, r), topological: hpe(e, t, n) };
}
const nt = (e, t = 0, n = 1) => (Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t),
  ype = () => ({ tension: 0, rawTension: 0, voidPressure: 0, splash: 0 });
function Spe(e, t, n, r, a) {
  ((t.tension = 0),
    (t.rawTension = 0),
    (t.voidPressure = 0),
    (t.splash = 0),
    (n.obs = 0),
    (n.raw = 0),
    (r.relationEnergy = 0),
    (r.interference = 0),
    (r.sparkle = 0),
    e.myzelMasterGain?.gain.setTargetAtTime(1e-4, a, 0.05),
    e.myzelConstellationGains.forEach((o) => o.gain.setTargetAtTime(1e-4, a, 0.04)),
    e.myzelDriveGain?.gain.setTargetAtTime(1, a, 0.06),
    e.myzelColorPostGain?.gain.setTargetAtTime(1, a, 0.06),
    e.myzelAirSend?.gain.setTargetAtTime(1e-4, a, 0.05),
    e.myzelAirWetGain?.gain.setTargetAtTime(1e-4, a, 0.08),
    e.myzelAirFeedback?.gain.setTargetAtTime(0.35, a, 0.08),
    e._semanticDevice?.deviceMaster.gain.setTargetAtTime(1e-4, a, 0.05),
    e._topologicalResonator?.masterGain.gain.setTargetAtTime(1e-4, a, 0.05));
} // P3: retire only explicitly owned Myzel nodes after a finite OFF fade.
// Never traverse nexusRefs as a whole: it also contains protected music lanes.
function __xenRetireMyzelNodes(ctx, nodes, masters = [], seconds = 0.16) {
  const owned = new Set();
  function collect(value) {
    if (!value || typeof value !== "object" || owned.has(value)) return;
    if (typeof value.disconnect === "function") {
      owned.add(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const child of value) collect(child);
    } else if (Object.prototype.toString.call(value) === "[object Object]") {
      for (const child of Object.values(value)) collect(child);
    }
  }
  for (const node of nodes) collect(node);
  if (!owned.size) return;
  const now = ctx.currentTime,
    fade = ctx.state === "running" ? seconds : 0;
  for (const master of masters)
    try {
      master?.gain.cancelScheduledValues(now);
      master?.gain.setTargetAtTime(0, now, 0.02);
    } catch {}
  for (const node of owned)
    if (typeof node.stop === "function")
      try {
        node.stop(now + fade);
      } catch {}
  const detach = () => {
    for (const node of owned)
      try {
        node.disconnect();
      } catch {}
  };
  if (fade > 0) setTimeout(detach, Math.ceil(fade * 1000) + 8);
  else detach();
}
const __xenLegacyMyzelFields = [
  "myzelCarrierOsc",
  "myzelSubOsc",
  "myzelCarrierGain",
  "myzelSubGain",
  "myzelBodyGain",
  "myzelLowpass",
  "myzelPan",
  "myzelDriveGain",
  "myzelDriveShaper",
  "myzelColorPostGain",
  "myzelAirSend",
  "myzelAirWetGain",
  "myzelAirDelay",
  "myzelAirFeedback",
  "myzelAirHighpass",
  "myzelMasterGain",
  "myzelFormantFilters",
  "myzelFormantGains",
  "myzelOvertoneOscs",
  "myzelOvertoneGains",
  "myzelConstellationFilter",
  "myzelConstellationOscs",
  "myzelConstellationGains",
  "_semanticDevice",
  "_topologicalResonator"
];
function __xenParkLegacyMyzel(ctx, refs) {
  const nodes = __xenLegacyMyzelFields.map((key) => refs[key]);
  const masters = [
    refs.myzelMasterGain,
    refs.myzelAirWetGain,
    refs._semanticDevice?.deviceMaster,
    refs._topologicalResonator?.masterGain
  ];
  for (const key of __xenLegacyMyzelFields) refs[key] = Array.isArray(refs[key]) ? [] : null;
  __xenRetireMyzelNodes(ctx, nodes, masters);
}
/* DEAD-MYZEL-01: the old Mycelium colour voice (vpe) never ran: Tpe passes myzelEnabled && !installationAudible, and
   myzelEnabled and installationSoundEnabled are only ever set together (toggle, Nodal autostart, leave, session, cold room).
   What stays is the park branch with its old dependencies, so legacy nodes built elsewhere (warmup) are still parked. */
function Ape(e) {
  const {
    audioCtx: t,
    nexusActive: n,
    nexusRefs: r,
    myzelEnabled: a,
    myzelTopologyMode: o,
    nParamsUI: i,
    getInterpreterMyzelBaseHz: s,
    ensureMyzelSynth: l,
    refs: c,
    policies: d
  } = e;
  P.useEffect(() => {
    if (!t) return;
    const b = r.current;
    Spe(
      b,
      c.myzelAudioFieldEnvelopeRef.current,
      c.semanticInteractionEnvelopeRef.current,
      c.topologicalResonatorEnvelopeRef.current,
      t.currentTime
    );
    c.myzelFieldSpaceBoostRef.current = 0;
    __xenParkLegacyMyzel(t, b);
  }, [
    t,
    n,
    r,
    a,
    o,
    i.bassRootMode,
    i.bassRootHz,
    s,
    l,
    d.myzelDriveEnabled,
    d.droneMinFreq,
    d.droneMaxFreq
  ]);
}
const MH = (e, t, n) => Math.min(n, Math.max(t, e)),
  eS = (e) => {
    if (!e) return null;
    if (e.toLowerCase() === "root") return 1;
    const t = e.match(/(\d+)\/(\d+)/);
    if (!t) return null;
    const n = Number(t[1]),
      r = Number(t[2]);
    return !Number.isFinite(n) || !Number.isFinite(r) || r === 0 ? null : n / r;
  },
  xpe = (e) =>
    Object.entries(e ?? {})
      .map(([t, n]) => ({ label: t, ratio: eS(t), amount: MH(n ?? 0, 0, 1) }))
      .filter((t) => t.ratio !== null && t.amount > 0.01)
      .sort((t, n) => n.amount - t.amount)
      .slice(0, 3),
  Mpe = (e, t) => {
    const n = eS(e);
    if (!n || !t.length) return 0;
    let r = 0;
    for (const a of t) {
      const o = Math.abs(Math.log2(n / a) * 1200),
        i = MH(1 - o / 130, 0, 1);
      i > r && (r = i);
    }
    return r;
  },
  bt = (e, t, n) => Math.min(n, Math.max(t, e)),
  c0 = (e, t, n) => e + (t - e) * bt(n, 0, 1),
  Ppe = (e, t, n) => myzelGCreate(e, t, n),
  Ipe = () => ({
    nodeOsc: null,
    nodeOvertoneOsc: null,
    nodeColorOsc: null,
    nodeNoiseSource: null,
    nodeHoldGain: null,
    nodeAccentGain: null,
    nodeColorGain: null,
    nodeNoiseGain: null,
    nodeDriveGain: null,
    nodeDriveShaper: null,
    nodeMasterGain: null,
    nodePan: null,
    nodeFilter: null,
    demoRootOsc: null,
    demoRootSubOsc: null,
    demoRootGain: null,
    demoRootSubGain: null,
    demoRootFilter: null,
    demoRootPan: null,
    demoRootMasterGain: null,
    activeNodeLabel: null,
    activeNodeKey: null,
    activeNodeFreq: 0,
    lastAccentAt: -1 / 0,
    wasActive: !1,
    activationStartedAt: -1 / 0,
    relationTensionEnv: 0,
    relationTensionRaw: 0,
    voidPressureEnv: 0,
    tensionReleaseSplash: 0
  }),
  Epe = (e, t, n) => myzelGUpdate(e, t, n);
function Fpe(e) {
  const {
      installationAudible: installationAudible = true,
      audioCtx: t,
      myzelEnabled: n,
      myzelTopologyMode: r,
      myzelTopologyModeRef: a,
      nParamsUI: o,
      getInterpreterMyzelBaseHz: i,
      getLiveMasterBus: s,
      refs: l,
      policies: c
    } = e,
    d = P.useRef(i),
    p = P.useRef(s),
    f = P.useRef(c.isInstallationResidentBallCouplingActive);
  ((d.current = i),
    (p.current = s),
    (f.current = c.isInstallationResidentBallCouplingActive),
    P.useEffect(() => {
      if (!t) return;
      const active = n && installationAudible;
      if (active) {
        const b = p.current(t, "space");
        Ppe(t, l.myzelLegacyAudioRef.current, b);
      }
      const g = (A) => {
        Epe(t, l.myzelLegacyAudioRef.current, {
          enabled: A,
          audible: installationAudible,
          mode: "installation",
          couplingEnabled: f.current(
            l.installationSharedFieldActiveRef.current,
            l.installationFieldConfigRef.current
          ),
          rootHz: o.bassRootMode === "fixed" ? o.bassRootHz : d.current(),
          snapshot: l.myceliumSnapshotRef.current,
          mix: l.myzelInstallationMixRef.current
        });
      };
      if (!n || !installationAudible) {
        g(!1);
        return;
      }
      let y = 0;
      const x = () => {
        (g(!0), (y = requestAnimationFrame(x)));
      };
      return ((y = requestAnimationFrame(x)), () => cancelAnimationFrame(y));
    }, [t, n, r, a, o.bassRootMode, o.bassRootHz, installationAudible]));
}
function Tpe(e) {
  (Ape({ ...e, myzelEnabled: e.myzelEnabled && !e.installationAudible }),
    Fpe({ ...e, installationAudible: e.installationAudible && !e.installationHumMuted }));
}
const Lpe = ({
    installationFieldConfig: e,
    installationFieldConfigRef: t,
    savedResidentConstellations: n,
    room3BodyEnabled: r,
    room3BodyEnabledRef: a,
    room3BodyControls: o,
    room3BodyControlsRef: i
  }) => {
    (P.useEffect(() => {
      t.current = e;
    }, [e, t]),
      P.useEffect(() => {
        bH(n);
      }, [n]),
      P.useEffect(() => {
        a.current = r;
      }, [r, a]),
      P.useEffect(() => {
        i.current = o;
      }, [o, i]));
  },
  Bpe = ({
    myzelTopologyMode: e,
    myzelTopologyModeRef: t,
    myzelInstallationMix: n,
    myzelInstallationMixRef: r,
    myzelInterpreterMix: a,
    myzelInterpreterMixRef: o,
    myzelCentralColorMixer: i,
    myzelCentralColorMixerRef: s
  }) => {
    (P.useEffect(() => {
      t.current = e;
    }, [e, t]),
      P.useEffect(() => {
        r.current = n;
      }, [n, r]),
      P.useEffect(() => {
        o.current = a;
      }, [a, o]),
      P.useEffect(() => {
        s.current = ape(i);
      }, [i, s]));
  },
  Dpe = ({ nodalDeviceMatrix: e, nodalDeviceMatrixRef: t }) => {
    P.useEffect(() => {
      t.current = eT(e);
    }, [e, t]);
  },
  Npe = (e) => {
    (Lpe(e), Bpe(e), Dpe(e));
  },
  Ope = (e) => {
    const t = P.useCallback(
        (a, o) => {
          e((i) => tI(i, a, { enabled: o }));
        },
        [e]
      ),
      n = P.useCallback(
        (a, o) => {
          e((i) => tI(i, a, { amount: o }));
        },
        [e]
      ),
      r = P.useCallback(
        (a, o, i) => {
          e((s) => qae(s, a, o, i));
        },
        [e]
      );
    return {
      handleNodalDeviceEnabledChange: t,
      handleNodalDeviceAmountChange: n,
      handleNodalDeviceTargetChange: r
    };
  },
  Fd = () => ({
    tension: 0,
    slimLayers: 0,
    rawReality: 0,
    maxEnergy: 0,
    dominantFreq: 0,
    activeNodeLabel: null,
    activeNodeId: null,
    activeNodeFreq: 0,
    cursorNormalizedX: 0.5,
    cursorNormalizedY: 0.5,
    myceliumBallSpeed: 0,
    nodeEnergyByLabel: {},
    layoutSpread: 0,
    nearestNodeLabel: null,
    nearestNodeId: null,
    nearestNodeFreq: 0,
    nearestNodeEnergy: 0,
    ballToNearestNodeNormDist: 1,
    coherence: 0.5,
    tensionField: 0,
    constellationRatios: [1.25, 1.5, 1.875],
    constellationTension: 0,
    constellationFlux: 0,
    constellationBrightness: 0.5,
    constellationCentroidX: 0.5,
    constellationCentroidY: 0.5,
    myzelRelationTension: 0,
    myzelVoidPressure: 0,
    myzelLocalRoughness: 0,
    myzelLocalBrightness: 0.5,
    myzelLocalBody: 0.5,
    myzelLocalFormant: 0.5,
    myzelSpatialWavefolder: 0,
    myzelSpatialFormant: 0,
    myzelSpatialShimmer: 0,
    myzelSpatialBitcrusher: 0,
    myzelSpatialSub: 0,
    myzelSpatialResonator: 0,
    myzelSpatialGrainBlur: 0,
    myzelSpatialDrive: 0,
    myzelSpatialChorus: 0,
    myzelSpatialSpectralTilt: 0.5,
    myzelSpatialQ: 0.35,
    myzelClusterMass: 0,
    myzelGestaltAsymmetry: 0,
    myzelGestaltLinearity: 0,
    myzelPaletteGlassAir: 0.28,
    myzelPaletteMetalCluster: 0,
    myzelPaletteReedFormant: 0,
    myzelPaletteUnstableNoise: 0,
    myzelPaletteWarmChoir: 0.72,
    myzelNearestPresetId: null,
    myzelNearestPresetLabel: null,
    myzelNearestPrimaryFamily: null,
    myzelNearestAuraStrength: 0,
    myzelNearestAuraRadius: 0,
    myzelNearestModuleTypes: [],
    myzelTopologicalRelations: [],
    nodalRelationLayer: null,
    myzelTopologicalRelationCount: 0,
    myzelPrimaryRelationInterference: 0,
    myzelPrimaryRelationSparkle: 0,
    myzelPrimaryRelationRatioA: 1,
    myzelPrimaryRelationRatioB: 1
  }),
  vn = (e, t, n) => Math.min(n, Math.max(t, e)),
  wH = (e, t) => vn(e / t, 0, 1),
  tu = (e, t, n) => e + (t - e) * n,
  _pe = (e) => {
    if (!e) return null;
    if (e.toLowerCase() === "root") return 1;
    const t = e.match(/(\d+)\/(\d+)/);
    if (!t) return null;
    const n = Number(t[1]),
      r = Number(t[2]);
    return !Number.isFinite(n) || !Number.isFinite(r) || r === 0 ? null : n / r;
  },
  zpe = (e) =>
    Object.entries(e.nodeEnergyByLabel)
      .map(([t, n]) => {
        let r = n;
        return (
          t === e.activeNodeLabel && (r += 0.24),
          t === e.nearestNodeLabel && (r += 0.18),
          [t, r]
        );
      })
      .sort((t, n) => n[1] - t[1])
      .slice(0, 3),
  jpe = (e) => {
    let t = e;
    for (; t < 240;) t *= 2;
    for (; t > 2600;) t /= 2;
    return vn(t, 220, 2800);
  };
function IT(e, t) {
  const n = vn(t, 0, 1),
    r = vn(e.maxEnergy, 0, 1),
    a = vn(e.rawReality, 0, 1),
    o = vn(e.tension, 0, 1),
    i = vn(e.slimLayers, 0, 1),
    s = wH(e.myceliumBallSpeed, 12),
    l = vn(e.constellationTension ?? 0, 0, 1),
    c = vn(e.constellationFlux ?? 0, 0, 1),
    d = vn(e.constellationBrightness ?? 0.5, 0, 1),
    p = vn(((r - 0.5) * 0.18 + (a - 0.5) * 0.1 + (d - 0.5) * 0.12) * n, -0.16, 0.16),
    f = vn((s * 0.13 + o * 0.05 + c * 0.08) * n, 0, 0.22),
    b = vn((s * 0.06 + (1 - i) * 0.04 + c * 0.05 + l * 0.03) * n, 0, 0.14),
    g = 1 - vn(e.cursorNormalizedY, 0, 1),
    y = vn(e.cursorNormalizedX * 0.5 + g * 0.2 + d * 0.3, 0, 1),
    x = tu(240, 2800, y),
    A = vn(e.layoutSpread, 0, 1),
    M = tu(9.5, 1.8, A),
    v = vn((r * 0.55 + e.nearestNodeEnergy * 0.2 + l * 0.15 + c * 0.1) * n, 0, 1),
    w = vn(0.04 + v * 0.18 + s * 0.04 + g * 0.02 * n + d * 0.03, 0, 0.32);
  return {
    filterBias: p,
    vibratoBias: f,
    flangerBias: b,
    formantCenterHz: x,
    formantQ: M,
    formantWet: w
  };
}
function ET(e, t, n, r, a) {
  const o = vn(t, 0, 1),
    i = wH(e.myceliumBallSpeed, 12),
    s = vn(e.layoutSpread, 0, 1),
    l = vn(e.coherence, 0, 1),
    c = vn(e.tensionField, 0, 1),
    d = 1 - vn(e.ballToNearestNodeNormDist, 0, 1),
    p = vn(e.cursorNormalizedX, 0, 1),
    f = 1 - vn(e.cursorNormalizedY, 0, 1),
    b = zpe(e),
    g = (e.constellationRatios?.length ? e.constellationRatios : [1.25, 1.5, 1.875]).slice(0, 3),
    y = [1.25 + p * 0.45, 1.5 + s * 0.22, 1.875 - f * 0.18],
    x = b.map(([N], W) => {
      const V = _pe(N) ?? (N?.toLowerCase() === "root" ? 1 : null),
        U = y[W] ?? 1.25 + W * 0.25,
        H = a === "field" ? U : a === "ji" ? (V ?? U) : V ? tu(U, V, 0.72) : U,
        q = g[W] ?? U,
        K = vn(0.18 + c * 0.22 + i * 0.1 + (e.constellationFlux ?? 0) * 0.16, 0.12, 0.58);
      return tu(H, q, K);
    });
  for (; x.length < 3;) x.push(y[x.length] ?? 1.5);
  const A = b.map(([, N]) => vn(N, 0, 1.25));
  for (; A.length < 3;) A.push(0);
  const M = Math.max(
      0.001,
      A.reduce((N, W) => N + W, 0)
    ),
    v = A.map((N, W) => {
      const V = N / M,
        U = W === 0 ? 1 : W === 1 ? 0.78 : 0.6,
        H = 0.018 + V * 0.14,
        q = a === "field" ? H * (0.75 + s * 0.35) : H,
        K = 1 + (e.constellationTension ?? 0) * 0.22 + (e.constellationFlux ?? 0) * 0.28;
      return vn(q * U * (0.38 + o * 0.95) * K, 0.004, 0.22);
    }),
    w = vn(p * 0.62 + f * 0.38, 0, 1),
    k = x
      .map((N, W) => jpe(n * N * (W === 0 ? 6 : W === 1 ? 8 : 10)))
      .map((N, W) => {
        if (r === "scanner") {
          const U = 0.82 + w * (0.42 + W * 0.05) + (e.constellationBrightness ?? 0.5) * 0.08;
          return N * U;
        }
        if (r === "orbit") {
          const U = 0.92 + i * 0.1 + W * 0.015 + (0.5 - Math.abs(p - 0.5)) * 0.06;
          return N * U;
        }
        const V = 0.84 + d * 0.2 + c * 0.12;
        return N * V;
      })
      .map((N) => vn(N, 170, 3600)),
    I = A.map((N, W) => {
      const V = N / M,
        U =
          r === "pressure"
            ? 0.42 + d * 0.7 + c * 0.18
            : r === "orbit"
              ? 0.4 + l * 0.42 + i * 0.12
              : 0.38 + w * 0.5,
        H = 1 + (e.constellationTension ?? 0) * 0.25 + (e.constellationFlux ?? 0) * 0.32;
      return vn((0.04 + V * 0.16) * U * o * (W === 0 ? 1 : 0.8) * H, 0.008, 0.3);
    }),
    E = vn(
      r === "pressure"
        ? tu(2.6, 11, d * 0.68 + c * 0.32)
        : r === "orbit"
          ? tu(2.4, 7.2, i * 0.55 + l * 0.45)
          : tu(2.8, 9, l * 0.58 + (1 - s) * 0.42),
      1.6,
      11
    ),
    F = ((e.constellationCentroidX ?? 0.5) - 0.5) * 0.42,
    L = vn(
      (r === "orbit"
        ? (p - 0.5) * (0.95 + i * 0.5)
        : r === "scanner"
          ? (p - 0.5) * 0.55
          : (p - 0.5) * 0.28) + F,
      -0.98,
      0.98
    ),
    B = vn(
      r === "pressure"
        ? (c * 0.08 +
            i * 0.04 +
            (e.constellationTension ?? 0) * 0.06 +
            (e.constellationFlux ?? 0) * 0.08) *
            o
        : r === "orbit"
          ? (i * 0.06 + (1 - l) * 0.03 + (e.constellationFlux ?? 0) * 0.08) * o
          : (w * 0.025 +
              (1 - l) * 0.03 +
              (e.constellationBrightness ?? 0.5) * 0.03 +
              (e.constellationFlux ?? 0) * 0.05) *
            o,
      0,
      0.2
    ),
    O = vn(
      r === "pressure"
        ? tu(
            260,
            1900,
            c * 0.34 + e.rawReality * 0.22 + d * 0.2 + (e.constellationBrightness ?? 0.5) * 0.24
          )
        : tu(
            360,
            2800,
            (1 - s) * 0.22 +
              e.maxEnergy * 0.16 +
              (1 - e.rawReality) * 0.08 +
              l * 0.22 +
              (e.constellationBrightness ?? 0.5) * 0.2 +
              (e.constellationFlux ?? 0) * 0.12
          ),
      220,
      3600
    ),
    T = vn(
      (0.035 + o * 0.12) *
        (0.5 +
          d * 0.14 +
          e.maxEnergy * 0.2 +
          (e.constellationTension ?? 0) * 0.16 +
          (e.constellationFlux ?? 0) * 0.12),
      0.015,
      0.26
    ),
    _ = vn(
      (0.045 + o * 0.16) *
        (0.46 +
          e.maxEnergy * 0.36 +
          (e.constellationTension ?? 0) * 0.12 +
          (e.constellationFlux ?? 0) * 0.16),
      0.015,
      0.34
    ),
    G = vn(
      0.03 + o * 0.1 + e.rawReality * 0.025 + (e.constellationBrightness ?? 0.5) * 0.03,
      0.015,
      0.18
    ),
    j = vn(0.04 + (1 - s) * 0.04 + o * 0.05 + (e.constellationTension ?? 0) * 0.03, 0.02, 0.22);
  return {
    baseHz: n,
    masterGain: _,
    bodyGain: T,
    carrierGain: G,
    subGain: j,
    overtoneRatios: x,
    overtoneGains: v,
    formantCenters: k,
    formantGains: I,
    formantQ: E,
    lowpassHz: O,
    pan: L,
    shimmer: B
  };
}
const oo = (e, t, n) => Math.min(n, Math.max(t, e)),
  RH = (e, t, n) => {
    const r = oo(t, 0, 1),
      a = oo(e.constellationFlux ?? 0, 0, 1),
      o = oo(e.constellationTension ?? e.tensionField ?? 0, 0, 1),
      i = oo(e.constellationBrightness ?? 0.5, 0, 1),
      s = oo(e.coherence ?? 0, 0, 1),
      l = oo((e.myceliumBallSpeed ?? 0) / 12, 0, 1),
      c = oo((1 - (e.layoutSpread ?? 0)) * 0.62 + (e.nearestNodeEnergy ?? 0) * 0.38, 0, 1),
      d = oo(e.constellationCentroidX ?? 0.5, 0, 1),
      p = oo(e.constellationCentroidY ?? 0.5, 0, 1),
      f = oo(Math.abs(d - 0.5) * 1.45 + Math.abs(p - 0.5) * 0.8, 0, 1),
      b = oo(l * (1 - s * 0.42) + a * 0.25, 0, 1),
      g = oo(n.roughness * 0.55 + o * 0.3 + a * 0.22 + (1 - s) * 0.16 + f * 0.12, 0, 1),
      y = oo(n.air * 0.58 + i * 0.26 + a * 0.16 + (1 - c) * 0.12, 0, 1);
    return {
      gateGlobal: oo(r * (0.72 + n.coupling * 0.28) + a * 0.14, 0, 1),
      gateBody: oo(r * 0.58 + a * 0.32 + o * 0.18, 0, 1),
      gateShimmer: oo(r * 0.34 + i * 0.38 + y * 0.22, 0, 1),
      motion: l,
      coherence: s,
      tension: o,
      brightness: i,
      density: c,
      asymmetry: f,
      drift: b,
      roughness: g,
      air: y
    };
  },
  Q4 = {
    rootLevel: 0.62,
    ballLevel: 0.34,
    nodeLevel: 0.78,
    ballToneLevel: 1,
    decay: 0.72,
    ballToneMode: "grid",
    webLevel: 0.7
  };
new Map(fc.map((e) => [e.label, e.ratio]));
const Gpe = (e, t, n) =>
  myzelRandomEffectAssignments(
    fc.map((r, a) => ({
      x: t * 0.1 + Math.random() * t * 0.8,
      y: n * 0.1 + Math.random() * n * 0.8,
      freq: e * r.ratio,
      energy: 0,
      label: r.label,
      ratio: r.ratio,
      tuningCents: 0,
      residentId: `resident-${a}-${Math.random().toString(36).slice(2, 7)}`,
      residentSystem: "ji",
      residentMode: "chromatic",
      residentStepIndex: a,
      residentMuted: !1,
      isCustomResident: !1
    }))
  );
const jr = (e, t, n) => Math.min(n, Math.max(t, e));
const U4 = (e, t, n) => {
  let r = Number.isFinite(e) && e > 0 ? e : t;
  for (; r < t;) r *= 2;
  for (; r > n;) r /= 2;
  return jr(r, t, n);
};
const K4 = {
  modeRatioMul: [1, 1, 1, 1],
  modeGainMul: [1, 1, 1, 1],
  qMul: 1,
  exciterMul: 1,
  noiseMul: 1,
  pulseMul: 1,
  highpassMul: 1,
  lowpassMul: 1,
  preDriveMul: 1,
  postDriveMul: 1,
  masterMul: 1,
  groupBias: {}
};
const $4 = {
  metallic: {
    modeRatioMul: [1, 1.08, 1.26, 1.48],
    modeGainMul: [0.86, 1.02, 1.18, 1.26],
    qMul: 1.18,
    exciterMul: 0.95,
    noiseMul: 0.92,
    pulseMul: 1.08,
    highpassMul: 1.16,
    lowpassMul: 1.08,
    preDriveMul: 1.08,
    postDriveMul: 1.14,
    masterMul: 1,
    groupBias: { shimmer: 1.16, roughness: 1.12 }
  },
  vocal_choir: {
    modeRatioMul: [1, 1.18, 1.5, 2.06],
    modeGainMul: [0.82, 1.18, 1.14, 0.84],
    qMul: 1.12,
    exciterMul: 0.88,
    noiseMul: 0.82,
    pulseMul: 0.96,
    highpassMul: 0.96,
    lowpassMul: 0.92,
    preDriveMul: 0.94,
    postDriveMul: 1.02,
    masterMul: 1,
    groupBias: { formant: 1.22, shimmer: 1.06 }
  },
  reed_drone: {
    modeRatioMul: [1, 1.14, 1.78, 2.58],
    modeGainMul: [0.94, 1.02, 1.06, 0.84],
    qMul: 1.08,
    exciterMul: 0.96,
    noiseMul: 1.08,
    pulseMul: 1.04,
    highpassMul: 1.04,
    lowpassMul: 0.94,
    preDriveMul: 1.08,
    postDriveMul: 1.04,
    masterMul: 1,
    groupBias: { formant: 1.08, roughness: 1.1 }
  },
  pulse_matrix: {
    modeRatioMul: [1, 1.12, 1.62, 2.1],
    modeGainMul: [0.92, 1.04, 1.12, 1],
    qMul: 1.05,
    exciterMul: 1.15,
    noiseMul: 0.9,
    pulseMul: 1.22,
    highpassMul: 1.04,
    lowpassMul: 1.04,
    preDriveMul: 1.12,
    postDriveMul: 1.08,
    masterMul: 1.02,
    groupBias: { roughness: 1.08, shimmer: 1.06 }
  },
  glass_pipe: {
    modeRatioMul: [1, 1.34, 1.92, 2.6],
    modeGainMul: [0.56, 0.94, 1.22, 1.34],
    qMul: 1.34,
    exciterMul: 0.84,
    noiseMul: 0.74,
    pulseMul: 0.94,
    highpassMul: 1.3,
    lowpassMul: 1.22,
    preDriveMul: 0.9,
    postDriveMul: 1.12,
    masterMul: 0.98,
    groupBias: { fundamental: 0.84, formant: 1.1, shimmer: 1.24 }
  },
  membrane_bloom: {
    modeRatioMul: [1, 1.06, 1.32, 1.74],
    modeGainMul: [1.28, 1.02, 0.76, 0.52],
    qMul: 0.82,
    exciterMul: 1.22,
    noiseMul: 0.78,
    pulseMul: 0.9,
    highpassMul: 0.7,
    lowpassMul: 0.82,
    preDriveMul: 1.08,
    postDriveMul: 0.94,
    masterMul: 1.08,
    groupBias: { fundamental: 1.22, shimmer: 0.72, roughness: 0.82 }
  },
  bronze_reed: {
    modeRatioMul: [1, 1.18, 1.74, 2.48],
    modeGainMul: [0.88, 1.08, 1.02, 0.8],
    qMul: 1.14,
    exciterMul: 0.96,
    noiseMul: 1.12,
    pulseMul: 1.06,
    highpassMul: 1.06,
    lowpassMul: 0.96,
    preDriveMul: 1.12,
    postDriveMul: 1.08,
    masterMul: 1.02,
    groupBias: { formant: 1.1, roughness: 1.16 }
  },
  dust_bow: {
    modeRatioMul: [1, 1.26, 1.62, 2.14],
    modeGainMul: [0.92, 1.02, 1.08, 1],
    qMul: 1.02,
    exciterMul: 0.82,
    noiseMul: 1.26,
    pulseMul: 0.88,
    highpassMul: 1.08,
    lowpassMul: 0.92,
    preDriveMul: 0.98,
    postDriveMul: 1.04,
    masterMul: 1,
    groupBias: { fundamental: 0.9, shimmer: 1.18, roughness: 1.06 }
  },
  cello: {
    modeRatioMul: [1, 1.12, 1.52, 2.02],
    modeGainMul: [1.12, 1.02, 0.88, 0.68],
    qMul: 0.94,
    exciterMul: 1.02,
    noiseMul: 0.86,
    pulseMul: 0.94,
    highpassMul: 0.84,
    lowpassMul: 0.88,
    preDriveMul: 1.04,
    postDriveMul: 0.98,
    masterMul: 1.06,
    groupBias: { fundamental: 1.14, formant: 1.04 }
  },
  saxophon: {
    modeRatioMul: [1, 1.2, 1.68, 2.32],
    modeGainMul: [0.94, 1.1, 1.04, 0.82],
    qMul: 1.1,
    exciterMul: 1.02,
    noiseMul: 1.08,
    pulseMul: 1,
    highpassMul: 1.02,
    lowpassMul: 0.96,
    preDriveMul: 1.1,
    postDriveMul: 1.06,
    masterMul: 1.02,
    groupBias: { formant: 1.12, roughness: 1.08 }
  }
};
const Hpe = (e) => ({
  ...K4,
  ...($4[e] ?? {}),
  groupBias: { ...K4.groupBias, ...($4[e]?.groupBias ?? {}) }
});
const En = (e, t) => ({
  id: e,
  duration: t.duration ?? 0.22,
  attack: t.attack ?? 0.006,
  q: t.q ?? 3.5,
  highpassHz: t.highpassHz ?? 80,
  lowpassHz: t.lowpassHz ?? 2600,
  noiseGain: t.noiseGain ?? 0,
  bodyGain: t.bodyGain ?? 1,
  voices: t.voices ?? []
});
