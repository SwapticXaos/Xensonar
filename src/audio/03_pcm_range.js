// @ts-check
/**
 * Audio PCM Range Slicer (`TW`)
 *
 * Part of js-010-main-bundle. Extracts stereo channel Float32Arrays and effective
 * duration (ms) from an AudioBuffer, optionally trimmed to a `[startMs, endMs]` crop.
 */

/**
 * @param {AudioBuffer} e
 * @param {{ startMs: number, endMs: number } | null} [t]
 */
function TW(e, t = null) {
  let n = e.getChannelData(0),
    r = e.numberOfChannels > 1 ? e.getChannelData(1) : e.getChannelData(0),
    a = Math.round(e.duration * 1e3);
  if (t) {
    const o = ove(e, t.startMs, t.endMs);
    ((n = o.left), (r = o.right), (a = o.durationMs));
  }
  return { left: n, right: r, effectiveDurationMs: a };
}
