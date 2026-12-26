// Frozen production JavaScript before TS-MOD-30/31 (Cecilia plan B8e, Bert plan Q8e, note projection yK). Parity reference only.
const py = 96, h8e = 96;
function d_(e) {
  switch (e) {
    case "tonal":
      return "ordered";
    case "cluster":
      return "body";
    case "noise":
      return "residual";
    case "transient":
      return "transient";
    default:
      return "body";
  }
}
function f8e(e) {
  switch (e) {
    case "ordered":
      return "ordered";
    case "resonant":
      return "body";
    case "residual":
      return "residual";
    case "transient":
      return "transient";
    case "mixed":
    default:
      return "body";
  }
}
function cK() {
  return { ordered: 0, body: 0, residual: 0, transient: 0 };
}
function g8e(e) {
  const t = Object.keys(e).map((a) => ({ layer: a, score: e[a] })).sort((a, o) => o.score - a.score), n = t[0], r = t[1];
  return !n || n.score <= 0 ? "body" : r && r.score > n.score * 0.72 ? "mixed" : n.layer;
}
function b8e(e) {
  return new Map((e?.cells ?? []).map((t) => [t.id, t]));
}
function y8e(e) {
  const t = /* @__PURE__ */ new Map();
  for (const n of e?.allocations ?? []) {
    const r = n.cellIds.map((a, o) => ({ cellId: a, weight: Math.max(0, n.weights[o] ?? 0) })).filter((a) => a.weight > 1e-3);
    r.length && t.set(n.timeIndex, r);
  }
  return t;
}
function ss(e, t, n, r = 0) {
  let a = 0, o = 0;
  for (const i of e) {
    const s = Math.max(1e-4, t(i));
    a += n(i) * s, o += s;
  }
  return o > 0 ? a / o : r;
}
function hy(e, t = py) {
  const n = Math.max(2, Math.round(t));
  return e.length ? e.length === n ? e.map((r) => clampFinite(r, -1, 1)) : new Array(n).fill(0).map((r, a) => {
    const i = a / Math.max(1, n - 1) * Math.max(0, e.length - 1), s = Math.floor(i), l = Math.min(e.length - 1, s + 1), c = i - s;
    return clampFinite((e[s] ?? 0) * (1 - c) + (e[l] ?? 0) * c, -1, 1);
  }) : new Array(n).fill(0);
}
function qk(e) {
  const t = Math.max(1e-4, ...e.map((n) => Math.max(0, n)));
  return e.map((n) => clampFinite(n / t, 0, 1));
}
function S8e(e, t = 1) {
  if (!e.length) return [];
  const n = e.reduce((a, o) => a + o, 0) / e.length, r = Math.max(1e-4, ...e.map((a) => Math.abs(a - n)));
  return e.map((a) => clampFinite((a - n) / r * t, -1, 1));
}
function m_(e) {
  const t = hy(e, h8e);
  return { edgeHandles: { left: t[0] ?? 0, right: t[t.length - 1] ?? 0 }, deformation: { resolution: t.length, curve: t, interior: [...t], xOffsets: new Array(t.length).fill(0), smoothing: 0.48 } };
}
function v8e(e, t) {
  const n = e.energyGraph.map((i, s) => {
    const l = e.densityGraph[s] ?? i, c = t === "surface" ? -0.08 : t === "skin" ? -0.12 : t === "articulation" ? -0.18 : -0.04;
    return clampFinite((i * 0.72 + l * 0.28 - 0.5) * 0.55 + c, -0.42, 0.42);
  }), r = e.centroidGraph.map((i, s) => {
    const l = e.spreadGraph[s] ?? 0;
    return clampFinite(i * (t === "body" ? 0.11 : t === "surface" ? 0.18 : t === "skin" ? 0.08 : 0.04) + l * (t === "surface" ? 0.035 : 0.012), -0.22, 0.22);
  }), a = m_(n), o = m_(r);
  return { id: `sf-v2-window-field-${e.id}-${t}`, geometryKind: "linear-strip", interpreterKind: "dynamic-fade", enabled: true, bypassed: false, referenceLevel: 0, range: { startRatio: 0, endRatio: 1 }, edgeHandles: { ...a.edgeHandles }, baseCurve: { kind: "smooth" }, deformation: { ...a.deformation, curve: [...a.deformation.curve], interior: [...a.deformation.interior], xOffsets: [...a.deformation.xOffsets] }, targetSlots: { "dynamic-fade": a, "pitch-elastic": o } };
}
function A8e(e) {
  const t = e.anchors.filter((k) => k.energy > 3e-3 && Number.isFinite(k.centerHz) && k.centerHz > 20), n = cK();
  let r = 0, a = 0, o = 0, i = 0, s = 0, l = 0, c = 0, d = 0;
  for (const k of t) {
    const I = Math.max(1e-3, k.energy * (0.55 + k.continuity * 0.45));
    n[d_(k.regime)] += I;
    const E = e.bindingByAnchorId.get(k.id);
    E && (r += 1, E.donorCellIds.forEach((F, L) => {
      const B = e.donorCellMap.get(F), O = Math.max(0, E.weights[L] ?? 0) * I;
      !B || O <= 1e-3 || (n[d_(B.regime)] += O * 0.42, o += (B.resonanceModel?.meanResonanceStrength ?? 0) * O, i += (B.residualModel?.meanResidualStrength ?? 0) * O, s += (B.transientModel?.meanTransientStrength ?? 0) * O, l += (B.residualModel?.meanNoiseColorCentroid ?? 0) * O, c += (B.leakAuditModel?.meanOverallLeakRisk ?? B.pitchLeakRisk ?? 0) * O, d += O);
    }));
  }
  for (const k of e.allocationByTime.get(e.timeIndex) ?? []) {
    const I = e.materialCellMap.get(k.cellId);
    I && (a += 1, n[f8e(I.kind)] += k.weight * 0.64, o += (I.resonanceStrength ?? 0) * k.weight, i += (I.residualStrength ?? 0) * k.weight, s += (I.transientStrength ?? 0) * k.weight, l += (I.noiseColorCentroid ?? 0) * k.weight, c += (I.overallLeakRisk ?? 0) * k.weight, d += k.weight);
  }
  const p = e.materialInterpretationProfile?.carrierReading.roleWeights;
  if (p) {
    const k = clampFinite(e.materialInterpretationProfile?.carrierReading.donorMaterialLoad ?? 0.35, 0.1, 0.6);
    n.ordered += p.ordered * k, n.body += p.body * k, n.residual += p.residual * k, n.transient += p.transient * k;
  }
  const f = t.length ? t.reduce((k, I) => k + Math.max(0, I.energy), 0) / t.length : 0, b = t.length ? ss(t, (k) => k.energy, (k) => k.continuity, 0) : 0, g = t.length ? ss(t, (k) => k.energy, (k) => 1 - k.ridgeness, 0) : 0, y = t.length ? ss(t, (k) => k.energy, (k) => k.regime === "transient" ? 1 : 0, 0) : 0, x = t.length ? ss(t, (k) => k.energy, (k) => k.centerBin, 0) : 0, A = t.length ? ss(t, (k) => k.energy, (k) => k.centerHz, 220) : 220, M = t.length ? Math.min(...t.map((k) => k.centerBin - k.bandwidthBins * 0.5)) : 0, v = t.length ? Math.max(...t.map((k) => k.centerBin + k.bandwidthBins * 0.5)) : 0, w = t.length ? Math.sqrt(ss(t, (k) => k.energy, (k) => Math.pow(k.centerBin - x, 2), 0)) : 0, R = t.length * Math.max(0.02, f) * (0.45 + b * 0.55) * (1 + Math.min(0.4, w / Math.max(1, e.height) * 3.2));
  return { timeIndex: e.timeIndex, anchors: t, anchorCount: t.length, bindingCount: r, allocationCount: a, energy: clampFinite(f, 0, 1), density: R, centroidBin: clampFinite(x, 0, Math.max(1, e.height)), spreadBins: clampFinite(w, 0, Math.max(1, e.height)), minBin: clampFinite(M, 0, Math.max(1, e.height)), maxBin: clampFinite(v, 0, Math.max(1, e.height)), centroidHz: clampFinite(A, 20, 12e3), continuity: clampFinite(b, 0, 1), roughness: clampFinite(g, 0, 1), transientness: clampFinite(y, 0, 1), layerScores: n, donorPigment: d > 0 ? { resonanceTint: clampFinite(o / d, 0, 1), residualTint: clampFinite(i / d, 0, 1), transientTint: clampFinite(s / d, 0, 1), noiseColor: clampFinite(l / d, 0, 1), leakRisk: clampFinite(c / d, 0, 1) } : void 0 };
}
function x8e(e) {
  const t = Math.max(1, e.skeleton.width || 1), n = Math.max(1, e.skeleton.height || 1), r = new Map(e.bindingPreview.map((l) => [l.carrierAnchorId, l])), a = new Map((e.donorAtlas?.cells ?? []).map((l) => [l.id, l])), o = b8e(e.materialField), i = y8e(e.materialAllocationPreview), s = [];
  for (let l = 0; l < t; l += 1) s.push(A8e({ anchors: e.skeleton.anchorsByTime[l] ?? [], timeIndex: l, height: n, bindingByAnchorId: r, allocationByTime: i, materialCellMap: o, donorCellMap: a, materialInterpretationProfile: e.materialInterpretationProfile }));
  return s;
}
function M8e(e) {
  const t = e.filter((r) => r.anchorCount > 0).map((r) => r.density).sort((r, a) => r - a);
  if (!t.length) return 1 / 0;
  const n = (r) => t[Math.min(t.length - 1, Math.max(0, Math.floor((t.length - 1) * r)))] ?? 0;
  return Math.max(6e-3, Math.min(n(0.38), n(0.74) * 0.72));
}
function w8e(e, t) {
  if (e.anchorCount <= 0) return false;
  const n = 0.78 + e.continuity * 0.34, r = e.anchorCount >= 1 || e.spreadBins >= 1.2 || e.bindingCount >= 1 || e.allocationCount >= 1, a = e.energy > 0.018 || e.continuity > 0.16 || e.roughness > 0.18 || e.transientness > 0.12;
  return r && a && e.density * n >= t;
}
function R8e(e) {
  const t = e.filter((r) => !!r);
  if (!t.length) return;
  const n = t.reduce((r, a) => ({ resonanceTint: r.resonanceTint + a.resonanceTint, residualTint: r.residualTint + a.residualTint, transientTint: r.transientTint + a.transientTint, noiseColor: r.noiseColor + a.noiseColor, leakRisk: r.leakRisk + a.leakRisk }), { resonanceTint: 0, residualTint: 0, transientTint: 0, noiseColor: 0, leakRisk: 0 });
  return { resonanceTint: clampFinite(n.resonanceTint / t.length, 0, 1), residualTint: clampFinite(n.residualTint / t.length, 0, 1), transientTint: clampFinite(n.transientTint / t.length, 0, 1), noiseColor: clampFinite(n.noiseColor / t.length, 0, 1), leakRisk: clampFinite(n.leakRisk / t.length, 0, 1) };
}
function C8e(e) {
  const t = e.columns.filter((R) => R.anchorCount > 0), n = t.reduce((R, k) => R + k.anchorCount, 0), r = t.reduce((R, k) => R + k.bindingCount, 0), a = t.reduce((R, k) => R + k.allocationCount, 0), o = cK();
  for (const R of t) Object.keys(o).forEach((k) => {
    o[k] += R.layerScores[k];
  });
  const i = Math.min(...e.columns.map((R) => R.timeIndex)), s = Math.max(...e.columns.map((R) => R.timeIndex)), l = clampFinite(i / Math.max(1, e.width) * e.totalBeats, 0, e.totalBeats), c = clampFinite((s + 1) / Math.max(1, e.width) * e.totalBeats, l + e.totalBeats / Math.max(1, e.width), e.totalBeats), d = t.length ? Math.min(...t.map((R) => R.minBin)) : 0, p = t.length ? Math.max(...t.map((R) => R.maxBin)) : 0, f = t.length ? ss(t, (R) => Math.max(1e-3, R.energy * R.anchorCount), (R) => R.centroidBin, e.height * 0.5) : e.height * 0.5, b = t.length ? ss(t, (R) => Math.max(1e-3, R.energy * R.anchorCount), (R) => R.spreadBins, 0) : 0, g = t.map((R) => R.energy), y = qk(t.map((R) => R.density)), x = S8e(t.map((R) => R.centroidBin), 1), A = qk(t.map((R) => R.spreadBins)).map((R) => R * 2 - 1), M = t[0]?.centroidHz ?? e.baseHz, v = t[t.length - 1]?.centroidHz ?? e.baseHz, w = t.length ? ss(t, (R) => Math.max(1e-3, R.energy * R.anchorCount), (R) => R.centroidHz, e.baseHz) : e.baseHz;
  return { id: `sf-v2-interval-window-${e.index}`, startTimeIndex: i, endTimeIndex: s, startBeat: l, endBeat: c, layer: g8e(o), anchorCount: n, bindingCount: r, allocationCount: a, yMinBin: Math.round(d), yMaxBin: Math.round(p), yCentroidBin: Math.round(f), ySpread: clampFinite(b, 0, e.height), energyGraph: hy(qk(g), py).map((R) => clampFinite(R, 0, 1)), densityGraph: hy(y, py).map((R) => clampFinite(R, 0, 1)), centroidGraph: hy(x, py), spreadGraph: hy(A, py), frequencyStartHz: clampFinite(M, 20, 12e3), frequencyEndHz: clampFinite(v, 20, 12e3), frequencyCentroidHz: clampFinite(w, 20, 12e3), continuity: t.length ? clampFinite(ss(t, (R) => R.anchorCount, (R) => R.continuity, 0), 0, 1) : 0, roughness: t.length ? clampFinite(ss(t, (R) => R.anchorCount, (R) => R.roughness, 0), 0, 1) : 0, transientness: t.length ? clampFinite(ss(t, (R) => R.anchorCount, (R) => R.transientness, 0), 0, 1) : 0, donorPigment: R8e(t.map((R) => R.donorPigment)) };
}
function k8e(e) {
  const t = M8e(e.columns), n = Math.max(1, Math.round(e.width / Math.max(12, e.totalBeats * 3))), r = e.columns.map((l) => w8e(l, t)), a = [];
  let o = [], i = [];
  const s = () => {
    const l = o.filter((c) => c.anchorCount > 0);
    (l.length >= 1 || l.reduce((c, d) => c + d.anchorCount, 0) >= 2) && a.push(C8e({ columns: o, index: a.length, width: e.width, height: e.height, totalBeats: e.totalBeats, baseHz: e.baseHz })), o = [], i = [];
  };
  return e.columns.forEach((l, c) => {
    if (r[c]) {
      i.length && (o.push(...i), i = []), o.push(l);
      return;
    }
    if (o.length) {
      if (l.anchorCount > 0 && i.length < n) {
        i.push(l);
        return;
      }
      s();
    }
  }), s(), { windows: a, threshold: t, denseColumnRatio: r.filter(Boolean).length / Math.max(1, e.columns.length) };
}
function P8e(e, t) {
  return t === "body" || t === "surface" ? e.layer === "ordered" ? "ordered" : "body" : t === "skin" ? "residual" : "transient";
}
function I8e(e) {
  const t = ["body"];
  return (e.ySpread > 1.2 || e.roughness > 0.14 || e.layer === "mixed" || e.layer === "ordered" || e.anchorCount >= 2) && t.push("surface"), ((e.donorPigment?.residualTint ?? 0) > 0.05 || e.roughness > 0.22 || e.layer === "residual" || e.densityGraph.some((n) => n > 0.48)) && t.push("skin"), (e.transientness > 0.11 || (e.donorPigment?.transientTint ?? 0) > 0.1 || e.layer === "transient" || e.energyGraph.some((n, r, a) => r > 0 && Math.abs(n - (a[r - 1] ?? n)) > 0.34)) && t.push("articulation"), t.slice(0, 4);
}
function E8e(e, t) {
  return { schemaVersion: 1, windowId: e.id, windowRole: t, layer: e.layer, anchorCount: e.anchorCount, bindingCount: e.bindingCount, allocationCount: e.allocationCount, startTimeIndex: e.startTimeIndex, endTimeIndex: e.endTimeIndex, yMinBin: e.yMinBin, yMaxBin: e.yMaxBin, yCentroidBin: e.yCentroidBin, ySpread: e.ySpread, energyGraph: [...e.energyGraph], densityGraph: [...e.densityGraph], centroidGraph: [...e.centroidGraph], spreadGraph: [...e.spreadGraph], continuity: e.continuity, roughness: e.roughness, transientness: e.transientness };
}
function F8e(e, t, n) {
  const r = n?.carrierReading.roleWeights, a = r?.body ?? 0.5, o = r?.ordered ?? 0.45, i = r?.residual ?? 0.35, s = r?.transient ?? 0.25, l = 0.22 + Math.min(0.26, Math.log1p(e.anchorCount) * 0.045) + e.continuity * 0.14;
  return t === "body" ? clampFinite(l + a * 0.18, 0.16, 0.9) : t === "surface" ? clampFinite(l * 0.74 + o * 0.18 + e.ySpread * 8e-3, 0.1, 0.72) : t === "skin" ? clampFinite(l * 0.56 + i * 0.2 + e.roughness * 0.14, 0.07, 0.56) : clampFinite(l * 0.46 + s * 0.24 + e.transientness * 0.22, 0.06, 0.5);
}
function T8e(e, t) {
  const n = e.frequencyCentroidHz;
  return clampFinite(t === "surface" ? n * (e.layer === "ordered" ? 1.5 : 1.25) : t === "skin" ? n * 0.72 : t === "articulation" ? n * 2 : n, 20, 12e3);
}
function L8e(e, t) {
  const n = [];
  for (const r of e) for (const a of I8e(r)) {
    const o = Math.max(0.0625, r.endBeat - r.startBeat);
    n.push({ id: `${r.id}-${a}`, windowId: r.id, role: a, trackId: P8e(r, a), startBeat: r.startBeat, durationBeats: o, lineHz: T8e(r, a), velocity: F8e(r, a, t), gate: a === "articulation" ? clampFinite(0.38 + r.transientness * 0.4, 0.28, 0.74) : 1, localField: v8e(r, a), spectralWindowMeta: E8e(r, a) });
  }
  return n;
}
function B8e(e) {
  const t = Math.max(1, e.skeleton.width || 1), n = Math.max(1, e.skeleton.height || 1), r = x8e(e), a = r.reduce((c, d) => c + d.anchorCount, 0), o = k8e({ columns: r, totalBeats: e.totalBeats, width: t, height: n, baseHz: e.baseHz }), i = o.windows, s = L8e(i, e.materialInterpretationProfile), l = i.reduce((c, d) => c + d.anchorCount, 0);
  return { windows: i, voices: s, summary: { intervalWindowCount: i.length, intervalWindowVoiceCount: s.length, densestWindowAnchorCount: i.reduce((c, d) => Math.max(c, d.anchorCount), 0), maxWindowDensity: r.reduce((c, d) => Math.max(c, d.density), 0), denseColumnRatio: clampFinite(o.denseColumnRatio, 0, 1), windowedAnchorCount: l, sourceAnchorCount: a } };
}
function Yc(e) {
  return clampFinite(e, -1, 1);
}
function uK() {
  return { ordered: 0, body: 0, residual: 0, transient: 0 };
}
function D8e(e) {
  let t = "body", n = -1 / 0;
  return Object.keys(e).forEach((r) => {
    e[r] > n && (t = r, n = e[r]);
  }), t;
}
function ls(e, t = 0) {
  let n = 0, r = 0;
  return e.forEach((a) => {
    const o = Math.max(0, Number.isFinite(a.weight) ? a.weight : 0);
    n += a.value * o, r += o;
  }), r > 1e-6 ? n / r : t;
}
function N8e(e, t, n) {
  const r = Math.abs(e.yCentroidBin - t.yCentroidBin) / Math.max(1, n), a = Math.abs(e.ySpreadBins - t.ySpreadBins) / Math.max(1, n), o = Math.abs(e.meanEnergy - t.meanEnergy), i = e.dominantLayer === t.dominantLayer ? 0 : 0.18, s = Math.max(e.transientness, t.transientness) > 0.42 && Math.abs(e.transientness - t.transientness) > 0.22 ? 0.18 : 0;
  return r * 1.9 + a * 1.25 + o * 0.8 + i + s;
}
function _p(e, t, n = 0) {
  const r = Math.max(4, Math.round(t));
  return e.length ? e.length === 1 ? new Array(r).fill(clampFinite(e[0] ?? n, -1, 1)) : new Array(r).fill(0).map((a, o) => {
    const s = (r <= 1 ? 0 : o / Math.max(1, r - 1)) * Math.max(0, e.length - 1), l = Math.floor(s), c = Math.min(e.length - 1, l + 1), d = s - l, p = (e[l] ?? n) * (1 - d) + (e[c] ?? e[l] ?? n) * d;
    return clampFinite(p, -1, 1);
  }) : new Array(r).fill(n);
}
function p_(e, t) {
  const n = Math.max(1e-4, ...e.map((r) => Math.max(0, r)));
  return _p(e.map((r) => clampFinite(r / n, 0, 1)), t, 0);
}
function O8e(e) {
  const n = _p(e.energyGraph, 96, 0), r = _p(e.densityGraph, 96, 0), a = _p(e.centroidGraph, 96, 0), o = _p(e.spreadGraph, 96, 0), i = new Array(96).fill(0).map((c, d) => {
    const p = ((n[d] ?? 0) * 0.62 + (r[d] ?? 0) * 0.28 + (o[d] ?? 0) * 0.1) * 2 - 1, f = e.role === "residual-skin" ? -0.18 : e.role === "spectral-surface" ? -0.08 : 0;
    return Yc(p * 0.38 + f);
  }), s = new Array(96).fill(0).map((c, d) => {
    const p = Yc(a[d] ?? 0) * 0.13, f = Yc((o[d] ?? 0) - 0.5) * 0.025;
    return Yc(p + f);
  }), l = (c) => ({ edgeHandles: { left: Yc(c[0] ?? 0), right: Yc(c[c.length - 1] ?? 0) }, deformation: { resolution: 96, curve: c, interior: [...c], xOffsets: new Array(96).fill(0), smoothing: 0.5 } });
  return { id: e.id, geometryKind: "linear-strip", interpreterKind: "dynamic-fade", enabled: true, bypassed: false, referenceLevel: 0, range: { startRatio: 0, endRatio: 1 }, edgeHandles: { left: Yc(i[0] ?? 0), right: Yc(i[i.length - 1] ?? 0) }, baseCurve: { kind: "smooth" }, deformation: { resolution: 96, curve: i, interior: [...i], xOffsets: new Array(96).fill(0), smoothing: 0.5 }, targetSlots: { "dynamic-fade": l(i), "pitch-elastic": l(s) } };
}
function _8e(e) {
  const t = [];
  for (let n = 0; n < e.width; n += 1) {
    const r = [], a = e.skeleton.anchorsByTime[n] ?? [], o = e.allocationByTime.get(n);
    for (const R of a) {
      if (R.energy <= 3e-3 || !Number.isFinite(R.centerHz) || R.centerHz <= 20) continue;
      const k = e.bindingByAnchorId.get(R.id), I = e.resolveLayerForAnchor({ anchor: R, allocationCells: o, materialCellMap: e.materialCellMap, binding: k, donorAtlas: e.donorAtlas, materialInterpretationProfile: e.materialInterpretationProfile }), E = k ? Math.max(0.05, e8e(k.weights ?? [])) : 0, F = o?.length ? e8e(o.map((L) => L.weight)) : 0;
      r.push({ anchor: R, layer: I.layer, layerWeight: I.weight, bindingWeight: E, allocationWeight: F });
    }
    const i = uK();
    r.forEach((R) => {
      i[R.layer] += Math.max(1e-3, R.anchor.energy * R.layerWeight);
    });
    const s = r.length, l = r.filter((R) => R.bindingWeight > 0).length, c = o?.length ?? 0, d = r.reduce((R, k) => R + k.anchor.energy, 0), p = r.map((R) => ({ value: R.anchor.centerBin, weight: Math.max(1e-3, R.anchor.energy * R.layerWeight) })), f = ls(p, e.height * 0.5), b = s ? Math.sqrt(ls(r.map((R) => ({ value: Math.pow(R.anchor.centerBin - f, 2), weight: Math.max(1e-3, R.anchor.energy) })), 0)) : 0, g = s ? ls(r.map((R) => ({ value: R.anchor.continuity, weight: R.anchor.energy })), 0) : 0, y = s ? ls(r.map((R) => ({ value: 1 - R.anchor.ridgeness, weight: R.anchor.energy })), 0) : 0, x = s ? ls(r.map((R) => ({ value: R.anchor.regime === "transient" ? 1 : 0, weight: R.anchor.energy })), 0) : 0, A = s ? clampFinite(0.16 + y * 0.34 + x * 0.24 - g * 0.18, 0, 1) : 0, M = l > 0 ? 1.08 : 0.82, v = c > 0 ? 1.08 : 0.94, w = s ? Math.log1p(s) * Math.max(1e-3, d / s) * (0.56 + g * 0.44) * M * v : 0;
    t.push({ timeIndex: n, anchorCount: s, bindingCount: l, allocationCount: c, totalEnergy: d, meanEnergy: s ? d / s : 0, densityScore: w, yMinBin: s ? Math.min(...r.map((R) => R.anchor.centerBin)) : 0, yMaxBin: s ? Math.max(...r.map((R) => R.anchor.centerBin)) : 0, yCentroidBin: f, ySpreadBins: b, layerWeights: i, dominantLayer: D8e(i), continuity: g, roughness: y, transientness: x, leakRisk: A, samples: r });
  }
  return t;
}
function z8e(e) {
  const t = e.map((a) => a.densityScore).filter((a) => a > 0).sort((a, o) => a - o);
  if (!t.length) return 1;
  const n = t[Math.floor(t.length * 0.5)] ?? t[0] ?? 0, r = t[Math.floor(t.length * 0.35)] ?? n;
  return Math.max(0.018, Math.min(n * 0.72, r * 0.95));
}
function j8e(e) {
  const t = Math.max(2, Math.round(e.width / Math.max(24, e.totalBeats * 12))), n = Math.max(1, Math.round(e.width / Math.max(64, e.totalBeats * 24))), r = [];
  let a = [], o = 0;
  const i = () => {
    a.length >= t && r.push(a), a = [], o = 0;
  };
  e.profiles.forEach((l) => {
    l.anchorCount > 0 && l.densityScore >= e.threshold ? (a.push(l), o = 0) : a.length && o < n && l.anchorCount > 0 ? (a.push(l), o += 1) : a.length && i();
  }), i();
  const s = [];
  for (const l of r) {
    let c = [], d = null;
    for (const p of l) {
      const f = d ? N8e(d, p, e.height) : 0, b = d ? p.densityScore < Math.max(0.016, e8e(c.slice(-4).map((y) => y.densityScore)) * 0.42) : false;
      c.length >= t && (f > 0.28 || b || d?.dominantLayer !== p.dominantLayer && p.transientness > 0.35) && (s.push(c), c = []), c.push(p), d = p;
    }
    c.length >= t && s.push(c);
  }
  return s;
}
function G8e(e) {
  const t = uK();
  e.forEach((i) => {
    Object.keys(t).forEach((s) => {
      t[s] += i.layerWeights[s];
    });
  });
  const n = Object.keys(t).sort((i, s) => t[s] - t[i]), r = n[0] ?? "body", a = n[1] ?? "ordered", o = Math.max(1e-3, t.ordered + t.body + t.residual + t.transient);
  return (t[r] ?? 0) / o < 0.54 && (t[a] ?? 0) / o > 0.22 ? "mixed" : r;
}
function Qk(e, t) {
  const n = [];
  return e.forEach((r) => {
    r.samples.forEach((a) => {
      n.push({ value: clampFinite(a.anchor.centerHz, 20, 12e3), weight: a.anchor.energy * a.layerWeight });
    });
  }), clampFinite(ls(n, t), 20, 12e3);
}
function H8e(e) {
  const t = e.profiles.filter((v) => v.anchorCount > 0);
  if (!t.length) return null;
  const n = t[0], r = t[t.length - 1], a = t.reduce((v, w) => v + w.anchorCount, 0), o = t.reduce((v, w) => v + w.bindingCount, 0), i = t.reduce((v, w) => v + w.allocationCount, 0), s = ls(t.map((v) => ({ value: v.yCentroidBin, weight: Math.max(1e-3, v.totalEnergy) })), e.height * 0.5), l = ls(t.map((v) => ({ value: v.ySpreadBins, weight: Math.max(1e-3, v.totalEnergy) })), 0), c = Math.max(16, Math.min(96, Math.round(t.length / 2))), d = p_(t.map((v) => v.totalEnergy), c), p = p_(t.map((v) => v.densityScore), c), f = Math.max(4, e.height * 0.16), b = _p(t.map((v) => Yc((v.yCentroidBin - s) / f)), c, 0), g = Math.max(2, e.height * 0.22), y = _p(t.map((v) => clampFinite(v.ySpreadBins / g, 0, 1)), c, 0), x = Qk([n], e.baseHz), A = Qk([r], e.baseHz), M = Qk(t, e.baseHz);
  return { id: `sf-v2-window-${e.index}-${n.timeIndex}-${r.timeIndex}`, startTimeIndex: n.timeIndex, endTimeIndex: r.timeIndex, startBeat: clampFinite(n.timeIndex * e.beatsPerColumn, 0, e.totalBeats), endBeat: clampFinite((r.timeIndex + 1) * e.beatsPerColumn, 0, e.totalBeats), layer: G8e(t), anchorCount: a, bindingCount: o, allocationCount: i, yMinBin: Math.min(...t.map((v) => v.yMinBin)), yMaxBin: Math.max(...t.map((v) => v.yMaxBin)), yCentroidBin: s, ySpreadBins: l, energyGraph: d, densityGraph: p, centroidGraph: b, spreadGraph: y, frequencyStartHz: x, frequencyEndHz: A, frequencyCentroidHz: M, continuity: clampFinite(ls(t.map((v) => ({ value: v.continuity, weight: v.totalEnergy })), 0), 0, 1), roughness: clampFinite(ls(t.map((v) => ({ value: v.roughness, weight: v.totalEnergy })), 0), 0, 1), transientness: clampFinite(ls(t.map((v) => ({ value: v.transientness, weight: v.totalEnergy })), 0), 0, 1), leakRisk: clampFinite(ls(t.map((v) => ({ value: v.leakRisk, weight: v.totalEnergy })), 0), 0, 1) };
}
function V8e(e) {
  return e.layer === "mixed" ? e.transientness > 0.44 ? "transient" : e.roughness > 0.54 ? "residual" : "body" : e.layer;
}
function W8e(e, t) {
  const n = e8e(e.densityGraph), a = 0.18 + e8e(e.energyGraph) * 0.34 + n * 0.18 + e.continuity * 0.12 + Math.min(0.14, Math.log1p(e.anchorCount) * 0.028);
  return clampFinite(a * (t === "body-core" ? 1 : t === "spectral-surface" ? 0.58 : t === "residual-skin" ? 0.42 : 0.34), 0.05, t === "body-core" ? 0.88 : 0.56);
}
function Ub(e, t, n) {
  const r = V8e(e), a = t === "spectral-surface" ? r === "transient" ? "ordered" : r : t === "residual-skin" ? "residual" : t === "transient-articulation" ? "transient" : r === "transient" ? "body" : r, o = Math.max(0.0625, e.endBeat - e.startBeat), i = t === "transient-articulation" ? null : O8e({ id: `sf-v2-local-field-${e.id}-${t}`, energyGraph: e.energyGraph, densityGraph: e.densityGraph, centroidGraph: e.centroidGraph, spreadGraph: e.spreadGraph, role: t });
  return { id: `sf-v2-window-voice-${e.id}-${t}-${n}`, windowId: e.id, role: t, layer: a, startBeat: e.startBeat, durationBeats: o, centerHz: clampFinite(e.frequencyCentroidHz, 20, 12e3), velocity: W8e(e, t), gate: t === "transient-articulation" ? 0.54 : t === "residual-skin" ? 0.86 : 1, localField: i, sourceWindow: e };
}
function q8e(e) {
  const t = [];
  return e.forEach((n) => {
    const r = n.endBeat - n.startBeat;
    if (!(r <= 1e-3)) {
      if (n.transientness > 0.58 && r < 0.35) {
        t.push(Ub(n, "transient-articulation", t.length));
        return;
      }
      if (t.push(Ub(n, "body-core", t.length)), n.ySpreadBins >= 9 && n.continuity >= 0.35 && r >= 0.25 && t.push(Ub(n, "spectral-surface", t.length)), (n.roughness >= 0.48 || n.layer === "residual" || n.layer === "mixed") && r >= 0.4 && t.push(Ub(n, "residual-skin", t.length)), n.transientness > 0.36 && t.filter((a) => a.role === "transient-articulation").length < 12) {
        const a = Ub(n, "transient-articulation", t.length);
        a.durationBeats = clampFinite(Math.min(0.18, r * 0.35), 0.0625, r), a.startBeat = n.startBeat, t.push(a);
      }
    }
  }), t;
}
function Q8e(e) {
  const t = _8e(e), n = z8e(t), a = j8e({ profiles: t, threshold: n, width: e.width, height: e.height, totalBeats: e.totalBeats }).map((b, g) => H8e({ profiles: b, index: g, totalBeats: e.totalBeats, beatsPerColumn: e.beatsPerColumn, height: e.height, baseHz: e.baseHz })).filter((b) => !!b), o = q8e(a), i = t.reduce((b, g) => b + g.anchorCount, 0), s = a.reduce((b, g) => b + g.anchorCount, 0), l = t.filter((b) => b.anchorCount > 0 && b.densityScore >= n).length, c = t.filter((b) => b.anchorCount > 0).length, p = l >= Math.max(3, Math.round(e.width * 0.08)) && s >= Math.max(12, i * 0.18) && o.length > 0 ? "interval_window_body" : "line_segments", f = o.reduce((b, g) => (b[g.role] = (b[g.role] ?? 0) + 1, b), {});
  return { emissionMode: p, columnCount: e.width, activeColumnCount: c, denseColumnCount: l, activeColumnRatio: clampFinite(c / Math.max(1, e.width), 0, 1), denseColumnRatio: clampFinite(l / Math.max(1, e.width), 0, 1), windowCount: a.length, bodyWindowCount: f["body-core"] ?? 0, surfaceWindowCount: f["spectral-surface"] ?? 0, residualWindowCount: f["residual-skin"] ?? 0, transientWindowCount: f["transient-articulation"] ?? 0, anchorCount: i, collapsedAnchorCount: s, compressionRatio: o.length > 0 ? s / Math.max(1, o.length) : 0, windows: a, voices: o };
}
const BE = {
  "raw-darkpsy-oscillator": {
    machineId: "raw-darkpsy-oscillator",
    status: "wired",
    compositionPresetId: "spectralforge-v2-raw-darkpsy-oscillator",
    emissionMode: "raw_darkpsy_oscillator_direct",
    label: "Raw Oscillator",
    summary:
      "Sending a listening mode without timbre extraction remains active as a raw synthetic direct body.",
    guardrail:
      "Raw Darkpsy is neither a missing donor nor a neutral pigment stub, but its own raw synth interpretation.",
    mayUseDirectSupernoteBuilder: !0,
    shouldBuildSyntheticRootFollow: !0
  },
  "harmonic-xplore-direct-carrier": {
    machineId: "harmonic-xplore-direct-carrier",
    status: "wired",
    compositionPresetId: "spectralforge-v2-harmonic-xplore-direct-carrier",
    emissionMode: "harmonic_xplore_direct_ratio_carrier",
    label: "HarmonicXplorE",
    summary:
      "HarmonicXplorE Direct is active as its own ratio-carrier renderer: alien ratio geometry may substantially reshape the existing Synth Lab sound.",
    guardrail:
      "No Main Room hot path, no burst metrics, and no final Carrier truth; this is a search body for timbre generation.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !0
  },
  "spektral-synthese-body": {
    machineId: "spektral-synthese-body",
    status: "wired",
    compositionPresetId: "spectralforge-v2-spektral-synthese-body",
    emissionMode: "spektral_synthese_descriptor_hx_body",
    label: "Spectral Synthesis",
    summary:
      "Spectral Synthesis is active as a descriptor-informed HarmonicXplorE reading: image metrics modulate series, flavor, spread, and accents.",
    guardrail:
      "Not a Pure Dieter replacement and not a Root Follow parity claim; initially an interpretation/preview body.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !1
  },
  "legacy-supernote-5.69": {
    machineId: "legacy-supernote-5.69",
    status: "wired",
    compositionPresetId: "spectralforge-v2-legacy-supernote-5-69",
    emissionMode: "legacy_5_69_direct_supernote",
    label: "5.69 Legacy",
    summary:
      "The 5.69 direct reading remains resolvable as a legacy/compatibility route but is not the active Antonia.",
    guardrail:
      "Do not route this back into the listening surface as active Antonia or a second Antonia.",
    mayUseDirectSupernoteBuilder: !0,
    shouldBuildSyntheticRootFollow: !0
  },
  "branch-a-line-traffic": {
    machineId: "branch-a-line-traffic",
    status: "wired",
    compositionPresetId: "spectralforge-v2-branch-a-line-traffic",
    emissionMode: "branch_a_line_traffic",
    label: "Antonia",
    summary:
      "Antonia is the Branch-A line-body reading and the only active Antonia listening mode.",
    guardrail:
      "Do not output this as the 5.69 direct interpretation, Bert, Cecilia, or a material body; refactoring must not relabel this sound surface.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !0
  },
  "branch-b573-synth-window": {
    machineId: "branch-b573-synth-window",
    status: "wired",
    compositionPresetId: "spectralforge-v2-b573-synth-window-body",
    emissionMode: "branch_b_5_73_synth_window_body",
    label: "Bert",
    summary:
      "Bert is active as a stretchable synth-prism listening mode: dense carrier columns are translated into synthetic voices with LocalField curves.",
    guardrail:
      "B_5.73 must not again be exposed as Body Listening, the C interval body, or Legacy Supernote.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !0
  },
  "branch-c-interval-body": {
    machineId: "branch-c-interval-body",
    status: "wired",
    compositionPresetId: "spectralforge-v2-interval-window-body",
    emissionMode: "branch_c_interval_window_body",
    label: "Cecilia",
    summary:
      "Cecilia reads dense time-frequency zones as synthetic vocal/polytrace voices with LocalField.",
    guardrail:
      "C must not be replaced by B_5.73 or Legacy Supernote; this path uses interval-window metadata rather than a direct segment-note fallback interpretation.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !0
  }
};
function gK(e) {
  return BE[e?.machineId ?? "branch-a-line-traffic"] ?? BE["branch-a-line-traffic"];
}
const yOe = [
  {
    id: "ordered",
    label: "V2 Ordered",
    color: "#a78bfa",
    role: "companion",
    preset: "bowGlass",
    volume: 0.66,
    pan: -0.14
  },
  {
    id: "body",
    label: "V2 Body",
    color: "#38bdf8",
    role: "bass",
    preset: "amberPad",
    volume: 0.72,
    pan: 0.02
  },
  {
    id: "residual",
    label: "V2 Residual",
    color: "#34d399",
    role: "texture",
    preset: "dustTexture",
    volume: 0.48,
    pan: 0.16
  },
  {
    id: "transient",
    label: "V2 Transient",
    color: "#f59e0b",
    role: "aux",
    preset: "woodPulse",
    volume: 0.46,
    pan: -0.02
  }
];
function SOe(e) {
  return Math.max(1, Math.round(Number.isFinite(e) ? e : 1));
}
function AOe(e) {
  return e.anchorsByTime.flat().filter(Boolean);
}
function xOe(e, t = 220) {
  if (!e.length) return t;
  const n = [...e]
      .filter((o) => Number.isFinite(o.centerHz) && o.centerHz > 20)
      .sort((o, i) => i.energy - o.energy),
    r = n.slice(0, Math.min(24, n.length));
  if (!r.length) return t;
  let a =
    r.reduce((o, i) => o + i.centerHz * Math.max(0.001, i.energy), 0) /
    Math.max(
      0.001,
      r.reduce((o, i) => o + Math.max(0.001, i.energy), 0)
    );
  for (; a > 440;) a /= 2;
  for (; a < 110;) a *= 2;
  return clampFinite(a, 55, 880);
}
function MOe(e) {
  return new Map((e?.cells ?? []).map((t) => [t.id, t]));
}
function bK(e) {
  let t = d_(e.anchor.regime),
    n = Math.max(0.01, e.anchor.energy);
  const r = { ordered: 0, body: 0, residual: 0, transient: 0 };
  for (const o of e.allocationCells ?? []) {
    const i = e.materialCellMap.get(o.cellId);
    i && (r[f8e(i.kind)] += o.weight);
  }
  if (e.binding && e.donorAtlas) {
    const o = new Map(e.donorAtlas.cells.map((i) => [i.id, i]));
    e.binding.donorCellIds.forEach((i, s) => {
      const l = o.get(i),
        c = Math.max(0, e.binding?.weights[s] ?? 0);
      !l || c <= 0.001 || (r[d_(l.regime)] += c * 0.7);
    });
  }
  const a = e.materialInterpretationProfile?.carrierReading.roleWeights;
  if (a) {
    const o = clampFinite(
      e.materialInterpretationProfile?.carrierReading.donorMaterialLoad ?? 0.35,
      0.12,
      0.62
    );
    ((r.ordered += a.ordered * o),
      (r.body += a.body * o),
      (r.residual += a.residual * o),
      (r.transient += a.transient * o),
      (n += (e.materialInterpretationProfile?.carrierReading.carrierRespect ?? 0) * 0.06));
  }
  return (
    Object.keys(r).forEach((o) => {
      r[o] > n && ((t = o), (n = r[o]));
    }),
    { layer: t, weight: clampFinite(n, 0.01, 1) }
  );
}
function ROe(e, t) {
  const n = Math.max(1, Math.round(Math.max(1, t) / 36));
  return Math.round(Math.max(0, e.centerBin) / n);
}
function COe(e, t) {
  const n = clampFinite(t?.densityCompression ?? 0.35, 0, 1),
    r = Math.pow(10, clampFinite(t?.headroomDb ?? 0, -36, 3) / 20),
    a =
      0.16 +
      e.energy * (0.58 * (1 - n * 0.42)) +
      e.ridgeness * 0.1 +
      e.continuity * 0.12 +
      e.layerWeight * 0.17 +
      Math.min(0.12, e.sampleCount * 0.008);
  return clampFinite(a * r, 0.04, 0.95);
}
function kOe(e, t, n) {
  const r = clampFinite(n?.microOffsetStrength ?? 0.34, 0, 1);
  if (r <= 0.001) return 0;
  const a = { ordered: -0.45, body: 0.1, residual: 0.32, transient: -0.18 },
    o = clampFinite(e.energy * 0.45 + e.ridgeness * 0.25 + Math.min(0.3, e.sampleCount * 0.012), 0, 1),
    i = ((t % 5) - 2) / 2;
  return clampFinite((a[e.layer] * 0.45 + i * 0.55) * o * r * 0.12, -0.18, 0.18);
}
function POe(e, t) {
  const n = clampFinite(t?.densityCompression ?? 0.46, 0, 1),
    r = clampFinite(0.82 + e.continuity * 0.22 + e.ridgeness * 0.12, 0.72, 1.12),
    a = t?.safetyMode === "streng" ? 0.82 : t?.safetyMode === "frei" ? 1.04 : 0.94;
  return clampFinite(r * a * (1 - n * 0.18), 0.58, 1.1);
}
function IOe(e, t) {
  const n = clampFinite(t?.stretchElasticity ?? 0.5, 0, 1);
  return e.layer === "transient"
    ? clampFinite(0.72 + n * 0.18, 0.62, 0.96)
    : e.layer === "residual"
      ? clampFinite(0.84 + n * 0.3, 0.78, 1.18)
      : clampFinite(0.88 + n * 0.24 + e.continuity * 0.12, 0.78, 1.22);
}
function oA(e, t) {
  const n = t?.carrierReading.roleWeights;
  if (!n) return 1;
  const r = n[e];
  return clampFinite(0.82 + r * 0.72, 0.74, 1.18);
}
function Kk(e, t) {
  const n = t?.carrierReading;
  return n
    ? e === "transient"
      ? clampFinite(0.42 + n.transientPulse * 0.32, 0.38, 0.82)
      : e === "residual"
        ? clampFinite(0.68 + n.residualDust * 0.22 + n.releaseBias * 0.12, 0.62, 1.05)
        : e === "ordered"
          ? clampFinite(0.78 + n.carrierRespect * 0.26 + n.releaseBias * 0.12, 0.72, 1.18)
          : clampFinite(0.74 + n.bodyContinuity * 0.32 + n.releaseBias * 0.1, 0.68, 1.15)
    : e === "transient"
      ? 0.68
      : 1;
}
function EOe(e) {
  const t = e.anchor.clusterId ? "cluster:" + e.anchor.clusterId : "lane:" + e.spectralLane;
  if (e.layer === "transient") {
    const n = Math.max(1, Math.round(e.totalBeats * 2)),
      r = Math.floor(clampFinite(e.anchor.timeIndex / Math.max(1, e.width), 0, 0.999999) * n);
    return e.layer + ":b" + r + ":" + t;
  }
  return e.layer + ":" + t;
}
function FOe(e) {
  const t = new Map();
  for (const a of e.anchors) {
    if (a.energy <= 0.003 || !Number.isFinite(a.centerHz) || a.centerHz <= 20) continue;
    const o = e.bindingByAnchorId.get(a.id),
      { layer: i, weight: s } = bK({
        anchor: a,
        allocationCells: e.allocationByTime.get(a.timeIndex),
        materialCellMap: e.materialCellMap,
        binding: o,
        donorAtlas: e.donorAtlas,
        materialInterpretationProfile: e.materialInterpretationProfile
      }),
      l = ROe(a, e.height),
      c = EOe({ anchor: a, layer: i, spectralLane: l, width: e.width, totalBeats: e.totalBeats }),
      d = t.get(c) ?? { key: c, layer: i, spectralLane: l, samples: [] };
    (d.samples.push({ anchor: a, layerWeight: s }), t.set(c, d));
  }
  const n = Math.max(1, Math.round(e.width / Math.max(8, e.totalBeats * 2))),
    r = [];
  for (const a of t.values()) {
    const o = a.samples.sort(
      (c, d) => c.anchor.timeIndex - d.anchor.timeIndex || c.anchor.centerHz - d.anchor.centerHz
    );
    let i = [],
      s = -1 / 0;
    const l = () => {
      if (!i.length) return;
      let c = 0,
        d = 0,
        p = 0,
        f = 0,
        b = 0,
        g = 0,
        y = i[0].anchor;
      for (const v of i) {
        const w = Math.max(0.001, v.anchor.energy * v.layerWeight);
        ((c += v.anchor.centerHz * w),
          (d += w),
          (p += v.anchor.energy),
          (f += v.anchor.ridgeness * w),
          (b += v.anchor.continuity * w),
          (g += v.layerWeight * w),
          v.anchor.energy > y.energy && (y = v.anchor));
      }
      const x = Math.min(...i.map((v) => v.anchor.timeIndex)),
        A = Math.max(...i.map((v) => v.anchor.timeIndex)),
        M = `sf-v2-line-${a.key.replace(/[^a-z0-9_-]+/gi, "-")}-${r.length}`;
      (r.push({
        id: M,
        layer: a.layer,
        spectralLane: a.spectralLane,
        startTimeIndex: x,
        endTimeIndex: A,
        centerHz: clampFinite(c / Math.max(0.001, d), 20, 12e3),
        energy: clampFinite(p / Math.max(1, i.length), 0, 1),
        continuity: clampFinite(b / Math.max(0.001, d), 0, 1),
        ridgeness: clampFinite(f / Math.max(0.001, d), 0, 1),
        layerWeight: clampFinite(g / Math.max(0.001, d), 0, 1),
        regime: y.regime,
        sampleCount: i.length
      }),
        (i = []));
    };
    for (const c of o)
      (i.length && c.anchor.timeIndex - s > n && l(), i.push(c), (s = c.anchor.timeIndex));
    l();
  }
  return r;
}
function g_(e) {
  const t = Math.max(1, e.endTimeIndex - e.startTimeIndex + 1);
  return (
    e.energy * 0.5 +
    e.continuity * 0.18 +
    e.layerWeight * 0.18 +
    Math.min(0.18, Math.log1p(t) * 0.04) +
    Math.min(0.16, e.sampleCount * 0.006)
  );
}
function TOe(e, t, n, r) {
  if (e.length <= t)
    return [...e].sort((l, c) => l.startTimeIndex - c.startTimeIndex || l.centerHz - c.centerHz);
  const a = new Map(),
    o = Math.max(8, Math.min(64, Math.round(r * 2))),
    i = new Map();
  for (const l of e) {
    const c = (l.startTimeIndex + l.endTimeIndex) / 2,
      d = Math.floor(clampFinite(c / Math.max(1, n), 0, 0.999999) * o),
      p = i.get(d) ?? [];
    (p.push({ segment: l, score: g_(l) }), i.set(d, p));
  }
  for (const l of [...i.keys()].sort((c, d) => c - d)) {
    const c = (i.get(l) ?? []).sort((d, p) => p.score - d.score);
    for (const d of c.slice(0, 2)) {
      if (a.size >= t) break;
      a.set(d.segment.id, d.segment);
    }
    if (a.size >= t) break;
  }
  const s = e
    .filter((l) => !a.has(l.id))
    .map((l) => ({ segment: l, score: g_(l) }))
    .sort((l, c) => c.score - l.score);
  for (const l of s) {
    if (a.size >= t) break;
    a.set(l.segment.id, l.segment);
  }
  return [...a.values()].sort(
    (l, c) => l.startTimeIndex - c.startTimeIndex || l.centerHz - c.centerHz
  );
}
function LOe(e) {
  if (!e.length) return { start: null, end: null, duration: 0 };
  const t = e
    .map((a) => ({ start: Math.min(a.start, a.end), end: Math.max(a.start, a.end) }))
    .sort((a, o) => a.start - o.start || a.end - o.end);
  let n = 0,
    r = { ...t[0] };
  for (let a = 1; a < t.length; a += 1) {
    const o = t[a];
    o.start <= r.end
      ? (r.end = Math.max(r.end, o.end))
      : ((n += Math.max(0, r.end - r.start)), (r = { ...o }));
  }
  return (
    (n += Math.max(0, r.end - r.start)),
    { start: t[0].start, end: t.reduce((a, o) => Math.max(a, o.end), t[0].end), duration: n }
  );
}
function yK(e) {
  const t = SOe(e.bars),
    n = 4,
    r = Math.max(1, t * n),
    a = Math.max(1, e.skeleton.width || 1),
    o = r / a,
    i = AOe(e.skeleton),
    s = e.carrierIntegralParams ?? null,
    l = gK(e.carrierIntegralRouteSignature),
    c = xOe(i),
    d = null,
    p = new Map(e.bindingPreview.map((Q) => [Q.carrierAnchorId, Q])),
    f = MOe(e.materialField),
    b = y8e(e.materialAllocationPreview),
    g = { ordered: 0, body: 0, residual: 0, transient: 0 },
    y =
      l.machineId === "branch-a-line-traffic" &&
      l.shouldBuildSyntheticRootFollow &&
      e.donorUseMode === "synthetic_pigment",
    x =
      l.machineId === "branch-b573-synth-window" &&
      l.shouldBuildSyntheticRootFollow &&
      e.donorUseMode === "synthetic_pigment",
    A =
      l.machineId === "branch-c-interval-body" &&
      l.shouldBuildSyntheticRootFollow &&
      e.donorUseMode === "synthetic_pigment",
    M = x
      ? Q8e({
          skeleton: e.skeleton,
          bindingByAnchorId: p,
          allocationByTime: b,
          materialCellMap: f,
          materialAllocationPreview: e.materialAllocationPreview,
          donorAtlas: e.donorAtlas,
          materialInterpretationProfile: e.materialInterpretationProfile,
          resolveLayerForAnchor: bK,
          width: a,
          height: Math.max(1, e.skeleton.height || 1),
          totalBeats: r,
          beatsPerColumn: o,
          baseHz: c
        })
      : null,
    v = A
      ? B8e({
          skeleton: e.skeleton,
          bindingPreview: e.bindingPreview,
          donorAtlas: e.donorAtlas,
          materialField: e.materialField,
          materialAllocationPreview: e.materialAllocationPreview,
          materialInterpretationProfile: e.materialInterpretationProfile,
          totalBeats: r,
          baseHz: c
        })
      : null,
    w = e.carrierLoopBodyShadowProbe?.enabled
      ? hOe({
          enabled: !0,
          plan: A ? v : null,
          durationSec: Math.max(0.005, e.durationSec),
          totalBeats: r,
          baseHz: c,
          sourcePresetId: l.compositionPresetId,
          controlSampleRate: e.carrierLoopBodyShadowProbe.controlSampleRate,
          pitchRole: e.carrierLoopBodyShadowProbe.pitchRole,
          sourceIdentity: e.carrierLoopBodyShadowProbe.sourceIdentity
        })
      : null,
    R =
      e.carrierLoopBodyPreviewCandidate?.enabled && A && v
        ? fK({
            plan: v,
            durationSec: Math.max(0.005, e.durationSec),
            totalBeats: r,
            baseHz: c,
            sourcePresetId: l.compositionPresetId,
            sourceIdentity: e.carrierLoopBodyPreviewCandidate.sourceIdentity,
            controlSampleRate: e.carrierLoopBodyPreviewCandidate.controlSampleRate,
            pitchRole: e.carrierLoopBodyPreviewCandidate.pitchRole
          })
        : null,
    k = R ? bOe(R) : null,
    I = s ? Math.max(1, Math.min(512, Math.floor(Math.min(s.maxVoices, s.maxWindows * 4)))) : 128,
    E = (M?.voices ?? [])
      .slice(0, I)
      .map(
        (Q, ne) => (
          (g[Q.layer] += 1),
          {
            id: Q.id + "-" + ne,
            trackId: Q.layer,
            startBeat: clampFinite(Q.startBeat, 0, r - 0.03125),
            durationBeats: clampFinite(Q.durationBeats, 0.0625, r),
            gridStepOffset: 0,
            channelIndex: 0,
            octaveOffset: 0,
            velocity: clampFinite(Q.velocity * oA(Q.layer, e.materialInterpretationProfile), 0.04, 0.92),
            gate: clampFinite(Q.gate * Kk(Q.layer, e.materialInterpretationProfile), 0.18, 1.25),
            lineId: Q.windowId,
            lineHz: clampFinite(Q.centerHz, 20, 12e3),
            instrumentPresetOverride: null,
            noteClass: "standard",
            renderSourceKind: "synth-live",
            sourceMaterialId: null,
            anchorHz: clampFinite(Q.centerHz, 20, 12e3),
            sourceTempoBpm: Math.max(1, e.bpm),
            sourceLoopDurationSec: Math.max(0.005, e.durationSec),
            sampleOffsetSec: null,
            samplePlaybackDurationSec: null,
            fadeInBeats: s?.fadeInBeats ?? 0.055,
            fadeOutBeats: s?.fadeOutBeats ?? 0.14,
            localField: Q.localField,
            spectralWindowMeta: null
          }
        )
      ),
    F = s ? Math.max(1, Math.min(512, Math.floor(Math.min(s.maxVoices, s.maxWindows * 4)))) : 128,
    L = (v?.voices ?? [])
      .slice(0, F)
      .map(
        (Q, ne) => (
          (g[Q.trackId] += 1),
          {
            id: Q.id + "-" + ne,
            trackId: Q.trackId,
            startBeat: clampFinite(Q.startBeat, 0, r - 0.03125),
            durationBeats: clampFinite(Q.durationBeats, 0.0625, r),
            gridStepOffset: 0,
            channelIndex: 0,
            octaveOffset: 0,
            velocity: clampFinite(Q.velocity * oA(Q.trackId, e.materialInterpretationProfile), 0.04, 0.92),
            gate: clampFinite(Q.gate * Kk(Q.trackId, e.materialInterpretationProfile), 0.18, 1.25),
            lineId: Q.windowId,
            lineHz: clampFinite(Q.lineHz, 20, 12e3),
            instrumentPresetOverride: null,
            noteClass: "standard",
            renderSourceKind: "synth-live",
            sourceMaterialId: null,
            anchorHz: clampFinite(Q.lineHz, 20, 12e3),
            sourceTempoBpm: Math.max(1, e.bpm),
            sourceLoopDurationSec: Math.max(0.005, e.durationSec),
            sampleOffsetSec: null,
            samplePlaybackDurationSec: null,
            fadeInBeats: s?.fadeInBeats ?? 0.075,
            fadeOutBeats: s?.fadeOutBeats ?? 0.18,
            localField: Q.localField,
            spectralWindowMeta: Q.spectralWindowMeta
          }
        )
      ),
    B =
      x || A
        ? []
        : FOe({
            anchors: i,
            width: a,
            totalBeats: r,
            height: Math.max(1, e.skeleton.height || 1),
            bindingByAnchorId: p,
            allocationByTime: b,
            materialCellMap: f,
            donorAtlas: e.donorAtlas,
            materialInterpretationProfile: e.materialInterpretationProfile
          }),
    O = e.donorUseMode === "synthetic_pigment" ? 220 : 96,
    T = s ? Math.max(1, Math.min(512, Math.floor(Math.min(s.maxLines, s.maxVoices)))) : O,
    _ = x || A ? [] : TOe(B, T, a, r),
    G = s?.minVoiceDurationBeats ?? null,
    j = s?.fadeInBeats ?? 0,
    N = s?.fadeOutBeats ?? 0,
    W = _.map((Q, ne) => {
      g[Q.layer] += 1;
      const ee = Q.startTimeIndex * o,
        ie = y ? kOe(Q, ne, s) : 0,
        de = clampFinite(ee + ie, 0, r - 0.03125),
        oe = Math.min(r, (Q.endTimeIndex + 1) * o),
        ue = Q.layer === "transient" ? Math.max(0.0625, o * 1.1) : Math.max(0.25, o * 2.2),
        fe = G !== null ? Math.max(Q.layer === "transient" ? 0.0625 : 0.12, G) : ue,
        he = Math.max(fe, oe - de),
        re = clampFinite(he, 0.0625, Math.max(0.0625, r - de)),
        le = Kk(Q.layer, e.materialInterpretationProfile),
        Ae = y ? POe(Q, s) : 1,
        ce = y ? IOe(Q, s) : 1,
        ge = clampFinite(COe(Q, s) * oA(Q.layer, e.materialInterpretationProfile) * Ae, 0.04, 0.98);
      return {
        id: (y ? "branch-a-traffic-" : "") + Q.id + "-" + ne,
        trackId: Q.layer,
        startBeat: de,
        durationBeats: re,
        gridStepOffset: 0,
        channelIndex: 0,
        octaveOffset: 0,
        velocity: ge,
        gate: clampFinite(le * ce, 0.08, 1.32),
        lineId: y ? "branch-a-traffic|" + Q.id : Q.id,
        lineHz: clampFinite(Q.centerHz, 20, 12e3),
        instrumentPresetOverride: null,
        noteClass: "standard",
        renderSourceKind: "synth-live",
        sourceMaterialId: null,
        anchorHz: clampFinite(Q.centerHz, 20, 12e3),
        sourceTempoBpm: Math.max(1, e.bpm),
        sourceLoopDurationSec: Math.max(0.005, e.durationSec),
        sampleOffsetSec: null,
        samplePlaybackDurationSec: null,
        fadeInBeats: y ? clampFinite(j || 0.025, 0, re * 0.35) : j,
        fadeOutBeats: y ? clampFinite(N || 0.07, 0, re * 0.4) : N,
        localField: null,
        spectralWindowMeta: null
      };
    }),
    V = x ? E : A ? L : W,
    U = yOe.map((Q) => ({
      id: Q.id,
      label: Q.label,
      color: Q.color,
      instrumentRole: Q.role,
      instrumentPreset: Q.preset,
      patternPresetId: null,
      enabled: g[Q.id] > 0,
      volume: clampFinite(Q.volume * oA(Q.id, e.materialInterpretationProfile), 0.05, 1),
      pan: Q.pan
    })),
    H = U.map((Q) => ({
      id: Q.id,
      instrumentPreset: Q.instrumentPreset,
      patternPresetId: null,
      enabled: Q.enabled,
      volume: Q.volume,
      pan: Q.pan
    })),
    q =
      U.some(
        (Q) => typeof Q.instrumentPreset == "string" && Q.instrumentPreset.startsWith("sample:")
      ) ||
      V.some(
        (Q) =>
          typeof Q.instrumentPresetOverride == "string" &&
          Q.instrumentPresetOverride.startsWith("sample:")
      ),
    K = LOe(
      V.map((Q) => ({
        start: Q.startBeat,
        end: Math.min(r, Q.startBeat + Q.durationBeats * clampFinite(Q.gate || 1, 0.05, 2))
      }))
    ),
    Y = V.reduce((Q, ne) => Math.max(Q, ne.durationBeats * clampFinite(ne.gate || 1, 0.05, 2)), 0),
    J = V.filter((Q) => Q.spectralWindowMeta).length,
    Z = {
      sourceKind: "synth",
      renderMode: "direct",
      anchorGridStep: d,
      synthPattern: {
        bars: t,
        beatsPerBar: n,
        stepsPerBar: 16,
        segmentCount: Math.max(1, Math.round(a / Math.max(1, t))),
        baseHz: c,
        tuning: "floating-frequency",
        repetitionModel: "frequency-ratio",
        activeTrackIds: U.filter((Q) => Q.enabled).map((Q) => Q.id),
        tracks: U,
        notes: V
      },
      synthPatch: {
        compositionPresetId: l.compositionPresetId,
        baseHz: c,
        tuning: "floating-frequency",
        repetitionModel: "frequency-ratio",
        trackPatches: H,
        carrierIntegralTimbre: e.carrierIntegralTimbre ?? null
      },
      formantWindowPlan: null
    },
    te = clampFinite(K.duration / Math.max(0.001, r), 0, 1),
    X = te >= 0.55 || V.length === 0;
  return {
    config: Z,
    carrierLoopBodyPreviewCandidateCurveSet: R,
    carrierLoopBodyRootFollowModulationPlan: k,
    summary: {
      eligible:
        e.donorUseMode === "synthetic_pigment" &&
        V.length > 0 &&
        !q &&
        l.shouldBuildSyntheticRootFollow,
      mode: V.length > 0 ? "spectralforge_v2_synthetic_event" : "none",
      sourceKind: "synth",
      renderMode: "direct",
      bars: t,
      bpm: Math.max(1, e.bpm),
      beatsPerBar: n,
      durationSec: Math.max(0.005, e.durationSec),
      totalBeats: r,
      coveredStartBeat: K.start,
      coveredEndBeat: K.end,
      coveredDurationBeats: K.duration,
      activeDurationRatio: te,
      maxLineDurationBeats: Y,
      baseHz: c,
      anchorGridStep: d,
      pitchMode: "floating_frequency_signature",
      tuningSource: "spectralforge_v2_carrier_signature",
      tuning: "floating-frequency",
      repetitionModel: "frequency-ratio",
      usesPitchQuantization: !1,
      usesHardcodedTuning: !1,
      trackCount: U.filter((Q) => Q.enabled).length,
      lineCount: V.length,
      noteCount: V.length,
      layerLineCounts: g,
      branchALineTrafficCount: y ? V.length : 0,
      branchALineTrafficMicroOffsetCount: y
        ? V.filter((Q) => typeof Q.lineId == "string" && Q.lineId.startsWith("branch-a-traffic|"))
            .length
        : 0,
      intervalWindowCount: v?.summary.intervalWindowCount ?? 0,
      intervalWindowVoiceCount: v?.summary.intervalWindowVoiceCount ?? 0,
      spectralWindowMetaCount: J,
      b573WindowCount: M?.windowCount ?? 0,
      b573VoiceCount: M?.voices.length ?? 0,
      b573LocalFieldVoiceCount: E.filter((Q) => Q.localField).length,
      b573EmissionMode: M?.emissionMode ?? null,
      usesAudioBuffer: !1,
      usesGranularPlayback: !1,
      usesSamplePresets: q,
      rootFollowPitchMode: "live_frequency_anchor",
      carrierIntegralMachineId: e.carrierIntegralRouteSignature?.machineId ?? null,
      carrierIntegralBodySourceMode: e.carrierIntegralRouteSignature?.bodySourceMode ?? null,
      carrierIntegralParamsHash: e.carrierIntegralRouteSignature?.paramsHash ?? null,
      carrierIntegralRuntimeStatus: l.status,
      carrierIntegralEmissionMode: l.emissionMode,
      carrierLoopBodyShadowProbe: w,
      carrierIntegralParamSummary: s
        ? {
            maxVoices: s.maxVoices,
            maxLines: s.maxLines,
            maxWindows: s.maxWindows,
            fadeInBeats: s.fadeInBeats,
            fadeOutBeats: s.fadeOutBeats,
            densityCompression: s.densityCompression,
            localFieldDepth: s.localFieldDepth,
            stretchElasticity: s.stretchElasticity,
            safetyMode: s.safetyMode
          }
        : null,
      reason: l.shouldBuildSyntheticRootFollow
        ? y && V.length > 0
          ? l.summary +
            " · Linien " +
            V.length +
            "· Micro Offset" +
            V.filter((Q) => typeof Q.lineId == "string" && Q.lineId.startsWith("branch-a-traffic|"))
              .length +
            "."
          : y && V.length === 0
            ? "A line traffic is active, but no guided lines could be derived from this carrier."
            : x && V.length > 0
              ? l.summary +
                "· B_5.73 Windows" +
                (M?.windowCount ?? 0) +
                "· Voices" +
                V.length +
                " · LocalField " +
                E.filter((Q) => Q.localField).length +
                "."
              : x && V.length === 0
                ? "B_5.73 Synth Window is active, but no dense column windows could be derived from this carrier."
                : A && V.length > 0
                  ? l.summary +
                    " · Cecilia-Klangfarbengewebe " +
                    (v?.summary.intervalWindowCount ?? 0) +
                    "Windows ·" +
                    V.length +
                    "Voices."
                  : A && V.length === 0
                    ? "C interval body is active, but no dense windows could be derived from this carrier."
                    : V.length === 0
                      ? "No V2 lines could be derived for Root Follow."
                      : q
                        ? "The plan contains sample presets and is therefore not purely synthetic."
                        : e.donorUseMode === "synthetic_pigment"
                          ? X
                            ? l.summary
                            : "V2 was prepared synthetically, but does not yet cover the full painted bar span."
                          : "Raw Texture V2 remains marked for Root Follow as a granular audio mode."
        : l.guardrail
    }
  };
}
