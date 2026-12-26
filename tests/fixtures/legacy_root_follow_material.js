// Frozen before TS-MOD-35 from src/audio/02_rfl_worklet.js and 01c_rfl_preview_and_parallel_runtime.js. Do not edit.
// Needs clampNum, finiteOr, UF, XP and __XenLiveTempo in scope.
const yye = 0.025;

function H2(e, t) {
  return Math.max(yye, Number.isFinite(e) ? e : t);
}

/**
 * Resolves the active material cycle duration and transport anchor when Impulse Raster
 * gating (`mute-pattern` vs. `fragment-compressed`) is enabled.
 */
function Sye(e) {
  const t = H2(e.baseDesiredLoopDur, 0.25);
  const n = Number.isFinite(e.transportAnchor) ? e.transportAnchor : 0;
  const r = e.impulseRasterWindow && !e.impulseRasterWindow.bypass ? e.impulseRasterWindow : null;

  if (!r) {
    return {
      impulseRasterWindow: null,
      desiredLoopDur: t,
      materialTransportAnchor: n,
      materialRenderHorizonEnd: Number.POSITIVE_INFINITY,
      impulseRasterSpeedFactor: 1,
      clockInterpretation: "normal-material-cycle",
    };
  }

  if (r.clockMode === "mute-pattern") {
    const o = H2(r.rootFollowWindowDurationSec, t);
    return {
      impulseRasterWindow: r,
      desiredLoopDur: o,
      materialTransportAnchor: Number.isFinite(r.rootFollowWindowStartSec) ? r.rootFollowWindowStartSec : n,
      materialRenderHorizonEnd: finiteOr(r.slotEndSec, n + o),
      impulseRasterSpeedFactor: t / Math.max(0.001, o),
      clockInterpretation: "whole-root-follow-window-muted-by-segments",
    };
  }

  const a = H2(Math.min(t, r.slotDurationSec), t);
  return {
    impulseRasterWindow: r,
    desiredLoopDur: a,
    materialTransportAnchor: Number.isFinite(r.slotStartSec) ? r.slotStartSec : n,
    materialRenderHorizonEnd: finiteOr(r.slotEndSec, n + a),
    impulseRasterSpeedFactor: t / Math.max(0.001, a),
    clockInterpretation: "fragment-compressed-into-active-segment",
  };
}
function rs(e) {
  const t = Math.max(0.001, Number.isFinite(e.stepSec) ? e.stepSec : 0.024),
    n = Number.isFinite(e.transportAnchor) ? e.transportAnchor : 0,
    r = Number.isFinite(e.earliestStart) ? e.earliestStart : n;
  if (r <= n) return n;
  const a = Math.ceil((r - n) / t - 1e-9);
  return n + Math.max(0, a) * t;
}
function QV(e) {
  const t = clampNum(Number.isFinite(e.rawHz) ? e.rawHz : 110, 27.5, 3520),
    n = Number.isFinite(e.previousHz ?? NaN) ? clampNum(Number(e.previousHz), 27.5, 3520) : null;
  if (n === null) return t;
  const r = Math.max(0.001, Number.isFinite(e.stepSec) ? e.stepSec : 0.024),
    a = Math.max(
      0.006,
      Number.isFinite(e.timeConstantSec ?? NaN) ? Number(e.timeConstantSec) : 0.032
    ),
    o = clampNum(1 - Math.exp(-r / a), 0.08, 0.82);
  return clampNum(n + (t - n) * o, 27.5, 3520);
}
const pbe = 1;
function w3(e, t) {
  if (!Number.isFinite(e) || !Number.isFinite(t) || t <= 0) return 0;
  const n = e % t;
  return n < 0 ? n + t : n;
}
function R3(e) {
  const t = Math.max(0.01, e.loopEndSec - e.loopStartSec),
    n = Math.max(0.001, e.desiredLoopDurationSec),
    r = Math.max(0, Math.min(e.windowDurationSec, n > 0 ? Math.max(e.windowDurationSec, 0) : 0));
  if (r <= 0.006 || t <= 0.008) return null;
  const a = clampNum(Number.isFinite(e.rawTargetHz) ? e.rawTargetHz : 110, 27.5, 3520),
    o = QV({ previousHz: e.previousSmoothedRootHz, rawHz: a, stepSec: e.stepSec }),
    i = Number.isFinite(e.entryRootHz ?? NaN)
      ? Math.max(1, Number(e.entryRootHz))
      : Number.isFinite(e.sessionAnchorHz ?? NaN)
        ? Math.max(1, Number(e.sessionAnchorHz))
        : Math.max(1, o),
    s = UF({ targetHz: o, anchorHz: i }),
    l = e.mode === "fragment" ? "fragment" : "base",
    c = [];
  if (e.mode === "flowing") {
    const d = w3(
        __XenLiveTempo.warpElapsed(e.windowStartSec, e.transportAnchorSec, e.liveTempoBpm),
        n
      ),
      p = clampNum(d / n, 0, 1),
      f = e.loopStartSec + t * p,
      b = Math.max(0.018, t * (r / n) + 0.012),
      g = Math.max(e.loopStartSec, Math.min(e.loopEndSec - 0.02, f)),
      y = Math.min(t, b),
      x = XP({
        buffer: e.buffer,
        sourceEndSec: e.loopEndSec,
        currentTime: e.currentTimeSec,
        noteStart: e.windowStartSec,
        noteEnd: e.windowStartSec + r,
        nominalDur: r,
        safeOffsetSec: g,
        sliceDurationSec: y,
        playbackRate: s.elasticRate,
        quality: l,
        tuning: e.tuning,
        minimumScheduleLeadSec: e.minimumScheduleLeadSec
      });
    c.push({
      noteStartSec: e.windowStartSec,
      noteEndSec: e.windowStartSec + r,
      sourceOffsetSec: g,
      sourceDurationSec: y,
      elastic: x
    });
  } else {
    let d = r,
      p = e.windowStartSec,
      f = w3(__XenLiveTempo.warpElapsed(e.windowStartSec, e.transportAnchorSec, e.liveTempoBpm), n),
      b = 0;
    for (; d > 0.006 && b < 32;) {
      b += 1;
      const g = clampNum(f, 0, n),
        y = Math.max(0.006, n - g),
        x = Math.min(d, y),
        A = clampNum(g / n, 0, 1),
        M = e.loopStartSec + t * A,
        v = Math.max(0.008, t - t * A),
        w = Math.max(0.008, Math.min(v, t * (x / n))),
        R = XP({
          buffer: e.buffer,
          sourceEndSec: e.loopEndSec,
          currentTime: e.currentTimeSec,
          noteStart: p,
          noteEnd: p + x,
          nominalDur: x,
          safeOffsetSec: M,
          sliceDurationSec: w,
          playbackRate: s.elasticRate,
          quality: l,
          tuning: e.tuning,
          minimumScheduleLeadSec: 0.006
        });
      (c.push({
        noteStartSec: p,
        noteEndSec: p + x,
        sourceOffsetSec: M,
        sourceDurationSec: w,
        elastic: R
      }),
        (d -= x),
        (p += x),
        (f = 0));
    }
    if (d > 0.006) return null;
  }
  return {
    version: pbe,
    mode: e.mode,
    quality: l,
    windowStartSec: e.windowStartSec,
    windowDurationSec: r,
    transportAnchorSec: e.transportAnchorSec,
    desiredLoopDurationSec: n,
    loopStartSec: e.loopStartSec,
    loopEndSec: e.loopEndSec,
    targetHz: o,
    rawTargetHz: a,
    anchorHz: i,
    playbackRate: s.elasticRate,
    nextSmoothedRootHz: o,
    nextSessionAnchorHz: i,
    stepSec: e.stepSec,
    minimumScheduleLeadSec: e.minimumScheduleLeadSec,
    crisis: e.crisis,
    impulse: e.impulse,
    routing: { masterRole: "rhythm", auxDomains: ["forge"] },
    slices: c
  };
}
