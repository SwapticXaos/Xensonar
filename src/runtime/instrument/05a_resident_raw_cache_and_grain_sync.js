/**
 * Resident raw PCM budget/cache, live tempo-warp alignment, and grain source synchronization.
 * Sequential slice of js-010-main-bundle split from 05_timing_and_admission.js.
 */
const Xj = 32 * 1024 * 1024;
let LA = 0;
const RS = () => ({ bytes: LA, limit: Xj });
/** Takes memory from the budget; null = not enough left. @param {number} e bytes @returns {import('../../ts/live/residentVoices').MemoryLease | null} */
function Yj(e) {
  if (!Number.isSafeInteger(e) || e < 1 || LA + e > Xj) return null;
  LA += e;
  let t = !0;
  return {
    release() {
      t && ((t = !1), (LA -= e));
    }
  };
}
const xne = "xensonar-raw-resident-v1",
  Jj = 4194304,
  /** @type {WeakMap<BaseAudioContext, Promise<any>>} */ h2 = new WeakMap(),
  /** The worklet voice of each player. @type {WeakMap<object, a6>} */ su = new WeakMap(),
  /** @type {Set<a6>} */ WP = new Set(),
  /** @type {Exclude<keyof import('../../ts/live/residentVoices').LoopGrainProgram, 'tuning' | 'warp'>[]} */ Mne = [
    "mode",
    "transportAnchorSec",
    "desiredLoopDurationSec",
    "loopStartSec",
    "loopEndSec",
    "stepSec",
    "windowSec",
    "rawTargetHz",
    "entryRootHz",
    "sessionAnchorHz",
    "smoothedRootHz"
  ],
  /** @type {(keyof import('../../ts/live/residentVoices').LoopGrainProgram['tuning'])[]} */ wne = [
    "grainWindowScale",
    "grainSpacingScale",
    "jitterScale",
    "sourceDurationScale",
    "maxGrains",
    "microCutSafety",
    "microCutSearchRadiusMs",
    "sourceStartGuardMs",
    "grainTimeDitherMs",
    "grainSourceDitherMs"
  ];
let Rne = 0,
  Cne = 0;
const /** @type {WeakMap<AudioBuffer, number>} */ o4 = new WeakMap();
/** The one that has a worker running. @type {a6 | null} */
let M0 = null;
const kne = () => ({ ...RS(), preparing: M0 !== null });
/** Bytes it needs in the worklet. @param {AudioBuffer} e @param {boolean} t with LoopSampleMap */
function WF(e, t) {
  return t ? pne(e.length, e.numberOfChannels, e.sampleRate) : e.length * e.numberOfChannels * 4;
}
/** @type {import('../../ts/live/residentVoices').LoopResidentStatus} */
let w0 = { state: "stopped", reason: null, session: 0, asset: null, token: null };
const Pne = () => !0,
  Ine = 64,
  /** @type {(import('../../ts/live/residentVoices').LoopResidentEvent & { seq: number; perfMs: number })[]} */ BA = [];
/* The last attempt: reason, entry, mode, run. */
let Ene = 0,
  /** @type {string | null} */ qP = null,
  /** @type {string | null} */ QP = null,
  /** @type {import('../../ts/live/residentVoices').LoopGrainProgram['mode'] | null} */ UP = null,
  /** @type {number | null} */ KP = null,
  Zj = 0,
  e6 = 0,
  t6 = 0,
  n6 = 0;
function r6(/** @type {import('../../ts/live/residentVoices').LoopResidentEvent} */ e) {
  (BA.push({ seq: ++Ene, perfMs: clockMs(), ...e }), BA.length > Ine && BA.shift());
}
/** @param {Pick<import('../../ts/live/residentVoices').LoopPreload, 'refs' | 'entryId' | 'mode' | 'buffer' | 'ctx'>} e @param {string} t reason */
function kp(e, t) {
  const n = e.refs.tokenRef.current,
    r = t !== qP || e.entryId !== QP || e.mode !== UP || n !== KP;
  ((qP = t),
    (QP = e.entryId),
    (UP = e.mode),
    (KP = n),
    (Zj = e.buffer.length),
    (e6 = e.buffer.numberOfChannels),
    (t6 = e.buffer.sampleRate),
    (n6 = e.ctx.sampleRate),
    r &&
      r6({
        kind: "attempt",
        reason: t,
        state: w0.state,
        session: w0.session,
        token: n,
        asset: w0.asset,
        entryId: e.entryId,
        mode: e.mode
      }));
}
const Tne = () => ({
  candidateEnabled: Pne(),
  status: { ...w0 },
  lastAttemptReason: qP,
  lastAttempt: {
    entryId: QP,
    mode: UP,
    token: KP,
    bufferFrames: Zj,
    channels: e6,
    bufferSampleRate: t6,
    contextSampleRate: n6
  },
  limits: { baseMaxFrames: Jj, fragmentMaxFrames: GF, bankBytesLimit: HF },
  bankBudget: kne(),
  events: BA.map((e) => ({ ...e }))
});
function Lne(/** @type {AudioContext} */ e) {
  let t = h2.get(e);
  return (t || ((t = jF(e, fne, "Raw Resident")), h2.set(e, t), t.catch(() => h2.delete(e))), t);
}
class a6 {
  /** @param {AudioContext} t @param {import('../../ts/live/residentVoices').LoopPreload['refs']} n @param {AudioBuffer} r @param {string} a id of the material @param {boolean} [o] with LoopSampleMap */
  constructor(t, n, r, a, o = !1) {
    if (
      ((this.ctx = t),
      (this.refs = n),
      (this.buffer = r),
      (this.entryId = a),
      (this.fragment = o),
      (this.token = n.tokenRef.current),
      (this.asset = `${a}:${this.session}`),
      (this.sourceId = o4.get(r) ?? ++Cne),
      o4.set(r, this.sourceId),
      (this.reservation = Yj(WF(r, o))),
      !this.reservation)
    )
      throw new Error("bank-budget-exceeded");
    (o && (M0 = this), WP.add(this), this.status("preparing"), this.prepare());
  }
  session = ++Rne;
  token;
  asset;
  /** @type {import('../../ts/live/residentVoices').LoopResidentState} */
  state = "preparing";
  /** @type {AudioWorkletNode | null} */
  node = null;
  sourceId;
  /** @type {Worker | null} */
  worker = null;
  /** @type {{ release(): void; } | null} */
  reservation = null;
  copying = !1;
  bankSubmitted = !1;
  releasing = !1;
  sequence = 0;
  /** @type {number | null} */
  timeout = null;
  /** @type {((value: import('../../ts/live/residentVoices').LoopHandback | null) => void) | null} */
  drainResolve = null;
  /** @type {import('../../ts/live/residentVoices').LoopGrainProgram | null} */
  lastProgram = null;
  firstWindowSec = 0;
  /** @type {string | null} */
  reason = null;
  /** @type {AudioNode | null} */
  destination = null;
  /** @param {import('../../ts/live/residentVoices').LoopResidentState} t @param {string | null} [n] reason */
  status(t, n = null) {
    ((this.state = t),
      (this.reason = n),
      this.session >= w0.session &&
        (w0 = { state: t, reason: n, session: this.session, asset: this.asset, token: this.token }),
      r6({
        kind: "state",
        reason: n,
        state: t,
        session: this.session,
        token: this.token,
        asset: this.asset,
        entryId: this.entryId,
        mode: this.lastProgram?.mode ?? null
      }));
  }
  current() {
    return (
      this.refs.tokenRef.current === this.token &&
      this.state !== "stopped" &&
      this.state !== "fault"
    );
  }
  clearTimeout() {
    (this.timeout !== null && clearTimeout(this.timeout), (this.timeout = null));
  }
  /** Gives up when no answer comes. @param {string} t reason @param {number} [n] ms */
  watchdog(t, n = 1500) {
    (this.clearTimeout(), (this.timeout = setTimeout(() => this.fail(t), n)));
  }
  send(/** @type {object} */ t) {
    this.node?.port.postMessage({
      ...t,
      session: this.session,
      asset: this.asset,
      token: this.token,
      sourceId: this.sourceId
    });
  }
  async prepare() {
    try {
      if (
        (this.watchdog("worklet-preparation-timeout", 1e4), await Lne(this.ctx), !this.current())
      ) {
        this.dispose();
        return;
      }
      const t = new AudioWorkletNode(this.ctx, xne, {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        processorOptions: {
          session: this.session,
          asset: this.asset,
          token: this.token,
          sourceId: this.sourceId
        }
      });
      ((this.node = t),
        (t.onprocessorerror = () => this.fail("processorerror")),
        (t.port.onmessage = (r) => {
          const a = r.data;
          if (!(
            !a ||
            a.session !== this.session ||
            a.asset !== this.asset ||
            a.token !== this.token ||
            a.sourceId !== this.sourceId
          )) {
            if (a.type === "released" && this.releasing) {
              this.finishRelease();
              return;
            }
            if (a.type === "tail-ended" && this.state === "draining") {
              ((this.bankSubmitted = !1), this.dispose());
              return;
            }
            if (this.current())
              if (a.type === "ready" && this.state === "preparing") {
                if (
                  a.frameCount !== this.buffer.length ||
                  a.sampleRate !== this.buffer.sampleRate ||
                  a.channelCount !== this.buffer.numberOfChannels
                ) {
                  this.fail("pcm-receipt-mismatch");
                  return;
                }
                (this.clearTimeout(), this.status("ready"));
              } else if (a.type === "owned" && this.state === "arming") {
                if (a.firstWindowSec !== this.firstWindowSec) {
                  this.fail("arm-boundary-mismatch");
                  return;
                }
                (this.clearTimeout(), this.status("owned"));
              } else if (a.type === "drained" && this.state === "draining") {
                this.clearTimeout();
                const o = this.drainResolve;
                if (
                  ((this.drainResolve = null),
                  !Number.isFinite(a.nextWindowSec) ||
                    (a.smoothedRootHz !== null && !Number.isFinite(a.smoothedRootHz)) ||
                    (a.sessionAnchorHz !== null && !Number.isFinite(a.sessionAnchorHz)))
                ) {
                  (this.fail("drain-receipt-mismatch"), o?.(null));
                  return;
                }
                o?.({
                  nextSliceStart: a.nextWindowSec,
                  materialSmoothedRootHz: a.smoothedRootHz,
                  sessionAnchorHz: a.sessionAnchorHz
                });
              } else a.type === "fault" && this.fail(String(a.reason));
          }
        }),
        (this.copying = !0));
      let n;
      try {
        n = [];
        for (let r = 0; r < this.buffer.numberOfChannels; r++) {
          const a = this.buffer.getChannelData(r),
            o = new Float32Array(a.length);
          n.push(o);
          for (let i = 0; i < a.length; i += 65536) {
            if (!this.current()) {
              this.dispose();
              return;
            }
            (o.set(a.subarray(i, Math.min(a.length, i + 65536)), i),
              a.length > 262144 &&
                i + 65536 < a.length &&
                (await new Promise((s) => setTimeout(s, 0))));
          }
        }
      } finally {
        ((this.copying = !1), !this.current() && !this.bankSubmitted && this.finishRelease());
      }
      if (!this.current()) {
        this.dispose();
        return;
      }
      if (this.fragment) {
        const r = URL.createObjectURL(new Blob([dne], { type: "text/javascript" }));
        let /** @type {Worker} */ a;
        try {
          a = new Worker(r);
        } finally {
          URL.revokeObjectURL(r);
        }
        ((this.worker = a),
          this.watchdog("fragment-preparation-timeout", 1e4),
          (a.onerror = () => this.fail("fragment-worker-error")),
          (a.onmessage = (o) => {
            const i = o.data;
            if (this.worker === a) {
              if (!this.current()) {
                this.dispose();
                return;
              }
              if (!(
                !i ||
                i.session !== this.session ||
                i.token !== this.token ||
                i.asset !== this.asset ||
                i.sourceId !== this.sourceId
              )) {
                if (i.type === "fault") {
                  this.fail(String(i.reason));
                  return;
                }
                if (
                  i.type !== "prepared" ||
                  i.sampleRate !== this.buffer.sampleRate ||
                  !this.validChannels(i.channels) ||
                  !hne(i.map, this.buffer.sampleRate, this.buffer.length, this.sourceId)
                ) {
                  this.fail("fragment-receipt-mismatch");
                  return;
                }
                this.stopWorker();
                try {
                  this.submitBank(i.channels, i.map);
                } catch {
                  this.fail("fragment-bank-transfer-failed");
                }
              }
            }
          }),
          a.postMessage(
            {
              type: "prepare",
              session: this.session,
              token: this.token,
              asset: this.asset,
              sourceId: this.sourceId,
              sampleRate: this.buffer.sampleRate,
              channels: n
            },
            n.map((o) => o.buffer)
          ));
      } else this.submitBank(n, null);
    } catch (t) {
      this.current()
        ? this.fail(t instanceof Error ? t.message : "worklet-prepare-failed")
        : this.dispose();
    }
  }
  validChannels(/** @type {unknown} */ t) {
    return (
      Array.isArray(t) &&
      t.length === this.buffer.numberOfChannels &&
      t.every((n) => n instanceof Float32Array && n.length === this.buffer.length && TA(n))
    );
  }
  /** @param {Float32Array[]} t @param {import('../../ts/live/residentVoices').LoopSampleMap | null} n */
  submitBank(t, n) {
    const r = t.map((a) => a.buffer);
    (n &&
      r.push(
        n.amp.buffer,
        n.slope.buffer,
        n.energy.buffer,
        n.peak.buffer,
        n.base.buffer,
        n.cross.buffer
      ),
      this.watchdog("missing-pcm-receipt"),
      (this.bankSubmitted = !0));
    try {
      /** @type {AudioWorkletNode} */ (this.node).port.postMessage(
        {
          type: "load",
          session: this.session,
          asset: this.asset,
          token: this.token,
          sourceId: this.sourceId,
          sampleRate: this.buffer.sampleRate,
          channels: t,
          map: n
        },
        r
      );
    } catch (a) {
      throw ((this.bankSubmitted = !1), a);
    }
  }
  stopWorker() {
    (this.worker &&
      ((this.worker.onmessage = null),
      (this.worker.onerror = null),
      this.worker.terminate(),
      (this.worker = null)),
      M0 === this && (M0 = null));
  }
  finishRelease() {
    if (this.__f49ReleaseTimer != null) {
      clearTimeout(this.__f49ReleaseTimer);
      this.__f49ReleaseTimer = null;
    }
    this.copying ||
      (this.reservation?.release(),
      (this.reservation = null),
      this.node && ((this.node.port.onmessage = null), this.node.port.close(), (this.node = null)),
      WP.delete(this));
  }
  arm(/** @type {import('../../ts/live/residentVoices').LoopGrainProgram} */ t, /** @type {number} */ n, /** @type {AudioNode} */ r) {
    return this.state !== "ready" || !this.current()
      ? !1
      : ((this.lastProgram = t),
        (this.firstWindowSec = n),
        (this.destination = r),
        /** @type {AudioWorkletNode} */ (this.node).connect(r),
        this.status("arming"),
        this.watchdog("missing-arm-receipt"),
        this.send({ type: "arm", program: t, firstWindowSec: n, sequence: ++this.sequence }),
        !0);
  }
  update(/** @type {import('../../ts/live/residentVoices').LoopGrainProgram} */ t) {
    if ((this.state !== "owned" && this.state !== "arming") || !this.current()) return;
    const n = this.lastProgram;
    (n &&
      Mne.every((r) => n[r] === t[r]) &&
      wne.every((r) => n.tuning[r] === t.tuning[r]) &&
      __xenLiveTempoWarpSame(n.warp, t.warp)) ||
      ((this.lastProgram = t), this.send({ type: "state", program: t, sequence: ++this.sequence }));
  }
  /** @returns {Promise<import('../../ts/live/residentVoices').LoopHandback | null>} */
  drain() {
    return this.state !== "owned" && this.state !== "arming"
      ? (this.dispose(), Promise.resolve(null))
      : (this.status("draining"),
        new Promise((/** @type {(value: import('../../ts/live/residentVoices').LoopHandback | null) => void} */ t) => {
          ((this.drainResolve = t),
            this.watchdog("missing-drain-receipt"),
            this.send({ type: "drain" }));
        }));
  }
  fail(/** @type {string} */ t) {
    this.state === "stopped" || this.state === "fault" || (this.dispose(), this.status("fault", t));
  }
  dispose() {
    (this.clearTimeout(),
      this.stopWorker(),
      this.state !== "fault" && this.status("stopped", this.reason));
    const t = this.drainResolve;
    if (((this.drainResolve = null), t?.(null), this.node)) {
      this.node.onprocessorerror = null;
      try {
        this.node.disconnect();
      } catch {}
      if (this.bankSubmitted) {
        if (!this.releasing) {
          this.releasing = !0;
          try {
            this.send({ type: "stop" });
          } catch {}
        }
        if (this.ctx.state === "closed") this.finishRelease();
        else if (this.__f49ReleaseTimer == null)
          this.__f49ReleaseTimer = setTimeout(() => {
            this.__f49ReleaseTimer = null;
            this.finishRelease();
          }, 1500);
        return;
      }
      try {
        this.send({ type: "stop" });
      } catch {}
    }
    this.finishRelease();
  }
}
/** "supported" or the reason why not. @param {Pick<import('../../ts/live/residentVoices').LoopPreload, 'mode' | 'eligible' | 'ctx' | 'buffer'>} e */
function o6(e) {
  const t = e.mode === "fragment";
  return e.eligible
    ? e.ctx.audioWorklet
      ? typeof AudioWorkletNode != "function"
        ? "audio-worklet-node-unavailable"
        : e.ctx.sampleRate < 32e3 || e.ctx.sampleRate > 192e3
          ? "context-sample-rate-unsupported"
          : e.buffer.numberOfChannels < 1 || e.buffer.numberOfChannels > 2
            ? "channel-count-unsupported"
            : e.buffer.length < 2 || e.buffer.length > (t ? GF : Jj)
              ? "buffer-frame-count-unsupported"
              : e.buffer.sampleRate < 8e3 || e.buffer.sampleRate > 192e3
                ? "buffer-sample-rate-unsupported"
                : t && typeof Worker != "function"
                  ? "fragment-worker-unavailable"
                  : "supported"
      : "audio-worklet-unavailable"
    : "not-eligible";
}
function Bne(/** @type {import('../../ts/live/residentVoices').LoopPreload} */ e) {
  let t = su.get(e.refs);
  t && t.token !== e.refs.tokenRef.current && (su.delete(e.refs), t.dispose(), (t = void 0));
  const n = e.mode === "fragment",
    r = o6(e);
  if ((kp({ ...e, mode: e.mode }, r), r !== "supported")) return !1;
  const a =
    t &&
    t.token === e.refs.tokenRef.current &&
    t.buffer === e.buffer &&
    t.ctx === e.ctx &&
    t.entryId === e.entryId &&
    (!n || t.fragment);
  return t
    ? !!a
    : n && M0
      ? (kp({ ...e, mode: e.mode }, "fragment-preparation-busy"), !1)
      : RS().bytes + WF(e.buffer, n) > HF
        ? (kp({ ...e, mode: e.mode }, "bank-budget-exceeded"), !1)
        : ((t = new a6(e.ctx, e.refs, e.buffer, e.entryId, n)), su.set(e.refs, t), !0);
} /* LIVE-TEMPO-01: the RFL program carries the tempo-map warp; it is re-sent only when the map really changed (not every tick) */
/** @param {import('../../ts/runtime/grainSyncAndDiagnostics').LiveTempoWarpLike | null | undefined} a @param {import('../../ts/runtime/grainSyncAndDiagnostics').LiveTempoWarpLike | null | undefined} b */
function __xenLiveTempoWarpSame(a, b) {
  return __XenTs_grainSyncAndDiagnostics.isLiveTempoWarpSame(a, b);
}
/** Lets the worklet play the loop. `handled` = it does; otherwise the caller goes on at `resume`.
    @param {import('../../ts/live/residentVoices').LoopWindowRequest} e @returns {Promise<{ handled: boolean; resume: import('../../ts/live/residentVoices').LoopHandback | null }>} */
async function Nne(e) {
  let t = su.get(e.refs);
  t && t.token !== e.refs.tokenRef.current && (su.delete(e.refs), t.dispose(), (t = void 0));
  const n = e.program.mode === "fragment";
  let r = o6({ ctx: e.ctx, buffer: e.buffer, eligible: e.eligible, mode: e.program.mode });
  r === "supported" && !Ane(e.program) && (r = "invalid-program");
  const a = r === "supported";
  kp({ ...e, mode: e.program.mode }, r);
  const o = !t || t.destination === null || t.destination === e.destination,
    i =
      t &&
      t.token === e.refs.tokenRef.current &&
      t.buffer === e.buffer &&
      t.ctx === e.ctx &&
      t.entryId === e.entryId &&
      (!n || t.fragment) &&
      o;
  if (t && (!a || !i))
    return (
      a && !i && kp({ ...e, mode: e.program.mode }, "identity-replacement-drain"),
      su.delete(e.refs),
      { handled: !1, resume: await t.drain() }
    );
  if (!a) return { handled: !1, resume: null };
  if (!t) {
    if (n && M0)
      return (
        kp({ ...e, mode: e.program.mode }, "fragment-preparation-busy"),
        { handled: !1, resume: null }
      );
    if (RS().bytes + WF(e.buffer, n) > HF)
      return (
        kp({ ...e, mode: e.program.mode }, "bank-budget-exceeded"),
        { handled: !1, resume: null }
      );
    ((t = new a6(e.ctx, e.refs, e.buffer, e.entryId, n)), su.set(e.refs, t));
  }
  return (
    t.state === "ready" ? t.arm(e.program, e.firstWindowSec, e.destination) : t.update(e.program),
    { handled: t.state === "arming" || t.state === "owned", resume: null }
  );
} // Optional waveform alignment for clients that continuously stretch source time.
// The native RFL grain renderer remains shared; ordinary RFL plans are unchanged.
/* TS-MOD-39: Grain alignment, streaming grain solver, rate policy, micro-cut safety & granular planner delegated to src/ts/runtime/grainSyncAndDiagnostics.ts */
/** @param {AudioBuffer} buffer @param {number} desiredSec @param {number} referenceSec @param {number} maxStartSec @param {number} sourceSpanSec */
function __xenAlignGrainSource(buffer, desiredSec, referenceSec, maxStartSec, sourceSpanSec) {
  return __XenTs_grainSyncAndDiagnostics.alignGrainSourcePosition(
    buffer,
    desiredSec,
    referenceSec,
    maxStartSec,
    sourceSpanSec
  );
}
const $P = __XenTs_grainSyncAndDiagnostics.GRAIN_HANN_WINDOW_160;
function One(/** @type {Parameters<typeof __XenTs_grainSyncAndDiagnostics.computeStreamingGrainGeometry>[0]} */ e) {
  return __XenTs_grainSyncAndDiagnostics.computeStreamingGrainGeometry(e);
}
function i6(/** @type {import('../../ts/runtime/grainSyncAndDiagnostics').StreamingGrainPlanInput} */ e) {
  return __XenTs_grainSyncAndDiagnostics.createStreamingGrainPlan(e);
}
/** @param {import('../../ts/runtime/grainSyncAndDiagnostics').StreamingGrainPlan} e @param {number} t number of the grain @param {import('../../ts/runtime/grainSyncAndDiagnostics').StreamingGrainStep} n is filled in @param {Parameters<typeof __XenTs_grainSyncAndDiagnostics.solveStreamingGrainStep>[3] | null} r finds a cut without a click */
function _ne(e, t, n, r) {
  return __XenTs_grainSyncAndDiagnostics.solveStreamingGrainStep(e, t, n, /** @type {Parameters<typeof __XenTs_grainSyncAndDiagnostics.solveStreamingGrainStep>[3]} */ (r));
}
function zne(e, t, /** @type {import('../../ts/runtime/grainSyncAndDiagnostics').StreamingGrainPlan} */ n, r, a, o, i) {
  return __XenTs_grainSyncAndDiagnostics.fillStreamingGrainEnvelope(e, t, n, r, a, o, i);
}
const s6 = __XenTs_grainSyncAndDiagnostics.GRAIN_HANN_WINDOW_160,
  qF = __XenTs_grainSyncAndDiagnostics.BOUNDED_MIN_RATE,
  QF = __XenTs_grainSyncAndDiagnostics.BOUNDED_MAX_RATE,
  jne = __XenTs_grainSyncAndDiagnostics.OPEN_MUSICAL_MIN_RATE,
  Gne = __XenTs_grainSyncAndDiagnostics.OPEN_MUSICAL_MAX_RATE;
/** @param {number} e @param {import('../../ts/runtime/grainSyncAndDiagnostics').PlaybackRatePolicy} t */
function jx(e, t) {
  return __XenTs_grainSyncAndDiagnostics.clampPlaybackRateByPolicy(e, t);
}
function UF(/** @type {import('../../ts/runtime/grainSyncAndDiagnostics').ElasticPitchRateInput} */ e) {
  return __XenTs_grainSyncAndDiagnostics.resolveElasticPitchRate(e);
}
/** @param {AudioBuffer} e @param {number} t sample */
function M1(e, t) {
  return __XenTs_grainSyncAndDiagnostics.sampleBufferMonoAt(e, t);
}
function Hne(/** @type {AudioBuffer} */ e) {
  return __XenTs_grainSyncAndDiagnostics.analyzeBufferMicroCutEnvelope(e);
}
function zd(e, t) {
  return __XenTs_grainSyncAndDiagnostics.scoreProximityToZero(e, t);
}
function Vne(e, t, n, r) {
  return __XenTs_grainSyncAndDiagnostics.scoreMicroCutCoarseHop(e, t, n, r);
}
function Wne(e, t, n, r) {
  return __XenTs_grainSyncAndDiagnostics.scoreMicroCutFineSample(e, t, n, r);
}
function KF(/** @type {Parameters<typeof __XenTs_grainSyncAndDiagnostics.findSafeMicroCutSec>[0]} */ e) {
  return __XenTs_grainSyncAndDiagnostics.findSafeMicroCutSec(e);
}
function qne(/** @type {Parameters<typeof __XenTs_grainSyncAndDiagnostics.applySourceStartGuardSec>[0]} */ e) {
  return __XenTs_grainSyncAndDiagnostics.applySourceStartGuardSec(e);
}
function l6(e, t, n, r, a = "bounded") {
  return __XenTs_grainSyncAndDiagnostics.computeGranularGeometry(e, t, n, r, a);
}
function XP(/** @type {import('../../ts/runtime/grainSyncAndDiagnostics').GranularSequencePlanInput} */ e) {
  return __XenTs_grainSyncAndDiagnostics.planGranularSequence(e);
} /* P9-C3: a fallback plan can outlive its lead while awaiting a native owner.
   Drop past grains at the final audio boundary; never fold them onto now.
   Equality remains valid for offline rendering and immediate zero-time attacks. */
/** Starts the grains of a plan as nodes. @param {Xen.SoundRequest & { buffer: AudioBuffer; plan: Pick<import('../../ts/runtime/grainSyncAndDiagnostics').GranularSequencePlan, 'safeRate' | 'grains'> & { lateSkippedGrains?: number }; noteEnd: number }} e */
function c6(e) {
  const { ctx: t, destination: n, buffer: r, plan: a, noteEnd: o } = e;
  if (t.state === "closed") return;
  let i = 0,
    late = 0;
  for (const s of a.grains) {
    if (s.when < t.currentTime) {
      late++;
      continue;
    }
    const l = t.createBufferSource();
    ((l.buffer = r), l.playbackRate.setValueAtTime(a.safeRate, s.when));
    const c = t.createGain();
    (c.gain.setValueCurveAtTime(s6, s.when, s.actualGrainOut),
      l.connect(c),
      c.connect(n),
      l.start(s.when, s.srcStart, s.bufferDurationArg));
    const d = Math.min(o + 0.03, s.when + s.actualGrainOut + 0.02);
    (l.stop(d),
      e.registerGrain
        ? e.registerGrain({
            source: l,
            auxiliaries: [c],
            cleanupDelayMs: Math.max(0, (d - t.currentTime + 0.12) * 1e3)
          })
        : (e.registerNode?.(l), e.registerNode?.(c)),
      (i += 1));
  }
  (e.pressureSource &&
    i > 0 &&
    (ea(e.pressureSource, "buffer-source-start", i), ea(e.pressureSource, "gain-node-create", i)),
    e.pressureSource &&
      (a.lateSkippedGrains ?? 0) + late > 0 &&
      ea(e.pressureSource, "late-grain-dropped", (a.lateSkippedGrains ?? 0) + late));
}
/** Plans and starts them. @param {Omit<import('../../ts/runtime/grainSyncAndDiagnostics').GranularSequencePlanInput, 'currentTime'> & Xen.SoundRequest & { buffer: AudioBuffer }} e */
function Qne(e) {
  const t = XP({
    buffer: e.buffer,
    currentTime: e.ctx.currentTime,
    noteStart: e.noteStart,
    noteEnd: e.noteEnd,
    nominalDur: e.nominalDur,
    safeOffsetSec: e.safeOffsetSec,
    sliceDurationSec: e.sliceDurationSec,
    playbackRate: e.playbackRate,
    quality: e.quality,
    tuning: e.tuning,
    minimumScheduleLeadSec: e.minimumScheduleLeadSec,
    ratePolicy: e.ratePolicy
  });
  c6({
    ctx: e.ctx,
    destination: e.destination,
    buffer: e.buffer,
    plan: t,
    noteEnd: e.noteEnd,
    registerNode: e.registerNode,
    pressureSource: e.pressureSource
  });
}
/** @param {ArrayLike<number>} e @param {number} t 0…1 */
function Une(e, t) {
  return __XenTs_grainSyncAndDiagnostics.sampleCurveLinear(e, t);
}
/** @param {import('../../ts/runtime/localFieldCurves').LocalFieldState} e @param {number} t 0…1 @param {ArrayLike<number>} n */
function u6(e, t, n) {
  return __XenTs_grainSyncAndDiagnostics.sampleLocalFieldCurveClamped(e, t, n);
}
function Kne(/** @type {Xen.SoundRequest} */ e) {
  const {
      ctx: t,
      destination: n,
      buffer: r,
      noteStart: a,
      noteEnd: o,
      nominalDur: i,
      safeOffsetSec: s,
      sliceDurationSec: l,
      basePlaybackRate: c,
      fields: d,
      quality: p
    } = e,
    f = e.registerNode ?? null,
    b = e.ratePolicy ?? "bounded",
    { safeRate: g, grainDurOut: y, grainSpacing: x, jitterRatio: A } = l6(c, i, p, void 0, b),
    M = Math.max(12, Math.ceil(i / Math.max(0.012, x))),
    v = Math.max(s, s + l - Math.max(0.02, y * g * 1.4)),
    w = Math.max(0, v - s),
    R = d.map((k) => ({ field: k, curve: gc(k, 144).resolved }));
  for (let k = 0; k < M; k += 1) {
    const I = M <= 1 ? 0 : k / Math.max(1, M - 1),
      E = a + Math.min(i, k * x);
    if (E >= o - 0.003) break;
    let F = 0;
    R.forEach(({ field: V, curve: U }) => {
      F += vS(u6(V, I, U));
    });
    const L = c * Math.pow(2, F / 12),
      B = b === "open-musical" ? jx(L, b) : clampNumLo(L, qF, QF),
      O = Math.sin((k + 1) * 1.618) * y * B * A,
      T = clampNumLo(s + w * I + O, s, v),
      _ = KF({
        buffer: r,
        requestedSec: T,
        minSec: s,
        maxSec: v,
        searchRadiusSec: p === "fragment" ? 0.004 : 0.006
      }),
      G = t.createBufferSource();
    ((G.buffer = r), G.playbackRate.setValueAtTime(B, E));
    const j = t.createGain(),
      N = Math.max(0.012, Math.min(y, o - E));
    (j.gain.setValueCurveAtTime(s6, E, N), G.connect(j), j.connect(n));
    const W = Math.max(0.012, Math.min(r.duration - _, N * B * 1.15));
    (G.start(E, _, W), G.stop(Math.min(o + 0.03, E + N + 0.02)), f?.(G), f?.(j));
  }
}
/** Writes the drawn fades into the gain. @param {GainNode} e @param {any[]} t fields as stored @param {number} n start @param {number} r duration @param {number} a end */
function $F(e, t, n, r, a) {
  const o = /** @type {import('../../ts/runtime/localFieldCurves').LocalFieldState[]} */ (t
    .map((f) => (f ? $p(Zr(f), "dynamic-fade") : null))
    .filter((f) => !!f && f.enabled && !f.bypassed));
  if (!o.length) return;
  const i = Math.max(0.01, r),
    s = 128,
    l = o.map((f) => ({ field: f, curve: gc(f, s).resolved })),
    c = new Float32Array(s);
  for (let f = 0; f < s; f += 1) {
    const b = f / Math.max(1, s - 1);
    let g = 1;
    (l.forEach(({ field: y, curve: x }) => {
      g *= IF(u6(y, b, x));
    }),
      (c[f] = g));
  }
  const d = c[0] ?? 1,
    p = c[c.length - 1] ?? d;
  (e.gain.setValueAtTime(d, n),
    e.gain.setValueCurveAtTime(c, n, i),
    e.gain.setValueAtTime(p, n + r),
    e.gain.setValueAtTime(p, a));
}
/** @param {ArrayLike<number>} e @param {number} t 0…1 */
function d6(e, t) {
  return __XenTs_grainSyncAndDiagnostics.sampleCurveUnitLinear(e, t);
}
/** @param {import('../../ts/runtime/localFieldCurves').LocalFieldState} e @param {ArrayLike<number>} t @param {number} n 0…1 */
function m6(e, t, n) {
  return __XenTs_grainSyncAndDiagnostics.sampleLocalFieldCurveMasked(e, t, n);
}
/** null = off or not there. @param {any} e field as stored @param {import('../../ts/runtime/localFieldCurves').LocalFieldInterpreterKind} t */
function Aw(e, t) {
  if (!e) return null;
  const n = $p(Zr(e), t);
  return n.enabled && !n.bypassed ? n : null;
}
function XF(/** @type {any} */ e, t = 96) {
  const n = Aw(e, "pitch-elastic");
  if (!n) return null;
  const r = gc(n, Math.max(32, t)).resolved,
    a = new Float32Array(Math.max(32, t));
  for (let o = 0; o < a.length; o += 1) {
    const i = a.length <= 1 ? 0 : o / Math.max(1, a.length - 1);
    a[o] = vS(m6(n, r, i));
  }
  return a;
}
/** Writes the drawn pitch into a detune. @param {AudioParam} e @param {any} t field as stored @param {number} n start @param {number} r duration */
function $ne(e, t, n, r) {
  if (!e || r <= 0.01) return;
  const a = XF(t, 96);
  if (!a || a.length < 2) return;
  const o = new Float32Array(a.length);
  for (let i = 0; i < a.length; i += 1) o[i] = a[i] * 100;
  try {
    (e.cancelScheduledValues(n),
      e.setValueAtTime(0, n),
      e.setValueCurveAtTime(o, n, Math.max(0.012, r)));
  } catch {
    e.setValueAtTime(o[0] ?? 0, n);
  }
}
/** @param {any} e @param {import('../../ts/runtime/localFieldCurves').LocalFieldInterpreterKind} t */
function Xne(e, t) {
  const n = Aw(e, t);
  return n ? [n] : [];
}
function Yne(/** @type {any[]} */ e) {
  return e
    .map((t) => Aw(t, "dynamic-fade"))
    .filter((t) => !!t)
    .map((t) => ({
      start: clampNum(t.range.startRatio, 0, 1),
      end: clampNum(t.range.endRatio, 0, 1),
      curve: gc(t, 96).resolved
    }));
}
/** Gain of all fades at one position. @param {{ start: number; end: number; curve: ArrayLike<number> }[]} e @param {number} t 0…1 */
function Jne(e, t) {
  const n = clampNum(t, 0, 1);
  let r = 1;
  for (const a of e) {
    const o =
      n < a.start || n > a.end
        ? 0
        : d6(a.curve, clampNum((n - a.start) / Math.max(1e-4, a.end - a.start), 0, 1));
    r *= IF(o);
  }
  return r;
}
/** Drawn value by position. @param {any} e @param {import('../../ts/runtime/localFieldCurves').LocalFieldInterpreterKind} t @returns {(position: number) => number} */
function w1(e, t) {
  const n = Aw(e, t);
  if (!n) return (a) => 0;
  const r = gc(n, 144).resolved;
  return (a) => m6(n, r, a);
}
const s4 = new WeakMap(),
  Zne = new Set();
let ere = null;
const tre = () => !1,
  nre = () => ({
    enabled: tre(),
    bankBudget: RS(),
    preparing: ere !== null,
    banks: [...Zne].map((e) => ({
      session: e.session,
      state: e.state,
      reason: e.reason,
      notes: e.claims.size,
      reserved: e.reserved,
      connected: e.state === "ready" && e.destination !== null
    }))
  });
function rre(/** @type {AudioContext} */ e, t, n) {
  return !1;
}
const ore = `var B=Object.defineProperty;var w=(t,s,n)=>s in t?B(t,s,{enumerable:!0,configurable:!0,writable:!0,value:n}):t[s]=n;var i=(t,s,n)=>w(t,typeof s!="symbol"?s+"":s,n);var e={version:0,id:1,routes:2,start:3,peakAt:4,releaseAt:5,stop:6,floor:7,peak:8,attackSlope:9,mode:10,decayFactor:11,floorAt:12,decaySeed:13,phaseStep:14,table:15,filters:16,cost:17,sentFrame:18,coefficients:20};function T(t){return t instanceof Float32Array&&t.length===782718&&t.byteOffset===0&&t.buffer.byteLength===3130872}function g(t){if(t.length!==40||t[e.version]!==1)return!1;for(let s=0;s<t.length;s++)if(!Number.isFinite(t[s]))return!1;return Number.isSafeInteger(t[e.id])&&t[e.id]>0&&Number.isInteger(t[e.routes])&&t[e.routes]>0&&t[e.routes]<2**16&&t[e.start]>=0&&t[e.peakAt]>t[e.start]&&t[e.releaseAt]>=t[e.peakAt]&&t[e.stop]>t[e.releaseAt]&&t[e.stop]-t[e.start]<=192e3*5&&t[e.floor]>0&&t[e.floor]<=t[e.peak]&&t[e.peak]<=4&&(t[e.mode]===1||t[e.mode]===2)&&t[e.decayFactor]>0&&t[e.decayFactor]<=1&&t[e.floorAt]>=t[e.releaseAt]&&t[e.floorAt]<=t[e.stop]&&t[e.phaseStep]>0&&t[e.phaseStep]<.5&&Number.isInteger(t[e.table])&&t[e.table]>=0&&t[e.table]%2049===0&&t[e.table]+2049<=782718&&Number.isInteger(t[e.filters])&&t[e.filters]>=1&&t[e.filters]<=3&&t[e.cost]===t[e.filters]}var b=class{constructor(s){this.sampleRate=s;i(this,"bank",null);i(this,"records",Array.from({length:64},()=>new Float64Array(40)));i(this,"states",Array.from({length:64},()=>new Float64Array(6)));i(this,"phases",new Float64Array(64));i(this,"decay",new Float64Array(64));i(this,"decaying",new Uint8Array(64));i(this,"active",new Uint8Array(64));i(this,"cutActive",new Uint8Array(64));i(this,"cutRemaining",new Uint16Array(64));i(this,"cutFadeLength",Math.max(96,Math.round(s*.004)));i(this,"scratch",new Float32Array(512));i(this,"activeCount",0);i(this,"filterCost",0);i(this,"lastCommand",0);i(this,"renderFrame",0);i(this,"expectedContextFrame",null);i(this,"fault",null);i(this,"onEnded",()=>{})}load(s){return this.bank||!T(s)?!1:(this.bank=s,!0)}arm(s,n){if(!this.bank||this.fault)return"not-ready";if(!g(s)||s[e.stop]-s[e.start]>this.sampleRate*5)return"record";if(s[e.id]<=this.lastCommand)return"duplicate";if(this.lastCommand=s[e.id],Math.ceil(s[e.start])<n)return"late-attack";if(this.activeCount>=64||this.filterCost+s[e.cost]>96)return"pool-full";for(let o=0;o<this.active.length;o++)if(!this.active[o]){let a=this.records[o];a.set(s);let c=this.renderFrame-n;return a[e.start]+=c,a[e.peakAt]+=c,a[e.releaseAt]+=c,a[e.stop]+=c,a[e.floorAt]+=c,this.states[o].fill(0),this.phases[o]=0,this.decaying[o]=0,this.decay[o]=a[e.decaySeed],this.cutActive[o]=0,this.cutRemaining[o]=0,this.active[o]=1,this.activeCount++,this.filterCost+=a[e.cost],null}return"pool-full"}finish(s,n){this.active[s]&&(this.active[s]=0,this.cutActive[s]=0,this.cutRemaining[s]=0,this.activeCount--,this.filterCost-=this.records[s][e.cost],this.onEnded(this.records[s][e.id],n))}cut(t){for(let n=0;n<this.active.length;n++)if(this.active[n]&&this.records[n][e.id]===t){if(this.cutActive[n])break;if(this.records[n][e.start]>this.renderFrame){this.finish(n,"key-up-cut");break}this.cutActive[n]=1,this.cutRemaining[n]=this.cutFadeLength;break}}resetVoices(s){for(let n=0;n<this.active.length;n++)this.finish(n,s)}stop(s="stop"){this.resetVoices(s),this.bank=null}render(s,n){/* LIVE-GF-01: indexed loops only; closures/iterators here allocated ~2.3 KB per quantum (GC on the audio thread) */for(let l=0;l<n.length;l++){let r=n[l];for(let q=0;q<r.length;q++)r[q].fill(0)}let o=n[0]?.[0]?.length??0;if(!o)return;let bad=o>512;for(let l=0;l<n.length&&!bad;l++){let r=n[l];for(let q=0;q<r.length;q++)if(r[q].length!==o){bad=!0;break}}if(bad){this.fault="quantum",this.stop("fault");return}if(this.expectedContextFrame!==null&&s!==this.expectedContextFrame){let l=s-this.expectedContextFrame;this.activeCount&&Math.abs(l)>Math.ceil(this.sampleRate*.05)&&this.resetVoices("clock-reset")}this.expectedContextFrame=s+o;let a=this.renderFrame;if(this.renderFrame+=o,!this.bank||this.fault||this.activeCount===0)return;let c=this.bank;for(let l=0;l<this.active.length;l++){if(!this.active[l])continue;let r=this.records[l],m=this.states[l],L=Math.max(0,Math.ceil(r[e.start])-a),C=Math.min(o,Math.ceil(r[e.stop])-a);if(C<=0){this.finish(l,"ended");continue}if(L>=C)continue;let P=this.phases[l],_=this.decay[l],S=r[e.table],x=r[e.phaseStep],O=r[e.filters];for(let p=L;p<C;p++){let E=a+p,h=P*2048,I=h|0,N=h-I,A=c[S+I]+(c[S+I+1]-c[S+I])*N;P+=x,P>=1&&(P-=1);for(let u=0;u<O;u++){let f=e.coefficients+u*5,R=u*2,M=r[f]*A+m[R];m[R]=r[f+1]*A-r[f+3]*M+m[R+1],m[R+1]=r[f+2]*A-r[f+4]*M,A=Math.fround(M)}let y;if(E<r[e.peakAt]?y=r[e.floor]+(E-r[e.start])*r[e.attackSlope]:E<r[e.releaseAt]?y=r[e.peak]:(this.decaying[l]=1,y=r[e.mode]===2&&E>=r[e.floorAt]?r[e.floor]:_,_=r[e.mode]===1?r[e.floor]+(_-r[e.floor])*r[e.decayFactor]:_*r[e.decayFactor]),A*=y,this.cutActive[l]&&(this.cutRemaining[l]>0?(A*=this.cutRemaining[l]/this.cutFadeLength,this.cutRemaining[l]--):A=0),!Number.isFinite(A)){this.fault="nonfinite-render",this.stop("fault");for(let u of n)for(let f of u)f.fill(0);return}this.scratch[p]=A}this.phases[l]=P,this.decay[l]=_;let v=r[e.routes],k=0;for(;v;){if(v&1){let p=n[k];if(p)for(let q=0;q<p.length;q++){let E=p[q],W=this.scratch;for(let h=L;h<C;h++)E[h]+=W[h]}}v>>>=1,k++}this.cutActive[l]&&this.cutRemaining[l]===0?this.finish(l,"key-up-cut"):a+o>=Math.ceil(r[e.stop])&&this.finish(l,"ended")}}};var F=class extends AudioWorkletProcessor{constructor(n){super(n);i(this,"core",new b(sampleRate));i(this,"session");i(this,"stopped",!1);i(this,"ready",!1);i(this,"faultSent",!1);this.session=n?.processorOptions?.session,this.core.onEnded=(o,a)=>this.send({type:"ended",id:o,reason:a}),this.port.onmessage=o=>{let a=o.data;if(!(!a||a.session!==this.session||this.stopped)){if(a.type==="stop"){this.stopped=!0,this.ready=!1,this.core.stop(),this.port.onmessage=null,this.send({type:"released"});return}if(a.type==="load"&&!this.ready&&T(a.bank))this.ready=this.core.load(a.bank),this.ready&&this.send({type:"ready"});else if(a.type==="cut"&&this.ready&&Number.isSafeInteger(a.id)&&a.id>0)this.core.cut(a.id);else if(a.type==="arm"&&a.record instanceof ArrayBuffer&&a.record.byteLength===320){let c=new Float64Array(a.record),l=c[e.id],r=this.ready?this.core.arm(c,currentFrame):"not-ready";this.send({type:"consumed",id:l,reason:r==="duplicate"?"duplicate":r,record:a.record},[a.record])}}}}send(n,o=[]){this.port.postMessage({...n,session:this.session},o)}process(n,o){if(this.stopped)return!1;try{this.core.render(currentFrame,o)}catch{this.core.fault="render-error",this.core.stop("fault");for(let a of o)for(let c of a)c.fill(0)}return this.core.fault&&!this.faultSent&&(this.faultSent=!0,this.ready=!1,this.send({type:"fault",reason:this.core.fault})),!0}};registerProcessor("xensonar-particle-resident-v1",F);export{F as ParticleResidentProcessor};
`,
  ire = `"use strict";(()=>{function A(){let o=new Float32Array(782718),s=[new Float64Array(2048),new Float64Array(2048),new Float64Array(2048)];for(let e=0;e<2048;e++)o[e]=Math.sin(e/2048*2*Math.PI);o[2048]=0;for(let e=1;e<=127;e++){let n=[e%2?4/(e*Math.PI):0,(e%2?1:-1)*2/(e*Math.PI),e%2?8*(e%4===1?1:-1)/(Math.PI*e)**2:0];for(let a=0;a<2048;a++){let r=Math.sin(2*Math.PI*e*a/2048);for(let t=0;t<3;t++)s[t][a]+=r*n[t],o[(1+t*127+e-1)*2049+a]=s[t][a]}}for(let e=0;e<3;e++){let n=0;for(let t=0;t<2048;t++)n=Math.max(n,Math.abs(s[e][t]));let a=(1+e*127)*2049,r=a+127*2049;for(let t=a;t<r;t++)o[t]/=n}return o}self.onmessage=o=>{let s=o.data;if(!(s?.type!=="prepare"||!Number.isSafeInteger(s.session)||s.session<1)){try{let e=A();self.postMessage({type:"prepared",session:s.session,bank:e},[e.buffer])}catch(e){self.postMessage({type:"fault",session:s.session,reason:"wave-bank",message:e instanceof Error?e.message:String(e)})}self.close()}};self.postMessage({type:"worker-ready"});})();
`,
  sre = 2048,
  Gx = sre + 1,
  YP = 127,
  YF = Gx * (1 + 3 * YP),
  p6 = YF * 4,
  h6 = 40,
  f2 = h6 * 8,
  lre = 64,
  cre = 96,
  DA = 16,
  ure = 32,
  dre = 64 * 1024,
  Nt = {
    version: 0,
    id: 1,
    routes: 2,
    start: 3,
    peakAt: 4,
    releaseAt: 5,
    stop: 6,
    floor: 7,
    peak: 8,
    attackSlope: 9,
    mode: 10,
    decayFactor: 11,
    floorAt: 12,
    decaySeed: 13,
    phaseStep: 14,
    table: 15,
    filters: 16,
    cost: 17,
    sentFrame: 18,
    coefficients: 20
  };
/** Coefficients of a filter. @param {Float64Array} e @param {number} t offset @param {import('../../ts/live/residentVoices').VoiceFilter} n @param {number} r sample rate */
function mre(e, t, n, r) {
  const a = Math.min(r * 0.5, Math.max(0, n.frequency));
  if (a === 0 || a === r * 0.5) {
    const d = n.type === "lowpass" ? a > 0 : n.type === "highpass" ? a === 0 : !1;
    e[t] = d ? 1 : 0;
    for (let p = 1; p < 5; p++) e[t + p] = 0;
    return;
  }
  const o = (2 * Math.PI * a) / r,
    i = Math.cos(o),
    s = Math.sin(o) / (2 * (n.type === "bandpass" ? Math.max(1e-5, n.q) : 10 ** (n.q / 20))),
    l = 1 + s,
    c = n.type === "bandpass" ? s : n.type === "lowpass" ? (1 - i) * 0.5 : (1 + i) * 0.5;
  ((e[t] = c / l),
    (e[t + 1] = (n.type === "bandpass" ? 0 : n.type === "lowpass" ? 1 - i : -(1 + i)) / l),
    (e[t + 2] = (n.type === "bandpass" ? -c : c) / l),
    (e[t + 3] = (-2 * i) / l),
    (e[t + 4] = (1 - s) / l));
}
/** Which wave table; -1 = none. @param {OscillatorType} e @param {number} t Hz @param {number} n sample rate */
function pre(e, t, n) {
  if (e === "sine") return 0;
  const r = e === "square" ? 0 : e === "sawtooth" ? 1 : e === "triangle" ? 2 : -1;
  if (r < 0) return -1;
  const a = Math.min(YP, Math.max(1, Math.floor((n * 0.5) / t)));
  return Gx * (1 + r * YP + a - 1);
}
/** Writes a voice into the record the worklet reads. @param {Float64Array} e @param {number} t id @param {number} n routes @param {import('../../ts/live/residentVoices').ParticleVoice} r @param {number} a sample rate @param {number} o now */
function hre(e, t, n, r, a, o) {
  e.fill(0);
  const i = r.envelope;
  ((e[Nt.version] = 1),
    (e[Nt.id] = t),
    (e[Nt.routes] = n),
    (e[Nt.start] = i.start * a),
    (e[Nt.peakAt] = i.peakAt * a),
    (e[Nt.releaseAt] = i.releaseAt * a),
    (e[Nt.stop] = i.stop * a),
    (e[Nt.floor] = i.floor),
    (e[Nt.peak] = i.peak),
    (e[Nt.attackSlope] = (i.peak - i.floor) / ((i.peakAt - i.start) * a)),
    (e[Nt.mode] = i.mode === "target" ? 1 : 2));
  const s =
    i.mode === "target"
      ? Math.exp(-1 / ((i.timeConstant ?? 0.01) * a))
      : Math.exp(Math.log(i.floor / i.peak) / ((i.floorAt - i.releaseAt) * a));
  ((e[Nt.decayFactor] = s), (e[Nt.floorAt] = i.floorAt * a));
  const l = Math.ceil(e[Nt.releaseAt]) - e[Nt.releaseAt];
  ((e[Nt.decaySeed] =
    i.mode === "target" ? i.floor + (i.peak - i.floor) * s ** l : i.peak * s ** l),
    (e[Nt.phaseStep] = r.frequency / a),
    (e[Nt.table] = pre(r.type, r.frequency, a)),
    (e[Nt.filters] = r.filters.length),
    (e[Nt.cost] = r.filters.length),
    (e[Nt.sentFrame] = o * a),
    r.filters.forEach((c, d) => mre(e, Nt.coefficients + d * 5, c, a)));
}
function gre(/** @type {Float64Array} */ e) {
  if (e.length !== h6 || e[Nt.version] !== 1) return !1;
  for (let t = 0; t < e.length; t++) if (!Number.isFinite(e[t])) return !1;
  return (
    Number.isSafeInteger(e[Nt.id]) &&
    e[Nt.id] > 0 &&
    Number.isInteger(e[Nt.routes]) &&
    e[Nt.routes] > 0 &&
    e[Nt.routes] < 2 ** DA &&
    e[Nt.start] >= 0 &&
    e[Nt.peakAt] > e[Nt.start] &&
    e[Nt.releaseAt] >= e[Nt.peakAt] &&
    e[Nt.stop] > e[Nt.releaseAt] &&
    e[Nt.stop] - e[Nt.start] <= 192e3 * 5 &&
    e[Nt.floor] > 0 &&
    e[Nt.floor] <= e[Nt.peak] &&
    e[Nt.peak] <= 4 &&
    (e[Nt.mode] === 1 || e[Nt.mode] === 2) &&
    e[Nt.decayFactor] > 0 &&
    e[Nt.decayFactor] <= 1 &&
    e[Nt.floorAt] >= e[Nt.releaseAt] &&
    e[Nt.floorAt] <= e[Nt.stop] &&
    e[Nt.phaseStep] > 0 &&
    e[Nt.phaseStep] < 0.5 &&
    Number.isInteger(e[Nt.table]) &&
    e[Nt.table] >= 0 &&
    e[Nt.table] % Gx === 0 &&
    e[Nt.table] + Gx <= YF &&
    Number.isInteger(e[Nt.filters]) &&
    e[Nt.filters] >= 1 &&
    e[Nt.filters] <= 3 &&
    e[Nt.cost] === e[Nt.filters]
  );
}
const /** @type {WeakMap<BaseAudioContext, Are>} */ Mp = new WeakMap(),
  /** @type {WeakMap<BaseAudioContext, Promise<any>>} */ g2 = new WeakMap(),
  /** @type {Set<Are>} */ JP = new Set(),
  /** What became of the last ones, for diagnosis. @type {object[]} */ NA = [];
let bre = 0;
const yre = () => !0,
  Sre = () => ({
    enabled: yre(),
    budget: RS(),
    retired: NA.slice(),
    contexts: [...JP].map((e) => ({
      session: e.session,
      state: e.state,
      reason: e.reason,
      preparePhase: e.preparePhase,
      lastError: e.lastError,
      workerTransport: e.workerTransport,
      workerStage: e.workerStage,
      workerError: e.workerError,
      voices: e.claims.size,
      cost: e.cost,
      routeCount: e.routes.filter(Boolean).length,
      buffers: e.buffers.length,
      submitted: e.submitted,
      ended: e.ended,
      rejected: e.rejected,
      nativeNodesAvoided: e.nativeNodesAvoided
    }))
  });
function vre(/** @type {BaseAudioContext} */ e) {
  let t = g2.get(e);
  return (
    t || ((t = jF(e, ore, "Particle Resident")), g2.set(e, t), t.catch(() => g2.delete(e))),
    t
  );
}
class Are {
  /** @param {BaseAudioContext} t @param {import('../../ts/live/residentVoices').MemoryLease} n */
  constructor(t, n) {
    ((this.ctx = t),
      (this.credit = n),
      JP.add(this),
      t.addEventListener("statechange", this.onContextState),
      this.prepare());
  }
  session = ++bre;
  /** @type {'preparing' | 'ready' | 'stopped' | 'fault'} */
  state = "preparing";
  /** @type {string | null} */
  reason = null;
  preparePhase = "module";
  /** @type {string | null} */
  lastError = null;
  workerTransport = "blob-classic";
  workerStage = "not-started";
  /** @type {import('../../ts/live/residentVoices').WorkerFailure | null} */
  workerError = null;
  /** @type {AudioWorkletNode | null} */
  node = null;
  /** @type {Map<number, import('../../ts/live/residentVoices').VoiceClaim>} */
  claims = new Map();
  /** @type {({ destination: AudioNode; refs: number } | null)[]} */
  routes = Array.from({ length: DA }, () => null);
  buffers = Array.from({ length: ure }, () => new ArrayBuffer(f2));
  cost = 0;
  submitted = 0;
  ended = 0;
  rejected = 0;
  nativeNodesAvoided = 0;
  command = 0;
  /** @type {Worker | null} */
  worker = null;
  /** @type {string | null} */
  workerUrl = null;
  /** @type {number | null} */
  timer = null;
  bankSubmitted = !1;
  releasing = !1;
  released = !1;
  /** Records on their way to the worklet, and until when they must be read (Date.now()). @type {Map<number, number>} */
  pendingBuffers = new Map();
  onContextState = () => {
    this.ctx.state === "closed" && (this.dispose(), this.finishRelease());
  };
  clearTimer() {
    (this.timer !== null && clearTimeout(this.timer), (this.timer = null));
  }
  watch(/** @type {string} */ t, n = 1e4) {
    (this.clearTimer(), (this.timer = setTimeout(() => this.fail(t), n)));
  }
  send(/** @type {object} */ t, /** @type {Transferable[]} */ n = []) {
    /** @type {AudioWorkletNode} */ (this.node).port.postMessage({ ...t, session: this.session }, n);
  }
  finishClaim(/** @type {number} */ t) {
    const n = this.claims.get(t);
    if (n) {
      (this.claims.delete(t), (this.cost -= n.cost));
      for (let r = 0; r < this.routes.length; r++) n.mask & (1 << r) && /** @type {NonNullable<typeof this.routes[r]>} */ (this.routes[r]).refs--;
      try {
        n.release();
      } catch {
        this.reason ??= "lease-release-error";
      }
    }
  }
  watchClaims() {
    if ((this.clearTimer(), this.state !== "ready")) return;
    let t = 1 / 0;
    for (const n of this.pendingBuffers.values()) t = Math.min(t, Math.max(0, n - Date.now()));
    for (const n of this.claims.values())
      t = Math.min(
        t,
        n.consumed
          ? Math.max(0, (n.stop - this.ctx.currentTime) * 1e3) + 1500
          : Math.max(0, n.deadline - Date.now())
      );
    t < 1 / 0 &&
      (this.timer = setTimeout(() => {
        const n = [...this.pendingBuffers.values()].some((a) => Date.now() >= a),
          r = [...this.claims.values()].some((a) =>
            a.consumed ? this.ctx.currentTime > a.stop + 0.1 : Date.now() >= a.deadline
          );
        n || r ? this.fail("missing-voice-receipt") : this.watchClaims();
      }, t));
  }
  receive(/** @type {any} */ t) {
    if (!(!t || t.session !== this.session)) {
      if (t.type === "released" && this.releasing) {
        ((this.bankSubmitted = !1), this.finishRelease());
        return;
      }
      if (!(this.state === "fault" || this.state === "stopped")) {
        if (t.type === "ready" && this.state === "preparing") {
          (this.clearTimer(), (this.state = "ready"));
          this.rehearse();
          return;
        }
        if (t.type === "fault") {
          this.fail(String(t.reason));
          return;
        }
        if (t.type === "consumed") {
          if (
            !this.pendingBuffers.has(t.id) ||
            !(t.record instanceof ArrayBuffer) ||
            t.record.byteLength !== f2
          )
            return;
          (this.pendingBuffers.delete(t.id), this.buffers.push(t.record));
          const n = this.claims.get(t.id);
          if (!n || t.reason === "duplicate") return;
          (t.reason ? (this.rejected++, this.finishClaim(t.id)) : (n.consumed = !0),
            this.watchClaims());
        } else
          t.type === "ended" &&
            Number.isSafeInteger(t.id) &&
            this.claims.has(t.id) &&
            (this.ended++, this.finishClaim(t.id), this.watchClaims());
      }
    }
  }
  /** Two seconds of overlapping grains, unheard, on a processor of its own (__XenRehearsal): both envelopes, one to three filters, cuts. */
  rehearse() {
    if (typeof __XenRehearsal === "undefined") return;
    const ctx = this.ctx;
    void __XenRehearsal.run(ctx, async (calm, tidy) => {
      const silence = ctx.createGain(),
        node = new AudioWorkletNode(ctx, "xensonar-particle-resident-v1", {
          numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [1, 1], processorOptions: { session: "rehearsal" }
        }),
        send = (/** @type {object} */ message) => node.port.postMessage({ ...message, session: "rehearsal" }),
        bank = new Float32Array(782718);
      for (let i = 0; i <= 2048; i++) bank[i] = Math.sin((i / 1024) * Math.PI);
      silence.gain.value = 0;
      node.connect(silence, 0);
      node.connect(silence, 1);
      silence.connect(ctx.destination);
      send({ type: "load", bank });
      let step = 0;
      for (; step < 20 && calm(); step++) {
        for (let i = 1; i <= 4; i++) {
          const id = step * 4 + i, record = new Float64Array(40), filters = 1 + (id % 3), ms = ctx.sampleRate / 1000,
            start = (ctx.currentTime + 0.03) * ctx.sampleRate + i * 37.5;
          // Order of the fields: see the processor.
          record.set([1, id, 1 + (id % 3), start, start + 4 * ms, start + 60 * ms, start + 160 * ms, 1e-4, 0.5, 0.4999 / (4 * ms),
            1 + (id & 1), 0.9993, start + 150 * ms, 0.5, (110 * (1 + i * 0.37)) / ctx.sampleRate, 0, filters, filters]);
          for (let f = 0; f < filters; f++) record.set([0.2, 0.3, 0.1, -0.7, 0.2], 20 + f * 5);
          send({ type: "arm", record: record.buffer });
        }
        if (step % 3 === 2) send({ type: "cut", id: step * 4 - 1 });
        await __XenRehearsal.wait(100);
      }
      send({ type: "stop" });
      tidy(() => { node.disconnect(); silence.disconnect(); });
      return step === 20;
    });
  }
  async prepare() {
    try {
      if (
        (this.watch("particle-module-timeout"),
        await vre(this.ctx),
        this.state !== "preparing" || this.ctx.state === "closed")
      ) {
        this.dispose();
        return;
      }
      ((this.preparePhase = "worker"), (this.workerStage = "booting"));
      const prepared = await __wave39Bank(this.ctx);
      if (this.state !== "preparing" || this.ctx.state === "closed") return;
      this.workerStage = "finished";
      this.preparePhase = "node-and-bank";
      const bank = prepared.bank.slice();
      this.node = new AudioWorkletNode(this.ctx, "xensonar-particle-resident-v1", {
        numberOfInputs: 0,
        numberOfOutputs: DA,
        outputChannelCount: Array(DA).fill(1),
        processorOptions: { session: this.session }
      });
      this.node.onprocessorerror = () => this.fail("processorerror");
      this.node.port.onmessage = (o) => this.receive(o.data);
      this.watch("missing-bank-receipt", 1500);
      this.bankSubmitted = !0;
      try {
        this.send({ type: "load", bank }, [bank.buffer]);
      } catch {
        this.bankSubmitted = !1;
        throw new Error("bank-transfer");
      }
    } catch (t) {
      ((this.lastError = t instanceof Error ? t.message : String(t)),
        this.preparePhase === "worker" && this.recordWorkerError("construct", this.lastError),
        this.fail(`particle-${this.preparePhase}-error`));
    }
  }
  /** @param {string} t @param {string} n @param {ErrorEvent} [r] */
  recordWorkerError(t, n, r) {
    ((this.lastError = n.slice(0, 600)),
      (this.workerError = {
        kind: t,
        message: this.lastError,
        filename: r?.filename ? r.filename.slice(0, 300) : null,
        line: Number.isFinite(r?.lineno) ? Number(r?.lineno) : null,
        column: Number.isFinite(r?.colno) ? Number(r?.colno) : null
      }));
  }
  stopWorker() {
    (this.worker &&
      ((this.worker.onmessage = null),
      (this.worker.onerror = null),
      (this.worker.onmessageerror = null),
      this.worker.terminate(),
      (this.worker = null)),
      this.workerUrl !== null && (URL.revokeObjectURL(this.workerUrl), (this.workerUrl = null)));
  }
  /** @param {number} t number of filters @returns {import('../../ts/live/residentVoices').VoiceTicket | null} */
  reserve(t) {
    if (this.state !== "ready" || this.ctx.state === "closed") return null;
    if (!Number.isInteger(t) || t < 1 || t > 3) return (this.rejected++, null);
    const n = this.buffers.pop();
    if (!n || this.claims.size >= lre || this.cost + t > cre)
      return (n && this.buffers.push(n), this.rejected++, null);
    const r = ++this.command;
    return (
      (this.cost += t),
      this.claims.set(r, {
        id: r,
        cost: t,
        mask: 0,
        consumed: !1,
        deadline: Date.now() + 1500,
        stop: 0,
        release: () => {}
      }),
      { id: r, bridge: this, buffer: n, cost: t }
    );
  }
  cancel(/** @type {import('../../ts/live/residentVoices').VoiceTicket} */ t) {
    this.claims.has(t.id) &&
      (this.finishClaim(t.id),
      t.buffer.byteLength === f2 && this.buffers.push(t.buffer),
      this.watchClaims());
  }
  cut(/** @type {number} */ t) {
    if (this.state === "ready" && Number.isSafeInteger(t) && t > 0 && this.claims.has(t))
      this.send({ type: "cut", id: t });
  }
  routeMask(/** @type {AudioNode[]} */ t) {
    let n = 0;
    for (const r of t) {
      let a = this.routes.findIndex((i) => i?.destination === r);
      if (
        (a < 0 && (a = this.routes.findIndex((i, s) => !(n & (1 << s)) && (!i || i.refs === 0))),
        a < 0)
      )
        throw new Error("route-capacity");
      const o = this.routes[a];
      ((!o || o.destination !== r) &&
        (o && /** @type {AudioWorkletNode} */ (this.node).disconnect(a),
        (this.routes[a] = null),
        /** @type {AudioWorkletNode} */ (this.node).connect(r, a, 0),
        (this.routes[a] = { destination: r, refs: 0 })),
        (n |= 1 << a));
    }
    return n;
  }
  /** @param {import('../../ts/live/residentVoices').VoiceTicket} t @param {import('../../ts/live/residentVoices').ParticleVoice} n @param {AudioNode[]} r @param {() => void} a called when the voice has ended @returns {boolean} */
  submit(t, n, r, a) {
    const o = this.claims.get(t.id);
    if (!o || this.state !== "ready") return (this.cancel(t), a(), !1);
    o.release = a;
    try {
      const i = this.routeMask(r),
        s = new Float64Array(t.buffer);
      if (
        (hre(s, o.id, i, n, this.ctx.sampleRate, this.ctx.currentTime),
        !gre(s) ||
          n.filters.length !== o.cost ||
          Math.ceil(s[Nt.start]) < this.ctx.currentTime * this.ctx.sampleRate)
      )
        return (this.rejected++, this.cancel(t), !1);
      ((o.mask = i), (o.stop = n.envelope.stop));
      for (let l = 0; l < this.routes.length; l++) i & (1 << l) && /** @type {NonNullable<typeof this.routes[l]>} */ (this.routes[l]).refs++;
      this.pendingBuffers.set(o.id, Date.now() + 1500);
      try {
        this.send({ type: "arm", record: t.buffer }, [t.buffer]);
      } catch {
        return (this.pendingBuffers.delete(o.id), this.fail("arm-send-error"), !1);
      }
      return (
        this.submitted++,
        (this.nativeNodesAvoided += o.cost === 3 ? 5 : 3),
        this.watchClaims(),
        !0
      );
    } catch {
      return (this.rejected++, this.cancel(t), !1);
    }
  }
  finishRelease() {
    this.released ||
      (this.bankSubmitted && this.ctx.state !== "closed") ||
      ((this.released = !0),
      this.clearTimer(),
      this.credit.release(),
      JP.delete(this),
      this.ctx.removeEventListener("statechange", this.onContextState),
      NA.push({
        session: this.session,
        state: this.state,
        reason: this.reason,
        preparePhase: this.preparePhase,
        lastError: this.lastError,
        workerTransport: this.workerTransport,
        workerStage: this.workerStage,
        workerError: this.workerError,
        submitted: this.submitted,
        ended: this.ended,
        rejected: this.rejected
      }),
      NA.length > 8 && NA.shift(),
      this.node && ((this.node.port.onmessage = null), this.node.port.close(), (this.node = null)));
  }
  fail(/** @type {string} */ t) {
    this.state === "fault" ||
      this.state === "stopped" ||
      ((this.reason = t), (this.state = "fault"), this.dispose(!0));
  }
  dispose(t = !1) {
    (t || (this.state = "stopped"), this.clearTimer(), this.stopWorker());
    try {
      this.node?.disconnect();
    } catch {}
    for (const n of [...this.claims.keys()]) this.finishClaim(n);
    if (
      (this.pendingBuffers.clear(),
      this.bankSubmitted && this.ctx.state !== "closed" && !this.releasing)
    ) {
      this.releasing = !0;
      try {
        this.send({ type: "stop" });
      } catch {}
    }
    this.finishRelease();
  }
}
function f6(/** @type {BaseAudioContext} */ e) {
  if (
    e.state === "closed" ||
    !e.audioWorklet ||
    typeof Worker > "u" ||
    typeof AudioWorkletNode > "u" ||
    e.sampleRate < 32e3 ||
    e.sampleRate > 192e3
  )
    return !1;
  if (Mp.has(e) && /** @type {Are} */ (Mp.get(e)).state !== "stopped")
    return /** @type {Are} */ (Mp.get(e)).state === "preparing" || /** @type {Are} */ (Mp.get(e)).state === "ready";
  const t = Yj(p6 + dre);
  if (!t) return !1;
  const n = new Are(e, t);
  return (Mp.set(e, n), !0);
}
/** A place for a particle tone in the worklet. @param {BaseAudioContext} e @param {OscillatorType} t @param {number} n Hz @param {number} r number of filters */
function g6(e, t, n, r) {
  if (t === "custom" || !Number.isFinite(n) || n <= 0 || n >= e.sampleRate * 0.5) return;
  f6(e);
  const a = Mp.get(e);
  if (!(!a || a.state !== "ready")) return a.reserve(r);
}
const xre = (/** @type {BaseAudioContext} */ e) => Mp.get(e)?.dispose(),
  /** @type {Map<string, () => unknown>} */ OA = new Map();
/** Adds a part of the diagnosis file; the result takes it out again. @param {string} e @param {() => unknown} t */
function b6(e, t) {
  return (
    OA.set(e, t),
    () => {
      OA.get(e) === t && OA.delete(e);
    }
  );
}
async function y6() {
  const e = await Promise.all(
    Array.from(OA, async ([t, n]) => {
      try {
        return [t, await n()];
      } catch (r) {
        return [t, { snapshotStatus: "failed", error: String(r) }];
      }
    })
  );
  return Object.fromEntries(e);
}
const l4 = 1200;
function S6() {
  return typeof window > "u"
    ? null
    : ((window.location?.pathname?.split("/").pop() ?? "").match(
        /Xensonar_(\d+(?:[._]\d+)?)_/i
      )?.[1] ?? null);
}
function Mre() {
  const e = S6();
  return e ? `${e}-browser-c11-runtime-diagnostic` : "browser-c11-runtime-diagnostic";
}
const Hx = Mre();
let wre = 0,
  c4 = !1;
function Rre() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? Math.round(performance.now() * 1e3) / 1e3
    : 0;
}
function Cre() {
  return `${new Date()
    .toISOString()
    .replace(/[-:.TZ]/g, "")
    .slice(0, 14)}-${Math.random().toString(36).slice(2, 8)}`;
}
const ki = {
  version: 1,
  build: Hx,
  sessionId: Cre(),
  startedIso: new Date().toISOString(),
  /** @type {Record<string, any>[]} */ events: []
};
function nc(/** @type {unknown} */ e, t = 0) {
  return __XenTs_grainSyncAndDiagnostics.sanitizeDiagnosticValue(e, t);
}
function v6() {
  typeof window > "u" || (window.__XENSONAR_BROWSER_IMPLANT_DIAGNOSTICS__ = ki);
}
/** Notes something for the diagnosis file. @param {string} e area @param {string} t event @param {unknown} [n] */
function bn(e, t, n) {
  const r = {
    seq: ++wre,
    iso: new Date().toISOString(),
    perfMs: Rre(),
    area: e,
    event: t,
    ...(n === void 0 ? {} : { detail: nc(n) })
  };
  (ki.events.push(r), ki.events.length > l4 && ki.events.splice(0, ki.events.length - l4), v6());
}
function kre() {
  c4 ||
    typeof window > "u" ||
    ((c4 = !0),
    window.addEventListener("error", (e) => {
      bn("window", "error", {
        message: e.message,
        filename: e.filename,
        lineno: e.lineno,
        colno: e.colno,
        error: e.error
      });
    }),
    window.addEventListener("unhandledrejection", (e) => {
      bn("window", "unhandledrejection", { reason: e.reason });
    }),
    window.addEventListener(_x, (/** @type {any} */ e) => {
      const t = nc(e.detail ?? null),
        recorded =
          typeof window.__XenRecorderSyncMark === "function"
            ? window.__XenRecorderSyncMark()
            : null;
      if (typeof __XenAcousticSync !== "undefined") __XenAcousticSync.runtimeAnchor(t, recorded);
      (bn("audible-output", "user-dropout-marker", {
        .../** @type {object} */ (t),
        recordingMarkerId: recorded?.id ?? null,
        recordingId: recorded?.recordingId ?? null
      }),
        y6()
          .then((n) => {
            bn("audible-output", "user-dropout-cold-snapshot", { marker: t, owners: n });
          })
          .catch((n) => {
            bn("audible-output", "user-dropout-cold-snapshot-failed", { marker: t, error: n });
          }));
    }),
    bn("runtime", "diagnostic-hooks-installed", xw()));
}
function xw(/** @type {AudioContext | null | undefined} */ e) {
  const t = typeof navigator < "u" ? navigator : null,
    n = typeof window < "u" ? window.location : null;
  return {
    diagnosticBuild: Hx,
    sessionId: ki.sessionId,
    protocol: n?.protocol ?? null,
    origin: n?.origin ?? null,
    fileName: n?.pathname ? n.pathname.split("/").pop() : null,
    search: n?.search ?? null,
    isSecureContext: typeof isSecureContext == "boolean" ? isSecureContext : null,
    crossOriginIsolated: typeof crossOriginIsolated == "boolean" ? crossOriginIsolated : null,
    userAgent: t?.userAgent ?? null,
    platform: t?.platform ?? null,
    hardwareConcurrency: t?.hardwareConcurrency ?? null,
    deviceMemory: t?.deviceMemory ?? null,
    visibilityState: typeof document < "u" ? document.visibilityState : null,
    webAssembly: typeof WebAssembly < "u",
    webAssemblyModule: typeof WebAssembly < "u" && typeof WebAssembly.Module < "u",
    audioWorkletNode: typeof AudioWorkletNode < "u",
    sharedArrayBuffer: typeof SharedArrayBuffer < "u",
    audioContext: e
      ? {
          state: e.state,
          sampleRate: e.sampleRate,
          currentTime: e.currentTime,
          baseLatency: e.baseLatency ?? null,
          outputLatency: e.outputLatency ?? null,
          hasAudioWorklet: !!e.audioWorklet,
          destinationChannels: e.destination?.channelCount ?? null
        }
      : null
  };
}
/* TS-MOD-39: CRC32, stored ZIP archive writer & diagnostic log formatter delegated to src/ts/runtime/grainSyncAndDiagnostics.ts */
function Pre(/** @type {Uint8Array} */ e) {
  return __XenTs_grainSyncAndDiagnostics.crc32Uint8(e);
}
function _r(e, t, n) {
  return __XenTs_grainSyncAndDiagnostics.writeUint16LE(e, t, n);
}
function Si(e, t, n) {
  return __XenTs_grainSyncAndDiagnostics.writeUint32LE(e, t, n);
}
function u4(/** @type {Uint8Array[]} */ e) {
  return __XenTs_grainSyncAndDiagnostics.concatUint8Arrays(e);
}
function Ire(e = new Date()) {
  return __XenTs_grainSyncAndDiagnostics.encodeDosDateTime(e);
}
function Ere(/** @type {import('../../ts/runtime/grainSyncAndDiagnostics').StoredZipFileEntry[]} */ e) {
  return __XenTs_grainSyncAndDiagnostics.buildStoredZipArchive(e);
}
function Fre(/** @type {any[]} */ e) {
  return __XenTs_grainSyncAndDiagnostics.formatDiagnosticEventLog(e);
}
function Tre() {
  if (typeof window > "u") return {};
  const e = window,
    t = [
      "__XENSONAR_STABLE_LANE_RESPONSIBILITY_READOUT__",
      "__XENSONAR_STABLE_LANE_SAB_READINESS__",
      "__XENSONAR_STABLE_LANE_BOOT_PROBE__",
      "__XENSONAR_ROOT_FOLLOW_WORKLET_SHADOW__",
      "__XENSONAR_WAVE_STARTER_WORKLET_PILOT_REPORT__",
      "__XENSONAR_WAVE_STARTER_WORKLET_PROCESSOR_RUNTIME_OWNERSHIP__",
      "__XENSONAR_WAVE_STARTER_ATTACK_INTEGRITY_CONGESTION__",
      "__XENSONAR_WAVE_STARTER_VOICE_POOL_LIVE_REPORT__",
      "__XENSONAR_PARTICLE_VOICE_POOL_LIVE_REPORT__",
      "__XENSONAR_STATIONARY_RHYTHM_WORKLET_PRESSURE__",
      "__XENSONAR_WAVE_STARTER_HOLD_PATH_FORENSICS__",
      "__XENSONAR_WAVE_STARTER_GESTURE_LOOP_WORKLET_BRIDGE__",
      "__XenLoopRecDiagnostics"
    ],
    n = {};
  for (const r of t) r in e && (n[r] = nc(e[r]));
  if (typeof e.__xensonarAudioPressureWitness == "function")
    try {
      n.__xensonarAudioPressureWitness = nc(e.__xensonarAudioPressureWitness());
    } catch (r) {
      n.__xensonarAudioPressureWitness = { snapshotStatus: "failed", error: String(r) };
    }
  return n;
}
function Lre() {
  if (typeof window > "u") return null;
  const e = window.__xensonarBurstStressHarness;
  if (!e || typeof e.exportPayload != "function") return null;
  try {
    return nc(
      e.exportPayload({
        source: "browser-implant-runtime-diagnostic",
        browserImplantSessionId: ki.sessionId
      })
    );
  } catch (t) {
    return (
      bn("diagnostic", "burst-recorder-export-failed", { error: t }),
      { snapshotStatus: "failed", error: t instanceof Error ? t.message : String(t) }
    );
  }
} /* Runtime ZIP instrument / named EQ snapshots (on-demand only, read-only). */
