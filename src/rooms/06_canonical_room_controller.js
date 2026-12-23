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
function AUe(e) {
  const [t, n] = P.useState(() => e.loopComposer),
    [r, a] = P.useState(() => e.loopPatternVariants),
    [o, i] = P.useState(() => e.loopPatternLinks),
    [s, l] = P.useState(() => j7()),
    [c, d] = P.useState(() => e.selectedMelodicProjectId),
    [p, f] = P.useState([]),
    [b, g] = P.useState(() => e.autoZoomOnDenseOverlap),
    [y, x] = P.useState(() => e.lockTrackEditing),
    [A, M] = P.useState(() => e.chordVoicing),
    [v, w] = P.useState(() => e.chordStrumSteps),
    [R, k] = P.useState(() => e.chordVelocitySlope),
    [I, E] = P.useState(null),
    [F, L] = P.useState(null),
    [T, _] = P.useState(!1),
    __phBusRef = P.useRef(null);
  if (!__phBusRef.current) {
    const subs = new Set();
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
    O = P.useCallback((val) => __phBusRef.current.set(val), []),
    __selPhRef = P.useRef(null),
    G = P.useCallback((val) => {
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
function wUe(e) {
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
    s = (p, f) => {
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
function CUe(e, t, n, r) {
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
function kUe(e, t, n) {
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
function PUe(e, t, n) {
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
function IUe(e, t, n, r) {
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
function EUe(e, t, n) {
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
function FUe(e, t, n) {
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
function TUe(e) {
  return {
    handleLoopComposerWheel: (s) => {
      s.preventDefault();
      const l = e.clipComposerRef.current ? mD(e.clipComposerRef.current, e.loopComposer) : null,
        c = e.clipComposerRef.current;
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
    startComposerViewportDrag: (s, l) => {
      const c = CUe(e.composerOverviewRef.current, e.loopComposer, l, s.clientX);
      c && ((e.composerViewportDragRef.current = c), s.preventDefault(), s.stopPropagation());
    },
    jumpComposerViewportToPointer: (s) => {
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
    startComposerVerticalViewportDrag: (s, l) => {
      const c = IUe(e.composerVerticalOverviewRef.current, e.loopComposer, l, s.clientY);
      c &&
        ((e.composerVerticalViewportDragRef.current = c), s.preventDefault(), s.stopPropagation());
    },
    jumpComposerVerticalViewportToPointer: (s) => {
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
    handleComposerViewportPointerMove: (s) => {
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
function BUe(e, t, n) {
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
function __xenScatteredPendingTimeFigure(composer, selected, pointerClientX, pixelPerUnit) {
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
    (note) =>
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
function __xenScatteredApplyPendingTimeShift(composer, drag, clientX) {
  const figure = drag?.pitchTimeFigure ?? drag;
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
function DUe(e) {
  __mlNoteClip.bind(e);
  const __mlLastRightClickAtRef = P.useRef(0),
    __mlPlayFromPoint = (rawUnit) => {
      const totalSteps = Math.max(1, Xa(e.loopComposer)),
        targetStep = Math.max(
          0,
          Math.min(totalSteps - 0.001, Number.isFinite(rawUnit) ? rawUnit : 0)
        );
      if (S9e() && !b9e()?.drumPreviewOnly) {
        (v9e(targetStep), e.setStatus(`Playhead set to ${targetStep.toFixed(2)}.`));
      } else void e.startEnabledTracksPreview?.({ startStep: targetStep });
    },
    t = (g) => {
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
          fs(A)
            ? "Raw Audio anchor set. This grip level plays the raw audio unchanged; normal dragging remains active."
            : "Import anchor set. Normal dragging remains active."
        );
      }
    },
    n = (g, y, x) => {
      let A = "";
      (e.mutateLoopComposer(
        (M) => {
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
        e.mutateLoopComposer((C) => {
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
    a = (g) => {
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
            e.mutateLoopComposer((k) => {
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
          e.mutateLoopComposer((R) => {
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
            (I) => {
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
          (e.setSelectedLoopNoteIds(k.map((I) => I.id)),
          e.mutateLoopComposer((I) => {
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
            (G) => {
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
                channelIndex: R.channelIndex,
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
        (e.mutateLoopComposer((I) => {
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
        anchorEndUnit: w.startUnit + w.durationUnits
      }),
        e.setComposerCursor("ew-resize"),
        e.mutateLoopComposer((R) => {
          (R.notes.push(pr(R, w)), (R.selectedNoteId = w.id));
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
    o = (g) => {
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
            (R) => {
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
            (k) => {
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
            (A) => {
              const M = A.notes.find((w) => w.id === x.noteId);
              if (!M) return;
              const v = Xa(A);
              if (x.type === "note-move")
                if (x.pitchAnchorOnly && x.pitchAnchorTrackId) {
                  const w = x.pitchAnchorOffsets ?? {};
                  if (x.pitchTimeFigure) __xenScatteredApplyPendingTimeShift(A, x, g.clientX);
                  A.notes.forEach((R) => {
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
    i = (g) => {
      o({ clientX: g.clientX, clientY: g.clientY, shiftKey: g.shiftKey });
    },
    s = (g) => {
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
          e.mutateLoopComposer((A) => {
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
      const g = (M) => {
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
function OUe(e) {
  return {
    onSelectTrack: (t) =>
      e.mutateLoopComposer(
        (n) => {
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
function _Ue(e) {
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
function zUe(e) {
  return {
    onActivePitchOffsetChange: (t) =>
      e.mutateLoopComposer(
        (n) => {
          const r = n.pitchSteps[e.activeLoopPitchIndex],
            a = n.pitchLines[e.activeLoopPitchIndex];
          (r && (r.offsetCents = t), a && (a.offsetCents = t));
        },
        void 0,
        { history: !1 }
      ),
    onResetActivePitchOffset: () =>
      e.mutateLoopComposer((t) => {
        const n = t.pitchSteps[e.activeLoopPitchIndex],
          r = t.pitchLines[e.activeLoopPitchIndex];
        (n && (n.offsetCents = 0), r && (r.offsetCents = 0));
      }),
    onBeatsPerBarChange: (t) =>
      e.mutateLoopComposer((n) => {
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
function GUe(e) {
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
function $Ue(e) {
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
function XUe(e) {
  const t = (n, r) => {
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
      const r = (a) => {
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
async function __xenApplyWheelMelodicHandoff(intent, api) {
  if (!intent || !["edit", "spectral"].includes(intent.route) || !intent.candidate?.composer)
    return false;
  const candidate = intent.candidate;
  const composer = $n(candidate.composer); // owned draft: never edit Wheel candidate by reference
  const variants = Bi(candidate.patternVariants),
    links = Di(candidate.patternLinks);
  api.patternVariantsRef.current = variants;
  api.patternLinksRef.current = links;
  api.setLoopComposer(composer);
  api.setLoopPatternVariants(variants);
  api.setLoopPatternLinks(links);
  api.setSelectedMelodicProjectId(null);
  api.setSelectedLoopNoteIds([]);
  api.setActiveWorkspace("microtonal-logic");
  api.applyLogicView("melodic");
  const material = {
    ...api.materialExport,
    bars: composer.bars,
    beatsPerBar: composer.beatsPerBar,
    bpm: 108,
    name: intent.name || "Wheel discovery"
  };
  api.setMaterialExport(material);
  if (intent.route === "spectral") {
    // Do not synthesize/render a WAV. Delegate to Melodic's existing carrier path.
    await $9e({
      loopComposer: composer,
      materialExport: material,
      onRequestModeChange: api.onRequestModeChange,
      setBusy: api.setBusy,
      setStatus: api.setStatus
    });
  } else {
    api.setStatus(
      "Wheel discovery opened in Melodic Loop · " +
        composer.tuning +
        " · " +
        composer.notes.length +
        " notes."
    );
  }
  return true;
}
// A Wheel navigation is complete only when the target is the actually displayed
// editor/station, not a hidden keep-alive subtree or a scroll position in Main Room.
function __xenWheelFocusDestination(route) {
  const selector = route === "edit" ? '[data-hotkey-scope="forge"]' : "#spectralforge-station-draw";
  let remaining = 24;
  const settle = () => {
    const target = document.querySelector(selector);
    if (
      target &&
      !target.closest('[aria-hidden="true"]') &&
      target.getBoundingClientRect().width > 80
    ) {
      target.scrollIntoView({ block: "start", behavior: "instant" });
      return;
    }
    if (--remaining > 0) requestAnimationFrame(settle);
  };
  requestAnimationFrame(settle);
}
function eKe({
  onBack: e,
  onRequestModeChange: t,
  externalLogicView: n,
  onExternalLogicViewChange: r,
  hideTopLogicSwitch: a = !1
}) {
  const [__mlDraggedNoteIds, __mlSetDraggedNoteIds] = P.useState(null),
    __mlStartPreviewRef = P.useRef(null);
  const [__mlDrumRevision, __mlSetDrumRevision] = P.useState(0),
    __mlLastSharedPattern = P.useRef(null);
  const [__mlNodalLibraryRevision, __mlSetNodalLibraryRevision] = P.useState(0);
  P.useEffect(() => {
    const listener = () => __mlSetNodalLibraryRevision((v) => v + 1);
    window.addEventListener("xensonar:nodal-library-changed", listener);
    return () => window.removeEventListener("xensonar:nodal-library-changed", listener);
  }, []);
  const [o] = P.useState(() => Oqe({ initialSession: EQ(), externalLogicView: n })),
    [i, s] = P.useState(() => o.materialExport),
    {
      rawSourceAsset: l,
      setRawSourceAsset: c,
      sourceAsset: d,
      setSourceAsset: p,
      bundle: f,
      setBundle: b,
      spectralData: g,
      setSpectralData: y,
      sourceView: x,
      setSourceView: A,
      secondaryView: M,
      setSecondaryView: v,
      viewBlend: w,
      setViewBlend: R,
      sourcePreviewMode: k,
      setSourcePreviewMode: I,
      playheadPosition: E,
      setPlayheadPosition: F,
      isPlaying: L,
      setIsPlaying: B,
      busy: O,
      setBusy: T,
      revision: _,
      setRevision: G,
      auditionView: j,
      auditionBlendAmount: N,
      selectedProjectId: W
    } = mUe(o),
    [V] = P.useState(() => o.activeTool),
    [U] = P.useState(() => o.brushSize),
    [H] = P.useState(() => o.intensity),
    [q] = P.useState(() => o.hardness),
    [K, Y] = P.useState(() => o.eraseMode),
    [J] = P.useState(() => o.morphMode),
    [Z, te] = P.useState(() => o.activeWorkspace),
    [X, Q] = P.useState(() => o.status),
    [ne, ee] = P.useState(() => o.logicView),
    [ie, de] = P.useState(0),
    oe = vUe({ externalLogicView: n, onExternalLogicViewChange: r, setLogicView: ee });
  xUe({ applyLogicView: oe, setActiveWorkspace: te, setMaterialImportRequestNonce: de });
  P.useEffect(() => {
    const failed = (event) => Q(String(event.detail));
    window.addEventListener("xensonar:melodic-error", failed);
    return () => window.removeEventListener("xensonar:melodic-error", failed);
  }, []);
  const [ue] = P.useState(() => o.synthMode),
    [fe] = P.useState(() => o.waveformMix),
    [he] = P.useState(null),
    {
      stampPresetId: re,
      stampData: le,
      setStampData: Ae,
      stampScaleX: ce,
      setStampScaleX: ge,
      stampScaleY: Ce,
      setStampScaleY: Re,
      stampRotation: se,
      setStampRotation: xe,
      stampFlipX: Be,
      setStampFlipX: Ie,
      stampFlipY: Qe,
      setStampFlipY: Ne,
      stampPhase: Ue,
      setStampPhase: Ye,
      stampSelStart: Ve,
      setStampSelStart: tt
    } = pUe(o),
    {
      selectionStartSec: dt,
      setSelectionStartSec: gt,
      selectionDurationSec: Ge,
      setSelectionDurationSec: Te,
      selectionDirty: rt,
      setSelectionDirty: lt,
      detailSelectionStartSec: ut,
      setDetailSelectionStartSec: at,
      detailSelectionDurationSec: qe,
      setDetailSelectionDurationSec: mt,
      detailSelectionDirty: It,
      setDetailSelectionDirty: Ct,
      detailViewportStartSec: St,
      setDetailViewportStartSec: At,
      detailViewportDurationSec: Et,
      setDetailViewportDurationSec: Se,
      detailZoom: be,
      detailOffset: ve,
      setDetailOffset: Je
    } = dUe(o),
    Oe = zQe({
      initialDrumComputer: o.drumComputer,
      initialDrumViewport: o.drumViewport,
      initialGrooveMachine: o.grooveMachine,
      materialExportName: i.name,
      setStatus: Q
    }),
    {
      liveEditRevision: __mlLiveDrumEditRevision,
      grooveMachine: Xe,
      setGrooveMachine: it,
      drumComputer: Ze,
      setDrumComputer: st,
      setDrumViewport: ht,
      selectedDrumLaneId: ft,
      setSelectedDrumLaneId: Ot,
      drumMarkerDragIndex: un,
      visibleDrumComputer: Xt,
      safeDrumViewport: hn,
      drumNavigatorHitRatios: fn,
      drumCanvasWidth: Ut,
      refs: { drumComputerRef: He, drumViewportWrapperRef: _e, drumNavigatorRef: ot },
      actions: kt
    } = Oe,
    {
      loopComposer: Ke,
      setLoopComposer: Mt,
      loopPatternVariants: Fe,
      setLoopPatternVariants: pt,
      loopPatternLinks: an,
      setLoopPatternLinks: Pt,
      savedMelodicProjects: Dn,
      setSavedMelodicProjects: er,
      selectedMelodicProjectId: tr,
      setSelectedMelodicProjectId: yn,
      melodicSampleEntries: Yt,
      setMelodicSampleEntries: Ca,
      autoZoomOnDenseOverlap: ta,
      setAutoZoomOnDenseOverlap: Ir,
      lockTrackEditing: Ja,
      setLockTrackEditing: ma,
      chordVoicing: Oo,
      setChordVoicing: cl,
      chordStrumSteps: ka,
      setChordStrumSteps: po,
      chordVelocitySlope: nr,
      setChordVelocitySlope: li,
      pendingImageImport: Ss,
      setPendingImageImport: xr,
      materialFragmentGuideSnapshot: pa,
      setMaterialFragmentGuideSnapshot: Ni,
      clipPreviewStep: ci,
      clipPreviewBus: __mlPhBus,
      setClipPreviewStep: Na,
      selectionLoopPreviewPlaying: ul,
      setSelectionLoopPreviewPlaying: ui,
      setSelectionLoopPreviewPlayheadSec: vs
    } = AUe(o),
    {
      composerHover: Oi,
      setComposerHover: je,
      selectedLoopNoteIds: Jt,
      setSelectedLoopNoteIds: Bt,
      composerSelectionBox: An,
      setComposerSelectionBox: Sn,
      showChordGhost: na,
      setShowChordGhost: qt,
      setDenseOverlapWarning: Kr,
      composerCursor: _i,
      setComposerCursor: wu
    } = jQe(o),
    Ru = ZUe,
    As = P.useRef(null),
    ho = P.useRef(!1),
    Cu = P.useRef(null),
    xs = P.useRef(null),
    zi = P.useRef(null),
    {
      audioPreviewRef: sm,
      selectionLoopPreviewCtxRef: ku,
      selectionLoopPreviewSourceRef: fh,
      selectionLoopPreviewGainRef: Pu,
      selectionLoopPreviewStartTimeRef: Iu,
      selectionLoopPreviewDurationRef: gh,
      selectionLoopPreviewAnimationRef: Pa,
      sourceAuditionCtxRef: Ms,
      sourceAuditionSourceRef: Eu,
      sourceAuditionGainRef: dl,
      sourceAuditionStartTimeRef: bh,
      sourceAuditionDurationRef: Fu,
      sourceAuditionAnimationRef: Tu,
      sourceAuditionModeRef: ml
    } = eUe(),
    {
      proxyBaselineSnapshotRef: Lu,
      warpTimeColumnsRef: lm,
      warpPitchColumnsRef: cm,
      warpVersion: yh,
      applyWarpSnapshot: Ig,
      updateProxyBaselineSnapshot: yc
    } = RUe({ initialProxyBaselineSnapshot: o.proxyBaselineSnapshot, spectralWidth: g.width }),
    um = P.useRef(null),
    pl = P.useRef(!1),
    Eg = P.useRef(o.stampLoadedMode),
    Sh = P.useRef({}),
    {
      composerDragRef: vh,
      composerOverviewRef: dm,
      composerViewportDragRef: Fg,
      composerVerticalOverviewRef: Sc,
      composerVerticalViewportDragRef: Tg
    } = GQe(),
    ha = P.useRef(Fe),
    Za = P.useRef(an),
    vc = m0e((tn) => tn.entries),
    Ah = dB((tn) => tn.entries),
    {
      selectedMaterialId: xh,
      setSelectedMaterialId: Mh,
      selectedStampId: hl,
      setSelectedStampId: Lg,
      projectName: Bg,
      setProjectName: Dg,
      setCustomStampName: Ng,
      setMaterialRenameDraft: wh
    } = QQe(o.projectName),
    Og = $We(),
    Rh = P.useMemo(() => A$(i.adapterId), [i.adapterId, Og]),
    mm = P.useMemo(() => Nx({ role: i.role, workspaceOrigin: Z }), [i.role, Z]),
    Bu = P.useMemo(() => Zp(i.bars, i.bpm, i.beatsPerBar), [i.bars, i.bpm, i.beatsPerBar]),
    eo = P.useMemo(() => z7(4), []),
    Lr = P.useMemo(
      () => [...eo, ...Dn.map((tn) => ({ id: tn.id, name: tn.name, builtIn: !1, project: tn }))],
      [eo, Dn]
    ),
    Ch = P.useMemo(() => Gye(Yt, Ke), [Yt, Ke, __mlNodalLibraryRevision]),
    kh = P.useMemo(
      () => ({ brushSize: U, intensity: H, hardness: q, eraseMode: K, morphMode: J }),
      [U, H, q, K, J]
    ),
    Ph = {
      materialExport: i,
      rawSourceAsset: l,
      sourceAsset: d,
      bundle: f,
      spectralData: g,
      sourceView: x,
      secondaryView: M,
      viewBlend: w,
      activeTool: V,
      toolSettings: kh,
      synthMode: ue,
      waveformMix: fe,
      status: X,
      stampPresetId: re,
      stampData: le,
      stampScaleX: ce,
      stampScaleY: Ce,
      stampRotation: se,
      stampFlipX: Be,
      stampFlipY: Qe,
      selectionStartSec: dt,
      selectionDurationSec: Ge,
      selectionDirty: rt,
      detailSelectionStartSec: ut,
      detailSelectionDurationSec: qe,
      detailSelectionDirty: It,
      detailViewportStartSec: St,
      detailViewportDurationSec: Et,
      detailZoom: be,
      detailOffset: ve,
      auditionView: j,
      auditionBlendAmount: N,
      selectedProjectId: W,
      sourcePreviewMode: k,
      activeWorkspace: Z,
      logicView: ne,
      grooveMachine: Xe,
      drumComputer: Ze,
      safeDrumViewport: hn,
      loopComposer: Ke,
      loopPatternVariants: Fe,
      loopPatternLinks: an,
      selectedMelodicProjectId: tr,
      selectedLoopNoteIds: Jt,
      autoZoomOnDenseOverlap: ta,
      lockTrackEditing: Ja,
      chordVoicing: Oo,
      chordStrumSteps: ka,
      chordVelocitySlope: nr
    },
    {
      melodicPreviewNotes: pm,
      selectedMaterial: Ih,
      currentDrumPatternLabel: ws,
      currentDrumKitLabel: Eh,
      currentMelodicPresetLabel: Rs,
      selectedCustomStamp: Fh,
      activeLoopPitchIndex: Cs,
      activeLoopPitchStep: hm,
      previewComposerGesture: fl,
      chordGhostNotes: fo,
      effectiveLoopPreviewSelection: Ac,
      destructiveAudioProfile: di,
      warpAudioProfile: go,
      selectionSeamScore: xn
    } = HQe({
      loopComposer: Ke,
      grooveMachine: Xe,
      materialEntries: vc,
      selectedMaterialId: xh ?? "",
      customStampEntries: Ah,
      selectedStampId: hl ?? "",
      composerHover: Oi,
      showChordGhost: na,
      lockTrackEditing: Ja,
      chordVoicing: Oo,
      chordStrumSteps: ka,
      detailSelectionDirty: It,
      detailSelectionStartSec: ut,
      detailSelectionDurationSec: qe,
      selectionStartSec: dt,
      selectionDurationSec: Ge,
      rawSourceAsset: l,
      sourceAsset: d,
      selectionDirty: rt,
      spectralData: g,
      revision: _,
      proxyBaselineSnapshotRef: Lu,
      warpTimeColumnsRef: lm,
      warpPitchColumnsRef: cm,
      warpVersion: yh,
      stampSelStart: Ve,
      stampSelEndRef: um,
      hoveredCell: he,
      activeTool: V,
      stampPhase: Ue,
      stampData: le,
      stampScaleX: ce,
      stampScaleY: Ce,
      stampRotation: se,
      stampFlipX: Be,
      stampFlipY: Qe,
      materialExport: i,
      DRUM_PATTERN_OPTIONS: bz,
      DRUM_KITS: Ny,
      BASS_PATTERN_OPTIONS: yz,
      setClipPreviewStep: Na,
      setStatus: Q
    });
  (UQe({
    loopPatternVariants: Fe,
    loopPatternVariantsRef: ha,
    loopPatternLinks: an,
    loopPatternLinksRef: Za,
    savedMelodicProjects: Dn,
    setMelodicSampleEntries: Ca,
    setStatus: Q,
    selectedMaterialId: xh,
    materialEntries: vc,
    setSelectedMaterialId: Mh,
    selectedStampId: hl,
    customStampEntries: Ah,
    setSelectedStampId: Lg,
    materialExportName: i.name,
    setProjectName: Dg,
    selectedCustomStampName: Fh?.name,
    projectName: Bg,
    setCustomStampName: Ng,
    selectedMaterialName: Ih?.name,
    setMaterialRenameDraft: wh
  }),
    hUe({ forgeRootRef: As, forgeHotkeyScopeActiveRef: ho, snapshot: Ph }));
  const { getStampArrowDelta: Gr } = s9e({
      isStampSelectingRef: pl,
      stampLoadedModeRef: Eg,
      stampArrowHoldRef: Sh,
      stampSelEndRef: um,
      eraseMode: K,
      setStampData: Ae,
      setStampPhase: Ye,
      setStampSelStart: tt,
      setEraseMode: Y,
      setStampScaleX: ge,
      setStampScaleY: Re,
      setStampRotation: xe,
      setStampFlipX: Ie,
      setStampFlipY: Ne,
      setStatus: Q
    }),
    xc = bUe({
      spectralData: g,
      warpTimeColumnsRef: lm,
      warpPitchColumnsRef: cm,
      applyWarpSnapshot: (tn) => {
        Ig(
          tn.time ? Float32Array.from(tn.time) : null,
          tn.pitch ? Float32Array.from(tn.pitch) : null
        );
      },
      loopComposer: Ke,
      selectedMelodicProjectId: tr,
      activeWorkspace: Z,
      logicView: ne,
      loopPatternVariantsRef: ha,
      loopPatternLinksRef: Za,
      setLoopComposer: Mt,
      setLoopPatternVariants: pt,
      setLoopPatternLinks: Pt,
      setSelectedMelodicProjectId: yn,
      setSelectedLoopNoteIds: Bt,
      setComposerSelectionBox: Sn,
      setShowChordGhost: qt,
      setDenseOverlapWarning: Kr,
      setRevision: G,
      setStatus: Q,
      invalidateAudioBuffer: () => xt.invalidateBuffer()
    }),
    { pushUndo: fm, pushLoopComposerUndo: gm, performActiveUndo: ji, performActiveRedo: Du } = xc;
  /* F4.3.6 ownership: no groove/drum snapshot may resize the Melodic composer or its pattern variants.
   * Drum grid is owned by the local/shared drum editor; melodic bars change only on explicit edit/load. */ const {
    handleStampTransformKey: Mc
  } = XUe({
    forgeRootRef: As,
    forgeHotkeyScopeActiveRef: ho,
    canvasRef: Cu,
    activeTool: V,
    stampPhase: Ue,
    stampData: le,
    isStampSelectingRef: pl,
    stampSelEndRef: um,
    stampArrowHoldRef: Sh,
    setStampSelStart: tt,
    setStampPhase: Ye,
    setStatus: Q,
    setStampRotation: xe,
    setStampScaleX: ge,
    setStampScaleY: Re,
    getStampArrowDelta: Gr
  });
  SUe({
    forgeHotkeyScopeActiveRef: ho,
    performActiveUndo: ji,
    performActiveRedo: Du,
    handleStampTransformKey: Mc
  });
  const { applySelection: bm, handleImport: ym } = e9e(
      oP({
        state: {
          bundle: f,
          sourceView: x,
          secondaryView: M,
          viewBlend: w,
          rawSourceAsset: l,
          loopDurationSec: Bu,
          selectionStartSec: dt,
          selectionDurationSec: Ge,
          pendingImageImport: Ss,
          spectralData: g,
          materialExport: i,
          synthMode: ue,
          waveformMix: fe,
          activeWorkspace: Z,
          destructivePreviewProfile: di,
          warpAudioProfile: go
        },
        setters: {
          setBusy: T,
          setStatus: Q,
          setSourceAsset: p,
          setRawSourceAsset: c,
          setBundle: b,
          setSpectralData: y,
          setSelectionStartSec: gt,
          setSelectionDurationSec: Te,
          setSelectionDirty: lt,
          setDetailSelectionStartSec: at,
          setDetailSelectionDurationSec: mt,
          setDetailSelectionDirty: Ct,
          setDetailViewportStartSec: At,
          setDetailViewportDurationSec: Se,
          setDetailOffset: Je,
          setRevision: G,
          setPendingImageImport: xr,
          setMaterialExport: s,
          setLastAutoCorrect: Ru,
          setSourceView: A,
          setSecondaryView: v,
          setViewBlend: R,
          setSourcePreviewMode: I,
          setGrooveMachine: it
        },
        deps: {
          updateProxyBaselineSnapshot: yc,
          pushUndo: fm,
          stopAllForge2Preview: (tn) => Mr(tn),
          estimateLoopAutocorrect: mqe,
          sourceViews: XE
        }
      })
    ),
    {
      mutateLoopComposer: gl,
      handleLoopBarsChange: Ia,
      handleLoopSegmentCountChange: wc,
      refreshSelectionFromBox: bl,
      shiftPitchWindow: Th
    } = Qqe({
      loopComposer: Ke,
      selectedMelodicProjectId: tr,
      selectedLoopNoteIds: Jt,
      loopPatternVariantsRef: ha,
      loopPatternLinksRef: Za,
      setLoopComposer: Mt,
      setLoopPatternVariants: pt,
      setLoopPatternLinks: Pt,
      setSelectedLoopNoteIds: Bt,
      setComposerSelectionBox: Sn,
      pushLoopComposerUndo: gm,
      setStatus: Q
    }),
    {
      releaseComposerInteractions: Lh,
      handleLoopComposerDown: Rc,
      handleLoopComposerMove: Nu,
      handleLoopComposerContextMenu: Sm,
      handleLoopComposerWheel: _o,
      startComposerViewportDrag: vm,
      jumpComposerViewportToPointer: Cc,
      startComposerVerticalViewportDrag: Am,
      jumpComposerVerticalViewportToPointer: Bh
    } = DUe({
      clipComposerRef: xs,
      composerOverviewRef: dm,
      composerVerticalOverviewRef: Sc,
      composerDragRef: vh,
      composerViewportDragRef: Fg,
      composerVerticalViewportDragRef: Tg,
      loopComposer: Ke,
      lockTrackEditing: Ja,
      materialFragmentPrepActive: pa !== null,
      autoZoomOnDenseOverlap: ta,
      selectedLoopNoteIds: Jt,
      chordVoicing: Oo,
      chordStrumSteps: ka,
      chordVelocitySlope: nr,
      mutateLoopComposer: gl,
      refreshSelectionFromBox: bl,
      previewComposerGesture: fl,
      setSelectedLoopNoteIds: Bt,
      setDraggedNoteIds: __mlSetDraggedNoteIds,
      startEnabledTracksPreview: (opts) => __mlStartPreviewRef.current?.(opts),
      setComposerSelectionBox: Sn,
      setComposerHover: je,
      setComposerCursor: wu,
      setShowChordGhost: qt,
      setDenseOverlapWarning: Kr,
      setStatus: Q
    }),
    ks = () => {
      const tn = kM({
        previousComposer: Ke,
        nextComposer: Ke,
        variants: ha.current,
        links: Za.current
      });
      return hu({
        stores: tn,
        patternVariantsRef: ha,
        patternLinksRef: Za,
        setLoopPatternVariants: pt,
        setLoopPatternLinks: Pt
      });
    },
    {
      loadMelodicProject: yl,
      composeMelodicFromScratch: Sl,
      saveMelodicProject: Dh,
      deleteMelodicProject: Ps,
      exportMelodicWorkspaceArchive: xm,
      prepareMelodicWorkspaceArchiveDownload: mi,
      importMelodicWorkspaceArchive: Nh
    } = Z9e({
      melodicProjectChoices: Lr,
      selectedMelodicProjectId: tr,
      savedMelodicProjects: Dn,
      melodicSampleEntries: Yt,
      loopComposer: Ke,
      loopPatternVariantsRef: ha,
      loopPatternLinksRef: Za,
      pushLoopComposerUndo: gm,
      syncVisiblePatternStores: ks,
      applyLogicView: oe,
      setLoopComposer: Mt,
      setLoopPatternVariants: pt,
      setLoopPatternLinks: Pt,
      setSelectedMelodicProjectId: yn,
      setSelectedLoopNoteIds: Bt,
      setSavedMelodicProjects: er,
      setMelodicSampleEntries: Ca,
      setActiveWorkspace: te,
      setStatus: Q
    }),
    {
      melodicWorkspaceImportInputRef: _g,
      requestMelodicWorkspaceImport: Mm,
      handleMelodicWorkspaceArchiveImportInput: wm,
      hasWorkspacePackageContent: Ou
    } = wUe({
      exportMelodicWorkspaceArchive: xm,
      importMelodicWorkspaceArchive: Nh,
      prepareMelodicWorkspaceArchiveDownload: mi,
      loopComposer: Ke,
      savedMelodicProjects: Dn,
      melodicSampleEntries: Yt,
      materialEntries: vc
    }),
    {
      registerMelodicSampleFromBlob: _u,
      importMaterialEntryIntoMelodicLoop: Rm,
      fragmentSelectedMaterialBaseNote: bo,
      uploadMelodicSamples: Is,
      importSpectralSelectionAsMelodicSample: fa,
      deleteMelodicSample: vl,
      renameMelodicSample: Cm,
      updateMelodicSampleBaseHz: zu,
      previewMelodicSampleReferencePitch: ju,
      setMelodicSampleTempoProfile: km,
      previewMelodicSampleTempoProfile: Es,
      updateMelodicSampleEnvelope: Oh,
      freezeSelectedLoopNoteToSample: kc
    } = m7e({
      loopComposer: Ke,
      melodicSampleEntries: Yt,
      materialEntries: vc,
      materialFragmentGuideSnapshot: pa,
      rawSourceAsset: l,
      materialExport: i,
      spectralData: g,
      synthMode: ue,
      waveformMix: fe,
      selectionStartSec: dt,
      selectionDurationSec: Ge,
      sourceView: x,
      activeWorkspace: Z,
      destructivePreviewProfile: di,
      warpAudioProfile: go,
      setMelodicSampleEntries: Ca,
      setMaterialExport: s,
      setMaterialFragmentGuideSnapshot: Ni,
      setSelectedLoopNoteIds: Bt,
      mutateLoopComposer: gl,
      setStatus: Q
    }),
    {
      stopPreviewAudio: zo,
      stopSourceAuditionPreview: __f35633StopSourceAudition,
      stopSelectionLoopPreview: _h,
      startSelectionLoopPreview: Oa,
      startSourceAuditionPreview: Tt
    } = i9e(
      oP({
        state: {
          rawSourceAsset: l,
          effectiveLoopPreviewSelection: Ac,
          bundle: f,
          auditionView: j,
          synthMode: ue,
          waveformMix: fe,
          auditionBlendAmount: N,
          selectionStartSec: dt,
          selectionDurationSec: Ge,
          destructiveAudioProfile: di,
          warpAudioProfile: go,
          selectionSeamScore: xn,
          selectionLoopPreviewPlaying: ul
        },
        refs: {
          previewAudioRef: sm,
          sourceAuditionCtxRef: Ms,
          sourceAuditionSourceRef: Eu,
          sourceAuditionGainRef: dl,
          sourceAuditionStartTimeRef: bh,
          sourceAuditionDurationRef: Fu,
          sourceAuditionAnimationRef: Tu,
          sourceAuditionModeRef: ml,
          selectionLoopPreviewCtxRef: ku,
          selectionLoopPreviewSourceRef: fh,
          selectionLoopPreviewGainRef: Pu,
          selectionLoopPreviewStartTimeRef: Iu,
          selectionLoopPreviewDurationRef: gh,
          selectionLoopPreviewAnimationRef: Pa
        },
        deps: { audioEngine: xt, sourceViewOptions: XE, stopAllForge2Preview: (tn) => Mr(tn) },
        actions: {
          setPlayheadPosition: F,
          setIsPlaying: B,
          setSelectionLoopPreviewPlayheadSec: vs,
          setSelectionLoopPreviewPlaying: ui,
          setStatus: Q
        }
      })
    ),
    et = {
      stopPreviewAudio: zo,
      stopSelectionLoopPreview: _h,
      stopSourceAuditionPreview: __f35633StopSourceAudition,
      setIsPlaying: B,
      setPlayheadPosition: F,
      setClipPreviewStep: Na,
      setStatus: Q
    },
    {
      stopAllForge2Preview: Mr,
      startMaterialGroovePreview: Gu,
      startDrumPreview: Gi,
      previewTrackInstrumentSelection: Pc,
      startEnabledTracksPreview: Hu,
      startComposerPreviewMode: Vu,
      handleLoopComposerExport: zh,
      handleLoopComposerExportToForge1: ra,
      handleLoopComposerSendRawToAudioImport: __mlRawHandler
    } = J9e({
      forge2PreviewActions: et,
      loopComposer: Ke,
      materialExport: i,
      grooveMachine: Xe,
      drumComputer: Ze,
      spectralData: g,
      synthMode: ue,
      waveformMix: fe,
      loopDurationSec: Bu,
      activeHandoffProfile: mm,
      selectedAdapterName: Rh.adapterName,
      canonicalProducer: iP,
      onRequestModeChange: t,
      setPendingImageImport: xr,
      setRawSourceAsset: c,
      setSelectionStartSec: gt,
      setSelectionDurationSec: Te,
      setMaterialExport: s,
      setLastAutoCorrect: Ru,
      setSourceView: A,
      setSecondaryView: v,
      setViewBlend: R,
      applySelection: bm,
      setActiveWorkspace: te,
      setSourcePreviewMode: I,
      setBusy: T,
      setStatus: Q,
      referenceBpm: x$
    }),
    {
      resetTrackPattern: Al,
      applyTrackPatternPreset: xl,
      setLoopTrackInstrumentPreset: Wu,
      toggleLoopTrackEnabled: Ml,
      onlyYouTrack: to
    } = Zqe({
      loopComposer: Ke,
      melodicSampleEntries: Yt,
      loopPatternVariantsRef: ha,
      loopPatternLinksRef: Za,
      setLoopPatternVariants: pt,
      setLoopPatternLinks: Pt,
      mutateLoopComposer: gl,
      previewTrackInstrumentSelection: Pc
    });
  __mlStartPreviewRef.current = Hu;
  (ZQe({
    stopPreviewAudio: zo,
    stopLoopComposerPreview: hS,
    stopSelectionLoopPreview: _h,
    applyLogicView: oe,
    setActiveWorkspace: te,
    setLoopComposer: Mt,
    setLoopPatternVariants: pt,
    setLoopPatternLinks: Pt,
    loopPatternVariantsRef: ha,
    loopPatternLinksRef: Za,
    setSelectedMelodicProjectId: yn,
    setSelectedLoopNoteIds: Bt,
    setMaterialExport: s,
    setStatus: Q,
    stopAllForge2Preview: Mr,
    setPendingImageImport: xr,
    setRawSourceAsset: c,
    setSelectionStartSec: gt,
    setSelectionDurationSec: Te,
    setLastAutoCorrect: Ru,
    setSourceView: A,
    setSecondaryView: v,
    setViewBlend: R,
    applySelection: bm,
    setSourcePreviewMode: I,
    selectionStartSec: dt,
    selectionDurationSec: Ge,
    detailSelectionStartSec: ut,
    detailSelectionDurationSec: qe,
    detailSelectionDirty: It,
    selectionLoopPreviewPlaying: ul,
    startSelectionLoopPreview: Oa,
    auditionView: j,
    auditionBlendAmount: N,
    isPlaying: L,
    sourceAuditionModeRef: ml,
    startSourceAuditionPreview: Tt,
    playheadPosition: E,
    setIsPlaying: B,
    setPlayheadPosition: F,
    activeHandoffProfile: mm,
    activeWorkspace: Z,
    materialExport: i,
    spectralData: g,
    synthMode: ue,
    waveformMix: fe,
    sourceView: x,
    destructiveAudioProfile: di,
    warpAudioProfile: go,
    canonicalProducer: iP,
    createTransferMetadata: Sz,
    registerMelodicSampleFromBlob: _u,
    setDetailSelectionStartSec: at,
    setDetailSelectionDurationSec: mt,
    setDetailSelectionDirty: Ct,
    setDetailViewportStartSec: At,
    setDetailViewportDurationSec: Se,
    setBusy: T
  }),
    uUe({
      activeWorkspace: Z,
      logicView: ne,
      materialExportBars: i.bars,
      drumComputerRef: He,
      visibleDrumComputer: Xt,
      clipPreviewRatio: 0,
      drumMarkerDragIndex: un,
      safeDrumViewport: hn,
      clipComposerRef: xs,
      loopComposer: Ke,
      selectedLoopNoteIds: Jt,
      draggedNoteIds: __mlDraggedNoteIds,
      composerHover: Oi,
      clipPreviewStep: ci ?? 0,
      clipPreviewBus: __mlPhBus,
      grooveDrumPattern: Xe.drumPattern,
      composerSelectionBox: An,
      chordGhostNotes: fo,
      materialFragmentGuideSnapshot: pa
    }));
  const { handleExport: no } = _qe(
      oP({
        producer: iP,
        state: {
          materialExport: i,
          spectralData: g,
          synthMode: ue,
          waveformMix: fe,
          rawSourceAsset: l,
          selectionStartSec: dt,
          selectionDurationSec: Ge,
          sourceView: x,
          activeWorkspace: Z,
          destructiveAudioProfile: di,
          warpAudioProfile: go,
          activeHandoffProfile: mm,
          selectedAdapterName: Rh.adapterName
        },
        deps: {
          invalidateAudioBuffer: () => xt.invalidateBuffer(),
          registerExternalMaterialPackage: bu,
          createTransferMetadata: Sz
        },
        actions: { setBusy: T, setStatus: Q }
      })
    ),
    jo = {
      activeWorkspace: Z,
      hideTopLogicSwitch: a,
      logicView: ne,
      currentDrumPatternLabel: ws,
      currentDrumKitLabel: Eh,
      currentMelodicPresetLabel: Rs,
      onSelectLogicView: oe,
      onBack: e,
      fileInputRef: zi,
      onImportFile: (tn) => {
        ym(tn);
      }
    },
    {
      showPresetDrumPattern: ga,
      handleDrumBarsChange: yo,
      handleDrumSegmentsChange: So,
      resetDrumComputerToPreset: wl,
      startDrumNavigatorDrag: Pm,
      randomizeDrumComputer: Im,
      clearDrumComputer: Em,
      exportDrumComputerToXensonar: Br,
      handleDrumComputerDown: rr
    } = kt,
    dn = {
      drumActions: {
        showPresetDrumPattern: ga,
        setSelectedDrumLaneId: Ot,
        setGrooveMachine: it,
        handleDrumBarsChange: yo,
        handleDrumSegmentsChange: So,
        resetDrumComputerToPreset: wl,
        randomizeDrumComputer: Im,
        clearDrumComputer: Em,
        startDrumPreview: Gi,
        stopAllForge2Preview: Mr,
        exportDrumComputerToXensonar: Br,
        handleDrumComputerDown: rr,
        startDrumNavigatorDrag: Pm,
        setDrumViewport: ht
      },
      melodicActions: {
        mutateLoopComposer: gl,
        setLoopTrackInstrumentPreset: Wu,
        uploadMelodicSamples: Is,
        importSpectralSelectionAsMelodicSample: fa,
        deleteMelodicSample: vl,
        renameMelodicSample: Cm,
        updateMelodicSampleBaseHz: zu,
        previewMelodicSampleReferencePitch: ju,
        setMelodicSampleTempoProfile: km,
        previewMelodicSampleTempoProfile: Es,
        updateMelodicSampleEnvelope: Oh,
        importMaterialEntryIntoMelodicLoop: Rm,
        fragmentSelectedMaterialBaseNote: bo,
        loadMelodicProject: yl,
        composeMelodicFromScratch: Sl,
        saveMelodicProject: Dh,
        deleteMelodicProject: Ps,
        exportMelodicWorkspaceArchive: xm,
        requestMelodicWorkspaceImport: Mm,
        toggleLoopTrackEnabled: Ml,
        applyTrackPatternPreset: xl,
        resetTrackPattern: Al,
        onlyYouTrack: to,
        previewTrackInstrumentSelection: Pc,
        startEnabledTracksPreview: Hu,
        startComposerPreviewMode: Vu,
        stopAllForge2Preview: Mr,
        setComposerHover: je,
        setDenseOverlapWarning: Kr,
        setShowChordGhost: qt,
        setComposerCursor: wu,
        composerDragRef: vh,
        setComposerSelectionBox: Sn,
        shiftPitchWindow: Th,
        handleLoopBarsChange: Ia,
        handleLoopSegmentCountChange: wc,
        handleLoopComposerWheel: _o,
        handleLoopComposerDown: Rc,
        handleLoopComposerMove: Nu,
        releaseComposerInteractions: Lh,
        handleLoopComposerContextMenu: Sm,
        jumpComposerViewportToPointer: Cc,
        startComposerViewportDrag: vm,
        jumpComposerVerticalViewportToPointer: Bh,
        startComposerVerticalViewportDrag: Am,
        setAutoZoomOnDenseOverlap: Ir,
        setLockTrackEditing: ma,
        setChordVoicing: cl,
        setChordStrumSteps: po,
        setChordVelocitySlope: li,
        freezeSelectedLoopNoteToSample: kc,
        createDefaultLoopTimeGuides: ll,
        syncLoopNoteToState: pr
      },
      materialActions: {
        setMaterialExport: s,
        performActiveUndo: ji,
        performActiveRedo: Du,
        startMaterialGroovePreview: Gu,
        handleLoopComposerExport: zh,
        handleLoopComposerExportToForge1: ra,
        handleLoopComposerSendRawToAudioImport: __mlRawHandler,
        handleExport: no
      }
    },
    Hi = {
      logicView: ne,
      currentDrumPatternLabel: ws,
      currentDrumKitLabel: Eh,
      currentMelodicPresetLabel: Rs,
      drumState: {
        drumPatternOptions: bz,
        drumKitOptions: Ny,
        drumPatternValue: Xe.drumPattern,
        drumKitValue: Xe.drumKit,
        drumBarsValue: Xe.barsInterpretation,
        drumSegmentsPerBarValue: Xt.segmentsPerBar,
        drumGridModeLabel: Ze.useCustom ? "Custom Grid" : "Preset Grid",
        drumHitCount: GL(Xt),
        drumStepCount: Xt.stepCount,
        drumViewport: hn,
        drumVisiblePercent: Math.round((hn.endRatio - hn.startRatio) * 100),
        drumCanvasWidth: Ut,
        selectedDrumLaneId: ft,
        drumLaneKitOverrides: Xe.drumLaneKitOverrides,
        drumLaneSettings: Xe.drumLaneSettings
      },
      drumRefs: {
        drumViewportWrapperRef: _e,
        drumCanvasRef: He,
        drumNavigatorRef: ot,
        drumNavigatorHitRatios: fn
      },
      drumActions: dn.drumActions,
      melodicState: {
        loopComposer: Ke,
        drumPatternLabel: __mlSharedDrumMachine.snapshot?.label || ws,
        onCycleSharedDrum: () => __mlSharedDrumMachine.cycle?.(1),
        bassPatternOptions: yz,
        activeLoopPitchIndex: Cs,
        activeLoopPitchStep: hm,
        melodicPreviewNotes: pm,
        autoZoomOnDenseOverlap: ta,
        lockTrackEditing: Ja,
        chordVoicing: Oo,
        chordStrumSteps: ka,
        chordVelocitySlope: nr,
        composerCursor: String(_i ?? ""),
        melodicInstrumentOptionGroups: Ch,
        melodicSampleEntries: Yt,
        canImportSpectralSelectionAsMelodicSample: !!((l && bR(l)) || g?.data?.length),
        melodicProjectChoices: Lr,
        selectedMelodicProjectId: tr,
        canDeleteMelodicProject: Dn.some((tn) => tn.id === tr),
        materialEntries: vc.filter(Ije).map((tn) => Eje(tn, GK(tn, Ke.beatsPerBar || 4))),
        materialImportRequestNonce: ie,
        materialFragmentPrepActive: pa !== null,
        hasWorkspacePackageContent: Ou
      },
      melodicRefs: {
        clipComposerRef: xs,
        composerOverviewRef: dm,
        composerVerticalOverviewRef: Sc
      },
      melodicActions: dn.melodicActions,
      materialState: {
        materialName: i.name,
        materialRole: i.role,
        materialBpm: i.bpm,
        materialBars: i.bars,
        rootFollowPreferred: i.rootFollowPreferred,
        busy: O,
        canUndo: xc.canUndo,
        canRedo: xc.canRedo,
        hasRawSourceAsset: !!l
      },
      materialActions: dn.materialActions
    },
    aa = UUe(Hi),
    Fm = { activeWorkspace: Z };
  // Drum audition uses the existing Melodic/Forge audio engine but prepares ONLY
  // the current drum stem. It must never borrow demo notes or the composer bar count.
  __mlSharedDrumMachine.previewContext = { composer: Ke, bpm: i.bpm, groove: Xe, computer: Ze };
  P.useEffect(
    () =>
      __mlSharedDrumMachine.subscribe((snapshot) => {
        if (!snapshot) return;
        it((old) =>
          old.drumPattern === snapshot.pattern && old.drumKit === snapshot.kit
            ? old
            : { ...old, drumPattern: snapshot.pattern, drumKit: snapshot.kit || old.drumKit }
        );
        const identity = snapshot.exported
          ? "exported:" + snapshot.configId + ":" + JSON.stringify(snapshot.exported)
          : "preset:" + snapshot.pattern;
        if (__mlLastSharedPattern.current !== identity) {
          __mlLastSharedPattern.current = identity;
          if (snapshot.exported) {
            const c = snapshot.exported;
            st((old) =>
              im({ ...c, useCustom: true, presetSource: c.presetSource || snapshot.pattern })
            );
          } else
            st((old) => WR(snapshot.pattern, old.bars, old.segmentsPerBar, old.segmentMarkers));
        }
        __mlSetDrumRevision((k) => k + 1);
      }),
    [it, st]
  );
  P.useEffect(() => {
    const session = b9e();
    if (!session?.stemGains) return;
    const spec = __mlCanonicalDrumSpec(__mlSharedDrumMachine.snapshot, Xe, Ze);
    void __mlRefreshLiveDrumStem({
      composer: Ke,
      bpm: i.bpm,
      bars: Ke.bars,
      trackIds: Ke.tracks.filter((t) => t.enabled).map((t) => t.id),
      loop: true,
      ...spec
    }).catch((err) => console.error("[ml drum live swap]", err));
  }, [__mlDrumRevision, Ke, i.bpm]);
  // A grid gesture changes only the drum stem; the running melodic stems and beat clock stay untouched.
  P.useEffect(() => {
    if (!__mlLiveDrumEditRevision) return;
    __mlSharedDrumMachine.setLiveEdit(
      {
        grid: im(Ze.useCustom ? Ze : Xt),
        kit: Xe.drumKit,
        laneKitOverrides: Xe.drumLaneKitOverrides,
        laneSettings: Xe.drumLaneSettings
      },
      false
    );
    const session = b9e();
    if (!session?.stemGains || !session.stemBuffers.has("__drums__")) return;
    // Several painted steps constitute one short gesture. Coalesce redraws to avoid parallel DSP bursts.
    const timer = window.setTimeout(() => {
      const spec = __mlCanonicalDrumSpec(__mlSharedDrumMachine.snapshot, Xe, Ze);
      void __mlRefreshLiveDrumStem({
        composer: Ke,
        bpm: i.bpm,
        bars: Ke.bars,
        trackIds: Ke.tracks.filter((t) => t.enabled).map((t) => t.id),
        loop: true,
        ...spec
      }).catch((err) => console.error("[ml drum live step edit]", err));
    }, 90);
    return () => window.clearTimeout(timer);
  }, [__mlLiveDrumEditRevision]);
  // The canonical room can already be hidden/mounted, or loaded lazily after
  // the main-room click. Drain exactly once in either case; do not persist intents.
  P.useEffect(() => {
    const receive = () => {
      const intent = __XenWheelMelodicHandoff.consume();
      if (!intent) return;
      void __xenApplyWheelMelodicHandoff(intent, {
        setLoopComposer: Mt,
        setLoopPatternVariants: pt,
        setLoopPatternLinks: Pt,
        patternVariantsRef: ha,
        patternLinksRef: Za,
        setSelectedMelodicProjectId: yn,
        setSelectedLoopNoteIds: Bt,
        applyLogicView: oe,
        setActiveWorkspace: te,
        setMaterialExport: s,
        materialExport: i,
        onRequestModeChange: t,
        setBusy: T,
        setStatus: Q
      })
        .then((ok) => {
          if (ok) __xenWheelFocusDestination(intent.route);
        })
        .catch((error) => {
          console.error("[xensonar][wheel][melodic-handoff]", error);
          Q(String(error?.message ?? error));
        });
    };
    window.addEventListener("xensonar:wheel-melodic-handoff", receive);
    receive();
    return () => window.removeEventListener("xensonar:wheel-melodic-handoff", receive);
  }, [Mt, pt, Pt, yn, Bt, oe, te, s, i, t, T, Q]);
  /* XEN-META-EDIT-E3A-RECEIVE-BEGIN: exact native project, not a reconstructed field. */
  P.useEffect(() => {
    const receive = () => {
      const intent = __XenMetaEditE3.consume();
      if (!intent) return;
      const actual = j7().find((row) => row.id === intent.projectId);
      const nativeChoice = Lr.find((row) => row.id === intent.projectId);
      if (!actual || !nativeChoice) {
        Q("Edit: original Melodic project is missing. Nothing changed.");
        return;
      }
      t("canonical");
      te("microtonal-logic");
      oe("melodic");
      yl(intent.projectId);
      Q(
        "Editing " +
          String(actual.name || "Melodic project") +
          " · original saved project remains unchanged until Save."
      );
    };
    window.addEventListener("xensonar:meta-edit-melodic-ready", receive);
    receive();
    return () => window.removeEventListener("xensonar:meta-edit-melodic-ready", receive);
  }, [yl, Lr, t, te, oe, Q]);
  /* XEN-META-EDIT-E3A-RECEIVE-END */
  /* XEN-META-EDIT-E3B-RECEIVE-BEGIN: derived discrete Root Follow WORKING COPY. */
  P.useEffect(() => {
    const receive = () => {
      const intent = __XenMetaEditE3b.consume();
      if (!intent) return;
      const bank = Yp();
      if (!bank.memberIds.includes(intent.entryId) || !bank.entryConfigs?.[intent.entryId]) {
        Q("Edit: Root Follow source disappeared. Nothing changed.");
        return;
      }
      const checked = __XenMetaEditE3b.convertPattern(bank.entryConfigs[intent.entryId]);
      if (checked.status !== "ready") {
        Q("Edit: " + checked.reason);
        return;
      }
      if (JSON.stringify(checked.draft) !== JSON.stringify(intent.draft)) {
        Q("Edit: Root Follow pattern changed while opening. Nothing changed.");
        return;
      }
      // The source is a compiled phrase, NOT an original Melodic project.
      // Use the verified snapshot from this request, then validate the current bank still owns it.
      const draft = intent.draft;
      const seed = cR(draft.bars);
      const pitchLines = [...sR(draft.tuning, draft.baseHz)];
      const maxLine = Math.max(...draft.pitchLines.map((row) => row.index));
      while (pitchLines.length <= maxLine) {
        const idx = pitchLines.length;
        pitchLines.push({
          id: "line-" + idx,
          label: "Line " + (idx + 1),
          hz: draft.baseHz,
          ratio: 1,
          cents: 0,
          offsetCents: 0,
          muted: false
        });
      }
      draft.pitchLines.forEach(({ index, hz }) => {
        pitchLines[index] = {
          ...pitchLines[index],
          hz,
          ratio: hz / draft.baseHz,
          cents: 1200 * Math.log2(hz / draft.baseHz),
          offsetCents: 0
        };
      });
      const base = $n({
        ...seed,
        bars: draft.bars,
        beatsPerBar: draft.beatsPerBar,
        stepsPerBar: draft.stepsPerBar,
        segmentCount: draft.segmentCount,
        baseHz: draft.baseHz,
        tuning: draft.tuning,
        repetitionModel: draft.repetitionModel,
        compositionPresetId: draft.compositionPresetId,
        pitchLines,
        pitchSteps: WS(pitchLines, draft.baseHz),
        timeGuideMarkers: ll(draft.bars, draft.beatsPerBar, draft.segmentCount),
        tracks: draft.tracks,
        activeTrackIds: draft.activeTrackIds.length
          ? draft.activeTrackIds
          : draft.tracks.filter((t) => t.enabled !== false).map((t) => t.id),
        notes: draft.notes,
        selectedTrackId: draft.selectedTrackId,
        selectedNoteId: draft.selectedNoteId
      });
      if (
        base.notes.length !== draft.notes.length ||
        base.notes.some(
          (note, i) =>
            Math.abs(note.startBeat - draft.notes[i].startBeat) > 1e-6 ||
            Math.abs(note.endBeat - note.startBeat - draft.notes[i].durationBeats) > 1e-6
        )
      ) {
        Q("Edit: note timing did not survive native normalization. Nothing changed.");
        return;
      }
      const variants = aB(base),
        links = tB(base.tracks.map((row) => row.id));
      const previous = XM({ patternVariantsRef: ha, patternLinksRef: Za });
      gm(
        mS({
          composer: Ke,
          patternVariants: previous.variants,
          patternLinks: previous.links,
          selectedMelodicProjectId: tr
        })
      );
      t("canonical");
      te("microtonal-logic");
      oe("melodic");
      Mt(base);
      hu({
        stores: { variants, links },
        patternVariantsRef: ha,
        patternLinksRef: Za,
        setLoopPatternVariants: pt,
        setLoopPatternLinks: Pt
      });
      yn("");
      Bt([]);
      Q(
        "Derived Root Follow editing copy loaded · " +
          base.notes.length +
          " notes. Original bank/source unchanged. Save as a NEW Melodic project or export explicitly."
      );
    };
    window.addEventListener("xensonar:meta-edit-synthetic-ready", receive);
    receive();
    return () => window.removeEventListener("xensonar:meta-edit-synthetic-ready", receive);
  }, [Ke, tr, gm, t, te, oe, Mt, pt, Pt, yn, Bt, Q]);
  /* XEN-META-EDIT-E3B-RECEIVE-END */

  return u.jsxs("section", {
    ref: As,
    "data-hotkey-scope": "forge",
    className: "space-y-4",
    children: [
      u.jsx(YUe, { ...jo }),
      u.jsx("input", {
        ref: _g,
        type: "file",
        accept: "application/json,.json",
        className: "hidden",
        onChange: (tn) => {
          wm(tn);
        }
      }),
      Z === "microtonal-logic" && u.jsx(AQe, { ...aa }),
      u.jsx(JUe, { ...Fm })
    ]
  });
}
function __f334CreateTransfer(composer, material) {
  const normalized = $n(composer);
  const active = normalized.activeTrackIds.filter((id) => Bo(normalized, id)?.enabled);
  const tracks = active.length
    ? active
    : normalized.tracks.filter((track) => track.enabled).map((track) => track.id);
  if (!tracks.length) throw new Error("No active Melodic Loop track to send.");
  const carrier = __f333BuildCarrier(normalized, tracks);
  if (!carrier.notes.length) throw new Error("No audible Melodic Loop notes to send.");
  const bars = Math.max(1, Math.round(normalized.bars || 1));
  const beatsPerBar = Math.max(1, Math.round(normalized.beatsPerBar || 4));
  const bpm = Math.max(40, material.bpm || 108);
  return {
    target: "legacy",
    transferVersion: 3,
    origin: "melodic-loop",
    role: "loop",
    carrier,
    name: material.name || "Melodic Loop",
    bars,
    beatsPerBar,
    bpm,
    durationSec: (bars * beatsPerBar * 60) / bpm,
    guideSegments: Math.max(1, Math.round(normalized.segmentCount || 4)),
    guideMarkers: ni(normalized)
      .filter((marker) => marker.kind === "guide" && marker.repeatPerBar)
      .map((marker) => marker.beat / beatsPerBar)
  };
}
/* ML-DC-004 RAW AUDIO HANDOFF START */
// Existing Melodic Loop mixed-audio renderer -> existing Spectral Forge Audio Import.
// This is an import shortcut, not a Material save or automatic carrier conversion.
async function __mlSendRawToAudioImport(request) {
  const rendered = await VR(request);
  if (!(rendered?.blob instanceof Blob) || !rendered.blob.size)
    throw new Error("Rendered Melodic Loop audio is empty.");
  const file = new File([rendered.blob], rendered.fileName, {
    type: rendered.blob.type || "audio/wav"
  });
  request.stopAllForge2Preview("Sending Melodic Loop mix to Spectral Forge Audio Import…");
  RG(wG(file, "melodic-loop-distribution"));
  request.setStatus(
    "Raw Melodic Loop audio submitted to Spectral Forge Audio Import · ready for Extract Timbre after loading."
  );
}
/* ML-DC-004 RAW AUDIO HANDOFF END */
async function __mlSendRenderedAudioToSpectral(request) {
  const rendered = await VR(request);
  const raw = await Cg(
    new File([rendered.blob], rendered.fileName, { type: rendered.blob.type || "audio/wav" })
  );
  const source = sg(raw, { startSec: 0 });
  const target = pe.getState().spectralData,
    grid = new ph(target.width, target.height);
  await PB(source, grid, { readMode: "hybrid" }, (progress) =>
    request.setStatus("Preparing Spectral Forge audio " + Math.round(progress * 65) + "%")
  );
  const asset = await av(source, (progress) =>
    request.setStatus("Preparing Spectral Forge audio " + Math.round(65 + progress * 35) + "%")
  );
  request.stopAllForge2Preview("Transferring rendered composition to Spectral Forge…");
  QLe({
    target: "legacy",
    origin: "melodic-loop",
    name: request.materialExport.name,
    bars: rendered.bars,
    beatsPerBar: rendered.beatsPerBar,
    bpm: rendered.bpm,
    guideSegments: rendered.guideSegments,
    guideMarkers: rendered.guideMarkers,
    audioPrepared: {
      version: "melodic-audio-v1",
      asset,
      data: grid.cloneData(),
      width: grid.width,
      height: grid.height
    }
  });
  request.onRequestModeChange?.("experimental");
  request.setStatus("Rendered composition prepared for Spectral Forge.");
}

return Object.freeze({"eKe":eKe});
})()
