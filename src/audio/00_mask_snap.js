// @ts-check
/* XEN-MASK-SNAP-01: Shared canonical mask gesture & musical grid snapping engine.
 * Single source of truth used by both the Wave Editor (purple loop mask) and the
 * Live Room Master Recording timeline (green crop mask).
 *
 * Snap modes:
 *   - 'bar'   : whole bars (barSec)
 *   - 'beat'  : musical beats derived from measured / live BPM (60 / bpm)
 *   - 'count' : variable musical count / cell size (barSec / countsPerBar; alias 'segment' accepted for legacy prefs)
 *   - 'off'   : free positioning
 *
 * Pure math + shared snap-mode preference (zero DOM / zero AudioWorklet / cold on boot).
 */

/**
 * @typedef {'bar' | 'beat' | 'count' | 'off'} MaskSnapMode
 * @typedef {{ startSec: number; durationSec: number }} MaskTimeRange
 * @typedef {{
 *   mode: 'move' | 'resize-start' | 'resize-end' | 'new';
 *   startSec: number;
 *   durationSec: number;
 *   anchorTime: number;
 *   originalMask?: MaskTimeRange | null;
 * }} MaskDragState
 * @typedef {{
 *   mode?: string;
 *   total?: number;
 *   minDur?: number;
 *   bpm?: number;
 *   countsPerBar?: number;
 *   beatsPerBar?: number;
 *   gridOriginSec?: number;
 * }} MaskMusicalSnapOptions
 */

(function (/** @type {any} */ root) {
  'use strict';

  const SNAP_KEY = 'xensonar.songParts.snap.v1';
  /** @type {Set<(mode: MaskSnapMode) => void>} */
  const listeners = new Set();
  /** @type {MaskSnapMode | null} */
  let snapMem = null;

  /** @param {any} mode @returns {MaskSnapMode} */
  function normalizeSnapMode(mode) {
    if (mode === 'segment' || mode === 'count' || mode === 'counts') return 'count';
    if (mode === 'bar' || mode === 'beat' || mode === 'off') return mode;
    return 'bar';
  }

  /** @param {Pick<Storage, 'getItem'> | null} [storage] @returns {MaskSnapMode} */
  function getSnapMode(storage) {
    const store = storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : storage;
    /** @type {string | null} */
    let v = null;
    if (store) {
      try { v = store.getItem(SNAP_KEY); } catch {}
    }
    if (v == null) v = snapMem;
    return normalizeSnapMode(v);
  }

  /** @param {any} mode @param {Pick<Storage, 'setItem'> | null} [storage] @returns {MaskSnapMode} */
  function setSnapMode(mode, storage) {
    const norm = normalizeSnapMode(mode);
    const store = storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : storage;
    snapMem = norm;
    try { store?.setItem(SNAP_KEY, norm); } catch {}
    listeners.forEach(fn => { try { fn(norm); } catch {} });
    return norm;
  }

  /** @param {(mode: MaskSnapMode) => void} fn @returns {() => void} */
  function subscribeSnapMode(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /** @param {MaskTimeRange} r @returns {number} */
  function rangeEnd(r) {
    return r.startSec + r.durationSec;
  }

  /** @param {MaskTimeRange | null | undefined} mask @param {MaskTimeRange | null | undefined} view @returns {MaskTimeRange | null} */
  function clipRange(mask, view) {
    if (!mask || !view) return null;
    const s = Math.max(mask.startSec, view.startSec);
    const e = Math.min(rangeEnd(mask), rangeEnd(view));
    return e <= s ? null : { startSec: s, durationSec: e - s };
  }

  /* GRAB-EDGE-01: nearest edge wins (works reliably even on narrow masks). */
  /** @param {number} sec @param {MaskTimeRange | null | undefined} mask @param {number} secPerPx @returns {'move' | 'resize-start' | 'resize-end' | 'new'} */
  function hitTest(sec, mask, secPerPx) {
    if (!mask || !(mask.durationSec > 0)) return 'new';
    const tol = Math.max((Number(secPerPx) || 0) * 9, mask.durationSec * 0.025, 0.015);
    const a = mask.startSec;
    const b = rangeEnd(mask);
    const da = Math.abs(sec - a);
    const db = Math.abs(sec - b);
    if (Math.min(da, db) <= tol) {
      return (db < da || (db === da && sec >= b)) ? 'resize-end' : 'resize-start';
    }
    return (sec >= a && sec <= b) ? 'move' : 'new';
  }

  /** @param {number} sec @param {MaskDragState} drag @param {number} total @param {number} [minDur] @returns {MaskTimeRange} */
  function rangeFromDrag(sec, drag, total, minDur = 0.05) {
    let a = drag.startSec;
    let d = drag.durationSec;
    if (drag.mode === 'move') {
      a = drag.startSec + (sec - drag.anchorTime);
    } else if (drag.mode === 'resize-start') {
      const end = drag.startSec + drag.durationSec;
      a = Math.min(sec, end - minDur);
      d = end - a;
    } else if (drag.mode === 'resize-end') {
      d = Math.max(drag.startSec + minDur, sec) - drag.startSec;
    } else {
      a = Math.min(drag.anchorTime, sec);
      d = Math.abs(sec - drag.anchorTime);
    }
    const clampedDur = Math.max(minDur, Math.min(total, d));
    return {
      startSec: Math.max(0, Math.min(total - clampedDur, a)),
      durationSec: clampedDur
    };
  }

  /** @param {MaskTimeRange} range @param {MaskDragState} drag @param {number} unit @param {number} total @param {number} [minDur] @returns {MaskTimeRange} */
  function snapLattice(range, drag, unit, total, minDur = 0.05) {
    if (!range || !drag || !(unit > 0)) return range;
    const lim = Number.isFinite(total) && total > 0 ? total : Infinity;
    const o = drag.originalMask;
    const hasOrig = !!o && Number(o.durationSec) > 0;
    const anchorRaw = Number(drag.anchorTime);
    const anchor = Math.max(0, Math.min(lim, Number.isFinite(anchorRaw) ? anchorRaw : range.startSec));
    const s0 = hasOrig ? o.startSec : anchor;
    const e0 = hasOrig ? o.startSec + o.durationSec : anchor;

    if (drag.mode === 'move') {
      const d = range.durationSec;
      if (!hasOrig || !(d > 0)) return range;
      let k = Math.round((range.startSec - s0) / unit);
      while (k < 0 && s0 + k * unit < -1e-6) k++;
      while (k > 0 && s0 + k * unit + d > lim + 1e-6) k--;
      const ns = Math.max(0, Math.min(lim - d, s0 + k * unit));
      return { startSec: ns, durationSec: d };
    }
    if (drag.mode === 'resize-end') {
      const room = Math.max(0, lim - s0);
      let k = Math.max(1, Math.round((range.startSec + range.durationSec - s0) / unit));
      while (k > 1 && k * unit > room + 1e-6) k--;
      const d = Math.min(k * unit, room);
      return { startSec: s0, durationSec: Math.max(minDur, d) };
    }
    if (drag.mode === 'resize-start') {
      const minGap = Math.min(e0, minDur);
      let m = Math.round((range.startSec - s0) / unit);
      while (s0 + m * unit < -1e-6) m++;
      while (s0 + m * unit > e0 - minGap + 1e-6 && s0 + (m - 1) * unit >= -1e-6) m--;
      let ns = Math.max(0, s0 + m * unit);
      if (e0 - ns < minGap - 1e-6) ns = Math.max(0, e0 - minGap);
      return { startSec: ns, durationSec: Math.max(minDur, e0 - ns) };
    }
    // drag.mode === 'new': anchor is where the pointer went down
    const dragLeft = range.startSec < anchor - 1e-9;
    if (dragLeft) {
      const room = Math.max(0, anchor);
      let k = Math.max(1, Math.round((anchor - range.startSec) / unit));
      while (k > 1 && k * unit > room + 1e-6) k--;
      const d = Math.min(k * unit, room);
      return { startSec: Math.max(0, anchor - d), durationSec: Math.max(minDur, d) };
    }
    const room = Math.max(0, lim - anchor);
    let k = Math.max(1, Math.round((range.startSec + range.durationSec - anchor) / unit));
    while (k > 1 && k * unit > room + 1e-6) k--;
    const d = Math.min(k * unit, room);
    return { startSec: anchor, durationSec: Math.max(minDur, d) };
  }

  /* FILE-EDGE-01: audio start (0) and end (total) are always reachable snap points. */
  /** @param {MaskTimeRange} snapped @param {MaskTimeRange} raw @param {MaskDragState} drag @param {number} total @param {number} [minDur] @returns {MaskTimeRange} */
  function snapFileEdges(snapped, raw, drag, total, minDur = 0.05) {
    if (!snapped || !raw || !drag || !Number.isFinite(total) || !(total > 0)) return snapped;
    const end = snapped.startSec + snapped.durationSec;
    const rawEnd = raw.startSec + raw.durationSec;
    let s = snapped.startSec;
    let e = end;
    if (drag.mode === 'move') {
      if (raw.startSec <= 1e-6 || (raw.startSec < s && s - raw.startSec > raw.startSec)) {
        s = 0; e = snapped.durationSec;
      } else if (rawEnd >= total - 1e-6 || (rawEnd > end && rawEnd - end > total - rawEnd)) {
        e = total; s = Math.max(0, total - snapped.durationSec);
      }
    } else {
      const anchor = Number(drag.anchorTime);
      const dragLeft = drag.mode === 'new' && Number.isFinite(anchor) && raw.startSec < anchor - 1e-9;
      const movesEnd = drag.mode === 'resize-end' || (drag.mode === 'new' && !dragLeft);
      const movesStart = drag.mode === 'resize-start' || dragLeft;
      if (movesEnd && (rawEnd >= total - 1e-6 || (rawEnd > end && rawEnd - end > total - rawEnd))) e = total;
      if (movesStart && (raw.startSec <= 1e-6 || (raw.startSec < s && s - raw.startSec > raw.startSec))) s = 0;
    }
    if (s === snapped.startSec && e === end) return snapped;
    const ns = Math.max(0, s);
    return { startSec: ns, durationSec: Math.max(minDur, Math.min(total, e) - ns) };
  }

  /** @param {{ bpm?: number; countsPerBar?: number; beatsPerBar?: number }} [opts] */
  function musicalUnits({ bpm = 120, countsPerBar = 4, beatsPerBar = 4 } = {}) {
    const safeBpm = Number.isFinite(Number(bpm)) && Number(bpm) > 0 ? Math.max(20, Math.min(400, Number(bpm))) : 120;
    const safeCounts = Math.max(1, Math.min(32, Math.round(Number(countsPerBar) || 4)));
    const safeBeats = Math.max(1, Math.min(32, Math.round(Number(beatsPerBar) || 4)));
    const beatSec = 60 / safeBpm;
    const barSec = beatSec * safeBeats;
    const countSec = barSec / safeCounts;
    return { bpm: safeBpm, countsPerBar: safeCounts, beatsPerBar: safeBeats, beatSec, barSec, countSec };
  }

  /** @param {number} t @param {number} origin @param {number} unit @param {number} total @returns {number} */
  function snapToOriginGrid(t, origin, unit, total) {
    const k = Math.round((t - origin) / unit);
    return Math.max(0, Math.min(total, origin + k * unit));
  }

  /* Unified snap for the Live Room green crop mask (aligned to origin grid or gesture anchor). */
  /** @param {MaskTimeRange} raw @param {MaskDragState} drag @param {MaskMusicalSnapOptions} [opts] @returns {MaskTimeRange} */
  function snapRangeMusical(raw, drag, opts = {}) {
    if (!raw || !drag) return raw;
    const mode = normalizeSnapMode(opts.mode);
    if (mode === 'off') return raw;
    const total = Number.isFinite(Number(opts.total)) && Number(opts.total) > 0 ? Number(opts.total) : Infinity;
    const minDur = Number(opts.minDur) > 0 ? Number(opts.minDur) : 0.05;
    const u = musicalUnits(opts);
    const unit = mode === 'bar' ? u.barSec : mode === 'beat' ? u.beatSec : u.countSec;
    if (!(unit > 0)) return raw;

    const hasOrigin = Number.isFinite(Number(opts.gridOriginSec));
    /** @type {MaskTimeRange} */
    let snapped;
    if (hasOrigin && drag.mode !== 'move') {
      const origin = Number(opts.gridOriginSec);
      const o = drag.originalMask;
      const anchor = Number.isFinite(Number(drag.anchorTime)) ? Number(drag.anchorTime) : raw.startSec;
      if (drag.mode === 'resize-end' && o) {
        const s = o.startSec;
        let e = snapToOriginGrid(raw.startSec + raw.durationSec, origin, unit, total);
        if (e < s + minDur) e = Math.min(total, Math.ceil((s + minDur - origin) / unit) * unit + origin);
        snapped = { startSec: s, durationSec: Math.max(minDur, Math.min(total, e) - s) };
      } else if (drag.mode === 'resize-start' && o) {
        const e = o.startSec + o.durationSec;
        let s = snapToOriginGrid(raw.startSec, origin, unit, total);
        if (s > e - minDur) s = Math.max(0, Math.floor((e - minDur - origin) / unit) * unit + origin);
        snapped = { startSec: Math.max(0, s), durationSec: Math.max(minDur, e - Math.max(0, s)) };
      } else {
        // new drag snapped to origin grid
        const dragLeft = raw.startSec < anchor - 1e-9;
        const sa = snapToOriginGrid(anchor, origin, unit, total);
        if (dragLeft) {
          let s = snapToOriginGrid(raw.startSec, origin, unit, total);
          if (sa - s < minDur) s = Math.max(0, sa - unit);
          snapped = { startSec: Math.max(0, s), durationSec: Math.max(minDur, sa - Math.max(0, s)) };
        } else {
          let e = snapToOriginGrid(raw.startSec + raw.durationSec, origin, unit, total);
          if (e - sa < minDur) e = Math.min(total, sa + unit);
          snapped = { startSec: sa, durationSec: Math.max(minDur, e - sa) };
        }
      }
    } else if (hasOrigin && drag.mode === 'move') {
      const origin = Number(opts.gridOriginSec);
      const len = raw.durationSec;
      let ns = snapToOriginGrid(raw.startSec, origin, unit, Math.max(0, total - len));
      if (ns + len > total + 1e-6) ns = Math.max(0, ns - unit);
      snapped = { startSec: Math.max(0, Math.min(total - len, ns)), durationSec: len };
    } else {
      snapped = snapLattice(raw, drag, unit, total, minDur);
    }
    return snapFileEdges(snapped, raw, drag, total, minDur);
  }

  /** @param {number} viewStart @param {number} viewEnd @param {MaskMusicalSnapOptions} [opts] */
  function gridLines(viewStart, viewEnd, opts = {}) {
    const u = musicalUnits(opts);
    const origin = Number.isFinite(Number(opts.gridOriginSec)) ? Number(opts.gridOriginSec) : 0;
    /** @param {number} step @param {number} [maxLines] @returns {Array<{ t: number; index: number }>} */
    const collect = (step, maxLines = 400) => {
      if (!(step > 0) || !(viewEnd > viewStart)) return [];
      const count = (viewEnd - viewStart) / step;
      if (count > maxLines) return [];
      /** @type {Array<{ t: number; index: number }>} */
      const out = [];
      const k0 = Math.ceil((viewStart - origin - 1e-9) / step);
      const k1 = Math.floor((viewEnd - origin + 1e-9) / step);
      for (let k = k0; k <= k1; k++) {
        const t = origin + k * step;
        if (t >= viewStart - 1e-6 && t <= viewEnd + 1e-6) out.push({ t, index: k });
      }
      return out;
    };
    return {
      units: u,
      bars: collect(u.barSec, 240),
      beats: collect(u.beatSec, 320),
      counts: collect(u.countSec, 480)
    };
  }

  const __XenMaskSnap = Object.freeze({
    SNAP_KEY,
    normalizeSnapMode,
    getSnapMode,
    setSnapMode,
    subscribeSnapMode,
    rangeEnd,
    clipRange,
    hitTest,
    rangeFromDrag,
    snapLattice,
    snapFileEdges,
    musicalUnits,
    snapRangeMusical,
    gridLines
  });

  if (typeof globalThis !== 'undefined') {
    (/** @type {any} */ (globalThis)).__XenMaskSnap = __XenMaskSnap;
  } else if (root) {
    root.__XenMaskSnap = __XenMaskSnap;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { __XenMaskSnap };
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);

