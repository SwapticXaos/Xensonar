/**
 * Canonical Room — Melodic Loop Composer UI, Toolbars & Piano-Roll Renderer
 *
 * Part of the js-018-xen-room-canonical IIFE. Owns:
 *   - Primary Melodic Loop Composer view (yQe)
 *   - Logic-view & transport header bars (SQe, AQe) and Bass bridge (HQe)
 *   - Microtonal Piano-Roll canvas renderer (tUe, oUe) and undo/hotkey helpers (gUe..SUe)
 */
function yQe({
  quickAccessProps: __mlQuickAccessProps,
  loopComposer: e,
  drumPatternLabel: __mlPatternLabel,
  onCycleSharedDrum: __mlCycleSharedDrum,
  bassPatternOptions: t,
  activeLoopPitchIndex: n,
  activeLoopPitchStep: r,
  melodicPreviewNotes: a,
  autoZoomOnDenseOverlap: o,
  lockTrackEditing: i,
  chordVoicing: s,
  chordStrumSteps: l,
  chordVelocitySlope: c,
  composerCursor: d,
  clipComposerRef: p,
  composerOverviewRef: f,
  composerVerticalOverviewRef: b,
  onMutateLoopComposer: g,
  onSetLoopTrackInstrumentPreset: y,
  melodicInstrumentOptionGroups: x,
  melodicSampleEntries: A,
  onUploadMelodicSamples: M,
  onImportSpectralSelectionAsMelodicSample: v,
  canImportSpectralSelectionAsMelodicSample: w,
  onDeleteMelodicSample: R,
  onRenameMelodicSample: k,
  onUpdateMelodicSampleBaseHz: I,
  onPreviewMelodicSampleReferencePitch: E,
  onSetMelodicSampleTempoProfile: F,
  onPreviewMelodicSampleTempoProfile: L,
  onUpdateMelodicSampleEnvelope: B,
  melodicProjectChoices: O,
  selectedMelodicProjectId: T,
  canDeleteMelodicProject: _,
  materialEntries: G,
  materialImportRequestNonce: j,
  onImportMaterialToMelodicLoop: N,
  onFragmentMaterialBaseSelection: W,
  materialFragmentPrepActive: V,
  onLoadMelodicProject: U,
  onComposeFromScratch: H,
  onSaveMelodicProject: q,
  onDeleteMelodicProject: K,
  onExportWorkspaceArchive: Y,
  onImportWorkspaceArchive: J,
  hasWorkspacePackageContent: Z,
  onToggleTrackEnabled: te,
  canUndo: X,
  canRedo: Q,
  onUndo: ne,
  onRedo: ee,
  onApplyTrackPatternPreset: ie,
  onResetTrackPattern: de,
  onOnlyYouTrack: oe,
  onPreviewTrackInstrumentSelection: ue,
  onPreviewEnabledTracks: fe,
  onPreviewSelectedNote: he,
  onStopEnabledTracksPreview: re,
  onSelectTrack: le,
  onShiftPitchWindow: Ae,
  onBarsChange: ce,
  onSegmentCountChange: ge,
  onCanvasWheel: Ce,
  onCanvasMouseDown: Re,
  onCanvasMouseMove: se,
  onCanvasMouseUp: xe,
  onCanvasMouseLeave: Be,
  onCanvasContextMenu: Ie,
  onJumpHorizontalOverview: Qe,
  onStartHorizontalOverviewDrag: Ne,
  onJumpVerticalOverview: Ue,
  onStartVerticalOverviewDrag: Ye,
  onResetVerticalOverview: Ve,
  onActivePitchOffsetChange: tt,
  onResetActivePitchOffset: dt,
  onZoomXChange: gt,
  onScrollXChange: Ge,
  onZoomYChange: Te,
  onScrollYChange: rt,
  onBeatsPerBarChange: lt,
  onResetZoom: ut,
  onAutoZoomChange: at,
  onLockTrackEditingChange: qe,
  onChordVoicingChange: mt,
  onChordStrumStepsChange: It,
  onChordVelocitySlopeChange: Ct,
  onFreezeSelectedNoteToSample: St
}) {
  const [At, Et] = P.useState(!1),
    [__mlSampleOpen, __mlSetSampleOpen] = P.useState(false),
    [__mlSampleDeleteMode, __mlSetSampleDeleteMode] = P.useState(false),
    [__mlDrumButtonOn, __mlSetDrumButtonOn] = P.useState(__mlDrumsAudible),
    [__mlLocalPhase, __mlSetLocalPhase] = P.useState(__mlPhase),
    [__melodicPitchSlot, __melodicSetPitchSlot] = P.useState(0);
  P.useEffect(() => __mlSubscribe(__mlSetLocalPhase), []);
  P.useEffect(() => {
    const t = p.current;
    if (!t) return;
    const update = () =>
      __melodicSetPitchSlot(Math.max(0, (t.getBoundingClientRect().width * 152) / 1360 - 20));
    update();
    if (typeof ResizeObserver !== "function" || !(t instanceof Element)) return;
    const obs = new ResizeObserver(update);
    obs.observe(t);
    return () => obs.disconnect();
  }, [p]);
  const __mlCompactInline = __melodicPitchSlot >= 44;
  const __mlTransportProps = {
    phase: __mlLocalPhase,
    drums: __mlDrumButtonOn,
    pattern: __mlPatternLabel,
    onPlay: fe,
    onStop: () => re("Preview stopped."),
    onDrums: () => {
      const next = !__mlDrumButtonOn;
      __mlSetDrumButtonOn(next);
      __mlToggleDrums(next);
    },
    onNext: () => __mlCycleSharedDrum?.()
  };
  const [be, ve] = P.useState(null),
    Je = uQe(A),
    {
      importBodyRackRef: Oe,
      showMaterialImportMenu: Xe,
      setShowMaterialImportMenu: it,
      selectedMaterialImportId: Ze,
      setSelectedMaterialImportId: st,
      materialAnchorHzDraft: ht,
      setMaterialAnchorHzDraft: ft,
      materialImportBusy: Ot,
      materialImportActionMessage: un,
      setMaterialImportActionMessage: Xt,
      carrierPinkVariant: hn,
      setCarrierPinkVariant: fn,
      roundedAnchorPreview: Ut,
      pendingColoredImport: He,
      importLaneColorDraft: _e,
      setImportLaneColorDraft: ot,
      confirmColoredImport: kt,
      cancelColoredImport: Ke,
      commitMaterialImportSelection: Mt,
      rebuildAndImportAudioPaintEntry: Fe,
      editAudioPaintEntryInSpectralForge: pt
    } = K7e({
      materialEntries: G,
      materialImportRequestNonce: j,
      loopComposer: e,
      onMutateLoopComposer: g,
      onImportMaterialToMelodicLoop: N
    }),
    an = P.useCallback(() => {
      window.requestAnimationFrame(() => {
        p.current?.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
      });
    }, [p]),
    Pt = w || typeof v == "function",
    [Dn, er] = P.useState(null),
    [tr, yn] = P.useState(!1),
    [__mlOpenSoundMenu, __mlSetOpenSoundMenu] = P.useState(null),
    __mlActiveSoundCardRef = P.useRef(null),
    {
      activeGridRack: Yt,
      libraryOptions: Ca,
      setStoredActiveGridRack: ta,
      resetStoredActiveGridRack: Ir,
      getLabel: Ja
    } = Y6(),
    ma = P.useCallback(
      (je) => {
        const Jt = Ja(je);
        g((Bt) => {
          ((Bt.tuning = je), (Bt.repetitionModel = am(je)));
          const An = th(Bt);
          ((Bt.pitchLines = An.nextPitchLines),
            (Bt.pitchSteps = An.nextPitchSteps),
            (Bt.notes = An.nextNotes),
            (Bt.selectedNoteId = An.validSelectedNoteId));
        }, `${Jt} applied in Melodic Loop.`);
      },
      [Ja, g]
    ),
    Oo = P.useCallback(
      (je) => {
        ta(je);
      },
      [ta]
    ),
    cl = P.useCallback(() => {
      Ir();
    }, [Ir]),
    ka = P.useCallback(
      (je) => {
        const Bt = (
          je.dataTransfer.getData("application/xensonar-sample-id") ||
          je.dataTransfer.getData("text/x-xensonar-sample-id") ||
          je.dataTransfer.getData("text/plain") ||
          Dn ||
          ""
        ).trim();
        return Bt && A.some((An) => An.id === Bt) ? Bt : null;
      },
      [Dn, A]
    ),
    po = P.useCallback(
      (je, Jt) => {
        if (Tp(Jt)) return !1;
        if (Dn && A.some((An) => An.id === Dn)) return !0;
        const Bt = Array.from(je.dataTransfer?.types ?? []);
        return (
          Bt.includes("application/xensonar-sample-id") ||
          Bt.includes("text/x-xensonar-sample-id") ||
          Bt.includes("text/plain")
        );
      },
      [Dn, A]
    ),
    nr = P.useCallback(
      (je, Jt) => {
        if (Tp(Jt)) return !1;
        const Bt = ka(je);
        return Bt
          ? (je.preventDefault(), je.stopPropagation(), y(Jt, `sample:${Bt}`), le(Jt), er(null), !0)
          : !1;
      },
      [le, y, ka]
    );
  const __mlSelectPitchOnMouseDown = P.useCallback(
    (evt) => {
      if (evt.button === 0) {
        const canvas = p.current,
          hit = canvas
            ? wx(canvas, evt.clientX, evt.clientY, e, {
                lockTrackEditing: i,
                materialFragmentPrepActive: V
              })
            : null;
        if (hit && (hit.inGutter || hit.inGrid)) {
          const line = e.pitchLines[hit.channelIndex];
          if (line)
            ve({
              channelIndex: hit.channelIndex,
              draft: __mlExactHzText(Su(line)),
              editing: false,
              error: null
            });
        }
      }
      Re(evt);
    },
    [p, e, i, V, Re]
  );
  const __mlSoundMenuSize = Math.min(
    330,
    42 + x.reduce((sum, group) => sum + 27 + 32 * group.options.length, 0)
  );
  const __mlSoundMenuLayout = (card) => {
    const rect = card.getBoundingClientRect(),
      below = Math.max(0, window.innerHeight - rect.bottom - 8),
      above = Math.max(0, rect.top - 8),
      up = below < Math.min(230, __mlSoundMenuSize) && above > below;
    return { up, maxHeight: Math.max(64, Math.min(__mlSoundMenuSize, (up ? above : below) - 10)) };
  };
  P.useEffect(() => {
    if (!__mlOpenSoundMenu) return;
    const dismiss = (event) => {
        if (!__mlActiveSoundCardRef.current?.contains(event.target)) __mlSetOpenSoundMenu(null);
      },
      key = (event) => {
        if (event.key === "Escape") __mlSetOpenSoundMenu(null);
      },
      relayout = () => {
        const card = __mlActiveSoundCardRef.current;
        if (!card) return;
        const geometry = __mlSoundMenuLayout(card);
        __mlSetOpenSoundMenu((previous) =>
          previous &&
          (previous.up !== geometry.up || Math.abs(previous.maxHeight - geometry.maxHeight) > 1)
            ? { ...previous, ...geometry }
            : previous
        );
      };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", relayout, true);
    window.addEventListener("resize", relayout);
    return () => {
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", relayout, true);
      window.removeEventListener("resize", relayout);
    };
  }, [__mlOpenSoundMenu?.trackId, __mlSoundMenuSize]);
  const li = P.useCallback(() => {
      if (!be) return;
      const je = Number(be.draft.trim().replace(",", "."));
      if (!Number.isFinite(je) || je <= 0) {
        ve((qt) => qt && { ...qt, error: "Please enter a positive Hz value." });
        return;
      }
      const Jt = je,
        Bt = e.pitchLines[be.channelIndex] ?? null;
      if (!Bt || !Number.isFinite(Bt.hz) || Bt.hz <= 0) {
        ve((qt) => qt && { ...qt, error: "Grid step is not editable." });
        return;
      }
      const An = 1200 * Math.log2(Jt / Bt.hz),
        Sn = Bt.hz * Math.pow(2, -240 / 1200),
        na = Bt.hz * Math.pow(2, 240 / 1200);
      if (An < -240 - 1e-6 || An > 240 + 1e-6) {
        ve(
          (qt) =>
            qt && {
              ...qt,
              error: `Outside the previous triangle range (${Sn.toFixed(1)}–${na.toFixed(1)} Hz).`
            }
        );
        return;
      }
      (g(
        (qt) => {
          const Kr = qt.pitchLines[be.channelIndex],
            _i = qt.pitchSteps[be.channelIndex];
          Kr && ((Kr.offsetCents = An), _i && (_i.offsetCents = An));
        },
        `Grid step set · ${__mlExactHzText(Jt)} Hz`
      ),
        ve((qt) => qt && { ...qt, editing: false, error: null, draft: __mlExactHzText(Jt) }));
    }, [e.pitchLines, g, be]),
    xr = P.useMemo(
      () => e.notes.find((je) => je.id === e.selectedNoteId) ?? null,
      [e.notes, e.selectedNoteId]
    ),
    pa = P.useMemo(
      () => (xr ? (e.tracks.find((je) => je.id === xr.trackId) ?? null) : null),
      [e.tracks, xr]
    ),
    Ni = P.useMemo(() => oR(e, xr), [e, xr]),
    ci = P.useMemo(() => (Ni ? (A.find((je) => je.id === Ni) ?? null) : null), [A, Ni]),
    Na = P.useMemo(() => (ps(xr) ? xr : null), [xr]),
    ul = P.useMemo(
      () =>
        e.notes
          .filter((je) => ps(je))
          .map((je) => {
            const Jt = e.tracks.find((Sn) => Sn.id === je.trackId) ?? null,
              Bt = uc(je),
              An =
                (je.fragmentCount ?? 1) > 1
                  ? ` ${Math.max(1, je.fragmentIndex ?? 1)}/${Math.max(1, je.fragmentCount ?? 1)}`
                  : "";
            return {
              noteId: je.id,
              label: `${Jt?.label || Bt} · ${Bt}${An}`,
              color: Jt?.color ?? "#ec4899",
              pendingAnchor: je.pendingPitchAnchor === !0
            };
          }),
      [e.notes, e.tracks]
    ),
    ui = P.useCallback(
      (je) => {
        const Jt = e.notes.find((Sn) => Sn.id === je && ps(Sn)) ?? null;
        if (!Jt) return;
        const Bt = e.tracks.find((Sn) => Sn.id === Jt.trackId) ?? null,
          An = uc(Jt);
        g(
          (Sn) => {
            const na = Sn.notes.find((qt) => qt.id === je && ps(qt)) ?? null;
            na &&
              ((Sn.selectedNoteId = na.id),
              (Sn.selectedTrackId = na.trackId),
              Sn.activeTrackIds.includes(na.trackId) || Sn.activeTrackIds.push(na.trackId));
          },
          `Cut target selected: ${Bt?.label || An} · ${An}.`,
          { history: !1 }
        );
      },
      [e.notes, e.tracks, g]
    ),
    vs = P.useMemo(() => {
      const je = new Set(e.notes.filter((Jt) => Tp(Jt.trackId)).map((Jt) => Jt.trackId));
      return `${je.size} Import Track${je.size === 1 ? "" : "s"}`;
    }, [e.notes]),
    Oi = P.useMemo(() => {
      if (!xr) return "—";
      const je = wa(e, xr);
      return e.pitchSteps[je]?.label ?? `Channel ${je + 1}`;
    }, [e, xr]);
  return (
    P.useEffect(() => {
      const je = () => yn(!0),
        Jt = (Bt) => {
          const Sn = Bt.detail?.tuning;
          Sn && ma(Sn);
        };
      return (
        window.addEventListener(tF, je),
        window.addEventListener(nF, Jt),
        () => {
          (window.removeEventListener(tF, je), window.removeEventListener(nF, Jt));
        }
      );
    }, [ma]),
    u.jsxs("div", {
      className: "space-y-4",
      children: [
        u.jsx("div", {
          className: "space-y-3",
          children: u.jsxs("div", {
            className: "space-y-3 rounded border border-neutral-800 bg-black/40 p-3",
            children: [
              u.jsxs("div", {
                className: "space-y-3",
                children: [
                  u.jsx(mQe, {
                    selectedMelodicProjectId: T,
                    melodicProjectChoices: O,
                    canDeleteMelodicProject: _,
                    onLoadMelodicProject: U,
                    onComposeFromScratch: H,
                    onSaveMelodicProject: q,
                    onDeleteMelodicProject: K,
                    onExportWorkspaceArchive: Y,
                    onImportWorkspaceArchive: J,
                    hasWorkspacePackageContent: Z,
                    loopComposer: e,
                    onMutateLoopComposer: g,
                    melodicInstrumentOptionGroups: x,
                    onSetLoopTrackInstrumentPreset: y,
                    onPreviewTrackInstrumentSelection: ue,
                    gridTuningOptions: Ca,
                    sampleCount: A.length,
                    openSampleDatabase: __mlSampleOpen,
                    onToggleSampleDatabase: () => __mlSetSampleOpen((v) => !v),
                    onUploadMelodicSamples: M,
                    instrumentCount: melodicInstrumentTracks(e).length,
                    onAddInstrument: () =>
                      g((composer) => {
                        addMelodicInstrument(composer);
                      }, "Instrument added."),
                    onRemoveInstrument: () => {
                      const tracks = melodicInstrumentTracks(e),
                        last = tracks[tracks.length - 1];
                      if (!last || tracks.length <= 4) return;
                      const count = e.notes.filter((note) => note.trackId === last.id).length;
                      if (
                        count &&
                        !window.confirm(
                          `Remove ${last.label || `Instrument ${tracks.length}`} and its ${count} note block(s)?`
                        )
                      )
                        return;
                      g((composer) => {
                        removeLastMelodicInstrument(composer);
                      }, "Additional instrument removed.");
                    }
                  }),
                  u.jsx(lQe, {
                    samplePlaybackSettings: e.samplePlaybackSettings,
                    onMutateLoopComposer: g,
                    open: __mlSampleOpen,
                    onOpenChange: __mlSetSampleOpen,
                    deleteMode: __mlSampleDeleteMode,
                    onDeleteModeChange: __mlSetSampleDeleteMode,
                    melodicSampleEntries: A,
                    showSpectralSampleHelp: At,
                    onToggleSpectralSampleHelp: () => Et((je) => !je),
                    spectralSamplePathAvailable: Pt,
                    onUploadMelodicSamples: M,
                    onDeleteMelodicSample: R,
                    onRenameMelodicSample: k,
                    onUpdateMelodicSampleBaseHz: I,
                    onPreviewMelodicSampleReferencePitch: E,
                    onSetMelodicSampleTempoProfile: F,
                    onPreviewMelodicSampleTempoProfile: L,
                    onUpdateMelodicSampleEnvelope: B,
                    sampleContextMenuRef: Je.sampleContextMenuRef,
                    sampleContextMenu: Je.sampleContextMenu,
                    onOpenSampleContextMenu: Je.openSampleContextMenu,
                    onCloseSampleContextMenu: Je.closeSampleContextMenu,
                    selectedContextSample: Je.selectedContextSample,
                    sampleBaseHzDraft: Je.sampleBaseHzDraft,
                    onSampleBaseHzDraftChange: Je.setSampleBaseHzDraft,
                    sampleDurationDraft: Je.sampleDurationDraft,
                    onSampleDurationDraftChange: Je.setSampleDurationDraft,
                    sampleTempoModeDraft: Je.sampleTempoModeDraft,
                    onSampleTempoModeDraftChange: Je.setSampleTempoModeDraft,
                    showMaterialImportMenu: Xe,
                    onOpenMaterialImportMenu: () => {
                      (Xt(null), it(!0));
                    },
                    onCloseMaterialImportMenu: () => {
                      (Xt(null), it(!1));
                    },
                    materialEntries: G,
                    selectedMaterialImportId: Ze,
                    onSelectMaterialImportId: st,
                    materialAnchorHzDraft: ht,
                    onMaterialAnchorHzDraftChange: ft,
                    roundedAnchorPreview: Ut,
                    materialImportBusy: Ot,
                    audioPaintVariant: hn,
                    onAudioPaintVariantChange: fn,
                    onConfirmMaterialImport: Mt,
                    onRepairAudioPaintEntry: Fe,
                    onEditAudioPaintEntry: pt,
                    materialImportActionMessage: un,
                    onSampleCardDragStart: er,
                    onSampleCardDragEnd: () => er(null)
                  }),
                  u.jsxs("div", {
                    className:
                      "melodic-instrument-cards relative grid items-start gap-2 md:grid-cols-2 xl:grid-cols-4",
                    children: [
                      e.tracks.map((je, Jt) => {
                        const Bt = e.selectedTrackId === je.id,
                          An = isSavedEntrophonSound(je.instrumentPreset)
                            ? (entrophonFindInstrument(je.instrumentPreset, e)?.name ??
                              "Entrophon Instrument")
                            : je.instrumentPreset?.startsWith("nodal:")
                              ? (nodalFindInstrument(je.instrumentPreset, e)?.name ??
                                "Nodal-Instrument")
                              : uL(je.instrumentPreset, A),
                          Sn = je.enabled,
                          __solo =
                            e.tracks.length > 1 &&
                            e.tracks.every((x) => x.enabled === (x.id === je.id)),
                          na = {
                            "--ml-c": je.color,
                            borderColor: je.color,
                            boxShadow: Bt
                              ? `0 0 0 3px ${je.color}bb inset,0 0 16px ${je.color}44`
                              : void 0,
                            background: Bt ? `${je.color}18` : void 0
                          };
                        return u.jsxs(
                          "div",
                          {
                            ref:
                              __mlOpenSoundMenu?.trackId === je.id ? __mlActiveSoundCardRef : null,
                            "data-ml-instrument-card": je.id,
                            className: `relative rounded border bg-neutral-950/60 p-2 text-xs transition-all ${Bt ? "text-white ring-2 ring-offset-1 ring-offset-neutral-950" : "text-neutral-300"}`,
                            style: {
                              ...na,
                              "--tw-ring-color": Bt ? je.color : "transparent",
                              zIndex: __mlOpenSoundMenu?.trackId === je.id ? 100 : 1
                            },
                            onDragOver: (qt) => {
                              po(qt, je.id) &&
                                (qt.preventDefault(), (qt.dataTransfer.dropEffect = "copy"));
                            },
                            onDrop: (qt) => {
                              nr(qt, je.id);
                            },
                            onDragEnd: () => er(null),
                            title: Tp(je.id)
                              ? void 0
                              : "Drop a sample from the database here to switch Instrument 1–8 directly.",
                            children: [
                              u.jsxs("div", {
                                className: "flex w-full min-w-0 items-stretch",
                                children: [
                                  u.jsxs("button", {
                                    type: "button",
                                    onClick: () => {
                                      le(je.id);
                                      void ue(je.id, je.instrumentPreset);
                                    },
                                    onDragOver: (qt) => {
                                      po(qt, je.id) &&
                                        (qt.preventDefault(),
                                        (qt.dataTransfer.dropEffect = "copy"));
                                    },
                                    onDrop: (qt) => {
                                      nr(qt, je.id);
                                    },
                                    className:
                                      "min-w-0 flex-1 rounded border px-3 py-2 text-left transition hover:bg-neutral-900/70",
                                    style: {
                                      borderColor: je.color,
                                      background: Bt ? `${je.color}22` : void 0,
                                      color: Bt ? "#f8fafc" : void 0
                                    },
                                    children: [
                                      u.jsxs("div", {
                                        className: "font-semibold",
                                        children: [
                                          Bt ? "● " : "",
                                          je.label || `Instrument ${Jt + 1}`,
                                          An && An !== (je.label || `Instrument ${Jt + 1}`)
                                            ? ": " + An
                                            : "",
                                          Bt ? " · SELECTED" : ""
                                        ]
                                      }),
                                      u.jsxs("div", {
                                        className: "mt-1 text-[11px] text-neutral-400",
                                        children: [
                                          __solo ? "SOLO · " : "",
                                          Sn ? "On" : "Mute",
                                          " · ",
                                          e.notes.filter((qt) => qt.trackId === je.id).length,
                                          " Blocks"
                                        ]
                                      })
                                    ]
                                  }),
                                  u.jsx("div", {
                                    className: "melodic-card-sound-select ml-1 w-9 shrink-0",
                                    children: u.jsx("button", {
                                      type: "button",
                                      className:
                                        "flex h-full w-full items-center justify-center rounded border bg-neutral-950 text-lg text-neutral-100 hover:bg-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1",
                                      style: { borderColor: je.color },
                                      "aria-label": `${je.label || `Instrument ${Jt + 1}`} sounds`,
                                      "aria-haspopup": "listbox",
                                      "aria-expanded": __mlOpenSoundMenu?.trackId === je.id,
                                      onClick: (event) => {
                                        if (__mlOpenSoundMenu?.trackId === je.id) {
                                          __mlSetOpenSoundMenu(null);
                                          return;
                                        }
                                        const card = event.currentTarget.closest(
                                          "[data-ml-instrument-card]"
                                        );
                                        if (!card) return;
                                        __mlSetOpenSoundMenu({
                                          trackId: je.id,
                                          ...__mlSoundMenuLayout(card)
                                        });
                                      },
                                      children: "⌄"
                                    })
                                  })
                                ]
                              }),
                              u.jsxs("div", {
                                className: "melodic-track-mix mt-2",
                                children: [
                                  u.jsxs("div", {
                                    className: "melodic-track-actions",
                                    children: [
                                      u.jsx("button", {
                                        type: "button",
                                        onClick: () => te(je.id),
                                        className: `rounded border px-2 py-1 ${Sn ? "text-emerald-100" : "text-amber-100"}`,
                                        style: {
                                          borderColor: je.color,
                                          background: Sn ? `${je.color}22` : "rgba(82,82,91,0.28)"
                                        },
                                        children: Sn ? "On" : "Mute"
                                      }),
                                      u.jsx("button", {
                                        type: "button",
                                        onClick: () => de(je.id),
                                        className:
                                          "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900",
                                        children: "Reset"
                                      }),
                                      u.jsx("button", {
                                        type: "button",
                                        onClick: () => oe(je.id),
                                        "aria-pressed": __solo,
                                        className: `rounded border px-2 py-1 font-semibold transition ${__solo ? "border-emerald-300 bg-emerald-700/35 text-white shadow-[0_0_8px_rgba(52,211,153,0.4)]" : "border-fuchsia-700/70 text-fuchsia-100 hover:bg-fuchsia-950/30"}`,
                                        children: __solo ? "All Together Now" : "Only You"
                                      })
                                    ]
                                  }),
                                  u.jsx(__MelodicTrackVolume, { track: je, index: Jt, mutate: g }),
                                  u.jsxs("div", {
                                    className: "melodic-pattern-pan",
                                    children: [
                                      u.jsx("span", {
                                        className: "melodic-pattern-label",
                                        children: "Pattern"
                                      }),
                                      ...bQe.map((qt) => {
                                        const Kr = je.patternPresetId === qt.id;
                                        return u.jsx(
                                          "button",
                                          {
                                            type: "button",
                                            title: qt.label,
                                            "aria-label": qt.label,
                                            onClick: () => ie(je.id, qt.id),
                                            className: `melodic-pattern-choice rounded border px-2 py-1 ${Kr ? "text-white" : "text-neutral-300 hover:bg-neutral-900"}`,
                                            style: {
                                              borderColor: je.color,
                                              background: Kr ? `${je.color}22` : void 0
                                            },
                                            children: qt.label.slice(-1)
                                          },
                                          `${je.id}-${qt.id}`
                                        );
                                      })
                                    ]
                                  }),
                                  u.jsx(__MelodicTrackPan, { track: je, index: Jt, mutate: g })
                                ]
                              }),
                              null,
                              __mlOpenSoundMenu?.trackId === je.id
                                ? u.jsx("div", {
                                    className:
                                      "melodic-card-sound-menu absolute z-[150] overflow-y-auto rounded border-2 bg-neutral-950/95 p-2 text-xs backdrop-blur-sm",
                                    "data-ml-overlay": "true",
                                    role: "listbox",
                                    "aria-label": `${je.label || `Instrument ${Jt + 1}`} available sounds`,
                                    style: {
                                      borderColor: je.color,
                                      top: __mlOpenSoundMenu.up ? "auto" : "calc(100% + 6px)",
                                      bottom: __mlOpenSoundMenu.up ? "calc(100% + 6px)" : "auto",
                                      left: 0,
                                      width: "100%",
                                      maxHeight: __mlOpenSoundMenu.maxHeight,
                                      boxShadow: `0 18px 36px rgba(0,0,0,.92),0 0 0 1px ${je.color}70`
                                    },
                                    children: x.map((group) =>
                                      u.jsxs(
                                        "div",
                                        {
                                          role: "group",
                                          "aria-label": group.label,
                                          className: "mb-1 last:mb-0",
                                          children: [
                                            u.jsx("div", {
                                              className:
                                                "mb-1 mt-2 border-b pb-1 text-[10px] font-semibold uppercase tracking-wider first:mt-0",
                                              style: {
                                                borderColor: `${je.color}55`,
                                                color: je.color
                                              },
                                              children: group.label
                                            }),
                                            ...group.options.map((opt) =>
                                              u.jsx(
                                                "button",
                                                {
                                                  type: "button",
                                                  role: "option",
                                                  "aria-selected":
                                                    opt.id === (je.instrumentPreset || "subPulse"),
                                                  className:
                                                    "mb-0.5 flex w-full items-center rounded px-2 py-1.5 text-left text-xs text-neutral-100 hover:bg-white/10 focus-visible:outline focus-visible:outline-2",
                                                  style: {
                                                    background:
                                                      opt.id === (je.instrumentPreset || "subPulse")
                                                        ? `${je.color}38`
                                                        : void 0,
                                                    outlineColor: je.color
                                                  },
                                                  onClick: () => {
                                                    y(je.id, opt.id);
                                                    __mlSetOpenSoundMenu(null);
                                                  },
                                                  children:
                                                    (opt.id === (je.instrumentPreset || "subPulse")
                                                      ? "✓  "
                                                      : "   ") + opt.label
                                                },
                                                opt.id
                                              )
                                            )
                                          ]
                                        },
                                        group.id
                                      )
                                    )
                                  })
                                : null
                            ]
                          },
                          je.id
                        );
                      })
                    ]
                  })
                ]
              }),
              u.jsxs("div", {
                ref: Oe,
                "data-xensonar-melodic-import-body-rack": "true",
                className:
                  "grid gap-3 rounded border border-neutral-800 bg-neutral-950/60 px-3 py-3 text-xs text-neutral-300 md:grid-cols-[10rem_minmax(15rem,1fr)] xl:grid-cols-[10rem_minmax(18rem,1fr)_auto]",
                children: [
                  u.jsxs("div", {
                    className: "melodic-bars-controls min-w-0 space-y-2",
                    children: [
                      u.jsxs("label", {
                        className: "space-y-1 text-xs text-neutral-400",
                        children: [
                          u.jsx("span", {
                            className: "uppercase tracking-[0.18em] text-neutral-500",
                            children: "Number of Bars"
                          }),
                          u.jsx("input", {
                            type: "number",
                            min: 1,
                            max: __xenMaxPatternBars,
                            step: 1,
                            value: e.bars,
                            onChange: (je) => ce(Number(je.target.value)),
                            className:
                              "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "flex flex-wrap gap-2 text-xs",
                        children: [
                          u.jsx("button", {
                            type: "button",
                            onClick: ne,
                            disabled: !X,
                            className:
                              "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900 disabled:opacity-40",
                            children: "Undo"
                          }),
                          u.jsx("button", {
                            type: "button",
                            onClick: ee,
                            disabled: !Q,
                            className:
                              "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900 disabled:opacity-40",
                            children: "Redo"
                          })
                        ]
                      }),
                      u.jsx(__MelodicTransportControls, {
                        ...__mlTransportProps,
                        placement: "primary"
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "space-y-2",
                    children: [
                      u.jsxs("div", {
                        className: "flex flex-wrap items-center justify-between gap-2",
                        children: [
                          u.jsx("span", {
                            className: "uppercase tracking-[0.18em] text-neutral-500",
                            children: "Bar Segments (Guide Markers)"
                          }),
                          u.jsxs("div", {
                            className: "flex items-center gap-2",
                            children: [
                              u.jsx("button", {
                                type: "button",
                                onClick: () => ge(e.segmentCount - 1),
                                className:
                                  "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900",
                                children: "−"
                              }),
                              u.jsx("input", {
                                type: "number",
                                min: 1,
                                max: 16,
                                step: 1,
                                value: e.segmentCount,
                                onChange: (je) => ge(Number(je.target.value)),
                                className:
                                  "w-20 border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-neutral-100"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => ge(e.segmentCount + 1),
                                className:
                                  "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900",
                                children: "+"
                              })
                            ]
                          })
                        ]
                      }),
                      u.jsx("input", {
                        type: "range",
                        min: 1,
                        max: 16,
                        step: 1,
                        value: e.segmentCount,
                        onChange: (je) => ge(Number(je.target.value)),
                        className: "w-full"
                      })
                    ]
                  }),
                  u.jsx(L7e, {
                    materialFragmentPrepActive: V,
                    materialBaseFragmentCount: vs,
                    selectedMaterialBaseNote: Na,
                    selectedImportTrackLabel: pa?.label ?? null,
                    selectedImportTrackColor: pa?.color ?? null,
                    fragmentTargetOptions: ul,
                    onSelectFragmentTarget: ui,
                    onFragmentMaterialBaseSelection: W,
                    edgeHardness: (() => {
                      const values = e.notes.map((n) => [n.edgeFadeInMs, n.edgeFadeOutMs]);
                      if (!values.length) return 50;
                      const first = values[0];
                      if (
                        !Number.isFinite(first[0]) ||
                        first[0] !== first[1] ||
                        !values.every((v) => v[0] === first[0] && v[1] === first[1])
                      )
                        return 50;
                      return Math.max(0, Math.min(100, Math.round((100 * (50 - first[0])) / 49)));
                    })(),
                    edgeEditEnabled: e.notes.length > 0,
                    onEdgeHardnessChange: (hardness) => {
                      const ms = Math.max(
                        1,
                        Math.round(50 - (49 * Math.max(0, Math.min(100, hardness))) / 100)
                      );
                      g(
                        (composer) => {
                          for (const note of composer.notes) {
                            note.edgeFadeInMs = ms;
                            note.edgeFadeOutMs = ms;
                          }
                        },
                        `Edges: ${hardness >= 85 ? "Hard" : hardness <= 15 ? "Soft" : "Balanced"} (${ms} ms anti-click transition).`
                      );
                    }
                  })
                ]
              }),
              u.jsxs("div", {
                className: "flex items-stretch gap-3",
                children: [
                  u.jsxs("div", {
                    className: "min-w-0 flex-1 space-y-3",
                    children: [
                      u.jsxs("div", {
                        className:
                          "relative overflow-hidden rounded border border-neutral-800 bg-black",
                        onWheel: Ce,
                        children: [
                          u.jsx("canvas", {
                            ref: p,
                            width: 1360,
                            height: 700,
                            "data-xensonar-melodic-loop-workspace-canvas": "true",
                            className: "block h-[700px] w-full bg-black",
                            style: { cursor: d, userSelect: "none", touchAction: "none" },
                            onDragStart: (je) => je.preventDefault(),
                            onMouseDown: __mlSelectPitchOnMouseDown,
                            onMouseMove: se,
                            onMouseUp: xe,
                            onMouseLeave: Be,
                            onContextMenu: Ie
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className:
                          "rounded border border-neutral-800 bg-neutral-950/60 px-3 py-3 text-xs text-neutral-400",
                        children: [
                          u.jsxs("div", {
                            className: "flex flex-wrap items-center justify-between gap-3",
                            children: [
                              u.jsxs("div", {
                                children: [
                                  u.jsx("div", {
                                    className: "uppercase tracking-[0.2em] text-neutral-500",
                                    children: "Horizontal Zoom Window"
                                  }),
                                  u.jsx("div", {
                                    className: "mt-1 text-[11px] text-neutral-500",
                                    children:
                                      "Grab inside = move the view. Grab the sides = extend or shorten."
                                  })
                                ]
                              }),
                              u.jsx("div", {
                                className: "text-[11px] text-neutral-500",
                                children:
                                  "Mouse wheel or two-finger gesture zooms locally. Shift+wheel zooms vertically."
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: __mlCompactInline
                              ? "flex items-center gap-2"
                              : "flex flex-col gap-2",
                            children: [
                              u.jsxs("div", {
                                "data-xensonar-melodic-exact-hz": "true",
                                className: "flex shrink-0 items-center gap-2",
                                style: {
                                  width: Math.max(166, __mlCompactInline ? __melodicPitchSlot : 166)
                                },
                                children: [
                                  u.jsx("span", {
                                    "aria-hidden": "true",
                                    className: `h-2.5 w-2.5 shrink-0 rounded-full ${be ? "bg-sky-300 shadow-[0_0_7px_rgba(125,211,252,.65)]" : "border border-sky-700 bg-sky-950"}`
                                  }),
                                  be && e.pitchLines[be.channelIndex]
                                    ? u.jsxs("label", {
                                        className: "min-w-0 flex-1",
                                        children: [
                                          u.jsx("span", {
                                            className: "block truncate text-[10px] text-sky-300",
                                            children: `Step ${be.channelIndex + 1} · Hz`
                                          }),
                                          u.jsx("input", {
                                            type: "text",
                                            inputMode: "decimal",
                                            "aria-label": "Selected grid step frequency in Hertz",
                                            value: be.editing
                                              ? be.draft
                                              : __mlExactHzText(Su(e.pitchLines[be.channelIndex])),
                                            onChange: (je) =>
                                              ve((qt) =>
                                                qt
                                                  ? {
                                                      ...qt,
                                                      editing: true,
                                                      draft: je.target.value,
                                                      error: null
                                                    }
                                                  : qt
                                              ),
                                            onKeyDown: (je) => {
                                              if (je.key === "Enter") {
                                                je.preventDefault();
                                                li();
                                              } else if (je.key === "Escape") {
                                                je.preventDefault();
                                                ve((qt) =>
                                                  qt ? { ...qt, editing: false, error: null } : qt
                                                );
                                              }
                                            },
                                            className:
                                              "w-full min-w-0 rounded border border-sky-800/80 bg-black px-2 py-1 text-[12px] tabular-nums text-sky-100 focus:border-sky-400 focus:outline-none"
                                          }),
                                          be.error
                                            ? u.jsx("span", {
                                                role: "alert",
                                                className: "block text-[10px] text-rose-300",
                                                children: be.error
                                              })
                                            : null
                                        ]
                                      })
                                    : u.jsx("span", {
                                        className: "text-[10px] text-neutral-500",
                                        children: "Select pitch step"
                                      })
                                ]
                              }),
                              u.jsx("div", {
                                className: "min-w-0 flex-1",
                                children: u.jsx(h7e, {
                                  overviewRef: f,
                                  loopComposer: e,
                                  onJump: Qe,
                                  onStartDrag: Ne,
                                  onPlayAtStep: (step) => {
                                    const total = Math.max(1, Xa(e)),
                                      target = Math.max(
                                        0,
                                        Math.min(total - 0.001, Number.isFinite(step) ? step : 0)
                                      );
                                    if (S9e() && !b9e()?.drumPreviewOnly) {
                                      v9e(target);
                                    } else fe({ startStep: target });
                                  }
                                })
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: ut,
                                title: "Reset horizontal and vertical view",
                                "aria-label": "Reset View",
                                className:
                                  "shrink-0 rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-neutral-200 hover:bg-neutral-800",
                                children: "↺"
                              })
                            ]
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className:
                      "w-12 shrink-0 rounded border border-neutral-800 bg-neutral-950/60 p-2 text-[10px] text-neutral-500",
                    children: [
                      u.jsx("div", {
                        className: "mb-2 text-center uppercase tracking-[0.16em]",
                        children: "Y"
                      }),
                      u.jsx(f7e, {
                        overviewRef: b,
                        loopComposer: e,
                        activeLoopPitchIndex: n,
                        onJump: Ue,
                        onStartDrag: Ye,
                        onReset: Ve
                      })
                    ]
                  })
                ]
              }),
              u.jsx(T7e, {
                transportProps: __mlTransportProps,
                quickAccessProps: __mlQuickAccessProps,
                loopComposer: e,
                activeLoopPitchStep: r,
                selectedLoopNote: xr,
                selectedLoopTrackLabel: pa?.label ?? xr?.trackId ?? "—",
                selectedLoopStepLabel: Oi,
                selectedLoopSample: ci,
                melodicPreviewNotes: a,
                autoZoomOnDenseOverlap: o,
                lockTrackEditing: i,
                chordVoicing: s,
                chordStrumSteps: l,
                chordVelocitySlope: c,
                onMutateLoopComposer: g,
                onOpenSampleDetails: Je.openSampleContextMenuAtDefaultPosition,
                onPreviewSelectedNote: he,
                onStopEnabledTracksPreview: re,
                onActivePitchOffsetChange: tt,
                onResetActivePitchOffset: dt,
                onZoomXChange: gt,
                onScrollXChange: Ge,
                onZoomYChange: Te,
                onScrollYChange: rt,
                onBeatsPerBarChange: lt,
                onSegmentCountChange: ge,
                onResetZoom: ut,
                onAutoZoomChange: at,
                onLockTrackEditingChange: qe,
                onChordVoicingChange: mt,
                onChordStrumStepsChange: It,
                onChordVelocitySlopeChange: Ct,
                onFreezeSelectedNoteToSample: St,
                onScrollToWorkspace: an
              })
            ]
          })
        }),
        u.jsx(D7e, {
          open: He != null,
          importLabel: He?.importLabel ?? "Import Track",
          color: _e,
          busy: Ot,
          onColorChange: ot,
          onConfirm: () => {
            kt();
          },
          onCancel: Ke
        }),
        u.jsx(U6, {
          open: tr,
          currentTuning: e.tuning,
          activeRack: Yt,
          onClose: () => yn(!1),
          onRackChange: Oo,
          onActivateTuning: ma,
          onResetRack: cl,
          onUseInMelodicLoop: hQe
        })
      ]
    })
  );
}
function SQe({
  logicView: e,
  currentDrumPatternLabel: t,
  currentDrumKitLabel: n,
  currentMelodicPresetLabel: r,
  onSelectLogicView: a
}) {
  return u.jsxs("div", {
    className: "flex flex-wrap gap-3",
    children: [
      u.jsxs("button", {
        type: "button",
        onClick: () => a("melodic"),
        className: `min-w-[15rem] rounded-xl border px-5 py-3 text-left ${e === "melodic" ? "border-violet-500 bg-violet-950/35 text-violet-100 shadow-[0_0_0_1px_rgba(139,92,246,0.12)]" : "border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800"}`,
        children: [
          u.jsx("div", { className: "text-sm font-semibold", children: "Melodic Loop" }),
          u.jsx("div", {
            className: `mt-1 text-[11px] leading-relaxed ${e === "melodic" ? "text-violet-200/90" : "text-neutral-500"}`,
            children: "4–8 Instruments · 3 Patterns"
          })
        ]
      }),
      u.jsxs("button", {
        type: "button",
        onClick: () => a("drums"),
        className: `min-w-[15rem] rounded-xl border px-5 py-3 text-left ${e === "drums" ? "border-cyan-500 bg-cyan-950/35 text-cyan-100 shadow-[0_0_0_1px_rgba(34,211,238,0.12)]" : "border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800"}`,
        children: [
          u.jsx("div", { className: "text-sm font-semibold", children: "Drum Machine" }),
          u.jsxs("div", {
            className: `mt-1 text-[11px] leading-relaxed ${e === "drums" ? "text-cyan-200/90" : "text-neutral-500"}`,
            children: [t, " · ", n]
          })
        ]
      })
    ]
  });
}
function vQe({
  stacked: __mlStacked = !1,
  materialName: e,
  materialRole: t,
  materialBpm: n,
  materialBars: r,
  rootFollowPreferred: a,
  busy: o,
  canUndo: i,
  canRedo: s,
  hasRawSourceAsset: l,
  onMaterialNameChange: c,
  onMaterialRoleChange: d,
  onMaterialBpmChange: p,
  onMaterialBarsChange: f,
  onRootFollowPreferredChange: b,
  onUndo: g,
  onRedo: y,
  onStartMaterialGroovePreview: x,
  onSendMelodicLoopToXensonar: A,
  onSendToSpectralForge: M,
  onSendRawToAudioImport: __mlRawAudioImport,
  onSendDirectSourceToXensonar: v
}) {
  return u.jsxs("section", {
    "data-ml-quick-access": "f326",
    className:
      "rounded border border-neutral-700/70 bg-neutral-950/70 p-3 text-xs text-neutral-300",
    children: [
      u.jsxs("div", {
        className: "flex flex-wrap items-center justify-between gap-2",
        children: [
          u.jsx("div", {
            className: "font-semibold uppercase tracking-[0.13em] text-neutral-300",
            children: "Distribution · Melodic Loop"
          }),
          u.jsxs("div", {
            className: "flex items-center gap-2",
            children: [
              u.jsx("button", {
                type: "button",
                "data-ml-dist": "undo",
                "aria-label": "Undo",
                onClick: g,
                disabled: !i,
                className:
                  "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900 disabled:opacity-40",
                children: "↶ Undo"
              }),
              u.jsx("button", {
                type: "button",
                "data-ml-dist": "redo",
                "aria-label": "Redo",
                onClick: y,
                disabled: !s,
                className:
                  "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900 disabled:opacity-40",
                children: "↷ Redo"
              })
            ]
          })
        ]
      }),
      u.jsxs("label", {
        className: "xen-ml-composition-name text-neutral-200",
        children: [
          u.jsxs("span", {
            className: "xen-ml-composition-caption",
            "aria-hidden": "true",
            children: [
              u.jsx("span", { className: "f35-navigator-name-glyph", children: "NAME" }),
              u.jsx("span", { className: "f35-navigator-name-colon", children: ":" })
            ]
          }),
          u.jsx("input", {
            type: "text",
            value: e,
            onChange: (w) => c(w.target.value),
            maxLength: 160,
            "aria-label": "Distribution composition name",
            placeholder: "Name this composition",
            className:
              "min-w-0 rounded border border-neutral-600 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-100 focus:border-cyan-500"
          })
        ]
      }),
      u.jsxs("div", {
        className: __mlStacked ? "mt-2 grid grid-cols-1 gap-2" : "mt-2 flex flex-wrap gap-2",
        children: [
          u.jsx("button", {
            type: "button",
            "data-ml-dist": "material",
            onClick: () => A(false),
            disabled: o,
            className:
              "rounded border border-cyan-600/70 bg-cyan-950/40 px-3 py-2 text-cyan-100 hover:bg-cyan-900/40 disabled:opacity-40",
            title:
              "Send rendered Melodic Loop to Xensonar as a material entry, without Root Follow assignment.",
            children: u.jsxs(P.Fragment, {
              children: [
                u.jsx("span", {
                  className: "xen-dist-ic",
                  "aria-hidden": true,
                  children: [
                    u.jsx("b", { key: "a", className: "xen-dist-arrow", children: "→" }),
                    u.jsx("span", { key: "d", children: "📀" })
                  ]
                }),
                "Send to Material Track"
              ]
            })
          }),
          u.jsx("button", {
            type: "button",
            "data-ml-dist": "rootfollow",
            onClick: () => A(true),
            disabled: o,
            className:
              "rounded border border-violet-600/70 bg-violet-950/40 px-3 py-2 text-violet-100 hover:bg-violet-900/40 disabled:opacity-40",
            title:
              "Save Melodic Loop as a material entry and assign it to the Root Follow Loop bank.",
            children: u.jsxs(P.Fragment, {
              children: [u.jsx(D6, { variant: "window" }), "Send to Root Follow Loop"]
            })
          }),
          globalThis.__XenMultitrackInbox &&
            u.jsx("button", {
              type: "button",
              "data-ml-dist": "multitrack",
              onClick: () => A("multitrack"),
              disabled: o,
              "data-ml-send-multitrack": "true",
              className:
                "rounded border border-amber-600/70 bg-amber-950/40 px-3 py-2 text-amber-100 hover:bg-amber-900/40 disabled:opacity-40",
              title:
                "Render the Melodic Loop, save it as material and lay it on a new track in Room V · Multitrack (render tempo kept as source tempo, lossless).",
              children: u.jsxs(P.Fragment, {
                children: [globalThis.__xenSymMultitrack(25, 17), "Send to Multitrack"]
              })
            }),
          u.jsx("button", {
            type: "button",
            "data-ml-dist": "forge",
            onClick: M,
            disabled: o,
            title:
              "Nodal compositions are sent to Spectral Forge as a full audio mix; other compositions use an editable carrier melody.",
            className:
              "rounded border border-sky-700/70 bg-sky-950/30 px-3 py-2 text-sky-100 hover:bg-sky-900/30 disabled:opacity-40",
            children: u.jsxs(P.Fragment, {
              children: [
                u.jsx("svg", {
                  width: 25,
                  height: 17,
                  viewBox: "0 0 32 22",
                  "aria-hidden": true,
                  fill: "none",
                  strokeLinecap: "round",
                  style: {
                    display: "inline-block",
                    verticalAlign: "-3px",
                    margin: "-3px 6px -3px 0"
                  },
                  children: globalThis.__xenSymForgeLines(2)
                }),
                "Send to Spectral Forge"
              ]
            })
          }),
          u.jsx("button", {
            type: "button",
            "data-ml-dist": "wave",
            onClick: __mlRawAudioImport,
            disabled: o,
            title:
              "Render this Melodic Loop mix directly into the Wave Editor (Spectral Forge Audio Import) to cut and edit it, or to Extract Timbre.",
            className:
              "rounded border border-emerald-700/70 bg-emerald-950/30 px-3 py-2 text-emerald-100 hover:bg-emerald-900/30 disabled:opacity-40",
            children: "Send to Wave Editor"
          }),
          u.jsx("button", {
            type: "button",
            "data-ml-dist": "import",
            onClick: Fje,
            className:
              "rounded border border-fuchsia-700/70 px-3 py-2 text-fuchsia-100 hover:bg-fuchsia-950/30",
            children: u.jsxs(P.Fragment, {
              children: [
                u.jsx("span", {
                  className: "xen-dist-ic",
                  "aria-hidden": true,
                  children: [
                    u.jsx("b", { key: "a", className: "xen-dist-arrow", children: "←" }),
                    u.jsx("span", { key: "d", children: "📀" })
                  ]
                }),
                "Import Material Track"
              ]
            })
          })
        ]
      }),
      u.jsxs("details", {
        className: "mt-2 border-t border-neutral-800 pt-2",
        children: [
          u.jsx("summary", {
            className: "cursor-pointer text-neutral-400 hover:text-neutral-100",
            children: "Export Settings & More Actions ▾"
          }),
          u.jsxs("div", {
            className: "mt-3 space-y-3",
            children: [
              u.jsxs("div", {
                className: __mlStacked
                  ? "grid grid-cols-1 gap-2"
                  : "grid gap-2 sm:grid-cols-2 lg:grid-cols-5",
                children: [
                  u.jsxs("label", {
                    className: "space-y-1",
                    children: [
                      u.jsx("span", { className: "text-neutral-400", children: "Role (Material)" }),
                      u.jsxs("select", {
                        value: t,
                        onChange: (w) => d(w.target.value),
                        className:
                          "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100",
                        children: [
                          u.jsx("option", { value: "loop", children: "Loop" }),
                          u.jsx("option", { value: "waveMaterial", children: "Wave Starter" }),
                          u.jsx("option", { value: "particleExciter", children: "Particles" }),
                          u.jsx("option", { value: "droneTexture", children: "Drone" })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("label", {
                    className: "space-y-1",
                    children: [
                      u.jsx("span", { className: "text-neutral-400", children: "Export-BPM" }),
                      u.jsx("input", {
                        type: "number",
                        value: n,
                        min: 40,
                        max: 320,
                        onChange: (w) => p(Number(w.target.value) || 108),
                        className:
                          "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100"
                      })
                    ]
                  }),
                  u.jsxs("label", {
                    className: "space-y-1",
                    children: [
                      u.jsx("span", { className: "text-neutral-400", children: "Export Bars" }),
                      u.jsx("input", {
                        type: "number",
                        value: r,
                        min: 1,
                        max: 16,
                        onChange: (w) => f(Number(w.target.value) || 4),
                        className:
                          "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100"
                      })
                    ]
                  })
                ]
              }),
              u.jsxs("div", {
                className: "flex flex-wrap gap-2",
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: pQe,
                    className:
                      "rounded border border-violet-700/70 px-3 py-2 text-violet-100 hover:bg-violet-950/30",
                    children: "Open Grid Workbench"
                  }),

                  u.jsx("button", {
                    type: "button",
                    onClick: v,
                    disabled: o || !l,
                    className:
                      "rounded border border-emerald-700/70 px-3 py-2 text-emerald-100 hover:bg-emerald-950/30 disabled:opacity-40",
                    title: "Send unprocessed source separately from rendered Melodic Loop.",
                    children: "Send Raw Source to Xensonar"
                  })
                ]
              }),
              u.jsx("p", {
                className: "text-[11px] leading-relaxed text-neutral-500",
                children:
                  "Material Track and Root Follow are separate send actions. Root Follow also saves the loop as a material entry. Groove/Drums are selected in their respective contexts; no groove preset is set here."
              })
            ]
          })
        ]
      })
    ]
  });
}
function AQe({
  logicView: e,
  currentDrumPatternLabel: t,
  currentDrumKitLabel: n,
  currentMelodicPresetLabel: r,
  drumPatternOptions: a,
  drumKitOptions: o,
  drumPatternValue: i,
  drumKitValue: s,
  drumBarsValue: l,
  drumSegmentsPerBarValue: c,
  drumGridModeLabel: d,
  drumHitCount: p,
  drumStepCount: f,
  drumPatternLabel: __mlPatternLabel,
  onCycleSharedDrum: __mlCycleSharedDrum,
  drumViewport: b,
  drumVisiblePercent: g,
  drumCanvasWidth: y,
  drumViewportWrapperRef: x,
  drumCanvasRef: A,
  drumNavigatorRef: M,
  drumNavigatorHitRatios: v,
  selectedDrumLaneId: w,
  drumLaneKitOverrides: R,
  drumLaneSettings: k,
  onDrumPatternChange: I,
  onSelectDrumLane: E,
  onDrumKitChange: F,
  onDrumLaneKitChange: L,
  onDrumLaneLevelChange: B,
  onDrumLaneDecayChange: O,
  onDrumLanePanChange: T,
  onDrumLaneChokeGroupChange: _,
  onDrumBarsChange: G,
  onDrumSegmentsPerBarChange: j,
  onResetDrumToPreset: N,
  onRandomizeDrum: W,
  onClearDrum: V,
  onPreviewDrum: U,
  onStopDrumPreview: H,
  onSendDrumToXensonar: q,
  onDrumCanvasMouseDown: K,
  onStartDrumNavigatorDrag: Y,
  onResetDrumViewport: J,
  loopComposer: Z,
  bassPatternOptions: te,
  activeLoopPitchIndex: X,
  activeLoopPitchStep: Q,
  melodicPreviewNotes: ne,
  autoZoomOnDenseOverlap: ee,
  lockTrackEditing: ie,
  chordVoicing: de,
  chordStrumSteps: oe,
  chordVelocitySlope: ue,
  composerCursor: fe,
  clipComposerRef: he,
  composerOverviewRef: re,
  composerVerticalOverviewRef: le,
  onMutateLoopComposer: Ae,
  onSetLoopTrackInstrumentPreset: ce,
  melodicInstrumentOptionGroups: ge,
  melodicSampleEntries: Ce,
  onUploadMelodicSamples: Re,
  onImportSpectralSelectionAsMelodicSample: se,
  canImportSpectralSelectionAsMelodicSample: xe,
  onDeleteMelodicSample: Be,
  onRenameMelodicSample: Ie,
  onUpdateMelodicSampleBaseHz: Qe,
  onPreviewMelodicSampleReferencePitch: Ne,
  onSetMelodicSampleTempoProfile: Ue,
  onPreviewMelodicSampleTempoProfile: Ye,
  onUpdateMelodicSampleEnvelope: Ve,
  melodicProjectChoices: tt,
  selectedMelodicProjectId: dt,
  canDeleteMelodicProject: gt,
  materialEntries: Ge,
  materialImportRequestNonce: Te,
  onImportMaterialToMelodicLoop: rt,
  onFragmentMaterialBaseSelection: lt,
  materialFragmentPrepActive: ut,
  onLoadMelodicProject: at,
  onComposeFromScratch: qe,
  onSaveMelodicProject: mt,
  onDeleteMelodicProject: It,
  onExportWorkspaceArchive: Ct,
  onImportWorkspaceArchive: St,
  hasWorkspacePackageContent: At,
  onToggleTrackEnabled: Et,
  onApplyTrackPatternPreset: Se,
  onResetTrackPattern: be,
  onOnlyYouTrack: ve,
  onPreviewTrackInstrumentSelection: Je,
  onPreviewEnabledTracks: Oe,
  onPreviewSelectedNote: Xe,
  onStopEnabledTracksPreview: it,
  onSelectTrack: Ze,
  onShiftPitchWindow: st,
  onLoopBarsChange: ht,
  onLoopSegmentCountChange: ft,
  onLoopCanvasWheel: Ot,
  onLoopCanvasMouseDown: un,
  onLoopCanvasMouseMove: Xt,
  onLoopCanvasMouseUp: hn,
  onLoopCanvasMouseLeave: fn,
  onLoopCanvasContextMenu: Ut,
  onJumpHorizontalOverview: He,
  onStartHorizontalOverviewDrag: _e,
  onJumpVerticalOverview: ot,
  onStartVerticalOverviewDrag: kt,
  onResetVerticalOverview: Ke,
  onActivePitchOffsetChange: Mt,
  onResetActivePitchOffset: Fe,
  onZoomXChange: pt,
  onScrollXChange: an,
  onZoomYChange: Pt,
  onScrollYChange: Dn,
  onBeatsPerBarChange: er,
  onResetLoopZoom: tr,
  onAutoZoomChange: yn,
  onLockTrackEditingChange: Yt,
  onChordVoicingChange: Ca,
  onChordStrumStepsChange: ta,
  onChordVelocitySlopeChange: Ir,
  onFreezeSelectedNoteToSample: Ja,
  materialName: ma,
  materialRole: Oo,
  materialBpm: cl,
  materialBars: ka,
  rootFollowPreferred: po,
  busy: nr,
  canUndo: li,
  canRedo: Ss,
  hasRawSourceAsset: xr,
  onMaterialNameChange: pa,
  onMaterialRoleChange: Ni,
  onMaterialBpmChange: ci,
  onMaterialBarsChange: Na,
  onRootFollowPreferredChange: ul,
  onUndo: ui,
  onRedo: vs,
  onStartMaterialGroovePreview: Oi,
  onSendMelodicLoopToXensonar: je,
  onSendToSpectralForge: Jt,
  onSendRawToAudioImport: __mlRawAudioImport,
  onSendDirectSourceToXensonar: Bt
}) {
  return u.jsxs("div", {
    className: "space-y-4 rounded border border-neutral-800 bg-neutral-950/70 p-4",
    children: [
      e === "drums"
        ? u.jsx(b7e, {
            drumPatternOptions: a,
            drumKitOptions: o,
            drumPatternValue: i,
            drumKitValue: s,
            barsValue: l,
            segmentsPerBarValue: c,
            gridModeLabel: d,
            hitCount: p,
            stepCount: f,
            viewport: b,
            visiblePercent: g,
            drumCanvasWidth: y,
            drumViewportWrapperRef: x,
            drumCanvasRef: A,
            drumNavigatorRef: M,
            drumNavigatorHitRatios: v,
            selectedLaneId: w,
            laneKitOverrides: R,
            laneSettings: k,
            onDrumPatternChange: I,
            onSelectLane: E,
            onDrumKitChange: F,
            onLaneKitChange: L,
            onLaneLevelChange: B,
            onLaneDecayChange: O,
            onLanePanChange: T,
            onLaneChokeGroupChange: _,
            onBarsChange: G,
            onSegmentsPerBarChange: j,
            onResetToPreset: N,
            onRandomize: W,
            onClear: V,
            onPreview: U,
            onStopPreview: H,
            onSendToXensonar: q,
            onCanvasMouseDown: K,
            onStartNavigatorDrag: Y,
            onResetViewport: J
          })
        : u.jsx(yQe, {
            quickAccessProps: {
              materialName: ma,
              materialRole: Oo,
              materialBpm: cl,
              materialBars: ka,
              rootFollowPreferred: po,
              busy: nr,
              canUndo: li,
              canRedo: Ss,
              hasRawSourceAsset: xr,
              onMaterialNameChange: pa,
              onMaterialRoleChange: Ni,
              onMaterialBpmChange: ci,
              onMaterialBarsChange: Na,
              onRootFollowPreferredChange: ul,
              onUndo: ui,
              onRedo: vs,
              onStartMaterialGroovePreview: Oi,
              onSendMelodicLoopToXensonar: je,
              onSendToSpectralForge: Jt,
              onSendRawToAudioImport: __mlRawAudioImport,
              onSendDirectSourceToXensonar: Bt
            },
            loopComposer: Z,
            drumPatternLabel: __mlPatternLabel,
            onCycleSharedDrum: __mlCycleSharedDrum,
            bassPatternOptions: te,
            activeLoopPitchIndex: X,
            activeLoopPitchStep: Q,
            melodicPreviewNotes: ne,
            autoZoomOnDenseOverlap: ee,
            lockTrackEditing: ie,
            chordVoicing: de,
            chordStrumSteps: oe,
            chordVelocitySlope: ue,
            composerCursor: fe,
            clipComposerRef: he,
            composerOverviewRef: re,
            composerVerticalOverviewRef: le,
            onMutateLoopComposer: Ae,
            onSetLoopTrackInstrumentPreset: ce,
            melodicInstrumentOptionGroups: ge,
            melodicSampleEntries: Ce,
            onUploadMelodicSamples: Re,
            onImportSpectralSelectionAsMelodicSample: se,
            canImportSpectralSelectionAsMelodicSample: xe,
            onDeleteMelodicSample: Be,
            onRenameMelodicSample: Ie,
            onUpdateMelodicSampleBaseHz: Qe,
            onPreviewMelodicSampleReferencePitch: Ne,
            onSetMelodicSampleTempoProfile: Ue,
            onPreviewMelodicSampleTempoProfile: Ye,
            onUpdateMelodicSampleEnvelope: Ve,
            melodicProjectChoices: tt,
            selectedMelodicProjectId: dt,
            canDeleteMelodicProject: gt,
            materialEntries: Ge,
            materialImportRequestNonce: Te,
            onImportMaterialToMelodicLoop: rt,
            onFragmentMaterialBaseSelection: lt,
            materialFragmentPrepActive: ut,
            onLoadMelodicProject: at,
            onComposeFromScratch: qe,
            onSaveMelodicProject: mt,
            onDeleteMelodicProject: It,
            onExportWorkspaceArchive: Ct,
            onImportWorkspaceArchive: St,
            hasWorkspacePackageContent: At,
            onToggleTrackEnabled: Et,
            canUndo: li,
            canRedo: Ss,
            onUndo: ui,
            onRedo: vs,
            onApplyTrackPatternPreset: Se,
            onResetTrackPattern: be,
            onOnlyYouTrack: ve,
            onPreviewTrackInstrumentSelection: Je,
            onPreviewEnabledTracks: Oe,
            onPreviewSelectedNote: Xe,
            onStopEnabledTracksPreview: it,
            onSelectTrack: Ze,
            onShiftPitchWindow: st,
            onBarsChange: ht,
            onSegmentCountChange: ft,
            onCanvasWheel: Ot,
            onCanvasMouseDown: un,
            onCanvasMouseMove: Xt,
            onCanvasMouseUp: hn,
            onCanvasMouseLeave: fn,
            onCanvasContextMenu: Ut,
            onJumpHorizontalOverview: He,
            onStartHorizontalOverviewDrag: _e,
            onJumpVerticalOverview: ot,
            onStartVerticalOverviewDrag: kt,
            onResetVerticalOverview: Ke,
            onActivePitchOffsetChange: Mt,
            onResetActivePitchOffset: Fe,
            onZoomXChange: pt,
            onScrollXChange: an,
            onZoomYChange: Pt,
            onScrollYChange: Dn,
            onBeatsPerBarChange: er,
            onResetZoom: tr,
            onAutoZoomChange: yn,
            onLockTrackEditingChange: Yt,
            onChordVoicingChange: Ca,
            onChordStrumStepsChange: ta,
            onChordVelocitySlopeChange: Ir,
            onFreezeSelectedNoteToSample: Ja
          }),
      e === "drums" &&
        u.jsx(vQe, {
          materialName: ma,
          materialRole: Oo,
          materialBpm: cl,
          materialBars: ka,
          rootFollowPreferred: po,
          busy: nr,
          canUndo: li,
          canRedo: Ss,
          hasRawSourceAsset: xr,
          onMaterialNameChange: pa,
          onMaterialRoleChange: Ni,
          onMaterialBpmChange: ci,
          onMaterialBarsChange: Na,
          onRootFollowPreferredChange: ul,
          onUndo: ui,
          onRedo: vs,
          onStartMaterialGroovePreview: Oi,
          onSendMelodicLoopToXensonar: je,
          onSendToSpectralForge: Jt,
          onSendRawToAudioImport: __mlRawAudioImport,
          onSendDirectSourceToXensonar: Bt
        })
    ]
  });
}
function xQe(e, t, n, r, a, o) {
  const i = im(e.useCustom ? e : t);
  ((i.useCustom = !0), (i.presetSource = n));
  const s = [...(i.laneSteps[r] ?? [])];
  return ((s[a] = o), (i.laneSteps[r] = s), i);
}
function wQe(e, t, n) {
  return e.useCustom
    ? im(wg(e, n, e.segmentsPerBar, e.segmentMarkers))
    : WR(t, n, e.segmentsPerBar, e.segmentMarkers);
}
function CQe(e, t, n) {
  return WR(e, t, n, _S(n));
}
function kQe(e, t, n, r) {
  const a = e.useCustom ? e : t,
    o = im(wg(a, r, a.segmentsPerBar, a.segmentMarkers));
  return (
    (o.useCustom = !0),
    (o.presetSource = n),
    o.laneOrder.forEach((i) => {
      o.laneSteps[i] = o.laneSteps[i].map((s, l) => {
        const c = l % o.segmentsPerBar,
          d = o.segmentsPerBar > 1 ? c / o.segmentsPerBar : 0,
          p = d < 0.05 || Math.abs(d - 0.5) < 0.08,
          f = Math.min(Math.abs(d - 0.25), Math.abs(d - 0.75)) < 0.08,
          b =
            i === "kick"
              ? p
                ? 0.42
                : 0.12
              : i === "snare"
                ? f
                  ? 0.5
                  : 0.08
                : i === "hatClosed"
                  ? 0.36
                  : i === "hatOpen" || i === "clap"
                    ? 0.08
                    : 0.14;
        return Math.random() > b
          ? 0
          : Math.random() > 0.74
            ? 1
            : Math.random() > 0.45
              ? 0.86
              : 0.62;
      });
    }),
    o
  );
}
function PQe(e, t, n) {
  return {
    ...zL(n, e.segmentsPerBar, e.segmentMarkers),
    useCustom: !0,
    presetSource: e.presetSource || t
  };
}
function EQe(e) {
  const { pattern: t, barsInterpretation: n, setGrooveMachine: r, setDrumComputer: a } = e;
  (r((o) => ({ ...o, drumPattern: t })), a((o) => WR(t, n, o.segmentsPerBar, o.segmentMarkers)));
}
function FQe(e) {
  const { bars: t, fallbackBars: n, drumPattern: r, setGrooveMachine: a, setDrumComputer: o } = e,
    i = Da(t || n);
  (a((s) => ({ ...s, barsInterpretation: i })), o((s) => wQe(s, r, i)));
}
function TQe(e) {
  const {
      segmentsPerBar: t,
      fallbackSegmentsPerBar: n,
      visibleDrumComputer: r,
      drumPattern: a,
      barsInterpretation: o,
      setDrumComputer: i,
      setDrumViewport: s
    } = e,
    l = No(t || n);
  (i((c) => RQe(c, r, a, o, l)), s((c) => ii(c, o * l)));
}
function LQe(e) {
  const {
    drumPattern: t,
    barsInterpretation: n,
    segmentsPerBar: r,
    setDrumComputer: a,
    setStatus: o
  } = e;
  (a(() => CQe(t, n, r)), o("Preset and segment markers reset to the preset's base form."));
}
function BQe(e) {
  const {
    visibleDrumComputer: t,
    drumPattern: n,
    barsInterpretation: r,
    setDrumComputer: a,
    setStatus: o
  } = e;
  (a((i) => kQe(i, t, n, r)),
    o("New drum beat generated. Check it against the loop and continue shaping it."));
}
function DQe(e) {
  const { drumPattern: t, barsInterpretation: n, setDrumComputer: r, setStatus: a } = e;
  (r((o) => PQe(o, t, n)), a("Drum Computer cleared."));
}
async function NQe(e) {
  const {
    visibleDrumComputer: t,
    drumPattern: n,
    drumKit: r,
    materialName: a,
    drumLaneKitOverrides: o,
    drumLaneSettings: i,
    setStatus: s
  } = e;
  const name = window.prompt("Save Drum Pattern As", `${a || "SyntheticForge"}-drums`);
  if (!name?.trim()) return;
  try {
    const l = IQe(t, n),
      c = await dfe({
        name: name.trim(),
        drumKit: r,
        matrix: l,
        sourceWorkspace: "microtonal-logic",
        laneKitOverrides: o,
        laneSettings: i,
        stepPrograms: t.stepPrograms,
        sampleSlots: t.sampleSlots
      });
    ri("drumConfigSendRequest", { id: c.id });
    s(
      `Drum pattern saved: ${c.name}. Pattern, hit velocities and displaced timing markers preserved.`
    );
  } catch (error) {
    console.error("[xensonar][forge2][drum-save]", error);
    s(`Drum save failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}
function OQe(e) {
  const t = (f, b) => {
      const g = e.drumComputerRef.current;
      if (!g) return;
      const y = g.getBoundingClientRect(),
        x = aD(g, e.visibleDrumComputer, e.safeDrumViewport),
        A = (f.clientX - y.left) * (x.width / Math.max(1, y.width)),
        v =
          C$(x, Math.max(x.labelW, Math.min(x.width, A))) * Math.max(1, e.visibleDrumComputer.bars),
        w = v - Math.floor(v);
      e.onLiveDrumEdit?.();
      e.setDrumComputer((R) => {
        const k = R.useCustom ? R : e.visibleDrumComputer,
          I = sl(k.segmentMarkers, k.segmentsPerBar);
        return Math.abs((I[b] ?? 0) - w) < 4e-4
          ? R
          : MQe(R, e.visibleDrumComputer, e.grooveMachine.drumPattern, b, w);
      });
    },
    n = (f, b, g) => {
      e.onLiveDrumEdit?.();
      e.setDrumComputer((y) => xQe(y, e.visibleDrumComputer, e.grooveMachine.drumPattern, f, b, g));
    };
  return {
    applyDrumGridMarkerFromMouse: t,
    applyDrumStepValue: n,
    showPresetDrumPattern: (f) => {
      if (!__mlSharedDrumMachine.choosePreset?.(f))
        EQe({
          pattern: f,
          barsInterpretation: e.grooveMachine.barsInterpretation,
          setGrooveMachine: e.setGrooveMachine,
          setDrumComputer: e.setDrumComputer
        });
    },
    handleDrumBarsChange: (f) => {
      FQe({
        bars: f,
        fallbackBars: e.grooveMachine.barsInterpretation,
        drumPattern: e.grooveMachine.drumPattern,
        setGrooveMachine: e.setGrooveMachine,
        setDrumComputer: e.setDrumComputer
      });
    },
    handleDrumSegmentsChange: (f) => {
      TQe({
        segmentsPerBar: f,
        fallbackSegmentsPerBar: e.drumComputer.segmentsPerBar,
        visibleDrumComputer: e.visibleDrumComputer,
        drumPattern: e.grooveMachine.drumPattern,
        barsInterpretation: e.grooveMachine.barsInterpretation,
        setDrumComputer: e.setDrumComputer,
        setDrumViewport: e.setDrumViewport
      });
    },
    resetDrumComputerToPreset: () => {
      e.onLiveDrumEdit?.();
      ((e.drumPointerRef.current = null),
        e.setDrumMarkerDragIndex(null),
        LQe({
          drumPattern: e.grooveMachine.drumPattern,
          barsInterpretation: e.grooveMachine.barsInterpretation,
          segmentsPerBar: e.drumComputer.segmentsPerBar,
          setDrumComputer: e.setDrumComputer,
          setStatus: e.setStatus
        }));
    },
    startDrumNavigatorDrag: (f, b) => {
      e.drumNavDragRef.current = { mode: f, startClientX: b, startViewport: e.safeDrumViewport };
    },
    randomizeDrumComputer: () => {
      e.onLiveDrumEdit?.();
      BQe({
        visibleDrumComputer: e.visibleDrumComputer,
        drumPattern: e.grooveMachine.drumPattern,
        barsInterpretation: e.grooveMachine.barsInterpretation,
        setDrumComputer: e.setDrumComputer,
        setStatus: e.setStatus
      });
    },
    clearDrumComputer: () => {
      e.onLiveDrumEdit?.();
      DQe({
        drumPattern: e.grooveMachine.drumPattern,
        barsInterpretation: e.grooveMachine.barsInterpretation,
        setDrumComputer: e.setDrumComputer,
        setStatus: e.setStatus
      });
    },
    exportDrumComputerToXensonar: async () => {
      await NQe({
        visibleDrumComputer: e.visibleDrumComputer,
        drumPattern: e.grooveMachine.drumPattern,
        drumKit: e.grooveMachine.drumKit,
        materialName: e.materialExportName,
        drumLaneKitOverrides: e.grooveMachine.drumLaneKitOverrides,
        drumLaneSettings: e.grooveMachine.drumLaneSettings,
        setStatus: e.setStatus
      });
    },
    handleDrumComputerDown: (f) => {
      const b = e.drumComputerRef.current;
      if (!b) return;
      const g = e.hitDrumComputerCanvas(b, f, e.visibleDrumComputer, e.safeDrumViewport);
      if (!g) return;
      if (f.button !== 0 && f.button !== 2) return;
      if ((f.preventDefault(), g.kind === "marker")) {
        if (f.button === 2) return;
        ((e.drumPointerRef.current = {
          mode: "marker",
          markerIndex: g.markerIndex,
          startClientX: f.clientX,
          moved: !1
        }),
          e.setDrumMarkerDragIndex(g.markerIndex));
        return;
      }
      e.setSelectedDrumLaneId(g.laneId);
      const y = e.visibleDrumComputer.laneSteps[g.laneId]?.[g.step] ?? 0,
        x = __mlNextDrumVelocity(y, f.button);
      ((e.drumPointerRef.current = { mode: "paint", laneId: g.laneId, value: x, lastStep: g.step }),
        n(g.laneId, g.step, x));
    }
  };
}
function _Qe(e) {
  (P.useEffect(() => {
    const t = () => {
        ((e.drumPointerRef.current = null), e.setDrumMarkerDragIndex(null));
      },
      n = (r) => {
        const a = e.drumPointerRef.current;
        if (!a) return;
        const o = e.drumComputerRef.current;
        if (!o) return;
        if (a.mode === "marker") {
          if (!a.moved && Math.abs(r.clientX - a.startClientX) < 4) return;
          ((a.moved = !0), e.applyDrumGridMarkerFromMouse(r, a.markerIndex));
          return;
        }
        const i = o.getBoundingClientRect();
        if (!(
          r.clientX >= i.left &&
          r.clientX <= i.right &&
          r.clientY >= i.top &&
          r.clientY <= i.bottom
        ))
          return;
        const l = { clientX: r.clientX, clientY: r.clientY },
          c = k$(o, l, e.visibleDrumComputer, e.safeDrumViewport);
        !c ||
          c.kind !== "step" ||
          c.laneId !== a.laneId ||
          c.step === a.lastStep ||
          ((a.lastStep = c.step), e.applyDrumStepValue(c.laneId, c.step, a.value));
      };
    return (
      window.addEventListener("mouseup", t),
      window.addEventListener("mousemove", n),
      () => {
        (window.removeEventListener("mouseup", t), window.removeEventListener("mousemove", n));
      }
    );
  }, [
    e.drumComputerRef,
    e.drumPointerRef,
    e.visibleDrumComputer,
    e.safeDrumViewport,
    e.setDrumMarkerDragIndex,
    e.applyDrumGridMarkerFromMouse,
    e.applyDrumStepValue
  ]),
    P.useEffect(() => {
      const t = e.drumViewportWrapperRef.current;
      if (!t) return;
      const n = (r) => {
        const a = t.getBoundingClientRect();
        if (r.clientX < a.left || r.clientX > a.right || r.clientY < a.top || r.clientY > a.bottom)
          return;
        r.preventDefault();
        const o = qL((r.clientX - a.left) / Math.max(1, a.width)),
          i =
            e.safeDrumViewport.startRatio +
            o * (e.safeDrumViewport.endRatio - e.safeDrumViewport.startRatio);
        if (r.shiftKey || Math.abs(r.deltaX) > Math.abs(r.deltaY) * 1.15) {
          const c = Math.abs(r.deltaX) > Math.abs(r.deltaY) ? r.deltaX : r.deltaY;
          e.setDrumViewport((d) => {
            const p = ii(d, e.visibleDrumComputer.stepCount),
              f = p.endRatio - p.startRatio;
            return vz(p, (c / Math.max(1, a.width)) * f, e.visibleDrumComputer.stepCount);
          });
          return;
        }
        const l = r.deltaY > 0 ? 1.12 : 0.9;
        e.setDrumViewport((c) => gqe(c, l, i, e.visibleDrumComputer.stepCount));
      };
      return (
        t.addEventListener("wheel", n, { passive: !1 }),
        () => t.removeEventListener("wheel", n)
      );
    }, [
      e.drumViewportWrapperRef,
      e.safeDrumViewport,
      e.visibleDrumComputer.stepCount,
      e.setDrumViewport
    ]),
    P.useEffect(() => {
      const t = () => {
          e.drumNavDragRef.current = null;
        },
        n = (r) => {
          const a = e.drumNavDragRef.current,
            o = e.drumNavigatorRef.current;
          if (!a || !o) return;
          const i = o.getBoundingClientRect(),
            s = (r.clientX - a.startClientX) / Math.max(1, i.width);
          a.mode === "pan"
            ? e.setDrumViewport(vz(a.startViewport, s, e.visibleDrumComputer.stepCount))
            : a.mode === "start"
              ? e.setDrumViewport(
                  hqe(
                    a.startViewport,
                    a.startViewport.startRatio + s,
                    e.visibleDrumComputer.stepCount
                  )
                )
              : a.mode === "end" &&
                e.setDrumViewport(
                  fqe(
                    a.startViewport,
                    a.startViewport.endRatio + s,
                    e.visibleDrumComputer.stepCount
                  )
                );
        };
      return (
        window.addEventListener("mouseup", t),
        window.addEventListener("mousemove", n),
        () => {
          (window.removeEventListener("mouseup", t), window.removeEventListener("mousemove", n));
        }
      );
    }, [e.drumNavDragRef, e.drumNavigatorRef, e.visibleDrumComputer.stepCount, e.setDrumViewport]));
}
function zQe({
  initialDrumComputer: e,
  initialDrumViewport: t,
  initialGrooveMachine: n,
  materialExportName: r,
  setStatus: a
}) {
  const [liveEditRevision, setLiveEditRevision] = P.useState(0),
    [o, i] = P.useState(() => n),
    [s, l] = P.useState(() => e),
    [c, d] = P.useState(() => t),
    [p, f] = P.useState("kick"),
    [b, g] = P.useState(null),
    y = P.useRef(null),
    x = P.useRef(null),
    A = P.useRef(null),
    M = P.useRef(null),
    v = P.useRef(null),
    w = P.useMemo(
      () =>
        __f52EnsureDrumGrid(
          s.useCustom
            ? s
            : iR(
                o.drumPattern,
                IL({
                  pattern: o.drumPattern,
                  bars: o.barsInterpretation,
                  segmentsPerBar: s.segmentsPerBar,
                  segmentMarkers: s.segmentMarkers
                }),
                !1
              )
        ),
      [s, o.drumPattern, o.barsInterpretation]
    ),
    R = P.useMemo(() => ii(c, w.stepCount), [c, w.stepCount]),
    k = P.useMemo(() => {
      const E = [];
      return (
        w.laneOrder.forEach((F) => {
          (w.laneSteps[F] ?? []).forEach((L, B) => {
            L <= 0 || E.push(Td(B, w.bars, w.segmentsPerBar, w.segmentMarkers, "center"));
          });
        }),
        E.slice(0, 512)
      );
    }, [w]);
  P.useEffect(() => {
    d((E) => {
      const F = ii(E, w.stepCount);
      return Math.abs(F.startRatio - E.startRatio) < 1e-6 &&
        Math.abs(F.endRatio - E.endRatio) < 1e-6
        ? E
        : F;
    });
  }, [w.stepCount]);
  const I = OQe({
    drumComputerRef: y,
    drumPointerRef: M,
    drumNavDragRef: v,
    visibleDrumComputer: w,
    safeDrumViewport: R,
    grooveMachine: o,
    drumComputer: s,
    materialExportName: r,
    setDrumComputer: l,
    setDrumViewport: d,
    setGrooveMachine: i,
    setStatus: a,
    setDrumMarkerDragIndex: g,
    setSelectedDrumLaneId: f,
    hitDrumComputerCanvas: k$,
    onLiveDrumEdit: () => setLiveEditRevision((v) => v + 1)
  });
  P.useEffect(
    () =>
      __mlSharedDrumMachine.subscribe((snapshot) => {
        if (!snapshot) return;
        const selected = __mlSharedDrumMachine.liveEdit?.grid || __mlGridFromSelection(snapshot);
        l(im(selected));
        i((old) => ({
          ...old,
          drumPattern: snapshot.pattern || old.drumPattern,
          drumKit: snapshot.kit || old.drumKit,
          barsInterpretation: selected.bars || old.barsInterpretation
        }));
      }),
    []
  );
  P.useEffect(
    () =>
      __mlSharedDrumMachine.subscribeEdits((edit) => {
        l(im(edit?.grid || __mlGridFromSelection(__mlSharedDrumMachine.snapshot)));
      }),
    []
  );
  return (
    _Qe({
      drumComputerRef: y,
      drumViewportWrapperRef: x,
      drumNavigatorRef: A,
      drumPointerRef: M,
      drumNavDragRef: v,
      visibleDrumComputer: w,
      safeDrumViewport: R,
      setDrumMarkerDragIndex: g,
      applyDrumGridMarkerFromMouse: I.applyDrumGridMarkerFromMouse,
      applyDrumStepValue: I.applyDrumStepValue,
      setDrumViewport: d
    }),
    {
      liveEditRevision,
      grooveMachine: o,
      setGrooveMachine: i,
      drumComputer: s,
      setDrumComputer: l,
      drumViewport: c,
      setDrumViewport: d,
      selectedDrumLaneId: p,
      setSelectedDrumLaneId: f,
      drumMarkerDragIndex: b,
      visibleDrumComputer: w,
      safeDrumViewport: R,
      drumNavigatorHitRatios: k,
      drumCanvasWidth: 1180,
      refs: { drumComputerRef: y, drumViewportWrapperRef: x, drumNavigatorRef: A },
      actions: I
    }
  );
}
function jQe(e) {
  const [t, n] = P.useState({ stepIndex: null, gridStep: null }),
    [r, a] = P.useState(() => e.selectedLoopNoteIds),
    [o, i] = P.useState(null),
    [s, l] = P.useState(!1),
    [, c] = P.useState(null),
    [d, p] = P.useState("grab");
  return {
    composerHover: t,
    setComposerHover: n,
    selectedLoopNoteIds: r,
    setSelectedLoopNoteIds: a,
    composerSelectionBox: o,
    setComposerSelectionBox: i,
    showChordGhost: s,
    setShowChordGhost: l,
    setDenseOverlapWarning: c,
    composerCursor: d,
    setComposerCursor: p
  };
}
function GQe() {
  const e = P.useRef(null),
    t = P.useRef(null),
    n = P.useRef(null),
    r = P.useRef(null),
    a = P.useRef(null);
  return {
    composerDragRef: e,
    composerOverviewRef: t,
    composerViewportDragRef: n,
    composerVerticalOverviewRef: r,
    composerVerticalViewportDragRef: a
  };
}
function HQe(e) {
  const t = P.useMemo(() => {
      const k = e.loopComposer.notes.filter((E) => E.trackId === "bass");
      if (k.length > 0)
        return k.slice().sort((E, F) => cn(e.loopComposer, E) - cn(e.loopComposer, F));
      const I = $n(e.loopComposer);
      return (
        (I.notes = []),
        UL(e.grooveMachine.bassPattern, I).sort((E, F) => cn(I, E) - cn(I, F))
      );
    }, [e.loopComposer, e.grooveMachine.bassPattern]),
    n = P.useMemo(
      () => e.materialEntries.find((k) => k.id === e.selectedMaterialId) ?? null,
      [e.materialEntries, e.selectedMaterialId]
    ),
    r = P.useMemo(
      () =>
        e.DRUM_PATTERN_OPTIONS.find((k) => k.value === e.grooveMachine.drumPattern)?.label ??
        e.grooveMachine.drumPattern,
      [e.DRUM_PATTERN_OPTIONS, e.grooveMachine.drumPattern]
    ),
    a = P.useMemo(
      () =>
        e.DRUM_KITS.find((k) => k.value === e.grooveMachine.drumKit)?.label ??
        e.grooveMachine.drumKit,
      [e.DRUM_KITS, e.grooveMachine.drumKit]
    ),
    o = P.useMemo(
      () =>
        e.BASS_PATTERN_OPTIONS.find((k) => k.value === e.grooveMachine.bassPattern)?.label ??
        e.grooveMachine.bassPattern,
      [e.BASS_PATTERN_OPTIONS, e.grooveMachine.bassPattern]
    ),
    i = P.useMemo(
      () => e.customStampEntries.find((k) => k.id === e.selectedStampId) ?? null,
      [e.customStampEntries, e.selectedStampId]
    ),
    s = P.useMemo(
      () => e.loopComposer.notes.find((k) => k.id === e.loopComposer.selectedNoteId) ?? null,
      [e.loopComposer]
    ),
    l = P.useMemo(() => Bo(e.loopComposer, e.loopComposer.selectedTrackId), [e.loopComposer]),
    c = P.useMemo(() => {
      if (s) {
        const k = wa(e.loopComposer, s);
        if (k >= 0) return k;
      }
      return e.composerHover.stepIndex != null && e.composerHover.stepIndex >= 0
        ? e.composerHover.stepIndex
        : Math.max(0, Math.floor(e.loopComposer.pitchSteps.length / 2));
    }, [s, e.composerHover.stepIndex, e.loopComposer]),
    d = e.loopComposer.pitchSteps[c] ?? e.loopComposer.pitchSteps[0] ?? null,
    p = P.useRef({ signature: "", at: 0 }),
    f = async (k) => {
      const I = `${k.trackId}:${k.channelIndex}:${k.note?.id ?? "grid"}:${Math.round(e.materialExport.bpm)}`,
        E = typeof performance < "u" ? performance.now() : Date.now();
      /* ML-DRAG-CLICK-01: while a note is dragged the tone is heard once per change of pitch row (and block), not re-fired by every pointer move; at most every 50 ms */ /* ML-DRAG-CLICK-04: at most one audition per 70 ms; a tone that falls into the gap is not lost but played when the gap is over (latest position wins) */ if (
        k.onlyOnChange
      ) {
        if (p.current.signature === I) return;
        const wait = 70 - (E - p.current.at);
        if (wait > 0) {
          clearTimeout(p.current.timer);
          p.current.timer = setTimeout(() => f(k), wait + 1);
          return;
        }
      }
      if (!(p.current.signature === I && E - p.current.at < 80)) {
        clearTimeout(p.current.timer);
        p.current = { signature: I, at: E };
        try {
          const F = $n(e.loopComposer),
            L = F.tracks.find((_) => _.id === k.trackId);
          if (!L) return;
          ((L.enabled = !0),
            (F.selectedTrackId = k.trackId),
            (F.activeTrackIds = Array.from(new Set([...F.activeTrackIds, k.trackId]))));
          const B = k.note ?? F.notes.find((_) => _.trackId === k.trackId) ?? null,
            O = F.pitchLines[Math.max(0, Math.min(F.pitchLines.length - 1, k.channelIndex))]?.id,
            T = pr(
              F,
              B
                ? {
                    ...B,
                    id: `gesture-${k.trackId}`,
                    channelIndex: k.channelIndex,
                    lineId: O ?? B.lineId,
                    startUnit: 0
                  }
                : {
                    id: `gesture-${k.trackId}`,
                    trackId: k.trackId,
                    channelIndex: k.channelIndex,
                    lineId: O,
                    octaveOffset: 0,
                    startUnit: 0,
                    durationUnits: Math.max(1.5, F.stepsPerBar / 2),
                    fadeInUnits: 0,
                    fadeOutUnits: Math.max(0.5, F.stepsPerBar / 6),
                    velocity: 0.92
                  }
            );
          ((F.notes = [T]),
            (F.selectedNoteId = T.id),
            await hh({
              composer: F,
              bpm: e.materialExport.bpm,
              bars: F.bars,
              trackIds: [k.trackId],
              noteId: T.id,
              onPlayhead: (_) => e.setClipPreviewStep(_),
              onEnded: () => e.setClipPreviewStep(null)
            }),
            k.statusLabel && e.setStatus(k.statusLabel));
        } catch (F) {
          console.warn("[xensonar][loop-composer][gesture-audition]", F);
        }
      }
    },
    b = P.useMemo(
      () =>
        !e.showChordGhost || e.composerHover.stepIndex == null || e.composerHover.gridStep == null
          ? []
          : e.lockTrackEditing && l.id !== e.loopComposer.selectedTrackId
            ? []
            : M7(e.loopComposer, {
                trackId: l.id,
                rootChannelIndex: e.composerHover.stepIndex,
                startUnit: e.composerHover.gridStep,
                durationUnits: 2,
                voicing: e.chordVoicing,
                strumUnits: e.chordStrumSteps
              }),
      [
        e.showChordGhost,
        e.composerHover,
        l,
        e.lockTrackEditing,
        e.loopComposer,
        e.chordVoicing,
        e.chordStrumSteps
      ]
    ),
    g = P.useMemo(
      () => ({
        startSec: e.detailSelectionDirty ? e.detailSelectionStartSec : e.selectionStartSec,
        durationSec: e.detailSelectionDirty ? e.detailSelectionDurationSec : e.selectionDurationSec,
        isDetail: e.detailSelectionDirty
      }),
      [
        e.detailSelectionDirty,
        e.detailSelectionStartSec,
        e.detailSelectionDurationSec,
        e.selectionStartSec,
        e.selectionDurationSec
      ]
    ),
    y = P.useMemo(
      () =>
        gQ(
          e.selectionStartSec,
          e.selectionDurationSec,
          Math.max(0.05, e.rawSourceAsset?.originalDuration ?? e.selectionDurationSec),
          0.15
        ),
      [e.selectionStartSec, e.selectionDurationSec, e.rawSourceAsset]
    ),
    x = P.useMemo(() => {
      if (!e.detailSelectionDirty) return { state: "none", leftOverflow: !1, rightOverflow: !1 };
      const k = y.startSec,
        I = y.startSec + y.durationSec,
        E = e.detailSelectionStartSec,
        F = e.detailSelectionStartSec + e.detailSelectionDurationSec,
        L = E < k,
        B = F > I;
      return F <= k || E >= I
        ? { state: "outside", leftOverflow: L, rightOverflow: B }
        : L || B
          ? { state: "partial", leftOverflow: L, rightOverflow: B }
          : { state: "inside", leftOverflow: L, rightOverflow: B };
    }, [e.detailSelectionDirty, e.detailSelectionStartSec, e.detailSelectionDurationSec, y]),
    A = P.useMemo(() => {
      if (!e.sourceAsset || e.selectionDirty) return null;
      const k = Math.max(0.05, e.sourceAsset.importDurationSec);
      if (
        Math.abs(e.sourceAsset.importStartSec - e.selectionStartSec) > 0.02 ||
        Math.abs(k - Math.max(0.05, e.selectionDurationSec)) > 0.02
      )
        return null;
      const I = qze(e.spectralData, e.proxyBaselineSnapshotRef.current);
      return I
        ? { gains: I, rangeStartSec: e.sourceAsset.importStartSec, rangeDurationSec: k }
        : null;
    }, [
      e.sourceAsset,
      e.selectionDirty,
      e.selectionStartSec,
      e.selectionDurationSec,
      e.spectralData,
      e.revision
    ]),
    M = P.useMemo(() => {
      if (!e.sourceAsset || e.selectionDirty) return null;
      const k = Math.max(0.05, e.sourceAsset.importDurationSec);
      return Math.abs(e.sourceAsset.importStartSec - e.selectionStartSec) > 0.02 ||
        Math.abs(k - Math.max(0.05, e.selectionDurationSec)) > 0.02
        ? null
        : Qze(
            e.warpTimeColumnsRef.current,
            e.warpPitchColumnsRef.current,
            e.sourceAsset.importStartSec,
            k
          );
    }, [
      e.sourceAsset,
      e.selectionDirty,
      e.selectionStartSec,
      e.selectionDurationSec,
      e.warpVersion
    ]),
    v = P.useMemo(
      () => (e.rawSourceAsset ? Xze(e.rawSourceAsset, g.startSec, g.durationSec) : 0),
      [e.rawSourceAsset, g]
    ),
    w = P.useMemo(
      () =>
        !e.stampSelStart || !e.stampSelEndRef.current
          ? null
          : {
              x0: e.stampSelStart.x,
              y0: e.stampSelStart.y,
              x1: e.stampSelEndRef.current.x,
              y1: e.stampSelEndRef.current.y
            },
      [e.stampSelStart, e.revision, e.hoveredCell]
    ),
    R = P.useMemo(() => {
      if (e.activeTool !== "stamp" || e.stampPhase !== "stamping" || !e.stampData || !e.hoveredCell)
        return null;
      const k = {
          scaleX: e.stampScaleX,
          scaleY: e.stampScaleY,
          rotation: e.stampRotation,
          flipX: e.stampFlipX,
          flipY: e.stampFlipY
        },
        I = e.spectralData.getStampBounds(e.stampData, k);
      return {
        centerX: e.hoveredCell.x,
        centerY: e.hoveredCell.y,
        halfW: I.halfW,
        halfH: I.halfH,
        outW: I.outW,
        outH: I.outH,
        stampData: e.stampData,
        transform: k
      };
    }, [
      e.activeTool,
      e.stampPhase,
      e.stampData,
      e.hoveredCell,
      e.spectralData,
      e.stampScaleX,
      e.stampScaleY,
      e.stampRotation,
      e.stampFlipX,
      e.stampFlipY
    ]);
  return {
    melodicPreviewNotes: t,
    selectedMaterial: n,
    currentDrumPatternLabel: r,
    currentDrumKitLabel: a,
    currentMelodicPresetLabel: o,
    selectedCustomStamp: i,
    selectedLoopNote: s,
    selectedLoopTrack: l,
    activeLoopPitchIndex: c,
    activeLoopPitchStep: d,
    previewComposerGesture: f,
    chordGhostNotes: b,
    effectiveLoopPreviewSelection: g,
    detailViewportRange: y,
    detailSelectionVisibility: x,
    destructiveAudioProfile: A,
    warpAudioProfile: M,
    selectionSeamScore: v,
    stampSelectionOverlay: w,
    stampPreviewOverlay: R
  };
}
function VQe(e) {
  const {
    loopPatternVariants: t,
    loopPatternVariantsRef: n,
    loopPatternLinks: r,
    loopPatternLinksRef: a,
    savedMelodicProjects: o,
    setStatus: s
  } = e;
  (P.useEffect(() => {
    n.current = t;
  }, [t, n]),
    P.useEffect(() => {
      a.current = r;
    }, [r, a]),
    P.useEffect(() => {
      if (
        window.XenSonarXMemMelodicCutoverTest?.status().status !== "inactive" &&
        window.XenSonarXMemMelodicCutoverTest
      )
        return;
      if (!G7(o))
        s(
          __mlSavedProjectsStorageStatus().protected
            ? "Project library protected: stored data could not be read. Existing browser data was NOT overwritten. Export your workspace before repair."
            : "Melodic project save failed: browser storage unavailable. Export workspace to keep changes."
        );
    }, [o, s]));
}
function WQe(e) {
  const { setMelodicSampleEntries: t, setStatus: n } = e;
  P.useEffect(() => {
    const r = () => {
        gs()
          .then(t)
          .catch((o) => {
            (hr("samples", "canonical-library-sample-list-refresh", o),
              n("Sample database could not be loaded."));
          });
      },
      a = (o) => {
        const i = o.detail;
        i?.message && n(i.message);
      };
    return (
      r(),
      window.addEventListener(Kd, r),
      window.addEventListener(PP, a),
      () => {
        (window.removeEventListener(Kd, r), window.removeEventListener(PP, a));
      }
    );
  }, [t, n]);
}
function qQe(e) {
  const {
    selectedMaterialId: t,
    materialEntries: n,
    setSelectedMaterialId: r,
    selectedStampId: a,
    customStampEntries: o,
    setSelectedStampId: i,
    materialExportName: s,
    setProjectName: l,
    selectedCustomStampName: c,
    projectName: d,
    setCustomStampName: p,
    selectedMaterialName: f,
    setMaterialRenameDraft: b
  } = e;
  (P.useEffect(() => {
    !t && n.length > 0 && r(n[0].id);
  }, [n, t, r]),
    P.useEffect(() => {
      !a && o.length > 0 && i(o[0].id);
    }, [o, a, i]),
    P.useEffect(() => {
      l(s);
    }, [s, l]),
    P.useEffect(() => {
      p(c ?? `${d || "forge2"}-stamp`);
    }, [c, d, p]),
    P.useEffect(() => {
      b(f ?? s);
    }, [f, s, b]));
}
function QQe(e) {
  const [t, n] = P.useState(null),
    [r, a] = P.useState(null),
    [o, i] = P.useState(() => e),
    [s, l] = P.useState(""),
    [c, d] = P.useState("");
  return {
    selectedMaterialId: t,
    setSelectedMaterialId: n,
    selectedStampId: r,
    setSelectedStampId: a,
    projectName: o,
    setProjectName: i,
    customStampName: s,
    setCustomStampName: l,
    materialRenameDraft: c,
    setMaterialRenameDraft: d
  };
}
function UQe(e) {
  (VQe({
    loopPatternVariants: e.loopPatternVariants,
    loopPatternVariantsRef: e.loopPatternVariantsRef,
    loopPatternLinks: e.loopPatternLinks,
    loopPatternLinksRef: e.loopPatternLinksRef,
    savedMelodicProjects: e.savedMelodicProjects,
    setStatus: e.setStatus
  }),
    WQe({ setMelodicSampleEntries: e.setMelodicSampleEntries, setStatus: e.setStatus }),
    qQe({
      selectedMaterialId: e.selectedMaterialId,
      materialEntries: e.materialEntries,
      setSelectedMaterialId: e.setSelectedMaterialId,
      selectedStampId: e.selectedStampId,
      customStampEntries: e.customStampEntries,
      setSelectedStampId: e.setSelectedStampId,
      materialExportName: e.materialExportName,
      setProjectName: e.setProjectName,
      selectedCustomStampName: e.selectedCustomStampName,
      projectName: e.projectName,
      setCustomStampName: e.setCustomStampName,
      selectedMaterialName: e.selectedMaterialName,
      setMaterialRenameDraft: e.setMaterialRenameDraft
    }));
}
function KQe(e) {
  const {
    stopLoopComposerPreview: t,
    applyLogicView: n,
    setActiveWorkspace: r,
    setLoopComposer: a,
    setLoopPatternVariants: o,
    setLoopPatternLinks: i,
    loopPatternVariantsRef: s,
    loopPatternLinksRef: l,
    setSelectedMelodicProjectId: c,
    setSelectedLoopNoteIds: d,
    setMaterialExport: p,
    setStatus: f,
    stopAllForge2Preview: b,
    setPendingImageImport: g,
    setRawSourceAsset: y,
    setSelectionStartSec: x,
    setSelectionDurationSec: A,
    setLastAutoCorrect: M,
    setSourceView: v,
    setSecondaryView: w,
    setViewBlend: R,
    applySelection: k,
    setSourcePreviewMode: I
  } = e;
  (P.useEffect(() => {
    const E = qLe();
    if (!E) return;
    t();
    const F = F7(E),
      L = M$(F);
    (r("microtonal-logic"),
      n("melodic"),
      a(F),
      hu({
        stores: L,
        patternVariantsRef: s,
        patternLinksRef: l,
        setLoopPatternVariants: o,
        setLoopPatternLinks: i
      }),
      c(""),
      d([]),
      p((B) => ({
        ...B,
        name: E.name || B.name,
        role: "loop",
        bars: Da(E.bars),
        guideSegments: Math.max(1, F.stepsPerBar),
        guideMarkers: ni(F)
          .filter((O) => O.kind === "guide" && O.repeatPerBar)
          .map((O) => O.beat / Math.max(1, F.beatsPerBar || 4))
      })),
      f(`Jump-Run DNA loaded into Melodic Loop: ${E.name} · ${E.movementEvents.length} events.`));
  }, [n, l, s, r, a, i, o, p, d, c, f, t]),
    P.useEffect(() => {
      const E = zQ("canonical");
      if (!E) return;
      let F = !1;
      return (
        (async () => {
          try {
            (f(`Loading ${E.name} from ${E.origin} into SyntheticForge ...`),
              b(`${E.name} is transferred into the Wave/Material canvas …`));
            const L = new File([E.blob], E.fileName, { type: E.blob.type || "audio/wav" }),
              B = await Cg(L, (T) => {
                F || f(`Decoding source ${(T * 100).toFixed(0)}%`);
              });
            if (F) return;
            const O = Math.min(Math.max(1, B.importDurationSec), B.originalDuration);
            if (
              (g(null),
              y(B),
              x(0),
              A(O),
              p((T) => ({
                ...T,
                name: E.name || T.name,
                role: "loop",
                bars: __xenAudioMaterialBars(E.bars)
              })),
              M(null),
              v("synesthetic"),
              w("harmonic"),
              R(0.26),
              await k(B, 0, O),
              F)
            )
              return;
            (I("sourceWindow"), r("wave-material"), f(`${E.name} is now ready in SyntheticForge.`));
          } catch (L) {
            F ||
              (console.error("[xensonar][forge2][external-handoff]", L),
              f(`Forge-2 handoff failed: ${L instanceof Error ? L.message : String(L)}`));
          }
        })(),
        () => {
          F = !0;
        }
      );
    }, [k, r, M, p, g, y, w, A, x, I, v, f, R, b]));
}
function ty(e) {
  window.dispatchEvent(new CustomEvent($Qe, { detail: e }));
}
function XQe(e) {
  const t = (o) => {
      const i = o.detail;
      i?.source?.sourceAsset &&
        (async () => {
          Jd({
            actions: {
              stopPreviewAudio: () => {},
              stopSelectionLoopPreview: () => {},
              setIsPlaying: () => {},
              setPlayheadPosition: () => {},
              setClipPreviewStep: () => {},
              setStatus: e.setStatus
            },
            statusMessage: "Shared material intake accepts new loop ..."
          });
          const s = Da(e.materialExport.bars),
            l = cc(s);
          (e.setPendingImageImport(null),
            e.setRawSourceAsset(i.source.sourceAsset),
            e.setMaterialExport((c) => ({
              ...c,
              name: Wp(i.source.label.replace(/\.[^.]+$/, "")),
              bpm: c.bpm,
              bars: s,
              guideSegments: l,
              guideMarkers: yu(l)
            })),
            e.setLastAutoCorrect(
              i.repairResult
                ? {
                    bpm: i.repairResult.primary.bpm,
                    confidence: i.repairResult.primary.confidence,
                    startSec: i.repairResult.primary.startSec,
                    durationSec: i.repairResult.primary.durationSec,
                    bars: i.repairResult.primary.bars,
                    candidates: i.repairResult.candidates.map((c) => ({
                      bars: c.bars,
                      durationSec: c.durationSec,
                      fitScore: c.fitScore ?? c.confidence
                    }))
                  }
                : null
            ),
            e.setDetailSelectionStartSec(i.selection.fineLoopRange.startSec),
            e.setDetailSelectionDurationSec(i.selection.fineLoopRange.durationSec),
            e.setDetailSelectionDirty(!0),
            e.setDetailViewportStartSec(i.selection.detailViewport.startSec),
            e.setDetailViewportDurationSec(i.selection.detailViewport.durationSec),
            e.setSourcePreviewMode("sourceWindow"),
            await e.applySelection(
              i.source.sourceAsset,
              i.selection.fineLoopRange.startSec,
              i.selection.fineLoopRange.durationSec,
              i.repairResult ? "autocorrect" : "manual",
              { preserveDetailSelection: !0, resetDetailViewport: !1 }
            ),
            e.setStatus("The shared Intake block transferred the loop into SyntheticForge."));
        })();
    },
    n = (o) => {
      const i = o.detail;
      i?.source?.sourceAsset &&
        (async () => {
          const s = Da(e.materialExport.bars),
            l = cc(s),
            c = {
              ...e.materialExport,
              name: Wp(i.source.label.replace(/\.[^.]+$/, "")),
              bpm: e.materialExport.bpm,
              bars: s,
              guideSegments: l,
              guideMarkers: yu(l)
            };
          (e.setBusy(!0),
            e.setStatus("Shared material gateway is sending raw loop to Xensonar ..."));
          try {
            const d = await cS({
                transferMode: "source-direct",
                spectralData: e.spectralData,
                synthMode: e.synthMode,
                waveformMix: e.waveformMix,
                rawSourceAsset: i.source.sourceAsset,
                selectionStartSec: i.selection.fineLoopRange.startSec,
                selectionDurationSec: i.selection.fineLoopRange.durationSec,
                sourceView: e.sourceView,
                activeWorkspace: e.activeWorkspace,
                destructiveProfile: e.destructiveAudioProfile,
                warpProfile: e.warpAudioProfile
              }),
              p = e.createTransferMetadata({
                materialExport: c,
                transfer: d,
                selectionDurationSec: i.selection.fineLoopRange.durationSec,
                activeWorkspace: e.activeWorkspace,
                activeHandoffProfile: e.activeHandoffProfile,
                effectiveTransferMode: "source-direct"
              }),
              f = $M(c.adapterId, Ly(p, __XenDataContractsV1.forwardWav(d), e.canonicalProducer));
            (bu(f),
              e.setStatus("The raw loop from the shared material intake was sent to Xensonar."));
          } catch (d) {
            (hr("material", "canonical-intake-raw-send", d),
              e.setStatus("Raw send from the shared material intake failed."));
          } finally {
            e.setBusy(!1);
          }
        })();
    },
    r = (o) => {
      const i = o.detail;
      !i?.source?.sourceAsset ||
        !i?.selection ||
        (async () => {
          const s = i.requestId,
            l = i.selection.fineLoopRange.durationSec;
          if (l > 5.001) {
            const y = `Raw sample for Melodic Loop is limited to 5.0 s · current ${l.toFixed(2)}s.`;
            (e.setStatus(y), s && ty({ requestId: s, ok: !1, error: y }));
            return;
          }
          const c = await cS({
              transferMode: "source-direct",
              spectralData: e.spectralData,
              synthMode: e.synthMode,
              waveformMix: e.waveformMix,
              rawSourceAsset: i.source.sourceAsset,
              selectionStartSec: i.selection.fineLoopRange.startSec,
              selectionDurationSec: i.selection.fineLoopRange.durationSec,
              sourceView: e.sourceView,
              activeWorkspace: e.activeWorkspace,
              destructiveProfile: e.destructiveAudioProfile,
              warpProfile: e.warpAudioProfile
            }),
            d = Wp(i.source.label.replace(/\.[^.]+$/, "")),
            p = Math.max(0, i.selection.fineLoopRange.startSec).toFixed(2).replace(".", "-"),
            f = Math.max(
              i.selection.fineLoopRange.startSec + i.selection.fineLoopRange.durationSec,
              0
            )
              .toFixed(2)
              .replace(".", "-"),
            b = `${d} ${p}-${f}.wav`,
            g = await e.registerMelodicSampleFromBlob(c.blob, b, {
              successStatus: `${b} stored as a raw sample in Melodic Loop.`,
              failureStatus: "Raw sample transfer to Melodic Loop failed."
            });
          s && ty({ requestId: s, ok: !0, sampleId: g.id, name: g.name });
        })().catch((s) => {
          hr("samples", "canonical-raw-selection-to-melodic-sample", s);
          const l = "Raw sample transfer to Melodic Loop failed.";
          (e.setStatus(l), i.requestId && ty({ requestId: i.requestId, ok: !1, error: l }));
        });
    },
    a = (o) => {
      const i = o.detail;
      i?.blob &&
        e
          .registerMelodicSampleFromBlob(i.blob, i.name || "sample.wav", {
            successStatus: `${i.name || "Sample"} in Melodic Loop abgelegt.`,
            failureStatus: "Sample transfer to Melodic Loop failed."
          })
          .then((s) => {
            i.requestId && ty({ requestId: i.requestId, ok: !0, sampleId: s.id, name: s.name });
          })
          .catch((s) => {
            (hr("samples", "canonical-blob-to-melodic-sample", s),
              i.requestId &&
                ty({
                  requestId: i.requestId,
                  ok: !1,
                  error: "Sample transfer to Melodic Loop failed."
                }));
          });
    };
  return (
    window.addEventListener(Pz, t),
    window.addEventListener(Iz, n),
    window.addEventListener(Ez, r),
    window.addEventListener(Fz, a),
    () => {
      (window.removeEventListener(Pz, t),
        window.removeEventListener(Iz, n),
        window.removeEventListener(Ez, r),
        window.removeEventListener(Fz, a));
    }
  );
}
function YQe(e) {
  const {
    activeHandoffProfile: t,
    activeWorkspace: n,
    materialExport: r,
    spectralData: a,
    synthMode: o,
    waveformMix: i,
    sourceView: s,
    destructiveAudioProfile: l,
    warpAudioProfile: c,
    canonicalProducer: d,
    applySelection: p,
    createTransferMetadata: f,
    registerMelodicSampleFromBlob: b,
    setPendingImageImport: g,
    setRawSourceAsset: y,
    setMaterialExport: x,
    setLastAutoCorrect: A,
    setDetailSelectionStartSec: M,
    setDetailSelectionDurationSec: v,
    setDetailSelectionDirty: w,
    setDetailViewportStartSec: R,
    setDetailViewportDurationSec: k,
    setSourcePreviewMode: I,
    setStatus: E,
    setBusy: F
  } = e;
  P.useEffect(
    () =>
      XQe({
        materialExport: r,
        spectralData: a,
        synthMode: o,
        waveformMix: i,
        sourceView: s,
        activeWorkspace: n,
        destructiveAudioProfile: l,
        warpAudioProfile: c,
        activeHandoffProfile: t,
        canonicalProducer: d,
        applySelection: p,
        createTransferMetadata: f,
        registerMelodicSampleFromBlob: b,
        setPendingImageImport: g,
        setRawSourceAsset: y,
        setMaterialExport: x,
        setLastAutoCorrect: A,
        setDetailSelectionStartSec: M,
        setDetailSelectionDurationSec: v,
        setDetailSelectionDirty: w,
        setDetailViewportStartSec: R,
        setDetailViewportDurationSec: k,
        setSourcePreviewMode: I,
        setStatus: E,
        setBusy: F
      }),
    [t, n, p, f, l, r, b, F, w, v, M, k, R, A, x, g, y, I, E, s, a, o, i, c]
  );
}
function JQe(e) {
  const {
    stopPreviewAudio: t,
    stopLoopComposerPreview: n,
    stopSelectionLoopPreview: r,
    setStatus: a,
    selectionStartSec: o,
    selectionDurationSec: i,
    detailSelectionStartSec: s,
    detailSelectionDurationSec: l,
    detailSelectionDirty: c,
    selectionLoopPreviewPlaying: d,
    startSelectionLoopPreview: p,
    auditionView: f,
    auditionBlendAmount: b,
    isPlaying: g,
    sourceAuditionModeRef: y,
    startSourceAuditionPreview: x,
    playheadPosition: A,
    setIsPlaying: M,
    setPlayheadPosition: v
  } = e;
  (P.useEffect(
    () => () => {
      (t(), n(), r());
    },
    []
  ),
    P.useEffect(() => {
      d &&
        p().catch((w) => {
          (hr("audio", "canonical-selection-loop-preview-live-mask-restart", w),
            r(),
            a("Loop preview could not be restarted after the mask change."));
        });
    }, [o, i, s, l, c]),
    P.useEffect(() => {
      d &&
        p().catch((w) => {
          (hr("audio", "canonical-selection-loop-preview", w),
            a("Selection loop could not be started."));
        });
    }, [f, b]),
    P.useEffect(() => {
      if (!g || !y.current) return;
      const w = y.current;
      x(w, A)
        .then((R) => {
          R || (M(!1), v(0));
        })
        .catch((R) => {
          (hr("audio", "canonical-source-audition-preview", R, {
            currentMode: w,
            playheadPosition: A
          }),
            M(!1),
            v(0),
            a("Preview could not be started."));
        });
    }, [f, b]));
}
function ZQe(e) {
  (KQe({
    stopLoopComposerPreview: e.stopLoopComposerPreview,
    applyLogicView: e.applyLogicView,
    setActiveWorkspace: e.setActiveWorkspace,
    setLoopComposer: e.setLoopComposer,
    setLoopPatternVariants: e.setLoopPatternVariants,
    setLoopPatternLinks: e.setLoopPatternLinks,
    loopPatternVariantsRef: e.loopPatternVariantsRef,
    loopPatternLinksRef: e.loopPatternLinksRef,
    setSelectedMelodicProjectId: e.setSelectedMelodicProjectId,
    setSelectedLoopNoteIds: e.setSelectedLoopNoteIds,
    setMaterialExport: e.setMaterialExport,
    setStatus: e.setStatus,
    stopAllForge2Preview: e.stopAllForge2Preview,
    setPendingImageImport: e.setPendingImageImport,
    setRawSourceAsset: e.setRawSourceAsset,
    setSelectionStartSec: e.setSelectionStartSec,
    setSelectionDurationSec: e.setSelectionDurationSec,
    setLastAutoCorrect: e.setLastAutoCorrect,
    setSourceView: e.setSourceView,
    setSecondaryView: e.setSecondaryView,
    setViewBlend: e.setViewBlend,
    applySelection: e.applySelection,
    setSourcePreviewMode: e.setSourcePreviewMode
  }),
    JQe({
      stopPreviewAudio: e.stopPreviewAudio,
      stopLoopComposerPreview: e.stopLoopComposerPreview,
      stopSelectionLoopPreview: e.stopSelectionLoopPreview,
      setStatus: e.setStatus,
      selectionStartSec: e.selectionStartSec,
      selectionDurationSec: e.selectionDurationSec,
      detailSelectionStartSec: e.detailSelectionStartSec,
      detailSelectionDurationSec: e.detailSelectionDurationSec,
      detailSelectionDirty: e.detailSelectionDirty,
      selectionLoopPreviewPlaying: e.selectionLoopPreviewPlaying,
      startSelectionLoopPreview: e.startSelectionLoopPreview,
      auditionView: e.auditionView,
      auditionBlendAmount: e.auditionBlendAmount,
      isPlaying: e.isPlaying,
      sourceAuditionModeRef: e.sourceAuditionModeRef,
      startSourceAuditionPreview: e.startSourceAuditionPreview,
      playheadPosition: e.playheadPosition,
      setIsPlaying: e.setIsPlaying,
      setPlayheadPosition: e.setPlayheadPosition
    }),
    YQe({
      activeHandoffProfile: e.activeHandoffProfile,
      activeWorkspace: e.activeWorkspace,
      materialExport: e.materialExport,
      spectralData: e.spectralData,
      synthMode: e.synthMode,
      waveformMix: e.waveformMix,
      sourceView: e.sourceView,
      destructiveAudioProfile: e.destructiveAudioProfile,
      warpAudioProfile: e.warpAudioProfile,
      canonicalProducer: e.canonicalProducer,
      applySelection: e.applySelection,
      createTransferMetadata: e.createTransferMetadata,
      registerMelodicSampleFromBlob: e.registerMelodicSampleFromBlob,
      setPendingImageImport: e.setPendingImageImport,
      setRawSourceAsset: e.setRawSourceAsset,
      setMaterialExport: e.setMaterialExport,
      setLastAutoCorrect: e.setLastAutoCorrect,
      setDetailSelectionStartSec: e.setDetailSelectionStartSec,
      setDetailSelectionDurationSec: e.setDetailSelectionDurationSec,
      setDetailSelectionDirty: e.setDetailSelectionDirty,
      setDetailViewportStartSec: e.setDetailViewportStartSec,
      setDetailViewportDurationSec: e.setDetailViewportDurationSec,
      setSourcePreviewMode: e.setSourcePreviewMode,
      setStatus: e.setStatus,
      setBusy: e.setBusy
    }));
}
function eUe() {
  const e = P.useRef(null),
    t = P.useRef(null),
    n = P.useRef(null),
    r = P.useRef(null),
    a = P.useRef(0),
    o = P.useRef(0),
    i = P.useRef(null),
    s = P.useRef(null),
    l = P.useRef(null),
    c = P.useRef(null),
    d = P.useRef(0),
    p = P.useRef(0),
    f = P.useRef(null),
    b = P.useRef(null);
  return {
    audioPreviewRef: e,
    selectionLoopPreviewCtxRef: t,
    selectionLoopPreviewSourceRef: n,
    selectionLoopPreviewGainRef: r,
    selectionLoopPreviewStartTimeRef: a,
    selectionLoopPreviewDurationRef: o,
    selectionLoopPreviewAnimationRef: i,
    sourceAuditionCtxRef: s,
    sourceAuditionSourceRef: l,
    sourceAuditionGainRef: c,
    sourceAuditionStartTimeRef: d,
    sourceAuditionDurationRef: p,
    sourceAuditionAnimationRef: f,
    sourceAuditionModeRef: b
  };
}
function tUe(e, t) {
  if (!fs(t)) return null;
  const n = wa(e, t),
    r = e.pitchLines?.[n],
    a = e.pitchSteps[n] ?? e.pitchSteps[0],
    o = Math.max(30, Math.min(1200, Number.isFinite(e.baseHz) ? e.baseHz : 220)),
    i = r?.hz ?? o * (a?.ratio ?? 1),
    s = (r?.offsetCents ?? a?.offsetCents ?? 0) / 1200,
    l = om(),
    c = e.repetitionModel === "tritave" ? 3 : 2,
    d = i * Math.pow(c, l) * Math.pow(2, s),
    p = t.materialPitchMode === "source-fixed",
    f = p ? d : Number.isFinite(t.anchorHz) ? Math.max(1, Number(t.anchorHz)) : d,
    b = d / Math.max(1, f),
    g = p ? Number.POSITIVE_INFINITY : Math.abs(1200 * Math.log2(Math.max(1e-6, b)));
  return {
    effectiveHz: d,
    sourceFixed: p,
    rawAnchorPosition: !p && t.pendingPitchAnchor !== !0 && g <= 6
  };
}
function o0(e, t, n, r, a, o) {
  const i = Math.max(0, Math.min(o, Math.abs(r) * 0.5, Math.abs(a) * 0.5));
  (e.beginPath(),
    e.moveTo(t + i, n),
    e.lineTo(t + r - i, n),
    e.quadraticCurveTo(t + r, n, t + r, n + i),
    e.lineTo(t + r, n + a - i),
    e.quadraticCurveTo(t + r, n + a, t + r - i, n + a),
    e.lineTo(t + i, n + a),
    e.quadraticCurveTo(t, n + a, t, n + a - i),
    e.lineTo(t, n + i),
    e.quadraticCurveTo(t, n, t + i, n),
    e.closePath());
}
function nUe(e) {
  const t = Math.max(0, Math.min(1, e.progress));
  let n = 0.72;
  if (e.preview?.peaks?.length) {
    const i = Math.max(0.001, e.preview.durationSec),
      s = Math.max(
        0,
        Math.min(
          i,
          Number.isFinite(e.note.sampleOffsetSec ?? NaN) ? Number(e.note.sampleOffsetSec) : 0
        )
      ),
      l = Math.max(0.001, i - s),
      c = Number.isFinite(e.note.samplePlaybackDurationSec ?? NaN)
        ? Math.max(0.001, Number(e.note.samplePlaybackDurationSec))
        : l,
      d = Math.min(l, c),
      p = Math.max(0, Math.min(1, (s + t * d) / i)),
      f = Math.max(
        0,
        Math.min(
          e.preview.peaks.length - 1,
          Math.round(p * Math.max(0, e.preview.peaks.length - 1))
        )
      );
    n = Math.pow(Math.max(0, Math.min(1, e.preview.peaks[f] ?? 0)), 0.62);
  }
  const r = Math.max(0, Math.min(1, Number.isFinite(e.note.velocity) ? e.note.velocity : 0.72)),
    a = e.fadeInRatio > 0 ? Math.min(1, t / e.fadeInRatio) : 1,
    o = e.fadeOutRatio > 0 ? Math.min(1, (1 - t) / e.fadeOutRatio) : 1;
  return Math.max(0, Math.min(1, n * r * a * o));
}
function rUe(e, t) {
  if (t.width < 8 || t.height < 6) return;
  const n = 2,
    r = Math.max(2, t.width - n * 2),
    a = t.y + t.height * 0.5,
    o = Math.max(2.5, t.height * 0.43),
    i = Math.max(8, Math.min(72, Math.floor(r / 2))),
    s = Math.max(0, Math.min(1, t.fadeInWidth / Math.max(1, t.width))),
    l = Math.max(0, Math.min(1, t.fadeOutWidth / Math.max(1, t.width))),
    c = [];
  for (let d = 0; d < i; d += 1) {
    const p = i <= 1 ? 0 : d / (i - 1);
    c.push({
      x: t.x + n + p * r,
      amp: nUe({ preview: t.preview, note: t.note, progress: p, fadeInRatio: s, fadeOutRatio: l })
    });
  }
  (e.save(),
    o0(
      e,
      t.x + 1,
      t.y + 1,
      Math.max(1, t.width - 2),
      Math.max(1, t.height - 2),
      Math.min(3.5, t.height * 0.22)
    ),
    e.clip(),
    e.beginPath(),
    c.forEach((d, p) => {
      const f = a - d.amp * o;
      p === 0 ? e.moveTo(d.x, f) : e.lineTo(d.x, f);
    }));
  for (let d = c.length - 1; d >= 0; d -= 1) {
    const p = c[d];
    e.lineTo(p.x, a + p.amp * o);
  }
  (e.closePath(),
    (e.fillStyle = t.muted ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.38)"),
    e.fill(),
    (e.strokeStyle = t.muted ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.72)"),
    (e.lineWidth = 1.05),
    e.stroke(),
    e.restore());
}
function __mlComputeDragPitchMatches(composer, visibleNotes, draggedNoteIds) {
  const matchedNoteIds = new Set(),
    matchedLineIndices = new Set(),
    draggedIds = new Set(Array.isArray(draggedNoteIds) ? draggedNoteIds : []);
  if (!draggedIds.size) return { matchedNoteIds, matchedLineIndices, draggedIds };
  const draggedHzs = [];
  for (const note of composer.notes) {
    if (!draggedIds.has(note.id)) continue;
    const hz = eF(composer, note);
    if (Number.isFinite(hz) && hz > 0) draggedHzs.push(hz);
  }
  if (!draggedHzs.length) return { matchedNoteIds, matchedLineIndices, draggedIds };
  const isTritave = composer.repetitionModel === "tritave",
    tritaveCents = 1200 * Math.log2(3),
    tolCents = 12;
  const isMatch = (hzA, hzB) => {
    if (!(hzA > 0 && hzB > 0)) return !1;
    const diffCents = 1200 * Math.log2(hzB / hzA),
      modOct = ((diffCents % 1200) + 1200) % 1200;
    if (Math.min(modOct, 1200 - modOct) <= tolCents) return !0;
    if (isTritave) {
      const modTri = ((diffCents % tritaveCents) + tritaveCents) % tritaveCents;
      if (Math.min(modTri, tritaveCents - modTri) <= tolCents) return !0;
    }
    return !1;
  };
  for (const note of visibleNotes) {
    if (draggedIds.has(note.id)) continue;
    const hz = eF(composer, note);
    if (draggedHzs.some((dHz) => isMatch(dHz, hz))) {
      matchedNoteIds.add(note.id);
      const ch = wa(composer, note);
      if (ch >= 0) matchedLineIndices.add(ch);
    }
  }
  return { matchedNoteIds, matchedLineIndices, draggedIds };
}
function oUe(e, t, n = {}) {
  const { width: r, height: a } = e.canvas;
  (e.clearRect(0, 0, r, a), (e.fillStyle = "#050816"), e.fillRect(0, 0, r, a));
  const o = KL,
    i = $L,
    s = Ra(t),
    { visibleSteps: l, scrollStart: c } = R$(t),
    d = (r - o) / Math.max(1, l),
    p = VL(t, a, i),
    A = t.notes.filter((v) => t.activeTrackIds.includes(v.trackId)),
    {
      matchedNoteIds: __mlOctMatchIds,
      matchedLineIndices: __mlOctMatchLines,
      draggedIds: __mlDraggedIds
    } = __mlComputeDragPitchMatches(t, A, n.draggedNoteIds);
  if (e.canvas?.dataset) {
    if (__mlOctMatchIds.size)
      e.canvas.dataset.octaveMatchIds = Array.from(__mlOctMatchIds).join(",");
    else delete e.canvas.dataset.octaveMatchIds;
    if (__mlDraggedIds.size) e.canvas.dataset.draggedNoteIds = Array.from(__mlDraggedIds).join(",");
    else delete e.canvas.dataset.draggedNoteIds;
  }
  ((e.fillStyle = "rgba(148,163,184,0.72)"),
    (e.font = "11px sans-serif"),
    e.fillText("Pitch lines / time", 12, 17),
    n.drumPattern &&
      ((e.fillStyle = "rgba(34,211,238,0.84)"),
      e.fillText(`Groove · ${n.drumPattern} · Export ${n.exportBars ?? t.bars} T`, 12, 33)),
    (e.fillStyle = "rgba(99,102,241,0.46)"));
  const f = t.repetitionModel === "tritave" ? "Tritave" : "Octave";
  e.fillText(`Hz field first · grid preset ${t.tuning} · repeat ${f}`, 12, 47);
  const b = ni(t),
    g = b.filter((v) => v.kind === "bar"),
    y = b.filter((v) => v.kind === "guide"),
    x = n.materialGuideHighlightActive === !0;
  ((e.fillStyle = "rgba(5,8,20,0.92)"),
    e.fillRect(o, p.bodyTop, r - o, Math.max(1, p.bodyBottom - p.bodyTop)));
  for (const v of [...g, ...y]) {
    const w = v.beat * Li(t);
    if (w < c - 0.001 || w > c + l + 0.001) continue;
    const R = o + (w - c) * d,
      k = v.kind === "bar";
    (e.save(),
      (e.lineWidth = k ? 1.15 : 0.9),
      (e.strokeStyle = k ? "rgba(34,211,238,0.22)" : "rgba(250,204,21,0.12)"),
      e.beginPath(),
      e.moveTo(R + 0.5, i - (k ? 8 : 0)),
      e.lineTo(R + 0.5, p.bodyTop),
      e.stroke(),
      (e.strokeStyle = k ? "rgba(34,211,238,0.22)" : "rgba(250,204,21,0.12)"),
      e.beginPath(),
      e.moveTo(R + 0.5, p.bodyTop),
      e.lineTo(R + 0.5, p.bodyBottom),
      e.stroke(),
      e.restore(),
      !(
        k &&
        ((e.fillStyle = x && eh(t, v) ? "rgba(244,114,182,0.92)" : "rgba(103,232,249,0.86)"),
        e.fillText(aS(t, w), R + 4, 16),
        !(x && eh(t, v)))
      ) &&
        (!k &&
          Math.abs(w - Math.round(w)) < 0.001 &&
          ((e.fillStyle = "rgba(203,213,225,0.56)"), e.fillText(aS(t, w), R + 4, 16)),
        yqe(e, R, i - 1, {
          width: 18,
          height: 12,
          fillStyle: x
            ? v.muted
              ? "rgba(244,114,182,0.32)"
              : "rgba(244,114,182,0.9)"
            : v.muted
              ? "rgba(103,232,249,0.3)"
              : "rgba(103,232,249,0.88)",
          strokeStyle: x
            ? v.muted
              ? "rgba(76,5,25,0.4)"
              : "rgba(131,24,67,0.7)"
            : v.muted
              ? "rgba(8,15,30,0.45)"
              : "rgba(12,18,32,0.62)",
          lineWidth: 1
        })));
  }
  for (let v = 0; v < s; v += 1) {
    const w = t.pitchLines[v] ?? null,
      R = p.lineYs[v] ?? p.bodyTop,
      isOctLine = __mlOctMatchLines.has(v);
    ((e.strokeStyle = isOctLine
      ? "rgba(253,224,71,0.48)"
      : w?.muted
        ? "rgba(113,113,122,0.22)"
        : "rgba(255,255,255,0.2)"),
      (e.lineWidth = isOctLine ? 1.8 : 1.15),
      e.beginPath(),
      e.moveTo(0, R + 0.5),
      e.lineTo(r, R + 0.5),
      e.stroke());
    const k = o - 8,
      I = o - 22,
      E = 7;
    (e.beginPath(),
      e.moveTo(k, R),
      e.lineTo(I, R - E),
      e.lineTo(I, R + E),
      e.closePath(),
      (e.fillStyle = isOctLine
        ? "rgba(253,224,71,0.96)"
        : w?.muted
          ? "rgba(113,113,122,0.45)"
          : "rgba(125,211,252,0.95)"),
      e.fill(),
      (e.fillStyle = isOctLine
        ? "rgba(254,249,195,0.98)"
        : w?.muted
          ? "rgba(113,113,122,0.72)"
          : "rgba(226,232,240,0.92)"),
      (e.font = "12px sans-serif"),
      w &&
        (e.fillText(CM(w), 12, R - 6),
        (w.offsetCents ?? 0) !== 0 &&
          ((e.fillStyle = "rgba(125,211,252,0.78)"),
          (e.font = "10px sans-serif"),
          e.fillText(
            `${(w.offsetCents ?? 0) > 0 ? "+" : ""}${Math.round(w.offsetCents ?? 0)}c`,
            12,
            R + 10
          ))));
  }
  const M = (v, w = !1) => {
    const R = wa(t, v);
    if (R < 0 || R >= s) return;
    const k = cn(t, v);
    if (k + yr(t, v) < c || k > c + l) return;
    const E = Bo(t, v.trackId),
      F = og(t, v, p, { gutterW: o, cellW: d, scrollStart: c, visibleSteps: l }),
      { x: L, w: B, y: O, noteH: T, handleW: _ } = F;
    if (w) {
      (e.save(),
        e.setLineDash([6, 4]),
        (e.strokeStyle = E.color),
        o0(e, L + 0.5, O + 0.5, Math.max(2, B - 1), Math.max(2, T - 1), Math.min(3.5, T * 0.22)),
        e.stroke(),
        e.restore());
      return;
    }
    const G = v.id === n.selectedNoteId || !!n.selectedNoteIds?.includes(v.id),
      j = v.pendingPitchAnchor === !0,
      isOctMatch = __mlOctMatchIds.has(v.id);
    if (tUe(t, v)?.rawAnchorPosition && MM(v) === "material") {
      const J = p.lineYs[R] ?? O + T / 2,
        Z = Math.max(6, Math.min(10, T * 0.62)),
        te = Math.max(12, Math.min(22, T * 1.35)),
        X = Math.max(o, L - Z),
        Q = Math.max(o, X - te),
        ne = Math.min(r, L + B + Z),
        ee = Math.min(r, ne + te);
      if (
        (e.save(),
        (e.lineWidth = 2.2),
        (e.lineCap = "round"),
        (e.strokeStyle = "rgba(52,211,153,0.96)"),
        e.beginPath(),
        e.moveTo(X, J + 0.5),
        e.lineTo(Math.max(o, L - 1.5), J + 0.5),
        e.moveTo(Math.min(r, L + B + 1.5), J + 0.5),
        e.lineTo(ne, J + 0.5),
        e.stroke(),
        Q < X)
      ) {
        const ie = e.createLinearGradient(Q, 0, X, 0);
        (ie.addColorStop(0, "rgba(52,211,153,0)"),
          ie.addColorStop(1, "rgba(52,211,153,0.68)"),
          (e.strokeStyle = ie),
          e.beginPath(),
          e.moveTo(Q, J + 0.5),
          e.lineTo(X, J + 0.5),
          e.stroke());
      }
      if (ne < ee) {
        const ie = e.createLinearGradient(ne, 0, ee, 0);
        (ie.addColorStop(0, "rgba(52,211,153,0.68)"),
          ie.addColorStop(1, "rgba(52,211,153,0)"),
          (e.strokeStyle = ie),
          e.beginPath(),
          e.moveTo(ne, J + 0.5),
          e.lineTo(ee, J + 0.5),
          e.stroke());
      }
      e.restore();
    }
    if ((e.save(), j)) {
      const J = 0.5 + 0.5 * Math.sin((n.animationTimeMs ?? 0) / 170);
      ((e.globalAlpha = 0.38 + J * 0.62), (e.shadowColor = E.color), (e.shadowBlur = 8 + J * 14));
    }
    const W = L + 0.5,
      V = Math.max(4, B - 1),
      U = !E.enabled,
      H = Math.min(4, Math.max(2, T * 0.2));
    if (isOctMatch) {
      (e.save(),
        (e.shadowColor = "rgba(253,224,71,0.96)"),
        (e.shadowBlur = 16),
        (e.fillStyle = "rgba(254,240,138,0.34)"),
        o0(e, W - 2, O - 2, V + 4, T + 4, H + 1),
        e.fill(),
        e.restore());
    }
    ((e.fillStyle = U
      ? "rgba(82, 82, 91, 0.52)"
      : E.color + (E.id === n.selectedTrackId ? "dd" : "99")),
      o0(e, W, O, V, T, H),
      e.fill(),
      e.save(),
      o0(e, W + 1, O + 1, Math.max(1, V - 2), Math.max(1, T - 2), Math.max(1, H - 1)),
      e.clip(),
      (e.fillStyle = U ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.10)"),
      e.fillRect(W + 1, O + 1, Math.max(1, V - 2), Math.max(1, T * 0.38)),
      e.restore());
    const q = Math.min(V * 0.4, rR(v) * d),
      K = Math.min(V * 0.4, aR(v) * d),
      Y = oR(t, v);
    if (
      (rUe(e, {
        note: v,
        preview: Y ? (n.sampleAmplitudePreviews?.get(Y) ?? null) : null,
        x: W,
        y: O,
        width: V,
        height: T,
        fadeInWidth: q,
        fadeOutWidth: K,
        muted: U
      }),
      q > 1 &&
        ((e.fillStyle = "rgba(255,255,255,0.12)"),
        e.beginPath(),
        e.moveTo(W, O + T),
        e.lineTo(W + q, O + T),
        e.lineTo(W + q, O),
        e.closePath(),
        e.fill()),
      K > 1 &&
        ((e.fillStyle = "rgba(255,255,255,0.12)"),
        e.beginPath(),
        e.moveTo(W + V, O + T),
        e.lineTo(W + V - K, O + T),
        e.lineTo(W + V - K, O),
        e.closePath(),
        e.fill()),
      _ > 0)
    ) {
      const J = G ? "rgba(255,255,255,0.94)" : "rgba(226,232,240,0.72)";
      ((e.fillStyle = J),
        e.fillRect(W + 1, O + 1, _, Math.max(4, T - 2)),
        e.fillRect(W + V - _ - 1, O + 1, _, Math.max(4, T - 2)));
    }
    if (ps(v) && V > 12) {
      const Z =
        (v.noteClass === "material-fragment" || v.noteClass === "carrier-fragment") &&
        Number.isFinite(v.fragmentIndex)
          ? String(v.fragmentIndex)
          : MM(v) === "carrier-field"
            ? "F"
            : "";
      Z &&
        ((e.fillStyle = "rgba(255,255,255,0.92)"),
        (e.font = `${Math.max(10, Math.min(14, T - 4))}px system-ui, sans-serif`),
        (e.textAlign = "center"),
        (e.textBaseline = "middle"),
        e.fillText(Z, W + V / 2, O + T / 2 + 0.5),
        (e.textAlign = "start"),
        (e.textBaseline = "alphabetic"));
    }
    if (isOctMatch) {
      (e.save(),
        (e.fillStyle = "rgba(254,249,195,0.24)"),
        o0(e, W, O, V, T, H),
        e.fill(),
        (e.shadowColor = "rgba(250,204,21,0.95)"),
        (e.shadowBlur = 12),
        (e.strokeStyle = "rgba(254,249,195,0.98)"),
        (e.lineWidth = 2.4),
        o0(e, W, O, V, T, H),
        e.stroke(),
        e.restore());
    } else {
      ((e.strokeStyle = G ? "rgba(255,255,255,0.92)" : U ? "rgba(161,161,170,0.72)" : E.color),
        (e.lineWidth = G ? 1.8 : 1),
        o0(e, W, O, V, T, H),
        e.stroke());
    }
    (j &&
      ((e.shadowBlur = 0),
      e.setLineDash([5, 4]),
      (e.strokeStyle = "rgba(255,255,255,0.96)"),
      (e.lineWidth = 1.6),
      o0(e, W + 1, O + 1, Math.max(2, V - 2), Math.max(2, T - 2), Math.max(1, H - 1)),
      e.stroke(),
      e.setLineDash([])),
      e.restore());
  };
  if ((A.forEach((v) => M(v)), n.ghostNotes?.forEach((v) => M(v, !0)), n.selectionBox)) {
    const v = o + (n.selectionBox.startUnit - c) * d,
      w = Math.max(0, Math.min(s - 1, n.selectionBox.startChannelIndex)),
      R = Math.max(0, Math.min(s - 1, n.selectionBox.endChannelIndex)),
      k = p.bandTop(w),
      I = Math.max(0, p.bandBottom(R) - p.bandTop(w)),
      E = Math.max(0, (n.selectionBox.endUnit - n.selectionBox.startUnit + 1) * d);
    ((e.fillStyle = "rgba(34,211,238,0.08)"),
      e.fillRect(v, k, E, I),
      (e.strokeStyle = "rgba(34,211,238,0.55)"),
      e.setLineDash([4, 4]),
      e.strokeRect(v + 0.5, k + 0.5, Math.max(0, E - 1), Math.max(0, I - 1)),
      e.setLineDash([]));
  }
  e.canvas &&
    (e.canvas.__xenPlayheadGeo = { gutterW: o, scrollStart: c, cellW: d, top: i - 10, bottom: a });
  if (n.playheadStep != null) {
    const v = o + (n.playheadStep - c) * d;
    ((e.strokeStyle = "rgba(255,255,255,0.78)"),
      (e.lineWidth = 1),
      e.beginPath(),
      e.moveTo(v + 0.5, i - 10),
      e.lineTo(v + 0.5, a),
      e.stroke());
  }
}
function iUe(e, t = 192) {
  const n = Math.max(24, Math.min(512, Math.round(t))),
    r = new Float32Array(n),
    a = Math.max(1, e.numberOfChannels),
    o = Math.max(1, e.length),
    chs = Array.from({ length: a }, (_, f) => e.getChannelData(f)),
    invA = 1 / a;
  for (let i = 0; i < n; i += 1) {
    const s = Math.floor((i / n) * o),
      l = Math.max(s + 1, Math.min(o, Math.floor(((i + 1) / n) * o)));
    let c = 0;
    for (let d = s; d < l; d += 1) {
      let p = 0;
      for (let f = 0; f < a; f += 1) p += Math.abs(chs[f][d] ?? 0);
      p *= invA;
      p > c && (c = p);
    }
    r[i] = Math.max(0, Math.min(1, c));
  }
  return r;
}
async function sUe(e) {
  const t = await gw(e);
  if (!t || typeof window > "u") return null;
  let a = null;
  if (globalThis.__XenAudioDecode?.decode) {
    a = await globalThis.__XenAudioDecode.decode(t, { name: t.name || "", type: t.type || "" });
  } else {
    const Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (Off) {
      a = await new Off(1, 1, 48e3).decodeAudioData(await t.arrayBuffer());
    } else {
      const n = window.AudioContext || window.webkitAudioContext;
      if (!n) return null;
      const r = new n();
      try {
        a = await r.decodeAudioData(await t.arrayBuffer());
      } finally {
        r.close().catch(() => {});
      }
    }
  }
  return a ? { peaks: iUe(a), durationSec: Math.max(0.001, a.duration || 0.001) } : null;
}
function lUe(e) {
  return gy.get(e) ?? null;
}
function cUe(e) {
  if (gy.has(e)) return Promise.resolve(gy.get(e) ?? null);
  const t = pP.get(e);
  if (t) return t;
  const n = sUe(e)
    .then((r) => (gy.set(e, r), r))
    .catch(() => (gy.set(e, null), null))
    .finally(() => {
      pP.delete(e);
    });
  return (pP.set(e, n), n);
}
function uUe(e) {
  const {
      logicView: t,
      activeWorkspace: n,
      materialExportBars: r,
      drumComputerRef: a,
      visibleDrumComputer: o,
      clipPreviewRatio: i,
      drumMarkerDragIndex: s,
      safeDrumViewport: l,
      clipComposerRef: c,
      loopComposer: d,
      selectedLoopNoteIds: p,
      draggedNoteIds: __mlDraggedNoteIds,
      composerHover: f,
      clipPreviewStep: b,
      clipPreviewBus: __phBus,
      grooveDrumPattern: g,
      composerSelectionBox: y,
      chordGhostNotes: x,
      materialFragmentGuideSnapshot: A
    } = e,
    __mlClipSnap = P.useSyncExternalStore(
      __mlNoteClip.subscribe,
      __mlNoteClip.snapshot,
      __mlNoteClip.snapshot
    ),
    __baseRef = P.useRef(null);
  (P.useEffect(() => {
    const M = a.current;
    if (!M) return;
    const v = M.getContext("2d");
    v && Sqe(v, o, { playheadRatio: i, markerDragIndex: s, viewport: l });
  }, [n, i, a, s, t, l, o]),
    P.useEffect(() => {
      const M = c.current;
      if (!M) return;
      const v = M.getContext("2d");
      if (!v) return;
      let w = 0,
        R = !1;
      const __gh = __mlClipSnap.ghost ? __mlNoteClip.ghostNotes(d) : [],
        d_ = __gh.length ? { ...d, notes: [...d.notes, ...__gh] } : d;
      const k = d_.notes.some((L) => L.pendingPitchAnchor === !0),
        I = Array.from(
          new Set(d_.notes.map((L) => oR(d, L)).filter((L) => typeof L == "string" && L.length > 0))
        ),
        __drawPh = (step) => {
          const base = __baseRef.current;
          if (!base || base.width !== M.width || base.height !== M.height) return;
          (v.clearRect(0, 0, M.width, M.height), v.drawImage(base, 0, 0));
          const geo = base.__xenPlayheadGeo,
            sVal = step ?? 0;
          if (geo && Number.isFinite(sVal)) {
            const px = geo.gutterW + (sVal - geo.scrollStart) * geo.cellW;
            ((v.strokeStyle = "rgba(255,255,255,0.78)"),
              (v.lineWidth = 1),
              v.beginPath(),
              v.moveTo(px + 0.5, geo.top),
              v.lineTo(px + 0.5, geo.bottom),
              v.stroke());
          }
        },
        E = (L = performance.now()) => {
          const B = new Map(I.map((O) => [O, lUe(O)]).filter((O) => !!O[1]));
          let base = __baseRef.current;
          if (!base && typeof document < "u")
            ((base = document.createElement("canvas")), (__baseRef.current = base));
          if (base) {
            if (base.width !== M.width) base.width = M.width;
            if (base.height !== M.height) base.height = M.height;
            const bCtx = base.getContext("2d");
            if (bCtx) {
              oUe(bCtx, d_, {
                selectedTrackId: d.selectedTrackId,
                selectedNoteId: d.selectedNoteId,
                selectedNoteIds: p,
                draggedNoteIds: __mlDraggedNoteIds,
                hoverChannelIndex: f.stepIndex,
                hoverGridUnit: f.gridStep,
                playheadStep: null,
                drumPattern: g,
                exportBars: r,
                selectionBox: y,
                ghostNotes: x,
                materialGuideHighlightActive: A != null,
                animationTimeMs: L,
                sampleAmplitudePreviews: B
              });
              if (M.dataset) {
                if (base.dataset?.octaveMatchIds)
                  M.dataset.octaveMatchIds = base.dataset.octaveMatchIds;
                else delete M.dataset.octaveMatchIds;
                if (base.dataset?.draggedNoteIds)
                  M.dataset.draggedNoteIds = base.dataset.draggedNoteIds;
                else delete M.dataset.draggedNoteIds;
              }
              __drawPh(__phBus ? __phBus.step : b);
              return;
            }
          }
          oUe(v, d_, {
            selectedTrackId: d.selectedTrackId,
            selectedNoteId: d.selectedNoteId,
            selectedNoteIds: p,
            draggedNoteIds: __mlDraggedNoteIds,
            hoverChannelIndex: f.stepIndex,
            hoverGridUnit: f.gridStep,
            playheadStep: __phBus ? (__phBus.step ?? 0) : b,
            drumPattern: g,
            exportBars: r,
            selectionBox: y,
            ghostNotes: x,
            materialGuideHighlightActive: A != null,
            animationTimeMs: L,
            sampleAmplitudePreviews: B
          });
        },
        F = (L = performance.now()) => {
          R || (E(L), !R && k && (w = window.requestAnimationFrame(F)));
        };
      F();
      const __unsubPh = __phBus
        ? __phBus.subscribe((step) => {
            R || __drawPh(step);
          })
        : null;
      return (
        I.length &&
          Promise.all(I.map((L) => cUe(L))).then(() => {
            R || k || E();
          }),
        () => {
          ((R = !0), __unsubPh && __unsubPh(), w && window.cancelAnimationFrame(w));
        }
      );
    }, [n, x, c, __phBus, f, y, g, t, d, r, A, p, __mlDraggedNoteIds, __mlClipSnap]));
}
function dUe(e) {
  const [t, n] = P.useState(() => e.selectionStartSec),
    [r, a] = P.useState(() => e.selectionDurationSec),
    [o, i] = P.useState(() => e.selectionDirty),
    [s, l] = P.useState(() => e.detailSelectionStartSec),
    [c, d] = P.useState(() => e.detailSelectionDurationSec),
    [p, f] = P.useState(() => e.detailSelectionDirty),
    [b, g] = P.useState(() => e.detailViewportStartSec),
    [y, x] = P.useState(() => e.detailViewportDurationSec),
    [A, M] = P.useState(() => e.detailZoom),
    [v, w] = P.useState(() => e.detailOffset);
  return {
    selectionStartSec: t,
    setSelectionStartSec: n,
    selectionDurationSec: r,
    setSelectionDurationSec: a,
    selectionDirty: o,
    setSelectionDirty: i,
    detailSelectionStartSec: s,
    setDetailSelectionStartSec: l,
    detailSelectionDurationSec: c,
    setDetailSelectionDurationSec: d,
    detailSelectionDirty: p,
    setDetailSelectionDirty: f,
    detailViewportStartSec: b,
    setDetailViewportStartSec: g,
    detailViewportDurationSec: y,
    setDetailViewportDurationSec: x,
    detailZoom: A,
    setDetailZoom: M,
    detailOffset: v,
    setDetailOffset: w
  };
}
function mUe(e) {
  const [t, n] = P.useState(() => e.rawSourceAsset),
    [r, a] = P.useState(() => e.sourceAsset),
    [o, i] = P.useState(() => e.bundle),
    [s, l] = P.useState(() => e.spectralData),
    [c, d] = P.useState(() => e.sourceView),
    [p, f] = P.useState(() => e.secondaryView),
    [b, g] = P.useState(() => e.viewBlend),
    [y, x] = P.useState(() => e.sourcePreviewMode),
    __phPosRef = P.useRef(0),
    A = __phPosRef.current,
    M = P.useCallback((z) => {
      __phPosRef.current = typeof z === "function" ? z(__phPosRef.current) : z;
    }, []),
    [v, w] = P.useState(!1),
    [R, k] = P.useState(!1),
    [I, E] = P.useState(0),
    [F] = P.useState(() => e.auditionView),
    [L] = P.useState(() => e.auditionBlendAmount),
    [B] = P.useState(() => e.selectedProjectId);
  return {
    rawSourceAsset: t,
    setRawSourceAsset: n,
    sourceAsset: r,
    setSourceAsset: a,
    bundle: o,
    setBundle: i,
    spectralData: s,
    setSpectralData: l,
    sourceView: c,
    setSourceView: d,
    secondaryView: p,
    setSecondaryView: f,
    viewBlend: b,
    setViewBlend: g,
    sourcePreviewMode: y,
    setSourcePreviewMode: x,
    playheadPosition: A,
    setPlayheadPosition: M,
    isPlaying: v,
    setIsPlaying: w,
    busy: R,
    setBusy: k,
    revision: I,
    setRevision: E,
    auditionView: F,
    auditionBlendAmount: L,
    selectedProjectId: B
  };
}
function pUe(e) {
  const [t, n] = P.useState(() => e.stampPresetId),
    [r, a] = P.useState(() => e.stampData),
    [o, i] = P.useState(() => e.stampScaleX),
    [s, l] = P.useState(() => e.stampScaleY),
    [c, d] = P.useState(() => e.stampRotation),
    [p, f] = P.useState(() => e.stampFlipX),
    [b, g] = P.useState(() => e.stampFlipY),
    [y, x] = P.useState(() => e.stampPhase),
    [A, M] = P.useState(null);
  return {
    stampPresetId: t,
    setStampPresetId: n,
    stampData: r,
    setStampData: a,
    stampScaleX: o,
    setStampScaleX: i,
    stampScaleY: s,
    setStampScaleY: l,
    stampRotation: c,
    setStampRotation: d,
    stampFlipX: p,
    setStampFlipX: f,
    stampFlipY: b,
    setStampFlipY: g,
    stampPhase: y,
    setStampPhase: x,
    stampSelStart: A,
    setStampSelStart: M
  };
}
function hUe(e) {
  const { forgeRootRef: t, forgeHotkeyScopeActiveRef: n, snapshot: r } = e,
    {
      materialExport: a,
      rawSourceAsset: o,
      sourceAsset: i,
      bundle: s,
      spectralData: l,
      sourceView: c,
      secondaryView: d,
      viewBlend: p,
      activeTool: f,
      toolSettings: b,
      synthMode: g,
      waveformMix: y,
      status: x,
      stampPresetId: A,
      stampData: M,
      stampScaleX: v,
      stampScaleY: w,
      stampRotation: R,
      stampFlipX: k,
      stampFlipY: I,
      selectionStartSec: E,
      selectionDurationSec: F,
      selectionDirty: L,
      detailSelectionStartSec: B,
      detailSelectionDurationSec: O,
      detailSelectionDirty: T,
      detailViewportStartSec: _,
      detailViewportDurationSec: G,
      detailZoom: j,
      detailOffset: N,
      auditionView: W,
      auditionBlendAmount: V,
      selectedProjectId: U,
      sourcePreviewMode: H,
      activeWorkspace: q,
      logicView: K,
      grooveMachine: Y,
      drumComputer: J,
      safeDrumViewport: Z,
      loopComposer: te,
      loopPatternVariants: __melodicVariants,
      loopPatternLinks: __melodicLinks,
      selectedMelodicProjectId: __melodicProjectId,
      selectedLoopNoteIds: X,
      autoZoomOnDenseOverlap: Q,
      lockTrackEditing: ne,
      chordVoicing: ee,
      chordStrumSteps: ie,
      chordVelocitySlope: de
    } = r;
  (P.useEffect(() => {
    OLe({
      materialExport: { ...a, guideMarkers: [...a.guideMarkers] },
      rawSourceAsset: o,
      sourceAsset: i,
      bundle: s,
      spectralSnapshot: l.cloneData(),
      sourceView: c,
      secondaryView: d,
      viewBlend: p,
      activeTool: f,
      toolSettings: { ...b },
      synthMode: g,
      waveformMix: { ...y },
      status: x,
      stampPresetId: A,
      stampData: yR(M),
      stampScaleX: v,
      stampScaleY: w,
      stampRotation: R,
      stampFlipX: k,
      stampFlipY: I,
      selectionStartSec: E,
      selectionDurationSec: F,
      selectionDirty: L,
      detailSelectionStartSec: B,
      detailSelectionDurationSec: O,
      detailSelectionDirty: T,
      detailViewportStartSec: _,
      detailViewportDurationSec: G,
      detailZoom: j,
      detailOffset: N,
      auditionView: W,
      auditionBlendAmount: V,
      selectedProjectId: U,
      sourcePreviewMode: H,
      activeWorkspace: q,
      logicView: K,
      grooveMachine: v7(Y),
      drumComputer: im(J),
      drumViewport: { ...Z },
      loopComposer: $n(te),
      loopPatternVariants: Bi(__melodicVariants),
      loopPatternLinks: Di(__melodicLinks),
      selectedMelodicProjectId: __melodicProjectId,
      selectedLoopNoteIds: [...X],
      autoZoomOnDenseOverlap: Q,
      lockTrackEditing: ne,
      chordVoicing: ee,
      chordStrumSteps: ie,
      chordVelocitySlope: de
    });
  }, [
    a,
    o,
    i,
    s,
    l,
    c,
    d,
    p,
    f,
    b,
    g,
    y,
    x,
    A,
    M,
    v,
    w,
    R,
    k,
    I,
    E,
    F,
    L,
    B,
    O,
    T,
    _,
    G,
    j,
    N,
    W,
    V,
    U,
    H,
    q,
    K,
    Y,
    J,
    Z,
    te,
    __melodicVariants,
    __melodicLinks,
    __melodicProjectId,
    X,
    Q,
    ne,
    ee,
    ie,
    de
  ]),
    P.useEffect(() => {
      const oe = (re) => {
          const le = t.current,
            Ae = re;
          n.current = !!le && !!Ae && le.contains(Ae);
        },
        ue = (re) => oe(re.target),
        fe = (re) => oe(re.target),
        he = () => {
          const re = t.current,
            le = document.activeElement;
          n.current = !!re && !!le && re.contains(le);
        };
      return (
        window.addEventListener("pointerdown", ue, !0),
        window.addEventListener("focusin", fe, !0),
        window.addEventListener("focusout", he, !0),
        () => {
          ((n.current = !1),
            window.removeEventListener("pointerdown", ue, !0),
            window.removeEventListener("focusin", fe, !0),
            window.removeEventListener("focusout", he, !0));
        }
      );
    }, [t, n]));
}
function AA(e, t, n) {
  const r = [...e, t];
  return (r.length > n && r.shift(), r);
}
function fUe(e) {
  const t = $n(e.snapshot.composer),
    n = Bi(e.snapshot.patternVariants),
    r = Di(e.snapshot.patternLinks);
  (e.setters.setLoopComposer(t),
    hu({
      stores: { variants: n, links: r },
      patternVariantsRef: e.patternVariantsRef,
      patternLinksRef: e.patternLinksRef,
      setLoopPatternVariants: e.setters.setLoopPatternVariants,
      setLoopPatternLinks: e.setters.setLoopPatternLinks
    }),
    e.setters.setSelectedMelodicProjectId(e.snapshot.selectedMelodicProjectId),
    e.setters.setSelectedLoopNoteIds(t.selectedNoteId ? [t.selectedNoteId] : []),
    e.setters.setComposerSelectionBox(null),
    e.setters.setShowChordGhost(!1),
    e.setters.setDenseOverlapWarning(null),
    e.setters.setStatus(e.statusMessage));
}
function Tz(e) {
  return e.activeWorkspace === "microtonal-logic" && e.logicView === "melodic"
    ? "loop-composer"
    : "spectral";
}
function gUe(e) {
  const t = () => {
      const d = Ek(e.spectralData, e.warpTimeColumnsRef.current, e.warpPitchColumnsRef.current);
      ((e.undoStackRef.current = AA(e.undoStackRef.current, d, e.maxHistory)),
        (e.redoStackRef.current = []),
        e.setHistoryVersion((p) => p + 1));
    },
    n = (d) => {
      ((e.loopComposerUndoStackRef.current = AA(
        e.loopComposerUndoStackRef.current,
        w$(d),
        e.maxHistory
      )),
        (e.loopComposerRedoStackRef.current = []),
        e.setHistoryVersion((p) => p + 1));
    },
    r = (d, p) => {
      fUe({
        snapshot: d,
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef,
        setters: {
          setLoopComposer: e.setLoopComposer,
          setLoopPatternVariants: e.setLoopPatternVariants,
          setLoopPatternLinks: e.setLoopPatternLinks,
          setSelectedMelodicProjectId: e.setSelectedMelodicProjectId,
          setSelectedLoopNoteIds: e.setSelectedLoopNoteIds,
          setComposerSelectionBox: e.setComposerSelectionBox,
          setShowChordGhost: e.setShowChordGhost,
          setDenseOverlapWarning: e.setDenseOverlapWarning,
          setStatus: e.setStatus
        },
        statusMessage: p
      });
    },
    a = () => {
      const d = e.undoStackRef.current.pop();
      d &&
        ((e.redoStackRef.current = [
          ...e.redoStackRef.current,
          Ek(e.spectralData, e.warpTimeColumnsRef.current, e.warpPitchColumnsRef.current)
        ]),
        MO(e.spectralData, d, (p, f) => e.applyWarpSnapshot({ time: p, pitch: f })),
        e.invalidateAudioBuffer(),
        e.setRevision((p) => p + 1),
        e.setHistoryVersion((p) => p + 1),
        e.setStatus("Undo applied."));
    },
    o = () => {
      const d = e.loopComposerUndoStackRef.current.pop();
      d &&
        ((e.loopComposerRedoStackRef.current = AA(
          e.loopComposerRedoStackRef.current,
          mS({
            composer: e.loopComposer,
            patternVariants: e.loopPatternVariantsRef.current,
            patternLinks: e.loopPatternLinksRef.current,
            selectedMelodicProjectId: e.selectedMelodicProjectId
          }),
          e.maxHistory
        )),
        r(d, "Melodic Loop: Undo applied."),
        e.setHistoryVersion((p) => p + 1));
    },
    i = () => {
      const d = e.redoStackRef.current.pop();
      d &&
        ((e.undoStackRef.current = [
          ...e.undoStackRef.current,
          Ek(e.spectralData, e.warpTimeColumnsRef.current, e.warpPitchColumnsRef.current)
        ]),
        MO(e.spectralData, d, (p, f) => e.applyWarpSnapshot({ time: p, pitch: f })),
        e.invalidateAudioBuffer(),
        e.setRevision((p) => p + 1),
        e.setHistoryVersion((p) => p + 1),
        e.setStatus("Redo applied."));
    },
    s = () => {
      const d = e.loopComposerRedoStackRef.current.pop();
      d &&
        ((e.loopComposerUndoStackRef.current = AA(
          e.loopComposerUndoStackRef.current,
          mS({
            composer: e.loopComposer,
            patternVariants: e.loopPatternVariantsRef.current,
            patternLinks: e.loopPatternLinksRef.current,
            selectedMelodicProjectId: e.selectedMelodicProjectId
          }),
          e.maxHistory
        )),
        r(d, "Melodic Loop: Redo applied."),
        e.setHistoryVersion((p) => p + 1));
    };
  return {
    pushUndo: t,
    pushLoopComposerUndo: n,
    performUndo: a,
    performRedo: i,
    performLoopComposerUndo: o,
    performLoopComposerRedo: s,
    performActiveUndo: () => {
      if (Tz({ activeWorkspace: e.activeWorkspace, logicView: e.logicView }) === "loop-composer") {
        o();
        return;
      }
      a();
    },
    performActiveRedo: () => {
      if (Tz({ activeWorkspace: e.activeWorkspace, logicView: e.logicView }) === "loop-composer") {
        s();
        return;
      }
      i();
    }
  };
}
function bUe(e) {
  const t = P.useRef([]),
    n = P.useRef([]),
    r = P.useRef([]),
    a = P.useRef([]),
    [, o] = P.useState(0);
  return {
    ...gUe({
      spectralData: e.spectralData,
      warpTimeColumnsRef: e.warpTimeColumnsRef,
      warpPitchColumnsRef: e.warpPitchColumnsRef,
      applyWarpSnapshot: e.applyWarpSnapshot,
      undoStackRef: t,
      redoStackRef: n,
      loopComposerUndoStackRef: r,
      loopComposerRedoStackRef: a,
      loopComposer: e.loopComposer,
      selectedMelodicProjectId: e.selectedMelodicProjectId,
      activeWorkspace: e.activeWorkspace,
      logicView: e.logicView,
      loopPatternVariantsRef: e.loopPatternVariantsRef,
      loopPatternLinksRef: e.loopPatternLinksRef,
      setLoopComposer: e.setLoopComposer,
      setLoopPatternVariants: e.setLoopPatternVariants,
      setLoopPatternLinks: e.setLoopPatternLinks,
      setSelectedMelodicProjectId: e.setSelectedMelodicProjectId,
      setSelectedLoopNoteIds: e.setSelectedLoopNoteIds,
      setComposerSelectionBox: e.setComposerSelectionBox,
      setShowChordGhost: e.setShowChordGhost,
      setDenseOverlapWarning: e.setDenseOverlapWarning,
      setHistoryVersion: o,
      setRevision: e.setRevision,
      setStatus: e.setStatus,
      invalidateAudioBuffer: e.invalidateAudioBuffer,
      maxHistory: E7
    }),
    canUndo: e.logicView === "melodic" ? r.current.length > 0 : t.current.length > 0,
    canRedo: e.logicView === "melodic" ? a.current.length > 0 : n.current.length > 0
  };
}
function yUe(e) {
  const t = e;
  return (
    !!t &&
    (t instanceof HTMLInputElement ||
      t instanceof HTMLTextAreaElement ||
      t instanceof HTMLSelectElement ||
      t.isContentEditable)
  );
}
function SUe({
  forgeHotkeyScopeActiveRef: e,
  performActiveUndo: t,
  performActiveRedo: n,
  handleStampTransformKey: r
}) {
  P.useEffect(() => {
    const a = (o) => {
      if (!e.current || yUe(o.target)) return;
      const i = o.key.toLowerCase();
      if (o.ctrlKey || o.metaKey) {
        if (i === "z" && !o.shiftKey) {
          (o.preventDefault(), t());
          return;
        }
        if (i === "y" || (i === "z" && o.shiftKey)) {
          (o.preventDefault(), n());
          return;
        }
      }
      r(o, "fallback");
    };
    return (window.addEventListener("keydown", a), () => window.removeEventListener("keydown", a));
  }, [e, t, n, r]);
}
