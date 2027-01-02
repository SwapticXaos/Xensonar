/**
 * Spectral Forge — Composition Preflight, Pink Render & Workspace Controller
 *
 * Part of js-019f-xen-chunk-forge-hearing-ui. Owns SFML preflight validation
 * (__xenSfmlPreflightContract, __XenSFMLP8), direct pink-render planning
 * (__xenForgePinkPlan, __xenForgePinkRender), and primary composition state UI (x6e).
 * Preview & transport trim panels continue in 07b_preview_controls_and_panels.js.
 */

function dje(e, t, /** @type {number} */ n, /** @type {string} */ r) {
  const a = Math.max(1, e.baseHz || 220),
    o = new Map(e.tracks.map((c) => [c.id, Number.isFinite(c.pan ?? NaN) ? Number(c.pan) : 0])),
    i = new Map(
      e.tracks.map((c) => [
        c.id,
        Number.isFinite(c.volume ?? NaN) ? Math.max(0, Math.min(1.5, Number(c.volume))) : 0.75
      ])
    ),
    s = new Map(e.tracks.map((c) => [c.id, c.instrumentPreset])),
    l = e.notes
      .filter((c) => c.durationBeats > 0)
      .map((c, d) => {
        const p = t.geometry?.version === 1 ? __xenCarrierAbsoluteHz(e, c) : UB(e, c);
        return {
          id: `${c.id || "note"}-${d}`,
          voiceId: c.sourceVoiceId ?? c.id ?? `${c.trackId}-${d}`,
          trackId: c.trackId,
          startRatio: Math.max(0, Math.min(1, c.startBeat / Math.max(1e-4, n))),
          geometryVersion: t.geometry?.version === 1 ? 1 : null,
          durationRatio: Math.max(
            t.geometry?.version === 1 ? 1e-9 : 0.001,
            Math.min(
              1,
              (Math.max(t.geometry?.version === 1 ? 1e-9 : 0.03125, c.durationBeats) *
                Math.max(0.05, Math.min(2, c.gate || 1))) /
                Math.max(1e-4, n)
            )
          ),
          relativeSemitones:
            t.geometry?.version === 1
              ? 12 * Math.log2(p / a)
              : Math.max(-72, Math.min(72, 12 * Math.log2(p / a))),
          velocity: Math.max(
            0.02,
            Math.min(1, Number.isFinite(c.velocity ?? NaN) ? Number(c.velocity) : 0.75)
          ),
          gate: Math.max(0.05, Math.min(2, Number.isFinite(c.gate ?? NaN) ? Number(c.gate) : 1)),
          pan: Math.max(-1, Math.min(1, o.get(c.trackId) ?? 0)),
          trackVolume: Math.max(0, Math.min(1.5, i.get(c.trackId) ?? 0.75)),
          sourceLineHz: Number.isFinite(p) ? p : null,
          localField: c.localField ?? null,
          spectralWindowMeta: c.spectralWindowMeta ?? null,
          instrumentPresetOverride: QB(c.instrumentPresetOverride ?? s.get(c.trackId) ?? null)
        };
      });
  return {
    schemaVersion: "carrier-integral-field-v1",
    variant: r,
    label: t.prism ?? "Fretless Field",
    sourceMachineId: t.machineId ?? null,
    sourcePrism: t.prism ?? null,
    sourceBaseHz: a,
    sourceBars: Math.max(1, e.bars || 1),
    sourceBeatsPerBar: Math.max(1, e.beatsPerBar || 4),
    totalBeats: Math.max(1e-4, n),
    voices: l
  };
}
function mje(e, t, n, r, /** @type {string} */ mode) {
  const a = r?.trackId ?? ije,
    o = r?.color ?? sje,
    i = n.prism ? `Carrier · ${n.prism}` : "Carrier Figure";
  let s = e.tracks.find((c) => c.id === a) ?? null;
  const l = mode === "scattered" ? "glassPad" : lje(t);
  return (
    s ||
      (e.tracks.push(
        uR(
          {
            id: a,
            label: i,
            color: o,
            volume: 0.82,
            instrumentRole: "texture",
            instrumentPreset: l,
            patternPresetId: "patternA",
            pan: 0,
            enabled: !0
          },
          e.tracks.length
        )
      ),
      (s = e.tracks.find((c) => c.id === a) ?? null)),
    s &&
      ((s.label = i),
      (s.color = o),
      (s.instrumentRole = "texture"),
      (s.instrumentPreset = mode === "scattered" ? s.instrumentPreset : l),
      (s.enabled = !0)),
    { track: s, fallbackPreset: s?.instrumentPreset ?? l, trackId: a }
  );
}
function pje(e) {
  const {
    draft: t,
    detail: n,
    config: r,
    pattern: a,
    anchorRoundedHz: o,
    fallbackPreset: i,
    maxUnits: s,
    unitsPerBeat: l,
    trackId: c,
    pendingPitchAnchor: d
  } = e;
  const base = Math.max(1, a.baseHz || 220),
    timbre = null,
    notes = [];
  for (const source of a.notes.filter((note) => note.durationBeats > 0)) {
    const start = Math.max(0, source.startBeat * l),
      end = Math.min(
        s,
        (source.startBeat + source.durationBeats * Math.max(0.05, Math.min(2, source.gate || 1))) *
          l
      );
    if (!(end > start)) continue;
    const pitch = Array.isArray(source.compiledPitchSemitones)
      ? source.compiledPitchSemitones
      : M_(source, "pitch-elastic", 128);
    const voiceId = source.sourceVoiceId ?? source.id;
    let run = null;
    const emit = () => {
      if (!run) return;
      const duration = Math.max(n.geometry?.version === 1 ? 1e-6 : 0.0625, run.end - run.start),
        note = Fi(t, {
          trackId: c,
          channelIndex: run.channel,
          startUnit: run.start,
          durationUnits: duration,
          velocity: Math.max(0.02, Math.min(1, source.velocity ?? 0.72)),
          fadeInUnits: Math.min(l * 0.02, duration * 0.08),
          fadeOutUnits: Math.min(l * 0.03, duration * 0.1)
        });
      Object.assign(note, {
        renderSourceKind: "synth-live",
        noteClass: "standard",
        octaveOffset: 0,
        instrumentPresetOverride: null,
        carrierIntegralTimbre: null,
        carrierSourceVoiceId: voiceId,
        carrierGeometryVersion: n.geometry?.version === 1 ? 1 : null,
        durationUnits: duration,
        anchorHz: run.hz,
        sourceTempoBpm: null,
        sourceLoopDurationSec: null,
        pendingPitchAnchor: d === true
      });
      notes.push(pr(t, note));
    };
    // Every source voice owns its own grid path; coincident target cells never deduplicate different voices.
    for (let cell = Math.floor(start); cell < Math.ceil(end); cell++) {
      const left = Math.max(start, cell),
        right = Math.min(end, cell + 1);
      if (!(right > left)) continue;
      const phase = ((left + right) / 2 - start) / (end - start),
        hz =
          o *
          ((n.geometry?.version === 1 ? __xenCarrierAbsoluteHz(a, source) : UB(a, source)) / base) *
          Math.pow(2, (pitch ? NE(pitch, phase) : 0) / 12),
        anchor = WB(t, hz, true),
        channel = HK(t, anchor.anchorIndex);
      if (run && run.channel === channel && Math.abs(run.end - left) < 1e-7) run.end = right;
      else {
        emit();
        run = { channel, start: left, end: right, hz: anchor.roundedAnchorHz };
      }
    }
    emit();
  }
  return notes;
}
function hje(e) {
  const {
      draft: t,
      channelIndex: n,
      totalBeats: r,
      maxUnits: a,
      unitsPerBeat: o,
      fallbackPreset: i,
      velocity: s,
      trackId: l,
      pendingPitchAnchor: c
    } = e,
    d = 0,
    p = Math.max(0.125, Math.min(a, r * o)),
    f = Fi(t, {
      trackId: l,
      channelIndex: n,
      startUnit: d,
      durationUnits: p,
      velocity: s,
      fadeInUnits: Math.max(0, Math.min(o * 0.25, p * 0.08)),
      fadeOutUnits: Math.max(0, Math.min(o * 0.25, p * 0.08))
    });
  return (
    (f.renderSourceKind = "synth-live"),
    (f.noteClass = "carrier-field"),
    (f.octaveOffset = 0),
    (f.instrumentPresetOverride = i),
    (f.sourceTempoBpm = null),
    (f.sourceLoopDurationSec = null),
    (f.pendingPitchAnchor = c === !0),
    f
  );
}
function fje(e, t, n, r) {
  const a = t.config ?? null,
    o = a?.synthPattern ?? null,
    i = qB(t.projectionMode),
    s = WB(e, n);
  if (!a || !o || !Array.isArray(o.notes) || o.notes.length === 0)
    return {
      applied: !1,
      reason: "This lens does not yet have a synthetic pink-track plan.",
      noteCount: 0,
      roundedAnchorHz: s.roundedAnchorHz,
      roundedAnchorLabel: s.roundedAnchorLabel
    };
  if (i === "grained")
    return {
      applied: !1,
      reason:
        "Raw Audio uses the rendered material body. Choose the Raw Audio entry in the import menu and confirm the import.",
      noteCount: 0,
      roundedAnchorHz: s.roundedAnchorHz,
      roundedAnchorLabel: s.roundedAnchorLabel
    };
  const l = Da(Math.max(1, Math.round(t.bars || o.bars || 1)));
  l > e.bars && ((e.bars = l), (e.timeGuideMarkers = ll(e.bars, e.beatsPerBar, e.segmentCount)));
  const { fallbackPreset: c, trackId: d } = mje(e, a, t, r, i),
    p = Li(e),
    f = Mu(e);
  e.notes = e.notes.filter((v) => v.trackId !== d);
  const b = l * Math.max(1, o.beatsPerBar || e.beatsPerBar || 4),
    g = HK(e, s.anchorIndex),
    y = o.notes.reduce((v, w) => Math.max(v, w.velocity || 0), 0.75),
    x = t.carrierIntegralTimbre ?? a.synthPatch?.carrierIntegralTimbre ?? null;
  let A = [],
    M = "";
  if (i === "scattered")
    ((A = pje({
      draft: e,
      detail: t,
      config: a,
      pattern: o,
      anchorRoundedHz: s.roundedAnchorHz,
      fallbackPreset: c,
      maxUnits: f,
      unitsPerBeat: p,
      trackId: d,
      pendingPitchAnchor: r?.pendingPitchAnchor === !0
    })),
      (M = `${t.prism ?? "Carrier"} applied as scattered experimental grid projection`));
  else {
    const v = /** @type {any} */ (hje({
      draft: e,
      channelIndex: g,
      totalBeats: b,
      maxUnits: f,
      unitsPerBeat: p,
      fallbackPreset: c,
      velocity: Math.max(0.18, Math.min(1, y)),
      trackId: d,
      pendingPitchAnchor: r?.pendingPitchAnchor === !0
    }));
    ((v.carrierIntegralTimbre = i === "last-hearing" ? (t.fieldTimbre ?? null) : null),
      (v.anchorHz = s.roundedAnchorHz),
      (v.carrierGeometryVersion = t.geometry?.version === 1 ? 1 : null),
      i === "monotone"
        ? ((v.localField = uje(o, b)),
          (v.carrierIntegralField = null),
          (M = `${t.prism ?? "Carrier"} applied as a monotone anchor body across ${l} bar${l === 1 ? "" : "s"}`))
        : ((v.localField = null),
          (v.carrierIntegralField = dje(o, t, b, "last-hearing")),
          (M = `${t.prism ?? "Carrier"} applied as a Fretless Field · polyphonic field clip across ${l} bar${l === 1 ? "" : "s"}`)),
      (A =
        v.carrierIntegralField?.voices.length > 192
          ? Array.from(
              { length: Math.ceil(v.carrierIntegralField.voices.length / 192) },
              (_, part) =>
                pr(e, {
                  ...v,
                  id: v.id + "-part-" + part,
                  carrierIntegralField: {
                    ...v.carrierIntegralField,
                    voices: v.carrierIntegralField.voices.slice(part * 192, (part + 1) * 192)
                  }
                })
            )
          : [pr(e, v)]));
  }
  for (const note of A) {
    note.sourceMaterialId = t.entryId ?? null;
    note.carrierTransfer = {
      version: 1,
      mode: i,
      materialId: t.entryId ?? null,
      projectId: t.carrierProjectId ?? null,
      revision: t.carrierRevision ?? null,
      sourceVoiceId: note.carrierSourceVoiceId ?? null,
      geometryVersion: t.geometry?.version ?? null,
      fallbackKind: t.fallback?.kind ?? null
    };
  }
  return (
    e.notes.push(...A),
    (e.selectedTrackId = d),
    (e.selectedNoteId = A[0]?.id ?? null),
    e.activeTrackIds.includes(d) || e.activeTrackIds.push(d),
    {
      applied: A.length > 0,
      reason: M,
      noteCount: A.length,
      roundedAnchorHz: s.roundedAnchorHz,
      roundedAnchorLabel: s.roundedAnchorLabel
    }
  );
}
const OR = "xensonar:pending-carrier-integral-pink-export",
  KB = "xensonar:pending-carrier-integral-raw-material-melodic-export",
  L_ = "xensonar:open-material-import",
  _E = "xensonar:request-material-import",
  gje = ["last-hearing", "grained", "scattered", "monotone"],
  bje = "grained";
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const VK = "xensonar:carrier-integral-audio-paint-registry-v1",
  WK = OR;
function Aje(e) {
  return JSON.stringify(e);
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function _R() {
  return typeof window < "u" && typeof window.sessionStorage < "u";
}
function QK() {
  if (!_R()) return {};
  try {
    const e = window.sessionStorage.getItem(VK);
    if (!e) return {};
    const t = JSON.parse(e);
    return t && typeof t == "object" ? t : {};
  } catch {
    return {};
  }
}
function wje(e) {
  if (_R())
    try {
      window.sessionStorage.setItem(VK, JSON.stringify(e));
    } catch {}
}
function UK(e) {
  if (!e?.entryId) return;
  const t = QK();
  if (((t[e.entryId] = e), wje(t), _R()))
    try {
      window.sessionStorage.setItem(WK, JSON.stringify(e));
    } catch {}
}
/* xen-lazy:canonical */
const lA = (e) => String(e || "").toLowerCase(),
  jE = (e, t) => t.some((n) => e.includes(n)),
  zR = (e) => ({
    renderMode: lA(e.renderMode),
    workspaceOrigin: lA(e.workspaceOrigin),
    sourceVersion: lA(e.sourceVersion),
    routeSummary: lA(e.routeSummary)
  });
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const B_ = KB,
  Tje = OR;
function Lje(e, t) {
  if (__forgeRenderedMachine(e.machineId)) return __FractaliaLiveTransfer.prepare(e, t);
  const n =
      e.valueSource === "right-override"
        ? oi(e.harmonicXploreOverride ?? e.currentHarmonicXplore, e.currentHarmonicXplore)
        : oi(
            e.storedHarmonicXplore ?? e.snapshot.carrierIntegralHarmonicXplore ?? null,
            NM(
              e.storedSynthLab ?? e.snapshot.carrierIntegralSynthLab ?? null,
              e.currentHarmonicXplore
            )
          ),
    r = PK({
      projectName: e.entry.name,
      snapshot: e.snapshot,
      machineId: e.machineId,
      maxPreviewDurationSec: 6,
      previewPitchSemitones: e.previewPitchSemitones,
      previewGain: t.previewGain,
      previewBpm: e.previewBpm,
      valueSource: e.valueSource,
      selectionOverride: e.selectionOverride,
      synthLabOverride: e.synthLabOverride,
      harmonicXploreOverride: n
    }),
    a = TR(e.snapshot, { widthMode: "legacy-fixed-width" });
  return (
    Hze({
      spectralData: a,
      projectName: e.entry.name,
      machineId: e.machineId,
      targetId: e.targetId,
      targetLabel: e.targetLabel,
      renderSource: t.transferPlan.renderSource,
      melodicHandoffKind: t.transferPlan.melodicHandoffKind
    }),
    { executionPlan: t, activeHarmonicXplore: n, artifact: r, spectralData: a }
  );
}
async function Bje(e, t) {
  const { executionPlan: n } = t,
    { materialBodyPreviewCacheKey: r, transferPlan: a } = n,
    o =
      __forgeRenderedMachine(e.machineId) ||
      e.machineId === "harmonic-xplore-direct-carrier" ||
      e.machineId === "spektral-synthese-body" ||
      gB(e.machineId) !== null,
    i = o ? null : Aze(r),
    s = i
      ? {
          buffer: i,
          audioIdentityKey: da(
            [
              "carrier-integral-transfer-audio-identity-v1",
              "material-body-cache",
              r ?? "no-material-cache-key",
              a.renderSource,
              e.machineId,
              e.targetId
            ].join("|")
          ),
          audioIdentitySource: "material-body-cache"
        }
      : await Dje(e, t),
    l = s.buffer;
  !i && !o && xze(r, l);
  const c = DK(l);
  Oje({ machineLabel: n.machineLabel, transferPlan: a, renderedStats: c });
  const d = lg(l);
  return (
    _je({ machineLabel: n.machineLabel, transferPlan: a, renderedBlob: d }),
    {
      renderedBuffer: l,
      renderedStats: c,
      renderedBlob: d,
      renderedDurationSec: Math.max(0.25, l.length / Math.max(1, l.sampleRate)),
      audioIdentityKey: s.audioIdentityKey,
      audioIdentitySource: s.audioIdentitySource
    }
  );
}
async function Dje(e, t) {
  if (__forgeRenderedMachine(e.machineId)) return __FractaliaLiveTransfer.render(e, t);
  const { artifact: n, executionPlan: r, spectralData: a } = t,
    { durationSec: o, transferPlan: i } = r,
    s = gB(e.machineId);
  if (s) {
    const l = tK({
        spectralData: a,
        durationSec: o,
        sampleRate: 48e3,
        baseHz: n.baseHz ?? 110,
        timbre: s,
        gain: s === "fm" ? 0.46 : s === "acid" ? 0.52 : 0.48,
        maxVoices: s === "fm" ? 12 : s === "acid" ? 14 : 16,
        readerSettings: r.activeSynthLab.readerSettings
      }),
      c = l.buffer.getChannelData(0);
    for (let d = 0; d < c.length; d++) c[d] *= r.previewGain;
    return {
      buffer: l.buffer,
      audioIdentityKey: da(`${l.audioIdentityKey}|gain:${r.previewGain}`),
      audioIdentitySource: "polytrace-reader-renderer"
    };
  }
  switch (i.renderSource) {
    case "raw-spectral-buffer":
      return e.machineId === "harmonic-xplore-direct-carrier"
        ? D_(t)
        : e.machineId === "spektral-synthese-body"
          ? N_(t)
          : cA(
              xt.renderToBuffer(a, e.snapshot.synthMode, e.snapshot.waveformMix),
              e,
              t,
              "audio-engine-fallback"
            );
    case "root-follow-config-buffer":
      return e.machineId === "harmonic-xplore-direct-carrier"
        ? D_(t)
        : e.machineId === "spektral-synthese-body"
          ? N_(t)
          : n.config
            ? cA(
                gze({ config: n.config, durationSec: o, bpm: e.previewBpm }),
                e,
                t,
                "root-follow-config-buffer"
              )
            : cA(
                xt.renderToBuffer(a, e.snapshot.synthMode, e.snapshot.waveformMix),
                e,
                t,
                "audio-engine-fallback"
              );
    default:
      return cA(
        xt.renderToBuffer(a, e.snapshot.synthMode, e.snapshot.waveformMix),
        e,
        t,
        "audio-engine-fallback"
      );
  }
}
function Nje(e) {
  return da(
    [
      "carrier-integral-transfer-audio-identity-v1",
      e.source,
      e.request.machineId,
      e.request.targetId,
      e.context.executionPlan.transferPlan.renderSource,
      e.context.executionPlan.durationSec,
      e.request.previewBpm,
      e.request.previewPitchSemitones,
      e.context.executionPlan.sourceBars
    ].join("|")
  );
}
async function cA(/** @type {Promise<AudioBuffer>} */ e, t, n, /** @type {string} */ r) {
  return {
    buffer: await e,
    audioIdentityKey: Nje({ request: t, context: n, source: r }),
    audioIdentitySource: r
  };
}
async function D_(e) {
  const { activeHarmonicXplore: t, artifact: n, executionPlan: r, spectralData: a } = e,
    { activeSynthLab: o, durationSec: i, previewGain: s } = r,
    l = await BR({
      spectralData: a,
      synthLab: LR(o),
      harmonicXplore: t,
      durationSec: i,
      previewDurationSec: i,
      rootHz: n.baseHz ?? 110,
      gain: s
    });
  return {
    buffer: l.buffer,
    audioIdentityKey: l.summary.directEngineKey,
    audioIdentitySource: "harmonic-xplore-direct-summary"
  };
}
async function N_(e) {
  const { activeHarmonicXplore: t, artifact: n, executionPlan: r, spectralData: a } = e,
    { activeSynthLab: o, durationSec: i, previewGain: s } = r,
    l = await DB({
      spectralData: a,
      synthLab: LR(o),
      harmonicXplore: t,
      durationSec: i,
      previewDurationSec: i,
      rootHz: n.baseHz ?? 110,
      gain: s
    });
  return {
    buffer: l.buffer,
    audioIdentityKey: l.summary.directEngineKey,
    audioIdentitySource: "spektral-synthese-summary"
  };
}
function Oje(e) {
  if (e.transferPlan.requiresAudibleRenderedBody && e.renderedStats.peak <= 5e-4)
    throw new Error(
      `${e.machineLabel} produced no audible material body; no Material Track entry was created.`
    );
}
function _je(e) {
  if (
    e.transferPlan.requiresAudibleRenderedBody &&
    typeof e.renderedBlob.size == "number" &&
    e.renderedBlob.size <= 44
  )
    throw new Error(
      `${e.machineLabel} produced no valid WAV body; no Material Track entry was created.`
    );
}
function zje(e, t, n) {
  const { artifact: r, executionPlan: a } = t,
    {
      durationSec: o,
      machineLabel: i,
      materialEntryStableId: s,
      sourceBars: l,
      targetName: c,
      transferPlan: d
    } = a,
    p = Ize({
      materialEntryStableId: s,
      targetName: c,
      entryId: e.entry.id,
      machineId: e.machineId,
      machineLabel: i,
      sourceBars: l,
      previewBpm: e.previewBpm,
      durationSec: o,
      targetId: e.targetId,
      transferPlan: d,
      artifact: r,
      renderAudioIdentityKey: n.audioIdentityKey,
      renderAudioIdentitySource: n.audioIdentitySource
    });
  return {
    materialEntry: $T(
      {
        name: c,
        role: "loop",
        bpm: e.previewBpm,
        bars: l,
        ...(__forgeRenderedMachine(e.machineId)
          ? { beatsPerBar: e.snapshot.materialExport.beatsPerBar }
          : {}),
        guideSegments: e.snapshot.materialExport.guideSegments,
        guideMarkers: e.snapshot.materialExport.guideMarkers,
        loopStartSec: 0,
        loopEndSec: Math.min(n.renderedDurationSec, o),
        rootHz: r.baseHz,
        sourceVersion: d.sourceVersion,
        renderMode: `${d.renderModePrefix}-${e.targetId}`,
        durationSec: n.renderedDurationSec,
        intendedLoopDurationSec: o,
        stableId: s,
        workspaceOrigin: d.workspaceOrigin,
        routeSummary: d.summary,
        rootFollowPreferred: e.targetId === "root-follow-export",
        audioPaintImportDetailJson: d.usesAudioPaintImportDetail ? Aje(p) : void 0,
        audioIdentityKey: n.audioIdentityKey,
        audioIdentitySource: n.audioIdentitySource
      },
      n.renderedBlob
    ),
    audioPaintImportDetail: p
  };
}
function jje(e, t, n) {
  const { artifact: r, executionPlan: a } = t,
    { transferPlan: o } = a;
  (o.usesAudioPaintImportDetail && UK(n.audioPaintImportDetail),
    e.targetId === "root-follow-export" &&
      Hje({ materialEntryId: n.materialEntry.id, transferPlan: o, rootFollowConfig: r.config }),
    e.targetId === "melodic-pink-export" &&
      Vje({
        materialEntry: n.materialEntry,
        transferPlan: o,
        audioPaintImportDetail: n.audioPaintImportDetail,
        baseHz: r.baseHz,
        machineId: e.machineId
      }));
} /* S1c: This is a root-bank owner commit, not an event-only dispatch.
   The structured RFL signal must be durable before Meta Edit can claim it exists. */
function __xenS1cAssertStructuredRoot(config) {
  const pattern = config?.synthPattern;
  if (
    config?.sourceKind !== "synth" ||
    config?.renderMode !== "direct" ||
    !pattern ||
    !Array.isArray(pattern.tracks) ||
    !pattern.tracks.length ||
    !Array.isArray(pattern.notes) ||
    !pattern.notes.length
  )
    throw Error(
      "Bert structured Root Follow plan has no playable synthetic notes. Nothing was assigned as a structured Root Follow entry."
    );
  if (
    !pattern.notes.some(
      (n) =>
        n?.localField || n?.compiledPitchSemitones?.length > 1 || n?.compiledGainCurve?.length > 1
    )
  )
    throw Error(
      "Structured Root Follow has no preserved continuous modulation. Use a continuous painted figure or Raw Audio."
    );
  return true;
}
async function __xenS1cCommitRootBank(/** @type {string} */ entryId, rootConfig) {
  __xenS1cAssertStructuredRoot(rootConfig);
  if (typeof entryId !== "string" || !entryId)
    throw Error("Root Follow material identity missing.");
  const verifiedConfig = tg(rootConfig),
    current = Yp();
  const memberIds = [...new Set([...current.memberIds, entryId])];
  const next = Gp({
    ...current,
    memberIds,
    orderedIds: [...current.orderedIds.filter((id) => id !== entryId), entryId],
    entryConfigs: { ...current.entryConfigs, [entryId]: verifiedConfig }
  });
  try {
    if (__XMEM_MR03_ROOT_PILOT) await UA(next);
    else window.localStorage.setItem(HS, JSON.stringify(next));
  } catch (error) {
    throw Error(
      "Structured Root Follow bank NOT saved (" +
        (error?.name || "Storage error") +
        "): " +
        (error?.message || String(error)) +
        ". Audio material may remain in the library."
    );
  }
  const readback = Yp(),
    saved = readback.memberIds.includes(entryId) ? readback.entryConfigs[entryId] : null;
  if (
    !saved ||
    saved.sourceKind !== "synth" ||
    saved.renderMode !== "direct" ||
    !BI(saved, verifiedConfig)
  )
    throw Error(
      "Structured Root Follow bank read-back mismatch: no successful synth transfer confirmed."
    );
  // Notify the already-existing room owner; no new persistence store or itinerary.
  ri("rootFollowBankSync", readback);
  ri("rootFollowBankMembership", {
    entryId,
    enabled: true,
    activate: true,
    config: verifiedConfig
  });
  return {
    entryId,
    stage: "root-bank-verified",
    sourceKind: saved.sourceKind,
    continuous: /** @type {NonNullable<typeof saved.synthPattern>} */ (saved.synthPattern).notes.some(
      (n) => n.localField || /** @type {number} */ (n.compiledPitchSemitones?.length) > 1 || /** @type {number} */ (n.compiledGainCurve?.length) > 1
    ),
    noteCount: /** @type {NonNullable<typeof saved.synthPattern>} */ (saved.synthPattern).notes.length
  };
}
function Gje() {
  return {
    sourceKind: "material",
    renderMode: "flowing",
    anchorGridStep: null,
    synthPattern: null,
    synthPatch: null,
    formantWindowPlan: null
  };
}
function Hje(e) {
  typeof window > "u" ||
    (e.transferPlan.rootFollowMembershipConfig !== "none" &&
      ri("rootFollowBankMembership", {
        entryId: e.materialEntryId,
        enabled: !0,
        activate: !0,
        config:
          e.transferPlan.rootFollowMembershipConfig === "material-flowing"
            ? Gje()
            : e.transferPlan.rootFollowMembershipConfig === "artifact-config"
              ? (e.rootFollowConfig ?? null)
              : null
      }));
}
function Vje(e) {
  if (!(typeof window > "u")) {
    if (e.transferPlan.melodicHandoffKind === "raw-material") {
      const t = {
        entryId: e.materialEntry.id,
        rootHz: e.baseHz ?? 55,
        machineId: e.machineId,
        granular: !0
      };
      try {
        (e.transferPlan.clearsAudioPaintPendingHandoff && window.sessionStorage.removeItem(Tje),
          window.sessionStorage.setItem(B_, JSON.stringify(t)));
      } catch {}
      ri("carrierIntegralRawMaterialMelodicExport", t);
    } else if (e.transferPlan.melodicHandoffKind === "audio-paint-field") {
      try {
        e.transferPlan.clearsRawMaterialPendingHandoff && window.sessionStorage.removeItem(B_);
      } catch {}
      ri("carrierIntegralMelodicPinkExport", e.audioPaintImportDetail);
    }
    ri("openCanonicalMelodicLoop", {
      reason:
        e.transferPlan.melodicHandoffKind === "raw-material"
          ? "carrier-integral-raw-material-export"
          : "carrier-integral-pink-export",
      entryId: e.materialEntry.id
    });
  }
}
async function Wje(e) {
  const t = Pze({
      entry: e.entry,
      snapshot: e.snapshot,
      machineId: e.machineId,
      targetId: e.targetId,
      targetLabel: e.targetLabel,
      valueSource: e.valueSource,
      selectionOverride: e.selectionOverride,
      storedSynthLab: e.storedSynthLab,
      currentSynthLab: e.currentSynthLab,
      previewBpm: e.previewBpm,
      previewVolume: e.previewVolume,
      previewPitchSemitones: e.previewPitchSemitones
    }),
    n = Lje(e, t);
  if (e.verifiedRootFollow === true && e.targetId === "root-follow-export")
    __xenS1cAssertStructuredRoot(n.artifact?.config);
  const r = await Bje(e, n),
    a = zje(e, n, r);
  let verifiedRootReceipt = null;
  if (e.verifiedRootFollow === true && e.targetId === "root-follow-export") {
    // zje uses a legacy async material store: wait for its real IndexedDB commit.
    const pendingWrite = __materialWriteQueues.get(a.materialEntry.id);
    if (pendingWrite) await pendingWrite;
    const stored = await Uhe(QT, a.materialEntry.id, "Root Follow material verification failed");
    if (!stored?.blob || stored.blob.size <= 44 || stored.id !== a.materialEntry.id)
      throw Error(
        "Structured Root Follow material was not durably saved. Root Follow config not published."
      );
    verifiedRootReceipt = await __xenS1cCommitRootBank(a.materialEntry.id, n.artifact.config);
  } else jje(e, n, a);
  return {
    ok: !0,
    verifiedRootReceipt,
    projectName: e.entry.name,
    machineId: e.machineId,
    machineLabel: t.machineLabel,
    targetId: e.targetId,
    targetLabel: e.targetLabel,
    targetName: t.targetName,
    transferPlan: t.transferPlan,
    materialEntry: a.materialEntry,
    rootFollowConfig: n.artifact.config,
    audioPaintImportDetail: a.audioPaintImportDetail,
    renderedAudio: {
      peak: r.renderedStats.peak,
      rms: r.renderedStats.rms,
      durationSec: r.renderedDurationSec,
      sampleRate: r.renderedBuffer.sampleRate,
      blobSize: typeof r.renderedBlob.size == "number" ? r.renderedBlob.size : 0,
      audioIdentityKey: r.audioIdentityKey,
      audioIdentitySource: r.audioIdentitySource
    },
    warnings:
      t.transferPlan.requiresAudibleRenderedBody && r.renderedStats.peak <= 0.001
        ? ["Material body is only slightly above the audibility threshold."]
        : [],
    uiMessage: `${e.targetLabel} · ${t.targetName}`
  };
}
function qje(e) {
  const t = {
    version: 1,
    reportKind: "xensonar-carrier-gesture-sample-save-probe",
    generatedAtIso: new Date().toISOString(),
    ...e
  };
  return (
    typeof window < "u" &&
      ((window.__xensonarCarrierGestureSampleSaveProbeReport = t),
      (window.__xensonarReadCarrierGestureSampleSaveProbe = () =>
        window.__xensonarCarrierGestureSampleSaveProbeReport ?? null)),
    t
  );
}
function Qje() {
  typeof window > "u" ||
    window.__xensonarReadCarrierGestureSampleSaveProbe ||
    (window.__xensonarReadCarrierGestureSampleSaveProbe = () =>
      window.__xensonarCarrierGestureSampleSaveProbeReport ?? null);
}
function KK(/** @type {Xen.Props<'waveformMix'>} */ e) {
  return Ti({
    version: "spectral-forge-transport-preview-request-v2",
    route: e.routeKind,
    renderVersion: e.renderVersion,
    synthMode: e.synthMode,
    waveformMix: e.waveformMix,
    bars: Math.round(e.bars * 1e3),
    bpm: Math.round(e.bpm * 10),
    beatsPerBar: e.beatsPerBar ?? 4,
    carrierIntegral: Uje(e)
  });
}
function Uje(/** @type {Xen.Props<"waveformMix">} */ e) {
  return e.routeKind !== "basis-hearing"
    ? null
    : {
        machineId: e.machineId ?? null,
        source: e.carrierIntegralSource ?? null,
        presetId: e.carrierIntegralPreset ?? null,
        bodySourceMode: e.carrierIntegralBodySource ?? null,
        paramsPatch: e.carrierIntegralParams ?? {},
        synthLab: Kje(e.synthLab),
        harmonicXplore: $je(e.harmonicXplore)
      };
}
function Kje(e) {
  const t = e;
  return { presetId: t?.presetId ?? null, paramsPatch: t?.paramsPatch ?? {} };
}
function $je(e) {
  const t = e;
  return {
    profileId: t?.profileId ?? null,
    seriesType: t?.seriesType ?? null,
    phase: t?.phase ?? null,
    count: t?.count ?? null,
    rolloff: t?.rolloff ?? null,
    registerFold: t?.registerFold ?? null,
    detailDensity: t?.detailDensity ?? null,
    detailMode: t?.detailMode ?? null
  };
}
/** @param {Xen.Props<'materialExport' | 'carrierIntegralSelection' | 'waveformMix' | 'carrierIntegralSynthLab'>} e */
function Xje(e) {
  const t = Zp(e.materialExport.bars, e.materialExport.bpm, e.materialExport.beatsPerBar),
    n = Ar / Math.max(0.05, t),
    r =
      !e.donorSelected &&
      !(
        (e.variant === "forge3" &&
          e.hasSourceAsset &&
          e.sourceAssetContext === "forge3_main" &&
          e.sourcePreviewMode === "forge" &&
          e.carrierIntegralSelection.source === "default") ||
        (e.hasSourceAsset && e.sourcePreviewMode !== "forge") ||
        e.carrierIntegralSelection.source !== "default"
      ),
    a = e.donorSelected
      ? "none"
      : r
        ? "spectral"
        : e.carrierIntegralSelection.source !== "default"
          ? "basis-hearing"
          : "none",
    o =
      w_e(a) &&
      (e.variant === "forge3" || e.carrierIntegralSelection.machineId !== "raw-darkpsy-oscillator"),
    i = e.donorSelected || R_e(a),
    s = !!e.materialExport.loopPreview,
    l = KK({
      routeKind: a,
      renderVersion: e.renderVersion,
      synthMode: e.synthMode,
      waveformMix: e.waveformMix,
      machineId: e.carrierIntegralSelection.machineId,
      carrierIntegralSource: e.carrierIntegralSelection.source,
      carrierIntegralPreset: e.carrierIntegralSelection.presetId,
      carrierIntegralBodySource: e.carrierIntegralSelection.bodySourceMode,
      carrierIntegralParams: e.carrierIntegralSelection.paramsPatch,
      synthLab: e.carrierIntegralSynthLab,
      harmonicXplore: e.carrierIntegralHarmonicXplore,
      bars: e.materialExport.bars,
      bpm: e.materialExport.bpm,
      beatsPerBar: e.materialExport.beatsPerBar
    }),
    c = { requestKey: l, routeKind: a };
  return {
    previewDurationSec: t,
    previewPlaybackRate: n,
    previewRenderRouteKind: a,
    previewRenderCanAutoAfterPaint: o,
    previewLoopAppliesToCurrentRoute: i,
    previewLoopEnabled: s,
    currentPreviewPreparedToken: l,
    currentPreviewRequest: c
  };
}
/** @param {Xen.Props<'spectralData' | 'waveformMix' | 'carrierIntegralSelection' | 'carrierIntegralSynthLab'>} e */
function Yje(e) {
  return {
    spectralData: e.spectralData,
    synthMode: e.synthMode,
    waveformMix: e.waveformMix,
    routeKind: e.preview.previewRenderRouteKind,
    token: e.preview.currentPreviewPreparedToken,
    machineId: e.carrierIntegralSelection.machineId,
    selection: e.carrierIntegralSelection,
    synthLab: e.carrierIntegralSynthLab,
    harmonicXplore: e.carrierIntegralHarmonicXplore,
    previewBpm: e.previewBpm
  };
}
function uA(e) {
  const t = e.routeKind === "basis-hearing";
  switch (e.phase) {
    case "start":
      return t ? "Finishing listening-mode render" : "Preview rendering is finishing";
    case "stale":
      return t
        ? "Listening mode waiting for the latest control values"
        : "Preview is waiting for the latest state";
    case "ready":
      return t
        ? e.rendered
          ? "Listening mode fully rendered"
          : "Listening mode ready from cache"
        : e.rendered
          ? "Preview fully rendered"
          : "Preview ready from cache";
    case "unprepared":
      return t ? "Listening mode cannot be prepared yet" : "Preview cannot be prepared yet";
    case "failed":
      return t &&
        typeof __Fractalia !== "undefined" &&
        pe.getState().carrierIntegralSelection?.machineId === "fractalia-self-carrier"
        ? "Fractalia playback interrupted · " + (__Fractalia.lastError() || "audio/transport error")
        : t
          ? "Listening mode could not be prepared"
          : "Preview could not be prepared";
    default:
      return t ? "Listening mode is being prepared" : "Preview is being prepared";
  }
}
const t6e = (e) => Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0));
function dA(/** @type {import('../../ts/forge/previewMachine').PreviewMachineState} */ e) {
  switch (e.kind) {
    case "scheduled":
    case "prewarming":
    case "ready":
    case "playing":
      return e.requestKey;
    case "stale":
      return e.currentKey;
    case "error":
      return e.requestKey ?? null;
    case "idle":
    case "dirty":
    default:
      return null;
  }
}
/** Next state of the preview for an action.
 * @returns {import('../../ts/forge/previewMachine').PreviewMachineState} */
function n6e(/** @type {import('../../ts/forge/previewMachine').PreviewMachineState} */ e, t) {
  switch (t.type) {
    case "markDirty":
      return { kind: "dirty", reason: t.reason, routeKind: t.routeKind };
    case "schedule":
      return {
        kind: "scheduled",
        requestKey: t.requestKey,
        routeKind: t.routeKind,
        reason: t.reason
      };
    case "prewarmStart":
      return { kind: "prewarming", requestKey: t.requestKey, routeKind: t.routeKind, progress: 0 };
    case "prewarmProgress": {
      const n = dA(e);
      return n && n !== t.requestKey
        ? { kind: "stale", previousKey: t.requestKey, currentKey: n, routeKind: t.routeKind }
        : {
            kind: "prewarming",
            requestKey: t.requestKey,
            routeKind: t.routeKind,
            progress: t6e(t.progress)
          };
    }
    case "ready": {
      const n = dA(e);
      return n && n !== t.requestKey
        ? { kind: "stale", previousKey: t.requestKey, currentKey: n, routeKind: t.routeKind }
        : { kind: "ready", requestKey: t.requestKey, routeKind: t.routeKind, cacheHit: t.cacheHit };
    }
    case "playStart": {
      const n = dA(e);
      return n && n !== t.requestKey
        ? { kind: "stale", previousKey: t.requestKey, currentKey: n, routeKind: t.routeKind }
        : { kind: "playing", requestKey: t.requestKey, routeKind: t.routeKind, loop: t.loop };
    }
    case "playEnd": {
      const n = dA(e);
      return n && n !== t.requestKey
        ? { kind: "stale", previousKey: t.requestKey, currentKey: n, routeKind: t.routeKind }
        : { kind: "ready", requestKey: t.requestKey, routeKind: t.routeKind, cacheHit: !0 };
    }
    case "staleResult":
      return {
        kind: "stale",
        previousKey: t.previousKey,
        currentKey: t.currentKey,
        routeKind: t.routeKind
      };
    case "error":
      return {
        kind: "error",
        requestKey: t.requestKey,
        routeKind: t.routeKind,
        message: t.message
      };
    default:
      return e;
  }
}
function r6e() {
  const [e, t] = P.useState({ preparedRequestKey: null, prewarmRendering: !1, prewarmProgress: 0 }),
    n = P.useRef(!1),
    r = P.useRef(!1),
    a = P.useRef(0),
    o = P.useRef(/** @type {number | null} */ (null)),
    i = P.useRef(null),
    s = P.useCallback((E) => {
      const F = i.current;
      return F?.requestKey === E ? F.payload : null;
    }, []),
    l = P.useCallback((E, /** @type {import('../../ts/forge/projectSnapshot').ProjectSnapshot} */ F) => {
      i.current = { requestKey: E, payload: F };
    }, []),
    c = P.useCallback((E) => {
      (!E || i.current?.requestKey === E) && (i.current = null);
    }, []),
    d = P.useCallback((E) => {
      t((F) => {
        const L = typeof E == "function" ? E(F.preparedRequestKey) : E;
        return F.preparedRequestKey === L ? F : { ...F, preparedRequestKey: L };
      });
    }, []),
    p = P.useCallback((/** @type {boolean} */ E) => {
      t((F) => (F.prewarmRendering === E ? F : { ...F, prewarmRendering: E }));
    }, []),
    f = P.useCallback((/** @type {number} */ E) => {
      t((F) => (Object.is(F.prewarmProgress, E) ? F : { ...F, prewarmProgress: E }));
    }, []),
    b = P.useCallback(() => n.current, []),
    g = P.useCallback(() => {
      r.current = !0;
    }, []),
    y = P.useCallback(() => (n.current ? ((r.current = !0), !1) : ((n.current = !0), !0)), []),
    x = P.useCallback(() => ((n.current = !1), r.current), []),
    A = P.useCallback(() => (n.current ? ((r.current = !0), !0) : !1), []),
    M = P.useCallback(() => r.current, []),
    v = P.useCallback(() => {
      const E = r.current;
      return ((r.current = !1), E);
    }, []),
    w = P.useCallback(() => ((a.current += 1), a.current), []),
    R = P.useCallback((/** @type {number} */ E) => a.current === E, []),
    k = P.useCallback(() => {
      o.current !== null && (window.clearTimeout(o.current), (o.current = null));
    }, []),
    I = P.useCallback((/** @type {number | null} */ E) => {
      (o.current !== null && o.current !== E && window.clearTimeout(o.current), (o.current = E));
    }, []);
  return {
    transportPrewarmState: e,
    getTransportPreparedPayload: s,
    rememberTransportPreparedPayload: l,
    clearTransportPreparedPayload: c,
    setTransportPreparedRequestKey: d,
    setTransportPrewarmRendering: p,
    setTransportPrewarmProgress: f,
    isSerialPrewarmInFlight: b,
    beginTransportSerialPrewarmRun: y,
    finishTransportSerialPrewarmRun: x,
    requestTransportSerialPrewarmRerun: g,
    requestTransportSerialPrewarmRerunIfInFlight: A,
    hasSerialPrewarmRerun: M,
    consumeSerialPrewarmRerun: v,
    beginTransportPrewarmSchedule: w,
    isCurrentTransportPrewarmSchedule: R,
    setTransportPrewarmTimer: I,
    clearTransportPrewarmTimer: k
  };
}
const a6e = 48;
function o6e(e, t) {
  for (; e.size > t;) {
    const n = e.keys().next().value;
    if (!n) break;
    e.delete(n);
  }
}
function $K(e = {}) {
  const t = e.maxPreparedEntries ?? a6e,
    n = P.useRef(/** @type {import('../../ts/forge/previewMachine').PreviewMachineState} */ ({ kind: "idle" })),
    r = P.useRef(null),
    {
      transportPrewarmState: a,
      getTransportPreparedPayload: o,
      rememberTransportPreparedPayload: i,
      clearTransportPreparedPayload: s,
      setTransportPreparedRequestKey: l,
      setTransportPrewarmRendering: c,
      setTransportPrewarmProgress: d,
      isSerialPrewarmInFlight: p,
      beginTransportSerialPrewarmRun: f,
      finishTransportSerialPrewarmRun: b,
      requestTransportSerialPrewarmRerun: g,
      requestTransportSerialPrewarmRerunIfInFlight: y,
      hasSerialPrewarmRerun: x,
      consumeSerialPrewarmRerun: A,
      beginTransportPrewarmSchedule: M,
      isCurrentTransportPrewarmSchedule: v,
      setTransportPrewarmTimer: w,
      clearTransportPrewarmTimer: R
    } = r6e(),
    k = P.useRef(0),
    I = P.useRef(new Map()),
    E = P.useRef(new Map()),
    F = P.useCallback((te) => {
      n.current = n6e(n.current, te);
    }, []),
    L = P.useCallback(() => n.current, []),
    B = P.useCallback(() => r.current, []),
    O = P.useCallback(
      (te) => {
        F({
          type: "schedule",
          requestKey: te.requestKey,
          routeKind: te.routeKind,
          reason: te.reason
        });
      },
      [F]
    ),
    T = P.useCallback(
      (te) => {
        F({ type: "prewarmStart", requestKey: te.requestKey, routeKind: te.routeKind });
      },
      [F]
    ),
    _ = P.useCallback(
      (te) => {
        F({
          type: "prewarmProgress",
          requestKey: te.requestKey,
          routeKind: te.routeKind,
          progress: te.progress
        });
      },
      [F]
    ),
    G = P.useCallback(
      (te) => {
        F({
          type: "ready",
          requestKey: te.requestKey,
          routeKind: te.routeKind,
          cacheHit: te.cacheHit
        });
      },
      [F]
    ),
    j = P.useCallback(
      (te) => {
        F({
          type: "staleResult",
          previousKey: te.previousKey,
          currentKey: te.currentKey,
          routeKind: te.routeKind
        });
      },
      [F]
    ),
    N = P.useCallback(
      (te) => {
        F({
          type: "error",
          requestKey: te.requestKey,
          routeKind: te.routeKind,
          message: te.message
        });
      },
      [F]
    ),
    W = P.useCallback(
      (te) => {
        F({ type: "playStart", requestKey: te.requestKey, routeKind: te.routeKind, loop: te.loop });
      },
      [F]
    ),
    V = P.useCallback(
      (te) => {
        F({ type: "playEnd", requestKey: te.requestKey, routeKind: te.routeKind });
      },
      [F]
    ),
    U = P.useCallback(() => ((k.current += 1), k.current), []),
    H = P.useCallback((te) => k.current === te, []),
    q = P.useCallback((te) => I.current.get(te) ?? null, []),
    K = P.useCallback(
      (te, X) => {
        (I.current.set(te, X), o6e(I.current, t));
      },
      [t]
    ),
    Y = P.useCallback((te, X, Q) => {
      const ne = E.current.get(te);
      if (ne) return ne;
      Q?.();
      const ee = X().finally(() => {
        if (E.current.get(te) === ee) E.current.delete(te);
      });
      return (E.current.set(te, ee), ee);
    }, []),
    J = P.useCallback((te) => {
      const X = r.current;
      return (
        !!X &&
        X.identity.requestKey === te.identity.requestKey &&
        X.identity.routeKind === te.identity.routeKind
      );
    }, []),
    Z = P.useMemo(
      () => ({
        getState: L,
        getCurrentRequest: B,
        isCurrentRequest: J,
        schedule: (te) => {
          ((r.current = te), O({ ...te.identity, reason: te.reason }));
        },
        beginPrewarm: (te) => {
          if (!J(te)) {
            const X = r.current;
            return (
              X &&
                j({
                  previousKey: te.identity.requestKey,
                  currentKey: X.identity.requestKey,
                  routeKind: te.identity.routeKind
                }),
              !1
            );
          }
          return (T(te.identity), !0);
        },
        reportProgress: (te, /** @type {number} */ X) => {
          J(te) && _({ ...te.identity, progress: X });
        },
        markReady: (te, /** @type {boolean} */ X) => {
          J(te) && G({ ...te.identity, cacheHit: X });
        },
        markStale: (te) => {
          const X = r.current;
          X &&
            j({
              previousKey: te.identity.requestKey,
              currentKey: X.identity.requestKey,
              routeKind: te.identity.routeKind
            });
        },
        markError: (te, /** @type {string} */ X) => {
          J(te) && N({ ...te.identity, message: X });
        },
        canPlay: (te) => {
          const X = L();
          return (
            J(te) &&
            (X.kind === "ready" || X.kind === "playing") &&
            X.routeKind === te.identity.routeKind &&
            X.requestKey === te.identity.requestKey
          );
        },
        markPlaying: (te) => {
          J(te) && W({ ...te.identity, loop: te.loopPreview });
        },
        markPlayEnded: (te) => {
          J(te) && V(te.identity);
        }
      }),
      [B, L, N, W, V, _, T, G, j, J, O]
    );
  const __f449DropPrepared = P.useCallback(() => {
    // The working drawing and listening selection live in pe / session stores.
    // These maps contain only Forge-owned preview results and inflight requests.
    k.current++;
    n.current = { kind: "idle" };
    r.current = null;
    I.current.clear();
    E.current.clear();
    s();
    l(null);
    c(false);
    d(0);
    R();
  }, [s, l, c, d, R]);
  return {
    discardRoomPreview: __f449DropPrepared,
    recordEvent: F,
    scheduleRequest: O,
    markPrewarmStart: T,
    markPrewarmProgress: _,
    markReady: G,
    markStale: j,
    markError: N,
    markPlaying: W,
    markPlayEnded: V,
    previewSessionDriver: Z,
    getSessionState: L,
    transportPrewarmState: a,
    getTransportPreparedPayload: o,
    rememberTransportPreparedPayload: i,
    clearTransportPreparedPayload: s,
    setTransportPreparedRequestKey: l,
    setTransportPrewarmRendering: c,
    setTransportPrewarmProgress: d,
    isSerialPrewarmInFlight: p,
    beginTransportSerialPrewarmRun: f,
    finishTransportSerialPrewarmRun: b,
    requestTransportSerialPrewarmRerun: g,
    requestTransportSerialPrewarmRerunIfInFlight: y,
    hasSerialPrewarmRerun: x,
    consumeSerialPrewarmRerun: A,
    beginTransportPrewarmSchedule: M,
    isCurrentTransportPrewarmSchedule: v,
    setTransportPrewarmTimer: w,
    clearTransportPrewarmTimer: R,
    beginGeneration: U,
    isCurrentGeneration: H,
    getPreparedEntry: q,
    rememberPreparedEntry: K,
    getOrStartInflight: Y
  };
}
function i6e(/** @type {string} */ e) {
  return e === "basis-hearing"
    ? { coldIdleMs: 520, firstDelayMs: 160, retryDelayMs: 140 }
    : { coldIdleMs: 2e3, firstDelayMs: 80, retryDelayMs: 80 };
}
/* FORGE-ENTRY-SETTLE-01 (WARM): the automatic after-paint preview PCM waits until the Forge has been visible and untouched for this long, so a fast room switch never starts synthesis while the lazy chunk and first render are still settling. */ const __FORGE_ENTRY_SETTLE_MS = 2500;
function s6e(visible = true) {
  const activity = P.useRef({ entry: 0, last: 0, pointers: new Set(), mouseDown: false });
  P.useEffect(() => {
    if (!visible) return;
    const state = activity.current;
    const mark = () => {
      state.last = performance.now();
    };
    mark();
    state.entry = state.last;
    const pointerDown = (event) => {
      state.pointers.add(event.pointerId);
      mark();
    };
    const pointerUp = (/** @type {Xen.PointerInput} */ event) => {
      state.pointers.delete(event.pointerId);
      if (event.pointerType === "mouse") state.mouseDown = false;
      mark();
    };
    const pointerMove = (/** @type {Xen.PointerInput} */ event) => {
      if (event.buttons === 0 && state.pointers.has(event.pointerId)) pointerUp(event);
      else mark();
    };
    const mouse = (event) => {
      state.mouseDown = event.buttons !== 0;
      mark();
    };
    const reset = () => {
      state.pointers.clear();
      state.mouseDown = false;
      mark();
    };
    const listeners = /** @type {Record<string, (event: any) => void>} */ ({
      pointerdown: pointerDown,
      pointermove: pointerMove,
      pointerup: pointerUp,
      pointercancel: pointerUp,
      mousedown: mouse,
      mousemove: mouse,
      mouseup: mouse,
      wheel: mark,
      blur: reset
    });
    for (const [name, listener] of Object.entries(listeners))
      window.addEventListener(name, listener, { capture: true, passive: true });
    let revision = pe.getState().renderVersion;
    const unsubscribe = pe.subscribe(() => {
      const nextRevision = pe.getState().renderVersion;
      if (nextRevision === revision) return;
      revision = nextRevision;
      mark();
    });
    return () => {
      unsubscribe();
      for (const [name, listener] of Object.entries(listeners))
        window.removeEventListener(name, listener, true);
      reset();
    };
  }, [visible]);
  return {
    getQuietWindowState: P.useCallback((/** @type {string} */ route, now = performance.now()) => {
      const delays = i6e(route),
        state = activity.current;
      const pointerDown = state.mouseDown || state.pointers.size > 0;
      const quietForMs = now - state.last,
        __settle = Math.max(0, __FORGE_ENTRY_SETTLE_MS - (now - state.entry));
      return {
        ...delays,
        pointerDown,
        quietForMs,
        remainingQuietMs: Math.max(0, delays.coldIdleMs - quietForMs, __settle),
        blocked: pointerDown || quietForMs < delays.coldIdleMs || __settle > 0
      };
    }, [])
  };
}
async function l6e(/** @type {HTMLCanvasElement} */ e) {
  const t = await new Promise((r) => e.toBlob(r, "image/png"));
  if (!t) throw new Error("Could not prepare image after downscaling");
  const n = URL.createObjectURL(t);
  OV(
    n,
    t,
    "clone-image-element-from-canvas",
    "spectralForge/ImageImporter.cloneImageElementFromCanvas"
  );
  try {
    return await new Promise((r, a) => {
      const o = new Image();
      ((o.onload = () => r(o)),
        (o.onerror = () => a(new Error("Could not load image after downscaling"))),
        (o.src = n));
    });
  } finally {
    (URL.revokeObjectURL(n), _V(n, "spectral-forge-canvas-clone-url-revoked"));
  }
}
function c6e(e, t, n) {
  const r = n?.maxPixels ?? 42e5,
    a = n?.maxDimension ?? 2304,
    o = Math.sqrt(r / Math.max(1, e * t)),
    i = a / Math.max(e, t, 1);
  return Math.min(1, o, i);
}
async function XK(e, t) {
  const n = URL.createObjectURL(e);
  OV(n, e, "load-image-element-from-file", "spectralForge/ImageImporter.loadImageElementFromFile");
  try {
    const r = await new Promise((s, l) => {
        const c = new Image();
        ((c.onload = () => s(c)),
          (c.onerror = () => l(new Error("Image could not be loaded"))),
          (c.src = n));
      }),
      a = c6e(r.naturalWidth, r.naturalHeight, t);
    if (a >= 0.999) return r;
    const o = document.createElement("canvas");
    ((o.width = Math.max(1, Math.round(r.naturalWidth * a))),
      (o.height = Math.max(1, Math.round(r.naturalHeight * a))));
    const i = o.getContext("2d");
    return i
      ? ((i.imageSmoothingEnabled = !0),
        (i.imageSmoothingQuality = "high"),
        i.drawImage(r, 0, 0, o.width, o.height),
        await l6e(o))
      : r;
  } finally {
    (URL.revokeObjectURL(n), _V(n, "spectral-forge-file-image-url-revoked"));
  }
}
function Gl(/** @type {number} */ e) {
  return Math.max(0, Math.min(1, e));
}
function u6e(e, t, n, r, a) {
  const o = a.fitMode;
  if (o === "stretch") return { dx: 0, dy: 0, drawWidth: n, drawHeight: r };
  const i = o === "crop" ? Math.max(n / e, r / t) : Math.min(n / e, r / t),
    s = e * i,
    l = t * i;
  if (o === "crop") {
    const p = Math.max(0, s - n),
      f = Math.max(0, l - r),
      b = Math.max(-1, Math.min(1, a.shiftX)),
      g = Math.max(-1, Math.min(1, a.shiftY)),
      y = -p * ((b + 1) * 0.5),
      x = -f * ((g + 1) * 0.5);
    return { dx: y, dy: x, drawWidth: s, drawHeight: l };
  }
  const c = o === "containRight" ? n - s : 0,
    d = (r - l) * 0.5;
  return { dx: c, dy: d, drawWidth: s, drawHeight: l };
}
function YK(/** @type {CanvasRenderingContext2D} */ e, t, n, r, a, o, i) {
  (e.save(),
    (e.fillStyle = "#ffffff"),
    e.fillRect(0, 0, o, i),
    (e.imageSmoothingEnabled = !0),
    (e.imageSmoothingQuality = "high"));
  const { dx: s, dy: l, drawWidth: c, drawHeight: d } = u6e(n, r, o, i, a);
  (e.drawImage(t, s, l, c, d), e.restore());
}
function d6e(/** @type {Float32Array} */ e, t, n, /** @type {number} */ r, /** @type {number} */ a) {
  const o = (/** @type {number} */ l, /** @type {number} */ c) => {
      const d = Math.max(0, Math.min(t - 1, l)),
        p = Math.max(0, Math.min(n - 1, c));
      return e[p * t + d] ?? 1;
    },
    i =
      -o(r - 1, a - 1) +
      o(r + 1, a - 1) -
      2 * o(r - 1, a) +
      2 * o(r + 1, a) -
      o(r - 1, a + 1) +
      o(r + 1, a + 1),
    s =
      o(r - 1, a - 1) +
      2 * o(r, a - 1) +
      o(r + 1, a - 1) -
      o(r - 1, a + 1) -
      2 * o(r, a + 1) -
      o(r + 1, a + 1);
  return Math.sqrt(i * i + s * s) * 0.25;
}
function m6e(/** @type {Float32Array} */ e, t, n, /** @type {number} */ r, /** @type {number} */ a) {
  let o = 0,
    i = 0;
  for (let s = -1; s <= 1; s++)
    for (let l = -1; l <= 1; l++) {
      const c = Math.max(0, Math.min(t - 1, r + l)),
        d = Math.max(0, Math.min(n - 1, a + s));
      ((o += e[d * t + c] ?? 1), i++);
    }
  return i > 0 ? o / i : 1;
}
async function JK(e, t, n, r) {
  const a = t.width,
    o = t.height,
    i = document.createElement("canvas");
  ((i.width = a), (i.height = o));
  const s = i.getContext("2d", { willReadFrequently: !0 });
  if (!s) throw new Error("Could not create canvas context");
  (r?.(0.08), YK(s, e, e.naturalWidth, e.naturalHeight, n, a, o), r?.(0.28));
  const c = s.getImageData(0, 0, a, o).data;
  const target = t;
  t = new t.constructor(a, o);
  const d = new Float32Array(a * o),
    p = new Float32Array(a * o);
  for (let y = 0; y < o; y++)
    for (let x = 0; x < a; x++) {
      const A = (y * a + x) * 4,
        M = c[A] ?? 255,
        v = c[A + 1] ?? 255,
        w = c[A + 2] ?? 255,
        R = (c[A + 3] ?? 255) / 255,
        k = (0.2126 * M + 0.7152 * v + 0.0722 * w) / 255;
      ((d[y * a + x] = k), (p[y * a + x] = R));
    }
  const f = n.contrast * 0.55,
    b = 1 + n.contrast * 2.4,
    g = 1 + n.contrast * 1.8;
  for (let y = 0; y < o; y++) {
    const x = Math.max(0.18, Math.min(0.92, 0.9 - (y / Math.max(1, o - 1)) * 0.52));
    for (let A = 0; A < a; A++) {
      const M = y * a + A,
        v = d[M] ?? 1,
        w = p[M] ?? 1,
        R = Gl((1 - v) * w),
        k = Gl((1 - m6e(d, a, o, A, y)) * w),
        I = Gl(d6e(d, a, o, A, y) * w * g);
      let E = 0;
      if (n.readMode === "legacy")
        R > f && ((E = (R - f) / Math.max(1e-6, 1 - f)), (E = Math.pow(Gl(E), b)));
      else if (n.readMode === "contour") {
        const F = Math.max(0, I - f * 0.55);
        ((E = Math.pow(Gl(F), 0.72 + (1 - n.contrast) * 0.35)), (E *= 0.82 + R * 0.28));
      } else {
        const F = R > f ? Math.pow(Gl((R - f) / Math.max(1e-6, 1 - f)), b) : 0,
          L = Math.pow(Gl(Math.max(0, I - f * 0.4)), 0.8),
          B = Math.pow(Gl(Math.max(0, k - f * 0.8)), 1.1);
        E = Gl(F * 0.55 + L * 0.65 + B * 0.35);
      }
      if (((t.data[M] = E), E > 0.001)) {
        const F = n.readMode === "contour" ? 0.18 : n.readMode === "hybrid" ? 0.08 : 0;
        t.grainData[M] = Gl(x - I * F + k * 0.08);
      } else t.grainData[M] = 0.5;
    }
    y % 24 === 0 &&
      (r?.(0.28 + 0.72 * (y / Math.max(1, o - 1))), await new Promise((A) => setTimeout(A, 0)));
  }
  target.restoreData(t.cloneData());
  target.melodicCarrier = null;
  return (
    r?.(1),
    {
      imageWidth: e.naturalWidth,
      imageHeight: e.naturalHeight,
      fitMode: n.fitMode,
      contrast: n.contrast,
      readMode: n.readMode
    }
  );
}
const HE = 0.86;
/** @param {Xen.Props<'setWorkflowProgress' | 'setWorkflowBusy' | 'setStatusMessage' | 'spectralData'>} e */
function p6e(e) {
  const [t, n] = P.useState(null),
    [r, a] = P.useState(null),
    o = P.useRef(null),
    i = P.useRef(null),
    s = P.useRef(null),
    l = P.useRef(!1);
  (P.useEffect(() => {
    const M = t,
      v = i.current;
    if (!M || !v) return;
    const w = v.getContext("2d");
    w &&
      YK(
        w,
        M.image,
        M.image.naturalWidth,
        M.image.naturalHeight,
        {
          fitMode: M.fitMode,
          shiftX: M.shiftX,
          shiftY: M.shiftY,
          contrast: M.hardContrast ? HE : M.contrast,
          readMode: M.readMode
        },
        v.width,
        v.height
      );
  }, [t]),
    P.useEffect(() => {
      const M = r,
        v = s.current;
      if (!M || !v) return;
      const w = v.getContext("2d");
      if (!w) return;
      const R = sg(M.source, { startSec: M.startSec });
      L4e(w, R, v.width, v.height, "window");
    }, [r]));
  const c = P.useCallback(() => {
      (n(null), e.setWorkflowProgress(0));
    }, [e.setWorkflowProgress]),
    d = P.useCallback(() => {
      (a(null), e.setWorkflowProgress(0));
    }, [e.setWorkflowProgress]),
    p = P.useCallback(
      async (M) => {
        (e.setWorkflowBusy(!0),
          e.setWorkflowProgress(0.05),
          e.setStatusMessage(`Decoding audio ${M.name}...`));
        try {
          const v = await Cg(M, (w) => e.setWorkflowProgress(w));
          (a({ file: M, source: v, startSec: 0, readMode: "legacy" }),
            e.setStatusMessage(
              `Audio ready: ${v.originalDuration.toFixed(2)} s · ${v.channelCount} channels`
            ),
            window.setTimeout(() => e.setStatusMessage(""), 1800));
        } catch (v) {
          (console.error("Audio preload error:", v),
            e.setStatusMessage("Audio could not be decoded"),
            window.setTimeout(() => e.setStatusMessage(""), 2600));
        } finally {
          (e.setWorkflowBusy(!1), e.setWorkflowProgress(0));
        }
      },
      [e.setWorkflowProgress, e.setWorkflowBusy, e.setStatusMessage]
    ),
    f = P.useCallback(
      async (M) => {
        if (l.current) {
          (e.setStatusMessage("Image import is already running ..."),
            window.setTimeout(() => e.setStatusMessage(""), 1600));
          return;
        }
        ((l.current = !0),
          e.setWorkflowBusy(!0),
          e.setWorkflowProgress(0.08),
          e.setStatusMessage(`Loading image ${M.name} defensively...`));
        try {
          const carrierSnapshot = await __XenSFPNG01.read(M),
            v = await XK(M, { maxPixels: 42e5, maxDimension: 2304 });
          (n({
            file: M,
            image: v,
            carrierSnapshot,
            fitMode: "containLeft",
            shiftX: 0,
            shiftY: 0,
            contrast: 0.22,
            hardContrast: !1,
            readMode: "legacy"
          }),
            e.setStatusMessage(
              carrierSnapshot
                ? "Spectral PNG recognized · exact Figure Project recovery ready"
                : `Image ready: ${v.naturalWidth}×${v.naturalHeight}`
            ),
            window.setTimeout(() => e.setStatusMessage(""), 1800));
        } catch (v) {
          (console.error("Image preload error:", v),
            e.setStatusMessage(
              "Image import failed: " + (v instanceof Error ? v.message : String(v))
            ),
            window.setTimeout(() => e.setStatusMessage(""), 2600));
        } finally {
          ((l.current = !1), e.setWorkflowBusy(!1), e.setWorkflowProgress(0));
        }
      },
      [e.setWorkflowProgress, e.setWorkflowBusy, e.setStatusMessage]
    ),
    b = P.useCallback(
      async (M) => {
        const v = M.target.files?.[0];
        if (v)
          try {
            v.type.startsWith("image/")
              ? await f(v)
              : e.variant !== "forge3"
                ? await p(v)
                : (e.setStatusMessage(
                    "Audio enters SpectralForge through Material Intake directly below the spectral workbench."
                  ),
                  window.setTimeout(() => e.setStatusMessage(""), 2600));
          } finally {
            M.target.value = "";
          }
      },
      [e.setStatusMessage, e.variant, p, f]
    ),
    g = P.useCallback(async () => {
      const M = r;
      if (M) {
        (e.setWorkflowBusy(!0),
          e.setWorkflowProgress(0),
          e.setStatusMessage(`Importing audio ${M.file.name}...`));
        try {
          (e.isPlaying && (xt.stop(), e.setIsPlaying(!1)), e.pushUndo());
          const v = sg(M.source, { startSec: M.startSec }),
            w = await PB(v, e.spectralData, { readMode: M.readMode }, (k) =>
              e.setWorkflowProgress(k * 0.62)
            ),
            R = await av(v, (k) => e.setWorkflowProgress(0.62 + k * 0.38));
          (e.setSourceAsset(R, "forge3_main"),
            xt.invalidateBuffer(),
            e.triggerRender(),
            e.setPlayheadPosition(0),
            e.setSourcePreviewMode("forge"),
            e.setStatusMessage(
              w.originalDuration > Ar
                ? `Audio imported: window ${w.importStartSec.toFixed(2)} s → ${(w.importStartSec + w.importedDuration).toFixed(2)} s · ${M.readMode === "legacy" ? "Legacy" : M.readMode === "transient" ? "Transient" : "Hybrid"} · source remains previewable`
                : `Audio imported: ${w.importedDuration.toFixed(2)} s · ${M.readMode === "legacy" ? "Legacy" : M.readMode === "transient" ? "Transient" : "Hybrid"} · source remains previewable`
            ),
            window.setTimeout(() => e.setStatusMessage(""), 3200),
            d());
        } catch (v) {
          (console.error("Audio import error:", v),
            e.setStatusMessage("Audio import failed"),
            window.setTimeout(() => e.setStatusMessage(""), 2600));
        } finally {
          e.setWorkflowBusy(!1);
        }
      }
    }, [
      e.isPlaying,
      e.pushUndo,
      e.setIsPlaying,
      e.setPlayheadPosition,
      e.setWorkflowProgress,
      e.setWorkflowBusy,
      e.setSourceAsset,
      e.setSourcePreviewMode,
      e.setStatusMessage,
      e.spectralData,
      e.triggerRender,
      d,
      r
    ]),
    y = P.useCallback(async () => {
      const M = t;
      if (M) {
        (e.setWorkflowBusy(!0),
          e.setWorkflowProgress(0),
          e.setStatusMessage(`Importing image ${M.file.name}...`));
        try {
          (e.isPlaying && (xt.stop(), e.setIsPlaying(!1)), e.pushUndo());
          if (M.carrierSnapshot) {
            pe.getState().loadProjectSnapshot(M.carrierSnapshot);
            xt.invalidateBuffer();
            e.triggerRender();
            e.setPlayheadPosition(0);
            e.setShowPlayheadMarker(!1);
            e.setStatusMessage("Spectral PNG imported · original Figure Project restored exactly");
            window.setTimeout(() => e.setStatusMessage(""), 3200);
            c();
            return;
          }
          const v = await JK(
            M.image,
            e.spectralData,
            {
              fitMode: M.fitMode,
              shiftX: M.shiftX,
              shiftY: M.shiftY,
              contrast: M.hardContrast ? HE : M.contrast,
              readMode: M.readMode
            },
            (w) => e.setWorkflowProgress(w)
          );
          (e.setSourceAsset(null),
            e.setSourcePreviewMode("forge"),
            xt.invalidateBuffer(),
            e.triggerRender(),
            e.setPlayheadPosition(0),
            e.setShowPlayheadMarker(!1),
            e.setStatusMessage(
              `Image imported: ${v.imageWidth}×${v.imageHeight} → ${M.readMode === "legacy" ? "Legacy" : M.readMode === "contour" ? "Contour" : "Hybrid"} · ${M.fitMode === "crop" ? "Crop" : M.fitMode === "stretch" ? "Stretch" : M.fitMode === "containLeft" ? "align left" : "align right"} · ${M.hardContrast ? "hard contrast" : `contrast ${M.contrast.toFixed(2)}`}`
            ),
            window.setTimeout(() => e.setStatusMessage(""), 2600),
            c());
        } catch (v) {
          (console.error("Image import error:", v),
            e.setStatusMessage("Image import failed"),
            window.setTimeout(() => e.setStatusMessage(""), 2600));
        } finally {
          e.setWorkflowBusy(!1);
        }
      }
    }, [
      e.isPlaying,
      e.pushUndo,
      e.setIsPlaying,
      e.setPlayheadPosition,
      e.setWorkflowProgress,
      e.setWorkflowBusy,
      e.setShowPlayheadMarker,
      e.setSourceAsset,
      e.setSourcePreviewMode,
      e.setStatusMessage,
      e.spectralData,
      e.triggerRender,
      c,
      t
    ]),
    x = P.useCallback((M) => {
      n((v) => v && { ...v, ...M });
    }, []),
    A = P.useCallback((M) => {
      a((v) => v && { ...v, ...M });
    }, []);
  return {
    pendingImageImport: t,
    pendingAudioImport: r,
    fileInputRef: o,
    imagePreviewCanvasRef: i,
    audioPreviewCanvasRef: s,
    closeImageImport: c,
    closeAudioImport: d,
    handleImportFile: b,
    handleConfirmAudioImport: g,
    handleConfirmImageImport: y,
    updatePendingImageImport: x,
    updatePendingAudioImport: A
  };
}
/** @param {string} e */ function Xk(e) {
  return (
    e
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "") || "spectral-material"
  );
}
function Yk(/** @type {Blob} */ e, /** @type {string} */ t, /** @type {string} */ n) {
  const r = URL.createObjectURL(e);
  DV(r, e, t, n);
  const a = document.createElement("a");
  ((a.href = r),
    (a.download = t),
    a.click(),
    URL.revokeObjectURL(r),
    NV(r, "spectral-forge-transport-download-url-revoked"));
}
const h6e = [
    { id: "forge", label: "Forge" },
    { id: "sourceWindow", label: "Original · Window" },
    { id: "sourceFull", label: "Original · Full" }
  ],
  f6e = { width: 42, minWidth: 42, height: 34, minHeight: 34, padding: 0 };
function g6e(e) {
  const t = e.isPlaying && !e.rendering ? "⏸" : "▶",
    n = e.renderFillActive
      ? "border-neutral-300 bg-neutral-700 text-white shadow-inner disabled:cursor-progress"
      : e.isPlaying
        ? "border-red-400/40 bg-red-600 text-white hover:bg-red-500"
        : e.previewReadyForImmediatePlay
          ? "border-green-400/40 bg-green-600 text-white hover:bg-green-500"
          : "border-neutral-500/60 bg-neutral-700 text-neutral-100 hover:bg-neutral-600";
  return e.renderFillActive
    ? {
        symbol: t,
        className: Xb(n),
        title: `Preparing preview · ${e.renderFillPercent}%`,
        screenReaderLabel: `Preparing preview · ${e.renderFillPercent} percent`
      }
    : e.isPlaying
      ? { symbol: t, className: Xb(n), title: "Pause Preview", screenReaderLabel: "Pause Preview" }
      : e.previewReadyForImmediatePlay
        ? {
            symbol: t,
            className: Xb(n),
            title: "Preview ready · starts immediately",
            screenReaderLabel: "Preview ready, starts immediately"
          }
        : e.previewRenderRouteKind === "basis-hearing"
          ? {
              symbol: t,
              className: Xb(n),
              title: "Listening mode is rendered automatically",
              screenReaderLabel: "Listening mode is rendered automatically"
            }
          : {
              symbol: t,
              className: Xb(n),
              title: "Preview not rendered yet",
              screenReaderLabel: "Preview not rendered yet"
            };
}
function Xb(/** @type {string} */ e) {
  return `relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded border font-bold text-lg leading-none transition-[border-color,box-shadow,transform] duration-150 ${e}`;
}
function b6e(e, /** @type {number} */ t) {
  const n = e * t,
    r = Math.floor(n / 60),
    a = n % 60;
  return `${r}:${a.toFixed(2).padStart(5, "0")}`;
}
function S6e(e) {
  if (e.variant === "forge3" && e.hasSourceAsset && e.sourcePreviewMode === "forge")
    return `Preview ${e.previewDurationSec.toFixed(2)}s`;
  if (e.hasSourceAsset && e.sourcePreviewMode !== "forge") {
    if (e.sourcePreviewMode === "sourceFull")
      return `Source ${(e.sourceOriginalDuration ?? 0).toFixed(2)}s`;
    const t = e.sourceImportStartSec ?? 0,
      n = t + (e.sourceImportDurationSec ?? 0);
    return `Window ${t.toFixed(2)}–${n.toFixed(2)} s`;
  }
  return `Preview ${e.previewDurationSec.toFixed(2)}s`;
}
function v6e(e) {
  const t =
      e.routeKind === "basis-hearing" &&
      e.bridgeRequestKey === e.currentRequestKey &&
      e.bridgeMachineId === e.currentMachineId &&
      e.bridgePhase !== "idle",
    n = t && e.bridgePhase === "preparing" && !e.isPlaying,
    r = n ? Math.max(4, Math.min(99, Math.round(e.bridgeProgress * 100))) : 0;
  return { matchesCurrentRoute: t, fillActive: n, fillPercent: r };
}
function A6e(e) {
  const t = [
    {
      key: "undo-domain",
      label: e.undoBadgeLabel,
      title: "Global undo acts on the workbench here.",
      className:
        "rounded border border-neutral-700 bg-neutral-950/80 px-2 py-1 text-[10px] text-neutral-300"
    }
  ];
  return (
    e.sourceAssetContext === "forge3_main" &&
      t.push({
        key: "source-loaded",
        label: "Source Loaded",
        title: "An audio source is loaded and available to SpectralForge as material.",
        className:
          "rounded border border-neutral-700 bg-neutral-950/80 px-2 py-1 text-[10px] text-neutral-300"
      }),
    e.forge3BodyActive &&
      t.push({
        key: "source-prepared",
        label: "Source Prepared",
        title: "The loaded source is prepared for SpectralForge.",
        className:
          "rounded border border-fuchsia-500/40 bg-fuchsia-500/10 px-2 py-1 text-[10px] text-fuchsia-200"
      }),
    t.push({
      key: "body-label",
      label: e.forge3BodyLabel,
      title: "Shows whether the coupled body path currently belongs to the Forge preview.",
      className:
        "rounded border border-neutral-700 bg-neutral-950/80 px-2 py-1 text-[10px] text-neutral-300"
    }),
    t
  );
} // Capture the current editor, not a library row or the last auditioned machine.
/* SFML P8.2 / SEND-FIG-01: A drawn score exists independently of the selected
 * auditory rendering. The listening machine is NEVER a precondition for sending
 * Scattered, Fretless Field or Monotone: only the abstract Carrier figure travels.
 * If the current machine happens to supply a Fretless timbre it rides along as an
 * optional extra; otherwise the notes carry none and the receiving track's
 * instrument plays them (same as Scattered). */
function __xenSfmlFieldChoice(/** @type {Xen.ForgeWorkspace} */ state, /** @type {import('../../ts/forge/projectSnapshot').ProjectSnapshot} */ snapshot, options = {}) {
  const machineId = state.carrierIntegralSelection?.machineId ?? null;
  let /** @type {import('../../ts/runtime/rflBankAndMaterialSelection').CarrierIntegralTimbre | null} */ timbre = null;
  if (machineId)
    try {
      const policy = oze({ machineId, targetId: "melodic-pink-export" });
      if (policy?.usesAudioPaintImportDetail) {
        const request = OB({
          projectName: state.materialExport.name,
          snapshot,
          machineId,
          valueSource: "right-override",
          selection: { ...state.carrierIntegralSelection, machineId, source: "user" },
          synthLab: state.carrierIntegralSynthLab,
          harmonicXplore: state.carrierIntegralHarmonicXplore,
          previewBpm: state.materialExport.bpm,
          previewGain: 1,
          previewPitchSemitones: options.pitchSemis ?? __f3565PitchSemis()
        });
        const native = PK(request),
          candidate = AV(native.config?.synthPatch?.carrierIntegralTimbre);
        if (native.config?.synthPattern?.notes?.length && candidate?.oscillators?.length)
          timbre = candidate;
      }
    } catch (error) {
      /* A machine without a field timbre may not suppress the painted score. */
    }
  return { machineId: timbre ? machineId : null, timbre, fallback: false, reason: null };
}
function __xenForgePinkPlan(/** @type {Xen.ForgeWorkspace} */ state, /** @type {import('../../ts/forge/forgeState').NavigatorSelection | null} */ selection, options = {}) {
  if (selection)
    return {
      detail: null,
      reason:
        "Navigator selection contains only a rendered audio window; Scattered requires the complete carrier figure."
    };
  const snapshot = state.createProjectSnapshot();
  const geometry = /** @type {any} */ (__xenCompileCarrierGeometry(TR(snapshot), {
    bars: state.materialExport.bars,
    beatsPerBar: state.materialExport.beatsPerBar,
    bpm: state.materialExport.bpm,
    baseHz: state.materialExport.rootHz,
    pitchRatio: Math.pow(2, (options.pitchSemis ?? __f3565PitchSemis()) / 12)
  }));
  if (!geometry.config) return { detail: null, reason: geometry.summary.reason };
  const field = __xenSfmlFieldChoice(state, snapshot, options),
    label = options.sourceName ?? __f333CurrentLabel(state);
  // Never serialize Forge timbre as the default for a Scattered note.
  geometry.config.synthPatch.carrierIntegralTimbre = null;
  return {
    request: null,
    detail: {
      carrierProjectId: /** @type {any} */ (state).selectedProjectId ?? null,
      carrierRevision: state.renderVersion ?? null,
      machineId: field.machineId ?? "carrier-geometry",
      sourcePrism: label,
      prism: "Carrier Figure",
      fieldMachineId: field.machineId,
      fieldAvailable: true,
      fieldReason: null,
      fieldFallback: field.fallback,
      fieldTimbre: field.timbre,
      bars: state.materialExport.bars,
      bpm: state.materialExport.bpm,
      rootHz: geometry.config.synthPattern.baseHz,
      config: geometry.config,
      carrierIntegralTimbre: null,
      geometry: geometry.summary,
      fallback: { kind: "melodic-instrument", reason: null },
      projectionMode: "scattered",
      targetId: "melodic-pink-export"
    },
    reason: null
  };
}
/* SFML-003: Mirror receiver capabilities BEFORE Send. No alternate synthesizer
   may turn an unavailable choice into an apparently valid current hearing. */
/* Transfer-only preflight: exact receiver qK contract, copied into the
   sender scope because Melodic Loop lives in a separately evaluated lazy room. */
function __xenSfmlPreflightContract(e) {
  if (!e) return { ok: !1, reason: "Audio Paint contract missing. Resend from Shape Projects." };
  if (!e.entryId) return { ok: !1, reason: "Audio Paint contract has no material ID." };
  if (!e.config) return { ok: !1, reason: "Audio Paint contract has no lab configuration." };
  const t = e.config.synthPattern ?? null;
  if (!t || !Array.isArray(t.notes))
    return { ok: !1, reason: "Audio Paint contract has no synthetic pattern plan." };
  if (
    !t.notes.filter((l) => Number.isFinite(l?.durationBeats ?? NaN) && Number(l.durationBeats) > 0)
      .length
  )
    return { ok: !1, reason: "Audio Paint pattern contains no sounding voices." };
  const r = Number(e.bars ?? t.bars ?? 1);
  if (!Number.isFinite(r) || r <= 0)
    return { ok: !1, reason: "Audio Paint contract has no valid bar length." };
  const a = Number(e.bpm ?? 0);
  if (e.bpm !== void 0 && (!Number.isFinite(a) || a <= 0))
    return { ok: !1, reason: "Audio Paint contract has no valid tempo." };
  const o = e.rootHz;
  if (o != null && (!Number.isFinite(Number(o)) || Number(o) <= 0))
    return { ok: !1, reason: "Audio Paint contract has no valid pitch anchor." };
  const i = qB(e.projectionMode),
    s = VM.find((l) => l.id === i);
  return s?.enabled
    ? {
        ok: !0,
        normalized: {
          ...e,
          bars: Math.max(1, Math.round(r)),
          bpm: Number.isFinite(a) && a > 0 ? a : e.bpm,
          projectionMode: i
        }
      }
    : {
        ok: !1,
        reason: s
          ? `${s.label} is prepared but not rendered yet.`
          : "Audio Paint variant is unavailable."
      };
}
function __xenSfmlDirectAvailability(/** @type {Xen.ForgeWorkspace} */ state, /** @type {import('../../ts/forge/forgeState').NavigatorSelection | null} */ selection) {
  const off = (/** @type {string} */ reason) => ({ ready: false, reason }),
    on = () => ({ ready: true, reason: null });
  let plan = null,
    reason = null;
  try {
    plan = __xenForgePinkPlan(state, selection, { strictMachine: true });
    reason = plan?.reason || null;
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  }
  const detail = plan?.detail ?? null;
  const receiverContract = detail
    ? __xenSfmlPreflightContract({ ...detail, entryId: "sfml-preflight" })
    : null;
  const geometryReady = !!receiverContract?.ok;
  const structured = geometryReady
    ? on()
    : off(
        reason ||
          receiverContract?.reason ||
          "No complete transferable Carrier figure is available."
      );
  const field = structured; // Fretless Field needs the figure only, never a particular hearing (SEND-FIG-01).
  const hearing = __f333Route(state),
    donor = Vt.getSnapshot(),
    routing = __ForgeDonorRoutingF317.getSnapshot();
  const rawBusy =
    hearing === "donor-pending" ||
    (["donor", "hybrid"].includes(hearing) &&
      ((!donor.selected &&
        !(typeof __f333PhraseListening === "function" && __f333PhraseListening(state))) ||
        routing.phase !== "idle" ||
        donor.phase === "analyzing"));
  const raw = rawBusy
    ? off("Raw Audio listening is still preparing; wait until the current hearing is ready.")
    : on(); // The final WAV/IDB validation remains authoritative at commit time.
  return Object.freeze({
    scattered: structured,
    "last-hearing": field,
    monotone: structured,
    grained: raw
  });
}
async function __xenForgePinkRender(/** @type {Xen.ForgeWorkspace} */ state, plan, options = {}) {
  // The currently active hearing is captured by __f333ExportCurrent at Send time.
  // Rendering may prepare Donor, but must not silently become Basic Synth.
  return {
    blob: await __ForgeDonorRoutingF317.guardExport(() => __f333ExportCurrent(state, options))
  };
}
/* SFML-P8.3: The existing F3.17 export guard correctly rejects a donor whose
   model is still being applied; however, it must be entered AFTER the already
   supported lazy Donor preparation. This preflight is Pink-RAW-only and does
   not affect Scattered, which owns no Spectral Forge sound identity. */
async function __xenSfmlPrepareRawListeningBeforeGuard(requestedRoute) {
  if (!["donor-pending", "donor", "hybrid"].includes(requestedRoute)) return;
  // Wait for the same resolver used by Spectral Forge Play/Save. No second DSP.
  if (requestedRoute === "donor-pending") await __f3562EnsureDonor();
  const ready = () =>
    __ForgeDonorRoutingF317.getSnapshot().phase === "idle" &&
    Vt.getSnapshot().phase !== "analyzing";
  if (!ready())
    await /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
      let settled = false,
        /** @type {number | null} */ timer = null,
        unsubscribeRouting = () => {},
        unsubscribeDonor = () => {};
      const finish = (/** @type {Error | null} */ error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubscribeRouting();
        unsubscribeDonor();
        if (error) reject(error);
        else resolve();
      };
      const check = () => {
        if (ready()) finish(null);
      };
      unsubscribeRouting = __ForgeDonorRoutingF317.subscribe(check);
      unsubscribeDonor = Vt.subscribe(check);
      timer = setTimeout(
        () => finish(new Error("Donor preparation has not finished; Raw Audio was not captured.")),
        30000
      );
      check();
    }));
  const route = __f333Route(pe.getState());
  if (route !== "donor" && route !== "hybrid")
    throw Error(
      "The selected Donor hearing is no longer active after preparation; Raw Audio was not captured."
    );
}
function __xenSfmlNoRawPlaceholder() {
  // The durable Material API requires a WAV body. Mark it explicitly unavailable
  // to the Raw importer; it is NEVER played or advertised as actual audio.
  return /** @type {NonNullable<typeof globalThis.__XenWaveCoreW01>} */ (globalThis.__XenWaveCoreW01).exportWav(
    { channels: [new Float32Array(1)], sampleRate: 44100, frames: 1 },
    { format: "pcm16", dither: false }
  );
}
/* SFML-P8: revision-pinned, compact transfer pointer; original Carrier geometry lives
   solely in the IndexedDB Material archive with a verified blob commit. */
const __XenSFMLP8 = (() => {
  const fields = [
    "renderVersion",
    "spectralData",
    "materialExport",
    "sourceAsset",
    "viewPort",
    "activeTool",
    "toolProfiles",
    "stampScaleX",
    "stampScaleY",
    "stampRotation",
    "stampFlipX",
    "stampFlipY"
  ];
  const capture = (/** @type {Xen.ForgeWorkspace} */ state, /** @type {import('../../ts/forge/forgeState').NavigatorSelection | null} */ selection) => ({
    values: fields.map((key) => state?.[key]),
    selection,
    pitchSemis: __f3565PitchSemis()
  });
  const matches = (snapshot, /** @type {Xen.ForgeWorkspace} */ state, /** @type {import('../../ts/forge/forgeState').NavigatorSelection | null} */ selection) =>
    snapshot.selection === selection &&
    snapshot.pitchSemis === __f3565PitchSemis() &&
    fields.every((key, index) => snapshot.values[index] === state?.[key]);
  const make = (/** @type {string | null} */ entryId, detail, /** @type {Xen.ForgeWorkspace} */ state) => ({
    schemaVersion: 1,
    transferId: crypto.randomUUID(),
    entryId,
    sourceRevision: state.renderVersion ?? null,
    rootHz: detail.rootHz,
    projectionMode: detail.projectionMode ?? "scattered",
    directMode: detail.directMode ?? null,
    phase: "preparing",
    createdAt: Date.now()
  });
  const store = (ticket) => {
    const raw = JSON.stringify(ticket);
    // Storage write/readback is a preflight: no audio is committed until it succeeds.
    window.sessionStorage.setItem(OR, raw);
    const back = window.sessionStorage.getItem(OR);
    if (!back || JSON.parse(back)?.transferId !== ticket.transferId)
      throw Error("compact handoff pointer not persisted");
  };
  const finalize = (ticket) => {
    let prior = null;
    try {
      prior = JSON.parse(window.sessionStorage.getItem(OR) || "null");
    } catch {
      prior = null;
    }
    if (prior?.transferId !== ticket.transferId || prior?.phase !== "preparing")
      throw Error("pending transfer was superseded during material commit");
    const committed = { ...ticket, phase: "ready" };
    store(committed);
    return committed;
  };
  const clear = (ticket) => {
    try {
      const back = JSON.parse(window.sessionStorage.getItem(OR) || "null");
      if (back?.transferId === ticket?.transferId) window.sessionStorage.removeItem(OR);
    } catch {}
  };
  return Object.freeze({ capture, matches, make, store, finalize, clear });
})();
/** @param {Xen.Props<'setStatusMessage' | 'setWorkflowProgress' | 'setWorkflowBusy' | 'materialExport' | 'sourceAsset' | 'spectralData' | 'waveformMix'>} e */
function x6e(e) {
  const __f345BusyRef = P.useRef(false),
    __f345Transfer = P.useRef(null),
    __f345Status = (/** @type {string} */ message) => e.setStatusMessage(message);
  P.useEffect(
    () =>
      Xd("carrierIntegralMelodicPinkExportAck", (ack) => {
        if (!ack?.transferId || ack.transferId !== __f345Transfer.current?.transferId) return;
        if (ack.stage === "receiver-queued")
          __f345Status(`Carrier received · automatic import pending · ${ack.entryId}`);
        if (ack.stage === "import-verified")
          __f345Status(`Melodic Loop confirmed import · ${ack.entryId}`);
        if (ack.stage === "chooser-queued")
          __f345Status(`Carrier received · verifying Material library · ${ack.entryId}`);
        if (ack.stage === "awaiting-color")
          __f345Status(
            `Carrier received · choose the colour of the additional pink track in the Melodic Loop · ${ack.entryId}`
          );
        if (ack.stage === "chooser-ready")
          __f345Status(
            `Carrier ready in Melodic Loop · Choose interpretation (not imported) · ${ack.entryId}`
          );
        if (ack.stage === "composer-mutation-submitted")
          __f345Status(`Pink Track composer mutation submitted · verify playback · ${ack.entryId}`);
        if (ack.stage === "raw-material-import-submitted")
          __f345Status(`Raw Audio import submitted · verify playback · ${ack.entryId}`);
        if (ack.stage === "rejected")
          __f345Status(
            `Transfer failed · Melodic receiver: ${ack.reason || "Carrier verification rejected"}`
          );
      }),
    [e.setStatusMessage]
  );
  const t = P.useCallback(
      () =>
        __ForgeDonorRoutingF317.guardExport(() =>
          __f333ExportCurrent(pe.getState(), {
            audioMode: e.forge3AudioMode,
            onProgress: e.setWorkflowProgress
          })
        ),
      [e.forge3AudioMode, e.setWorkflowProgress]
    ),
    n = P.useCallback(() => __f333CurrentLabel(pe.getState()), []),
    r = P.useCallback(
      async (format = "wav") => {
        if (__f345BusyRef.current) return;
        __f345BusyRef.current = true;
        const flac = format === "flac";
        e.setWorkflowBusy(!0);
        __f345Status(`Preparing ${n()} as ${flac ? "FLAC" : "WAV"} …`);
        try {
          // Use the same visible NAME draft as the existing Material, Root Follow,
          // Pink Track and Sample exports. An empty draft keeps the old auto-name.
          const typed = __f333NavigatorTypedName()
            .replace(/\.(?:wav|flac)$/i, "")
            .replace(/[. ]+$/g, "");
          const label = Xk(n()),
            name = typed || `${Xk(e.materialExport.name)}-${label}`;
          let blob;
          if (flac) {
            let last = -1;
            blob = await __ForgeDonorRoutingF317.guardExport(() =>
              __f345ExportFlacCurrent(pe.getState(), {
                audioMode: e.forge3AudioMode,
                onProgress: e.setWorkflowProgress,
                onEncodeProgress: (p) => {
                  const pct = Math.floor(Math.max(0, Math.min(1, p)) * 20) * 5;
                  if (pct !== last) {
                    last = pct;
                    __f345Status(`Encoding FLAC · ${pct} %`);
                  }
                }
              })
            );
          } else blob = await t();
          Yk(
            blob,
            `${name}.${flac ? "flac" : "wav"}`,
            "spectralForge/TransportBar.handleDownloadCurrentPreview"
          );
          __f345Status(`${n()} downloaded as ${flac ? "FLAC" : "WAV"}`);
          void 0;
        } catch (error) {
          console.error("Current hearing download error:", error);
          __f345Status(
            `${n()}-${flac ? "FLAC" : "WAV"} download failed: ${error instanceof Error ? error.message : String(error)}`
          );
          void 0;
        } finally {
          __f345BusyRef.current = false;
          e.setWorkflowBusy(!1);
          e.setWorkflowProgress(0);
        }
      },
      [
        e.materialExport.name,
        e.forge3AudioMode,
        e.setWorkflowProgress,
        e.setWorkflowBusy,
        e.setStatusMessage,
        t,
        n
      ]
    ),
    a = P.useCallback(
      async (destination = "material", selectedPinkMode = null) => {
        const root = destination === "root",
          pink = destination === "pink";
        if (__f345BusyRef.current) {
          const reason =
            "Transfer already in progress · finish the current operation before retrying.";
          __f345Status(reason);
          return { ok: false, stage: "failed", reason };
        }
        __f345BusyRef.current = true;
        const destinationLabel = root
          ? "Root Follow Loop"
          : pink
            ? "pink track in the Melodic Loop"
            : "Material Track";
        e.setWorkflowBusy(!0);
        __f345Status(`${n()} → ${destinationLabel} · sending …`);
        try {
          const selected = __ForgeNavigatorSample.current(),
            requestedName = __f333NavigatorTypedName();
          // Raw captures the hearing selected AT Send, even if its Donor is loading.
          // Prepare before freezing state: the legacy guard must not reject its own
          // legitimate asynchronous Donor activation. Scattered stays independent.
          // SEND-FIG-01: Scattered / Fretless Field / Monotone send the abstract Carrier
          // figure only. They neither prepare nor render the current hearing.
          const figureOnly =
            pink && ["scattered", "last-hearing", "monotone"].includes(/** @type {any} */ (selectedPinkMode));
          const requestedRawRoute = pink ? __f333Route(pe.getState()) : null;
          let /** @type {string | null} */ rawPreflightError = null;
          if (pink && !figureOnly) {
            try {
              await __xenSfmlPrepareRawListeningBeforeGuard(requestedRawRoute);
            } catch (error) {
              rawPreflightError = error instanceof Error ? error.message : String(error);
            }
          }
          const state = pe.getState(),
            originalHearing = requestedRawRoute,
            sourceSnapshot = pink ? __XenSFMLP8.capture(state, selected) : null,
            pinkPlan = /** @type {any} */ (pink
              ? __xenForgePinkPlan(state, selected, { strictMachine: !!selectedPinkMode })
              : null);
          if (pink && selectedPinkMode) {
            const capability = /** @type {Record<string, any>} */ (__xenSfmlDirectAvailability(state, selected))[selectedPinkMode];
            if (!capability?.ready)
              throw Error(
                capability?.reason || "Requested interpretation is unavailable for this figure."
              );
          }
          // Different chooser modes are independent capabilities. An absent carrier
          // plan excludes Scattered/Field but must not exclude currently audible Raw.
          if (pink && selectedPinkMode && selectedPinkMode !== "grained" && !pinkPlan?.detail)
            throw Error(
              "Selected structured mode requires valid full Carrier geometry: " +
                (pinkPlan?.reason || "unavailable")
            );
          const capturedDuration = e.getActivePreviewDuration();
          const pinkId = pink ? "carrier-integral-live-pink-" + crypto.randomUUID() : null;
          let clip = null,
            /** @type {string | null} */ rawUnavailable = null,
            rendered;
          // A failed Donor preflight is NOT permission to render a different hearing.
          // Geometry-only Scattered remains available if a valid figure exists.
          if (figureOnly) {
            if (!pinkPlan?.detail)
              throw Error(
                "Selected structured mode requires valid full Carrier geometry: " +
                  (pinkPlan?.reason || "unavailable")
              );
            rawUnavailable = "Only the Carrier figure was sent (no rendered hearing).";
            rendered = { blob: __xenSfmlNoRawPlaceholder(), durationSec: capturedDuration };
          } else if (pink && rawPreflightError) {
            if (!pinkPlan?.detail) throw Error("Raw Audio unavailable: " + rawPreflightError);
            rawUnavailable = rawPreflightError;
            rendered = { blob: __xenSfmlNoRawPlaceholder(), durationSec: capturedDuration };
          } else {
            try {
              clip = selected ? await __f333RenderNavigatorClip(selected) : null;
              if (clip) rendered = { blob: clip.blob, durationSec: clip.durationSec };
              else if (pink)
                rendered = await __xenForgePinkRender(state, pinkPlan, {
                  audioMode: e.forge3AudioMode,
                  onProgress: e.setWorkflowProgress
                });
              else rendered = { blob: await t() };
            } catch (error) {
              if (error?.name === "AbortError" || !pink || !pinkPlan?.detail) throw error;
              rawUnavailable = error instanceof Error ? error.message : String(error);
              rendered = { blob: __xenSfmlNoRawPlaceholder(), durationSec: capturedDuration };
            }
          }
          if (pink && selectedPinkMode === "grained" && rawUnavailable)
            throw Error("Raw Audio cannot be sent: " + rawUnavailable);
          if (rawUnavailable && !figureOnly)
            __f345Status(
              "Raw Audio unavailable in " +
                originalHearing +
                " hearing · Scattered figure remains transferable · " +
                rawUnavailable
            );
          // In an ordinary export, an async change of listening mode cannot silently
          // replace the active hearing captured by the Send click.
          if (
            pink &&
            !figureOnly &&
            !rawUnavailable &&
            originalHearing !== "donor-pending" &&
            __f333Route(pe.getState()) !== originalHearing
          )
            throw Error(
              "Listening mode changed during Raw Audio export · retry with the current hearing."
            );
          if (
            pink &&
            !__XenSFMLP8.matches(sourceSnapshot, pe.getState(), __ForgeNavigatorSample.current())
          )
            throw Error(
              "Carrier source changed during rendering · no material committed; retry with the current figure."
            );
          const audioBlob = rendered.blob;
          const durationSec = rendered.durationSec ?? capturedDuration;
          const exportMeta = {
            name:
              requestedName ||
              (clip ? __f333NavigatorName(e.materialExport.name) : e.materialExport.name),
            role: "loop",
            bpm: e.materialExport.bpm,
            bars: clip ? __f333NavigatorBars(e.materialExport.bars) : e.materialExport.bars,
            beatsPerBar: e.materialExport.beatsPerBar,
            guideSegments: e.materialExport.guideSegments,
            guideMarkers: e.materialExport.guideMarkers,
            loopStartSec: 0,
            loopEndSec: durationSec,
            rootHz: __forgeMaterialRootHz(e.materialExport.rootHz),
            sourceVersion:
              e.variant === "forge3" ? "xensonar-forge3-preview-v1" : "xensonar-l3lab-v1",
            renderMode: __f333Route(state),
            ...(rawUnavailable
              ? { rawAudioUnavailable: true, rawAudioReason: rawUnavailable }
              : {}),
            ...(clip
              ? {
                  sourceVersion: "xensonar-forge-navigator-selection-v1",
                  navigatorSourceStart: /** @type {NonNullable<typeof selected>} */ (selected).start,
                  navigatorSourceEnd: /** @type {NonNullable<typeof selected>} */ (selected).end
                }
              : {}),
            durationSec,
            intendedLoopDurationSec: durationSec,
            ...(root
              ? {
                  rootFollowPreferred: true,
                  workspaceOrigin: "spectral-forge-rendered-hearing",
                  routeSummary: "Rendered listening mode as an Audio Root Follow Loop"
                }
              : {}),
            ...(pink
              ? {
                  workspaceOrigin: "spectral-forge-rendered-hearing",
                  routeSummary: "Rendered listening mode as a pink Melodic Loop track"
                }
              : {})
          };
          if (pinkPlan?.detail) {
            const detail = {
              ...pinkPlan.detail,
              entryId: pinkId,
              materialName: exportMeta.name,
              durationSec,
              projectionMode: ["scattered", "last-hearing", "monotone", "grained"].includes(
                selectedPinkMode ?? ""
              )
                ? selectedPinkMode
                : pinkPlan.detail.projectionMode,
              directMode: ["scattered", "last-hearing", "monotone", "grained"].includes(
                selectedPinkMode ?? ""
              )
                ? selectedPinkMode
                : null
            };
            Object.assign(exportMeta, {
              stableId: pinkId,
              rootHz: detail.rootHz,
              workspaceOrigin: "spectralforge-carrier-integral",
              renderMode: "carrier-integral-melodic-pink-export",
              audioPaintImportDetailJson: Aje(detail),
              ...(rawUnavailable
                ? {
                    routeSummary: figureOnly
                      ? "Carrier figure only (no rendered hearing)"
                      : "Carrier shape only; Raw hearing was unavailable: " + rawUnavailable
                  }
                : {})
            });
            pinkPlan.detail = detail;
          }
          // P8: pending pointer preflight, followed by the existing verified durable commit.
          // The old bu() publishes to the in-memory bank before its IndexedDB write settles.
          let /** @type {Xen.MaterialEntry} */ entry,
            transferTicket = null;
          if (pink && pinkPlan?.detail) {
            transferTicket = __XenSFMLP8.make(pinkId, pinkPlan.detail, state);
            try {
              __XenSFMLP8.store(transferTicket);
            } catch (error) {
              __XenSFMLP8.clear(transferTicket);
              throw Error(
                `compact handoff storage failed: ${error instanceof Error ? error.message : String(error)}`
              );
            }
            try {
              entry = await __registerDurableMaterial(Yd(exportMeta, audioBlob));
            } catch (error) {
              __XenSFMLP8.clear(transferTicket);
              throw Error(
                `Material persistence failed: ${error instanceof Error ? error.message : String(error)}`
              );
            }
            if (entry.id !== transferTicket.entryId) {
              __XenSFMLP8.clear(transferTicket);
              throw Error(
                "Verified Material ID differs from Carrier handoff ID; saved snapshot requires manual inspection."
              );
            }
            if (
              !__XenSFMLP8.matches(sourceSnapshot, pe.getState(), __ForgeNavigatorSample.current())
            ) {
              __XenSFMLP8.clear(transferTicket);
              throw Error(
                `Carrier source changed while Material was saved · handoff cancelled; saved Material ID: ${entry.id}`
              );
            }
            try {
              transferTicket = __XenSFMLP8.finalize(transferTicket);
            } catch (error) {
              __XenSFMLP8.clear(transferTicket);
              throw Error(
                `Material ${entry.id} was saved, but the ready handoff could not be persisted: ${error instanceof Error ? error.message : String(error)}`
              );
            }
          } else if (pink) {
            entry = await __registerDurableMaterial(
              Yd({ ...exportMeta, stableId: pinkId }, audioBlob)
            );
          } else {
            // Yd packages the rendered audio. bu publishes it before bank membership is requested.
            const materialPackage = Yd(exportMeta, audioBlob);
            entry = bu(materialPackage);
          }
          if (
            root &&
            !ri("rootFollowBankMembership", {
              entryId: entry.id,
              enabled: true,
              activate: true,
              config: { sourceKind: "material", renderMode: "flowing" }
            })
          )
            throw Error(
              "Root Follow bank did not accept the dispatch request. Material may exist in library."
            );
          if (pink) {
            // Pending handoffs survive the room switch. Both routes open the existing chooser.
            try {
              window.sessionStorage.removeItem(yx);
              window.sessionStorage.removeItem(KB);
              if (!transferTicket) window.sessionStorage.removeItem(OR);
            } catch {}
            if (pinkPlan.detail) {
              if (transferTicket.entryId !== entry.id)
                throw Error("Carrier pointer/material identity mismatch");
              __f345Transfer.current = transferTicket;
              __f345Status(
                figureOnly
                  ? `Carrier figure verified · awaiting Melodic import · ${entry.name}`
                  : rawUnavailable
                    ? `Carrier archived · Raw Audio unavailable: ${rawUnavailable} · ${entry.name}`
                    : `Material verified · awaiting Melodic import · ${entry.name}`
              );
              if (!ri("carrierIntegralMelodicPinkExport", transferTicket))
                throw Error(
                  "Carrier event could not be dispatched; verified Material remains saved."
                );
            } else {
              const intent = {
                entryId: entry.id,
                rootHz: exportMeta.rootHz ?? 55,
                source: "spectral-forge-rendered-hearing",
                reason: pinkPlan.reason,
                hearing: originalHearing
              };
              if (selectedPinkMode === "grained") {
                const direct = {
                  entryId: entry.id,
                  anchorHz: exportMeta.rootHz ?? 55,
                  source: "spectral-forge-direct",
                  transferId: crypto.randomUUID()
                };
                try {
                  window.sessionStorage.setItem(yx, JSON.stringify(direct));
                } catch (error) {
                  throw Error("Direct Raw Audio handoff could not be persisted. " + String(error));
                }
                if (!ri("materialIntakeRawMelodicImport", direct))
                  throw Error("Direct Raw Audio import could not be dispatched.");
              } else {
                try {
                  window.sessionStorage.setItem(KB, JSON.stringify(intent));
                } catch {}
                ri("carrierIntegralRawMaterialMelodicExport", intent);
              }
            }
            if (
              !ri("openCanonicalMelodicLoop", {
                reason: "spectral-forge-pink-interpretation",
                entryId: entry.id,
                transferId: transferTicket?.transferId
              })
            )
              throw Error(
                "Melodic room switch could not be dispatched; pending Carrier remains saved."
              );
          }
          if (!pink) __f345Status(`${n()} → ${destinationLabel} · handed over · ${entry.name}`);
          return {
            ok: true,
            stage: pink ? "receiver-pending" : "bank-notified",
            entryId: entry.id,
            entryName: entry.name,
            destination
          };
        } catch (error) {
          console.error("Listening-mode transfer failed:", error);
          const reason = error instanceof Error ? error.message : String(error);
          __f345Status(`Transfer failed · ${n()} → ${destinationLabel}: ${reason}`);
          return { ok: false, stage: "failed", reason, destination };
        } finally {
          __f345BusyRef.current = false;
          e.setWorkflowBusy(!1);
          e.setWorkflowProgress(0);
        }
      },
      [
        e.forge3AudioMode,
        e.getActivePreviewDuration,
        e.materialExport,
        e.setWorkflowProgress,
        e.setWorkflowBusy,
        e.setStatusMessage,
        e.sourceAsset,
        e.sourcePreviewMode,
        e.synthMode,
        e.variant,
        t,
        n
      ]
    ),
    o = P.useCallback(async () => {
      (e.setWorkflowBusy(!0), __f345Status("Exporting material (WAV + JSON)..."));
      try {
        const i = Xk(e.materialExport.name),
          s = Vt.getSnapshot().selected,
          l = await t();
        Yk(l, `${i}.wav`, "spectralForge/TransportBar.handleExport.audio");
        const c = {
            name: e.materialExport.name,
            role: "loop",
            bpm: e.materialExport.bpm,
            bars: e.materialExport.bars,
            beatsPerBar: e.materialExport.beatsPerBar,
            guideSegments: e.materialExport.guideSegments,
            guideMarkers: e.materialExport.guideMarkers,
            loopStartSec: 0,
            loopEndSec: e.getActivePreviewDuration(),
            rootHz: __forgeMaterialRootHz(e.materialExport.rootHz),
            sourceVersion: "xensonar-l3lab-v1",
            renderMode: __f333Route(pe.getState()),
            durationSec: e.getActivePreviewDuration(),
            intendedLoopDurationSec: e.previewDurationSec
          },
          d = Yd(c, l);
        bu(d);
        const p = r0e(d, `${i}.wav`),
          f = new Blob([JSON.stringify(p, null, 2)], { type: "application/json" });
        (Yk(f, `${i}.json`, "spectralForge/TransportBar.handleExport.json"),
          __f345Status("Loop exported and saved in the material database"),
          void 0);
      } catch (i) {
        (console.error("Export error:", i), __f345Status("Export failed"), void 0);
      } finally {
        e.setWorkflowBusy(!1);
      }
    }, [
      e.materialExport,
      e.previewDurationSec,
      e.setWorkflowProgress,
      e.setWorkflowBusy,
      e.setStatusMessage,
      e.spectralData,
      e.synthMode,
      e.waveformMix
    ]);
  return {
    currentPreviewLabel: n,
    handleDownloadCurrentPreview: r,
    handleSendCurrentPreviewToXensonar: a,
    handleExport: o
  };
}
