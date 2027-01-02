/* HOLOMORPH-01 · audio kernel. The same source runs in the AudioWorklet, in an offline render and in Node tests.

   Idea: a tone is a point z on the unit circle that turns with the pitch. Each step of an orbit sends it through a
   holomorphic map of the disk that keeps the circle a circle (a quotient of two Blaschke factors):

       g(z) = z · u(z−a)² · conj(u(z−b))²        u(w) = w/|w|,  |a| = |b| < 1

   g winds around once, so the pitch never moves and the result is exactly periodic, however often it is repeated.
   Repeated maps of this kind are not a group: every pass folds the circle into a finer copy of itself. That is the
   fractal part. |z| stays 1, so no folding, clipping or level jumps are involved.

   Undertones ("Abyss"): a map of degree 2 (or 3 in tritave tunings) runs below the root, on a slower circle.
   Kin: seven such orbits form a family tree over two intervals, each of them placed on the tuning of the Live Room.

   Rules inside process(): no allocation, no closures, no messages. Control values move once per tick (64 frames) and
   are interpolated per sample. */
/*HOLO-KERNEL-BEGIN*/
/** @param {number} sampleRate @param {{ lo: number[]; hi: number[]; def: number[] }} ranges
 * @param {WebAssembly.Module | null} [simd] the loops of native/dsp/holomorph_simd.cpp; without it the same loops run in JavaScript
 * @returns {import('../ts/holomorph/holomorph').HolomorphKernel} */
function createHolomorphKernel(sampleRate, ranges, simd) {
  // At 88.2/96 kHz the device already supplies the internal rate used for 44.1/48 kHz.
  const NV = 8, NL = 7, ND = 4, TICK = 64, OS = sampleRate >= 88200 ? 1 : 2, N2 = TICK * OS, NPAR = ranges.def.length;
  const sr = sampleRate, osr = sr * OS, TAU = Math.PI * 2, tickSec = TICK / sr;
  const PHI = 0.6180339887498949;
  // Family tree: root, A, B, A², AB, B², B/A. `parent` moves the poles of its child.
  const parent = new Int8Array([-1, 0, 0, 1, 1, 2, 2]), generation = new Uint8Array([0, 1, 1, 2, 2, 2, 2]);
  const beatOf = new Float64Array([0, 1, -PHI, PHI * PHI, -1 - PHI, 1 + PHI, -PHI * PHI]);
  const side = new Float64Array([0.25, 1, -1, 0.62, -0.62, 0.38, -0.38]);

  const lo = new Float64Array(ranges.lo), hi = new Float64Array(ranges.hi);
  const target = new Float64Array(ranges.def), cur = new Float64Array(ranges.def);

  // ---- voices ----
  const vOn = new Uint8Array(NV), vGate = new Uint8Array(NV), vFast = new Uint8Array(NV), vFresh = new Uint8Array(NV), vHeld = new Uint8Array(NV), vLite = new Uint8Array(NV), vSlide = new Uint8Array(NV);
  const vDegree = new Uint8Array(NV), vBrightness = new Float64Array(NV);
  const vId = new Float64Array(NV).fill(-1), vAge = new Float64Array(NV), vTime = new Float64Array(NV), vVel = new Float64Array(NV);
  const vLog = new Float64Array(NV), vLogTo = new Float64Array(NV), vStrike = new Float64Array(NV), vNoise = new Float64Array(NV);
  const vCap = new Float64Array(NV), vSeed = new Float64Array(NV), vEnd = new Float64Array(NV), vLastL = new Float64Array(NV), vLastR = new Float64Array(NV), vLoud = new Float64Array(NV);
  const kin = new Float64Array(NV * NL), kinTo = new Float64Array(NV * NL);
  const env = new Float64Array(NV * NL), stage = new Uint8Array(NV * NL);
  const gainL0 = new Float64Array(NV * NL), gainI0 = new Float64Array(NV * NL);
  // phasors (root runs at f / degree²)
  const pc = new Float64Array(NV * NL).fill(1), ps = new Float64Array(NV * NL);
  // poles: a and b of every orbit step, as they were at the end of the last tick
  const poles = new Float64Array(NV * NL * ND * 4), deep = new Float64Array(NV * 4);
  // the loops over every sample, and the buffers they work on at the internal rate (layer signals, noise, mix)
  const loops = (simd && nativeLoops(simd)) || plainLoops(), { zx, zy, noise, mixL, mixR, args: P, circle, abyss, fold, mix } = loops, WEAVE = NL;
  const powers = [1, PHI, PHI * PHI, PHI * PHI * PHI], stepAngle = new Float64Array(NV * NL), pitch = new Float64Array(NL);
  let shiftRatio = 1.5, active = 0, clock = 0, seedCount = 0, degree = 2, rng = 2463534242;

  // ---- half-band decimator (31 taps, Kaiser window) ----
  const HB = 31, HC = 15, hb = new Float64Array(HB);
  {
    const bessel = (/** @type {number} */ x) => { let s = 1, t = 1; for (let k = 1; k < 24; k++) { t *= (x / (2 * k)) * (x / (2 * k)); s += t; } return s; };
    const beta = 7.2;
    let sum = 0;
    for (let i = 0; i < HB; i++) {
      const m = i - HC, sinc = m === 0 ? 0.5 : Math.sin(Math.PI * m / 2) / (Math.PI * m);
      hb[i] = sinc * bessel(beta * Math.sqrt(Math.max(0, 1 - (m / HC) * (m / HC)))) / bessel(beta);
      sum += hb[i];
    }
    for (let i = 0; i < HB; i++) hb[i] /= sum;
  }
  const histL = new Float64Array(HB - 1 + N2), histR = new Float64Array(HB - 1 + N2);

  // ---- space: eight lines in golden proportions, two of them climb ----
  const LINES = 8, base = new Float64Array(LINES), lineLen = new Float64Array(LINES), linePos = new Int32Array(LINES);
  let ringSize = 1;
  while (ringSize < sr * 0.21) ringSize <<= 1;
  const ringMask = ringSize - 1, rings = Array.from({ length: LINES }, () => new Float32Array(ringSize));
  for (let i = 0; i < LINES; i++) base[i] = sr * 0.0317 * Math.pow(1.6180339887, i * 0.47) + i * 7;
  const lowpass = new Float64Array(LINES), lineOut = new Float64Array(LINES), lineGain = new Float64Array(LINES);
  const shiftSize = ringSize, shiftRings = [new Float32Array(shiftSize), new Float32Array(shiftSize)], shiftPhase = new Float64Array(2);
  let shiftPos = 0, spaceMix = 0, spaceLive = false, riseNow = 0;
  const sizeNow = new Float64Array(1);
  const toneState = new Float64Array(4), dc = new Float64Array(4), click = new Float64Array(2);
  const diff = [0.0049, 0.0083, 0.0061, 0.0101].map((t) => new Float32Array(Math.round(t * sr))), diffPos = new Int32Array(4);

  // ---- tick output, read by render() ----
  const outL = new Float32Array(TICK), outR = new Float32Array(TICK);
  let outAt = TICK, quiet = 0, peak = 0;
  const sleepTicks = Math.ceil(0.6 / tickSec);

  const WAVE = 8192, wave = new Float64Array(WAVE + 2);
  for (let i = 0; i < WAVE + 2; i++) wave[i] = Math.sin(TAU * i / WAVE);
  /** sin(2π·turns) from a table; control values only. */
  function turn(/** @type {number} */ turns) {
    const x = (turns - Math.floor(turns)) * WAVE, i = x | 0;
    return wave[i] + (wave[i + 1] - wave[i]) * (x - i);
  }
  /** Self-similar wave: the same shape at four scales. */
  function fractal(/** @type {number} */ t, /** @type {number} */ seed) {
    return 0.52 * turn(t + seed) + 0.322 * turn(t * 2.618034 + seed * 3.17) +
      0.2 * turn(t * 6.854102 + seed * 7.31) + 0.124 * turn(t * 17.944272 + seed * 13.7);
  }
  // envelope coefficients per generation, computed once per tick
  const kAttack = new Float64Array(3), kDecay = new Float64Array(3), kRelease = new Float64Array(3), decayShare = [0.5, 0.34, 0.23], releaseShare = [0.24, 0.19, 0.15];
  const fall = (/** @type {number} */ seconds) => 1 - Math.exp(-tickSec / seconds);
  // Preserve the original 48 kHz time constants across device rates.
  const kinK = 1 - Math.pow(1 - 0.012, 48000 / sr), sizeK = 1 - Math.pow(1 - 0.004, 48000 / sr);
  function setParam(/** @type {number} */ i, /** @type {any} */ value) {
    const v = +value;
    if (i >= 0 && i < NPAR && v === v) {
      target[i] = v < lo[i] ? lo[i] : v > hi[i] ? hi[i] : v;
      // No ticks run while sleeping. The next attack must start with the edited patch.
      if (!active && quiet > sleepTicks) cur[i] = target[i];
    }
  }
  function setAll(/** @type {ArrayLike<number> | null | undefined} */ list, /** @type {boolean} */ now) {
    if (!list) return;
    for (let i = 0; i < NPAR && i < list.length; i++) setParam(i, list[i]);
    if (now) cur.set(target);
  }
  /** Undertone step of the tuning: 2, or 3 where the grid repeats at the tritave. */
  function setDegree(/** @type {any} */ d) { degree = +d === 3 ? 3 : 2; }
  const safeHz = (/** @type {number} */ hz) => (hz < 8 ? 8 : hz > sr * 0.4 ? sr * 0.4 : hz);
  function setKin(/** @type {number} */ v, /** @type {ArrayLike<number> | null | undefined} */ ratios, /** @type {boolean} */ now) {
    for (let k = 0; k < NL; k++) {
      const r = k === 0 ? 1 : ratios ? +ratios[k] : NaN;
      if (r > 0.05 && r < 40) kinTo[v * NL + k] = Math.log2(r);
      if (now) kin[v * NL + k] = kinTo[v * NL + k];
    }
  }
  function noteOn(/** @type {number} */ id, /** @type {number} */ hz, /** @type {number} */ vel, /** @type {ArrayLike<number> | null | undefined} */ ratios, /** @type {number | undefined} */ cap, /** @type {any} */ lite, /** @type {number | undefined} */ gate) {
    if (!(hz > 0)) return -1;
    let v = -1;
    for (let i = 0; i < NV; i++) if (vOn[i] && vId[i] === id) v = i;
    if (v < 0) for (let i = 0; i < NV; i++) if (!vOn[i]) { v = i; break; }
    if (v < 0) {
      // the quietest released voice goes first, then the oldest held one
      let best = Infinity;
      for (let i = 0; i < NV; i++) { const score = vGate[i] ? 1e6 + vAge[i] : vLoud[i]; if (score < best) { best = score; v = i; } }
    }
    if (vOn[v]) { click[0] += vLastL[v]; click[1] += vLastR[v]; } else active++;
    const o = v * NL;
    // A degree change reinterprets the stored root phase. Keep the old orbit until release.
    vDegree[v] = degree; vBrightness[v] = 0;
    vOn[v] = 1; vGate[v] = 1; vFast[v] = 0; vFresh[v] = 1; vHeld[v] = 0; vSlide[v] = 0; vId[v] = id; vAge[v] = ++clock; vTime[v] = 0;
    vVel[v] = vel >= 0 ? (vel > 1.25 ? 1.25 : vel) : 0.8;
    vLog[v] = vLogTo[v] = Math.log2(safeHz(hz)); vStrike[v] = 1; vCap[v] = cap !== undefined && cap > 0 ? cap : 0; vLite[v] = lite ? 1 : 0;
    vEnd[v] = gate !== undefined && gate > 0 ? gate : 0;
    vSeed[v] = (++seedCount * PHI) % 1; vLastL[v] = vLastR[v] = 0; vLoud[v] = 1;
    for (let k = 0; k < NL; k++) {
      env[o + k] = 0; stage[o + k] = 0; gainL0[o + k] = gainI0[o + k] = 0; kinTo[o + k] = 0;
      pc[o + k] = 1; ps[o + k] = 0;
    }
    setKin(v, ratios, true);
    quiet = 0;
    return v;
  }
  function noteOff(/** @type {number} */ id, /** @type {any} */ fast) {
    for (let v = 0; v < NV; v++) if (vOn[v] && vId[v] === id) {
      // a tap shorter than one tick still sounds: the gate closes after the attack has begun
      if (vTime[v] < 0.02 && !fast) vHeld[v] = 1;
      else { vGate[v] = 0; if (fast) vFast[v] = 1; }
    }
  }
  /** New pitch, new relatives, or both (0 Hz = the pitch stays). */
  function bend(/** @type {number} */ id, /** @type {number} */ hz, /** @type {ArrayLike<number> | null | undefined} */ ratios, /** @type {any} */ slide) {
    for (let v = 0; v < NV; v++) if (vOn[v] && vId[v] === id) {
      vSlide[v] = slide ? 1 : 0;
      if (hz > 0) vLogTo[v] = Math.log2(safeHz(hz));
      if (ratios) setKin(v, ratios, false);
    }
  }
  function allOff() { for (let v = 0; v < NV; v++) vGate[v] = 0; }
  function handle(/** @type {any} */ m) {
    if (!m) return;
    if (m.t === 'on') {
      const v = noteOn(+m.id, +m.hz, m.vel === undefined ? 0.8 : +m.vel, m.kin, m.cap, m.lite, m.gate);
      // A collision colours only its own voice, never the other particles already sounding.
      if (v >= 0 && m.lite && m.impact) {
        vBrightness[v] = Math.max(0, Math.min(1, +m.impact.brightness || 0));
        vStrike[v] += 0.5 * Math.max(0, Math.min(1, +m.impact.attackHardness || 0));
      }
    }
    else if (m.t === 'off') noteOff(+m.id, m.fast);
    else if (m.t === 'bend') bend(+m.id, +m.hz, m.kin, m.slide);
    else if (m.t === 'p') setParam(m.i | 0, m.v);
    else if (m.t === 'all') setAll(m.v, false);
    else if (m.t === 'tuning') { setDegree(m.degree); setRise(m.rise); }
    else if (m.t === 'alloff') allOff();
  }

  // Highest audible partial (−65 dB) of 1…4 steps at pole radius 0.10, 0.15 … 0.95, measured over random pole positions.
  const SPAN = [
    [4, 5, 7, 7.5, 8, 8.5, 9, 11, 13, 14, 16, 19, 22, 27, 34, 46, 67, 131],
    [7, 8, 11, 13, 16, 20, 25, 32, 38, 51, 63, 88, 121, 176, 271, 466, 1023, 3706],
    [8, 11, 17, 22, 29, 41, 59, 81, 114, 152, 248, 364, 564, 995, 2043, 4294, 8160, 8190],
    [11, 19, 29, 41, 55, 87, 150, 208, 331, 641, 859, 1482, 2746, 5950, 8094, 8190, 8191, 8192]
  ];
  /** Largest pole radius whose partials do not fold back into the audible range. */
  function radiusLimit(/** @type {number} */ hz, /** @type {number} */ steps) {
    if (steps < 1) return 0;
    const row = SPAN[steps - 1], room = (osr - 20000) / hz;
    if (room <= row[0]) return 0.1 * room / row[0] * (room > 2 ? 1 : 0);
    let i = 0;
    while (i < 16 && row[i + 1] < room) i++;
    const f = (room - row[i]) / (row[i + 1] - row[i]);
    return 0.1 + 0.05 * (i + (f > 1 ? 1 : f));
  }

  /** Runs the circle of a layer over one tick; its last point is in P[0], P[1] afterwards. */
  function turnCircle(/** @type {number} */ layer, /** @type {number} */ q, /** @type {number} */ step, /** @type {number} */ bend) {
    P[0] = pc[q]; P[1] = ps[q]; P[2] = Math.cos(step); P[3] = Math.sin(step); P[4] = Math.cos(bend); P[5] = Math.sin(bend);
    circle(layer, N2);
  }
  /** Two poles for the next loop: where they stand (P[0…3]), how far they move per sample (P[4…7]), and the new place for the tick after. */
  function movePoles(/** @type {Float64Array} */ store, /** @type {number} */ at, /** @type {number} */ fresh, /** @type {number} */ ax, /** @type {number} */ ay, /** @type {number} */ bx, /** @type {number} */ by) {
    if (fresh) { store[at] = ax; store[at + 1] = ay; store[at + 2] = bx; store[at + 3] = by; }
    P[0] = store[at]; P[1] = store[at + 1]; P[2] = store[at + 2]; P[3] = store[at + 3];
    P[4] = (ax - P[0]) / N2; P[5] = (ay - P[1]) / N2; P[6] = (bx - P[2]) / N2; P[7] = (by - P[3]) / N2;
    store[at] = ax; store[at + 1] = ay; store[at + 2] = bx; store[at + 3] = by;
  }

  /** The loops as compiled SIMD code; null where the browser does not take it.
   * @returns {import('../ts/holomorph/holomorph').HolomorphLoops | null} */
  function nativeLoops(/** @type {WebAssembly.Module} */ module) {
    try {
      const x = /** @type {any} */ (new WebAssembly.Instance(module, {}).exports), at = (/** @type {number} */ place, count = N2) => new Float64Array(x.memory.buffer, place, count);
      const layers = (/** @type {number} */ place) => Array.from({ length: NL }, (_, k) => at(place + k * 1024));
      return { zx: layers(x.zx()), zy: layers(x.zy()), noise: at(x.noise()), mixL: at(x.mixL()), mixR: at(x.mixR()), args: at(x.args(), 16), circle: x.circle, abyss: x.abyss, fold: x.fold, mix: x.mix };
    } catch { return null; }
  }
  /** The same loops in JavaScript. What the numbers in P mean is described at each of them in native/dsp/holomorph_simd.cpp.
   * @returns {import('../ts/holomorph/holomorph').HolomorphLoops} */
  function plainLoops() {
    const line = () => new Float64Array(N2), P = new Float64Array(16), zx = Array.from({ length: NL + 1 }, line), zy = Array.from({ length: NL + 1 }, line), noise = line(), coreX = line(), coreY = line(), mixL = line(), mixR = line();
    return {
      zx, zy, noise, mixL, mixR, args: P,
      circle(layer, n) {
        const X = zx[layer], Y = zy[layer], bendC = P[4], bendS = P[5], moving = bendS !== 0;
        let x = P[0], y = P[1], cw = P[2], sw = P[3];
        for (let i = 0; i < n; i++) {
          if (moving) { const c = cw * bendC - sw * bendS; sw = cw * bendS + sw * bendC; cw = c; }
          const nx = x * cw - y * sw;
          y = x * sw + y * cw; x = nx;
          X[i] = x; Y[i] = y;
        }
        P[0] = x; P[1] = y;
      },
      abyss(three, n) {
        const X = zx[0], Y = zy[0], dax = P[4], day = P[5], dbx = P[6], dby = P[7];
        let ax = P[0], ay = P[1], bx = P[2], by = P[3];
        for (let i = 0; i < n; i++) {
          ax += dax; ay += day; bx += dbx; by += dby;
          let x = X[i], y = Y[i], cx = x, cy = y;
          for (let s = 0; s < 2; s++) {
            const px = s ? bx : ax, py = s ? by : ay, dx = x - px, dy = y - py, iv = 1 / (dx * dx + dy * dy);
            const ur = (dx * dx - dy * dy) * iv, ui = 2 * dx * dy * iv, sx = cx * cx - cy * cy, sy = 2 * cx * cy;
            if (three) {
              // conj(z)·u²·v² with the second pole opposite to the first
              const ex = x + px, ey = y + py, jv = 1 / (ex * ex + ey * ey), vr = (ex * ex - ey * ey) * jv, vi = 2 * ex * ey * jv;
              const cr = ur * vr - ui * vi, ci = ur * vi + ui * vr, tx = cr * x + ci * y;
              y = ci * x - cr * y; x = tx;
              const bare = sx * cx - sy * cy; cy = sx * cy + sy * cx; cx = bare;
            } else { x = ur; y = ui; cx = sx; cy = sy; }
          }
          // anchor: the bare circle at the played pitch, without any pole
          X[i] = x; Y[i] = y; coreX[i] = cx; coreY[i] = cy;
        }
      },
      fold(layer, source, breathe, n) {
        const X = zx[layer], Y = zy[layer], WX = zx[source < 0 ? layer : source], WY = zy[source < 0 ? layer : source], woven = source >= 0;
        const dax = P[4], day = P[5], dbx = P[6], dby = P[7], rw = P[8];
        let ax = P[0], ay = P[1], bx = P[2], by = P[3];
        for (let i = 0; i < n; i++) {
          ax += dax; ay += day; bx += dbx; by += dby;
          const x = X[i], y = Y[i];
          let dx = x - ax, dy = y - ay;
          if (woven) { dx -= rw * WX[i]; dy -= rw * WY[i]; }
          if (breathe) { dx += noise[i]; dy -= noise[i]; }
          // on the circle both quotients fold into one: g = z·w²/|w|² with w = (z−a)·conj(z−b)
          const ex = x - bx, ey = y - by, wr = dx * ex + dy * ey, wi = dy * ex - dx * ey;
          const rr = wr * wr, ii = wi * wi, iv = 1 / (rr + ii), cr = (rr - ii) * iv, ci = 2 * wr * wi * iv;
          X[i] = x * cr - y * ci; Y[i] = x * ci + y * cr;
        }
      },
      mix(layer, n) {
        const X = zx[layer], Y = zy[layer], dr = P[2], di = P[3], own = P[4], bare = P[5];
        let g = P[0], h = P[1], x = 0, y = 0;
        for (let i = 0; i < n; i++) {
          g += dr; h += di;
          x = X[i] * own; y = Y[i] * own;
          if (bare > 0) { x += coreX[i] * bare; y += coreY[i] * bare; }
          x *= g; y *= h;
          mixL[i] += x - y; mixR[i] += x + y;
        }
        P[0] = x; P[1] = y;
      }
    };
  }

  function renderVoice(/** @type {number} */ v) {
    const o = v * NL, t = (vTime[v] += tickSec), seed = vSeed[v], m = vLite[v] ? vBrightness[v] : cur[31];
    if (vHeld[v] && t >= 0.02) { vHeld[v] = 0; vGate[v] = 0; }
    if (vEnd[v] > 0 && t >= vEnd[v]) { vEnd[v] = 0; vGate[v] = 0; }
    const gate = vGate[v], fresh = vFresh[v];
    vFresh[v] = 0;
    // ---- pitch: glides in log frequency and lands exactly ----
    const gap = vLogTo[v] - vLog[v];
    if (gap !== 0) {
      // a hand-drawn glissando arrives in pictures of the screen: it is smoothed over at least one of them
      const g = vSlide[v] && cur[18] < 0.045 ? 0.015 : cur[18] * 0.33;
      if (g < 0.0006 || (gap < 4e-6 && gap > -4e-6)) vLog[v] = vLogTo[v];
      else vLog[v] += gap * (1 - Math.exp(-tickSec / g));
    }
    const rootHz = Math.pow(2, vLog[v]);
    vStrike[v] *= Math.exp(-tickSec / cur[17]);
    const strike = cur[16] * vStrike[v] * (0.55 + 0.5 * vVel[v]);
    let pull = cur[1] + cur[32] * m + (vVel[v] - 0.8) * 0.16;
    pull = pull < 0 ? 0 : pull > 1 ? 1 : pull;
    let bloom = cur[9] + cur[33] * m;
    bloom = bloom < 0 ? 0 : bloom > 1 ? 1 : bloom;
    let aperture = cur[2] + cur[34] * m;
    aperture = aperture < 0 ? 0 : aperture > 1 ? 1 : aperture;
    const depth = cur[0], drift = cur[19], driftT = t * cur[20], flowT = t * cur[3], weave = cur[10], tide = cur[22];
    const sustain = cur[14], unfold = cur[11];
    let release = cur[15];
    if (vCap[v] > 0 && release > vCap[v]) release = vCap[v];
    if (vFast[v] && release > 0.045) release = 0.045;
    if (!gate) for (let g = 0; g < 3; g++) kRelease[g] = fall(release * releaseShare[g]);
    const steps = Math.ceil(depth - 1e-6);
    // ---- breath: one band of noise for the whole voice ----
    const air = cur[5] * cur[5] * 0.5;
    if (air > 1e-5) {
      let n = vNoise[v];
      for (let i = 0; i < N2; i++) { rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5; n += (rng * 4.6566e-10 - n) * 0.22; noise[i] = n * air; }
      vNoise[v] = n;
    }
    const loudness = Math.pow(220 / (rootHz < 60 ? 60 : rootHz > 2400 ? 2400 : rootHz), 0.17) * vVel[v] * 0.24;
    // generation levels, normalised so that Bloom changes the colour and not the loudness
    const g1 = bloom * 0.85, g2 = bloom * bloom * 0.62, norm = 1 / Math.sqrt(1 + 2 * g1 * g1 + (vLite[v] ? 0 : 4 * g2 * g2));
    let sounding = 0, lastL = 0, lastR = 0, loud = 0;
    const layers = vLite[v] ? 3 : NL, anchor = cur[36]; // particles play without the grandchildren
    for (let k = 0; k < layers; k++) {
      const q = o + k, left = kinTo[q] - kin[q];
      kin[q] = left < 1e-6 && left > -1e-6 ? kinTo[q] : kin[q] + left * kinK;
      let hz = rootHz * Math.pow(2, kin[q]) + cur[21] * beatOf[k];
      if (k > 0) hz *= 1 + drift * 0.0012 * fractal(driftT * 1.3, seed + k * 0.37);
      pitch[k] = hz < 4 ? 4 : hz;
    }
    for (let k = 0; k < layers; k++) {
      const q = o + k, gen = generation[k], hz = pitch[k];
      // ---- envelope of this relative ----
      let e = env[q];
      const begin = unfold * (gen === 0 ? 0 : gen === 1 ? 1 + 0.382 * (k - 1) : 1.618 + 1 + 0.382 * (k - 3));
      if (gate) {
        if (t >= begin) {
          if (stage[q] === 0) { e += (1.05 - e) * kAttack[gen]; if (e >= 1) { e = 1; stage[q] = 1; } }
          else e += (sustain - e) * kDecay[gen];
        }
      } else e -= e * kRelease[gen];
      env[q] = e;
      let level = e * norm * loudness * (gen === 0 ? 1 : gen === 1 ? g1 : g2);
      if (tide > 0.001) { const w = 0.5 + 0.5 * fractal(driftT * (1 + 0.21 * k), seed + k * PHI); level *= 1 - tide * (gen === 0 ? 0.35 : 0.9) * (1 - w); }
      // fade a relative out before it would fold over
      const edge = sr * 0.42;
      if (hz > edge * 0.72) level *= hz >= edge ? 0 : (edge - hz) / (edge * 0.28);
      if (e > 1.5e-5 || (gate && t < begin)) sounding++;
      if (level > loud) loud = level;
      // stereo: left and right read the same orbit from two angles
      const angle = cur[28] * side[k] * 1.15 + cur[28] * drift * 0.35 * fractal(driftT * 0.7, seed + 0.2 * k);
      const gr = level * turn(angle * 0.15915494 + 0.25), gi = level * turn(angle * 0.15915494);
      const r0 = gainL0[q], i0 = gainI0[q];
      gainL0[q] = gr; gainI0[q] = gi;

      // phasor step at the internal rate; while the pitch moves, the step itself turns with every sample: a glissando without stairs
      const div = k === 0 ? vDegree[v] * vDegree[v] : 1, w = TAU * hz / div / osr, w0 = fresh ? w : stepAngle[q], dw = (w - w0) / N2;
      stepAngle[q] = w;
      if (k > 0 && level < 2e-6 && r0 < 2e-6 && r0 > -2e-6) {
        // silent relative: only its phase moves on
        const wa = (w0 + w) * 0.5 * N2, ca = Math.cos(wa), sa = Math.sin(wa), x0 = pc[q], y0 = ps[q];
        pc[q] = x0 * ca - y0 * sa; ps[q] = x0 * sa + y0 * ca;
        zx[k].fill(1); zy[k].fill(0);
        for (let i = q * ND * 4; i < (q + 1) * ND * 4; i++) poles[i] = 0;
        continue;
      }
      turnCircle(k, q, w0, dw);
      // the phasor is renormalised once per tick
      { const x0 = P[0], y0 = P[1], nrm = 1.5 - 0.5 * (x0 * x0 + y0 * y0); pc[q] = x0 * nrm; ps[q] = y0 * nrm; }
      if (k === 0) {
        // ---- abyss: a slower circle of degree 2 or 3 below the root ----
        const ab = cur[4], rA = ab * 0.74, pA = flowT * 0.31 + seed, pB = -flowT * 0.19 + seed * 2.3;
        movePoles(deep, v * 4, fresh, rA * turn(pA + 0.25), rA * turn(pA), rA * 0.8 * turn(pB + 0.25), rA * 0.8 * turn(pB));
        abyss(vDegree[v] === 3 ? 1 : 0, N2);
      }

      // ---- orbit: the same map again and again ----
      const mine = gen === 0 ? steps : gen === 1 ? Math.min(steps, 3) : Math.min(steps, 2);
      // Abyss adds two folds before the orbit. Reserve more bandwidth as their
      // poles approach the unit circle. Use squared radii so gentle settings keep
      // their colour; this is a spectral estimate, not a strict band limit.
      const sub = k === 0 ? cur[4] : 0, ra = sub * 0.74, rb = sub * 0.592;
      const limit = radiusLimit(hz / ((1 - ra * ra) * (1 - rb * rb)), mine);
      const moved = drift * fractal(driftT + k * 0.11, seed + k * 0.59);
      let radius = pull * (1 - 0.16 * gen) + moved * 0.2 * (0.25 + pull);
      // low notes get more of their upper partials, so that a melody keeps its light all the way down
      if (hz < 330) radius += (1 - radius) * 0.13 * (hz < 82.5 ? 2 : Math.log2(330 / hz)) * pull;
      radius = radius < 0 ? 0 : radius > 1 ? 1 : radius;
      radius = 1 - (1 - radius) * (1 - radius * 0.35);
      radius += (1 - radius) * Math.min(1, strike * 0.8);
      radius *= 0.93;
      {
        const over = radius / (limit + 1e-9), o2 = over * over, o4 = o2 * o2;
        radius /= Math.sqrt(Math.sqrt(Math.sqrt(1 + o4 * o4))); // soft ceiling
      }
      if (radius > limit) radius = limit;
      const open = 0.5 * aperture * (1 + 0.35 * moved), wv = weave * (gen === 0 ? 0.55 : 0.8);
      const woven = weave > 0.0005, breathe = air > 1e-5 ? 1 : 0;
      let source = woven ? parent[k] : -1;
      if (k === 0 && woven && mine > 0) {
        // the root is woven by the bare circle of its first child
        const end = TAU * pitch[1] / osr, start = fresh ? end : stepAngle[o + 1];
        turnCircle(WEAVE, o + 1, start, (end - start) / N2);
        source = WEAVE;
      }
      for (let j = 0; j < mine; j++) {
        let amount = depth - j;
        amount = amount > 1 ? 1 : amount;
        const rj = radius * amount * (1 - wv), rw = radius * amount * wv;
        const dir = j & 1 ? -1 : 1, psi = dir * flowT * powers[j] * (1 + 0.27 * k) + seed + j * 0.381966 + k * 0.236068 + 0.06 * moved;
        movePoles(poles, (q * ND + j) * 4, fresh, rj * turn(psi + 0.25), rj * turn(psi), rj * turn(psi + open + 0.25), rj * turn(psi + open));
        P[8] = rw;
        fold(k, source, breathe, N2);
      }
      const bare = k === 0 ? anchor : 0;
      P[0] = r0; P[1] = i0; P[2] = (gr - r0) / N2; P[3] = (gi - i0) / N2; P[4] = 1 - bare * 0.6; P[5] = bare;
      mix(k, N2);
      lastL += P[0] - P[1]; lastR += P[0] + P[1];
    }
    vLastL[v] = lastL; vLastR[v] = lastR; vLoud[v] = loud;
    if (!sounding) { vOn[v] = 0; vId[v] = -1; vLastL[v] = vLastR[v] = 0; active--; }
  }

  function renderSpace() {
    const want = cur[23];
    spaceMix = want;
    if (want < 0.0005) {
      if (spaceLive) { for (const r of rings) r.fill(0); for (const r of shiftRings) r.fill(0); for (const r of diff) r.fill(0); lowpass.fill(0); spaceLive = false; }
      return;
    }
    spaceLive = true;
    const size = (sizeNow[0] += (cur[24] - sizeNow[0]) * (sizeNow[0] > 0 ? sizeK : 1));
    const t60 = cur[25], dk = 1 - Math.exp(-TAU * (16000 * Math.pow(900 / 16000, cur[26])) / sr), rise = cur[27];
    riseNow = rise < 0 ? -rise : rise;
    for (let i = 0; i < LINES; i++) { const len = base[i] * size; lineLen[i] = len; lineGain[i] = Math.pow(10, -3 * len / (t60 * sr)); }
    const ratio = rise >= 0 ? shiftRatio : 1 / shiftRatio, grain = sr * 0.085, adv = (1 - ratio) / grain;
    const wet = spaceMix * 0.9, dry = 1 - spaceMix * 0.35, g = 0.6;
    const d0 = diff[0], d1 = diff[1], d2 = diff[2], d3 = diff[3], s0 = shiftRings[0], s1 = shiftRings[1];
    for (let i = 0; i < TICK; i++) {
      let xl = outL[i], xr = outR[i];
      const inL = xl, inR = xr;
      // short diffusion, so that the tail begins as a cloud
      let p = diffPos[0], d = d0[p], w = xl + g * d; d0[p] = w; xl = d - g * w; diffPos[0] = ++p >= d0.length ? 0 : p;
      p = diffPos[1]; d = d1[p]; w = xl + g * d; d1[p] = w; xl = d - g * w; diffPos[1] = ++p >= d1.length ? 0 : p;
      p = diffPos[2]; d = d2[p]; w = xr + g * d; d2[p] = w; xr = d - g * w; diffPos[2] = ++p >= d2.length ? 0 : p;
      p = diffPos[3]; d = d3[p]; w = xr + g * d; d3[p] = w; xr = d - g * w; diffPos[3] = ++p >= d3.length ? 0 : p;
      let sum = 0;
      for (let n = 0; n < LINES; n++) {
        const ring = rings[n], pos = linePos[n] - lineLen[n] + ringSize, a = pos | 0, f = pos - a, r0 = ring[a & ringMask], r1 = ring[(a + 1) & ringMask];
        lowpass[n] += (r0 + (r1 - r0) * f - lowpass[n]) * dk;
        const y = lowpass[n] * lineGain[n];
        lineOut[n] = y; sum += y;
      }
      const spread = sum * (-2 / LINES);
      // two lines pass through a pair of moving heads: the cloud climbs or sinks along the tuning
      let u0 = lineOut[0] + spread, u1 = lineOut[1] + spread;
      // Keep history current in bypass. Freezing these heads replays stale audio on re-enable.
      s0[shiftPos] = u0; s1[shiftPos] = u1;
      if (riseNow > 0.001) {
        for (let c = 0; c < 2; c++) {
          let ph = shiftPhase[c] + adv; ph -= Math.floor(ph); shiftPhase[c] = ph;
          let qh = ph + 0.5; qh -= Math.floor(qh);
          const s = c ? s1 : s0, w1 = 1 - Math.abs(2 * ph - 1), w2 = 1 - w1;
          let at = shiftPos - 2 - ph * grain + shiftSize, k = at | 0, f = at - k;
          let v = (s[k & ringMask] + (s[(k + 1) & ringMask] - s[k & ringMask]) * f) * w1;
          at = shiftPos - 2 - qh * grain + shiftSize; k = at | 0; f = at - k;
          v += (s[k & ringMask] + (s[(k + 1) & ringMask] - s[k & ringMask]) * f) * w2;
          if (c) u1 += (v - u1) * riseNow; else u0 += (v - u0) * riseNow;
        }
      }
      shiftPos = (shiftPos + 1) & ringMask;
      for (let n = 0; n < LINES; n++) {
        let y = (n === 0 ? u0 : n === 1 ? u1 : lineOut[n] + spread) + (n & 1 ? xr : xl) * 0.42;
        y = y > 2 ? 2 : y < -2 ? -2 : y;
        rings[n][linePos[n]] = y; linePos[n] = (linePos[n] + 1) & ringMask;
      }
      outL[i] = inL * dry + (lineOut[0] + lineOut[2] - lineOut[4] + lineOut[6]) * wet;
      outR[i] = inR * dry + (lineOut[1] + lineOut[3] - lineOut[5] + lineOut[7]) * wet;
    }
  }
  /** Interval of Rise / fall, already placed on the grid. */
  function setRise(/** @type {any} */ r) { const v = +r; if (v > 1.001 && v < 4.001) shiftRatio = v; }

  function tick() {
    const k = 1 - Math.exp(-tickSec / 0.018);
    for (let i = 0; i < NPAR; i++) cur[i] += (target[i] - cur[i]) * k;
    for (let g = 0; g < 3; g++) { kAttack[g] = fall(cur[12] * (1 + 0.7 * g) * 0.42); kDecay[g] = fall(cur[13] * decayShare[g]); }
    mixL.fill(0); mixR.fill(0);
    for (let v = 0; v < NV; v++) if (vOn[v]) renderVoice(v);
    // A stolen voice ends in the internal-rate mix. Its fade must pass through the same
    // filter as its last samples, or both play at once for the FIR group delay.
    let cl = click[0], cr = click[1];
    if (cl || cr) {
      const fade = Math.exp(-1 / (osr * 0.0026));
      for (let i = 0; i < N2; i++) { mixL[i] += cl *= fade; mixR[i] += cr *= fade; }
      click[0] = Math.abs(cl) < 1e-7 ? 0 : cl; click[1] = Math.abs(cr) < 1e-7 ? 0 : cr;
    }
    if (OS === 1) { outL.set(mixL); outR.set(mixR); }
    else {
      histL.set(mixL, HB - 1); histR.set(mixR, HB - 1);
      for (let i = 0; i < TICK; i++) {
        const c = i * 2 + HC;
        let l = histL[c] * hb[HC], r = histR[c] * hb[HC];
        for (let n = 1; n <= HC; n += 2) { const h = hb[HC + n]; l += h * (histL[c - n] + histL[c + n]); r += h * (histR[c - n] + histR[c + n]); }
        outL[i] = l; outR[i] = r;
      }
      histL.copyWithin(0, N2); histR.copyWithin(0, N2);
    }
    // ---- tone: two gentle poles, and no direct current ----
    const tk = 1 - Math.exp(-TAU * Math.min(cur[29], sr * 0.45) / sr), skip = cur[29] > 19000;
    let a0 = toneState[0], a1 = toneState[1], b0 = toneState[2], b1 = toneState[3], x1 = dc[0], y1 = dc[1], x2 = dc[2], y2 = dc[3];
    const dcK = 1 - TAU * 12 / sr;
    for (let i = 0; i < TICK; i++) {
      let l = outL[i], r = outR[i];
      y1 = l - x1 + dcK * y1; x1 = l; y2 = r - x2 + dcK * y2; x2 = r; l = y1; r = y2;
      a0 += (l - a0) * tk; a1 += (a0 - a1) * tk; b0 += (r - b0) * tk; b1 += (b0 - b1) * tk;
      if (!skip) { l = a1; r = b1; }
      outL[i] = l; outR[i] = r;
    }
    toneState[0] = a0; toneState[1] = a1; toneState[2] = b0; toneState[3] = b1; dc[0] = x1; dc[1] = y1; dc[2] = x2; dc[3] = y2;
    for (let i = 0; i < 4; i++) {
      if (toneState[i] < 1e-18 && toneState[i] > -1e-18) toneState[i] = 0;
      if (dc[i] < 1e-18 && dc[i] > -1e-18) dc[i] = 0;
    }
    renderSpace();
    const level = cur[30] * 1.35;
    peak = 0;
    let tailQuiet = true;
    for (let i = 0; i < TICK; i++) {
      // A muted output must not freeze a loud reverb in memory.
      if (!active && (Math.abs(outL[i]) > 2e-5 || Math.abs(outR[i]) > 2e-5)) tailQuiet = false;
      let l = outL[i] * level, r = outR[i] * level;
      // transparent up to about −4 dB, then a soft knee
      if (l > 0.6 || l < -0.6) { const s = l < 0 ? -1 : 1, e = (l * s - 0.6) / 0.4; l = s * (0.6 + 0.4 * e / (1 + e)); }
      if (r > 0.6 || r < -0.6) { const s = r < 0 ? -1 : 1, e = (r * s - 0.6) / 0.4; r = s * (0.6 + 0.4 * e / (1 + e)); }
      outL[i] = l; outR[i] = r;
      const a = l < 0 ? -l : l, b = r < 0 ? -r : r;
      if (!(a <= 1.01 && b <= 1.01)) { reset(); return; }
      if (a > peak) peak = a;
      if (b > peak) peak = b;
    }
    quiet = active === 0 && tailQuiet && peak < 2e-5 ? quiet + 1 : 0;
  }
  /** Silence and clean memories; also the answer to a value that is not a number. */
  function reset() {
    for (const list of [rings, shiftRings, diff]) for (const r of list) r.fill(0);
    lowpass.fill(0); lineOut.fill(0); toneState.fill(0); dc.fill(0); click.fill(0); histL.fill(0); histR.fill(0);
    vOn.fill(0); vGate.fill(0); vId.fill(-1); outL.fill(0); outR.fill(0); active = 0; peak = 0;
  }
  /** Writes `frames` samples. False = asleep, nothing was written. */
  function render(/** @type {Float32Array} */ left, /** @type {Float32Array} */ right, /** @type {number} */ frames) {
    if (active === 0 && quiet > sleepTicks) { outAt = TICK; return false; }
    for (let i = 0; i < frames; i++) {
      if (outAt >= TICK) { tick(); outAt = 0; }
      left[i] = outL[outAt]; right[i] = outR[outAt]; outAt++;
    }
    return true;
  }
  return Object.freeze({ NV, NL, TICK, handle, noteOn, noteOff, bend, allOff, setParam, setAll, setDegree, setRise, render, reset,
    active: () => active, peak: () => peak, radiusLimit });
}
/*HOLO-KERNEL-END*/
