async function __xenApplyWheelMelodicHandoff(intent, /** @type {Xen.Props<'materialExport' | 'setStatus'>} */ api) {
  if (!intent || !["edit", "spectral"].includes(intent.route) || !intent.candidate?.composer)
    return false;
  const candidate = intent.candidate;
  const composer = $n(candidate.composer);
  if (globalThis.__XenMelodicContracts && globalThis.__XenTs_units) {
    globalThis.__XenTs_units.recordBoundaryShadow(
      'melodic.wheel.handoff',
      globalThis.__XenMelodicContracts.validateForgeTransferRequest({ route: intent.route, composer })
    );
  }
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
function __xenWheelFocusDestination(route) {
  const selector =
    route === "edit" ? '[data-hotkey-scope="forge"]' : "#spectralforge-station-draw";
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
  hideTopLogicSwitch: a = false
}) {
  const [__mlDraggedNoteIds, __mlSetDraggedNoteIds] = P.useState(null),
    __mlStartPreviewRef = P.useRef(null);
  const [__mlDrumRevision, __mlSetDrumRevision] = P.useState(0),
    __mlLastSharedPattern = P.useRef(/** @type {string | null} */ (null));
  const [__mlNodalLibraryRevision, __mlSetNodalLibraryRevision] = P.useState(0);
  P.useEffect(() => {
    const listener = () => __mlSetNodalLibraryRevision((v2) => v2 + 1);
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
    As = P.useRef(/** @type {HTMLElement | null} */ (null)),
    ho = P.useRef(false),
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
    pl = P.useRef(false),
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
      () => [
        ...eo,
        ...Dn.map((tn) => ({ id: tn.id, name: tn.name, builtIn: false, project: tn }))
      ],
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
  const { handleStampTransformKey: Mc } = XUe({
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
            const c2 = snapshot.exported;
            st((old) =>
              im({ ...c2, useCustom: true, presetSource: c2.presetSource || snapshot.pattern })
            );
          } else
            st((old) => WR(snapshot.pattern, old.bars, old.segmentsPerBar, old.segmentMarkers));
        }
        __mlSetDrumRevision((k2) => k2 + 1);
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
      trackIds: Ke.tracks.filter((t2) => t2.enabled).map((t2) => t2.id),
      loop: true,
      ...spec
    }).catch((err) => console.error("[ml drum live swap]", err));
  }, [__mlDrumRevision, Ke, i.bpm]);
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
    const timer = window.setTimeout(() => {
      const spec = __mlCanonicalDrumSpec(__mlSharedDrumMachine.snapshot, Xe, Ze);
      void __mlRefreshLiveDrumStem({
        composer: Ke,
        bpm: i.bpm,
        bars: Ke.bars,
        trackIds: Ke.tracks.filter((t2) => t2.enabled).map((t2) => t2.id),
        loop: true,
        ...spec
      }).catch((err) => console.error("[ml drum live step edit]", err));
    }, 90);
    return () => window.clearTimeout(timer);
  }, [__mlLiveDrumEditRevision]);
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
      const draft = intent.draft;
      const seed = cR(draft.bars);
      const /** @type {(import('../ts/runtime/melodicLoopDomain').PitchLineLike & { id: string })[]} */ pitchLines = [...sR(draft.tuning, draft.baseHz)];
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
        tracks: /** @type {any[]} */ (draft.tracks),
        activeTrackIds: draft.activeTrackIds.length
          ? draft.activeTrackIds
          : draft.tracks.filter((t2) => t2.enabled !== false).map((t2) => t2.id),
        notes: /** @type {any[]} */ (draft.notes),
        selectedTrackId: draft.selectedTrackId,
        selectedNoteId: draft.selectedNoteId
      });
      if (
        base.notes.length !== draft.notes.length ||
        base.notes.some(
          (note, i2) =>
            Math.abs(note.startBeat - draft.notes[i2].startBeat) > 1e-6 ||
            Math.abs(note.endBeat - note.startBeat - draft.notes[i2].durationBeats) > 1e-6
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
function __f334CreateTransfer(/** @type {Xen.LoopComposer} */ composer, /** @type {Xen.MaterialExport} */ material) {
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
async function __mlSendRawToAudioImport(/** @type {Xen.Props<"loopComposer" | "materialExport">} */ request) {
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
async function __mlSendRenderedAudioToSpectral(/** @type {Xen.Props<"loopComposer" | "materialExport">} */ request) {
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
return Object.freeze({ eKe: eKe });
})();
