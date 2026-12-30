// Serialized with Function.toString for Wave Editor workers. No external runtime dependencies.
type Audio = Float32Array[];
type Frame = number[];
type Settings = { dynamics: number; colour: number; mix: number };
export function createAnalogy() {
  const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));
  const db = (power: number) => 10 * Math.log10(power + 1e-12);
  // Complementary low, middle and high residuals. Identical filters for analysis and playback.
  function split(
    x: Float32Array,
    sr: number,
    visit: (i: number, l: number, m: number, h: number) => void,
  ) {
    const k = 1 - Math.exp((-2 * Math.PI * 320) / sr),
      t = 1 - Math.exp((-2 * Math.PI * 3200) / sr);
    let low = 0,
      body = 0;
    for (let i = 0; i < x.length; i++) {
      low += k * (x[i] - low);
      body += t * (x[i] - body);
      visit(i, low, body - low, x[i] - body);
    }
  }
  function profile(audio: Audio, sr: number) {
    const hop = Math.round(sr * 0.04),
      n = audio[0].length;
    const rows = Array.from({ length: Math.ceil(n / hop) }, () => [0, 0, 0, 0]);
    for (const x of audio)
      split(x, sr, (i, l, m, h) => {
        const r = rows[Math.floor(i / hop)];
        r[0] += x[i] * x[i];
        r[1] += l * l;
        r[2] += m * m;
        r[3] += h * h;
      });
    return rows.map((r, i) => r.map((v) => db(v / (audio.length * Math.min(hop, n - i * hop)))));
  }
  // Compare an envelope or spectral balance independently of overall level.
  function find(a: Frame[], song: Frame[], avoid: number | null, colour: boolean) {
    const n = a.length;
    const feature = (r: Frame) => (colour ? r[3] - r[0] : r[0]);
    const frames = a.map(feature),
      hits: { start: number; score: number }[] = [];
    if (n < 5 || !a.some((r) => r[0] > -75)) return hits;
    const step = Math.max(1, Math.floor(n / 300));
    for (let start = 0; start + n <= song.length; start += Math.max(1, Math.floor(n / 150))) {
      if (avoid !== null && Math.abs(start - avoid) < n - 0.5) continue;
      let x = 0,
        y = 0,
        xx = 0,
        yy = 0,
        xy = 0,
        count = 0;
      for (let i = 0; i < n; i += step) {
        const row = song[start + i];
        if (colour && (row[0] < -75 || a[i][0] < -75)) continue;
        const u = Math.max(-75, frames[i]),
          v = Math.max(-75, feature(row));
        x += u;
        y += v;
        xx += u * u;
        yy += v * v;
        xy += u * v;
        count++;
      }
      if (count < Math.max(5, (0.4 * n) / step)) continue;
      const vx = xx - (x * x) / count,
        vy = yy - (y * y) / count;
      if (Math.min(vx, vy) < count * 0.25) continue;
      const score = (xy - (x * y) / count) / Math.sqrt(vx * vy);
      if (score > 0.35) hits.push({ start, score });
    }
    const picked: typeof hits = [];
    for (const h of hits.sort((p, q) => q.score - p.score)) {
      if (picked.every((p) => Math.abs(p.start - h.start) >= n)) picked.push(h);
      if (picked.length === 3) break;
    }
    return picked;
  }
  function changes(a: Frame[], variant: Frame[], settings: Pick<Settings, 'dynamics' | 'colour'>) {
    const n = Math.max(a.length, variant.length);
    const at = (rows: Frame[], i: number) => rows[Math.floor(((i + 0.5) * rows.length) / n)];
    return Array.from({ length: n }, (_, i) => {
      const p = at(a, i),
        q = at(variant, i);
      if (Math.min(p[0], q[0]) < -75) return [0, 0, 0];
      const level = q[0] - p[0];
      return [1, 2, 3].map((b) => {
        const tone = Math.min(p[b] - p[0], q[b] - q[0]) < -42 ? 0 : q[b] - p[b] - level;
        return clamp(settings.dynamics * clamp(level, 12) + settings.colour * clamp(tone, 12), 15);
      });
    });
  }
  function render(target: Audio, sr: number, a: Frame[], variant: Frame[], settings: Settings) {
    const length = target[0].length,
      rows = changes(a, variant, settings),
      n = rows.length;
    // Interpolate gain at frame centres, linking channels. Preserve the target's
    // waveform exactly at unity and keep the preview identical to committed PCM.
    const gains = rows.map((r) => r.map((d) => settings.mix * (10 ** (d / 20) - 1)));
    const channels = target.map((x) => {
      const out = x.slice();
      split(x, sr, (i, l, m, h) => {
        const pos = Math.max(0, ((i + 0.5) * n) / length - 0.5),
          j = Math.floor(pos),
          f = pos - j;
        const u = gains[j],
          v = gains[Math.min(j + 1, n - 1)];
        const fade = Math.min(1, i / (0.005 * sr), (length - 1 - i) / (0.005 * sr));
        out[i] +=
          fade * ((1 - f) * (l * u[0] + m * u[1] + h * u[2]) + f * (l * v[0] + m * v[1] + h * v[2]));
      });
      return out;
    });
    // Offline linked gain envelope. Anticipate a peak by 5 ms, recover locally
    // over 60 ms. Neither pass can raise gain above the required per-frame limit.
    const attenuation = new Float64Array(length);
    let scale = 1,
      dry = 0,
      wet = 0,
      delta = 0;
    for (let i = 0; i < length; i++) {
      let ceiling = 1,
        peak = 0;
      for (let c = 0; c < channels.length; c++) {
        ceiling = Math.max(ceiling, Math.abs(target[c][i]));
        peak = Math.max(peak, Math.abs(channels[c][i]));
      }
      if (peak > ceiling) {
        attenuation[i] = 1 - ceiling / peak;
        scale = Math.min(scale, ceiling / peak);
      }
    }
    if (scale < 1) {
      for (let i = length - 2; i >= 0; i--)
        attenuation[i] = Math.max(attenuation[i], attenuation[i + 1] - 1 / (0.005 * sr));
      for (let i = 1; i < length; i++)
        attenuation[i] = Math.max(attenuation[i], attenuation[i - 1] - 1 / (0.06 * sr));
    }
    channels.forEach((x, c) => {
      for (let i = 0; i < length; i++) {
        const orig = target[c][i];
        if (scale < 1) {
          // Blend protected output back into untouched dry endpoints, even at full scale.
          const fade = Math.min(1, i / (0.005 * sr), (length - 1 - i) / (0.005 * sr));
          x[i] = orig * (1 - fade) + fade * x[i] * (1 - attenuation[i]);
        }
        dry += orig * orig;
        wet += x[i] * x[i];
        delta += (orig - x[i]) ** 2;
      }
    });
    return {
      channels,
      stats: { levelDb: db(wet) - db(dry), deltaDb: delta ? db(delta) - db(dry) : null, scale },
    };
  }
  return { profile, find, changes, render };
}
