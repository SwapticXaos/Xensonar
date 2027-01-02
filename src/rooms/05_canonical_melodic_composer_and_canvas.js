/**
 * Canonical Room — Melodic Loop Composer UI, Toolbars & Piano-Roll Renderer
 *
 * Part of the js-018-xen-room-canonical IIFE. Owns:
 *   - Primary Melodic Loop Composer view (yQe)
 *   - Logic-view & transport header bars (SQe, AQe) and Bass bridge (HQe)
 *   - Microtonal Piano-Roll canvas renderer (tUe, oUe) and undo/hotkey helpers (gUe..SUe)
 */
function yQe(/** @type {Xen.Props<'loopComposer' | 'onMutateLoopComposer'>} */ {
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
    const /** @type {HTMLElement} */ t = p.current;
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
        g((/** @type {Xen.LoopComposer} */ Bt) => {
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
      (/** @type {Xen.DragInput} */ je) => {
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
      (/** @type {Xen.DragInput} */ je, /** @type {string} */ Jt) => {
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
      (/** @type {Xen.DragInput} */ je, /** @type {string} */ Jt) => {
        if (Tp(Jt)) return !1;
        const Bt = ka(je);
        return Bt
          ? (je.preventDefault(), je.stopPropagation(), y(Jt, `sample:${Bt}`), le(Jt), er(null), !0)
          : !1;
      },
      [le, y, ka]
    );
  const __mlSelectPitchOnMouseDown = P.useCallback(
    (/** @type {Xen.ClientPoint} */ evt) => {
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
  const __mlSoundMenuLayout = (/** @type {HTMLElement} */ card) => {
    const rect = card.getBoundingClientRect(),
      below = Math.max(0, window.innerHeight - rect.bottom - 8),
      above = Math.max(0, rect.top - 8),
      up = below < Math.min(230, __mlSoundMenuSize) && above > below;
    return { up, maxHeight: Math.max(64, Math.min(__mlSoundMenuSize, (up ? above : below) - 10)) };
  };
  P.useEffect(() => {
    if (!__mlOpenSoundMenu) return;
    const dismiss = (/** @type {PointerEvent} */ event) => {
        if (!__mlActiveSoundCardRef.current?.contains(event.target)) __mlSetOpenSoundMenu(null);
      },
      key = (/** @type {KeyboardEvent} */ event) => {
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
        (/** @type {Xen.LoopComposer} */ qt) => {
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
          (/** @type {Xen.LoopComposer} */ Sn) => {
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
                      e.tracks.map((/** @type {Xen.ComposerTrack} */ je, Jt) => {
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
                      return Math.max(0, Math.min(100, Math.round((100 * (50 - /** @type {number} */ (first[0]))) / 49)));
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
                            onDragStart: (/** @type {Xen.FieldInput} */ je) => je.preventDefault(),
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
function AQe(/** @type {Xen.Props<'loopComposer' | 'onMutateLoopComposer'>} */ {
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
