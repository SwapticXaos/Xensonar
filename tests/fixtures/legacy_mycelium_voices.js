// Frozen production JavaScript before TS-MOD-33 (mycelium voices). Parity reference only.
const
  Fd = () => ({
    tension: 0,
    slimLayers: 0,
    rawReality: 0,
    maxEnergy: 0,
    dominantFreq: 0,
    activeNodeLabel: null,
    activeNodeId: null,
    activeNodeFreq: 0,
    cursorNormalizedX: 0.5,
    cursorNormalizedY: 0.5,
    myceliumBallSpeed: 0,
    nodeEnergyByLabel: {},
    layoutSpread: 0,
    nearestNodeLabel: null,
    nearestNodeId: null,
    nearestNodeFreq: 0,
    nearestNodeEnergy: 0,
    ballToNearestNodeNormDist: 1,
    coherence: 0.5,
    tensionField: 0,
    constellationRatios: [1.25, 1.5, 1.875],
    constellationTension: 0,
    constellationFlux: 0,
    constellationBrightness: 0.5,
    constellationCentroidX: 0.5,
    constellationCentroidY: 0.5,
    myzelRelationTension: 0,
    myzelVoidPressure: 0,
    myzelLocalRoughness: 0,
    myzelLocalBrightness: 0.5,
    myzelLocalBody: 0.5,
    myzelLocalFormant: 0.5,
    myzelSpatialWavefolder: 0,
    myzelSpatialFormant: 0,
    myzelSpatialShimmer: 0,
    myzelSpatialBitcrusher: 0,
    myzelSpatialSub: 0,
    myzelSpatialResonator: 0,
    myzelSpatialGrainBlur: 0,
    myzelSpatialDrive: 0,
    myzelSpatialChorus: 0,
    myzelSpatialSpectralTilt: 0.5,
    myzelSpatialQ: 0.35,
    myzelClusterMass: 0,
    myzelGestaltAsymmetry: 0,
    myzelGestaltLinearity: 0,
    myzelPaletteGlassAir: 0.28,
    myzelPaletteMetalCluster: 0,
    myzelPaletteReedFormant: 0,
    myzelPaletteUnstableNoise: 0,
    myzelPaletteWarmChoir: 0.72,
    myzelNearestPresetId: null,
    myzelNearestPresetLabel: null,
    myzelNearestPrimaryFamily: null,
    myzelNearestAuraStrength: 0,
    myzelNearestAuraRadius: 0,
    myzelNearestModuleTypes: [],
    myzelTopologicalRelations: [],
    nodalRelationLayer: null,
    myzelTopologicalRelationCount: 0,
    myzelPrimaryRelationInterference: 0,
    myzelPrimaryRelationSparkle: 0,
    myzelPrimaryRelationRatioA: 1,
    myzelPrimaryRelationRatioB: 1
  }),
  wH = (e, t) => clampNum(e / t, 0, 1),
  _pe = (e) => {
    if (!e) return null;
    if (e.toLowerCase() === "root") return 1;
    const t = e.match(/(\d+)\/(\d+)/);
    if (!t) return null;
    const n = Number(t[1]),
      r = Number(t[2]);
    return !Number.isFinite(n) || !Number.isFinite(r) || r === 0 ? null : n / r;
  },
  zpe = (e) =>
    Object.entries(e.nodeEnergyByLabel)
      .map(([t, n]) => {
        let r = n;
        return (
          t === e.activeNodeLabel && (r += 0.24),
          t === e.nearestNodeLabel && (r += 0.18),
          [t, r]
        );
      })
      .sort((t, n) => n[1] - t[1])
      .slice(0, 3),
  jpe = (e) => {
    let t = e;
    for (; t < 240;) t *= 2;
    for (; t > 2600;) t /= 2;
    return clampNum(t, 220, 2800);
  };
function IT(e, t) {
  const n = clampNum(t, 0, 1),
    r = clampNum(e.maxEnergy, 0, 1),
    a = clampNum(e.rawReality, 0, 1),
    o = clampNum(e.tension, 0, 1),
    i = clampNum(e.slimLayers, 0, 1),
    s = wH(e.myceliumBallSpeed, 12),
    l = clampNum(e.constellationTension ?? 0, 0, 1),
    c = clampNum(e.constellationFlux ?? 0, 0, 1),
    d = clampNum(e.constellationBrightness ?? 0.5, 0, 1),
    p = clampNum(((r - 0.5) * 0.18 + (a - 0.5) * 0.1 + (d - 0.5) * 0.12) * n, -0.16, 0.16),
    f = clampNum((s * 0.13 + o * 0.05 + c * 0.08) * n, 0, 0.22),
    b = clampNum((s * 0.06 + (1 - i) * 0.04 + c * 0.05 + l * 0.03) * n, 0, 0.14),
    g = 1 - clampNum(e.cursorNormalizedY, 0, 1),
    y = clampNum(e.cursorNormalizedX * 0.5 + g * 0.2 + d * 0.3, 0, 1),
    x = lerpNum(240, 2800, y),
    A = clampNum(e.layoutSpread, 0, 1),
    M = lerpNum(9.5, 1.8, A),
    v = clampNum((r * 0.55 + e.nearestNodeEnergy * 0.2 + l * 0.15 + c * 0.1) * n, 0, 1),
    w = clampNum(0.04 + v * 0.18 + s * 0.04 + g * 0.02 * n + d * 0.03, 0, 0.32);
  return {
    filterBias: p,
    vibratoBias: f,
    flangerBias: b,
    formantCenterHz: x,
    formantQ: M,
    formantWet: w
  };
}
function ET(e, t, n, r, a) {
  const o = clampNum(t, 0, 1),
    i = wH(e.myceliumBallSpeed, 12),
    s = clampNum(e.layoutSpread, 0, 1),
    l = clampNum(e.coherence, 0, 1),
    c = clampNum(e.tensionField, 0, 1),
    d = 1 - clampNum(e.ballToNearestNodeNormDist, 0, 1),
    p = clampNum(e.cursorNormalizedX, 0, 1),
    f = 1 - clampNum(e.cursorNormalizedY, 0, 1),
    b = zpe(e),
    g = (e.constellationRatios?.length ? e.constellationRatios : [1.25, 1.5, 1.875]).slice(0, 3),
    y = [1.25 + p * 0.45, 1.5 + s * 0.22, 1.875 - f * 0.18],
    x = b.map(([N], W) => {
      const V = _pe(N) ?? (N?.toLowerCase() === "root" ? 1 : null),
        U = y[W] ?? 1.25 + W * 0.25,
        H = a === "field" ? U : a === "ji" ? (V ?? U) : V ? lerpNum(U, V, 0.72) : U,
        q = g[W] ?? U,
        K = clampNum(0.18 + c * 0.22 + i * 0.1 + (e.constellationFlux ?? 0) * 0.16, 0.12, 0.58);
      return lerpNum(H, q, K);
    });
  for (; x.length < 3;) x.push(y[x.length] ?? 1.5);
  const A = b.map(([, N]) => clampNum(N, 0, 1.25));
  for (; A.length < 3;) A.push(0);
  const M = Math.max(
      0.001,
      A.reduce((N, W) => N + W, 0)
    ),
    v = A.map((N, W) => {
      const V = N / M,
        U = W === 0 ? 1 : W === 1 ? 0.78 : 0.6,
        H = 0.018 + V * 0.14,
        q = a === "field" ? H * (0.75 + s * 0.35) : H,
        K = 1 + (e.constellationTension ?? 0) * 0.22 + (e.constellationFlux ?? 0) * 0.28;
      return clampNum(q * U * (0.38 + o * 0.95) * K, 0.004, 0.22);
    }),
    w = clampNum(p * 0.62 + f * 0.38, 0, 1),
    k = x
      .map((N, W) => jpe(n * N * (W === 0 ? 6 : W === 1 ? 8 : 10)))
      .map((N, W) => {
        if (r === "scanner") {
          const U = 0.82 + w * (0.42 + W * 0.05) + (e.constellationBrightness ?? 0.5) * 0.08;
          return N * U;
        }
        if (r === "orbit") {
          const U = 0.92 + i * 0.1 + W * 0.015 + (0.5 - Math.abs(p - 0.5)) * 0.06;
          return N * U;
        }
        const V = 0.84 + d * 0.2 + c * 0.12;
        return N * V;
      })
      .map((N) => clampNum(N, 170, 3600)),
    I = A.map((N, W) => {
      const V = N / M,
        U =
          r === "pressure"
            ? 0.42 + d * 0.7 + c * 0.18
            : r === "orbit"
              ? 0.4 + l * 0.42 + i * 0.12
              : 0.38 + w * 0.5,
        H = 1 + (e.constellationTension ?? 0) * 0.25 + (e.constellationFlux ?? 0) * 0.32;
      return clampNum((0.04 + V * 0.16) * U * o * (W === 0 ? 1 : 0.8) * H, 0.008, 0.3);
    }),
    E = clampNum(
      r === "pressure"
        ? lerpNum(2.6, 11, d * 0.68 + c * 0.32)
        : r === "orbit"
          ? lerpNum(2.4, 7.2, i * 0.55 + l * 0.45)
          : lerpNum(2.8, 9, l * 0.58 + (1 - s) * 0.42),
      1.6,
      11
    ),
    F = ((e.constellationCentroidX ?? 0.5) - 0.5) * 0.42,
    L = clampNum(
      (r === "orbit"
        ? (p - 0.5) * (0.95 + i * 0.5)
        : r === "scanner"
          ? (p - 0.5) * 0.55
          : (p - 0.5) * 0.28) + F,
      -0.98,
      0.98
    ),
    B = clampNum(
      r === "pressure"
        ? (c * 0.08 +
            i * 0.04 +
            (e.constellationTension ?? 0) * 0.06 +
            (e.constellationFlux ?? 0) * 0.08) *
            o
        : r === "orbit"
          ? (i * 0.06 + (1 - l) * 0.03 + (e.constellationFlux ?? 0) * 0.08) * o
          : (w * 0.025 +
              (1 - l) * 0.03 +
              (e.constellationBrightness ?? 0.5) * 0.03 +
              (e.constellationFlux ?? 0) * 0.05) *
            o,
      0,
      0.2
    ),
    O = clampNum(
      r === "pressure"
        ? lerpNum(
            260,
            1900,
            c * 0.34 + e.rawReality * 0.22 + d * 0.2 + (e.constellationBrightness ?? 0.5) * 0.24
          )
        : lerpNum(
            360,
            2800,
            (1 - s) * 0.22 +
              e.maxEnergy * 0.16 +
              (1 - e.rawReality) * 0.08 +
              l * 0.22 +
              (e.constellationBrightness ?? 0.5) * 0.2 +
              (e.constellationFlux ?? 0) * 0.12
          ),
      220,
      3600
    ),
    T = clampNum(
      (0.035 + o * 0.12) *
        (0.5 +
          d * 0.14 +
          e.maxEnergy * 0.2 +
          (e.constellationTension ?? 0) * 0.16 +
          (e.constellationFlux ?? 0) * 0.12),
      0.015,
      0.26
    ),
    _ = clampNum(
      (0.045 + o * 0.16) *
        (0.46 +
          e.maxEnergy * 0.36 +
          (e.constellationTension ?? 0) * 0.12 +
          (e.constellationFlux ?? 0) * 0.16),
      0.015,
      0.34
    ),
    G = clampNum(
      0.03 + o * 0.1 + e.rawReality * 0.025 + (e.constellationBrightness ?? 0.5) * 0.03,
      0.015,
      0.18
    ),
    j = clampNum(0.04 + (1 - s) * 0.04 + o * 0.05 + (e.constellationTension ?? 0) * 0.03, 0.02, 0.22);
  return {
    baseHz: n,
    masterGain: _,
    bodyGain: T,
    carrierGain: G,
    subGain: j,
    overtoneRatios: x,
    overtoneGains: v,
    formantCenters: k,
    formantGains: I,
    formantQ: E,
    lowpassHz: O,
    pan: L,
    shimmer: B
  };
}
