'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod16() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/localFieldCurves.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_localFieldCurves;`)();
  assert.ok(mod, 'must export __XenTs_localFieldCurves');
  return mod;
}

// Exact pre-TS-MOD-16 legacy baseline from src/runtime/instrument/03_selection_and_recording_tools.js
function createLegacyBaseline() {
  const IP = { startRatio: 0.18, endRatio: 0.82 },
    SS = 360,
    RF = 64,
    CF = 512;
  const Qr = (e, t, n) => Math.max(t, Math.min(n, e));
  const To = (e) => Qr(e, 0, 1);
  const pn = (e) => Qr(Number.isFinite(e) ? e : 0, -1, 1);
  const iee = (e) => {
    const t = To(e);
    return t * t * (3 - 2 * t);
  };
  const G0 = (e, t, n) =>
    n <= 1
      ? [pn(e)]
      : new Array(n).fill(0).map((_, a) => {
          const o = a / Math.max(1, n - 1);
          return pn(e + (t - e) * o);
        });
  const EP = (e, t) => {
    const n = e.length;
    if (!n) return 0;
    const r = Qr(t, 0, Math.max(0, n - 1)),
      a = Math.floor(r),
      o = Math.min(n - 1, a + 1),
      i = r - a;
    return (e[a] ?? 0) * (1 - i) + (e[o] ?? 0) * i;
  };
  const hw = (e, t) => {
    const n = Math.max(2, t);
    return e.length
      ? e.length === n
        ? e.map((r) => pn(r))
        : new Array(n).fill(0).map((_, a) => {
            const i = (n <= 1 ? 0 : a / Math.max(1, n - 1)) * Math.max(0, e.length - 1);
            return pn(EP(e, i));
          })
      : G0(0, 0, n);
  };
  const see = (e) => {
    if (e.length <= 1) return e.map((o) => ({ ratio: To(o.ratio), value: pn(o.value) }));
    const t = e[0],
      n = e[e.length - 1];
    if (!t || !n) return [];
    const r = t.ratio <= n.ratio ? [...e] : [...e].reverse(),
      a = [];
    for (const o of r) {
      const i = { ratio: To(o.ratio), value: pn(o.value) },
        s = a[a.length - 1];
      s && Math.abs(s.ratio - i.ratio) < 5e-4 ? (a[a.length - 1] = i) : a.push(i);
    }
    return a;
  };
  const FP = (e, t) => ((1 - pn(e)) / 2) * t;
  const lee = (e, t) => {
    const n = Math.max(RF, Math.min(CF, Math.round(t || SS))),
      r = e.edgeHandles ?? { left: 0, right: 0 },
      a = e.baseCurve?.kind === 'linear' ? 'linear' : 'smooth',
      o = e.deformation ?? { resolution: n, interior: [], xOffsets: [] },
      i = Math.max(2, Math.round(o.resolution || n)),
      s = new Array(i).fill(0).map((_, M) => (M === 0 || M === i - 1 ? 0 : pn(o.interior?.[M] ?? 0))),
      l = new Array(i)
        .fill(0)
        .map((_, M) =>
          M === 0 || M === i - 1
            ? 0
            : Qr(Number.isFinite(o.xOffsets?.[M]) ? Number(o.xOffsets?.[M]) : 0, -0.42, 0.42)
        ),
      c = new Array(n).fill(0).map((_, M) => (n <= 1 ? 0 : M / Math.max(1, n - 1))),
      d = c.map((A) => {
        const M = a === 'smooth' ? iee(A) : A;
        return pn((r.left ?? 0) + ((r.right ?? 0) - (r.left ?? 0)) * M);
      }),
      p = c.map((A, M) => {
        if (M === 0 || M === n - 1) return 0;
        const v = A * Math.max(1, i - 1);
        return pn(EP(s, v));
      }),
      f = c.map((A, M) => {
        if (M === 0) return 0;
        if (M === n - 1) return 1;
        const v = A * Math.max(1, i - 1);
        return To(A + EP(l, v));
      }),
      b = 1 / Math.max(4096, n * 64),
      g = [...f];
    g[0] = 0;
    g[n - 1] = 1;
    for (let A = 1; A < n - 1; A += 1) g[A] = Math.max(g[A] ?? 0, (g[A - 1] ?? 0) + b);
    g[n - 1] = 1;
    for (let A = n - 2; A >= 1; A -= 1) g[A] = Math.min(g[A] ?? 1, (g[A + 1] ?? 1) - b);
    const y = d.map((A, M) =>
        M === 0 ? pn(r.left ?? 0) : M === n - 1 ? pn(r.right ?? 0) : pn(A + (p[M] ?? 0))
      ),
      x = new Array(n).fill(0).map((_, M) => {
        const v = c[M] ?? 0;
        let w = 0;
        for (; w < g.length - 2 && v > (g[w + 1] ?? 1); ) w += 1;
        const R = g[w] ?? 0,
          k = g[Math.min(g.length - 1, w + 1)] ?? R,
          I = y[w] ?? 0,
          E = y[Math.min(y.length - 1, w + 1)] ?? I,
          F = Math.max(1e-6, k - R),
          L = To((v - R) / F);
        return pn(I + (E - I) * L);
      });
    return hw(x, n);
  };
  const kF = (e) => {
    const t = e.deformation.curve;
    e.edgeHandles.left = pn(t[0] ?? 0);
    e.edgeHandles.right = pn(t[t.length - 1] ?? 0);
  };
  const cee = (e, t, n, r, a) => {
    const o = e.length;
    if (!o) return [];
    const i = G0(t, n, o),
      s = G0(r, a, o),
      l = new Array(o).fill(0).map((_, d) => {
        const p = (e[d] ?? 0) - (i[d] ?? 0);
        return pn((s[d] ?? 0) + p);
      });
    l[0] = pn(r);
    l[o - 1] = pn(a);
    return l;
  };
  const uee = (e, t, n) => {
    if (t <= 0) return e.map((i) => pn(i));
    const r = [...e],
      a = t * 0.32 * (1 - n * 0.42),
      o = t > 0.66 ? 2 : 1;
    for (let i = 0; i < o; i += 1) {
      const s = [...r];
      for (let l = 1; l < r.length - 1; l += 1) {
        const c = ((s[l - 1] ?? 0) + (s[l + 1] ?? 0)) * 0.5;
        r[l] = pn((s[l] ?? 0) * (1 - a) + c * a);
      }
    }
    return r.map((i) => pn(i));
  };
  const PF = (e) => {
    const r = Math.max(1, e.width - 36),
      a = Math.max(1, e.height - 32),
      o = 16 + a * 0.5,
      i = a * 0.5;
    return { padX: 18, padY: 16, usableW: r, usableH: a, midY: o, ampH: i };
  };
  const TP = (e) => ({
    edgeHandles: { ...e.edgeHandles },
    deformation: {
      ...e.deformation,
      curve: [...e.deformation.curve],
      interior: [...e.deformation.interior],
      xOffsets: [...e.deformation.xOffsets],
    },
  });
  const LP = (e = SS) => {
    const t = G0(0, 0, e);
    return {
      edgeHandles: { left: 0, right: 0 },
      deformation: {
        resolution: e,
        curve: t,
        interior: [...t],
        xOffsets: new Array(e).fill(0),
        smoothing: 0.42,
      },
    };
  };
  const A0 = (e, t) => {
    const n = e ? TP(e) : LP(t),
      r =
        Array.isArray(n.deformation?.curve) && n.deformation.curve.length
          ? n.deformation.curve
          : G0(n.edgeHandles?.left ?? 0, n.edgeHandles?.right ?? 0, t),
      a = hw(r, t);
    a[0] = pn(a[0] ?? n.edgeHandles?.left ?? 0);
    a[a.length - 1] = pn(a[a.length - 1] ?? n.edgeHandles?.right ?? 0);
    return {
      edgeHandles: { left: pn(a[0] ?? 0), right: pn(a[a.length - 1] ?? 0) },
      deformation: {
        resolution: t,
        curve: a,
        interior: [...a],
        xOffsets: new Array(t).fill(0),
        smoothing: Qr(
          Number.isFinite(n.deformation?.smoothing) ? Number(n.deformation.smoothing) : 0.42,
          0,
          1
        ),
        seed: Number.isFinite(n.deformation?.seed) ? Number(n.deformation.seed) : undefined,
      },
    };
  };
  return { IP, SS, RF, CF, Qr, To, pn, iee, G0, EP, hw, see, FP, lee, kF, cee, uee, PF, TP, LP, A0 };
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('TS-MOD-16 localFieldCurves 500-case randomized differential parity across all 17 curve & slot helpers', () => {
  const tsMod = loadTsMod16();
  const legacy = createLegacyBaseline();
  const rnd = makeRng(0x16f1e1d5);
  const pick = (lo, hi) => lo + (hi - lo) * rnd();

  assert.deepEqual(tsMod.DEFAULT_LOCAL_FIELD_RANGE, legacy.IP);
  assert.equal(tsMod.DEFAULT_LOCAL_FIELD_RESOLUTION, legacy.SS);
  assert.equal(tsMod.MIN_LOCAL_FIELD_RESOLUTION, legacy.RF);
  assert.equal(tsMod.MAX_LOCAL_FIELD_RESOLUTION, legacy.CF);

  // NaN / empty / boundary checks
  assert.equal(tsMod.clampSigned(Number.NaN), legacy.pn(Number.NaN));
  assert.equal(tsMod.clampSigned(Infinity), legacy.pn(Infinity));
  assert.equal(tsMod.sampleLinear([], 0.5), legacy.EP([], 0.5));
  assert.deepEqual(tsMod.createLinearCurve(0.4, -0.4, 1), legacy.G0(0.4, -0.4, 1));
  assert.deepEqual(tsMod.resampleCurve([], 8), legacy.hw([], 8));
  assert.deepEqual(tsMod.rebaseCurveBetweenHandles([], 0, 0, 1, -1), legacy.cee([], 0, 0, 1, -1));
  assert.deepEqual(tsMod.normalizeDrawPoints([]), legacy.see([]));
  assert.deepEqual(tsMod.sanitizeTargetSlot(null, 64), legacy.A0(null, 64));

  for (let i = 0; i < 500; i++) {
    const v = pick(-2.5, 2.5);
    assert.equal(tsMod.clamp(v, -1.2, 1.4), legacy.Qr(v, -1.2, 1.4));
    assert.equal(tsMod.clamp01(v), legacy.To(v));
    assert.equal(tsMod.clampSigned(i % 19 === 0 ? Number.NaN : v), legacy.pn(i % 19 === 0 ? Number.NaN : v));
    assert.equal(tsMod.smoothstep(v), legacy.iee(v));
    const plotH = pick(10, 500);
    assert.equal(tsMod.projectY(v, plotH), legacy.FP(v, plotH));

    const len = 2 + Math.floor(pick(0, 30));
    const curve = Array.from({ length: len }, () => (rnd() < 0.05 ? Number.NaN : pick(-1.8, 1.8)));
    const targetLen = 2 + Math.floor(pick(0, 40));
    const lY = pick(-1.5, 1.5);
    const rY = pick(-1.5, 1.5);
    assert.deepEqual(tsMod.createLinearCurve(lY, rY, targetLen), legacy.G0(lY, rY, targetLen));
    const pos = pick(-2, len + 2);
    assert.equal(tsMod.sampleLinear(curve.map((x) => (Number.isFinite(x) ? x : 0)), pos), legacy.EP(curve.map((x) => (Number.isFinite(x) ? x : 0)), pos));
    assert.deepEqual(tsMod.resampleCurve(curve, targetLen), legacy.hw(curve, targetLen));

    // normalizeDrawPoints including reversed strokes & < 5e-4 dedup
    const ptCount = Math.floor(pick(0, 12));
    const pts = [];
    for (let k = 0; k < ptCount; k++) {
      const baseRatio = k === 0 ? pick(0, 1) : rnd() < 0.25 ? pts[k - 1].ratio + pick(-3e-4, 3e-4) : pick(-0.2, 1.2);
      pts.push({ ratio: baseRatio, value: pick(-1.5, 1.5) });
    }
    assert.deepEqual(tsMod.normalizeDrawPoints(pts), legacy.see(pts), `see parity failed at ${i}`);

    // rebaseCurveBetweenHandles & applyFluidSmoothing
    const nl = pick(-1.4, 1.4);
    const nr = pick(-1.4, 1.4);
    const cleanCurve = curve.map((x) => (Number.isFinite(x) ? x : 0));
    assert.deepEqual(
      tsMod.rebaseCurveBetweenHandles(cleanCurve, lY, rY, nl, nr),
      legacy.cee(cleanCurve, lY, rY, nl, nr),
      `cee parity failed at ${i}`
    );
    const fl = i % 7 === 0 ? 0 : pick(-0.1, 1.0);
    const hd = pick(0, 1.0);
    assert.deepEqual(
      tsMod.applyFluidSmoothing(cleanCurve, fl, hd),
      legacy.uee(cleanCurve, fl, hd),
      `uee parity failed at ${i}`
    );

    // syncEdgeHandles
    const fA = { edgeHandles: { left: 0, right: 0 }, deformation: { curve: [...cleanCurve] } };
    const fB = { edgeHandles: { left: 0, right: 0 }, deformation: { curve: [...cleanCurve] } };
    tsMod.syncEdgeHandles(fA);
    legacy.kF(fB);
    assert.deepEqual(fA, fB, `kF parity failed at ${i}`);

    // getLocalFieldCanvasMetrics
    const canvas = { width: Math.floor(pick(0, 1400)), height: Math.floor(pick(0, 600)) };
    assert.deepEqual(tsMod.getLocalFieldCanvasMetrics(canvas), legacy.PF(canvas));

    // legacyResolveLocalFieldCurve (run 80 full-resolution cases for speed + full warp coverage)
    if (i < 80) {
      const defRes = 4 + Math.floor(pick(0, 28));
      const legacyField = {
        edgeHandles: { left: pick(-1.2, 1.2), right: pick(-1.2, 1.2) },
        baseCurve: { kind: i % 2 === 0 ? 'linear' : 'smooth' },
        deformation: {
          resolution: defRes,
          interior: Array.from({ length: defRes }, () => pick(-0.9, 0.9)),
          xOffsets: Array.from({ length: defRes }, () => (rnd() < 0.08 ? Number.NaN : pick(-0.7, 0.7))),
        },
      };
      const outRes = Math.floor(pick(32, 600));
      assert.deepEqual(
        tsMod.legacyResolveLocalFieldCurve(legacyField, outRes),
        legacy.lee(legacyField, outRes),
        `lee parity failed at ${i}`
      );
    }

    // cloneTargetSlot / createDefaultTargetSlot / sanitizeTargetSlot
    const slotRes = 8 + Math.floor(pick(0, 32));
    const slot = {
      edgeHandles: { left: pick(-1.5, 1.5), right: pick(-1.5, 1.5) },
      deformation: {
        resolution: slotRes,
        curve: i % 9 === 0 ? [] : cleanCurve,
        interior: [...cleanCurve],
        xOffsets: new Array(cleanCurve.length).fill(0),
        smoothing: i % 6 === 0 ? Number.NaN : pick(-0.3, 1.3),
        seed: i % 4 === 0 ? undefined : Math.floor(pick(0, 99999)),
      },
    };
    assert.deepEqual(tsMod.cloneTargetSlot(slot), legacy.TP(slot));
    assert.deepEqual(tsMod.createDefaultTargetSlot(slotRes), legacy.LP(slotRes));
    assert.deepEqual(tsMod.sanitizeTargetSlot(slot, slotRes), legacy.A0(slot, slotRes), `A0 parity failed at ${i}`);
  }
});

test('TS-MOD-16 source-manifest ordering and consumer wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const tsIdx = manifest.indexOf('"src/ts/runtime/localFieldCurves.ts"');
  const consumerIdx = manifest.indexOf('"src/runtime/instrument/03_selection_and_recording_tools.js"');
  assert.ok(tsIdx > 0 && consumerIdx > tsIdx, 'localFieldCurves.ts must load BEFORE 03_selection_and_recording_tools.js');

  const tsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/localFieldCurves.ts'), 'utf8');
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/, 'runtime TS must have zero window.__* writes');

  const consumerSrc = fs.readFileSync(
    path.join(ROOT, 'src/runtime/instrument/03_selection_and_recording_tools.js'),
    'utf8'
  );
  for (const fnName of [
    'clamp',
    'clamp01',
    'clampSigned',
    'smoothstep',
    'createLinearCurve',
    'sampleLinear',
    'resampleCurve',
    'normalizeDrawPoints',
    'projectY',
    'legacyResolveLocalFieldCurve',
    'syncEdgeHandles',
    'rebaseCurveBetweenHandles',
    'applyFluidSmoothing',
    'getLocalFieldCanvasMetrics',
    'cloneTargetSlot',
    'createDefaultTargetSlot',
    'sanitizeTargetSlot',
  ]) {
    assert.ok(
      consumerSrc.includes(`__XenTs_localFieldCurves.${fnName}`),
      `03_selection_and_recording_tools.js must delegate to __XenTs_localFieldCurves.${fnName}`
    );
  }
});
