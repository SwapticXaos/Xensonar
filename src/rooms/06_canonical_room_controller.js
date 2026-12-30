/**
 * Canonical Room — Top-Level Room Controller (eKe) & Spectral Forge Handoff
 *
 * Part of the js-018-xen-room-canonical IIFE. Owns:
 *   - Room state, project hydration & pointer interaction hooks (vUe, AUe, DUe, NUe)
 *   - Top-level Canonical Melodic/Drum room component (eKe)
 *   - Melodic Loop → Spectral Forge carrier figure transfer (__f334CreateTransfer)
 *   - Closes the js-018-xen-room-canonical IIFE and exports `{ eKe }`
 */
function vUe(e) {
  const { externalLogicView: t, onExternalLogicViewChange: n, setLogicView: r } = e;
  return (
    P.useEffect(() => {
      t && r((a) => (a === t ? a : t));
    }, [t, r]),
    P.useCallback(
      (a) => {
        (r(a), n?.(a));
      },
      [n, r]
    )
  );
}
/** The loop, its projects and samples as React state, filled from the session once. */
function AUe(/** @type {import('../ts/melodic/melodicRoom').RoomSession} */ e) {
  const [t, n] = P.useState(() => e.loopComposer),
    [r, a] = P.useState(() => e.loopPatternVariants),
    [o, i] = P.useState(() => e.loopPatternLinks),
    [s, l] = P.useState(() => /** @type {import('../ts/melodic/melodicRoom').MelodicProject[]} */ (j7())),
    [c, d] = P.useState(() => e.selectedMelodicProjectId),
    [p, f] = P.useState(/** @type {import('../ts/melodic/melodicRoom').MelodicSample[]} */ ([])),
    [b, g] = P.useState(() => e.autoZoomOnDenseOverlap),
    [y, x] = P.useState(() => e.lockTrackEditing),
    [A, M] = P.useState(() => e.chordVoicing),
    [v, w] = P.useState(() => e.chordStrumSteps),
    [R, k] = P.useState(() => e.chordVelocitySlope),
    [I, E] = P.useState(/** @type {import('../ts/melodic/melodicRoom').PendingImage | null} */ (null)),
    [F, L] = P.useState(/** @type {import('../ts/runtime/melodicLoopDomain').TimeGuideMarker[] | null} */ (null)),
    [T, _] = P.useState(!1),
    /** @type {Xen.Ref<import('../ts/melodic/melodicRoom').PlayheadBus>} */ __phBusRef = P.useRef(null);
  if (!__phBusRef.current) {
    const /** @type {Set<(unit: number | null) => void>} */ subs = new Set();
    __phBusRef.current = {
      step: null,
      set(val) {
        const nv = val == null ? null : Number(val);
        if (this.step === nv) return;
        this.step = nv;
        for (const fn of subs) fn(nv);
      },
      subscribe(fn) {
        subs.add(fn);
        return () => subs.delete(fn);
      }
    };
  }
  const B = __phBusRef.current.step,
    O = P.useCallback((/** @type {number | null} */ val) => __phBusRef.current.set(val), []),
    __selPhRef = P.useRef(null),
    G = P.useCallback((/** @type {number | null} */ val) => {
      __selPhRef.current = val;
    }, []);
  P.useEffect(() => {
    const receive = (event) => {
      const cutover = window.XenSonarXMemMelodicCutoverTest;
      // A freshly hydrated IDB library must also clear the sync-reader protection flag.
      const projects = cutover?.active() ? j7() : event.detail?.projects;
      if (!Array.isArray(projects)) return;
      l(projects);
      d((current) =>
        current && !projects.some((project) => project.id === current) ? "" : current
      );
    };
    window.addEventListener("xensonar:melodic-project-library-changed", receive);
    // An IDB read may complete before React subscribes; synchronize on mount.
    const currentCutover = window.XenSonarXMemMelodicCutoverTest;
    if (currentCutover?.active()) receive({ detail: { projects: currentCutover.snapshot() } });
    return () => window.removeEventListener("xensonar:melodic-project-library-changed", receive);
  }, []);
  P.useEffect(() => {
    const receive = (event) => n($n(event.detail));
    window.addEventListener("xensonar:nodal-melodic-changed", receive);
    return () => window.removeEventListener("xensonar:nodal-melodic-changed", receive);
  }, []);
  return {
    loopComposer: t,
    setLoopComposer: n,
    loopPatternVariants: r,
    setLoopPatternVariants: a,
    loopPatternLinks: o,
    setLoopPatternLinks: i,
    savedMelodicProjects: s,
    setSavedMelodicProjects: l,
    selectedMelodicProjectId: c,
    setSelectedMelodicProjectId: d,
    melodicSampleEntries: p,
    setMelodicSampleEntries: f,
    autoZoomOnDenseOverlap: b,
    setAutoZoomOnDenseOverlap: g,
    lockTrackEditing: y,
    setLockTrackEditing: x,
    chordVoicing: A,
    setChordVoicing: M,
    chordStrumSteps: v,
    setChordStrumSteps: w,
    chordVelocitySlope: R,
    setChordVelocitySlope: k,
    pendingImageImport: I,
    setPendingImageImport: E,
    materialFragmentGuideSnapshot: F,
    setMaterialFragmentGuideSnapshot: L,
    clipPreviewStep: B,
    clipPreviewBus: __phBusRef.current,
    setClipPreviewStep: O,
    selectionLoopPreviewPlaying: T,
    setSelectionLoopPreviewPlaying: _,
    setSelectionLoopPreviewPlayheadSec: G
  };
}
function xUe(e) {
  const { applyLogicView: t, setActiveWorkspace: n, setMaterialImportRequestNonce: r } = e;
  P.useEffect(() => {
    const a = () => {
        (n("microtonal-logic"), t("melodic"), r((o) => o + 1));
      },
      openNodal = () => {
        (n("microtonal-logic"), t("melodic"));
      };
    return (
      window.addEventListener(_E, a),
      window.addEventListener("xensonar:nodal-open-melodic", openNodal),
      () => {
        window.removeEventListener(_E, a);
        window.removeEventListener("xensonar:nodal-open-melodic", openNodal);
      }
    );
  }, [t, n, r]);
}
function MUe(e) {
  const t = P.useRef(null),
    n = P.useRef("merge"),
    [r, a] = P.useState(!1),
    o = P.useCallback((s) => {
      ((n.current = s), t.current?.click());
    }, []),
    i = P.useCallback(
      async (s) => {
        const l = s.target.files?.[0];
        if (((s.target.value = ""), !!l)) {
          a(!0);
          try {
            await e.onImportFile({ file: l, mode: n.current });
          } finally {
            a(!1);
          }
        }
      },
      [e]
    );
  return {
    inputRef: t,
    isImporting: r,
    pendingImportModeRef: n,
    requestImport: o,
    handleFileInputChange: i
  };
}
function wUe(/** @type {Xen.Props<'loopComposer'>} */ e) {
  const {
      exportMelodicWorkspaceArchive: t,
      importMelodicWorkspaceArchive: n,
      prepareMelodicWorkspaceArchiveDownload: r,
      loopComposer: a,
      savedMelodicProjects: o,
      melodicSampleEntries: i,
      materialEntries: s
    } = e,
    l = LLe((x) => x.entries.length),
    c = cB((x) => x.entries.length),
    d = dB((x) => x.entries.length),
    p = pfe((x) => x.entries.length),
    {
      inputRef: f,
      requestImport: b,
      handleFileInputChange: g
    } = MUe({
      onImportFile: async ({ file: x, mode: A }) => {
        await n(x, A);
      }
    }),
    y = P.useMemo(() => {
      const x = a.notes.length > 0,
        A = o.length > 0,
        M = i.length > 0,
        v = s.length > 0,
        w = DQ(),
        R = EQ() != null,
        k = Yp().memberIds.length > 0,
        I = Ow().length > 0,
        E = Q7().entries.length > 0;
      return (
        x || A || M || v || w.hasContent || l > 0 || c > 0 || d > 0 || p > 0 || R || k || I || E
      );
    }, [a.notes.length, o.length, i.length, s.length, l, c, d, p]);
  return (
    P.useEffect(
      () =>
        Qte({
          importWorkspacePackageFile: (x, A) => n(x, A),
          prepareWorkspacePackageDownload: (x) => r(x),
          exportWorkspacePackage: () => {
            t();
          },
          hasWorkspacePackageContent: () => y
        }),
      [t, r, y, n]
    ),
    {
      melodicWorkspaceImportInputRef: f,
      requestMelodicWorkspaceImport: b,
      handleMelodicWorkspaceArchiveImportInput: g,
      hasWorkspacePackageContent: y
    }
  );
}
function RUe({ initialProxyBaselineSnapshot: e, spectralWidth: t }) {
  const n = P.useRef(e),
    r = P.useRef(null),
    a = P.useRef(null),
    [o, i] = P.useState(0),
    s = (/** @type {Float32Array | null} */ p, /** @type {Float32Array | null} */ f) => {
      ((r.current = p && p.length === t ? p : null),
        (a.current = f && f.length === t ? f : null),
        i((b) => b + 1));
    },
    l = () => {
      ((r.current = null), (a.current = null), i((p) => p + 1));
    };
  return {
    proxyBaselineSnapshotRef: n,
    warpTimeColumnsRef: r,
    warpPitchColumnsRef: a,
    warpVersion: o,
    setWarpVersion: i,
    applyWarpSnapshot: s,
    ensureWarpFields: () => (
      (!r.current || r.current.length !== t) && (r.current = new Float32Array(t)),
      (!a.current || a.current.length !== t) && (a.current = new Float32Array(t)),
      { time: r.current, pitch: a.current }
    ),
    updateProxyBaselineSnapshot: (p) => {
      ((n.current = p ? p.cloneData() : null), l());
    }
  };
}
function CUe(/** @type {HTMLElement} */ e, /** @type {Xen.LoopComposer} */ t, /** @type {string} */ n, /** @type {number} */ r) {
  if (!e) return null;
  const a = e.getBoundingClientRect(),
    o = tD(t);
  return {
    mode: n,
    pointerStartX: r,
    startUnit: o.scrollStart,
    endUnit: o.scrollEnd,
    visibleUnits: o.visibleSteps,
    totalUnits: o.totalSteps,
    rectLeft: a.left,
    rectWidth: Math.max(1, a.width)
  };
}
function kUe(/** @type {HTMLElement} */ e, /** @type {Xen.LoopComposer} */ t, /** @type {number} */ n) {
  if (!e) return null;
  const r = e.getBoundingClientRect(),
    a = tD(t),
    o = Math.max(0, Math.min(1, (n - r.left) / Math.max(1, r.width))),
    i = Math.max(0, a.totalSteps - a.visibleSteps),
    s = Math.max(0, Math.min(i, o * a.totalSteps - a.visibleSteps * 0.5));
  return {
    mode: "move",
    pointerStartX: n,
    startUnit: s,
    endUnit: s + a.visibleSteps,
    visibleUnits: a.visibleSteps,
    totalUnits: a.totalSteps,
    rectLeft: r.left,
    rectWidth: Math.max(1, r.width)
  };
}
function PUe(/** @type {Xen.LoopComposer} */ e, /** @type {import('../ts/melodic/composerGestures').TimeWindowDrag} */ t, /** @type {number} */ n) {
  const a = ((n - t.pointerStartX) / Math.max(1, t.rectWidth)) * t.totalUnits;
  if (t.mode === "move") {
    vx(e, t.startUnit + a, t.visibleUnits);
    return;
  }
  if (t.mode === "resize-start") {
    const i = Math.max(0, Math.min(t.endUnit - 8, t.startUnit + a));
    vx(e, i, t.endUnit - i);
    return;
  }
  const o = Math.max(t.startUnit + 8, Math.min(t.totalUnits, t.endUnit + a));
  vx(e, t.startUnit, o - t.startUnit);
}
function IUe(/** @type {HTMLElement} */ e, /** @type {Xen.LoopComposer} */ t, /** @type {string} */ n, /** @type {number} */ r) {
  if (!e) return null;
  const a = e.getBoundingClientRect(),
    o = rD(t);
  return {
    mode: n,
    pointerStartY: r,
    startLine: o.scrollStart,
    endLine: o.scrollEnd,
    visibleLines: o.visibleLines,
    totalLines: o.totalLines,
    rectTop: a.top,
    rectHeight: Math.max(1, a.height)
  };
}
function EUe(/** @type {HTMLElement} */ e, /** @type {Xen.LoopComposer} */ t, /** @type {number} */ n) {
  if (!e) return null;
  const r = e.getBoundingClientRect(),
    a = rD(t),
    i =
      Math.max(0, Math.min(1, (n - r.top) / Math.max(1, r.height))) * a.totalLines -
      a.visibleLines * 0.5,
    s = Math.max(0, Math.min(Math.max(0, a.totalLines - a.visibleLines), i));
  return {
    mode: "move",
    pointerStartY: n,
    startLine: s,
    endLine: s + a.visibleLines,
    visibleLines: a.visibleLines,
    totalLines: a.totalLines,
    rectTop: r.top,
    rectHeight: Math.max(1, r.height)
  };
}
function FUe(/** @type {Xen.LoopComposer} */ e, /** @type {import('../ts/melodic/composerGestures').PitchWindowDrag} */ t, /** @type {number} */ n) {
  const a = ((n - t.pointerStartY) / Math.max(1, t.rectHeight)) * t.totalLines;
  if (t.mode === "move") {
    By(e, t.startLine - a, t.visibleLines);
    return;
  }
  if (t.mode === "resize-start") {
    const i = Math.max(t.startLine + 8, Math.min(t.totalLines, t.endLine - a));
    By(e, t.startLine, i - t.startLine);
    return;
  }
  const o = Math.max(0, Math.min(t.endLine - 8, t.startLine - a));
  By(e, o, t.endLine - o);
}
function xA(e) {
  return Math.max(0, Math.min(1, e));
}
function TUe(/** @type {Xen.Props<'loopComposer' | 'mutateLoopComposer'>} */ e) {
  return {
    handleLoopComposerWheel: (/** @type {Xen.WheelInput} */ s) => {
      s.preventDefault();
      const l = e.clipComposerRef.current ? mD(e.clipComposerRef.current, e.loopComposer) : null,
        /** @type {HTMLCanvasElement} */ c = e.clipComposerRef.current;
      if (!l || !c) return;
      const d = c.getBoundingClientRect(),
        p = ((s.clientX - d.left) / Math.max(1, d.width)) * c.width,
        f = ((s.clientY - d.top) / Math.max(1, d.height)) * c.height,
        b = Math.max(0, Math.min(1, (p - l.gutterW) / Math.max(1, c.width - l.gutterW))),
        g = l.scrollStart + Math.max(0, p - l.gutterW) / Math.max(1, l.cellW),
        y = nD(e.loopComposer),
        x = Math.max(
          0,
          Math.min(
            1,
            (f - l.lineLayout.bodyTop) / Math.max(1, l.lineLayout.bodyBottom - l.lineLayout.bodyTop)
          )
        ),
        A = y.scrollStart + x * Math.max(1, y.visibleLines - 1);
      e.mutateLoopComposer(
        (M) => {
          if (s.shiftKey) {
            const v = s.deltaY < 0 ? 1.11 : 0.9009009009009008,
              w = Math.max(1, Ra(M)),
              R = Math.min(12, Math.max(1, (M.zoomY || 1) * v));
            M.zoomY = R;
            const k = Math.max(HL, Math.min(w, Math.round(w / Math.max(1, R)))),
              I = Math.max(0, w - k),
              E = Math.max(0, Math.min(I, A - k * x));
            M.scrollY = I > 0 ? xA(E / I) : 0;
            return;
          }
          if (Math.abs(s.deltaY) >= Math.abs(s.deltaX || 0)) {
            const v = s.deltaY < 0 ? 1.11 : 0.9009009009009008,
              w = Xa(M),
              R = Math.min(12, Math.max(1, M.zoom * v));
            M.zoom = R;
            const k = Math.max(8, Math.min(w, w / Math.max(1, R))),
              I = Math.max(0, w - k),
              E = Math.max(0, Math.min(I, g - k * b));
            M.scrollX = I > 0 ? xA(E / I) : 0;
          } else {
            const v = Xa(M),
              w = Math.max(8, Math.min(v, v / Math.max(1, M.zoom))),
              R = Math.max(0, v - w),
              k = Math.round(xA(M.scrollX) * R),
              I = Math.max(0, Math.min(R, k + s.deltaX / Math.max(18, l.cellW)));
            M.scrollX = R > 0 ? xA(I / R) : 0;
          }
        },
        void 0,
        { history: !1 }
      );
    },
    startComposerViewportDrag: (/** @type {Xen.MouseInput} */ s, l) => {
      const c = CUe(e.composerOverviewRef.current, e.loopComposer, l, s.clientX);
      c && ((e.composerViewportDragRef.current = c), s.preventDefault(), s.stopPropagation());
    },
    jumpComposerViewportToPointer: (/** @type {Xen.MouseInput} */ s) => {
      const l = kUe(e.composerOverviewRef.current, e.loopComposer, s.clientX);
      l &&
        (e.mutateLoopComposer(
          (c) => {
            vx(c, l.startUnit, l.visibleUnits);
          },
          void 0,
          { history: !1 }
        ),
        (e.composerViewportDragRef.current = l),
        s.preventDefault());
    },
    startComposerVerticalViewportDrag: (/** @type {Xen.MouseInput} */ s, l) => {
      const c = IUe(e.composerVerticalOverviewRef.current, e.loopComposer, l, s.clientY);
      c &&
        ((e.composerVerticalViewportDragRef.current = c), s.preventDefault(), s.stopPropagation());
    },
    jumpComposerVerticalViewportToPointer: (/** @type {Xen.MouseInput} */ s) => {
      const l = EUe(e.composerVerticalOverviewRef.current, e.loopComposer, s.clientY);
      l &&
        (e.mutateLoopComposer(
          (c) => {
            By(c, l.startLine, l.visibleLines);
          },
          void 0,
          { history: !1 }
        ),
        (e.composerVerticalViewportDragRef.current = l),
        s.preventDefault());
    },
    handleComposerViewportPointerMove: (/** @type {Xen.ClientPoint} */ s) => {
      const l = e.composerViewportDragRef.current;
      if (l)
        return (
          e.mutateLoopComposer(
            (d) => {
              PUe(d, l, s.clientX);
            },
            void 0,
            { history: !1 }
          ),
          !0
        );
      const c = e.composerVerticalViewportDragRef.current;
      return c
        ? (e.mutateLoopComposer(
            (d) => {
              FUe(d, c, s.clientY);
            },
            void 0,
            { history: !1 }
          ),
          !0)
        : !1;
    }
  };
}
function LUe(e) {
  return Math.max(0, Math.min(1, e));
}
function BUe(/** @type {Xen.LoopComposer} */ e, t, n) {
  const r = Xa(e),
    a = Math.max(1, Math.min(12, e.zoom * n)),
    o = Math.max(8, Math.min(r, r / Math.max(1, a))),
    i = Math.max(0, r - o),
    s = Math.max(0, Math.min(i, t - o * 0.5));
  ((e.zoom = a), (e.scrollX = i > 0 ? LUe(s / i) : 0));
}
/* XEN-SCATTERED-TIME-01 BEGIN */
// The Scattered projection is a coherent figure while its pitch anchor is pending.
// Capture original positions once; preserve sub-grid timings and all note identities.
function __xenScatteredPendingTimeFigure(/** @type {Xen.LoopComposer} */ composer, /** @type {Xen.ComposerNote} */ selected, /** @type {number} */ pointerClientX, /** @type {number} */ pixelPerUnit) {
  if (
    selected?.pendingPitchAnchor &&
    selected.pendingGroup &&
    Number.isFinite(pixelPerUnit) &&
    pixelPerUnit > 0 &&
    Number.isFinite(pointerClientX)
  ) {
    const group = composer.notes.filter(
      (n) =>
        n.pendingPitchAnchor === true &&
        n.pendingGroup === selected.pendingGroup &&
        Number.isFinite(n.startUnit) &&
        Number.isFinite(n.durationUnits) &&
        n.durationUnits > 0
    );
    if (!group.some((n) => n.id === selected.id)) return null;
    const starts = Object.create(null);
    let minStart = Infinity,
      maxEnd = -Infinity;
    for (const n of group) {
      starts[n.id] = n.startUnit;
      minStart = Math.min(minStart, n.startUnit);
      maxEnd = Math.max(maxEnd, n.startUnit + n.durationUnits);
    }
    return {
      pointerClientX,
      pixelPerUnit,
      starts,
      minStart,
      maxEnd,
      trackId: selected.pendingGroup
    };
  }
  if (
    !selected?.pendingPitchAnchor ||
    selected.carrierTransfer?.mode !== "scattered" ||
    !Number.isFinite(selected.startUnit) ||
    !Number.isFinite(selected.durationUnits) ||
    selected.durationUnits <= 0 ||
    !Number.isFinite(pixelPerUnit) ||
    pixelPerUnit <= 0 ||
    !Number.isFinite(pointerClientX)
  )
    return null;
  const source = selected.carrierTransfer;
  const siblings = composer.notes.filter(
    (/** @type {Xen.ComposerNote} */ note) =>
      note.pendingPitchAnchor === true &&
      note.trackId === selected.trackId &&
      note.carrierTransfer?.mode === "scattered" &&
      note.carrierTransfer?.materialId === source.materialId &&
      note.carrierTransfer?.projectId === source.projectId &&
      note.carrierTransfer?.revision === source.revision &&
      Number.isFinite(note.startUnit) &&
      Number.isFinite(note.durationUnits) &&
      note.durationUnits > 0
  );
  if (!siblings.some((note) => note.id === selected.id)) return null;
  const starts = Object.create(null);
  let minStart = Infinity,
    maxEnd = -Infinity;
  for (const note of siblings) {
    starts[note.id] = note.startUnit;
    minStart = Math.min(minStart, note.startUnit);
    maxEnd = Math.max(maxEnd, note.startUnit + note.durationUnits);
  }
  return { pointerClientX, pixelPerUnit, starts, minStart, maxEnd, trackId: selected.trackId };
}
function __xenScatteredApplyPendingTimeShift(/** @type {Xen.LoopComposer} */ composer, /** @type {import('../ts/melodic/composerGestures').NoteDrag | import('../ts/melodic/composerGestures').PendingFigure | null} */ drag, /** @type {number} */ clientX) {
  const figure = /** @type {import('../ts/melodic/composerGestures').PendingFigure | null} */ (/** @type {import('../ts/melodic/composerGestures').NoteDrag | null} */ (drag)?.pitchTimeFigure ?? drag);
  if (
    !figure ||
    !Number.isFinite(clientX) ||
    !Number.isFinite(figure.pixelPerUnit) ||
    figure.pixelPerUnit <= 0
  )
    return null;
  const capUnits = __xenMaxPatternBars * Math.max(1, composer.stepsPerBar || 16);
  const wanted = (clientX - figure.pointerClientX) / figure.pixelPerUnit;
  const offset = Math.max(-figure.minStart, Math.min(capUnits - figure.maxEnd, wanted));
  if (!Number.isFinite(offset)) return null;
  const end = figure.maxEnd + offset,
    perBar = Math.max(1, composer.stepsPerBar || 16);
  const neededBars = Math.max(1, Math.min(__xenMaxPatternBars, Math.ceil((end - 1e-8) / perBar)));
  if (neededBars > composer.bars) {
    const oldBars = composer.bars,
      beatsPerBar = Math.max(1, composer.beatsPerBar || 4),
      oldEndBeat = oldBars * beatsPerBar;
    const existing =
      Array.isArray(composer.timeGuideMarkers) && composer.timeGuideMarkers.length
        ? composer.timeGuideMarkers
        : ll(oldBars, beatsPerBar, Math.max(1, composer.segmentCount || 4));
    const ids = new Set(existing.map((marker) => marker.id));
    const appended = ll(neededBars, beatsPerBar, Math.max(1, composer.segmentCount || 4)).filter(
      (marker) => marker.beat > oldEndBeat + 1e-8 && !ids.has(marker.id)
    );
    composer.timeGuideMarkers = [...existing, ...appended];
    composer.bars = neededBars;
  }
  let changed = 0;
  for (const note of composer.notes) {
    if (
      !note.pendingPitchAnchor ||
      __mlGK(note) !== figure.trackId ||
      !Object.prototype.hasOwnProperty.call(figure.starts, note.id)
    )
      continue;
    note.startUnit = Math.max(0, figure.starts[note.id] + offset);
    changed++;
  }
  return { shift: offset, changed, bars: composer.bars };
}
/* XEN-SCATTERED-TIME-01 END */
/** Pointer and wheel on the note grid. A press starts one ComposerDrag; it ends with the release anywhere, or when the page is left. */
function DUe(/** @type {Xen.Props<'loopComposer' | 'mutateLoopComposer'> & { composerDragRef: Xen.Ref<import('../ts/melodic/composerGestures').ComposerDrag | null>, clipComposerRef: Xen.Ref<HTMLCanvasElement | null>, composerViewportDragRef: Xen.Ref<import('../ts/melodic/composerGestures').TimeWindowDrag | null>, composerVerticalViewportDragRef: Xen.Ref<import('../ts/melodic/composerGestures').PitchWindowDrag | null>, setSelectedLoopNoteIds: import('../ts/runtime/react').SetState<string[]>, selectedLoopNoteIds: string[], previewComposerGesture: (tone: import('../ts/melodic/composerGestures').NoteAudition) => any }} */ e) {
  __mlNoteClip.bind(e);
  const __mlLastRightClickAtRef = P.useRef(0),
    __mlPlayFromPoint = (/** @type {number} */ rawUnit) => {
      const totalSteps = Math.max(1, Xa(e.loopComposer)),
        targetStep = Math.max(
          0,
          Math.min(totalSteps - 0.001, Number.isFinite(rawUnit) ? rawUnit : 0)
        );
      if (S9e() && !b9e()?.drumPreviewOnly) {
        (v9e(targetStep), e.setStatus(`Playhead set to ${targetStep.toFixed(2)}.`));
      } else void e.startEnabledTracksPreview?.({ startStep: targetStep });
    },
    t = (/** @type {import('../ts/melodic/composerGestures').NoteDrag} */ g) => {
      if (!g.noteId) return;
      const x =
        (e.clipComposerRef.current ? mD(e.clipComposerRef.current, e.loopComposer) : null)?.cellW ??
        24;
      if (
        (e.mutateLoopComposer((A) => {
          const M = A.notes.find((w) => w.id === g.noteId);
          if (!M) return;
          const v = Xa(A);
          if (g.type === "note-move")
            if (g.pitchAnchorOnly && g.pitchAnchorTrackId)
              A.notes.forEach((w) => {
                __mlGK(w) !== g.pitchAnchorTrackId ||
                  !w.pendingPitchAnchor ||
                  (fs(w) && !w.pendingGroup && (w.anchorHz = eF(A, w)),
                  (w.pendingPitchAnchor = !1),
                  delete w.pendingGroup,
                  pr(A, w));
              });
            else {
              const w = yr(A, M),
                R = Ed(A, M.startUnit, x),
                k = Math.max(0, v - w);
              M.startUnit = Math.max(0, Math.min(k, R));
            }
          else if (g.type === "note-resize-start") {
            const w = M.startUnit + yr(A, M),
              R = Ed(A, M.startUnit, x);
            ((M.startUnit = Math.max(0, Math.min(w - 0.125, R))),
              (M.durationUnits = nl(w - M.startUnit)));
          } else if (g.type === "note-resize-end") {
            const w = M.startUnit,
              R = w + yr(A, M),
              k = Ed(A, R, x);
            M.durationUnits = nl(Math.max(0.125, Math.min(v - w, k - w)));
          }
          pr(A, M);
        }),
        g.type === "note-move" && g.pitchAnchorOnly)
      ) {
        const A = e.loopComposer.notes.find((M) => M.id === g.noteId) ?? null;
        e.setStatus(
          fs(/** @type {Xen.ComposerNote} */ (A))
            ? "Raw Audio anchor set. This grip level plays the raw audio unchanged; normal dragging remains active."
            : "Import anchor set. Normal dragging remains active."
        );
      }
    },
    n = (/** @type {number} */ g, /** @type {number} */ y, /** @type {string} */ x) => {
      let A = "";
      (e.mutateLoopComposer(
        (/** @type {Xen.LoopComposer} */ M) => {
          const v = Bo(M, x);
          if (!v || !v.enabled) return;
          const w = M.notes.find(
            (I) => I.trackId === x && wa(M, I) === g && Math.abs(cn(M, I) - y) < 0.001
          );
          if (w) {
            ((A = w.id), (M.selectedTrackId = x), (M.selectedNoteId = w.id));
            return;
          }
          const R = Fi(M, {
              trackId: x,
              channelIndex: g,
              startUnit: y,
              durationUnits: 2,
              velocity: 0.74
            }),
            k = pr(M, R);
          (M.notes.push(k), (M.selectedTrackId = x), (M.selectedNoteId = k.id), (A = k.id));
        },
        void 0,
        { history: !1 }
      ),
        A && (e.setComposerSelectionBox(null), e.setSelectedLoopNoteIds([A])));
    },
    r = (g) => {
      const y = e.composerDragRef.current;
      // ML-GRID-03: require release on the same grab triangle. A release outside
      // the canvas or another line is not a click, even if no move was delivered.
      const hit =
        (g?.type === "mouseup" || g?.type === "pointerup") &&
        g?.button === 0 &&
        Number.isFinite(g.clientX) &&
        Number.isFinite(g.clientY) &&
        e.clipComposerRef.current
          ? wx(e.clipComposerRef.current, g.clientX, g.clientY, e.loopComposer, {
              lockTrackEditing: e.lockTrackEditing,
              materialFragmentPrepActive: e.materialFragmentPrepActive
            })
          : null;
      const releasedOnTriangle = !!(
        y?.type === "line-drag" &&
        hit?.inGutter &&
        hit?.inLineGrab &&
        hit.channelIndex === y.originPitchIndex
      );
      // ML-GRID-02: a released left triangle toggles its sole pitch-line owner.
      // A drag, cancellation, blur or navigator release never toggles.
      if (y?.type === "line-drag" && !y.moved && releasedOnTriangle) {
        e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ C) => {
          const line = C.pitchLines[y.originPitchIndex],
            step = C.pitchSteps[y.originPitchIndex];
          if (!line) return;
          line.muted = !line.muted;
          if (step) step.muted = line.muted;
        }, "Pitch line mute toggled.");
      }
      if (y?.type === "box-select" && y.clipCapture && __mlNoteClip.mode() === "mark") {
        const hit = y.lastBox
            ? e.loopComposer.notes.filter((n) => T7(e.loopComposer, n, y.lastBox))
            : [],
          c = hit.length;
        __mlNoteClip.setMarked(hit.map((n) => n.id));
        e.setStatus(
          c
            ? `${c} notes marked. Copy, Erase, mirror, stretch them, or grab one of them and drag them all; right-click cancels.`
            : y.lastBox
              ? "No notes inside the rectangle."
              : "Drag a rectangle to mark notes."
        );
      } else if (y?.type === "box-select" && y.clipCapture && __mlNoteClip.mode() === "erase") {
        const c = __mlNoteClip.erase(e, y.lastBox);
        e.setStatus(
          c.count
            ? `${c.count} notes erased${c.skipped ? ` (${c.skipped} material import notes kept)` : ""}. Right-click or Erase stops.`
            : y.lastBox
              ? c.skipped
                ? "Only material import notes inside the rectangle; the import body is not erased."
                : "No notes inside the rectangle."
              : "Drag a rectangle to erase notes."
        );
      } else if (y?.type === "box-select" && y.clipCapture) {
        const c = __mlNoteClip.capture(e.loopComposer, y.lastBox);
        e.setStatus(
          c.count
            ? `${c.count} notes loaded${c.skipped ? ` (${c.skipped} material import notes skipped)` : ""}. Click on the grid to place them; right-click empties the clipboard, Paste stops.`
            : y.lastBox
              ? c.skipped
                ? "Only material import notes inside the rectangle; the import body is not copied."
                : "No notes inside the rectangle."
              : "Drag a rectangle to copy notes."
        );
        c.count && e.setSelectedLoopNoteIds([]);
      }
      (y &&
        (y.type === "note-move" ||
          y.type === "note-resize-start" ||
          y.type === "note-resize-end") &&
        t(y),
        (e.composerDragRef.current = null),
        e.setDraggedNoteIds?.(null),
        (e.composerViewportDragRef.current = null),
        (e.composerVerticalViewportDragRef.current = null),
        g?.keepSelectionBox || e.setComposerSelectionBox(null),
        g?.resetCursor !== !1 &&
          e.setComposerCursor(hit?.inGutter && hit?.inLineGrab ? "pointer" : "grab"),
        e.clipComposerRef.current?.removeAttribute("title"));
    },
    a = (/** @type {Xen.MouseInput} */ g) => {
      (g.preventDefault(),
        (e.composerDragRef.current ||
          e.composerViewportDragRef.current ||
          e.composerVerticalViewportDragRef.current) &&
          r(),
        e.setShowChordGhost(!1));
      const y = e.clipComposerRef.current
        ? wx(e.clipComposerRef.current, g.clientX, g.clientY, e.loopComposer, {
            lockTrackEditing: e.lockTrackEditing,
            materialFragmentPrepActive: e.materialFragmentPrepActive
          })
        : null;
      if (!y) return;
      if (
        g.button === 0 &&
        !g.altKey &&
        !g.shiftKey &&
        !g.metaKey &&
        !g.ctrlKey &&
        y.inGrid &&
        __mlNoteClip.mode() === "off" &&
        S9e() &&
        (v9e(y.rawUnit), !y.note)
      ) {
        e.setStatus(`Playhead set to ${y.rawUnit.toFixed(2)}.`);
        return;
      }
      if (y.inGrid) {
        const R = uE(e.loopComposer, y.channelIndex, y.gridUnit);
        (e.setDenseOverlapWarning(
          R >= 3
            ? {
                stepId: e.loopComposer.pitchSteps[y.channelIndex]?.id ?? `step-${y.channelIndex}`,
                gridStep: Math.round(y.gridUnit),
                count: R
              }
            : null
        ),
          e.autoZoomOnDenseOverlap &&
            R >= 3 &&
            e.loopComposer.zoom < 8 &&
            e.mutateLoopComposer((k) => {
              BUe(k, y.gridUnit, 1.6);
            }, "Dense passage detected: auto-zoom enabled."));
      }
      if (y.inHeader && y.headerGuide) {
        const R = y.headerGuide;
        if (g.button === 2 && e.materialFragmentPrepActive && eh(e.loopComposer, R)) {
          ((__mlLastRightClickAtRef.current = performance.now()),
            e.mutateLoopComposer((I) => {
              I.timeGuideMarkers = ni(I).filter((E) => E.id !== R.id);
            }, "Cut marker removed."));
          return;
        }
        if (g.altKey) {
          e.mutateLoopComposer(
            (I) => {
              I.timeGuideMarkers = ni(I).map((E) =>
                E.id === R.id ? { ...E, muted: !E.muted } : { ...E }
              );
            },
            R.muted ? "Cut markers re-enabled." : "Schnittmarker stumm geschaltet."
          );
          return;
        }
        const k = /guide-(\d+)-(\d+)/.exec(R.id);
        ((e.composerDragRef.current = {
          type: "guide-drag",
          pointerStartX: y.x,
          guideGroupIndex: k ? Number(k[2]) : 0,
          guideId: R.id,
          guideRepeatPerBar: R.repeatPerBar !== !1,
          guideStartBeat: R.beat
        }),
          e.setStatus(
            R.repeatPerBar === !1
              ? "Cut markers active: this marker is freely decoupled for the material base."
              : "Guide markers active: move the soft segment guides; the internal shape repeats per bar."
          ));
        return;
      }
      if (
        e.materialFragmentPrepActive &&
        y.inGrid &&
        y.note &&
        e.loopComposer.selectedNoteId &&
        y.note.id !== e.loopComposer.selectedNoteId
      ) {
        e.setStatus(
          "Slice this way? remains locked to the prepared import body. Finish the slice first."
        );
        return;
      }
      if (g.button === 2 && ["select", "erase", "mark"].includes(__mlNoteClip.mode())) {
        ((__mlLastRightClickAtRef.current = performance.now()),
          __mlNoteClip.mode() === "mark" && e.setSelectedLoopNoteIds([]),
          __mlNoteClip.setMode("off"),
          (e.composerDragRef.current = null),
          e.setComposerSelectionBox(null),
          e.setStatus("Mark/Copy/Erase cancelled."));
        return;
      }
      if (g.button === 2 && __mlNoteClip.mode() === "paste") {
        ((__mlLastRightClickAtRef.current = performance.now()),
          __mlNoteClip.clear(),
          __mlNoteClip.setMode("select"),
          e.setStatus(
            "Clipboard emptied. Copy: drag a rectangle to load new notes. Click Copy again for normal note editing."
          ));
        return;
      }
      if (g.button === 2) {
        __mlLastRightClickAtRef.current = performance.now();
        if (y.note) {
          const R = y.note;
          (e.setSelectedLoopNoteIds((k) => k.filter((I) => I !== R.id)),
            e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ k) => {
              ((k.notes = k.notes.filter((I) => I.id !== R.id)),
                k.selectedNoteId === R.id && (k.selectedNoteId = null),
                YM(k));
            }, "Note removed."));
        } else if (y.inGrid) {
          __mlPlayFromPoint(y.rawUnit);
        }
        return;
      }
      if (y.inGutter) {
        if (g.altKey)
          e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ R) => {
            const k = R.pitchLines[y.channelIndex],
              I = R.pitchSteps[y.channelIndex];
            (k && (k.muted = !k.muted), I && (I.muted = k?.muted ?? !I.muted));
          }, "Pitch line mute toggled.");
        else if (y.inLineGrab) {
          const R = e.loopComposer.pitchLines[y.channelIndex] ?? null;
          ((e.composerDragRef.current = {
            type: "line-drag",
            originPitchIndex: y.channelIndex,
            pointerStartX: y.x,
            pointerStartY: y.y,
            moved: false,
            offsetCents: R?.offsetCents ?? 0
          }),
            e.setComposerCursor("pointer"),
            e.setStatus(`Pitch line: click to mute/unmute, drag to retune ${R ? CM(R) : "Line"}.`));
        } else
          e.setStatus(
            "The left triangles anchor the pitch lines. Grab a line directly to detune it."
          );
        return;
      }
      if (!y.inGrid) return;
      if (
        g.button === 0 &&
        y.note &&
        !g.altKey &&
        !g.shiftKey &&
        !g.ctrlKey &&
        !g.metaKey &&
        ["off", "mark"].includes(__mlNoteClip.mode()) &&
        __mlNoteClip.grab(e, y)
      )
        return;
      if (g.button === 0 && ["select", "erase", "mark"].includes(__mlNoteClip.mode())) {
        e.composerDragRef.current = {
          type: "box-select",
          boxAnchorStep: y.rawUnit,
          boxAnchorStepIndex: y.channelIndex,
          clipCapture: !0
        };
        const R = dE({
          anchorUnit: y.rawUnit,
          headUnit: y.rawUnit,
          anchorChannelIndex: y.channelIndex,
          headChannelIndex: y.channelIndex
        });
        (e.setComposerSelectionBox(R),
          e.setSelectedLoopNoteIds([]),
          e.setStatus(
            __mlNoteClip.mode() === "erase"
              ? "Erase: drag a rectangle over the notes, release to delete them."
              : __mlNoteClip.mode() === "mark"
                ? "Mark: drag a rectangle over the notes, release to mark them."
                : "Copy: drag a rectangle over the notes, release to load them."
          ));
        return;
      }
      if (
        g.button === 0 &&
        __mlNoteClip.mode() === "paste" &&
        !g.altKey &&
        !g.shiftKey &&
        !g.metaKey &&
        !g.ctrlKey &&
        __mlNoteClip.place(e, y)
      )
        return;
      if ((g.metaKey || g.ctrlKey) && !y.note) {
        e.composerDragRef.current = {
          type: "box-select",
          boxAnchorStep: y.gridUnit,
          boxAnchorStepIndex: y.channelIndex
        };
        const R = dE({
          anchorUnit: y.rawUnit,
          headUnit: y.rawUnit,
          anchorChannelIndex: y.channelIndex,
          headChannelIndex: y.channelIndex
        });
        (e.setComposerSelectionBox(R),
          g.shiftKey || e.setSelectedLoopNoteIds([]),
          e.refreshSelectionFromBox(R, g.shiftKey));
        return;
      }
      if (g.altKey && !y.note) {
        const R = Bo(e.loopComposer, e.loopComposer.selectedTrackId);
        if (!R || !R.enabled) return;
        const k = `${R.id}:${y.channelIndex}:${y.rawUnit.toFixed(2)}`;
        ((e.composerDragRef.current = { type: "paint", paintTrackId: R.id, lastPaintSignature: k }),
          n(y.channelIndex, Ed(e.loopComposer, y.rawUnit, y.geometry.cellW), R.id),
          e.setStatus("Paint mode: hold Alt and drag to place notes along the pitch lines."));
        return;
      }
      if (y.cellNotes.length > 1 && (g.metaKey || g.ctrlKey)) {
        const R = y.cellNotes.findIndex((I) => I.id === e.loopComposer.selectedNoteId),
          k = y.cellNotes[(R + 1 + y.cellNotes.length) % y.cellNotes.length] ?? y.cellNotes[0];
        k &&
          (e.setSelectedLoopNoteIds([k.id]),
          e.mutateLoopComposer(
            (/** @type {Xen.LoopComposer} */ I) => {
              ((I.selectedNoteId = k.id), (I.selectedTrackId = k.trackId));
            },
            `Stack-Cycle: ${y.cellNotes.length} overlapping notes, focus changed.`,
            { history: !1 }
          ));
        return;
      }
      if (g.shiftKey && !y.note) {
        const R = Bo(e.loopComposer, e.loopComposer.selectedTrackId);
        if (!R || !R.enabled) return;
        const k = w7(e.loopComposer, {
          trackId: R.id,
          rootChannelIndex: y.channelIndex,
          startUnit: Ed(e.loopComposer, y.rawUnit, y.geometry.cellW),
          durationUnits: 2,
          velocity: 0.74,
          octaveOffset: 0,
          voicing: e.chordVoicing,
          strumUnits: e.chordStrumSteps,
          velocitySlope: e.chordVelocitySlope
        });
        k.length > 0 &&
          (e.setSelectedLoopNoteIds(k.map((I) => /** @type {string} */ (I.id))),
          e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ I) => {
            (I.notes.push(...k.map((E) => pr(I, { ...E }))),
              (I.selectedTrackId = R.id),
              (I.selectedNoteId = k[0]?.id ?? null));
          }, `Akkord gesetzt (${e.chordVoicing}, Shift-Klick, Strum ${e.chordStrumSteps}).`));
        return;
      }
      if (y.note) {
        const R = y.note,
          k =
            y.noteRect ??
            og(e.loopComposer, R, y.geometry.lineLayout, {
              gutterW: y.geometry.gutterW,
              cellW: y.geometry.cellW,
              scrollStart: y.geometry.scrollStart,
              visibleSteps: y.geometry.visibleSteps
            }),
          I = Math.max(10, k.handleW + 4),
          E = cn(e.loopComposer, R),
          F = yr(e.loopComposer, R),
          L = E + F,
          B = R.pendingPitchAnchor === !0,
          O = B
            ? "note-move"
            : y.x - k.x < I
              ? "note-resize-start"
              : k.x + k.w - y.x < I
                ? "note-resize-end"
                : "note-move",
          T = wa(e.loopComposer, R),
          _ = B
            ? Object.fromEntries(
                e.loopComposer.notes
                  .filter((G) => __mlGK(G) === __mlGK(R) && G.pendingPitchAnchor)
                  .map((G) => [G.id, wa(e.loopComposer, G) - T])
              )
            : void 0,
          C = B && (R.carrierTransfer?.mode === "scattered" || !!R.pendingGroup),
          Z = e.clipComposerRef.current?.getBoundingClientRect(),
          H = Math.max(
            0.001,
            (y.geometry.cellW * (Z?.width ?? e.clipComposerRef.current?.width ?? 1)) /
              Math.max(1, e.clipComposerRef.current?.width ?? 1)
          );
        ((e.composerDragRef.current = {
          type: O,
          noteId: R.id,
          startStep: E,
          lengthSteps: F,
          originStep: y.rawUnit,
          grabOffsetUnits: y.rawUnit - E,
          anchorEndUnit: L,
          anchorStartUnit: E,
          pitchAnchorOnly: B,
          pitchAnchorTrackId: B ? __mlGK(R) : void 0,
          pitchAnchorOffsets: _,
          pitchTimeFigure: C
            ? __xenScatteredPendingTimeFigure(e.loopComposer, R, g.clientX, H)
            : null
        }),
          O === "note-move" && e.setDraggedNoteIds?.(B && _ ? Object.keys(_) : [R.id]),
          e.setComposerCursor(O === "note-move" ? "grabbing" : "ew-resize"),
          e.setComposerSelectionBox(null),
          e.setSelectedLoopNoteIds(
            g.shiftKey ? Array.from(new Set([...e.selectedLoopNoteIds, R.id])) : [R.id]
          ),
          e.mutateLoopComposer(
            (/** @type {Xen.LoopComposer} */ G) => {
              ((G.selectedNoteId = R.id), (G.selectedTrackId = R.trackId));
            },
            void 0,
            { history: !1 }
          ),
          B
            ? e.setStatus(
                C
                  ? "Scattered: drag left/right to place the entire figure in time, up/down to choose its pitch anchor. Release to anchor."
                  : sP
              )
            : e.previewComposerGesture({
                trackId: R.trackId,
                channelIndex: /** @type {number} */ (R.channelIndex),
                note: R,
                statusLabel: "Block tone previewed."
              }));
        return;
      }
      const A = Bo(e.loopComposer, e.loopComposer.selectedTrackId);
      if (!A || !A.enabled) return;
      const M = e.loopComposer.notes.find((R) => R.id === e.loopComposer.selectedNoteId),
        v = Ed(e.loopComposer, y.rawUnit, y.geometry.cellW);
      if (M?.pendingPitchAnchor) {
        e.setStatus(sP);
        return;
      }
      if (M && A.id === M.trackId && ps(M)) {
        let R = "";
        const k = uc(M);
        (e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ I) => {
          const E = pr(I, {
            ...M,
            id: crypto.randomUUID(),
            startUnit: v,
            channelIndex: y.channelIndex,
            lineId: I.pitchLines[y.channelIndex]?.id ?? M.lineId
          });
          (I.notes.push(E),
            I.notes.sort(
              (F, L) =>
                cn(I, F) - cn(I, L) || wa(I, F) - wa(I, L) || F.trackId.localeCompare(L.trackId)
            ),
            (I.selectedTrackId = M.trackId),
            (I.selectedNoteId = E.id),
            (R = E.id));
        }, `${k} kopiert.`),
          e.setComposerSelectionBox(null),
          R && e.setSelectedLoopNoteIds([R]),
          e.previewComposerGesture({
            trackId: M.trackId,
            channelIndex: y.channelIndex,
            note: { ...M, channelIndex: y.channelIndex },
            statusLabel: `${k} copied and previewed.`
          }));
        return;
      }
      const w = Fi(e.loopComposer, {
        trackId: A.id,
        channelIndex: y.channelIndex,
        startUnit: v,
        durationUnits: 2,
        velocity: 0.74
      });
      ((e.composerDragRef.current = {
        type: "note-resize-end",
        noteId: w.id,
        startStep: w.startUnit,
        lengthSteps: w.durationUnits,
        originStep: y.rawUnit,
        anchorStartUnit: w.startUnit,
        anchorEndUnit: /** @type {number} */ (w.startUnit) + /** @type {number} */ (w.durationUnits)
      }),
        e.setComposerCursor("ew-resize"),
        e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ R) => {
          (R.notes.push(pr(R, w)), (R.selectedNoteId = /** @type {string} */ (w.id)));
        }, "New note placed."),
        e.setComposerSelectionBox(null),
        e.setSelectedLoopNoteIds([w.id]),
        e.previewComposerGesture({
          trackId: A.id,
          channelIndex: y.channelIndex,
          note: w,
          statusLabel: "Grid step previewed."
        }));
    },
    o = (/** @type {Xen.ClientPoint} */ g) => {
      const y = e.clipComposerRef.current
          ? wx(e.clipComposerRef.current, g.clientX, g.clientY, e.loopComposer, {
              lockTrackEditing: e.lockTrackEditing,
              materialFragmentPrepActive: e.materialFragmentPrepActive
            })
          : null,
        x = e.composerDragRef.current;
      __mlNoteClip.hover(e.loopComposer, x ? null : y);
      if (!y) {
        (e.setComposerHover({ stepIndex: null, gridStep: null }),
          e.setShowChordGhost(!1),
          e.setDenseOverlapWarning(null));
        return;
      }
      if (!x)
        if (y.note)
          if (y.note.pendingPitchAnchor)
            (e.clipComposerRef.current?.setAttribute(
              "title",
              y.note.carrierTransfer?.mode === "scattered"
                ? "Scattered: drag horizontally to shift the whole figure in time; vertically to anchor pitch."
                : sP
            ),
              e.setComposerCursor("grab"));
          else {
            e.clipComposerRef.current?.removeAttribute("title");
            const A =
                y.noteRect ??
                og(e.loopComposer, y.note, y.geometry.lineLayout, {
                  gutterW: y.geometry.gutterW,
                  cellW: y.geometry.cellW,
                  scrollStart: y.geometry.scrollStart,
                  visibleSteps: y.geometry.visibleSteps
                }),
              M = Math.max(10, A.handleW + 4),
              v = y.x - A.x < M || A.x + A.w - y.x < M;
            e.setComposerCursor(v ? "ew-resize" : "grab");
          }
        else
          (e.clipComposerRef.current?.removeAttribute("title"),
            e.setComposerCursor(
              y.inGutter ? (y.inLineGrab ? "pointer" : "grab") : y.inGrid ? "grab" : "crosshair"
            ));
      if (
        (e.setComposerHover({ stepIndex: y.channelIndex, gridStep: y.inGrid ? y.gridUnit : null }),
        e.setShowChordGhost(!!g.shiftKey && y.inGrid && !y.note && !x),
        y.inGrid)
      ) {
        const A = uE(e.loopComposer, y.channelIndex, y.gridUnit);
        e.setDenseOverlapWarning(
          A >= 3
            ? {
                stepId: e.loopComposer.pitchSteps[y.channelIndex]?.id ?? `step-${y.channelIndex}`,
                gridStep: Math.round(y.gridUnit),
                count: A
              }
            : null
        );
      } else e.setDenseOverlapWarning(null);
      if (x) {
        if (x.type === "line-drag") {
          if (x.originPitchIndex == null || x.pointerStartY == null) return;
          const A = x.originPitchIndex,
            M = x.pointerStartY - y.y;
          if (!x.moved && Math.hypot((x.pointerStartX ?? y.x) - y.x, M) < 4) return;
          if (!x.moved) e.setComposerCursor("ns-resize");
          x.moved = true;
          const v = Math.max(-240, Math.min(240, Math.round(M * 2)));
          let w = "";
          (e.mutateLoopComposer(
            (/** @type {Xen.LoopComposer} */ R) => {
              const k = R.pitchLines[A],
                I = R.pitchSteps[A];
              (k &&
                ((k.offsetCents = Math.max(-240, Math.min(240, (x.offsetCents ?? 0) + v))),
                (w = CM(k))),
                I && (I.offsetCents = k?.offsetCents ?? I.offsetCents));
            },
            void 0,
            { history: !1 }
          ),
            w && e.setStatus(`Pitch line: ${w}`));
          return;
        }
        if (x.type === "guide-drag") {
          if (x.guideStartBeat == null) return;
          const A = Li(e.loopComposer),
            M = y.rawUnit / A,
            v = Math.max(1, e.loopComposer.beatsPerBar || 4);
          if (x.guideRepeatPerBar === !1 && x.guideId) {
            const k = Math.max(0.1, Math.min(Math.max(0.1, e.loopComposer.bars * v - 0.1), M));
            (e.mutateLoopComposer(
              (I) => {
                I.timeGuideMarkers = ni(I).map((E) =>
                  E.id === x.guideId ? { ...E, beat: k, repeatPerBar: !1 } : { ...E }
                );
              },
              void 0,
              { history: !1 }
            ),
              e.setStatus(`Cut marker free: ${k.toFixed(2)} beats`));
            return;
          }
          if (x.guideGroupIndex == null) return;
          const w = x.guideStartBeat - Math.floor(x.guideStartBeat / v) * v,
            R = Math.max(0.1, Math.min(v - 0.1, w + (M - x.guideStartBeat)));
          (e.mutateLoopComposer(
            (/** @type {Xen.LoopComposer} */ k) => {
              const I = Math.max(1, k.beatsPerBar || 4);
              k.timeGuideMarkers = ni(k).map((E) => {
                if (E.kind !== "guide") return { ...E };
                const F = /guide-(\d+)-(\d+)/.exec(E.id);
                if ((F ? Number(F[2]) : 0) !== x.guideGroupIndex) return { ...E };
                const B = Math.floor(E.beat / I);
                return { ...E, beat: B * I + R, repeatPerBar: !0 };
              });
            },
            void 0,
            { history: !1 }
          ),
            e.setStatus(`Guide marker: ${R.toFixed(2)} beats in the bar`));
          return;
        }
        if (x.type === "box-select") {
          if (!y.inGrid) return;
          const A = dE({
            anchorUnit: x.boxAnchorStep ?? y.rawUnit,
            headUnit: y.rawUnit,
            anchorChannelIndex: x.boxAnchorStepIndex ?? y.channelIndex,
            headChannelIndex: y.channelIndex
          });
          ((x.lastBox = A),
            e.setComposerSelectionBox(A),
            x.clipCapture
              ? __mlNoteClip.liveMark(e, A)
              : e.refreshSelectionFromBox(A, !!g.shiftKey));
          return;
        }
        if (x.type === "paint") {
          if (!y.inGrid || !x.paintTrackId) return;
          const A = `${x.paintTrackId}:${y.channelIndex}:${y.rawUnit.toFixed(2)}`;
          if (x.lastPaintSignature === A) return;
          ((x.lastPaintSignature = A),
            n(y.channelIndex, Ed(e.loopComposer, y.rawUnit, y.geometry.cellW), x.paintTrackId));
          return;
        }
        if (x.type === "group-move") {
          __mlNoteClip.dragMove(e, x, y);
          return;
        }
        if (
          x.noteId &&
          (e.mutateLoopComposer(
            (/** @type {Xen.LoopComposer} */ A) => {
              const M = A.notes.find((w) => w.id === x.noteId);
              if (!M) return;
              const v = Xa(A);
              if (x.type === "note-move")
                if (x.pitchAnchorOnly && x.pitchAnchorTrackId) {
                  const w = x.pitchAnchorOffsets ?? {};
                  if (x.pitchTimeFigure) __xenScatteredApplyPendingTimeShift(A, x, g.clientX);
                  A.notes.forEach((/** @type {Xen.ComposerNote} */ R) => {
                    if (__mlGK(R) !== x.pitchAnchorTrackId || !R.pendingPitchAnchor) return;
                    const k = w[R.id] ?? 0,
                      I = Math.max(0, Math.min(A.pitchLines.length - 1, y.channelIndex + k));
                    ((R.channelIndex = I), (R.lineId = A.pitchLines[I]?.id ?? R.lineId), pr(A, R));
                  });
                } else {
                  const w = y.rawUnit - (x.grabOffsetUnits ?? 0),
                    R = U$(A, w),
                    k = Math.max(0, v - yr(A, M));
                  ((M.startUnit = Math.max(0, Math.min(k, R))),
                    (M.channelIndex = y.channelIndex),
                    (M.lineId = A.pitchLines[y.channelIndex]?.id ?? M.lineId));
                }
              else if (x.type === "note-resize-start") {
                const w = yr(A, M),
                  R = x.anchorEndUnit ?? (x.startStep ?? cn(A, M)) + (x.lengthSteps ?? yr(A, M)),
                  k = Math.max(0, Math.min(R - 0.125, y.rawUnit));
                ((M.startUnit = k), (M.durationUnits = nl(R - k)), E_(M, w, M.durationUnits));
              } else if (x.type === "note-resize-end") {
                const w = yr(A, M),
                  R = x.anchorStartUnit ?? x.startStep ?? cn(A, M),
                  k = Math.max(R + 0.125, y.rawUnit);
                ((M.startUnit = R),
                  (M.durationUnits = nl(Math.min(v - R, k - R))),
                  E_(M, w, M.durationUnits));
              }
              pr(A, M);
            },
            void 0,
            { history: !1 }
          ),
          x.type === "note-move")
        ) {
          const A = e.loopComposer.notes.find((M) => M.id === x.noteId) ?? null;
          if (x.pitchAnchorOnly && A && fs(A)) {
            const M = { ...A, channelIndex: y.channelIndex, pendingPitchAnchor: !1 };
            ((M.anchorHz = eF(e.loopComposer, M)),
              e.previewComposerGesture({
                trackId: A.trackId,
                channelIndex: y.channelIndex,
                note: M,
                onlyOnChange: !0,
                statusLabel: `Raw Anchor grip level previewed · ${M.anchorHz.toFixed(2)} Hz`
              }));
          } else
            x.pitchAnchorOnly ||
              e.previewComposerGesture({
                trackId: A?.trackId ?? e.loopComposer.selectedTrackId,
                channelIndex: y.channelIndex,
                note: A ? { ...A, channelIndex: y.channelIndex } : null,
                onlyOnChange: !0,
                statusLabel: "Grid step previewed."
              });
        }
      }
    },
    i = (/** @type {Xen.ClientPoint} */ g) => {
      o({ clientX: g.clientX, clientY: g.clientY, shiftKey: g.shiftKey });
    },
    s = (/** @type {Xen.MouseInput} */ g) => {
      (g.preventDefault(), r());
      if (performance.now() - __mlLastRightClickAtRef.current < 350) return;
      const y = e.clipComposerRef.current
        ? wx(e.clipComposerRef.current, g.clientX, g.clientY, e.loopComposer, {
            lockTrackEditing: e.lockTrackEditing,
            materialFragmentPrepActive: e.materialFragmentPrepActive
          })
        : null;
      if (
        y?.inHeader &&
        y.headerGuide &&
        e.materialFragmentPrepActive &&
        eh(e.loopComposer, y.headerGuide)
      ) {
        const A = y.headerGuide;
        e.mutateLoopComposer((M) => {
          M.timeGuideMarkers = ni(M).filter((v) => v.id !== A.id);
        }, "Cut marker removed.");
        return;
      }
      if (y?.note) {
        const x = y.note;
        (e.setSelectedLoopNoteIds((A) => A.filter((M) => M !== x.id)),
          e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ A) => {
            ((A.notes = A.notes.filter((M) => M.id !== x.id)),
              A.selectedNoteId === x.id && (A.selectedNoteId = null),
              YM(A));
          }, "Note removed."));
        return;
      }
      if (y?.inGrid) {
        __mlPlayFromPoint(y.rawUnit);
      }
    },
    {
      handleLoopComposerWheel: l,
      startComposerViewportDrag: c,
      jumpComposerViewportToPointer: d,
      startComposerVerticalViewportDrag: p,
      jumpComposerVerticalViewportToPointer: f,
      handleComposerViewportPointerMove: b
    } = TUe({
      clipComposerRef: e.clipComposerRef,
      composerOverviewRef: e.composerOverviewRef,
      composerVerticalOverviewRef: e.composerVerticalOverviewRef,
      composerViewportDragRef: e.composerViewportDragRef,
      composerVerticalViewportDragRef: e.composerVerticalViewportDragRef,
      loopComposer: e.loopComposer,
      mutateLoopComposer: e.mutateLoopComposer
    });
  return (
    P.useEffect(() => {
      const g = (/** @type {Xen.ClientPoint} */ M) => {
          b(M) ||
            (e.composerDragRef.current &&
              o({ clientX: M.clientX, clientY: M.clientY, shiftKey: M.shiftKey }));
        },
        y = (M) => {
          (e.composerDragRef.current ||
            e.composerViewportDragRef.current ||
            e.composerVerticalViewportDragRef.current) &&
            r(M);
        },
        x = () => {
          r();
        },
        A = () => {
          document.hidden && r();
        };
      const hasPtr = typeof PointerEvent === "function";
      return (
        hasPtr
          ? (window.addEventListener("pointermove", g), window.addEventListener("pointerup", y))
          : (window.addEventListener("mousemove", g), window.addEventListener("mouseup", y)),
        window.addEventListener("pointercancel", y),
        window.addEventListener("blur", x),
        document.addEventListener("visibilitychange", A),
        document.addEventListener("xensonar:melodic-navigator-end", y),
        () => {
          (hasPtr
            ? (window.removeEventListener("pointermove", g),
              window.removeEventListener("pointerup", y))
            : (window.removeEventListener("mousemove", g),
              window.removeEventListener("mouseup", y)),
            window.removeEventListener("pointercancel", y),
            window.removeEventListener("blur", x),
            document.removeEventListener("visibilitychange", A),
            document.removeEventListener("xensonar:melodic-navigator-end", y));
        }
      );
    }, [
      e.composerDragRef,
      e.composerViewportDragRef,
      e.composerVerticalViewportDragRef,
      b,
      e.loopComposer,
      e.lockTrackEditing,
      e.autoZoomOnDenseOverlap,
      e.selectedLoopNoteIds,
      e.chordVoicing,
      e.chordStrumSteps,
      e.chordVelocitySlope,
      e.mutateLoopComposer,
      e.refreshSelectionFromBox,
      e.previewComposerGesture,
      e.setSelectedLoopNoteIds,
      e.setComposerSelectionBox,
      e.setComposerHover,
      e.setComposerCursor,
      e.setShowChordGhost,
      e.setDenseOverlapWarning,
      e.setStatus
    ]),
    {
      releaseComposerInteractions: r,
      handleLoopComposerDown: a,
      handleLoopComposerMove: i,
      handleLoopComposerContextMenu: s,
      handleLoopComposerWheel: l,
      startComposerViewportDrag: c,
      jumpComposerViewportToPointer: d,
      startComposerVerticalViewportDrag: p,
      jumpComposerVerticalViewportToPointer: f
    }
  );
}
function NUe(e) {
  return {
    onPreviewTrackInstrumentSelection: e.previewTrackInstrumentSelection,
    onPreviewEnabledTracks: (t) =>
      void e.startEnabledTracksPreview(
        t && Number.isFinite(t.startStep) ? { startStep: t.startStep } : void 0
      ),
    onPreviewSelectedNote: (t) => void e.startComposerPreviewMode("selected-note", t),
    onStopEnabledTracksPreview: () => e.stopAllForge2Preview("Active instrument preview stopped.")
  };
}
function OUe(/** @type {Xen.Props<'mutateLoopComposer' | 'loopComposer'>} */ e) {
  return {
    onSelectTrack: (t) =>
      e.mutateLoopComposer(
        (/** @type {Xen.LoopComposer} */ n) => {
          ((n.selectedTrackId = t),
            (n.selectedNoteId = n.notes.find((r) => r.trackId === t)?.id ?? null),
            n.activeTrackIds.includes(t) || n.activeTrackIds.push(t));
        },
        void 0,
        { history: !1 }
      ),
    onLoopCanvasMouseMove: (t) => {
      e.composerDragRef.current || e.handleLoopComposerMove(t);
    },
    onLoopCanvasMouseUp: (event) => e.releaseComposerInteractions(event),
    onLoopCanvasMouseLeave: () => {
      (__mlNoteClip.hover(e.loopComposer, null),
        e.setComposerHover({ stepIndex: null, gridStep: null }),
        e.setDenseOverlapWarning(null),
        e.setShowChordGhost(!1),
        e.setComposerCursor("grab"),
        e.composerDragRef.current?.type !== "box-select" && e.setComposerSelectionBox(null));
    }
  };
}
function _Ue(/** @type {Xen.Props<'mutateLoopComposer'>} */ e) {
  return {
    onJumpHorizontalOverview: e.jumpComposerViewportToPointer,
    onStartHorizontalOverviewDrag: e.startComposerViewportDrag,
    onJumpVerticalOverview: e.jumpComposerVerticalViewportToPointer,
    onStartVerticalOverviewDrag: e.startComposerVerticalViewportDrag,
    onResetVerticalOverview: () =>
      e.mutateLoopComposer(
        (t) => {
          ((t.zoomY = 1), (t.scrollY = 0));
        },
        void 0,
        { history: !1 }
      ),
    onResetLoopZoom: () =>
      e.mutateLoopComposer(
        (t) => {
          ((t.zoom = 1), (t.scrollX = 0), (t.zoomY = 1), (t.scrollY = 0));
        },
        void 0,
        { history: !1 }
      ),
    onZoomXChange: (t) =>
      e.mutateLoopComposer(
        (n) => {
          n.zoom = t;
        },
        void 0,
        { history: !1 }
      ),
    onScrollXChange: (t) =>
      e.mutateLoopComposer(
        (n) => {
          n.scrollX = t;
        },
        void 0,
        { history: !1 }
      ),
    onZoomYChange: (t) =>
      e.mutateLoopComposer(
        (n) => {
          n.zoomY = t;
        },
        void 0,
        { history: !1 }
      ),
    onScrollYChange: (t) =>
      e.mutateLoopComposer(
        (n) => {
          n.scrollY = t;
        },
        void 0,
        { history: !1 }
      )
  };
}
function zUe(/** @type {Xen.Props<'mutateLoopComposer'>} */ e) {
  return {
    onActivePitchOffsetChange: (t) =>
      e.mutateLoopComposer(
        (/** @type {Xen.LoopComposer} */ n) => {
          const r = n.pitchSteps[e.activeLoopPitchIndex],
            a = n.pitchLines[e.activeLoopPitchIndex];
          (r && (r.offsetCents = t), a && (a.offsetCents = t));
        },
        void 0,
        { history: !1 }
      ),
    onResetActivePitchOffset: () =>
      e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ t) => {
        const n = t.pitchSteps[e.activeLoopPitchIndex],
          r = t.pitchLines[e.activeLoopPitchIndex];
        (n && (n.offsetCents = 0), r && (r.offsetCents = 0));
      }),
    onBeatsPerBarChange: (t) =>
      e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ n) => {
        ((n.beatsPerBar = t),
          (n.timeGuideMarkers = e.createDefaultLoopTimeGuides(
            n.bars,
            n.beatsPerBar,
            n.segmentCount
          )),
          (n.notes = n.notes.map((r) => e.syncLoopNoteToState(n, { ...r }))));
      }),
    onAutoZoomChange: e.setAutoZoomOnDenseOverlap,
    onLockTrackEditingChange: e.setLockTrackEditing,
    onChordVoicingChange: e.setChordVoicing,
    onChordStrumStepsChange: e.setChordStrumSteps,
    onChordVelocitySlopeChange: e.setChordVelocitySlope,
    onFreezeSelectedNoteToSample: () => void e.freezeSelectedLoopNoteToSample()
  };
}
function jUe(e) {
  return {
    onDrumPatternChange: e.showPresetDrumPattern,
    onSelectDrumLane: e.setSelectedDrumLaneId,
    onDrumKitChange: (t) => e.setGrooveMachine((n) => ({ ...n, drumKit: fg(t) })),
    onDrumLaneKitChange: (t, n) =>
      e.setGrooveMachine((r) => ({ ...r, drumLaneKitOverrides: qG(r.drumLaneKitOverrides, t, n) })),
    onDrumLaneLevelChange: (t, n) =>
      e.setGrooveMachine((r) => ({
        ...r,
        drumLaneSettings: { ...r.drumLaneSettings, [t]: { ...r.drumLaneSettings[t], level: n } }
      })),
    onDrumLaneDecayChange: (t, n) =>
      e.setGrooveMachine((r) => ({
        ...r,
        drumLaneSettings: { ...r.drumLaneSettings, [t]: { ...r.drumLaneSettings[t], decay: n } }
      })),
    onDrumLanePanChange: (t, n) =>
      e.setGrooveMachine((r) => ({
        ...r,
        drumLaneSettings: { ...r.drumLaneSettings, [t]: { ...r.drumLaneSettings[t], pan: n } }
      })),
    onDrumLaneChokeGroupChange: (t, n) =>
      e.setGrooveMachine((r) => ({
        ...r,
        drumLaneSettings: {
          ...r.drumLaneSettings,
          [t]: { ...r.drumLaneSettings[t], chokeGroup: n }
        }
      })),
    onDrumBarsChange: e.handleDrumBarsChange,
    onDrumSegmentsPerBarChange: e.handleDrumSegmentsChange,
    onResetDrumToPreset: e.resetDrumComputerToPreset,
    onRandomizeDrum: e.randomizeDrumComputer,
    onClearDrum: e.clearDrumComputer,
    onPreviewDrum: () => void e.startDrumPreview("none"),
    onStopDrumPreview: () => e.stopAllForge2Preview("Drum-Vorschau gestoppt."),
    onSendDrumToXensonar: () => void e.exportDrumComputerToXensonar(),
    onDrumCanvasMouseDown: e.handleDrumComputerDown,
    onStartDrumNavigatorDrag: e.startDrumNavigatorDrag,
    onResetDrumViewport: () => e.setDrumViewport({ startRatio: 0, endRatio: 1 })
  };
}
function GUe(/** @type {Xen.Props<'loopComposer' | 'mutateLoopComposer'>} */ e) {
  return {
    onMutateLoopComposer: e.mutateLoopComposer,
    onSetLoopTrackInstrumentPreset: e.setLoopTrackInstrumentPreset,
    onUploadMelodicSamples: e.uploadMelodicSamples,
    onImportSpectralSelectionAsMelodicSample: e.importSpectralSelectionAsMelodicSample,
    onDeleteMelodicSample: e.deleteMelodicSample,
    onRenameMelodicSample: e.renameMelodicSample,
    onUpdateMelodicSampleBaseHz: e.updateMelodicSampleBaseHz,
    onPreviewMelodicSampleReferencePitch: e.previewMelodicSampleReferencePitch,
    onSetMelodicSampleTempoProfile: e.setMelodicSampleTempoProfile,
    onPreviewMelodicSampleTempoProfile: e.previewMelodicSampleTempoProfile,
    onUpdateMelodicSampleEnvelope: e.updateMelodicSampleEnvelope,
    onImportMaterialToMelodicLoop: e.importMaterialEntryIntoMelodicLoop,
    onFragmentMaterialBaseSelection: e.fragmentSelectedMaterialBaseNote,
    onLoadMelodicProject: e.loadMelodicProject,
    onComposeFromScratch: e.composeMelodicFromScratch,
    onSaveMelodicProject: e.saveMelodicProject,
    onDeleteMelodicProject: e.deleteMelodicProject,
    onExportWorkspaceArchive: () => {
      e.exportMelodicWorkspaceArchive();
    },
    onImportWorkspaceArchive: e.requestMelodicWorkspaceImport,
    onToggleTrackEnabled: e.toggleLoopTrackEnabled,
    onApplyTrackPatternPreset: e.applyTrackPatternPreset,
    onResetTrackPattern: e.resetTrackPattern,
    onOnlyYouTrack: e.onlyYouTrack,
    onShiftPitchWindow: e.shiftPitchWindow,
    onLoopBarsChange: e.handleLoopBarsChange,
    onLoopSegmentCountChange: e.handleLoopSegmentCountChange,
    onLoopCanvasWheel: e.handleLoopComposerWheel,
    onLoopCanvasMouseDown: e.handleLoopComposerDown,
    onLoopCanvasContextMenu: e.handleLoopComposerContextMenu,
    ...NUe(e),
    ...OUe(e),
    ..._Ue(e),
    ...zUe(e)
  };
}
function HUe(e) {
  return {
    onMaterialNameChange: (t) => e.setMaterialExport((n) => ({ ...n, name: t })),
    onMaterialRoleChange: (t) => e.setMaterialExport((n) => ({ ...n, role: t })),
    onMaterialBpmChange: (t) =>
      e.setMaterialExport((n) => ({ ...n, bpm: Math.max(40, Math.min(320, t || 108)) })),
    onMaterialBarsChange: (t) => e.setMaterialExport((n) => ({ ...n, bars: e.clampBars(t || 4) })),
    onRootFollowPreferredChange: (t) =>
      e.setMaterialExport((n) => ({ ...n, rootFollowPreferred: t })),
    onUndo: e.performActiveUndo,
    onRedo: e.performActiveRedo,
    onStartMaterialGroovePreview: () => void e.startMaterialGroovePreview(!0),
    onSendMelodicLoopToXensonar: (preferRoot) => void e.handleLoopComposerExport(preferRoot),
    onSendToSpectralForge: () => void e.handleLoopComposerExportToForge1(),
    onSendRawToAudioImport: () => void e.handleLoopComposerSendRawToAudioImport(),
    onSendDirectSourceToXensonar: () => void e.handleExport("source-direct")
  };
}
function VUe(e) {
  return { ...e.state, ...e.refs, ...e.actions };
}
function WUe(e) {
  return { ...e.state, ...e.refs, ...e.actions };
}
function qUe(e) {
  return { ...e.state, ...e.actions };
}
function QUe(e) {
  return { ...e.header, ...e.drum, ...e.melodic, ...e.material };
}
function UUe({
  logicView: e,
  currentDrumPatternLabel: t,
  currentDrumKitLabel: n,
  currentMelodicPresetLabel: r,
  drumState: a,
  drumRefs: o,
  drumActions: i,
  melodicState: s,
  melodicRefs: l,
  melodicActions: c,
  materialState: d,
  materialActions: p
}) {
  return QUe({
    header: {
      logicView: e,
      currentDrumPatternLabel: t,
      currentDrumKitLabel: n,
      currentMelodicPresetLabel: r
    },
    drum: VUe({ state: a, refs: o, actions: jUe({ ...i }) }),
    melodic: WUe({
      state: s,
      refs: l,
      actions: GUe({ ...c, activeLoopPitchIndex: s.activeLoopPitchIndex })
    }),
    material: qUe({ state: d, actions: HUe({ ...p, clampBars: Da }) })
  });
}
function $Ue(/** @type {Xen.KeyInput} */ e) {
  const t = e.key.toLowerCase(),
    n = e.code;
  return (
    t === "escape" ||
    t === "enter" ||
    t === "r" ||
    t === "arrowright" ||
    t === "arrowleft" ||
    t === "arrowup" ||
    t === "arrowdown" ||
    n === "KeyQ" ||
    n === "KeyE" ||
    t === "q" ||
    t === "e"
  );
}
function XUe(/** @type {Xen.Props<'stampData' | 'setStatus'>} */ e) {
  const t = (/** @type {Xen.KeyInput} */ n, r) => {
    if (e.activeTool !== "stamp" || !$Ue(n)) return !1;
    const a = n.target;
    if (yUe(a)) return !1;
    const o = e.forgeRootRef.current,
      i =
        e.forgeHotkeyScopeActiveRef.current ||
        (!!o && !!a && o.contains(a)) ||
        (!!o && !!document.activeElement && o.contains(document.activeElement));
    if ((r === "strict" && !i) || (r === "fallback" && !e.forgeHotkeyScopeActiveRef.current))
      return !1;
    const s = n.key.toLowerCase(),
      l = n.code;
    if ((n.preventDefault(), n.stopPropagation(), s === "escape"))
      return (
        e.isStampSelectingRef.current
          ? ((e.isStampSelectingRef.current = !1),
            e.setStampSelStart(null),
            (e.stampSelEndRef.current = null),
            e.setStampPhase(e.stampData ? "stamping" : "idle"),
            e.setStatus("Stamp selection cancelled."))
          : e.setStampPhase(e.stampData ? "stamping" : "idle"),
        !0
      );
    if (s === "r")
      return (e.setStampPhase("selecting"), e.setStatus("Stamp set to rectangle capture."), !0);
    if (s === "enter" && e.stampData)
      return (e.setStampPhase("stamping"), e.setStatus("Stamp set to placement."), !0);
    if (l === "KeyQ" || s === "q") return (e.setStampRotation((c) => c - Math.PI / 32), !0);
    if (l === "KeyE" || s === "e") return (e.setStampRotation((c) => c + Math.PI / 32), !0);
    if (s === "arrowright") {
      const c = e.getStampArrowDelta(n, s);
      return (e.setStampScaleX((d) => Math.min(4, d + c)), !0);
    }
    if (s === "arrowleft") {
      const c = e.getStampArrowDelta(n, s);
      return (e.setStampScaleX((d) => Math.max(0.2, d - c)), !0);
    }
    if (s === "arrowup") {
      const c = e.getStampArrowDelta(n, s);
      return (e.setStampScaleY((d) => Math.min(4, d + c)), !0);
    }
    if (s === "arrowdown") {
      const c = e.getStampArrowDelta(n, s);
      return (e.setStampScaleY((d) => Math.max(0.2, d - c)), !0);
    }
    return !1;
  };
  return (
    P.useEffect(() => {
      const n = (r) => {
        t(r, "strict");
      };
      return (
        window.addEventListener("keydown", n, !0),
        () => window.removeEventListener("keydown", n, !0)
      );
    }),
    P.useEffect(() => {
      const n = (r) => {
        const a = r.key.toLowerCase();
        a in e.stampArrowHoldRef.current && delete e.stampArrowHoldRef.current[a];
      };
      return (window.addEventListener("keyup", n), () => window.removeEventListener("keyup", n));
    }),
    P.useEffect(() => {
      const n = e.canvasRef.current;
      if (!n) return;
      const r = (/** @type {Xen.WheelInput} */ a) => {
        if (
          (a.preventDefault(),
          a.stopPropagation(),
          e.activeTool !== "stamp" || e.stampPhase !== "stamping" || !e.stampData)
        )
          return;
        const o = a.deltaY < 0 ? 1.085 : 1 / 1.085;
        (e.setStampScaleX((i) => Math.max(0.2, Math.min(4, i * o))),
          e.setStampScaleY((i) => Math.max(0.2, Math.min(4, i * o))));
      };
      return (
        n.addEventListener("wheel", r, { passive: !1 }),
        () => n.removeEventListener("wheel", r)
      );
    }, [e.canvasRef, e.activeTool, e.stampPhase, e.stampData, e.setStampScaleX, e.setStampScaleY]),
    { handleStampTransformKey: t }
  );
}
function YUe({
  activeWorkspace: e,
  hideTopLogicSwitch: t,
  logicView: n,
  currentDrumPatternLabel: r,
  currentDrumKitLabel: a,
  currentMelodicPresetLabel: o,
  onSelectLogicView: i,
  onBack: s,
  fileInputRef: l,
  onImportFile: c
}) {
  return t
    ? null
    : u.jsxs("div", {
        className:
          "flex flex-wrap items-start justify-between gap-3 border border-neutral-800 bg-neutral-950/70 p-3",
        children: [
          e === "microtonal-logic" && !t
            ? u.jsx(SQe, {
                logicView: n,
                currentDrumPatternLabel: r,
                currentDrumKitLabel: a,
                currentMelodicPresetLabel: o,
                onSelectLogicView: i
              })
            : u.jsx("div", { className: "text-sm text-neutral-200", children: "SyntheticForge" }),
          u.jsxs("div", {
            className: "flex gap-2",
            children: [
              u.jsx("button", {
                type: "button",
                onClick: s,
                className:
                  "border border-neutral-700 px-3 py-1.5 text-neutral-300 hover:bg-neutral-900",
                children: "← Back to Xensonar"
              }),
              u.jsx("input", {
                ref: l,
                type: "file",
                accept: "audio/*,image/*",
                className: "hidden",
                onChange: (d) => {
                  const p = d.target.files?.[0];
                  (p && c(p), (d.currentTarget.value = ""));
                }
              })
            ]
          })
        ]
      });
}
function JUe({ activeWorkspace: e }) {
  return e !== "wave-material"
    ? null
    : u.jsxs(u.Fragment, {
        children: [
          u.jsx("div", {
            className: "grid gap-3 lg:grid-cols-[minmax(0,1fr)_26rem]",
            children: u.jsx("div", {
              className:
                "rounded border border-neutral-800 bg-neutral-950/40 p-3 text-xs text-neutral-400",
              children:
                "This archived wave/image area remains in the code for reference only and is not currently exposed directly in SyntheticForge."
            })
          }),
          u.jsx("div", {
            className: "space-y-3",
            children: u.jsx("div", {
              className: "space-y-3 border border-neutral-800 bg-neutral-950/70 p-3",
              children: u.jsx("div", {
                className:
                  "rounded border border-neutral-800 bg-neutral-950/40 p-3 text-xs text-neutral-400",
                children:
                  "The archived wave/image tools remain in the ZIP for reference only and are not currently exposed directly in SyntheticForge."
              })
            })
          })
        ]
      });
}
// Sidebranch P3 from P1: native Wheel melody -> canonical Melodic editor, or the SAME
// non-Nodal D9e / $9e handoff used by Melodic Loop's 'Send to Spectral Forge'.
