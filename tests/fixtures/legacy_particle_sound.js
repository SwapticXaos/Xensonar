// Frozen before TS-MOD-36 from src/audio/01_voice_and_rfl_ownership.js. Do not edit.
// Needs clampNumLo, gS, LF, __XenHoldInterval and __XenOctaves in scope.
const Lb = "dust_chime",
  r3 = "fm_bell",
  _he = new Set(gS.map((e) => e.value));
function BT(e) {
  if (!e) return { kind: "preset", presetId: Lb, selectionId: Lb };
  if (e.startsWith("resident-elastic-sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(24),
      fallbackPresetId: r3,
      selectionId: e,
      elasticPitchStable: !0
    };
  if (e.startsWith("resident-sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(16),
      fallbackPresetId: r3,
      selectionId: e,
      elasticPitchStable: !1
    };
  if (e.startsWith("sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(7),
      fallbackPresetId: Lb,
      selectionId: e,
      elasticPitchStable: !1
    };
  if (_he.has(e)) return { kind: "preset", presetId: e, selectionId: e };
  const t = LF(e);
  return t?.particlePresetId
    ? { kind: "preset", presetId: t.particlePresetId, selectionId: e }
    : { kind: "preset", presetId: Lb, selectionId: Lb };
}
function jH(e) {
  const t = BT(e);
  return t.kind === "preset" ? t.presetId : t.fallbackPresetId;
}
function GH(e, t) {
  return !e || !Number.isFinite(e) ? t : clampNumLo(e, 24, 6e3);
}
function zhe(e) {
  const t =
      (typeof e.octaveHeld === "number"
        ? e.octaveHeld
        : e.octaveHeld
          ? typeof __XenHoldInterval === "undefined"
            ? 2
            : __XenHoldInterval.factor()
          : 1) /* UI-HOLD-INTERVAL-01: Backspace / right-click hold interval */ *
      (typeof __XenOctaves === "undefined" ? 1 : __XenOctaves.factor(e.sourceLane ?? "wave")),
    n =
      e.openKeyboardPitch && Number.isFinite(e.baseFreq) && e.baseFreq > 0
        ? (e.baseFreq / 2) * t
        : GH((e.baseFreq / 2) * t, 220),
    r = e.isSector ? (e.openKeyboardPitch ? n * 1.5 : clampNumLo(n * 1.5, 24, 6e3)) : n;
  return { rootFreq: n, playbackFreq: r, octaveScalar: t };
}
function NT(e) {
  const t = GH(e.rootFreq, 220),
    n = e.minHz ?? 40,
    r = e.maxHz ?? 2400;
  return {
    rootFreq: t,
    playbackFreq: clampNumLo(
      t * e.ratio * (typeof __XenOctaves === "undefined" ? 1 : __XenOctaves.factor("particle")),
      n,
      r
    ),
    ratio: e.ratio
  };
}
function Ghe(e) {
  const t = BT(e);
  return t.kind === "sample"
    ? {
        kind: "sample",
        selectionId: t.selectionId,
        sampleId: t.sampleId,
        fallbackPresetId: t.fallbackPresetId,
        synthPresetId: t.fallbackPresetId,
        elasticPitchStable: !!t.elasticPitchStable
      }
    : { kind: "synth", selectionId: t.selectionId, synthPresetId: t.presetId };
}
