/**
 * Forge & Melodic — Render Cache, Stem Buffers & Audition Handoff
 *
 * Part of js-010-main-bundle. Caches offline rendered stereo stems, tracks
 * dirty-raster invalidation keys, and bridges rendered audio into Live/Multitrack.
 */

/** What a mix is made of, as text. View settings of the composer (zoom, selection …) are left out. @param {Xen.RenderRequest} e @param {import('../ts/melodic/melodicRender').RenderOptions} [t] @returns {import('../ts/melodic/melodicRender').MixDescriptor} */
function __mlCacheDescriptor(e, t = {}) {
  const composer = e.composer;
  const {
    zoom,
    zoomY,
    scrollX,
    scrollY,
    selectedTrackId,
    selectedNoteId,
    timeGuideMarkers,
    segmentCount,
    ...musical
  } = composer;
  const { notes, ...shared } = musical;
  const stableNotes = notes.map((note) => JSON.parse(JSON.stringify(note)));
  const trackIds = [...(e.trackIds || [])].sort();
  const meta = JSON.stringify({
    shared,
    bpm: e.bpm,
    bars: e.bars,
    trackIds,
    sampleEpoch: __mlSampleEpoch,
    customDrumPattern: e.customDrumPattern,
    drumPattern: e.drumPattern,
    drumKit: e.drumKit,
    drumLaneSettings: e.drumLaneSettings,
    drumLaneKitOverrides: e.drumLaneKitOverrides,
    drumLevel: e.drumLevel,
    noteId: e.noteId ?? null,
    sampleRate: t.sampleRate ?? 44100,
    tailSec: t.tailSec ?? 0.18
  });
  const noteMap = new Map(
    stableNotes
      .filter((note) => (e.noteId ? note.id === e.noteId : trackIds.includes(note.trackId)))
      .map((note) => [String(note.id), JSON.stringify(note)])
  );
  return {
    meta,
    noteMap,
    notes: stableNotes,
    key: meta + "|" + JSON.stringify([...noteMap].sort(([a], [b]) => a.localeCompare(b)))
  };
}
/** Where a note sounds, with its release. @param {Xen.ComposerNote} note @param {Xen.LoopComposer} composer @param {number} bpm */
function __mlNoteSpan(note, composer, bpm) {
  // Must use the same time coordinates as N$: Ax and F$ in units of seconds per step.
  const secStep = lD({ composer, bpm }) / iD(composer);
  const start = Ax(composer, note) * secStep,
    duration = Math.max(0.04, F$(composer, note) * secStep);
  const release = Math.max(0.12, duration * 0.8) + 0.12; // conservative tail bound for any supported preset release
  return { start, end: start + duration + release };
}
/** The stretch that has to be rendered again after some notes were changed; null = everything.
 * @param {import('../ts/melodic/melodicRender').MixDescriptor} previous @param {import('../ts/melodic/melodicRender').MixDescriptor} next @param {Xen.RenderRequest} e @param {AudioBuffer} priorBuffer @returns {import('../ts/melodic/melodicRender').RenderRegion | null} */
function __mlPartialSpan(previous, next, e, priorBuffer) {
  if (
    nodalHasMelodicNotes(e) ||
    (typeof hasEntrophonMelodicNotes === "function" && hasEntrophonMelodicNotes(e)) ||
    previous.meta !== next.meta ||
    e.noteId ||
    c9e(e) ||
    priorBuffer?.sampleRate !== 44100
  )
    return null;
  const changed = new Set();
  for (const [id, s] of previous.noteMap) if (next.noteMap.get(id) !== s) changed.add(id);
  for (const [id, s] of next.noteMap) if (previous.noteMap.get(id) !== s) changed.add(id);
  if (!changed.size) return null;
  const oldNotes = previous.notes,
    newNotes = next.notes;
  const oldById = new Map(oldNotes.map((n) => [String(n.id), n])),
    newById = new Map(newNotes.map((n) => [String(n.id), n]));
  let start = Infinity,
    end = 0;
  for (const id of changed)
    for (const note of [oldById.get(id), newById.get(id)])
      if (note) {
        const span = __mlNoteSpan(note, e.composer, e.bpm);
        start = Math.min(start, span.start);
        end = Math.max(end, span.end);
      }
  if (!Number.isFinite(start)) return null;
  // Include all overlapping voices, preserving attacks rather than starting their envelopes mid-note.
  // Bounds are constant for this request. Prepare them once, preserving the
  // old/new traversal order and the same overlap-growth/convergence policy.
  const selectedTracks = new Set(e.trackIds),
    candidates = [];
  for (const note of [...oldNotes, ...newNotes]) {
    if (e.noteId ? note.id !== e.noteId : !selectedTracks.has(note.trackId)) continue;
    candidates.push(__mlNoteSpan(note, e.composer, e.bpm));
  }
  let updated = true,
    iterations = 0;
  while (updated && iterations++ < 256) {
    updated = false;
    for (const span of candidates) {
      if (span.start < end + 0.025 && span.end > start - 0.025) {
        const ns = Math.max(0, Math.min(start, span.start)),
          ne = Math.max(end, span.end);
        if (ns < start - 1e-6 || ne > end + 1e-6) ((start = ns), (end = ne), (updated = true));
      }
    }
  }
  const duration = E$(e),
    lo = Math.max(0, start),
    hi = Math.min(duration + 0.02, end + 0.04);
  if (hi <= lo || hi - lo > duration * 0.7) return null;
  return { startSec: lo, endSec: hi };
}
function __mlSpliceBuffer(/** @type {AudioBuffer} */ oldBuffer, /** @type {AudioBuffer} */ fragment, /** @type {import('../ts/melodic/melodicRender').RenderRegion} */ region) {
  const sr = oldBuffer.sampleRate,
    begin = Math.max(0, Math.round(region.startSec * sr)),
    end = Math.min(oldBuffer.length, begin + fragment.length);
  const out = new AudioBuffer({
    numberOfChannels: oldBuffer.numberOfChannels,
    length: oldBuffer.length,
    sampleRate: sr
  });
  const fade = Math.min(Math.round(sr * 0.009), Math.floor((end - begin) / 4));
  for (let ch = 0; ch < oldBuffer.numberOfChannels; ch++) {
    const dest = out.getChannelData(ch),
      old = oldBuffer.getChannelData(ch),
      patch = fragment.getChannelData(Math.min(ch, fragment.numberOfChannels - 1));
    dest.set(old);
    for (let i = begin; i < end; i++) {
      const k = i - begin,
        alpha = Math.min(1, fade > 0 ? k / fade : 1, fade > 0 ? (end - 1 - i) / fade : 1);
      dest[i] = old[i] * (1 - alpha) + patch[k] * alpha;
    }
  }
  return out;
}
/** @param {Xen.RenderRequest} e @param {import('../ts/melodic/melodicRender').RenderOptions} [opts] @returns {Promise<AudioBuffer>} Shared with the cache: read only. */
async function __mlRenderCached(e, opts = {}) {
  const desc = __mlCacheDescriptor(e, opts),
    optionsKey = JSON.stringify(opts),
    old = __mlCacheEntries.find((item) => item.optionsKey === optionsKey) ?? null;
  const match = __mlCacheEntries.find((item) => item.descriptor.key === desc.key);
  if (match) return match.buffer;
  if (__mlInFlight?.key === desc.key) return __mlInFlight.promise;
  const region = old?.descriptor ? __mlPartialSpan(old.descriptor, desc, e, old.buffer) : null;
  // Without a compatible unchanged background, fall back to the complete offline mix.
  const work = (async () => {
    const partial = region ? await z$(e, { ...opts, regionSec: region }) : null;
    const buffer = partial
      ? __mlSpliceBuffer(
          /** @type {import('../ts/melodic/melodicRender').PreparedMix} */ (old).buffer,
          partial,
          /** @type {import('../ts/melodic/melodicRender').RenderRegion} */ (region)
        )
      : await z$(e, opts);
    if (
      __mlInFlight?.key === desc.key &&
      buffer.length * buffer.numberOfChannels * 4 < 90 * 1024 * 1024
    ) {
      __mlPrepared = { descriptor: desc, buffer, optionsKey };
      __mlCacheEntries = __mlCacheEntries
        .filter((item) => item.optionsKey !== optionsKey)
        .concat(__mlPrepared)
        .slice(-3);
      while (
        __mlCacheEntries.length > 1 &&
        __mlCacheEntries.reduce(
          (bytes, item) => bytes + item.buffer.length * item.buffer.numberOfChannels * 4,
          0
        ) >
          90 * 1024 * 1024
      )
        __mlCacheEntries.shift();
    }
    return buffer;
  })();
  __mlInFlight = { key: desc.key, promise: work };
  try {
    return await work;
  } finally {
    if (__mlInFlight?.key === desc.key) __mlInFlight = null;
  }
}

// F3.25: session-local synchronized independent track stems for live solo audition.
// Does not mutate notes, does not touch Forge / instrument realtime hotpath.
let /** @type {string | null} */ __mlSoloTrackId = null;
/** StemPlan.key → stem, the longest unused first. @type {Map<string, AudioBuffer>} */
const __mlStemCache = new Map();
let __mlStemCacheBytes = 0;
const __mlStemCacheLimit = 112 * 1024 * 1024;
/** @param {Xen.RenderRequest} e @param {import('../ts/melodic/melodicRender').StemId} trackId @returns {import('../ts/melodic/melodicRender').StemPlan} */
function __mlStemDescriptor(e, trackId) {
  const normalized =
    trackId === "__drums__"
      ? { ...e.composer, notes: [], tracks: [], activeTrackIds: [] }
      : {
          ...e.composer,
          tracks: e.composer.tracks.map((t) => ({ ...t, enabled: true, volume: 0.8, pan: 0 })),
          activeTrackIds: e.composer.tracks.map((t) => t.id)
        };
  const /** @type {Xen.RenderRequest} */ request = {
    ...e,
    composer: normalized,
    trackIds: trackId === "__drums__" ? [] : [trackId],
    noteId: null
  };
  if (trackId === "__drums__") {
    // Render precisely the drum source's own cycle, not the larger Melodic timeline.
    const drumBars = u9e(e);
    request.bars = drumBars;
    request.composer = { ...normalized, bars: drumBars };
  }
  const spec = {
    tailSec: 0.02,
    excludeDrums: trackId !== "__drums__",
    drumOnly: trackId === "__drums__"
  };
  if (trackId === "__drums__")
    return {
      request,
      spec,
      key:
        trackId +
        "|" +
        JSON.stringify({
          duration: E$(request),
          barDuration: sD(request),
          sampleRate: 44100,
          tailSec: 0.02,
          customDrumPattern: request.customDrumPattern,
          drumPattern: request.drumPattern,
          drumKit: request.drumKit,
          drumSegmentsPerBar: request.drumSegmentsPerBar,
          drumSegmentMarkers: request.drumSegmentMarkers,
          drumLevel: request.drumLevel,
          drumStyle: request.drumStyle,
          drumLaneKitOverrides: request.drumLaneKitOverrides,
          drumLaneSettings: request.drumLaneSettings
        })
    };
  // Cache only this stem's musical inputs; editing another instrument keeps it reusable.
  const ownNotes = request.composer.notes.filter((note) => note.trackId === trackId),
    ownTrack = request.composer.tracks.find((track) => track.id === trackId);
  const referenced = new Set(
    [ownTrack?.instrumentPreset, ...ownNotes.map((note) => note.instrumentPresetOverride)].filter(
      Boolean
    )
  );
  const /** @type {Xen.LoopComposer} */ localComposer = {
    ...request.composer,
    tracks: ownTrack ? [ownTrack] : [],
    notes: ownNotes,
    activeTrackIds: [trackId]
  };
  for (const bank of /** @type {('nodalInstruments' | 'entrophonInstruments')[]} */ (["nodalInstruments", "entrophonInstruments"]))
    if (localComposer[bank])
      localComposer[bank] = Object.fromEntries(
        Object.entries(localComposer[bank]).filter(([id]) => referenced.has(id))
      );
  const descriptor = __mlCacheDescriptor({ ...request, composer: localComposer }, spec);
  return { request, spec, key: trackId + "|" + E$(request) + "|" + descriptor.key };
}
/* One active drum-stem render and one latest request; transport owns its timing snapshot. */
/** Stems that are being rendered. `preparationSignal`: whoever asked first may cancel it.
 * @type {Map<string, Promise<AudioBuffer> & { preparationSignal?: AbortSignal }>} */
const __mlStemInFlight = new Map();
let /** @type {import('../ts/melodic/melodicRender').DrumRefreshJob | null} */ __mlDrumRefreshRunning = null,
  /** @type {import('../ts/melodic/melodicRender').DrumRefreshJob | null} */ __mlDrumRefreshPending = null;
/** Tempo and length of the loop that is sounding, drums of the new request. @param {Xen.RenderRequest} e @param {Xen.LoopPlayback} playing @returns {Xen.RenderRequest} */
function __mlSnapshotDrumRequest(e, playing) {
  const clock = playing.drumRenderRequest || e;
  const result = {
    ...clock,
    composer: { ...clock.composer, notes: [], tracks: [], activeTrackIds: [] }
  };
  for (const key of /** @type {(keyof import('../ts/melodic/melodicRender').DrumPart)[]} */ ([
    "customDrumPattern",
    "drumPattern",
    "drumKit",
    "drumLaneSettings",
    "drumLaneKitOverrides",
    "drumLevel",
    "drumSegmentsPerBar",
    "drumSegmentMarkers",
    "drumCycleBars"
  ]))
    result[key] = e[key];
  return JSON.parse(JSON.stringify(result));
}
/** One track alone, or all drums; the ends are silent, so it can be repeated. @param {Xen.RenderRequest} e @param {import('../ts/melodic/melodicRender').StemId} trackId @returns {Promise<AudioBuffer>} Shared with the cache: read only. */
async function __mlGetStem(e, trackId) {
  const { request, spec, key } = __mlStemDescriptor(e, trackId);
  const found = __mlStemCache.get(key);
  if (found) {
    __mlStemCache.delete(key);
    __mlStemCache.set(key, found);
    return found;
  }
  const pending = __mlStemInFlight.get(key);
  if (pending?.preparationSignal?.aborted) __mlStemInFlight.delete(key);
  else if (pending) return pending;
  /** @type {Promise<AudioBuffer> & { preparationSignal?: AbortSignal }} */
  const promise = (async () => {
    let buffer;
    if (trackId !== "__drums__" && !e.composer.notes.some((note) => note.trackId === trackId))
      buffer = new AudioBuffer({
        numberOfChannels: 1,
        sampleRate: 44100,
        length: Math.ceil((E$(e) + 0.02) * 44100)
      });
    else {
      if (trackId === "__drums__") __drumLiveBuildHold++;
      try {
        buffer = await z$(request, spec);
      } finally {
        if (trackId === "__drums__") __drumLiveBuildHold--;
      }
    }
    /* ML-CLICK-01: the stem loops hard (loopStart 0 → loopEnd). A stem that does not start/end at zero clicks at every wrap: 2 ms edge ramps make the seam silent. */
    if (!buffer.__xenDeclicked) {
      const n = Math.min(Math.round(buffer.sampleRate * 0.002), buffer.length >> 1);
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const d = buffer.getChannelData(c);
        for (let i = 0; i < n; i++) {
          const g = i / n;
          d[i] *= g;
          d[d.length - 1 - i] *= g;
        }
      }
      buffer.__xenDeclicked = true;
    }
    const bytes = buffer.length * buffer.numberOfChannels * 4;
    if (bytes <= __mlStemCacheLimit) {
      const previous = __mlStemCache.get(key);
      if (previous) __mlStemCacheBytes -= previous.length * previous.numberOfChannels * 4;
      __mlStemCache.set(key, buffer);
      __mlStemCacheBytes += bytes;
      while (__mlStemCacheBytes > __mlStemCacheLimit && __mlStemCache.size > 1) {
        const first = /** @type {string} */ (__mlStemCache.keys().next().value),
          evicted = /** @type {AudioBuffer} */ (__mlStemCache.get(first));
        __mlStemCache.delete(first);
        __mlStemCacheBytes -= evicted.length * evicted.numberOfChannels * 4;
      }
    }
    return buffer;
  })();
  promise.preparationSignal = e.signal;
  __mlStemInFlight.set(key, promise);
  try {
    return await promise;
  } finally {
    if (__mlStemInFlight.get(key) === promise) __mlStemInFlight.delete(key);
  }
}

let __mlDrumsAudible = false,
  __mlDrumSwitchGeneration = 0;
// Separate instrument faders from immutable PCM stem preparation. When the user
// moves a slider while playing, only the already-existing WebAudio GainNode ramps.

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/** @param {GainNode | null | undefined} gain @param {number} target @param {number} now */
function __mlFadeGain(gain, target, now, seconds = 0.018) {
  if (!gain) return;
  if (typeof gain.gain.cancelAndHoldAtTime === "function") gain.gain.cancelAndHoldAtTime(now);
  else {
    const current = gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(current, now);
  }
  gain.gain.linearRampToValueAtTime(target, now + seconds);
}

/* xen-lazy:canonical */

/** Exchanges the drums of the sounding loop. @param {Xen.PlayRequest} e @returns {Promise<boolean>} false = no loop with drums is sounding, or a newer wish came first */
function __mlRefreshLiveDrumStem(e) {
  const playing = b9e();
  if (!playing?.stemGains || !playing.stemBuffers.has("__drums__")) return Promise.resolve(false);
  const request = __mlSnapshotDrumRequest(e, playing),
    key = __mlStemDescriptor(request, "__drums__").key;
  if (__mlDrumRefreshPending?.playing === playing && __mlDrumRefreshPending.key === key)
    return __mlDrumRefreshPending.promise;
  if (
    __mlDrumRefreshRunning?.playing === playing &&
    __mlDrumRefreshRunning.key === key &&
    __mlDrumRefreshRunning.generation === __mlDrumSwitchGeneration
  )
    return __mlDrumRefreshRunning.promise;
  const generation = ++__mlDrumSwitchGeneration;
  if (__mlDrumRefreshPending) {
    __mlDrumRefreshPending.resolve(false);
    __mlDrumRefreshPending = null;
  }
  if (key === playing.drumDescriptorKey) return Promise.resolve(true);
  let /** @type {any} */ resolve, /** @type {any} */ reject;
  const /** @type {Promise<boolean>} */ promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  __mlDrumRefreshPending = { playing, request, key, generation, promise, resolve, reject };
  __mlPumpDrumRefresh();
  return promise;
}
async function __mlPumpDrumRefresh() {
  if (__mlDrumRefreshRunning || !__mlDrumRefreshPending) return;
  const job = __mlDrumRefreshPending;
  __mlDrumRefreshPending = null;
  __mlDrumRefreshRunning = job;
  const { playing, request, key, generation } = job;
  const current = () =>
    generation === __mlDrumSwitchGeneration && b9e() === playing && uP(playing.token);
  try {
    if (!current()) {
      job.resolve(false);
      return;
    }
    const buffer = await __mlGetStem(request, "__drums__");
    if (!current()) {
      job.resolve(false);
      return;
    }
    const /** @type {AudioContext} */ ctx = playing.ctx,
      now = ctx.currentTime,
      start = Math.max(now + 0.024, playing.drumSwapUntilSec || 0);
    const duration = Math.min(buffer.duration, __mlStemPeriodSec(playing, "__drums__", request));
    const pos =
      (((playing.loopOffsetSec + start - playing.startTime) % duration) + duration) % duration;
    const nextSource = ctx.createBufferSource(),
      nextGain = ctx.createGain();
    nextSource.buffer = __mlFoldedLoop(buffer, duration);
    nextSource.loop = true;
    nextSource.loopStart = 0;
    nextSource.loopEnd = Math.min(duration, /** @type {AudioBuffer} */ (nextSource.buffer).duration);
    nextSource.connect(nextGain);
    nextGain.connect(__XenEQ.route(ctx, "drum", __f48GetDrumRack(ctx, playing.master).input));
    nextGain.gain.setValueAtTime(0, start);
    const level =
      (playing.drumMonitorExplicit || __mlDrumsAudible) && __mlSoloTrackId === null ? 1 : 0;
    nextGain.gain.linearRampToValueAtTime(level, start + 0.045);
    nextSource.start(start, pos);
    Mx(nextSource);
    Mx(nextGain);
    const oldGain = playing.stemGains.get("__drums__"),
      oldSource = playing.stemSourceById?.get("__drums__");
    __mlFadeGain(oldGain, 0, start, 0.045);
    if (oldSource) {
      oldSource.addEventListener(
        "ended",
        () => {
          try {
            oldSource.disconnect();
          } catch {}
          try {
            oldGain?.disconnect();
          } catch {}
          h9e(oldSource);
          h9e(oldGain);
          playing.stemSources = playing.stemSources.filter((source) => source !== oldSource);
        },
        { once: true }
      );
      try {
        oldSource.stop(start + 0.062);
      } catch {}
    }
    playing.stemSources = playing.stemSources.concat(nextSource);
    playing.stemSourceById?.set("__drums__", nextSource);
    playing.stemGains.set("__drums__", nextGain);
    playing.stemBuffers.set("__drums__", buffer);
    playing.drumSource = nextSource;
    playing.drumRenderRequest = request;
    playing.drumDescriptorKey = key;
    playing.drumSwapUntilSec = start + 0.062;
    try {
      __xenDrumEchoCompanionSync();
    } catch {}
    job.resolve(true);
  } catch (error) {
    if (current()) job.reject(error);
    else job.resolve(false);
  } finally {
    __mlDrumRefreshRunning = null;
    __mlPumpDrumRefresh();
  }
}

/** Length of the cycle of one stem. @param {Xen.LoopPlayback} playing @param {import('../ts/melodic/melodicRender').StemId} trackId */
function __mlStemPeriodSec(playing, trackId, drumRequest = playing.drumRenderRequest) {
  if (trackId === "__drums__") return Math.max(0.05, cD(drumRequest) || playing.totalDurationSec);
  return Math.max(0.05, playing.melodicDurationSec || playing.totalDurationSec);
}
/* ML-CLICK-02: the stem buffer holds the cycle PLUS the trailing release; the loop wraps at the cycle end. A last note still sounding there was cut
   dead (click) and its tail never met the first note. The tail is folded onto the cycle start (a true loop), so the wrap is continuous. */
/* LOOP-SEAM-01: a loop whose end does not meet its start clicks at every wrap. No fade: the mismatch (where the signal WOULD continue at the end versus where the
   start really is, value and slope) is measured and glided away over the last ~15 ms with a raised-cosine offset, so the end flows into the start and the
   waveform keeps its level. Returns a smoothed COPY (cached per buffer + region); the original (export, display) stays untouched. */
const /** @type {WeakMap<AudioBuffer, { key: string, out: AudioBuffer }>} */ __xenLoopSeamCache = new WeakMap();
function __xenLoopSeam(
  /** @type {AudioBuffer | null | undefined} */ buffer,
  startSec = 0,
  endSec = /** @type {AudioBuffer} */ (buffer)?.duration
) {
  if (!buffer || !(endSec > startSec)) return buffer;
  const sr = buffer.sampleRate,
    a = Math.max(0, Math.round(startSec * sr)),
    b = Math.min(buffer.length, Math.round(endSec * sr)),
    n = b - a;
  if (n < 64) return buffer;
  const key = a + ":" + b,
    hit = __xenLoopSeamCache.get(buffer);
  if (hit && hit.key === key) return hit.out;
  const M = Math.max(8, Math.min(Math.round(0.015 * sr), n >> 2));
  let changed = false;
  const out = new AudioBuffer({
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: sr,
    length: buffer.length
  });
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const x = buffer.getChannelData(c),
      y = out.getChannelData(c);
    y.set(x);
    const predicted = x[b - 1] + (x[b - 1] - x[b - 2]),
      d = x[a] - predicted;
    if (!(Math.abs(d) > 1e-4)) continue;
    changed = true;
    for (let i = 0; i < M; i++) {
      const w = 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / M);
      y[b - M + i] = x[b - M + i] + d * w;
    }
  }
  const res = changed ? out : buffer;
  __xenLoopSeamCache.set(buffer, { key, out: res });
  return res;
}
globalThis.__xenLoopSeam = __xenLoopSeam;
/* LOOP-SEAM-02: click test + musical repair for a loop cut out of a longer recording (the purple mask). The test compares the jump at the wrap
   (last sample → first sample, slope-corrected) with the signal's own sample-to-sample motion and the level right before / after the seam.
   The repair is no fade: the first ~30 ms of the loop are cross-blended (equal power) from what REALLY follows the loop end in the recording into the
   loop start. At the wrap the loop therefore continues exactly as the recording would (sample after loop end = first loop sample), then glides
   into its own start. Without audio after the end (mask at the file end) the end is glided onto the start instead (LOOP-SEAM-01). The original stays untouched. */
/** @param {Float32Array} x @param {number} a First sample of the loop @param {number} b End, not included @param {number} sr @returns {import('../ts/melodic/melodicRender').SeamTest} */
function __xenSeamTest(x, a, b, sr) {
  const n = b - a;
  if (n < 256) return { click: false };
  const w = Math.max(16, Math.min(Math.round(0.004 * sr), n >> 3));
  let d = 0;
  for (let k = a + 1; k < a + w; k++) d += Math.abs(x[k] - x[k - 1]);
  for (let k = b - w + 1; k < b; k++) d += Math.abs(x[k] - x[k - 1]);
  d /= Math.max(1, 2 * (w - 1));
  const jump = Math.abs(x[a] - (x[b - 1] + (x[b - 1] - x[b - 2])));
  let e1 = 0,
    e2 = 0;
  for (let k = 0; k < w; k++) {
    e1 += x[b - w + k] * x[b - w + k];
    e2 += x[a + k] * x[a + k];
  }
  const r1 = Math.sqrt(e1 / w),
    r2 = Math.sqrt(e2 / w),
    lv = Math.max(r1, r2) / Math.max(1e-5, Math.min(r1, r2));
  return {
    click: jump > Math.max(0.004, 3 * d) || (lv > 2.5 && Math.max(r1, r2) > 0.01),
    jump,
    motion: d,
    levelRatio: lv
  };
}
/** The loop as its own piece of audio, repaired where needed.
 * @param {Float32Array} x @param {number} a @param {number} b @param {number} sr @param {import('../ts/melodic/melodicRender').SeamTest | null} [force] Result of a test that was made before @returns {import('../ts/melodic/melodicRender').SeamRepair} */
function __xenSeamRegion(x, a, b, sr, force = null) {
  const n = b - a,
    out = Float32Array.from(x.subarray(a, b));
  const t = force ?? __xenSeamTest(x, a, b, sr);
  if (!t.click) return { data: out, test: t, repaired: false };
  const after = x.length - b,
    M = Math.min(Math.round(0.03 * sr), n >> 2, after);
  if (M >= 32) {
    for (let i = 0; i < M; i++) {
      const g = (((i + 0.5) / M) * Math.PI) / 2;
      out[i] = x[a + i] * Math.sin(g) + x[b + i] * Math.cos(g);
    }
    return { data: out, test: t, repaired: "continuation" };
  }
  const G = Math.max(8, Math.min(Math.round(0.015 * sr), n >> 2)),
    dd = out[0] - (out[n - 1] + (out[n - 1] - out[n - 2]));
  for (let i = 0; i < G; i++) {
    const w = 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / G);
    out[n - G + i] += dd * w;
  }
  return { data: out, test: t, repaired: "glide" };
}
/* the same repair for every channel of a mask (decision taken once, on the mono sum, so L and R stay coherent) */
/** @param {Float32Array[]} channels @param {Float32Array | null | undefined} mono @param {number} a @param {number} b @param {number} sr */
function __xenSeamChannels(channels, mono, a, b, sr) {
  const t = __xenSeamTest(mono || channels[0], a, b, sr);
  return { channels: channels.map((c) => __xenSeamRegion(c, a, b, sr, t).data), test: t };
}
globalThis.__xenSeamTest = __xenSeamTest;
globalThis.__xenSeamRegion = __xenSeamRegion;
globalThis.__xenSeamChannels = __xenSeamChannels;
const /** @type {WeakMap<AudioBuffer, { n: number, out: AudioBuffer }>} */ __mlLoopFold = new WeakMap();
function __mlFoldedLoop(/** @type {AudioBuffer} */ buffer, /** @type {number} */ period) {
  const n = Math.round(period * buffer.sampleRate);
  if (n < 2 || buffer.length <= n + 1) return buffer;
  const hit = __mlLoopFold.get(buffer);
  if (hit && hit.n === n) return hit.out;
  const out = new AudioBuffer({
      numberOfChannels: buffer.numberOfChannels,
      sampleRate: buffer.sampleRate,
      length: n
    }),
    tail = Math.min(buffer.length - n, n);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const src = buffer.getChannelData(c),
      dst = out.getChannelData(c);
    dst.set(src.subarray(0, n));
    for (let i = 0; i < tail; i++) dst[i] += src[n + i];
  }
  const smooth = /** @type {AudioBuffer} */ (__xenLoopSeam(out, 0, n / buffer.sampleRate));
  __mlLoopFold.set(buffer, { n, out: smooth });
  return smooth;
}
/** Starts a player for every stem. @param {Xen.LoopPlayback} playing @param {number} offset Seconds into the loop @param {number} when */
function __mlLaunchStemSources(playing, offset, when) {
  const /** @type {AudioBufferSourceNode[]} */ starts = [];
  playing.stemSourceById = new Map();
  for (const [trackId, buffer] of playing.stemBuffers) {
    const source = playing.ctx.createBufferSource();
    const period = Math.min(buffer.duration, __mlStemPeriodSec(playing, trackId));
    // The shared audio clock stays put; each source wraps on its OWN musical cycle.
    const localOffset = ((offset % period) + period) % period;
    source.buffer = __mlFoldedLoop(buffer, period);
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = Math.min(period, source.buffer.duration);
    source.connect(playing.trackPanners?.get(trackId) ?? /** @type {GainNode} */ (playing.stemGains.get(trackId)));
    source.start(when, localOffset);
    Mx(source);
    starts.push(source);
    playing.stemSourceById.set(trackId, source);
  }
  playing.stemSources = starts;
  playing.drumSource = playing.stemSourceById?.get("__drums__") || null;
  try {
    __xenDrumEchoCompanionSync();
  } catch {}
  return starts;
}

/* DRUM-ECHO-LANES-01 (preview playback): the drums play as one pre-rendered stem, so the lanes are no longer separable there.
 * With a lane selection the Dub Echo gets a companion stem in which only the ticked lanes play (dry, no hall), looping in step
 * with the drum stem on the same session clock and feeding the rack's echo input. All ticked: no companion (the bus feeds the echo). */
/** Echo copy of the running drum stem: plays beside it until the drums change.
 * @type {{ playing: Xen.LoopPlayback, key: string, token: object, source: AudioBufferSourceNode | null, gain: GainNode | null } | null} */
let __xenEchoComp = null;
/** @param {Xen.RenderRequest | undefined} req @returns {import('../ts/live/drumMachine').DrumGrid | null} */
function __xenDrumEchoLaneGrid(req) {
  // the same grid the drum preview renders: the request's own pattern, else the shared drum machine's live grid
  const bridge = typeof __mlSharedDrumMachine !== "undefined" ? __mlSharedDrumMachine : null;
  const src =
    req?.customDrumPattern ||
    (bridge ? bridge.liveEdit?.grid || __mlGridFromSelection(bridge.snapshot) : null);
  if (!src) return null;
  const g = JSON.parse(JSON.stringify(src));
  g.useCustom = true;
  return g;
}
/** The same drums with only the chosen lanes. @param {Xen.RenderRequest} req @param {number} mask One bit for each lane */
function __xenDrumEchoLaneRequest(req, mask) {
  const grid = __xenDrumEchoLaneGrid(req);
  if (!grid?.laneSteps) return null;
  for (const lane of Object.keys(grid.laneSteps))
    if (!(mask & __xenDrumEchoLaneBit(lane)))
      grid.laneSteps[lane] = grid.laneSteps[lane].map(() => 0);
  if (grid.stepPrograms)
    for (const row of Object.values(grid.stepPrograms))
      if (Array.isArray(row))
        for (const prog of row) if (prog && typeof prog === "object") prog.hall = 0;
  const r = JSON.parse(JSON.stringify({ ...req, signal: undefined }));
  r.customDrumPattern = grid;
  r.drumPattern = undefined;
  r.__echoLanes = mask;
  return r;
}
function __xenDrumEchoCompanionStop(fade = true) {
  const c = __xenEchoComp;
  __xenEchoComp = null;
  if (!c || !c.source) return;
  try {
    const ctx = c.source.context,
      t = ctx.currentTime;
    if (fade) {
      /** @type {GainNode} */ (c.gain).gain.cancelScheduledValues(t);
      /** @type {GainNode} */ (c.gain).gain.setValueAtTime(/** @type {GainNode} */ (c.gain).gain.value, t);
      /** @type {GainNode} */ (c.gain).gain.linearRampToValueAtTime(0, t + 0.04);
    }
    c.source.stop(t + (fade ? 0.05 : 0));
  } catch {}
}
async function __xenDrumEchoCompanionSync() {
  const playing = b9e(),
    params = typeof __f48RackParams !== "undefined" ? __f48RackParams : null;
  const mask = (params?.drumEchoLanes ?? __xenDrumEchoLaneAll) & __xenDrumEchoLaneAll;
  const req = playing?.drumRenderRequest;
  const want = !!(
    playing &&
    req &&
    playing.stemBuffers?.has("__drums__") &&
    params &&
    params.drumEcho > 0.001 &&
    mask !== __xenDrumEchoLaneAll &&
    mask !== 0
  );
  const grid = want ? __xenDrumEchoLaneGrid(req) : null;
  const key =
    want && grid
      ? mask + "|" + (playing.drumDescriptorKey || "") + "|" + JSON.stringify(grid.laneSteps || {})
      : null;
  if (__xenEchoComp && (__xenEchoComp.playing !== playing || __xenEchoComp.key !== key))
    __xenDrumEchoCompanionStop(true);
  if (!want || !key || __xenEchoComp) return;
  const token = {};
  __xenEchoComp = { playing, key, token, source: null, gain: null };
  try {
    const variant = __xenDrumEchoLaneRequest(req, mask);
    if (!variant) throw Error("no drum grid");
    const buffer = await __mlGetStem(variant, "__drums__");
    if (__xenEchoComp?.token !== token || b9e() !== playing) return;
    const /** @type {AudioContext} */ ctx = playing.ctx,
      start = ctx.currentTime + 0.03;
    const duration = Math.min(buffer.duration, __mlStemPeriodSec(playing, "__drums__")); // the running drum stem's cycle
    const pos =
      (((playing.loopOffsetSec + start - playing.startTime) % duration) + duration) % duration;
    const tap = __f48GetDrumRack(ctx, playing.master).echoInput?.();
    if (!tap) return;
    const src = ctx.createBufferSource(),
      gain = ctx.createGain();
    src.buffer = __mlFoldedLoop(buffer, duration);
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = Math.min(duration, /** @type {AudioBuffer} */ (src.buffer).duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(
      (playing.drumMonitorExplicit || __mlDrumsAudible) && __mlSoloTrackId === null ? 1 : 0,
      start + 0.04
    );
    src.connect(gain);
    gain.connect(tap);
    src.start(start, pos);
    Mx(src);
    Mx(gain);
    __xenEchoComp.source = src;
    __xenEchoComp.gain = gain;
  } catch (error) {
    if (__xenEchoComp?.token === token) __xenEchoComp = null;
    console.warn("[xensonar][drum-echo-lanes] companion stem", error);
  }
}

let /** @type {AudioContext | null} */ cP = null,
  /** Every node of the previews; stopping releases them. @type {any[]} */ pS = [],
  /** Pending drawing of the playhead. @type {number | null} */ xx = null,
  /** Number of the newest playback. */ JM = 0,
  /** The loop that is sounding. @type {Xen.LoopPlayback | null} */ iv = null,
  /** @type {import('../ts/melodic/melodicRender').PlaybackPhase} */ __mlPhase = "idle";
const /** @type {Set<(phase: import('../ts/melodic/melodicRender').PlaybackPhase) => void>} */ __mlPhaseListeners = new Set();
function __mlSetPhase(/** @type {import('../ts/melodic/melodicRender').PlaybackPhase} */ e) {
  if (__mlPhase === e) return;
  __mlPhase = e;
  __mlPhaseListeners.forEach((t) => t(e));
}
/* LIVE-ISOLATION-02: The shared Audition context belongs only to previews.
 * A stopped preview is quiet before its context may be suspended.
 * A new audition cancels pending idle disposal and serializes against an
 * already-started suspension; it never touches the live-room AudioContext. */
let __xenAuditionIdleVersion = 0,
  /** @type {ReturnType<typeof setTimeout> | null} */ __xenAuditionIdleTimer = null,
  /** @type {Promise<void> | null} */ __xenAuditionSuspendJob = null,
  __xenAuditionInUse = false;
function __xenAuditionClaim() {
  __xenAuditionInUse = true;
  __xenAuditionIdleVersion++;
  if (__xenAuditionIdleTimer !== null) {
    clearTimeout(__xenAuditionIdleTimer);
    __xenAuditionIdleTimer = null;
  }
}
function __xenAuditionScheduleIdle() {
  const version = __xenAuditionIdleVersion,
    ctx = cP;
  if (!ctx || ctx.state !== "running" || pS.length || iv || __xenAuditionInUse) return;
  if (__xenAuditionIdleTimer !== null) clearTimeout(__xenAuditionIdleTimer);
  // 1.2 seconds of actual idle time avoids churn on rapid restart.
  __xenAuditionIdleTimer = setTimeout(async () => {
    __xenAuditionIdleTimer = null;
    if (
      version !== __xenAuditionIdleVersion ||
      ctx !== cP ||
      ctx.state !== "running" ||
      pS.length ||
      iv ||
      __xenAuditionInUse
    )
      return;
    let job = null;
    try {
      job = ctx.suspend();
      __xenAuditionSuspendJob = job;
      await job;
    } catch {
    } finally {
      if (__xenAuditionSuspendJob === job) __xenAuditionSuspendJob = null;
    }
    // Recovery from the in-flight suspend/new-start race: never strand an
    // active audition in the suspended state.
    if (version !== __xenAuditionIdleVersion && ctx === cP && /** @type {AudioContextState} */ (ctx.state) === "suspended") {
      try {
        await ctx.resume();
      } catch {}
    }
  }, 1200);
}
/* xen-lazy:canonical */ function p9e() {
  __xenAuditionClaim();
  if (cP && cP.state !== "closed") return cP;
  const isDesktop = !!(typeof window < "u" && window.__xenDesktopRuntime === "electron");
  /** @type {AudioContextOptions} */
  const opts = isDesktop ? { latencyHint: 0.15 } : { latencyHint: "playback" };
  try {
    cP = new AudioContext(opts);
  } catch {
    cP = new AudioContext();
  }
  if (isDesktop && cP) cP.__xenSkipDesktopTap = true;
  return cP;
}
function Mx(e) {
  pS.push(e);
}
function h9e(e) {
  pS = pS.filter((t) => t !== e);
}
function f9e() {
  const nodes = pS;
  pS = [];
  /* ML-DRAG-CLICK-04: fade EVERY preview master (a leaked one stayed audible and summed with the next note), release the nodes once after the last fade. */
  const masters = nodes.filter((node) => node.__f49PreviewMaster);
  const release = () => {
    for (const node of nodes) {
      try {
        if (typeof node.stop === "function") node.stop();
      } catch {}
      try {
        node.disconnect();
      } catch {}
    }
    __xenAuditionScheduleIdle();
  };
  if (!masters.length) {
    release();
    return;
  }
  let left = masters.length;
  for (const master of masters)
    __f49FadeAndRelease(
      master,
      0.02,
      () => {
        if (--left === 0) release();
      },
      master.context
        ? Math.min(0.04, Math.max(0.012, (Number(master.context.baseLatency) || 0) * 2 + 0.006))
        : 0
    );
}
function g9e() {
  return ((JM += 1), JM);
}
/** Is this still the newest playback? @param {number} e */
function uP(e) {
  return e === JM;
}
function b9e() {
  return iv;
}
function y9e(/** @type {Xen.LoopPlayback} */ e) {
  iv = e;
}
function yA(e) {
  xx = e;
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function hS() {
  if (typeof cancelEntrophonMelodicPreparation === "function") cancelEntrophonMelodicPreparation();
  iv?.nodalTransport?.halt ? iv.nodalTransport.halt() : iv?.nodalTransport?.stop();
  ((JM += 1),
    (iv = null),
    xx != null && typeof cancelAnimationFrame < "u" && (cancelAnimationFrame(xx), (xx = null)),
    (__xenAuditionInUse = false),
    f9e(),
    __mlSetPhase("idle"));
}
/** @param {AudioContext} e */
function xz(e) {
  const vc = globalThis.__XenVisualClock;
  return vc ? vc.audioNow(e) : e.currentTime;
}
const A9e = {
  kick: "kick",
  snare: "snare",
  hatClosed: "hat_closed",
  hatOpen: "hat_open",
  clap: "clap",
  perc: "perc"
};
function ew(/** @type {ArrayLike<number>} */ e, t) {
  const n = e.length;
  if (!n) return 0;
  const a = clampNumLo(t, 0, 1) * Math.max(0, n - 1),
    o = Math.floor(a),
    i = Math.min(n - 1, o + 1),
    s = a - o,
    l = Number(e[o] ?? 0),
    c = Number(e[i] ?? l);
  return l + (c - l) * s;
}
function B$(/** @type {import('../ts/runtime/localFieldCurves').LocalFieldState[]} */ e, t = 96) {
  const n = e.map((a) => ({ field: a, curve: gc(a, Math.max(32, t)).resolved })),
    r = new Float32Array(Math.max(32, t));
  for (let a = 0; a < r.length; a += 1) {
    const o = r.length <= 1 ? 0 : a / Math.max(1, r.length - 1);
    let i = 0;
    (n.forEach(({ curve: s }) => {
      i += vS(ew(s, o));
    }),
      (r[a] = i));
  }
  return r;
}
/** @param {import('../ts/melodic/melodicRender').PitchBend} e */
function D$(e) {
  const {
      param: t,
      noteStart: n,
      noteEnd: r,
      oscStart: a,
      oscStop: o,
      baseFrequency: i,
      semitoneCurve: s
    } = e,
    l = Math.max(a + 0.01, Math.min(r, o)),
    c = l - a;
  if (c <= 0.01 || s.length < 2) {
    t.setValueAtTime(i, a);
    return;
  }
  const d = Math.max(1e-4, r - n),
    p = clampNumLo((a - n) / d, 0, 1),
    f = clampNumLo((l - n) / d, p, 1),
    b = Math.max(24, Math.ceil(c * 180)),
    g = new Float32Array(b);
  for (let y = 0; y < b; y += 1) {
    const x = b <= 1 ? 0 : y / Math.max(1, b - 1),
      A = p + (f - p) * x,
      M = ew(s, A);
    g[y] = Math.max(
      20,
      Math.min(
        Number.isFinite(e.maxFrequency) ? Math.max(20, Math.min(20000, /** @type {number} */ (e.maxFrequency))) : 12e3,
        i * Math.pow(2, M / 12)
      )
    );
  }
  (t.setValueAtTime(g[0] ?? i, a),
    t.setValueCurveAtTime(g, a, c),
    t.setValueAtTime(g[g.length - 1] ?? i, l));
}
/** The sound a figure brought along; null = the instrument plays. @param {Xen.ComposerNote} e @returns {import('../ts/live/rootFollowLoop').SynthNotePreset | null} */
function x9e(e) {
  const t = e.carrierIntegralTimbre;
  if (
    !t ||
    t.schemaVersion !== "carrier-integral-timbre-v1" ||
    !Array.isArray(t.oscillators) ||
    t.oscillators.length === 0
  )
    return null;
  const n = t.oscillators
    .map((r) => ({
      type:
        r.type === "sine" || r.type === "triangle" || r.type === "sawtooth" || r.type === "square"
          ? r.type
          : "sine",
      gain: Math.max(0, Math.min(1.2, Number.isFinite(r.gain ?? NaN) ? Number(r.gain) : 0)),
      freqMul: Math.max(
        0.125,
        Math.min(8, Number.isFinite(r.freqMul ?? NaN) ? Number(r.freqMul) : 1)
      ),
      detune: Math.max(
        -1200,
        Math.min(1200, Number.isFinite(r.detune ?? NaN) ? Number(r.detune) : 0)
      )
    }))
    .filter((r) => r.gain > 1e-4);
  return n.length === 0
    ? null
    : {
        oscillators: n,
        filterType: t.filterType ?? "lowpass",
        filterFrequency: Math.max(
          80,
          Math.min(
            12e3,
            Number.isFinite(t.filterFrequency ?? NaN) ? Number(t.filterFrequency) : 1800
          )
        ),
        filterQ: Math.max(
          0.05,
          Math.min(20, Number.isFinite(t.filterQ ?? NaN) ? Number(t.filterQ) : 0.7)
        ),
        attackScale: Math.max(
          0.002,
          Math.min(0.8, Number.isFinite(t.attackScale ?? NaN) ? Number(t.attackScale) : 0.04)
        ),
        releaseScale: Math.max(
          0.01,
          Math.min(1.8, Number.isFinite(t.releaseScale ?? NaN) ? Number(t.releaseScale) : 0.22)
        ),
        transientGain: Math.max(
          0,
          Math.min(1.5, Number.isFinite(t.transientGain ?? NaN) ? Number(t.transientGain) : 0.08)
        ),
        panSpread: Math.max(
          0,
          Math.min(1, Number.isFinite(t.panSpread ?? NaN) ? Number(t.panSpread) : 0.12)
        )
      };
}
function M9e(e) {
  const {
      clipPitchCurve: t,
      voiceLocalField: n,
      voiceStart: r,
      voiceDur: a,
      noteStart: o,
      nominalDur: i
    } = e,
    s = n ? $p(Zr(n), "pitch-elastic") : null,
    l = s && s.enabled && !s.bypassed ? B$([s], 128) : null;
  if ((!t || t.length < 2) && (!l || l.length < 2)) return null;
  const c = 128,
    d = new Float32Array(c);
  for (let p = 0; p < c; p += 1) {
    const f = p / Math.max(1, c - 1),
      b = clampNumLo((r - o + a * f) / Math.max(1e-4, i), 0, 1),
      g = t && t.length > 1 ? ew(t, b) : 0,
      y = l && l.length > 1 ? ew(l, f) : 0;
    d[p] = g + y;
  }
  return d;
}
/** Plays the lines of a figure. @param {import('../ts/melodic/melodicRender').FieldNote} e @returns {boolean} false = the note carries no figure */
function w9e(e) {
  const {
      ctx: t,
      destination: n,
      note: r,
      preset: a,
      baseFrequency: o,
      noteStart: i,
      nominalDur: s,
      fadeOut: l,
      trackVolume: c,
      liveSynthPitchCurve: d,
      registerNode: p
    } = e,
    f = r.carrierIntegralField;
  if (
    !f ||
    f.schemaVersion !== "carrier-integral-field-v1" ||
    !Array.isArray(f.voices) ||
    f.voices.length === 0
  )
    return !1;
  const b = a.releaseScale ?? 0.12,
    g = a.attackScale ?? 0.02,
    y = a.transientGain ?? 0.08,
    x = i + s + l + 0.04,
    A = Math.max(1, Math.min(192, f.voices.length));
  return (
    f.voices.slice(0, A).forEach((/** @type {import('../ts/forge/carrierField').CarrierFieldVoice} */ M, v) => {
      const w = i + Math.max(0, Math.min(1, M.startRatio)) * s,
        R = Math.max(
          M.geometryVersion === 1 ? 0.001 : 0.018,
          Math.min(
            Math.max(0.02, s),
            Math.max(M.geometryVersion === 1 ? 1e-9 : 0.001, M.durationRatio) * s
          )
        ),
        k = t.createGain(),
        I = t.createGain(),
        E = Math.max(
          0,
          Math.min(1.5, Number.isFinite(M.trackVolume ?? NaN) ? Number(M.trackVolume) : 0.75)
        ),
        F = Math.max(0.05, Math.min(1.5, c)),
        L = Math.max(1e-4, Math.min(1.4, (M.velocity ?? 0.75) * E * F * 0.42)),
        B = Math.min(R * 0.48, Math.max(0.002, R * g)),
        O = Math.min(R * 0.68, Math.max(0.006, R * b));
      (k.gain.setValueAtTime(1e-4, w),
        k.gain.linearRampToValueAtTime(L, w + B),
        k.gain.setValueAtTime(L, Math.max(w + B, w + R * 0.78)),
        k.gain.linearRampToValueAtTime(1e-4, Math.min(x, w + R + O)),
        I.gain.setValueAtTime(1, w),
        $F(I, [M.localField ?? null], w, R, Math.min(x, w + R + O)),
        I.connect(k),
        k.connect(n),
        p?.(k),
        p?.(I));
      const T = M9e({
        clipPitchCurve: d,
        voiceLocalField: M.localField ?? null,
        voiceStart: w,
        voiceDur: R,
        noteStart: i,
        nominalDur: s
      });
      a.oscillators.forEach((_, G) => {
        const j = t.createOscillator(),
          N = t.createGain(),
          W = w + Math.max(0, _.startOffsetSec ?? 0),
          V = Math.min(
            x,
            Math.max(W + 0.02, w + R * Math.max(0.16, _.durationMul ?? 1) + O + 0.02)
          ),
          U = Number.isFinite(M.relativeSemitones ?? NaN) ? Number(M.relativeSemitones) : 0,
          H = Math.max(
            20,
            Math.min(
              M.geometryVersion === 1 ? Math.min(20000, t.sampleRate * 0.49) : 12e3,
              o * Math.pow(2, U / 12) * Math.max(0.125, _.freqMul ?? 1)
            )
          );
        ((j.type = _.type),
          T
            ? D$({
                param: j.frequency,
                noteStart: w,
                noteEnd: w + R,
                oscStart: W,
                oscStop: V,
                baseFrequency: H,
                semitoneCurve: T,
                maxFrequency: M.geometryVersion === 1 ? Math.min(20000, t.sampleRate * 0.49) : 12000
              })
            : j.frequency.setValueAtTime(H, W),
          _.detune && j.detune.setValueAtTime(_.detune, W),
          N.gain.setValueAtTime(Math.max(1e-4, _.gain * (1 + y)), W),
          N.gain.exponentialRampToValueAtTime(Math.max(1e-4, _.gain), W + Math.max(0.01, R * 0.25)),
          j.connect(N),
          N.connect(I),
          j.start(W),
          j.stop(V),
          p?.(j),
          p?.(N));
      });
    }),
    !0
  );
}
function R9e(e) {
  const t = /** @type {any} */ (OT({ laneId: e.laneId, laneSettings: e.laneSettings }));
  return {
    swing: 0.24,
    edge: e.laneId === "hatClosed" || e.laneId === "hatOpen" ? 0.58 : 0.46,
    snap: e.value >= 0.95 ? 0.68 : 0.52,
    air: e.laneId === "hatOpen" || e.laneId === "clap" ? 0.54 : 0.36,
    softness: e.laneId === "kick" ? 0.42 : 0.5,
    pan: t.pan,
    decayScale: t.decay,
    chokeGroup: t.chokeGroup
  };
}
/** Schedules one note, live or offline.
 * @param {AudioContext} e @param {GainNode} t @param {Xen.LoopComposer} n @param {Xen.ComposerNote} r @param {Xen.ComposerTrack} a
 * @param {number} o Start of the loop @param {number} i Seconds per unit @param {import('../ts/melodic/melodicRender').InstrumentBank} s @param {import('../ts/melodic/melodicRender').RegisterNode | null} [l] */
function N$(e, t, n, r, a, o, i, s, l = null) {
  if (Number.isFinite(r.carrierVoiceVolume))
    a = {
      ...a,
      volume: (a.volume ?? 0.8) * r.carrierVoiceVolume,
      pan: Math.max(-1, Math.min(1, (a.pan ?? 0) + (r.carrierVoicePan ?? 0)))
    };
  const nodalSource = s.get(yW(a, r));
  if (nodalSource?.kind === "entrophon") {
    entrophonScheduleMelodic(e, t, n, r, a, o, i, nodalSource, l);
    return;
  }
  if (nodalSource?.kind === "nodal") {
    nodalScheduleOffline(e, t, n, r, a, o, i, nodalSource, l);
    return;
  }
  const noteFields = [...(r.instrumentFields ?? []), ...(r.localField ? [r.localField] : [])].map(
    (field) => Zr(field)
  );
  const samplePlaybackSettings = __mlNormalizeSamplePlaybackSettings(n.samplePlaybackSettings),
    sampleDatabaseNote = typeof yW(a, r) === "string" && yW(a, r).startsWith("sample:"),
    samplePlaybackEnabled = sampleDatabaseNote && samplePlaybackSettings.pitchMode !== "legacy",
    c = dL(yW(a, r), s),
    d = c.kind === "synth" ? x9e(r) : null,
    p = c.kind === "synth" ? (d ?? c.voice) : null,
    f = Ax(n, r),
    b = F$(n, r),
    g = o + f * i,
    rawY =
      Math.max(Number.isFinite(r.carrierRelativeSemitones) ? 0.001 : 0.04, b * i) /
      (samplePlaybackEnabled ? samplePlaybackSettings.speedPitchAnchor : 1),
    x = p?.attackScale ?? 0.02,
    A = p?.releaseScale ?? 0.12,
    M = p?.transientGain ?? 0.08,
    v = p?.panSpread ?? 0.12,
    w = fs(r),
    R = u7(r),
    k = w ? 0.0035 : 0.002,
    I = w ? 0.0055 : 0.006,
    rawE = Math.min(
      rawY * 0.8,
      Number.isFinite(r.edgeFadeInMs)
        ? Math.max(0.001, /** @type {number} */ (r.edgeFadeInMs) / 1e3)
        : Math.max(k, d9e(r) * i || rawY * x)
    ),
    rawF = Math.min(
      rawY * 0.8,
      Number.isFinite(r.edgeFadeOutMs)
        ? Math.max(0.001, /** @type {number} */ (r.edgeFadeOutMs) / 1e3)
        : Math.max(I, T$(r) * i || rawY * A)
    ),
    sampleBudget = __mlSampleAudibleBudget({
      nominalSec: rawY,
      fadeOutSec: rawF,
      extraSec: 0.02,
      maxAudibleSec: samplePlaybackEnabled ? samplePlaybackSettings.maxAudibleSec : null
    }),
    sampleCapActive = sampleBudget.capped,
    y = sampleBudget.nominalSec,
    E = sampleCapActive ? Math.min(rawE, y * 0.45) : rawE,
    F = sampleBudget.fadeOutSec,
    L = g + sampleBudget.endOffsetSec,
    B = Math.max(
      20,
      Math.min(
        12e3,
        m9e(n, r, c) * (samplePlaybackEnabled ? samplePlaybackSettings.speedPitchAnchor : 1)
      )
    ),
    O = e.createGain(),
    T = e.createGain(),
    _ = e.__mlMonoRender ? null : e.createStereoPanner(),
    G = __mlPan(a.pan);
  (_?.pan.setValueAtTime(G, g), T.gain.setValueAtTime(1, g), T.connect(O));
  let j = O;
  if (p?.filterType) {
    const H = e.createBiquadFilter();
    ((H.type = p.filterType),
      H.frequency.setValueAtTime(p.filterFrequency ?? 1200, g),
      H.Q.setValueAtTime(p.filterQ ?? 0.7, g),
      O.connect(H),
      (j = H),
      l?.(H));
  }
  const W =
    !!r.carrierIntegralField && r.carrierIntegralField.schemaVersion === "carrier-integral-field-v1"
      ? 1
      : Math.max(0.001, r.velocity * a.volume * 0.45);
  (O.gain.setValueAtTime(1e-4, g),
    O.gain.linearRampToValueAtTime(W, g + E),
    O.gain.setValueAtTime(
      W,
      g +
        (sampleCapActive
          ? Math.max(E, y - __xenSampleTailFadeSec(y, samplePlaybackSettings.tailEdgeHardness))
          : y * 0.82)
    ),
    O.gain.linearRampToValueAtTime(1e-4, g + y + F),
    $F(T, [c.kind === "sample" ? c.volumeEnvelope : null, ...noteFields], g, y, L),
    _ ? (j.connect(_), _.connect(t)) : j.connect(t),
    l?.(O),
    l?.(T),
    _ && l?.(_));
  const V =
      c.kind === "synth"
        ? noteFields
            .map((field) => $p(field, "pitch-elastic"))
            .filter((H) => !!H && H.enabled && !H.bypassed)
        : [],
    U = V.length > 0 ? B$(V, 96) : null;
  if (c.kind === "sample") {
    const H = vg({
        loaded: c,
        targetHz: B,
        minRate: 0.125,
        maxRate: 8,
        fallbackHz: n.baseHz ?? 220,
        requestedDurationSec: y
      }),
      q = Math.max(0, Number.isFinite(r.sampleOffsetSec) ? Number(r.sampleOffsetSec) : 0),
      K = Number.isFinite(r.samplePlaybackDurationSec)
        ? Math.max(0.005, Number(r.samplePlaybackDurationSec))
        : null,
      Y = Math.max(0.005, c.buffer.duration - q),
      J = K != null ? Math.max(0.005, Math.min(Y, K)) : Math.max(0.005, Y),
      Z = r.materialPitchMode,
      te = Z === "source-fixed",
      X = Z === "source-granular",
      Q = te ? B : Number.isFinite(r.anchorHz) ? Math.max(1, Number(r.anchorHz)) : (c.baseHz ?? B),
      ne = w && !te ? "open-musical" : "bounded",
      ee = UF({ targetHz: B, anchorHz: Q, ratePolicy: ne }),
      ie = [c.pitchEnvelope, ...noteFields.map((field) => $p(field, "pitch-elastic"))].filter(
        (Ce) => !!Ce && Ce.enabled && !Ce.bypassed
      ),
      de = ie.length > 0,
      oe = w && !te ? Math.abs(1200 * Math.log2(Math.max(1e-4, B / Math.max(1e-4, Q)))) : 0,
      ue = oe > 6,
      fe = w && !te && oe <= 6,
      he = R ? Math.max(0.024, J * 0.08) : Math.max(0.018, J * 0.05),
      re = w ? Math.abs(y - J) > he : !1,
      projectTape = sampleDatabaseNote && samplePlaybackSettings.pitchMode === "vb-tape",
      projectGranular = sampleDatabaseNote && samplePlaybackSettings.pitchMode === "granular",
      le =
        !projectTape &&
        ((w && J > 0.005 && !fe && (X || ue || re)) ||
          (projectGranular &&
            !te &&
            J > 0.005 &&
            Math.abs(1200 * Math.log2(Math.max(1e-5, B / Math.max(1e-5, Q)))) > 6));
    if (de && !projectTape) {
      Kne({
        ctx: e,
        destination: T,
        buffer: c.buffer,
        noteStart: g,
        noteEnd: L,
        nominalDur: y,
        safeOffsetSec: q,
        sliceDurationSec: J,
        basePlaybackRate: te ? 1 : le ? ee.elasticRate : H.playbackRate,
        fields: ie,
        quality: R ? "fragment" : "base",
        registerNode: l,
        ratePolicy: ne
      });
      return;
    }
    if (le) {
      Qne({
        ctx: e,
        destination: T,
        buffer: c.buffer,
        noteStart: g,
        noteEnd: L,
        nominalDur: y,
        safeOffsetSec: q,
        sliceDurationSec: J,
        playbackRate: te ? 1 : ee.elasticRate,
        quality: R ? "fragment" : "base",
        registerNode: l,
        ratePolicy: ne
      });
      return;
    }
    const Ae = e.createBufferSource();
    Ae.buffer = c.buffer;
    const ce = projectTape
        ? !1
        : K == null
          ? y > Math.max(0.08, H.naturalDurationSec * 0.95) || H.shouldLoop
          : !1,
      ge = projectTape ? (te ? 1 : w ? ee.elasticRate : H.playbackRate) : fe ? 1 : H.playbackRate;
    if (projectTape && de) __mlApplyTapeRateEnvelope(Ae.playbackRate, ge, ie, g, y);
    else Ae.playbackRate.setValueAtTime(ge, g);
    if (
      ((Ae.loop = ce),
      ce && ((Ae.loopStart = q), (Ae.loopEnd = Math.min(c.buffer.duration, q + J))),
      Ae.connect(T),
      K != null)
    ) {
      const Ce = Math.min(Y, J / Math.max(ge, 1e-4));
      Ae.start(g, q, Ce);
    } else Ae.start(g, q);
    (Ae.stop(L), l?.(Ae));
    return;
  }
  p &&
    (w9e({
      ctx: e,
      destination: T,
      note: r,
      preset: p,
      baseFrequency: B,
      noteStart: g,
      nominalDur: y,
      fadeOut: F,
      trackVolume: a.volume,
      liveSynthPitchCurve: U,
      registerNode: l
    }) ||
      p.oscillators.forEach((H) => {
        const q = e.createOscillator(),
          K = e.createGain(),
          Y = g + Math.max(0, H.startOffsetSec ?? 0),
          J = Math.max(Y + 0.02, g + y * Math.max(0.16, H.durationMul ?? 1) + F + 0.02),
          Z = Math.max(20, Math.min(12e3, B * Math.max(0.125, H.freqMul ?? 1)));
        ((q.type = H.type),
          U
            ? D$({
                param: q.frequency,
                noteStart: g,
                noteEnd: g + y,
                oscStart: Y,
                oscStop: J,
                baseFrequency: Z,
                semitoneCurve: U
              })
            : q.frequency.setValueAtTime(Z, Y),
          H.detune && q.detune.setValueAtTime(H.detune, Y),
          K.gain.setValueAtTime(Math.max(1e-4, H.gain * (1 + M)), Y),
          K.gain.exponentialRampToValueAtTime(Math.max(1e-4, H.gain), Y + Math.max(0.01, y * 0.25)),
          q.connect(K),
          K.connect(T),
          q.start(Y),
          q.stop(J),
          l?.(q),
          l?.(K));
      }));
}
function C9e(/** @type {BaseAudioContext} */ e, /** @type {GainNode} */ t, /** @type {Xen.RenderRequest} */ n, /** @type {number} */ r, /** @type {number} */ a) {
  if (!n.drumPattern || !n.drumKit) return;
  const o = IL({
    pattern: n.drumPattern,
    bars: Math.max(1, /** @type {number} */ (n.bars)),
    segmentsPerBar: n.drumSegmentsPerBar ?? 16,
    segmentMarkers: n.drumSegmentMarkers
  });
  O$(
    e,
    t,
    {
      ...n,
      customDrumPattern: /** @type {import('../ts/live/drumMachine').DrumGrid} */ ({
        useCustom: !0,
        presetSource: n.drumPattern,
        bars: o.bars,
        segmentsPerBar: o.segmentsPerBar,
        segmentMarkers: [...o.segmentMarkers],
        stepCount: o.stepCount,
        laneOrder: [...o.laneOrder],
        laneSteps: Object.fromEntries(
          o.laneOrder.map((i) => [i, [...((o.laneSteps ?? {})[i] ?? [])]])
        )
      })
    },
    r,
    a
  );
}
function O$(/** @type {BaseAudioContext} */ e, /** @type {GainNode} */ t, /** @type {Xen.RenderRequest} */ n, /** @type {number} */ r, /** @type {number} */ a) {
  const o = n.drumKit;
  if (!n.customDrumPattern || !o) return;
  const i = D9(e, t),
    s = jT({
      presetSource: n.customDrumPattern.presetSource,
      globalKit: n.drumKit ?? "synthetic-kit",
      bars: n.customDrumPattern.bars || n.bars,
      segmentsPerBar: n.customDrumPattern.segmentsPerBar,
      segmentMarkers: n.customDrumPattern.segmentMarkers ?? [],
      stepCount: n.customDrumPattern.stepCount,
      laneOrder: n.customDrumPattern.laneOrder,
      laneSteps: n.customDrumPattern.laneSteps,
      laneKitOverrides: dce(n.drumLaneKitOverrides, void 0),
      laneSettings: n.drumLaneSettings,
      stepPrograms: n.customDrumPattern.stepPrograms
    });
  GT(s, (l) => {
    if (
      l.laneSettings?.muted === true ||
      __f52SampleLanes.includes(l.laneId) ||
      !__f53StepAllowed(l.probability, l.laneId, l.stepIndex, 0)
    )
      return;
    const c = r + l.startRatio * a,
      d = (n.drumLevel ?? 0.84) * l.laneSettings.level * Math.max(0, Math.min(1.25, l.value)),
      ratch = Math.max(1, Math.min(4, Math.round(l.ratchet ?? 1))),
      flamAmt = Math.max(0, Math.min(1, l.flam ?? 0)),
      spanSec = Math.max(0.02, (l.stepSpanRatio ?? 1 / Math.max(1, s.stepCount)) * a);
    const fireAt = (at, velMul, decMul) => {
      (l.layers.length
        ? l.layers
        : [{ id: "primary", active: !0, levelScale: 1, decayScale: 1, panOffset: 0, gradient: 0 }]
      ).forEach((f) => {
        if (!f.active) return;
        const b = n.drumStyle
          ? PPe({
              laneId: l.laneId,
              value: l.value,
              laneSettings: n.drumLaneSettings,
              drumStyle: n.drumStyle
            })
          : R9e({ laneId: l.laneId, value: l.value, laneSettings: n.drumLaneSettings });
        i.trigger(
          A9e[l.laneId],
          at,
          d * velMul * f.levelScale,
          f.kit ?? l.kit ?? C0({ laneId: l.laneId, globalKit: o, overrides: s.laneKitOverrides }),
          {
            ...b,
            pan: Math.max(-1, Math.min(1, b.pan + f.panOffset)),
            decayScale: b.decayScale * f.decayScale * l.decayLock * decMul,
            snap: Math.max(0, Math.min(1, (b.snap + f.gradient * 0.08) * l.toneLock)),
            air: Math.max(0, Math.min(1, (b.air + Math.max(0, f.gradient) * 0.06) * l.toneLock)),
            edge: Math.max(0, Math.min(1, (b.edge + Math.max(0, -f.gradient) * 0.06) * l.toneLock)),
            softness: Math.min(1, b.softness + (1 - l.toneLock) * 0.55)
          },
          { lane: l.laneId, config: l.laneSettings?.eq, hall: l.hall || 0 }
        );
      });
    };
    if (flamAmt > 0.01)
      fireAt(Math.max(0, c - (0.014 + flamAmt * 0.016)), 0.38 + flamAmt * 0.22, 0.72);
    if (ratch <= 1) {
      fireAt(c, 1, 1);
      return;
    }
    const subDt = spanSec / ratch,
      subDec = Math.max(0.35, 1 / Math.sqrt(ratch));
    for (let j = 0; j < ratch; j++)
      fireAt(c + j * subDt, 0.74 + 0.26 * (j / (ratch - 1)), j === ratch - 1 ? 1 : subDec);
  });
}
function _$(/** @type {BaseAudioContext} */ e, /** @type {GainNode} */ t, /** @type {Xen.RenderRequest} */ n, /** @type {number} */ r, /** @type {number} */ a) {
  if (n.customDrumPattern?.useCustom) {
    O$(e, t, n, r, a);
    return;
  }
  C9e(e, t, n, r, a);
}
/* F3.56.52: Offline raw-sample overdub onto the existing cyclic drum stem.
 * All hit offsets use the canonical marked segment clock. Each long tail wraps through
 * the rendered loop (it is never choked at the next step, nor scheduled on main thread).
 * Sample originals remain in IndexedDB, never inside the grid/scratchpad.
 */
const /** @type {Map<string, AudioBuffer>} */ __f52RawDecodedCache = new Map();
let __f52RawDecodedBytes = 0,
  __f52RawDecodedEpoch = 0;
if (typeof window !== "undefined")
  window.addEventListener("xensonar:melodic-sample-library-updated", (/** @type {any} */ event) => {
    const id = event?.detail?.sampleId;
    __f52RawDecodedEpoch++;
    if (id && __f52RawDecodedCache.has(id)) {
      const old = /** @type {AudioBuffer} */ (__f52RawDecodedCache.get(id));
      __f52RawDecodedBytes -= old.length * old.numberOfChannels * 4;
      __f52RawDecodedCache.delete(id);
    } else if (!id) {
      __f52RawDecodedCache.clear();
      __f52RawDecodedBytes = 0;
    }
  });
function __f52CacheDecoded(/** @type {string} */ id, /** @type {AudioBuffer} */ decoded) {
  const bytes = decoded.length * decoded.numberOfChannels * 4;
  if (bytes > 32 * 1024 * 1024) return;
  const previous = __f52RawDecodedCache.get(id);
  if (previous) __f52RawDecodedBytes -= previous.length * previous.numberOfChannels * 4;
  __f52RawDecodedCache.delete(id);
  __f52RawDecodedCache.set(id, decoded);
  __f52RawDecodedBytes += bytes;
  while (__f52RawDecodedBytes > 32 * 1024 * 1024) {
    const first = /** @type {string} */ (__f52RawDecodedCache.keys().next().value),
      old = /** @type {AudioBuffer} */ (__f52RawDecodedCache.get(first));
    __f52RawDecodedCache.delete(first);
    __f52RawDecodedBytes -= old.length * old.numberOfChannels * 4;
  }
}
async function __f52PrepareDrumRaw(/** @type {import('../ts/live/drumMachine').DrumGrid | null | undefined} */ grid, /** @type {BaseAudioContext} */ ctx) {
  const /** @type {Map<string, AudioBuffer>} */ decoded = new Map();
  if (!grid?.sampleSlots) return decoded;
  for (const lane of __f52SampleLanes) {
    const id = grid.sampleSlots[lane]?.id;
    if (!id || decoded.has(id)) continue;
    try {
      let audio = __f52RawDecodedCache.get(id);
      if (!audio) {
        const epoch = __f52RawDecodedEpoch,
          blob = await gw(id);
        if (!blob) continue;
        audio = await ctx.decodeAudioData(await blob.arrayBuffer());
        if (epoch === __f52RawDecodedEpoch) __f52CacheDecoded(id, audio);
      } else {
        __f52RawDecodedCache.delete(id);
        __f52RawDecodedCache.set(id, audio);
      }
      decoded.set(id, audio);
    } catch (err) {
      console.warn("[xensonar][drum-sample] decode failed", id, err);
    }
  }
  return decoded;
}
/** Adds the own samples to rendered drums, in place.
 * @param {AudioBuffer} buffer @param {import('../ts/live/drumMachine').DrumGrid | null | undefined} grid @param {number} cycleSec @param {Map<string, AudioBuffer>} decodedById
 * @param {number} [drumLevel] @param {import('../ts/melodic/melodicRender').PendingLaneEq[] | null} [deferred] Collects the lanes whose equalizer has to be applied afterwards */
function __f52BlendDrumRaw(buffer, grid, cycleSec, decodedById, drumLevel = 1, deferred = null) {
  if (!grid?.sampleSlots) return buffer;
  const tracks = __f52SampleLanes.filter(
    (lane) =>
      /** @type {Record<string, import('../ts/live/drumMachine').DrumSampleSlot>} */ (grid.sampleSlots)[lane]?.id &&
      !/** @type {Record<string, import('../ts/live/drumMachine').DrumSampleSlot>} */ (grid.sampleSlots)[lane]?.muted &&
      (grid.laneSteps?.[lane] || []).some((v) => v > 0)
  );
  if (!tracks.length) return buffer;
  const frameCount = Math.max(1, Math.min(buffer.length, Math.round(cycleSec * buffer.sampleRate)));
  const output = [
    buffer.getChannelData(0),
    buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1))
  ];
  for (const lane of tracks) {
    const /** @type {import('../ts/melodic/melodicRender').DrumSampleSlot} */ slot = grid.sampleSlots[lane],
      decoded = decodedById.get(slot.id);
    if (!decoded) continue;
    const eqOn = __f52EQActive(slot.eq);
    const laneOutput = eqOn ? [new Float32Array(frameCount), new Float32Array(frameCount)] : output;
    const srcRate = decoded.sampleRate,
      dstRate = buffer.sampleRate;
    const src0 = decoded.getChannelData(0),
      src1 = decoded.getChannelData(Math.min(1, decoded.numberOfChannels - 1));
    const slotGain =
      Math.max(0, Math.min(2, slot.volume ?? 1)) * Math.max(0, Math.min(1.5, drumLevel)) * 0.55;
    // Fold the entire sound, including its tail, into one cyclic buffer once per lane.
    // Then each active step shifts that folded signal. Complexity is source + hits*cycle,
    // rather than source*hits (important for 1980s reverb snares and long field recordings).
    const foldedL = new Float32Array(frameCount),
      foldedR = new Float32Array(frameCount);
    const scale = srcRate / dstRate;
    for (let i = 0, end = Math.ceil(src0.length / scale); i < end; i++) {
      const p = i * scale,
        a = Math.floor(p),
        b = Math.min(src0.length - 1, a + 1),
        f = p - a,
        dest = i % frameCount;
      foldedL[dest] += src0[a] * (1 - f) + src0[b] * f;
      foldedR[dest] += src1[a] * (1 - f) + src1[b] * f;
    }
    for (let step = 0; step < grid.stepCount; step++) {
      const velocity = grid.laneSteps[lane]?.[step] || 0;
      if (velocity <= 0) continue;
      const program = WH(grid.stepPrograms?.[lane]?.[step], lane, step, velocity);
      if (!__f53StepAllowed(program.probability, lane, step, 0)) continue;
      const offset = Math.max(-0.45, Math.min(0.45, program?.microOffsetRatio ?? 0));
      const base = Td(step, grid.bars, grid.segmentsPerBar, grid.segmentMarkers, "start");
      const start =
        ((Math.round((base + offset / Math.max(1, grid.stepCount)) * cycleSec * dstRate) %
          frameCount) +
          frameCount) %
        frameCount;
      const pan = Math.max(
        -1,
        Math.min(1, (slot.pan || 0) + (program?.layers?.[0]?.panOffset || 0))
      );
      const fold = buffer.numberOfChannels === 1 ? 0.5 : 1;
      const left = Math.cos(((pan + 1) * Math.PI) / 4) * slotGain * velocity * fold,
        right = Math.sin(((pan + 1) * Math.PI) / 4) * slotGain * velocity * fold;
      if (program.decayLock < 0.999 || program.toneLock < 0.999) {
        const timeLimit =
          program.decayLock >= 1 ? decoded.duration : decoded.duration * program.decayLock;
        const sampleFrames = Math.min(
          Math.ceil(src0.length / scale),
          Math.ceil(timeLimit * dstRate)
        );
        const cutoff = Math.min(dstRate * 0.47, 500 * Math.pow(40, program.toneLock));
        const alpha = 1 - Math.exp((-2 * Math.PI * cutoff) / dstRate);
        let stateL = 0,
          stateR = 0;
        const fadeFrames = Math.max(1, Math.round(Math.min(0.015, timeLimit * 0.2) * dstRate));
        for (let i = 0; i < sampleFrames; i++) {
          const pos = i * scale,
            a = Math.floor(pos),
            b = Math.min(src0.length - 1, a + 1),
            frac = pos - a;
          let leftIn = src0[a] * (1 - frac) + src0[b] * frac,
            rightIn = src1[a] * (1 - frac) + src1[b] * frac;
          if (program.toneLock < 0.995) {
            stateL += alpha * (leftIn - stateL);
            stateR += alpha * (rightIn - stateR);
            leftIn = stateL;
            rightIn = stateR;
          }
          const fade =
            program.decayLock < 1 && i > sampleFrames - fadeFrames
              ? (sampleFrames - i) / fadeFrames
              : 1;
          const dest = (start + i) % frameCount;
          laneOutput[0][dest] += leftIn * left * fade;
          laneOutput[1][dest] += rightIn * right * fade;
        }
        continue;
      }
      for (let i = 0; i < frameCount; i++) {
        const dest = (start + i) % frameCount;
        laneOutput[0][dest] += foldedL[i] * left;
        laneOutput[1][dest] += foldedR[i] * right;
      }
    }
    if (eqOn) {
      if (deferred && __f52EQNormalize(slot.eq).schema === "drum-lane-eq-v2") {
        deferred.push({ lane, eq: slot.eq, channels: laneOutput });
        continue;
      }
      __f52FilterRawLanePCM(laneOutput, slot.eq, dstRate);
      for (let channel = 0; channel < 2; channel++)
        for (let i = 0; i < frameCount; i++) output[channel][i] += laneOutput[channel][i];
    }
  }
  return buffer;
}

/** @param {any} error @param {Xen.PlayRequest} request @param {string} phase */
function melodicPreparationError(error, request, phase) {
  if (error?.name === "AbortError" || error?.melodicPreparation) return error;
  const selected = new Set(request.trackIds ?? []),
    tracks = new Map((request.composer?.tracks ?? []).map((track) => [track.id, track]));
  const notes = request.drumPreviewOnly
    ? []
    : (request.composer?.notes ?? []).filter((note) => {
        const track = tracks.get(note.trackId);
        return (
          track &&
          track.enabled !== false &&
          (request.noteId ? note.id === request.noteId : selected.has(note.trackId)) &&
          !request.composer.pitchSteps?.[uD(request.composer, note)]?.muted
        );
      });
  const fieldVoices = notes.reduce(
    (sum, note) => sum + (note.carrierIntegralField?.voices?.length ?? 0),
    0
  );
  const detail = { phase, noteCount: notes.length, fieldVoiceCount: fieldVoices };
  return Object.assign(
    new Error(
      `Melodic Loop ${phase} failed (${notes.length} notes, ${fieldVoices} field voices): ${error?.message ?? String(error)}`,
      { cause: error }
    ),
    { melodicPreparation: detail }
  );
}
/** Renders a mix. @param {Xen.RenderRequest} e @param {import('../ts/melodic/melodicRender').RenderOptions} [t] @returns {Promise<AudioBuffer>} */
async function z$(e, t = {}) {
  e = __mlResolveCustomRequest(e);
  let phase = "offline buffer allocation";
  try {
    assertInstrumentPreparationActive(e.signal);
    const rate = Math.max(22050, Math.min(96000, t.sampleRate ?? 44100)),
      steps = iD(e.composer),
      duration = lD(e),
      drumDuration = cD(e),
      end = E$(e),
      stepSec = duration / steps;
    const region = t.regionSec ?? null,
      seconds = region
        ? Math.max(0.02, region.endSec - region.startSec)
        : end +
          Math.max(
            0.02,
            t.tailSec ?? 0.18,
            t.drumOnly ? 0 : Math.max(nodalRenderTailSeconds(e), entrophonRenderTailSeconds(e))
          );
    const initialChannels = __mlOutputChannels(e, t),
      frames = Math.ceil(seconds * rate);
    /** @type {any} */
    let ctx = new OfflineAudioContext(initialChannels, frames, rate);
    phase = "instrument preparation";
    const /** @type {Xen.InstrumentBank} */ sources = await SW(e, ctx);
    assertInstrumentPreparationActive(e.signal);
    const rawGrid = !region && !t.excludeDrums ? e.customDrumPattern : null;
    const raw = rawGrid?.sampleSlots ? await __f52PrepareDrumRaw(rawGrid, ctx) : null;
    const channels = __mlOutputChannels(e, t, sources, raw ?? undefined);
    // Loaded stereo samples are known only after source preparation. AudioBuffers
    // are reusable across contexts at this same rate; no synthesis is repeated.
    if (channels !== initialChannels) ctx = new OfflineAudioContext(channels, frames, rate);
    ctx.__mlMonoRender = channels === 1;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.85, 0);
    master.connect(ctx.destination);
    const selectedTracks = new Set(e.trackIds),
      tracks = new Map(e.composer.tracks.map((track) => [track.id, track]));
    const notes = t.drumOnly
      ? []
      : e.noteId
        ? e.composer.notes.filter((note) => note.id === e.noteId)
        : e.composer.notes.filter((note) => selectedTracks.has(note.trackId));
    phase = "offline note scheduling";
    let scheduledWork = 0;
    for (const note of notes) {
      if (scheduledWork >= 128) {
        await yieldMelodicPreparation(e.signal);
        scheduledWork = 0;
      }
      const track = tracks.get(note.trackId),
        pitch = e.composer.pitchSteps[uD(e.composer, note)] ?? e.composer.pitchSteps[0],
        span = region ? __mlNoteSpan(note, e.composer, e.bpm) : null;
      if (region && (/** @type {NonNullable<typeof span>} */ (span).end <= region.startSec || /** @type {NonNullable<typeof span>} */ (span).start >= region.endSec)) continue;
      if (track?.enabled && pitch && !pitch.muted) {
        assertInstrumentPreparationActive(e.signal);
        N$(
          ctx,
          master,
          e.composer,
          note,
          track,
          region ? -region.startSec : 0,
          stepSec,
          sources,
          null
        );
        scheduledWork += Math.max(1, note.carrierIntegralField?.voices?.length ?? 0);
      }
    }
    if (!region && !t.excludeDrums) _$(ctx, master, e, 0, drumDuration || end);
    phase = "offline audio rendering";
    assertInstrumentPreparationActive(e.signal);
    const rendered = await ctx.startRendering();
    assertInstrumentPreparationActive(e.signal);
    if (raw?.size) {
      const /** @type {import('../ts/melodic/melodicRender').PendingLaneEq[]} */ staticEQTasks = [];
      __f52BlendDrumRaw(
        rendered,
        rawGrid,
        drumDuration || end,
        raw,
        e.drumLevel ?? 0.84,
        staticEQTasks
      );
      if (staticEQTasks.length) await __f52FinishStaticDrumEQ(rendered, staticEQTasks, e.signal);
    }
    return rendered;
  } catch (error) {
    throw melodicPreparationError(error, e, phase);
  }
}
/** The mix as a WAV file. @param {Xen.RenderRequest} e @param {import('../ts/melodic/melodicRender').RenderOptions & { exactDurationSec?: number }} [t] @returns {Promise<Blob>} */
async function j$(e, t) {
  const /** @type {AudioBuffer} */ n = await __mlRenderCached(e, t ?? {}),
    duration = t?.exactDurationSec;
  if (!(Number.isFinite(duration) && /** @type {number} */ (duration) > 0)) return lg(n);
  const frames = Math.max(1, Math.round(/** @type {number} */ (duration) * n.sampleRate));
  if (frames > n.length)
    throw new Error(
      `Melodic Loop renderer produced ${n.length} frames, ${frames} are required for exact bar length.`
    );
  // WAV encodes only the musical cycle; the render cache keeps the trailing note release.
  // No PCM buffer copy, no change to offline synthesis, and no silent padding.
  return lg({
    numberOfChannels: n.numberOfChannels,
    sampleRate: n.sampleRate,
    length: frames,
    getChannelData: (channel) => n.getChannelData(channel)
  });
}
/** Plays a composition, a track or one note. @param {Xen.PlayRequest} e @returns {Promise<boolean>} false = it was stopped or replaced before it began */
async function hh(e) {
  e = __mlResolveCustomRequest(e);
  try {
    return await __mlPlayWithPreparation(e);
  } catch (error) {
    if (error?.name === "AbortError") return false;
    throw melodicPreparationError(error, e, "playback preparation");
  }
}
/** @param {Xen.PlayRequest} e @returns {Promise<boolean>} */
async function __mlPlayWithPreparation(e) {
  // Single-note auditions remain live Nodal Worklet synthesis. The composed loop
  // uses exactly the same already-present, deterministic per-track PCM stem
  // rendering as the ordinary instruments and the export. This prevents
  // overlapping melodic notes from competing for the transient live-voice budget.
  if (nodalHasMelodicNotes(e) && e.noteId) return nodalPlayMelodic(e);
  hS();
  e = { ...e, signal: beginEntrophonMelodicPreparation() };
  const n = g9e();
  e.onToken?.(n);
  e.onPhase?.("preparing");
  const t = p9e();
  // An in-flight idle suspend can still resolve after p9e() has claimed the
  // context. Await it before checking state so the next audition never stalls.
  if (__xenAuditionSuspendJob) await __xenAuditionSuspendJob.catch(() => {});
  if (t.state === "suspended") await t.resume();
  if (!uP(n)) return !1;
  const safeDest = globalThis.__XenAudioSafety?.getSafeDestination?.(t) || t.destination;
  const r = iD(e.composer),
    a = lD(e),
    o = cD(e),
    i = E$(e),
    s = a / r,
    l = () => {
      const w = Number.isFinite(t.outputLatency) ? Math.max(0, t.outputLatency) : 0,
        R = Number.isFinite(t.baseLatency) ? Math.max(0, t.baseLatency) : 0;
      return Math.max(0.018, Math.min(0.05, R + w * 0.35 + 0.006));
    },
    c = e.noteId
      ? e.composer.notes.filter((w) => w.id === e.noteId)
      : e.composer.notes.filter((w) => e.trackIds.includes(w.trackId)),
    d = e.onComposerPlayhead ?? e.onPlayhead;
  if (e.loop && !e.noteId) {
    // Prepare each instrument regardless of temporary solo/mute; all four stay phase-locked.
    // A later Only You click adjusts gains only, without re-rendering or resetting position.
    const trackIds = e.drumPreviewOnly ? [] : e.composer.tracks.map((track) => track.id);
    if (
      __mlSoloTrackId !== null &&
      !e.composer.tracks.every((track) => track.enabled === (track.id === __mlSoloTrackId))
    )
      __mlSoloTrackId = null;
    const /** @type {Map<string, AudioBuffer>} */ stems = new Map();
    for (const trackId of trackIds) {
      const buffer = await __mlGetStem(e, trackId);
      if (!uP(n)) return false;
      stems.set(trackId, buffer);
    }
    if (c9e(e)) {
      const drumBuffer = await __mlGetStem(e, "__drums__");
      if (!uP(n)) return false;
      stems.set("__drums__", drumBuffer);
    }
    if (!uP(n)) return false;
    const start = t.currentTime + l(),
      master = t.createGain();
    master.gain.setValueAtTime(0.0001, start);
    master.gain.linearRampToValueAtTime(0.82, start + 0.02);
    master.__f49PreviewMaster = true;
    master.connect(safeDest);
    Mx(master);
    const /** @type {Map<string, GainNode>} */ gains = new Map(),
      /** @type {Map<string, StereoPannerNode>} */ trackPanners = new Map();
    for (const [id] of stems) {
      const gain = t.createGain();
      const slot = e.composer.tracks.find((track) => track.id === id);
      const active =
        !e.drumPreviewOnly && __mlSoloTrackId !== null
          ? id === __mlSoloTrackId
          : id === "__drums__"
            ? e.drumMonitorEnabled === true || __mlDrumsAudible
            : !!slot?.enabled;
      gain.gain.setValueAtTime(
        active
          ? id === "__drums__"
            ? 1
            : Math.max(0, Math.min(1, Number.isFinite(slot?.volume) ? /** @type {Xen.ComposerTrack} */ (slot).volume : 0.8)) / 0.8
          : 0,
        start
      );
      if (id === "__drums__") {
        const rack = __f48GetDrumRack(t, master);
        gain.connect(__XenEQ.route(t, "drum", rack.input));
        Mx({
          disconnect: () => {
            __XenEQ.releaseRoute(t, "drum", rack.input);
            rack.dispose();
          }
        });
      } else {
        gain.connect(master);
        const pan = t.createStereoPanner();
        pan.pan.setValueAtTime(__mlPan(slot?.pan), start);
        pan.connect(gain);
        trackPanners.set(id, pan);
        Mx(pan);
      }
      Mx(gain);
      gains.set(id, gain);
    }
    const totalDurationSec = e.drumPreviewOnly
      ? Math.max(0.25, cD(e) || i)
      : Math.max(0.25, Math.max(1, e.composer.bars || 1) * sD(e));
    const safeStartStep = Number.isFinite(e.startStep)
      ? ((/** @type {number} */ (e.startStep) % Math.max(1, r)) + Math.max(1, r)) % Math.max(1, r)
      : 0;
    const startOffsetSec =
      totalDurationSec > 0 ? (safeStartStep / Math.max(1, r)) * totalDurationSec : 0;
    const /** @type {Xen.LoopPlayback} */ session = {
      drumRenderRequest: JSON.parse(JSON.stringify(e)),
      token: n,
      ctx: t,
      source: null,
      master,
      stemBuffers: stems,
      stemGains: gains,
      trackPanners,
      drumDescriptorKey: c9e(e) ? __mlStemDescriptor(e, "__drums__").key : null,
      drumMonitorExplicit: e.drumMonitorEnabled === true,
      drumPreviewOnly: e.drumPreviewOnly === true,
      stemSources: [],
      liveEnabledIds: new Set(
        e.composer.tracks.filter((track) => track.enabled).map((track) => track.id)
      ),
      liveTrackVolumes: new Map(
        e.composer.tracks.map((track) => [
          track.id,
          Number.isFinite(track.volume) ? track.volume : 0.8
        ])
      ),
      melodicDurationSec: Math.max(0.25, Math.max(1, e.composer.bars || 1) * sD(e)),
      totalDurationSec,
      totalSteps: r,
      stepDurationSec: s,
      startTime: start,
      loopOffsetSec: startOffsetSec,
      playheadCallback: d,
      globalPlayheadCallback: e.onGlobalPlayheadRatio
    };
    __mlLaunchStemSources(session, startOffsetSec, start);
    y9e(session);
    try {
      __xenDrumEchoCompanionSync();
    } catch {}
    e.onPhase?.("playing");
    d?.(safeStartStep);
    e.onGlobalPlayheadRatio?.(
      Math.max(0, Math.min(1, startOffsetSec / Math.max(0.001, totalDurationSec)))
    );
    const __vc = globalThis.__XenVisualClock,
      __vclk = __vc ? __vc.create(t, start) : null;
    let __anchoredStartTime = start;
    const tick = (/** @type {number} */ rafTs) => {
      const current = b9e();
      if (!current || current.token !== n) return;
      if (__vc && __vclk && current.startTime !== __anchoredStartTime) {
        __anchoredStartTime = current.startTime;
        __vc.invalidateAnchor(__vclk, current.ctx, current.startTime);
      }
      const delta =
        __vc && __vclk
          ? typeof __vc.stepAudible === "function"
            ? __vc.stepAudible(__vclk, current.ctx, current.startTime, rafTs)
            : __vc.step(__vclk, current.ctx, current.startTime, rafTs)
          : Math.max(0, xz(current.ctx) - current.startTime);
      const pos =
        current.totalDurationSec > 0
          ? (current.loopOffsetSec + delta) % current.totalDurationSec
          : 0;
      current.playheadCallback?.(Math.min(current.totalSteps, pos / current.stepDurationSec));
      current.globalPlayheadCallback?.(
        Math.max(0, Math.min(1, pos / Math.max(0.001, current.totalDurationSec)))
      );
      if (typeof requestAnimationFrame !== "undefined") yA(requestAnimationFrame(tick));
    };
    if (typeof requestAnimationFrame !== "undefined") yA(requestAnimationFrame(tick));
    return true;
  }
  const p = await SW(e, t);
  if (!uP(n)) return !1;
  const f = t.currentTime + l(),
    b = t.createGain();
  (b.gain.setValueAtTime(1e-4, f),
    b.gain.linearRampToValueAtTime(0.8, f + 0.02),
    (b.__f49PreviewMaster = true),
    b.connect(safeDest),
    Mx(b));
  const g = e.noteId ? c[0] : void 0,
    y = g ? Ax(e.composer, g) * s : 0,
    x = e.noteId ? f - y : f;
  (c.forEach((w) => {
    const R = e.composer.tracks.find((I) => I.id === w.trackId),
      k = e.composer.pitchSteps[uD(e.composer, w)] ?? e.composer.pitchSteps[0];
    !R || !R.enabled || !k || k.muted || N$(t, b, e.composer, w, R, x, s, p, (I) => Mx(I));
  }),
    e.noteId || _$(t, b, e, f, o || i));
  const entAudition = g
    ? p
        .get(
          yW(
            /** @type {Xen.ComposerTrack} */ (e.composer.tracks.find((track) => track.id === g.trackId)),
            g
          )
        )
        ?.noteBuffers?.get(g.id)?.durationSec
    : null;
  const A =
      entAudition ??
      (g
        ? Math.max(0.45, Math.min(2.4, F$(e.composer, g) * s + T$(g) * s))
        : i + entrophonRenderTailSeconds(e)),
    M = f + A;
  (d?.(g ? Ax(e.composer, g) : 0), e.onGlobalPlayheadRatio?.(0));
  const __vc1 = globalThis.__XenVisualClock,
    __vclk1 = __vc1 ? __vc1.create(t, f) : null;
  const v = (/** @type {number} */ rafTs) => {
    if (!uP(n)) return;
    const w = xz(t);
    if (w >= M) {
      (d?.(null), e.onGlobalPlayheadRatio?.(null), e.onEnded?.(), hS());
      return;
    }
    const R =
        __vc1 && __vclk1
          ? typeof __vc1.stepAudible === "function"
            ? __vc1.stepAudible(__vclk1, t, f, rafTs)
            : __vc1.step(__vclk1, t, f, rafTs)
          : Math.max(0, w - f),
      k = g ? Ax(e.composer, g) + R / s : Math.min(r, R / s);
    (d?.(k),
      e.onGlobalPlayheadRatio?.(Math.max(0, Math.min(1, R / Math.max(0.001, i)))),
      typeof requestAnimationFrame < "u" && yA(requestAnimationFrame(v)));
  };
  typeof requestAnimationFrame < "u" && yA(requestAnimationFrame(v));
  return !0;
}
/** The active tracks as a finished loop. @param {Xen.Props<'loopComposer'> & { material: { name: string, bpm: number } }} e @returns {Promise<import('../ts/melodic/melodicRender').RenderedLoop>} */
async function P9e(e) {
  const { loopComposer: t, material: n } = e,
    r = t.activeTrackIds.filter((c) => Bo(t, c)?.enabled),
    a = r.length > 0 ? r : t.tracks.filter((c) => c.enabled).map((c) => c.id);
  if (a.length === 0) throw new Error("No active Melodic Loop track to send.");
  const bars = Math.max(1, Math.round(t.bars || 1)),
    beatsPerBar = Math.max(1, Math.round(t.beatsPerBar || 4)),
    bpm = Math.max(40, n.bpm || 108),
    duration = (bars * beatsPerBar * 60) / bpm;
  const blob = await j$({ composer: t, bpm, bars, trackIds: a }, { exactDurationSec: duration });
  const markers = ni(t)
      .filter((c) => c.kind === "guide" && c.repeatPerBar)
      .map((c) => c.beat / beatsPerBar),
    name = Wp(n.name || "melodic-loop");
  return {
    blob,
    durationSec: duration,
    bars,
    bpm,
    beatsPerBar,
    guideSegments: Math.max(1, Math.round(t.segmentCount || 4)),
    guideMarkers: markers,
    carrier: __f333BuildCarrier(t, a),
    fileName: `${name}.wav`,
    safeName: name
  };
}
/** What the material library is told about such a loop. @param {{ material: { name: string, role?: string, bpm: number }, loopComposer: Xen.LoopComposer, rendered: import('../ts/melodic/melodicRender').RenderedLoop, handoff: any, referenceBpm?: number }} e */
function I9e(e) {
  const { material: t, loopComposer: n, rendered: r, handoff: a } = e;
  return {
    name: t.name,
    role: t.role,
    bpm: r.bpm ?? Math.max(40, t.bpm || 108),
    bars: r.bars,
    beatsPerBar: r.beatsPerBar,
    guideSegments: r.guideSegments,
    guideMarkers: r.guideMarkers,
    loopStartSec: 0,
    loopEndSec: r.durationSec,
    rootHz: Math.max(30, Math.min(1200, Number.isFinite(n.baseHz) ? n.baseHz : 220)),
    sourceVersion: "loop-composer-v1",
    renderMode: "microtonal-logic:loop-composer",
    durationSec: r.durationSec,
    intendedLoopDurationSec: r.durationSec,
    preferredMyzelGroup: a.preferredMyzelGroup,
    workspaceOrigin: "microtonal-logic",
    transitionGuard: a.transitionGuard,
    balanceCarrier: a.balanceCarrier,
    routeSummary:
      "The Melodic Loop synth is sent to Xensonar as its own microtonal logic loop; Material Track receives the rendered loop and none of the old Forge 2 glyph/synesthetic render paths.",
    stabilizeBy:
      "Melodic Loop tuning lines and the timing guide are rendered directly from the Loop Composer before handoff."
  };
}
/* xen-lazy:canonical */
/** The note as Root Follow plays it; a note with a figure becomes one note for each line.
 * @param {Record<string, any>} e @param {import('../ts/forge/carrierField').CarrierIntegralField | null | undefined} t @param {number} n Pitch 1:1 */
function F9e(e, t, n) {
  if (!t || e.renderSourceKind !== "synth-live") return [e];
  if (!t.voices.length) return [];
  const r = w1(e.localField, "dynamic-fade"),
    a = w1(e.localField, "pitch-elastic");
  return t.voices.map((o) => {
    const i = w1(o.localField, "dynamic-fade"),
      s = w1(o.localField, "pitch-elastic"),
      l = [],
      c = [];
    for (let d = 0; d < 96; d++) {
      const p = d / 95,
        f = o.startRatio + p * o.durationRatio,
        b = 1 + 0.95 * r(f),
        g = 1 + 0.95 * i(p);
      (l.push(b * g), c.push(12 * (a(f) + s(p))));
    }
    return {
      ...e,
      id: `${e.id}:${o.id}`,
      startBeat: e.startBeat + Math.max(0, o.startRatio) * e.durationBeats,
      carrierGeometryVersion: o.geometryVersion === 1 ? 1 : (e.carrierGeometryVersion ?? null),
      durationBeats: Math.max(
        o.geometryVersion === 1 ? 1e-9 : 0.0625,
        o.durationRatio * e.durationBeats
      ),
      lineHz: (e.lineHz ?? n) * Math.pow(2, o.relativeSemitones / 12),
      velocity: Math.max(0, Math.min(1, o.velocity * (o.trackVolume ?? 0.75))),
      localField: null,
      compiledGainCurve: l,
      compiledPitchSemitones: c,
      panOverride: Number.isFinite(o.pan) ? o.pan : null,
      spectralWindowMeta: o.spectralWindowMeta ?? null
    };
  });
}
function T9e(/** @type {Xen.LoopComposer} */ e) {
  if (!e.pitchLines.length) return 0;
  let t = 0,
    n = Number.POSITIVE_INFINITY;
  return (
    e.pitchLines.forEach((r, a) => {
      const o = Math.abs(Su(r) - e.baseHz);
      o < n && ((n = o), (t = a));
    }),
    t
  );
}
function L9e(/** @type {Xen.Props<'loopComposer'>} */ e) {
  const t = $n(e.loopComposer),
    n = Li(t),
    r = T9e(t);
  return {
    sourceKind: "synth",
    pitchIdentity: {
      version: 1,
      reference: "nested",
      tuningId: t.tuning || "12edo",
      pitchConstraint: t.notes.some((note) => note.localField || note.carrierIntegralField)
        ? "continuous"
        : "discrete"
    },
    renderMode: "direct",
    anchorGridStep: r,
    formantWindowPlan: null,
    synthPattern: {
      bars: Math.max(1, t.bars),
      beatsPerBar: Math.max(1, t.beatsPerBar || 4),
      stepsPerBar: Math.max(1, t.stepsPerBar),
      segmentCount: Math.max(1, t.segmentCount || 1),
      baseHz: Math.max(1, t.baseHz || 220),
      tuning: t.tuning || "12edo",
      repetitionModel: t.repetitionModel || "octave",
      activeTrackIds: [...t.activeTrackIds],
      tracks: t.tracks.map((a) => ({
        id: a.id,
        label: a.label,
        color: a.color,
        instrumentRole: a.instrumentRole,
        instrumentPreset: a.instrumentPreset ?? null,
        patternPresetId: a.patternPresetId ?? null,
        enabled: a.enabled !== !1,
        volume: Number.isFinite(a.volume) ? a.volume : 0.8,
        pan: Number.isFinite(a.pan ?? NaN) ? Number(a.pan) : 0
      })),
      notes: t.notes.flatMap((a) => {
        const o = wa(t, a),
          i = t.pitchLines[o] ?? null,
          s = {
            carrierIntegralTimbre: a.carrierIntegralTimbre ?? null,
            materialPitchMode: a.materialPitchMode ?? null,
            id: a.id,
            trackId: a.trackId,
            startBeat: cn(t, a) / n,
            durationBeats: yr(t, a) / n,
            gridStepOffset: o - r,
            channelIndex: o,
            octaveOffset: om(),
            velocity: Number.isFinite(a.velocity) ? a.velocity : 0.8,
            gate: 1,
            lineId: typeof a.lineId == "string" ? a.lineId : null,
            lineHz: i ? Su(i) : null,
            instrumentPresetOverride: a.instrumentPresetOverride ?? null,
            noteClass: a.noteClass ?? "standard",
            renderSourceKind: f7(t, a),
            sourceMaterialId: typeof a.sourceMaterialId == "string" ? a.sourceMaterialId : null,
            carrierGeometryVersion: a.carrierGeometryVersion === 1 ? 1 : null,
            carrierTransfer: a.carrierTransfer ?? null,
            anchorHz: Number.isFinite(a.anchorHz ?? NaN) ? Math.max(1, Number(a.anchorHz)) : null,
            sourceTempoBpm: Number.isFinite(a.sourceTempoBpm ?? NaN)
              ? Math.max(1, Number(a.sourceTempoBpm))
              : null,
            sourceLoopDurationSec: Number.isFinite(a.sourceLoopDurationSec ?? NaN)
              ? Math.max(0.005, Number(a.sourceLoopDurationSec))
              : null,
            sampleOffsetSec: Number.isFinite(a.sampleOffsetSec ?? NaN)
              ? Math.max(0, Number(a.sampleOffsetSec))
              : null,
            samplePlaybackDurationSec: Number.isFinite(a.samplePlaybackDurationSec ?? NaN)
              ? Math.max(0.005, Number(a.samplePlaybackDurationSec))
              : null,
            fadeInBeats: rR(a) / n,
            fadeOutBeats: aR(a) / n,
            localField: a.localField ? Zr(a.localField) : null
          };
        return F9e(s, a.carrierIntegralField, t.baseHz);
      })
    },
    synthPatch: {
      compositionPresetId: t.compositionPresetId || "jazz",
      baseHz: Math.max(1, t.baseHz || 220),
      tuning: t.tuning || "12edo",
      repetitionModel: t.repetitionModel || "octave",
      carrierIntegralTimbre: null,
      trackPatches: t.tracks.map((a) => ({
        id: a.id,
        instrumentPreset: a.instrumentPreset ?? null,
        patternPresetId: a.patternPresetId ?? null,
        enabled: a.enabled !== !1,
        volume: Number.isFinite(a.volume) ? a.volume : 0.8,
        pan: Number.isFinite(a.pan ?? NaN) ? Number(a.pan) : 0
      }))
    }
  };
}
/** @returns {Promise<import('../ts/melodic/melodicRender').RenderedLoop>} */
async function VR(/** @type {Xen.Props<'loopComposer' | 'materialExport'>} */ e) {
  return P9e({
    loopComposer: e.loopComposer,
    material: { name: e.materialExport.name, bpm: e.materialExport.bpm }
  });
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

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const dP = new Map();
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const g7e = ["kick", "snare", "hatClosed", "hatOpen", "clap", "perc"];
/* xen-lazy:canonical */
/** The two curves of a note and how their buttons look.
 * @type {{ target: "dynamic-fade" | "pitch-elastic"; label: string; activeClasses: string; inactiveClasses: string; lineColor: string; zeroColor: string }[]} */
const y7e = [
  {
    target: "dynamic-fade",
    label: "Volume",
    activeClasses:
      "border-fuchsia-500/70 bg-fuchsia-950/40 shadow-[0_0_0_1px_rgba(217,70,239,0.18)]",
    inactiveClasses: "border-pink-900/45 bg-pink-950/10 hover:bg-pink-950/18",
    lineColor: "#f5a3ff",
    zeroColor: "#7a245c"
  },
  {
    target: "pitch-elastic",
    label: "Pitch",
    activeClasses: "border-cyan-500/70 bg-cyan-950/35 shadow-[0_0_0_1px_rgba(34,211,238,0.16)]",
    inactiveClasses: "border-pink-900/45 bg-pink-950/10 hover:bg-pink-950/18",
    lineColor: "#67e8f9",
    zeroColor: "#164e63"
  }
];
/** Pointer position → place in the curve. @param {HTMLCanvasElement} e @param {number} t @param {number} n */
function Mz(e, t, n, r = 360) {
  const a = e.getBoundingClientRect(),
    o = PF(e),
    i = ((t - a.left) / Math.max(1, a.width)) * e.width,
    s = ((n - a.top) / Math.max(1, a.height)) * e.height,
    l = To((i - o.padX) / Math.max(1, o.usableW)),
    c = To((s - o.padY) / Math.max(1, o.usableH)),
    d = Math.max(-1, Math.min(1, 1 - c * 2)),
    p = Math.max(0, Math.round(r) - 1),
    f = Math.max(0, Math.min(p, Math.round(l * p)));
  return { ratio: l, value: d, index: f, plotWidth: o.usableW, plotHeight: o.usableH };
}
/** Which of the two end handles is under the pointer? @param {HTMLCanvasElement} e @param {import('../ts/runtime/localFieldCurves').LocalFieldState} t @param {number} n @param {number} r @returns {'left' | 'right' | null} */
function S7e(e, t, n, r) {
  const a = e.getBoundingClientRect(),
    o = PF(e),
    i = ((n - a.left) / Math.max(1, a.width)) * e.width,
    s = ((r - a.top) / Math.max(1, a.height)) * e.height,
    l = 18,
    c = 18,
    d = o.padX,
    p = e.width - o.padX,
    f = (A) => o.padY + ((1 - Math.max(-1, Math.min(1, A))) / 2) * o.usableH,
    b = f(t.edgeHandles.left),
    g = f(t.edgeHandles.right),
    y = Math.abs(i - d) <= l && Math.abs(s - b) <= c,
    x = Math.abs(i - p) <= l && Math.abs(s - g) <= c;
  return y ? "left" : x ? "right" : null;
}
/** @param {number[]} e */
function v7e(e) {
  return e.length
    ? e
        .map((t, n) => {
          const r = e.length <= 1 ? 0 : (n / Math.max(1, e.length - 1)) * 100,
            a = 50 - Math.max(-1, Math.min(1, t)) * 38;
          return `${n === 0 ? "M" : "L"} ${r.toFixed(2)} ${a.toFixed(2)}`;
        })
        .join(" ")
    : "";
}
/** @param {number[]} e */
function A7e(e) {
  return e.reduce((n, r) => Math.max(n, Math.abs(r)), 0) < 0.02 ? "Neutral" : "Shaped";
}
function G$({
  xweExpandMorph: __xweExpandMorph = null,
  fieldInput: e,
  historyKey: t,
  title: n = "Field Module",
  description:
    r = "Pitch and volume have separate curves here. You only switch the view of the line currently being edited.",
  statusDescription:
    a = "Paint writes directly into the visible curve. Morph / Warp reshapes only this view; the other curve remains separate. The triangles hold the respective zero axis.",
  fixedTarget: o = null,
  onCommit: i,
  historyController: externalHistory = /** @type {any} */ (null),
  compact: compact = false,
  volumeScale: __volumeScale = false,
  eqView: __eqView = null,
  eqTool: __eqTool = /** @type {any} */ (null),
  showBypass: __showBypass = true,
  showGrid: __showGrid = true
}) {
  const s = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    l = P.useRef(/** Older states of every curve, by `historyKey`. @type {Map<string, import('../ts/runtime/localFieldCurves').LocalFieldState[]>} */ (new Map())),
    [__localMode, d] = P.useState("morph"),
    [__localSize, f] = P.useState(__eqView ? 42 : 122),
    [__localIntensity, g] = P.useState(0.58),
    [__localHardness, x] = P.useState(0),
    [__localFluidity, M] = P.useState(1),
    [v, w] = P.useState(/** What the pointer that is down is doing. @type {any} */ (null)),
    [R, k] = P.useState(/** @type {{ ratio: number; value: number } | null} */ ({ ratio: 0.5, value: 0 })),
    I = P.useMemo(() => {
      const G = Zr(e);
      return o ? Yf(G, o) : G;
    }, [e, o]),
    E = I.interpreterKind === "pitch-elastic" ? "pitch-elastic" : "dynamic-fade",
    F = P.useMemo(
      () =>
        o
          ? []
          : y7e.map((G) => {
              const j = dee(I, G.target, 96).resolved;
              return { ...G, path: v7e(j), shapeLabel: A7e(j) };
            }),
      [I, o]
    );
  const c = __eqTool ? __eqTool.mode : __localMode,
    p = __eqTool ? __eqTool.size : __localSize,
    b = __eqTool ? __eqTool.intensity : __localIntensity,
    y = __eqTool ? __eqTool.hardness : __localHardness,
    A = __eqTool ? __eqTool.fluidity : __localFluidity;
  const compactDrawRef = P.useRef(null);
  compactDrawRef.current = {
    field: I,
    eqView: __eqView,
    volumeScale: __volumeScale,
    showGrid: __showGrid,
    brushPreview:
      c === "morph" && R
        ? {
            ratio: R.ratio,
            value: R.value,
            radiusPx: p,
            mode: "warp",
            pointerDown: v?.kind === "brush"
          }
        : null
  };
  P.useEffect(() => {
    if (!compact || !s.current) return;
    const canvas = s.current,
      draw = () => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return;
        canvas.width = Math.round(rect.width);
        canvas.height = Math.round(rect.height);
        (compactDrawRef.current.eqView ? __xenEqPaint : pee)({ canvas, ...compactDrawRef.current });
      };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(draw) : null;
    if (observer && canvas instanceof Element) observer.observe(canvas);
    draw();
    return () => observer?.disconnect();
  }, [compact]);
  (P.useEffect(() => {
    s.current &&
      (__eqView ? __xenEqPaint : pee)({
        canvas: s.current,
        field: I,
        eqView: __eqView,
        volumeScale: __volumeScale,
        showGrid: __showGrid,
        brushPreview:
          c === "morph" && R
            ? {
                ratio: R.ratio,
                value: R.value,
                radiusPx: p,
                mode: "warp",
                pointerDown: v?.kind === "brush"
              }
            : null
      });
  }, [p, I, R, v, c, __volumeScale, __eqView]),
    P.useEffect(() => {
      (w(null), k({ ratio: 0.5, value: 0 }));
    }, [t]));
  const L = P.useCallback(
      (G, j) => {
        const N = Zr(G(I));
        if (o) {
          i(Yf(N, o), j);
          return;
        }
        i(N, j);
      },
      [I, o, i]
    ),
    B = P.useCallback(() => {
      if (externalHistory) {
        externalHistory.capture?.();
        return;
      }
      const G = l.current.get(t) ?? [];
      (G.push(lh(I)), l.current.set(t, G.slice(-24)));
    }, [I, t, externalHistory]),
    O = P.useCallback(() => {
      if (externalHistory) {
        externalHistory.undo();
        return;
      }
      const G = l.current.get(t) ?? [],
        j = G.pop();
      if ((l.current.set(t, G), !j)) return;
      const N = Zr(j);
      if (o) {
        i(Yf(N, o), "Field module undone.");
        return;
      }
      i(N, "Field module undone.");
    }, [o, t, i, externalHistory]),
    T = !o,
    _ = (o ?? E) === "pitch-elastic" ? "Pitch" : "Volume";
  return u.jsxs("div", {
    className:
      "rounded border border-pink-900/45 bg-pink-950/15 p-3 text-[11px] text-pink-100/82" +
      (compact ? " nd-shared-field-compact" : ""),
    children: [
      u.jsxs("div", {
        className: "flex flex-wrap items-center justify-between gap-3",
        children: [
          u.jsxs("div", {
            children: [
              __xweExpandMorph
                ? u.jsxs("div", {
                    className: "xwe-native-morph-heading",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        "data-xwe-native-morph-button": "true",
                        onClick: __xweExpandMorph,
                        title: "Expand Morph editor",
                        children: "Morph"
                      }),
                      u.jsx("span", {
                        "data-xwe-effect-label": "true",
                        children: String(n).replace(/\s*· Morph\s*$/, "")
                      })
                    ]
                  })
                : u.jsx("div", { className: "font-semibold text-pink-100", children: n }),
              r ? u.jsx("div", { className: "mt-1 text-pink-100/74", children: r }) : null
            ]
          }),
          u.jsxs("div", {
            className: "flex flex-wrap items-center gap-2 text-[10px]",
            children: [
              u.jsxs("div", {
                className: "inline-flex rounded border border-pink-800/70 bg-pink-950/20 p-[2px]",
                children: [
                  u.jsx("button", {
                    type: "button",
                    className: `rounded px-2 py-1 ${c === "morph" ? "bg-pink-700/35 text-white" : "text-pink-100/78 hover:bg-pink-900/30"}`,
                    "aria-pressed": compact ? c === "morph" : undefined,
                    onClick: () => d("morph"),
                    children: "Morph / Warp"
                  }),
                  u.jsx("button", {
                    type: "button",
                    className: `rounded px-2 py-1 ${c === "draw" ? "bg-amber-500/35 text-white" : "text-pink-100/78 hover:bg-pink-900/30"}`,
                    "aria-pressed": compact ? c === "draw" : undefined,
                    onClick: () => d("draw"),
                    children: "Paint"
                  })
                ]
              }),
              __showBypass
                ? u.jsx("button", {
                    type: "button",
                    className: `rounded border px-2 py-1 ${I.bypassed ? "border-pink-800/70 text-pink-200/70 hover:bg-pink-950/30" : "border-pink-400/70 bg-pink-600/20 text-white hover:bg-pink-500/30"}`,
                    onClick: () =>
                      L(
                        (G) => ({ ...G, bypassed: !G.bypassed }),
                        I.bypassed ? "Field active again." : "Field temporarily bypassed."
                      ),
                    children: I.bypassed ? "Bypass Off" : "Bypass On"
                  })
                : null,
              u.jsx("button", {
                type: "button",
                className:
                  "rounded border border-pink-800/70 px-2 py-1 text-pink-100 hover:bg-pink-950/30",
                onClick: O,
                disabled: externalHistory ? !externalHistory.canUndo : !1,
                children: "Undo"
              }),
              u.jsx("button", {
                type: "button",
                className:
                  "rounded border border-pink-800/70 px-2 py-1 text-pink-100 hover:bg-pink-950/30",
                onClick: () => {
                  B();
                  const G = Zr(null);
                  if (o) {
                    i(Yf(G, o), "Field reset.");
                    return;
                  }
                  i(G, "Field reset.");
                },
                children: "Reset All"
              })
            ]
          })
        ]
      }),
      T
        ? u.jsxs("div", {
            className: "mt-3",
            children: [
              u.jsxs("div", {
                className:
                  "mb-2 flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.16em] text-pink-200/78",
                children: [
                  u.jsxs("span", { children: ["Active curve: ", _] }),
                  u.jsx("span", { children: "Curves Separate" })
                ]
              }),
              u.jsx("div", {
                className: "grid gap-2 sm:grid-cols-2",
                children: F.map((G) => {
                  const j = E === G.target;
                  return u.jsxs(
                    "button",
                    {
                      type: "button",
                      className: `group rounded border p-2 text-left transition ${j ? G.activeClasses : G.inactiveClasses}`,
                      onClick: () => {
                        j || L((N) => Yf(N, G.target), `Active curve: ${G.label}.`);
                      },
                      children: [
                        u.jsxs("div", {
                          className: "flex items-start justify-between gap-3",
                          children: [
                            u.jsxs("div", {
                              children: [
                                u.jsx("div", {
                                  className: "font-medium text-pink-50",
                                  children: G.label
                                }),
                                u.jsx("div", {
                                  className: "mt-0.5 text-[10px] text-pink-100/62",
                                  children: j ? "Active in Editor" : "Open for Editing"
                                })
                              ]
                            }),
                            u.jsxs("div", {
                              className: "flex items-center gap-2",
                              children: [
                                u.jsx("span", {
                                  className: `rounded px-1.5 py-0.5 text-[10px] ${G.shapeLabel === "Neutral" ? "bg-black/30 text-pink-100/62" : "bg-black/30 text-white"}`,
                                  children: G.shapeLabel
                                }),
                                u.jsx("span", {
                                  className: `rounded px-1.5 py-0.5 text-[10px] ${j ? "bg-white/10 text-white" : "bg-black/25 text-pink-100/62"}`,
                                  children: j ? "Active Curve" : "Inactive"
                                })
                              ]
                            })
                          ]
                        }),
                        u.jsx("div", {
                          className: "mt-2 rounded border border-black/30 bg-black/30 p-1.5",
                          children: u.jsxs("svg", {
                            viewBox: "0 0 100 100",
                            className: "block h-16 w-full overflow-visible rounded",
                            children: [
                              u.jsx("line", {
                                x1: "0",
                                y1: "50",
                                x2: "100",
                                y2: "50",
                                stroke: G.zeroColor,
                                strokeWidth: "1.2",
                                strokeDasharray: "3 3"
                              }),
                              u.jsx("path", {
                                d: G.path,
                                fill: "none",
                                stroke: G.lineColor,
                                strokeWidth: "2.3",
                                strokeLinecap: "round",
                                strokeLinejoin: "round"
                              })
                            ]
                          })
                        }),
                        u.jsxs("div", {
                          className:
                            "mt-2 flex items-center justify-between gap-3 text-[10px] text-pink-100/65",
                          children: [
                            u.jsx("span", { children: G.label }),
                            u.jsx("span", {
                              role: "button",
                              tabIndex: 0,
                              className:
                                "rounded border border-pink-800/60 px-1.5 py-0.5 text-pink-100 hover:bg-pink-950/30",
                              onClick: (N) => {
                                (N.stopPropagation(),
                                  B(),
                                  L((W) => V5(W, G.target), `${G.label} reset.`));
                              },
                              onKeyDown: (N) => {
                                (N.key !== "Enter" && N.key !== " ") ||
                                  (N.preventDefault(),
                                  N.stopPropagation(),
                                  B(),
                                  L((W) => V5(W, G.target), `${G.label} reset.`));
                              },
                              children: "Reset"
                            })
                          ]
                        })
                      ]
                    },
                    G.target
                  );
                })
              })
            ]
          })
        : null,
      u.jsx("div", {
        className: "mt-3 rounded border border-pink-900/45 bg-black/50 p-2",
        children: u.jsx("canvas", {
          ref: s,
          width: compact ? 640 : 980,
          height: compact ? 220 : 320,
          className:
            "block h-[320px] w-full rounded border border-pink-900/30 bg-black" +
            (__eqView && c === "draw" ? " xen-eq-pen-mode" : ""),
          onPointerDown: (G) => {
            const j = s.current;
            if (!j) return;
            const N = Mz(j, G.clientX, G.clientY, I.deformation.resolution);
            k({ ratio: N.ratio, value: N.value });
            const W = S7e(j, I, G.clientX, G.clientY);
            if (W) {
              (B(),
                L(
                  (V) => H5(V, W, N.value),
                  W === "left" ? "Curve start moved." : "Curve end moved."
                ),
                w({ kind: "handle", handle: W, pointerId: G.pointerId }),
                G.currentTarget.setPointerCapture(G.pointerId));
              return;
            }
            if (c === "draw") {
              (B(),
                L((V) => W5(V, N.index, N.index, N.value, N.value)),
                w({ kind: "draw", pointerId: G.pointerId, lastIndex: N.index, lastValue: N.value }),
                G.currentTarget.setPointerCapture(G.pointerId));
              return;
            }
            (B(),
              w({ kind: "brush", pointerId: G.pointerId, lastRatio: N.ratio, lastValue: N.value }),
              G.currentTarget.setPointerCapture(G.pointerId));
          },
          onPointerMove: (G) => {
            const j = s.current;
            if (!j) return;
            const N = Mz(j, G.clientX, G.clientY, I.deformation.resolution);
            if ((k({ ratio: N.ratio, value: N.value }), !v || v.pointerId !== G.pointerId)) return;
            if (v.kind === "draw") {
              if (v.lastIndex === N.index && Math.abs(v.lastValue - N.value) < 0.002) return;
              (L((U) => W5(U, v.lastIndex, N.index, v.lastValue, N.value)),
                w({
                  kind: "draw",
                  pointerId: v.pointerId,
                  lastIndex: N.index,
                  lastValue: N.value
                }));
              return;
            }
            if (v.kind === "handle") {
              L((U) => H5(U, v.handle, N.value));
              return;
            }
            const W = N.ratio - v.lastRatio,
              V = N.value - v.lastValue;
            Math.abs(W) + Math.abs(V) < 0.0015 ||
              (L((U) =>
                mee(U, "warp", {
                  focusRatio: N.ratio,
                  focusValue: N.value,
                  radiusPx: p,
                  intensity: b,
                  hardness: y,
                  fluidity: A,
                  plotWidth: N.plotWidth,
                  plotHeight: N.plotHeight,
                  deltaRatio: W,
                  deltaValue: V
                })
              ),
              w({ kind: "brush", pointerId: v.pointerId, lastRatio: N.ratio, lastValue: N.value }));
          },
          onPointerUp: (G) => {
            v?.pointerId === G.pointerId &&
              (w(null), G.currentTarget.releasePointerCapture(G.pointerId));
          },
          onPointerCancel: (G) => {
            v?.pointerId === G.pointerId &&
              (w(null), G.currentTarget.releasePointerCapture(G.pointerId));
          },
          onLostPointerCapture: () => w(null),
          onPointerLeave: () => {
            v || k(null);
          }
        })
      }),
      u.jsxs("div", {
        className: "mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]",
        children: [
          u.jsxs("div", {
            className: "grid gap-3 sm:grid-cols-2 xl:grid-cols-4",
            children: [
              u.jsxs("label", {
                className: "space-y-1 xl:col-span-1",
                children: [
                  u.jsxs("div", {
                    className: "flex items-center justify-between gap-3",
                    children: [
                      u.jsx("span", {
                        className: "uppercase tracking-[0.14em] text-pink-200/80",
                        children: "Brush Size"
                      }),
                      u.jsxs("span", {
                        className: "text-pink-100/78",
                        children: [Math.round(p), " px"]
                      })
                    ]
                  }),
                  u.jsx(__XenRange, {
                    type: "range",
                    min: 24,
                    max: 240,
                    step: 1,
                    value: p,
                    onChange: (G) => f(Number(G.target.value)),
                    className: "w-full"
                  })
                ]
              }),
              u.jsxs("label", {
                className: "space-y-1 xl:col-span-1",
                children: [
                  u.jsxs("div", {
                    className: "flex items-center justify-between gap-3",
                    children: [
                      u.jsx("span", {
                        className: "uppercase tracking-[0.14em] text-pink-200/80",
                        children: "Intensity"
                      }),
                      u.jsx("span", { className: "text-pink-100/78", children: b.toFixed(2) })
                    ]
                  }),
                  u.jsx(__XenRange, {
                    type: "range",
                    min: 0.05,
                    max: 1,
                    step: 0.01,
                    value: b,
                    onChange: (G) => g(Number(G.target.value)),
                    className: "w-full"
                  })
                ]
              }),
              u.jsxs("label", {
                className: "space-y-1 xl:col-span-1",
                children: [
                  u.jsxs("div", {
                    className: "flex items-center justify-between gap-3",
                    children: [
                      u.jsx("span", {
                        className: "uppercase tracking-[0.14em] text-pink-200/80",
                        children: "Hardness"
                      }),
                      u.jsx("span", { className: "text-pink-100/78", children: y.toFixed(2) })
                    ]
                  }),
                  u.jsx(__XenRange, {
                    type: "range",
                    min: 0,
                    max: 1,
                    step: 0.01,
                    value: y,
                    onChange: (G) => x(Number(G.target.value)),
                    className: "w-full"
                  })
                ]
              }),
              u.jsxs("label", {
                className: "space-y-1 xl:col-span-1",
                children: [
                  u.jsxs("div", {
                    className: "flex items-center justify-between gap-3",
                    children: [
                      u.jsx("span", {
                        className: "uppercase tracking-[0.14em] text-pink-200/80",
                        children: "Wiry · Fluid"
                      }),
                      u.jsxs("span", {
                        className: "text-pink-100/78",
                        children: [(1 - A).toFixed(2), " · ", A.toFixed(2)]
                      })
                    ]
                  }),
                  u.jsx(__XenRange, {
                    type: "range",
                    min: 0,
                    max: 1,
                    step: 0.01,
                    value: A,
                    onChange: (G) => M(Number(G.target.value)),
                    className: "w-full"
                  })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className:
              "rounded border border-pink-900/40 bg-pink-950/10 px-3 py-2 text-[11px] text-pink-100/76" +
              (compact ? " nd-field-status" : ""),
            children: [
              u.jsx("div", {
                className: "uppercase tracking-[0.14em] text-pink-300/80",
                children: "Status"
              }),
              u.jsxs("div", {
                className: "mt-1",
                children: [
                  "Tool: ",
                  c === "draw" ? "Paint" : "Morph / Warp",
                  " · Active Curve: ",
                  _
                ]
              }),
              u.jsxs("div", {
                className: "mt-1",
                children: [
                  "Curve start ",
                  (I.edgeHandles.left * 100).toFixed(0),
                  " · curve end ",
                  (I.edgeHandles.right * 100).toFixed(0)
                ]
              }),
              T
                ? u.jsxs("div", {
                    className: "mt-1",
                    children: [
                      "Volume: ",
                      F.find((G) => G.target === "dynamic-fade")?.shapeLabel ?? "Neutral",
                      " · Pitch: ",
                      F.find((G) => G.target === "pitch-elastic")?.shapeLabel ?? "Neutral"
                    ]
                  })
                : null,
              u.jsxs("div", {
                className: "mt-1",
                children: ["Function Active:", _, " ", I.bypassed ? "· bypassed" : "· active"]
              }),
              a ? u.jsx("div", { className: "mt-2 text-pink-100/62", children: a }) : null
            ]
          })
        ]
      })
    ]
  });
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

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function tw(e) {
  return (
    e.find((t) => t.transferReady && t.lane === "audio-paint") ??
    e.find((t) => t.transferReady && t.lane === "raw-audio") ??
    e[0] ??
    null
  );
}
/* xen-lazy:canonical */
const O7e = new Set([
  "raw-darkpsy-oscillator",
  "branch-a-line-traffic",
  "branch-b573-synth-window",
  "branch-c-interval-body"
]);
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function nw(/** @type {Xen.LoopComposer} */ e, t, n, r, a) {
  if (!t)
    return {
      applied: !1,
      reason: "Audio Paint contract missing. Please resend from Shape Projects.",
      variantId: "last-hearing"
    };
  const o = qB(n ?? t.projectionMode),
    i = VM.find((l) => l.id === o);
  if (!i?.enabled)
    return {
      applied: !1,
      reason: i
        ? `${i.label} is prepared but not rendered yet.`
        : "This Audio Paint variant is unavailable.",
      variantId: o
    };
  const s = fje(e, { ...t, projectionMode: o }, r, a);
  return {
    applied: s.applied,
    reason: s.reason,
    variantId: o,
    roundedAnchorHz: s.roundedAnchorHz,
    roundedAnchorLabel: s.roundedAnchorLabel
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
const $7e = [
  {
    lane: "audio-paint",
    title: "Carrier Field / Listening Field",
    empty: "No active carrier field structure from SpectralForge is registered yet.",
    hint: "Fretless field, scattered, and monotone modes create structured pink carrier figures."
  },
  {
    lane: "raw-audio",
    title: "Raw Audio",
    empty: "No rendered Raw Audio material body is available yet.",
    hint: "Use rendered carrier or WAV bodies as a pink sample/material base."
  }
];
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* P7.9: purely visual, event-driven Sample Database rack connector.
 * Does not touch the sample library, audio graph or the rack layout. */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* P7.34 — Display actual standalone preview state without enabling the instrument. */

/* xen-lazy:canonical */
