/**
 * Material Forge — Carrier/Donor V2 Timbre Tensor, Leak Audit & Binding Analysis
 *
 * Part of the js-019-xen-room-lab IIFE. Owns:
 *   1. Shared Numeric & Spectral Vector Primitives (`rz`, `UE`, `p$`, `xVe`, `mVe`, `pVe`, `TVe`, `MVe`):
 *      Unified single-definition math helpers (eliminating 12 copy-pasted duplicates from
 *      previously bundled sub-analyzers).
 *   2. Donor Spectral Anchor Extraction (`vVe`):
 *      Triangular vertical smoothing, prominent peak detection, half-maximum bandwidth,
 *      regime classification (transient/cluster/noise/tonal), and register bucketing.
 *   3. Five-Axis Timbre Tensor Analyzers:
 *      - Orderedness & partial slope (`PVe` / `IVe`)
 *      - Formant body resonance peaks (`OVe` / `_Ve`)
 *      - Residual noise flatness & color centroid (`WVe` / `qVe`)
 *      - Transient onset sharpness & decay tightness (`eWe` / `tWe`)
 *      - Donor leakage risk audit (`lWe` / `cWe`)
 *   4. Carrier-to-Donor V2 Material Allocation & Export Pipeline (`IWe`, `EWe`, `kWe`, `PWe`):
 *      Builds carrier skeleton -> gestalt field -> donor tensor -> atlas -> binding ->
 *      material allocation, plus validation/WAV/Material-Track handoff.
 *   5. Forge Canvas Keyboard Shortcut Binding (`FWe`) & Spectral Buffer Clone (`LWe`).
 */

/* ============================================================================
 * 1. Shared Math & Spectral Vector Primitives (Deduplicated)
 * ========================================================================== */

function cVe(/** @type {Xen.Props<'spectralData' | 'waveformMix'>} */ e) {
  return {
    id: "melodic-loop-raw-sample-send",
    label: "Save as Sample",
    acceptsRawLoop: !0,
    acceptsAnalysisMeta: !0,
    acceptsSpectralProjection: !1,
    async commitLoop(t) {
      await eHe({
        payload: t,
        spectralData: e.spectralData,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        sourceView: e.sourceView,
        activeWorkspace: e.activeWorkspace,
        destructiveProfile: e.destructiveProfile,
        warpProfile: e.warpProfile,
      });
    },
  };
}

/** Clamps `e` into `[t, n]`. */
function rz(e, t, n) {
  return typeof __XenTs_donorV2Analysis !== "undefined"
    ? __XenTs_donorV2Analysis.clampRange(e, t, n)
    : Math.max(t, Math.min(n, e));
}

/** Clamps finite `e` into `[0, 1]` (non-finite -> 0). */
function UE(e) {
  return typeof __XenTs_donorV2Analysis !== "undefined"
    ? __XenTs_donorV2Analysis.clampUnitFinite(e)
    : Number.isFinite(e)
      ? Math.max(0, Math.min(1, e))
      : 0;
}

/** Sums all numeric entries of a typed/plain array. */
function p$(/** @type {Float32Array} */ e) {
  if (typeof __XenTs_donorV2Analysis !== "undefined") return __XenTs_donorV2Analysis.sumVector(e);
  let t = 0;
  for (let n = 0; n < e.length; n += 1) t += e[n] ?? 0;
  return t;
}

/** Arithmetic mean of a numeric array. */
function AVe(/** @type {Float32Array} */ e) {
  return typeof __XenTs_donorV2Analysis !== "undefined"
    ? __XenTs_donorV2Analysis.meanVector(e)
    : e.length
      ? p$(e) / e.length
      : 0;
}

/** L1-normalizes a non-negative vector so its elements sum to 1. */
function xVe(/** @type {Float32Array} */ e) {
  if (typeof __XenTs_donorV2Analysis !== "undefined") return __XenTs_donorV2Analysis.normalizeL1(e);
  const t = p$(e);
  if (t <= 1e-9) return new Float32Array(e.length);
  const n = new Float32Array(e.length);
  for (let r = 0; r < e.length; r += 1) n[r] = (e[r] ?? 0) / t;
  return n;
}

/** Extracts column `r` (height `n`) from a row-major `t × n` spectral matrix `e`. */
function mVe(e, t, n, r) {
  if (typeof __XenTs_donorV2Analysis !== "undefined")
    return __XenTs_donorV2Analysis.extractSpectralColumn(e, t, n, r);
  const a = new Float32Array(n);
  for (let o = 0; o < n; o += 1) a[o] = e[o * t + r] ?? 0;
  return a;
}

/** Triangular 1D smoothing filter with half-width `t` bins. */
function pVe(/** @type {Float32Array} */ e, t) {
  return __XenTs_donorV2Analysis.smoothTriangular1D(e, t);
}

/** Linearly resamples vector `e` to length `t`. */
function MVe(e, t) {
  return __XenTs_donorV2Analysis.resampleLinear(e, t);
}

/** Computes the normalized energy-weighted centroid [0..1] of vector `e`. */
function FVe(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.computeEnergyCentroid(e);
}

/** Median of numeric vector `e`. */
function TVe(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.computeMedian(e);
}

/** Peak-normalizes vector `e` in place to max = 1. */
function eD(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.normalizePeakInPlace(e);
}

/* ============================================================================
 * 2. Donor Spectral Anchor Extraction (`vVe`)
 * ========================================================================== */

function dVe(e) {
  if (!e.analysisCache) throw new Error("Donor analysis requires analysisCache");
  return e.analysisCache;
}

/** Measures peak bandwidth in bins at 42% of peak height (min floor 0.025). */
function hVe(/** @type {Float32Array} */ e, t, n) {
  return __XenTs_donorV2Analysis.measurePeakBandwidthBins(e, t, n);
}

/** Finds up to `t.maxAnchorsPerFrame` local spectral maxima separated by >= `minPeakDistanceBins`. */
function fVe(/** @type {Float32Array} */ e, t) {
  return __XenTs_donorV2Analysis.detectLocalSpectralPeaks(e, t);
}

/** Computes peak prominence above the 8-neighbor local floor (±4 bins). */
function gVe(/** @type {Float32Array} */ e, t, n) {
  return __XenTs_donorV2Analysis.computePeakProminence(e, t, n);
}

/** @returns {import('../ts/forge/donorTimbreAtlas').AnchorRegime} */
function bVe(e, t, n, r) {
  return __XenTs_donorV2Analysis.classifyAnchorRegime(e, t, n, r);
}

/** @returns {import('../ts/forge/donorTimbreAtlas').DonorPhase} */
function yVe(e, t) {
  return __XenTs_donorV2Analysis.classifyDonorPhase(e, t);
}

/** @returns {import('../ts/forge/donorTimbreAtlas').DonorRegister} */
function SVe(e) {
  return __XenTs_donorV2Analysis.classifyDonorRegister(e);
}

/** Extracts all time-frequency donor anchors from an analyzed donor asset.
 * @returns {import('../ts/forge/carrierBinding').DonorAnchor[]} */
function vVe(e, t) {
  return __XenTs_donorV2Analysis.extractDonorSpectralAnchors(dVe(e), B0, { ...uVe, ...(t ?? {}) });
}

/* ============================================================================
 * 3. Five-Axis Timbre Tensor Analyzers
 *    (Orderedness, Resonance, Residual Noise, Transient, Leak Audit)
 * ========================================================================== */

/** Linear regression slope of log-amplitude across partial index (spectral rolloff). */
function wVe(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.computeSpectralSlope(e);
}

/** Normalized contrast between odd-indexed and even-indexed partial energies [-1..1]. */
function RVe(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.computeOddEvenBalance(e);
}

/** Measures harmonic peak concentration vs. bin-to-bin jitter (`orderedness`). */
function CVe(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.computeOrderedness(e);
}

/** Mean second-difference curvature of partial envelope (`inharmonicSpread`). */
function kVe(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.computeInharmonicSpread(e);
}

function PVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  return __XenTs_donorV2Analysis.analyzeOrderedAtom(e, nP);
}

function IVe(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return __XenTs_donorV2Analysis.analyzeOrderedFrames(e, nP);
}

/** Extracts top `fy` formant resonance peaks above the envelope median. */
function LVe(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.detectFormantPeaks(e, fy);
}

function BVe(/** @type {Float32Array} */ e, t) {
  return __XenTs_donorV2Analysis.computeResonanceStrength(e, t);
}

function DVe(e) {
  return __XenTs_donorV2Analysis.computeResonanceSharpness(e);
}

function NVe(e) {
  return __XenTs_donorV2Analysis.packFormantPeaks(e, fy, KE);
}

function OVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  return __XenTs_donorV2Analysis.analyzeResonanceAtom(e, KE, fy);
}

function _Ve(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return __XenTs_donorV2Analysis.analyzeResonanceFrames(e, KE, fy);
}

/** Spectral flatness (geometric mean / arithmetic mean) of residual noise bands. */
function GVe(/** @type {Float32Array} */ e) {
  return __XenTs_donorV2Analysis.computeSpectralFlatness(e);
}

function VVe(/** @type {Float32Array} */ e, t) {
  return __XenTs_donorV2Analysis.computeResidualStrength(e, t);
}

function WVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  return __XenTs_donorV2Analysis.analyzeResidualAtom(e);
}

function qVe(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return __XenTs_donorV2Analysis.analyzeResidualFrames(e);
}

function KVe(/** @type {import('../ts/forge/donorTimbreAtlas').DonorPhase} */ e) {
  return __XenTs_donorV2Analysis.resolvePhaseTransientWeight(e);
}

function $Ve(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  return __XenTs_donorV2Analysis.buildTransientProfile(e);
}

function XVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e, /** @type {Float32Array} */ t) {
  return __XenTs_donorV2Analysis.computeTransientStrength(e, t);
}

function YVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e, /** @type {Float32Array} */ t) {
  return __XenTs_donorV2Analysis.computeOnsetSharpness(e, t);
}

function JVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e, /** @type {Float32Array} */ t) {
  return __XenTs_donorV2Analysis.computeOnsetSpread(e, t);
}

function ZVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e, /** @type {Float32Array} */ t) {
  return __XenTs_donorV2Analysis.computeDecayTightness(e, t);
}

function eWe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  return __XenTs_donorV2Analysis.analyzeTransientAtom(e);
}

function tWe(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return __XenTs_donorV2Analysis.analyzeTransientFrames(e);
}

/** Finds a frame by its atom. @template {{ atomId: string }} Frame @param {readonly Frame[] | undefined} e */
function bA(e) {
  return __XenTs_donorV2Analysis.indexFramesByAtomId(e);
}

function nWe(/** @type {import('../ts/forge/donorTimbreAtlas').OrderedFrame | undefined} */ e, /** @type {import('../ts/forge/donorTimbreAtlas').ResonanceFrame | undefined} */ t) {
  return __XenTs_donorV2Analysis.computePitchLeakRisk(e, t);
}

function rWe(/** @type {import('../ts/forge/donorTimbreAtlas').TransientFrame | undefined} */ e, /** @type {import('../ts/forge/donorTimbreAtlas').OrderedFrame | undefined} */ t, /** @type {import('../ts/forge/donorTimbreAtlas').ResidualFrame | undefined} */ n) {
  return __XenTs_donorV2Analysis.computeProsodicLeakRisk(e, t, n);
}

function aWe(/** @type {import('../ts/forge/donorTimbreAtlas').ResonanceFrame | undefined} */ e) {
  return __XenTs_donorV2Analysis.computeResonanceLeakRisk(e);
}

function oWe(/** @type {import('../ts/forge/donorTimbreAtlas').TransientFrame | undefined} */ e, /** @type {import('../ts/forge/donorTimbreAtlas').ResidualFrame | undefined} */ t) {
  return __XenTs_donorV2Analysis.computeArticulationLeakRisk(e, t);
}

function iWe(e, t, n, r) {
  return __XenTs_donorV2Analysis.computeOverallLeakRisk(e, t, n, r);
}

function sWe(e, t, n) {
  return __XenTs_donorV2Analysis.computeRecommendedSuppression(e, t, n);
}

function lWe(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return __XenTs_donorV2Analysis.auditDonorLeakFrames(e);
}

function cWe(/** @type {import('../ts/forge/donorTimbreAtlas').LeakAuditFrame[]} */ e) {
  return __XenTs_donorV2Analysis.summarizeLeakAuditFrames(e);
}

function uWe(/** @type {import('../ts/forge/donorTimbreAtlas').OrderedFrame[]} */ e, /** @type {any[]} */ t) {
  return __XenTs_donorV2Analysis.summarizeOrderedFrames(e, t);
}

function dWe(/** @type {import('../ts/forge/donorTimbreAtlas').ResonanceFrame[]} */ e, /** @type {any[]} */ t) {
  return __XenTs_donorV2Analysis.summarizeResonanceFrames(e, t);
}

function mWe(/** @type {import('../ts/forge/donorTimbreAtlas').ResidualFrame[]} */ e, /** @type {any[]} */ t) {
  return __XenTs_donorV2Analysis.summarizeResidualFrames(e, t);
}

function pWe(/** @type {import('../ts/forge/donorTimbreAtlas').TransientFrame[]} */ e, /** @type {any[]} */ t) {
  return __XenTs_donorV2Analysis.summarizeTransientFrames(e, t);
}

/* ============================================================================
 * 4. Donor Timbre Tensor Assembly & Summary Aggregators (`AWe`, `xWe`, `MWe`)
 * ========================================================================== */

function fWe(e) {
  if (!e.analysisCache) throw new Error("Donor timbre tensor requires analysisCache");
  return e.analysisCache;
}

/** Extracts `r` coarse spectral residual bands excluding the anchor peak ±`n` bins. */
function yWe(/** @type {Float32Array} */ e, t, n, r) {
  return __XenTs_donorV2Analysis.extractResidualBands(e, t, n, r);
}

/** Slices a peak-centered relative spectral window of radius `n` bins (`2n + 1` samples). */
function SWe(/** @type {Float32Array} */ e, t, n) {
  return __XenTs_donorV2Analysis.sliceRelativeSpectralWindow(e, t, n);
}

function vWe(e, /** @type {Float32Array} */ t, n, /** @type {Float32Array} */ r) {
  return __XenTs_donorV2Analysis.computeAtomQuality(e, t, n, r);
}

/** Builds the complete donor timbre tensor and runs all 5 descriptor & leak-audit passes. */
function AWe(e, /** @type {import('../ts/forge/carrierBinding').DonorAnchor[]} */ t, n) {
  return __XenTs_donorV2Analysis.buildDonorTimbreTensor(fWe(e), t, { ...hWe, ...(n ?? {}) });
}

function xWe(/** @type {import('../ts/forge/carrierBinding').DonorAnchor[]} */ e, /** @type {ReturnType<typeof AWe>} */ t) {
  return __XenTs_donorV2Analysis.summarizeDonorAnalysis(e, t);
}

function MWe(/** @type {import('../ts/forge/donorTimbreAtlas').DonorTimbreAtlas} */ e) {
  return __XenTs_donorV2Analysis.summarizeDonorTimbreAtlas(e);
}

/* ============================================================================
 * 5. Carrier/Donor V2 Embodiment Workflow, Validation & Material Export
 * ========================================================================== */

function b$(e) {
  return __XenTs_donorV2Analysis.buildCarrierDonorV2Signature(e);
}

/** @param {import('../ts/forge/donorV2Analysis').CarrierDonorV2RenderStateInput & {
 * skeleton: import('../ts/forge/carrierReading').PaintedSkeleton | null,
 * donorAtlas: Pick<import('../ts/forge/donorTimbreAtlas').DonorTimbreAtlas, 'cells'> | null,
 * materialField: { cells: readonly import('../ts/forge/carrierReading').MaterialCell[] } | null
 * }} e */
function wWe(e) {
  return __XenTs_donorV2Analysis.validateCarrierDonorV2RenderState(e);
}

function RWe(e) {
  if (e.current.materialAllocationPreview && e.current.materialAllocationSummary) {
    return {
      materialAllocationPreview: e.current.materialAllocationPreview,
      materialAllocationSummary: e.current.materialAllocationSummary,
    };
  }
  if (!e.current.gestaltField || !e.current.materialField) {
    return {
      materialAllocationPreview: e.current.materialAllocationPreview,
      materialAllocationSummary: e.current.materialAllocationSummary,
    };
  }
  const t = wK(e.current.gestaltField, e.current.materialField, e.transferProfile);
  return { materialAllocationPreview: t, materialAllocationSummary: RK(t) };
}

function CWe(e) {
  if (e.bindingPreview.length && e.bindingSummary) {
    return { bindingPreview: e.bindingPreview, bindingSummary: e.bindingSummary };
  }
  if (!e.skeleton || !e.donorAtlas) {
    return { bindingPreview: e.bindingPreview, bindingSummary: e.bindingSummary };
  }
  const t = e.bindingPreview.length ? e.bindingPreview : NB(e.skeleton, e.donorAtlas);
  return { bindingPreview: t, bindingSummary: sK(e.skeleton, t) };
}

/** @param {Xen.Props<'spectralData' | 'carrierIntegralSelection' | 'carrierIntegralSynthLab'>} e */
function kWe(e) {
  const t = wWe(e.current);
  const n = DU({
    bars: e.meter.bars,
    bpm: e.meter.bpm,
    durationSec: e.meter.intendedLoopDurationSec,
    donorUseMode: t.donorUseMode,
  });
  const r = ev(e.spectralData);
  const a = CWe(e.current);
  const o = RWe({ current: e.current, transferProfile: t.transferProfile });
  const i = jU(r.presence, t.skeleton, a.bindingPreview);
  const s = e.donorSource
    ? xse({
        samples: e.donorSource.monoSamples,
        sampleRate: e.donorSource.sampleRate,
        startSec: e.donorSource.importStartSec,
        durationSec: e.donorSource.importDurationSec,
        route: "spectralforge-carrier-donor",
        sourceRole: "spectralforge-donor",
        name: e.donorSource.fileName,
      })
    : null;
  const l = e.carrierIntegralSelection ? ZS(e.carrierIntegralSelection) : null;
  const c = e.carrierIntegralSelection
    ? QQ({
        machineId: e.carrierIntegralSelection.machineId,
        bodySourceMode: e.carrierIntegralSelection.bodySourceMode,
        params: l,
      })
    : null;
  const d =
    t.donorUseMode === "synthetic_pigment"
      ? yK({
          skeleton: t.skeleton,
          bindingPreview: a.bindingPreview,
          donorAtlas: t.donorAtlas,
          materialField: t.materialField,
          materialAllocationPreview: o.materialAllocationPreview,
          bars: e.meter.bars,
          bpm: e.meter.bpm,
          durationSec: e.meter.intendedLoopDurationSec,
          materialInterpretationProfile: s,
          carrierIntegralParams: l,
          carrierIntegralRouteSignature: c,
          carrierIntegralTimbre: e.carrierIntegralSynthLab ? yB(e.carrierIntegralSynthLab) : null,
        })
      : null;
  const p = s
    ? xG(s)
    : MG(e.renderedBuffer, {
        route: "spectralforge-carrier-donor",
        durationSec: e.meter.intendedLoopDurationSec,
        bars: e.meter.bars,
        name: e.sourceSignature,
      });
  const f = NU({
    sourceSignature: e.sourceSignature,
    loopMetadata: n,
    audioStats: BU(e.renderedBuffer),
    carrierSummary: e.current.summary,
    continuitySummary: e.current.continuitySummary,
    donorSummary: e.current.donorSummary,
    donorAtlasSummary: e.current.donorAtlasSummary,
    gestaltFieldSummary: e.current.gestaltFieldSummary,
    materialFieldSummary: e.current.materialFieldSummary,
    bindingSummary: a.bindingSummary,
    materialAllocationSummary: o.materialAllocationSummary,
    transferProfile: t.transferProfile,
    fieldCoverageContract: i,
    rootFollowPlan: d?.summary ?? null,
  });
  const b =
    !!d?.summary.eligible &&
    n.rootFollowEligibility.canSend &&
    n.rootFollowEligibility.mode === "synthetic";

  return {
    mode: "carrier_donor_v2",
    sourceSignature: e.sourceSignature,
    buffer: e.renderedBuffer,
    loopMetadata: n,
    report: f,
    rootFollowConfig: d?.config ?? null,
    rootFollowPlan: d?.summary ?? null,
    rootFollowGranularProfile: p,
    donorMaterialProfile: s,
    syntheticRootFollow: b,
  };
}

function PWe(e) {
  return __XenTs_donorV2Analysis.buildCarrierDonorV2MaterialMeta({
    loopMetadata: e.artifacts.loopMetadata,
    bufferLength: e.artifacts.buffer.length,
    sampleRate: e.artifacts.buffer.sampleRate,
    guideSegments: e.meter.guideSegments,
    guideMarkers: e.meter.guideMarkers,
    materialName: e.materialName,
    reportSummaryLine: e.artifacts.report.summaryLine,
    stableId: e.stableId,
    syntheticRootFollow: e.artifacts.syntheticRootFollow,
    sanitizedGranularProfile: Gse(e.artifacts.rootFollowGranularProfile),
    spectralGranularBridge: e.artifacts.rootFollowGranularProfile?.bridgeProfile.summary,
  });
}

/**
 * Orchestrates the asynchronous Carrier/Donor V2 embodiment build pipeline with
 * generation fencing (`extractionGeneration.current`) to cancel superseded runs cleanly.
 */
async function IWe(/** @type {Xen.Props<'spectralData' | 'materialExport'>} */ e) {
  const t = ++e.extractionGeneration.current;
  e.stopDonorAudition();
  e.clearLocalValidationState();
  const n = pe.getState();
  const {
    setEmbodimentStatus: r,
    setEmbodimentPipelineState: a,
    setSpectralEmbodimentSourceAsset: o,
    setCarrierDonorV2Patch: i,
    setEmbodimentField: s,
    beginCarrierSkeletonBuild: l,
    finishCarrierSkeletonBuild: c,
    failCarrierSkeletonBuild: d,
    beginDonorAnalysisBuild: p,
    finishDonorAnalysisBuild: f,
    failDonorAnalysisBuild: b,
    beginDonorAtlasBuild: g,
    finishDonorAtlasBuild: y,
    failDonorAtlasBuild: x,
    beginGestaltFieldBuild: A,
    finishGestaltFieldBuild: M,
    failGestaltFieldBuild: v,
    beginMaterialFieldBuild: w,
    finishMaterialFieldBuild: R,
    failMaterialFieldBuild: k,
    beginMaterialAllocationBuild: I,
    finishMaterialAllocationBuild: E,
    failMaterialAllocationBuild: F,
    beginBindingBuild: L,
    finishBindingBuild: B,
    failBindingBuild: O,
  } = n;

  r("building", "V2 embodiment is reading the carrier and donor selection …");
  a({
    stage: "preview_ready",
    freshness: "dirty",
    message: "V2 embodiment is calculated from the purple selection mask and the current workbench shape.",
    lastUpdatedAt: Date.now(),
  });

  try {
    const T = e.payload.selection.fineLoopRange;
    const _ = sg(e.payload.source.sourceAsset, { startSec: T.startSec, durationSec: T.durationSec });
    o(_);

    const G = Vt.beginExtraction(_);
    try {
      const re = await kE(_);
      if (e.extractionGeneration.current !== t || !Vt.commitExtraction(G, _, re)) return !1;
    } catch (re) {
      Vt.failExtraction(G, re);
      throw re;
    }

    if (pe.getState().carrierDonorV2.donorUseMode === "timbre_projection") {
      s(
        GU(e.spectralData, e.intendedLoopDuration),
        "ready",
        "Sound material ready. Select a donor and listen to the figure."
      );
      a({
        stage: "preview_ready",
        freshness: "clean",
        message: "Donor sound material ready.",
        lastUpdatedAt: Date.now(),
      });
      e.setForge3AudioMode("body");
      i({ busy: "none" });
      return !0;
    }

    const j = rBe(e.renderVersion, e.materialExport.bars);
    l(j);
    const N = IR(e.spectralData);
    const W = OU(N);
    const V = qOe(N);
    const U = M5e(V);
    c(j, N, W, V, U);

    A();
    const H = JOe(N, V);
    const q = ZOe(H);
    M(H, q);

    const K = await av(_);
    if (e.extractionGeneration.current !== t) return !1;
    o(K);

    const Y = aBe(K);
    if (!Y) throw new Error("Could not create V2 donor fingerprint.");
    p(Y);
    const J = vVe(K);
    const Z = AWe(K, J);
    const te = xWe(J, Z);
    f(Y, J, Z, te);

    g();
    const X = lK(Z);
    const Q = MWe(X);
    y(X, Q);

    await kE(K);
    if (e.extractionGeneration.current !== t) return !1;

    w();
    const ne = l_e(X);
    const ee = c_e(ne);
    R(ne, ee);

    L();
    I();
    const ie = NB(N, X);
    const de = sK(N, ie);
    const oe = wK(H, ne, e.transferProfile);
    const ue = RK(oe);
    B(ie, de);
    E(oe, ue);

    const fe = b$({
      source: K,
      bars: e.materialExport.bars,
      bpm: e.materialExport.bpm,
      fallback: "carrier-donor-v2-front",
    });
    const he = m_e({
      spectralData: e.spectralData,
      skeleton: N,
      materialField: ne,
      materialAllocationPreview: oe,
      durationSec: e.intendedLoopDuration,
      sourceSignature: fe,
    });

    s(
      he,
      "ready",
      `V2 Embodiment ready · ${W.anchorCount} Anchors · ${Q.cellCount} Donor Cells · ${de.bindingCount} Bindings · ${e.materialExport.bars} bars @ ${Math.round(e.materialExport.bpm)} BPM = ${e.intendedLoopDuration.toFixed(2)}s.`
    );
    a({
      stage: "preview_ready",
      freshness: "clean",
      message: `V2 embodiment ready: Presence → Skeleton → Binding · Material Allocation ${ue.allocationCount} Zones · Leak ${ue.meanLeakRisk.toFixed(2)} · Mode ${pe.getState().carrierDonorV2.donorUseMode}.`,
      lastUpdatedAt: Date.now(),
    });
    e.setForge3AudioMode("body");
    return !0;
  } catch (T) {
    if (e.extractionGeneration.current !== t) return !1;
    const _ = T instanceof Error ? T.message : "V2 Embodiment could not be rendered.";
    console.error("Front V2 embodiment workflow failed", T);
    i({ busy: "none" });
    d(_);
    b(_);
    x(_);
    v(_);
    k(_);
    O(_);
    F(_);
    r("error", _);
    return !1;
  }
}

function az(/** @type {string} */ e, /** @type {string} */ t) {
  return __XenTs_donorV2Analysis.sanitizeDonorExportName(e, t);
}

/* rP hoisted to src/rooms/01_lab_sub_labs.js for shared scope */

/** @param {Xen.Props<'sourceAsset' | 'materialExport' | 'spectralData' | 'waveformMix' | 'carrierIntegralSelection' | 'carrierIntegralSynthLab'>} e */
function EWe(e) {
  const t = () =>
    e.donorReady || (e.embodimentField?.builtFromSignature?.startsWith("carrier-donor-v2:") ?? !1);
  const n = (l = e.spectralEmbodimentSourceAsset ?? e.sourceAsset) =>
    b$({
      source: l,
      bars: e.materialExport.bars,
      bpm: e.materialExport.bpm,
      fallback: "carrier-donor-v2-front",
    });

  const r = async () => {
    const l = Vt.getSnapshot();
    const c = pe.getState();
    if (l.selected || c.carrierDonorV2.donorUseMode === "timbre_projection") {
      if (!l.source || !l.model) throw new Error("Please extract timbre first.");
      const b = Zp(c.materialExport.bars, c.materialExport.bpm, c.materialExport.beatsPerBar);
      const g = await xt.renderDonorBodyToBuffer(c.spectralData, l.source, b);
      const latest = Vt.getSnapshot();
      const latestState = pe.getState();
      if (
        latest.source !== l.source ||
        latest.model !== l.model ||
        latestState.renderVersion !== c.renderVersion ||
        Zp(
          latestState.materialExport.bars,
          latestState.materialExport.bpm,
          latestState.materialExport.beatsPerBar
        ) !== b
      ) {
        throw new Error("Figure or donor changed. Please export again.");
      }
      return C5e({
        spectralData: c.spectralData,
        current: c.carrierDonorV2,
        donorSource: l.source,
        renderedBuffer: g,
        sourceSignature: n(l.source),
        meter: { ...c.materialExport, intendedLoopDurationSec: b },
      });
    }

    const d = pe.getState().carrierDonorV2;
    const p = pe.getState().spectralEmbodimentSourceAsset ?? e.sourceAsset;
    if (!d.freshness.renderEligibility.canPreviewV2) {
      throw new Error(d.freshness.renderEligibility.reason);
    }
    if (!d.skeleton || !d.donorAtlas || (d.donorUseMode !== "timbre_projection" && !d.bindingPreview.length)) {
      throw new Error("V2 requires a carrier skeleton, donor atlas and binding.");
    }
    if (d.donorUseMode === "raw_texture_overlay" && (!d.materialField || !d.materialAllocationPreview)) {
      throw new Error("Raw Texture V2 requires a material field and material allocation.");
    }
    const f = await xt.renderCarrierDonorV2CompositeToBuffer(
      e.spectralData,
      e.synthMode,
      e.waveformMix,
      d.skeleton,
      d.bindingPreview,
      d.donorAtlas,
      d.materialField,
      d.materialAllocationPreview,
      p,
      d.transferProfile,
      e.intendedLoopDuration,
      d.donorUseMode
    );
    return kWe({
      spectralData: e.spectralData,
      current: d,
      donorSource: p,
      renderedBuffer: f,
      sourceSignature: n(p),
      meter: {
        bars: e.materialExport.bars,
        bpm: e.materialExport.bpm,
        guideSegments: e.materialExport.guideSegments,
        guideMarkers: e.materialExport.guideMarkers,
        intendedLoopDurationSec: e.intendedLoopDuration,
      },
      carrierIntegralSelection: e.carrierIntegralSelection,
      carrierIntegralSynthLab: e.carrierIntegralSynthLab,
    });
  };

  return {
    isFrontV2Field: t,
    buildValidationArtifacts: r,
    runValidation: async () => {
      if (!t()) return;
      e.setValidationBusy(!0);
      try {
        const l = await r();
        e.setValidationReport(l.report);
        e.setEmbodimentStatus(e.embodimentStatus, "V2-Validation: " + l.report.summaryLine);
      } catch (l) {
        e.setEmbodimentStatus(
          "error",
          l instanceof Error ? l.message : "V2 validation could not be calculated."
        );
      } finally {
        e.setValidationBusy(!1);
      }
    },
    downloadValidationReport: async () => {
      if (!t()) return;
      const l = e.validationReport ? null : await r();
      const c = e.validationReport ?? l?.report;
      if (!c) return;
      if (l) e.setValidationReport(c);
      const d = new Blob([JSON.stringify(c, null, 2)], { type: "application/json" });
      rP(d, az(c.sourceSignature, "carrier-donor-v2") + ".v2.validation.json");
    },
    sendToMaterialspur: async () => {
      if (!t()) return;
      e.setMaterialSendBusy(!0);
      try {
        const l = await r();
        e.setValidationReport(l.report);
        const c = lg(l.buffer);
        const d = l.syntheticRootFollow;
        const p = $T(
          PWe({
            artifacts: l,
            meter: {
              guideSegments: e.materialExport.guideSegments,
              guideMarkers: e.materialExport.guideMarkers,
            },
            materialName: e.materialExport.name,
            stableId: "spectralforge-v2-" + Date.now().toString(36),
          }),
          c
        );
        if (d && l.rootFollowConfig) {
          ri("rootFollowBankMembership", { entryId: p.id, enabled: !0, config: l.rootFollowConfig });
        }
        e.setLastMaterialEntry(p);
        const f =
          d && l.rootFollowPlan
            ? ` · Root Follow prepared synthetically: ${l.rootFollowPlan.lineCount} lines.`
            : d
              ? " · Root Follow queued."
              : ".";
        e.setEmbodimentStatus(
          "ready",
          `V2 sent to Material Track: ${p.name} · ${p.bars} bars · ${(p.intendedLoopDurationSec ?? p.durationSec).toFixed(2)}s${f}`
        );
      } catch (l) {
        console.error("Front V2 material handoff failed", l);
        e.setEmbodimentStatus(
          "error",
          l instanceof Error ? l.message : "V2 could not be sent to Material Track."
        );
      } finally {
        e.setMaterialSendBusy(!1);
      }
    },
    downloadValidationBundle: async () => {
      if (!t()) return;
      e.setValidationBusy(!0);
      try {
        const l = await r();
        e.setValidationReport(l.report);
        const c = az(l.report.sourceSignature, "carrier-donor-v2");
        rP(lg(l.buffer), c + "__v2.wav");
        const d = new Blob([JSON.stringify(l.report, null, 2)], { type: "application/json" });
        rP(d, c + "__v2.validation.json");
      } catch (l) {
        e.setEmbodimentStatus(
          "error",
          l instanceof Error ? l.message : "V2 validation bundle could not be created."
        );
      } finally {
        e.setValidationBusy(!1);
      }
    },
  };
}

/* ============================================================================
 * 6. Forge Canvas Keyboard Shortcut Binding (`FWe`) & Buffer Clone (`LWe`)
 * ========================================================================== */

function FWe(/** @type {boolean} */ e, /** @type {Xen.MaterialExport} */ t, n = "legacy", r = "classic") {
  const __forgeShown = P.useContext(__ForgeWorkspaceVisibility);
  P.useEffect(() => {
    /* FORGE-SLEEP-01: parked Spectral Forge owns no key (letters, Space = play, Ctrl+Z/Y). */
    if (!e || !__forgeShown) return;

    const key = (/** @type {Xen.KeyInput} */ event) => {
      const state = pe.getState();
      const /** @type {HTMLElement} */ target = event.target;
      const inTextOrDialog = !!(
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName) ||
        target?.closest?.("[role=dialog],[role=menu],[role=listbox]")
      );
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName)) return;

      const __arb = globalThis.__XenRuntimeHygiene?.focusArbitrator;
      const __act =
        event.key === " " || event.code === "Space"
          ? "space"
          : (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z"
            ? event.shiftKey
              ? "redo"
              : "undo"
            : (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y"
              ? "redo"
              : null;

      if (__arb && __act) {
        const __t = __arb.resolveTarget({
          action: __act,
          inTextInputOrDialog: inTextOrDialog,
          activeEditorId: globalThis.__XenWaveUIW01?.anyOpen?.() ? "wave-editor" : null,
          visibleRoomId: "forge",
        });
        if (__t.tier === "text-or-dialog" || __t.tier === "pointer-gesture") return;
        if (__t.tier === "active-editor" && __t.ownerId === "wave-editor") {
          if (__act === "space") event.preventDefault();
          return;
        }
      }

      if (event.ctrlKey || event.metaKey) {
        if (event.key.toLowerCase() === "z") {
          event.preventDefault();
          if (event.shiftKey) state.redo();
          else state.undo();
        } else if (event.key.toLowerCase() === "y") {
          event.preventDefault();
          state.redo();
        }
        return;
      }

      if (event.key === " " || event.code === "Space") {
        if (globalThis.__XenWaveUIW01?.anyOpen?.()) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        if (event.repeat) return;
        if (n === "forge3" && __ForgeTransportAccess.hasOwner()) {
          void __ForgeTransportAccess.toggle();
          return;
        }
        if (state.isPlaying) {
          __f333Stop();
          pe.setState(__f333Idle());
          return;
        }
        Id.stop();
        globalThis.__XenWaveUIW01?.stopAllAudio?.();
        __f333PlayCurrent(state, {
          audioMode: r,
          fromPosition: state.playheadPosition,
          onPosition: (p) => pe.getState().setPlayheadPosition(p),
          onEnd: () => pe.setState(__f333Idle()),
        })
          .then((played) => {
            if (played) pe.setState({ isPlaying: true, showPlayheadMarker: true });
          })
          .catch((error) => console.warn("[forge][play]", error));
        return;
      }

      const tools = __XenTs_donorV2Analysis.FORGE_CANVAS_TOOL_SHORTCUTS;
      const lower = event.key.toLowerCase();

      if (state.activeTool === "stamp" && state.stampPhase === "stamping" && state.stampData) {
        if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          state.adjustStampScale(
            event.key === "ArrowRight" ? 0.08 : event.key === "ArrowLeft" ? -0.08 : 0,
            event.key === "ArrowUp" ? 0.08 : event.key === "ArrowDown" ? -0.08 : 0
          );
          return;
        }
        if (lower === "q" || lower === "e") {
          event.preventDefault();
          state.rotateStamp(lower === "q" ? -Math.PI / 32 : Math.PI / 32);
          return;
        }
      }

      if (tools[lower]) state.setActiveTool(tools[lower]);
      else if (lower === "x") state.toggleEraseMode();
      else if (lower === "g") state.setShowGrainLayer(!state.showGrainLayer);
    };

    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [e, n, r, __forgeShown]);
}

function LWe(e) {
  const t = new ph(Math.max(8, e.width), Math.max(8, e.height));
  t.data.set(e.data);
  t.grainData.set(e.grainData);
  return t;
}
