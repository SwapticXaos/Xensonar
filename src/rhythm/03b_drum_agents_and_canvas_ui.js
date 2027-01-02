const __xenBlendMyzelFreq = (/** @type {number} */ baseHz, /** @type {number} */ myzelBaseHz, /** @type {number} */ amount) => DF(baseHz, myzelBaseHz, amount, kx, Up);

function k2e(/** @type {Xen.SoundFrame} */ frame) {
  if (__xenDroneIsPilot(frame.params.dronePreset)) return __xenRefucktorSync(frame);
  __xenRefucktorSync(frame);
  const {
    ctx,
    state,
    params,
    t: timeSec,
    osc,
    filter,
    gain,
    myceliumDroneModRef,
    myzelEnabled,
    myzelLayerModRef,
    myzelGateRef,
    room3BodyEnabled,
    room3TimbreStateRef,
    droneVolume
  } = frame;
  const preset = Ix[params.dronePreset] ?? Ix.warm_pad;
  const myceliumMod = myceliumDroneModRef.current;
  const myzelMod = myzelEnabled ? myzelLayerModRef.current : null;
  const myzelGate = myzelEnabled ? myzelGateRef.current : 0;
  const room3Timbre = room3BodyEnabled && myzelEnabled ? room3TimbreStateRef.current : null;

  const targets = __XenTs_fieldAgentPhysics.computeDroneFrameTargets({
    preset,
    droneTimbre: params.droneTimbre,
    droneVibrato: params.droneVibrato,
    cursorX: state.cursorX,
    cursorY: state.cursorY,
    fieldWidth: vr,
    fieldHeight: ir,
    timeSec,
    wobble: state.wobble,
    wobblePhase: state.wobblePhase,
    droneVolume,
    myceliumMod,
    myzelMod,
    myzelGate,
    room3Timbre,
    blendMyzelFreq: __xenBlendMyzelFreq
  });

  state.wobble = targets.nextWobble;
  state.wobblePhase = targets.nextWobblePhase;
  const nowSec = ctx.currentTime;
  const gainTau = targets.muted ? 0.025 : 0.15;

  if (state.myceliumFormantFilter && state.myceliumFormantGain) {
    __xenParamTarget(state.myceliumFormantFilter.frequency, myceliumMod.formantCenterHz, nowSec, 0.18);
    __xenParamTarget(state.myceliumFormantFilter.Q, myceliumMod.formantQ, nowSec, 0.18);
    __xenParamTarget(
      state.myceliumFormantGain.gain,
      targets.formantWet,
      nowSec,
      targets.muted ? 0.025 : 0.18
    );
  }
  if (preset.colourMorph) {
    __xenDroneColour(ctx, osc, clampNum(params.droneTimbre, 0, 1), state);
  } else if (osc.type !== preset.oscA) {
    osc.type = preset.oscA;
  }
  if (filter.type !== preset.filterType) filter.type = preset.filterType;

  __xenParamTarget(osc.frequency, targets.targetFreqHz, nowSec, 0.15);
  __xenParamTarget(filter.frequency, targets.cutoffHz, nowSec, 0.15);
  __xenParamTarget(filter.Q, targets.qValue, nowSec, 0.15);
  __xenParamTarget(gain.gain, targets.gainA, nowSec, gainTau);

  if (state.oscB && state.gainB) {
    if (state.oscB.type !== preset.oscB) state.oscB.type = preset.oscB;
    __xenParamTarget(state.oscB.frequency, targets.targetFreqHz, nowSec, 0.15);
    __xenParamTarget(state.oscB.detune, targets.oscBDetuneCents, nowSec, 0.15);
    __xenParamTarget(state.gainB.gain, targets.gainB, nowSec, gainTau);
  }
  if (state.lfo && state.lfoGain) {
    __xenParamTarget(state.lfo.frequency, targets.lfoFreqHz, nowSec, 0.15);
    __xenParamTarget(state.lfoGain.gain, targets.lfoGain, nowSec, 0.15);
  }
  oc.forEach((overtone) => {
    const jiOsc = state.jiOscs[overtone.label];
    const jiGain = state.jiGains[overtone.label];
    if (jiOsc && jiGain) {
      __xenParamTarget(jiOsc.frequency, targets.targetFreqHz * overtone.ratio, nowSec, 0.15);
      const level = params.droneJIOvertones[overtone.label] || 0;
      __xenParamTarget(jiGain.gain, targets.muted ? 0 : level * 0.015, nowSec, gainTau);
    }
    const manualOsc = state.manualJiOscs[overtone.label];
    if (manualOsc) {
      __xenParamTarget(manualOsc.frequency, targets.targetFreqHz * overtone.ratio, nowSec, 0.15);
    }
  });
  return targets.baseFreqHz;
}

function P2e(options) {
  return __XenTs_fieldAgentPhysics.resolveFieldAttractors(options);
}

function nO(options) {
  return Tj(options.eventSoundSelectionId ?? options.fallbackResidentSound, {
    elasticPitch: !!options.elasticPitchEnabled
  });
}

function I2e(/** @type {Xen.Props<'audioCtx'>} */ options) {
  const frame = LRe({
    active: options.active,
    config: options.config,
    nodes: options.nodes,
    oscillatorBall: options.oscillatorBall,
    sourceWidth: options.sourceWidth,
    sourceHeight: options.sourceHeight,
    targetWidth: options.targetWidth,
    targetHeight: options.targetHeight
  });
  const events = BRe({
    frame,
    active: options.active,
    config: options.config,
    ripples: options.ripples,
    sectorPulses: options.sectorPulses,
    nowMs: options.nowMs,
    targetFreq: options.targetFreq
  });
  if (events.length === 0) {
    return {
      residentEventCount: 0,
      queuedEventCount: 0,
      directEventCount: 0,
      quantized: options.quantizeOn
    };
  }
  if (options.quantizeOn) {
    const audioCtx = options.audioCtx;
    if (!audioCtx) {
      return {
        residentEventCount: events.length,
        queuedEventCount: 0,
        directEventCount: 0,
        quantized: true
      };
    }
    const nowSec = Ii(audioCtx);
    const stepSec = yS(
      options.gridTempoBpm,
      options.quantizeGrid,
      options.quantizeReferenceBars ?? 1
    );
    const anchorSec = finiteOr(options.quantizeAnchorRef.current, nowSec);
    options.quantizeAnchorRef.current = anchorSec;
    events.forEach((evt) => {
      const sound = nO({
        eventSoundSelectionId: evt.soundSelectionId,
        elasticPitchEnabled: evt.elasticPitchEnabled,
        fallbackResidentSound: options.config.residentSound
      });
      const sourceKey = `resident:${evt.targetId}:${evt.sourceKind}`;
      const due = hitDueTime({
        nowSec,
        stepSec,
        anchorSec,
        sourceKey,
        targetKind: "resident"
      });
      queueHit(options.waveCollisionQueueRef.current, {
        dueTime: due.dueTime,
        macroDueTime: due.macroDueTime,
        sourceKey,
        freq: evt.freq * sound.collision.freqMul,
        amp: jP(options.config, evt.amp, sound.collision.ampMul),
        preset: sound.collision.preset,
        x: evt.x,
        y: evt.y,
        waveGain: evt.waveGain,
        targetKind: "resident"
      });
    });
    return {
      residentEventCount: events.length,
      queuedEventCount: events.length,
      directEventCount: 0,
      quantized: true
    };
  }
  events.forEach((evt) => {
    const sound = nO({
      eventSoundSelectionId: evt.soundSelectionId,
      elasticPitchEnabled: evt.elasticPitchEnabled,
      fallbackResidentSound: options.config.residentSound
    });
    options.playNexusAgentTone(
      evt.freq * sound.collision.freqMul,
      jP(options.config, evt.amp, sound.collision.ampMul),
      options.echoOn && options.delayNode ? options.delayNode : undefined,
      undefined,
      sound.collision.preset,
      undefined,
      "resident"
    );
  });
  return {
    residentEventCount: events.length,
    queuedEventCount: 0,
    directEventCount: events.length,
    quantized: false
  };
}

function D2e(/** @type {{ params: Xen.LiveParams; [own: string]: any }} */ options) {
  const { candidate, params, onParticleTone } = options;
  const { agent, agentIndex, targetFreq, waveGain } = candidate;
  agent.lastAudioIntentHit = candidate.frameNowMs;
  agent.lastAudioIntentAudioTimeSec = candidate.audioTimeSec;
  agent.lastAudioIntentGain = waveGain;
  agent.lastAudioIntentX = candidate.x;
  agent.lastAudioIntentY = candidate.y;
  if (params.quantizeOn || params.particleMute) return;

  const { excitation, volume } = __XenTs_fieldAgentPhysics.computeParticleExcitation(
    params.agentVolumes[agentIndex],
    waveGain,
    params.particleVolume
  );
  const pitch = particlePitch(targetFreq, agent.ratio);
  onParticleTone({
    agentIndex,
    playbackFreq: pitch.playbackFreq,
    rootFreq: pitch.rootFreq,
    volume,
    excitation,
    position: { x: candidate.x, y: candidate.y }
  });
}

const _9 = __XenTs_fieldAgentPhysics.FIELD_AGENT_PHYSICS;

/** Ring where a particle has struck something.
 * @param {{ state: Xen.LiveGraph; params: Xen.LiveParams; agentIndex: number; x: number; y: number }} options */
function rO(options) {
  const hue = bj(options.params.particleSystem, options.agentIndex, options.state.agents.length);
  options.state.impactRipples.push({ x: options.x, y: options.y, radius: 2, life: 1, hue });
  const overflow = options.state.impactRipples.length - _9.maxImpactRipples;
  if (overflow > 0) options.state.impactRipples.splice(0, overflow);
}

function N2e(/** @type {Xen.LiveStep} */ step) {
  const {
    state,
    params,
    frameNowMs,
    particleMotionScale,
    waveMotionScale,
    baseWaveSpeed,
    targetFreq,
    installationAttractors,
    fieldWidth,
    fieldHeight,
    audioNowSec,
    onParticleTone
  } = step;
  const physics = _9;
  const waveRadiusDelta = baseWaveSpeed * waveMotionScale;
  const hitCandidates = [];
  const motionScale = particleMotionScale;

  __XenTs_fieldAgentPhysics.advanceImpactRipplesInPlace(
    state.impactRipples,
    particleMotionScale,
    physics
  );

  for (let agentIndex = 0; agentIndex < state.agents.length; agentIndex += 1) {
    const agent = state.agents[agentIndex];
    agent.vx += (Math.random() - 0.5) * physics.randomDrift * motionScale;
    agent.vy += (Math.random() - 0.5) * physics.randomDrift * motionScale;

    for (let attrIdx = 0; attrIdx < installationAttractors.length; attrIdx += 1) {
      const attractor = installationAttractors[attrIdx];
      const dx = attractor.x - agent.x;
      const dy = attractor.y - agent.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      if (dist < physics.attractorRadiusPx) {
        const pull = physics.attractorStrength * attractor.weight * motionScale;
        agent.vx += (dx / dist) * pull;
        agent.vy += (dy / dist) * pull;
      }
    }

    for (let ripIdx = 0; ripIdx < state.ripples.length; ripIdx += 1) {
      const ripple = state.ripples[ripIdx];
      const dx = ripple.x - agent.x;
      const dy = ripple.y - agent.y;
      const dist = Math.hypot(dx, dy);
      const prevRadius = ripple.prevRadius ?? Math.max(0, ripple.radius - waveRadiusDelta);
      if (
        !AM(dist, prevRadius, ripple.radius, physics.shellThicknessPx) ||
        frameNowMs - agent.lastHit <= physics.hitCooldownMs
      ) {
        continue;
      }
      const contactFrac = xM(dist, prevRadius, ripple.radius);
      agent.lastHit = frameNowMs;
      agent.lastHitAudioTimeSec = audioNowSec();
      rO({ state, params, agentIndex, x: agent.x, y: agent.y });
      const radiusRatio =
        ripple.maxRadius > 0
          ? (prevRadius + (ripple.radius - prevRadius) * contactFrac) / ripple.maxRadius
          : 0;
      const waveGain = Ex(radiusRatio, ripple.decay);
      agent.lastHitGain = waveGain;
      agent.lastHitX = agent.x;
      agent.lastHitY = agent.y;
      agent.vx -= (dx / Math.max(1, dist)) * 3;
      agent.vy -= (dy / Math.max(1, dist)) * 3;
      state.wobble = Math.min(1, state.wobble + 0.35);
      hitCandidates.push({
        agent,
        agentIndex,
        frameNowMs,
        audioTimeSec: agent.lastHitAudioTimeSec ?? audioNowSec(),
        waveGain,
        x: agent.x,
        y: agent.y,
        targetFreq,
        sourceKind: "ripple"
      });
    }

    for (let secIdx = 0; secIdx < state.sectorPulses.length; secIdx += 1) {
      const pulse = state.sectorPulses[secIdx];
      if (pulse.hitAgents.includes(agentIndex)) continue;
      const dx = agent.x - pulse.x;
      const dy = agent.y - pulse.y;
      const dist = Math.hypot(dx, dy);
      const prevRadius = pulse.prevRadius ?? Math.max(0, pulse.radius - waveRadiusDelta);
      if (!AM(dist, prevRadius, pulse.radius, physics.shellThicknessPx)) continue;
      const dirAngle = k9(pulse.direction);
      const halfCone = Math.PI / 4;
      const agentAngle = Math.atan2(dy, dx);
      if (Math.abs(C9(agentAngle, dirAngle)) > halfCone) continue;

      const contactFrac = xM(dist, prevRadius, pulse.radius);
      pulse.hitAgents.push(agentIndex);
      agent.lastHit = frameNowMs;
      agent.lastHitAudioTimeSec = audioNowSec();
      rO({ state, params, agentIndex, x: agent.x, y: agent.y });
      const radiusRatio =
        pulse.maxRadius > 0
          ? (prevRadius + (pulse.radius - prevRadius) * contactFrac) / pulse.maxRadius
          : 0;
      const waveGain = Ex(radiusRatio, pulse.decay);
      agent.lastHitGain = waveGain;
      agent.lastHitX = agent.x;
      agent.lastHitY = agent.y;
      agent.vx += (dx / Math.max(1, dist)) * 3;
      agent.vy += (dy / Math.max(1, dist)) * 3;
      state.wobble = Math.min(1, state.wobble + 0.35);
      hitCandidates.push({
        agent,
        agentIndex,
        frameNowMs,
        audioTimeSec: agent.lastHitAudioTimeSec ?? audioNowSec(),
        waveGain,
        x: agent.x,
        y: agent.y,
        targetFreq,
        sourceKind: "sector"
      });
    }

    const speed = Math.hypot(agent.vx, agent.vy);
    if (speed > physics.maxAgentSpeed) {
      agent.vx = (agent.vx / speed) * physics.maxAgentSpeed;
      agent.vy = (agent.vy / speed) * physics.maxAgentSpeed;
    }
    agent.previousX = agent.x;
    agent.previousY = agent.y;
    agent.x += agent.vx * particleMotionScale;
    agent.y += agent.vy * particleMotionScale;
    if (agent.x < physics.edgeMarginPx) agent.vx += physics.edgePush * motionScale;
    if (agent.x > fieldWidth - physics.edgeMarginPx) agent.vx -= physics.edgePush * motionScale;
    if (agent.y < physics.edgeMarginPx) agent.vy += physics.edgePush * motionScale;
    if (agent.y > fieldHeight - physics.edgeMarginPx) agent.vy -= physics.edgePush * motionScale;

    if (agent.history.length >= physics.historyLimit) {
      const pt = /** @type {{ x: number; y: number }} */ (agent.history.shift());
      pt.x = agent.x;
      pt.y = agent.y;
      agent.history.push(pt);
    } else {
      agent.history.push({ x: agent.x, y: agent.y });
    }
  }

  const audibleHits = selectAudibleHits(hitCandidates, params);
  for (const candidate of audibleHits) {
    D2e({ candidate, params, onParticleTone });
  }
}
const /** @type {{ sig: string; hues: any[] }} */ __xenAgentHueCache = { sig: "", hues: [] },
  __xenAgentLabelCache = new Map();
/** @param {string} label @param {string} key @param {string} fillStyle */ function __xenAgentLabelSprite(label, key, fillStyle) {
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
const j2e = __XenTs_fieldAgentPhysics.WAVE_DISPLAY_SMOOTHING;
/** Radius a wave is drawn with: runs smoothly after the true one, at most 54 px behind.
 * @param {{ rawFrameMs: number; displayRadius: number | undefined; previousTruthRadius: number; truthRadius: number; maxRadius: number; baseWaveSpeed: number }} options */
function oO(options) {
  return __XenTs_fieldAgentPhysics.computeWaveDisplayRadius(options, j2e);
}
/** @param {number | null | undefined} prevRadius @param {number} currentRadius @returns {number | null} */
function iO(prevRadius, currentRadius) {
  return __XenTs_fieldAgentPhysics.computeWaveTrailRadius(prevRadius, currentRadius);
}
function G2e(/** @type {{ ctx: CanvasRenderingContext2D; state: Xen.LiveGraph; clockState: any; frameNowMs: number }} */ options) {
  const { ctx, state: n, clockState, frameNowMs } = options;
  const fieldStepFrame = advanceFieldClock(clockState, frameNowMs);
  return {
    fieldStepFrame,
    advanceFieldWaveStep: (/** @type {number} */ motionScale) => {
      const deltaRadius = ny * motionScale;
      __XenTs_fieldAgentPhysics.advanceWaveListInPlace(n.ripples, deltaRadius, 0);
      __XenTs_fieldAgentPhysics.advanceWaveListInPlace(n.sectorPulses, deltaRadius, 0.01);
    },
    renderFieldWaves: () => {
      for (let ri = 0; ri < n.ripples.length; ri += 1) {
        const ripple = n.ripples[ri];
        ripple.displayPrevRadius = ripple.displayRadius ?? ripple.prevRadius ?? ripple.radius;
        ripple.displayRadius = oO({
          displayRadius: ripple.displayRadius,
          previousTruthRadius: ripple.prevRadius ?? ripple.radius,
          truthRadius: ripple.radius,
          rawFrameMs: fieldStepFrame.rawFrameMs,
          maxRadius: ripple.maxRadius,
          baseWaveSpeed: ny
        });
        const displayRadius = ripple.displayRadius ?? ripple.radius;
        const life = Math.max(0, 1 - displayRadius / Math.max(1, ripple.maxRadius));
        const ratio = ripple.maxRadius > 0 ? displayRadius / ripple.maxRadius : 0;
        const gain = Ex(ratio, ripple.decay);
        const trailRadius = iO(ripple.displayPrevRadius, displayRadius);
        if (trailRadius !== null) {
          ctx.beginPath();
          ctx.arc(ripple.x, ripple.y, trailRadius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(200, 150, 255, ${Math.max(0, life * gain * 0.32)})`;
          ctx.lineWidth = 1 + gain * 1.2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, displayRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(200, 150, 255, ${Math.max(0, life * gain)})`;
        ctx.lineWidth = 1.5 + gain * 1.8;
        ctx.stroke();
      }
      for (let si = 0; si < n.sectorPulses.length; si++) {
        const pulse = n.sectorPulses[si];
        pulse.displayPrevRadius = pulse.displayRadius ?? pulse.prevRadius ?? pulse.radius;
        pulse.displayRadius = oO({
          displayRadius: pulse.displayRadius,
          previousTruthRadius: pulse.prevRadius ?? pulse.radius,
          truthRadius: pulse.radius,
          rawFrameMs: fieldStepFrame.rawFrameMs,
          maxRadius: pulse.maxRadius,
          baseWaveSpeed: ny
        });
        const dirAngle = __XenTs_fieldAgentPhysics.resolveSectorDirectionAngleRad(pulse.direction);
        const halfCone = Math.PI / 4;
        const startAngle = dirAngle - halfCone;
        const endAngle = dirAngle + halfCone;
        const displayRadius = pulse.displayRadius ?? pulse.radius;
        const life = Math.max(0, 1 - displayRadius / Math.max(1, pulse.maxRadius));
        const ratio = pulse.maxRadius > 0 ? displayRadius / pulse.maxRadius : 0;
        const gain = Ex(ratio, pulse.decay);
        const trailRadius = iO(pulse.displayPrevRadius, displayRadius);
        if (trailRadius !== null) {
          ctx.strokeStyle = `rgba(196, 181, 253, ${Math.max(0, life * gain * 0.32)})`;
          ctx.lineWidth = 1 + gain * 1.2;
          ctx.beginPath();
          ctx.arc(pulse.x, pulse.y, trailRadius, startAngle, endAngle);
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(196, 181, 253, ${Math.max(0, life * gain)})`;
        ctx.lineWidth = 1.5 + gain * 1.8;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, displayRadius, startAngle, endAngle);
        ctx.stroke();
      }
    }
  };
}
function H2e(/** @type {Xen.FieldFrame} */ frame) {
  const {
    ctx,
    state,
    params,
    frameNowMs,
    t: timeSec,
    targetFreq,
    fieldClockState,
    installationSharedFieldActive,
    topologyRefs,
    installationFieldConfigRef,
    audioCtx,
    audioCtxRef,
    playNexusAgentTone,
    gridTempoBpm,
    quantizeGrid,
    particleQuantizeReferenceBars,
    quantizeAnchorRef,
    waveCollisionQueueRef
  } = frame;
  const { fieldStepFrame, advanceFieldWaveStep, renderFieldWaves } = G2e({
    ctx,
    state,
    clockState: fieldClockState,
    frameNowMs
  });
  const oscillatorBall = installationSharedFieldActive
    ? { x: (topologyRefs.current.cursor.x / mu) * vr, y: (topologyRefs.current.cursor.y / tc) * ir }
    : null;
  const attractors = P2e({
    active: installationSharedFieldActive && installationFieldConfigRef.current.residentsEnabled,
    config: installationFieldConfigRef.current,
    cursor: { x: state.cursorX, y: state.cursorY },
    oscillatorBall
  });
  const activeAudioCtx = audioCtxRef.current ?? audioCtx;
  __XenNodalSurfaces.warmWaveField(activeAudioCtx);
  if (state.ripples.length || state.sectorPulses.length) {
    __XenNodalSurfaces.warmParticleField(state.agents, targetFreq, activeAudioCtx, frame, ny, k9);
  }
  const stepParams = {
    particleSystem: params.particleSystem,
    particleVolume: params.particleVolume,
    agentVolumes: params.agentVolumes,
    agentEnabled: params.agentEnabled,
    quantizeOn: params.quantizeOn,
    particleMute: params.particleMute,
    echoOn: params.echoOn
  };
  for (const stepTimeMs of fieldStepFrame.stepTimesMs) {
    advanceFieldWaveStep(FIELD_STEP_MOTION);
    _2e({
      ctx,
      state,
      params: stepParams,
      frameNowMs: stepTimeMs,
      t: timeSec,
      particleMotionScale: FIELD_STEP_MOTION,
      waveMotionScale: FIELD_STEP_MOTION,
      baseWaveSpeed: ny,
      targetFreq,
      installationAttractors: attractors,
      fieldWidth: vr,
      fieldHeight: ir,
      audioNowSec: () => Ii(audioCtxRef.current ?? audioCtx),
      playNexusAgentTone,
      echoOn: params.echoOn,
      delayNode: state.delayNode,
      noUiChangedByBoundary: true,
      noParticlePolicyRewrite: true,
      noResidentTrafficPolicyOwnedHere: true,
      noWellenstarterOrRootFollowPolicyOwnedHere: true,
      noStableLanePolicyOwnedHere: true
    });
  }
  if (fieldStepFrame.reset) {
    for (const agent of state.agents) {
      agent.previousX = agent.x;
      agent.previousY = agent.y;
    }
  }
  renderFieldWaves();
  z2e({
    ctx,
    state,
    params: stepParams,
    frameNowMs,
    t: timeSec,
    particleMotionScale: FIELD_STEP_MOTION,
    waveMotionScale: FIELD_STEP_MOTION,
    presentationAlpha: fieldStepFrame.renderAlpha,
    echoOn: params.echoOn,
    delayNode: state.delayNode
  });
  I2e({
    active: installationSharedFieldActive && installationFieldConfigRef.current.residentsEnabled,
    config: installationFieldConfigRef.current,
    nodes: topologyRefs.current.nodes,
    oscillatorBall,
    sourceWidth: mu,
    sourceHeight: tc,
    targetWidth: vr,
    targetHeight: ir,
    ripples: state.ripples,
    sectorPulses: state.sectorPulses,
    nowMs: frameNowMs,
    targetFreq,
    quantizeOn: params.quantizeOn,
    audioCtx: activeAudioCtx,
    gridTempoBpm,
    quantizeGrid,
    particleQuantizeReferenceBars,
    quantizeAnchorRef,
    waveCollisionQueueRef,
    echoOn: params.echoOn,
    delayNode: state.delayNode,
    playNexusAgentTone,
    noUiChangedByBoundary: true,
    noFrameOrderMoved: true,
    noQuantizeAnchorRewrite: true,
    noQueuePolicyRewrite: true,
    noDirectVsQueuedBranchCollapse: true,
    noResidentSoundNormalization: true,
    noWellenstarterOrRootFollowPolicyOwnedHere: true,
    noStableLanePolicyOwnedHere: true
  });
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
let /** @type {HTMLCanvasElement | null} */ __xenCursorGlowCv = null;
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
    /* PSY-SNAP-02: same rule as the snap itself */
    const U = __XenTs_fieldAgentPhysics.findClosestGridSnapFreq(
      A,
      Zs(Qa(n.cursorY)),
      Zs,
      r.cursorSnapAll === true
    );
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
    N = (/** @type {number} */ W) => {
      for (let idx = 0; idx < j.length; idx += 1) if (Math.abs(j[idx] - W) < 0.12) return true;
      return false;
    };
  if (__xenGridYs.length < A.length) __xenGridYs = new Float64Array(A.length);
  const ys = __xenGridYs;
  const { logicalH, h1: rH1, h2: rH2 } = __XenTs_fieldAgentPhysics.hashGridRows(A, Zs, ys, ir);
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
      const { count: bCnt, h1: bH1, h2: bH2 } = __XenTs_fieldAgentPhysics.hashBassGridRows(
        bassRows,
        Zs,
        ir
      );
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
      const rect = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const size = __XenTs_fieldAgentPhysics.computeLiveCanvasBackingSize(
        rect.width,
        rect.height,
        dpr,
        vr,
        ir
      );
      /* UI-LIQUID-01: stretched playfield (CSS height) keeps a sharp backing store in y */
      if (size && (c.width !== size.width || c.height !== size.height)) {
        c.width = size.width;
        c.height = size.height;
      }
    }
    ctx.setTransform(c.width / vr, 0, 0, c.height / ir, 0, 0);
  }
  return { fit };
})();
function W2e(/** @type {Xen.Props<'nexusRefs'>} */ options) {
  const {
    audioCtx,
    osc,
    filter,
    gain,
    nexusRefs,
    nexusParamsRef,
    applyRealtimeDroneOvertones,
    nexusCanvasRef,
    myceliumDroneModRef,
    myzelEnabled,
    myzelLayerModRef,
    myzelGateRef,
    room3BodyEnabled,
    room3TimbreStateRef,
    droneVolume,
    resonanceFieldStepClockRef,
    installationSharedFieldActive,
    topologyRefs,
    installationFieldConfigRef,
    audioCtxRef,
    playNexusAgentTone,
    gridTempoBpm,
    quantizeGrid,
    particleQuantizeReferenceBars,
    quantizeAnchorRef,
    waveCollisionQueueRef,
    focusCursorRef,
    getVisibleGridLines,
    activeGridLineFreqRef,
    activeGridLineSinceRef,
    previousGridLineFreqRef,
    previousGridLineAtRef,
    keyboardWindowOffsetRef
  } = options;
  if (nexusRefs.current.agents.length === 0) {
    nexusRefs.current.agents = fc.map((node, index) => ({
      x: vr * (0.1 + Math.random() * 0.8),
      y: ir * (0.1 + Math.random() * 0.8),
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      ratio: node.ratio,
      label: node.label,
      phase: Math.random() * Math.PI * 2,
      lastHit: nexusParamsRef.current.agentEnabled[index] ? 0 : Number.POSITIVE_INFINITY,
      lastHitAudioTimeSec: undefined,
      lastHitGain: 1,
      lastHitX: vr * 0.5,
      lastHitY: ir * 0.5,
      history: []
    }));
  }
  applyRealtimeDroneOvertones();
  let rafId = 0;
  let elapsedSec = 0;
  const startedAt = performance.now();
  let soundFrame = null;
  let fieldFrame = null;
  let gridFrame = null;
  let cachedCanvas = null;
  let cachedCtx = null;

  const tick = () => {
    const frameNowMs = performance.now();
    elapsedSec = (frameNowMs - startedAt) / 1000;
    if (typeof __flushResonancePointerMotion === "function") {
      __flushResonancePointerMotion(nexusRefs);
    }
    const canvas = nexusCanvasRef.current;
    if (!canvas) return;
    if (canvas !== cachedCanvas) {
      cachedCanvas = canvas;
      cachedCtx =
        canvas.getContext("2d", { alpha: false, desynchronized: true }) ||
        canvas.getContext("2d", { alpha: false }) ||
        canvas.getContext("2d");
    }
    const ctx = cachedCtx;
    if (!ctx) return;
    __xenLiveCanvasFit.fit(canvas, ctx);
    const state = nexusRefs.current;
    const params = __xenLiveGridParams(nexusParamsRef.current);

    if (soundFrame === null) {
      soundFrame = {
        ctx: audioCtx,
        state,
        params,
        t: elapsedSec,
        osc,
        filter,
        gain,
        myceliumDroneModRef,
        myzelEnabled,
        myzelLayerModRef,
        myzelGateRef,
        room3BodyEnabled,
        room3TimbreStateRef,
        droneVolume
      };
    } else {
      soundFrame.state = state;
      soundFrame.params = params;
      soundFrame.t = elapsedSec;
    }
    const targetFreq = k2e(soundFrame);
    __xenEchoSyncFeedback(state, params, audioCtx.currentTime);
    __XenParticleEcho.sync(audioCtx, state.delayNode, params.echoOn === true);
    C2e(ctx, state, elapsedSec);

    if (fieldFrame === null) {
      fieldFrame = {
        ctx,
        state,
        params,
        frameNowMs,
        t: elapsedSec,
        targetFreq,
        fieldClockState: resonanceFieldStepClockRef.current,
        installationSharedFieldActive,
        topologyRefs,
        installationFieldConfigRef,
        audioCtx,
        audioCtxRef,
        playNexusAgentTone,
        gridTempoBpm,
        quantizeGrid,
        particleQuantizeReferenceBars,
        quantizeAnchorRef,
        waveCollisionQueueRef
      };
    } else {
      fieldFrame.ctx = ctx;
      fieldFrame.state = state;
      fieldFrame.params = params;
      fieldFrame.frameNowMs = frameNowMs;
      fieldFrame.t = elapsedSec;
      fieldFrame.targetFreq = targetFreq;
      fieldFrame.fieldClockState = resonanceFieldStepClockRef.current;
    }
    H2e(fieldFrame);

    if (gridFrame === null) {
      gridFrame = {
        ctx,
        state,
        params,
        t: elapsedSec,
        focusCursorRef,
        getVisibleGridLines,
        activeGridLineFreqRef,
        activeGridLineSinceRef,
        previousGridLineFreqRef,
        previousGridLineAtRef,
        keyboardWindowOffsetRef,
        droneVolume
      };
    } else {
      gridFrame.ctx = ctx;
      gridFrame.state = state;
      gridFrame.params = params;
      gridFrame.t = elapsedSec;
      gridFrame.droneVolume = droneVolume;
    }
    V2e(gridFrame);
    rafId = requestAnimationFrame(tick);
  };
  tick();
  return { stop: () => cancelAnimationFrame(rafId) };
}
function q2e(/** @type {Xen.Props<'nexusRefs'>} */ options) {
  const { room, nexusActive, audioCtx, getLiveMasterBus, nexusRefs } = options;
  P.useEffect(() => {
    if (room !== "RESONANCE" || !nexusActive || !audioCtx) return;
    Hb("mainloop-enter", nexusRefs);
    const droneRig = R2e({ ctx: audioCtx, getLiveMasterBus, nexusRefs });
    Hb("mainloop-primary-ready", nexusRefs);
    if (Object.keys(nexusRefs.current.jiOscs).length === 0) {
      Hb("mainloop-canonical-ji-filter-layer", nexusRefs);
    }
    droneRig.ensureJiLayer();
    options.ensureDroneGraphRouting?.(audioCtx);
    Hb("mainloop-ready", nexusRefs);
    const loop = W2e({
      ...options,
      audioCtx,
      osc: droneRig.osc,
      filter: droneRig.filter,
      gain: droneRig.gain
    });
    return () => {
      Hb("mainloop-cleanup", nexusRefs);
      loop.stop();
      __xenRefucktorDispose(nexusRefs.current);
      droneRig.dispose();
    };
  }, [room, nexusActive, audioCtx]);
} /* DM2: one session-owned compact kit/voice EQ bank; no new storage key, DSP or EQ graph. */
