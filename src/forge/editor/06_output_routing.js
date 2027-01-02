/**
 * Spectral Forge — Master Output Routing, Export & Cross-Room Send Actions
 *
 * Part of js-010-main-bundle. Routes rendered Forge audio to WAV export, the
 * Material Library, Root-Follow Loop, or Multitrack/Wave Editor.
 */

// TS-MOD-48: Pure carrier output routing, menu model, preview planner, DSP primitives,
// energy-field seam descriptor, and pitch-body field synthesis live in
// src/ts/forge/carrierOutputRouting.ts (__XenTs_carrierOutputRouting).
const __carrierRouting = __XenTs_carrierOutputRouting;

function __forgeRenderedTransferIdentity(/** @type {string} */ machineId) {
  const isPassageImplant =
    typeof __ForgePassageImplant !== "undefined" && __ForgePassageImplant.is(machineId);
  const isForgeVoice = !isPassageImplant && machineId !== "fractalia-self-carrier" && __ForgeVoices.is(machineId);
  return __carrierRouting.resolveRenderedTransferIdentity(machineId, {
    isPassageImplant,
    isForgeVoice,
    forgeVoiceShortLabel: isForgeVoice ? mo(machineId).shortLabel : undefined,
    forgeVoiceEngine: isForgeVoice ? __ForgeVoices.engineOf(machineId) : undefined
  });
}

function __forgeRenderedTransferPlan({ targetId, machineId = "fractalia-self-carrier" }) {
  const destination = D_e(targetId);
  const baseContract = destination && FK({ machineId, destination });
  if (!baseContract) return null;
  return __carrierRouting.buildRenderedTransferPlan({
    machineId,
    targetId,
    destination,
    identity: __forgeRenderedTransferIdentity(machineId),
    baseContract
  });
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

function oze(req) {
  if (__forgeRenderedMachine(req.machineId)) return __forgeRenderedTransferPlan(req);
  const destination = D_e(req.targetId);
  if (!destination) return null;
  const contract = FK({ machineId: req.machineId, destination });
  if (!contract) return null;
  const machine = mo(req.machineId),
    policyKind = K_e(machine.id);
  return (A_[policyKind][destination] ?? A_[policyKind].default)({
    machine,
    policyKind,
    targetId: req.targetId,
    destination,
    contract
  });
}

function TK() {
  return __carrierRouting.buildCarrierMenuModel({
    machines: HBe(),
    presets: AR,
    describeBodySource: QBe,
    resolveTargetContracts: H_e
  });
}

const LK = 44100,
  BK = Math.PI * 2,
  NE = __carrierRouting.sampleNormalizedCurve,
  DK = __carrierRouting.measureAudioBufferLevels,
  Ize = __carrierRouting.buildCarrierArtifactSummary;

function pze(/** @type {number} */ frameCount, /** @type {number} */ sampleRate) {
  const frames = Math.max(1, Math.round(frameCount)),
    sr = Math.max(8e3, Math.round(sampleRate || LK)),
    Offline = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  if (Offline) return new Offline(1, 1, sr).createBuffer(1, frames, sr);
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) throw new Error("AudioBuffer cannot be created in this environment.");
  return new Ctx({ sampleRate: sr }).createBuffer(1, frames, sr);
}

function M_(note, /** @type {import('../../ts/runtime/localFieldCurves').LocalFieldInterpreterKind} */ kind, resolution = 96) {
  if (!note.localField) return null;
  const field = $p(Zr(note.localField), kind);
  if (!field.enabled || field.bypassed) return null;
  const count = Math.max(32, resolution),
    resolved = gc(field, count).resolved,
    startRatio = clampFinite(field.range.startRatio, 0, 1),
    endRatio = clampFinite(field.range.endRatio, 0, 1);
  return new Array(count).fill(0).map((_, idx, arr) => {
    const pos = arr.length <= 1 ? 0 : idx / Math.max(1, arr.length - 1);
    if (pos < startRatio || pos > endRatio) return kind === "dynamic-fade" ? 1 : 0;
    const norm = clampFinite((pos - startRatio) / Math.max(1e-4, endRatio - startRatio), 0, 1),
      val = NE(resolved, norm);
    return kind === "dynamic-fade" ? IF(val) : vS(val);
  });
}

async function gze(req) {
  const { config } = req,
    sr = Math.max(8e3, Math.round(req.sampleRate || LK)),
    durationSec = Math.max(0.25, Number(req.durationSec) || 1),
    buffer = pze(Math.ceil(durationSec * sr), sr),
    out = buffer.getChannelData(0),
    pattern = config.synthPattern;
  if (!pattern?.notes?.length) return buffer;
  const secPerBeat = 60 / Math.max(30, req.bpm || 108),
    timbre = config.synthPatch?.carrierIntegralTimbre ?? null,
    oscillators = __carrierRouting.resolveCarrierOscillators(timbre),
    drive = clampFinite(timbre?.drive ?? 0.12, 0, 1),
    polyGain = 0.62 / Math.sqrt(Math.max(1, Math.min(24, pattern.notes.length)));
  for (const note of pattern.notes) {
    if (!Number.isFinite(note.durationBeats) || note.durationBeats <= 0) continue;
    const startSec = Math.max(0, note.startBeat * secPerBeat),
      noteDur = Math.max(
        config.carrierGeometryVersion === 1 ? 1 / sr : 0.012,
        note.durationBeats * Math.max(0.05, note.gate || 1) * secPerBeat
      ),
      startIdx = Math.max(0, Math.floor(startSec * sr)),
      endIdx = Math.min(out.length, Math.ceil((startSec + noteDur) * sr));
    if (endIdx <= startIdx) continue;
    const baseHz = __carrierRouting.resolveCarrierNoteHz(config, note),
      fadeCurve = M_(note, "dynamic-fade", 96),
      pitchCurve = M_(note, "pitch-elastic", 96),
      fadeInSec = Math.max(0.003, Math.min(noteDur * 0.35, Math.max(0, note.fadeInBeats || 0.01) * secPerBeat || 0.008)),
      fadeOutSec = Math.max(0.004, Math.min(noteDur * 0.45, Math.max(0, note.fadeOutBeats || 0.04) * secPerBeat || 0.025)),
      phases = oscillators.map(() => 0),
      velocity = clampFinite(note.velocity || 0.72, 0, 1.2),
      maxHz = config.carrierGeometryVersion === 1 ? Math.min(20000, sr * 0.49) : 16e3;
    for (let i = startIdx; i < endIdx; i += 1) {
      const localSec = (i - startIdx) / sr,
        ratio = clampFinite(localSec / Math.max(1e-4, noteDur), 0, 1),
        pitchSemi = NE(pitchCurve, ratio),
        dynGain = fadeCurve ? NE(fadeCurve, ratio) : 1,
        hz = clampFinite(baseHz * Math.pow(2, pitchSemi / 12), 12, maxHz),
        env = Math.min(clampFinite(localSec / fadeInSec, 0, 1), clampFinite((noteDur - localSec) / fadeOutSec, 0, 1), 1);
      let sample = 0;
      for (let oi = 0; oi < oscillators.length; oi += 1) {
        const osc = oscillators[oi],
          oscHz = hz * clampFinite(osc.freqMul, 0.0625, 16) * Math.pow(2, clampFinite(osc.detune, -2400, 2400) / 1200);
        phases[oi] = (phases[oi] ?? 0) + (BK * oscHz) / sr;
        sample += __carrierRouting.sampleCarrierOscillator(osc.type, phases[oi]) * clampFinite(osc.gain, 0, 0.7);
      }
      out[i] += __carrierRouting.softClipDrive(sample, drive) * env * dynGain * velocity * polyGain;
    }
  }
  const { peak } = DK(buffer);
  if (peak > 0.98) {
    const scale = 0.92 / peak;
    for (let i = 0; i < out.length; i += 1) out[i] *= scale;
  }
  return buffer;
}

const NK = new Map(),
  __previewCacheKeyHelpers = { canonicalizeJson: Ti, hashText: jBe, normalizeScalar: IO };

function Aze(key) {
  return key ? (NK.get(key) ?? null) : null;
}
function xze(key, value) {
  !key || !value || NK.set(key, value);
}
function Mze(/** @type {string} */ machineId) {
  return __carrierRouting.resolveCarrierMachineLabel(machineId, (id) => mo(id).shortLabel);
}

function Pze(req) {
  const transferPlan = oze({ machineId: req.machineId, targetId: req.targetId }),
    machineLabel = Mze(req.machineId);
  if (!transferPlan) throw new Error(`${machineLabel} does not support ${req.targetLabel}.`);
  const sourceBars = __carrierRouting.resolveMaterialSourceBars(req.snapshot),
    durationSec = __carrierRouting.computeCarrierDurationSec(
      req.snapshot.materialExport.bars,
      req.previewBpm
    ),
    targetName = `${req.entry.name} · ${machineLabel}`,
    previewGain = __carrierRouting.computeCarrierPreviewGain(req.machineId, req.previewVolume),
    activeSynthLab =
      req.valueSource === "right-override"
        ? req.currentSynthLab
        : Rg(req.storedSynthLab, req.currentSynthLab),
    materialEntryStableId = __carrierRouting.formatMaterialStableId({
      stableIdPrefix: transferPlan.stableIdPrefix,
      targetId: req.targetId,
      timestampMs: req.timestampMs
    }),
    materialBodyPreviewCacheKey = __carrierRouting.buildMaterialPreviewCacheKey(
      {
        machineId: req.machineId,
        targetId: req.targetId,
        entryId: req.entry.id,
        snapshotName: req.entry.name,
        bars: sourceBars,
        bpm: req.previewBpm,
        previewVolume: req.previewVolume,
        previewPitchSemitones: req.previewPitchSemitones,
        valueSource: req.valueSource,
        synthLabFingerprint: activeSynthLab,
        selectionFingerprint: req.selectionOverride ?? null
      },
      __previewCacheKeyHelpers
    );
  return {
    transferPlan,
    machineLabel,
    targetName,
    sourceBars,
    durationSec,
    previewGain,
    activeSynthLab,
    materialEntryStableId,
    materialBodyPreviewCacheKey,
    registeredRenderBodyId: null,
    renderBodyCacheEnabled: true
  };
}

const HB = __carrierRouting.CARRIER_DESCRIPTOR_PROBE_VERSION,
  Gze = 8;
let OK = null;
const fx = [];

function k_(report) {
  for (OK = report, fx.push(report); fx.length > Gze; ) fx.shift();
  return (Wze(), report);
}
function Hze(req) {
  try {
    return k_(__carrierRouting.buildCarrierDescriptorShadowReport(req));
  } catch (err) {
    return k_({
      version: HB,
      reportKind: "xensonar-carrier-descriptor-shadow-report",
      generatedAtIso: new Date().toISOString(),
      source: req.source ?? "carrier-integral-transfer-execution-context",
      projectName: req.projectName,
      machineId: req.machineId,
      targetId: req.targetId,
      targetLabel: req.targetLabel,
      renderSource: req.renderSource,
      melodicHandoffKind: req.melodicHandoffKind,
      dimensions: {
        columnCount: Math.max(0, Math.round(Number.isFinite(req.spectralData.width) ? req.spectralData.width : 0)),
        rowCount: Math.max(0, Math.round(Number.isFinite(req.spectralData.height) ? req.spectralData.height : 0))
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
        err instanceof Error ? err.message : String(err)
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
function zK(/** @type {AudioBuffer} */ buffer, /** @type {number} */ startSec, /** @type {number} */ durationSec, /** @type {import('../../ts/runtime/props').DrawnGainProfile | null} */ profile) {
  if (!profile || profile.gains.length === 0 || durationSec <= 1e-4 || profile.rangeDurationSec <= 1e-4) return;
  const len = Math.max(1, buffer.length),
    sr = buffer.sampleRate || 44100,
    lastIdx = Math.max(0, profile.gains.length - 1);
  if (lastIdx <= 0) return;
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      const ratio = (startSec + i / sr - profile.rangeStartSec) / profile.rangeDurationSec;
      data[i] *= __carrierRouting.sampleClampedNormalizedCurve(profile.gains, ratio);
    }
  }
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */
function jK(/** @type {AudioBuffer} */ buffer, /** @type {number} */ startSec, /** @type {number} */ durationSec, /** @type {import('../../ts/runtime/props').DrawnWarpProfile | null} */ warp) {
  if (!warp || warp.timeOffsetsSec.length === 0 || durationSec <= 1e-4 || warp.rangeDurationSec <= 1e-4) return;
  const len = Math.max(1, buffer.length),
    sr = buffer.sampleRate || 44100,
    winLen = Math.max(256, Math.min(2048, Math.floor(sr * 0.03))),
    halfWin = Math.max(32, Math.floor(winLen * 0.5)),
    hop = Math.max(64, Math.floor(winLen * 0.25)),
    hann = new Float32Array(halfWin * 2);
  for (let i = 0; i < hann.length; i += 1)
    hann[i] = 0.5 - 0.5 * Math.cos((Math.PI * 2 * i) / Math.max(1, hann.length - 1));
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const src = buffer.getChannelData(ch).slice(),
      accum = new Float32Array(len),
      weights = new Float32Array(len);
    for (let center = 0; center < len; center += hop) {
      const ratio = (startSec + center / sr - warp.rangeStartSec) / warp.rangeDurationSec,
        timeOffset = __carrierRouting.sampleClampedNormalizedCurve(warp.timeOffsetsSec, ratio),
        pitchSemi = __carrierRouting.sampleClampedNormalizedCurve(warp.pitchSemitones, ratio),
        readCenter = center + timeOffset * sr,
        rate = Math.max(0.5, Math.min(2, Math.pow(2, pitchSemi / 12)));
      for (let off = -halfWin; off < halfWin; off += 1) {
        const dstIdx = center + off;
        if (dstIdx < 0 || dstIdx >= len) continue;
        const w = hann[off + halfWin] ?? 0;
        accum[dstIdx] += __carrierRouting.sampleBufferLinear(src, readCenter + off * rate) * w;
        weights[dstIdx] += w;
      }
    }
    let peak = 0;
    const dst = buffer.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      dst[i] = weights[i] > 1e-4 ? accum[i] / weights[i] : (src[i] ?? 0);
      peak = Math.max(peak, Math.abs(dst[i]));
    }
    if (peak > 0.98) {
      const scale = 0.98 / peak;
      for (let i = 0; i < len; i += 1) dst[i] *= scale;
    }
  }
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function VB(/** @type {AudioContext} */ ctx, /** @type {Xen.SourceAsset} */ asset, /** @type {number} */ startSec, /** @type {number} */ durationSec, /** @type {import('../../ts/runtime/props').DrawnGainProfile | null} */ gainProfile = null, /** @type {import('../../ts/runtime/props').DrawnWarpProfile | null} */ warpProfile = null) {
  const sr = asset.sampleRate,
    startIdx = Math.max(0, Math.floor(startSec * sr)),
    frameCount = Math.max(1, Math.floor(durationSec * sr)),
    endIdx = Math.min(asset.monoSamples.length, startIdx + frameCount),
    len = Math.max(1, endIdx - startIdx),
    channels = asset.channelCount >= 2 ? 2 : 1,
    /** @type {AudioBuffer} */ buf = ctx.createBuffer(channels, len, sr),
    copySlice = (/** @type {Float32Array} */ dst, /** @type {Float32Array} */ src) => {
      for (let i = 0; i < len; i += 1) dst[i] = src[startIdx + i] ?? 0;
    };
  return (
    copySlice(buf.getChannelData(0), /** @type {Float32Array} */ (/** @type {Float32Array} */ (asset.leftSamples).length > 0 ? asset.leftSamples : asset.monoSamples)),
    channels > 1 && copySlice(buf.getChannelData(1), /** @type {Float32Array} */ (/** @type {Float32Array} */ (asset.rightSamples).length > 0 ? asset.rightSamples : asset.leftSamples)),
    zK(buf, startSec, durationSec, gainProfile),
    jK(buf, startSec, durationSec, warpProfile),
    buf
  );
}
function lg(/** @type {Pick<AudioBuffer, 'numberOfChannels' | 'sampleRate' | 'length' | 'getChannelData'>} */ buffer) {
  const channels = Math.max(1, buffer.numberOfChannels || 1),
    sr = buffer.sampleRate || 44100,
    channelData = Array.from({ length: channels }, (_, i) => buffer.getChannelData(i));
  return globalThis.__XenWav.encodePcm16Blob(channelData, sr);
}
/** @param {Xen.Props<'rawSourceAsset' | 'spectralData' | 'waveformMix'>} e */
async function cS(e) {
  if (e.transferMode === "source-direct" && e.rawSourceAsset && bR(e.rawSourceAsset)) {
    const ctx = new AudioContext({ sampleRate: e.rawSourceAsset.sampleRate });
    try {
      const buf = VB(
        ctx,
        e.rawSourceAsset,
        e.selectionStartSec,
        e.selectionDurationSec,
        e.destructiveProfile ?? null,
        e.warpProfile ?? null
      );
      return __XenDataContractsV1.bindWavTransfer(
        {
          blob: lg(buf),
          sourceVersion: "source-direct-v1",
          renderMode: `source-direct:${e.sourceView}:${e.activeWorkspace}`
        },
        { producer: "spectral-forge" }
      );
    } finally {
      ctx.close().catch(() => {});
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
function WB(/** @type {Xen.LoopComposer} */ host, /** @type {number} */ targetHz, activeOnly = false) {
  const hz = Number.isFinite(targetHz) && targetHz > 0 ? targetHz : 55,
    nearest = host.pitchLines.reduce((/** @type {{ index: number; hz: number; label: string; delta: number } | null} */ best, line, idx) => {
      if (activeOnly && (line.muted || host.pitchSteps?.[idx]?.muted)) return best;
      const lineHz = Su(line),
        delta = Math.abs(lineHz - hz);
      return !best || delta < best.delta ? { index: idx, hz: lineHz, label: line.label, delta } : best;
    }, null);
  if (activeOnly && !nearest)
    throw new Error("Enable at least one pitch line before importing Scattered.");
  return {
    anchorIndex: nearest?.index ?? 0,
    roundedAnchorHz: nearest?.hz ?? hz,
    roundedAnchorLabel: nearest?.label ?? "lowest line"
  };
}
/* xen-lazy:canonical */

const ije = ag.carrierPink,
  sje = "#f472b6",
  {
    CARRIER_PROJECTION_MODES: VM,
    normalizeCarrierProjectionMode: qB,
    normalizeCarrierInstrumentPreset: QB,
    resolveCarrierConfigInstrumentPreset: lje,
    clampPitchLineIndex: HK,
    computeNoteHarmonicHz: UB,
    buildFieldSlotCurve: T_,
    synthesizeCarrierBodyField: uje
  } = __carrierRouting;
