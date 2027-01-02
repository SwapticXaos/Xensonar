/**
 * Spectral Forge — Carrier Machine Projection & Listening-Mode Dispatcher
 *
 * Part of js-010-main-bundle. Projects painted spectral carrier figures onto
 * each listening machine (Antonia, Bert, Cecilia, HarmonicXplorE, Spectral Synth).
 */

// TS-MOD-30/31: painted carrier -> Root Follow notes: src/ts/forge/carrierNoteProjection.ts (Antonia's lines) and
// carrierWindowPlans.ts (Bert's and Cecilia's windows).
const { projectCarrierToNotes: yK } = __XenTs_carrierNoteProjection;
// The donor of the built-in listening modes never changes, so its atlas is built once.
let /** @type {import('../../ts/forge/donorTimbreAtlas').DonorTimbreAtlas | null} */ __neutralDonorAtlas = null;
function DR(/** @type {Xen.Props<'spectralData'>} */ { request, context, spectralData }) {
  const skeleton = IR(spectralData, context.durationSec);
  __neutralDonorAtlas ??= lK(qBe().tensor);
  return {
    rootFollowBuild: yK({
      skeleton,
      bindingPreview: NB(skeleton, __neutralDonorAtlas),
      donorAtlas: __neutralDonorAtlas,
      materialField: null,
      materialAllocationPreview: null,
      materialInterpretationProfile: null,
      bars: request.snapshot.materialExport.bars,
      bpm: context.previewBpm,
      durationSec: context.durationSec,
      carrierIntegralParams: context.carrierIntegralParams,
      carrierIntegralRouteSignature: context.routeSignature,
      carrierIntegralTimbre:
        context.machineId === "harmonic-xplore-direct-carrier"
          ? eK(context.synthLab, context.harmonicXplore)
          : yB(context.synthLab)
    })
  };
}
function SK(e) {
  return {
    ok: e.ok,
    played: e.played,
    target: "root-follow-preview",
    projectName: e.projectName,
    machineId: e.machineId,
    machineLabel: e.machineLabel,
    bodySourceMode: e.bodySourceMode,
    routeSummary: e.routeSummary,
    reason: e.reason,
    noteCount: e.noteCount,
    trackCount: e.trackCount,
    branchALineTrafficCount: e.branchALineTrafficCount,
    b573WindowCount: e.b573WindowCount,
    intervalWindowCount: e.intervalWindowCount,
    durationSec: e.durationSec,
    previewDurationSec: e.previewDurationSec,
    valueSource: e.valueSource,
    valueSourceLabel: $U(e.valueSource),
    cacheHit: e.cacheHit
  };
}
function mx(e) {
  return SK({
    ...e,
    noteCount: e.summary.noteCount,
    trackCount: e.summary.trackCount,
    branchALineTrafficCount: e.summary.branchALineTrafficCount,
    b573WindowCount: e.summary.b573WindowCount,
    intervalWindowCount: e.summary.intervalWindowCount
  });
}
function NOe(e) {
  return SK({
    ...e,
    ok: e.played,
    previewDurationSec: e.durationSec,
    noteCount: e.played ? 1 : 0,
    trackCount: e.played ? 1 : 0,
    branchALineTrafficCount: 0,
    b573WindowCount: 0,
    intervalWindowCount: 0
  });
}
function N0(e) {
  const t = e.harmonicXplore;
  return Ti({
    route: "harmonic-xplore-direct-preview-cache-v2-stable-musical-params",
    harmonicXplore: {
      version: t.version,
      profileId: t.profileId,
      seriesType: t.seriesType,
      phase: t.phase,
      count: t.count,
      rolloff: t.rolloff,
      registerFold: t.registerFold,
      detailDensity: t.detailDensity,
      detailMode: t.detailMode
    },
    previewDurationMs: Math.round(e.previewDurationSec * 1e3),
    previewGain: Math.round(e.previewGain * 1e4),
    previewPitchRatio: Math.round(e.previewPitchRatio * 1e4)
  });
}
async function OOe(/** @type {Xen.Props<'spectralData'>} */ e) {
  const { request: t, context: n, resultCommonFields: r, spectralData: a } = e,
    { synthLab: o, previewBpm: i, previewGain: s, previewPitchRatio: l, durationSec: c } = n,
    d = nv({
      machineId: t.machineId,
      snapshot: t.snapshot,
      durationSec: Ar,
      previewBpm: i,
      synthLab: o,
      paramsHash: "pure-dieter-raw-render"
    }),
    p = rv({
      machineId: t.machineId,
      snapshot: t.snapshot,
      durationSec: Ar,
      previewBpm: i,
      synthLab: o,
      paramsHash: "pure-dieter-raw-render"
    }),
    f = await RB({
      key: d,
      lineageKey: p,
      spectralData: a,
      durationSec: Ar,
      guardSec: 0.22,
      renderFull: () =>
        xt.renderToBuffer(a, t.snapshot.synthMode, t.snapshot.waveformMix, t.onRenderProgress),
      renderWindow: (b, g) =>
        xt.renderToBuffer(b, t.snapshot.synthMode, t.snapshot.waveformMix, t.onRenderProgress, {
          durationSec: g
        })
    });
  return (
    await xt.playRenderedAudioBufferPreview(f.buffer, {
      lifecycleMode: f.cacheHit
        ? "pure-dieter-cached-rendered-preview"
        : "pure-dieter-rendered-preview",
      playbackRate: (Ar / Math.max(0.05, c)) * l,
      volume: s,
      loopPreview: n.loopPreview,
      onPosition: t.onAudioPosition,
      onEnd: t.onAudioEnd
    }),
    NOe({
      played: !0,
      ...r,
      reason: `Pure Dieter · Raw Sound (${n.valueSourceLabel})`,
      cacheHit: f.cacheHit
    })
  );
}
async function zOe(/** @type {Xen.Props<'spectralData'>} */ e) {
  const { request: t, context: n, resultCommonFields: r, spectralData: a } = e,
    o = LR(n.synthLab),
    i = t.machineId === "spektral-synthese-body",
    s = nv({
      machineId: t.machineId,
      snapshot: t.snapshot,
      durationSec: n.durationSec,
      previewBpm: n.previewBpm,
      previewPitchSemitones: t.previewPitchSemitones ?? 0,
      synthLab: o,
      paramsHash: i ? jM(a) : N0(n)
    }),
    l = rv({
      machineId: t.machineId,
      snapshot: t.snapshot,
      durationSec: n.durationSec,
      previewBpm: n.previewBpm,
      previewPitchSemitones: t.previewPitchSemitones ?? 0,
      synthLab: o,
      paramsHash: i ? jM(a) : N0(n),
      lineageParamsHash: i ? "spektral-synthese-local-x-v1" : N0(n)
    }),
    c = (/** @type {Xen.SpectralGrid} */ b, g, y) => {
      const x = {
        spectralData: b,
        synthLab: o,
        harmonicXplore: n.harmonicXplore,
        durationSec: g,
        previewDurationSec: y,
        rootHz: JU(a, n.previewPitchRatio),
        gain: n.previewGain,
        onProgress: t.onRenderProgress,
        cooperative: !!t.onRenderProgress
      };
      return i ? DB(x) : BR(x);
    },
    d = n.loopPreview ? n.durationSec : n.previewDurationSec,
    p = await TU({
      key: s,
      lineageKey: l,
      spectralData: a,
      durationSec: d,
      guardSec: 0.28,
      renderFull: () => c(a, n.durationSec, d),
      renderWindow: (b, g) => c(b, g, g)
    }),
    f = p.value;
  return (
    await xt.playRenderedAudioBufferPreview(f.buffer, {
      lifecycleMode: p.cacheHit
        ? "harmonic-xplore-direct-carrier-cached-preview"
        : "harmonic-xplore-direct-carrier-rendered-preview",
      volume: n.previewGain,
      loopPreview: n.loopPreview,
      onPosition: t.onAudioPosition,
      onEnd: t.onAudioEnd
    }),
    mx({
      ok: !0,
      played: !0,
      ...r,
      reason: `${i ? "Spectral Synthesis" : "HarmonicXplorE Direct"} · ${f.summary.carrierReading} · ${f.summary.oscillatorCount} partials · series ${f.summary.series.join(":")}`,
      summary: {
        noteCount: f.summary.oscillatorCount,
        trackCount: 1,
        branchALineTrafficCount: 0,
        b573WindowCount: 0,
        intervalWindowCount: 0
      },
      cacheHit: p.cacheHit
    })
  );
}
async function vK(/** @type {Xen.Props<'spectralData'>} */ e) {
  const { request, context, spectralData: grid } = e;
  const duration = context.loopPreview ? context.durationSec : context.previewDurationSec,
    sampleRate = 48000,
    descriptor = LB(grid);
  const render = async (/** @type {Xen.SpectralGrid} */ data, seconds) =>
    (
      await __forgePolytraceCooperative(
        {
          descriptor: data === grid ? descriptor : undefined,
          spectralData: data,
          durationSec: seconds,
          sampleRate,
          baseHz: e.baseHz,
          gain: e.gain,
          maxVoices: e.maxVoices,
          timbre: e.timbre,
          readerSettings: context.synthLab.readerSettings
        },
        { onProgress: request.onRenderProgress, check: e.check }
      )
    ).buffer;
  // Miniatures have their own bounded result cache. Avoid calculating full
  // project cache identities and partial-render lineage for this transient job.
  if (e.transient)
    return {
      cacheHit: false,
      cacheKey: null,
      rendered: true,
      buffer: await render(grid, duration)
    };
  const params = FE(
    {
      spectralData: grid,
      durationSec: duration,
      sampleRate,
      baseHz: e.baseHz,
      gain: e.gain,
      maxVoices: e.maxVoices,
      timbre: e.timbre,
      readerSettings: context.synthLab.readerSettings
    },
    descriptor
  );
  // For exact Melodic carriers the same thin raster can represent a different
  // structured score (or have been cached earlier without the score at all).
  // Bind BOTH the complete PCM key and the incremental-render lineage to the
  // verified carrier document. A changed score then renders a FULL buffer; a
  // cropped raster without note metadata can never be spliced into that lineage.
  const __cecExact = e.timbre === "vocal" ? __f333ReadCarrier(grid) : null;
  const __cecDoc = __cecExact ? Ti(__cecExact) : null;
  const __cecToken = __cecDoc === null ? null : da(__cecDoc) + "-" + jBe(__cecDoc);
  const common = {
    machineId: request.machineId,
    snapshot: { ...request.snapshot, synthMode: "polytrace", waveformMix: {} },
    durationSec: context.durationSec,
    previewBpm: context.previewBpm,
    previewPitchSemitones: request.previewPitchSemitones ?? 0,
    synthLab: null,
    paramsHash: e.cachePrefix + ":" + params + (__cecToken ? ":carrier-v2:" + __cecToken : "")
  };
  const key = nv(common),
    lineageKey = rv({
      ...common,
      lineageParamsHash: Ti({
        version: "polytrace-local-x-v1",
        cachePrefix: e.cachePrefix,
        baseHz: Math.round(e.baseHz * 100),
        gain: Math.round(e.gain * 1000),
        maxVoices: e.maxVoices,
        timbre: e.timbre,
        readerSettings: xR(e.timbre ?? "acid", context.synthLab.readerSettings),
        ...(__cecToken ? { verifiedMelodicCarrier: __cecToken } : {})
      })
    });
  const result = await RB({
    key,
    lineageKey,
    spectralData: grid,
    durationSec: duration,
    guardSec: e.timbre === "vocal" ? 0.42 : 0.3,
    renderFull: () => render(grid, duration),
    renderWindow: (data, seconds) => render(data, seconds)
  });
  return {
    cacheHit: result.cacheHit,
    cacheKey: key,
    rendered: !result.cacheHit,
    buffer: result.buffer
  };
}
function AK(/** @type {number} */ e) {
  return Number.isFinite(e) && e > 0 ? e : 110;
}
function xK(/** @type {string} */ e) {
  return e === "branch-a-line-traffic"
    ? {
        timbre: "fm",
        gain: 0.46,
        maxVoices: 12,
        cachePrefix: "antonia-fm-polytrace",
        reasonSuffix: "FM"
      }
    : e === "branch-b573-synth-window"
      ? {
          timbre: "acid",
          gain: 0.52,
          maxVoices: 14,
          cachePrefix: "bert-harmonic-polytrace",
          reasonSuffix: "H-PT"
        }
      : e === "branch-c-interval-body"
        ? {
            timbre: "vocal",
            gain: 0.48,
            maxVoices: 16,
            cachePrefix: "cecilia-vocal-polytrace",
            reasonSuffix: "WT-PT"
          }
        : null;
}
async function HOe(/** @type {Xen.Props<'spectralData'>} */ e) {
  const { request: t, context: n, resultCommonFields: r, spectralData: a } = e,
    { machine: o, previewBpm: i, previewGain: s, durationSec: l } = n,
    c = DR({ request: t, context: n, spectralData: a }).rootFollowBuild;
  if (!c.summary.eligible)
    return mx({ ok: !1, played: !1, ...r, reason: c.summary.reason, summary: c.summary });
  const d = xK(String(t.machineId));
  if (d) {
    const p = await vK({
      request: t,
      context: n,
      spectralData: a,
      baseHz: AK(c.summary.baseHz * n.previewPitchRatio),
      ...d
    });
    return (
      await xt.playRenderedAudioBufferPreview(p.buffer, {
        lifecycleMode: p.cacheHit ? "cached-rendered-buffer" : "fresh-rendered-buffer",
        volume: s,
        loopPreview: n.loopPreview,
        onPosition: t.onAudioPosition,
        onEnd: t.onAudioEnd
      }),
      mx({
        ok: !0,
        played: !0,
        ...r,
        reason: `${o.shortLabel} · ${d.reasonSuffix} (${c.summary.lineCount} lines).`,
        summary: c.summary,
        cacheHit: p.cacheHit
      })
    );
  }
  return (
    await xt.playRootFollowSynthPreview(c.config, {
      label: o.shortLabel,
      bpm: i,
      bars: t.snapshot.materialExport.bars,
      durationSec: l,
      previewDurationSec: n.previewDurationSec,
      rootHz: c.summary.baseHz * n.previewPitchRatio,
      loopPreview: n.loopPreview,
      onPosition: t.onAudioPosition,
      onEnd: t.onAudioEnd
    }),
    mx({ ok: !0, played: !0, ...r, reason: c.summary.reason, summary: c.summary })
  );
}
const VOe = { maxDeltaBins: 18, maxBandwidthRatio: 3.2, minScore: 0.32, maxLinksPerAnchor: 2 };
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function CK(e) {
  return {
    ok: e.ok,
    reason: e.reason,
    projectName: e.projectName,
    machineId: e.machineId,
    machineLabel: e.machineLabel,
    bodySourceMode: e.bodySourceMode,
    routeSummary: e.routeSummary,
    config: e.config,
    durationSec: e.durationSec,
    previewDurationSec: e.previewDurationSec,
    baseHz: e.baseHz,
    noteCount: e.counts.noteCount,
    trackCount: e.counts.trackCount,
    branchALineTrafficCount: e.counts.branchALineTrafficCount,
    b573WindowCount: e.counts.b573WindowCount,
    intervalWindowCount: e.counts.intervalWindowCount,
    valueSource: e.valueSource
  };
}
function p_e(e) {
  return CK({
    ...e,
    config: null,
    counts: {
      noteCount: 0,
      trackCount: 0,
      branchALineTrafficCount: 0,
      b573WindowCount: 0,
      intervalWindowCount: 0
    }
  });
}
function kK(e) {
  return CK({
    ...e,
    counts: {
      noteCount: e.summary.noteCount,
      trackCount: e.summary.trackCount,
      branchALineTrafficCount: e.summary.branchALineTrafficCount,
      b573WindowCount: e.summary.b573WindowCount,
      intervalWindowCount: e.summary.intervalWindowCount
    }
  });
}
function h_e(e) {
  return p_e({
    ...e.commonFields,
    ok: !0,
    reason:
      "Pure Dieter · Raw Oscillator uses the rendered raw body when sending; no synthetic Antonia/B/C pattern plan.",
    baseHz: 55
  });
}
function f_e(/** @type {Xen.Props<'spectralData'>} */ e) {
  const { request: t, context: n, commonFields: r, spectralData: a } = e,
    { rootFollowBuild: o } = DR({ request: t, context: n, spectralData: a });
  return kK({
    ...r,
    ok: o.summary.eligible,
    reason: o.summary.eligible
      ? `HarmonicXplorE Direct · Root Follow config with its own ratio timbre (${n.synthLab.presetId}).`
      : o.summary.reason,
    config: o.summary.eligible ? o.config : null,
    baseHz: o.summary.baseHz,
    summary: o.summary
  });
}
function g_e(/** @type {Xen.Props<'spectralData'>} */ e) {
  const { request: t, context: n, commonFields: r, spectralData: a } = e,
    { rootFollowBuild: o } = DR({ request: t, context: n, spectralData: a });
  return kK({
    ...r,
    ok: o.summary.eligible,
    reason: o.summary.reason,
    config: o.summary.eligible ? o.config : null,
    baseHz: o.summary.baseHz,
    summary: o.summary
  });
}
function PK(e) {
  const t = IB(e),
    n = EB({
      projectName: e.projectName,
      machineId: e.machineId,
      machineLabel: t.machine.shortLabel,
      bodySourceMode: t.bodySourceMode,
      routeSummary: t.machine.summary,
      durationSec: t.durationSec,
      previewDurationSec: t.previewDurationSec,
      valueSource: t.valueSource
    }),
    r = TR(e.snapshot),
    a = { request: e, context: t, commonFields: n, spectralData: r };
  switch (FB(e.machineId)) {
    case "pure-dieter-raw-rendered":
      return h_e(a);
    case "harmonic-xplore-direct":
      return f_e(a);
    case "synthetic-root-follow":
    default:
      return g_e(a);
  }
}
async function IK(/** @type {import('../../ts/forge/hearing').HearingRequest} */ e) {
  const t = IB(e),
    n = EB({
      projectName: e.projectName,
      machineId: e.machineId,
      machineLabel: t.machine.shortLabel,
      bodySourceMode: t.bodySourceMode,
      routeSummary: t.machine.summary,
      durationSec: t.durationSec,
      previewDurationSec: t.previewDurationSec,
      valueSource: t.valueSource
    }),
    r = TR(e.snapshot),
    a = { request: e, context: t, resultCommonFields: n, spectralData: r };
  switch (FB(e.machineId)) {
    case "pure-dieter-raw-rendered":
      return OOe(a);
    case "harmonic-xplore-direct":
      return zOe(a);
    case "synthetic-root-follow":
    default:
      return HOe(a);
  }
}
const y_e = 6,
  S_e = 180;
function v_e(e) {
  return `${e.entryId}:${e.machineId}:${e.valueSource}`;
}
function A_e(/** @type {Xen.Props<'synthLab' | 'harmonicXplore'>} */ e) {
  return e.valueSource === "right-override"
    ? {
        valueSource: e.valueSource,
        selectionOverride: { ...e.selection, machineId: e.machineId, source: "user" },
        synthLabOverride: e.synthLab,
        harmonicXploreOverride: e.harmonicXplore
      }
    : { valueSource: e.valueSource };
}
/** @returns {import('../../ts/forge/hearing').HearingRequest} */
function OB(/** @type {Xen.Props<'synthLab' | 'harmonicXplore'>} */ e) {
  return {
    projectName: e.projectName,
    snapshot: e.snapshot,
    machineId: e.machineId,
    maxPreviewDurationSec: y_e,
    previewPitchSemitones: e.previewPitchSemitones,
    previewGain: e.previewGain,
    previewBpm: e.previewBpm,
    loopPreview: !!e.loopPreview,
    onAudioPosition: e.onAudioPosition,
    onAudioEnd: e.onAudioEnd,
    onRenderProgress: e.onRenderProgress,
    ...A_e({
      machineId: e.machineId,
      valueSource: e.valueSource,
      selection: e.selection,
      synthLab: e.synthLab,
      harmonicXplore: e.harmonicXplore
    })
  };
}
function x_e(e) {
  return {
    selectionPatch: { machineId: e.machineId, source: "user" },
    lastPreviewMachineId: e.machineId,
    auditionValueSource: "right-override"
  };
}
function M_e(e) {
  return !!e.lastPreviewMachineId && e.auditionBusyKey === null;
}
async function EK(e) {
  const rendered = await __f333RenderHearing(
    OB({ ...e, projectName: e.snapshot.materialExport.name, valueSource: "right-override" })
  );
  return {
    warmed: true,
    cacheHit: rendered.cacheHit,
    cacheKey: rendered.cacheKey,
    rendered: !rendered.cacheHit,
    machineId: e.machineId
  };
}
/* xen-lazy:lab */
function n0(e) {
  return {
    identity: e.identity,
    routeKind: e.identity.routeKind,
    reason: e.reason,
    loopPreview: e.loopPreview ?? !1,
    createdAt: e.createdAt ?? Date.now()
  };
}
function w_e(/** @type {string} */ e) {
  return e === "spectral" || e === "basis-hearing";
}
function R_e(/** @type {string} */ e) {
  return e === "spectral" || e === "basis-hearing";
}
function C_e(/** @type {string} */ e, /** @type {boolean} */ t) {
  return e === "basis-hearing"
    ? t
      ? "Listening mode waiting for control release"
      : "Listening mode waiting for controls to settle"
    : t
      ? "Preview is waiting for tool release"
      : "Preview is waiting for an idle tool moment";
}
function zB(e) {
  return (
    e.currentRequest.routeKind !== "none" && e.preparedRequestKey === e.currentRequest.requestKey
  );
}
function P_e(e, t, n) {
  switch (e.kind) {
    case "ready":
    case "playing":
    case "prewarming":
    case "scheduled":
      return e.routeKind === t && e.requestKey === n;
    case "stale":
      return e.routeKind === t && e.currentKey === n;
    case "error":
      return e.routeKind === t && e.requestKey === n;
    case "idle":
    case "dirty":
    default:
      return !1;
  }
}
function I_e(e) {
  return (
    e.kind === "dirty" ||
    e.kind === "scheduled" ||
    e.kind === "prewarming" ||
    e.kind === "stale" ||
    e.kind === "error"
  );
}
function E_e(e) {
  const t = zB({ currentRequest: e.currentRequest, preparedRequestKey: e.preparedRequestKey }),
    n = P_e(e.sessionState, e.currentRequest.routeKind, e.currentRequest.requestKey),
    r = I_e(e.sessionState),
    a = t && (!n || !r || e.sessionState.kind === "ready" || e.sessionState.kind === "playing"),
    o = e.rendering || e.prewarmRendering,
    i = clampUnit(e.rendering ? e.renderProgress : e.prewarmProgress),
    s = o && (e.rendering || (!a && !e.isPlaying)),
    l = s ? Math.max(4, Math.min(99, Math.round(i * 100))) : 0;
  return {
    status:
      e.isPlaying && e.sessionState.kind === "playing"
        ? "playing"
        : a
          ? "prepared"
          : s
            ? "preparing"
            : n && e.sessionState.kind === "stale"
              ? "stale"
              : n && r
                ? "blocked"
                : "idle",
    readyForImmediatePlay: a,
    renderFillActive: s,
    renderFillPercent: l
  };
}
function F_e(e) {
  const t = E_e(e);
  return {
    readyForImmediatePlay: t.readyForImmediatePlay,
    renderFillActive: t.renderFillActive,
    renderFillPercent: t.renderFillPercent
  };
}
const T_e = {
    materialspur: "materialspur-export",
    "root-follow-loop": "root-follow-export",
    "loop-track-direct": "loop-track-direct-export",
    "melodic-pink-lane": "melodic-pink-export"
  },
  L_e = {
    "materialspur-export": "materialspur",
    "root-follow-export": "root-follow-loop",
    "loop-track-direct-export": "loop-track-direct",
    "melodic-pink-export": "melodic-pink-lane"
  },
  jB = "spectralforge-raw-oscillator-material",
  GM = "raw-oscillator-material",
  y_ = "spectralforge-carrier-integral-granular-material",
  NR = "spectralforge-carrier-integral-rendered-material",
  B_e = "spectralforge-carrier-integral";
function D_e(e) {
  return L_e[e] ?? null;
}
function N_e(e) {
  return T_e[e] ?? null;
}
const O_e = new Set([
  "raw-darkpsy-oscillator",
  "harmonic-xplore-direct-carrier",
  "spektral-synthese-body"
]);
function __e(e, t) {
  return e === "raw-darkpsy-oscillator" ||
    e === "spektral-synthese-body" ||
    t === "rendered-material-body"
    ? {
        destination: "root-follow-loop",
        targetId: "root-follow-export",
        routeKind: t,
        signalKind: "raw-audio-body",
        defaultElasticity: "raw-granular-elastic",
        allowedElasticities: ["raw-granular-elastic", "raw-tape-coupled"],
        defaultIsTimeElastic: !0,
        canChooseElasticity: !0,
        tradeoff: "pitch-time-independent-raw-stretch",
        summary:
          e === "spektral-synthese-body"
            ? "Spectral Synthesis enters Root Follow as a rendered descriptor/accent sound body; no synthetic plan that loses the image-descriptor layer."
            : "Rendered/raw audio body can enter the Root Follow Loop; granular time-pitch elasticity is the default.",
        guardrail:
          e === "spektral-synthese-body"
            ? "Spectral Synthesis Root Follow must preserve the heard buffer as a material body until a dedicated descriptor-synthetic Root Follow plan exists."
            : "Raw Audio in Root Follow must preserve the distinction between granular elasticity and tape-like pitch/time coupling."
      }
    : {
        destination: "root-follow-loop",
        targetId: "root-follow-export",
        routeKind: t,
        signalKind: "synthetic-carrier-body",
        defaultElasticity: "synthetic-time-elastic",
        allowedElasticities: ["synthetic-time-elastic"],
        defaultIsTimeElastic: !0,
        canChooseElasticity: !1,
        tradeoff: "root-follow-synthetic-default",
        summary: "Synthetic carrier readings are time-elastic by default in Root Follow Loop.",
        guardrail: "Root Follow synth paths must not be treated as rigid rendered audio loops."
      };
}
function z_e(e, t) {
  const n = e === "raw-darkpsy-oscillator";
  return {
    destination: "materialspur",
    targetId: "materialspur-export",
    routeKind: t,
    signalKind: n || t === "rendered-material-body" ? "raw-audio-body" : "synthetic-carrier-body",
    defaultElasticity: "fixed-rendered-audio",
    allowedElasticities: ["fixed-rendered-audio"],
    defaultIsTimeElastic: !1,
    canChooseElasticity: !1,
    tradeoff: "material-track-fixed-render",
    summary: n
      ? "Pure Dieter is rendered for Material Track as an audible raw-material WAV body."
      : "Material Track receives a stable audible material entry; Root Follow elasticity remains separate.",
    guardrail:
      "Sending to Material Track and sending to Root Follow are two distinct target routes; neither may silently replace the other."
  };
}
function j_e(e) {
  return {
    destination: "loop-track-direct",
    targetId: "loop-track-direct-export",
    routeKind: e,
    signalKind: "synthetic-carrier-body",
    defaultElasticity: "synthetic-time-elastic",
    allowedElasticities: ["synthetic-time-elastic", "fixed-rendered-audio"],
    defaultIsTimeElastic: !0,
    canChooseElasticity: !0,
    tradeoff: "root-follow-synthetic-default",
    summary: "Direct loop-track export for raw synthetic carrier bodies.",
    guardrail: "Raw Oscillator must not disappear merely because no donor/timbre step preceded it."
  };
}
function G_e(e, t) {
  const n = O_e.has(e);
  return {
    destination: "melodic-pink-lane",
    targetId: "melodic-pink-export",
    routeKind: t,
    signalKind: n ? "raw-audio-body" : "synthetic-carrier-body",
    defaultElasticity: n ? "raw-granular-elastic" : "synthetic-time-elastic",
    allowedElasticities: n
      ? ["raw-granular-elastic", "raw-tape-coupled"]
      : ["synthetic-time-elastic"],
    defaultIsTimeElastic: !0,
    canChooseElasticity: n,
    tradeoff: n ? "pitch-time-independent-raw-stretch" : "root-follow-synthetic-default",
    summary:
      e === "harmonic-xplore-direct-carrier"
        ? "Pink Track receives HarmonicXplorE as a rendered Raw Audio material body; no synthetic reinterpretation of the pink track."
        : e === "spektral-synthese-body"
          ? "Pink Track receives Spectral Synthesis as a rendered descriptor/accent sound body; no synthetic reinterpretation of the pink track."
          : n
            ? "Pink Track receives a raw/granular material body; not an Audio Paint field clip."
            : "Pink Track receives a Carrier Integral field clip; the synth remains synthetic and is not indiscriminately granularized.",
    guardrail:
      "Hybrid loop outputs must not be granularized indiscriminately; source and elasticity must remain identifiable per element."
  };
}
function FK(e) {
  const t = mo(e.machineId),
    n = N_e(e.destination);
  return !n || !t.targetSupport[n]
    ? null
    : e.destination === "root-follow-loop"
      ? __e(t.id, t.rootFollowRoute)
      : e.destination === "materialspur"
        ? z_e(t.id, t.materialRoute)
        : e.destination === "loop-track-direct"
          ? j_e(t.materialRoute)
          : G_e(t.id, t.materialRoute);
}
function H_e(/** @type {string} */ e) {
  return ["materialspur", "root-follow-loop", "loop-track-direct", "melodic-pink-lane"]
    .map((t) => FK({ machineId: e, destination: t }))
    .filter((t) => t !== null);
}
function kg(e, t) {
  return {
    machineId: e.machine.id,
    targetId: e.targetId,
    destination: e.destination,
    contract: e.contract,
    ...t
  };
}
const V_e = ["raw-darkpsy-oscillator", "harmonic-xplore-direct-carrier", "spektral-synthese-body"],
  W_e = new Set(V_e),
  q_e = {
    "raw-darkpsy-oscillator": {
      machineId: "raw-darkpsy-oscillator",
      materialEntryKind: "raw-oscillator-material",
      sourceVersion: "spectralforge-pure-dieter-raw-melodic-material-3.2.91.7.5.77",
      renderModePrefix: "pure-dieter-raw-melodic-material",
      stableIdPrefix: "pure-dieter-raw-melodic-material",
      workspaceOrigin: jB,
      summary:
        "Pure Dieter is passed to the pink track as a rendered raw-material body; no Antonia/B/C conversion and no Audio Paint field clip.",
      guardrail:
        "Pure Dieter may reach the pink track only as a raw-audio material body; no synthetic CarrierLoopBody adapter and no reinterpretation as an Audio Paint field clip.",
      uiTitle: "Pure Dieter is passed to Melodic Loop as a rendered Raw Audio material body.",
      uiButtonLabel: "Send to Melodic Loop",
      uiPanelSummary: "opens the Melodic Loop import menu · Raw Audio mode available",
      uiPanelDetail: "Pure Dieter enters the pink track as a Raw Audio material body."
    },
    "harmonic-xplore-direct-carrier": {
      machineId: "harmonic-xplore-direct-carrier",
      materialEntryKind: "carrier-granular-material",
      sourceVersion: "spectralforge-harmonic-xplore-raw-melodic-material-3.2.91.7.5.150",
      renderModePrefix: "harmonic-xplore-raw-melodic-material",
      stableIdPrefix: "harmonic-xplore-raw-melodic-material",
      workspaceOrigin: y_,
      summary:
        "HarmonicXplorE is passed to the pink track as the most recently heard direct-renderer sound body; no Pure Dieter fallback.",
      guardrail:
        "The HarmonicXplorE melodic handoff must preserve the heard ratio/sound body as audio; no synthetic pink-track reinterpretation, no Audio Paint field clip, and no Pure Dieter raw path.",
      uiTitle:
        "HarmonicXplorE is passed to Melodic Loop as the last-heard Raw Audio material body.",
      uiButtonLabel: "Send to Melodic Loop",
      uiPanelSummary: "opens the Melodic Loop import menu · Raw Audio mode available",
      uiPanelDetail: "HarmonicXplorE enters the pink track as a rendered Raw Audio material body."
    },
    "spektral-synthese-body": {
      machineId: "spektral-synthese-body",
      materialEntryKind: "carrier-granular-material",
      sourceVersion: "spectralforge-spektral-synthese-raw-melodic-material-3.2.91.7.7.8",
      renderModePrefix: "spektral-synthese-raw-melodic-material",
      stableIdPrefix: "spektral-synthese-raw-melodic-material",
      workspaceOrigin: y_,
      summary:
        "Spectral Synthesis is passed to the pink track as the heard descriptor/accent sound body; no HX or Pure Dieter fallback.",
      guardrail:
        "The Spectral Synthesis melodic handoff must preserve the rendered descriptor buffer as audio; the image-descriptor and accent layer must not disappear inside a generic synthetic pink-track adapter.",
      uiTitle:
        "Spectral Synthesis is passed to Melodic Loop as the last-heard Raw Audio material body.",
      uiButtonLabel: "Send to Melodic Loop",
      uiPanelSummary: "opens the Melodic Loop import menu · Raw Audio mode available",
      uiPanelDetail:
        "Spectral Synthesis enters the pink track as a rendered descriptor/accent sound body."
    }
  };
function Q_e(e) {
  return W_e.has(e);
}
function GB(e) {
  return Q_e(e) ? q_e[e] : null;
}
function U_e(e) {
  const t = GB(e.machine.id);
  if (!t) throw new Error(`Raw melodic material handoff is not defined for ${e.machine.id}.`);
  return kg(e, {
    materialEntryKind: t.materialEntryKind,
    renderSource: "raw-spectral-buffer",
    rootFollowConfigKind: "none",
    melodicHandoffKind: "raw-material",
    usesAudioPaintImportDetail: !0,
    clearsAudioPaintPendingHandoff: !0,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: t.sourceVersion,
    renderModePrefix: t.renderModePrefix,
    stableIdPrefix: t.stableIdPrefix,
    workspaceOrigin: t.workspaceOrigin,
    projectionMode: "grained",
    rootFollowMembershipConfig: "none",
    requiresAudibleRenderedBody: !0,
    summary: t.summary,
    guardrail: t.guardrail
  });
}
function K_e(e) {
  return u3e(e).bodyKind === "raw-material-body" ? "raw-direct-body" : "synthetic-artifact-body";
}
function $_e(e) {
  return U_e(e);
}
function X_e(e) {
  const { machine: t } = e;
  return kg(e, {
    materialEntryKind: "audio-paint-field-clip",
    renderSource: "root-follow-config-buffer",
    rootFollowConfigKind: "none",
    melodicHandoffKind: "audio-paint-field",
    usesAudioPaintImportDetail: !0,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !0,
    sourceVersion: "spectralforge-carrier-integral-audio-paint-core-six-7.7.43",
    renderModePrefix: "carrier-integral",
    stableIdPrefix: "carrier-integral",
    workspaceOrigin: B_e,
    projectionMode: "scattered",
    rootFollowMembershipConfig: "none",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} is handed to the pink track as a Carrier Integral field clip; the import dialog decides the variant reading.`,
    guardrail: "Audio Paint field clips must not additionally carry old raw-material handoffs."
  });
}
function Y_e(e) {
  const { machine: t } = e,
    n = t.id === "raw-darkpsy-oscillator";
  return kg(e, {
    materialEntryKind: n ? "raw-oscillator-material" : "carrier-rendered-material",
    renderSource: n ? "raw-spectral-buffer" : "root-follow-config-buffer",
    rootFollowConfigKind: "material-flowing",
    melodicHandoffKind: "none",
    usesAudioPaintImportDetail: !1,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: n
      ? "spectralforge-raw-carrier-material-6.8.39"
      : "spectralforge-carrier-integral-rendered-material-core-six-7.7.43",
    renderModePrefix: n ? GM : "carrier-integral-rendered-material",
    stableIdPrefix: n ? GM : "carrier-integral-rendered-material",
    workspaceOrigin: n ? jB : NR,
    projectionMode: "grained",
    rootFollowMembershipConfig: "material-flowing",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} goes to Root Follow as a material body; Root Follow reads it through material/granular elasticity.`,
    guardrail:
      "Material-body Root Follow must not silently switch into the synthetic Antonia/Bert/Cecilia plan."
  });
}
function J_e(e) {
  const { machine: t } = e;
  return kg(e, {
    materialEntryKind: "carrier-rendered-material",
    renderSource: "root-follow-config-buffer",
    rootFollowConfigKind: "artifact-config",
    melodicHandoffKind: "none",
    usesAudioPaintImportDetail: !1,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: "spectralforge-carrier-integral-rendered-material-core-six-7.7.43",
    renderModePrefix: "carrier-integral-rendered-material",
    stableIdPrefix: "carrier-integral-rendered-material",
    workspaceOrigin: NR,
    projectionMode: "grained",
    rootFollowMembershipConfig: "artifact-config",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} goes into the bank with its own synthetic Root Follow plan.`,
    guardrail:
      "Synthetic Carrier interpretations must not alias as Raw/Pure Dieter material bodies."
  });
}
function S_(e) {
  const { machine: t } = e,
    n = t.id === "raw-darkpsy-oscillator";
  return kg(e, {
    materialEntryKind: n ? "raw-oscillator-material" : "carrier-rendered-material",
    renderSource: n ? "raw-spectral-buffer" : "root-follow-config-buffer",
    rootFollowConfigKind: "none",
    melodicHandoffKind: "none",
    usesAudioPaintImportDetail: !1,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: n
      ? "spectralforge-raw-carrier-material-6.8.39"
      : "spectralforge-carrier-integral-rendered-material-core-six-7.7.43",
    renderModePrefix: n ? GM : "carrier-integral-rendered-material",
    stableIdPrefix: n ? GM : "carrier-integral-rendered-material",
    workspaceOrigin: n ? jB : NR,
    projectionMode: "grained",
    rootFollowMembershipConfig: "none",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} is registered as an audible Material Track WAV body.`,
    guardrail:
      "Material Track entries from the lab library must be audible WAV bodies, not empty Audio Paint shells."
  });
}
function v_(e) {
  const { machine: t } = e;
  return kg(e, {
    materialEntryKind: "carrier-rendered-material",
    renderSource: "root-follow-config-buffer",
    rootFollowConfigKind: "none",
    melodicHandoffKind: "none",
    usesAudioPaintImportDetail: !1,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: "spectralforge-carrier-integral-rendered-material-core-six-7.7.43",
    renderModePrefix: "carrier-integral-rendered-material",
    stableIdPrefix: "carrier-integral-rendered-material",
    workspaceOrigin: NR,
    projectionMode: "grained",
    rootFollowMembershipConfig: "none",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} uses the rendered material-body path.`,
    guardrail: "Non-explicit targets must not trigger hidden Melodic or Root Follow handoffs."
  });
}
