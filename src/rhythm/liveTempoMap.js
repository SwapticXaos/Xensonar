// @ts-check
// The scheduler owns when a ramp starts. The map owns conversions between
// AudioContext seconds and quarter-note beats, including the phase after a ramp.
// BPM changes linearly in beat space. Integrating 60 / BPM gives the logarithm
// in timeAt(), and its inverse gives the exponential in beatAt().
/**
 * @typedef {{ t0: number, b0: number, f: number, k: number, t1: number, b1: number, to: number, commit?: (bpm: number) => void }} TempoRampSegment
 * @typedef {{ to: number, beats: number, commit?: (bpm: number) => void }} PendingTempoRamp
 * @typedef {{ v: number, key: number | null, base: number | null, rate: number, segs: Array<Omit<TempoRampSegment, 'commit'>> }} TempoClockWarp
 */
const __XenLiveTempo = (() => {
  /** @type {AudioContext | null} */
  let audioContext = null;
  /** @type {number | null} */
  let confirmedBpm = null;
  /** @type {number | null} */
  let followerBpm = null;
  /** @type {number | null} */
  let baseBpm = null;
  /** @type {TempoRampSegment[]} */
  let segments = [];
  /** @type {PendingTempoRamp | null} */
  let pendingRamp = null;
  /** @type {number | null} */
  let awaitingBpm = null;
  let lastTickSec = -1;
  let rampFinished = true;
  let version = 0;
  /** @type {TempoClockWarp | null} */
  let cachedClockWarp = null;
  /** @type {Set<() => void>} */
  const listeners = new Set();

  function emitChange() {
    version++;
    cachedClockWarp = null;
    for (const listener of listeners) {
      try { listener(); } catch {}
    }
  }

  /** @returns {TempoRampSegment | null} */
  function latestSegment() {
    return segments.length ? segments[segments.length - 1] : null;
  }

  // A new segment can interrupt a ramp. The most recent start takes precedence.
  /** @param {number} timeSec @returns {TempoRampSegment | null} */
  function segmentAtTime(timeSec) {
    for (let index = segments.length - 1; index >= 0; index--) {
      if (timeSec >= segments[index].t0) return segments[index];
    }
    return null;
  }

  /** @param {number} beat @returns {TempoRampSegment | null} */
  function segmentAtBeat(beat) {
    for (let index = segments.length - 1; index >= 0; index--) {
      if (beat >= segments[index].b0) return segments[index];
    }
    return null;
  }

  /** @param {number} timeSec @returns {number} */
  function beatAt(timeSec) {
    const segment = segmentAtTime(timeSec);
    if (!segment) return timeSec * /** @type {number} */ (baseBpm) / 60;
    const { t0: startSec, t1: endSec, b0: startBeat, b1: endBeat,
      f: startBpm, k: bpmPerBeat, to: targetBpm } = segment;
    if (timeSec >= endSec) return endBeat + (timeSec - endSec) * targetBpm / 60;
    const elapsedSec = timeSec - startSec;
    if (bpmPerBeat === 0) return startBeat + elapsedSec * startBpm / 60;
    return startBeat + startBpm / bpmPerBeat * (Math.exp(bpmPerBeat * elapsedSec / 60) - 1);
  }

  /** @param {number} beat @returns {number} */
  function timeAt(beat) {
    const segment = segmentAtBeat(beat);
    if (!segment) return beat * 60 / /** @type {number} */ (baseBpm);
    const { t0: startSec, t1: endSec, b0: startBeat, b1: endBeat,
      f: startBpm, k: bpmPerBeat, to: targetBpm } = segment;
    if (beat >= endBeat) return endSec + (beat - endBeat) * 60 / targetBpm;
    const elapsedBeats = beat - startBeat;
    if (bpmPerBeat === 0) return startSec + elapsedBeats * 60 / startBpm;
    return startSec + 60 / bpmPerBeat * Math.log((startBpm + bpmPerBeat * elapsedBeats) / startBpm);
  }

  /** @param {number} timeSec @returns {number} */
  function bpmAt(timeSec) {
    const segment = segmentAtTime(timeSec);
    if (!segment) return /** @type {number} */ (baseBpm);
    if (timeSec >= segment.t1) return segment.to;
    if (segment.k === 0) return segment.f;
    return segment.f * Math.exp(segment.k * (timeSec - segment.t0) / 60);
  }

  /** @param {number} bpm @param {AudioContext} context */
  function reset(bpm, context) {
    segments = [];
    pendingRamp = null;
    awaitingBpm = null;
    rampFinished = true;
    confirmedBpm = followerBpm = baseBpm = bpm;
    audioContext = context;
    emitChange();
  }

  // Acknowledge the tempo written at the end of a ramp without resetting phase.
  // An unrelated tempo edit returns the scheduler to its absolute grid.
  /** @param {number} stateBpm @param {AudioContext} context @returns {boolean} */
  function sync(stateBpm, context) {
    lastTickSec = context.currentTime;
    if (audioContext !== context || confirmedBpm === null) {
      reset(stateBpm, context);
      return false;
    }
    if (awaitingBpm !== null && stateBpm === awaitingBpm) {
      confirmedBpm = awaitingBpm;
      awaitingBpm = null;
      // Power off clears the segments before committing the target tempo.
      // Use that acknowledged target as the origin of the next absolute grid.
      if (!segments.length) baseBpm = followerBpm = confirmedBpm;
    }
    if (stateBpm !== confirmedBpm && stateBpm !== awaitingBpm) {
      reset(stateBpm, context);
      return false;
    }
    const segment = latestSegment();
    if (segment && !rampFinished && awaitingBpm === null && context.currentTime >= segment.t1) {
      rampFinished = true;
      awaitingBpm = segment.to;
      emitChange();
      try { segment.commit?.(segment.to); } catch {}
    }
    return segments.length > 0;
  }

  // Start at the first sixteenth the scheduler has yet to schedule.
  /** @param {number} absoluteStep @returns {boolean} */
  function begin(absoluteStep) {
    if (!pendingRamp) return false;
    const { to: targetBpm, beats, commit } = pendingRamp;
    pendingRamp = null;
    const startBeat = absoluteStep / 4;
    const startSec = timeAt(startBeat);
    const startBpm = bpmAt(startSec);
    const durationBeats = Math.max(0, beats);

    while (segments.length && segments[segments.length - 1].t0 >= startSec) segments.pop();
    if (segments.length >= 64) segments.shift();

    // Segment keys are shared with the Hold Worklets. Use seconds for t0/t1,
    // quarter-note beats for b0/b1, start BPM for f and BPM per beat for k.
    const immediate = durationBeats < 1e-6 || Math.abs(targetBpm - startBpm) < 1e-9;
    if (immediate) {
      segments.push({ t0: startSec, b0: startBeat, f: targetBpm, k: 0,
        b1: startBeat, t1: startSec, to: targetBpm, commit });
    } else {
      const bpmPerBeat = (targetBpm - startBpm) / durationBeats;
      segments.push({ t0: startSec, b0: startBeat, f: startBpm, k: bpmPerBeat,
        b1: startBeat + durationBeats, t1: startSec + 60 / bpmPerBeat * Math.log(targetBpm / startBpm),
        to: targetBpm, commit });
    }
    if (globalThis.__XenLiveRoomContracts && globalThis.__XenTs_units) {
      globalThis.__XenTs_units.recordBoundaryShadow(
        'live.tempo.segment',
        globalThis.__XenLiveRoomContracts.validateTempoMapSegment(latestSegment())
      );
    }
    rampFinished = false;
    emitChange();
    return true;
  }

  /** @param {number} to @param {number} beats @param {(bpm: number) => void} commitNow @returns {boolean} */
  function request(to, beats, commitNow) {
    const targetBpm = Math.max(40, Math.min(240, Math.round(to)));
    if (!audioContext || audioContext.state !== 'running' || audioContext.currentTime - lastTickSec > .3) {
      commitNow(targetBpm);
      return false;
    }
    pendingRamp = { to: targetBpm, beats, commit: commitNow };
    emitChange();
    return true;
  }

  /** @param {(bpm: number) => void} commitNow */
  function stop(commitNow) {
    if (pendingRamp) {
      pendingRamp = null;
      emitChange();
      return;
    }
    if (rampFinished || !audioContext) return;
    request(Math.round(bpmAt(audioContext.currentTime)), 0, commitNow);
  }

  function halt() {
    const unfinished = latestSegment();
    const completion = unfinished && !rampFinished ? unfinished : pendingRamp;
    const targetBpm = completion ? completion.to : null;
    const commit = completion?.commit;
    segments = [];
    pendingRamp = null;
    rampFinished = true;
    baseBpm = followerBpm = confirmedBpm;
    if (targetBpm !== null && targetBpm !== confirmedBpm) {
      awaitingBpm = targetBpm;
      try { commit?.(targetBpm); } catch {}
    }
    emitChange();
  }

  // Root Follow and Hold keep the tempo of their original, linear timeline.
  /** @param {number | null | undefined} bpm */
  const mappedFor = bpm => segments.length > 0 && bpm === followerBpm;
  /** @param {number} stateBpm */
  const followKey = stateBpm => segments.length > 0 && (stateBpm === confirmedBpm || stateBpm === awaitingBpm)
    ? followerBpm : stateBpm;

  /** @param {number} timeSec @param {number} anchorSec @param {number | null} [bpm] */
  function warpElapsed(timeSec, anchorSec, bpm = followerBpm) {
    if (!mappedFor(bpm) || bpm == null) return timeSec - anchorSec;
    return (beatAt(timeSec) - beatAt(anchorSec)) * 60 / bpm;
  }

  /** @param {number} timeSec @param {number} anchorSec @param {number} bpm */
  function toFollower(timeSec, anchorSec, bpm) {
    if (!mappedFor(bpm)) return timeSec;
    return anchorSec + (beatAt(timeSec) - beatAt(anchorSec)) * 60 / bpm;
  }

  /** @param {number} followerSec @param {number} anchorSec @param {number} bpm */
  function fromFollower(followerSec, anchorSec, bpm) {
    if (!mappedFor(bpm)) return followerSec;
    return timeAt(beatAt(anchorSec) + (followerSec - anchorSec) * bpm / 60);
  }

  /** @param {number} timeSec @param {number} cycleSec @param {number} bpm */
  function alignBar(timeSec, cycleSec, bpm) {
    if (!mappedFor(bpm)) return Math.ceil(timeSec / cycleSec) * cycleSec;
    const cycleBeats = cycleSec * bpm / 60;
    return timeAt(Math.ceil(beatAt(timeSec) / cycleBeats - 1e-9) * cycleBeats);
  }

  /** @param {number} rate @returns {TempoClockWarp | null} */
  function clockWarp(rate) {
    if (!segments.length || !audioContext) return null;
    if (cachedClockWarp && cachedClockWarp.rate === rate) return cachedClockWarp;
    cachedClockWarp = {
      v: version, key: followerBpm, base: baseBpm, rate,
      segs: segments.map(({ t0, b0, f, k, t1, b1, to }) => ({ t0, b0, f, k, t1, b1, to }))
    };
    return cachedClockWarp;
  }

  /** @param {number} anchorSec @param {number} bpm */
  function warpSpec(anchorSec, bpm) {
    const seg = latestSegment();
    if (!mappedFor(bpm) || !seg) return null;
    const { t0, b0, f, k, t1, b1, to } = seg;
    return { key: bpm, anchorBeat: beatAt(anchorSec), t0, b0, f, k, t1, b1, to };
  }

  function snapshot() {
    if (pendingRamp) return { state: 'starting', to: pendingRamp.to };
    const segment = latestSegment();
    if (!segment || rampFinished || !audioContext) return null;
    const nowSec = audioContext.currentTime;
    return {
      state: nowSec < segment.t0 ? 'starting' : 'running',
      to: segment.to, bpm: bpmAt(nowSec),
      beat: Math.max(0, beatAt(nowSec) - segment.b0), beats: segment.b1 - segment.b0
    };
  }

  /** @param {() => void} listener */
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return Object.freeze({
    sync, begin, request, stop, halt, beatAt, timeAt, bpmAt, followKey, clockWarp,
    version: () => version, warpElapsed, toFollower, fromFollower, mappedFor, alignBar, warpSpec,
    hasPending: () => !!pendingRamp,
    mapped: () => segments.length > 0,
    audioNow: () => audioContext ? audioContext.currentTime : 0,
    /** @param {number} fallback */
    bpmNow: fallback => !segments.length || !audioContext ? fallback : bpmAt(audioContext.currentTime),
    snapshot, subscribe
  });
})();
