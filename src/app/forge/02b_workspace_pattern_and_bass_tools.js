/**
 * Forge/Melodic workspace pattern builders, bass utilities, and atomic project/stamp persistence.
 * Sequential slice of js-010-main-bundle split from 02_boot_and_workspace_tools.js.
 */
function $n(e) {
  const t = Number.isFinite(e.baseHz) ? e.baseHz : 220,
    n = e.beatsPerBar ?? 4,
    r = e.pitchLines?.length ? e.pitchLines.map((s) => ({ ...s })) : sR(e.tuning ?? "ji", t),
    a = e.pitchSteps?.length ? e.pitchSteps.map((s) => ({ ...s })) : WS(r, t),
    o = qS(e),
    i = { pitchSteps: a, pitchLines: r, stepsPerBar: e.stepsPerBar, beatsPerBar: n, bars: e.bars };
  return {
    pitchSteps: a,
    pitchLines: r,
    timeGuideMarkers: e.timeGuideMarkers?.length
      ? e.timeGuideMarkers.map((s) => ({ ...s }))
      : ll(e.bars, n, o),
    tracks: e.tracks.map((s, l) => uR(s, l)),
    notes: e.notes.map((s) => QS(i, { ...s })),
    selectedTrackId: e.selectedTrackId,
    selectedNoteId: e.selectedNoteId,
    compositionPresetId: e.compositionPresetId ?? "jazz",
    tuning: e.tuning ?? "12edo",
    repetitionModel: e.repetitionModel ?? am(e.tuning ?? "12edo"),
    baseHz: t,
    beatsPerBar: n,
    stepsPerBar: e.stepsPerBar,
    segmentCount: o,
    bars: e.bars,
    zoom: e.zoom,
    scrollX: e.scrollX,
    zoomY: e.zoomY ?? 1,
    scrollY: e.scrollY ?? 0,
    activeTrackIds: [...e.activeTrackIds],
    samplePlaybackSettings: __mlNormalizeSamplePlaybackSettings(e.samplePlaybackSettings),
    ...nodalComposerSourceFields(e)
  };
}
function Bo(e, t) {
  return e.tracks.find((n) => n.id === t) ?? e.tracks[0];
}
function XL(e, t, n, r, a) {
  return e.notes
    .filter((o) => wa(e, o) === t && n >= cn(e, o) && n < cn(e, o) + yr(e, o))
    .sort((o, i) => {
      if (a) {
        const s = o.id === a ? 1 : 0,
          l = i.id === a ? 1 : 0;
        if (s !== l) return l - s;
      }
      if (r) {
        const s = o.trackId === r ? 1 : 0,
          l = i.trackId === r ? 1 : 0;
        if (s !== l) return l - s;
      }
      return yr(e, o) !== yr(e, i) ? yr(e, o) - yr(e, i) : cn(e, o) - cn(e, i);
    });
}
function uE(e, t, n) {
  return XL(e, t, n).length;
}
function dE(e) {
  return {
    startUnit: Math.min(e.anchorUnit, e.headUnit),
    endUnit: Math.max(e.anchorUnit, e.headUnit),
    startChannelIndex: Math.min(e.anchorChannelIndex, e.headChannelIndex),
    endChannelIndex: Math.max(e.anchorChannelIndex, e.headChannelIndex)
  };
}
function T7(e, t, n) {
  const r = wa(e, t);
  if (r < n.startChannelIndex || r > n.endChannelIndex) return !1;
  const a = cn(e, t);
  return a + yr(e, t) >= n.startUnit && a <= n.endUnit;
}
function L7(e, t, n = e.bars) {
  const r = x7(t),
    a = $n({ ...e, bars: Da(n) });
  return (
    (a.compositionPresetId = t),
    (a.tuning = r.tuning),
    (a.repetitionModel = r.repetitionModel ?? am(r.tuning)),
    (a.baseHz = r.baseHz),
    (a.bars = Da(n)),
    (a.pitchLines = th(a).nextPitchLines),
    (a.pitchSteps = th(a).nextPitchSteps),
    (a.timeGuideMarkers = ll(a.bars, a.beatsPerBar, qS(a))),
    (a.tracks = a.tracks.map((o, i) => ({
      ...o,
      label: Lp(o.id, i),
      instrumentPreset: r.instrumentPresets[o.id] ?? o.instrumentPreset,
      volume: r.trackVolumes?.[o.id] ?? o.volume,
      pan: r.trackPans?.[o.id] ?? o.pan,
      patternPresetId: r.defaultTrackPatterns[o.id] ?? o.patternPresetId ?? "patternA",
      enabled: !0
    }))),
    (a.activeTrackIds = a.tracks.map((o) => o.id)),
    (a.notes = []),
    a.tracks.forEach((o) => {
      a.notes.push(...lR(o.id, o.patternPresetId ?? "patternA", a));
    }),
    (a.notes = a.notes.map((o) => pr(a, o)).sort((o, i) => cn(a, o) - cn(a, i))),
    (a.selectedTrackId = a.tracks[0]?.id ?? "bass"),
    (a.selectedNoteId = a.notes[0]?.id ?? null),
    $n(a)
  );
}
function YL(e, t, n) {
  e.compositionPresetId || (e.compositionPresetId = "jazz");
  const r = e.tracks.find((a) => a.id === t);
  (r && ((r.patternPresetId = n), (r.enabled = !0)),
    (e.notes = e.notes.filter((a) => a.trackId !== t)),
    e.notes.push(...lR(t, n, e)),
    (e.notes = e.notes.map((a) => pr(e, a)).sort((a, o) => cn(e, a) - cn(e, o))),
    e.activeTrackIds.includes(t) || e.activeTrackIds.push(t),
    (e.selectedTrackId = t),
    (e.selectedNoteId = e.notes.find((a) => a.trackId === t)?.id ?? null));
}
function VEe(e) {
  const t = $n(e);
  return (
    (t.notes = t.notes.filter((n) => !t.tracks.some((r) => r.id === n.trackId))),
    t.tracks.forEach((n) => {
      YL(t, n.id, n.patternPresetId ?? US(n.id));
    }),
    (t.activeTrackIds = t.tracks.map((n) => n.id)),
    (t.selectedTrackId = t.tracks[0]?.id ?? "bass"),
    (t.selectedNoteId =
      t.notes.find((n) => n.trackId === t.selectedTrackId)?.id ?? t.notes[0]?.id ?? null),
    $n(t)
  );
}
function WEe(e, t) {
  const n = $n(t);
  return (
    (n.notes = [...UL(e, n), ...R7(e, n)]),
    (n.selectedTrackId = "bass"),
    (n.selectedNoteId = n.notes[0]?.id ?? null),
    (n.activeTrackIds = ["bass", "companion"]),
    n
  );
}
function B7(e = il.barsInterpretation, t = il.bassPattern, n = "jazz") {
  const r = $n(cR(e));
  return L7(r, n, e);
}
const qEe = Object.freeze(
    Object.defineProperty(
      {
        __proto__: null,
        DEFAULT_GROOVE_MACHINE: il,
        DEFAULT_LOOP_TRACKS: Vp,
        DEFAULT_TOOL_SETTINGS: Cp,
        DRUM_LANE_COLORS: RM,
        DRUM_LANE_LABELS: wM,
        LOOP_COMPOSER_GUTTER_W: KL,
        LOOP_COMPOSER_HEADER_H: $L,
        LOOP_COMPOSER_MAX_VISIBLE_LINES: HL,
        LOOP_COMPOSITION_PRESETS: cE,
        MAX_HISTORY: E7,
        TUNING_DEFAULT_REPETITION: HEe,
        applyLoopCompositionPreset: L7,
        applyLoopTrackPatternPreset: YL,
        buildBassPatternNotes: UL,
        buildChordGhostNotes: M7,
        buildChordNotesFromStep: w7,
        buildCompanionPatternNotes: R7,
        buildLoopComposerDemoState: B7,
        buildLoopComposerFromMicrotoSeed: F7,
        buildLoopComposerFromPresets: WEe,
        buildLoopLineLayout: VL,
        buildTrackPatternNotes: lR,
        canonicalLoopNoteOctaveOffset: om,
        centeredRegisterOffsets: m7,
        chordIntervalsForVoicing: QL,
        clamp01: qL,
        clampComposerLength: nl,
        cloneDrumComputerState: im,
        cloneGrooveMachineConfig: v7,
        cloneLoopComposerState: $n,
        composerChannelCount: Ra,
        composerRepetitionRatio: DEe,
        composerTrackById: Bo,
        countActiveDrumSteps: GL,
        createDefaultLoopTimeGuides: ll,
        createEmptyDrumComputer: zL,
        createEmptyLoopComposer: cR,
        createLoopPitchLinesFromTuning: sR,
        cycleDrumCellValue: A7,
        defaultLoopTrackLabel: Lp,
        defaultLoopTrackPatternPreset: US,
        derivePitchStepsFromLines: WS,
        drumPatternMatrixToState: iR,
        durationUnitsForMicrotoMovement: I7,
        effectiveLoopLineHz: Su,
        getDefaultRepetitionModelForTuning: am,
        getLoopCompositionPresetMeta: x7,
        getLoopNoteLineRect: WL,
        getLoopNoteScreenRect: og,
        getLoopTimeGuides: ni,
        hydrateLoopNoteEvent: QS,
        hydrateLoopTrack: uR,
        inferLoopSegmentCount: qS,
        isLoopActiveFragmentCutMarker: S7,
        isLoopEditableFragmentCutMarker: eh,
        isLoopInternalBarTimeGuideMarker: y7,
        lineIndexFromMicrotoSemi: ox,
        loopLineBaseLabel: b7,
        loopLineDisplayLabel: CM,
        loopUnitToLabel: aS,
        loopUnitsPerBeat: Li,
        makeLoopNote: Fi,
        mapMicrotoTuningToCanonical: C7,
        normalizeLoopSelectionBox: dE,
        noteChannelIndex: wa,
        noteDurationUnits: yr,
        noteFadeInUnits: rR,
        noteFadeOutUnits: aR,
        noteIntersectsLoopSelection: T7,
        noteStartUnit: cn,
        notesAtGridCell: XL,
        overlapCountAtCell: uE,
        parseLoopLineIndex: OL,
        parseLoopPitchIndex: NL,
        rebuildLoopComposerPitchField: th,
        remapLoopNotesToPitchLines: g7,
        resetLoopComposerTracksToInstrumentPresets: VEe,
        resizeDrumComputerState: wg,
        resolveLoopNoteInstrumentPreset: _L,
        resolveLoopNoteSampleId: oR,
        sanitizeGrooveMachineConfig: jL,
        sortLoopPitchLinesDescending: p7,
        syncLoopNoteToState: pr,
        totalComposerSteps: Xa,
        totalLoopUnits: Mu,
        trackIdForMicrotoMovementKind: k7,
        velocityForMicrotoMovement: P7
      },
      Symbol.toStringTag,
      { value: "Module" }
    )
  ),
  D7 = "xensonar-melodic-loop-projects-v1",
  JL = "builtin-random-demo-preset",
  N7 = "Random Demo Preset",
  ZL = ["patternA", "patternB", "patternC"];
function Wd(e) {
  return e.map((t) => ({ ...t }));
}
function Bi(e) {
  return Object.fromEntries(
    Object.entries(e).map(([t, n]) => [t, Object.fromEntries(ZL.map((r) => [r, Wd(n[r] ?? [])]))])
  );
}
function Di(e) {
  return Object.fromEntries(
    Object.entries(e).map(([t, n]) => [
      t,
      {
        patternA: n.patternA ?? "patternA",
        patternB: n.patternB ?? "patternA",
        patternC: n.patternC ?? "patternA"
      }
    ])
  );
}
function dR(e, t) {
  return [...t].sort((n, r) => cn(e, n) - cn(e, r));
}
function eB() {
  return { patternA: "patternA", patternB: "patternB", patternC: "patternC" };
}
function mR() {
  return { patternA: "patternA", patternB: "patternA", patternC: "patternA" };
}
function tB(e) {
  return Object.fromEntries(e.map((t) => [t, eB()]));
}
function nB(e) {
  return Object.fromEntries(e.map((t) => [t, mR()]));
}
function rB(e) {
  return Object.fromEntries(
    e.tracks.map((t) => [t.id, Object.fromEntries(ZL.map((n) => [n, dR(e, lR(t.id, n, e))]))])
  );
}
function aB(e) {
  return Object.fromEntries(
    e.tracks.map((t) => {
      const n = dR(
        e,
        e.notes.filter((r) => r.trackId === t.id)
      );
      return [t.id, { patternA: Wd(n), patternB: Wd(n), patternC: Wd(n) }];
    })
  );
}
function O7(e, t, n) {
  return e[t]?.[n] ?? n;
}
function KS(e, t, n, r) {
  const a = O7(t, n, r);
  return Wd(e[n]?.[a] ?? e[n]?.[r] ?? []);
}
function _7(e, t, n) {
  const r = $n(e),
    a = r.tracks.flatMap((o) => KS(t, n, o.id, o.patternPresetId ?? "patternA"));
  return (
    (r.notes = dR(r, a)),
    (r.selectedNoteId =
      r.notes.find((o) => o.trackId === r.selectedTrackId)?.id ?? r.notes[0]?.id ?? null),
    (r.activeTrackIds = r.tracks.filter((o) => o.enabled).map((o) => o.id)),
    r
  );
}
function hO(e, t) {
  return JSON.stringify(dR(e, t));
}
function kM(e) {
  const { previousComposer: t, nextComposer: n, variants: r, links: a } = e,
    o = Bi(r),
    i = Di(a);
  return (
    n.tracks.forEach((s) => {
      const l = s.id,
        c = s.patternPresetId ?? "patternA",
        d = t.notes.filter((g) => g.trackId === l),
        p = n.notes.filter((g) => g.trackId === l),
        f = hO(t, d) !== hO(n, p);
      if (
        ((o[l] = o[l] ?? { patternA: [], patternB: [], patternC: [] }),
        (i[l] = i[l] ?? mR()),
        f && c !== "patternA" && i[l][c] !== c)
      ) {
        const g = Wd(o[l].patternA ?? []);
        (["patternB", "patternC"].forEach((y) => {
          y !== c && i[l][y] === "patternA" && ((i[l][y] = y), (o[l][y] = Wd(g)));
        }),
          (i[l][c] = c));
      }
      ZL.forEach((g) => {
        (i[l]?.[g] ?? g) === c && (o[l][g] = Wd(p));
      });
    }),
    { variants: o, links: i }
  );
}
function oB(e) {
  return B7(e, void 0, "oriental");
}
function z7(e) {
  const t = oB(e),
    n = {
      id: JL,
      name: N7,
      composer: t,
      patternVariants: rB(t),
      patternLinks: tB(t.tracks.map((r) => r.id))
    };
  return [
    { id: n.id, name: n.name, builtIn: !0, project: n },
    ...__xenBuildBuiltinCompositionChoices()
  ];
}
function iB(e) {
  const t = $n(e);
  return (
    (t.notes = []),
    (t.selectedNoteId = null),
    (t.compositionPresetId = "jazz"),
    (t.samplePlaybackSettings = __mlNormalizeSamplePlaybackSettings(null)),
    (t.tracks = t.tracks.map((n) => ({ ...n, patternPresetId: "patternA" }))),
    (t.selectedTrackId = t.tracks[0]?.id ?? t.selectedTrackId),
    (t.activeTrackIds = t.tracks.filter((n) => n.enabled).map((n) => n.id)),
    {
      id: "scratch",
      name: "Scratch",
      composer: t,
      patternVariants: aB(t),
      patternLinks: nB(t.tracks.map((n) => n.id))
    }
  );
}
function QEe(e) {
  const t = cR(e);
  return iB(t);
} // F4.3.8: A read error must never be auto-persisted as an empty project library.
// The raw, potentially recoverable browser value is retained until manually recovered.
let __mlLibraryStorageProtected = false;
let __mlLibraryStorageError = "";
function __mlSavedProjectsStorageStatus() {
  return { protected: __mlLibraryStorageProtected, error: __mlLibraryStorageError };
}

/* xen-lazy:canonical */

function __XMEM02CNormalizeProjects(entries) {
  if (!Array.isArray(entries)) throw new TypeError("XMEM-02C invalid project array");
  const ids = new Set(),
    loaded = [];
  for (const entry of entries) {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof entry.id !== "string" ||
      !entry.id.trim() ||
      !entry.composer ||
      !Array.isArray(entry.composer.tracks) ||
      ids.has(entry.id)
    )
      throw new TypeError("XMEM-02C invalid or duplicate Melodic project");
    ids.add(entry.id);
    const composer = $n(entry.composer);
    loaded.push({
      id: entry.id,
      name: String(entry.name || "Projekt"),
      composer,
      patternVariants: Bi(entry.patternVariants ?? aB(composer)),
      patternLinks: Di(entry.patternLinks ?? nB(composer.tracks.map((track) => track.id))),
      origin: entry.origin ?? "browserLocal",
      sourcePackageId: entry.sourcePackageId ?? null,
      syncState: entry.syncState ?? "localOnly",
      contentHash: entry.contentHash ?? null
    });
  }
  return loaded;
}
window.__XMEM02CNormalizeProjects = __XMEM02CNormalizeProjects;
// XMEM-02C.2: a persisted selection fences sync j7/G7 first, then hydrates
// asynchronously. No top-level await or IDB open on the module's boot path.
if (window.XenSonarXMemMelodicCutoverTest)
  void window.XenSonarXMemMelodicCutoverTest.bootstrap().catch(() => {});
function __xmemMelodicLegacyFence() {
  // Even an invalid authority marker blocks sync legacy access; no auto-downgrade.
  try {
    return window.localStorage.getItem("xensonar-xmem-melodic-authority-test-v1") !== null;
  } catch (_) {
    return true;
  }
}
function j7() {
  if (typeof window === "undefined") return [];
  const cutover = window.XenSonarXMemMelodicCutoverTest;
  if (!cutover && __xmemMelodicLegacyFence()) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError =
      "Persistent IndexedDB authority detected; legacy Melodic storage cannot be used by this build.";
    return [];
  }
  if (cutover?.status().status === "inactive" && !cutover.legacyAllowed()) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError = "Another tab selected persistent IDB authority";
    return [];
  }
  if (cutover?.active()) {
    try {
      const result = __XMEM02CNormalizeProjects(cutover.snapshot());
      __mlLibraryStorageProtected = false;
      __mlLibraryStorageError = "";
      return result;
    } catch (error) {
      __mlLibraryStorageProtected = true;
      __mlLibraryStorageError = String(error);
      return [];
    }
  }
  if (cutover && ["blocked", "hydrating"].includes(cutover.status().status)) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError = "XMEM-02C hydration pending or blocked";
    return [];
  }
  try {
    const raw = window.localStorage.getItem(D7);
    if (raw === null) {
      __mlLibraryStorageProtected = false;
      __mlLibraryStorageError = "";
      return [];
    }
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) throw new TypeError("Saved Melodic projects must be an array");
    const ids = new Set(),
      loaded = [];
    for (const entry of entries) {
      if (
        !entry ||
        typeof entry !== "object" ||
        typeof entry.id !== "string" ||
        !entry.id.trim() ||
        !entry.composer ||
        !Array.isArray(entry.composer.tracks) ||
        ids.has(entry.id)
      ) {
        throw new TypeError(
          "Invalid or duplicate Melodic project record. Original library protected."
        );
      }
      ids.add(entry.id);
      const composer = $n(entry.composer);
      const patternVariants = Bi(entry.patternVariants ?? aB(composer));
      const patternLinks = Di(entry.patternLinks ?? nB(composer.tracks.map((track) => track.id)));
      loaded.push({
        id: entry.id,
        name: String(entry.name || "Projekt"),
        composer,
        patternVariants,
        patternLinks,
        origin: entry.origin ?? "browserLocal",
        sourcePackageId: entry.sourcePackageId ?? null,
        syncState: entry.syncState ?? "localOnly",
        contentHash: entry.contentHash ?? null
      });
    }
    __mlLibraryStorageProtected = false;
    __mlLibraryStorageError = "";
    return loaded;
  } catch (error) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError = error instanceof Error ? error.message : String(error);
    console.warn("[xensonar][melodic-project-library][load-protected]", error);
    return [];
  }
}
function G7(projects) {
  if (typeof window === "undefined") return true;
  const cutover = window.XenSonarXMemMelodicCutoverTest;
  if (!cutover && __xmemMelodicLegacyFence()) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError =
      "Persistent IndexedDB authority detected; legacy Melodic storage cannot be used by this build.";
    return false;
  }
  if (cutover?.status().status === "inactive" && !cutover.legacyAllowed()) {
    __mlLibraryStorageError = "Another tab selected persistent IDB authority";
    return false;
  }
  if (cutover && cutover.status().status !== "inactive") {
    __mlLibraryStorageError = "XMEM-02C synchronous write refused; use verified async repository";
    return false;
  }
  if (__mlLibraryStorageProtected) {
    console.warn("[xensonar][melodic-project-library][write-blocked] Existing raw data retained.");
    return false;
  }
  try {
    window.localStorage.setItem(D7, JSON.stringify(projects));
    __mlLibraryStorageError = "";
    return true;
  } catch (error) {
    __mlLibraryStorageError = error instanceof Error ? error.message : String(error);
    console.warn("[xensonar][melodic-project-library][save-failed]", error);
    return false;
  }
}
function H7(e) {
  let t = 1;
  const n = new Set(e.map((r) => r.name));
  for (; n.has(`Projekt ${t}`);) t += 1;
  return `Projekt ${t}`;
}
const UEe = Object.freeze(
    Object.defineProperty(
      {
        __proto__: null,
        RANDOM_DEMO_MELODIC_PROJECT_ID: JL,
        RANDOM_DEMO_MELODIC_PROJECT_NAME: N7,
        applyPatternVariantsToComposer: _7,
        cloneMelodicPatternLinkMap: Di,
        cloneMelodicPatternVariantMap: Bi,
        createBuiltInMelodicProjects: z7,
        createDefaultScratchProject: QEe,
        createGeneratedPatternVariantsFromComposer: rB,
        createLinkedPatternLink: mR,
        createLinkedScratchPatternLinks: nB,
        createLinkedScratchVariantsFromComposer: aB,
        createRandomDemoMelodicComposer: oB,
        createScratchMelodicComposer: iB,
        createSelfPatternLink: eB,
        createSelfPatternLinksForTracks: tB,
        createUserMelodicProjectName: H7,
        loadSavedMelodicProjects: j7,
        persistSavedMelodicProjects: G7,
        resolvePatternSource: O7,
        resolveVariantNotes: KS,
        syncPatternStoresAfterComposerMutation: kM
      },
      Symbol.toStringTag,
      { value: "Module" }
    )
  ),
  V7 = "xensonar-melodic-workspace",
  W7 = 1,
  yt = {
    workspace: "melodic-workspace",
    savedProjects: "saved-projects",
    sampleLibrary: "sample-library",
    gridLibrary: "grid-library",
    customRasterPresetLibrary: "custom-raster-preset-library",
    customRasterPresets: "custom-raster-presets",
    materialLibrary: "material-library",
    rootFollowBank: "root-follow-bank",
    bassClipLibrary: "bass-clip-library",
    bassPatternLibrary: "bass-pattern-library",
    bassPatterns: "bass-patterns",
    drumConfigLibrary: "drum-config-library",
    spectralForgeProjectLibrary: "spectral-forge-project-library",
    spectralForgeCustomStampLibrary: "spectral-forge-custom-stamp-library",
    syntheticForgeSavedWorkspaceLibrary: "synthetic-forge-workspace-project-library",
    syntheticForgeCurrentWorkspace: "synthetic-forge-current-workspace",
    spectralForgeSavedWorkspaceLibraryLegacy: "spectral-forge-workspace-project-library",
    spectralForgeCurrentWorkspaceLegacy: "spectral-forge-current-workspace",
    residentConstellationLibrary: "resident-constellation-library",
    browserLocalStorage: "browser-local-storage"
  },
  Vb = {
    gridLibrary: [yt.gridLibrary, yt.customRasterPresetLibrary, yt.customRasterPresets],
    bassClipLibrary: [yt.bassClipLibrary, yt.bassPatternLibrary, yt.bassPatterns],
    syntheticForgeSavedWorkspaces: [
      yt.syntheticForgeSavedWorkspaceLibrary,
      yt.spectralForgeSavedWorkspaceLibraryLegacy
    ],
    syntheticForgeCurrentWorkspace: [
      yt.syntheticForgeCurrentWorkspace,
      yt.spectralForgeCurrentWorkspaceLegacy
    ],
    residentConstellations: [yt.residentConstellationLibrary]
  },
  Rk = {
    customRasterPresetLibrary: [
      "gridLibrary",
      "customRasterPresets",
      "customRasterPresetLibrary",
      "customRasterPresetLibraryV1"
    ],
    bassClipLibrary: [
      "bassClipLibrary",
      "bassPatternLibrary",
      "bassPatterns",
      "bassPatternLibraryV1"
    ],
    residentConstellations: ["residentConstellations", "room3ResidentConstellations"]
  },
  KEe = new Set([
    yt.gridLibrary,
    yt.customRasterPresetLibrary,
    yt.customRasterPresets,
    yt.materialLibrary,
    yt.rootFollowBank,
    yt.bassClipLibrary,
    yt.bassPatternLibrary,
    yt.bassPatterns,
    yt.drumConfigLibrary,
    yt.spectralForgeProjectLibrary,
    yt.spectralForgeCustomStampLibrary,
    yt.residentConstellationLibrary,
    yt.browserLocalStorage
  ]);
function $Ee(e) {
  return KEe.has(e);
}
function Xo(e, t) {
  for (const n of t) {
    const r = Bte(e, n);
    if (r != null) return r;
  }
  return null;
}
function Ck(e, t) {
  if (typeof e != "object" || e === null) return null;
  const n = e;
  for (const r of t) if (n[r] != null) return n[r];
  return null;
}
function Bn(e, t, n) {
  return { kind: e, payload: t, summary: n };
}
const sB = [
  { key: __f351DraftStorageKey, label: "Rhythm Working Drafts" },
  { key: __f350RhythmStorageKey, label: "Last Drum/Bass Setup" },
  { key: "xensonar:donor-workbench:presets:v1", label: "Donor Workshop recipes" },
  { key: "xensonar:forge:hybrid-session:v2", label: "Forge Hybrid Session" },
  { key: "xensonar:forge:combination-rack:v1", label: "Forge Kombination" },
  { key: "xensonar:forge:active-library-donor:v1", label: "Selected donor" },
  { key: dF, label: "Custom Grid Presets" },
  { key: mF, label: "Custom Grid Rack" },
  { key: MT, label: "Bass Patterns / Bass Lines" },
  { key: HS, label: "Root-Follow Bank" },
  { key: tR, label: "Root-Follow UI State" },
  { key: "xensonar-drum-pattern-playlist-v1", label: "Drum Pattern Playlist" },
  { key: EL, label: "Particle Sample Profiles" },
  { key: PT, label: "Room III Resident Constellations" },
  { key: "xensonar.entrophonUnifiedSoundConfig.v116", label: "Entrophon Klangkonfiguration" },
  { key: "xensonar.rootFollow.granular.customSlot.v1", label: "Root-Follow Granular Custom Slot" },
  {
    key: "xensonar:grid-tuning-library:derived-v1",
    since: 2,
    label: "Derived / Linked Bass Grids"
  },
  { key: "xensonar:refucktor-drone-workbench.v1", since: 2, label: "Drone Workbench" },
  { key: "xensonar:refucktor-drone-volume.v1", since: 2, label: "Drone Volume" },
  { key: "xensonar.mix-pan.v1", since: 2, label: "Mixer Panning" },
  { key: "xensonar.source-octaves.v1", since: 2, label: "Source Octaves" },
  { key: "xensonar.quick-menu.v1", since: 2, label: "Quick Access" },
  { key: "xensonar.meta-sessions.v1", since: 2, label: "Meta-Menu Sessions and Working Draft" },
  { key: "xensonar.song-projects.v1", since: 2, label: "Song Projects and Working Drafts" },
  { key: "xensonar.melodic.custom-instruments.v1", since: 2, label: "Custom Melodic Instruments" },
  { key: "xensonar.nodal.instruments.v1", since: 2, label: "Nodal Instruments" },
  { key: "xensonar.entrophon.instruments.v1", since: 2, label: "Entrophon Instruments" },
  { key: "xensonar.fractalia.f4", since: 2, label: "Active Fractalia Instrument" },
  { key: "xensonar.fractalia.instruments.v4", since: 2, label: "Fractalia Instruments" },
  { key: "xensonar.fractalia.compare.f433", since: 2, label: "Fractalia A/B Variants" },
  { key: "xensonar.forge.emilia-hx-reciprocal.v4", since: 2, label: "Active Emilia Instrument" }
];
function q7() {
  if (typeof window > "u") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}
function Q7() {
  const e = q7(),
    t = [];
  if (!e) return { schemaVersion: 2, entries: t };
  for (const n of sB)
    try {
      const r = e.getItem(n.key);
      r != null && t.push({ key: n.key, value: r, label: n.label });
    } catch {}
  return { schemaVersion: 2, entries: t };
}
function U7(e) {
  return vt(e)
    ? {
        schemaVersion: e.schemaVersion === 2 ? 2 : 1,
        entries: Array.isArray(e.entries)
          ? e.entries
              .filter(vt)
              .map((n) => {
                const r = typeof n.key == "string" ? n.key : "",
                  a = typeof n.value == "string" ? n.value : "",
                  o = typeof n.label == "string" ? n.label : r;
                return r && sB.some((i) => i.key === r) ? { key: r, value: a, label: o } : null;
              })
              .filter((n) => n !== null)
          : []
      }
    : null;
}
function XEe(e) {
  const t = q7(),
    n = U7(e.payload),
    r = { present: !!n, importedCount: 0, skippedCount: 0, replacedCount: 0 };
  if (!t || !n) return r;
  const a = new Set(sB.map((o) => o.key));
  if (e.mode === "replace")
    for (const o of a)
      try {
        if (n.schemaVersion >= (sB.find((entry) => entry.key === o)?.since ?? 1)) t.removeItem(o);
      } catch {}
  for (const o of n.entries)
    if (a.has(o.key))
      try {
        const i = t.getItem(o.key) != null;
        if (e.mode === "merge" && i) {
          r.skippedCount += 1;
          continue;
        }
        (t.setItem(o.key, o.value), i && (r.replacedCount += 1), (r.importedCount += 1));
      } catch {}
  return r;
}
function YEe(e) {
  return __XenPackageExportStreamP315.hash({
    name: e.name,
    role: e.role,
    mimeType: e.mimeType,
    dataBase64: e.dataBase64,
    sizeBytes: e.sizeBytes,
    durationSec: e.durationSec,
    bpm: e.bpm,
    bars: e.bars,
    guideSegments: e.guideSegments,
    guideMarkers: e.guideMarkers,
    loopStartSec: e.loopStartSec,
    loopEndSec: e.loopEndSec,
    rootHz: e.rootHz,
    sourceVersion: e.sourceVersion,
    renderMode: e.renderMode,
    intendedLoopDurationSec: e.intendedLoopDurationSec ?? null,
    rootFollowPreferred: e.rootFollowPreferred ?? !1,
    rootFollowGranularProfile: e.rootFollowGranularProfile ?? null,
    spectralGranularBridge: e.spectralGranularBridge ?? null,
    audioPaintImportDetailJson: e.audioPaintImportDetailJson ?? null,
    audioIdentityKey: e.audioIdentityKey ?? null,
    audioIdentitySource: e.audioIdentitySource ?? null
  });
}
async function JEe(e) {
  const entries = [];
  for (const n of e) {
    // P3.16: one audio read/encoding at a time, never Promise.all over large Blobs.
    if (typeof __XenPackageExportTraceP315 !== "undefined")
      __XenPackageExportTraceP315.step("material-blob-read-start", { bytes: n.blob.size });
    const r = Sw(await n.blob.arrayBuffer()),
      a = YEe({
        name: n.name,
        role: n.role,
        mimeType: n.blob.type || "audio/wav",
        dataBase64: r,
        sizeBytes: n.blob.size,
        durationSec: n.durationSec,
        bpm: n.bpm,
        bars: n.bars,
        guideSegments: n.guideSegments,
        guideMarkers: n.guideMarkers,
        loopStartSec: n.loopStartSec,
        loopEndSec: n.loopEndSec,
        rootHz: n.rootHz,
        sourceVersion: n.sourceVersion,
        renderMode: n.renderMode,
        intendedLoopDurationSec: n.intendedLoopDurationSec,
        rootFollowPreferred: n.rootFollowPreferred ?? !1,
        rootFollowGranularProfile: n.rootFollowGranularProfile,
        spectralGranularBridge: n.spectralGranularBridge,
        audioPaintImportDetailJson: n.audioPaintImportDetailJson,
        audioIdentityKey: n.audioIdentityKey,
        audioIdentitySource: n.audioIdentitySource
      });
    entries.push({
      archivedId: n.id,
      name: n.name,
      role: n.role,
      mimeType: n.blob.type || "audio/wav",
      dataBase64: r,
      createdAt: n.createdAt,
      sizeBytes: n.blob.size,
      durationSec: n.durationSec,
      bpm: n.bpm,
      bars: n.bars,
      guideSegments: n.guideSegments,
      guideMarkers: n.guideMarkers.slice(),
      loopStartSec: n.loopStartSec,
      loopEndSec: n.loopEndSec,
      rootHz: n.rootHz,
      sourceVersion: n.sourceVersion,
      renderMode: n.renderMode,
      intendedLoopDurationSec: n.intendedLoopDurationSec,
      preferredMyzelGroup: n.preferredMyzelGroup,
      workspaceOrigin: n.workspaceOrigin,
      transitionGuard: n.transitionGuard,
      balanceCarrier: n.balanceCarrier,
      routeSummary: n.routeSummary,
      stabilizeBy: n.stabilizeBy,
      rootFollowPreferred: n.rootFollowPreferred ?? !1,
      rootFollowGranularProfile: n.rootFollowGranularProfile,
      spectralGranularBridge: n.spectralGranularBridge,
      audioPaintImportDetailJson: n.audioPaintImportDetailJson,
      audioIdentityKey: n.audioIdentityKey,
      audioIdentitySource: n.audioIdentitySource,
      contentHash: a
    });
    if (typeof __XenPackageExportTraceP315 !== "undefined")
      __XenPackageExportTraceP315.step("material-blob-encoded", { bytes: n.blob.size });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return { entries };
}
function ZEe(e) {
  return vt(e)
    ? {
        entries: (Array.isArray(e.entries) ? e.entries : [])
          .filter(vt)
          .map((n) => ({
            archivedId:
              typeof n.archivedId == "string"
                ? n.archivedId
                : `material-${Math.random().toString(36).slice(2, 8)}`,
            name: typeof n.name == "string" ? n.name : "Imported material",
            role:
              n.role === "loop" ||
              n.role === "waveMaterial" ||
              n.role === "particleExciter" ||
              n.role === "droneTexture"
                ? n.role
                : "loop",
            mimeType: typeof n.mimeType == "string" ? n.mimeType : "audio/wav",
            dataBase64: typeof n.dataBase64 == "string" ? n.dataBase64 : "",
            createdAt: typeof n.createdAt == "number" ? n.createdAt : Date.now(),
            sizeBytes:
              typeof n.sizeBytes == "number"
                ? n.sizeBytes
                : typeof n.dataBase64 == "string"
                  ? Math.max(0, Math.floor(n.dataBase64.length * 0.75))
                  : 0,
            durationSec: typeof n.durationSec == "number" ? n.durationSec : 0,
            bpm: typeof n.bpm == "number" ? n.bpm : 108,
            bars: typeof n.bars == "number" ? n.bars : 1,
            guideSegments: typeof n.guideSegments == "number" ? n.guideSegments : 1,
            guideMarkers: Array.isArray(n.guideMarkers)
              ? n.guideMarkers.filter((r) => typeof r == "number" && Number.isFinite(r))
              : [],
            loopStartSec: typeof n.loopStartSec == "number" ? n.loopStartSec : 0,
            loopEndSec: typeof n.loopEndSec == "number" ? n.loopEndSec : 0,
            rootHz: typeof n.rootHz == "number" ? n.rootHz : null,
            sourceVersion: typeof n.sourceVersion == "string" ? n.sourceVersion : "unknown",
            renderMode: typeof n.renderMode == "string" ? n.renderMode : "unknown",
            intendedLoopDurationSec:
              typeof n.intendedLoopDurationSec == "number" ? n.intendedLoopDurationSec : void 0,
            preferredMyzelGroup:
              typeof n.preferredMyzelGroup == "string" ? n.preferredMyzelGroup : void 0,
            workspaceOrigin: typeof n.workspaceOrigin == "string" ? n.workspaceOrigin : void 0,
            transitionGuard: typeof n.transitionGuard == "string" ? n.transitionGuard : void 0,
            balanceCarrier: typeof n.balanceCarrier == "string" ? n.balanceCarrier : void 0,
            routeSummary: typeof n.routeSummary == "string" ? n.routeSummary : void 0,
            stabilizeBy: typeof n.stabilizeBy == "string" ? n.stabilizeBy : void 0,
            rootFollowPreferred:
              typeof n.rootFollowPreferred == "boolean" ? n.rootFollowPreferred : !1,
            rootFollowGranularProfile:
              typeof n.rootFollowGranularProfile == "string" ? n.rootFollowGranularProfile : void 0,
            spectralGranularBridge:
              typeof n.spectralGranularBridge == "string" ? n.spectralGranularBridge : void 0,
            audioPaintImportDetailJson:
              typeof n.audioPaintImportDetailJson == "string"
                ? n.audioPaintImportDetailJson
                : void 0,
            audioIdentityKey: typeof n.audioIdentityKey == "string" ? n.audioIdentityKey : void 0,
            audioIdentitySource:
              typeof n.audioIdentitySource == "string" ? n.audioIdentitySource : void 0,
            contentHash: typeof n.contentHash == "string" ? n.contentHash : al(JSON.stringify(n))
          }))
      }
    : null;
}
function eFe() {
  return Yp();
}
function tFe(e) {
  return vt(e) ? Gp(e) : null;
}
function nFe(e) {
  return sge({ bank: e.payload, idMap: e.idMap, validIds: e.validIds });
}
function fO(e) {
  const t = Gp(e.current),
    n = Gp(e.imported);
  if (e.mode === "replace") return n;
  const r = [...t.memberIds];
  for (const s of n.memberIds) r.includes(s) || r.push(s);
  const a = [...t.orderedIds.filter((s) => r.includes(s))];
  for (const s of n.orderedIds) r.includes(s) && !a.includes(s) && a.push(s);
  const o = { ...t.aliases },
    i = { ...t.entryConfigs };
  for (const s of n.memberIds)
    ((e.mode === "differential" || !(s in o)) &&
      typeof n.aliases[s] == "string" &&
      (o[s] = n.aliases[s]),
      (e.mode === "differential" || !(s in i)) && (i[s] = tg(n.entryConfigs[s])));
  return Gp({ memberIds: r, orderedIds: a, aliases: o, entryConfigs: i });
}
function rFe(e) {
  return (e ?? "").trim().toLocaleLowerCase();
}
function aFe(e) {
  return `bass-clip-import-${Date.now().toString(36)}-${e}-${Math.random().toString(36).slice(2, 7)}`;
}
function b0(e) {
  const t = vt(e) ? e : {},
    r = (Array.isArray(t.clips) ? t.clips : [])
      .filter((s) => vt(s) && typeof s.id == "string")
      .map((s) => Pr(s)),
    a = new Set(r.map((s) => s.id)),
    o = Array.isArray(t.order) ? t.order : [],
    i = [
      ...o.filter((s) => typeof s == "string" && a.has(s)),
      ...r.map((s) => s.id).filter((s) => !o.includes(s))
    ];
  return { clips: r, order: i };
}
function W1(e) {
  const t = Pr(e),
    n = {
      name: t.name,
      stepCount: t.stepCount,
      bars: t.bars,
      stepsPerBar: t.stepsPerBar,
      segmentCount: t.segmentCount,
      segmentMarkers: t.segmentMarkers.map(({ step: r, kind: a, locked: o }) => ({
        step: Number(r.toFixed(4)),
        kind: a,
        locked: o === !0
      })),
      pitchSnapMode: t.pitchSnapMode ?? null,
      pitchGuideKind: t.pitchGuideKind ?? null,
      generatorMeta: t.generatorMeta,
      timbre: t.timbre ? __xenBassTimbreClean(t.timbre) : null,
      tuning: __xenBassTuningClean(t.tuning),
      events: t.events.map((r) => ({
        startStep: Number(r.startStep.toFixed(4)),
        durationSteps: Number(r.durationSteps.toFixed(4)),
        ratioFromRoot: Number(r.ratioFromRoot.toFixed(8)),
        centsFromRoot: r.centsFromRoot == null ? null : Number(r.centsFromRoot.toFixed(4)),
        octave: r.octave,
        velocity: Number(r.velocity.toFixed(4)),
        accent: Number(r.accent.toFixed(4)),
        ghost: r.ghost === !0,
        tie: r.tie === !0,
        glide: r.glide ?? null,
        source: r.source ?? null
      }))
    };
  return al(JSON.stringify(n));
}
function q1(e) {
  const t = Pr(e),
    n = t.generatorMeta;
  return [
    rFe(t.name),
    n.kind,
    n.presetId ?? "",
    n.style ?? "",
    n.flavor ?? "",
    n.rootBinding ?? "",
    n.timingKind ?? "",
    String(t.bars),
    String(t.stepsPerBar),
    String(t.segmentCount),
    t.pitchSnapMode ?? "",
    t.pitchGuideKind ?? "",
    JSON.stringify(t.timbre ? __xenBassTimbreClean(t.timbre) : null),
    JSON.stringify(__xenBassTuningClean(t.tuning))
  ].join("|");
}
function gO(e, t) {
  return Pr({ ...e, id: t });
}
function K7() {
  const e = b0(sc());
  return { schemaVersion: 1, clips: e.clips, order: e.order };
}
function oFe(e) {
  if (!vt(e)) return null;
  const t = b0(e);
  return { schemaVersion: 1, clips: t.clips, order: t.order };
}
function iFe(e) {
  const t = b0(e.current),
    n = b0(e.imported);
  if (e.mode === "replace") {
    const y = b0(n);
    return {
      state: y,
      importedCount: y.clips.length,
      skippedCount: 0,
      replacedCount: t.clips.length ? y.clips.length : 0,
      dedupedCount: 0
    };
  }
  const r = [...t.clips],
    a = [...t.order.filter((y) => r.some((x) => x.id === y))],
    o = new Map(r.map((y) => [y.id, y])),
    i = new Map(r.map((y) => [W1(y), y])),
    s = new Map(r.map((y) => [q1(y), y]));
  let l = 0,
    c = 0,
    d = 0,
    p = 0;
  for (const y of n.order) {
    const x = n.clips.find((E) => E.id === y);
    if (!x) continue;
    const A = Pr(x),
      M = W1(A),
      v = i.get(M) ?? null;
    if (v) {
      (a.includes(v.id) || a.push(v.id), (c += 1));
      continue;
    }
    const w = q1(A),
      R = e.mode === "differential" ? (s.get(w) ?? null) : null;
    if (R) {
      const E = r.findIndex((L) => L.id === R.id),
        F = gO(A, R.id);
      (E >= 0 && (r[E] = F),
        o.set(F.id, F),
        i.set(W1(F), F),
        s.set(q1(F), F),
        a.includes(F.id) || a.push(F.id),
        (d += 1),
        (l += 1));
      continue;
    }
    let k = A.id;
    (!k || o.has(k)) && (k = aFe(l.toString(36)));
    const I = gO(A, k);
    (r.push(I), o.set(I.id, I), i.set(W1(I), I), s.set(q1(I), I), a.push(I.id), (l += 1));
  }
  const f = new Set(),
    b = a.filter((y) =>
      r.some((x) => x.id === y) ? (f.has(y) ? ((p += 1), !1) : (f.add(y), !0)) : !1
    );
  return {
    state: b0({ clips: r, order: b }),
    importedCount: l,
    skippedCount: c,
    replacedCount: d,
    dedupedCount: p
  };
}
function sFe(e) {
  const t = iFe({ current: sc(), imported: e.payload, mode: e.mode });
  return (gg(t.state), t);
}
const lFe = "xensonar-spectral-forge-projects",
  cFe = "forgeProjects",
  pR = 64,
  mh = { dbName: lFe, storeName: cFe, openErrorMessage: "Failed to open forge project DB" };
let oS = { entries: [] };
const mE = new Set();
let bO = !1;
function uFe() {
  mE.forEach((e) => e());
}
function $S(e) {
  const t = e.carrierIntegralSelection;
  return !t?.machineId || !t?.bodySourceMode
    ? null
    : {
        machineId: t.machineId,
        bodySourceMode: t.bodySourceMode,
        presetId: t.presetId ?? null,
        updatedAt: typeof t.updatedAt == "number" ? t.updatedAt : null
      };
}
function lB(e) {
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    bpm: e.bpm,
    bars: e.bars,
    activeTool: e.activeTool,
    carrierIntegral: e.carrierIntegral ?? $S(e.snapshot)
  };
}
function hR(e) {
  ((oS = { entries: e }), uFe());
}
async function dFe() {
  if (typeof indexedDB > "u") return;
  const t = (await em(mh, "Failed to read forge projects"))
    .map(lB)
    .sort((n, r) => r.updatedAt - n.updatedAt)
    .slice(0, pR);
  hR(t);
}
function $7() {
  bO ||
    ((bO = !0),
    dFe().catch((e) => {
      console.warn("[xensonar][forge-project-library][hydrate]", e);
    }));
}
function mFe(e) {
  return ($7(), mE.add(e), () => mE.delete(e));
}
function cB(e) {
  $7();
  const t = e ?? ((n) => n);
  return P.useSyncExternalStore(
    mFe,
    () => t(oS),
    () => t(oS)
  );
}
async function X7(e) {
  const t = Date.now(),
    n = e.id ? await Y7(e.id).catch(() => null) : null,
    r = {
      id: e.id ?? crypto.randomUUID(),
      name: e.name.trim() || "spectral-forge-project",
      createdAt: n?.createdAt ?? t,
      updatedAt: t,
      bpm: e.snapshot.materialExport.bpm,
      bars: e.snapshot.materialExport.bars,
      activeTool: e.snapshot.activeTool,
      carrierIntegral: $S(e.snapshot),
      snapshot: e.snapshot
    };
  await bg(mh, r, "Failed to save forge project");
  const a = [lB(r), ...oS.entries.filter((o) => o.id !== r.id)]
    .sort((o, i) => i.updatedAt - o.updatedAt)
    .slice(0, pR);
  return (hR(a), a[0]);
}
async function Y7(e) {
  const t = await Uhe(mh, e, "Failed to load forge project");
  if (!t) throw new Error("Project not found");
  return t;
}
async function jd(e) {
  return (await Y7(e)).snapshot;
}
async function pFe(e) {
  (await OS(mh, e, "Failed to delete forge project"), hR(oS.entries.filter((t) => t.id !== e)));
}
function hFe() {
  return typeof crypto < "u" && typeof crypto.randomUUID == "function"
    ? crypto.randomUUID()
    : `forge-project-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
async function pE() {
  return typeof indexedDB > "u" ? [] : em(mh, "Failed to read forge projects");
}
function fFe(e) {
  return bg(mh, e, "Failed to write forge project");
}
function gFe() {
  return Khe(mh, "Failed to clear forge projects");
}
function bFe(e) {
  const t = e,
    {
      spectralSnapshot: n,
      spectralSnapshotFormat: r,
      spectralSnapshotBase64: a,
      spectralSnapshotBase64Parts: o,
      spectralSnapshotLength: i,
      spectralSnapshotByteLength: s,
      ...l
    } = t,
    c = n instanceof Float32Array ? n : new Float32Array(n ?? []),
    d = new Uint8Array(c.buffer, c.byteOffset, c.byteLength).slice();
  return {
    ...l,
    materialExport: { ...e.materialExport, guideMarkers: [...e.materialExport.guideMarkers] },
    viewPort: { ...e.viewPort },
    waveformMix: { ...e.waveformMix },
    stampTransform: { ...e.stampTransform },
    sourceMeta: e.sourceMeta ? { ...e.sourceMeta } : null,
    carrierIntegralSelection: e.carrierIntegralSelection
      ? {
          ...e.carrierIntegralSelection,
          paramsPatch: { ...e.carrierIntegralSelection.paramsPatch }
        }
      : null,
    carrierIntegralSynthLab: e.carrierIntegralSynthLab
      ? { ...e.carrierIntegralSynthLab, paramsPatch: { ...e.carrierIntegralSynthLab.paramsPatch } }
      : null,
    carrierIntegralHarmonicXplore: e.carrierIntegralHarmonicXplore
      ? { ...e.carrierIntegralHarmonicXplore }
      : null,
    spectralSnapshotFormat: "float32-base64-chunks",
    spectralSnapshotBase64Parts: OF(d.buffer),
    spectralSnapshotLength: c.length,
    spectralSnapshotByteLength: d.byteLength
  };
}
function yFe(e, t) {
  const n = [];
  let r = 0;
  for (const l of e) {
    if (typeof l != "string" || !l) continue;
    const c = window.atob(l),
      d = new Uint8Array(c.length);
    for (let p = 0; p < c.length; p += 1) d[p] = c.charCodeAt(p);
    (n.push(d), (r += d.byteLength));
  }
  const a = new Uint8Array(r);
  let o = 0;
  for (const l of n) (a.set(l, o), (o += l.byteLength));
  const i = a.byteLength - (a.byteLength % 4),
    s = new Float32Array(a.buffer.slice(0, i));
  return typeof t == "number" && t >= 0 && t < s.length ? s.slice(0, t) : s;
}
function SFe(e, t) {
  const n = window.atob(e),
    r = new Uint8Array(n.length);
  for (let o = 0; o < n.length; o += 1) r[o] = n.charCodeAt(o);
  const a = new Float32Array(r.buffer);
  return typeof t == "number" && t >= 0 && t < a.length ? a.slice(0, t) : a;
}
function vFe(e, t) {
  if (e instanceof Float32Array) return e;
  if (Array.isArray(e))
    return new Float32Array(e.filter((n) => typeof n == "number" && Number.isFinite(n)));
  if (vt(e)) {
    const n = Object.entries(e)
      .map(([r, a]) => [Number(r), a])
      .filter(
        ([r, a]) => Number.isInteger(r) && r >= 0 && typeof a == "number" && Number.isFinite(a)
      )
      .sort((r, a) => r[0] - a[0]);
    if (n.length) return new Float32Array(n.map(([, r]) => r));
  }
  return new Float32Array(Math.max(0, t ?? 0));
}
function J7(e) {
  if (!vt(e)) return null;
  const t = typeof e.spectralSnapshotLength == "number" ? e.spectralSnapshotLength : void 0,
    n =
      e.spectralSnapshotFormat === "float32-base64-chunks" &&
      Array.isArray(e.spectralSnapshotBase64Parts)
        ? yFe(
            e.spectralSnapshotBase64Parts.filter((r) => typeof r == "string"),
            t
          )
        : e.spectralSnapshotFormat === "float32-base64" &&
            typeof e.spectralSnapshotBase64 == "string"
          ? SFe(e.spectralSnapshotBase64, t)
          : vFe(e.spectralSnapshot, t);
  return { ...e, spectralSnapshot: n };
}
function AFe(e) {
  if (!vt(e) || !vt(e.snapshot)) return null;
  const t = J7(e.snapshot);
  if (!t) return null;
  const n = Date.now(),
    r = typeof e.id == "string" && e.id ? e.id : hFe(),
    a = typeof e.name == "string" && e.name.trim() ? e.name.trim() : "spectral-forge-project",
    o = {
      id: r,
      name: a,
      createdAt: typeof e.createdAt == "number" ? e.createdAt : n,
      updatedAt: typeof e.updatedAt == "number" ? e.updatedAt : n,
      bpm: typeof e.bpm == "number" ? e.bpm : t.materialExport.bpm,
      bars: typeof e.bars == "number" ? e.bars : t.materialExport.bars,
      activeTool: typeof e.activeTool == "string" ? e.activeTool : t.activeTool,
      carrierIntegral: vt(e.carrierIntegral) ? e.carrierIntegral : $S(t),
      snapshot: t
    };
  return Z7(o);
}
function Z7(e) {
  const t = bFe(e.snapshot),
    n = al(
      JSON.stringify({
        name: e.name,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        bpm: e.bpm,
        bars: e.bars,
        activeTool: e.activeTool,
        carrierIntegral: e.carrierIntegral ?? null,
        spectralSnapshotFormat: t.spectralSnapshotFormat,
        spectralSnapshotLength: t.spectralSnapshotLength,
        spectralSnapshotByteLength: t.spectralSnapshotByteLength ?? null,
        spectralSnapshotBase64: t.spectralSnapshotBase64 ?? null,
        spectralSnapshotBase64Parts: t.spectralSnapshotBase64Parts
          ? t.spectralSnapshotBase64Parts.map((r) => r.length)
          : null
      })
    );
  return {
    ...e,
    carrierIntegral: e.carrierIntegral ?? $S(e.snapshot),
    snapshot: t,
    contentHash: n
  };
}
function yO(e) {
  const t = J7(e.snapshot);
  return t
    ? {
        id: e.id,
        name: e.name,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        bpm: e.bpm,
        bars: e.bars,
        activeTool: e.activeTool,
        carrierIntegral: e.carrierIntegral ?? $S(t),
        snapshot: t
      }
    : null;
}
function kk(e) {
  return (e ?? "").trim().toLocaleLowerCase();
}
function eQ(e) {
  return vt(e)
    ? { projects: Array.isArray(e.projects) ? e.projects.map(AFe).filter((n) => n !== null) : [] }
    : null;
}
async function xFe() {
  const e = await pE().catch(
      (n) => (console.warn("[xensonar][forge-project-library][archive-read]", n), [])
    ),
    t = [];
  for (const n of e.sort((r, a) => a.updatedAt - r.updatedAt).slice(0, pR))
    try {
      t.push(Z7(n));
    } catch (r) {
      console.warn(
        "[xensonar][forge-project-library][archive-record-skip]",
        n?.id ?? n?.name ?? "unknown",
        r
      );
    }
  return { projects: t };
} /* P3.8: Forge project package imports commit as one IndexedDB transaction.
 * No project deletion, replacement or cache notification before tx.oncomplete. */
async function MFe(e) {
  const payload = eQ(e.payload);
  if (!payload) return { importedCount: 0, skippedCount: 0, replacedCount: 0, dedupedCount: 0 };
  // Unlike the ordinary UI view, import must not interpret a read failure as empty.
  const existing = await pE();
  const rows = e.mode === "replace" ? [] : existing;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const byName = new Map(rows.map((row) => [kk(row.name), row]));
  const puts = [];
  let imported = 0,
    skipped = 0,
    replaced = 0;
  for (const item of payload.projects) {
    const parsed = yO(item);
    if (!parsed) continue;
    const same = byId.get(parsed.id) ?? null;
    if (e.mode === "merge" && same) {
      skipped++;
      continue;
    }
    const previous =
      e.mode === "differential" ? (same ?? byName.get(kk(parsed.name)) ?? null) : null;
    const row = {
      ...parsed,
      id: previous?.id ?? parsed.id,
      createdAt: previous?.createdAt ?? parsed.createdAt,
      updatedAt: Date.now()
    };
    if (previous) replaced++;
    puts.push(row);
    byId.set(row.id, row);
    byName.set(kk(row.name), row);
    imported++;
  }
  if (e.mode === "replace" || puts.length) {
    await __xenIDBTransaction(
      mh,
      "readwrite",
      (store) => {
        if (e.mode === "replace") store.clear();
        for (const row of puts) store.put(row);
      },
      "Failed to atomically import Forge project library"
    );
    hR(
      [...byId.values()]
        .map(lB)
        .sort((left, right) => right.updatedAt - left.updatedAt)
        .slice(0, pR)
    );
  }
  return {
    importedCount: imported,
    skippedCount: skipped,
    replacedCount: replaced,
    dedupedCount: 0
  };
}
const wFe = "xensonar-spectral-forge-custom-stamps",
  RFe = "customStamps",
  tQ = 96,
  uB = { dbName: wFe, storeName: RFe, openErrorMessage: "Failed to open custom stamp DB" };
let nh = { entries: [] };
const hE = new Set();
let SO = !1;
function CFe() {
  hE.forEach((e) => e());
}
function PM(e) {
  return { width: e.width, height: e.height, data: e.data.slice(), grainData: e.grainData.slice() };
}
function nQ(e) {
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    width: e.width,
    height: e.height,
    stamp: {
      width: e.width,
      height: e.height,
      data: e.data.slice(),
      grainData: e.grainData.slice()
    }
  };
}
function kFe(e) {
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    width: e.width,
    height: e.height,
    data: e.stamp.data.slice(),
    grainData: e.stamp.grainData.slice()
  };
}
function fR(e) {
  ((nh = { entries: [...e].sort((t, n) => n.updatedAt - t.updatedAt).slice(0, tQ) }), CFe());
}
async function PFe(e) {
  await bg(uB, kFe(e), "Failed to persist custom stamp");
}
async function IFe(e) {
  await OS(uB, e, "Failed to delete custom stamp");
}
async function rQ() {
  return typeof indexedDB > "u" ? [] : em(uB, "Failed to read custom stamps");
}
async function EFe() {
  const e = await rQ();
  fR(e.map(nQ));
}
function XS() {
  SO ||
    ((SO = !0),
    EFe().catch((e) => {
      console.warn("[xensonar][forge-custom-stamp-library][hydrate]", e);
    }));
}
function FFe(e) {
  return (XS(), hE.add(e), () => hE.delete(e));
}
function dB(e) {
  XS();
  const t = e ?? ((n) => n);
  return P.useSyncExternalStore(
    FFe,
    () => t(nh),
    () => t(nh)
  );
}
async function fE(e) {
  XS();
  const t = Date.now(),
    n = e.id ? (nh.entries.find((a) => a.id === e.id) ?? null) : null,
    r = {
      id: n?.id ?? e.id ?? crypto.randomUUID(),
      name: e.name.trim() || "custom-stamp",
      createdAt: n?.createdAt ?? t,
      updatedAt: t,
      width: e.stamp.width,
      height: e.stamp.height,
      stamp: PM(e.stamp)
    };
  return (fR([r, ...nh.entries.filter((a) => a.id !== r.id)]), await PFe(r), r);
}
async function aQ(e) {
  (XS(), fR(nh.entries.filter((t) => t.id !== e)), await IFe(e));
}
function vO(e) {
  const t = new Uint8Array(e.buffer, e.byteOffset, e.byteLength).slice();
  return {
    format: "float32-base64-chunks",
    length: e.length,
    byteLength: t.byteLength,
    base64Parts: OF(t.buffer)
  };
}
function TFe(e, t) {
  const n = [];
  let r = 0;
  for (const l of e) {
    if (!l) continue;
    const c = window.atob(l),
      d = new Uint8Array(c.length);
    for (let p = 0; p < c.length; p += 1) d[p] = c.charCodeAt(p);
    (n.push(d), (r += d.byteLength));
  }
  const a = new Uint8Array(r);
  let o = 0;
  for (const l of n) (a.set(l, o), (o += l.byteLength));
  const i = a.byteLength - (a.byteLength % 4),
    s = new Float32Array(a.buffer.slice(0, i));
  return typeof t == "number" && t >= 0 && t < s.length ? s.slice(0, t) : s;
}
function IM(e, t) {
  return vt(e)
    ? e.format === "float32-base64-chunks" && Array.isArray(e.base64Parts)
      ? TFe(
          e.base64Parts.filter((n) => typeof n == "string"),
          typeof e.length == "number" ? e.length : t
        )
      : new Float32Array(Math.max(0, t))
    : new Float32Array(Math.max(0, t));
}
function Pk(e) {
  return (e ?? "").trim().toLocaleLowerCase();
}
function oQ(e) {
  const t = PM(e.stamp),
    n = vO(t.data),
    r = vO(t.grainData),
    a = al(
      JSON.stringify({
        name: e.name,
        width: e.width,
        height: e.height,
        dataLength: n.length,
        dataByteLength: n.byteLength,
        grainLength: r.length,
        grainByteLength: r.byteLength,
        dataParts: n.base64Parts.map((o) => o.length),
        grainParts: r.base64Parts.map((o) => o.length)
      })
    );
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    width: e.width,
    height: e.height,
    stamp: { width: t.width, height: t.height, data: n, grainData: r },
    contentHash: a
  };
}
function iQ(e) {
  if (!vt(e) || !vt(e.stamp)) return null;
  const t =
      typeof e.width == "number" ? e.width : typeof e.stamp.width == "number" ? e.stamp.width : 0,
    n =
      typeof e.height == "number"
        ? e.height
        : typeof e.stamp.height == "number"
          ? e.stamp.height
          : 0,
    r = Math.max(0, Math.round(t * n)),
    a = IM(e.stamp.data, r),
    o = IM(e.stamp.grainData, r),
    i = {
      id: typeof e.id == "string" && e.id ? e.id : crypto.randomUUID(),
      name: typeof e.name == "string" && e.name.trim() ? e.name.trim() : "custom-stamp",
      createdAt: typeof e.createdAt == "number" ? e.createdAt : Date.now(),
      updatedAt: typeof e.updatedAt == "number" ? e.updatedAt : Date.now(),
      width: t,
      height: n,
      stamp: { width: t, height: n, data: a, grainData: o }
    };
  return oQ(i);
}
function sQ(e) {
  return vt(e)
    ? { stamps: Array.isArray(e.stamps) ? e.stamps.map(iQ).filter((n) => n !== null) : [] }
    : null;
}
async function lQ() {
  XS();
  const e = new Map();
  try {
    for (const n of await rQ()) e.set(n.id, nQ(n));
  } catch (n) {
    console.warn("[xensonar][forge-custom-stamp-library][archive-read]", n);
  }
  for (const n of nh.entries) e.set(n.id, { ...n, stamp: PM(n.stamp) });
  const t = [...e.values()].sort((n, r) => r.updatedAt - n.updatedAt).slice(0, tQ);
  return (fR(t), t.map((n) => ({ ...n, stamp: PM(n.stamp) })));
}
async function LFe() {
  const e = [];
  for (const t of await lQ())
    try {
      e.push(oQ(t));
    } catch (n) {
      console.warn("[xensonar][forge-custom-stamp-library][archive-record-skip]", t.id, n);
    }
  return { stamps: e };
}
function BFe(e) {
  const t = iQ(e);
  return t
    ? {
        id: t.id,
        name: t.name,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        width: t.width,
        height: t.height,
        stamp: {
          width: t.stamp.width,
          height: t.stamp.height,
          data: IM(t.stamp.data, t.width * t.height),
          grainData: IM(t.stamp.grainData, t.width * t.height)
        }
      }
    : null;
} /* P3.8: Stamps persist in ONE store transaction before publishing UI state. */
async function DFe(e) {
  const payload = sQ(e.payload);
  if (!payload) return { importedCount: 0, skippedCount: 0, replacedCount: 0, dedupedCount: 0 };
  // Read persisted records rather than the optional, limited UI cache.
  const existing = (await rQ()).map(nQ);
  const rows = e.mode === "replace" ? [] : existing;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const byName = new Map(rows.map((row) => [Pk(row.name), row]));
  const puts = [];
  let imported = 0,
    skipped = 0,
    replaced = 0;
  for (const item of payload.stamps) {
    const parsed = BFe(item);
    if (!parsed) continue;
    const same = byId.get(parsed.id) ?? null;
    if (e.mode === "merge" && same) {
      skipped++;
      continue;
    }
    const previous =
      e.mode === "differential" ? (same ?? byName.get(Pk(parsed.name)) ?? null) : null;
    const id = previous?.id ?? parsed.id;
    const now = Date.now();
    const row = {
      ...parsed,
      id,
      name: parsed.name.trim() || "custom-stamp",
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
      stamp: PM(parsed.stamp)
    };
    if (previous) replaced++;
    puts.push(row);
    byId.set(id, row);
    byName.set(Pk(row.name), row);
    imported++;
  }
  if (e.mode === "replace" || puts.length) {
    await __xenIDBTransaction(
      uB,
      "readwrite",
      (store) => {
        if (e.mode === "replace") store.clear();
        for (const row of puts) store.put(kFe(row));
      },
      "Failed to atomically import Forge stamps"
    );
    fR([...byId.values()]);
  }
  return {
    importedCount: imported,
    skippedCount: skipped,
    replacedCount: replaced,
    dedupedCount: 0
  };
}
class ph {
  width;
  height;
  data;
  grainData;
  constructor(t, n) {
    ((this.width = t),
      (this.height = n),
      (this.data = new Float32Array(t * n)),
      (this.grainData = new Float32Array(t * n)),
      this.grainData.fill(0.5));
  }
  sampleBilinear(t, n, r, a, o, i = 0) {
    if (a < 0 || a >= n || o < 0 || o >= r) return i;
    const s = Math.floor(a),
      l = Math.floor(o),
      c = Math.min(s + 1, n - 1),
      d = Math.min(l + 1, r - 1),
      p = a - s,
      f = o - l,
      b = t[l * n + s] ?? i,
      g = t[l * n + c] ?? i,
      y = t[d * n + s] ?? i,
      x = t[d * n + c] ?? i;
    return b * (1 - p) * (1 - f) + g * p * (1 - f) + y * (1 - p) * f + x * p * f;
  }
  get(t, n) {
    return t < 0 || t >= this.width || n < 0 || n >= this.height
      ? 0
      : this.data[n * this.width + t];
  }
  set(t, n, r) {
    t < 0 ||
      t >= this.width ||
      n < 0 ||
      n >= this.height ||
      (this.data[n * this.width + t] = Math.max(0, Math.min(1, r)));
  }
  getGrain(t, n) {
    return t < 0 || t >= this.width || n < 0 || n >= this.height
      ? 0.5
      : this.grainData[n * this.width + t];
  }
  setGrain(t, n, r) {
    t < 0 ||
      t >= this.width ||
      n < 0 ||
      n >= this.height ||
      (this.grainData[n * this.width + t] = Math.max(0, Math.min(1, r)));
  }
  add(t, n, r) {
    if (t < 0 || t >= this.width || n < 0 || n >= this.height) return;
    const a = n * this.width + t;
    this.data[a] = Math.max(0, Math.min(1, this.data[a] + r));
  }
  subtract(t, n, r) {
    if (t < 0 || t >= this.width || n < 0 || n >= this.height) return;
    const a = n * this.width + t;
    this.data[a] = Math.max(0, this.data[a] - r);
  }
  apply(t, n, r, a, o) {
    if (a) this.subtract(t, n, r);
    else {
      if (o !== void 0 && r > 0.001) {
        const i = n * this.width + t;
        if (t >= 0 && t < this.width && n >= 0 && n < this.height) {
          const s = this.data[i],
            l = this.grainData[i],
            c = s + r;
          c > 0.001 && (this.grainData[i] = (l * s + o * r) / c);
        }
      }
      this.add(t, n, r);
    }
  }
  getColumn(t, n = new Float32Array(this.height)) {
    if (t < 0 || t >= this.width) return n.fill(0);
    for (let r = 0; r < this.height; r++) n[r] = this.data[r * this.width + t];
    return n;
  }
  clear() {
    (this.data.fill(0), this.grainData.fill(0.5));
  }
  cloneData() {
    const t = new Float32Array(this.data.length * 2);
    return (t.set(this.data, 0), t.set(this.grainData, this.data.length), t);
  }
  restoreData(t) {
    t.length === this.data.length * 2
      ? (this.data.set(t.subarray(0, this.data.length)),
        this.grainData.set(t.subarray(this.data.length)))
      : (this.data.set(t), this.grainData.fill(0.5));
  }
  applyBrush(t, n, r, a, o = 0.5, i = !1, s = 0.5) {
    const l = Math.ceil(r);
    for (let c = -l; c <= l; c++)
      for (let d = -l; d <= l; d++) {
        const p = Math.sqrt(d * d + c * c);
        if (p > r) continue;
        const f = p / r,
          b = o >= 1 ? 1 : Math.exp(-((f * f) / (2 * (1 - o * 0.9) * 0.15))),
          g = a * b;
        this.apply(t + d, n + c, g, i, s);
      }
  }
  applySpray(t, n, r, a, o = 0.3, i = !1, s = 0.5) {
    const l = Math.ceil(r * r * o);
    for (let c = 0; c < l; c++) {
      const d = Math.random() * Math.PI * 2,
        p = Math.random() * r,
        f = Math.round(Math.cos(d) * p),
        b = Math.round(Math.sin(d) * p);
      this.apply(t + f, n + b, a * (0.5 + Math.random() * 0.5), i, s);
    }
  }
  drawLine(t, n, r, a, o, i, s, l = "brush", c = !1, d = 0.3, p = 0.5) {
    const f = Math.abs(r - t),
      b = Math.abs(a - n),
      g = t < r ? 1 : -1,
      y = n < a ? 1 : -1;
    let x = f - b,
      A = t,
      M = n;
    const v = Math.max(f, b, 1),
      w = Math.max(1, Math.floor(o * 0.3));
    let R = 0;
    for (
      ;
      R % w === 0 &&
        (l === "spray"
          ? this.applySpray(A, M, o, i, d, c, p)
          : this.applyBrush(A, M, o, i, s, c, p)),
        R++,
        !(A === r && M === a);
    ) {
      const k = 2 * x;
      if ((k > -b && ((x -= b), (A += g)), k < f && ((x += f), (M += y)), R > v + 1)) break;
    }
  }
  applyHarmonicBrush(t, n, r, a, o, i, s, l, c = !1, d = 0.5) {
    this.applyBrush(t, n, r, a, o, c, d);
    const p = hs(n, l);
    for (let f = 2; f <= i + 1; f++) {
      const b = p * f;
      if (b > 2e4) break;
      const g = Rt(b, l),
        y = a * Math.pow(s, f - 1),
        x = Math.max(0, d - (f - 1) * 0.05);
      this.applyBrush(t, Math.round(g), Math.max(1, r * 0.7), y, o, c, x);
    }
  }
  applyNoiseBrush(t, n, r, a, o = !1, i = 0.5) {
    const s = Math.ceil(r);
    for (let l = -s; l <= s; l++)
      for (let c = -s; c <= s; c++) {
        const d = Math.sqrt(c * c + l * l);
        if (d > r) continue;
        const p = 1 - d / r,
          f = Math.max(0, Math.min(1, i + (Math.random() - 0.5) * 0.4));
        this.apply(t + c, n + l, a * p * Math.random(), o, f);
      }
  }
  applyFormantStamp(t, n, r, a, o, i = 8, s = !1, l = 0.5) {
    const c = {
        a: [800, 1150, 2900, 3900, 4950],
        e: [400, 1600, 2700, 3300, 4950],
        i: [350, 2e3, 2800, 3600, 4950],
        o: [450, 800, 2830, 3800, 4950],
        u: [325, 700, 2530, 3500, 4950]
      },
      d = [80, 90, 120, 130, 140],
      p = [1, 0.5, 0.3, 0.2, 0.15],
      g = hs(n, o) / 1500,
      y = c[r];
    for (let x = 0; x < y.length; x++) {
      const A = y[x] * g;
      if (A > 2e4 || A < 20) continue;
      const M = Rt(A, o),
        v = d[x] * Math.max(0.5, g),
        w = Math.max(2, Math.round(v / 20));
      for (let R = -i; R <= i; R++)
        for (let k = -w * 2; k <= w * 2; k++) {
          const I = Math.exp(-(k * k) / (2 * w * w)),
            E = Math.exp(-(R * R) / (2 * i * i));
          this.apply(t + R, Math.round(M) + k, a * p[x] * I * E, s, l);
        }
    }
  }
  copyRegion(t, n, r, a) {
    const o = new Float32Array(r * a),
      i = new Float32Array(r * a);
    for (let s = 0; s < a; s++) {
      const l = n + s;
      if (l < 0 || l >= this.height) continue;
      const c = Math.max(0, t),
        d = Math.min(this.width, t + r),
        p = Math.max(0, d - c);
      if (p <= 0) continue;
      const f = s * r + (c - t),
        b = l * this.width + c;
      (o.set(this.data.subarray(b, b + p), f), i.set(this.grainData.subarray(b, b + p), f));
    }
    return { data: o, grainData: i, width: r, height: a };
  }
  cutRegion(t, n, r, a) {
    const o = this.copyRegion(t, n, r, a);
    for (let i = 0; i < a; i++) {
      const s = n + i;
      if (s < 0 || s >= this.height) continue;
      const l = Math.max(0, t),
        c = Math.min(this.width, t + r),
        d = Math.max(0, c - l);
      if (d <= 0) continue;
      const p = s * this.width + l;
      (this.data.fill(0, p, p + d), this.grainData.fill(0.5, p, p + d));
    }
    return o;
  }
  prepareStampTransform(t, n) {
    return {
      safeScaleX: Math.max(0.05, Math.abs(n.scaleX)),
      safeScaleY: Math.max(0.05, Math.abs(n.scaleY)),
      flipMulX: n.flipX ? -1 : 1,
      flipMulY: n.flipY ? -1 : 1,
      cosR: Math.cos(-n.rotation),
      sinR: Math.sin(-n.rotation),
      srcCenterX: t.width / 2,
      srcCenterY: t.height / 2
    };
  }
  getStampBounds(t, n = {}) {
    const r = {
        scaleX: n.scaleX ?? 1,
        scaleY: n.scaleY ?? 1,
        rotation: n.rotation ?? 0,
        flipX: n.flipX ?? !1,
        flipY: n.flipY ?? !1
      },
      a = Math.cos(r.rotation),
      o = Math.sin(r.rotation),
      i = (t.width * Math.abs(r.scaleX)) / 2,
      s = (t.height * Math.abs(r.scaleY)) / 2,
      l = Math.max(1, Math.ceil(Math.abs(i * a) + Math.abs(s * o))),
      c = Math.max(1, Math.ceil(Math.abs(i * o) + Math.abs(s * a)));
    return { halfW: l, halfH: c, outW: l * 2, outH: c * 2 };
  }
  sampleStampTransformed(t, n, r, a, o) {
    const i = o ?? this.prepareStampTransform(t, a),
      s = n / i.safeScaleX,
      l = r / i.safeScaleY,
      c = i.flipMulX * s,
      d = i.flipMulY * l,
      p = c * i.cosR - d * i.sinR,
      f = c * i.sinR + d * i.cosR,
      b = p + i.srcCenterX,
      g = f + i.srcCenterY,
      y = this.sampleBilinear(t.data, t.width, t.height, b, g, 0),
      x = this.sampleBilinear(t.grainData, t.width, t.height, b, g, 0.5);
    return { amp: y, grain: x };
  }
  pasteStamp(t, n, r, a = 1, o = !1, i = {}) {
    const s = {
        scaleX: i.scaleX ?? 1,
        scaleY: i.scaleY ?? 1,
        rotation: i.rotation ?? 0,
        flipX: i.flipX ?? !1,
        flipY: i.flipY ?? !1
      },
      l = Math.cos(s.rotation),
      c = Math.sin(s.rotation),
      d = (r.width * Math.abs(s.scaleX)) / 2,
      p = (r.height * Math.abs(s.scaleY)) / 2,
      f = Math.max(1, Math.ceil(Math.abs(d * l) + Math.abs(p * c))),
      b = Math.max(1, Math.ceil(Math.abs(d * c) + Math.abs(p * l))),
      g = f * 2,
      y = b * 2,
      x = Math.floor(g / 2),
      A = Math.floor(y / 2),
      M = this.prepareStampTransform(r, s);
    for (let v = 0; v < y; v++)
      for (let w = 0; w < g; w++) {
        const R = w - x,
          k = v - A,
          I = this.sampleStampTransformed(r, R, k, s, M),
          E = I.amp,
          F = I.grain;
        E > 0.001 && this.apply(t - x + w, n - A + v, E * a, o, F);
      }
  }
  applySmudge(t, n, r, a, o, i, s = 0.5) {
    const l = Math.max(2, Math.ceil(r)),
      c = Math.max(0, t - l - 2),
      d = Math.max(0, n - l - 2),
      p = Math.min(this.width - 1, t + l + 2),
      f = Math.min(this.height - 1, n + l + 2),
      b = p - c + 1,
      g = f - d + 1,
      y = new Float32Array(b * g),
      x = new Float32Array(b * g);
    for (let M = 0; M < g; M++)
      for (let v = 0; v < b; v++) {
        const w = c + v,
          R = d + M;
        ((y[M * b + v] = this.get(w, R)), (x[M * b + v] = this.getGrain(w, R)));
      }
    const A = Math.max(0, Math.min(1, a));
    for (let M = 0; M < g; M++)
      for (let v = 0; v < b; v++) {
        const w = c + v,
          R = d + M,
          k = w - t,
          I = R - n,
          E = Math.sqrt(k * k + I * I);
        if (E > r) continue;
        const F = Math.pow(1 - E / Math.max(1, r), 2),
          L = v - o * (0.45 + A * 1.65) * F,
          B = M - i * (0.45 + A * 1.65) * F,
          O = this.sampleBilinear(y, b, g, L, B, 0),
          T = this.sampleBilinear(x, b, g, L, B, 0.5),
          _ = y[M * b + v],
          G = x[M * b + v],
          j = A * (0.35 + 0.65 * F);
        (this.set(w, R, _ * (1 - j) + O * j),
          this.setGrain(w, R, G * (1 - j * 0.8) + (T + s) * 0.5 * j * 0.8));
      }
  }
  applyDodgeBurn(t, n, r, a, o, i, s = 0.5) {
    const l = Math.max(1, Math.ceil(r));
    for (let c = -l; c <= l; c++)
      for (let d = -l; d <= l; d++) {
        const p = Math.sqrt(d * d + c * c);
        if (p > r) continue;
        const f = p / Math.max(1, r),
          b = o >= 1 ? 1 : Math.exp(-((f * f) / (2 * (1 - o * 0.9) * 0.16))),
          g = t + d,
          y = n + c,
          x = this.get(g, y),
          A = this.getGrain(g, y),
          M = a * b * 0.75,
          v = i ? x * (1 - M) : x + (1 - x) * M;
        (this.set(g, y, v), this.setGrain(g, y, A * 0.8 + s * 0.2));
      }
  }
  applyBlurSharpen(t, n, r, a, o, i) {
    const s = Math.max(1, Math.ceil(r)),
      l = Math.max(0, t - s - 2),
      c = Math.max(0, n - s - 2),
      d = Math.min(this.width - 1, t + s + 2),
      p = Math.min(this.height - 1, n + s + 2),
      f = d - l + 1,
      b = p - c + 1,
      g = new Float32Array(f * b),
      y = new Float32Array(f * b);
    for (let A = 0; A < b; A++)
      for (let M = 0; M < f; M++) {
        const v = l + M,
          w = c + A;
        ((g[A * f + M] = this.get(v, w)), (y[A * f + M] = this.getGrain(v, w)));
      }
    const x = Math.max(1, Math.round(1 + r * 0.15));
    for (let A = 0; A < b; A++)
      for (let M = 0; M < f; M++) {
        const v = l + M,
          w = c + A,
          R = v - t,
          k = w - n,
          I = Math.sqrt(R * R + k * k);
        if (I > r) continue;
        let E = 0,
          F = 0,
          L = 0;
        for (let j = -x; j <= x; j++)
          for (let N = -x; N <= x; N++) {
            const W = M + N,
              V = A + j;
            W < 0 || W >= f || V < 0 || V >= b || ((E += g[V * f + W]), (F += y[V * f + W]), L++);
          }
        const B = g[A * f + M],
          O = L > 0 ? E / L : B,
          T = L > 0 ? F / L : y[A * f + M],
          _ = Math.pow(1 - I / Math.max(1, r), 2),
          G = a * (0.25 + 0.75 * _);
        if (i) {
          const j = B - O,
            N = 0.4 + o * 0.9;
          this.set(v, w, Math.max(0, Math.min(1, B + j * G * N * 1.8)));
        } else
          (this.set(v, w, B * (1 - G) + O * G),
            this.setGrain(v, w, y[A * f + M] * (1 - G * 0.7) + T * G * 0.7));
      }
  }
  applyDelaySmear(t, n, r, a, o, i = !1, s = 0.5) {
    const l = Math.max(1, Math.ceil(r)),
      c = Math.max(2, Math.min(6, Math.round(2 + o * 4))),
      d = Math.max(1, Math.round(r * (0.5 + (1 - o) * 0.7)));
    for (let p = -l; p <= l; p++)
      for (let f = -l; f <= l; f++) {
        const b = Math.sqrt(f * f + p * p);
        if (b > r) continue;
        const g = t + f,
          y = n + p,
          x = this.get(g, y);
        if (x < 0.015) continue;
        const A = Math.pow(1 - b / Math.max(1, r), 2);
        for (let M = 1; M <= c; M++) {
          const v = g + M * d,
            w = x * a * A * Math.pow(0.68 - o * 0.12, M - 1);
          w < 0.002 || (i ? this.subtract(v, y, w * 0.75) : this.apply(v, y, w, !1, s));
        }
      }
  }
  applyThresholdBrush(t, n, r, a, o, i = !1, s = 0.5) {
    const l = Math.max(1, Math.ceil(r)),
      c = Math.max(0.02, Math.min(0.95, a));
    for (let d = -l; d <= l; d++)
      for (let p = -l; p <= l; p++) {
        const f = Math.sqrt(p * p + d * d);
        if (f > r) continue;
        const b = Math.pow(1 - f / Math.max(1, r), 2),
          g = t + p,
          y = n + d,
          x = this.get(g, y);
        if (i) {
          if (x > 0 && x < c) {
            const A = x + (c - x) * o * b * 0.8;
            (this.set(g, y, A), this.setGrain(g, y, this.getGrain(g, y) * 0.8 + s * 0.2));
          }
        } else if (x < c) {
          const A = x * Math.max(0, 1 - (0.9 + o * 0.9) * b);
          this.set(g, y, A);
        } else this.set(g, y, Math.min(1, x + (x - c) * 0.08 * o * b));
      }
  }
  applySourceTrace(t, n, r, a, o, i, s, l, c, d = !1, p = 0.5) {
    if (!i.length || s <= 0 || l <= 0) return;
    const f = Math.max(1, Math.ceil(r)),
      b = (s - 1) / Math.max(1, this.width - 1),
      g = (l - 1) / Math.max(1, this.height - 1),
      y = (t / Math.max(1, this.width - 1)) * (s - 1);
    let x = 0,
      A = 0;
    const M = Math.max(1, Math.round(r * b * 1.8));
    for (let k = Math.max(0, Math.floor(y - M)); k <= Math.min(s - 1, Math.ceil(y + M)); k++) {
      const E = 0.7 + (c ? (c[k] ?? 0) : 0) * 0.9;
      for (let F = 0; F < l; F++) {
        const L = i[F * s + k] ?? 0;
        if (L <= 0.002) continue;
        const B = L * E;
        ((x += F * B), (A += B));
      }
    }
    const w = ((A > 1e-6 ? x / A : l * 0.5) / Math.max(1, l - 1)) * Math.max(1, this.height - 1),
      R = n - w;
    for (let k = -f; k <= f; k++)
      for (let I = -f; I <= f; I++) {
        const E = Math.sqrt(I * I + k * k);
        if (E > r) continue;
        const F = t + I,
          L = n + k,
          B = o >= 1 ? 1 : Math.exp(-((E / Math.max(1, r)) ** 2 / (2 * (1 - o * 0.88) * 0.18))),
          O = y + I * b * (0.75 + o * 0.7),
          T = (L - R) * g,
          _ = this.sampleBilinear(i, s, l, O, T, 0);
        if (_ <= 0.001) continue;
        const G = c ? (c[Math.max(0, Math.min(s - 1, Math.round(O)))] ?? 0) : 0,
          j = _ * a * (0.28 + 0.72 * B) * (0.82 + G * 0.65),
          N = 1 - Math.max(0, Math.min(1, T / Math.max(1, l - 1))),
          W = Math.max(0, Math.min(1, p * 0.45 + N * 0.35 + G * 0.18));
        d ? this.subtract(F, L, j * 0.9) : this.apply(F, L, j, !1, W);
      }
  }
  applyMorph(t, n, r, a, o, i, s) {
    const l = Math.max(2, Math.ceil(r)),
      c = Math.max(0, t - l - 2),
      d = Math.max(0, n - l - 2),
      p = Math.min(this.width - 1, t + l + 2),
      f = Math.min(this.height - 1, n + l + 2),
      b = p - c + 1,
      g = f - d + 1,
      sz = b * g;
    let sc = this._morphScratch;
    if (!sc || sc.cap < sz) {
      sc = { cap: sz, y: new Float32Array(sz), x: new Float32Array(sz) };
      this._morphScratch = sc;
    }
    const y = sc.y,
      x = sc.x,
      W = this.width,
      D = this.data,
      GD = this.grainData;
    for (let M = 0; M < g; M++) {
      const sr = (d + M) * W + c,
        dr = M * b;
      for (let v = 0; v < b; v++) {
        y[dr + v] = D[sr + v];
        x[dr + v] = GD[sr + v];
      }
    }
    const A = Math.max(0, Math.min(1, a)),
      r2 = r * r,
      invR = 1 / Math.max(1, r),
      bm1 = b - 1,
      gm1 = g - 1;
    for (let M = 0; M < g; M++) {
      const R = d + M,
        I = R - n,
        I2 = I * I,
        dstRow = R * W;
      for (let v = 0; v < b; v++) {
        const w = c + v,
          k = w - t,
          d2 = k * k + I2;
        if (d2 > r2) continue;
        const F = 1 - Math.sqrt(d2) * invR,
          L = F * F;
        let B = v,
          O = M;
        if (o === "push") ((B = v - i * A * L), (O = M - s * A * L));
        else if (o === "pinch" || o === "bloat") {
          const G = o === "pinch" ? 1 + A * L * 0.9 : 1 - A * L * 0.6,
            j = Math.max(0.15, G);
          ((B = k * j + t - c), (O = I * j + n - d));
        } else if (o === "twirlCW" || o === "twirlCCW") {
          const j = (o === "twirlCW" ? -1 : 1) * A * L * 1.5,
            N = Math.cos(-j),
            C = Math.sin(-j);
          ((B = k * N - I * C + t - c), (O = k * C + I * N + n - d));
        }
        let T = 0,
          _ = 0.5;
        if (B >= 0 && B < b && O >= 0 && O < g) {
          const sx = B | 0,
            sy = O | 0,
            sx1 = sx < bm1 ? sx + 1 : bm1,
            sy1 = sy < gm1 ? sy + 1 : gm1,
            fx = B - sx,
            fy = O - sy,
            w00 = (1 - fx) * (1 - fy),
            w10 = fx * (1 - fy),
            w01 = (1 - fx) * fy,
            w11 = fx * fy,
            r0 = sy * b,
            r1 = sy1 * b;
          T = y[r0 + sx] * w00 + y[r0 + sx1] * w10 + y[r1 + sx] * w01 + y[r1 + sx1] * w11;
          _ = x[r0 + sx] * w00 + x[r0 + sx1] * w10 + x[r1 + sx] * w01 + x[r1 + sx1] * w11;
        }
        const idx = dstRow + w;
        D[idx] = T < 0 ? 0 : T > 1 ? 1 : T;
        GD[idx] = _ < 0 ? 0 : _ > 1 ? 1 : _;
      }
    }
  }
}
// Melodic owns note construction, tuning and project persistence. Wheel asks for data.
function generateMelodicDiscovery(tuning = undefined, random = Math.random) {
  // The wheel is independent from the Main Room grid; all native Melodic tunings
  // (including BP's tritave) participate in discovery. An explicit request wins.
  const supported = Object.keys(HEe);
  const chosenTuning =
    typeof tuning === "string" && Object.prototype.hasOwnProperty.call(HEe, tuning)
      ? tuning
      : supported[Math.floor(random() * supported.length)];
  const composer = cR(4);
  composer.tuning = chosenTuning;
  composer.repetitionModel = am(chosenTuning);
  composer.pitchLines = sR(chosenTuning, composer.baseHz);
  composer.pitchSteps = WS(composer.pitchLines, composer.baseHz);
  composer.tracks = composer.tracks
    .slice(1, 2)
    .map((track) => ({ ...track, patternPresetId: "patternA" }));
  composer.selectedTrackId = composer.tracks[0].id;
  composer.activeTrackIds = [composer.selectedTrackId];
  composer.compositionPresetId = "discovery";
  let line = Math.floor(composer.pitchLines.length / 2);
  for (let step = 0; step < composer.bars * composer.stepsPerBar;) {
    const length = [1, 2, 3, 4][Math.floor(random() * 4)];
    line = Math.max(
      0,
      Math.min(composer.pitchLines.length - 1, line + Math.floor(random() * 7) - 3)
    );
    if (step === 0 || random() > 0.25)
      composer.notes.push(
        Fi(composer, {
          trackId: composer.selectedTrackId,
          channelIndex: line,
          startUnit: step,
          durationUnits: Math.min(length * 0.85, composer.bars * composer.stepsPerBar - step),
          velocity: 0.5 + random() * 0.35,
          fadeInUnits: 0.04,
          fadeOutUnits: 0.12
        })
      );
    step += length;
  }
  return {
    composer: $n(composer),
    patternVariants: aB(composer),
    patternLinks: nB(composer.activeTrackIds)
  };
}
