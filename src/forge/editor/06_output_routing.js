/**
 * Spectral Forge — Master Output Routing, Export & Cross-Room Send Actions
 *
 * Part of js-010-main-bundle. Routes rendered Forge audio to WAV export, the
 * Material Library, Root-Follow Loop, or Multitrack/Wave Editor.
 */

// Menu eligibility uses carrier metadata before the audio renderer is loaded.
function __forgeRenderedTransferIdentity(machineId) {
  if (typeof __ForgePassageImplant !== "undefined" && __ForgePassageImplant.is(machineId)) {
    return {
      label: "Passage Implant",
      slug: "rich-transfer",
      revision: "v1",
      renderSource: "rich-transfer-rendered-pcm",
      audioSource: "rich-transfer-workshop-pcm"
    };
  }
  if (machineId !== "fractalia-self-carrier" && __ForgeVoices.is(machineId)) {
    return {
      label: mo(machineId).shortLabel,
      slug: "forge-voice-" + __ForgeVoices.engineOf(machineId),
      revision: "v1",
      renderSource: "forge-voice-rendered-pcm",
      audioSource: "forge-voice-workshop-pcm"
    };
  }
  return {
    label: "Fractalia",
    slug: "fractalia",
    revision: "f432",
    renderSource: "fractalia-rendered-pcm",
    audioSource: "fractalia-workshop-pcm"
  };
}

function __forgeRenderedTransferPlan({ targetId, machineId = "fractalia-self-carrier" }) {
  const identity = __forgeRenderedTransferIdentity(machineId);
  const destination = eze(targetId);
  const contract = destination && FK({ machineId, destination });
  if (!contract) return null;

  const root = targetId === "root-follow-export";
  const pink = targetId === "melodic-pink-export";
  const elastic = root || pink;
  return {
    machineId,
    targetId,
    destination,
    contract: {
      ...contract,
      signalKind: "raw-audio-body",
      defaultElasticity: elastic ? "raw-granular-elastic" : "fixed-rendered-audio",
      allowedElasticities: elastic
        ? ["raw-granular-elastic", "raw-tape-coupled"]
        : ["fixed-rendered-audio"],
      defaultIsTimeElastic: elastic,
      canChooseElasticity: elastic,
      summary: identity.label + " is computed in the workshop and played as rendered audio."
    },
    materialEntryKind: "carrier-rendered-material",
    renderSource: identity.renderSource,
    rootFollowConfigKind: root ? "material-flowing" : "none",
    melodicHandoffKind: pink ? "raw-material" : "none",
    usesAudioPaintImportDetail: false,
    clearsAudioPaintPendingHandoff: pink,
    clearsRawMaterialPendingHandoff: false,
    sourceVersion: "xensonar-" + identity.slug + "-rendered-live-" + identity.revision,
    renderModePrefix: "carrier-integral-rendered-material-" + identity.slug,
    stableIdPrefix: identity.slug + "-rendered-live",
    workspaceOrigin: "spectralforge-carrier-integral-rendered-material",
    projectionMode: "grained",
    rootFollowMembershipConfig: root ? "material-flowing" : "none",
    requiresAudibleRenderedBody: true,
    summary: identity.label + " · prepared audio body for live playback",
    guardrail:
      "Keep the heard donor/" +
      identity.label +
      " PCM. Never replace it with generic synthetic carrier events."
  };
}
const A_ = {
  "raw-direct-body": {
    "melodic-pink-lane": $_e,
    "root-follow-loop": Y_e,
    materialspur: S_,
    default: v_
  },
  "synthetic-artifact-body": {
    "melodic-pink-lane": X_e,
    "root-follow-loop": J_e,
    materialspur: S_,
    default: v_
  }
};
function Z_e(e) {
  const t = mo(e.machineId),
    n = K_e(t.id),
    r = {
      machine: t,
      policyKind: n,
      targetId: e.targetId,
      destination: e.destination,
      contract: e.contract
    };
  return (A_[n][e.destination] ?? A_[n].default)(r);
}
function eze(e) {
  return D_e(e);
}
function tze(e) {
  return FK(e);
}
function nze(e) {
  return H_e(e);
}
function rze(e) {
  if (__forgeRenderedMachine(e.machineId)) return __forgeRenderedTransferPlan(e);
  const t = eze(e.targetId);
  if (!t) return null;
  const n = tze({ machineId: e.machineId, destination: t });
  return n
    ? Z_e({ machineId: e.machineId, targetId: e.targetId, destination: t, contract: n })
    : null;
}
function aze(e) {
  return rze(e);
}
function oze(e) {
  return aze(e);
}
const x_ = {
    "material-preview": "Listen to Material",
    "root-follow-preview": "Listen to Root",
    "materialspur-export": "To Material Track",
    "root-follow-export": "To Root Follow Loop",
    "loop-track-direct-export": "Raw to loop track",
    "melodic-pink-export": "Pink track",
    validation: "Check",
    "abc-root-comparison": "Compare A/B/C"
  },
  ize = {
    raw_oscillator: "Raw Oscillator",
    harmonic_xplore: "HarmonicXplorE Direct",
    spektral_synthese: "Spectral Synthesis",
    neutral_pigment: "Neutral-Pigment",
    audio_donor: "Audio-Donor"
  };
function sze(e) {
  return e.id === "harmonic-xplore-direct-carrier" || e.id === "spektral-synthese-body"
    ? "timbre-lab"
    : e.id === "raw-darkpsy-oscillator"
      ? "direct"
      : e.id === "branch-a-line-traffic" ||
          e.id === "branch-b573-synth-window" ||
          e.id === "branch-c-interval-body"
        ? "abc-carrier-readings"
        : "render-donor";
}
function lze(e) {
  return e.id === "branch-a-line-traffic" ||
    e.id === "branch-b573-synth-window" ||
    e.id === "branch-c-interval-body"
    ? "stage-1-reading"
    : e.id === "raw-darkpsy-oscillator" ||
        e.id === "harmonic-xplore-direct-carrier" ||
        e.id === "spektral-synthese-body"
      ? "integral-extension"
      : "5.87-palette";
}
function TK() {
  const e = HBe(),
    t = new Map(uOe().map((a) => [a.machineId, a])),
    n = Object.fromEntries(e.map((a) => [a.id, AR.filter((o) => o.machineId === a.id)])),
    r = Object.fromEntries(e.map((a) => [a.id, uze(a.id)]));
  return {
    version: "carrier-integral-menu-model-v1",
    machineItems: e.map((a) => ({
      id: a.id,
      label: a.label,
      shortLabel: a.shortLabel,
      groupId: sze(a),
      sourceRole: lze(a),
      runtimeStatus:
        t.get(a.id)?.status ??
        gK({
          machineId: a.id,
          bodySourceMode: a.bodySourceModes[0],
          antiBurstStrategy: a.antiBurstStrategy,
          rootFollowRoute: a.rootFollowRoute,
          materialRoute: a.materialRoute
        }).status,
      bodySourceModes: a.bodySourceModes,
      targetIds: Object.entries(a.targetSupport)
        .filter(([, o]) => !!o)
        .map(([o]) => o),
      presetIds: n[a.id].map((o) => o.id),
      summary: a.summary,
      guardrail: a.guardrail
    })),
    bodySourceItems: cze(),
    targetItemsByMachine: r,
    presetsByMachine: n,
    abcPaletteMachineIds: [
      "branch-a-line-traffic",
      "branch-b573-synth-window",
      "branch-c-interval-body"
    ],
    legacyAReadingIdMap: {
      "line-window": ["branch-a-line-traffic"],
      "direct-body": ["raw-darkpsy-oscillator"],
      "interval-body": ["branch-c-interval-body", "branch-b573-synth-window"]
    },
    reference587RecipeMap: {
      "branch-a-linienkoerper": "branch-a-line-traffic",
      "branch-b-spaltenenergie-koerper": "branch-b573-synth-window",
      "branch-c-intervallkoerper": "branch-c-interval-body"
    }
  };
}
function cze() {
  return [
    "raw_oscillator",
    "harmonic_xplore",
    "spektral_synthese",
    "neutral_pigment",
    "audio_donor"
  ].map((t) => {
    const n = QBe(t);
    return { mode: t, label: ize[t] ?? "Archivquelle", summary: n.summary, guardrail: n.guardrail };
  });
}
function uze(e) {
  const t = nze(e),
    n = new Map(t.map((r) => [r.targetId, r]));
  return Object.keys(x_).map((r) => ({ targetId: r, label: x_[r], contract: n.get(r) ?? null }));
}
const LK = 44100,
  BK = Math.PI * 2;
function dze(e, t) {
  const n = 1 + clampFinite(t, 0, 1) * 2.4;
  return Math.tanh(e * n) / Math.tanh(n);
}
function mze(e, t) {
  const n = (((t / BK) % 1) + 1) % 1;
  switch (e) {
    case "square":
      return n < 0.5 ? 1 : -1;
    case "sawtooth":
      return 2 * n - 1;
    case "triangle":
      return 1 - 4 * Math.abs(n - 0.5);
    case "sine":
    default:
      return Math.sin(t);
  }
}
function pze(e, t) {
  const n = Math.max(1, Math.round(e)),
    r = Math.max(8e3, Math.round(t || LK)),
    a = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  if (a) return new a(1, 1, r).createBuffer(1, n, r);
  const o = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!o) throw new Error("AudioBuffer cannot be created in this environment.");
  return new o({ sampleRate: r }).createBuffer(1, n, r);
}
function hze(e) {
  return e?.oscillators?.length
    ? e.oscillators
    : [
        { type: "sawtooth", gain: 0.28, freqMul: 1, detune: 0 },
        { type: "triangle", gain: 0.12, freqMul: 2, detune: -7 },
        { type: "sine", gain: 0.08, freqMul: 0.5, detune: 4 }
      ];
}
function fze(e, t) {
  if (Number.isFinite(t.lineHz ?? NaN) && (t.lineHz ?? 0) > 0) return Number(t.lineHz);
  if (Number.isFinite(t.anchorHz ?? NaN) && (t.anchorHz ?? 0) > 0) return Number(t.anchorHz);
  const n = Math.max(1, e.synthPattern?.baseHz ?? e.synthPatch?.baseHz ?? 110);
  return clampFinite(n * Math.pow(2, ((t.channelIndex || 0) + (t.octaveOffset || 0) * 12) / 12), 1, 16e3);
}
function NE(e, t) {
  if (!e?.length) return 0;
  const r = clampFinite(t, 0, 1) * Math.max(0, e.length - 1),
    a = Math.floor(r),
    o = Math.min(e.length - 1, a + 1),
    i = r - a;
  return Number(e[a] ?? 0) * (1 - i) + Number(e[o] ?? 0) * i;
}
function M_(e, t, n = 96) {
  if (!e.localField) return null;
  const r = $p(Zr(e.localField), t);
  if (!r.enabled || r.bypassed) return null;
  const a = gc(r, Math.max(32, n)).resolved;
  return new Array(Math.max(32, n)).fill(0).map((i, s, l) => {
    const c = l.length <= 1 ? 0 : s / Math.max(1, l.length - 1),
      d = clampFinite(r.range.startRatio, 0, 1),
      p = clampFinite(r.range.endRatio, 0, 1);
    if (c < d || c > p) return t === "dynamic-fade" ? 1 : 0;
    const f = clampFinite((c - d) / Math.max(1e-4, p - d), 0, 1),
      b = NE(a, f);
    return t === "dynamic-fade" ? IF(b) : vS(b);
  });
}
function DK(e) {
  let t = 0,
    n = 0,
    r = 0;
  for (let a = 0; a < e.numberOfChannels; a += 1) {
    const o = e.getChannelData(a);
    for (let i = 0; i < o.length; i += 1) {
      const s = Math.abs(o[i] ?? 0);
      ((t = Math.max(t, s)), (n += s * s), (r += 1));
    }
  }
  return { peak: t, rms: r ? Math.sqrt(n / r) : 0 };
}
async function gze(e) {
  const { config: t } = e,
    n = Math.max(8e3, Math.round(e.sampleRate || LK)),
    r = Math.max(0.25, Number(e.durationSec) || 1),
    a = pze(Math.ceil(r * n), n),
    o = a.getChannelData(0),
    i = t.synthPattern;
  if (!i?.notes?.length) return a;
  const s = 60 / Math.max(30, e.bpm || 108),
    l = t.synthPatch?.carrierIntegralTimbre ?? null,
    c = hze(l),
    d = clampFinite(l?.drive ?? 0.12, 0, 1),
    p = 0.62 / Math.sqrt(Math.max(1, Math.min(24, i.notes.length)));
  for (const b of i.notes) {
    if (!Number.isFinite(b.durationBeats) || b.durationBeats <= 0) continue;
    const g = Math.max(0, b.startBeat * s),
      y = Math.max(
        t.carrierGeometryVersion === 1 ? 1 / n : 0.012,
        b.durationBeats * Math.max(0.05, b.gate || 1) * s
      ),
      x = Math.max(0, Math.floor(g * n)),
      A = Math.min(o.length, Math.ceil((g + y) * n));
    if (A <= x) continue;
    const M = fze(t, b),
      v = M_(b, "dynamic-fade", 96),
      w = M_(b, "pitch-elastic", 96),
      R = Math.max(0.003, Math.min(y * 0.35, Math.max(0, b.fadeInBeats || 0.01) * s || 0.008)),
      k = Math.max(0.004, Math.min(y * 0.45, Math.max(0, b.fadeOutBeats || 0.04) * s || 0.025)),
      I = c.map(() => 0),
      E = clampFinite(b.velocity || 0.72, 0, 1.2);
    for (let F = x; F < A; F += 1) {
      const L = (F - x) / n,
        B = clampFinite(L / Math.max(1e-4, y), 0, 1),
        O = NE(w, B),
        T = v ? NE(v, B) : 1,
        _ = clampFinite(
          M * Math.pow(2, O / 12),
          12,
          t.carrierGeometryVersion === 1 ? Math.min(20000, n * 0.49) : 16e3
        ),
        G = clampFinite(L / R, 0, 1),
        j = clampFinite((y - L) / k, 0, 1),
        N = Math.min(G, j, 1);
      let W = 0;
      (c.forEach((V, U) => {
        const H = _ * clampFinite(V.freqMul, 0.0625, 16) * Math.pow(2, clampFinite(V.detune, -2400, 2400) / 1200);
        ((I[U] = (I[U] ?? 0) + (BK * H) / n), (W += mze(V.type, I[U] ?? 0) * clampFinite(V.gain, 0, 0.7)));
      }),
        (o[F] += dze(W, d) * N * T * E * p));
    }
  }
  const { peak: f } = DK(a);
  if (f > 0.98) {
    const b = 0.92 / f;
    for (let g = 0; g < o.length; g += 1) o[g] *= b;
  }
  return a;
}
const bze = "material-body-preview-cache-6.9.0.17",
  NK = new Map(),
  yze = Ti,
  Sze = jBe;
function vze(e) {
  const t = {
    version: bze,
    machineId: e.machineId,
    targetId: e.targetId,
    entryId: e.entryId,
    snapshotName: e.snapshotName ?? "",
    bars: Math.max(1, Math.round(e.bars || 1)),
    bpm: Math.max(1, Math.round(e.bpm || 1)),
    previewVolume: IO(e.previewVolume),
    previewPitchSemitones: IO(e.previewPitchSemitones),
    valueSource: e.valueSource,
    synthLabFingerprint: e.synthLabFingerprint ?? null,
    selectionFingerprint: e.selectionFingerprint ?? null
  };
  return `material-body-preview:${e.machineId}:${e.targetId}:${Sze(yze(t))}`;
}
function Aze(e) {
  return e ? (NK.get(e) ?? null) : null;
}
function xze(e, t) {
  !e || !t || NK.set(e, t);
}
function Mze(e) {
  switch (e) {
    case "harmonic-xplore-direct-carrier":
      return "HarmonicXplorE";
    case "spektral-synthese-body":
      return "Spectral Synthesis";
    case "raw-darkpsy-oscillator":
      return "Pure Dieter";
    case "branch-a-line-traffic":
      return "Antonia";
    case "branch-b573-synth-window":
      return "Bert";
    case "branch-c-interval-body":
      return "Cecilia";
    default:
      return mo(e).shortLabel;
  }
}
function wze(e, t) {
  return Math.max(
    0.04,
    Math.min(
      1,
      t *
        (e === "raw-darkpsy-oscillator"
          ? 0.16
          : e === "harmonic-xplore-direct-carrier"
            ? 0.64
            : 0.92)
    )
  );
}
function Rze(e, t) {
  return Math.max(0.25, Math.max(1, Math.round(e || 1)) * 4 * (60 / Math.max(1, t || 108)));
}
function Cze(e) {
  return Math.max(1, Math.round(e.materialExport.bars || 1));
}
function kze(e) {
  const t = typeof e.timestampMs == "number" ? e.timestampMs : Date.now();
  return `${e.stableIdPrefix}-${e.targetId}-${Math.max(0, Math.round(t)).toString(36)}`;
}
function Pze(e) {
  const t = oze({ machineId: e.machineId, targetId: e.targetId }),
    n = Mze(e.machineId);
  if (!t) throw new Error(`${n} does not support ${e.targetLabel}.`);
  const r = Cze(e.snapshot),
    a = Rze(e.snapshot.materialExport.bars, e.previewBpm),
    o = `${e.entry.name} · ${n}`,
    i = wze(e.machineId, e.previewVolume),
    s =
      e.valueSource === "right-override"
        ? e.currentSynthLab
        : Rg(e.storedSynthLab, e.currentSynthLab),
    l = kze({ stableIdPrefix: t.stableIdPrefix, targetId: e.targetId, timestampMs: e.timestampMs }),
    c = vze({
      machineId: e.machineId,
      targetId: e.targetId,
      entryId: e.entry.id,
      snapshotName: e.entry.name,
      bars: r,
      bpm: e.previewBpm,
      previewVolume: e.previewVolume,
      previewPitchSemitones: e.previewPitchSemitones,
      valueSource: e.valueSource,
      synthLabFingerprint: s,
      selectionFingerprint: e.selectionOverride ?? null
    });
  return {
    transferPlan: t,
    machineLabel: n,
    targetName: o,
    sourceBars: r,
    durationSec: a,
    previewGain: i,
    activeSynthLab: s,
    materialEntryStableId: l,
    materialBodyPreviewCacheKey: c,
    registeredRenderBodyId: null,
    renderBodyCacheEnabled: !0
  };
}
function Ize(e) {
  return {
    entryId: e.materialEntryStableId,
    materialName: e.targetName,
    carrierProjectId: e.entryId,
    machineId: e.machineId,
    prism: e.machineLabel,
    bars: e.sourceBars,
    bpm: e.previewBpm,
    rootHz: e.artifact.baseHz,
    durationSec: e.durationSec,
    config: e.transferPlan.usesAudioPaintImportDetail ? (e.artifact.config ?? null) : null,
    carrierIntegralTimbre: e.transferPlan.usesAudioPaintImportDetail
      ? (e.artifact.config?.synthPatch?.carrierIntegralTimbre ?? null)
      : null,
    projectionMode: e.transferPlan.projectionMode,
    targetId: e.targetId,
    planReason: e.artifact.reason,
    noteCount: e.artifact.noteCount,
    trackCount: e.artifact.trackCount,
    branchALineTrafficCount: e.artifact.branchALineTrafficCount,
    b573WindowCount: e.artifact.b573WindowCount,
    intervalWindowCount: e.artifact.intervalWindowCount,
    renderAudioIdentityKey: e.renderAudioIdentityKey,
    renderAudioIdentitySource: e.renderAudioIdentitySource
  };
}
const HB = "carrier-descriptor-shadow-probe-3.2.91.7.5.86",
  Eze = 1,
  hx = 1e-9;
function ds(e) {
  return !Number.isFinite(e) || e <= 0 ? 0 : e >= 1 ? 1 : e;
}
function HM(e, t) {
  const n = Math.round(Number.isFinite(e) ? e : t);
  return Math.max(0, n);
}
function Fze(e) {
  const t = HM(e.columnCount, e.energy.length),
    n = HM(e.rowCount, e.energy[0]?.length ?? 0);
  if (t !== e.energy.length)
    throw new Error(
      `CarrierEnergyField columnCount mismatch: expected ${t}, got ${e.energy.length}`
    );
  for (let r = 0; r < e.energy.length; r += 1) {
    const a = e.energy[r];
    if (a.length !== n)
      throw new Error(
        `CarrierEnergyField rowCount mismatch at column ${r}: expected ${n}, got ${a.length}`
      );
    for (let o = 0; o < a.length; o += 1) {
      const i = a[o];
      if (!Number.isFinite(i) || i < 0)
        throw new Error(`CarrierEnergyField invalid energy at ${r}/${o}: ${i}`);
    }
  }
}
function Tze(e) {
  const t = HM(e.width, 0),
    n = HM(e.height, 0),
    r = [];
  for (let a = 0; a < t; a += 1) {
    const o = [];
    for (let i = 0; i < n; i += 1) {
      const s = e.get(a, i);
      if (!Number.isFinite(s) || s < 0)
        throw new Error(`SpectralData invalid carrier energy at ${a}/${i}: ${s}`);
      o.push(s);
    }
    r.push(o);
  }
  return { energy: r, columnCount: t, rowCount: n };
}
function Lze(e, t = {}) {
  return Bze(Tze(e), t);
}
function Bze(e, t = {}) {
  Fze(e);
  const { energy: n, columnCount: r, rowCount: a } = e,
    o = Dze(n),
    i = n.map((l, c) =>
      Nze({ column: l, columnIndex: c, columnCount: r, rowCount: a, globalEnergyMax: o })
    ),
    s = { columns: i, globalEnergyMax: o, seamMeasure: Oze(i) };
  return { contractVersion: Eze, measure: s, hints: t.includeHints === !1 ? null : _ze(i) };
}
function Dze(e) {
  let t = 0;
  for (const n of e) for (const r of n) r > t && (t = r);
  return t;
}
function Nze(e) {
  const { column: t, columnCount: n, columnIndex: r, globalEnergyMax: a, rowCount: o } = e,
    i = n <= 1 ? 0 : ds(r / Math.max(1, n - 1));
  if (o <= 0 || a <= hx)
    return {
      timeRatio: i,
      centroid: null,
      spread: null,
      meanEnergy: 0,
      peakEnergy: 0,
      lowBandEnergy: 0,
      midBandEnergy: 0,
      highBandEnergy: 0
    };
  let s = 0,
    l = 0,
    c = 0;
  for (let g = 0; g < o; g += 1) {
    const y = t[g] ?? 0;
    ((s += y), (c += y * g), y > l && (l = y));
  }
  const d = ds(s / Math.max(1, o) / a),
    p = ds(l / a),
    f = s > hx ? ds(c / s / Math.max(1, o - 1)) : null;
  let b = null;
  if (f !== null) {
    const g = f * Math.max(1, o - 1);
    let y = 0;
    for (let x = 0; x < o; x += 1) {
      const A = t[x] ?? 0,
        M = o <= 1 ? 0 : x / Math.max(1, o - 1),
        v = o <= 1 ? 0 : g / Math.max(1, o - 1),
        w = M - v;
      y += A * w * w;
    }
    b = ds(Math.sqrt(y / Math.max(hx, s)) / 0.5);
  }
  return {
    timeRatio: i,
    centroid: f,
    spread: b,
    meanEnergy: d,
    peakEnergy: p,
    lowBandEnergy: $k(t, 0, 0.25, a),
    midBandEnergy: $k(t, 0.25, 0.75, a),
    highBandEnergy: $k(t, 0.75, 1, a)
  };
}
function $k(e, t, n, r) {
  if (e.length === 0 || r <= hx) return 0;
  const a = Math.max(0, Math.min(e.length, Math.floor(e.length * t))),
    o = Math.max(a + 1, Math.min(e.length, Math.ceil(e.length * n)));
  let i = 0;
  for (let s = a; s < o; s += 1) i += e[s] ?? 0;
  return ds(i / Math.max(1, o - a) / r);
}
function w_(e, t) {
  return e === null || t === null ? null : ds(Math.abs(e - t));
}
function Oze(e) {
  if (e.length === 0)
    return {
      centroidDelta: null,
      meanEnergyDelta: 0,
      spreadDelta: null,
      centroidSlopeMismatch: null
    };
  const t = e[0],
    n = e[e.length - 1],
    r = R_(e[0], e[1]),
    a = R_(e[e.length - 2], e[e.length - 1]);
  return {
    centroidDelta: w_(t.centroid, n.centroid),
    meanEnergyDelta: ds(Math.abs(t.meanEnergy - n.meanEnergy)),
    spreadDelta: w_(t.spread, n.spread),
    centroidSlopeMismatch: r === null || a === null ? null : ds(Math.abs(r - a))
  };
}
function R_(e, t) {
  return !e || !t || e.centroid === null || t.centroid === null ? null : t.centroid - e.centroid;
}
function _ze(e) {
  if (e.length === 0) return { centroidPathLengthNorm: 0, spreadVariance: 0, emptinessRatio: 0 };
  let t = 0,
    n = 0,
    r = 0,
    a = 0,
    o = 0;
  for (let l = 0; l < e.length; l += 1) {
    const c = e[l];
    if (
      (c.centroid === null && (t += 1), c.spread !== null && ((a += c.spread), (o += 1)), l > 0)
    ) {
      const d = e[l - 1];
      d.centroid !== null &&
        c.centroid !== null &&
        ((n += Math.abs(c.centroid - d.centroid)), (r += 1));
    }
  }
  const i = o > 0 ? a / o : 0;
  let s = 0;
  if (o > 0) {
    for (const l of e)
      if (l.spread !== null) {
        const c = l.spread - i;
        s += c * c;
      }
    s /= o;
  }
  return {
    centroidPathLengthNorm: ds(n / Math.max(1, r)),
    spreadVariance: ds(s),
    emptinessRatio: ds(t / Math.max(1, e.length))
  };
}
function zze(e) {
  return e.length === 0
    ? []
    : [...new Set([0, Math.floor((e.length - 1) / 2), e.length - 1])]
        .sort((n, r) => n - r)
        .map((n) => ({ index: n, ...e[n] }));
}
function jze(e) {
  const t = Lze(e.spectralData, { includeHints: !0 }),
    n = t.measure.columns.filter((r) => r.centroid === null).length;
  return {
    version: HB,
    reportKind: "xensonar-carrier-descriptor-shadow-report",
    generatedAtIso: new Date().toISOString(),
    source: e.source ?? "carrier-integral-transfer-execution-context",
    projectName: e.projectName,
    machineId: e.machineId,
    targetId: e.targetId,
    targetLabel: e.targetLabel,
    renderSource: e.renderSource,
    melodicHandoffKind: e.melodicHandoffKind,
    dimensions: { columnCount: t.measure.columns.length, rowCount: e.spectralData.height },
    globalEnergyMax: t.measure.globalEnergyMax,
    seamMeasure: t.measure.seamMeasure,
    hints: t.hints,
    emptyColumnCount: n,
    nonEmptyColumnCount: t.measure.columns.length - n,
    columnSamples: zze(t.measure.columns),
    guardrails: [
      "shadow-report-only",
      "descriptor-does-not-select-renderer",
      "descriptor-does-not-change-root-follow",
      "descriptor-does-not-change-melodic-loop",
      "descriptor-does-not-change-pinkspur-granular-contract"
    ]
  };
}
const Gze = 8;
let OK = null;
const fx = [];
function C_(e, t) {
  const n = Math.round(Number.isFinite(e) ? e : t);
  return Math.max(0, n);
}
function k_(e) {
  for (OK = e, fx.push(e); fx.length > Gze;) fx.shift();
  return (Wze(), e);
}
function Hze(e) {
  try {
    const t = k_(jze(e));
    return (e.spectralData, e.projectName, `${e.projectName}${e.machineId}${e.targetId}`, t);
  } catch (t) {
    return k_({
      version: HB,
      reportKind: "xensonar-carrier-descriptor-shadow-report",
      generatedAtIso: new Date().toISOString(),
      source: e.source ?? "carrier-integral-transfer-execution-context",
      projectName: e.projectName,
      machineId: e.machineId,
      targetId: e.targetId,
      targetLabel: e.targetLabel,
      renderSource: e.renderSource,
      melodicHandoffKind: e.melodicHandoffKind,
      dimensions: {
        columnCount: C_(e.spectralData.width, 0),
        rowCount: C_(e.spectralData.height, 0)
      },
      globalEnergyMax: 0,
      seamMeasure: {
        centroidDelta: null,
        meanEnergyDelta: 0,
        spreadDelta: null,
        centroidSlopeMismatch: null
      },
      hints: null,
      emptyColumnCount: 0,
      nonEmptyColumnCount: 0,
      columnSamples: [],
      guardrails: [
        "shadow-report-only",
        "descriptor-extraction-failed-without-audio-side-effect",
        t instanceof Error ? t.message : String(t)
      ]
    });
  }
}
function Vze() {
  return { version: HB, lastReport: OK, history: [...fx] };
}
function Wze() {
  typeof window > "u" || (window.__xensonarReadCarrierDescriptorShadowReport = Vze);
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */
function zK(e, t, n, r) {
  if (!r || r.gains.length === 0 || n <= 1e-4 || r.rangeDurationSec <= 1e-4) return;
  const a = Math.max(1, e.length),
    o = e.sampleRate || 44100,
    i = Math.max(0, r.gains.length - 1);
  if (!(i <= 0))
    for (let s = 0; s < e.numberOfChannels; s += 1) {
      const l = e.getChannelData(s);
      for (let c = 0; c < a; c += 1) {
        const p = (t + c / o - r.rangeStartSec) / r.rangeDurationSec;
        if (p <= 0) {
          l[c] *= r.gains[0] ?? 1;
          continue;
        }
        if (p >= 1) {
          l[c] *= r.gains[i] ?? 1;
          continue;
        }
        const f = p * i,
          b = Math.max(0, Math.min(i, Math.floor(f))),
          g = Math.max(0, Math.min(i, b + 1)),
          y = f - b,
          x = r.gains[b] ?? 1,
          A = r.gains[g] ?? x;
        l[c] *= x + (A - x) * y;
      }
    }
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */
function I_(e, t) {
  if (!e.length) return 0;
  const n = Math.max(0, e.length - 1);
  if (n <= 0 || t <= 0) return e[0] ?? 0;
  if (t >= 1) return e[n] ?? 0;
  const r = t * n,
    a = Math.max(0, Math.min(n, Math.floor(r))),
    o = Math.max(0, Math.min(n, a + 1)),
    i = r - a,
    s = e[a] ?? 0,
    l = e[o] ?? s;
  return s + (l - s) * i;
}
function Uze(e, t) {
  if (t <= 0) return e[0] ?? 0;
  const n = Math.max(0, e.length - 1);
  if (t >= n) return e[n] ?? 0;
  const r = Math.floor(t),
    a = Math.min(n, r + 1),
    o = t - r,
    i = e[r] ?? 0,
    s = e[a] ?? i;
  return i + (s - i) * o;
}
function jK(e, t, n, r) {
  if (!r || r.timeOffsetsSec.length === 0 || n <= 1e-4 || r.rangeDurationSec <= 1e-4) return;
  const a = Math.max(1, e.length),
    o = e.sampleRate || 44100,
    i = Math.max(256, Math.min(2048, Math.floor(o * 0.03))),
    s = Math.max(32, Math.floor(i * 0.5)),
    l = Math.max(64, Math.floor(i * 0.25)),
    c = new Float32Array(s * 2);
  for (let d = 0; d < c.length; d += 1)
    c[d] = 0.5 - 0.5 * Math.cos((Math.PI * 2 * d) / Math.max(1, c.length - 1));
  for (let d = 0; d < e.numberOfChannels; d += 1) {
    const p = e.getChannelData(d).slice(),
      f = new Float32Array(a),
      b = new Float32Array(a);
    for (let x = 0; x < a; x += l) {
      const M = (t + x / o - r.rangeStartSec) / r.rangeDurationSec,
        v = I_(r.timeOffsetsSec, M),
        w = I_(r.pitchSemitones, M),
        R = x + v * o,
        k = Math.max(0.5, Math.min(2, Math.pow(2, w / 12)));
      for (let I = -s; I < s; I += 1) {
        const E = x + I;
        if (E < 0 || E >= a) continue;
        const F = R + I * k,
          L = Uze(p, F),
          B = c[I + s] ?? 0;
        ((f[E] += L * B), (b[E] += B));
      }
    }
    let g = 0;
    const y = e.getChannelData(d);
    for (let x = 0; x < a; x += 1)
      ((y[x] = b[x] > 1e-4 ? f[x] / b[x] : (p[x] ?? 0)), (g = Math.max(g, Math.abs(y[x]))));
    if (g > 0.98) {
      const x = 0.98 / g;
      for (let A = 0; A < a; A += 1) y[A] *= x;
    }
  }
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function VB(e, t, n, r, a = null, o = null) {
  const i = t.sampleRate,
    s = Math.max(0, Math.floor(n * i)),
    l = Math.max(1, Math.floor(r * i)),
    c = Math.min(t.monoSamples.length, s + l),
    d = Math.max(1, c - s),
    p = t.channelCount >= 2 ? 2 : 1,
    f = e.createBuffer(p, d, i),
    b = (g, y) => {
      for (let x = 0; x < d; x += 1) g[x] = y[s + x] ?? 0;
    };
  return (
    b(f.getChannelData(0), t.leftSamples.length > 0 ? t.leftSamples : t.monoSamples),
    p > 1 && b(f.getChannelData(1), t.rightSamples.length > 0 ? t.rightSamples : t.leftSamples),
    zK(f, n, r, a),
    jK(f, n, r, o),
    f
  );
}
function lg(e) {
  const t = Math.max(1, e.numberOfChannels || 1),
    r = e.sampleRate || 44100,
    p = Array.from({ length: t }, (f, b) => e.getChannelData(b));
  return globalThis.__XenWav.encodePcm16Blob(p, r);
}
async function cS(e) {
  if (e.transferMode === "source-direct" && e.rawSourceAsset && bR(e.rawSourceAsset)) {
    const n = new AudioContext({ sampleRate: e.rawSourceAsset.sampleRate });
    try {
      const r = VB(
        n,
        e.rawSourceAsset,
        e.selectionStartSec,
        e.selectionDurationSec,
        e.destructiveProfile ?? null,
        e.warpProfile ?? null
      );
      return __XenDataContractsV1.bindWavTransfer(
        {
          blob: lg(r),
          sourceVersion: "source-direct-v1",
          renderMode: `source-direct:${e.sourceView}:${e.activeWorkspace}`
        },
        { producer: "spectral-forge" }
      );
    } finally {
      n.close().catch(() => {});
    }
  }
  return __XenDataContractsV1.bindWavTransfer(
    {
      blob: await xt.exportWAV(e.spectralData, e.synthMode, e.waveformMix),
      sourceVersion: "forge2-a",
      renderMode: `${e.synthMode}:${e.sourceView}:${e.activeWorkspace}`
    },
    { producer: "spectral-forge" }
  );
}
const gx = ag.materialBase,
  Jze = "#ec4899";
/* xen-lazy:canonical */
function WB(e, t, activeOnly = false) {
  const n = Number.isFinite(t) && t > 0 ? t : 55,
    r = e.pitchLines.reduce((a, o, i) => {
      if (activeOnly && (o.muted || e.pitchSteps?.[i]?.muted)) return a;
      const s = Su(o),
        l = Math.abs(s - n);
      return !a || l < a.delta ? { index: i, hz: s, label: o.label, delta: l } : a;
    }, null);
  if (activeOnly && !r)
    throw new Error("Enable at least one pitch line before importing Scattered.");
  return {
    anchorIndex: r?.index ?? 0,
    roundedAnchorHz: r?.hz ?? n,
    roundedAnchorLabel: r?.label ?? "lowest line"
  };
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const ije = ag.carrierPink,
  sje = "#f472b6",
  VM = [
    {
      id: "last-hearing",
      label: "Fretless Field",
      description:
        "structured carrier field clip: polyphonic, glissando/vibrato-capable, not Raw Audio",
      enabled: !0
    },
    {
      id: "grained",
      label: "Raw Audio",
      description:
        "rendered carrier sound body as audio material in the pink sample/material track",
      enabled: !0
    },
    {
      id: "scattered",
      label: "scattered",
      description: "polyphonic grid projection · each carrier voice keeps its own pitch path",
      enabled: !0
    },
    {
      id: "monotone",
      label: "monotone",
      description: "anchor body with a pitch curve such as 5.115",
      enabled: !0
    }
  ];
function qB(e) {
  return e === "last-hearing" || e === "grained" || e === "scattered" || e === "monotone"
    ? e
    : e === "anchor-body"
      ? "monotone"
      : e === "experimental-frequency-projection"
        ? "scattered"
        : "last-hearing";
}
function QB(e) {
  return e && !e.startsWith("sample:") ? e : "glassPad";
}
function lje(e) {
  const t = e.synthPattern?.tracks.find((r) => r.enabled !== !1)?.instrumentPreset,
    n = e.synthPatch?.trackPatches.find((r) => r.enabled !== !1)?.instrumentPreset;
  return QB(t ?? n ?? "glassPad");
}
function HK(e, t) {
  return Math.max(0, Math.min(Math.max(0, e.pitchLines.length - 1), Math.round(t)));
}
function OE(e) {
  return Math.max(-1, Math.min(1, Number.isFinite(e) ? e : 0));
}
function cje(e) {
  return e.startBeat + Math.max(0.0625, e.durationBeats) * Math.max(0.05, Math.min(2, e.gate || 1));
}
function UB(e, t) {
  const n = e.repetitionModel === "tritave" ? 3 : 2;
  return Math.max(
    1,
    Math.min(
      12e3,
      (Number.isFinite(t.lineHz ?? NaN) ? Number(t.lineHz) : Math.max(1, e.baseHz || 220)) *
        Math.pow(n, Number.isFinite(t.octaveOffset) ? t.octaveOffset : 0)
    )
  );
}
function T_(e) {
  const t = Math.max(64, Math.min(512, Math.round(e.length || 360))),
    n = new Array(t).fill(0).map((r, a) => OE(e[Math.min(e.length - 1, a)] ?? 0));
  return {
    edgeHandles: { left: n[0] ?? 0, right: n[n.length - 1] ?? 0 },
    deformation: {
      resolution: t,
      curve: n,
      interior: [...n],
      xOffsets: new Array(t).fill(0),
      smoothing: 0.34
    }
  };
}
function uje(e, t) {
  const r = Math.max(1, e.baseHz || 220),
    a = e.notes.filter((y) => y.durationBeats > 0),
    o = new Array(360).fill(0),
    i = new Array(360).fill(0);
  let s = 0;
  for (let y = 0; y < 360; y += 1) {
    const A = (y / Math.max(1, 359)) * Math.max(1e-4, t),
      M = a.filter((v) => A >= v.startBeat && A <= cje(v));
    if (M.length > 0) {
      let v = 0,
        w = 0,
        R = 0;
      for (const k of M) {
        const I = UB(e, k),
          E = 12 * Math.log2(I / r),
          F = Math.max(0.05, Math.min(1, k.velocity || 0.8));
        ((v += E * F), (w += F), (R += F));
      }
      ((s = w > 0 ? v / w : s), (i[y] = Math.min(1, R / Math.max(1, M.length))));
    } else i[y] = 0;
    o[y] = s;
  }
  const l = o.reduce((y, x) => Math.max(y, Math.abs(x)), 0),
    c = Math.max(1, l, 12),
    d = o.map((y) => OE(y / c)),
    p = i.reduce((y, x) => Math.max(y, x), 0),
    f = i.map((y) => {
      const x = p > 0 ? y / p : 0.5;
      return OE(x * 1.55 - 0.72);
    }),
    b = T_(f),
    g = T_(d);
  return {
    id: `carrier-integral-body-field-${Date.now()}`,
    geometryKind: "linear-strip",
    interpreterKind: "pitch-elastic",
    enabled: !0,
    bypassed: !1,
    referenceLevel: 0,
    range: { startRatio: 0, endRatio: 1 },
    edgeHandles: { ...g.edgeHandles },
    baseCurve: { kind: "smooth" },
    deformation: {
      ...g.deformation,
      curve: [...g.deformation.curve],
      interior: [...g.deformation.interior],
      xOffsets: [...g.deformation.xOffsets]
    },
    targetSlots: { "dynamic-fade": b, "pitch-elastic": g }
  };
}
