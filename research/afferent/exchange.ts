// Orthogonal modal mixing in a rotating frame. P follows the phase difference
// between two frequencies. U = [[cos, -sin conj(P)], [sin P, cos]].
// This operation alone preserves the squared complex norm, including when
// both modes were already excited. It never uses future samples or input events.
export class Exchange {
  remaining = 0;
  src = 0;
  dst = 0;
  c: Float64Array;
  s: Float64Array;
  pr: Float64Array;
  pi: Float64Array;
  dr: Float64Array;
  di: Float64Array;
  constructor(readonly modes: number) {
    this.c = new Float64Array(modes);
    this.s = new Float64Array(modes);
    this.pr = new Float64Array(modes);
    this.pi = new Float64Array(modes);
    this.dr = new Float64Array(modes);
    this.di = new Float64Array(modes);
  }
  start(
    src: number,
    dst: number,
    sites: number,
    samples: number,
    depth: number,
    phase: Float64Array,
    phi: Float64Array,
    gain: Float64Array,
  ) {
    const n = this.modes;
    this.src = Math.floor(src / sites) * n;
    this.dst = Math.floor(dst / sites) * n;
    this.remaining = this.src === this.dst ? 0 : samples;
    if (!this.remaining) return;
    for (let m = 0; m < n; m++) {
      const a = this.src + m,
        b = this.dst + m;
      const overlap = phi[(src % sites) * n + m] * phi[(dst % sites) * n + m];
      const theta = gain[a] && gain[b] ? (depth * overlap * Math.PI) / (2 * samples) : 0;
      this.s[m] = Math.sin(theta);
      this.c[m] = Math.cos(theta);
      this.pr[m] = 1;
      this.pi[m] = 0;
      this.dr[m] = Math.cos(phase[b] - phase[a]);
      this.di[m] = Math.sin(phase[b] - phase[a]);
    }
  }
  advance(re: Float64Array, im: Float64Array) {
    if (!this.remaining) return;
    this.remaining--;
    for (let m = 0; m < this.modes; m++) {
      const a = this.src + m,
        b = this.dst + m,
        u = this.pr[m],
        v = this.pi[m],
        c = this.c[m],
        s = this.s[m];
      const ar = re[a],
        ai = im[a],
        br = re[b],
        bi = im[b];
      re[a] = c * ar - s * (u * br + v * bi);
      im[a] = c * ai - s * (u * bi - v * br);
      re[b] = c * br + s * (u * ar - v * ai);
      im[b] = c * bi + s * (u * ai + v * ar);
      this.pr[m] = u * this.dr[m] - v * this.di[m];
      this.pi[m] = v * this.dr[m] + u * this.di[m];
    }
  }
}
