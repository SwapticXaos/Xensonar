/**
 * Live Room — Selection Tools, Quick Recording & Loop Capture Helpers
 *
 * Part of js-010-main-bundle. Handles playfield selection gestures, take capture
 * triggers, and material-bank save/export handoffs.
 */

const IP = { startRatio: 0.18, endRatio: 0.82 },
  SS = 360,
  RF = 64,
  CF = 512;
function Qr(e, t, n) {
  return Math.max(t, Math.min(n, e));
}
function To(e) {
  return Qr(e, 0, 1);
}
function pn(e) {
  return Qr(Number.isFinite(e) ? e : 0, -1, 1);
}
function iee(e) {
  const t = To(e);
  return t * t * (3 - 2 * t);
}
function G0(e, t, n) {
  return n <= 1
    ? [pn(e)]
    : new Array(n).fill(0).map((r, a) => {
        const o = a / Math.max(1, n - 1);
        return pn(e + (t - e) * o);
      });
}
function EP(e, t) {
  const n = e.length;
  if (!n) return 0;
  const r = Qr(t, 0, Math.max(0, n - 1)),
    a = Math.floor(r),
    o = Math.min(n - 1, a + 1),
    i = r - a;
  return (e[a] ?? 0) * (1 - i) + (e[o] ?? 0) * i;
}
function hw(e, t) {
  const n = Math.max(2, t);
  return e.length
    ? e.length === n
      ? e.map((r) => pn(r))
      : new Array(n).fill(0).map((r, a) => {
          const i = (n <= 1 ? 0 : a / Math.max(1, n - 1)) * Math.max(0, e.length - 1);
          return pn(EP(e, i));
        })
    : G0(0, 0, n);
}
function see(e) {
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
}
function FP(e, t) {
  return ((1 - pn(e)) / 2) * t;
}
function lee(e, t) {
  const n = Math.max(RF, Math.min(CF, Math.round(t || SS))),
    r = e.edgeHandles ?? { left: 0, right: 0 },
    a = e.baseCurve?.kind === "linear" ? "linear" : "smooth",
    o = e.deformation ?? { resolution: n, interior: [], xOffsets: [] },
    i = Math.max(2, Math.round(o.resolution || n)),
    s = new Array(i).fill(0).map((A, M) => (M === 0 || M === i - 1 ? 0 : pn(o.interior?.[M] ?? 0))),
    l = new Array(i)
      .fill(0)
      .map((A, M) =>
        M === 0 || M === i - 1
          ? 0
          : Qr(Number.isFinite(o.xOffsets?.[M]) ? Number(o.xOffsets?.[M]) : 0, -0.42, 0.42)
      ),
    c = new Array(n).fill(0).map((A, M) => (n <= 1 ? 0 : M / Math.max(1, n - 1))),
    d = c.map((A) => {
      const M = a === "smooth" ? iee(A) : A;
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
  ((g[0] = 0), (g[n - 1] = 1));
  for (let A = 1; A < n - 1; A += 1) g[A] = Math.max(g[A] ?? 0, (g[A - 1] ?? 0) + b);
  g[n - 1] = 1;
  for (let A = n - 2; A >= 1; A -= 1) g[A] = Math.min(g[A] ?? 1, (g[A + 1] ?? 1) - b);
  const y = d.map((A, M) =>
      M === 0 ? pn(r.left ?? 0) : M === n - 1 ? pn(r.right ?? 0) : pn(A + (p[M] ?? 0))
    ),
    x = new Array(n).fill(0).map((A, M) => {
      const v = c[M] ?? 0;
      let w = 0;
      for (; w < g.length - 2 && v > (g[w + 1] ?? 1);) w += 1;
      const R = g[w] ?? 0,
        k = g[Math.min(g.length - 1, w + 1)] ?? R,
        I = y[w] ?? 0,
        E = y[Math.min(y.length - 1, w + 1)] ?? I,
        F = Math.max(1e-6, k - R),
        L = To((v - R) / F);
      return pn(I + (E - I) * L);
    });
  return hw(x, n);
}
function kF(e) {
  const t = e.deformation.curve;
  ((e.edgeHandles.left = pn(t[0] ?? 0)), (e.edgeHandles.right = pn(t[t.length - 1] ?? 0)));
}
function cee(e, t, n, r, a) {
  const o = e.length;
  if (!o) return [];
  const i = G0(t, n, o),
    s = G0(r, a, o),
    l = new Array(o).fill(0).map((c, d) => {
      const p = (e[d] ?? 0) - (i[d] ?? 0);
      return pn((s[d] ?? 0) + p);
    });
  return ((l[0] = pn(r)), (l[o - 1] = pn(a)), l);
}
function H5(e, t, n) {
  const r = ai(e),
    a = lh(r),
    o = pn(t === "left" ? n : a.edgeHandles.left),
    i = pn(t === "right" ? n : a.edgeHandles.right);
  return (
    (a.deformation.curve = cee(a.deformation.curve, a.edgeHandles.left, a.edgeHandles.right, o, i)),
    (a.deformation.interior = [...a.deformation.curve]),
    (a.edgeHandles = { left: o, right: i }),
    ai(a)
  );
}
function uee(e, t, n) {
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
}
function A1(e, t, n) {
  if (!(!t.length || !n.length)) {
    (e.beginPath(), e.moveTo(t[0] ?? 0, n[0] ?? 0));
    for (let r = 1; r < Math.min(t.length, n.length); r += 1) e.lineTo(t[r] ?? 0, n[r] ?? 0);
  }
}
function PF(e) {
  const r = Math.max(1, e.width - 36),
    a = Math.max(1, e.height - 32),
    o = 16 + a * 0.5,
    i = a * 0.5;
  return { padX: 18, padY: 16, usableW: r, usableH: a, midY: o, ampH: i };
}
function TP(e) {
  return {
    edgeHandles: { ...e.edgeHandles },
    deformation: {
      ...e.deformation,
      curve: [...e.deformation.curve],
      interior: [...e.deformation.interior],
      xOffsets: [...e.deformation.xOffsets]
    }
  };
}
function LP(e = SS) {
  const t = G0(0, 0, e);
  return {
    edgeHandles: { left: 0, right: 0 },
    deformation: {
      resolution: e,
      curve: t,
      interior: [...t],
      xOffsets: new Array(e).fill(0),
      smoothing: 0.42
    }
  };
}
function A0(e, t) {
  const n = e ? TP(e) : LP(t),
    r =
      Array.isArray(n.deformation?.curve) && n.deformation.curve.length
        ? n.deformation.curve
        : G0(n.edgeHandles?.left ?? 0, n.edgeHandles?.right ?? 0, t),
    a = hw(r, t);
  return (
    (a[0] = pn(a[0] ?? n.edgeHandles?.left ?? 0)),
    (a[a.length - 1] = pn(a[a.length - 1] ?? n.edgeHandles?.right ?? 0)),
    {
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
        seed: Number.isFinite(n.deformation?.seed) ? Number(n.deformation.seed) : void 0
      }
    }
  );
}
function Dx() {
  const e = SS,
    t = LP(e),
    n = LP(e);
  return {
    id:
      typeof crypto < "u" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `local-field-${Date.now()}`,
    geometryKind: "linear-strip",
    interpreterKind: "dynamic-fade",
    enabled: !0,
    bypassed: !1,
    referenceLevel: 0,
    range: { ...IP },
    edgeHandles: { ...t.edgeHandles },
    baseCurve: { kind: "linear" },
    deformation: {
      ...t.deformation,
      curve: [...t.deformation.curve],
      interior: [...t.deformation.interior],
      xOffsets: [...t.deformation.xOffsets]
    },
    targetSlots: { "dynamic-fade": t, "pitch-elastic": n }
  };
}
function lh(e) {
  return {
    ...e,
    range: { ...e.range },
    edgeHandles: { ...e.edgeHandles },
    baseCurve: { ...e.baseCurve },
    deformation: {
      ...e.deformation,
      curve: [...e.deformation.curve],
      interior: [...e.deformation.interior],
      xOffsets: [...e.deformation.xOffsets]
    },
    targetSlots: e.targetSlots
      ? {
          "dynamic-fade": e.targetSlots["dynamic-fade"]
            ? TP(e.targetSlots["dynamic-fade"])
            : void 0,
          "pitch-elastic": e.targetSlots["pitch-elastic"]
            ? TP(e.targetSlots["pitch-elastic"])
            : void 0
        }
      : void 0
  };
}
function ai(e) {
  const t = e ? lh(e) : Dx(),
    n = t.interpreterKind === "pitch-elastic" ? "pitch-elastic" : "dynamic-fade",
    r = Math.max(RF, Math.min(CF, Math.round(t.deformation?.resolution || SS)));
  let a = To(t.range?.startRatio ?? IP.startRatio),
    o = To(t.range?.endRatio ?? IP.endRatio);
  if (o < a + 0.05) {
    const g = (a + o) * 0.5;
    ((a = To(g - 0.025)),
      (o = To(g + 0.025)),
      o < a + 0.05 && ((a = To(Math.min(a, 0.95))), (o = To(Math.max(o, a + 0.05)))));
  }
  const i =
      Array.isArray(t.deformation?.curve) && t.deformation.curve.length
        ? t.deformation.curve
        : lee(t, r),
    s = hw(i, r);
  ((s[0] = pn(s[0] ?? t.edgeHandles?.left ?? 0)),
    (s[s.length - 1] = pn(s[s.length - 1] ?? t.edgeHandles?.right ?? 0)));
  const l = A0(
      {
        edgeHandles: {
          left: pn(t.edgeHandles?.left ?? s[0] ?? 0),
          right: pn(t.edgeHandles?.right ?? s[s.length - 1] ?? 0)
        },
        deformation: {
          resolution: r,
          curve: s,
          interior: [...s],
          xOffsets: new Array(r).fill(0),
          smoothing: Qr(
            Number.isFinite(t.deformation?.smoothing) ? Number(t.deformation.smoothing) : 0.42,
            0,
            1
          ),
          seed: Number.isFinite(t.deformation?.seed) ? Number(t.deformation.seed) : void 0
        }
      },
      r
    ),
    c = t.targetSlots ?? {},
    d = A0(n === "dynamic-fade" ? l : c["dynamic-fade"], r),
    p = A0(n === "pitch-elastic" ? l : c["pitch-elastic"], r),
    f = n === "pitch-elastic" ? p : d,
    b = {
      id: t.id || Dx().id,
      geometryKind: "linear-strip",
      interpreterKind: n,
      enabled: t.enabled !== !1,
      bypassed: !!t.bypassed,
      referenceLevel: 0,
      range: { startRatio: a, endRatio: o },
      edgeHandles: { ...f.edgeHandles },
      baseCurve: { kind: t.baseCurve?.kind === "smooth" ? "smooth" : "linear" },
      deformation: {
        ...f.deformation,
        curve: [...f.deformation.curve],
        interior: [...f.deformation.interior],
        xOffsets: [...f.deformation.xOffsets]
      },
      targetSlots: { "dynamic-fade": d, "pitch-elastic": p }
    };
  return (kF(b), b);
}
function Zr(e) {
  return ai(e);
}
function Yf(e, t) {
  const n = ai(e);
  if (n.interpreterKind === t) return n;
  const r = n.deformation.resolution,
    a = n.interpreterKind === "pitch-elastic" ? "pitch-elastic" : "dynamic-fade",
    o = A0({ edgeHandles: n.edgeHandles, deformation: n.deformation }, r),
    i = A0(n.targetSlots?.[t], r),
    s = lh(n);
  return (
    (s.targetSlots = { ...(n.targetSlots ?? {}), [a]: o, [t]: i }),
    (s.interpreterKind = t),
    (s.edgeHandles = { ...i.edgeHandles }),
    (s.deformation = {
      ...i.deformation,
      curve: [...i.deformation.curve],
      interior: [...i.deformation.interior],
      xOffsets: [...i.deformation.xOffsets]
    }),
    ai(s)
  );
}
function V5(e, t) {
  const n = ai(e),
    r = n.deformation.resolution,
    a = Dx(),
    o = A0(a.targetSlots?.[t], r),
    i = lh(n);
  return (
    (i.targetSlots = { ...(n.targetSlots ?? {}), [t]: o }),
    n.interpreterKind === t &&
      ((i.edgeHandles = { ...o.edgeHandles }),
      (i.deformation = {
        ...o.deformation,
        curve: [...o.deformation.curve],
        interior: [...o.deformation.interior],
        xOffsets: [...o.deformation.xOffsets]
      })),
    ai(i)
  );
}
function $p(e, t) {
  return Yf(e, t);
}
function gc(e, t = e.deformation.resolution) {
  const n = ai(e),
    r = Math.max(RF, Math.min(CF, Math.round(t || n.deformation.resolution || SS))),
    a = hw(n.deformation.curve, r),
    o = G0(a[0] ?? 0, a[a.length - 1] ?? 0, r),
    i = new Array(r).fill(0).map((l, c) => (r <= 1 ? 0 : c / Math.max(1, r - 1))),
    s = [...a];
  return { base: o, resolved: a, polylineX: i, polylineY: s };
}
function dee(e, t, n) {
  const r = $p(e, t);
  return gc(r, n);
}
function W5(e, t, n, r, a) {
  const o = ai(e),
    i = lh(o),
    s = i.deformation.curve.length,
    l = Qr(Math.round(t), 0, Math.max(0, s - 1)),
    c = Qr(Math.round(n), 0, Math.max(0, s - 1)),
    d = Math.max(1, Math.abs(c - l));
  for (let p = 0; p <= d; p += 1) {
    const f = p / d,
      b = Math.round(l + (c - l) * f),
      g = pn(r + (a - r) * f);
    i.deformation.curve[b] = g;
  }
  return ((i.deformation.interior = [...i.deformation.curve]), kF(i), ai(i));
}
function mee(e, t, n) {
  const r = ai(e),
    a = lh(r),
    o = [...a.deformation.curve],
    i = o.length,
    s = To(n.focusRatio),
    l = pn(n.focusValue),
    c = Qr(n.radiusPx, 12, Math.max(12, Math.max(n.plotWidth, n.plotHeight))),
    d = Qr(n.intensity, 0.02, 1),
    p = Qr(n.hardness, 0, 1),
    f = Qr(n.fluidity, 0, 1),
    b = Qr(n.deltaValue, -2, 2),
    g = Qr(Number.isFinite(n.deltaRatio) ? Number(n.deltaRatio) : 0, -1, 1) * Math.max(1, i - 1),
    y = Math.max(1, n.plotWidth),
    x = Math.max(1, n.plotHeight),
    A = s * y,
    M = FP(l, x),
    v = 1.35 + p * 4.4,
    w = [...o],
    R = new Array(i).fill(0),
    k = Math.max(c * 1.18, x * (0.16 + f * 0.12));
  for (let O = 0; O < i; O += 1) {
    const T = (O / Math.max(1, i - 1)) * y,
      _ = FP(o[O] ?? 0, x),
      G = Math.abs(T - A) / Math.max(1, c);
    if (G > 1) continue;
    const j = Math.abs(_ - M) / Math.max(1, k),
      N = Qr(G * 0.82 + Math.min(1, j) * 0.18, 0, 1),
      W = Math.pow(1 - N, v),
      V = p > 0.7 && G < 0.24 ? (p - 0.7) * 0.28 : 0,
      U = Qr(W + V, 0, 1);
    ((R[O] = U), (w[O] = pn((o[O] ?? 0) + b * d * U)));
  }
  const I = new Array(i).fill(0),
    E = 1.65 + (1 - f) * 2.15 + p * 0.95;
  for (let O = 0; O < i; O += 1) {
    const T = R[O] ?? 0;
    T <= 1e-4 || (I[O] = g * T * E * d);
  }
  if (f > 0.26) {
    const O = f > 0.68 ? 2 : 1,
      T = f * 0.38;
    for (let _ = 0; _ < O; _ += 1) {
      const G = [...I];
      for (let j = 1; j < i - 1; j += 1) {
        const N = ((G[j - 1] ?? 0) + (G[j + 1] ?? 0)) * 0.5;
        I[j] = (G[j] ?? 0) * (1 - T) + N * T;
      }
    }
  }
  const F = [...w],
    L = Qr((1 - f) * 0.82 + p * 0.28, 0, 1);
  for (let O = 0; O < i; O += 1) {
    const T = Qr(O - (I[O] ?? 0), 0, i - 1),
      _ = Math.floor(T),
      G = Math.min(i - 1, _ + 1),
      j = T - _,
      N = (w[_] ?? 0) * (1 - j) + (w[G] ?? 0) * j,
      W = w[Math.round(T)] ?? N;
    F[O] = pn(N * (1 - L) + W * L);
  }
  for (let O = 0; O < i; O += 1) {
    const T = Math.abs(I[O] ?? 0),
      _ = Qr(T / 3.8, 0, 1),
      G = Qr(Math.max(R[O] ?? 0, _) * (0.45 + d * 0.7), 0, 1);
    w[O] = pn((w[O] ?? 0) * (1 - G) + (F[O] ?? 0) * G);
  }
  const B = uee(w, f, p);
  return (
    (a.deformation.curve = B),
    (a.deformation.interior = [...B]),
    (a.deformation.xOffsets = I.map((O, T) =>
      T === 0 || T === i - 1 ? 0 : Qr(O / Math.max(1, i - 1), -0.42, 0.42)
    )),
    kF(a),
    ai(a)
  );
}
function pee(e) {
  const {
      canvas: t,
      field: n,
      brushPreview: r,
      drawPreview: a,
      volumeScale: __volumeScale = false,
      showGrid: __showGrid = true
    } = e,
    o = t.getContext("2d");
  if (!o) return;
  const i = t.width,
    s = t.height,
    { padX: l, padY: c, usableW: d, usableH: p, midY: f } = PF(t);
  (o.clearRect(0, 0, i, s), (o.fillStyle = "#020617"), o.fillRect(0, 0, i, s));
  const b = o.createLinearGradient(0, 0, 0, s);
  (b.addColorStop(0, "rgba(217,70,239,0.08)"),
    b.addColorStop(1, "rgba(59,130,246,0.08)"),
    (o.fillStyle = b),
    o.fillRect(0, 0, i, s));
  for (let k = 0; k <= 6; k += 1) {
    if (!__showGrid && k !== 3) continue;
    const I = k / 6,
      E = c + I * p;
    ((o.strokeStyle = k === 3 ? "rgba(250,204,21,0.82)" : "rgba(148,163,184,0.14)"),
      (o.lineWidth = k === 3 ? 1.7 : 1),
      o.beginPath(),
      o.moveTo(l, E + 0.5),
      o.lineTo(i - l, E + 0.5),
      o.stroke());
  }
  for (let k = 0; k <= 12 && __showGrid; k += 1) {
    const I = k / 12,
      E = l + I * d;
    ((o.strokeStyle = "rgba(96,165,250,0.1)"),
      (o.lineWidth = 1),
      o.beginPath(),
      o.moveTo(E + 0.5, c),
      o.lineTo(E + 0.5, s - c),
      o.stroke());
  }
  const g = gc(n, n.deformation.resolution),
    y = (k) => l + k * d,
    x = (k) => c + FP(k, p),
    A = g.base.map((k, I) => y(I / Math.max(1, g.base.length - 1))),
    M = g.base.map((k) => x(k)),
    v = g.polylineX.map((k) => y(k)),
    w = g.polylineY.map((k) => x(k));
  if (a && a.points.length > 1) {
    const k = see(a.points),
      I = k.map((F) => y(F.ratio)),
      E = k.map((F) => x(F.value));
    (o.save(),
      (o.strokeStyle = a.pointerDown ? "rgba(250,204,21,0.98)" : "rgba(250,204,21,0.72)"),
      (o.lineWidth = a.pointerDown ? 2.4 : 1.8),
      (o.lineJoin = "round"),
      (o.lineCap = "round"),
      A1(o, I, E),
      o.stroke(),
      o.restore());
  }
  if (r) {
    const k = y(To(r.ratio)),
      I = x(r.value),
      E = Math.max(12, r.radiusPx);
    (o.save(),
      (o.strokeStyle = r.pointerDown ? "rgba(244,114,182,0.96)" : "rgba(244,114,182,0.52)"),
      (o.lineWidth = r.pointerDown ? 1.8 : 1.2),
      o.setLineDash([6, 5]),
      o.beginPath(),
      o.arc(k, I, E, 0, Math.PI * 2),
      o.stroke(),
      o.setLineDash([]),
      (o.strokeStyle = "rgba(244,114,182,0.28)"),
      o.beginPath(),
      o.moveTo(k + 0.5, c),
      o.lineTo(k + 0.5, s - c),
      o.stroke(),
      (o.fillStyle = "rgba(244,114,182,0.92)"),
      o.beginPath(),
      o.arc(k, I, r.pointerDown ? 4 : 3, 0, Math.PI * 2),
      o.fill(),
      o.restore());
  }
  (o.save(),
    (o.strokeStyle = "rgba(148,163,184,0.42)"),
    (o.lineWidth = 1.1),
    A1(o, A, M),
    o.stroke(),
    o.restore(),
    o.save(),
    (o.strokeStyle = "rgba(244,114,182,0.24)"),
    (o.lineWidth = 5.8),
    (o.lineJoin = "round"),
    (o.lineCap = "round"),
    A1(o, v, w),
    o.stroke(),
    o.restore(),
    o.save(),
    (o.strokeStyle = "rgba(244,114,182,0.98)"),
    (o.lineWidth = 2.2),
    (o.lineJoin = "round"),
    (o.lineCap = "round"),
    A1(o, v, w),
    o.stroke(),
    o.restore());
  const R = (k, I, E) => {
    const F = y(k),
      L = x(I),
      B = 9;
    ((o.fillStyle = "rgba(244,114,182,0.98)"),
      (o.strokeStyle = "rgba(255,255,255,0.92)"),
      (o.lineWidth = 1),
      o.beginPath(),
      E === "left"
        ? (o.moveTo(F + B, L), o.lineTo(F, L - B * 0.72), o.lineTo(F, L + B * 0.72))
        : (o.moveTo(F - B, L), o.lineTo(F, L - B * 0.72), o.lineTo(F, L + B * 0.72)),
      o.closePath(),
      o.fill(),
      o.stroke());
  };
  (R(0, n.edgeHandles.left, "left"),
    R(1, n.edgeHandles.right, "right"),
    (o.fillStyle = "rgba(248,250,252,0.78)"),
    (o.font = "11px sans-serif"),
    o.fillText(__volumeScale ? "1×" : "Null-Linie", l + 8, f - 6),
    __volumeScale && (o.fillText("0", l + 8, s - c - 4), o.fillText("1.95×", l + 8, c + 13)));
}
function IF(e) {
  const t = pn(e);
  return Qr(1 + t * 0.95, 0, 2);
}
function vS(e) {
  return pn(e) * 12;
}
const hee = "xensonar-melodic-samples",
  by = "samples",
  fee = 3;
let Mf = null;
const BP = new Map();
function gee() {
  return typeof window > "u" || !("indexedDB" in window)
    ? Promise.reject(new Error("IndexedDB not available"))
    : Mf ||
        ((Mf = new Promise((e, t) => {
          const n = window.indexedDB.open(hee, fee);
          ((n.onupgradeneeded = (r) => {
            const a = n.result;
            a.objectStoreNames.contains(by) || a.createObjectStore(by, { keyPath: "id" });
            const o = n.transaction;
            if (o) {
              const i = o.objectStore(by);
              if (r.oldVersion < 3) {
                const s = i.openCursor();
                s.onsuccess = () => {
                  const l = s.result;
                  if (!l) return;
                  const c = l.value;
                  (typeof c.tempoPitchLinked != "boolean" && (c.tempoPitchLinked = !0),
                    "playbackDurationSec" in c || (c.playbackDurationSec = null),
                    "baseHzSource" in c || (c.baseHzSource = c.baseHz != null ? "estimated" : null),
                    "volumeEnvelope" in c || (c.volumeEnvelope = null),
                    "pitchEnvelope" in c || (c.pitchEnvelope = null),
                    l.update(c),
                    l.continue());
                };
              }
            }
          }),
            (n.onblocked = () => {
              oee({
                kind: "upgrade_blocked",
                message:
                  "Sample database is waiting for an upgrade: please close older Xensonar tabs and try again shortly."
              });
            }),
            (n.onsuccess = () => {
              const r = n.result;
              ((r.onversionchange = () => {
                try {
                  r.close();
                } catch {}
                Mf = null;
              }),
                e(r));
            }),
            (n.onerror = () => {
              ((Mf = null), t(n.error ?? new Error("IndexedDB open failed")));
            }));
        })),
        Mf);
}
function AS(e) {
  return gee().then((t) => t.transaction(by, e).objectStore(by));
}
function kj(e) {
  const t = Math.min(e.length, Math.floor(e.sampleRate * 1.5)),
    n = new Float32Array(t),
    r = Math.max(1, e.numberOfChannels);
  for (let a = 0; a < r; a += 1) {
    const o = e.getChannelData(a);
    for (let i = 0; i < t; i += 1) n[i] += o[i] / r;
  }
  return n;
}
function bee(e, t) {
  const n = e.length;
  if (n < 32) return null;
  let r = 0;
  for (let f = 0; f < n; f += 1) r += e[f] * e[f];
  if (((r = Math.sqrt(r / n)), r < 0.01)) return null;
  let a = 0,
    o = n - 1;
  for (; a < n && Math.abs(e[a]) < 0.02;) a += 1;
  for (; o > a && Math.abs(e[o]) < 0.02;) o -= 1;
  const i = e.slice(a, o + 1);
  if (i.length < 32) return null;
  const s = Math.max(8, Math.floor(t / 1200)),
    l = Math.min(i.length - 1, Math.ceil(t / 40));
  let c = -1,
    d = -1 / 0;
  for (let f = s; f <= l; f += 1) {
    let b = 0;
    for (let g = 0; g < i.length - f; g += 1) b += i[g] * i[g + f];
    b > d && ((d = b), (c = f));
  }
  if (c <= 0) return null;
  const p = t / c;
  return !Number.isFinite(p) || p < 30 || p > 4e3 ? null : p;
}
function yee(e) {
  const t = kj(e),
    n = 1 << Math.min(15, Math.max(11, Math.floor(Math.log2(t.length)))),
    r = t.slice(0, n);
  if (r.length < 1024) return null;
  let a = -1,
    o = 0;
  const s = e.sampleRate / 2 / (r.length / 2);
  for (let l = 1; l < r.length / 2; l += 1) {
    const c = l * s;
    if (c < 30 || c > 4e3) continue;
    let d = 0,
      p = 0;
    for (let b = 0; b < r.length; b += 1) {
      const g = (2 * Math.PI * l * b) / r.length;
      ((d += r[b] * Math.cos(g)), (p -= r[b] * Math.sin(g)));
    }
    const f = d * d + p * p;
    f > o && ((o = f), (a = l));
  }
  return a > 0 ? a * s : null;
}
function Xp(e) {
  return e.baseHz == null
    ? "estimated pitch base not yet determined"
    : e.baseHzSource === "manual"
      ? `gesetzter Pitchanker ${e.baseHz.toFixed(1)} Hz`
      : `estimated pitch base ${e.baseHz.toFixed(1)} Hz`;
}
function ms(e, t) {
  if (!e) return null;
  const n = Zr(e);
  return ((n.interpreterKind = t), ai(n));
}
function fw(e) {
  return {
    id: e.id,
    name: e.name,
    baseHz: e.baseHz,
    baseHzSource: e.baseHzSource ?? (e.baseHz != null ? "estimated" : null),
    durationSec: e.durationSec,
    createdAt: e.createdAt,
    sizeBytes: e.sizeBytes,
    tempoPitchLinked: e.tempoPitchLinked,
    playbackDurationSec: e.playbackDurationSec,
    volumeEnvelope: ms(e.volumeEnvelope ?? null, "dynamic-fade"),
    pitchEnvelope: ms(e.pitchEnvelope ?? null, "pitch-elastic"),
    origin: e.origin ?? "browserLocal",
    sourcePackageId: e.sourcePackageId ?? null,
    syncState: e.syncState ?? "localOnly",
    contentHash: e.contentHash ?? null
  };
}
function Pj() {
  return `sample-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
} /* STORAGE04: request success is not transaction commit. Wait for complete or reject. */
async function EF(e) {
  __xenM6Invalidate();
  const store = await AS("readwrite"),
    tx = store.transaction;
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("Failed to commit melodic sample"));
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save melodic sample"));
    try {
      const request = store.put(e);
      request.onerror = () => reject(request.error ?? new Error("Failed to save melodic sample"));
    } catch (error) {
      reject(error);
    }
  });
  __xenM6Invalidate(true);
}
async function Ij(e, t) {
  const n = await vee(e),
    r = t.createdAt ?? Date.now(),
    a = {
      id: Pj(),
      name: t.name,
      baseHz: n.baseHz,
      baseHzSource: n.baseHz != null ? "estimated" : null,
      durationSec: n.durationSec,
      createdAt: r,
      sizeBytes: t.sizeBytes ?? e.size,
      tempoPitchLinked: !0,
      playbackDurationSec: null,
      volumeEnvelope: null,
      pitchEnvelope: null,
      origin: "browserLocal",
      sourcePackageId: null,
      syncState: "localOnly",
      contentHash: null,
      blob: e
    };
  return (await EF(a), pw({ reason: "save", sampleId: a.id, name: a.name }), fw(a));
}
async function See(e) {
  if (globalThis.__XenAudioDecode?.decode)
    return await globalThis.__XenAudioDecode.decode(e, {
      name: e?.name || "",
      type: e?.type || ""
    });
  const t = window.AudioContext || window.webkitAudioContext;
  if (!t) throw new Error("AudioContext not available");
  const n = new t();
  try {
    const r = await e.arrayBuffer();
    return await n.decodeAudioData(r);
  } finally {
    n.close().catch(() => {});
  }
}
async function vee(e) {
  const t = await See(e),
    n = kj(t),
    r = bee(n, t.sampleRate),
    a = r ? null : yee(t);
  return { baseHz: r ?? a ?? null, durationSec: t.duration };
} /* P9/M6: non-authoritative metadata sidecar. Canonical sample database remains v3.
   The sidecar never stores PCM/Blobs and is not trusted across launches without
   re-reading canonical records, because older standalone HTMLs can still write v3. */
const __xenM6Meta = { epoch: 0, cache: null, pending: null, saveTimer: 0, sidecarOpen: null };
function __xenM6Clone(rows) {
  return typeof structuredClone === "function"
    ? structuredClone(rows)
    : JSON.parse(JSON.stringify(rows));
}
function __xenM6Invalidate(notify = false) {
  __xenM6EnsureListeners();
  __xenM6Meta.epoch++;
  __xenM6Meta.cache = null;
  __xenM6Meta.pending = null;
  if (__xenM6Meta.saveTimer) {
    clearTimeout(__xenM6Meta.saveTimer);
    __xenM6Meta.saveTimer = 0;
  }
  if (notify && __xenM6Channel) {
    try {
      __xenM6Channel.postMessage("changed");
    } catch {}
  }
}
let __xenM6Channel = null,
  __xenM6ListenersReady = false;
function __xenM6EnsureListeners() {
  if (__xenM6ListenersReady) return;
  __xenM6ListenersReady = true;
  if (typeof BroadcastChannel === "function") {
    try {
      __xenM6Channel = new BroadcastChannel("xensonar-melodic-m6-change");
      __xenM6Channel.onmessage = () => __xenM6Invalidate();
    } catch {}
  }
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) __xenM6Invalidate();
    });
  if (typeof window !== "undefined") window.addEventListener("focus", () => __xenM6Invalidate());
}
function __xenM6OpenSidecar() {
  if (__xenM6Meta.sidecarOpen) return __xenM6Meta.sidecarOpen;
  const attempt = new Promise((resolve, reject) => {
    const req = window.indexedDB.open("xensonar-melodic-metadata-m6", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("entries"))
        db.createObjectStore("entries", { keyPath: "id" });
      if (!db.objectStoreNames.contains("control"))
        db.createObjectStore("control", { keyPath: "id" });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {}
        __xenM6Meta.sidecarOpen = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error("metadata-sidecar unavailable"));
    req.onblocked = () => reject(new Error("metadata-sidecar blocked"));
  });
  __xenM6Meta.sidecarOpen = attempt.catch((err) => {
    __xenM6Meta.sidecarOpen = null;
    throw err;
  });
  return __xenM6Meta.sidecarOpen;
}
function __xenM6SidecarTransaction(db, stores, apply) {
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(stores, "readwrite");
      apply(tx);
    } catch (e) {
      reject(e);
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("metadata-sidecar write failed"));
    tx.onabort = () => reject(tx.error ?? new Error("metadata-sidecar transaction aborted"));
  });
}
async function __xenM6PersistMetadata(rows, epoch) {
  if (epoch !== __xenM6Meta.epoch || (typeof document !== "undefined" && document.hidden)) return;
  try {
    const db = await __xenM6OpenSidecar();
    if (epoch !== __xenM6Meta.epoch) return;
    // A previous interrupted build never becomes authoritative: mark "building" first.
    await __xenM6SidecarTransaction(db, ["entries", "control"], (tx) => {
      tx.objectStore("control").put({ id: "snapshot", state: "building", count: 0 });
      tx.objectStore("entries").clear();
    });
    for (let i = 0; i < rows.length; i += 32) {
      if (epoch !== __xenM6Meta.epoch || (typeof document !== "undefined" && document.hidden))
        return;
      await __xenM6SidecarTransaction(db, ["entries"], (tx) => {
        const store = tx.objectStore("entries");
        for (const row of rows.slice(i, i + 32)) store.put(row);
      });
      // Yield between batches: never build a large library index in one main-thread task.
      if (i + 32 < rows.length) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (epoch !== __xenM6Meta.epoch) return;
    await __xenM6SidecarTransaction(db, ["control"], (tx) => {
      tx.objectStore("control").put({
        id: "snapshot",
        state: "complete",
        count: rows.length,
        schema: 1,
        createdAt: Date.now()
      });
    });
  } catch {
    // Sidecar is an optional optimization. Original samples are never changed.
  }
}
function __xenM6QueueMetadata(rows, epoch) {
  if (__xenM6Meta.saveTimer) clearTimeout(__xenM6Meta.saveTimer);
  __xenM6Meta.saveTimer = setTimeout(() => {
    __xenM6Meta.saveTimer = 0;
    if (epoch === __xenM6Meta.epoch) void __xenM6PersistMetadata(rows, epoch);
  }, 1800);
}
async function __xenM6CanonicalList() {
  const store = await AS("readonly");
  return new Promise((resolve, reject) => {
    const items = [],
      req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) {
        items.sort((a, b) => a.name.localeCompare(b.name));
        resolve(items);
        return;
      }
      try {
        items.push(fw(cursor.value));
        cursor.continue();
      } catch (e) {
        reject(e);
      }
    };
    req.onerror = () => reject(req.error ?? new Error("Failed to list melodic samples"));
  });
}
/* Canonical first read per active browser tab. Within that tab, only metadata is cached.
   Do NOT use previous-run sidecar rows as an authoritative listing: v3-era HTMLs may
   have changed sample records without publishing index invalidations. */
async function gs() {
  __xenM6EnsureListeners();
  const epoch = __xenM6Meta.epoch;
  if (__xenM6Meta.cache?.epoch === epoch) return __xenM6Clone(__xenM6Meta.cache.rows);
  let pending = __xenM6Meta.pending;
  if (!pending || pending.epoch !== epoch) {
    pending = { epoch, promise: __xenM6CanonicalList() };
    __xenM6Meta.pending = pending;
  }
  try {
    const rows = await pending.promise;
    if (epoch === __xenM6Meta.epoch && __xenM6Meta.pending === pending) {
      __xenM6Meta.cache = { epoch, rows };
      __xenM6QueueMetadata(rows, epoch);
    }
    return __xenM6Clone(rows);
  } catch {
    return [];
  } finally {
    if (__xenM6Meta.pending === pending) __xenM6Meta.pending = null;
  }
}
/* xen-lazy:canonical */
async function xS(e, t) {
  return Ij(t, { name: e });
}
async function xee(e, t) {
  const n = {
    id: t.replaceSampleId ?? Pj(),
    name: t.name,
    baseHz: Object.prototype.hasOwnProperty.call(t, "baseHz") ? (t.baseHz ?? null) : null,
    baseHzSource: Object.prototype.hasOwnProperty.call(t, "baseHzSource")
      ? (t.baseHzSource ?? null)
      : Object.prototype.hasOwnProperty.call(t, "baseHz") && t.baseHz != null
        ? "estimated"
        : null,
    durationSec: t.durationSec,
    createdAt: t.createdAt ?? Date.now(),
    sizeBytes: t.sizeBytes ?? e.size,
    tempoPitchLinked: t.tempoPitchLinked ?? !0,
    playbackDurationSec: t.playbackDurationSec ?? null,
    volumeEnvelope: ms(t.volumeEnvelope ?? null, "dynamic-fade"),
    pitchEnvelope: ms(t.pitchEnvelope ?? null, "pitch-elastic"),
    origin: "importedPackage",
    sourcePackageId: t.sourcePackageId ?? null,
    syncState: "imported",
    contentHash: t.contentHash ?? null,
    blob: e
  };
  return (await EF(n), pw({ reason: "save", sampleId: n.id, name: n.name }), fw(n));
} /* STORAGE04: use the existing strict, transaction-complete, donor-safe owner. */
async function DP(e) {
  return __xenP24SampleDeleteStrict(e);
}
async function gw(e) {
  try {
    const t = await AS("readonly");
    return await new Promise((n, r) => {
      const a = t.get(e);
      ((a.onsuccess = () => {
        const o = a.result;
        n(o?.blob ?? null);
      }),
        (a.onerror = () => r(a.error ?? new Error("Failed to load melodic sample blob"))));
    });
  } catch {
    return null;
  }
}
async function mg(e, t) {
  __xenM6Invalidate();
  const store = await AS("readwrite");
  let updated;
  await new Promise((resolve, reject) => {
    const tx = store.transaction;
    if (!tx) {
      reject(new Error("Sample update transaction unavailable"));
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("Sample update transaction aborted"));
    tx.onerror = () => reject(tx.error ?? new Error("Sample update transaction failed"));
    try {
      const request = store.get(e);
      request.onerror = () => reject(request.error ?? new Error("Sample update read failed"));
      request.onsuccess = () => {
        try {
          const r = request.result;
          if (!r) {
            const missing = new Error("Sample update target does not exist");
            try {
              tx.abort();
            } catch {}
            reject(missing);
            return;
          }
          updated = {
            ...r,
            name: (Object.prototype.hasOwnProperty.call(t, "name") && t.name?.trim()) || r.name,
            baseHz: Object.prototype.hasOwnProperty.call(t, "baseHz")
              ? (t.baseHz ?? null)
              : r.baseHz,
            baseHzSource: Object.prototype.hasOwnProperty.call(t, "baseHzSource")
              ? (t.baseHzSource ?? null)
              : Object.prototype.hasOwnProperty.call(t, "baseHz")
                ? (t.baseHz ?? null) != null
                  ? "manual"
                  : null
                : (r.baseHzSource ?? (r.baseHz != null ? "estimated" : null)),
            tempoPitchLinked:
              typeof t.tempoPitchLinked === "boolean"
                ? t.tempoPitchLinked
                : (r.tempoPitchLinked ?? true),
            playbackDurationSec: Object.prototype.hasOwnProperty.call(t, "playbackDurationSec")
              ? (t.playbackDurationSec ?? null)
              : (r.playbackDurationSec ?? null),
            volumeEnvelope: Object.prototype.hasOwnProperty.call(t, "volumeEnvelope")
              ? ms(t.volumeEnvelope ?? null, "dynamic-fade")
              : ms(r.volumeEnvelope ?? null, "dynamic-fade"),
            pitchEnvelope: Object.prototype.hasOwnProperty.call(t, "pitchEnvelope")
              ? ms(t.pitchEnvelope ?? null, "pitch-elastic")
              : ms(r.pitchEnvelope ?? null, "pitch-elastic"),
            syncState:
              r.origin === "importedPackage" ? "modifiedSinceImport" : (r.syncState ?? "localOnly")
          };
          store.put(updated);
        } catch (error) {
          try {
            tx.abort();
          } catch {}
          reject(error);
        }
      };
    } catch (error) {
      try {
        tx.abort();
      } catch {}
      reject(error);
    }
  });
  __xenM6Invalidate(true);
  pw({ reason: "update", sampleId: updated.id, name: updated.name });
  return fw(updated);
}
/* P2.3: crash-safe package-import read ports. Unlike legacy gs()/gw(),
   these MUST propagate IDB failures; treating a read error as an empty store
   could overwrite a deterministic sample ID during recovery. Cold path only. */
async function __xenP23SampleListStrict() {
  return __xenM6CanonicalList();
}
async function __xenP23SampleBlobStrict(id) {
  const store = await AS("readonly");
  return new Promise((resolve, reject) => {
    const request = store.get(id);
    request.onsuccess = () => resolve(request.result?.blob ?? null);
    request.onerror = () =>
      reject(request.error ?? new Error("Sample import recovery read failed"));
  });
}
/* P2.4: package-only delete port. Await transaction completion; never swallow errors. */
async function __xenP24SampleDeleteStrict(id) {
  if (typeof id !== "string" || !id) throw new TypeError("Missing Sample ID for strict deletion");
  const db = await gee();
  const row = await new Promise((resolve, reject) => {
    const tx = db.transaction(by, "readonly"),
      req = tx.objectStore(by).get(id);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error ?? new Error("P2.4 sample lookup failed"));
    tx.onabort = () => reject(tx.error ?? new Error("P2.4 sample lookup aborted"));
  });
  if (!row) return false;
  // Promotion is durable before removing the last sample-owned audio copy.
  await __F3569SampleDonor.detachBeforeSampleDelete(id);
  await new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(by, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("P2.4 sample deletion aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("P2.4 sample deletion failed"));
      tx.objectStore(by).delete(id);
    } catch (e) {
      reject(e);
    }
  });
  __xenM6Invalidate(true);
  BP.delete(id);
  pw({ reason: "delete", sampleId: id });
  return true;
}
/* P9/M5: read exactly one canonical record (PCM + metadata) by key. */
async function __xenSampleReadRecord(id) {
  try {
    const store = await AS("readonly");
    return await new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error ?? new Error("Failed to read melodic sample"));
    });
  } catch {
    return null;
  }
}
async function pg(id, ctx) {
  // The generation-aware outer cache is the single decoded-PCM owner.
  // Never consult or publish the legacy unbounded BP map.
  const record = await __xenSampleReadRecord(id);
  if (!record?.blob) return null;
  const bytes = await record.blob.arrayBuffer();
  const buffer = await ctx.decodeAudioData(bytes);
  const metadata = fw(record);
  return {
    buffer,
    baseHz: metadata?.baseHz ?? null,
    baseHzSource: metadata?.baseHzSource ?? (metadata?.baseHz != null ? "estimated" : null),
    tempoPitchLinked: metadata?.tempoPitchLinked ?? true,
    playbackDurationSec: metadata?.playbackDurationSec ?? null,
    volumeEnvelope: ms(metadata?.volumeEnvelope ?? null, "dynamic-fade"),
    pitchEnvelope: ms(metadata?.pitchEnvelope ?? null, "pitch-elastic")
  };
}
const Mee = 16,
  wee = 96 * 1024 * 1024,
  q5 = new WeakMap(),
  tl = new Map(),
  NP = new Map();
let Ej = 0,
  _y = 0;
function OP(e) {
  return `${Ej}:${NP.get(e) ?? 0}`;
}
function Ree(e) {
  const t = e.buffer,
    n = Number.isFinite(t.length) ? Math.max(0, t.length) : 0,
    r = Number.isFinite(t.numberOfChannels) ? Math.max(1, t.numberOfChannels) : 1;
  return n * r * Float32Array.BYTES_PER_ELEMENT;
}
function _P(e) {
  const t = tl.get(e);
  t && ((_y = Math.max(0, _y - t.decodedBytes)), tl.delete(e));
}
function Cee(e, t, n) {
  _P(e);
  const r = { generation: t, loaded: n, decodedBytes: Ree(n) };
  if (r.decodedBytes > wee) return;
  for (tl.set(e, r), _y += r.decodedBytes; tl.size > 1 && (tl.size > Mee || _y > wee);) {
    const a = tl.keys().next().value;
    if (!a) break;
    _P(a);
  }
}
function kee(e) {
  __mlSampleEpoch++;
  if (e) {
    (NP.set(e, (NP.get(e) ?? 0) + 1), _P(e));
    return;
  }
  ((Ej += 1), tl.clear(), (_y = 0));
}
typeof window < "u" &&
  window.addEventListener(Kd, (e) => {
    const t = e.detail;
    kee(t?.sampleId);
  });
function MS() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function FF(e) {
  if (e.ctx.state !== "running") return { fresh: !1, reason: "context-not-running" };
  const t = Number.isFinite(e.scheduledStartTime ?? NaN) ? Number(e.scheduledStartTime) : null;
  return t !== null && e.ctx.currentTime - t > (e.maxScheduledLatenessSec ?? 0.04)
    ? { fresh: !1, reason: "scheduled-onset-stale" }
    : t === null && MS() - e.requestedAtMs > (e.maxWallAgeMs ?? 48)
      ? { fresh: !1, reason: "wall-clock-stale" }
      : Number.isFinite(e.requestedAudioTime ?? NaN) &&
          e.ctx.currentTime - Number(e.requestedAudioTime) > (e.maxAudioAgeSec ?? 0.08)
        ? { fresh: !1, reason: "audio-clock-stale" }
        : { fresh: !0, reason: "fresh" };
}
function bw(e, t) {
  const n = OP(e),
    r = tl.get(e);
  if (r?.generation === n) return Promise.resolve(r.loaded);
  let a = q5.get(t);
  a || ((a = new Map()), q5.set(t, a));
  const o = a.get(e);
  if (o?.generation === n) return o.promise;
  const i = pg(e, t)
      .then((l) => (OP(e) === n ? l : null))
      .catch(() => null),
    s = { generation: n, promise: i };
  return (
    a.set(e, s),
    i.then((l) => {
      (l && OP(e) === n && Cee(e, n, l), a?.get(e) === s && a.delete(e));
    }),
    i
  );
}
function Pee(e) {
  const t = tl.get(e);
  return t?.generation !== OP(e) ? null : (tl.delete(e), tl.set(e, t), t.loaded);
}
function TF(e) {
  const t = Pee(e.sampleId);
  if (t) return Promise.resolve(t);
  const n = bw(e.sampleId, e.ctx),
    r = Number.isFinite(e.scheduledStartTime ?? NaN) ? Number(e.scheduledStartTime) : null;
  return r !== null && r - e.ctx.currentTime >= (e.minPreparationLeadSec ?? 0.06)
    ? n
    : Promise.resolve(null);
}
function Iee(e) {
  if (!e) return null;
  for (const t of ["resident-elastic-sample:", "resident-sample:", "sample:"]) {
    if (!e.startsWith(t)) continue;
    return e.slice(t.length).trim() || null;
  }
  return null;
}
async function Eee(e, t) {
  const n = [...new Set(t.map(Iee).filter((r) => !!r))];
  await Promise.all(n.map((r) => bw(r, e)));
}
function __f447UseAudioCommit(context) {
  const ref = P.useRef({ committed: null, waiters: new Map() });
  P.useEffect(() => {
    const state = ref.current;
    state.committed = context;
    for (const [requested, list] of state.waiters) {
      state.waiters.delete(requested);
      for (const item of list) {
        if (requested === context) item.resolve();
        else item.reject(new DOMException("Audio context superseded", "AbortError"));
      }
    }
  }, [context]);
  P.useEffect(
    () => () => {
      for (const list of ref.current.waiters.values())
        for (const item of list)
          item.reject(new DOMException("Audio owner unmounted", "AbortError"));
      ref.current.waiters.clear();
    },
    []
  );
  return (requested) => {
    if (ref.current.committed === requested) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const state = ref.current,
        list = state.waiters.get(requested) ?? [];
      list.push({ resolve, reject });
      state.waiters.set(requested, list);
    });
  };
}
function Fee(e) {
  const t = async () => {
      // This ref is stable across React renders; a closure-local promise is not.
      const owner = e.audioCtxRef;
      if (owner.__f35639MainInitPromise) {
        // POWER D3 shared recovery: a pre-gesture resume can remain pending
        // under Opera file:// autoplay policy. A later trusted Power OR Mycelium
        // click must retry resume synchronously, before awaiting the old promise.
        const held = owner.__xenD3PendingContext;
        if (held && held.state === "suspended" && navigator.userActivation?.isActive === true) {
          try {
            Promise.resolve(held.resume()).catch((error) =>
              console.warn("[xensonar][audio][gesture-rescue]", error)
            );
          } catch (error) {
            console.warn("[xensonar][audio][gesture-rescue]", error);
          }
        }
        return owner.__f35639MainInitPromise;
      }
      const current =
        owner.current && owner.current.state !== "closed"
          ? owner.current
          : e.audioCtx && e.audioCtx.state !== "closed"
            ? e.audioCtx
            : null;
      if (current) {
        if (current.state !== "running") await current.resume();
        if (current.state !== "running") throw Error("AudioContext did not reach running");
        owner.current = current;
        if (e.audioCtx !== current) e.setAudioCtx(current);
        e.ensureFinalMixBus(current);
        return current;
      }
      const pending = (async () => {
        const bufCfg = window.__xenWebAudioBuffer;
        const liveHint =
          window.__xenDesktopRuntime === "electron" &&
          Number(bufCfg?.bufferFrames) >= 1024 &&
          Number(bufCfg?.activeLatencySec) > 0
            ? bufCfg.activeLatencySec
            : "interactive";
        const ctx = new window.AudioContext({ latencyHint: liveHint });
        owner.__xenD3PendingContext = ctx;
        try {
          const guard = (() => {
            try {
              return new URLSearchParams(window.location.search).get("xrgGuard") === "enforce"
                ? "enforce"
                : "audit";
            } catch {
              return "audit";
            }
          })();
          ih.for(ctx, guard);
          try {
            globalThis.__XenRenderMonitor?.attach(ctx);
          } catch {}
          await ctx.resume();
          if (ctx.state !== "running") throw Error("New AudioContext did not reach running");
          // Keep the valid winner if another component installed it meanwhile.
          if (owner.current && owner.current !== ctx && owner.current.state !== "closed") {
            try {
              await ctx.close();
            } catch {}
            e.setAudioCtx(owner.current);
            return owner.current;
          }
          e.ensureFinalMixBus(ctx);
          try {
            globalThis.__XenRuntimeHygiene?.audioContextRegistry?.register?.(ctx, {
              owner: "live-room",
              kind: "live",
              sampleRate: ctx.sampleRate,
              sinkId: ctx.sinkId || "default"
            });
          } catch {}
          owner.current = ctx;
          e.setAudioCtx(ctx);
          return ctx;
        } catch (error) {
          window.__XenOperaPowerD3?.log("audio init failed", {
            error: String(error),
            context: ctx
          });
          try {
            await ctx.close();
          } catch {}
          throw error;
        } finally {
          if (owner.__xenD3PendingContext === ctx) owner.__xenD3PendingContext = null;
        }
      })();
      owner.__f35639MainInitPromise = pending;
      try {
        return await pending;
      } finally {
        if (owner.__f35639MainInitPromise === pending) owner.__f35639MainInitPromise = null;
      }
    },
    n = async (i) => {
      // Ownership follows the AudioContext, not a boolean left over from a
      // previous context. All selected preparation settles before POWER commits.
      const ref = e.audioWarmupPromiseRef;
      const jobs = ref.__f447Jobs ?? (ref.__f447Jobs = new WeakMap());
      if (jobs.has(i)) return jobs.get(i);
      const pending = (async () => {
        const prepared = e.audioWarmupDoneRef.__f447Context === i && e.audioWarmupDoneRef.current;
        let smoke = null;
        if (!prepared) {
          const l = e.ensureFinalMixBus(i),
            c = e.getLiveMasterBus(i, "drone"),
            d = e.getLiveMasterBus(i, "rhythm"),
            p = e.getLiveMasterBus(i, "space");
          const devices = [];
          for (const f of e.liveDeviceWarmups ?? [])
            try {
              devices.push(Promise.resolve(f.ensure(i)));
            } catch (error) {
              hr("audio", `live-device-warmup-${f.id}`, error);
              throw error;
            }
          aee(i, [l, l, c, d, p]);
          e.applyRealtimeDroneOvertones();
          if (!e.isMyzelRequired || e.isMyzelRequired()) e.ensureMyzelSynth(i);
          smoke = Promise.all([...devices, tee(i)]);
        }
        // A missing optional instrument must not hold the general POWER commit.
        // The essential context, output buses, and sample players remain mandatory.
        await Promise.all([
          smoke,
          Eee(i, e.getLiveSampleSelections?.() ?? []),
          e.waitForAudioCommit?.(i)
        ]);
        if (i.state !== "running") throw Error("Audio context stopped during preparation");
        e.audioWarmupDoneRef.__f447Context = i;
        e.audioWarmupDoneRef.current = true;
        if (e.prepareLiveSources)
          Promise.resolve()
            .then(() => e.prepareLiveSources(i))
            .catch((error) => hr("audio", "optional-instrument-preparation", error));
      })();
      jobs.set(i, pending);
      ref.current = pending;
      try {
        return await pending;
      } finally {
        if (jobs.get(i) === pending) jobs.delete(i);
        if (ref.current === pending) ref.current = null;
      }
    },
    r = async () => {
      const i = await t();
      if (i.state !== "running") await i.resume();
      if (i.state !== "running")
        throw Error("AudioContext did not reach running in ensureAudioReady");
      e.ensureFinalMixBus(i);
      n(i).catch((s) => hr("audio", "live-runtime-warmup", s));
      e.keyboardPitchAudioReadyLatchRef.current.ready = true;
      return i;
    };
  return {
    initAudio: t,
    prewarmAudioRuntime: n,
    ensureAudioReady: r,
    ensureKeyboardPitchAudioReadyOnce: () => {
      const i = e.keyboardPitchAudioReadyLatchRef.current;
      return (e.audioCtxRef.current ?? e.audioCtx)?.state === "running"
        ? ((i.ready = !0), !0)
        : i.ready
          ? !0
          : (i.pending ||
              ((i.pending = !0),
              fr("keyboard-input-audio-ready-latched"),
              r()
                .then(() => {
                  e.keyboardPitchAudioReadyLatchRef.current.ready = !0;
                })
                .catch((l) => hr("audio", "keyboard-pitch-audio-ready-latch", l))
                .finally(() => {
                  e.keyboardPitchAudioReadyLatchRef.current.pending = !1;
                })),
            !1);
    },
    warmMyzelAudioRuntime: () => {
      (async () => {
        const i = await r();
        await n(i);
        e.ensureMyzelSynth(i);
      })().catch((i) => hr("audio", "myzel-runtime-warmup", i));
    },
    audioReadinessRuntimeBoundaryExtractedFromAppTsx: !0,
    noWaveStarterBassRootFollowOrRoom3BodyHotPathMoved: !0,
    fullBrowserSanityRequiredAfterThisCut: !0
  };
}
function Tee(e) {
  const {
    audioCtxRef: t,
    ensureAudioReady: n,
    ensureExternalGameRecordingCaptureBus: r,
    getLiveMasterBus: a
  } = e;
  return (
    P.useEffect(() => {
      const o = new Map(),
        i = new Map();
      return () => {
        (o.forEach(({ source: s }) => {
          try {
            s.disconnect();
          } catch {}
        }),
          o.clear(),
          i.forEach((s) => {
            if (((s.disposed = !0), (s.queue = []), s.node)) {
              try {
                s.node.disconnect();
              } catch {}
              s.node.onaudioprocess = null;
            }
          }),
          i.clear());
      };
    }, [t, n, r, a]),
    {
      sharedAudioOutputBridgeExtractedFromAppTsx: !0,
      ownsExternalMediaStreamCaptureLifecycle: !0,
      ownsExternalPcmCaptureLifecycle: !0,
      noInstrumentSchedulingPolicyOwnedHere: !0
    }
  );
}
