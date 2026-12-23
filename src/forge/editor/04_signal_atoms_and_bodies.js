/* Spectral Forge Signal Atoms, Loop Body Plans & Resonance Mapping
 * Formatted from single-line minified source in Wave 4 (zero semantic changes).
 * Reference: origin/reference/ts-400.2:src/features/l3lab/spectralForge/integral/branchCCarrierLoopBodyResonanceMapping.ts
 */
const py = 96, h8e = 96;
function rn(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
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
  return e.length ? e.length === n ? e.map((r) => rn(r, -1, 1)) : new Array(n).fill(0).map((r, a) => {
    const i = a / Math.max(1, n - 1) * Math.max(0, e.length - 1), s = Math.floor(i), l = Math.min(e.length - 1, s + 1), c = i - s;
    return rn((e[s] ?? 0) * (1 - c) + (e[l] ?? 0) * c, -1, 1);
  }) : new Array(n).fill(0);
}
function qk(e) {
  const t = Math.max(1e-4, ...e.map((n) => Math.max(0, n)));
  return e.map((n) => rn(n / t, 0, 1));
}
function S8e(e, t = 1) {
  if (!e.length) return [];
  const n = e.reduce((a, o) => a + o, 0) / e.length, r = Math.max(1e-4, ...e.map((a) => Math.abs(a - n)));
  return e.map((a) => rn((a - n) / r * t, -1, 1));
}
function m_(e) {
  const t = hy(e, h8e);
  return { edgeHandles: { left: t[0] ?? 0, right: t[t.length - 1] ?? 0 }, deformation: { resolution: t.length, curve: t, interior: [...t], xOffsets: new Array(t.length).fill(0), smoothing: 0.48 } };
}
function v8e(e, t) {
  const n = e.energyGraph.map((i, s) => {
    const l = e.densityGraph[s] ?? i, c = t === "surface" ? -0.08 : t === "skin" ? -0.12 : t === "articulation" ? -0.18 : -0.04;
    return rn((i * 0.72 + l * 0.28 - 0.5) * 0.55 + c, -0.42, 0.42);
  }), r = e.centroidGraph.map((i, s) => {
    const l = e.spreadGraph[s] ?? 0;
    return rn(i * (t === "body" ? 0.11 : t === "surface" ? 0.18 : t === "skin" ? 0.08 : 0.04) + l * (t === "surface" ? 0.035 : 0.012), -0.22, 0.22);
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
    const k = rn(e.materialInterpretationProfile?.carrierReading.donorMaterialLoad ?? 0.35, 0.1, 0.6);
    n.ordered += p.ordered * k, n.body += p.body * k, n.residual += p.residual * k, n.transient += p.transient * k;
  }
  const f = t.length ? t.reduce((k, I) => k + Math.max(0, I.energy), 0) / t.length : 0, b = t.length ? ss(t, (k) => k.energy, (k) => k.continuity, 0) : 0, g = t.length ? ss(t, (k) => k.energy, (k) => 1 - k.ridgeness, 0) : 0, y = t.length ? ss(t, (k) => k.energy, (k) => k.regime === "transient" ? 1 : 0, 0) : 0, x = t.length ? ss(t, (k) => k.energy, (k) => k.centerBin, 0) : 0, A = t.length ? ss(t, (k) => k.energy, (k) => k.centerHz, 220) : 220, M = t.length ? Math.min(...t.map((k) => k.centerBin - k.bandwidthBins * 0.5)) : 0, v = t.length ? Math.max(...t.map((k) => k.centerBin + k.bandwidthBins * 0.5)) : 0, w = t.length ? Math.sqrt(ss(t, (k) => k.energy, (k) => Math.pow(k.centerBin - x, 2), 0)) : 0, R = t.length * Math.max(0.02, f) * (0.45 + b * 0.55) * (1 + Math.min(0.4, w / Math.max(1, e.height) * 3.2));
  return { timeIndex: e.timeIndex, anchors: t, anchorCount: t.length, bindingCount: r, allocationCount: a, energy: rn(f, 0, 1), density: R, centroidBin: rn(x, 0, Math.max(1, e.height)), spreadBins: rn(w, 0, Math.max(1, e.height)), minBin: rn(M, 0, Math.max(1, e.height)), maxBin: rn(v, 0, Math.max(1, e.height)), centroidHz: rn(A, 20, 12e3), continuity: rn(b, 0, 1), roughness: rn(g, 0, 1), transientness: rn(y, 0, 1), layerScores: n, donorPigment: d > 0 ? { resonanceTint: rn(o / d, 0, 1), residualTint: rn(i / d, 0, 1), transientTint: rn(s / d, 0, 1), noiseColor: rn(l / d, 0, 1), leakRisk: rn(c / d, 0, 1) } : void 0 };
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
  return { resonanceTint: rn(n.resonanceTint / t.length, 0, 1), residualTint: rn(n.residualTint / t.length, 0, 1), transientTint: rn(n.transientTint / t.length, 0, 1), noiseColor: rn(n.noiseColor / t.length, 0, 1), leakRisk: rn(n.leakRisk / t.length, 0, 1) };
}
function C8e(e) {
  const t = e.columns.filter((R) => R.anchorCount > 0), n = t.reduce((R, k) => R + k.anchorCount, 0), r = t.reduce((R, k) => R + k.bindingCount, 0), a = t.reduce((R, k) => R + k.allocationCount, 0), o = cK();
  for (const R of t) Object.keys(o).forEach((k) => {
    o[k] += R.layerScores[k];
  });
  const i = Math.min(...e.columns.map((R) => R.timeIndex)), s = Math.max(...e.columns.map((R) => R.timeIndex)), l = rn(i / Math.max(1, e.width) * e.totalBeats, 0, e.totalBeats), c = rn((s + 1) / Math.max(1, e.width) * e.totalBeats, l + e.totalBeats / Math.max(1, e.width), e.totalBeats), d = t.length ? Math.min(...t.map((R) => R.minBin)) : 0, p = t.length ? Math.max(...t.map((R) => R.maxBin)) : 0, f = t.length ? ss(t, (R) => Math.max(1e-3, R.energy * R.anchorCount), (R) => R.centroidBin, e.height * 0.5) : e.height * 0.5, b = t.length ? ss(t, (R) => Math.max(1e-3, R.energy * R.anchorCount), (R) => R.spreadBins, 0) : 0, g = t.map((R) => R.energy), y = qk(t.map((R) => R.density)), x = S8e(t.map((R) => R.centroidBin), 1), A = qk(t.map((R) => R.spreadBins)).map((R) => R * 2 - 1), M = t[0]?.centroidHz ?? e.baseHz, v = t[t.length - 1]?.centroidHz ?? e.baseHz, w = t.length ? ss(t, (R) => Math.max(1e-3, R.energy * R.anchorCount), (R) => R.centroidHz, e.baseHz) : e.baseHz;
  return { id: `sf-v2-interval-window-${e.index}`, startTimeIndex: i, endTimeIndex: s, startBeat: l, endBeat: c, layer: g8e(o), anchorCount: n, bindingCount: r, allocationCount: a, yMinBin: Math.round(d), yMaxBin: Math.round(p), yCentroidBin: Math.round(f), ySpread: rn(b, 0, e.height), energyGraph: hy(qk(g), py).map((R) => rn(R, 0, 1)), densityGraph: hy(y, py).map((R) => rn(R, 0, 1)), centroidGraph: hy(x, py), spreadGraph: hy(A, py), frequencyStartHz: rn(M, 20, 12e3), frequencyEndHz: rn(v, 20, 12e3), frequencyCentroidHz: rn(w, 20, 12e3), continuity: t.length ? rn(ss(t, (R) => R.anchorCount, (R) => R.continuity, 0), 0, 1) : 0, roughness: t.length ? rn(ss(t, (R) => R.anchorCount, (R) => R.roughness, 0), 0, 1) : 0, transientness: t.length ? rn(ss(t, (R) => R.anchorCount, (R) => R.transientness, 0), 0, 1) : 0, donorPigment: R8e(t.map((R) => R.donorPigment)) };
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
  return t === "body" ? rn(l + a * 0.18, 0.16, 0.9) : t === "surface" ? rn(l * 0.74 + o * 0.18 + e.ySpread * 8e-3, 0.1, 0.72) : t === "skin" ? rn(l * 0.56 + i * 0.2 + e.roughness * 0.14, 0.07, 0.56) : rn(l * 0.46 + s * 0.24 + e.transientness * 0.22, 0.06, 0.5);
}
function T8e(e, t) {
  const n = e.frequencyCentroidHz;
  return rn(t === "surface" ? n * (e.layer === "ordered" ? 1.5 : 1.25) : t === "skin" ? n * 0.72 : t === "articulation" ? n * 2 : n, 20, 12e3);
}
function L8e(e, t) {
  const n = [];
  for (const r of e) for (const a of I8e(r)) {
    const o = Math.max(0.0625, r.endBeat - r.startBeat);
    n.push({ id: `${r.id}-${a}`, windowId: r.id, role: a, trackId: P8e(r, a), startBeat: r.startBeat, durationBeats: o, lineHz: T8e(r, a), velocity: F8e(r, a, t), gate: a === "articulation" ? rn(0.38 + r.transientness * 0.4, 0.28, 0.74) : 1, localField: v8e(r, a), spectralWindowMeta: E8e(r, a) });
  }
  return n;
}
function B8e(e) {
  const t = Math.max(1, e.skeleton.width || 1), n = Math.max(1, e.skeleton.height || 1), r = x8e(e), a = r.reduce((c, d) => c + d.anchorCount, 0), o = k8e({ columns: r, totalBeats: e.totalBeats, width: t, height: n, baseHz: e.baseHz }), i = o.windows, s = L8e(i, e.materialInterpretationProfile), l = i.reduce((c, d) => c + d.anchorCount, 0);
  return { windows: i, voices: s, summary: { intervalWindowCount: i.length, intervalWindowVoiceCount: s.length, densestWindowAnchorCount: i.reduce((c, d) => Math.max(c, d.anchorCount), 0), maxWindowDensity: r.reduce((c, d) => Math.max(c, d.density), 0), denseColumnRatio: rn(o.denseColumnRatio, 0, 1), windowedAnchorCount: l, sourceAnchorCount: a } };
}
function Ma(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function Yc(e) {
  return Ma(e, -1, 1);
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
  return e.length ? e.length === 1 ? new Array(r).fill(Ma(e[0] ?? n, -1, 1)) : new Array(r).fill(0).map((a, o) => {
    const s = (r <= 1 ? 0 : o / Math.max(1, r - 1)) * Math.max(0, e.length - 1), l = Math.floor(s), c = Math.min(e.length - 1, l + 1), d = s - l, p = (e[l] ?? n) * (1 - d) + (e[c] ?? e[l] ?? n) * d;
    return Ma(p, -1, 1);
  }) : new Array(r).fill(n);
}
function p_(e, t) {
  const n = Math.max(1e-4, ...e.map((r) => Math.max(0, r)));
  return _p(e.map((r) => Ma(r / n, 0, 1)), t, 0);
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
    const s = r.length, l = r.filter((R) => R.bindingWeight > 0).length, c = o?.length ?? 0, d = r.reduce((R, k) => R + k.anchor.energy, 0), p = r.map((R) => ({ value: R.anchor.centerBin, weight: Math.max(1e-3, R.anchor.energy * R.layerWeight) })), f = ls(p, e.height * 0.5), b = s ? Math.sqrt(ls(r.map((R) => ({ value: Math.pow(R.anchor.centerBin - f, 2), weight: Math.max(1e-3, R.anchor.energy) })), 0)) : 0, g = s ? ls(r.map((R) => ({ value: R.anchor.continuity, weight: R.anchor.energy })), 0) : 0, y = s ? ls(r.map((R) => ({ value: 1 - R.anchor.ridgeness, weight: R.anchor.energy })), 0) : 0, x = s ? ls(r.map((R) => ({ value: R.anchor.regime === "transient" ? 1 : 0, weight: R.anchor.energy })), 0) : 0, A = s ? Ma(0.16 + y * 0.34 + x * 0.24 - g * 0.18, 0, 1) : 0, M = l > 0 ? 1.08 : 0.82, v = c > 0 ? 1.08 : 0.94, w = s ? Math.log1p(s) * Math.max(1e-3, d / s) * (0.56 + g * 0.44) * M * v : 0;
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
      n.push({ value: Ma(a.anchor.centerHz, 20, 12e3), weight: a.anchor.energy * a.layerWeight });
    });
  }), Ma(ls(n, t), 20, 12e3);
}
function H8e(e) {
  const t = e.profiles.filter((v) => v.anchorCount > 0);
  if (!t.length) return null;
  const n = t[0], r = t[t.length - 1], a = t.reduce((v, w) => v + w.anchorCount, 0), o = t.reduce((v, w) => v + w.bindingCount, 0), i = t.reduce((v, w) => v + w.allocationCount, 0), s = ls(t.map((v) => ({ value: v.yCentroidBin, weight: Math.max(1e-3, v.totalEnergy) })), e.height * 0.5), l = ls(t.map((v) => ({ value: v.ySpreadBins, weight: Math.max(1e-3, v.totalEnergy) })), 0), c = Math.max(16, Math.min(96, Math.round(t.length / 2))), d = p_(t.map((v) => v.totalEnergy), c), p = p_(t.map((v) => v.densityScore), c), f = Math.max(4, e.height * 0.16), b = _p(t.map((v) => Yc((v.yCentroidBin - s) / f)), c, 0), g = Math.max(2, e.height * 0.22), y = _p(t.map((v) => Ma(v.ySpreadBins / g, 0, 1)), c, 0), x = Qk([n], e.baseHz), A = Qk([r], e.baseHz), M = Qk(t, e.baseHz);
  return { id: `sf-v2-window-${e.index}-${n.timeIndex}-${r.timeIndex}`, startTimeIndex: n.timeIndex, endTimeIndex: r.timeIndex, startBeat: Ma(n.timeIndex * e.beatsPerColumn, 0, e.totalBeats), endBeat: Ma((r.timeIndex + 1) * e.beatsPerColumn, 0, e.totalBeats), layer: G8e(t), anchorCount: a, bindingCount: o, allocationCount: i, yMinBin: Math.min(...t.map((v) => v.yMinBin)), yMaxBin: Math.max(...t.map((v) => v.yMaxBin)), yCentroidBin: s, ySpreadBins: l, energyGraph: d, densityGraph: p, centroidGraph: b, spreadGraph: y, frequencyStartHz: x, frequencyEndHz: A, frequencyCentroidHz: M, continuity: Ma(ls(t.map((v) => ({ value: v.continuity, weight: v.totalEnergy })), 0), 0, 1), roughness: Ma(ls(t.map((v) => ({ value: v.roughness, weight: v.totalEnergy })), 0), 0, 1), transientness: Ma(ls(t.map((v) => ({ value: v.transientness, weight: v.totalEnergy })), 0), 0, 1), leakRisk: Ma(ls(t.map((v) => ({ value: v.leakRisk, weight: v.totalEnergy })), 0), 0, 1) };
}
function V8e(e) {
  return e.layer === "mixed" ? e.transientness > 0.44 ? "transient" : e.roughness > 0.54 ? "residual" : "body" : e.layer;
}
function W8e(e, t) {
  const n = e8e(e.densityGraph), a = 0.18 + e8e(e.energyGraph) * 0.34 + n * 0.18 + e.continuity * 0.12 + Math.min(0.14, Math.log1p(e.anchorCount) * 0.028);
  return Ma(a * (t === "body-core" ? 1 : t === "spectral-surface" ? 0.58 : t === "residual-skin" ? 0.42 : 0.34), 0.05, t === "body-core" ? 0.88 : 0.56);
}
function Ub(e, t, n) {
  const r = V8e(e), a = t === "spectral-surface" ? r === "transient" ? "ordered" : r : t === "residual-skin" ? "residual" : t === "transient-articulation" ? "transient" : r === "transient" ? "body" : r, o = Math.max(0.0625, e.endBeat - e.startBeat), i = t === "transient-articulation" ? null : O8e({ id: `sf-v2-local-field-${e.id}-${t}`, energyGraph: e.energyGraph, densityGraph: e.densityGraph, centroidGraph: e.centroidGraph, spreadGraph: e.spreadGraph, role: t });
  return { id: `sf-v2-window-voice-${e.id}-${t}-${n}`, windowId: e.id, role: t, layer: a, startBeat: e.startBeat, durationBeats: o, centerHz: Ma(e.frequencyCentroidHz, 20, 12e3), velocity: W8e(e, t), gate: t === "transient-articulation" ? 0.54 : t === "residual-skin" ? 0.86 : 1, localField: i, sourceWindow: e };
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
        a.durationBeats = Ma(Math.min(0.18, r * 0.35), 0.0625, r), a.startBeat = n.startBeat, t.push(a);
      }
    }
  }), t;
}
function Q8e(e) {
  const t = _8e(e), n = z8e(t), a = j8e({ profiles: t, threshold: n, width: e.width, height: e.height, totalBeats: e.totalBeats }).map((b, g) => H8e({ profiles: b, index: g, totalBeats: e.totalBeats, beatsPerColumn: e.beatsPerColumn, height: e.height, baseHz: e.baseHz })).filter((b) => !!b), o = q8e(a), i = t.reduce((b, g) => b + g.anchorCount, 0), s = a.reduce((b, g) => b + g.anchorCount, 0), l = t.filter((b) => b.anchorCount > 0 && b.densityScore >= n).length, c = t.filter((b) => b.anchorCount > 0).length, p = l >= Math.max(3, Math.round(e.width * 0.08)) && s >= Math.max(12, i * 0.18) && o.length > 0 ? "interval_window_body" : "line_segments", f = o.reduce((b, g) => (b[g.role] = (b[g.role] ?? 0) + 1, b), {});
  return { emissionMode: p, columnCount: e.width, activeColumnCount: c, denseColumnCount: l, activeColumnRatio: Ma(c / Math.max(1, e.width), 0, 1), denseColumnRatio: Ma(l / Math.max(1, e.width), 0, 1), windowCount: a.length, bodyWindowCount: f["body-core"] ?? 0, surfaceWindowCount: f["spectral-surface"] ?? 0, residualWindowCount: f["residual-skin"] ?? 0, transientWindowCount: f["transient-articulation"] ?? 0, anchorCount: i, collapsedAnchorCount: s, compressionRatio: o.length > 0 ? s / Math.max(1, o.length) : 0, windows: a, voices: o };
}
const dK = "carrier-loop-body-curve-contract-3.2.91.6.9.159", mK = { maxPitchRangeCents: 7200, maxLoopEdgePitchJumpCents: 80, maxLoopEdgeGainJump: 0.18, maxLoopEdgePresenceJump: 0.22, edgeWindowMs: 20 };
function Sr(e) {
  return Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0));
}
function LE(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function Uk(e, t) {
  return !Number.isFinite(e) || !Number.isFinite(t) || e <= 0 || t <= 0 ? 0 : 1200 * Math.log2(e / t);
}
function pK(e, t) {
  return !Number.isFinite(e) || !Number.isFinite(t) || e <= 0 || t <= 0 ? 0 : Math.max(1, Math.ceil(e * t));
}
function el(e) {
  if (!e.length) return { length: 0, min: 0, max: 0, mean: 0, first: 0, last: 0, maxAbs: 0, containsNonFinite: false };
  let t = 1 / 0, n = -1 / 0, r = 0, a = 0, o = false;
  for (const l of e) {
    if (!Number.isFinite(l)) {
      o = true;
      continue;
    }
    t = Math.min(t, l), n = Math.max(n, l), r += l, a = Math.max(a, Math.abs(l));
  }
  (t === 1 / 0 || n === -1 / 0) && (t = 0, n = 0);
  const i = Number.isFinite(e[0]) ? e[0] : 0, s = Number.isFinite(e[e.length - 1]) ? e[e.length - 1] : 0;
  return { length: e.length, min: t, max: n, mean: r / e.length, first: i, last: s, maxAbs: a, containsNonFinite: o };
}
function Kf(e, t, n) {
  const r = Math.max(0, Math.min(e.length, t)), a = Math.max(r, Math.min(e.length, n));
  if (a <= r) return 0;
  let o = 0, i = 0;
  for (let s = r; s < a; s += 1) {
    const l = e[s];
    Number.isFinite(l) && (o += l, i += 1);
  }
  return i > 0 ? o / i : 0;
}
function U8e(e) {
  const t = { ...mK, ...e.limits ?? {} }, n = Math.max(1, Math.ceil(t.edgeWindowMs / 1e3 * Math.max(1, e.controlSampleRate))), r = Math.min(e.pitchDetuneCents.length, e.gainCurve.length, e.presenceCurve.length);
  if (r <= 0) return { edgeWindowSamples: n, pitchEdgeJumpCents: 0, gainEdgeJump: 0, presenceEdgeJump: 0 };
  const a = Math.max(0, r - n);
  return { edgeWindowSamples: n, pitchEdgeJumpCents: Math.abs(Kf(e.pitchDetuneCents, 0, n) - Kf(e.pitchDetuneCents, a, r)), gainEdgeJump: Math.abs(Kf(e.gainCurve, 0, n) - Kf(e.gainCurve, a, r)), presenceEdgeJump: Math.abs(Kf(e.presenceCurve, 0, n) - Kf(e.presenceCurve, a, r)) };
}
function rA(e, t, n) {
  return e.length === 0 ? false : e.min < t || e.max > n;
}
function hK(e, t = {}) {
  const n = { ...mK, ...t }, r = /* @__PURE__ */ new Set(), a = pK(e.durationSec, e.controlSampleRate), o = [e.pitchDetuneCents.length, e.gainCurve.length, e.densityCurve.length, e.roughnessCurve.length, e.presenceCurve.length], i = o[0] ?? 0;
  (!Number.isFinite(e.durationSec) || e.durationSec <= 0) && r.add("invalid-duration"), (!Number.isFinite(e.controlSampleRate) || e.controlSampleRate <= 0) && r.add("invalid-control-sample-rate"), (!Number.isFinite(e.baseHz) || e.baseHz <= 0) && r.add("invalid-base-hz"), i <= 0 && r.add("empty-curve"), a > 0 && o.some((x) => x !== a) && r.add("curve-length-mismatch"), o.some((x) => x !== i) && r.add("curve-length-mismatch");
  const s = el(e.pitchDetuneCents), l = el(e.gainCurve), c = el(e.densityCurve), d = el(e.roughnessCurve), p = el(e.presenceCurve);
  [s, l, c, d, p].some((x) => x.containsNonFinite) && r.add("non-finite-curve-value"), s.max - s.min > n.maxPitchRangeCents && r.add("pitch-range-wide"), rA(l, 0, 1) && r.add("gain-range-out-of-bounds"), rA(c, 0, 1) && r.add("density-range-out-of-bounds"), rA(d, 0, 1) && r.add("roughness-range-out-of-bounds"), rA(p, 0, 1) && r.add("presence-range-out-of-bounds");
  const f = U8e({ pitchDetuneCents: e.pitchDetuneCents, gainCurve: e.gainCurve, presenceCurve: e.presenceCurve, controlSampleRate: e.controlSampleRate, limits: n });
  f.pitchEdgeJumpCents > n.maxLoopEdgePitchJumpCents && r.add("loop-edge-pitch-jump"), f.gainEdgeJump > n.maxLoopEdgeGainJump && r.add("loop-edge-gain-jump"), f.presenceEdgeJump > n.maxLoopEdgePresenceJump && r.add("loop-edge-presence-jump");
  const b = [...r], g = ["invalid-duration", "invalid-control-sample-rate", "invalid-base-hz", "empty-curve", "curve-length-mismatch", "non-finite-curve-value", "pitch-range-wide", "gain-range-out-of-bounds", "density-range-out-of-bounds", "roughness-range-out-of-bounds", "presence-range-out-of-bounds"], y = ["loop-edge-pitch-jump", "loop-edge-gain-jump", "loop-edge-presence-jump"];
  return { loopSafe: !b.some((x) => y.includes(x)), modulationSafe: !b.some((x) => g.includes(x)), warnings: b, expectedCurveLength: a, actualCurveLength: i, ...f };
}
function K8e(e) {
  const t = hK(e);
  return { ...e, loopSafe: t.loopSafe, modulationSafe: t.modulationSafe, warnings: t.warnings };
}
function $8e(e) {
  switch (e) {
    case "surface":
      return 0.18;
    case "skin":
      return 0.08;
    case "articulation":
      return 0.04;
    case "body":
    default:
      return 0.11;
  }
}
function X8e(e) {
  return e === "surface" ? 0.035 : 0.012;
}
function Y8e(e) {
  const t = e.role ?? "body";
  return LE(e.centroid * $8e(t) + e.spread * X8e(t), -0.22, 0.22);
}
function J8e(e) {
  return vS(Y8e(e)) * 100;
}
function h_(e, t, n) {
  return e + (t - e) * Sr(n);
}
function Z8e(e) {
  const t = Uk(e.intervalWindow.frequencyCentroidHz, e.baseHz);
  if ((e.contourMode ?? "painted-window-contour") === "static-window-centroid") return t;
  const n = Uk(e.intervalWindow.frequencyStartHz, e.baseHz), r = Uk(e.intervalWindow.frequencyEndHz, e.baseHz), a = Sr(e.ratio), o = h_(n, r, a), i = h_(n, r, 0.5), s = (t - i) * 4 * a * (1 - a);
  return o + s;
}
function aA(e, t, n = 0) {
  if (!e.length) return n;
  const a = Sr(t) * Math.max(0, e.length - 1), o = Math.floor(a), i = Math.min(e.length - 1, o + 1), s = a - o, l = Number.isFinite(e[o]) ? Number(e[o]) : n, c = Number.isFinite(e[i]) ? Number(e[i]) : l;
  return l + (c - l) * s;
}
function eOe(e, t) {
  const n = Sr((t + 1) * 0.5), r = Sr(e.donorPigment?.residualTint ?? 0), a = Sr(e.donorPigment?.noiseColor ?? 0);
  return Sr(n * 0.42 + Sr(e.roughness) * 0.42 + r * 0.08 + a * 0.08);
}
function tOe(e) {
  const t = Sr(e.intervalWindow.donorPigment?.resonanceTint ?? 0);
  return Sr(Sr(e.energy) * 0.48 + Sr(e.density) * 0.22 + Sr(e.intervalWindow.continuity) * 0.18 + Sr(e.intervalWindow.transientness) * 0.06 + t * 0.04 - Sr(e.intervalWindow.roughness) * 0.12);
}
function nOe(e) {
  return { pitchSum: new Float32Array(e), pitchWeight: new Float32Array(e), gainSum: new Float32Array(e), gainWeight: new Float32Array(e), densityCurve: new Float32Array(e), roughnessCurve: new Float32Array(e), presenceSum: new Float32Array(e), presenceWeight: new Float32Array(e) };
}
function rOe(e) {
  if (!Number.isFinite(e.totalBeats) || e.totalBeats <= 0 || e.totalSamples <= 0) return { startSample: 0, endSample: 0 };
  const t = Sr(e.intervalWindow.startBeat / e.totalBeats), n = Sr(e.intervalWindow.endBeat / e.totalBeats), r = Math.max(0, Math.min(e.totalSamples, Math.floor(t * e.totalSamples))), a = Math.max(r + 1, Math.ceil(n * e.totalSamples)), o = Math.max(r, Math.min(e.totalSamples, a));
  return { startSample: r, endSample: o };
}
function aOe(e) {
  const t = Sr(aA(e.intervalWindow.energyGraph, e.localRatio, 0)), n = Sr(aA(e.intervalWindow.densityGraph, e.localRatio, 0)), r = LE(aA(e.intervalWindow.centroidGraph, e.localRatio, 0), -1, 1), a = LE(aA(e.intervalWindow.spreadGraph, e.localRatio, 0), -1, 1), o = Sr(e.intervalWindow.continuity), i = Z8e({ intervalWindow: e.intervalWindow, baseHz: e.baseHz, ratio: e.localRatio, contourMode: e.pitchContourMode }), s = J8e({ centroid: r, spread: a, role: e.pitchRole }), l = Math.max(1e-4, (0.18 + t * 0.62 + n * 0.2) * (0.35 + o * 0.65));
  return { localRatio: Sr(e.localRatio), energy: t, density: n, centroid: r, spread: a, pitchCents: i + s, gain: Sr(t * (0.76 + o * 0.24)), roughness: eOe(e.intervalWindow, a), presence: tOe({ intervalWindow: e.intervalWindow, energy: t, density: n }), weight: l };
}
function oOe(e) {
  const t = e.accumulator.pitchSum.length, { startSample: n, endSample: r } = rOe({ intervalWindow: e.intervalWindow, totalBeats: e.totalBeats, totalSamples: t }), a = r - n;
  if (a <= 0) return;
  const o = Sr(e.intervalWindow.anchorCount / Math.max(1, e.intervalWindow.anchorCount + 8));
  for (let i = n; i < r; i += 1) {
    const s = a <= 1 ? 0 : (i - n) / Math.max(1, a - 1), l = aOe({ intervalWindow: e.intervalWindow, localRatio: s, baseHz: e.baseHz, pitchRole: e.pitchRole, pitchContourMode: e.pitchContourMode });
    e.accumulator.pitchSum[i] += l.pitchCents * l.weight, e.accumulator.pitchWeight[i] += l.weight, e.accumulator.gainSum[i] += l.gain * l.weight, e.accumulator.gainWeight[i] += l.weight, e.accumulator.densityCurve[i] = Math.max(e.accumulator.densityCurve[i] ?? 0, Sr(l.density * (0.82 + o * 0.18))), e.accumulator.roughnessCurve[i] = Math.max(e.accumulator.roughnessCurve[i] ?? 0, l.roughness), e.accumulator.presenceSum[i] += l.presence * l.weight, e.accumulator.presenceWeight[i] += l.weight;
  }
}
function iOe(e) {
  const t = e.pitchSum.length, n = new Float32Array(t), r = new Float32Array(t), a = new Float32Array(t);
  for (let o = 0; o < t; o += 1) {
    const i = e.pitchWeight[o] ?? 0, s = e.gainWeight[o] ?? 0, l = e.presenceWeight[o] ?? 0;
    n[o] = i > 0 ? (e.pitchSum[o] ?? 0) / i : 0, r[o] = s > 0 ? Sr((e.gainSum[o] ?? 0) / s) : 0, a[o] = l > 0 ? Sr((e.presenceSum[o] ?? 0) / l) : 0;
  }
  return { pitchDetuneCents: n, gainCurve: r, densityCurve: e.densityCurve, roughnessCurve: e.roughnessCurve, presenceCurve: a };
}
const sOe = "branch-c-carrier-loop-body-adapter-options-3.2.91.6.9.170";
function lOe(e, t) {
  if (e.sourceIdentity) return e.sourceIdentity;
  const n = t?.controlSampleRate ?? e.controlSampleRate ?? 1e3, r = t?.pitchRole ?? e.pitchRole ?? "body", a = t?.pitchContourMode ?? e.pitchContourMode ?? "painted-window-contour";
  return ["branch-c-interval-window-body-plan", e.sourcePresetId, `duration:${Number.isFinite(e.durationSec) ? e.durationSec.toFixed(4) : "invalid"}`, `beats:${Number.isFinite(e.totalBeats) ? e.totalBeats.toFixed(4) : "invalid"}`, `base:${Number.isFinite(e.baseHz) ? e.baseHz.toFixed(4) : "invalid"}`, `control-rate:${Number.isFinite(n) ? n.toFixed(4) : "invalid"}`, `pitch-role:${r}`, `painted-contour:${a}`, `windows:${e.plan.windows.length}`, `voices:${e.plan.voices.length}`, sOe].join("|");
}
function cOe(e) {
  const t = e.controlSampleRate ?? 1e3, n = e.pitchRole ?? "body", r = e.pitchContourMode ?? "painted-window-contour";
  return { controlSampleRate: t, pitchRole: n, pitchContourMode: r, totalSamples: pK(e.durationSec, t), sourceIdentity: lOe(e, { controlSampleRate: t, pitchRole: n, pitchContourMode: r }) };
}
function fK(e) {
  const t = cOe(e), n = nOe(t.totalSamples);
  for (const a of e.plan.windows) oOe({ accumulator: n, intervalWindow: a, totalBeats: e.totalBeats, baseHz: e.baseHz, pitchRole: t.pitchRole, pitchContourMode: t.pitchContourMode });
  const r = iOe(n);
  return K8e({ version: dK, sourceIdentity: t.sourceIdentity, sourceKind: "branch-c-interval-window-body-plan", durationSec: e.durationSec, controlSampleRate: t.controlSampleRate, baseHz: e.baseHz, ...r });
}
