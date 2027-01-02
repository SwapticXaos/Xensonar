

/* XenSonar Wave Editor W01 — standalone PCM document and edit kernel.
 * Samples and history payloads are read-only by contract. Edits never mutate inputs.
 * Time is integer sample frames; ranges are half-open [start,end). */
(function (/** @type {any} */ root) {
  'use strict';
  const OPERATION_TYPES=Object.freeze(['cut','delete','rippleDelete','trim','crop','silence','clear','reverse','invert','normalize','gain','amplify','fadeIn','fadeOut','dcRemove','insertSilence','insert','pasteInsert','overwrite','pasteOverwrite','replace','pasteReplace','mix','mixPaste','moveMix','moveInsert','toMono','mono','toStereo','stereo','swapChannels','split','trimSilence','stripSilence']);
  const VERSION = 1, DEFAULT_HISTORY_BYTES = 64 * 1024 * 1024, MAX_AUTO_HISTORY_BYTES = 512 * 1024 * 1024, DESKTOP_MAX_AUTO_HISTORY_BYTES = 1536 * 1024 * 1024;
  const MAX_FRAMES = 0x1fffffff;
  const finite = (/** @type {number | undefined} */ v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  /** @param {number} v @param {number} lo @param {number} hi */ const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const frame = (/** @type {number | undefined} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => clamp(Math.round(finite(v)), lo, hi);
  const uid = () => 'wave-' + Date.now().toString(36) + '-' + (root.crypto?.randomUUID?.() || Math.random().toString(36).slice(2));
  const fail = (/** @type {string} */ message, code = 'WAVE_INVALID') => { const e = new Error(message); e.code = code; throw e; };
  function pcm(a) {
    if (!a || typeof a.length !== 'number') fail('PCM channel data is missing.');
    const out = new Float32Array(a.length);
    for (let i = 0; i < out.length; i++) {
      const x = Number(a[i]);
      if (!Number.isFinite(x)) fail('PCM contains a non-finite sample.');
      out[i] = x;
      if (!Number.isFinite(out[i])) fail('PCM sample exceeds Float32 range.');
    }
    return out;
  }
  function validateChannels(channels, clone = true) {
    if (!Array.isArray(channels) || channels.length < 1 || channels.length > 2) fail('W01 accepts mono or stereo planar PCM.');
    const n = channels[0]?.length;
    if (!Number.isSafeInteger(n) || n < 0 || n > MAX_FRAMES) fail('Audio length exceeds the W01 memory limit.');
    return channels.map(c => {
      if (!c || c.length !== n) fail('Stereo channels must have equal frame counts.');
      if (clone) return pcm(c);
      if (!(c instanceof Float32Array)) fail('Render channels must be Float32Array.');
      for (let i = 0; i < n; i++) if (!Number.isFinite(c[i])) fail('Render contains a non-finite sample.');
      return c;
    });
  }
  function rate(v) {
    const r = Math.round(finite(v, 48000));
    if (r < 1000 || r > 768000) fail('Unsupported sample rate.');
    return r;
  }
  function range(/** @type {Pick<Xen.WaveDocument, 'frames'> & Partial<Xen.WaveDocument>} */ doc, value = doc.selection) {
    if (Array.isArray(value)) value = {start:value[0], end:value[1]};
    const a = frame(value?.start, 0, doc.frames), b = frame(value?.end ?? doc.frames, 0, doc.frames);
    return {start:Math.min(a,b), end:Math.max(a,b)};
  }
  function view(/** @type {Pick<Xen.WaveDocument, 'frames'>} */ doc, value) {
    const r = range(doc, value || {start:0,end:doc.frames});
    if (r.start === r.end && doc.frames) {
      r.end = Math.min(doc.frames, r.start + 1);
      r.start = Math.min(r.start, r.end - 1);
    }
    return r;
  }
  const equalRange = (a,b) => a.start === b.start && a.end === b.end;
  let audioStateSeq = 0;
  const nextAudioStateId = (/** @type {string} */ docId) => `${docId}:s${++audioStateSeq}`;
  function create(source, options = {}) {
    if (!source) fail('An imported audio source is required.');
    const wrapper = source.sourceAsset ? source : null;
    source = wrapper?.sourceAsset || source;
    let channels = source.channels;
    if (!channels) {
      const count = source.channelCount;
      if (count > 2) fail('Multichannel audio requires explicit mono/stereo conversion before W01 editing.');
      channels = count === 1 ? [source.monoSamples || source.leftSamples] :
        source.leftSamples?.length && source.rightSamples?.length ? [source.leftSamples,source.rightSamples] : [source.monoSamples || source.leftSamples];
    }
    channels = validateChannels(channels);
    const sr = rate(source.sampleRate), meta = source.__waveEditorW01;
    const docBytes = channels.reduce((s, c) => s + c.byteLength, 0);
    /* STAB-01: the automatic undo budget also follows the device's memory (navigator.deviceMemory, GB, reported up to 8):
       64 MiB per GB, never above 512 MiB and never below the 64 MiB default. A 2 GB device no longer reserves 512 MiB for undo. */
    const isDesk = !!root.__XenDesktop?.isDesktop;
    const maxAutoBytes = isDesk ? DESKTOP_MAX_AUTO_HISTORY_BYTES : MAX_AUTO_HISTORY_BYTES;
    const defaultMaxSteps = isDesk ? 128 : 64;
    const deviceGb = Number(root.navigator?.deviceMemory), autoCap = isDesk ? maxAutoBytes : (Number.isFinite(deviceGb) && deviceGb > 0 ? Math.max(DEFAULT_HISTORY_BYTES, Math.min(maxAutoBytes, deviceGb * 64 * 1024 * 1024)) : maxAutoBytes);
    const defaultMaxHistoryBytes = Math.max(DEFAULT_HISTORY_BYTES, Math.min(autoCap, docBytes * (isDesk ? 8 : 4)));
    /** @type {Xen.WaveDocument} */
    const doc = {
      id:uid(), revision:0, sampleRate:sr, channels, frames:channels[0].length,
      original:{channels:channels.slice(),sampleRate:sr},
      selection:{start:0,end:channels[0].length}, viewport:{start:0,end:channels[0].length}, markers:[],
      history:{past:[],future:[],bytes:0,maxBytes:Math.max(0,finite(options.maxHistoryBytes,defaultMaxHistoryBytes)),maxSteps:Math.max(1,Math.round(finite(options.maxHistorySteps,defaultMaxSteps))),dropped:0},
      label:wrapper?.label || source.label || source.fileName || 'Audio', lastOperation:null
    };
    if (meta?.version === VERSION) {
      try {
        const original = validateChannels(meta.original?.channels);
        doc.id = String(meta.id || doc.id); doc.revision = Math.max(0,Math.round(finite(meta.revision)));
        doc.original = {channels:original,sampleRate:rate(meta.original.sampleRate)};
        doc.selection = range(doc,meta.selection); doc.viewport = view(doc,meta.viewport);
        doc.markers = (meta.markers || []).filter(Number.isFinite).map(x => frame(x,0,doc.frames));
        if (meta.history) doc.history = hydrateHistory(meta.history,doc.history);
      } catch (error) { doc.restoreWarning = 'Edited audio restored; editor history metadata could not be restored: ' + error.message; }
    }
    doc.audioStateId = (typeof meta?.audioStateId === 'string' && meta.audioStateId) ? meta.audioStateId : nextAudioStateId(doc.id);
    const legacySelection = options.selection?.fineLoopRange;
    const legacyViewport = options.selection?.detailViewport || options.viewport?.detailViewport;
    if (legacySelection) doc.selection = range(doc,{start:legacySelection.startSec*sr,end:(legacySelection.startSec+legacySelection.durationSec)*sr});
    else if (options.selection) doc.selection = range(doc,options.selection);
    if (legacyViewport) doc.viewport = view(doc,{start:legacyViewport.startSec*sr,end:(legacyViewport.startSec+legacyViewport.durationSec)*sr});
    else if (options.viewport) doc.viewport = view(doc,options.viewport);
    return doc;
  }
  function setSelection(/** @type {Xen.WaveDocument} */ doc, start, end) {
    const selection = range(doc,typeof start === 'object' ? start : {start,end});
    return equalRange(doc.selection,selection) ? doc : {...doc,selection};
  }
  function setViewport(/** @type {Xen.WaveDocument} */ doc, start, end) {
    const viewport = view(doc,typeof start === 'object' ? start : {start,end});
    return equalRange(doc.viewport,viewport) ? doc : {...doc,viewport};
  }
  function selectedChannels(/** @type {Xen.WaveDocument} */ doc, /** @type {string} */ value) {
    if (value == null || value === 'all' || value === 'both' || value === 'linked') return doc.channels.map((_,i) => i);
    const v = value === 'L' || value === 'left' ? [0] : value === 'R' || value === 'right' ? [1] : Array.isArray(value) ? value : [value];
    const indices = [...new Set(v.map(Number))];
    if (!indices.length || indices.some(i => !Number.isInteger(i) || i < 0 || i >= doc.channels.length)) fail('Selected audio channel does not exist.');
    return indices;
  }
  function copy(/** @type {Xen.WaveDocument} */ doc, r = doc.selection, channels = 'all') {
    const area = range(doc,r),chosen=selectedChannels(doc,channels);

    if(area.start===area.end)fail('Select a time range to copy.');
    return {version:VERSION,channels:chosen.map(i => doc.channels[i].slice(area.start,area.end)),sampleRate:doc.sampleRate,frames:area.end-area.start,sourceDocumentId:doc.id};
  }
  function spliceChannel(/** @type {Float32Array} */ channel, start, remove, /** @type {Float32Array} */ inserted) {
    const size = channel.length - remove + inserted.length;
    if (size > MAX_FRAMES) fail('Edit would exceed the W01 frame limit.');
    const out = new Float32Array(size);
    out.set(channel.subarray(0,start)); out.set(inserted,start); out.set(channel.subarray(start+remove),start+inserted.length);
    return out;
  }
  const payloadBytes = (/** @type {import('../ts/wave/wave').WaveHistoryEntry} */ entry) => entry.patches.reduce((s,p) => s+
    (p.segments ? p.segments.reduce((n,part)=>n+(part.before?.byteLength||0)+(part.after?.byteLength||0),0)
                : (p.before?.byteLength||0)+(p.after?.byteLength||0)),0);
  function limitedHistory(/** @type {import('../ts/wave/wave').WaveHistory} */ history, entry) {
    let past = history.past.slice(), dropped = history.dropped;
    const cost = payloadBytes(entry);
    if (cost > history.maxBytes) fail('This edit exceeds the Undo memory limit. Please edit a smaller range or raise the History budget. The current audio is kept.','WAVE_HISTORY_LIMIT');
    past.push(entry);
    let bytes = past.reduce((s,e)=>s+payloadBytes(e),0);
    while (past.length > history.maxSteps || bytes > history.maxBytes) { bytes -= payloadBytes(/** @type {import('../ts/wave/wave').WaveHistoryEntry} */ (past.shift())); dropped++; }
    return {...history,past,future:[],bytes,dropped,lastWarning:null};
  }
  /* STAB-01: a history step keeps ONE side of its audio. An undo step (past) keeps `before`: its `after` is exactly the current document then.
     A redo step (future) keeps `after`. The missing side is copied from the document right before the step is applied (fillSide).
     Half the undo memory, half the copies per edit, and a whole-file edit of a long file fits the budget again (it needed 2x before).
     Steps from older saves (both sides, no `stored`) keep working. */
  /** @template {import('../ts/wave/wave').WaveHistoryEntry} Entry @param {Entry} entry @param {string} keep @returns {Entry} */
  function oneSide(entry, keep) {
    if (entry.gain) return entry;
    const drop = keep === 'before' ? 'after' : 'before';
    return {...entry, stored:keep, patches:entry.patches.map(p => p.segments ? {...p,segments:p.segments.map(part => ({...part,[drop]:null}))} : {...p,[drop]:null})};
  }
  function fillSide(/** @type {Xen.WaveDocument} */ doc, /** @type {import('../ts/wave/wave').WaveHistoryEntry} */ entry, /** @type {string} */ side) {
    if (entry.gain || !entry.stored || entry.stored === side) return entry;
    const take = (/** @type {number} */ c, a, n) => { const ch = doc.channels[c]; return ch ? (a === 0 && n === ch.length ? ch : ch.slice(a, a + n)) : null; };
    return {...entry, patches:entry.patches.map(p => {
      if (!p.segments) return {...p,[side]:take(p.channel, entry.start, side === 'after' ? entry.insert : entry.remove)};
      return {...p,segments:p.segments.map(part => {
        const n = (part.before ?? part.after).length;
        const at = entry.permutation ? (side === 'after' ? part.dstStart : part.srcStart) : part.start;
        return {...part,[side]:take(p.channel, at, n)};
      })};
    })};
  }
  /* UNDO-STEPS-01: the number of kept undo steps, set by the user (right-click on Undo / Redo). Keeps the NEWEST steps (and the nearest
     redo steps); the memory budget still applies on top. Fewer steps = less memory and a smaller crash backup of the song. */
  function limitHistory(/** @type {Xen.WaveDocument} */ doc, steps) {
    const maxAllowed = root.__XenDesktop?.isDesktop ? 128 : 64;
    const maxSteps = Math.max(1, Math.min(maxAllowed, Math.round(finite(steps, maxAllowed))));
    const h = doc.history;
    if (h.maxSteps === maxSteps && h.past.length <= maxSteps && h.future.length <= maxSteps) return doc;
    const past = h.past.slice(Math.max(0, h.past.length - maxSteps)), future = h.future.slice(Math.max(0, h.future.length - maxSteps));
    const bytes = past.reduce((n, e) => n + payloadBytes(e), 0);
    return {...doc, history:{...h, past, future, bytes, maxSteps, dropped:h.dropped + (h.past.length - past.length)}};
  }
  function pushHistory(/** @type {Xen.WaveDocument} */ doc, /** @type {Xen.WaveDocument} */ next, entry) {
    const prevStateId = doc.audioStateId || nextAudioStateId(doc.id);
    const nextStateId = nextAudioStateId(doc.id);
    next.audioStateId = nextStateId;
    next.history = limitedHistory(doc.history, oneSide({ ...entry, beforeStateId: prevStateId, afterStateId: nextStateId }, 'before'));
    return next;
  }
  function changedMetadata(/** @type {Xen.WaveDocument} */ doc, /** @type {number} */ nextFrames, /** @type {number} */ start, /** @type {number} */ removed, /** @type {number} */ inserted) {
    const map = (/** @type {number} */ x) => x <= start ? x : x >= start+removed ? x + inserted-removed : start+Math.min(inserted,x-start);
    const temp = {...doc,frames:nextFrames};
    const viewport = view(temp,{start:map(doc.viewport.start),end:map(doc.viewport.end)});
    return {viewport,markers:doc.markers.map(map).filter(x=>x>=0&&x<=nextFrames)};
  }
  function commit(/** @type {Xen.WaveDocument} */ doc, /** @type {Float32Array[]} */ nextChannels, /** @type {number} */ start, /** @type {number} */ remove, /** @type {number} */ insert, /** @type {string} */ label, options = {}) {
    const frames = nextChannels[0].length;
    for(const c of nextChannels)if(c.length!==frames)fail('Committed channels have different frame counts.');
    const before = {frames:doc.frames,selection:{...doc.selection},viewport:{...doc.viewport},markers:doc.markers.slice(),channelCount:doc.channels.length};
    // A render may use narrow PCM history patches while retaining the prior
    // full-document viewport/marker mapping contract (notably appended tails).
    const mapped = options.metadataMapping === 'fullRender'
      ? changedMetadata(doc,frames,0,doc.frames,frames)
      : changedMetadata(doc,frames,start,remove,insert);
    const next = {...doc,channels:nextChannels,frames,revision:doc.revision+1,selection:range({frames},options.selection || {start,end:start+insert}),viewport:mapped.viewport,markers:mapped.markers,lastOperation:label};
    if (options.markers) next.markers = options.markers;
    const after = {frames,selection:{...next.selection},viewport:{...next.viewport},markers:next.markers.slice(),channelCount:nextChannels.length};
    const patches = [];
    for (let c = 0; c < Math.max(doc.channels.length,nextChannels.length); c++) {
      if (doc.channels[c] === nextChannels[c] && remove === insert) continue;
      // STAB-02: the step keeps only `before` (oneSide). A whole-channel `before` is the old channel itself: samples are
      // read-only by contract, so it is shared, not copied (a whole-file edit no longer copies the file twice).
      const prior=doc.channels[c];
      patches.push({channel:c,before:prior?(start===0&&remove===prior.length?prior:prior.slice(start,start+remove)):null,after:null});
    }
    const entry = {label,start,remove,insert,before,after,patches};
    return pushHistory(doc,next,entry);
  }
  function splice(/** @type {Xen.WaveDocument} */ doc, /** @type {number} */ start, /** @type {number} */ remove, /** @type {Float32Array[]} */ inserts, /** @type {string} */ label, options) {
    const length = inserts[0].length;
    const channels = doc.channels.map((c,i) => spliceChannel(c,start,remove,inserts[i]));
    return commit(doc,channels,start,remove,length,label,options);
  }
  // Windowed-sinc conversion, with anti-alias cutoff on downsampling.
  // Uses a cached polyphase Hann-windowed sinc table (512 phases + linear phase interpolation)
  // for >110 dB accuracy and ~15-20x speedup over per-sample trig loops.
  const SINC_PHASES = 512;
  const sincTableCache = new Map();
  function getSincTable(/** @type {number} */ cutoff) {
    const key = cutoff.toFixed(6);
    let entry = sincTableCache.get(key);
    if (entry) return entry;
    const radius = 16 / cutoff, half = Math.ceil(radius), taps = half * 2 + 1;
    const table = new Float32Array((SINC_PHASES + 1) * taps);
    for (let ph = 0; ph <= SINC_PHASES; ph++) {
      const frac = ph / SINC_PHASES, row = ph * taps;
      let wSum = 0;
      for (let t = 0; t < taps; t++) {
        const d = frac - (t - half);
        const ad = Math.abs(d);
        if (ad >= radius) { table[row + t] = 0; continue; }
        const x = d * cutoff;
        const sinc = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
        const k = sinc * (0.5 + 0.5 * Math.cos(Math.PI * x / 16));
        table[row + t] = k;
        wSum += k;
      }
      if (wSum > 0) {
        const inv = 1 / wSum;
        for (let t = 0; t < taps; t++) table[row + t] *= inv;
      }
    }
    entry = { half, taps, table };
    if (sincTableCache.size >= 8) sincTableCache.delete(sincTableCache.keys().next().value);
    sincTableCache.set(key, entry);
    return entry;
  }
  function resampleChannel(input, /** @type {number} */ fromRate, /** @type {number} */ toRate) {
    if (fromRate === toRate) return input.slice();
    const length = Math.round(input.length * toRate / fromRate);
    if (length > MAX_FRAMES) fail('Resampled clipboard is too large.');
    const output = new Float32Array(length), ratio = fromRate / toRate, cutoff = Math.min(1, toRate / fromRate), radius = 16 / cutoff;
    const inLen = input.length;
    if (inLen === 0 || length === 0) return output;
    if (radius <= 128) {
      const { half, taps, table } = getSincTable(cutoff);
      const interiorLo = half, interiorHi = inLen - half - 1;
      for (let i = 0; i < length; i++) {
        const p = i * ratio;
        const base = Math.floor(p);
        const pf = (p - base) * SINC_PHASES;
        const ph0 = pf | 0;
        const alpha = pf - ph0;
        const r0 = ph0 * taps, r1 = r0 + taps;
        const startJ = base - half;
        if (base >= interiorLo && base < interiorHi) {
          let sum = 0;
          for (let t = 0; t < taps; t++) {
            const w0 = table[r0 + t];
            sum += input[startJ + t] * (w0 + alpha * (table[r1 + t] - w0));
          }
          output[i] = sum;
        } else {
          let sum = 0, weight = 0;
          for (let t = 0; t < taps; t++) {
            const j = startJ + t;
            if (j < 0 || j >= inLen) continue;
            const w0 = table[r0 + t];
            const k = w0 + alpha * (table[r1 + t] - w0);
            sum += input[j] * k;
            weight += k;
          }
          output[i] = weight ? sum / weight : 0;
        }
      }
      return output;
    }
    for (let i = 0; i < length; i++) {
      const p = i * ratio; let sum = 0, weight = 0;
      for (let j = Math.ceil(p - radius); j <= Math.floor(p + radius); j++) {
        if (j < 0 || j >= inLen) continue;
        const x = (p - j) * cutoff, w = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
        const k = w * (0.5 + 0.5 * Math.cos(Math.PI * x / 16));
        sum += input[j] * k; weight += k;
      }
      output[i] = weight ? sum / weight : 0;
    }
    return output;
  }
  function mapClipboard(/** @type {Xen.WaveDocument} */ doc, clip) {
    if (!clip) fail('The audio clipboard is empty.');
    const sr=rate(clip.sampleRate), input=validateChannels(clip.channels), converted=input.map(c=>resampleChannel(c,sr,doc.sampleRate));
    if (doc.channels.length===converted.length) return converted;
    if (doc.channels.length===2) return [converted[0],converted[0].slice()];
    const mono=new Float32Array(converted[0].length);
    for(let i=0;i<mono.length;i++) mono[i]=.5*(converted[0][i]+converted[1][i]);
    return [mono];
  }
  const EDIT_ALIASES=Object.freeze({pasteInsert:'insert',pasteOverwrite:'overwrite',pasteReplace:'replace',mixPaste:'mix',swapChannels:'swap'});
  function edit(/** @type {Xen.WaveDocument} */ doc, operation) {
    if (!operation || typeof operation.type !== 'string') fail('Edit operation is missing a type.');
    const op=operation,type=EDIT_ALIASES[op.type]||op.type, r=range(doc,op.range), n=r.end-r.start;
    const chosen=selectedChannels(doc,op.channels), all=doc.channels.map((_,i)=>i);
    const silent = (/** @type {number} */ count) => doc.channels.map(()=>new Float32Array(count));
    // GM01: ONE atomic cut-and-mix, with a pre-edit source snapshot. Keep
    // the document clock, untouched channels, existing levels and redo/undo.
    if(type==='moveMix'){
      if(!n)return doc;
      const destination=Number(op.position);
      if(!Number.isInteger(destination)||destination<0||destination+n>doc.frames)
        fail('Golden Move target is outside the audio timeline; audio was not changed.');
      // GM02: optional targetChannels = where the cut audio is mixed (vertical drag). One source
      // channel fans out to every target; equal counts pair in order; otherwise each stays in its own.
      const targets=op.targetChannels==null?chosen:selectedChannels(doc,op.targetChannels);
      const pairs=chosen.length===targets.length?chosen.map((c,i)=>[c,targets[i]]):chosen.length===1?targets.map(t=>[chosen[0],t]):chosen.map(c=>[c,c]);
      const touched=[...new Set([...chosen,...pairs.map(x=>x[1])])];
      if(destination===r.start&&pairs.every(([a,b])=>a===b))return doc;
      const channels=doc.channels.slice();
      const outputs=new Map(touched.map(c=>[c,doc.channels[c].slice()]));
      const snapshots=new Map(chosen.map(c=>[c,doc.channels[c].slice(r.start,r.end)]));
      for(const c of chosen)/** @type {Float32Array} */ (outputs.get(c)).fill(0,r.start,r.end);
      for(const [c,t] of pairs){
        const output=/** @type {Float32Array} */ (outputs.get(t)),snapshot=/** @type {Float32Array} */ (snapshots.get(c));
        for(let i=0;i<n;i++){
          const sum=output[destination+i]+snapshot[i];
          if(!Number.isFinite(sum)||Math.abs(sum)>3.4028234663852886e38)
            fail('Golden Move would overflow Float32; audio was not changed.');
          output[destination+i]=sum;
        }
      }
      for(const [c,output] of outputs)channels[c]=output;
      const begin=Math.min(r.start,destination),end=Math.max(r.end,destination+n);
      // A move can cover a large temporal gap. Storing that gap in the undo
      // payload would reject even a one-second move on a long timeline.
      // Merge overlapping spans; keep separated spans sparse and exact.
      const spans=destination<=r.end&&destination+n>=r.start
        ? [[begin,end]]
        : [[r.start,r.end],[destination,destination+n]].sort((a,b)=>a[0]-b[0]);
      const patches=touched.map(c=>({channel:c,segments:spans.map(([a,b])=>({
        start:a,before:doc.channels[c].slice(a,b),after:channels[c].slice(a,b)
      }))}));
      const before={frames:doc.frames,selection:{...doc.selection},viewport:{...doc.viewport},
        markers:doc.markers.slice(),channelCount:doc.channels.length};
      const next={...doc,channels,revision:doc.revision+1,
        selection:{start:destination,end:destination+n},lastOperation:'moveMix'};
      const after={frames:next.frames,selection:{...next.selection},viewport:{...next.viewport},
        markers:next.markers.slice(),channelCount:next.channels.length};
      return pushHistory(doc,next,{sparse:true,label:'moveMix',before,after,patches});
    }
    // GM03: Golden Move Insert — ripple-cut the selected range [r.start, r.end)
    // and insert it at the active mask border position (insertAt) on the original timeline.
    // Preserves total frame count and stores an exact O(1)-memory permutation for Undo/Redo.
    if(type==='moveInsert'){
      if(!n)return doc;
      const insertAt=Number(op.position);
      if(!Number.isInteger(insertAt)||insertAt<0||insertAt>doc.frames)
        fail('Golden Move Insert target is outside the audio timeline; audio was not changed.');
      if(insertAt>=r.start&&insertAt<=r.end)return doc;
      const F=doc.frames,slices=[];
      let nextSelection;
      if(insertAt<r.start){
        if(insertAt>0)slices.push({srcStart:0,dstStart:0,length:insertAt});
        slices.push({srcStart:r.start,dstStart:insertAt,length:n});
        slices.push({srcStart:insertAt,dstStart:insertAt+n,length:r.start-insertAt});
        if(r.end<F)slices.push({srcStart:r.end,dstStart:r.end,length:F-r.end});
        nextSelection={start:insertAt,end:insertAt+n};
      }else{
        if(r.start>0)slices.push({srcStart:0,dstStart:0,length:r.start});
        slices.push({srcStart:r.end,dstStart:r.start,length:insertAt-r.end});
        slices.push({srcStart:r.start,dstStart:insertAt-n,length:n});
        if(insertAt<F)slices.push({srcStart:insertAt,dstStart:insertAt,length:F-insertAt});
        nextSelection={start:insertAt-n,end:insertAt};
      }
      const channels=doc.channels.slice();
      for(const c of chosen){
        const src=doc.channels[c],out=new Float32Array(F);
        for(const s of slices)out.set(src.subarray(s.srcStart,s.srcStart+s.length),s.dstStart);
        channels[c]=out;
      }
      if(op.smartSplice!==false){
        const srcChosen=chosen.map(c=>doc.channels[c]);
        const outChosen=chosen.map(c=>channels[c]);
        for(let k=1;k<slices.length;k++){
          const prev=slices[k-1],curr=slices[k];
          if(curr.srcStart===prev.srcStart+prev.length)continue;
          if(Math.min(prev.length,curr.length)<64)continue;
          smartSpliceSeam(srcChosen,outChosen,doc.sampleRate,{
            seam:curr.dstStart,
            prevSrcEnd:prev.srcStart+prev.length,
            prevLen:prev.length,
            currSrcStart:curr.srcStart,
            currLen:curr.length,
            targetMs:op.crossfadeMs??null
          });
        }
      }
      const mapFrame=(/** @type {number} */ pos)=>{
        if(pos>=F)return F;
        for(const s of slices)if(pos>=s.srcStart&&pos<s.srcStart+s.length)return s.dstStart+(pos-s.srcStart);
        return clamp(pos,0,F);
      };
      const markers=chosen.length===all.length
        ?[...new Set(doc.markers.map(mapFrame))].sort((a,b)=>a-b)
        :doc.markers.slice();
      const patches=chosen.map(c=>{
        const oldCh=doc.channels[c],newCh=channels[c];
        const oldB=new Uint32Array(oldCh.buffer,oldCh.byteOffset,oldCh.length);
        const newB=new Uint32Array(newCh.buffer,newCh.byteOffset,newCh.length);
        const segments=[];
        for(const s of slices){
          let i=0;
          while(i<s.length){
            while(i<s.length&&oldB[s.srcStart+i]===newB[s.dstStart+i])i++;
            if(i>=s.length)break;
            const runStart=i;
            while(i<s.length&&oldB[s.srcStart+i]!==newB[s.dstStart+i])i++;
            segments.push({
              srcStart:s.srcStart+runStart,
              dstStart:s.dstStart+runStart,
              before:oldCh.slice(s.srcStart+runStart,s.srcStart+i),
              after:newCh.slice(s.dstStart+runStart,s.dstStart+i)
            });
          }
        }
        return {channel:c,segments};
      });
      const before={frames:doc.frames,selection:{...doc.selection},viewport:{...doc.viewport},
        markers:doc.markers.slice(),channelCount:doc.channels.length};
      const next={...doc,channels,revision:doc.revision+1,selection:nextSelection,markers,lastOperation:'moveInsert'};
      const after={frames:next.frames,selection:{...next.selection},viewport:{...next.viewport},
        markers:next.markers.slice(),channelCount:next.channels.length};
      return pushHistory(doc,next,{permutation:true,label:'moveInsert',slices,before,after,patches});
    }
    if (['cut','delete','rippleDelete','ripple-delete'].includes(type)) {
      if(!n)return doc;
      // Cutting just L or R must not desynchronize the stereo clock or move the other channel.
      if(chosen.length!==all.length){
        const channels=doc.channels.slice();
        for(const c of chosen){channels[c]=doc.channels[c].slice();channels[c].fill(0,r.start,r.end)}
        return commit(doc,channels,r.start,n,n,'cutChannel',{selection:{start:r.start,end:r.start}});
      }
      return splice(doc,r.start,n,silent(0),type,{selection:{start:r.start,end:r.start}});
    }
    if(type==='trim'||type==='crop') {
      if(!n)fail('Select a time range to trim.');
      if(r.start===0&&r.end===doc.frames)return doc;
      const channels=doc.channels.map(c=>c.slice(r.start,r.end));
      return commit(doc,channels,0,doc.frames,n,type,{selection:{start:0,end:n},markers:doc.markers.filter(x=>x>=r.start&&x<=r.end).map(x=>x-r.start)});
    }
    if(type==='split') {
      const at=frame(op.position??r.start,0,doc.frames);
      if(doc.markers.includes(at))return doc;
      return commit(doc,doc.channels.slice(),at,0,0,'split',{selection:doc.selection,markers:[...doc.markers,at].sort((a,b)=>a-b)});
    }
    if(type==='insertSilence'||type==='insert-silence') {
      const count=Math.max(0,Math.round(finite(op.frames,finite(op.durationSec??op.seconds)*doc.sampleRate)));
      if(!count)return doc;
      if(!Number.isSafeInteger(count)||count+doc.frames>MAX_FRAMES)fail('Silence insertion exceeds the W01 frame limit.');
      return splice(doc,frame(op.position??r.start,0,doc.frames),0,silent(count),'insertSilence');
    }
    if(['insert','paste','overwrite','replace','mix','mixPaste'].includes(type)) {
      const inserted=mapClipboard(doc,op.clipboard||op.payload), m=inserted[0].length;
      if(!m)return doc;
      const at=frame(op.position??r.start,0,doc.frames);
      if((type==='insert'||type==='paste')&&chosen.length===all.length) return splice(doc,at,0,inserted,'insert');
      // Paste to one stereo lane: overwrite that lane; preserve the other lane's timing and samples.
      const channelPaste=chosen.length!==all.length&&(type==='insert'||type==='paste'||type==='replace');
      if(type==='replace'&&chosen.length===all.length)return splice(doc,r.start,n,inserted,'replace');
      const used=type==='mix'&&op.limitToSelection===true&&n>0?Math.min(m,n):m;
      const end=Math.max(doc.frames,at+used), channels=doc.channels.map(c=>{const x=new Float32Array(end);x.set(c);return x;});
      if(type==='overwrite'||channelPaste) {
        for(const c of chosen)channels[c].set(inserted[c],at);
      } else {
        const fade=clamp(Math.round(finite(op.crossfadeFrames)),0,Math.floor(used/2));
        for(const c of chosen){
          // Gain factors are constant for this output channel. Resolve them once
          // rather than once per sample, including when editing long recordings.
          const oldGain=finite(op.existingGainPerChannel?.[c]??op.existingGain,1);
          const newGain=finite(op.insertGainPerChannel?.[c]??op.insertGain??op.clipboardGain,1)*((op.invert||op.invertClipboard)?-1:1);
          for(let i=0;i<used;i++) {
          const envelope=fade ? Math.min(1,i/fade,(used-1-i)/fade) : 1;
          let v=(doc.channels[c][at+i]||0)*oldGain + inserted[c][i]*newGain*envelope;
          if(op.clip===true)v=clamp(v,-1,1);
          channels[c][at+i]=v;
          if(!Number.isFinite(channels[c][at+i]))fail('Mix produced a sample outside Float32 range.');
          }
        }
      }
      // Extension is coupled: every channel receives zero padding even for a single-channel paste.
      const span=end===doc.frames ? Math.min(used,doc.frames-at) : end-at;
      return commit(doc,channels,at,doc.frames-at < span ? doc.frames-at : span,span,type,{selection:{start:at,end:at+used}});
    }
    if(type==='swap') {
      if(doc.channels.length!==2)fail('Channel swap requires stereo audio.');
      return commit(doc,[doc.channels[1].slice(),doc.channels[0].slice()],0,doc.frames,doc.frames,'swapChannels',{selection:doc.selection});
    }
    /* WAVE-REPAIR-01: silence tools. Level = linked peak over all channels in 5 ms blocks; time-changing, so always all channels.
       trimSilence: cut leading / trailing silence of the range (default whole file), keeping padMs.
       stripSilence: remove every silent gap ≥ minSilenceMs inside the range, keeping padMs on both sides; 3 ms fades at the joins. */
    if(type==='trimSilence'||type==='stripSilence') {
      const whole=!n, a0=whole?0:r.start, b0=whole?doc.frames:r.end, len=b0-a0;
      if(len<2)return doc;
      const thr=Math.pow(10,finite(op.thresholdDb,-50)/20), pad=Math.max(0,Math.round(finite(op.padMs,20)*doc.sampleRate/1000)), blk=Math.max(1,Math.round(doc.sampleRate*0.005));
      const loud=new Uint8Array(Math.ceil(len/blk));
      for(let b=0;b<loud.length;b++){const s0=a0+b*blk,s1=Math.min(b0,s0+blk);let pk=0;for(const ch of doc.channels)for(let i=s0;i<s1;i++){const v=Math.abs(ch[i]);if(v>pk)pk=v}loud[b]=pk>=thr?1:0}
      const keep=[];
      if(type==='trimSilence'){
        let first=loud.indexOf(1),last=loud.lastIndexOf(1);if(first<0)fail('The whole range is below the silence threshold; nothing to keep.');
        const s0=Math.max(a0,a0+first*blk-pad),s1=Math.min(b0,a0+(last+1)*blk+pad);keep.push([s0,s1]);
      } else {
        const minGap=Math.max(1,Math.round(finite(op.minSilenceMs,400)*doc.sampleRate/1000));let cursor=a0;
        for(let b=0;b<loud.length;){if(loud[b]){b++;continue}let e=b;while(e<loud.length&&!loud[e])e++;
          const g0=a0+b*blk,g1=Math.min(b0,a0+e*blk);
          if(g1-g0>=minGap){const cut0=g0===a0?a0:g0+pad,cut1=g1===b0?b0:g1-pad;if(cut1>cut0){if(cut0>cursor)keep.push([cursor,cut0]);cursor=cut1}}
          b=e}
        if(cursor<b0)keep.push([cursor,b0]);
        if(!keep.length)fail('The whole range is below the silence threshold; nothing to keep.');
      }
      const kept=keep.reduce((t,[x,y])=>t+y-x,0);
      if(kept===len)return doc;
      const xf=Math.max(1,Math.round(doc.sampleRate*0.003));
      const inserts=doc.channels.map(ch=>{const out=new Float32Array(kept);let o=0;
        keep.forEach(([x,y],k)=>{out.set(ch.subarray(x,y),o);const L=y-x,f=Math.min(xf,L>>1);
          if(k>0||x>a0)for(let i=0;i<f;i++)out[o+i]*=i/f;
          if(k<keep.length-1||y<b0)for(let i=0;i<f;i++)out[o+L-1-i]*=i/f;
          o+=L});return out});
      return splice(doc,a0,len,inserts,type,{selection:whole?{start:0,end:0}:{start:a0,end:a0+kept}});
    }
    if(type==='toMono'||type==='mono') {
      if(doc.channels.length===1)return doc;
      const c=new Float32Array(doc.frames);
      for(let i=0;i<c.length;i++)c[i]=.5*(doc.channels[0][i]+doc.channels[1][i]);
      return commit(doc,[c],0,doc.frames,doc.frames,'toMono',{selection:doc.selection});
    }
    if(type==='toStereo'||type==='stereo') {
      if(doc.channels.length===2)return doc;
      return commit(doc,[doc.channels[0],doc.channels[0].slice()],0,doc.frames,doc.frames,'toStereo',{selection:doc.selection});
    }
    if(!RANGE_OPS.includes(type)) fail('Unsupported edit operation: '+type);
    return drainSteps(rangeSteps(doc,op,type));
  }
  /* STAB-02: the per-sample range operations as ONE generator. edit() drains it at once; editSteps() hands it to a caller that
     yields to the browser between slices (a whole-file edit of a long file no longer blocks the page for its full length).
     One implementation for both: identical samples. The type is resolved once per operation, not per sample, and the output
     copies only the untouched outside of the range. A range op on finite input can only leave the Float32 range through a gain,
     a DC offset or a clip-free mix, so only those are scanned. */
  const RANGE_OPS=Object.freeze(['silence','clear','reverse','invert','normalize','gain','amplify','fadeIn','fadeOut','dcRemove','removeDC']);
  const STEP_FRAMES=1<<16;
  function drainSteps(gen){for(;;){const s=gen.next();if(s.done)return s.value;}}
  function* rangeSteps(/** @type {Xen.WaveDocument} */ doc, op, type) {
    const r=range(doc,op.range), n=r.end-r.start, chosen=selectedChannels(doc,op.channels);
    if(!n)return doc;
    if((type==='gain'||type==='amplify')&&(op.db!=null?finite(op.db)===0:finite(op.gain,1)===1)&&op.clip!==true)return doc;
    const channels=doc.channels.slice(), a=r.start, z=r.end, clip=op.clip===true, curve=op.curve, S=STEP_FRAMES;
    let sharedPeak=0;
    if(type==='normalize')for(const c of chosen){const ch=doc.channels[c];for(let i=a;i<z;i+=S){const e=Math.min(z,i+S);for(let j=i;j<e;j++)sharedPeak=Math.max(sharedPeak,Math.abs(ch[j]));yield;}}
    for(const c of chosen) {
      const input=doc.channels[c], output=new Float32Array(input.length);
      if(a>0)output.set(input.subarray(0,a));
      if(z<input.length)output.set(input.subarray(z),z);
      let gain=op.db!=null ? Math.pow(10,finite(op.db)/20) : finite(op.gain,1), mean=0,peak=sharedPeak;
      if(!Number.isFinite(gain))fail('Gain is outside the supported range.');
      if(type==='normalize') {
        if(op.independent===true) {peak=0;for(let i=a;i<z;i+=S){const e=Math.min(z,i+S);for(let j=i;j<e;j++)peak=Math.max(peak,Math.abs(input[j]));yield;}}
        const target=op.targetDb!=null?Math.pow(10,finite(op.targetDb,-1)/20):finite(op.targetPeak,Math.pow(10,-1/20));
        gain=peak>0?Math.max(0,target)/peak:1;
      }
      if(type==='dcRemove'||type==='removeDC') {for(let i=a;i<z;i+=S){const e=Math.min(z,i+S);for(let j=i;j<e;j++)mean+=input[j];yield;}mean/=n;}
      const fade=type==='fadeIn'||type==='fadeOut', fadeOut=type==='fadeOut', last=n-1;
      for(let i=a;i<z;i+=S) {
        const e=Math.min(z,i+S);
        if(type==='silence'||type==='clear'){/* already zero */}
        else if(type==='reverse'){for(let j=i;j<e;j++)output[j]=input[z-1-(j-a)];}
        else if(type==='invert'){for(let j=i;j<e;j++)output[j]=-input[j];}
        else if(type==='dcRemove'||type==='removeDC'){for(let j=i;j<e;j++)output[j]=input[j]-mean;}
        else if(fade) {
          if(curve==='equalPower')for(let j=i;j<e;j++){let u=n===1?1:(j-a)/last;if(fadeOut)u=1-u;output[j]=input[j]*Math.sin(u*Math.PI/2);}
          else if(curve==='sCurve')for(let j=i;j<e;j++){let u=n===1?1:(j-a)/last;if(fadeOut)u=1-u;output[j]=input[j]*(u*u*(3-2*u));}
          else if(curve==='exponential')for(let j=i;j<e;j++){let u=n===1?1:(j-a)/last;if(fadeOut)u=1-u;output[j]=input[j]*(u*u*u);}
          else if(curve==='logarithmic')for(let j=i;j<e;j++){let u=n===1?1:(j-a)/last;if(fadeOut)u=1-u;output[j]=input[j]*(1-Math.pow(1-u,3));}
          else for(let j=i;j<e;j++){let u=n===1?1:(j-a)/last;if(fadeOut)u=1-u;output[j]=input[j]*u;}
        } else for(let j=i;j<e;j++)output[j]=input[j]*gain;
        if(clip)for(let j=i;j<e;j++){const x=output[j];output[j]=x<-1?-1:x>1?1:x;}
        else if(type==='normalize'||type==='gain'||type==='amplify'||type==='dcRemove'||type==='removeDC')
          for(let j=i;j<e;j++)if(!Number.isFinite(output[j]))fail('Edit produced a sample outside Float32 range.');
        yield;
      }
      channels[c]=output;
    }
    return commit(doc,channels,a,n,n,type,{selection:r});
  }
  function editSteps(doc, operation) {
    if (!operation || typeof operation.type !== 'string') return null;
    const type=EDIT_ALIASES[operation.type]||operation.type;
    return RANGE_OPS.includes(type) ? rangeSteps(doc,operation,type) : null;
  }
  /* SMART-SPLICE-01: Phase-coherent, transient-aware, correlation-adaptive de-click seam splicer.
   * Eliminates clicks/pops AND loudness dips ("Tonlücken") without shifting beat timing:
   * 1. Transient-aware adaptive window (~6 ms pre-biased on sharp kicks/onsets, ~16 ms on sustained audio).
   * 2. Asymmetric real-handle placement (uses real post-A / pre-B audio near file edges; pitch-period / mirrored fallback if both edges lack handles).
   * 3. Stereo-linked NCC phase-coherent cut-point search (±6 ms, 0 ms timing drift) + anti-phase intersection tightening.
   * 4. Correlation-adaptive constant-loudness C¹ raised-cosine curve (equal-gain at r=+1 ↔ equal-power at r=0). */
  function smartSpliceSeam(/** @type {Float32Array[]} */ srcChannels, /** @type {Float32Array[]} */ outChannels, /** @type {number} */ sampleRate, opts) {
    if (!Array.isArray(srcChannels) || !srcChannels.length || !Array.isArray(outChannels) || outChannels.length !== srcChannels.length) return null;
    const sr = Math.max(1, Number(sampleRate) || 44100);
    const srcLen = srcChannels[0].length, outLen = outChannels[0].length;
    const seam = Math.round(Number(opts?.seam) || 0);
    const prevSrcEnd = Math.round(Number(opts?.prevSrcEnd) || 0);
    const currSrcStart = Math.round(Number(opts?.currSrcStart) || 0);
    const prevLen = Math.max(0, Math.min(seam, Math.round(Number(opts?.prevLen) || 0)));
    const currLen = Math.max(0, Math.min(outLen - seam, Math.round(Number(opts?.currLen) || 0)));
    if (prevLen < 16 || currLen < 16 || srcLen < 16) return null;
    if (opts?.targetMs === 0) return null;

    const chCount = srcChannels.length;
    const invCh = 1 / chCount;
    const monoSrc = (/** @type {number} */ idx) => {
      if (idx < 0 || idx >= srcLen) return 0;
      let s = 0;
      for (let c = 0; c < chCount; c++) s += srcChannels[c][idx];
      return s * invCh;
    };

    const preWin = Math.max(16, Math.round(sr * 0.010));
    const headWin = Math.max(16, Math.round(sr * 0.005));
    const peakWin = Math.max(12, Math.round(sr * 0.004));
    let preSq = 0, preCnt = 0;
    const availPreB = Math.max(0, currSrcStart);
    const availPostA = Math.max(0, srcLen - prevSrcEnd);
    if (availPreB >= Math.round(sr * 0.002)) {
      const nPre = Math.min(preWin, availPreB);
      for (let i = 1; i <= nPre; i++) { const v = monoSrc(currSrcStart - i); preSq += v * v; preCnt++; }
    } else {
      const nPre = Math.min(preWin, prevLen);
      for (let i = 1; i <= nPre; i++) { const v = monoSrc(prevSrcEnd - i); preSq += v * v; preCnt++; }
    }
    let headSq = 0, headCnt = 0, headPeak = 0;
    const nHead = Math.min(headWin, currLen, srcLen - currSrcStart);
    for (let i = 0; i < nHead; i++) {
      const v = monoSrc(currSrcStart + i);
      headSq += v * v; headCnt++;
      if (i < peakWin) { const av = Math.abs(v); if (av > headPeak) headPeak = av; }
    }
    const rmsPre = preCnt > 0 ? Math.sqrt(preSq / preCnt) : 0;
    const rmsHead = headCnt > 0 ? Math.sqrt(headSq / headCnt) : 0;
    const isTransient = headPeak > 0.035 && (rmsHead > Math.max(1e-4, rmsPre) * 1.85 || headPeak > Math.max(1e-4, rmsPre) * 3.1);

    const reqMs = opts?.targetMs != null && Number.isFinite(Number(opts.targetMs)) && Number(opts.targetMs) > 0
      ? Math.max(2, Math.min(40, Number(opts.targetMs))) : null;
    const baseMs = isTransient ? Math.min(reqMs ?? 6, 6.5) : (reqMs ?? 16);
    const maxLeft = Math.min(Math.floor(prevLen / 3), Math.round(sr * 0.032));
    const maxRight = Math.min(Math.floor(currLen / 3), Math.round(sr * 0.032));
    const maxTotalSpan = maxLeft + maxRight;
    if (maxTotalSpan < 8) return null;

    let L = Math.max(8, Math.min(Math.round(sr * baseMs / 1000), maxTotalSpan));
    const minRealL = Math.max(8, Math.min(L, Math.round(sr * 0.005)));

    let useExtrap = false;
    let loReal = Math.max(-maxLeft, -availPreB);
    let hiReal = Math.min(maxRight - L, availPostA - L);
    if (loReal > hiReal) {
      const maxRealLen = Math.min(maxRight, availPostA) + Math.min(maxLeft, availPreB);
      if (maxRealLen >= minRealL) {
        L = Math.min(L, maxRealLen);
        loReal = Math.max(-maxLeft, -availPreB);
        hiReal = Math.min(maxRight - L, availPostA - L);
      } else {
        useExtrap = true;
        L = Math.max(8, Math.min(L, Math.round(sr * 0.008), maxTotalSpan));
        const wsEx = Math.max(-maxLeft, Math.min(maxRight - L, -Math.floor(L / 2)));
        loReal = wsEx;
        hiReal = wsEx;
      }
    }

    let /** @type {Float32Array[] | null} */ extA = null, /** @type {Float32Array[] | null} */ extB = null;
    if (useExtrap) {
      const needPostA = Math.max(0, (hiReal + L) - availPostA);
      const needPreB = Math.max(0, -loReal - availPreB);
      const findPeriod = (/** @type {number} */ edgeIdx, /** @type {number} */ dir) => {
        const avail = dir < 0 ? Math.min(prevLen + availPostA, edgeIdx) : Math.min(currLen + availPreB, srcLen - edgeIdx);
        const minT = Math.max(16, Math.round(sr * 0.002));
        const maxT = Math.min(Math.round(sr * 0.020), Math.floor(avail * 0.45));
        const corrW = Math.min(Math.round(sr * 0.006), Math.floor(avail * 0.35));
        if (maxT <= minT || corrW < 16) return 0;
        let bestT = 0, bestR = 0.55;
        const step = Math.max(1, Math.round(sr * 0.00015));
        for (let T = minT; T <= maxT; T += step) {
          let dot = 0, ea = 0, eb = 0;
          for (let k = 0; k < corrW; k++) {
            const a = dir < 0 ? monoSrc(edgeIdx - 1 - k) : monoSrc(edgeIdx + k);
            const b = dir < 0 ? monoSrc(edgeIdx - 1 - k - T) : monoSrc(edgeIdx + k + T);
            dot += a * b; ea += a * a; eb += b * b;
          }
          const den = Math.sqrt(ea * eb);
          const r = den > 1e-9 ? dot / den : 0;
          if (r > bestR) { bestR = r; bestT = T; }
        }
        return bestT;
      };
      if (needPostA > 0) {
        const T = findPeriod(srcLen, -1);
        extA = srcChannels.map(ch => {
          const buf = new Float32Array(needPostA);
          const anchor = srcLen - 1;
          let peak = 0;
          const pkN = Math.min(srcLen, Math.round(sr * 0.02));
          for (let i = 0; i < pkN; i++) { const av = Math.abs(ch[anchor - i] || 0); if (av > peak) peak = av; }
          const lim = Math.max(peak * 1.15, 1e-4);
          const canPeriod = T > 0 && anchor - T >= 0;
          const err = canPeriod ? (ch[anchor] - ch[anchor - T]) : 0;
          for (let k = 0; k < needPostA; k++) {
            let /** @type {number} */ v;
            if (canPeriod) v = ch[srcLen - T + (k % T)] + err * (1 - (k + 1) / (needPostA + 1));
            else v = ch[Math.max(0, anchor - k)];
            buf[k] = v > lim ? lim : v < -lim ? -lim : v;
          }
          return buf;
        });
      }
      if (needPreB > 0) {
        const T = findPeriod(0, 1);
        extB = srcChannels.map(ch => {
          const buf = new Float32Array(needPreB);
          let peak = 0;
          const pkN = Math.min(srcLen, Math.round(sr * 0.02));
          for (let i = 0; i < pkN; i++) { const av = Math.abs(ch[i] || 0); if (av > peak) peak = av; }
          const lim = Math.max(peak * 1.15, 1e-4);
          const canPeriod = T > 0 && T < srcLen;
          const err = canPeriod ? (ch[0] - ch[T]) : 0;
          for (let d = 1; d <= needPreB; d++) {
            let /** @type {number} */ v;
            if (canPeriod) {
              const off = (T - (d % T)) % T;
              v = ch[off] + err * (1 - d / (needPreB + 1));
            } else {
              v = ch[Math.min(srcLen - 1, d - 1)];
            }
            buf[d - 1] = v > lim ? lim : v < -lim ? -lim : v;
          }
          return buf;
        });
      }
    }

    const sampleA = (/** @type {number} */ c, /** @type {number} */ t) => {
      const idx = prevSrcEnd + t;
      if (idx >= 0 && idx < srcLen) return srcChannels[c][idx];
      if (extA && idx >= srcLen) { const k = idx - srcLen; return k < extA[c].length ? extA[c][k] : 0; }
      return 0;
    };
    const sampleB = (/** @type {number} */ c, /** @type {number} */ t) => {
      const idx = currSrcStart + t;
      if (idx >= 0 && idx < srcLen) return srcChannels[c][idx];
      if (extB && idx < 0) { const d = -idx; return d <= extB[c].length ? extB[c][d - 1] : 0; }
      return 0;
    };
    const monoA = (/** @type {number} */ t) => { let s = 0; for (let c = 0; c < chCount; c++) s += sampleA(c, t); return s * invCh; };
    const monoB = (/** @type {number} */ t) => { let s = 0; for (let c = 0; c < chCount; c++) s += sampleB(c, t); return s * invCh; };

    const idealRaw = isTransient ? (-L + Math.min(Math.floor(L * 0.15), Math.round(sr * 0.001))) : -Math.floor(L / 2);
    const ideal = Math.max(loReal, Math.min(hiReal, idealRaw));
    const searchRadius = useExtrap ? 0 : Math.round(sr * (isTransient ? 0.0015 : 0.006));
    const searchLo = Math.max(loReal, ideal - searchRadius);
    const searchHi = Math.min(hiReal, ideal + searchRadius);
    const searchStep = Math.max(1, Math.round(sr * 0.00025));
    const evalStride = L > 160 ? Math.max(1, Math.floor(L / 96)) : 1;

    let bestStart = ideal, bestScore = -Infinity, bestR = 0;
    const maxDist = Math.max(1, searchHi - searchLo);
    const evalCandidate = (/** @type {number} */ ws) => {
      let dot = 0, ea = 0, eb = 0;
      for (let j = 0; j < L; j += evalStride) {
        const a = monoA(ws + j), b = monoB(ws + j);
        dot += a * b; ea += a * a; eb += b * b;
      }
      const den = Math.sqrt(ea * eb);
      const r = den > 1e-10 ? dot / den : 0;
      const tMid = ws + (L >> 1);
      const diffMid = Math.abs(monoA(tMid) - monoB(tMid));
      const scale = Math.sqrt((ea + eb) / Math.max(1, Math.ceil(L / evalStride))) + 1e-5;
      const matchPenalty = Math.min(1.5, diffMid / scale);
      const distPenalty = Math.abs(ws - ideal) / maxDist;
      const score = r - 0.18 * matchPenalty - 0.06 * distPenalty;
      if (score > bestScore) { bestScore = score; bestStart = ws; bestR = r; }
    };
    evalCandidate(ideal);
    if (searchHi > searchLo) {
      for (let ws = searchLo; ws <= searchHi; ws += searchStep) evalCandidate(ws);
      if ((searchHi - searchLo) % searchStep !== 0) evalCandidate(searchHi);
    }

    if (!useExtrap && bestR < -0.35 && L > Math.round(sr * 0.006)) {
      const tightL = Math.max(16, Math.round(sr * 0.006));
      const tLo = Math.max(-maxLeft, -availPreB, ideal - Math.round(sr * 0.008));
      const tHi = Math.min(maxRight - tightL, availPostA - tightL, ideal + Math.round(sr * 0.008));
      if (tLo <= tHi) {
        let bestCross = Math.max(tLo, Math.min(tHi, bestStart + ((L - tightL) >> 1)));
        let bestErr = Infinity;
        for (let ws = tLo; ws <= tHi; ws += 2) {
          const tm = ws + (tightL >> 1);
          const da = monoA(tm) - monoB(tm);
          const sa = (monoA(tm + 1) - monoA(tm - 1)) - (monoB(tm + 1) - monoB(tm - 1));
          const err = Math.abs(da) + 0.35 * Math.abs(sa);
          if (err < bestErr) { bestErr = err; bestCross = ws; }
        }
        L = tightL;
        bestStart = bestCross;
      }
    }

    let dotAll = 0, eaAll = 0, ebAll = 0;
    for (let c = 0; c < chCount; c++) {
      for (let j = 0; j < L; j++) {
        const a = sampleA(c, bestStart + j), b = sampleB(c, bestStart + j);
        dotAll += a * b; eaAll += a * a; ebAll += b * b;
      }
    }
    const denAll = Math.sqrt(eaAll * ebAll);
    const rExact = denAll > 1e-10 ? Math.max(-1, Math.min(1, dotAll / denAll)) : 0;
    const rEff = Math.max(-0.25, Math.min(1, rExact));

    const winEnd = bestStart + L;
    for (let c = 0; c < chCount; c++) {
      const out = outChannels[c];
      if (bestStart > 0) {
        for (let t = 0; t < bestStart; t++) out[seam + t] = sampleA(c, t);
      }
      if (winEnd < 0) {
        for (let t = winEnd; t < 0; t++) out[seam + t] = sampleB(c, t);
      }
      for (let j = 0; j < L; j++) {
        const p = (j + 1) / (L + 1);
        const u = 0.5 - 0.5 * Math.cos(Math.PI * p);
        const a = 1 - u, b = u;
        const denom = Math.sqrt(Math.max(0.35, a * a + b * b + 2 * rEff * a * b));
        const gA = a / denom, gB = b / denom;
        const t = bestStart + j;
        let y = gA * sampleA(c, t) + gB * sampleB(c, t);
        if (!Number.isFinite(y)) y = 0;
        out[seam + t] = y;
      }
    }
    return { winStart: bestStart, length: L, r: rExact, isTransient, usedExtrapolation: useExtrap };
  }
  function validPermutationSlices(slices, /** @type {number} */ totalFrames) {
    if (!Array.isArray(slices) || !slices.length || !Number.isSafeInteger(totalFrames) || totalFrames <= 0) return null;
    const norm = [];
    for (const sl of slices) {
      const srcStart = sl?.srcStart, dstStart = sl?.dstStart, length = sl?.length;
      if (!Number.isSafeInteger(srcStart) || !Number.isSafeInteger(dstStart) || !Number.isSafeInteger(length) || srcStart < 0 || dstStart < 0 || length < 0) return null;
      if (srcStart + length > totalFrames || dstStart + length > totalFrames) return null;
      if (length > 0) norm.push({srcStart, dstStart, length});
    }
    if (!norm.length) return null;
    const bySrc = norm.slice().sort((a,b) => a.srcStart - b.srcStart);
    let pos = 0;
    for (const s of bySrc) { if (s.srcStart !== pos) return null; pos += s.length; }
    if (pos !== totalFrames) return null;
    const byDst = norm.slice().sort((a,b) => a.dstStart - b.dstStart);
    pos = 0;
    for (const s of byDst) { if (s.dstStart !== pos) return null; pos += s.length; }
    if (pos !== totalFrames) return null;
    return byDst;
  }
  function applyHistory(/** @type {Xen.WaveDocument} */ doc, /** @type {import('../ts/wave/wave').WaveHistoryEntry} */ entry, /** @type {boolean} */ backwards) {
    if(entry.gain===true){
      const to=backwards?entry.before:entry.after;
      const mult=backwards?(1/entry.factor):entry.factor;
      const channels=doc.channels.map(src=>{
        const out=new Float32Array(src.length);
        for(let i=0;i<src.length;i++)out[i]=src[i]*mult;
        return out;
      });
      return {...doc,channels,frames:to.frames,selection:{...to.selection},viewport:{...to.viewport},
        markers:to.markers.slice(),revision:doc.revision+1,
        lastOperation:(backwards?'undo:':'redo:')+entry.label};
    }
    if(entry.permutation===true){
      const to=backwards?entry.before:entry.after,channels=doc.channels.slice();
      for(const patch of entry.patches){
        const src=channels[patch.channel],out=new Float32Array(to.frames);
        for(const s of entry.slices){
          if(backwards)out.set(src.subarray(s.dstStart,s.dstStart+s.length),s.srcStart);
          else out.set(src.subarray(s.srcStart,s.srcStart+s.length),s.dstStart);
        }
        for(const part of /** @type {any[]} */ (patch.segments))out.set(part[backwards?'before':'after'],backwards?part.srcStart:part.dstStart);
        channels[patch.channel]=out;
      }
      return {...doc,channels,frames:to.frames,selection:{...to.selection},viewport:{...to.viewport},
        markers:to.markers.slice(),revision:doc.revision+1,
        lastOperation:(backwards?'undo:':'redo:')+entry.label};
    }
    if(entry.sparse===true){
      const to=backwards?entry.before:entry.after,channels=doc.channels.slice();
      for(const patch of entry.patches){
        const out=channels[patch.channel].slice();
        for(const part of /** @type {any[]} */ (patch.segments))out.set(part[backwards?'before':'after'],part.start);
        channels[patch.channel]=out;
      }
      return {...doc,channels,frames:to.frames,selection:{...to.selection},viewport:{...to.viewport},
        markers:to.markers.slice(),revision:doc.revision+1,
        lastOperation:(backwards?'undo:':'redo:')+entry.label};
    }
    const from=backwards?entry.after:entry.before, to=backwards?entry.before:entry.after;
    const remove=backwards?entry.insert:entry.remove, insert=backwards?entry.remove:entry.insert;
    const patches=new Map(entry.patches.map(p=>[p.channel,p]));
    const channels=[];
    for(let c=0;c<to.channelCount;c++) {
      const patch=patches.get(c), data=patch?.[backwards?'before':'after'];
      const current=doc.channels[c];
      if(!patch) {if(!current)fail('History is missing an audio channel.');channels.push(current);}
      else if(!current) {
        if(entry.start!==0||insert!==to.frames||!data)fail('History channel reconstruction failed.');
        channels.push(/** @type {Float32Array} */ (data).slice());
      } else if(data&&entry.start===0&&remove===current.length&&data.length===to.frames)channels.push(data); // STAB-02: whole channel, shared read-only
      else channels.push(spliceChannel(current,entry.start,remove,data||new Float32Array(0)));
    }
    if(channels.some(c=>c.length!==to.frames))fail('History frame count is inconsistent.');
    return {...doc,channels,frames:to.frames,selection:{...to.selection},viewport:{...to.viewport},markers:to.markers.slice(),revision:doc.revision+1,lastOperation:(backwards?'undo:':'redo:')+entry.label};
  }
  function undo(/** @type {Xen.WaveDocument} */ doc) {
    if(!doc.history.past.length)return doc;
    const entry=fillSide(doc,doc.history.past[doc.history.past.length-1],'after'), next=applyHistory(doc,entry,true);
    next.audioStateId=entry.beforeStateId||nextAudioStateId(doc.id);
    next.history={...doc.history,past:doc.history.past.slice(0,-1),future:[...doc.history.future,oneSide(entry,'after')]};return next;
  }
  function redo(/** @type {Xen.WaveDocument} */ doc) {
    if(!doc.history.future.length)return doc;
    const entry=fillSide(doc,doc.history.future[doc.history.future.length-1],'before'), next=applyHistory(doc,entry,false);
    next.audioStateId=entry.afterStateId||nextAudioStateId(doc.id);
    next.history={...doc.history,past:[...doc.history.past,oneSide(entry,'before')],future:doc.history.future.slice(0,-1)};return next;
  }
  function commitRender(/** @type {Xen.WaveDocument} */ doc, result, options = {}) {
    if(!result||result.documentId!==doc.id||result.revision!==doc.revision)fail('This render belongs to an older audio revision.','WAVE_STALE_RENDER');
    // W29/P6: validate borrowed Worker Float32Arrays before allocating output.
    // Previously even a byte-identical, neutral render copied the WHOLE document
    // in pcm(), then scanned it again. Keep non-Float32 API inputs compatible.
    const borrowed=Array.isArray(result.channels)&&result.channels.every(c=>c instanceof Float32Array);
    const channels=validateChannels(result.channels,!borrowed);
    if(channels.length!==doc.channels.length&&!options.allowChannelChange)fail('Render changed the channel count without explicit conversion.');
    if(result.sampleRate!=null&&rate(result.sampleRate)!==doc.sampleRate)fail('Render sample rate differs from the project.');

    // Compare Float32 bit patterns exactly: distinguishes +0 from -0 like
    // Object.is; both sides have already been validated as finite PCM.
    // No per-frame .every() closure or unnecessary full-document clone.
    const sameChannels=channels.length===doc.channels.length;
    const oldFrames=doc.frames,newFrames=channels[0].length;
    const permSlices=sameChannels&&oldFrames===newFrames&&options.rearrangeSlices
      ? validPermutationSlices(options.rearrangeSlices,oldFrames)
      : null;
    if(permSlices){
      const isIdentity=permSlices.every(s=>s.srcStart===s.dstStart);
      if(borrowed&&!options.ownedChannels)for(let c=0;c<channels.length;c++)if(channels[c]!==doc.channels[c])channels[c]=channels[c].slice();
      const patches=[];
      let anyDiff=!isIdentity;
      for(let c=0;c<channels.length;c++){
        const oldCh=doc.channels[c],newCh=channels[c];
        const oldB=new Uint32Array(oldCh.buffer,oldCh.byteOffset,oldCh.length);
        const newB=new Uint32Array(newCh.buffer,newCh.byteOffset,newCh.length);
        const segments=[];
        for(const s of permSlices){
          let i=0;
          while(i<s.length){
            while(i<s.length&&oldB[s.srcStart+i]===newB[s.dstStart+i])i++;
            if(i>=s.length)break;
            const runStart=i;
            while(i<s.length&&oldB[s.srcStart+i]!==newB[s.dstStart+i])i++;
            segments.push({
              srcStart:s.srcStart+runStart,
              dstStart:s.dstStart+runStart,
              before:oldCh.slice(s.srcStart+runStart,s.srcStart+i),
              after:newCh.slice(s.dstStart+runStart,s.dstStart+i)
            });
          }
        }
        if(segments.length)anyDiff=true;
        if(!isIdentity||segments.length)patches.push({channel:c,segments});
        else channels[c]=doc.channels[c];
      }
      if(!anyDiff){
        const selected=range(doc,result.selection||doc.selection);
        return equalRange(selected,doc.selection)?doc:{...doc,selection:selected};
      }
      const label=options.label||result.label||'rearrange';
      const before={frames:doc.frames,selection:{...doc.selection},viewport:{...doc.viewport},markers:doc.markers.slice(),channelCount:doc.channels.length};
      const mapped=changedMetadata(doc,newFrames,0,doc.frames,newFrames);
      const next={...doc,channels,frames:newFrames,revision:doc.revision+1,selection:range({frames:newFrames},result.selection||doc.selection),viewport:mapped.viewport,markers:mapped.markers,lastOperation:label};
      const after={frames:newFrames,selection:{...next.selection},viewport:{...next.viewport},markers:next.markers.slice(),channelCount:channels.length};
      return pushHistory(doc,next,{permutation:true,label,slices:permSlices,before,after,patches});
    }
    const gainFactor=sameChannels&&oldFrames===newFrames&&Number.isFinite(options.gainFactor)&&options.gainFactor>0&&Number.isFinite(1/options.gainFactor)?options.gainFactor:null;
    if(gainFactor!=null&&oldFrames*channels.length*8>Math.min(DEFAULT_HISTORY_BYTES/2,doc.history.maxBytes/2)){
      if(gainFactor===1){
        const selected=range(doc,result.selection||doc.selection);
        return equalRange(selected,doc.selection)?doc:{...doc,selection:selected};
      }
      if(borrowed&&!options.ownedChannels)for(let c=0;c<channels.length;c++)if(channels[c]!==doc.channels[c])channels[c]=channels[c].slice();
      const label=options.label||result.label||'gain';
      const before={frames:doc.frames,selection:{...doc.selection},viewport:{...doc.viewport},markers:doc.markers.slice(),channelCount:doc.channels.length};
      const mapped=changedMetadata(doc,newFrames,0,doc.frames,newFrames);
      const next={...doc,channels,frames:newFrames,revision:doc.revision+1,selection:range({frames:newFrames},result.selection||doc.selection),viewport:mapped.viewport,markers:mapped.markers,lastOperation:label};
      const after={frames:newFrames,selection:{...next.selection},viewport:{...next.viewport},markers:next.markers.slice(),channelCount:channels.length};
      return pushHistory(doc,next,{gain:true,factor:gainFactor,label,before,after,patches:[]});
    }
    let start=0,oldEnd=oldFrames,newEnd=newFrames;
    if(sameChannels){
      const oldBits=doc.channels.map(ch=>new Uint32Array(ch.buffer,ch.byteOffset,ch.length));
      const newBits=channels.map(ch=>new Uint32Array(ch.buffer,ch.byteOffset,ch.length));
      const sampleEqual=(/** @type {number} */ a,/** @type {number} */ b)=>{
        for(let c=0;c<oldBits.length;c++)if(oldBits[c][a]!==newBits[c][b])return false;
        return true;
      };
      const shared=Math.min(oldFrames,newFrames);
      while(start<shared&&sampleEqual(start,start))start++;
      while(oldEnd>start&&newEnd>start&&sampleEqual(oldEnd-1,newEnd-1)){oldEnd--;newEnd--;}
      if(start===oldEnd&&start===newEnd){
        // No-op preserves redo, source arrays, revision and history budget.
        const selected=range(doc,result.selection||doc.selection);
        return equalRange(selected,doc.selection)?doc:{...doc,selection:selected};
      }
      if(oldFrames===newFrames){
        for(let c=0;c<channels.length;c++){
          let identical=true;
          for(let i=start;i<oldEnd;i++)if(oldBits[c][i]!==newBits[c][i]){identical=false;break;}
          if(identical)channels[c]=doc.channels[c];
        }
      }
    }
    // The caller (or Worker result cache) retains ownership of its buffers unless ownedChannels is set.
    // Copy ONLY changed channels before attaching to the immutable document.
    // Non-Float32 input was already cloned by validateChannels above.
    if(borrowed&&!options.ownedChannels)for(let c=0;c<channels.length;c++)if(channels[c]!==doc.channels[c])channels[c]=channels[c].slice();
    return commit(doc,channels,start,oldEnd-start,newEnd-start,options.label||result.label||'effect chain',
      {selection:result.selection||doc.selection,metadataMapping:'fullRender'});
  }
  function peaks(channels, bins = 1024) {
    const count=Math.max(1,Math.min(16384,Math.round(bins))), frames=channels[0].length;
    return channels.map(channel=>{
      const min=new Float32Array(count),max=new Float32Array(count);
      for(let b=0;b<count;b++) {
        const a=Math.floor(b*frames/count),z=Math.floor((b+1)*frames/count);let lo=0,hi=0;
        for(let i=a;i<z;i++){lo=Math.min(lo,channel[i]);hi=Math.max(hi,channel[i]);}
        min[b]=lo;max[b]=hi;
      }
      return {min,max};
    });
  }
  function analyze(/** @type {Xen.WaveDocument} */ doc, inputRange = doc.selection) {
    const r=range(doc,inputRange), n=r.end-r.start;
    return {frames:n,duration:n/doc.sampleRate,channels:doc.channels.map(c=>{
      let peak=0,power=0,sum=0,clipped=0;
      for(let i=r.start;i<r.end;i++){const v=c[i];peak=Math.max(peak,Math.abs(v));power+=v*v;sum+=v;if(Math.abs(v)>=1)clipped++;}
      return {peak,peakDb:peak?20*Math.log10(peak):-Infinity,rms:n?Math.sqrt(power/n):0,dc:n?sum/n:0,clipped};
    })};
  }
  /* MTW-01 · one measuring owner for the Wave Editor analysis and the Multitrack mixdown (cold, pure PCM in, numbers out).
     Programme loudness after ITU-R BS.1770-4 / EBU R128: K-weighting (shelf + high-pass, coefficients derived for the given sample rate),
     400 ms blocks every 100 ms, absolute gate -70 LUFS, relative gate -10 LU. Loudness range after EBU Tech 3342 (3 s blocks, -20 LU gate,
     10th to 95th percentile). True peak: 4x oversampled with 12 taps per phase (the positions that cannot carry the peak are skipped).
     A mono signal counts as ONE channel (a mono file played on two speakers is 3 dB louder than this number). */
  function kWeighting(/** @type {number} */ fs) {
    const shelf=(()=>{const f0=1681.974450955533,G=3.999843853973347,Q=.7071752369554196,K=Math.tan(Math.PI*f0/fs),Vh=Math.pow(10,G/20),Vb=Math.pow(Vh,.4996667741545416),a0=1+K/Q+K*K;
      return [(Vh+Vb*K/Q+K*K)/a0,2*(K*K-Vh)/a0,(Vh-Vb*K/Q+K*K)/a0,2*(K*K-1)/a0,(1-K/Q+K*K)/a0];})();
    const high=(()=>{const f0=38.13547087602444,Q=.5003270373238773,K=Math.tan(Math.PI*f0/fs),a0=1+K/Q+K*K;return [1,-2,1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0];})();
    return {shelf,high};
  }
  const LUFS=(/** @type {number} */ energy)=>energy>0?-.691+10*Math.log10(energy):-Infinity;
  /** Oversampling filter for the true peak, built once. @type {Float64Array | null} */
  loudness.fir = null;
  function loudness(channelsIn, sampleRate, inputRange) {
    const channels=Array.isArray(channelsIn)?channelsIn:[channelsIn],fs=rate(sampleRate),count=channels.length,total=channels[0]?.length||0;
    const start=inputRange?clamp(Math.round(finite(inputRange.start)),0,total):0,end=inputRange?clamp(Math.round(finite(inputRange.end,total)),start,total):total,n=end-start;
    const empty={frames:n,duration:n/fs,integrated:-Infinity,momentaryMax:-Infinity,shortTermMax:-Infinity,range:0,samplePeak:0,samplePeakDb:-Infinity,truePeak:0,truePeakDb:-Infinity,correlation:null,gated:false};
    if(!n)return empty;
    const hop=Math.max(1,Math.round(.1*fs)),subs=Math.floor(n/hop),energy=new Float64Array(Math.max(1,subs)),{shelf,high}=kWeighting(fs);
    let whole=0,samplePeak=0;
    for(const c of channels) {
      let x1=0,x2=0,y1=0,y2=0,u1=0,u2=0,v1=0,v2=0,acc=0,at=0,k=0;
      for(let i=start;i<end;i++) {
        const x=c[i],a=x<0?-x:x;if(a>samplePeak)samplePeak=a;
        const y=shelf[0]*x+shelf[1]*x1+shelf[2]*x2-shelf[3]*y1-shelf[4]*y2;x2=x1;x1=x;y2=y1;y1=y;
        const v=y-2*u1+u2-high[3]*v1-high[4]*v2;u2=u1;u1=y;v2=v1;v1=v;
        acc+=v*v;whole+=v*v;
        if(++at===hop){if(k<subs)energy[k++]+=acc;acc=0;at=0;}
      }
    }
    const windowed=(/** @type {number} */ size)=>{const out=[];if(subs<size)return out;let sum=0;for(let i=0;i<size;i++)sum+=energy[i];out.push(sum/(size*hop));for(let i=size;i<subs;i++){sum+=energy[i]-energy[i-size];out.push(Math.max(0,sum)/(size*hop));}return out;};
    const momentary=windowed(4),short=windowed(30),ABS=Math.pow(10,(-70+.691)/10);
    let integrated=LUFS(whole/n),gated=false;
    if(momentary.length) {
      let sum=0,m=0;for(const e of momentary)if(e>ABS){sum+=e;m++;}
      if(m){const rel=sum/m*.1;let s2=0,m2=0;for(const e of momentary)if(e>ABS&&e>rel){s2+=e;m2++;}integrated=m2?LUFS(s2/m2):-Infinity;gated=true;}
      else {integrated=-Infinity;gated=true;}
    }
    let range=0;
    if(short.length) {
      let sum=0,m=0;for(const e of short)if(e>ABS){sum+=e;m++;}
      if(m){const rel=sum/m*.01,kept=[];for(const e of short)if(e>ABS&&e>rel)kept.push(LUFS(e));kept.sort((a,b)=>a-b);
        if(kept.length>1){const q=(/** @type {number} */ f)=>kept[Math.min(kept.length-1,Math.max(0,Math.round(f*(kept.length-1))))];range=q(.95)-q(.1);}}
    }
    const maxOf=list=>{let m=0;for(const e of list)if(e>m)m=e;return LUFS(m);};
    // true peak: phase 0 of the 4x filter is the sample itself, phases 1-3 lie between sample i and i+1
    let truePeak=samplePeak;
    if(samplePeak>0) {
      if(!loudness.fir){const taps=12,fir=new Float64Array(3*taps);for(let p=1;p<4;p++){let norm=0;for(let m=0;m<taps;m++){const x=m-5-p/4,w=.5+.5*Math.cos(Math.PI*x/6.5),v=(Math.abs(x)<1e-12?1:Math.sin(Math.PI*x)/(Math.PI*x))*w;fir[(p-1)*taps+m]=v;norm+=v;}for(let m=0;m<taps;m++)fir[(p-1)*taps+m]/=norm;}loudness.fir=fir;}
      const fir=loudness.fir,floor=samplePeak*.5;
      for(const c of channels)for(let i=start;i<end-1;i++) {
        const a=c[i]<0?-c[i]:c[i],b=c[i+1]<0?-c[i+1]:c[i+1];if(a<floor&&b<floor)continue;
        for(let p=0;p<3;p++){let sum=0;const off=p*12;for(let m=0;m<12;m++){const j=i-5+m;if(j>=start&&j<end)sum+=c[j]*fir[off+m];}if(sum<0)sum=-sum;if(sum>truePeak)truePeak=sum;}
      }
    }
    let /** @type {number | null} */ correlation=null;
    if(count>1){let lr=0,ll=0,rr=0;const L=channels[0],R=channels[1];for(let i=start;i<end;i++){lr+=L[i]*R[i];ll+=L[i]*L[i];rr+=R[i]*R[i];}correlation=ll>0&&rr>0?lr/Math.sqrt(ll*rr):null;}
    const dB=(/** @type {number} */ v)=>v>0?20*Math.log10(v):-Infinity;
    return {frames:n,duration:n/fs,integrated,momentaryMax:momentary.length?maxOf(momentary):integrated,shortTermMax:short.length?maxOf(short):null,range,samplePeak,samplePeakDb:dB(samplePeak),truePeak,truePeakDb:dB(truePeak),correlation,gated};
  }
  /* MTW-03: the cut point nearest to `at` where the signal (sum of the given channels) crosses zero: a boundary index i means "between sample i-1 and i".
     The ends of the audio always count. Without a crossing in reach, the quietest boundary is taken. */
  function zeroCrossing(channelsIn, at, radius) {
    const channels=Array.isArray(channelsIn)?channelsIn:[channelsIn],n=channels[0]?.length||0,f=clamp(Math.round(finite(at)),0,n),r=Math.max(1,Math.round(finite(radius,256)));
    if(f===0||f===n||!n)return f;
    const mid=(/** @type {number} */ i)=>{let s=0;for(const c of channels)s+=c[i];return s;};
    let quiet=f,quietCost=Infinity;
    for(let d=0;d<=r;d++)for(const i of d?[f-d,f+d]:[f]) {
      if(i<=0||i>=n){if(i===0||i===n)return i;continue;}
      const a=mid(i-1),b=mid(i);if(a===0||b===0||(a<0)!==(b<0))return i;
      const cost=Math.abs(a)+Math.abs(b);if(cost<quietCost){quietCost=cost;quiet=i;}
    }
    return quiet;
  }
  function metadata(/** @type {Xen.WaveDocument} */ doc) {
    return {version:VERSION,id:doc.id,revision:doc.revision,audioStateId:doc.audioStateId,original:doc.original,selection:doc.selection,viewport:doc.viewport,markers:doc.markers,history:doc.history};
  }
  let /** @type {Float32Array | null} */ sharedZeroSide=null;
  function zeroSide(/** @type {number} */ frames){if(!sharedZeroSide||sharedZeroSide.length!==frames)sharedZeroSide=new Float32Array(frames);return sharedZeroSide}
  function materialize(doc, priorSource = {}) { return drainSteps(materializeSteps(doc, priorSource)); }
  function* materializeSteps(/** @type {Xen.WaveDocument} */ doc, priorSource = {}) {
    const wrapper=priorSource.sourceAsset ? priorSource : null;
    const priorAsset=wrapper?.sourceAsset || priorSource;
    /* STAB-01: a mono document's side channel is silence: one shared, read-only zero array per length instead of a new full-length
       allocation (and its persistence copy) at every edit. */
    const left=doc.channels[0],right=doc.channels[1], mono=right?new Float32Array(doc.frames):left, side=right?new Float32Array(doc.frames):zeroSide(doc.frames);
    // STAB-02: in slices (see rangeSteps); materialize() drains at once, materializeSteps() lets the caller yield between slices.
    if(right)for(let a=0;a<doc.frames;a+=STEP_FRAMES){const e=Math.min(doc.frames,a+STEP_FRAMES);for(let i=a;i<e;i++){mono[i]=.5*(left[i]+right[i]);side[i]=.5*(left[i]-right[i]);}yield;}
    const bins=1024,waveformPreview=new Float32Array(bins),stereoWidthPreview=new Float32Array(bins);
    // Overview envelope uses max L/R as well as mono to keep antiphase audio visible.
    let since=0;
    for(let b=0;b<bins;b++) {
      const a=Math.floor(b*doc.frames/bins),z=Math.floor((b+1)*doc.frames/bins);let peak=0,midEnergy=0,sideEnergy=0;
      if(right)for(let i=a;i<z;i++){peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));midEnergy+=mono[i]*mono[i];sideEnergy+=side[i]*side[i];}
      else for(let i=a;i<z;i++){const v=left[i]<0?-left[i]:left[i];if(v>peak)peak=v}
      waveformPreview[b]=peak;stereoWidthPreview[b]=sideEnergy>0?Math.sqrt(sideEnergy/(midEnergy+sideEnergy+1e-24)):0;
      since+=z-a;if(since>=STEP_FRAMES){since=0;yield;}
    }
    /* STAB-02: mono/mid/side above are derived from left/right by construction (exactly the arithmetic the storage compaction checks).
       Registered by identity, so the autosave can skip its full-length re-verification for exactly these arrays (read-only by contract). */
    try{(root.__XenDerivedPcm||(root.__XenDerivedPcm=new WeakMap())).set(mono,{left,right:right||left,mid:mono,side,stereo:!!right});}catch(_){}
    const base=String(doc.label||priorSource.fileName||'Audio').replace(/\.[a-z0-9]{1,8}$/i,'').replace(/\s*\[W01 .*\]$/,'');
    const source={kind:'audio',label:priorSource.label||doc.label,fileName:base+' [W01 '+doc.id+' r'+doc.revision+'].wav',sampleRate:doc.sampleRate,channelCount:doc.channels.length,originalDuration:doc.frames/doc.sampleRate,leftSamples:left,rightSamples:right||left,monoSamples:mono,midSamples:mono,sideSamples:side,waveformPreview,stereoWidthPreview,importStartSec:doc.viewport.start/doc.sampleRate,importDurationSec:(doc.viewport.end-doc.viewport.start)/doc.sampleRate,__waveEditorW01:metadata(doc),__specStateKey:doc.audioStateId,projectionReadMode:priorAsset.projectionReadMode};
    for(const key of ['analysisCache','__melodicSampleId','__materialIntakeAssetRef','audioIdentityKey','assetId','contentHash','sourceAssetId','__xenAssetDescriptor','__assetRef'])delete source[key];
    if(wrapper) {
      const result={id:doc.id+':r'+doc.revision,label:wrapper.label||doc.label,durationSec:doc.frames/doc.sampleRate,sampleRate:doc.sampleRate,channelCount:doc.channels.length,waveformPreview,stereoWidthPreview,sourceAsset:source};
      for(const key of ['adapterId','sourceAdapterId','kind','origin','description'])if(wrapper[key]!=null)result[key]=wrapper[key];
      return {source:result,selection:{detailViewport:{startSec:doc.viewport.start/doc.sampleRate,durationSec:(doc.viewport.end-doc.viewport.start)/doc.sampleRate},fineLoopRange:{startSec:doc.selection.start/doc.sampleRate,durationSec:(doc.selection.end-doc.selection.start)/doc.sampleRate}}};
    }
    source.durationSec=doc.frames/doc.sampleRate;
    return {source,selection:{...doc.selection}};
  }
  function encodeWav(/** @type {Xen.WaveDocument} */ doc, options = {}) {
    const r=range(doc,options.range||{start:0,end:doc.frames}), n=r.end-r.start, count=doc.channels.length;
    const format=options.format||'pcm16';if(!['pcm16','pcm24','float32'].includes(format))fail('WAV format must be pcm16, pcm24 or float32.');
    const floating=format==='float32',bytes=floating?4:format==='pcm24'?3:2,dataBytes=n*count*bytes;
    const header=floating?56:44;
    if(dataBytes+header-8>0xffffffff)fail('WAV exceeds the RIFF 4 GiB limit.');
    const buffer=new ArrayBuffer(header+dataBytes+(dataBytes&1)),v=new DataView(buffer);/* a RIFF chunk is word aligned: odd 24-bit data gets one pad byte */
    globalThis.__XenWav.writeHeader(v,{sampleRate:doc.sampleRate,channels:count,dataBytes,format:floating?3:1,bitsPerSample:bytes*8,factFrames:floating?n:null,riffSize:buffer.byteLength-8});
    let at=header,seed=Math.round(finite(options.seed,0x13579bdf))>>>0;
    const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
    for(let i=r.start;i<r.end;i++)for(const c of doc.channels) {
      let x=c[i];
      if(floating)v.setFloat32(at,x,true);
      else if(bytes===3) {/* MTW-01: 24-bit PCM (little endian, three bytes); TPDF dither of one 24-bit step when asked for */
        if(options.dither)x+=(random()-random())/8388608;x=clamp(x,-1,1);const q=Math.round(x<0?x*8388608:x*8388607);v.setUint8(at,q&255);v.setUint8(at+1,(q>>8)&255);v.setUint8(at+2,(q>>16)&255);}
      else {if(options.dither)x+=(random()-random())/32768;x=clamp(x,-1,1);v.setInt16(at,Math.round(x<0?x*32768:x*32767),true);}
      at+=bytes;
    }
    return buffer;
  }
  function exportWav(doc,options){return new Blob([encodeWav(doc,options)],{type:'audio/wav'});}
  function hydrateHistory(input, /** @type {import('../ts/wave/wave').WaveHistory} */ defaults) {
    const rawMaxBytes=finite(input.maxBytes,defaults.maxBytes);
    const effectiveMaxBytes=rawMaxBytes===DEFAULT_HISTORY_BYTES&&defaults.maxBytes>DEFAULT_HISTORY_BYTES?defaults.maxBytes:rawMaxBytes;
    const history={...defaults,maxBytes:Math.max(0,effectiveMaxBytes),maxSteps:Math.max(1,Math.round(finite(input.maxSteps,64))),dropped:Math.max(0,Math.round(finite(input.dropped))),past:[],future:[]};
    const parse=e=>{
      if(!e||!Array.isArray(e.patches)||!e.before||!e.after)fail('Invalid history entry.');
      const sparse=e.sparse===true,permutation=e.permutation===true,gainEntry=e.gain===true;
      const clone={...e,before:{...e.before},after:{...e.after},...(permutation?{slices:Array.isArray(e.slices)?e.slices.map(s=>({srcStart:s.srcStart,dstStart:s.dstStart,length:s.length})):[]}:{}),patches:gainEntry?[]:e.patches.map(p=>(sparse||permutation)
        ? {...p,segments:(p.segments||[]).map(part=>{if(part.before==null&&part.after==null)fail('Invalid history segment.');return {...part,before:part.before==null?null:pcm(part.before),after:part.after==null?null:pcm(part.after)}})}
        : {...p,before:p.before==null?null:pcm(p.before),after:p.after==null?null:pcm(p.after)})};
      for(const state of [clone.before,clone.after]) {
        if(!Number.isSafeInteger(state.frames)||state.frames<0||state.frames>MAX_FRAMES||![1,2].includes(state.channelCount))fail('Invalid history frame metadata.');
        state.selection=range(state,state.selection);state.viewport=view(state,state.viewport);state.markers=(state.markers||[]).map(x=>frame(x,0,state.frames));
      }
      if(gainEntry){
        if(clone.before.frames!==clone.after.frames||clone.before.channelCount!==clone.after.channelCount||!Number.isFinite(clone.factor)||clone.factor<=0||!Number.isFinite(1/clone.factor))
          fail('Invalid gain history entry.');
      }else if(permutation){
        if(clone.before.frames!==clone.after.frames||clone.before.channelCount!==clone.after.channelCount)
          fail('Invalid permutation history clock.');
        const validSlices=validPermutationSlices(clone.slices,clone.before.frames);
        if(!validSlices)fail('Invalid permutation history slices.');
        clone.slices=validSlices;
        for(const patch of clone.patches){
          if(!Number.isInteger(patch.channel)||patch.channel<0||patch.channel>=clone.before.channelCount||!Array.isArray(patch.segments))
            fail('Invalid permutation history channel.');
          for(const part of patch.segments){
            const L=(part.before??part.after).length;
            if(!Number.isSafeInteger(part.srcStart)||part.srcStart<0||!Number.isSafeInteger(part.dstStart)||part.dstStart<0||
               (part.before&&part.after&&part.before.length!==part.after.length)||!L||
               part.srcStart+L>clone.before.frames||part.dstStart+L>clone.before.frames)
              fail('Invalid permutation history segment.');
          }
        }
      }else if(sparse){
        if(clone.before.frames!==clone.after.frames||clone.before.channelCount!==clone.after.channelCount)
          fail('Invalid sparse history clock.');
        for(const patch of clone.patches){
          if(!Number.isInteger(patch.channel)||patch.channel<0||patch.channel>=clone.before.channelCount||
             !Array.isArray(patch.segments)||patch.segments.length<1||patch.segments.length>2)
            fail('Invalid sparse history channel.');
          for(const part of patch.segments){
            const L=(part.before??part.after).length;
            if(!Number.isSafeInteger(part.start)||part.start<0||(part.before&&part.after&&part.before.length!==part.after.length)||
               !L||part.start+L>clone.before.frames)
              fail('Invalid sparse history segment.');
          }
        }
      }else if(!Number.isSafeInteger(clone.start)||clone.start<0||!Number.isSafeInteger(clone.remove)||clone.remove<0||!Number.isSafeInteger(clone.insert)||clone.insert<0)
        fail('Invalid history region.');
      return clone;
    };
    history.past=(input.past||[]).map(parse);history.future=(input.future||[]).map(parse);
    history.bytes=[...history.past,...history.future].reduce((s,e)=>s+payloadBytes(e),0);
    while(history.bytes>history.maxBytes&&history.past.length){history.bytes-=payloadBytes(/** @type {any} */ (history.past.shift()));history.dropped++;}
    if(history.bytes>history.maxBytes){history.future=[];history.bytes=history.past.reduce((s,e)=>s+payloadBytes(e),0);}
    return history;
  }
  // Portable, lossless recovery container. JSON index + little-endian Float32 payloads.
  function encodeProject(/** @type {Xen.WaveDocument} */ doc) {
    const arrays=[],seen=new Map();
    function pack(value) {
      if(value instanceof Float32Array) {
        if(!seen.has(value)){seen.set(value,arrays.length);arrays.push(value);}
        return {$pcm:seen.get(value),length:value.length};
      }
      if(Array.isArray(value))return value.map(pack);
      if(value&&typeof value==='object'){const o=Object.create(null);for(const [k,v]of Object.entries(value))o[k]=pack(v);return o;}
      return value;
    }
    const record=pack({format:'XenSonarWaveProject',version:VERSION,sampleRate:doc.sampleRate,channels:doc.channels,label:doc.label,metadata:metadata(doc)});
    const encoded=new TextEncoder().encode(JSON.stringify(record)), indexBytes=(encoded.length+3)&~3;
    const total=16+indexBytes+arrays.reduce((s,a)=>s+a.byteLength,0);
    const buffer=new ArrayBuffer(total),v=new DataView(buffer),u=new Uint8Array(buffer);
    u.set([88,87,48,49],0);v.setUint32(4,VERSION,true);v.setUint32(8,encoded.length,true);v.setUint32(12,arrays.length,true);u.set(encoded,16);
    let at=16+indexBytes;
    for(const a of arrays)for(let i=0;i<a.length;i++){v.setFloat32(at,a[i],true);at+=4;}
    return buffer;
  }
  function decodeProject(input) {
    const buffer=/** @type {ArrayBuffer} */ (input instanceof ArrayBuffer?input:ArrayBuffer.isView(input)?input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength):null);
    if(!buffer||buffer.byteLength<16)fail('This is not a W01 project file.');
    const v=new DataView(buffer),u=new Uint8Array(buffer);
    if(String.fromCharCode(...u.subarray(0,4))!=='XW01'||v.getUint32(4,true)!==VERSION)fail('Unsupported W01 project version.');
    const jsonBytes=v.getUint32(8,true),count=v.getUint32(12,true);
    if(jsonBytes>buffer.byteLength-16)fail('Project index is truncated.');
    let record;try{record=JSON.parse(new TextDecoder().decode(u.subarray(16,16+jsonBytes)));}catch(_){fail('Project index is invalid.');}
    if(record.format!=='XenSonarWaveProject'||record.version!==VERSION)fail('Unsupported project schema.');
    const descriptors=new Map();
    function collect(x) {
      if(!x||typeof x!=='object')return;
      if(Object.hasOwn(x,'$pcm')) {
        if(!Number.isSafeInteger(x.$pcm)||x.$pcm<0||x.$pcm>=count||!Number.isSafeInteger(x.length)||x.length<0||x.length>MAX_FRAMES)fail('Invalid project PCM descriptor.');
        if(descriptors.has(x.$pcm)&&descriptors.get(x.$pcm)!==x.length)fail('Inconsistent project PCM descriptor.');
        descriptors.set(x.$pcm,x.length);return;
      }
      for(const value of Object.values(x))collect(value);
    }
    collect(record);
    if(descriptors.size!==count)fail('Project PCM index is incomplete.');
    let at=16+((jsonBytes+3)&~3);const arrays=[];
    for(let j=0;j<count;j++) {
      const n=descriptors.get(j);if(at+n*4>buffer.byteLength)fail('Project PCM is truncated.');
      const a=new Float32Array(n);for(let i=0;i<n;i++){a[i]=v.getFloat32(at,true);at+=4;if(!Number.isFinite(a[i]))fail('Project PCM contains non-finite samples.');}arrays.push(a);
    }
    if(at!==buffer.byteLength)fail('Unexpected trailing project data.');
    function unpack(x){if(!x||typeof x!=='object')return x;if(Object.hasOwn(x,'$pcm'))return arrays[x.$pcm];if(Array.isArray(x))return x.map(unpack);const o=Object.create(null);for(const[k,z]of Object.entries(x))o[k]=unpack(z);return o;}
    record=unpack(record);
    return create({channels:record.channels,sampleRate:record.sampleRate,label:record.label,__waveEditorW01:record.metadata});
  }
  let persistenceAdapter=null;
  function setPersistenceAdapter(adapter) {persistenceAdapter=adapter;}
  async function persist(doc,priorSource) {
    if(!persistenceAdapter?.save)fail('The existing Forge persistence adapter is not connected. Use project export for recovery.','WAVE_NO_PERSISTENCE');
    const value=materialize(doc,priorSource);await persistenceAdapter.save(value.source,metadata(doc));return value;
  }
  async function restore(key) {
    if(!persistenceAdapter?.load)fail('The existing Forge persistence adapter is not connected.','WAVE_NO_PERSISTENCE');
    const source=await persistenceAdapter.load(key);return create(source);
  }
  root.__XenWaveCoreW01=Object.freeze({version:VERSION,operationTypes:OPERATION_TYPES,create,createDocument:create,edit,applyEdit:edit,editSteps,copy,undo,redo,limitHistory,setSelection,setViewport,materialize,materializeSteps,assetFromDocument:(doc,source)=>materialize(doc,source).source,encodeWav,exportWav,commitRender,commitRendered:commitRender,smartSpliceSeam,peaks,analyze,loudness,kWeighting,zeroCrossing,resampleChannel,mapClipboard,encodeProject,decodeProject,serializeProject:encodeProject,deserializeProject:decodeProject,exportProject:doc=>new Blob([encodeProject(doc)],{type:'application/x-xensonar-wave-project'}),setPersistenceAdapter,persist,restore});
})(typeof globalThis!=='undefined'?globalThis:window);
