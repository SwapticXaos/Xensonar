/* XenSonar Desktop — transport between the native audio shim (native_audio_shim.js) and the shell's native engine
   (NativeAudioHost). Injected by the shell after desktop_bridge.js and before the shim; it only installs itself when
   the sound engine "Native" is chosen in the Native menu (localStorage, applies on reload). Without it the shim does
   nothing and every AudioContext stays the web view's own.

   To the shell (JUCE event 'xenNativeAudio', strictly ordered per context):
     {t:'open', s, c, sr}  {t:'post', s, c, j}  {t:'upload', s, c, id, sr, len, ch:[base64 float32]}
     {t:'run', s, c, on}   {t:'close', s, c}
   From the shell (JUCE event 'xenNativeAudio'): [{ctx, type:'clock'|'ended'|'analyser'|'message', ...}] */
(() => {
  'use strict';
  const KEY = 'xensonar.desktop.native-engine.v1';
  const ASYNC_PCM_KEY = 'xensonar.desktop.async-large-pcm.v1';
  const info = window.__xenNativeAudioInfo || { sampleRate: 48000 };
  let on = !!(info.defaultOn && info.worklets);
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === '1') on = true;
    else if (saved === '0') on = false;
  } catch (_) {}
  if (info.force) on = true;
  if (info.forceOff) on = false;
  if (!on || window.__xenNativeAudioTransport) return;

  let asyncLargePcm = !!info.asyncLargePcm;
  try {
    const savedAsync = localStorage.getItem(ASYNC_PCM_KEY);
    if (savedAsync === '1') asyncLargePcm = true;
    else if (savedAsync === '0') asyncLargePcm = false;
  } catch (_) {}

  const asyncPcmMinFloats = info.asyncPcmMinFloats > 0 ? info.asyncPcmMinFloats : 65536;
  const maxInFlightUploads = info.maxInFlightUploads > 0 ? info.maxInFlightUploads : 2;
  const maxInFlightBytes = info.maxInFlightBytes > 0 ? info.maxInFlightBytes : (64 * 1024 * 1024);
  const maxBufferedPcmUploads = Number.isSafeInteger(info.maxBufferedPcmUploads) && info.maxBufferedPcmUploads > 0
    ? info.maxBufferedPcmUploads : 16;
  const maxBufferedPcmBytes = Number.isSafeInteger(info.maxBufferedPcmBytes) && info.maxBufferedPcmBytes > 0
    ? info.maxBufferedPcmBytes : (128 * 1024 * 1024);
  const asyncUploadFallback = info.asyncUploadFallback !== false;
  const asyncUploadRetries = Number.isInteger(info.asyncUploadRetries) && info.asyncUploadRetries >= 0
    ? info.asyncUploadRetries : 1;

  const session = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const contexts = new Map();       // cid -> { cid, seq, closed, queue, inFlight, resources }
  const waitingContexts = [];       // FIFO of cid waiting for backend hook or async upload budget
  const uploadErrorListeners = new Set();
  let hooked = false, hookTimer = 0;
  let activeAsyncUploads = 0, activeAsyncBytes = 0;
  let bufferedPcmUploads = 0, bufferedPcmBytes = 0;

  const stats = {
    completedUploads: 0,
    failedUploads: 0,
    retries: 0,
    fallbacks: 0,
    discardedOnClose: 0,
    discardedOnError: 0,
    rejectedPcmUploads: 0,
    releasedResources: 0,
    binaryBlobs: 0,
    bypassedUploads: 0,
  };

  function notifyUploadError(payload) {
    if (typeof info.onUploadError === 'function') {
      try { info.onUploadError(payload); } catch (_) {}
    }
    for (const fn of [...uploadErrorListeners]) {
      try { fn(payload); } catch (_) {}
    }
  }

  const backend = () => window.__JUCE__ && window.__JUCE__.backend;

  const b64 = (f32) => {
    const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const fromB64 = (s) => {
    const bin = atob(s), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Float32Array(u.buffer, 0, u.length >> 2);
  };

  let sessionClosedOnUnload = false;
  function closeSessionOnUnload(ev) {
    if (sessionClosedOnUnload || (ev && ev.persisted)) return;
    if (!hooked) return;
    const b = backend();
    if (!b) return;
    sessionClosedOnUnload = true;
    try { b.emitEvent('xenNativeAudio', { t: 'closeSession', s: session }); } catch (_) {}
  }
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', closeSessionOnUnload);
    window.addEventListener('beforeunload', closeSessionOnUnload);
  }

  function hook() {
    const b = backend();
    if (!b) return false;
    if (!hooked) {
      hooked = true;
      b.addEventListener('xenNativeAudio', (events) => {
        const shim = window.__xenNativeAudioShim;
        if (!shim || !Array.isArray(events)) return;
        const accepted = [];
        for (const e of events) {
          if (!e || typeof e !== 'object') continue;
          // Drop stale context-bound events from an older page session (e.g. reload reusing cid=1).
          // Global events without `ctx` (such as `type: 'latency'`) always pass through.
          if (e.ctx !== undefined && e.s !== session) continue;
          if ((e.type === 'analyser' || e.type === 'pcm') && typeof e.data === 'string') e.data = fromB64(e.data);
          accepted.push(e);
        }
        if (accepted.length > 0) shim.dispatch(accepted);
      });
    }
    return true;
  }

  function getContext(cid, createIfMissing) {
    let ctx = contexts.get(cid);
    if (!ctx && createIfMissing) {
      ctx = { cid, seq: 0, closed: false, queue: [], inFlight: null, resources: new Map() };
      contexts.set(cid, ctx);
    }
    return ctx;
  }

  function scheduleWaiting(cid) {
    if (!waitingContexts.includes(cid)) waitingContexts.push(cid);
  }

  function scheduleHookPoll() {
    if (!hookTimer) {
      hookTimer = setTimeout(() => {
        hookTimer = 0;
        if (!hook()) { scheduleHookPoll(); return; }
        drainWaiting();
      }, 20);
    }
  }

  function emitNow(msg) {
    msg.s = session;
    backend().emitEvent('xenNativeAudio', msg);
  }

  function uploadBufferUrl(cid, id, sr, len, numChans) {
    return '/__xen_buffer?s=' + encodeURIComponent(session)
      + '&c=' + encodeURIComponent(String(cid))
      + '&id=' + encodeURIComponent(String(id))
      + '&sr=' + encodeURIComponent(String(sr))
      + '&len=' + encodeURIComponent(String(len))
      + '&ch=' + encodeURIComponent(String(numChans));
  }

  function syncUploadBuffer(cid, id, sr, len, chans) {
    const totalFloats = len * chans.length;
    const token = window.__xenDesktopToken || '';
    // Large audio buffers (songs, Wave Editor clips, stems) bypass Base64 JSON IPC via raw planar Float32 POST.
    if (totalFloats > 65536 && token && typeof XMLHttpRequest === 'function') {
      try {
        const packed = new Float32Array(totalFloats);
        for (let i = 0; i < chans.length; i++) packed.set(chans[i], i * len);
        const xhr = new XMLHttpRequest();
        xhr.open('POST', uploadBufferUrl(cid, id, sr, len, chans.length), false);
        xhr.setRequestHeader('X-Xen-Token', token);
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.send(packed.buffer);
        if (xhr.status === 200) return true;
      } catch (_) {}
    }
    emitNow({ t: 'upload', c: cid, id, sr, len, ch: chans.map(b64) });
    return true;
  }

  function releaseUploadBudget(op) {
    if (op.budgetHeld) {
      op.budgetHeld = false;
      activeAsyncUploads = Math.max(0, activeAsyncUploads - 1);
      activeAsyncBytes = Math.max(0, activeAsyncBytes - op.byteLength);
    }
  }

  function canAcquireBudget(byteLength) {
    if (activeAsyncUploads >= maxInFlightUploads) return false;
    if (activeAsyncUploads > 0 && (activeAsyncBytes + byteLength) > maxInFlightBytes) return false;
    return true;
  }

  function releasePcmSnapshot(op) {
    if (op.snapshotBytes == null) return;
    bufferedPcmUploads--;
    bufferedPcmBytes -= op.snapshotBytes;
    op.snapshotBytes = null;
    if (op.kind === 'asyncUpload') op.packed = null;
    else op.chans = null;
  }

  function markResource(ctx, id, version, state, ready) {
    const cur = ctx.resources.get(id);
    if (!cur || cur.version === version) {
      ctx.resources.set(id, { version, ready, state });
    }
  }

  function releaseTrackedResource(ctx, id) {
    if (ctx.resources.delete(id)) stats.releasedResources++;
  }

  function setsOverlap(arr, set) {
    if (!arr || !set || set.size === 0) return false;
    for (let i = 0; i < arr.length; i++) if (set.has(arr[i])) return true;
    return false;
  }

  function addAll(set, arr) {
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) set.add(arr[i]);
  }

  function discardDependentsUntilClose(ctx, failedId) {
    let discarded = 0;
    const abortedIds = [];
    const kept = [];
    const failedRes = new Set();
    if (failedId != null) failedRes.add(failedId);
    const poisonedNodes = new Set();
    let sawClose = false;
    for (const item of ctx.queue) {
      if (item.kind === 'close') {
        sawClose = true;
        kept.push(item);
      } else if (sawClose) {
        kept.push(item);
      } else if (item.kind === 'releaseResource') {
        if (failedId == null || failedRes.has(item.id)) {
          releaseTrackedResource(ctx, item.id);
        } else {
          kept.push(item);
        }
      } else if (item.kind === 'asyncUpload' || item.kind === 'syncUpload') {
        releasePcmSnapshot(item);
        markResource(ctx, item.id, item.version, 'aborted', false);
        failedRes.add(item.id);
        abortedIds.push({ id: item.id, version: item.version });
        discarded++;
      } else if (item.kind === 'msg' && item.resourceScoped && !item.barrier) {
        const dependsOnFailed = setsOverlap(item.deps, failedRes)
          || setsOverlap(item.releases, failedRes)
          || setsOverlap(item.nodes, poisonedNodes)
          || setsOverlap(item.refs, poisonedNodes);
        if (dependsOnFailed) {
          addAll(poisonedNodes, item.nodes);
          discarded++;
        } else {
          kept.push(item);
        }
      } else {
        discarded++;
      }
    }
    ctx.queue = kept;
    stats.discardedOnError += discarded;
    return abortedIds;
  }

  function startAsyncUpload(ctx, op) {
    if (ctx.closed || op.applied) return;
    if (!canAcquireBudget(op.byteLength)) {
      scheduleWaiting(ctx.cid);
      return;
    }
    const token = window.__xenDesktopToken || '';
    ctx.inFlight = op;
    op.budgetHeld = true;
    activeAsyncUploads++;
    activeAsyncBytes += op.byteLength;
    markResource(ctx, op.id, op.version, 'uploading', false);

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    op.controller = controller;
    const attemptId = ++op.attemptSeq;

    const url = uploadBufferUrl(ctx.cid, op.id, op.sr, op.len, op.numChans);
    let p;
    try {
      p = fetch(url, {
        method: 'POST',
        headers: { 'X-Xen-Token': token, 'Content-Type': 'application/octet-stream' },
        body: op.packed.buffer,
        signal: controller ? controller.signal : undefined,
      });
    } catch (err) {
      p = Promise.reject(err);
    }

    Promise.resolve(p).then((res) => !!(res && res.status === 200), () => false).then((ok) => {
      // Ignore stale / already-applied / closed-context completions so nothing double-applies.
      if (op.applied || op.attemptSeq !== attemptId) return;
      releaseUploadBudget(op);
      if (ctx.closed || ctx.inFlight !== op) {
        drainWaiting();
        return;
      }
      if (ok) {
        op.applied = true;
        ctx.inFlight = null;
        releasePcmSnapshot(op);
        stats.completedUploads++;
        markResource(ctx, op.id, op.version, 'ready', true);
        drainContext(ctx);
        drainWaiting();
        return;
      }
      if (op.retriesLeft > 0) {
        op.retriesLeft--;
        stats.retries++;
        ctx.inFlight = null;
        // Put back at head of this context's FIFO queue so nothing overtakes the retry.
        ctx.queue.unshift(op);
        drainContext(ctx);
        drainWaiting();
        return;
      }
      stats.failedUploads++;
      let fallbackSent = false;
      if (asyncUploadFallback) {
        const chans = [];
        for (let i = 0; i < op.numChans; i++) {
          chans.push(op.packed.subarray(i * op.len, (i + 1) * op.len));
        }
        try {
          emitNow({ t: 'upload', c: ctx.cid, id: op.id, sr: op.sr, len: op.len, ch: chans.map(b64) });
          fallbackSent = true;
        } catch (_) {}
      }
      op.applied = true;
      ctx.inFlight = null;
      releasePcmSnapshot(op);
      if (fallbackSent) {
        stats.fallbacks++;
        markResource(ctx, op.id, op.version, 'ready', true);
      } else {
        markResource(ctx, op.id, op.version, 'failed', false);
        const abortedIds = discardDependentsUntilClose(ctx, op.id);
        notifyUploadError({ session, cid: ctx.cid, id: op.id, version: op.version, seq: op.seq, abortedIds });
      }
      drainContext(ctx);
      drainWaiting();
    });
  }

  function drainContext(ctx) {
    if (!ctx) return;
    if (!hook()) {
      scheduleWaiting(ctx.cid);
      scheduleHookPoll();
      return;
    }
    if (ctx.queue.length === 0) return;

    const blockedRes = new Set();
    const usedRes = new Set();
    const blockedNodes = new Set();
    const usedNodes = new Set();
    if (ctx.inFlight) blockedRes.add(ctx.inFlight.id);

    const nextQueue = [];
    let sawLegacyBarrier = false;
    let needsWaiting = false;

    for (let i = 0; i < ctx.queue.length; i++) {
      const item = ctx.queue[i];

      if (item.kind === 'close') {
        if (!ctx.inFlight && nextQueue.length === 0) {
          emitNow(item.msg);
          ctx.resources.clear();
          contexts.delete(ctx.cid);
          return;
        }
        nextQueue.push(item);
        sawLegacyBarrier = true;
        continue;
      }

      if (ctx.closed) {
        if (item.kind === 'asyncUpload' || item.kind === 'syncUpload') releasePcmSnapshot(item);
        stats.discardedOnClose++;
        continue;
      }

      if (item.kind === 'asyncUpload') {
        if (!ctx.inFlight && !sawLegacyBarrier && !usedRes.has(item.id) && !blockedRes.has(item.id)) {
          if (canAcquireBudget(item.byteLength)) {
            startAsyncUpload(ctx, item);
            blockedRes.add(item.id);
            continue;
          }
          needsWaiting = true;
        }
        blockedRes.add(item.id);
        nextQueue.push(item);
        continue;
      }

      if (item.kind === 'syncUpload') {
        if (!ctx.inFlight && !sawLegacyBarrier && !usedRes.has(item.id) && !blockedRes.has(item.id)) {
          try {
            syncUploadBuffer(ctx.cid, item.id, item.sr, item.len, item.chans);
          } finally {
            releasePcmSnapshot(item);
          }
          stats.completedUploads++;
          markResource(ctx, item.id, item.version, 'ready', true);
          continue;
        }
        blockedRes.add(item.id);
        nextQueue.push(item);
        continue;
      }

      if (item.kind === 'releaseResource') {
        if (!sawLegacyBarrier && !blockedRes.has(item.id) && !usedRes.has(item.id)) {
          releaseTrackedResource(ctx, item.id);
          continue;
        }
        nextQueue.push(item);
        continue;
      }

      if (item.kind === 'msg') {
        if (item.resourceScoped && !item.barrier) {
          const blocked = sawLegacyBarrier
            || setsOverlap(item.deps, blockedRes)
            || setsOverlap(item.nodes, blockedNodes)
            || setsOverlap(item.refs, blockedNodes)
            || setsOverlap(item.releases, blockedRes)
            || setsOverlap(item.releases, usedRes)
            || setsOverlap(item.releases, usedNodes);
          if (!blocked) {
            if (ctx.inFlight || nextQueue.length > 0) stats.bypassedUploads++;
            emitNow(item.msg);
            continue;
          }
          addAll(blockedNodes, item.nodes);
          addAll(usedNodes, item.refs);
          addAll(usedRes, item.deps);
          nextQueue.push(item);
          continue;
        }
        if (!ctx.inFlight && !sawLegacyBarrier && nextQueue.length === 0) {
          emitNow(item.msg);
          continue;
        }
        sawLegacyBarrier = true;
        nextQueue.push(item);
        continue;
      }

      nextQueue.push(item);
    }

    ctx.queue = nextQueue;
    if (needsWaiting) scheduleWaiting(ctx.cid);
  }

  function drainWaiting() {
    if (!hook()) return;
    let guard = waitingContexts.length;
    while (waitingContexts.length > 0 && guard-- > 0) {
      const cid = waitingContexts.shift();
      const ctx = contexts.get(cid);
      if (ctx) drainContext(ctx);
    }
  }

  window.__xenNativeAudioTransport = {
    session,
    stamps: true, // batches carry the page's clock (lateness compensation)
    open(cid, o) {
      const sr = o.sampleRate || info.sampleRate || 48000;
      const ctx = { cid, seq: 0, closed: false, queue: [], inFlight: null, resources: new Map() };
      contexts.set(cid, ctx);
      ctx.queue.push({ kind: 'msg', seq: ++ctx.seq, msg: { t: 'open', c: cid, sr } });
      drainContext(ctx);
      return { sampleRate: sr, baseLatency: 128 / sr, outputLatency: info.outputLatency || 0, channels: 2, worklets: !!info.worklets };
    },
    // non-ASCII only occurs inside JSON strings; \uXXXX keeps it intact through the web view's ASCII message path
    post(cid, text, meta) {
      const ctx = getContext(cid, true);
      if (ctx.closed) return;
      const j = /[^\x00-\x7f]/.test(text)
        ? text.replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
        : text;
      const entry = { kind: 'msg', seq: ++ctx.seq, msg: { t: 'post', c: cid, j } };
      if (meta && meta.resourceScoped) {
        entry.resourceScoped = true;
        entry.barrier = !!meta.barrier;
        entry.deps = meta.deps || null;
        entry.nodes = meta.nodes || null;
        entry.refs = meta.refs || null;
        entry.releases = meta.releases || null;
      }
      ctx.queue.push(entry);
      drainContext(ctx);
    },
    upload(cid, id, sr, len, chans) {
      const ctx = getContext(cid, true);
      if (ctx.closed) return;
      const prev = ctx.resources.get(id);
      const version = (prev ? prev.version : 0) + 1;
      const totalFloats = len * chans.length;
      const byteLength = totalFloats * 4;
      const token = window.__xenDesktopToken || '';
      const useAsync = asyncLargePcm && byteLength <= maxBufferedPcmBytes && totalFloats >= asyncPcmMinFloats
        && !!token && typeof fetch === 'function';
      if (!useAsync && !ctx.inFlight && ctx.queue.length === 0 && hook()) {
        syncUploadBuffer(cid, id, sr, len, chans);
        stats.completedUploads++;
        ctx.resources.set(id, { version, ready: true, state: 'ready' });
        return;
      }

      // Check admission before copying PCM or publishing the new resource version.
      if (asyncLargePcm && (bufferedPcmUploads >= maxBufferedPcmUploads || bufferedPcmBytes + byteLength > maxBufferedPcmBytes)) {
        stats.rejectedPcmUploads++;
        throw new RangeError('Native PCM upload queue is full');
      }
      const op = { id, version, sr, len, snapshotBytes: asyncLargePcm ? byteLength : null };
      if (useAsync) {
        // Capture an immutable planar Float32 snapshot synchronously before returning to caller.
        const packed = new Float32Array(totalFloats);
        for (let i = 0; i < chans.length; i++) packed.set(chans[i], i * len);
        Object.assign(op, {
          kind: 'asyncUpload',
          numChans: chans.length,
          packed,
          byteLength,
          retriesLeft: asyncUploadRetries,
          attemptSeq: 0,
          applied: false,
          budgetHeld: false,
          controller: null,
        });
      } else {
        op.kind = 'syncUpload';
        op.chans = chans.map((c) => new Float32Array(c));
      }
      if (op.snapshotBytes != null) {
        bufferedPcmUploads++;
        bufferedPcmBytes += op.snapshotBytes;
      }
      op.seq = ++ctx.seq;
      ctx.resources.set(id, { version, ready: false, state: 'queued' });
      ctx.queue.push(op);
      drainContext(ctx);
    },
    uploadBlob(cid, bid, u8) {
      const ctx = contexts.get(cid);
      // Never overtake queued/in-flight per-context commands; caller falls back cleanly to ordered inline JSON.
      if (ctx && (ctx.closed || ctx.inFlight || ctx.queue.length > 0)) return false;
      const token = window.__xenDesktopToken || '';
      if (!token || typeof XMLHttpRequest !== 'function' || !hook()) return false;
      try {
        const body = (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength)
          ? u8.buffer : u8.slice().buffer;
        const xhr = new XMLHttpRequest();
        const url = '/__xen_blob?s=' + encodeURIComponent(session)
          + '&c=' + encodeURIComponent(String(cid))
          + '&bid=' + encodeURIComponent(String(bid));
        xhr.open('POST', url, false);
        xhr.setRequestHeader('X-Xen-Token', token);
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.send(body);
        if (xhr.status === 200) { stats.binaryBlobs++; return true; }
        return false;
      } catch (_) {
        return false;
      }
    },
    uploadBlobAsync(cid, bid, u8) {
      const ctx = contexts.get(cid);
      if (ctx && ctx.closed) return Promise.resolve(false);
      const token = window.__xenDesktopToken || '';
      if (!token || typeof fetch !== 'function') return Promise.resolve(false);
      try {
        const body = (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength)
          ? u8.buffer : u8.slice().buffer;
        const url = '/__xen_blob?s=' + encodeURIComponent(session)
          + '&c=' + encodeURIComponent(String(cid))
          + '&bid=' + encodeURIComponent(String(bid));
        return fetch(url, {
          method: 'POST',
          headers: { 'X-Xen-Token': token, 'Content-Type': 'application/octet-stream' },
          body,
        }).then((r) => !!(r && r.status === 200)).catch(() => false);
      } catch (_) {
        return Promise.resolve(false);
      }
    },
    resume(cid) {
      const ctx = getContext(cid, true);
      if (ctx.closed) return;
      ctx.queue.push({ kind: 'msg', seq: ++ctx.seq, msg: { t: 'run', c: cid, on: true } });
      drainContext(ctx);
    },
    suspend(cid) {
      const ctx = getContext(cid, true);
      if (ctx.closed) return;
      ctx.queue.push({ kind: 'msg', seq: ++ctx.seq, msg: { t: 'run', c: cid, on: false } });
      drainContext(ctx);
    },
    close(cid) {
      const ctx = getContext(cid, true);
      if (ctx.closed) return;
      ctx.closed = true;
      if (ctx.inFlight) {
        const inflight = ctx.inFlight;
        ctx.inFlight = null;
        releaseUploadBudget(inflight);
        try { if (inflight.controller) inflight.controller.abort(); } catch (_) {}
        releasePcmSnapshot(inflight);
        markResource(ctx, inflight.id, inflight.version, 'aborted', false);
      }
      if (ctx.queue.length > 0) {
        for (const item of ctx.queue) {
          if (item.kind === 'asyncUpload' || item.kind === 'syncUpload') {
            releasePcmSnapshot(item);
            markResource(ctx, item.id, item.version, 'aborted', false);
          }
        }
        stats.discardedOnClose += ctx.queue.length;
        ctx.queue.length = 0;
      }
      ctx.queue.push({ kind: 'close', seq: ++ctx.seq, msg: { t: 'close', c: cid } });
      drainContext(ctx);
      drainWaiting();
    },
    isResourcePending(cid, id) {
      const ctx = contexts.get(cid);
      if (!ctx || ctx.closed) return false;
      if (ctx.inFlight && ctx.inFlight.id === id) return true;
      const r = ctx.resources.get(id);
      return !!(r && !r.ready && (r.state === 'queued' || r.state === 'uploading'));
    },
    releaseResource(cid, id) {
      const ctx = contexts.get(cid);
      if (!ctx || ctx.closed) return;
      if (!ctx.inFlight && ctx.queue.length === 0) {
        releaseTrackedResource(ctx, id);
        return;
      }
      ctx.queue.push({ kind: 'releaseResource', seq: ++ctx.seq, id });
      drainContext(ctx);
    },
    onUploadError(fn) {
      if (typeof fn !== 'function') return () => {};
      uploadErrorListeners.add(fn);
      return () => { uploadErrorListeners.delete(fn); };
    },
    stats() {
      let queued = 0;
      let trackedResources = 0;
      for (const ctx of contexts.values()) {
        queued += ctx.queue.length;
        trackedResources += ctx.resources.size;
      }
      return {
        session,
        asyncLargePcm,
        maxInFlightUploads,
        maxInFlightBytes,
        inFlightUploads: activeAsyncUploads,
        inFlightBytes: activeAsyncBytes,
        maxBufferedPcmUploads,
        maxBufferedPcmBytes,
        bufferedPcmUploads,
        bufferedPcmBytes,
        queued,
        trackedResources,
        ...stats,
      };
    },
    getContextState(cid) {
      const ctx = contexts.get(cid);
      if (!ctx) return null;
      const resources = {};
      for (const [id, r] of ctx.resources.entries()) resources[id] = { ...r };
      return { cid: ctx.cid, seq: ctx.seq, closed: ctx.closed, queued: ctx.queue.length, hasInFlight: !!ctx.inFlight, resources };
    },
  };
})();
