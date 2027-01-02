/**
 * Entrophon sample loader, node routing, and voice playback builders.
 * Sequential slice of js-010-main-bundle split from 02b_particle_fx_and_async_samples.js.
 */
const jb = (/** @type {GainNode | null} */ e, /** @type {GainNode} */ t) => {
  if (!(!e || !t)) {
    try {
      e.disconnect();
    } catch {}
    e.connect(t);
  }
};
function Uwe(/** @type {Xen.Props<'nexusRefs'>} */ e) {
  return {
    ensureDroneGraphRouting: (/** @type {BaseAudioContext} */ n) => {
      const r = e.nexusRefs.current;
      if (!r.droneVolumeBus) {
        const a = n.createGain();
        ((a.gain.value = clampNum(e.getDroneVolume(), 0, 1)),
          (r.droneVolumeBus = a),
          e.myzelPostFxSendsRef.current.drone &&
            !e.myzelPostFxConnectionsRef.current.drone &&
            (a.connect(e.myzelPostFxSendsRef.current.drone),
            (e.myzelPostFxConnectionsRef.current.drone = !0)));
        const o = n.createGain();
        r.droneGroupBus = o;
        const i = n.createGain();
        ((i.gain.value = 1), (r.droneRhythmGain = i));
        const s = n.createDelay(1),
          l = n.createGain(),
          c = n.createOscillator(),
          d = n.createGain(),
          p = n.createGain(),
          f = n.createBiquadFilter(),
          b = n.createGain();
        ((s.delayTime.value = 0.005),
          (l.gain.value = 0),
          (c.type = "sine"),
          (c.frequency.value = 0.25),
          (d.gain.value = 0.003),
          c.connect(d),
          d.connect(s.delayTime),
          s.connect(l),
          l.connect(s),
          o.connect(i));
        const g = aJ(n, i, a, s);
        ((r.droneDriveRefs = g),
          (f.type = "bandpass"),
          (f.frequency.value = 800),
          (f.Q.value = 3.5),
          (b.gain.value = 1e-4),
          s.connect(p),
          p.connect(a),
          o.connect(f),
          f.connect(b),
          b.connect(a),
          a.connect(e.getLiveMasterBus(n, "drone")));
        const y = e.ensureCollectiveMemoryFx(n),
          x = e.ensurePsychedelicSpiralDevice(n);
        (y?.drone &&
          e.collectiveMemorySendsRef.current.drone &&
          i.connect(e.collectiveMemorySendsRef.current.drone),
          x &&
            e.psychedelicSpiralSendsRef.current.drone &&
            a.connect(e.psychedelicSpiralSendsRef.current.drone),
          e.transientDriveSendsRef.current.drone &&
            a.connect(e.transientDriveSendsRef.current.drone),
          e.schwarmdeuterSendsRef.current.drone && a.connect(e.schwarmdeuterSendsRef.current.drone),
          c.start(),
          (r.flangerDelay = s),
          (r.flangerFeedback = l),
          (r.flangerLfo = c),
          (r.flangerLfoGain = d),
          (r.flangerWet = p),
          (r.myceliumFormantFilter = f),
          (r.myceliumFormantGain = b));
      }
      (r.__xenLegacyDroneGate ||
        ((r.__xenLegacyDroneGate = n.createGain()),
        (r.__xenLegacyDroneGate.gain.value = 0),
        r.__xenLegacyDroneGate.connect(/** @type {GainNode} */ (r.droneGroupBus))),
        jb(r.gain, r.__xenLegacyDroneGate),
        jb(r.gainB, r.__xenLegacyDroneGate),
        jb(r.overtoneMaster, r.__xenLegacyDroneGate),
        jb(r.manualJiMaster, r.__xenLegacyDroneGate),
        jb(r.myzelMasterGain, r.__xenLegacyDroneGate),
        r.droneVolumeBus?.gain.setTargetAtTime(clampNum(e.getDroneVolume(), 0, 1), n.currentTime, 0.04));
    },
    droneGraphRoutingBoundaryExtractedFromAppTsx: !0,
    routesExistingDroneVoicesOnly: !0,
    noJiOscillatorOwnershipResolvedHere: !0,
    noWaveStarterOrRootFollowPolicyOwnedHere: !0
  };
}
function Kwe(/** @type {Xen.Props<'nexusRefs' | 'nexusParamsRef'>} */ e) {
  const { audioCtx: t, nexusActive: n, nexusRefs: r, nexusParamsRef: a, getLiveMasterBus: o } = e;
  return (
    P.useEffect(() => {
      if (!t || !n) return;
      const i = r.current;
      if (!i.manualJiMaster) {
        const d = t.createGain();
        ((d.gain.value = 0.85),
          i.droneGroupBus ? d.connect(i.droneGroupBus) : d.connect(o(t, "drone")),
          (i.manualJiMaster = d));
      }
      const s = i.manualJiMaster;
      if (!s) return;
      oc.forEach((d) => {
        if (i.manualJiOscs[d.label]) return;
        const p = t.createOscillator(),
          f = t.createGain();
        ((p.type = "sine"),
          (f.gain.value = 0),
          p.connect(f),
          f.connect(s),
          p.start(),
          (i.manualJiOscs[d.label] = p),
          (i.manualJiGains[d.label] = f));
      });
      let l = 0;
      const c = () => {
        const d = a.current,
          p = __xenDroneIsPilot(d.dronePreset)
            ? (i.__xenDroneHz ?? __xenDroneTargetHz(d))
            : Qa(i.cursorY),
          f = clampNum(d.droneTimbre, 0, 1),
          b = 0.004,
          g = 0.1;
        if (__xenDroneIsPilot(d.dronePreset)) {
          if (!i.__xenManualJiMuted) {
            for (const z of oc) {
              i.manualJiGains[z.label]?.gain.setTargetAtTime(0, t.currentTime, 0.02);
            }
            i.__xenManualJiMuted = true;
          }
          l = requestAnimationFrame(c);
          return;
        }
        i.__xenManualJiMuted = false;
        i.__xenManualPitch = NaN;
        (oc.forEach((y) => {
          const x = i.manualJiOscs[y.label],
            A = i.manualJiGains[y.label];
          if (!x || !A) return;
          x.type !== d.droneOvertoneWaveform && (x.type = /** @type {OscillatorType} */ (d.droneOvertoneWaveform));
          const M = d.droneJIOvertones[y.label] ?? 0;
          __xenParamTarget(x.frequency, p * y.ratio, t.currentTime, 0.03);
          const v = M * (b + g * f);
          __xenParamTarget(A.gain, v, t.currentTime, 0.05);
        }),
          (l = requestAnimationFrame(c)));
      };
      return (
        (l = requestAnimationFrame(c)),
        () => {
          (cancelAnimationFrame(l),
            Object.values(i.manualJiOscs).forEach((d) => {
              try {
                d.stop();
              } catch {}
            }),
            Object.values(i.manualJiGains).forEach((d) => d.disconnect()),
            (i.manualJiOscs = {}),
            (i.manualJiGains = {}),
            i.manualJiMaster && (i.manualJiMaster.disconnect(), (i.manualJiMaster = null)));
        }
      );
    }, [t, n]),
    {
      manualJiOvertoneLifecycleBoundaryExtractedFromAppTsx: !0,
      ownsManualJiOscillatorLifecycleOnly: !0,
      doesNotOwnJiOscillatorLayer: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
}
function $we(/** @type {Xen.Props<'nexusRefs' | 'nParamsUI'>} */ e) {
  const {
    audioCtx: t,
    nexusActive: n,
    nexusRefs: r,
    droneVolume: a,
    nParamsUI: o,
    myzelEnabled: i,
    myzelGateRef: s,
    myzelLayerModRef: l,
    myceliumDroneModRef: c,
    room3BodyEnabled: d,
    room3BodyControls: p,
    room3TimbreStateRef: f,
    room3ModalStateRef: b
  } = e;
  return (
    P.useEffect(() => {
      if (!t || !n) return;
      let g = 0;
      const y = () => {
        const x = r.current,
          A = t.currentTime,
          M = a <= 5e-4 || o.droneEnabled === false;
        if (x.droneVolumeBus) {
          const T = M ? 0 : clampNum(a, 0, 1);
          /* LIVEPATH-01: re-automate only on a new target or when another writer moved it */ if (
            x.__xenDroneVolT !== T ||
            Math.abs(x.droneVolumeBus.gain.value - T) > 1e-3
          ) {
            x.droneVolumeBus.gain.setTargetAtTime(T, A, M ? 0.02 : 0.03);
            x.__xenDroneVolT = T;
          }
        }
        if (__xenDroneIsPilot(o.dronePreset)) {
          g = requestAnimationFrame(y);
          return;
        }
        let v = 1;
        x.droneRhythmGain &&
          (v = (() => {
            /* LIVE-TEMPO-01: the drone pulse follows the beats of the tempo map (classic time without a ramp) */ const kb =
              __XenLiveTempo.followKey(o.quantizeBpm) || 120;
            return mie(
              o.droneRhythm,
              kb,
              __XenLiveTempo.toFollower(A, 0, kb),
              o.droneRhythmCustomSteps
            );
          })());
        const R = o.droneJIOvertonesByPreset?.[o.dronePreset] ?? o.droneJIOvertones,
          k = clampNum(o.droneTimbre, 0, 1),
          I = i ? s.current : 0,
          E = i ? l.current : null,
          F = d && i ? b.current : null,
          L = E?.overtoneRatios ?? [];
        if (x.droneRhythmGain) {
          const B = M ? 0 : clampNum(v * (0.78 + I * 0.28) + I * 0.08, 0, 1.15);
          __xenParamTarget(x.droneRhythmGain.gain, B, A, M ? 0.02 : 0.03);
        }
        if (
          (x.manualJiMaster &&
            __xenParamTarget(
              x.manualJiMaster.gain,
              M ? 1e-4 : 1 + I * 0.12 + (E?.shimmer ?? 0) * 1.5,
              A,
              M ? 0.02 : 0.05
            ),
          x.droneDriveRefs &&
            oJ(x.droneDriveRefs, A, {
              enabled: !M && !!o.droneDriveOn,
              amount: M ? 0 : (o.droneDriveAmount ?? 0.36),
              tone: o.droneDriveTone ?? 0.56,
              mix: M ? 0 : (o.droneDriveMix ?? 0.48),
              output: M ? 0 : (o.droneDriveOutput ?? 0.9),
              myzelGate: I,
              shimmer: E?.shimmer ?? 0,
              bodyCoupling: d ? p.coupling : 0,
              bodyFlux: F?.exciterGain ?? 0,
              bodyTension: F?.preDriveAmount ?? 0,
              bodyRoughness: d ? p.roughness : 0,
              resonanceFocus: d ? f.current.resonanceFocus : 0.5
            }),
          x.flangerWet && x.flangerFeedback)
        ) {
          const B = c.current.flangerBias,
            O = (E?.shimmer ?? 0) * 1.8 + I * 0.12,
            T = clampNum((o.droneFlanger ?? 0) + B + O, 0, 1);
          (__xenParamTarget(/** @type {GainNode} */ (x.flangerWet).gain, M ? 0 : T * 0.8, A, M ? 0.02 : 0.05),
            __xenParamTarget(/** @type {GainNode} */ (x.flangerFeedback).gain, M ? 0 : 0.4 + T * 0.5, A, M ? 0.02 : 0.05));
        }
        for (const B of oc) {
          const O = x.manualJiGains[B.label];
          if (O) {
            const T = clampNum(R?.[B.label] ?? 0, 0, 1),
              G = 1 + (i ? Mpe(B.label, L) : 0) * (0.28 + I * 0.35),
              j = 1 + (E?.shimmer ?? 0) * 2.2,
              N = F ? Vpe(B.label, F.partialGroups) : 1,
              W = M ? 0 : clampNum(T * k * 0.22 * G * j * N, 0, 0.42);
            __xenParamTarget(O.gain, W, A, M ? 0.012 : 0.02);
          }
        }
        g = requestAnimationFrame(y);
      };
      return ((g = requestAnimationFrame(y)), () => cancelAnimationFrame(g));
    }, [
      t,
      n,
      i,
      a,
      o.droneTimbre,
      o.dronePreset,
      o.droneEnabled,
      o.droneJIOvertones,
      o.droneJIOvertonesByPreset,
      o.droneRhythm,
      o.quantizeBpm,
      o.droneFlanger,
      o.droneDriveOn,
      o.droneDriveAmount,
      o.droneDriveTone,
      o.droneDriveMix,
      o.droneDriveOutput,
      d,
      p.coupling,
      p.roughness,
      p.resonance
    ]),
    {
      droneFrameMixSyncBoundaryExtractedFromAppTsx: !0,
      ownsFrameMixRafOnly: !0,
      preservesMyzelRoom3PartialWeighting: !0,
      noUiChangedByBoundary: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
}
function Xwe(/** @type {Xen.Props<'nexusRefs'>} */ e) {
  const { room: t, nexusActive: n, audioCtx: r, nexusRefs: a } = e;
  return (
    P.useEffect(() => {
      if (t !== "RESONANCE" || !n || !r) return;
      const o = a.current;
      if (!(!o.osc || !o.filter || !o.gain)) {
        if (!o.oscB || !o.gainB) {
          const i = r.createOscillator(),
            s = r.createGain();
          ((i.type = "triangle"),
            (i.detune.value = 6),
            (s.gain.value = 1e-4),
            i.connect(s),
            s.connect(o.filter),
            i.start(),
            (o.oscB = i),
            (o.gainB = s));
        }
        if (!o.lfo || !o.lfoGain) {
          const i = r.createOscillator(),
            s = r.createGain();
          ((i.type = "sine"),
            (i.frequency.value = 0.13),
            (s.gain.value = 0),
            i.connect(s),
            s.connect(o.filter.detune),
            i.start(),
            (o.lfo = i),
            (o.lfoGain = s));
        }
        return () => {
          (o.oscB?.stop(),
            o.oscB?.disconnect(),
            o.gainB?.disconnect(),
            o.lfo?.stop(),
            o.lfo?.disconnect(),
            o.lfoGain?.disconnect(),
            (o.oscB = null),
            (o.gainB = null),
            (o.lfo = null),
            (o.lfoGain = null));
        };
      }
    }, [t, n, r]),
    {
      secondaryDroneOscillatorLifecycleExtractedFromAppTsx: !0,
      ownsOscBAndFilterLfoLifecycleOnly: !0,
      irrelevantInstallationRestartDependenciesRemoved: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
}
/* TS-MOD-42: Room 3 spatial topology, aura field probe, constellation & snapshot assembly delegated to src/ts/runtime/room3TopologyEngine.ts */
function Ywe(e) {
  return __XenTs_room3TopologyEngine.stepTopologyPhysicsFrame(e);
}
const lk = (e, t) => __XenTs_room3TopologyEngine.sampleSortedQuantile(e, t),
  Jwe = (e, t, n) => __XenTs_room3TopologyEngine.computeConstellationSignature(e, t, n);
function wn(e, t, n, r, a, o = {}) {
  return __XenTs_room3TopologyEngine.createSpatialEffectModule(e, t, n, r, a, o);
}
const eE = __XenTs_room3TopologyEngine.NODE_EFFECT_CATALOG,
  tRe = __XenTs_room3TopologyEngine.NODE_EFFECT_ORDER,
  D8 = tRe;
function A9(e) {
  return __XenTs_room3TopologyEngine.resolveEffectModuleType(e);
}
function x9(e) {
  return __XenTs_room3TopologyEngine.getEffectSpec(e);
}
function nRe(e) {
  return __XenTs_room3TopologyEngine.mapEffectTypeToPresetId(e);
}
function M9(e) {
  return __XenTs_room3TopologyEngine.mapPresetIdToEffectType(e);
}
function rRe(e, t) {
  return __XenTs_room3TopologyEngine.buildEffectModulesForType(e, t);
}
const tE = __XenTs_room3TopologyEngine.NODE_PRESET_CATALOG;
function w9(e) {
  return __XenTs_room3TopologyEngine.resolvePresetId(e);
}
function oRe(e, t) {
  return __XenTs_room3TopologyEngine.resolveNodeSequenceIndex(e, t);
}
function iRe(e) {
  return __XenTs_room3TopologyEngine.getPresetSpec(e);
}
function sRe(e) {
  return __XenTs_room3TopologyEngine.buildNodeEffectConfig(e);
}
function lRe(e, t) {
  return __XenTs_room3TopologyEngine.resolveNodeEffectType(e, t);
}
function cRe(e, t, n, r) {
  return __XenTs_room3TopologyEngine.computeNodeSpatialConfig(e, t, n, r);
}
function p0(/** @type {import('../../ts/runtime/room3TopologyEngine').EffectPresetId} */ e) {
  return __XenTs_room3TopologyEngine.getPresetHue(e);
}
function vM(e) {
  return __XenTs_room3TopologyEngine.getPrimaryEffectFamily(e);
}
function bd(e, t) {
  return __XenTs_room3TopologyEngine.computeFamilyIntensityMean(e, t);
}
function N8() {
  return __XenTs_room3TopologyEngine.createEmptySpatialEffectMix();
}
function ck(e, t, n) {
  return __XenTs_room3TopologyEngine.accumulateSpatialEffectModule(e, t, n);
}
function uRe(e, t) {
  return __XenTs_room3TopologyEngine.finalizeSpatialEffectMix(e, t);
}
function R9(e, t) {
  return __XenTs_room3TopologyEngine.computeEffectFamilyAffinity(e, t);
}
function _8(e, t, n = 1.7) {
  return __XenTs_room3TopologyEngine.computeAuraFalloff(e, t, n);
}
function dRe(e) {
  return __XenTs_room3TopologyEngine.computeAuraOverlaps(e);
}
function mRe(e, t, n) {
  return __XenTs_room3TopologyEngine.computeConstellationGestalt(e, t, n);
}
function pRe(e) {
  return __XenTs_room3TopologyEngine.blendConstellationWithProbe(e);
}
function hRe(e, t, n) {
  return __XenTs_room3TopologyEngine.pointToSegmentDistance(e, t, n);
}
function z1(e, t, n = 1.7) {
  return __XenTs_room3TopologyEngine.computeAuraFalloff(e, t, n);
}
function fRe(e) {
  return __XenTs_room3TopologyEngine.probeBallSpatialField(e);
}
function bRe(e) {
  return __XenTs_room3TopologyEngine.resolveResidentNodeId(e);
}
function yRe(e) {
  return __XenTs_room3TopologyEngine.probeRoom3SpatialField(e);
}
const h0 = (e, t) => __XenTs_room3TopologyEngine.resolveTopologyNodeKey(e, t),
  f0 = (e) => __XenTs_room3TopologyEngine.getClampedNodeEnergy(e),
  j8 = (e) => __XenTs_room3TopologyEngine.getClampedAuraRadius(e);
function SRe(e, t, n) {
  return __XenTs_room3TopologyEngine.classifyRelationRole(e, t, n);
}
function vRe(e, t, n, r) {
  return __XenTs_room3TopologyEngine.detectTopologyClusters(e, t, n, r);
}
function ARe(e) {
  return __XenTs_room3TopologyEngine.computeNodalRelationLayer(e);
}
function xRe(e) {
  return __XenTs_room3TopologyEngine.computeTopologyFrameMetrics(e);
}
function MRe(e, t = 6) {
  return __XenTs_room3TopologyEngine.buildTopologicalRelationsSummary(e, t, eS);
}
function wRe(e) {
  return __XenTs_room3TopologyEngine.assembleRoom3Snapshot(e, eS);
}
function RRe(/** @type {{ ctx: CanvasRenderingContext2D; [own: string]: any }} */ e) {
  const {
    ctx: t,
    nodes: n,
    cursor: r,
    width: a,
    height: o,
    spatialFieldProbe: i,
    selectedResidentId: s
  } = e;
  const now = typeof performance !== "undefined" ? performance.now() : Date.now(),
    tSec = now * 0.001,
    cHsla =
      typeof __xenCosmosHsla === "function"
        ? __xenCosmosHsla
        : (h, S, L, A) => `hsla(${h},${S}%,${L}%,${A})`,
    vis = typeof __myzelCosmosView !== "undefined" ? __myzelCosmosView?.cosmos?.visual : null,
    gCx = (vis?.centroidX ?? i.gestalt?.centroidX ?? 0.5) * a,
    gCy = (vis?.centroidY ?? i.gestalt?.centroidY ?? 0.5) * o,
    pHue = vis?.primaryHue ?? Math.round(210 + (i.gestalt?.asymmetry ?? 0) * 75),
    sHue = vis?.secondaryHue ?? (pHue + 52) % 360,
    aHue = vis?.accentHue ?? (pHue + 145) % 360;
  ((t.fillStyle = "#06060b"), t.fillRect(0, 0, a, o));
  const /** @type {CanvasGradient} */ bgGrad = t.createRadialGradient(gCx, gCy, 12, gCx, gCy, Math.max(a, o) * 0.72);
  (bgGrad.addColorStop(0, cHsla(pHue, 76, 42, 0.095 + i.ball.relationTension * 0.045)),
    bgGrad.addColorStop(0.45, cHsla(sHue, 68, 26, 0.042)),
    bgGrad.addColorStop(1, "rgba(5,5,10,0)"),
    (t.fillStyle = bgGrad),
    t.fillRect(0, 0, a, o));
  (t.save(), (t.strokeStyle = cHsla(pHue, 55, 60, 0.032)), (t.lineWidth = 0.75));
  for (let ring = 1; ring <= 3; ring += 1) {
    (t.beginPath(),
      t.arc(gCx, gCy, ring * 95 + (i.gestalt?.averageDistance ?? 120) * 0.22, 0, Math.PI * 2),
      t.stroke());
  }
  t.restore();
  __NodalBallGrid.draw(t, a, o);
  __NodalBallPaint.draw(t, r, a, o, i);
  const l = new Map(i.nodeConfigs.map((d) => [d.id, d]));
  (i.nodeConfigs.forEach((d, idx) => {
    const p = p0(d.config.presetId),
      f = Math.max(36, Math.min(195, d.config.auraRadius)),
      en = Math.max(0, Math.min(1, d.energy)),
      /** @type {CanvasGradient} */ ag = t.createRadialGradient(d.x, d.y, 3, d.x, d.y, f);
    (ag.addColorStop(0, cHsla(p, 88, 64, 0.075 + en * 0.16)),
      ag.addColorStop(0.52, cHsla((p + 22) % 360, 78, 52, 0.028 + en * 0.065)),
      ag.addColorStop(1, "rgba(0,0,0,0)"),
      t.beginPath(),
      t.arc(d.x, d.y, f, 0, Math.PI * 2),
      (t.fillStyle = ag),
      t.fill(),
      t.save(),
      (t.strokeStyle = cHsla(p, 82, 66, 0.075 + en * 0.15)),
      (t.lineWidth = 0.8 + en * 0.6),
      t.setLineDash([4, 8]),
      (t.lineDashOffset = -(tSec * 10 * (idx % 2 ? 1 : -1)) % 24),
      t.beginPath(),
      t.arc(d.x, d.y, f, 0, Math.PI * 2),
      t.stroke(),
      t.restore());
    if (en > 0.03) {
      const wavePhase = (tSec * (0.65 + en * 0.6) + idx * 0.19) % 1,
        waveR = 8 + (f - 10) * wavePhase;
      (t.beginPath(),
        t.arc(d.x, d.y, waveR, 0, Math.PI * 2),
        (t.strokeStyle = cHsla(p, 90, 74, (1 - wavePhase) * (0.12 + en * 0.24))),
        (t.lineWidth = 1 + en * 1.1),
        t.stroke());
    }
  }),
    (t.strokeStyle = cHsla(pHue, 45, 75, 0.038)),
    (t.lineWidth = 0.9),
    n.forEach((d, p) => {
      n.slice(p + 1).forEach((f) => {
        const dist = Math.hypot(d.x - f.x, d.y - f.y);
        dist < 210 && (t.beginPath(), t.moveTo(d.x, d.y), t.lineTo(f.x, f.y), t.stroke());
      });
    }),
    myzelGDrawCosmos(t),
    i.ball.activeRelations.forEach((d) => {
      const p = l.get(d.nodeAId),
        f = l.get(d.nodeBId);
      if (!p || !f) return;
      const b = p0(d.presetA),
        g = p0(d.presetB),
        dh = ((g - b + 540) % 360) - 180,
        y = (b + dh * 0.5 + 360) % 360,
        x = Math.min(0.84, 0.14 + d.tension * 0.72),
        mx = (p.x + f.x) * 0.5,
        my = (p.y + f.y) * 0.5,
        pull = 0.18 + d.tension * 0.24,
        cx = mx + (r.x - mx) * pull,
        cy = my + (r.y - my) * pull;
      (t.save(),
        (t.lineCap = "round"),
        (t.strokeStyle = cHsla(y, 88, 62, x * 0.36)),
        (t.lineWidth = 3.2 + d.tension * 6.5),
        t.beginPath(),
        t.moveTo(p.x, p.y),
        t.quadraticCurveTo(cx, cy, f.x, f.y),
        t.stroke(),
        (t.strokeStyle = cHsla(y, 94, 76, x)),
        (t.lineWidth = 1 + d.tension * 2.4),
        t.beginPath(),
        t.moveTo(p.x, p.y),
        t.quadraticCurveTo(cx, cy, f.x, f.y),
        t.stroke());
      const kx = 0.25 * p.x + 0.5 * cx + 0.25 * f.x,
        ky = 0.25 * p.y + 0.5 * cy + 0.25 * f.y;
      ((t.fillStyle = cHsla((y + 28) % 360, 92, 84, Math.min(0.88, 0.24 + d.tension * 0.64))),
        t.beginPath(),
        t.arc(kx, ky, 1.8 + d.tension * 2.8, 0, Math.PI * 2),
        t.fill(),
        t.restore());
    }),
    n.forEach((d, idx) => {
      const p = !!d.residentMuted,
        A = l.get(d.residentId ?? d.label),
        M = A ? p0(A.config.presetId) : d.isCustomResident ? 42 : pHue,
        en = Math.max(0, Math.min(1, d.energy)),
        coreR = 5.2 + en * 11,
        haloR = 13 + en * 28,
        ballDist = Math.hypot(d.x - r.x, d.y - r.y),
        auraR = A ? Math.max(36, Math.min(195, A.config.auraRadius)) : 130;
      if (!p && ballDist < auraR) {
        const tether = Math.max(0, 1 - ballDist / auraR);
        (t.save(),
          (t.strokeStyle = cHsla(M, 88, 72, tether * (0.16 + en * 0.28))),
          (t.lineWidth = 0.8 + tether * 1.4),
          t.setLineDash([2, 5]),
          t.beginPath(),
          t.moveTo(r.x, r.y),
          t.lineTo(d.x, d.y),
          t.stroke(),
          t.restore());
      }
      const /** @type {CanvasGradient} */ ng = t.createRadialGradient(d.x, d.y, 1, d.x, d.y, haloR);
      (ng.addColorStop(0, cHsla(M, 92, 74, p ? 0.14 : 0.38 + en * 0.45)),
        ng.addColorStop(0.5, cHsla(M, 84, 58, p ? 0.05 : 0.14 + en * 0.22)),
        ng.addColorStop(1, "rgba(0,0,0,0)"),
        t.beginPath(),
        t.arc(d.x, d.y, haloR, 0, Math.PI * 2),
        (t.fillStyle = ng),
        t.fill());
      if (!p && (en > 0.02 || (s && (d.residentId ?? d.label) === s))) {
        const spike = 8 + en * 20,
          rot = idx * 0.35 + tSec * 0.35;
        (t.save(),
          t.translate(d.x, d.y),
          t.rotate(rot),
          (t.strokeStyle = cHsla(M, 90, 82, 0.22 + en * 0.48)),
          (t.lineWidth = 1),
          t.beginPath(),
          t.moveTo(-spike, 0),
          t.lineTo(spike, 0),
          t.moveTo(0, -spike * 0.75),
          t.lineTo(0, spike * 0.75),
          t.stroke(),
          t.restore());
      }
      (t.beginPath(),
        t.arc(d.x, d.y, coreR, 0, Math.PI * 2),
        (t.fillStyle = "#090912"),
        t.fill(),
        (t.strokeStyle = p ? "rgba(160,160,175,0.28)" : cHsla(M, 90, 70, 0.68 + en * 0.3)),
        (t.lineWidth = 1.7 + en * 0.8),
        t.stroke(),
        t.beginPath(),
        t.arc(d.x, d.y, Math.max(2.1, coreR * 0.46), 0, Math.PI * 2),
        (t.fillStyle = p ? "rgba(190,190,205,0.35)" : cHsla(M, 75, 88, 0.82 + en * 0.18)),
        t.fill(),
        s &&
          (d.residentId ?? d.label) === s &&
          (t.save(),
          (t.strokeStyle = p ? "rgba(200,200,210,0.45)" : cHsla(aHue, 92, 82, 0.85)),
          (t.lineWidth = 1.6),
          t.beginPath(),
          t.arc(d.x, d.y, coreR + 5.5, 0, Math.PI * 2),
          t.stroke(),
          t.setLineDash([3, 4]),
          t.beginPath(),
          t.arc(d.x, d.y, coreR + 9.5, 0, Math.PI * 2),
          t.stroke(),
          t.restore()));
      const lx = d.x + coreR + 7,
        ly = d.y - 12,
        effText = A ? A.config.effectLabel : d.isCustomResident ? "Custom" : "";
      (t.save(), (t.font = "600 10px monospace"));
      const w1 = t.measureText(d.label).width,
        w2 = effText ? t.measureText(effText).width * 0.9 : 0,
        bw = Math.max(w1, w2) + 10,
        bh = effText ? 23 : 14;
      ((t.fillStyle = p ? "rgba(10,10,16,0.45)" : "rgba(8,8,15,0.72)"),
        (t.strokeStyle = p ? "rgba(140,140,155,0.18)" : cHsla(M, 75, 62, 0.28 + en * 0.28)),
        (t.lineWidth = 0.8),
        t.beginPath(),
        t.roundRect ? t.roundRect(lx - 4, ly - 9, bw, bh, 4) : t.rect(lx - 4, ly - 9, bw, bh),
        t.fill(),
        t.stroke(),
        (t.fillStyle = p ? "rgba(210,210,220,0.42)" : "rgba(248,246,255,0.92)"),
        t.fillText(d.label, lx + 1, ly + 1),
        effText &&
          ((t.fillStyle = p ? "rgba(195,195,210,0.3)" : cHsla(M, 90, 76, 0.82)),
          (t.font = "9px monospace"),
          t.fillText(effText, lx + 1, ly + 11)),
        t.restore());
    }));
  const c = 15 + i.ball.voidPressure * 28 + i.ball.relationTension * 24,
    /** @type {CanvasGradient} */ bgBall = t.createRadialGradient(r.x, r.y, 2, r.x, r.y, c);
  (bgBall.addColorStop(0, cHsla(aHue, 88, 78, 0.18 + i.ball.relationTension * 0.24)),
    bgBall.addColorStop(0.55, cHsla(pHue, 82, 64, 0.06 + i.ball.voidPressure * 0.14)),
    bgBall.addColorStop(1, "rgba(0,0,0,0)"),
    t.beginPath(),
    t.arc(r.x, r.y, c, 0, Math.PI * 2),
    (t.fillStyle = bgBall),
    t.fill(),
    t.save(),
    (t.strokeStyle = cHsla(pHue, 85, 76, 0.22 + i.ball.voidPressure * 0.24)),
    (t.lineWidth = 1.1));
  const bAng = tSec * 1.8;
  (t.beginPath(),
    t.arc(r.x, r.y, c, bAng, bAng + 1.9),
    t.stroke(),
    t.beginPath(),
    t.arc(r.x, r.y, c, bAng + Math.PI, bAng + Math.PI + 1.9),
    t.stroke(),
    (t.strokeStyle = cHsla(aHue, 90, 80, 0.28 + i.ball.relationTension * 0.32)),
    t.beginPath(),
    t.arc(r.x, r.y, c * 0.64, -bAng * 1.3, -bAng * 1.3 + 2.2),
    t.stroke(),
    t.restore());
  const vLen = Math.hypot(r.vx, r.vy);
  if (vLen > 0.15) {
    const tx = r.x - r.vx * 7.5,
      ty = r.y - r.vy * 7.5,
      /** @type {CanvasGradient} */ tg = t.createLinearGradient(r.x, r.y, tx, ty);
    (tg.addColorStop(0, "rgba(255,245,252,0.75)"),
      tg.addColorStop(1, "rgba(255,230,245,0)"),
      t.save(),
      (t.strokeStyle = tg),
      (t.lineWidth = 2.6),
      (t.lineCap = "round"),
      t.beginPath(),
      t.moveTo(r.x, r.y),
      t.lineTo(tx, ty),
      t.stroke(),
      t.restore());
  }
  (t.beginPath(),
    t.arc(r.x, r.y, 6.2, 0, Math.PI * 2),
    (t.fillStyle = cHsla(aHue, 90, 82, 0.42)),
    t.fill(),
    t.beginPath(),
    t.arc(r.x, r.y, 4.2, 0, Math.PI * 2),
    (t.fillStyle = "#fff8fc"),
    t.fill());
}
/* TS-MOD-42b: Room 3 topology frame runner delegated to src/ts/runtime/room3TopologyEngine.ts */
function CRe(e) {
  return __XenTs_room3TopologyEngine.runRoom3TopologyFrame(e, eS);
}
/* TS-MOD-42a: Resident sonar-wave excitation & cooldowns delegated to src/ts/runtime/room3ResidentExcitation.ts */
const {
  RESIDENT_RING_PAD_PX: V8,
  projectResidentPoint: kRe,
  isWithinExpandingRing: AM,
  expandingRingCrossingFraction: xM,
  wrapAngleRadians: C9,
  sectorDirectionAngleRad: k9,
  prepareResidentProjectionFrame: IRe,
  createResidentCooldownStore: __xenCreateResidentCooldownStore,
  collectResidentWaveExcitations: __xenCollectResidentWaveExcitations
} = __XenTs_room3ResidentExcitation;
const j1 = __xenCreateResidentCooldownStore();
function ERe(e) {
  return __xenCollectResidentWaveExcitations({
    ...e,
    cooldownStore: j1,
    evaluateDecay: J3
  });
}
function FRe(e) {
  return CRe(e);
}
function TRe(e) {
  RRe(e);
}
function LRe(e) {
  return IRe(e);
}
function BRe(e) {
  return ERe(e);
}
function DRe(e) {
  const {
      myzelEnabled: t,
      room: n,
      tParams: r,
      bassRootMode: a,
      selectedResidentId: o,
      topologyCanvasRef: i,
      topologyDragRef: s,
      topologyRefs: l,
      myceliumSnapshotRef: c,
      constellationStateRef: d,
      topologyLoopErrorRef: p,
      topologyLastStatusRef: f,
      myzelPrimedYRef: b,
      setSystemState: g,
      resetMyzelTopologyNodes: y,
      primeMyzelFromY: x
    } = e,
    A = P.useRef(o);
  return (
    (A.current = o),
    P.useEffect(() => {
      if (!t) return;
      ((p.current = null),
        l.current.nodes.length || y(),
        (l.current.cursor =
          l.current.cursor.x || l.current.cursor.y
            ? l.current.cursor
            : { x: mu / 2, y: tc / 2, vx: 0, vy: 0 }));
      const v = (/** @type {string} */ I) => {
        f.current !== I && ((f.current = I), g(I));
      };
      let w = 0,
        R = !0;
      const k = () => {
        try {
          const I = l.current,
            E = FRe({
              nodes: I.nodes,
              cursor: I.cursor,
              params: r,
              width: mu,
              height: tc,
              targetGameHeight: ir,
              previousConstellation: d.current
            });
          ((d.current = E.constellationState),
            (c.current = E.snapshot),
            v(E.statusLine),
            t &&
              a === "auto" &&
              (n === "TOPOLOGY" || b.current === null) &&
              x(E.cursorYForGame, "topology"));
          const L = (n === "TOPOLOGY" ? i.current : null)?.getContext("2d") ?? null;
          L &&
            TRe({
              ctx: L,
              nodes: I.nodes,
              cursor: I.cursor,
              width: mu,
              height: tc,
              spatialFieldProbe: E.spatialFieldProbe,
              selectedResidentId: A.current
            });
        } catch (I) {
          const E = I instanceof Error ? I.message : String(I);
          ((p.current = E),
            console.error("[xensonar][topology-loop]", I),
            v(`Mycelium error: ${E}`));
        } finally {
          R && (w = requestAnimationFrame(k));
        }
      };
      return (
        (w = requestAnimationFrame(k)),
        () => {
          ((R = !1),
            (s.current = { nodeIndex: null, offsetX: 0, offsetY: 0 }),
            cancelAnimationFrame(w));
        }
      );
    }, [t, r, n, a]),
    {
      myzelTopologyRuntimeLoopBoundaryExtractedFromAppTsx: !0,
      ownsTopologyRafOnly: !0,
      preservesSnapshotAndCanvasContracts: !0,
      noUiChangedByBoundary: !0,
      noAudioPolicyChangedByBoundary: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
} // P3: exact preparation keys; snapshots and control objects may mutate in place.
// These models also serve other layers, so an OFF Body does not freeze them.
const __xenRoom3SnapshotKeys = __XenTs_room3TopologyEngine.ROOM3_SNAPSHOT_CACHE_KEYS;
const __xenRoom3ControlKeys = __XenTs_room3TopologyEngine.ROOM3_CONTROL_CACHE_KEYS;
function __xenPrepareRoom3Body(cache, snapshot, gate, controls, /** @type {number} */ root, /** @type {string} */ preset) {
  return __XenTs_room3TopologyEngine.prepareRoom3BodyMemoized(
    cache,
    snapshot,
    gate,
    controls,
    root,
    preset,
    { buildField: RH, buildTimbre: dH, buildModal: PH }
  );
}
function NRe(
  /** @type {Xen.Props<'nexusRefs'> & { nParamsUI: Pick<Xen.LiveParams, 'bassRootMode' | 'bassRootHz' | 'dronePreset'> }} */ e
) {
  const {
    audioCtx: t,
    nexusActive: n,
    nexusRefs: r,
    myzelEnabled: a,
    nParamsUI: o,
    myceliumSnapshotRef: i,
    myzelGateRef: s,
    room3BodyControlsRef: l,
    myzelInterpreterMixRef: c,
    myzelPrimedYRef: d,
    room3ModFieldRef: p,
    room3TimbreStateRef: f,
    room3ModalStateRef: b,
    room3BodyEnabledRef: g,
    myzelTopologyModeRef: y,
    room3BodyCurveRef: x,
    getLiveMasterBus: A
  } = e;
  return (
    P.useEffect(() => {
      if (!t || !n || !a) return;
      const M = r.current,
        /** @type {AudioContext} */ v = t,
        bodyActive = e.room3BodyEnabled !== false && e.myzelTopologyMode !== "installation";
      if (bodyActive && !M.noiseBuffer) {
        const k = v.sampleRate,
          /** @type {AudioBuffer} */ I = v.createBuffer(1, k, v.sampleRate),
          E = I.getChannelData(0);
        for (let F = 0; F < k; F += 1) E[F] = Math.random() * 2 - 1;
        M.noiseBuffer = I;
      }
      if (bodyActive && !M.room3BodyMaster) {
        x.current.pre = x.current.post = -1;
        const k = v.createBufferSource(),
          I = v.createGain(),
          E = v.createOscillator(),
          F = v.createGain(),
          L = v.createGain(),
          B = v.createGain(),
          O = v.createWaveShaper(),
          T = v.createGain(),
          _ = v.createBiquadFilter(),
          G = v.createBiquadFilter(),
          j = v.createWaveShaper(),
          N = v.createGain(),
          W = [],
          V = [];
        ((k.buffer = M.noiseBuffer),
          (k.loop = !0),
          (I.gain.value = 1e-4),
          (E.type = "square"),
          (E.frequency.value = 220),
          (F.gain.value = 1e-4),
          (L.gain.value = 1e-4),
          (B.gain.value = 1),
          (O.curve = Tx(0.18)),
          (O.oversample = globalThis.__xenOS?.(O, "4x") ?? "4x"),
          (_.type = "highpass"),
          (_.frequency.value = 120),
          (G.type = "lowpass"),
          (G.frequency.value = 4200),
          (j.curve = RP(0.18)),
          (j.oversample = globalThis.__xenOS?.(j, "4x") ?? "4x"),
          (N.gain.value = 1e-4),
          k.connect(I),
          E.connect(F),
          I.connect(L),
          F.connect(L),
          L.connect(B),
          B.connect(O));
        for (let U = 0; U < 4; U += 1) {
          const H = v.createBiquadFilter(),
            q = v.createGain();
          ((H.type = "bandpass"),
            (H.frequency.value = 220 * (1.2 + U * 0.44)),
            (H.Q.value = 3.5 + U),
            (q.gain.value = 1e-4),
            O.connect(H),
            H.connect(q),
            q.connect(T),
            W.push(H),
            V.push(q));
        }
        (T.connect(_),
          _.connect(G),
          G.connect(j),
          j.connect(N),
          N.connect(M.droneGroupBus ?? A(v, "drone")),
          k.start(),
          E.start(),
          (M.room3BodyNoiseSource = k),
          (M.room3BodyNoiseGain = I),
          (M.room3BodyPulseOsc = E),
          (M.room3BodyPulseGain = F),
          (M.room3BodyExciterGain = L),
          (M.room3BodyPreDriveGain = B),
          (M.room3BodyPreDriveShaper = O),
          (M.room3BodyToneBus = T),
          (M.room3BodyHighpass = _),
          (M.room3BodyLowpass = G),
          (M.room3BodyPostDriveShaper = j),
          (M.room3BodyMaster = N),
          (M.room3BodyModeFilters = W),
          (M.room3BodyModeGains = V));
      }
      let w = 0,
        lastModel = null,
        /** @type {boolean | null} */ lastGate = null;
      const prepared = { values: [] };
      const R = () => {
        const k = v.currentTime,
          I = i.current,
          E = a ? s.current : 0,
          F = l.current,
          L = c.current,
          B =
            o.bassRootMode === "fixed"
              ? o.bassRootHz
              : jj(d.current, r.current.cursorY, I, Qa, kx, Up, L.hybridBlend),
          C = __xenPrepareRoom3Body(prepared, I, E, F, B, o.dronePreset),
          O = C.field;
        p.current = O;
        const T = C.timbre;
        f.current = T;
        const _ = /** @type {any} */ (C.modal);
        b.current = _;
        if (!bodyActive) {
          w = requestAnimationFrame(R);
          return;
        }
        const G = !a || !g.current || y.current === "installation";
        if (lastModel === _ && lastGate === G) {
          w = requestAnimationFrame(R);
          return;
        }
        lastModel = _;
        lastGate = G;
        const j = G ? 1e-4 : _.masterGain,
          N = G ? 1e-4 : 0.55 + /** @type {any} */ (O).gateBody * 0.45;
        if (
          (M.room3BodyPulseOsc?.frequency.setTargetAtTime(_.pulseFrequency, k, 0.06),
          M.room3BodyPulseGain?.gain.setTargetAtTime(
            G ? 1e-4 : _.exciterGain * (0.72 + /** @type {any} */ (T).exciterHardness * 0.42),
            k,
            0.04
          ),
          M.room3BodyNoiseGain?.gain.setTargetAtTime(G ? 1e-4 : _.noiseGain, k, 0.04),
          M.room3BodyExciterGain?.gain.setTargetAtTime(N, k, 0.05),
          M.room3BodyPreDriveGain?.gain.setTargetAtTime(
            G ? 1 : 1 + _.preDriveAmount * 5.5,
            k,
            0.05
          ),
          M.room3BodyHighpass?.frequency.setTargetAtTime(_.highpassHz, k, 0.06),
          M.room3BodyLowpass?.frequency.setTargetAtTime(_.lowpassHz, k, 0.06),
          M.room3BodyMaster?.gain.setTargetAtTime(j, k, 0.08),
          M.room3BodyPreDriveShaper)
        ) {
          const W = _.preDriveAmount;
          Math.abs(W - x.current.pre) > 0.03 &&
            ((x.current.pre = W),
            (M.room3BodyPreDriveShaper.curve = Tx(W)),
            (M.room3BodyPreDriveShaper.oversample =
              globalThis.__xenOS?.(M.room3BodyPreDriveShaper, "4x") ?? "4x"));
        }
        if (M.room3BodyPostDriveShaper) {
          const W = _.postDriveAmount;
          Math.abs(W - x.current.post) > 0.03 &&
            ((x.current.post = W),
            (M.room3BodyPostDriveShaper.curve = RP(W)),
            (M.room3BodyPostDriveShaper.oversample =
              globalThis.__xenOS?.(M.room3BodyPostDriveShaper, "4x") ?? "4x"));
        }
        (M.room3BodyModeFilters.forEach((W, V) => {
          const U = _.modes[V] ?? _.modes[_.modes.length - 1];
          U && (W.frequency.setTargetAtTime(U.freq, k, 0.05), W.Q.setTargetAtTime(U.q, k, 0.06));
        }),
          M.room3BodyModeGains.forEach((W, V) => {
            const U = _.modes[V] ?? _.modes[_.modes.length - 1];
            U && W.gain.setTargetAtTime(G ? 1e-4 : U.gain, k, 0.05);
          }),
          (w = requestAnimationFrame(R)));
      };
      return (
        (w = requestAnimationFrame(R)),
        () => {
          cancelAnimationFrame(w);
          (__xenRetireMyzelNodes(
            v,
            [
              M.room3BodyNoiseSource,
              M.room3BodyNoiseGain,
              M.room3BodyPulseOsc,
              M.room3BodyPulseGain,
              M.room3BodyExciterGain,
              M.room3BodyPreDriveGain,
              M.room3BodyPreDriveShaper,
              M.room3BodyToneBus,
              M.room3BodyHighpass,
              M.room3BodyLowpass,
              M.room3BodyPostDriveShaper,
              M.room3BodyMaster,
              ...M.room3BodyModeFilters,
              ...M.room3BodyModeGains
            ],
            [M.room3BodyMaster]
          ),
            (M.room3BodyNoiseSource = null),
            (M.room3BodyNoiseGain = null),
            (M.room3BodyPulseOsc = null),
            (M.room3BodyPulseGain = null),
            (M.room3BodyExciterGain = null),
            (M.room3BodyPreDriveGain = null),
            (M.room3BodyPreDriveShaper = null),
            (M.room3BodyToneBus = null),
            (M.room3BodyHighpass = null),
            (M.room3BodyLowpass = null),
            (M.room3BodyPostDriveShaper = null),
            (M.room3BodyMaster = null),
            (M.room3BodyModeFilters = []),
            (M.room3BodyModeGains = []));
        }
      );
    }, [
      t,
      n,
      a,
      o.bassRootMode,
      o.bassRootHz,
      o.dronePreset,
      e.room3BodyEnabled,
      e.myzelTopologyMode
    ]),
    {
      room3BodyAudioRuntimeBoundaryExtractedFromAppTsx: !0,
      ownsCreationRafAndCleanupAsOneBody: !0,
      preservesBodyExciterInletSemantics: !0,
      preservesWarmGraphBypassSemantics: !0,
      noUiChangedByBoundary: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
}
const ORe = (e, t, n) => {
  const [r, a] = P.useState([]),
    o = P.useRef({ enabled: !0, volume: 0.22, preset: "tape_halo" });
  return (
    P.useEffect(() => {
      o.current = { enabled: e, volume: t, preset: n };
    }, [e, t, n]),
    P.useEffect(() => {
      const i = () => {
        gs()
          .then(a)
          .catch((s) => hr("samples", "wave-starter-sample-list-refresh", s));
      };
      return (
        i(),
        window.addEventListener(Kd, i),
        () => {
          window.removeEventListener(Kd, i);
        }
      );
    }, []),
    { waveStarterSampleEntries: r, waveSoundRuntimeRef: o }
  );
};
