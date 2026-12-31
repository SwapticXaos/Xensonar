function k2e(/** @type {Xen.SoundFrame} */ e) {
  if (__xenDroneIsPilot(e.params.dronePreset)) return __xenRefucktorSync(e);
  __xenRefucktorSync(e);
  const {
      ctx: t,
      state: n,
      params: r,
      t: a,
      osc: o,
      filter: i,
      gain: s,
      myceliumDroneModRef: l,
      myzelEnabled: c,
      myzelLayerModRef: d,
      myzelGateRef: p,
      room3BodyEnabled: f,
      room3TimbreStateRef: b,
      droneVolume: g
    } = e,
    y = Ix[r.dronePreset] ?? Ix.warm_pad,
    x = clampNum(r.droneTimbre, 0, 1),
    A = Math.pow(x, 1.15),
    M = Math.log2(y.overtoneRatio) * 1200,
    v = l.current,
    w = c ? d.current : null,
    R = c ? p.current : 0,
    k = f && c ? b.current : null,
    I = 55 + (1 - n.cursorY / ir) * 385,
    E = w ? clampNum(0.88 + (w.lowpassHz / 3200) * 0.28 + R * 0.12 + w.shimmer * 1.5, 0.78, 1.45) : 1,
    F = w ? 1 + R * 0.06 + w.shimmer * 0.55 : 1,
    L = w ? DF(I, w.baseHz, clampNum(0.08 + R * 0.12 + w.shimmer * 0.22, 0, 0.32), kx, Up) : I,
    B = k ? clampNum(0.92 + k.air * 0.16 + k.resonanceFocus * 0.14 - k.damping * 0.08, 0.82, 1.34) : 1,
    O =
      (y.cutoffBase + (n.cursorX / vr) * y.cutoffSpan) *
      (1 + v.filterBias) *
      E *
      B *
      Math.pow(2, (x - 0.5) * (y.timbreCutoffOctaves ?? 0));
  ((n.wobble *= 0.975), (n.wobblePhase += 0.15 + n.wobble * 0.25));
  const T = Math.sin(n.wobblePhase) * n.wobble,
    _ = clampNum((r.droneVibrato || 0) + v.vibratoBias, 0, 1),
    G = Math.pow(
      2,
      (Math.sin(a * (y.vibratoRateHz ?? 5) * Math.PI * 2) * (y.vibratoCents ?? 50) * _) / 1200
    ),
    j = (L + T * 4) * G,
    N = t.currentTime,
    W = g <= 5e-4;
  return (
    n.myceliumFormantFilter &&
      n.myceliumFormantGain &&
      (__xenParamTarget(n.myceliumFormantFilter.frequency, v.formantCenterHz, N, 0.18),
      __xenParamTarget(n.myceliumFormantFilter.Q, v.formantQ, N, 0.18),
      __xenParamTarget(n.myceliumFormantGain.gain, W ? 0 : v.formantWet, N, W ? 0.025 : 0.18)),
    y.colourMorph ? __xenDroneColour(t, o, x, n) : o.type !== y.oscA && (o.type = y.oscA),
    i.type !== y.filterType && (i.type = y.filterType),
    __xenParamTarget(o.frequency, j, N, 0.15),
    __xenParamTarget(i.frequency, O + T * 800, N, 0.15),
    __xenParamTarget(i.Q, y.qBase + x * y.qSpan + (k?.resonanceFocus ?? 0) * 0.9, N, 0.15),
    __xenParamTarget(
      s.gain,
      W ? 1e-4 : (y.gainA + x * y.gainASpan + T * 0.015) * F * (1 + (k?.bodyMix ?? 0) * 0.06),
      N,
      W ? 0.025 : 0.15
    ),
    n.oscB &&
      n.gainB &&
      (n.oscB.type !== y.oscB && (n.oscB.type = y.oscB),
      __xenParamTarget(n.oscB.frequency, j, N, 0.15),
      __xenParamTarget(
        n.oscB.detune,
        M + A * y.overtoneDriftCents + (k?.inharmonicity ?? 0) * 22,
        N,
        0.15
      ),
      __xenParamTarget(
        n.gainB.gain,
        W
          ? 1e-4
          : (y.gainBBase + A * y.gainBProfile) *
              (1 + R * 0.08 + (k?.partialGroups.formant ?? 0) * 0.04),
        N,
        W ? 0.025 : 0.15
      )),
    n.lfo &&
      n.lfoGain &&
      (__xenParamTarget(n.lfo.frequency, y.lfoBase + x * y.lfoSpan, N, 0.15),
      __xenParamTarget(n.lfoGain.gain, 2 + x * 10, N, 0.15)),
    oc.forEach((V) => {
      const U = n.jiOscs[V.label],
        H = n.jiGains[V.label];
      if (U && H) {
        __xenParamTarget(U.frequency, j * V.ratio, N, 0.15);
        const K = r.droneJIOvertones[V.label] || 0;
        __xenParamTarget(H.gain, W ? 0 : K * 0.015, N, W ? 0.025 : 0.15);
      }
      const q = n.manualJiOscs[V.label];
      q && __xenParamTarget(q.frequency, j * V.ratio, N, 0.15);
    }),
    I
  );
}
function P2e(e) {
  const { active: t, config: n, cursor: r, oscillatorBall: a } = e;
  if (!t) return [{ x: r.x, y: r.y, weight: 1 }];
  const o = [];
  return (
    n.nomadAttractors.cursor && o.push({ x: r.x, y: r.y, weight: 1 }),
    n.nomadAttractors.oscillatorBall && a && o.push({ x: a.x, y: a.y, weight: 1.2 }),
    o
  );
}
function nO(e) {
  return Tj(e.eventSoundSelectionId ?? e.fallbackResidentSound, {
    elasticPitch: !!e.elasticPitchEnabled
  });
}
function I2e(/** @type {Xen.Props<'audioCtx'>} */ e) {
  const t = LRe({
      active: e.active,
      config: e.config,
      nodes: e.nodes,
      oscillatorBall: e.oscillatorBall,
      sourceWidth: e.sourceWidth,
      sourceHeight: e.sourceHeight,
      targetWidth: e.targetWidth,
      targetHeight: e.targetHeight
    }),
    n = BRe({
      frame: t,
      active: e.active,
      config: e.config,
      ripples: e.ripples,
      sectorPulses: e.sectorPulses,
      nowMs: e.nowMs,
      targetFreq: e.targetFreq
    });
  if (n.length === 0)
    return {
      residentEventCount: 0,
      queuedEventCount: 0,
      directEventCount: 0,
      quantized: e.quantizeOn
    };
  if (e.quantizeOn) {
    const r = e.audioCtx;
    if (!r)
      return {
        residentEventCount: n.length,
        queuedEventCount: 0,
        directEventCount: 0,
        quantized: !0
      };
    const a = Ii(r),
      o = yS(e.gridTempoBpm, e.quantizeGrid, e.quantizeReferenceBars ?? 1),
      i = finiteOr(e.quantizeAnchorRef.current, a);
    return (
      (e.quantizeAnchorRef.current = i),
      n.forEach((s) => {
        const l = nO({
            eventSoundSelectionId: s.soundSelectionId,
            elasticPitchEnabled: s.elasticPitchEnabled,
            fallbackResidentSound: e.config.residentSound
          }),
          c = `resident:${s.targetId}:${s.sourceKind}`,
          d = hitDueTime({ nowSec: a, stepSec: o, anchorSec: i, sourceKey: c, targetKind: "resident" });
        queueHit(e.waveCollisionQueueRef.current, {
          dueTime: d.dueTime,
          macroDueTime: d.macroDueTime,
          sourceKey: c,
          freq: s.freq * l.collision.freqMul,
          amp: jP(e.config, s.amp, l.collision.ampMul),
          preset: l.collision.preset,
          x: s.x,
          y: s.y,
          waveGain: s.waveGain,
          targetKind: "resident"
        });
      }),
      {
        residentEventCount: n.length,
        queuedEventCount: n.length,
        directEventCount: 0,
        quantized: !0
      }
    );
  }
  return (
    n.forEach((r) => {
      const a = nO({
        eventSoundSelectionId: r.soundSelectionId,
        elasticPitchEnabled: r.elasticPitchEnabled,
        fallbackResidentSound: e.config.residentSound
      });
      e.playNexusAgentTone(
        r.freq * a.collision.freqMul,
        jP(e.config, r.amp, a.collision.ampMul),
        e.echoOn && e.delayNode ? e.delayNode : void 0,
        void 0,
        a.collision.preset,
        void 0,
        "resident"
      );
    }),
    { residentEventCount: n.length, queuedEventCount: 0, directEventCount: n.length, quantized: !1 }
  );
}
function D2e(/** @type {{ params: Xen.LiveParams; [own: string]: any }} */ e) {
  const { candidate: t, params: n, onParticleTone: r } = e,
    { agent: a, agentIndex: o, targetFreq: i, waveGain: s } = t;
  if (
    ((a.lastAudioIntentHit = t.frameNowMs),
    (a.lastAudioIntentAudioTimeSec = t.audioTimeSec),
    (a.lastAudioIntentGain = s),
    (a.lastAudioIntentX = t.x),
    (a.lastAudioIntentY = t.y),
    n.quantizeOn || n.particleMute)
  )
    return;
  const excitation = (n.agentVolumes[o] ?? 1) * Math.pow(s, 2.2),
    l = n.particleVolume * excitation,
    c = particlePitch(i, a.ratio);
  r({
    agentIndex: o,
    playbackFreq: c.playbackFreq,
    rootFreq: c.rootFreq,
    volume: l,
    excitation,
    position: { x: t.x, y: t.y }
  });
}
const _9 = {
  maxImpactRipples: 260,
  maxAgentSpeed: 2.5,
  hitCooldownMs: 400,
  shellThicknessPx: 8,
  impactRippleMaxRadius: 64,
  impactRippleMinLife: 0.02,
  impactRippleRadiusStep: 1.85,
  impactRippleLifeStep: 0.046,
  historyLimit: 25,
  edgeMarginPx: 50,
  edgePush: 0.1,
  randomDrift: 0.15,
  attractorRadiusPx: 250,
  attractorStrength: 0.04
};
/** Ring where a particle has struck something.
 * @param {{ state: Xen.LiveGraph; params: Xen.LiveParams; agentIndex: number; x: number; y: number }} e */
function rO(e) {
  const t = bj(e.params.particleSystem, e.agentIndex, e.state.agents.length);
  e.state.impactRipples.push({ x: e.x, y: e.y, radius: 2, life: 1, hue: t });
  const n = e.state.impactRipples.length - _9.maxImpactRipples;
  n > 0 && e.state.impactRipples.splice(0, n);
}
function N2e(/** @type {Xen.LiveStep} */ e) {
  const {
      state: t,
      params: n,
      frameNowMs: r,
      particleMotionScale: a,
      waveMotionScale: o,
      baseWaveSpeed: i,
      targetFreq: s,
      installationAttractors: l,
      fieldWidth: c,
      fieldHeight: d,
      audioNowSec: p,
      onParticleTone: f
    } = e,
    b = _9,
    g = i * o,
    y = [],
    w = a;
  if (t.impactRipples.length) {
    let irW = 0;
    for (let k = 0; k < t.impactRipples.length; k += 1) {
      const I = t.impactRipples[k];
      if (I.life > b.impactRippleMinLife && I.radius < b.impactRippleMaxRadius) {
        I.radius += b.impactRippleRadiusStep * a;
        I.life -= b.impactRippleLifeStep * a;
        t.impactRipples[irW++] = I;
      }
    }
    t.impactRipples.length = irW;
  }
  for (let k = 0; k < t.agents.length; k += 1) {
    const I = t.agents[k];
    ((I.vx += (Math.random() - 0.5) * b.randomDrift * w),
      (I.vy += (Math.random() - 0.5) * b.randomDrift * w));
    for (let O = 0; O < l.length; O += 1) {
      const T = l[O],
        _ = T.x - I.x,
        G = T.y - I.y,
        j = Math.max(1, Math.hypot(_, G));
      if (j < b.attractorRadiusPx) {
        const N = b.attractorStrength * T.weight * w;
        ((I.vx += (_ / j) * N), (I.vy += (G / j) * N));
      }
    }
    for (let O = 0; O < t.ripples.length; O += 1) {
      const T = t.ripples[O],
        _ = T.x - I.x,
        G = T.y - I.y,
        j = Math.hypot(_, G),
        N = T.prevRadius ?? Math.max(0, T.radius - g);
      if (!AM(j, N, T.radius, b.shellThicknessPx) || r - I.lastHit <= b.hitCooldownMs) continue;
      const W = xM(j, N, T.radius);
      ((I.lastHit = r),
        (I.lastHitAudioTimeSec = p()),
        rO({ state: t, params: n, agentIndex: k, x: I.x, y: I.y }));
      const V = T.maxRadius > 0 ? (N + (T.radius - N) * W) / T.maxRadius : 0,
        U = Ex(V, T.decay);
      ((I.lastHitGain = U),
        (I.lastHitX = I.x),
        (I.lastHitY = I.y),
        (I.vx -= (_ / Math.max(1, j)) * 3),
        (I.vy -= (G / Math.max(1, j)) * 3),
        (t.wobble = Math.min(1, t.wobble + 0.35)),
        y.push({
          agent: I,
          agentIndex: k,
          frameNowMs: r,
          audioTimeSec: I.lastHitAudioTimeSec ?? p(),
          waveGain: U,
          x: I.x,
          y: I.y,
          targetFreq: s,
          sourceKind: "ripple"
        }));
    }
    for (let O = 0; O < t.sectorPulses.length; O += 1) {
      const T = t.sectorPulses[O];
      if (T.hitAgents.includes(k)) continue;
      const _ = I.x - T.x,
        G = I.y - T.y,
        j = Math.hypot(_, G),
        N = T.prevRadius ?? Math.max(0, T.radius - g);
      if (!AM(j, N, T.radius, b.shellThicknessPx)) continue;
      const W = k9(T.direction),
        V = Math.PI / 4,
        U = Math.atan2(G, _),
        H = C9(U, W);
      if (Math.abs(H) > V) continue;
      const q = xM(j, N, T.radius);
      (T.hitAgents.push(k),
        (I.lastHit = r),
        (I.lastHitAudioTimeSec = p()),
        rO({ state: t, params: n, agentIndex: k, x: I.x, y: I.y }));
      const K = T.maxRadius > 0 ? (N + (T.radius - N) * q) / T.maxRadius : 0,
        Y = Ex(K, T.decay);
      ((I.lastHitGain = Y),
        (I.lastHitX = I.x),
        (I.lastHitY = I.y),
        (I.vx += (_ / Math.max(1, j)) * 3),
        (I.vy += (G / Math.max(1, j)) * 3),
        (t.wobble = Math.min(1, t.wobble + 0.35)),
        y.push({
          agent: I,
          agentIndex: k,
          frameNowMs: r,
          audioTimeSec: I.lastHitAudioTimeSec ?? p(),
          waveGain: Y,
          x: I.x,
          y: I.y,
          targetFreq: s,
          sourceKind: "sector"
        }));
    }
    const E = Math.hypot(I.vx, I.vy);
    E > b.maxAgentSpeed &&
      ((I.vx = (I.vx / E) * b.maxAgentSpeed), (I.vy = (I.vy / E) * b.maxAgentSpeed));
    ((I.previousX = I.x),
      (I.previousY = I.y),
      (I.x += I.vx * a),
      (I.y += I.vy * a),
      I.x < b.edgeMarginPx && (I.vx += b.edgePush * w),
      I.x > c - b.edgeMarginPx && (I.vx -= b.edgePush * w),
      I.y < b.edgeMarginPx && (I.vy += b.edgePush * w),
      I.y > d - b.edgeMarginPx && (I.vy -= b.edgePush * w));
    if (I.history.length >= b.historyLimit) {
      const pt = /** @type {{ x: number; y: number }} */ (I.history.shift());
      pt.x = I.x;
      pt.y = I.y;
      I.history.push(pt);
    } else I.history.push({ x: I.x, y: I.y });
  }
  const R = selectAudibleHits(y, n);
  for (const k of R) D2e({ candidate: k, params: n, onParticleTone: f });
}
const /** @type {{ sig: string; hues: any[] }} */ __xenAgentHueCache = { sig: "", hues: [] },
  __xenAgentLabelCache = new Map();
function __xenAgentLabelSprite(label, key, fillStyle) {
  let entry = __xenAgentLabelCache.get(key);
  if (entry) return entry;
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  if (__xenAgentLabelCache.size > 512) __xenAgentLabelCache.clear();
  const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
  const txt = String(label ?? "");
  const cv = document.createElement("canvas");
  const c = cv.getContext("2d");
  if (!c) return null;
  c.font = "10px monospace";
  const w = Math.max(8, Math.ceil(c.measureText(txt).width) + 4),
    h = 14;
  cv.width = Math.ceil(w * dpr);
  cv.height = Math.ceil(h * dpr);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.font = "10px monospace";
  c.textBaseline = "alphabetic";
  c.fillStyle = fillStyle;
  c.fillText(txt, 1, 11);
  entry = { cv, w, h, baseY: 11 };
  __xenAgentLabelCache.set(key, entry);
  return entry;
}
let __xenAgentPx = new Float32Array(32),
  __xenAgentPy = new Float32Array(32),
  __xenAgentEn = new Uint8Array(32),
  __xenGridYs = new Float64Array(96);
function O2e(/** @type {Xen.FieldFrame} */ e) {
  const { ctx: t, state: n, params: r, frameNowMs: a, t: o } = e;
  if (n.impactRipples.length) {
    t.lineWidth = 1.15;
    for (let i = 0; i < n.impactRipples.length; i += 1) {
      const s = n.impactRipples[i],
        la = Math.max(0, s.life);
      if (la <= 0.005) continue;
      (t.beginPath(),
        t.arc(s.x, s.y, s.radius, 0, Math.PI * 2),
        (t.strokeStyle =
          s.hue === null
            ? `rgba(255, 255, 255, ${(la * 0.9).toFixed(2)})`
            : `hsla(${s.hue}, 92%, 64%, ${(la * 0.86).toFixed(2)})`),
        t.stroke());
    }
  }
  if (n.agents.length) {
    const alpha = Math.max(0, Math.min(1, e.presentationAlpha ?? 1)),
      aLen = n.agents.length,
      hSig = r.particleSystem + "|" + aLen;
    if (__xenAgentHueCache.sig !== hSig) {
      const hs = new Array(aLen);
      for (let i = 0; i < aLen; i += 1) hs[i] = bj(r.particleSystem, i, aLen) ?? 220;
      __xenAgentHueCache.sig = hSig;
      __xenAgentHueCache.hues = hs;
    }
    const hues = __xenAgentHueCache.hues;
    let hasDisTrail = false,
      hasDisDot = false,
      usedSprite = false;
    if (__xenAgentPx.length < aLen) {
      __xenAgentPx = new Float32Array(aLen);
      __xenAgentPy = new Float32Array(aLen);
      __xenAgentEn = new Uint8Array(aLen);
    }
    const pxs = __xenAgentPx,
      pys = __xenAgentPy,
      enFlags = __xenAgentEn;
    for (let i = 0; i < aLen; i += 1) {
      const s = n.agents[i],
        px = (s.previousX ?? s.x) + (s.x - (s.previousX ?? s.x)) * alpha,
        py = (s.previousY ?? s.y) + (s.y - (s.previousY ?? s.y)) * alpha;
      pxs[i] = px;
      pys[i] = py;
      const enabled = r.agentEnabled?.[i] !== !1 ? 1 : 0;
      enFlags[i] = enabled;
      if (!enabled) {
        if (s.history.length > 1) hasDisTrail = true;
        hasDisDot = true;
      }
    }
    if (hasDisTrail) {
      t.beginPath();
      for (let i = 0; i < aLen; i += 1) {
        if (enFlags[i]) continue;
        const s = n.agents[i];
        if (s.history.length > 1) {
          t.moveTo(s.history[0].x, s.history[0].y);
          for (let d = 1; d < s.history.length; d += 1)
            t.lineTo(
              d === s.history.length - 1 ? pxs[i] : s.history[d].x,
              d === s.history.length - 1 ? pys[i] : s.history[d].y
            );
        }
      }
      t.strokeStyle = "rgba(90,92,102,0.065)";
      t.lineWidth = 1;
      t.stroke();
    }
    if (hasDisDot) {
      t.beginPath();
      for (let i = 0; i < aLen; i += 1) {
        if (enFlags[i]) continue;
        const px = pxs[i],
          py = pys[i];
        t.moveTo(px + 4, py);
        t.arc(px, py, 4, 0, Math.PI * 2);
      }
      t.fillStyle = "rgba(65,70,82,0.35)";
      t.fill();
    }
    t.lineWidth = 3;
    for (let i = 0; i < aLen; i += 1) {
      const s = n.agents[i],
        px = pxs[i],
        py = pys[i],
        l = hues[i],
        enabled = enFlags[i] === 1;
      if (enabled && s.history.length > 1) {
        (t.beginPath(), t.moveTo(s.history[0].x, s.history[0].y));
        for (let d = 1; d < s.history.length; d += 1)
          t.lineTo(
            d === s.history.length - 1 ? px : s.history[d].x,
            d === s.history.length - 1 ? py : s.history[d].y
          );
        ((t.strokeStyle = `hsla(${l}, 88%, 68%, ${(0.13 + Math.sin(o * 2 + s.phase) * 0.1).toFixed(2)})`),
          t.stroke());
      }
      const c = enabled ? Math.max(0, 1 - (a - s.lastHit) * 0.002) : 0;
      if (enabled) {
        const cL = (72 + c * 10) | 0,
          cA = (0.38 + c * 0.58).toFixed(2);
        ((t.fillStyle = `hsla(${l}, 90%, ${cL}%, ${cA})`),
          t.beginPath(),
          t.arc(px, py, 4 + c * 3, 0, Math.PI * 2),
          t.fill());
      }
      const hot = c > 0.2 ? 1 : 0,
        spKey = enabled ? `${s.label}|${l}|${hot}` : `${s.label}|dis`,
        sp = __xenAgentLabelSprite(
          s.label,
          spKey,
          enabled ? `hsl(${l}, 98%, ${hot ? 88 : 82}%)` : "rgb(113,117,129)"
        );
      if (sp) {
        usedSprite = true;
        t.globalAlpha = enabled ? 0.34 + c * 0.66 : 0.48;
        t.drawImage(sp.cv, Math.round(px + 7), Math.round(py + 4 - sp.baseY), sp.w, sp.h);
      } else {
        t.font = "10px monospace";
        t.fillStyle = enabled
          ? `hsla(${l}, 98%, ${82 + c * 8}%, ${0.34 + c * 0.66})`
          : "rgba(113,117,129,0.48)";
        t.fillText(s.label, px + 8, py + 4);
      }
    }
    if (usedSprite) t.globalAlpha = 1;
  }
}
function _2e(e) {
  N2e({
    state: e.state,
    params: e.params,
    frameNowMs: e.frameNowMs,
    particleMotionScale: e.particleMotionScale,
    waveMotionScale: e.waveMotionScale,
    baseWaveSpeed: e.baseWaveSpeed,
    targetFreq: e.targetFreq,
    installationAttractors: e.installationAttractors,
    fieldWidth: e.fieldWidth,
    fieldHeight: e.fieldHeight,
    audioNowSec: e.audioNowSec,
    onParticleTone: (t) => {
      e.playNexusAgentTone(
        t.playbackFreq,
        t.volume,
        e.echoOn && e.delayNode ? e.delayNode : void 0,
        void 0,
        void 0,
        t.position,
        "particle",
        t.rootFreq,
        { agentIndex: t.agentIndex, excitation: t.excitation }
      );
    }
  });
}
function z2e(e) {
  O2e({
    ctx: e.ctx,
    state: e.state,
    params: e.params,
    frameNowMs: e.frameNowMs,
    t: e.t,
    presentationAlpha: e.presentationAlpha
  });
}
const j2e = {
    nominalFrameMs: 1e3 / 60,
    presentationHalfLifeMs: 42,
    maxCatchupFramesPerFrame: 3.4,
    softLagPx: 18,
    hardLagPx: 54
  };
/** Radius a wave is drawn with: runs smoothly after the true one, at most 54 px behind.
 * @param {{ rawFrameMs: number; displayRadius: number | undefined; previousTruthRadius: number; truthRadius: number; maxRadius: number; baseWaveSpeed: number }} e */
function oO(e) {
  const t = j2e,
    n = clampNum(finiteOr(e.rawFrameMs, t.nominalFrameMs), 0, 96),
    r = clampNum(finiteOr(e.displayRadius, e.previousTruthRadius), 0, e.maxRadius + 16),
    a = clampNum(e.truthRadius, 0, e.maxRadius + 16);
  if (a <= r) return a;
  const o = 1 - Math.pow(0.5, n / t.presentationHalfLifeMs),
    i = r + (a - r) * clampNum(o, 0, 1),
    s = clampNum(n / t.nominalFrameMs, 1, t.maxCatchupFramesPerFrame),
    l = Math.max(e.baseWaveSpeed, e.baseWaveSpeed * s + t.softLagPx * 0.06);
  let c = Math.min(a, Math.min(i, r + l));
  return (a - c > t.hardLagPx && (c = a - t.hardLagPx), clampNum(c, 0, e.maxRadius + 16));
}
/** @param {number | null | undefined} e @param {number} t @returns {number | null} */
function iO(e, t) {
  if (!Number.isFinite(e ?? NaN)) return null;
  const n = /** @type {number} */ (e),
    r = t - n;
  return r < 5.5 ? null : n + r * 0.52;
}
function G2e(/** @type {{ ctx: CanvasRenderingContext2D; state: Xen.LiveGraph; clockState: any; frameNowMs: number }} */ e) {
  const { ctx: t, state: n, clockState: r, frameNowMs: a } = e,
    o = advanceFieldClock(r, a);
  return {
    fieldStepFrame: o,
    advanceFieldWaveStep: (c) => {
      if (n.ripples.length) {
        let w = 0;
        for (let j = 0; j < n.ripples.length; j++) {
          const d = n.ripples[j];
          if (d.life > 0 && d.radius <= d.maxRadius + 16) {
            const p = d.radius;
            d.prevRadius = p;
            d.radius = Math.min(d.maxRadius + 16, p + ny * c);
            d.life = Math.max(0, 1 - d.radius / Math.max(1, d.maxRadius));
            n.ripples[w++] = d;
          }
        }
        n.ripples.length = w;
      }
      if (n.sectorPulses.length) {
        let w = 0;
        for (let j = 0; j < n.sectorPulses.length; j++) {
          const d = n.sectorPulses[j];
          if (d.life > 0.01 && d.radius <= d.maxRadius + 16) {
            const p = d.radius;
            d.prevRadius = p;
            d.radius = Math.min(d.maxRadius + 16, p + ny * c);
            d.life = Math.max(0, 1 - d.radius / Math.max(1, d.maxRadius));
            n.sectorPulses[w++] = d;
          }
        }
        n.sectorPulses.length = w;
      }
    },
    renderFieldWaves: () => {
      for (let ri = 0; ri < n.ripples.length; ri++) {
        const c = n.ripples[ri],
          d = c.displayRadius ?? c.prevRadius ?? c.radius;
        ((c.displayPrevRadius = d),
          (c.displayRadius = oO({
            displayRadius: c.displayRadius,
            previousTruthRadius: c.prevRadius ?? c.radius,
            truthRadius: c.radius,
            rawFrameMs: o.rawFrameMs,
            maxRadius: c.maxRadius,
            baseWaveSpeed: ny
          })));
        const p = c.displayRadius ?? c.radius,
          f = Math.max(0, 1 - p / Math.max(1, c.maxRadius)),
          b = c.maxRadius > 0 ? p / c.maxRadius : 0,
          g = Ex(b, c.decay),
          y = iO(c.displayPrevRadius, p);
        (y !== null &&
          (t.beginPath(),
          t.arc(c.x, c.y, y, 0, Math.PI * 2),
          (t.strokeStyle = `rgba(200, 150, 255, ${Math.max(0, f * g * 0.32)})`),
          (t.lineWidth = 1 + g * 1.2),
          t.stroke()),
          t.beginPath(),
          t.arc(c.x, c.y, p, 0, Math.PI * 2),
          (t.strokeStyle = `rgba(200, 150, 255, ${Math.max(0, f * g)})`),
          (t.lineWidth = 1.5 + g * 1.8),
          t.stroke());
      }
      for (let si = 0; si < n.sectorPulses.length; si++) {
        const c = n.sectorPulses[si],
          d = c.displayRadius ?? c.prevRadius ?? c.radius;
        ((c.displayPrevRadius = d),
          (c.displayRadius = oO({
            displayRadius: c.displayRadius,
            previousTruthRadius: c.prevRadius ?? c.radius,
            truthRadius: c.radius,
            rawFrameMs: o.rawFrameMs,
            maxRadius: c.maxRadius,
            baseWaveSpeed: ny
          })));
        const p =
            c.direction === "right"
              ? 0
              : c.direction === "up"
                ? -Math.PI / 2
                : c.direction === "left"
                  ? Math.PI
                  : Math.PI / 2,
          f = Math.PI / 4,
          b = p - f,
          g = p + f,
          y = c.displayRadius ?? c.radius,
          x = Math.max(0, 1 - y / Math.max(1, c.maxRadius)),
          A = c.maxRadius > 0 ? y / c.maxRadius : 0,
          M = Ex(A, c.decay),
          v = iO(c.displayPrevRadius, y);
        (v !== null &&
            ((t.strokeStyle = `rgba(196, 181, 253, ${Math.max(0, x * M * 0.32)})`),
            (t.lineWidth = 1 + M * 1.2),
            t.beginPath(),
            t.arc(c.x, c.y, v, b, g),
            t.stroke()),
          (t.strokeStyle = `rgba(196, 181, 253, ${Math.max(0, x * M)})`),
          (t.lineWidth = 1.5 + M * 1.8),
          t.beginPath(),
          t.arc(c.x, c.y, y, b, g),
          t.stroke());
      }
    }
  };
}
function H2e(/** @type {Xen.FieldFrame} */ e) {
  const {
      ctx: t,
      state: n,
      params: r,
      frameNowMs: a,
      t: o,
      targetFreq: i,
      fieldClockState: s,
      installationSharedFieldActive: l,
      topologyRefs: c,
      installationFieldConfigRef: d,
      audioCtx: f,
      audioCtxRef: b,
      playNexusAgentTone: g,
      gridTempoBpm: y,
      quantizeGrid: x,
      particleQuantizeReferenceBars: A,
      quantizeAnchorRef: M,
      waveCollisionQueueRef: v
    } = e,
    {
      fieldStepFrame: w,
      advanceFieldWaveStep: k,
      renderFieldWaves: I
    } = G2e({ ctx: t, state: n, clockState: s, frameNowMs: a }),
    E = l ? { x: (c.current.cursor.x / mu) * vr, y: (c.current.cursor.y / tc) * ir } : null,
    F = P2e({
      active: l && d.current.residentsEnabled,
      config: d.current,
      cursor: { x: n.cursorX, y: n.cursorY },
      oscillatorBall: E
    });
  __XenNodalSurfaces.warmWaveField(b.current ?? f);
  if (n.ripples.length || n.sectorPulses.length)
    __XenNodalSurfaces.warmParticleField(n.agents, i, b.current ?? f, e, ny, k9);
  for (const stepTimeMs of w.stepTimesMs)
    (k(FIELD_STEP_MOTION),
      _2e({
        ctx: t,
        state: n,
        params: {
          particleSystem: r.particleSystem,
          particleVolume: r.particleVolume,
          agentVolumes: r.agentVolumes,
          agentEnabled: r.agentEnabled,
          quantizeOn: r.quantizeOn,
          particleMute: r.particleMute,
          echoOn: r.echoOn
        },
        frameNowMs: stepTimeMs,
        t: o,
        particleMotionScale: FIELD_STEP_MOTION,
        waveMotionScale: FIELD_STEP_MOTION,
        baseWaveSpeed: ny,
        targetFreq: i,
        installationAttractors: F,
        fieldWidth: vr,
        fieldHeight: ir,
        audioNowSec: () => Ii(b.current ?? f),
        playNexusAgentTone: g,
        echoOn: r.echoOn,
        delayNode: n.delayNode,
        noUiChangedByBoundary: !0,
        noParticlePolicyRewrite: !0,
        noResidentTrafficPolicyOwnedHere: !0,
        noWellenstarterOrRootFollowPolicyOwnedHere: !0,
        noStableLanePolicyOwnedHere: !0
      }));
  if (w.reset)
    for (const agent of n.agents) {
      agent.previousX = agent.x;
      agent.previousY = agent.y;
    }
  (I(),
    z2e({
      ctx: t,
      state: n,
      params: {
        particleSystem: r.particleSystem,
        particleVolume: r.particleVolume,
        agentVolumes: r.agentVolumes,
        agentEnabled: r.agentEnabled,
        quantizeOn: r.quantizeOn,
        particleMute: r.particleMute,
        echoOn: r.echoOn
      },
      frameNowMs: a,
      t: o,
      particleMotionScale: FIELD_STEP_MOTION,
      waveMotionScale: FIELD_STEP_MOTION,
      presentationAlpha: w.renderAlpha,
      echoOn: r.echoOn,
      delayNode: n.delayNode
    }),
    I2e({
      active: l && d.current.residentsEnabled,
      config: d.current,
      nodes: c.current.nodes,
      oscillatorBall: E,
      sourceWidth: mu,
      sourceHeight: tc,
      targetWidth: vr,
      targetHeight: ir,
      ripples: n.ripples,
      sectorPulses: n.sectorPulses,
      nowMs: a,
      targetFreq: i,
      quantizeOn: r.quantizeOn,
      audioCtx: b.current ?? f,
      gridTempoBpm: y,
      quantizeGrid: x,
      particleQuantizeReferenceBars: A,
      quantizeAnchorRef: M,
      waveCollisionQueueRef: v,
      echoOn: r.echoOn,
      delayNode: n.delayNode,
      playNexusAgentTone: g,
      noUiChangedByBoundary: !0,
      noFrameOrderMoved: !0,
      noQuantizeAnchorRewrite: !0,
      noQueuePolicyRewrite: !0,
      noDirectVsQueuedBranchCollapse: !0,
      noResidentSoundNormalization: !0,
      noWellenstarterOrRootFollowPolicyOwnedHere: !0,
      noStableLanePolicyOwnedHere: !0
    }));
} /* ROOM5-02: the Main Room grid layer (cursor glow, dashed line to the ball, ball, grid lines with the green snapped line, left degree triangles
   with labels) moved verbatim out of V2e so that the Live Room and Room V draw it with ONE implementation. Geometry is passed in:
   width of a line, y of a frequency, frequency of a y. Returns false when the grid is switched off (V2e then skips the rest, as before). */
/* ROOM5-06: the triangle under the cursor is always visible (also when muted): a short guide line, a larger triangle with a bright outline.
   Filled = sounding (a click mutes it), hollow = muted (a click unmutes it). Shared by the Live Room and Room V. */
function __xenDrawGridHandleHover(
  /** @type {CanvasRenderingContext2D} */ t,
  /** @type {number} */ y,
  /** @type {boolean} */ muted,
  /** @type {{ dragging?: boolean, width?: number } | undefined} */ opts
) {
  t.save();
  if (opts?.dragging && typeof opts.width === "number" && opts.width > 64) {
    const grad = t.createLinearGradient(0, 0, opts.width, 0);
    if (muted) {
      grad.addColorStop(0, "rgba(255, 170, 170, 0.45)");
      grad.addColorStop(0.55, "rgba(255, 170, 170, 0.22)");
      grad.addColorStop(1, "rgba(255, 170, 170, 0.08)");
    } else {
      grad.addColorStop(0, "rgba(170, 228, 255, 0.52)");
      grad.addColorStop(0.55, "rgba(170, 228, 255, 0.26)");
      grad.addColorStop(1, "rgba(170, 228, 255, 0.1)");
    }
    t.lineWidth = 2.2;
    t.strokeStyle = grad;
    t.beginPath();
    t.moveTo(0, y);
    t.lineTo(opts.width, y);
    t.stroke();
  }
  t.lineWidth = 1.5;
  t.strokeStyle = muted ? "rgba(255, 170, 170, 0.5)" : "rgba(190, 230, 255, 0.5)";
  t.beginPath();
  t.moveTo(0, y);
  t.lineTo(64, y);
  t.stroke();
  t.beginPath();
  t.moveTo(21, y);
  t.lineTo(0, y - 8);
  t.lineTo(0, y + 8);
  t.closePath();
  if (muted) {
    t.fillStyle = "rgba(255, 110, 110, 0.12)";
  } else {
    t.fillStyle = "rgba(170, 225, 255, 0.95)";
  }
  t.fill();
  t.lineWidth = 1.6;
  t.strokeStyle = muted ? "rgba(255, 180, 180, 0.95)" : "rgba(255, 255, 255, 0.9)";
  t.stroke();
  t.restore();
}
/* Notes that sound right now, drawn over the grid in pink/violet: the green line stays "the last one moved", these are all the others that are active
   (Hold, chords, several keys). ONE painter for the Live Room (keys held down) and Room V (its active notes); geo = {len, yOf(hz)}, notesHz = iterable of Hz. */
const __xenGridGradCache = new WeakMap(),
  __xenGridWinCache = { sig: "", j: [] },
  __xenGridStaticCache = new WeakMap(),
  __xenBassStaticCache = new WeakMap();
let __xenCursorGlowCv = null;
function __xenCursorGlowSprite() {
  if (__xenCursorGlowCv) return __xenCursorGlowCv;
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const cv = document.createElement("canvas");
  cv.width = 240;
  cv.height = 240;
  const c = cv.getContext("2d");
  if (!c) return null;
  const g = c.createRadialGradient(120, 120, 0, 120, 120, 120);
  g.addColorStop(0, "rgba(220, 180, 255, 0.15)");
  g.addColorStop(1, "rgba(220, 180, 255, 0)");
  c.fillStyle = g;
  c.beginPath();
  c.arc(120, 120, 120, 0, Math.PI * 2);
  c.fill();
  __xenCursorGlowCv = cv;
  return cv;
}
/** Gradients of the grid per canvas; each with the key it was made for.
 * @param {CanvasRenderingContext2D} ctx
 * @returns {{ mainKey: string; mainGrad: CanvasGradient | null; bassKey: number; bassLine: CanvasGradient | null; bassMutedLine: CanvasGradient | null;
 *   bassPlayedLine: CanvasGradient | null; snapKey: string; snapGrad: CanvasGradient | null; activeKey: number; activeGrad: CanvasGradient | null }} */
function __xenGridGrads(ctx) {
  let c = __xenGridGradCache.get(ctx);
  if (!c) {
    c = {
      mainKey: "",
      mainGrad: null,
      bassKey: 0,
      bassLine: null,
      bassMutedLine: null,
      bassPlayedLine: null,
      snapKey: "",
      snapGrad: null,
      activeKey: 0,
      activeGrad: null
    };
    __xenGridGradCache.set(ctx, c);
  }
  return c;
}
/** @param {CanvasRenderingContext2D} ctx @param {number} vr width @param {number} B place of the light, 0…1 @param {number} Y strength 0…1 @returns {CanvasGradient} */
function __xenSnapLineGrad(ctx, vr, B, Y) {
  const gc = __xenGridGrads(ctx),
    bQ = Math.round(B * 64),
    yQ = Math.round(Y * 24),
    sKey = vr + "|" + bQ + "|" + yQ;
  if (gc.snapKey === sKey && gc.snapGrad) return gc.snapGrad;
  const bV = bQ / 64,
    yV = yQ / 24,
    J = `rgba(165, 255, 190, ${(0.3 + 0.44 * yV).toFixed(3)})`,
    Z = `rgba(145, 235, 165, ${(0.22 + 0.2 * yV).toFixed(3)})`,
    te = ctx.createLinearGradient(0, 0, vr, 0),
    X = clampNum(bV - 0.16, 0, 1),
    Q = clampNum(bV + 0.16, 0, 1);
  te.addColorStop(0, Z);
  te.addColorStop(X, Z);
  te.addColorStop(bV, J);
  te.addColorStop(Q, Z);
  te.addColorStop(1, Z);
  gc.snapKey = sKey;
  gc.snapGrad = te;
  return te;
}
/** @param {CanvasRenderingContext2D} g @param {{ len: number; yOf: (hz: number) => number }} geo @param {Iterable<number>} notesHz @param {number} markY */
function __xenPaintActiveNotes(g, geo, notesHz, markY) {
  const len = geo.len;
  let on = false;
  for (const hz of notesHz) {
    const y = geo.yOf(hz);
    if (!Number.isFinite(y)) continue;
    if (!on) {
      g.save();
      g.lineWidth = 2;
      on = true;
      const gc = __xenGridGrads(g);
      if (gc.activeKey !== len || !gc.activeGrad) {
        const gr = g.createLinearGradient(0, 0, len, 0);
        gr.addColorStop(0, "rgba(255,115,220,.9)");
        gr.addColorStop(0.5, "rgba(200,120,255,.5)");
        gr.addColorStop(1, "rgba(255,115,220,.9)");
        gc.activeKey = len;
        gc.activeGrad = gr;
      }
      g.strokeStyle = gc.activeGrad;
      g.fillStyle = "rgba(255,130,225,.95)";
    }
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(len, y);
    g.stroke();
    if (Math.abs(y - markY) > 2) {
      g.beginPath();
      g.moveTo(15, y);
      g.lineTo(0, y - 5.5);
      g.lineTo(0, y + 5.5);
      g.closePath();
      g.fill();
    }
  }
  if (on) g.restore();
}
/** Grid, ball and cursor. Also decides which line is the active one (the three refs).
 * @param {Xen.FieldFrame} e @param {number} width @param {(freq: number) => number} yOfFreq @param {(y: number) => number} freqOfY */
function __xenDrawMainGridLayer(e, width, yOfFreq, freqOfY) {
  const vr = width,
    Zs = yOfFreq,
    Qa = freqOfY;
  const {
      ctx: t,
      state: n,
      params: r,
      t: a,
      focusCursorRef: o,
      getVisibleGridLines: i,
      activeGridLineFreqRef: s,
      activeGridLineSinceRef: l,
      previousGridLineFreqRef: c,
      previousGridLineAtRef: d,
      keyboardWindowOffsetRef: p
    } = e,
    f = o.current,
    b = f.x - n.cursorX,
    g = f.y - n.cursorY,
    y = Math.hypot(b, g),
    glow = __xenCursorGlowSprite(),
    gpuBall =
      t.canvas && typeof t.canvas.__xenSyncGpuBall === "function"
        ? t.canvas.__xenSyncGpuBall
        : null;
  if (glow) {
    t.drawImage(glow, n.cursorX - 120, n.cursorY - 120);
  } else {
    const /** @type {CanvasGradient} */ x = t.createRadialGradient(n.cursorX, n.cursorY, 0, n.cursorX, n.cursorY, 120);
    (x.addColorStop(0, "rgba(220, 180, 255, 0.15)"),
      x.addColorStop(1, "rgba(220, 180, 255, 0)"),
      (t.fillStyle = x),
      t.beginPath(),
      t.arc(n.cursorX, n.cursorY, 120, 0, Math.PI * 2),
      t.fill());
  }
  const isGridHandleDragging = __XenGridHandles.drag.step !== null;
  if (
    (!isGridHandleDragging &&
      y > 2.5 &&
      (t.save(),
      (t.strokeStyle = `rgba(150, 210, 255, ${clampNum(0.14 + y / 180, 0.16, 0.34)})`),
      (t.lineWidth = 1),
      t.setLineDash([4, 4]),
      t.beginPath(),
      t.moveTo(f.x, f.y),
      t.lineTo(n.cursorX, n.cursorY),
      t.stroke(),
      t.restore()),
    gpuBall
      ? gpuBall(n.cursorX, n.cursorY, vr, ir, 1 + Math.sin(a * 5) * 0.18)
      : ((t.fillStyle = "rgba(6, 8, 12, 0.98)"),
        (t.strokeStyle = "rgba(214, 226, 242, 0.58)"),
        (t.lineWidth = 1.1),
        t.beginPath(),
        t.arc(n.cursorX, n.cursorY, 4.5 + Math.sin(a * 5) * 1.0, 0, Math.PI * 2),
        t.fill(),
        t.stroke()),
    !r.gridOn)
  ) {
    s.current = null;
    l.current = 0;
    c.current = null;
    d.current = 0;
    return false;
  }
  const /** @type {import('../ts/nodal/installation').GridRow[]} */ A = i(),
    M = performance.now(),
    handleHover = isGridHandleDragging
      ? __XenGridHandles.activeRow(A)
      : __XenGridHandles.hit(A, Zs, f.x, f.y);
  if (r.lockCursorToGrid && !isGridHandleDragging) {
    const W = Qa(n.cursorY),
      V = Zs(W);
    let U = null,
      H = Number.POSITIVE_INFINITY;
    for (const q of A) {
      if (r.cursorSnapAll !== !0 && (q.manualMuted || q.modeMuted)) continue;
      /* PSY-SNAP-02: same rule as the snap itself */ const K = Zs(q.freq),
        Y = Math.abs(K - V);
      Y < H && ((H = Y), (U = q.freq));
    }
    if (U !== null) {
      const q = s.current;
      (q === null || Math.abs(q - U) > 0.001) &&
        (q !== null && ((c.current = q), (d.current = M)), (s.current = U), (l.current = M));
    }
  } else if (!r.lockCursorToGrid)
    (s.current !== null && ((c.current = s.current), (d.current = M)),
      (s.current = null),
      (l.current = 0));
  const v = s.current,
    w = l.current,
    R = c.current,
    k = d.current,
    I = v !== null ? Zs(v) : null,
    E = w > 0 ? clampNum((M - w) / 1e3, 0, 1) : 0,
    F = R !== null ? Zs(R) : null,
    L = k > 0 ? clampNum(1 - (M - k) / 135, 0, 1) : 0,
    B = clampNum(n.cursorX / vr, 0, 1),
    O = 0.92 + 0.08 * (0.5 + 0.5 * Math.sin(M * 0.007)),
    wOff = Math.round(p.current),
    winSig =
      r.gridBase +
      "|" +
      r.gridTuning +
      "|" +
      wOff +
      "|" +
      (r.resonanceHotkeyMode || "") +
      "|" +
      (r.manualGridMutedSteps ? r.manualGridMutedSteps.join(",") : "") +
      "|" +
      (r.manualGridStepOffsets ? r.manualGridStepOffsets.join(",") : "");
  if (__xenGridWinCache.sig !== winSig) {
    const T = uw(r.gridBase, r.gridTuning, r.manualGridMutedSteps, r.manualGridStepOffsets),
      _ = Math.max(0, Math.min(wOff, Math.max(0, T.length - 1))),
      G = Math.max(
        _,
        Math.min(T.length - 1, _ + __xenMainKeyboardWindowSize(r.resonanceHotkeyMode) - 1)
      );
    __xenGridWinCache.sig = winSig;
    __xenGridWinCache.j = T.slice(_, G + 1);
  }
  const j = __xenGridWinCache.j,
    N = (W) => {
      for (let idx = 0; idx < j.length; idx += 1) if (Math.abs(j[idx] - W) < 0.12) return true;
      return false;
    };
  let maxY = ir,
    rH1 = 2166136261,
    rH2 = 5381;
  if (__xenGridYs.length < A.length) __xenGridYs = new Float64Array(A.length);
  const ys = __xenGridYs;
  for (let idx = 0; idx < A.length; idx += 1) {
    const W = A[idx],
      V = Zs(W.freq);
    ys[idx] = V;
    if (V + 20 > maxY) maxY = V + 20;
    const qy = Math.round(V * 4),
      mBits =
        (W.manualMuted ? 1 : 0) |
        (W.modeMuted ? 2 : 0) |
        ((W.stepIndex !== void 0 ? W.stepIndex + 1 : 0) << 2),
      lbl = W.label || "",
      ll = lbl.length;
    rH1 = Math.imul(rH1 ^ (qy + ((mBits << 16) | ll)), 16777619);
    rH2 = ((rH2 << 5) + rH2 + qy + (ll ? lbl.charCodeAt(0) + lbl.charCodeAt(ll - 1) * 31 : 0)) | 0;
  }
  const logicalH = Math.max(ir, Math.ceil(maxY));
  const canOffscreen =
    typeof document !== "undefined" && typeof document.createElement === "function";
  if (canOffscreen) {
    let sc = __xenGridStaticCache.get(t);
    const direct1to1 =
      e.edgeLines === undefined &&
      logicalH === ir &&
      t.canvas &&
      t.canvas.width > 0 &&
      t.canvas.height > 0;
    const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    const pw = direct1to1 ? t.canvas.width : Math.max(1, Math.ceil(vr * dpr));
    const ph = direct1to1 ? t.canvas.height : Math.max(1, Math.ceil(logicalH * dpr));
    const sx = pw / vr,
      sy = ph / logicalH;
    const edgeFlag = e.edgeLines ? 1 : 0;
    if (!sc) {
      const cv = document.createElement("canvas");
      sc = {
        cv,
        ctx: cv.getContext("2d"),
        pw: 0,
        ph: 0,
        vr: 0,
        logicalH: 0,
        edgeFlag: -1,
        winSig: "",
        len: -1,
        h1: 0,
        h2: 0
      };
      __xenGridStaticCache.set(t, sc);
    }
    if (
      (sc.pw !== pw ||
        sc.ph !== ph ||
        sc.vr !== vr ||
        sc.logicalH !== logicalH ||
        sc.edgeFlag !== edgeFlag ||
        sc.winSig !== winSig ||
        sc.len !== A.length ||
        sc.h1 !== rH1 ||
        sc.h2 !== rH2) &&
      sc.ctx
    ) {
      if (sc.cv.width !== pw || sc.cv.height !== ph) {
        sc.cv.width = pw;
        sc.cv.height = ph;
      }
      const /** @type {CanvasRenderingContext2D} */ sctx = sc.ctx;
      sctx.save();
      sctx.setTransform(sx, 0, 0, sy, 0, 0);
      sctx.clearRect(0, 0, vr, logicalH);
      sctx.lineWidth = 3;
      sctx.font = "10px monospace";
      sctx.textAlign = "left";
      const /** @type {CanvasGradient} */ ng = sctx.createLinearGradient(0, 0, vr, 0);
      if (e.edgeLines) {
        (ng.addColorStop(0, "rgba(255,255,255,.14)"),
          ng.addColorStop(0.2, "rgba(255,255,255,.14)"),
          ng.addColorStop(0.32, "rgba(255,255,255,0)"),
          ng.addColorStop(0.68, "rgba(255,255,255,0)"),
          ng.addColorStop(0.8, "rgba(255,255,255,.09)"),
          ng.addColorStop(1, "rgba(255,255,255,.11)"));
      } else {
        (ng.addColorStop(0, "rgba(255,255,255,.12)"),
          ng.addColorStop(0.72, "rgba(255,255,255,.12)"),
          ng.addColorStop(1, "rgba(255,255,255,.065)"));
      }
      let hasMuted = false,
        hasNorm = false;
      sctx.beginPath();
      for (let idx = 0; idx < A.length; idx += 1) {
        const W = A[idx];
        if (W.manualMuted || W.modeMuted) {
          hasMuted = true;
          const V = ys[idx];
          sctx.moveTo(0, V);
          sctx.lineTo(vr, V);
        }
      }
      if (hasMuted) {
        sctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
        sctx.stroke();
      }
      sctx.beginPath();
      for (let idx = 0; idx < A.length; idx += 1) {
        const W = A[idx];
        if (!(W.manualMuted || W.modeMuted)) {
          hasNorm = true;
          const V = ys[idx];
          sctx.moveTo(0, V);
          sctx.lineTo(vr, V);
        }
      }
      if (hasNorm) {
        sctx.strokeStyle = ng;
        sctx.stroke();
      }
      for (let idx = 0; idx < A.length; idx += 1) {
        const W = A[idx],
          V = ys[idx],
          U = !!(W.manualMuted || W.modeMuted),
          K = N(W.freq);
        sctx.fillStyle = U
          ? K
            ? "rgba(255, 196, 196, 0.22)"
            : "rgba(255, 160, 160, 0.1)"
          : K
            ? "rgba(235, 245, 255, 0.48)"
            : "rgba(255, 255, 255, 0.24)";
        sctx.fillText(W.label, 20, V - 4);
        if (W.stepIndex !== void 0) {
          sctx.beginPath();
          sctx.moveTo(15, V);
          sctx.lineTo(0, V - 5);
          sctx.lineTo(0, V + 5);
          sctx.closePath();
          sctx.fillStyle = U
            ? K
              ? "rgba(255, 110, 110, 0.42)"
              : "rgba(110, 44, 44, 0.32)"
            : K
              ? "rgba(132, 200, 255, 0.96)"
              : "rgba(86, 126, 168, 0.38)";
          sctx.fill();
        }
      }
      sctx.restore();
      sc.pw = pw;
      sc.ph = ph;
      sc.vr = vr;
      sc.logicalH = logicalH;
      sc.edgeFlag = edgeFlag;
      sc.winSig = winSig;
      sc.len = A.length;
      sc.h1 = rH1;
      sc.h2 = rH2;
    }
    if (direct1to1) {
      t.save();
      t.setTransform(1, 0, 0, 1, 0, 0);
      t.drawImage(sc.cv, 0, 0);
      t.restore();
    } else t.drawImage(sc.cv, 0, 0, vr, logicalH);
    t.lineWidth = 3;
    for (let idx = 0; idx < A.length; idx += 1) {
      const W = A[idx],
        V = ys[idx],
        H = !isGridHandleDragging && r.lockCursorToGrid && I !== null && Math.abs(V - I) <= 1.4,
        U = (W.manualMuted || W.modeMuted) && !H,
        q = !isGridHandleDragging && v === null && F !== null && L > 0 && Math.abs(V - F) <= 1.4;
      if (H || q) {
        t.beginPath();
        t.moveTo(0, V);
        t.lineTo(vr, V);
        if (H) {
          t.strokeStyle = __xenSnapLineGrad(t, vr, B, E * O);
        } else {
          const Y = 0.18 + 0.22 * L;
          t.strokeStyle = `rgba(165, 255, 190, ${Y})`;
        }
        t.stroke();
        if (H && W.stepIndex !== void 0) {
          t.beginPath();
          t.moveTo(15, V);
          t.lineTo(0, V - 5);
          t.lineTo(0, V + 5);
          t.closePath();
          t.fillStyle = "rgba(78, 164, 98, 0.92)";
          t.fill();
        }
      }
      if (
        isGridHandleDragging &&
        W.stepIndex === __XenGridHandles.drag.step &&
        W !== handleHover
      ) {
        t.save();
        t.lineWidth = 1.4;
        t.strokeStyle = U ? "rgba(255, 165, 165, 0.16)" : "rgba(155, 220, 255, 0.2)";
        t.beginPath();
        t.moveTo(0, V);
        t.lineTo(vr, V);
        t.stroke();
        t.restore();
      }
      if (handleHover !== null && handleHover === W) {
        __xenDrawGridHandleHover(
          t,
          V,
          !!U,
          isGridHandleDragging ? { dragging: true, width: vr } : undefined
        );
      }
    }
  } else {
    t.lineWidth = 3;
    ((t.fillStyle = "rgba(255, 255, 255, 0.35)"),
      (t.font = "10px monospace"),
      (t.textAlign = "left"));
    const gc = __xenGridGrads(t),
      mKey = vr + "|" + (e.edgeLines ? 1 : 0);
    if (gc.mainKey !== mKey || !gc.mainGrad) {
      const /** @type {CanvasGradient} */ ng = t.createLinearGradient(0, 0, vr, 0);
      if (e.edgeLines) {
        (ng.addColorStop(0, "rgba(255,255,255,.14)"),
          ng.addColorStop(0.2, "rgba(255,255,255,.14)"),
          ng.addColorStop(0.32, "rgba(255,255,255,0)"),
          ng.addColorStop(0.68, "rgba(255,255,255,0)"),
          ng.addColorStop(0.8, "rgba(255,255,255,.09)"),
          ng.addColorStop(1, "rgba(255,255,255,.11)"));
      } else {
        (ng.addColorStop(0, "rgba(255,255,255,.12)"),
          ng.addColorStop(0.72, "rgba(255,255,255,.12)"),
          ng.addColorStop(1, "rgba(255,255,255,.065)"));
      }
      gc.mainKey = mKey;
      gc.mainGrad = ng;
    }
    const mainLineFade = gc.mainGrad,
      normYs = [],
      mutedYs = [],
      specLines = [];
    for (let idx = 0; idx < A.length; idx += 1) {
      const W = A[idx],
        V = ys[idx],
        H = !isGridHandleDragging && r.lockCursorToGrid && I !== null && Math.abs(V - I) <= 1.4,
        U = (W.manualMuted || W.modeMuted) && !H,
        q = !isGridHandleDragging && v === null && F !== null && L > 0 && Math.abs(V - F) <= 1.4;
      if (U) mutedYs.push(V);
      else if (H || q) specLines.push({ V, H, q });
      else normYs.push(V);
    }
    if (mutedYs.length) {
      t.beginPath();
      for (let idx = 0; idx < mutedYs.length; idx += 1) {
        const V = mutedYs[idx];
        t.moveTo(0, V);
        t.lineTo(vr, V);
      }
      t.strokeStyle = "rgba(255, 255, 255, 0.03)";
      t.stroke();
    }
    if (normYs.length) {
      t.beginPath();
      for (let idx = 0; idx < normYs.length; idx += 1) {
        const V = normYs[idx];
        t.moveTo(0, V);
        t.lineTo(vr, V);
      }
      t.strokeStyle = mainLineFade;
      t.stroke();
    }
    for (let idx = 0; idx < specLines.length; idx += 1) {
      const { V, H } = specLines[idx];
      t.beginPath();
      t.moveTo(0, V);
      t.lineTo(vr, V);
      if (H) {
        t.strokeStyle = __xenSnapLineGrad(t, vr, B, E * O);
      } else {
        const Y = 0.18 + 0.22 * L;
        t.strokeStyle = `rgba(165, 255, 190, ${Y})`;
      }
      t.stroke();
    }
    for (let idx = 0; idx < A.length; idx += 1) {
      const W = A[idx],
        V = ys[idx],
        H = !isGridHandleDragging && r.lockCursorToGrid && I !== null && Math.abs(V - I) <= 1.4,
        U = (W.manualMuted || W.modeMuted) && !H,
        K = N(W.freq);
      t.fillStyle = U
        ? K
          ? "rgba(255, 196, 196, 0.22)"
          : "rgba(255, 160, 160, 0.1)"
        : K
          ? "rgba(235, 245, 255, 0.48)"
          : "rgba(255, 255, 255, 0.24)";
      t.fillText(W.label, 20, V - 4);
      if (W.stepIndex !== void 0) {
        t.beginPath();
        t.moveTo(15, V);
        t.lineTo(0, V - 5);
        t.lineTo(0, V + 5);
        t.closePath();
        t.fillStyle = U
          ? K
            ? "rgba(255, 110, 110, 0.42)"
            : "rgba(110, 44, 44, 0.32)"
          : H
            ? "rgba(78, 164, 98, 0.92)"
            : K
              ? "rgba(132, 200, 255, 0.96)"
              : "rgba(86, 126, 168, 0.38)";
        t.fill();
      }
      if (
        isGridHandleDragging &&
        W.stepIndex === __XenGridHandles.drag.step &&
        W !== handleHover
      ) {
        t.save();
        t.lineWidth = 1.4;
        t.strokeStyle = U ? "rgba(255, 165, 165, 0.16)" : "rgba(155, 220, 255, 0.2)";
        t.beginPath();
        t.moveTo(0, V);
        t.lineTo(vr, V);
        t.stroke();
        t.restore();
      }
      if (handleHover !== null && handleHover === W) {
        __xenDrawGridHandleHover(
          t,
          V,
          !!U,
          isGridHandleDragging ? { dragging: true, width: vr } : undefined
        );
      }
    }
  }
  /* PSY-SNAP-02: the Keyboard keys held down, pink (the green line stays the mouse / Wave Starter tone) */
  if (!e.edgeLines) __xenPaintActiveNotes(t, { len: vr, yOf: Zs }, __xenHeldKeys.hz(), n.cursorY);
  return true;
}
function V2e(/** @type {Xen.FieldFrame} */ e) {
  if (!__xenDrawMainGridLayer(e, vr, Zs, Qa)) return;
  const { ctx: t, state: n, params: r } = e;
  // Bass Grid runs in the opposite visual direction to Main: strongest at its
  // right-hand degree triangle, monotone fade to the left within the final quarter.
  // This is an independent fade, never a second pass through the Main-line gradient.
  const bassRows = __XenBassGrid.visualRows();
  if (bassRows.length) {
    // One shared cursor reference. Space freezes only the Bass-Grid foundation;
    // on release the right marker immediately rejoins the cursor's current pitch.
    const heldRoot = __xenKeyboardFoundationDetach.rootHz();
    const mainHz = Qa(n.cursorY);
    const foundationHz = heldRoot ?? mainHz;
    const playedBass = __XenBassGrid.activeGrid(r, {
      foundationHz,
      foundationHeld: __xenKeyboardFoundationDetach.isHeld(),
      droneHz: __xenDroneIsPilot(r.dronePreset) ? n.__xenRefucktorTargetHz : foundationHz,
      droneAudible:
        r.droneEnabled !== false && e.droneVolume > 0.003 && (!!n.__xenRefucktorVoice || !!n.gain),
      rflAudible:
        !!r.rootFollowLoopActive &&
        !!r.rootFollowLoopId &&
        Number(r.rootFollowLoopVolume ?? 0.5) > 0
    });
    const playedRow = __XenBassGrid.projectPlayedRow(bassRows, playedBass, foundationHz);
    const gc = __xenGridGrads(t);
    if (gc.bassKey !== vr || !gc.bassLine) {
      const /** @type {CanvasGradient} */ bl = t.createLinearGradient(vr * 0.74, 0, vr, 0);
      bl.addColorStop(0, "rgba(151,74,103,0)");
      bl.addColorStop(0.44, "rgba(151,74,103,.075)");
      bl.addColorStop(1, "rgba(151,74,103,.27)");
      const /** @type {CanvasGradient} */ bm = t.createLinearGradient(vr * 0.74, 0, vr, 0);
      bm.addColorStop(0, "rgba(130,120,127,0)");
      bm.addColorStop(1, "rgba(130,120,127,.075)");
      const /** @type {CanvasGradient} */ bp = t.createLinearGradient(vr * 0.74, 0, vr, 0);
      bp.addColorStop(0, "rgba(183,70,119,0)");
      bp.addColorStop(0.44, "rgba(183,70,119,.17)");
      bp.addColorStop(1, "rgba(183,70,119,.62)");
      gc.bassKey = vr;
      gc.bassLine = bl;
      gc.bassMutedLine = bm;
      gc.bassPlayedLine = bp;
    }
    const bassLine = gc.bassLine,
      bassMutedLine = /** @type {CanvasGradient} */ (gc.bassMutedLine),
      bassPlayedLine = /** @type {CanvasGradient} */ (gc.bassPlayedLine);
    const canOff =
      typeof document !== "undefined" &&
      typeof document.createElement === "function" &&
      t.canvas &&
      t.canvas.width > 0 &&
      t.canvas.height > 0;
    if (canOff) {
      const pw = t.canvas.width,
        ph = t.canvas.height;
      let bH1 = 2166136261,
        bH2 = 5381,
        bCnt = 0;
      for (let i = 0; i < bassRows.length; i += 1) {
        const row = bassRows[i],
          by = Zs(row.freq);
        if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
        const qy = Math.round(by * 4),
          m = row.muted ? 1 : 0;
        bH1 = Math.imul(bH1 ^ ((qy << 1) | m), 16777619);
        bH2 = ((bH2 << 5) + bH2 + qy + m * 97) | 0;
        bCnt += 1;
      }
      let bc = __xenBassStaticCache.get(t);
      if (!bc) {
        const cv = document.createElement("canvas");
        bc = { cv, ctx: cv.getContext("2d"), pw: 0, ph: 0, cnt: -1, h1: 0, h2: 0 };
        __xenBassStaticCache.set(t, bc);
      }
      if (
        (bc.pw !== pw || bc.ph !== ph || bc.cnt !== bCnt || bc.h1 !== bH1 || bc.h2 !== bH2) &&
        bc.ctx
      ) {
        if (bc.cv.width !== pw || bc.cv.height !== ph) {
          bc.cv.width = pw;
          bc.cv.height = ph;
        }
        const /** @type {CanvasRenderingContext2D} */ bctx = bc.ctx;
        bctx.save();
        bctx.setTransform(pw / vr, 0, 0, ph / ir, 0, 0);
        bctx.clearRect(0, 0, vr, ir);
        bctx.lineWidth = 1.35;
        const /** @type {CanvasGradient} */ bl = bctx.createLinearGradient(vr * 0.74, 0, vr, 0);
        bl.addColorStop(0, "rgba(151,74,103,0)");
        bl.addColorStop(0.44, "rgba(151,74,103,.075)");
        bl.addColorStop(1, "rgba(151,74,103,.27)");
        const /** @type {CanvasGradient} */ bm = bctx.createLinearGradient(vr * 0.74, 0, vr, 0);
        bm.addColorStop(0, "rgba(130,120,127,0)");
        bm.addColorStop(1, "rgba(130,120,127,.075)");
        let hasNorm = false,
          hasMut = false;
        bctx.beginPath();
        for (const row of bassRows) {
          if (row.muted) continue;
          const by = Zs(row.freq);
          if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
          hasNorm = true;
          bctx.moveTo(vr * 0.74, by);
          bctx.lineTo(vr, by);
        }
        if (hasNorm) {
          bctx.strokeStyle = bl;
          bctx.stroke();
        }
        bctx.beginPath();
        for (const row of bassRows) {
          if (!row.muted) continue;
          const by = Zs(row.freq);
          if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
          hasMut = true;
          bctx.moveTo(vr * 0.74, by);
          bctx.lineTo(vr, by);
        }
        if (hasMut) {
          bctx.strokeStyle = bm;
          bctx.stroke();
        }
        if (hasNorm) {
          bctx.beginPath();
          for (const row of bassRows) {
            if (row.muted) continue;
            const by = Zs(row.freq);
            if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
            bctx.moveTo(vr - 15, by);
            bctx.lineTo(vr, by - 5.5);
            bctx.lineTo(vr, by + 5.5);
            bctx.closePath();
          }
          bctx.fillStyle = "rgba(96,44,122,.82)";
          bctx.fill();
        }
        if (hasMut) {
          bctx.beginPath();
          for (const row of bassRows) {
            if (!row.muted) continue;
            const by = Zs(row.freq);
            if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
            bctx.moveTo(vr - 15, by);
            bctx.lineTo(vr, by - 5.5);
            bctx.lineTo(vr, by + 5.5);
            bctx.closePath();
          }
          bctx.fillStyle = "rgba(112,105,114,.65)";
          bctx.fill();
        }
        bctx.restore();
        bc.pw = pw;
        bc.ph = ph;
        bc.cnt = bCnt;
        bc.h1 = bH1;
        bc.h2 = bH2;
      }
      t.save();
      t.setTransform(1, 0, 0, 1, 0, 0);
      t.drawImage(bc.cv, 0, 0);
      t.restore();
      if (playedRow && !playedRow.muted && playedBass !== null && playedBass.strength > 0) {
        const by = Zs(playedRow.freq);
        if (Number.isFinite(by) && by >= 6 && by <= ir - 6) {
          t.save();
          t.lineWidth = 1.35;
          t.globalAlpha = playedBass.strength;
          t.strokeStyle = bassPlayedLine;
          t.beginPath();
          t.moveTo(vr * 0.74, by);
          t.lineTo(vr, by);
          t.stroke();
          t.beginPath();
          t.moveTo(vr - 15, by);
          t.lineTo(vr, by - 5.5);
          t.lineTo(vr, by + 5.5);
          t.closePath();
          t.fillStyle = `rgba(183,70,119,${0.74 + 0.24 * playedBass.strength})`;
          t.fill();
          t.restore();
        }
      }
    } else {
      t.save();
      t.lineWidth = 1.35;
      for (const row of bassRows) {
        const by = Zs(row.freq);
        if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
        // Compare the snapped ROOT degree, never a sequenced Bass Pattern note.
        const isPlayedBass =
          !row.muted && playedRow === row && playedBass !== null && playedBass.strength > 0;
        t.globalAlpha = isPlayedBass ? playedBass.strength : 1;
        t.strokeStyle = isPlayedBass ? bassPlayedLine : row.muted ? bassMutedLine : bassLine;
        t.beginPath();
        t.moveTo(vr * 0.74, by);
        t.lineTo(vr, by);
        t.stroke();
        t.beginPath();
        t.moveTo(vr - 15, by);
        t.lineTo(vr, by - 5.5);
        t.lineTo(vr, by + 5.5);
        t.closePath();
        // Dark aubergine at rest; saturated plum when one Bass/Drone/RFL grid user is active.
        t.fillStyle = row.muted
          ? "rgba(112,105,114,.65)"
          : isPlayedBass
            ? `rgba(183,70,119,${0.74 + 0.24 * playedBass.strength})`
            : "rgba(96,44,122,.82)";
        t.fill();
        t.globalAlpha = 1;
      }
      t.restore();
    }
  }
} /* LIVE-CANVAS: the Live Room canvas is drawn in a fixed logical space (vr × ir = 1100 × 580). Its BACKING STORE follows what the screen shows: CSS size × device pixel ratio,
   never above the logical size. At DPR 1 and a canvas shown 908 px wide that is a third fewer pixels to fill, stroke and composite, and the lines are drawn at the size they
   are shown instead of being scaled down by CSS; at DPR 2 it stays 1100 × 580 (the cost of before). All drawing keeps its logical coordinates (one setTransform per frame);
   pointer maths uses the element's rect, so nothing else changes. Resized only when the layout, zoom or pixel ratio changes (never per frame). Audio is not touched. */
/* AUDIT-1117: ONE window resize listener for all canvases (a counter); a per-canvas listener was never removed and, through its ResizeObserver,
   kept every replaced Live Room canvas and its backing store alive (one per room change). The ResizeObserver dies with its canvas (WeakMap). */
const __xenLiveCanvasFit = (() => {
  const st = new WeakMap();
  let resized = 0;
  try {
    window.addEventListener("resize", () => {
      resized++;
    });
  } catch {}
  function init(c) {
    const rec = { dirty: true, resized };
    try {
      if (c instanceof Element && typeof ResizeObserver === "function") {
        const ro = new ResizeObserver(() => {
          rec.dirty = true;
        });
        ro.observe(c);
        rec.ro = ro;
      }
    } catch {}
    return rec;
  }
  function fit(c, /** @type {CanvasRenderingContext2D} */ ctx) {
    let rec = st.get(c);
    if (!rec) {
      rec = init(c);
      st.set(c, rec);
    }
    if (rec.resized !== resized) {
      rec.resized = resized;
      rec.dirty = true;
    }
    if (rec.dirty) {
      rec.dirty = false;
      const r = c.getBoundingClientRect(),
        dpr = window.devicePixelRatio || 1,
        s = Math.max(0.5, Math.min(1, (r.width * dpr) / vr)),
        w = Math.max(1, Math.round(vr * s)),
        h =
          Math.abs(r.height / Math.max(1, r.width) - ir / vr) < 0.01 || !(r.height > 0)
            ? Math.max(1, Math.round((w * ir) / vr))
            : Math.max(1, Math.round(ir * Math.max(0.5, Math.min(2, (r.height * dpr) / ir))));
      /* UI-LIQUID-01: stretched playfield (CSS height) keeps a sharp backing store in y */ if (
        r.width > 0 &&
        (c.width !== w || c.height !== h)
      ) {
        c.width = w;
        c.height = h;
      }
    }
    ctx.setTransform(c.width / vr, 0, 0, c.height / ir, 0, 0);
  }
  return { fit };
})();
function W2e(/** @type {Xen.Props<'nexusRefs'>} */ e) {
  const {
    audioCtx: t,
    osc: n,
    filter: r,
    gain: a,
    nexusRefs: o,
    nexusParamsRef: i,
    applyRealtimeDroneOvertones: s,
    nexusCanvasRef: l,
    myceliumDroneModRef: c,
    myzelEnabled: d,
    myzelLayerModRef: p,
    myzelGateRef: f,
    room3BodyEnabled: b,
    room3TimbreStateRef: g,
    droneVolume: y,
    resonanceFieldStepClockRef: x,
    installationSharedFieldActive: A,
    topologyRefs: M,
    installationFieldConfigRef: v,
    audioCtxRef: R,
    playNexusAgentTone: k,
    gridTempoBpm: I,
    quantizeGrid: E,
    particleQuantizeReferenceBars: F,
    quantizeAnchorRef: L,
    waveCollisionQueueRef: B,
    focusCursorRef: O,
    getVisibleGridLines: T,
    activeGridLineFreqRef: _,
    activeGridLineSinceRef: G,
    previousGridLineFreqRef: j,
    previousGridLineAtRef: N,
    keyboardWindowOffsetRef: W
  } = e;
  (o.current.agents.length === 0 &&
    (o.current.agents = fc.map((J, Z) => ({
      x: vr * (0.1 + Math.random() * 0.8),
      y: ir * (0.1 + Math.random() * 0.8),
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      ratio: J.ratio,
      label: J.label,
      phase: Math.random() * Math.PI * 2,
      lastHit: i.current.agentEnabled[Z] ? 0 : Number.POSITIVE_INFINITY,
      lastHitAudioTimeSec: void 0,
      lastHitGain: 1,
      lastHitX: vr * 0.5,
      lastHitY: ir * 0.5,
      history: []
    }))),
    s());
  let V = 0,
    U = 0,
    startedAt = performance.now(),
    H = null,
    q = null,
    K = null,
    cachedCv = null,
    cachedCtx = null;
  const Y = () => {
    const J = performance.now();
    U = (J - startedAt) / 1000;
    if (typeof __flushResonancePointerMotion === "function") __flushResonancePointerMotion(o);
    const Z = l.current;
    if (!Z) return;
    if (Z !== cachedCv) {
      cachedCv = Z;
      cachedCtx =
        Z.getContext("2d", { alpha: false, desynchronized: true }) ||
        Z.getContext("2d", { alpha: false }) ||
        Z.getContext("2d");
    }
    const te = cachedCtx;
    if (!te) return;
    __xenLiveCanvasFit.fit(Z, te);
    const X = o.current,
      Q = __xenLiveGridParams(i.current);
    H === null
      ? (H = {
          ctx: t,
          state: X,
          params: Q,
          t: U,
          osc: n,
          filter: r,
          gain: a,
          myceliumDroneModRef: c,
          myzelEnabled: d,
          myzelLayerModRef: p,
          myzelGateRef: f,
          room3BodyEnabled: b,
          room3TimbreStateRef: g,
          droneVolume: y
        })
      : ((H.state = X), (H.params = Q), (H.t = U));
    const ne = k2e(H);
    __xenEchoSyncFeedback(X, Q, t.currentTime);
    (C2e(te, X, U),
      q === null
        ? (q = {
            ctx: te,
            state: X,
            params: Q,
            frameNowMs: J,
            t: U,
            targetFreq: ne,
            fieldClockState: x.current,
            installationSharedFieldActive: A,
            topologyRefs: M,
            installationFieldConfigRef: v,
            audioCtx: t,
            audioCtxRef: R,
            playNexusAgentTone: k,
            gridTempoBpm: I,
            quantizeGrid: E,
            particleQuantizeReferenceBars: F,
            quantizeAnchorRef: L,
            waveCollisionQueueRef: B
          })
        : ((q.ctx = te),
          (q.state = X),
          (q.params = Q),
          (q.frameNowMs = J),
          (q.t = U),
          (q.targetFreq = ne),
          (q.fieldClockState = x.current)),
      H2e(q),
      K === null
        ? (K = {
            ctx: te,
            state: X,
            params: Q,
            t: U,
            focusCursorRef: O,
            getVisibleGridLines: T,
            activeGridLineFreqRef: _,
            activeGridLineSinceRef: G,
            previousGridLineFreqRef: j,
            previousGridLineAtRef: N,
            keyboardWindowOffsetRef: W,
            droneVolume: y
          })
        : ((K.ctx = te), (K.state = X), (K.params = Q), (K.t = U), (K.droneVolume = y)),
      V2e(K),
      (V = requestAnimationFrame(Y)));
  };
  return (Y(), { stop: () => cancelAnimationFrame(V) });
}
function q2e(/** @type {Xen.Props<'nexusRefs'>} */ e) {
  const { room: t, nexusActive: n, audioCtx: r, getLiveMasterBus: a, nexusRefs: o } = e;
  P.useEffect(() => {
    if (t !== "RESONANCE" || !n || !r) return;
    Hb("mainloop-enter", o);
    const i = R2e({ ctx: r, getLiveMasterBus: a, nexusRefs: o });
    (Hb("mainloop-primary-ready", o),
      Object.keys(o.current.jiOscs).length === 0 && Hb("mainloop-canonical-ji-filter-layer", o),
      i.ensureJiLayer(),
      e.ensureDroneGraphRouting?.(r),
      Hb("mainloop-ready", o));
    const s = W2e({ ...e, audioCtx: r, osc: i.osc, filter: i.filter, gain: i.gain });
    return () => {
      (Hb("mainloop-cleanup", o), s.stop(), __xenRefucktorDispose(o.current), i.dispose());
    };
  }, [t, n, r]);
} /* DM2: one session-owned compact kit/voice EQ bank; no new storage key, DSP or EQ graph. */
