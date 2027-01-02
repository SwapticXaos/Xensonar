/**
 * Spectral Forge — Listening-Mode Profiles & Acoustic Body Models
 *
 * Part of js-010-main-bundle. Declares the canonical listening-mode catalog
 * (Dieter, HarmonicXplorE, Antonia, Bert, Cecilia, Emilia, Fractalia, Gahjer,
 * Holgriot, Ingor, Passage Implant) and carrier body model contracts.
 */

/* xen-lazy:canonical */
/* xen-lazy:canonical */
const DM = new Map();
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
/** A small store: one state object, replaced by patches, that components can subscribe to.
 * @template State
 * @param {(set: import('../../ts/forge/forgeWorkspace').StoreSet<State>, get: () => State) => State} e
 * @returns {import('../../ts/forge/forgeWorkspace').Store<State>} */
function KLe(e) {
  let /** @type {any} */ t;
  const n = new Set(),
    r = () => t,
    a = (/** @type {import('../../ts/forge/forgeWorkspace').StorePatch<State>} */ s, l = !1) => {
      const c = typeof s == "function" ? s(t) : s,
        d = l ? c : Object.assign({}, t, c);
      Object.is(d, t) || ((t = d), n.forEach((p) => p()));
    },
    o = (s) => (n.add(s), () => n.delete(s));
  t = e(a, r);
  function i(s) {
    const l = s ?? ((c) => c);
    return P.useSyncExternalStore(
      o,
      () => l(t),
      () => l(t)
    );
  }
  return ((i.getState = r), (i.setState = a), (i.subscribe = o), i);
}
// TS-MOD-21 & TS-MOD-25: Carrier-donor transfer macro profiles, V2 freshness DAG,
// render eligibility & state reducers live in src/ts/runtime/carrierBodyProfiles.ts.
const {
  DEFAULT_DONOR_USE_MODE: $Le,
  DONOR_USE_MODE_LABELS: XLe,
  isRawTextureOverlayMode: YLe,
  DEFAULT_TRANSFER_MACRO_AXES: Bp,
  clampUnit: br,
  lerp: ZLe,
  sampleCurveLinear: jQ,
  resampleUnitCurve: eBe,
  createInitialFreshnessState: nBe
} = __XenTs_carrierBodyProfiles;
function U1(/** @type {number[]} */ e) {
  const t = Dx(),
    n = Math.max(96, e.length * 32),
    a = eBe(e, n).map((o) => ZLe(-1, 1, o));
  return (
    (t.deformation.resolution = n),
    (t.deformation.curve = [...a]),
    (t.deformation.interior = [...a]),
    (t.edgeHandles.left = a[0] ?? 0),
    (t.edgeHandles.right = a[a.length - 1] ?? 0),
    t.targetSlots?.["dynamic-fade"] &&
      ((t.targetSlots["dynamic-fade"].deformation.resolution = n),
      (t.targetSlots["dynamic-fade"].deformation.curve = [...a]),
      (t.targetSlots["dynamic-fade"].deformation.interior = [...a]),
      (t.targetSlots["dynamic-fade"].edgeHandles.left = a[0] ?? 0),
      (t.targetSlots["dynamic-fade"].edgeHandles.right = a[a.length - 1] ?? 0)),
    t
  );
}
function K1(/** @type {import('../../ts/runtime/localFieldCurves').LocalFieldState} */ e, /** @type {number} */ t) {
  const n = gc(e, 192).resolved,
    r = br(t) * Math.max(0, n.length - 1),
    a = jQ(n, r);
  return br((a + 1) * 0.5);
}
function tBe() {
  return {
    carrierFidelity: U1([0, 0.08, 0.24, 0.58, 0.84, 1]),
    donorLoad: U1([0, 0.04, 0.18, 0.42, 0.72, 1]),
    materialFocus: U1([0, 0.14, 0.36, 0.58, 0.82, 1]),
    leakProtection: U1([0, 0.18, 0.4, 0.68, 0.9, 1])
  };
}
const JS = (e) => __XenTs_carrierBodyProfiles.resolveTransferProfile(e, K1, tBe);
/* xen-lazy:lab */

/* xen-lazy:lab */
const {
  markCarrierV2Dirty: uBe,
  markDonorV2Dirty: dBe,
  beginCarrierSkeletonBuild: mBe,
  finishCarrierSkeletonBuild: pBe,
  failCarrierSkeletonBuild: hBe,
  beginDonorAnalysisBuild: fBe,
  finishDonorAnalysisBuild: gBe,
  failDonorAnalysisBuild: bBe,
  beginDonorAtlasBuild: yBe,
  finishDonorAtlasBuild: SBe,
  failDonorAtlasBuild: vBe,
  beginGestaltFieldBuild: ABe,
  finishGestaltFieldBuild: xBe,
  failGestaltFieldBuild: MBe,
  beginMaterialFieldBuild: wBe,
  finishMaterialFieldBuild: RBe,
  failMaterialFieldBuild: CBe,
  beginMaterialAllocationBuild: kBe,
  finishMaterialAllocationBuild: PBe,
  failMaterialAllocationBuild: IBe,
  beginBindingBuild: EBe,
  finishBindingBuild: FBe,
  failBindingBuild: TBe,
  recomputeV2Eligibility: LBe,
  setV2DonorUseMode: NBe
} = __XenTs_carrierBodyProfiles;
const BBe = (e, t) => __XenTs_carrierBodyProfiles.applyV2TransferPreset(e, t, JS),
  DBe = (e, t) => __XenTs_carrierBodyProfiles.applyV2TransferMacroAxes(e, t, JS);
function VQ() {
  return {
    skeleton: null,
    summary: null,
    continuityGraph: null,
    continuitySummary: null,
    donorAnchors: [],
    donorTensor: null,
    donorSummary: null,
    donorAtlas: null,
    donorAtlasSummary: null,
    gestaltField: null,
    gestaltFieldSummary: null,
    materialField: null,
    materialFieldSummary: null,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    bindingPreview: [],
    bindingSummary: null,
    overlayVisible: !1,
    continuityOverlayVisible: !1,
    bindingOverlayVisible: !1,
    busy: "none",
    transferPresetId: "carrier_strict",
    transferMacroAxes: { ...Bp },
    transferProfile: JS({ presetId: "carrier_strict", macro: Bp }),
    donorUseMode: $Le,
    freshness: nBe()
  };
}
function OBe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ e) {
  const t = (n) => {
    e((r) => ({ carrierDonorV2: n(r.carrierDonorV2) }));
  };
  return {
    setCarrierDonorV2Patch: (n) => t((r) => ({ ...r, ...(typeof n == "function" ? n(r) : n) })),
    resetCarrierDonorV2State: () => e({ carrierDonorV2: VQ() }),
    markCarrierV2Dirty: (n, r = "Workbench has changed.") => t((a) => uBe(a, n, r)),
    markDonorV2Dirty: (n, r = "Donor source has changed.") => t((a) => dBe(a, n, r)),
    beginCarrierSkeletonBuild: (n) => t((r) => mBe(r, n)),
    finishCarrierSkeletonBuild: (n, r, a, o, i) => t((s) => pBe(s, n, r, a, o, i)),
    failCarrierSkeletonBuild: (n) => t((r) => hBe(r, n)),
    beginDonorAnalysisBuild: (n) => t((r) => fBe(r, n)),
    finishDonorAnalysisBuild: (n, r, a, o) => t((i) => gBe(i, n, r, a, o)),
    failDonorAnalysisBuild: (n) => t((r) => bBe(r, n)),
    beginDonorAtlasBuild: () => t((n) => yBe(n)),
    finishDonorAtlasBuild: (n, r) => t((a) => SBe(a, n, r)),
    failDonorAtlasBuild: (n) => t((r) => vBe(r, n)),
    beginGestaltFieldBuild: () => t((n) => ABe(n)),
    finishGestaltFieldBuild: (n, r) => t((a) => xBe(a, n, r)),
    failGestaltFieldBuild: (n) => t((r) => MBe(r, n)),
    beginMaterialFieldBuild: () => t((n) => wBe(n)),
    finishMaterialFieldBuild: (n, r) => t((a) => RBe(a, n, r)),
    failMaterialFieldBuild: (n) => t((r) => CBe(r, n)),
    beginMaterialAllocationBuild: () => t((n) => kBe(n)),
    finishMaterialAllocationBuild: (n, r) => t((a) => PBe(a, n, r)),
    failMaterialAllocationBuild: (n) => t((r) => IBe(r, n)),
    beginBindingBuild: () => t((n) => EBe(n)),
    finishBindingBuild: (n, r) => t((a) => FBe(a, n, r)),
    failBindingBuild: (n) => t((r) => TBe(r, n)),
    recomputeCarrierDonorV2Eligibility: () => t((n) => LBe(n)),
    setCarrierDonorTransferPreset: (n) => t((r) => BBe(r, n)),
    setCarrierDonorTransferMacroAxes: (n) => t((r) => DBe(r, n)),
    setCarrierDonorV2DonorUseMode: (n) => t((r) => NBe(r, n))
  };
}
const _Be = { carrierTrace: !0, ordered: !0, body: !0, residual: !0, transient: !0, composite: !0 };
function wE() {
  return { ..._Be };
}
function RE(e = "No timbre extracted for the Embodiment Room yet.") {
  return { stage: "donor_missing", freshness: "clean", message: e, lastUpdatedAt: null };
}
function zBe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ e) {
  return {
    setActiveMediatedBody: (t) => e({ activeMediatedBody: t }),
    setSpectralEmbodimentSourceAsset: (t) => e({ spectralEmbodimentSourceAsset: t }),
    setEmbodimentField: (t, n = t ? "ready" : "missing", r) =>
      e((a) => ({
        embodimentField: t,
        embodimentStatus: n,
        embodimentMessage:
          r ?? (t ? "Embodiment space ready." : "No embodiment space has been built yet."),
        embodimentPipelineState:
          n === "error"
            ? {
                ...a.embodimentPipelineState,
                stage: "error",
                freshness: "stale",
                message: r ?? "Embodiment space could not be constructed.",
                lastUpdatedAt: Date.now()
              }
            : a.embodimentPipelineState
      })),
    setEmbodimentStatus: (t, n) =>
      e((r) => ({
        embodimentStatus: t,
        embodimentMessage: n ?? r.embodimentMessage,
        embodimentPipelineState:
          t === "error"
            ? {
                ...r.embodimentPipelineState,
                stage: "error",
                freshness: "stale",
                message: n ?? r.embodimentPipelineState.message,
                lastUpdatedAt: Date.now()
              }
            : r.embodimentPipelineState
      })),
    setEmbodimentLayersVisibility: (t) =>
      e((n) => ({ embodimentLayersVisibility: { ...n.embodimentLayersVisibility, ...t } })),
    setEmbodimentPipelineState: (t) =>
      e((n) => ({
        embodimentPipelineState: {
          ...n.embodimentPipelineState,
          ...(typeof t == "function" ? t(n.embodimentPipelineState) : t)
        }
      })),
    clearEmbodimentField: () =>
      e({
        embodimentField: null,
        embodimentStatus: "missing",
        embodimentMessage: "No embodiment space has been built yet.",
        embodimentLayersVisibility: wE(),
        embodimentPipelineState: RE("No embodiment space has been built yet.")
      }),
    resetEmbodimentPipeline: () =>
      e({
        embodimentField: null,
        embodimentStatus: "missing",
        embodimentMessage: "No embodiment space has been built yet.",
        embodimentLayersVisibility: wE(),
        embodimentPipelineState: RE()
      })
  };
}
// TS-MOD-21: Deterministic hashing, rounding & default machine params.
const {
  stableStringify: Ti,
  fnv1aHash36: jBe,
  djb31Hash36: da,
  round3: _n,
  formatFixed4: IO,
  withDefaultMachineParams: pp
} = __XenTs_carrierBodyProfiles;
/** @type {any[]} */
const WQ = [
    {
      id: "legacy-supernote-5.69",
      label: "5.69 Legacy · Archive",
      shortLabel: "5.69 Legacy",
      family: "legacy-direct-segment-machine",
      sourceBranches: ["5.69"],
      bodySourceModes: ["legacy_direct", "neutral_pigment"],
      antiBurstStrategy: "direct-segment-supernote",
      rootFollowRoute: "synthetic-root-follow-plan",
      materialRoute: "rendered-material-body",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0,
        "abc-root-comparison": !0
      },
      defaultParams: pp({
        maxVoices: 220,
        maxLines: 220,
        fadeInBeats: 0,
        fadeOutBeats: 0,
        densityCompression: 0.08,
        safetyMode: "frei"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "5.69 Legacy: older direct carrier-to-synth reading. Remains resolvable for legacy projects but is not the active Antonia listening mode.",
      guardrail:
        "Do not route this back as active Antonia; active Antonia is the Branch-A line-body interpretation."
    },
    {
      id: "raw-darkpsy-oscillator",
      label: "Raw Oscillator",
      shortLabel: "Darkpsy Direct",
      family: "raw-oscillator-direct-machine",
      sourceBranches: ["5.69", "new-integral"],
      bodySourceModes: ["raw_oscillator"],
      antiBurstStrategy: "raw-oscillator-direct",
      rootFollowRoute: "raw-loop-track-synth-body",
      materialRoute: "raw-loop-track-synth-body",
      targetSupport: {
        "loop-track-direct-export": !0,
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0
      },
      defaultParams: pp({
        maxVoices: 64,
        maxLines: 128,
        fadeInBeats: 0.01,
        fadeOutBeats: 0.04,
        densityCompression: 0.18,
        localFieldDepth: 0.22,
        stretchElasticity: 0.18,
        safetyMode: "frei"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Deliberately raw listening-mode send route without prior timbre extraction: abstract synth/darkpsy body directly into a loop track.",
      guardrail:
        "Do not treat a missing extracted donor as an error; raw_oscillator is its own aesthetic body source."
    },
    {
      id: "harmonic-xplore-direct-carrier",
      label: "HarmonicXplorE · Direct Body",
      shortLabel: "HarmonicXplorE",
      family: "harmonic-ratio-carrier-machine",
      sourceBranches: ["harmonic-xplore", "new-integral"],
      bodySourceModes: ["harmonic_xplore"],
      antiBurstStrategy: "harmonic-xplore-direct-carrier",
      rootFollowRoute: "harmonic-xplore-direct-carrier",
      materialRoute: "harmonic-xplore-direct-carrier",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0
      },
      defaultParams: pp({
        maxVoices: 18,
        maxLines: 64,
        maxWindows: 16,
        minVoiceDurationBeats: 0.24,
        fadeInBeats: 0.012,
        fadeOutBeats: 0.09,
        densityCompression: 0.22,
        energyThreshold: 0.04,
        clusterMergeStrength: 0.18,
        microOffsetStrength: 0.08,
        localFieldDepth: 0.28,
        stretchElasticity: 0.22,
        headroomDb: -10,
        safetyMode: "frei"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "HarmonicXplorE Direct: alien ratio/geometry carrier as its own timbre renderer. Includes deterministic resonator/scatter/metallic profiles without new machine IDs and may reshape legacy synth residue without touching the main-room hot path or Wave Starter counts.",
      guardrail:
        "Search space: do not canonize existing Synth Lab beep bodies. This mode may sound substantially different, but it does not claim to be the final Carrier solution."
    },
    {
      id: "spektral-synthese-body",
      label: "Spectral Synthesis · Image Body",
      shortLabel: "Spectral Synthesis",
      family: "harmonic-ratio-carrier-machine",
      sourceBranches: ["harmonic-xplore", "new-integral"],
      bodySourceModes: ["harmonic_xplore", "spektral_synthese"],
      antiBurstStrategy: "harmonic-xplore-direct-carrier",
      rootFollowRoute: "harmonic-xplore-direct-carrier",
      materialRoute: "harmonic-xplore-direct-carrier",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0
      },
      defaultParams: pp({
        maxVoices: 18,
        maxLines: 64,
        maxWindows: 16,
        minVoiceDurationBeats: 0.24,
        fadeInBeats: 0.012,
        fadeOutBeats: 0.09,
        densityCompression: 0.22,
        energyThreshold: 0.04,
        clusterMergeStrength: 0.18,
        microOffsetStrength: 0.08,
        localFieldDepth: 0.28,
        stretchElasticity: 0.22,
        headroomDb: -10,
        safetyMode: "frei"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Spectral Synthesis reads the painting as compact image descriptors and uses them to modulate the HarmonicXplorE direct body. Goal: stronger image differentiation without the rendering weight of Pure Dieter pixel rendering.",
      guardrail:
        "New interpretation, not a silent replacement for HarmonicXplorE or Pure Dieter. Descriptor parameters may create timbral variety, but must not imply automatic interpretation selection or black-box ML."
    },
    {
      id: "branch-a-line-traffic",
      label: "Antonia",
      shortLabel: "Antonia",
      family: "line-traffic-machine",
      sourceBranches: ["branch-a-5.80"],
      bodySourceModes: ["neutral_pigment", "audio_donor"],
      antiBurstStrategy: "traffic-line-shaping",
      rootFollowRoute: "synthetic-root-follow-plan",
      materialRoute: "rendered-material-body",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0,
        "abc-root-comparison": !0
      },
      defaultParams: pp({
        maxVoices: 96,
        maxLines: 144,
        maxWindows: 40,
        fadeInBeats: 0.025,
        fadeOutBeats: 0.07,
        densityCompression: 0.46,
        microOffsetStrength: 0.34,
        localFieldDepth: 0.34
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Antonia: Branch-A line-body/FM-polytrace reading as the only active Antonia listening mode. Its sound surface must not be replaced by 5.69 Legacy, Bert, or Cecilia.",
      guardrail:
        "Keep exactly one Antonia active: Branch A is Antonia; 5.69 Legacy remains archive material and must not return as a second or supposedly real Antonia."
    },
    {
      id: "branch-b573-synth-window",
      label: "B · B_5.73 Synth Window",
      shortLabel: "B_5.73 Stretch",
      family: "synth-window-machine",
      sourceBranches: ["branch-b-5.73", "branch-c-5.87-reconstruction"],
      bodySourceModes: ["neutral_pigment", "audio_donor"],
      antiBurstStrategy: "b573-synth-window-body",
      rootFollowRoute: "synthetic-root-follow-plan",
      materialRoute: "rendered-material-body",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0,
        "abc-root-comparison": !0
      },
      defaultParams: pp({
        maxVoices: 72,
        maxLines: 96,
        maxWindows: 28,
        minVoiceDurationBeats: 0.32,
        fadeInBeats: 0.055,
        fadeOutBeats: 0.14,
        densityCompression: 0.62,
        clusterMergeStrength: 0.58,
        localFieldDepth: 0.82,
        stretchElasticity: 0.78,
        safetyMode: "ausgewogen"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Reproducible B_5.73 Root Follow reading: dense carrier columns are read as stretchable synthetic window voices with localField curves.",
      guardrail:
        "Must not be confused with the rougher material-body listening mode or the C interval body."
    },
    {
      id: "branch-c-interval-body",
      label: "C · Interval Body",
      shortLabel: "C Body",
      family: "interval-body-machine",
      sourceBranches: ["branch-c-5.84", "branch-c-5.87"],
      bodySourceModes: ["neutral_pigment", "audio_donor"],
      antiBurstStrategy: "interval-window-body",
      rootFollowRoute: "synthetic-root-follow-plan",
      materialRoute: "rendered-material-body",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0,
        "abc-root-comparison": !0
      },
      defaultParams: pp({
        maxVoices: 48,
        maxLines: 72,
        maxWindows: 24,
        minVoiceDurationBeats: 0.48,
        fadeInBeats: 0.075,
        fadeOutBeats: 0.18,
        densityCompression: 0.72,
        clusterMergeStrength: 0.72,
        localFieldDepth: 0.7,
        stretchElasticity: 0.66,
        safetyMode: "streng"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Interval-window body: dense time-frequency zones are read as a few longer role/window voices before note formation.",
      guardrail:
        "C must not absorb B_5.73; identical window terminology does not imply the same machine."
    }
  ],
  AR = [
    {
      id: "raw-darkpsy-direkt",
      machineId: "raw-darkpsy-oscillator",
      label: "Darkpsy Raw Direct",
      source: "new-integral",
      params: { maxVoices: 64, maxLines: 128, localFieldDepth: 0.18, densityCompression: 0.16 },
      intendedCarrierUse:
        "Send listening mode directly to Root Follow Loop, Material Track or Loop Track without timbre extraction."
    },
    {
      id: "harmonic-xplore-prime-direct",
      machineId: "harmonic-xplore-direct-carrier",
      label: "Prime Skeleton Direct",
      source: "harmonic-xplore",
      bodySourceMode: "harmonic_xplore",
      params: {
        maxVoices: 18,
        maxLines: 64,
        safetyMode: "frei",
        headroomDb: -10,
        densityCompression: 0.18
      },
      intendedCarrierUse:
        "HarmonicXplorE as its own ratio body: not just a preset lens, but a directly rendered carrier sound body."
    },
    {
      id: "a-linienverkehr-standard",
      machineId: "branch-a-line-traffic",
      label: "Antonia Line-Body Standard",
      source: "branch-a",
      params: { maxLines: 144, microOffsetStrength: 0.34, densityCompression: 0.46 },
      intendedCarrierUse:
        "Active Antonia interpretation with audible line contour and dense onset distribution."
    },
    {
      id: "b573-stretch-standard",
      machineId: "branch-b573-synth-window",
      label: "B_5.73 Stretch Standard",
      source: "branch-b-5.73",
      params: {
        maxWindows: 28,
        localFieldDepth: 0.82,
        stretchElasticity: 0.78,
        densityCompression: 0.62
      },
      intendedCarrierUse: "The reproduced B_5.73 synth-window conversion."
    },
    {
      id: "b573-neutral-pigment-stretch",
      machineId: "branch-b573-synth-window",
      label: "B_5.73 Neutral-Pigment Stretch",
      bodySourceMode: "neutral_pigment",
      source: "branch-b-5.82",
      params: {
        maxWindows: 28,
        localFieldDepth: 0.82,
        stretchElasticity: 0.78,
        densityCompression: 0.62
      },
      intendedCarrierUse:
        "B_5.73 synth window with a neutral pigment stub: no audio donor is assumed or implied."
    },
    {
      id: "c-intervallkoerper-standard",
      machineId: "branch-c-interval-body",
      label: "C Interval-Body Standard",
      source: "branch-c",
      params: {
        maxWindows: 24,
        localFieldDepth: 0.7,
        stretchElasticity: 0.66,
        densityCompression: 0.72
      },
      intendedCarrierUse: "Dense carrier fields as a few longer interval-window voices."
    }
  ];
WQ.push({
  ...WQ.find((e) => e.id === "branch-c-interval-body"),
  id: "emilia-nodal-carrier",
  label: "Emilia · Nodal Timbre",
  shortLabel: "Emilia",
  family: "nodal-timbre-carrier",
  sourceBranches: ["nodal-coupled-modal-v1"],
  bodySourceModes: ["neutral_pigment"],
  rootFollowRoute: "rendered-material-body",
  materialRoute: "rendered-material-body",
  summary: "Nodal timbre carried by the spectral gesture",
  guardrail: "Carrier is the sole source of pitch, dynamics and timing; nodes provide timbre only."
});
WQ.push({
  ...WQ[WQ.length - 1],
  id: "fractalia-self-carrier",
  label: "Fractalia · Relational Instruments",
  shortLabel: "Fractalia",
  family: "fractal-self-carrier",
  sourceBranches: ["fractalia-self-fold-f1"],
  summary: "Draw a timbre instrument, then play another figure with it",
  guardrail: "Original Carrier pitch, timing and dynamics; no independent grain-window oscillator."
});
WQ.push({
  ...WQ[WQ.length - 1],
  id: "rich-transfer-carrier",
  label: "Passage Implant · Passage × Carrier",
  shortLabel: "Passage Implant",
  family: "rich-transfer-carrier",
  sourceBranches: ["rich-transfer-v1"],
  summary:
    "Keeps a living audio passage’s texture, transients and formants while implanting the Carrier skeleton.",
  guardrail: "Living passage audio fused with Carrier skeleton; rendered in the workshop."
});
for (const __v of __ForgeVoices.spec.ids) {
  const __e = __ForgeVoices.spec.engines[__v];
  WQ.push({
    ...WQ[WQ.length - 1],
    id: __e.machineId,
    label: __e.title,
    shortLabel: __e.label,
    family: "forge-voice-" + __v,
    sourceBranches: ["forge-voice-" + __v + "-v1"],
    summary: __e.summary,
    guardrail:
      "Carrier supplies pitch, timing and dynamics; the heard PCM is rendered in the workshop."
  });
}
const EO = new Map(WQ.map((e) => [e.id, e]));
function HBe() {
  return WQ.filter((e) => e.id !== "legacy-supernote-5.69").map((e) => ({
    ...e,
    defaultParams: { ...e.defaultParams },
    targetSupport: { ...e.targetSupport },
    bodySourceModes: [...e.bodySourceModes],
    sourceBranches: [...e.sourceBranches]
  }));
}
/** Carrier body machine by id; an unknown id gives the interval body.
 * @param {string} e @returns {NonNullable<ReturnType<typeof EO.get>>} */
function mo(e) {
  return /** @type {any} */ (EO.get(e) ?? EO.get("branch-c-interval-body"));
}
function qQ(e, t) {
  const n = mo(e);
  return VBe({ ...n.defaultParams, ...(t ?? {}) });
}
const VBe = __XenTs_carrierBodyProfiles.sanitizeMachineParams;
function QQ(e) {
  const t = mo(e.machineId),
    n = qQ(t.id, e.params),
    r =
      e.bodySourceMode && t.bodySourceModes.includes(e.bodySourceMode)
        ? e.bodySourceMode
        : t.bodySourceModes[0];
  return {
    machineId: t.id,
    bodySourceMode: r,
    antiBurstStrategy: t.antiBurstStrategy,
    rootFollowRoute: t.rootFollowRoute,
    materialRoute: t.materialRoute,
    paramsHash: WBe(n)
  };
}
const {
    hashMachineParams: WBe,
    resolveBodySourceModel: QBe
  } = __XenTs_carrierBodyProfiles,
  qBe = __XenTs_carrierBodyProfiles.buildNeutralPigmentDonorStub;
function hB(/** @type {string} */ e) {
  return mo(e).bodySourceModes[0];
}
function UQ(/** @type {string} */ e, t) {
  return mo(e).bodySourceModes.includes(t);
} /* P7.22: a virgin browser opens Forge in Emilia. An explicit listening
   selection remembered in this browser takes precedence; project snapshots
   subsequently restore their own complete carrier selection as before. */
const __ForgePreferredListeningKey = "xensonar:forge:preferred-listening-machine:v1";
function KQ() {
  let e = "emilia-nodal-carrier";
  try {
    if (typeof window !== "undefined") {
      const remembered = window.localStorage.getItem(__ForgePreferredListeningKey);
      if (remembered && EO.has(remembered)) e = remembered;
    }
  } catch {} // Private mode or forbidden storage must not block Forge startup.
  const t = hB(e);
  return {
    version: "carrier-integral-selection-v1",
    machineId: e,
    bodySourceMode: t,
    presetId: fB(e),
    paramsPatch: {},
    updatedAt: null,
    source: "default"
  };
}
function fB(/** @type {string} */ e) {
  return AR.find((t) => t.machineId === e)?.id ?? null;
}
function UBe(e) {
  return AR.find((t) => t.id === e)?.params ?? {};
}
function F0(e, t) {
  const n = t ?? KQ(),
    r = e?.machineId ?? n.machineId,
    a = mo(r),
    o = e?.bodySourceMode ?? n.bodySourceMode,
    i = UQ(a.id, o) ? o : hB(a.id),
    s = e?.presetId ?? n.presetId,
    l = AR.some((c) => c.id === s && c.machineId === a.id) ? s : fB(a.id);
  return {
    version: "carrier-integral-selection-v1",
    machineId: a.id,
    bodySourceMode: i,
    presetId: l,
    paramsPatch: { ...(e?.paramsPatch ?? n.paramsPatch ?? {}) },
    updatedAt: typeof e?.updatedAt == "number" ? e.updatedAt : n.updatedAt,
    source: e?.source ?? n.source
  };
}
function $Q(/** @type {import('../../ts/forge/forgeWorkspace').CarrierIntegralSelection} */ e, t) {
  const n = t.machineId ?? e.machineId,
    r = n !== e.machineId,
    a = mo(n),
    o = t.bodySourceMode ? t.bodySourceMode : r ? hB(a.id) : e.bodySourceMode,
    i = t.presetId !== void 0 ? t.presetId : r ? fB(a.id) : e.presetId,
    s = t.paramsPatch !== void 0 ? { ...t.paramsPatch } : r ? {} : { ...e.paramsPatch };
  return F0(
    {
      ...e,
      machineId: a.id,
      bodySourceMode: o,
      presetId: i,
      paramsPatch: s,
      updatedAt: Date.now(),
      source: t.source ?? "user"
    },
    e
  );
}
function ZS(e) {
  return qQ(e.machineId, { ...UBe(e.presetId), ...e.paramsPatch });
}
// TS-MOD-21: Reader settings & Synth-Lab timbre body profiles live in carrierBodyProfiles.ts.
const {
    resolveReaderBranchKind: gB,
    resolveReaderSettings: xR,
    SYNTH_LAB_PRESETS: bB,
    createDefaultSynthLabState: JQ,
    sanitizeSynthLabState: Rg,
    resolveSynthLabParams: MR,
    isSynthLabParamExtreme: lo
  } = __XenTs_carrierBodyProfiles,
  yB = __XenTs_carrierBodyProfiles.buildSynthLabTimbreProfile,
  $Be = [
    { label: "Vowel · P1.2", params: {} },
    {
      label: "Soft U",
      params: { vowel: 4, formantShift: -2, breath: 0.15, vibratoCents: 24, presence: 0.25 }
    },
    {
      label: "Bright E",
      params: { vowel: 1, formantShift: 2, breath: 0.04, vibratoCents: 36, presence: 0.7 }
    },
    {
      label: "Breathy Voice",
      params: { vowel: 0.3, breath: 0.18, vibratoCents: 20, humanize: 0.5, presence: 0.35 }
    }
  ];
// TS-MOD-17: HarmonicXplorE series math, profile catalog, register folding &
// oscillator bank live in src/ts/runtime/harmonicXploreLens.ts (__XenTs_harmonicXploreLens).
const SB = __XenTs_harmonicXploreLens.HARMONIC_XPLORE_PROFILES,
  {
    resolveHarmonicXploreProfile: mc,
    buildHarmonicXploreDescriptor: eU,
    createDefaultHarmonicXploreSelection: wR,
    sanitizeHarmonicXploreSelection: oi,
    patchHarmonicXploreSelection: tU,
    migrateLegacyHarmonicXploreSelection: NM,
    formatHarmonicXploreSummary: rU
  } = __XenTs_harmonicXploreLens,
  RR = (e) => __XenTs_harmonicXploreLens.buildHarmonicXploreRenderConfig(e, MR(e.synthLab)),
  nU = __XenTs_harmonicXploreLens.buildHarmonicXploreWaveOscillatorBank;
function aU() {
  return KQ();
}
function oU() {
  return JQ();
}
function iU() {
  return wR();
}
function hDe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ e) {
  return {
    setCarrierIntegralSelection: (t) => {
      __f333Stop();
      e((n) => ({
        ...__f333Idle(),
        sourcePreviewMode: "forge",
        carrierIntegralSelection: $Q(n.carrierIntegralSelection, t)
      }));
    },
    resetCarrierIntegralSelection: () => e({ carrierIntegralSelection: aU() }),
    setCarrierIntegralSynthLab: (t) => {
      __f333Stop();
      return e((n) => ({
        ...__f333Idle(),
        carrierIntegralSynthLab: Rg(
          {
            ...n.carrierIntegralSynthLab,
            ...t,
            paramsPatch:
              t.paramsPatch !== void 0
                ? { ...t.paramsPatch }
                : { ...n.carrierIntegralSynthLab.paramsPatch },
            updatedAt: Date.now(),
            source: t.source ?? "user"
          },
          n.carrierIntegralSynthLab
        )
      }));
    },
    resetCarrierIntegralSynthLab: () => e({ carrierIntegralSynthLab: oU() }),
    setCarrierIntegralHarmonicXplore: (t) =>
      e((n) => ({ carrierIntegralHarmonicXplore: tU(n.carrierIntegralHarmonicXplore, t) })),
    resetCarrierIntegralHarmonicXplore: () => e({ carrierIntegralHarmonicXplore: iU() })
  };
}
// TS-MOD-21: Forge brush tool defaults & normalization live in carrierBodyProfiles.ts.
const {
    createDefaultBrushProfile: qa,
    createDefaultBrushProfiles: AB,
    mergeBrushProfile: qr
  } = __XenTs_carrierBodyProfiles,
  CR = __XenTs_carrierBodyProfiles.normalizeBrushProfiles,
  gDe = CR;
/** @returns {import('../../ts/forge/projectSnapshot').ProjectSnapshot} */
function bDe(/** @type {Xen.ForgeWorkspace} */ e) {
  return {
    carrierDetune: __forgeDetuneAmount(e.spectralData.carrierDetune),
    fractaliaInstrument:
      typeof __xenFractaliaColdSnapshot === "function"
        ? __xenFractaliaColdSnapshot()
        : __Fractalia.snapshot(),
    emiliaInstrument: __Emilia.snapshot(),
    forgeVoices: __ForgeVoices.snapshot(),
    richTransfer:
      typeof __ForgePassageImplant !== "undefined" ? __ForgePassageImplant.snapshot() : null,
    donorWorkbench: __f342ProjectState(e),
    version: "spectral-forge-project-v1",
    routingContractVersion: 1,
    melodicCarrier: __f333ReadCarrier(e.spectralData),
    bodySnapshot: ys().captureSnapshot(),
    activeTool: e.activeTool,
    toolProfiles: gDe(e.toolProfiles),
    spectralSnapshot: e.spectralData.cloneData(),
    materialExport: { ...e.materialExport, guideMarkers: [...e.materialExport.guideMarkers] },
    viewPort: { ...e.viewPort },
    synthMode: e.synthMode,
    waveformMix: { ...e.waveformMix },
    colorMapName: e.colorMapName,
    showGrainLayer: e.showGrainLayer,
    logScale: e.logScale,
    stampTransform: {
      scaleX: e.stampScaleX,
      scaleY: e.stampScaleY,
      rotation: e.stampRotation,
      flipX: e.stampFlipX,
      flipY: e.stampFlipY
    },
    sourceMeta: e.sourceAsset
      ? {
          kind: "audio",
          fileName: e.sourceAsset.fileName,
          originalDuration: e.sourceAsset.originalDuration,
          sampleRate: e.sourceAsset.sampleRate,
          importStartSec: e.sourceAsset.importStartSec,
          importDurationSec: e.sourceAsset.importDurationSec
        }
      : null,
    carrierIntegralSelection: F0(e.carrierIntegralSelection),
    carrierIntegralSynthLab: Rg(e.carrierIntegralSynthLab),
    carrierIntegralHarmonicXplore: oi(e.carrierIntegralHarmonicXplore)
  };
}
/** @param {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} set @param {() => Xen.ForgeWorkspace} get @param {unknown} input */
function yDe(set, get, input) {
  const prepared = __ForgeProjectSnapshot.prepare(input, get()),
    n = prepared.snapshot;
  // Fractalia persists before applying its recipe. A storage error therefore
  // leaves the current workspace and transport intact.
  if (
    n.fractaliaInstrument != null ||
    (typeof __xenLazyRuntime !== "undefined" &&
      __xenLazyRuntime.isLoaded("chunk", "forge-fractalia"))
  )
    __Fractalia.loadProject(n.fractaliaInstrument ?? null);
  __f333Stop();
  __Emilia.loadProject(n.emiliaInstrument ?? null);
  __ForgeVoices.loadProject(n.forgeVoices ?? null);
  if (typeof __ForgePassageImplant !== "undefined")
    __ForgePassageImplant.loadProject(n.richTransfer ?? null);
  const grid = get().spectralData;
  grid.restoreData(n.spectralSnapshot);
  grid.melodicCarrier = n.melodicCarrier ?? null;
  grid.carrierDetune = __forgeDetuneAmount(n.carrierDetune);
  Object.assign(ys(), prepared.body);
  set((state) => ({
    ...prepared.fields,
    synthMode: n.synthMode,
    waveformMix: { ...n.waveformMix },
    colorMapName: n.colorMapName,
    showGrainLayer: n.showGrainLayer,
    logScale: n.logScale,
    stampScaleX: n.stampTransform?.scaleX ?? 1,
    stampScaleY: n.stampTransform?.scaleY ?? 1,
    stampRotation: n.stampTransform?.rotation ?? 0,
    stampFlipX: n.stampTransform?.flipX ?? false,
    stampFlipY: n.stampTransform?.flipY ?? false,
    ...__f333Idle(),
    melodicCarrier: n.melodicCarrier ?? null,
    sourceAsset: null,
    sourceAssetContext: "none",
    sourcePreviewMode: "forge",
    lastCommitDomain: "none",
    forge3EditTarget: "linked_body",
    renderVersion: state.renderVersion + 1,
    audioBufferDirty: true
  }));
  if (!__F341Workbench.isProjectRestore()) void __f342RestoreProject(n.donorWorkbench);
}
function SDe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ e, /** @type {() => Xen.ForgeWorkspace} */ t) {
  return { createProjectSnapshot: () => bDe(t()), loadProjectSnapshot: (n) => yDe(e, t, n) };
}
function vDe(/** @type {Xen.SpectralGrid} */ e, t, n = {}) {
  const r = e.height,
    a = e.width;
  switch (t) {
    case "overtones": {
      const o = n.harmonics ?? 6,
        i = n.decay ?? 0.5,
        s = e.cloneData(),
        l = a * r,
        c = s.subarray(0, l);
      for (let d = 0; d < a; d++)
        for (let p = 0; p < r; p++) {
          const f = e.get(d, p);
          if (f < 0.05) continue;
          const b = 1 - p / r,
            g = 20 * Math.pow(1e3, b);
          for (let y = 2; y <= o + 1; y++) {
            const x = g * y;
            if (x > 2e4) break;
            const A = Math.log(x / 20) / Math.log(1e3),
              M = Math.round((1 - A) * r);
            if (M < 0 || M >= r) continue;
            const v = M * a + d;
            c[v] = Math.min(1, c[v] + f * Math.pow(i, y - 1));
          }
        }
      e.restoreData(s);
      break;
    }
    case "intervals": {
      const i =
          Number.isFinite(n.ratio) && n.ratio > 0
            ? n.ratio
            : Number.isFinite(n.cents)
              ? Math.pow(2, n.cents / 1200)
              : Math.pow(2, (n.semitones ?? 7) / 12),
        s = n.amount ?? 0.7,
        l = e.cloneData(),
        c = a * r,
        d = l.subarray(0, c);
      for (let p = 0; p < a; p++)
        for (let f = 0; f < r; f++) {
          const b = e.get(p, f);
          if (b < 0.05) continue;
          const g = 1 - f / r,
            x = 20 * Math.pow(1e3, g) * i;
          if (x < 20 || x > 2e4) continue;
          const A = Math.log(x / 20) / Math.log(1e3),
            M = Math.round((1 - A) * r);
          if (M < 0 || M >= r) continue;
          const v = M * a + p;
          d[v] = Math.min(1, d[v] + b * s);
        }
      e.restoreData(l);
      break;
    }
    case "inharmonic": {
      const o = n.partials ?? 5,
        i = n.spread ?? 1.4,
        s = n.decay ?? 0.5,
        l = e.cloneData(),
        c = a * r,
        d = l.subarray(0, c);
      for (let p = 0; p < a; p++)
        for (let f = 0; f < r; f++) {
          const b = e.get(p, f);
          if (b < 0.05) continue;
          const g = 1 - f / r,
            y = 20 * Math.pow(1e3, g);
          for (let x = 2; x <= o + 1; x++) {
            const A = y * Math.pow(x, i);
            if (A > 2e4) break;
            const M = Math.log(A / 20) / Math.log(1e3),
              v = Math.round((1 - M) * r);
            if (v < 0 || v >= r) continue;
            const w = v * a + p;
            d[w] = Math.min(1, d[w] + b * Math.pow(s, x - 1));
          }
        }
      e.restoreData(l);
      break;
    }
    case "spectralBlur": {
      const o = n.radius ?? 3,
        i = e.cloneData(),
        s = a * r,
        l = i.subarray(0, s);
      for (let c = 0; c < a; c++)
        for (let d = 0; d < r; d++) {
          let p = 0,
            f = 0;
          for (let b = -o; b <= o; b++)
            for (let g = -o; g <= o; g++) {
              const y = c + b,
                x = d + g;
              y >= 0 && y < a && x >= 0 && x < r && ((p += e.get(y, x)), f++);
            }
          l[d * a + c] = p / f;
        }
      e.restoreData(i);
      break;
    }
  }
}
function ADe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ e, t) {
  return {
    applyHarmonizer: (n, r = {}) => {
      const { spectralData: a } = t();
      (t().pushUndo(), vDe(a, n, r), e((o) => nNe(o)));
    }
  };
}
function Ks(/** @type {number} */ e) {
  return Math.max(0, Math.min(1, e));
}
function TO(/** @type {number} */ e) {
  const t = Ks(e);
  return t * t * (3 - 2 * t);
}
class xDe {
  width = 0;
  height = 0;
  bodyMass = new Float32Array(0);
  sourceTime = new Float32Array(0);
  sourceBand = new Float32Array(0);
  sourceWeight = new Float32Array(0);
  bodyBias = new Float32Array(0);
  airBias = new Float32Array(0);
  impactBias = new Float32Array(0);
  traceBias = new Float32Array(0);
  initialized = !1;
  sourceSignature = "none";
  /** @type {import('../../ts/forge/projectSnapshot').BodyPiece | null} */
  stampMeta = null;
  resize(/** @type {number} */ t, /** @type {number} */ n) {
    (this.width === t && this.height === n && this.bodyMass.length === t * n) ||
      ((this.width = t),
      (this.height = n),
      (this.bodyMass = new Float32Array(t * n)),
      (this.sourceTime = new Float32Array(t * n)),
      (this.sourceBand = new Float32Array(t * n)),
      (this.sourceWeight = new Float32Array(t * n)),
      (this.bodyBias = new Float32Array(t * n)),
      (this.airBias = new Float32Array(t * n)),
      (this.impactBias = new Float32Array(t * n)),
      (this.traceBias = new Float32Array(t * n)));
  }
  clear() {
    ((this.width = 0),
      (this.height = 0),
      (this.bodyMass = new Float32Array(0)),
      (this.sourceTime = new Float32Array(0)),
      (this.sourceBand = new Float32Array(0)),
      (this.sourceWeight = new Float32Array(0)),
      (this.bodyBias = new Float32Array(0)),
      (this.airBias = new Float32Array(0)),
      (this.impactBias = new Float32Array(0)),
      (this.traceBias = new Float32Array(0)),
      (this.initialized = !1),
      (this.sourceSignature = "none"),
      (this.stampMeta = null));
  }
  getIndex(/** @type {number} */ t, /** @type {number} */ n) {
    return n * this.width + t;
  }
  sampleBilinear(/** @type {Float32Array} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, i = 0) {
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
  buildSignature(/** @type {Xen.SourceAsset | null} */ t, /** @type {Xen.SpectralGrid} */ n) {
    return t
      ? `${t.fileName}:${t.originalDuration}:${t.importStartSec}:${t.importDurationSec}:${n.width}x${n.height}`
      : `none:${n.width}x${n.height}`;
  }
  computeDefaultCellState(/** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r) {
    const a = t / Math.max(1, this.width - 1),
      o = n / Math.max(1, this.height - 1),
      i = TO((o - 0.2) / 0.8),
      s = TO((0.82 - o) / 0.82);
    return {
      xNorm: a,
      yNorm: o,
      bodyBias: Ks(i * (0.45 + r * 0.55)),
      airBias: Ks(s * (0.35 + r * 0.65)),
      impactBias: Ks(r * 0.15),
      traceBias: r > 0.01 ? 0.06 : 0
    };
  }
  reseedCellFromSpectralData(/** @type {Xen.SpectralGrid} */ t, /** @type {number} */ n, /** @type {number} */ r, a = "reseed") {
    const o = this.getIndex(n, r),
      i = t.get(n, r),
      s = this.computeDefaultCellState(n, r, i);
    if (
      ((this.bodyMass[o] = i),
      (this.sourceTime[o] = s.xNorm),
      (this.sourceBand[o] = s.yNorm),
      i <= 0.0025)
    ) {
      ((this.sourceWeight[o] = 0),
        (this.bodyBias[o] = 0),
        (this.airBias[o] = 0),
        (this.impactBias[o] = 0),
        (this.traceBias[o] = 0));
      return;
    }
    if (a === "preserve") {
      ((this.sourceWeight[o] = Math.max(i, this.sourceWeight[o] * 0.9)),
        (this.bodyBias[o] = Math.max(s.bodyBias, this.bodyBias[o] * 0.8)),
        (this.airBias[o] = Math.max(s.airBias, this.airBias[o] * 0.8)),
        (this.impactBias[o] = Math.max(s.impactBias, this.impactBias[o] * 0.7)),
        (this.traceBias[o] = Math.min(this.traceBias[o], Math.max(s.traceBias, i * 0.18))));
      return;
    }
    ((this.sourceWeight[o] = Ks(i)),
      (this.bodyBias[o] = s.bodyBias),
      (this.airBias[o] = s.airBias),
      (this.impactBias[o] = s.impactBias),
      (this.traceBias[o] = s.traceBias));
  }
  ensureInitialized(/** @type {Xen.SpectralGrid} */ t, /** @type {Xen.SourceAsset | null} */ n) {
    const r = this.buildSignature(n, t);
    (!this.initialized ||
      this.width !== t.width ||
      this.height !== t.height ||
      r !== this.sourceSignature) &&
      this.seedFromSpectralData(t, n);
  }
  seedFromSpectralData(/** @type {Xen.SpectralGrid} */ t, /** @type {Xen.SourceAsset | null} */ n) {
    this.resize(t.width, t.height);
    const r = n?.analysisCache?.transientEnvelope;
    for (let a = 0; a < this.height; a++)
      for (let o = 0; o < this.width; o++) {
        const i = this.getIndex(o, a),
          s = t.get(o, a),
          l = this.computeDefaultCellState(o, a, s),
          c = r
            ? (r[Math.max(0, Math.min(r.length - 1, Math.round(l.xNorm * (r.length - 1))))] ?? 0)
            : 0;
        ((this.bodyMass[i] = s),
          (this.sourceTime[i] = l.xNorm),
          (this.sourceBand[i] = l.yNorm),
          (this.sourceWeight[i] = s > 0.002 ? 1 : 0),
          (this.bodyBias[i] = l.bodyBias),
          (this.airBias[i] = l.airBias),
          (this.impactBias[i] = Ks(c * 0.85 + s * 0.15)),
          (this.traceBias[i] = s > 0.01 ? 0.14 : 0));
      }
    ((this.initialized = !0), (this.sourceSignature = this.buildSignature(n, t)));
  }
  syncRegionFromSpectralData(/** @type {Xen.SpectralGrid} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a, o = "reseed") {
    if (!this.initialized) return;
    const i = Math.max(1, Math.ceil(a + 2)),
      s = Math.max(0, n - i),
      l = Math.min(this.width - 1, n + i),
      c = Math.max(0, r - i),
      d = Math.min(this.height - 1, r + i);
    for (let p = c; p <= d; p++)
      for (let f = s; f <= l; f++) this.reseedCellFromSpectralData(t, f, p, o);
  }
  scrubSilentRegionFromSpectralData(/** @type {Xen.SpectralGrid} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a) {
    this.syncRegionFromSpectralData(t, n, r, a, "preserve");
  }
  captureStampMeta(/** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a) {
    if (!this.initialized || r <= 0 || a <= 0) {
      this.stampMeta = null;
      return;
    }
    const o = new Float32Array(r * a),
      i = new Float32Array(r * a),
      s = new Float32Array(r * a),
      l = new Float32Array(r * a),
      c = new Float32Array(r * a),
      d = new Float32Array(r * a),
      p = new Float32Array(r * a),
      f = new Float32Array(r * a);
    for (let b = 0; b < a; b++)
      for (let g = 0; g < r; g++) {
        const y = t + g,
          x = n + b,
          A = b * r + g;
        if (y < 0 || y >= this.width || x < 0 || x >= this.height) continue;
        const M = this.getIndex(y, x);
        ((o[A] = this.bodyMass[M]),
          (i[A] = this.sourceTime[M]),
          (s[A] = this.sourceBand[M]),
          (l[A] = this.sourceWeight[M]),
          (c[A] = this.bodyBias[M]),
          (d[A] = this.airBias[M]),
          (p[A] = this.impactBias[M]),
          (f[A] = this.traceBias[M]));
      }
    this.stampMeta = {
      width: r,
      height: a,
      bodyMass: o,
      sourceTime: i,
      sourceBand: s,
      sourceWeight: l,
      bodyBias: c,
      airBias: d,
      impactBias: p,
      traceBias: f
    };
  }
  excavateCapturedRegion(/** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a) {
    if (this.initialized)
      for (let o = 0; o < a; o++)
        for (let i = 0; i < r; i++) {
          const s = t + i,
            l = n + o;
          if (s < 0 || s >= this.width || l < 0 || l >= this.height) continue;
          const c = this.getIndex(s, l);
          ((this.bodyMass[c] *= 0.72),
            (this.sourceWeight[c] = Math.max(this.sourceWeight[c], 0.42)),
            (this.traceBias[c] = Math.min(1, this.traceBias[c] + 0.25)));
        }
  }
  pasteCapturedStampMetadata(/** @type {Xen.SpectralGrid} */ t, n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, /** @type {boolean} */ i, s = {}) {
    if (!this.stampMeta) {
      this.syncRegionFromSpectralData(t, r, a, Math.max(n.width, n.height) * 0.6);
      return;
    }
    const l = {
        scaleX: s.scaleX ?? 1,
        scaleY: s.scaleY ?? 1,
        rotation: s.rotation ?? 0,
        flipX: s.flipX ?? !1,
        flipY: s.flipY ?? !1
      },
      c = Math.cos(l.rotation),
      d = Math.sin(l.rotation),
      p = (n.width * Math.abs(l.scaleX)) / 2,
      f = (n.height * Math.abs(l.scaleY)) / 2,
      b = Math.max(1, Math.ceil(Math.abs(p * c) + Math.abs(f * d))),
      g = Math.max(1, Math.ceil(Math.abs(p * d) + Math.abs(f * c))),
      y = b * 2,
      x = g * 2,
      A = Math.floor(y / 2),
      M = Math.floor(x / 2),
      v = Math.max(0.05, Math.abs(l.scaleX)),
      w = Math.max(0.05, Math.abs(l.scaleY)),
      R = l.flipX ? -1 : 1,
      k = l.flipY ? -1 : 1,
      I = Math.cos(-l.rotation),
      E = Math.sin(-l.rotation),
      F = n.width / 2,
      L = n.height / 2,
      B = this.stampMeta;
    for (let O = 0; O < x; O++)
      for (let T = 0; T < y; T++) {
        const _ = T - A,
          G = O - M,
          j = _ / v,
          N = G / w,
          W = R * j,
          V = k * N,
          U = W * I - V * E,
          H = W * E + V * I,
          q = U + F,
          K = H + L,
          Y = t.sampleStampTransformed(n, _, G, l).amp;
        if (Y <= 0.001) continue;
        const J = r - A + T,
          Z = a - M + O;
        if (J < 0 || J >= this.width || Z < 0 || Z >= this.height) continue;
        const te = this.getIndex(J, Z),
          X = Ks(Y * o),
          Q = this.sampleBilinear(B.bodyMass, B.width, B.height, q, K, 0),
          ne = this.sampleBilinear(
            B.sourceTime,
            B.width,
            B.height,
            q,
            K,
            J / Math.max(1, this.width - 1)
          ),
          ee = this.sampleBilinear(
            B.sourceBand,
            B.width,
            B.height,
            q,
            K,
            Z / Math.max(1, this.height - 1)
          ),
          ie = this.sampleBilinear(B.sourceWeight, B.width, B.height, q, K, 0.25),
          de = this.sampleBilinear(B.bodyBias, B.width, B.height, q, K, 0.5),
          oe = this.sampleBilinear(B.airBias, B.width, B.height, q, K, 0.5),
          ue = this.sampleBilinear(B.impactBias, B.width, B.height, q, K, 0.3),
          fe = this.sampleBilinear(B.traceBias, B.width, B.height, q, K, 0.3);
        i
          ? ((this.bodyMass[te] *= 1 - X),
            (this.sourceWeight[te] = Math.max(this.sourceWeight[te] * (1 - X * 0.35), 0.08)),
            (this.traceBias[te] = Math.min(1, this.traceBias[te] + X * 0.25)))
          : ((this.bodyMass[te] = Math.max(this.bodyMass[te], Q * X)),
            (this.sourceTime[te] = this.sourceTime[te] * (1 - X) + ne * X),
            (this.sourceBand[te] = this.sourceBand[te] * (1 - X) + ee * X),
            (this.sourceWeight[te] = Math.min(1, this.sourceWeight[te] * (1 - X * 0.4) + ie * X)),
            (this.bodyBias[te] = this.bodyBias[te] * (1 - X * 0.5) + de * X * 0.5),
            (this.airBias[te] = this.airBias[te] * (1 - X * 0.5) + oe * X * 0.5),
            (this.impactBias[te] = this.impactBias[te] * (1 - X * 0.5) + ue * X * 0.5),
            (this.traceBias[te] = Math.max(this.traceBias[te], fe * X)));
      }
  }
  applySteinmetz(/** @type {Xen.SpectralGrid} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, /** @type {boolean} */ i, /** @type {number} */ s) {
    if (!this.initialized) return;
    const l = Math.max(1, Math.ceil(a));
    for (let c = -l; c <= l; c++)
      for (let d = -l; d <= l; d++) {
        const p = Math.sqrt(d * d + c * c);
        if (p > a) continue;
        const f = n + d,
          b = r + c;
        if (f < 0 || f >= this.width || b < 0 || b >= this.height) continue;
        const g = this.getIndex(f, b),
          y = Math.pow(1 - p / Math.max(1, a), 2),
          x = t.get(f, b),
          A = 0.65 + this.bodyBias[g] * 0.55;
        if (i) {
          const M = o * y * A,
            v = x * Math.max(0, 1 - M);
          (t.set(f, b, v),
            t.setGrain(f, b, t.getGrain(f, b) * (1 - y * 0.25) + s * 0.25 * y),
            (this.bodyMass[g] = Math.max(this.bodyMass[g] * 0.88, v)),
            (this.sourceWeight[g] = Math.max(this.sourceWeight[g] * 0.95, v > 0.01 ? 0.22 : 0.08)),
            (this.traceBias[g] = Math.min(1, this.traceBias[g] + y * 0.18)));
        } else {
          const v = Math.max(this.bodyMass[g], x) * o * y * (0.35 + this.sourceWeight[g] * 0.65),
            w = Math.min(1, x + v * A);
          (t.set(f, b, w),
            t.setGrain(f, b, t.getGrain(f, b) * (1 - y * 0.3) + s * 0.3 * y),
            (this.bodyMass[g] = Math.max(this.bodyMass[g], w)),
            (this.sourceWeight[g] = Math.min(1, this.sourceWeight[g] + y * 0.08)));
        }
      }
  }
  applyMorph(/** @type {Xen.SpectralGrid} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, /** @type {string} */ i, /** @type {number} */ s, /** @type {number} */ l) {
    if (!this.initialized) return;
    const c = Math.max(2, Math.ceil(a)),
      d = Math.max(0, n - c - 2),
      p = Math.max(0, r - c - 2),
      f = Math.min(this.width - 1, n + c + 2),
      b = Math.min(this.height - 1, r + c + 2),
      g = f - d + 1,
      y = b - p + 1,
      sz = g * y;
    let sc = this._morphScratch;
    if (!sc || sc.cap < sz) {
      sc = {
        cap: sz,
        x: new Float32Array(sz),
        A: new Float32Array(sz),
        M: new Float32Array(sz),
        v: new Float32Array(sz),
        w: new Float32Array(sz),
        R: new Float32Array(sz),
        k: new Float32Array(sz),
        I: new Float32Array(sz),
        E: new Float32Array(sz),
        F: new Float32Array(sz)
      };
      this._morphScratch = sc;
    }
    const { x, A, M, v, w, R, k, I, E, F } = sc,
      W = this.width,
      invWm1 = 1 / Math.max(1, W - 1),
      invHm1 = 1 / Math.max(1, this.height - 1),
      tD = t.data,
      tG = t.grainData,
      bM = this.bodyMass,
      sT = this.sourceTime,
      sB = this.sourceBand,
      sW = this.sourceWeight,
      bB = this.bodyBias,
      aB = this.airBias,
      iB = this.impactBias,
      tB = this.traceBias;
    for (let B = 0; B < y; B++) {
      const sr = (p + B) * W + d,
        dr = B * g;
      for (let O = 0; O < g; O++) {
        const G = sr + O,
          j = dr + O;
        x[j] = tD[G];
        A[j] = tG[G];
        M[j] = bM[G];
        v[j] = sT[G];
        w[j] = sB[G];
        R[j] = sW[G];
        k[j] = bB[G];
        I[j] = aB[G];
        E[j] = iB[G];
        F[j] = tB[G];
      }
    }
    const L = Ks(o),
      a2 = a * a,
      invA = 1 / Math.max(1, a),
      gm1 = g - 1,
      ym1 = y - 1;
    for (let B = 0; B < y; B++) {
      const _ = p + B,
        j = _ - r,
        j2 = j * j,
        dstRow = _ * W;
      for (let O = 0; O < g; O++) {
        const T = d + O,
          G = T - n,
          d2 = G * G + j2;
        if (d2 > a2) continue;
        const Wf = 1 - Math.sqrt(d2) * invA,
          V = Wf * Wf;
        let U = O,
          H = B;
        if (i === "push") ((U = O - s * L * V), (H = B - l * L * V));
        else if (i === "pinch" || i === "bloat") {
          const K = i === "pinch" ? 1 + L * V * 0.9 : 1 - L * V * 0.6,
            Y = Math.max(0.15, K);
          ((U = G * Y + n - d), (H = j * Y + r - p));
        } else {
          const Y = (i === "twirlCW" ? -1 : 1) * L * V * 1.5,
            J = Math.cos(-Y),
            Z = Math.sin(-Y);
          ((U = G * J - j * Z + n - d), (H = G * Z + j * J + r - p));
        }
        const q = dstRow + T;
        if (U >= 0 && U < g && H >= 0 && H < y) {
          const sx = U | 0,
            sy = H | 0,
            sx1 = sx < gm1 ? sx + 1 : gm1,
            sy1 = sy < ym1 ? sy + 1 : ym1,
            fx = U - sx,
            fy = H - sy,
            w00 = (1 - fx) * (1 - fy),
            w10 = fx * (1 - fy),
            w01 = (1 - fx) * fy,
            w11 = fx * fy,
            r0 = sy * g,
            r1 = sy1 * g,
            i00 = r0 + sx,
            i10 = r0 + sx1,
            i01 = r1 + sx,
            i11 = r1 + sx1;
          const xv = x[i00] * w00 + x[i10] * w10 + x[i01] * w01 + x[i11] * w11,
            av = A[i00] * w00 + A[i10] * w10 + A[i01] * w01 + A[i11] * w11;
          tD[q] = xv < 0 ? 0 : xv > 1 ? 1 : xv;
          tG[q] = av < 0 ? 0 : av > 1 ? 1 : av;
          bM[q] = M[i00] * w00 + M[i10] * w10 + M[i01] * w01 + M[i11] * w11;
          sT[q] = v[i00] * w00 + v[i10] * w10 + v[i01] * w01 + v[i11] * w11;
          sB[q] = w[i00] * w00 + w[i10] * w10 + w[i01] * w01 + w[i11] * w11;
          sW[q] = R[i00] * w00 + R[i10] * w10 + R[i01] * w01 + R[i11] * w11;
          bB[q] = k[i00] * w00 + k[i10] * w10 + k[i01] * w01 + k[i11] * w11;
          aB[q] = I[i00] * w00 + I[i10] * w10 + I[i01] * w01 + I[i11] * w11;
          iB[q] = E[i00] * w00 + E[i10] * w10 + E[i01] * w01 + E[i11] * w11;
          tB[q] = F[i00] * w00 + F[i10] * w10 + F[i01] * w01 + F[i11] * w11;
        } else {
          tD[q] = 0;
          tG[q] = 0.5;
          bM[q] = 0;
          sT[q] = T * invWm1;
          sB[q] = _ * invHm1;
          sW[q] = 0;
          bB[q] = 0.5;
          aB[q] = 0.5;
          iB[q] = 0.2;
          tB[q] = 0.2;
        }
      }
    }
    this.scrubSilentRegionFromSpectralData(t, n, r, a + 2);
  }
  applySourceTraceMetadata(/** @type {Xen.SpectralGrid} */ t, /** @type {Xen.SourceAsset} */ n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, /** @type {number} */ i, /** @type {number} */ s, /** @type {boolean} */ l) {
    if (!this.initialized) return;
    const c = n.analysisCache;
    if (!c) return;
    const d = c.data,
      p = c.width,
      f = c.height,
      b = c.transientEnvelope,
      g = Math.max(1, Math.ceil(o)),
      y = (p - 1) / Math.max(1, this.width - 1),
      x = (f - 1) / Math.max(1, this.height - 1),
      A = (r / Math.max(1, this.width - 1)) * (p - 1);
    let M = 0,
      v = 0;
    const w = Math.max(1, Math.round(o * y * 1.8));
    for (let E = Math.max(0, Math.floor(A - w)); E <= Math.min(p - 1, Math.ceil(A + w)); E++) {
      const L = 0.7 + (b ? (b[E] ?? 0) : 0) * 0.9;
      for (let B = 0; B < f; B++) {
        const O = d[B * p + E] ?? 0;
        if (O <= 0.002) continue;
        const T = O * L;
        ((M += B * T), (v += T));
      }
    }
    const k = ((v > 1e-6 ? M / v : f * 0.5) / Math.max(1, f - 1)) * Math.max(1, this.height - 1),
      I = a - k;
    for (let E = -g; E <= g; E++)
      for (let F = -g; F <= g; F++) {
        const L = Math.sqrt(F * F + E * E);
        if (L > o) continue;
        const B = r + F,
          O = a + E;
        if (B < 0 || B >= this.width || O < 0 || O >= this.height) continue;
        const T = this.getIndex(B, O),
          _ = s >= 1 ? 1 : Math.exp(-((L / Math.max(1, o)) ** 2 / (2 * (1 - s * 0.88) * 0.18))),
          G = A + F * y * (0.75 + s * 0.7),
          j = (O - I) * x,
          N = b ? (b[Math.max(0, Math.min(p - 1, Math.round(G)))] ?? 0) : 0,
          W = 1 - Math.max(0, Math.min(1, j / Math.max(1, f - 1))),
          V = Ks(i * (0.25 + 0.75 * _));
        l
          ? ((this.sourceWeight[T] = Math.max(0, this.sourceWeight[T] * (1 - V * 0.8))),
            (this.traceBias[T] = Math.min(1, this.traceBias[T] + V * 0.2)))
          : ((this.sourceTime[T] = this.sourceTime[T] * (1 - V) + Ks(G / Math.max(1, p - 1)) * V),
            (this.sourceBand[T] = this.sourceBand[T] * (1 - V) + Ks(j / Math.max(1, f - 1)) * V),
            (this.sourceWeight[T] = Math.min(1, this.sourceWeight[T] + V * (0.5 + N * 0.4))),
            (this.traceBias[T] = Math.min(1, this.traceBias[T] + V * 0.35)),
            (this.impactBias[T] = this.impactBias[T] * (1 - V * 0.5) + N * V * 0.5),
            (this.airBias[T] = this.airBias[T] * (1 - V * 0.35) + W * V * 0.35),
            (this.bodyBias[T] = this.bodyBias[T] * (1 - V * 0.35) + (1 - W) * V * 0.35),
            (this.bodyMass[T] = Math.max(this.bodyMass[T], t.get(B, O))));
      }
  }
  /** @returns {import('../../ts/forge/projectSnapshot').BodySnapshot} */
  captureSnapshot() {
    const t = (/** @type {import('../../ts/forge/projectSnapshot').BodyPiece | null} */ n) =>
      n
        ? {
            width: n.width,
            height: n.height,
            bodyMass: n.bodyMass.slice(),
            sourceTime: n.sourceTime.slice(),
            sourceBand: n.sourceBand.slice(),
            sourceWeight: n.sourceWeight.slice(),
            bodyBias: n.bodyBias.slice(),
            airBias: n.airBias.slice(),
            impactBias: n.impactBias.slice(),
            traceBias: n.traceBias.slice()
          }
        : null;
    return {
      width: this.width,
      height: this.height,
      bodyMass: this.bodyMass.slice(),
      sourceTime: this.sourceTime.slice(),
      sourceBand: this.sourceBand.slice(),
      sourceWeight: this.sourceWeight.slice(),
      bodyBias: this.bodyBias.slice(),
      airBias: this.airBias.slice(),
      impactBias: this.impactBias.slice(),
      traceBias: this.traceBias.slice(),
      initialized: this.initialized,
      sourceSignature: this.sourceSignature,
      stampMeta: t(this.stampMeta)
    };
  }
  restoreSnapshot(/** @type {import('../../ts/forge/projectSnapshot').BodySnapshot} */ t) {
    ((this.width = t.width),
      (this.height = t.height),
      (this.bodyMass = t.bodyMass.slice()),
      (this.sourceTime = t.sourceTime.slice()),
      (this.sourceBand = t.sourceBand.slice()),
      (this.sourceWeight = t.sourceWeight.slice()),
      (this.bodyBias = t.bodyBias.slice()),
      (this.airBias = t.airBias.slice()),
      (this.impactBias = t.impactBias.slice()),
      (this.traceBias = t.traceBias.slice()),
      (this.initialized = t.initialized),
      (this.sourceSignature = t.sourceSignature),
      (this.stampMeta = t.stampMeta
        ? {
            width: t.stampMeta.width,
            height: t.stampMeta.height,
            bodyMass: t.stampMeta.bodyMass.slice(),
            sourceTime: t.stampMeta.sourceTime.slice(),
            sourceBand: t.stampMeta.sourceBand.slice(),
            sourceWeight: t.stampMeta.sourceWeight.slice(),
            bodyBias: t.stampMeta.bodyBias.slice(),
            airBias: t.stampMeta.airBias.slice(),
            impactBias: t.stampMeta.impactBias.slice(),
            traceBias: t.stampMeta.traceBias.slice()
          }
        : null));
  }
  describeCell(t, n) {
    if (!this.initialized || t < 0 || t >= this.width || n < 0 || n >= this.height) return null;
    const r = this.getIndex(t, n),
      a = this.bodyBias[r],
      o = this.airBias[r],
      i = this.impactBias[r],
      s = this.traceBias[r];
    let l = "body",
      c = a;
    return (
      o > c && ((c = o), (l = "air")),
      i > c && ((c = i), (l = "impact")),
      s > c && (l = "trace"),
      {
        sourceWeight: this.sourceWeight[r],
        sourceTime: this.sourceTime[r],
        sourceBand: this.sourceBand[r],
        classLabel: l
      }
    );
  }
  getSummary(t) {
    if (!this.initialized || this.width !== t.width || this.height !== t.height)
      return { activeCells: 0, avgSourceWeight: 0, avgTrace: 0, latentCells: 0 };
    let n = 0,
      r = 0,
      a = 0,
      o = 0;
    for (let i = 0; i < this.bodyMass.length; i++)
      this.bodyMass[i] > 0.01
        ? (n++, (a += this.sourceWeight[i]), (o += this.traceBias[i]))
        : this.sourceWeight[i] > 0.2 && r++;
    return {
      activeCells: n,
      avgSourceWeight: n ? a / n : 0,
      avgTrace: n ? o / n : 0,
      latentCells: r
    };
  }
}
