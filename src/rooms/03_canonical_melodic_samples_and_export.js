/**
 * Canonical Room — Melodic Samples, Bundle Mutations & Offline Mixdown Export
 *
 * Part of the js-018-xen-room-canonical IIFE. Owns:
 *   - Transfer mailbox helpers (qLe / QLe / zQ)
 *   - Melodic/Drum bundle edit actions (e9e) and offline mixdown renderer (_9e)
 *   - Melodic Sample database CRUD, reference-pitch audition & freeze-note-to-sample (m7e)
 */
function qLe() {
  const e = kO;
  return ((kO = null), e);
}
function QLe(e) {
  DM.set(e.target, e);
  if (e.target === "legacy" && typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(__f334TransferEvent));
}
function zQ(e) {
  const t = DM.get(e) ?? null;
  return (t && DM.delete(e), t);
}
function ULe(e) {
  DM.delete(e);
}
function _K(e) {
  return Math.max(0, Math.min(1, e));
}
function qze(e, t) {
  if (!t || t.length < e.data.length) return null;
  const n = t.subarray(0, e.data.length),
    r = new Float32Array(e.width);
  let a = !1;
  for (let l = 0; l < e.width; l += 1) {
    let c = 0,
      d = 0;
    for (let f = 0; f < e.height; f += 1) {
      const b = f * e.width + l,
        g = Math.max(0, n[b] ?? 0);
      if (g <= 5e-4) continue;
      const y = Math.max(0, Math.min(g, e.data[b] ?? 0));
      ((c += g), (d += y));
    }
    let p = c > 5e-4 ? _K(d / c) : 1;
    (p > 0.992 ? (p = 1) : (p = Math.pow(p, 1.2)), (r[l] = p), p < 0.999 && (a = !0));
  }
  if (!a) return null;
  const o = new Float32Array(e.width),
    i = [1, 2, 3, 2, 1],
    s = 2;
  for (let l = 0; l < e.width; l += 1) {
    let c = 0,
      d = 0,
      p = r[l] ?? 1;
    for (let b = -s; b <= s; b += 1) {
      const g = l + b;
      if (g < 0 || g >= e.width) continue;
      const y = i[b + s] ?? 1,
        x = r[g] ?? 1;
      ((c += x * y), (d += y), (p = Math.min(p, x)));
    }
    const f = d > 0 ? c / d : (r[l] ?? 1);
    o[l] = Math.max(0, Math.min(1, Math.min(f, p + 0.08)));
  }
  return o;
}
function P_(e) {
  if (!e.length) return e;
  const t = [1, 2, 3, 2, 1],
    n = 2,
    r = new Float32Array(e.length);
  for (let a = 0; a < e.length; a += 1) {
    let o = 0,
      i = 0;
    for (let s = -n; s <= n; s += 1) {
      const l = a + s;
      if (l < 0 || l >= e.length) continue;
      const c = t[s + n] ?? 1;
      ((o += (e[l] ?? 0) * c), (i += c));
    }
    r[a] = i > 0 ? o / i : (e[a] ?? 0);
  }
  return r;
}
function Qze(e, t, n, r) {
  if (!e || !t || !e.length || e.length !== t.length || r <= 1e-4) return null;
  const a = P_(e),
    o = P_(t),
    i = Math.max(1, a.length - 1),
    s = new Float32Array(a.length),
    l = new Float32Array(o.length);
  let c = !1;
  for (let d = 0; d < a.length; d += 1) {
    const p = (a[d] / i) * r,
      f = Math.max(-12, Math.min(12, o[d] ?? 0));
    ((s[d] = Math.abs(p) < 6e-4 ? 0 : p),
      (l[d] = Math.abs(f) < 0.08 ? 0 : f),
      (Math.abs(s[d]) > 6e-4 || Math.abs(l[d]) > 0.08) && (c = !0));
  }
  return c ? { timeOffsetsSec: s, pitchSemitones: l, rangeStartSec: n, rangeDurationSec: r } : null;
}
async function Kze(e, t, n, r, a, o = null, i = null, s = 24) {
  const l = Yze(e, t, n, r, s, o, i);
  if (!a || a.amount <= 1e-4) return l;
  const c = await a.audioEngine.renderToBuffer(a.spectralData, a.synthMode, a.waveformMix),
    d = e.createBuffer(1, l.length, l.sampleRate),
    p = l.getChannelData(0),
    f = c.getChannelData(0),
    b = d.getChannelData(0),
    g = Math.max(0, Math.min(0.45, a.amount)),
    y = Math.sqrt(1 - g),
    x = Math.sqrt(g) * 0.78;
  for (let M = 0; M < b.length; M += 1) {
    const v = Math.min(
      f.length - 1,
      Math.floor((M / Math.max(1, b.length - 1)) * Math.max(0, f.length - 1))
    );
    b[M] = p[M] * y + f[v] * x;
  }
  let A = 0;
  for (let M = 0; M < b.length; M += 1) A = Math.max(A, Math.abs(b[M]));
  if (A > 0.98) {
    const M = 0.98 / A;
    for (let v = 0; v < b.length; v += 1) b[v] *= M;
  }
  return d;
}
async function $ze(e, t, n, r, a, o = null, i = null) {
  const s = VB(e, t, n, r, o, i);
  if (!a || a.amount <= 1e-4) return s;
  const l = await a.audioEngine.renderToBuffer(a.spectralData, a.synthMode, a.waveformMix),
    c = e.createBuffer(s.numberOfChannels, s.length, s.sampleRate),
    d = Math.max(0, Math.min(0.45, a.amount)),
    p = Math.sqrt(1 - d),
    f = Math.sqrt(d) * 0.78;
  let b = 0;
  for (let g = 0; g < c.numberOfChannels; g += 1) {
    const y = s.getChannelData(g),
      x = l.getChannelData(Math.min(g, l.numberOfChannels - 1)),
      A = c.getChannelData(g);
    for (let M = 0; M < A.length; M += 1) {
      const v = Math.min(
        x.length - 1,
        Math.floor((M / Math.max(1, A.length - 1)) * Math.max(0, x.length - 1))
      );
      ((A[M] = y[M] * p + x[v] * f), (b = Math.max(b, Math.abs(A[M]))));
    }
  }
  if (b > 0.98) {
    const g = 0.98 / b;
    for (let y = 0; y < c.numberOfChannels; y += 1) {
      const x = c.getChannelData(y);
      for (let A = 0; A < x.length; A += 1) x[A] *= g;
    }
  }
  return c;
}
function Xze(e, t, n) {
  const r = Math.max(0, Math.floor(t * e.sampleRate)),
    a = Math.max(1, Math.floor(n * e.sampleRate)),
    o = Math.min(e.monoSamples.length, r + a),
    i = Math.max(1, o - r),
    s = Math.max(32, Math.min(Math.floor(e.sampleRate * 0.03), Math.max(32, Math.floor(i * 0.12))));
  let l = 0,
    c = 0,
    d = 0;
  for (let b = 0; b < s && r + b < o && o - s + b >= r; b += 1) {
    const g = e.monoSamples[r + b] ?? 0,
      y = e.monoSamples[o - s + b] ?? 0,
      x = g - y;
    ((l += x * x), (c += (g * g + y * y) * 0.5), (d += 1));
  }
  if (d === 0) return 0;
  const p = Math.sqrt(l / d),
    f = Math.sqrt(Math.max(1e-8, c / d));
  return _K(1 - p / Math.max(0.02, f * 1.15));
}
function Yze(e, t, n, r, a = 24, o = null, i = null) {
  const s = t.sampleRate,
    l = Math.max(0, Math.floor(n * s)),
    c = Math.max(1, Math.floor(r * s)),
    d = Math.min(t.monoSamples.length, l + c),
    p = Math.max(1, d - l),
    f = t.channelCount >= 2 ? 2 : 1,
    b = e.createBuffer(f, p, s),
    g = Math.max(16, Math.min(Math.floor(p * 0.12), Math.floor(s * (a / 1e3)))),
    y = (x, A) => {
      for (let M = 0; M < p; M += 1) x[M] = A[l + M] ?? 0;
      if (!(g * 2 >= p))
        for (let M = 0; M < g; M += 1) {
          const v = g <= 1 ? 1 : M / (g - 1),
            w = M,
            R = p - g + M,
            k = x[w] ?? 0,
            I = x[R] ?? 0,
            E = k * (1 - v) + I * v,
            F = I * (1 - v) + k * v;
          ((x[w] = E), (x[R] = F));
        }
    };
  return (
    y(b.getChannelData(0), t.leftSamples.length > 0 ? t.leftSamples : t.monoSamples),
    f > 1 && y(b.getChannelData(1), t.rightSamples.length > 0 ? t.rightSamples : t.leftSamples),
    zK(b, n, r, o),
    jK(b, n, r, i),
    b
  );
}
function GK(e, t = 4) {
  const n = Number.isFinite(e.bpm) && e.bpm > 0 ? Number(e.bpm) : null,
    r =
      Number.isFinite(e.intendedLoopDurationSec) && (e.intendedLoopDurationSec ?? 0) > 0
        ? Number(e.intendedLoopDurationSec)
        : Number.isFinite(e.durationSec) && (e.durationSec ?? 0) > 0
          ? Number(e.durationSec)
          : null;
  if (r && r > 0 && Number.isFinite(e.bars) && e.bars > 0) {
    const a = (Math.max(1, e.bars) * Math.max(1, t) * 60) / r;
    if (Number.isFinite(a) && a > 0) return a;
  }
  return n ?? 108;
}
function Zze(e, t, n = 4) {
  return Number.isFinite(e.intendedLoopDurationSec) && (e.intendedLoopDurationSec ?? 0) > 0
    ? Math.max(0.01, Number(e.intendedLoopDurationSec))
    : Math.max(0.01, (Math.max(1, e.bars) * Math.max(1, n) * 60) / Math.max(40, t));
}
function eje(e, t) {
  const {
      sampleId: n,
      entry: r,
      anchorIndex: a,
      roundedAnchorHz: o,
      sourceBpm: i,
      sourceLoopDurationSec: s,
      materialPitchMode: l,
      lanePlacement: c
    } = t,
    d = c?.trackId ?? gx,
    p = c?.color ?? Jze,
    f = r.name ? `Material · ${r.name}` : "Materialbasis";
  let b = e.tracks.find((A) => A.id === d) ?? null;
  (b ||
    (e.tracks.push(
      uR(
        {
          id: d,
          label: f,
          color: p,
          volume: 0.9,
          instrumentRole: "texture",
          instrumentPreset: `sample:${n}`,
          patternPresetId: "patternA",
          pan: 0,
          enabled: !0
        },
        e.tracks.length
      )
    ),
    (b = e.tracks.find((A) => A.id === d) ?? null)),
    b && ((b.label = f), (b.color = p), (b.instrumentPreset = `sample:${n}`), (b.enabled = !0)));
  const g = Math.max(1, Math.round(r.bars || 1));
  (g > e.bars &&
    ((e.bars = Da(g)), (e.timeGuideMarkers = ll(e.bars, e.beatsPerBar, e.segmentCount))),
    (e.notes = e.notes.filter((A) => A.trackId !== d)));
  const y = nl(Math.max(1, Math.min(Mu(e), g * Math.max(1, e.stepsPerBar || 16)))),
    x = Fi(e, {
      trackId: d,
      channelIndex: a,
      startUnit: 0,
      durationUnits: y,
      fadeInUnits: 0,
      fadeOutUnits: 0.5,
      velocity: 0.94
    });
  return (
    (x.noteClass = "material-base"),
    (x.renderSourceKind = "material-import"),
    (x.fragmentIndex = 1),
    (x.fragmentCount = 1),
    (x.fragmentGroupId = x.id),
    (x.sourceMaterialId = r.id),
    (x.anchorHz = o),
    (x.sourceTempoBpm = i),
    (x.sourceLoopDurationSec = s),
    (x.sampleOffsetSec = 0),
    (x.samplePlaybackDurationSec = s),
    (x.materialPitchMode = l ?? "grid-elastic"),
    (x.pendingPitchAnchor = c?.pendingPitchAnchor === !0),
    e.notes.push(pr(e, x)),
    d === gx ? (e.selectedTrackId = gx) : (e.selectedTrackId = d),
    (e.selectedNoteId = x.id),
    e.activeTrackIds.includes(d) || e.activeTrackIds.push(d),
    x.id
  );
}
function E_(e, t, n) {
  if (!fs(e) || !Number.isFinite(e.samplePlaybackDurationSec)) return;
  const r = Math.max(0.125, Number(t) || 0.125),
    a = Math.max(0.125, Number(n) || 0.125),
    o = Math.max(0.005, Number(e.samplePlaybackDurationSec) || 0.005);
  e.samplePlaybackDurationSec = Math.max(0.005, o * (a / r));
}
function tje(e) {
  const t = e.notes.find((a) => a.id === e.selectedNoteId) ?? null;
  if (t && ps(t) && !t.pendingPitchAnchor) return t;
  const n = e.notes.filter((a) => ps(a) && !a.pendingPitchAnchor);
  if (n.length === 1) return n[0] ?? null;
  const r = n.filter((a) => a.noteClass === "material-base" || a.noteClass === "carrier-field");
  return r.length === 1 ? (r[0] ?? null) : null;
}
function nje(e, t) {
  ((e.selectedNoteId = t.id),
    (e.selectedTrackId = t.trackId || e.selectedTrackId),
    (e.timeGuideMarkers = ni(e).map((n) =>
      n.kind === "guide" ? { ...n, repeatPerBar: !1 } : { ...n }
    )));
}
function rje(e, t, n) {
  const r = e.notes.find((s) => s.id === t) ?? null;
  if (!r || !ps(r) || r.pendingPitchAnchor)
    return (
      (e.timeGuideMarkers = n.map((s) => ({ ...s }))),
      { selectedIds: [], spanCount: 0, bodyLabel: "Import Body", restoredOnly: !0 }
    );
  const a = uc(r),
    o = aje(e, r);
  return o.length <= 1
    ? ((e.selectedNoteId = r.id),
      (e.selectedTrackId = r.trackId || e.selectedTrackId),
      (e.timeGuideMarkers = n.map((s) => ({ ...s }))),
      { selectedIds: [r.id], spanCount: o.length, bodyLabel: a, restoredOnly: !0 })
    : {
        selectedIds: oje(
          e,
          r,
          o,
          n.map((s) => ({ ...s }))
        ),
        spanCount: o.length,
        bodyLabel: a,
        restoredOnly: !1
      };
}
function aje(e, t) {
  const n = Mu(e),
    r = Math.max(0, cn(e, t)),
    a = Math.min(n, r + yr(e, t)),
    o = Li(e),
    i = new Set([r, a]);
  ni(e).forEach((c) => {
    if (!S7(e, c)) return;
    const d = c.beat * o;
    d > r + 0.001 && d < a - 0.001 && i.add(d);
  });
  const s = Array.from(i).sort((c, d) => c - d),
    l = [];
  for (let c = 0; c < s.length - 1; c += 1) {
    const d = s[c] ?? 0,
      p = s[c + 1] ?? d,
      f = nl(Math.max(0.125, p - d));
    f <= 0.001 || l.push({ startUnit: d, durationUnits: f });
  }
  return l;
}
function oje(e, t, n, r) {
  const a = [];
  if (!ps(t)) return [];
  const o = t.fragmentGroupId || t.id,
    i = Math.max(0, cn(e, t)),
    s = Math.max(0.125, yr(e, t)),
    l = Math.max(0, Number.isFinite(t.sampleOffsetSec) ? Number(t.sampleOffsetSec) : 0),
    c = Number.isFinite(t.samplePlaybackDurationSec)
      ? Math.max(0.005, Number(t.samplePlaybackDurationSec))
      : Number.isFinite(t.sourceLoopDurationSec)
        ? Math.max(0.005, Number(t.sourceLoopDurationSec))
        : null;
  e.notes = e.notes.filter((b) => b.id !== t.id);
  const d = fs(t),
    p = LEe(t),
    f = n.map((b, g) => {
      const y = Math.max(0, b.startUnit - i),
        x = c != null ? l + (y / s) * c : l,
        A = c != null ? Math.max(0.005, (b.durationUnits / s) * c) : null,
        M = Math.max(0, Math.min(1, y / s)),
        v = Math.max(M, Math.min(1, (y + b.durationUnits) / s)),
        w = t.carrierIntegralField
          ? BEe(t.carrierIntegralField, M, v)
          : (t.carrierIntegralField ?? null);
      return pr(e, {
        ...t,
        id: crypto.randomUUID(),
        startUnit: b.startUnit,
        durationUnits: b.durationUnits,
        noteClass: p,
        renderSourceKind: d ? "material-import" : "synth-live",
        fragmentIndex: g + 1,
        fragmentCount: n.length,
        fragmentGroupId: o,
        fadeInUnits: d ? 0.06 : Math.min(0.12, b.durationUnits * 0.12),
        fadeOutUnits: d ? 0.09 : Math.min(0.14, b.durationUnits * 0.16),
        sampleOffsetSec: d ? x : null,
        samplePlaybackDurationSec: d ? A : null,
        carrierIntegralField: w,
        localField: d ? null : (t.localField ?? null)
      });
    });
  return (
    e.notes.push(...f),
    e.notes.sort(
      (b, g) => cn(e, b) - cn(e, g) || F_(b) - F_(g) || b.trackId.localeCompare(g.trackId)
    ),
    (e.selectedTrackId = t.trackId || gx),
    (e.selectedNoteId = f[0]?.id ?? null),
    (e.timeGuideMarkers = r.map((b) => ({ ...b }))),
    a.push(...f.map((b) => b.id)),
    a
  );
}
function F_(e) {
  return Number.isFinite(e.channelIndex) ? Number(e.channelIndex) : 0;
}
/* yje, Sje, qp, vje hoisted to src/rooms/02_canonical_import_and_compose_dialogs.js for shared scope */
function zE(e) {
  if (!e || typeof e != "object") return null;
  const t = e;
  return t.entryId ? t : null;
}
const qK = __xenSfmlPreflightContract;
function xje(e) {
  return qK(e).ok;
}
function Mje(e) {
  if (!e?.audioPaintImportDetailJson) return null;
  try {
    const t = JSON.parse(e.audioPaintImportDetailJson),
      n = zE(t);
    return n ? { ...n, entryId: e.id, materialName: n.materialName || e.name } : null;
  } catch {
    return null;
  }
}
function Rje(e) {
  const t = QK(),
    n = zE(t[e]);
  if (n?.entryId) return n;
  if (_R())
    try {
      const r = window.sessionStorage.getItem(WK);
      if (r) {
        const a = zE(JSON.parse(r));
        if (a?.entryId === e) return a;
      }
    } catch {}
  return null;
}
function Cje(e) {
  if (!e) return !1;
  const t = zR(e);
  return (
    t.workspaceOrigin.includes("spectralforge-carrier-integral-rendered-material") ||
    t.renderMode.startsWith("carrier-integral-rendered-material") ||
    t.sourceVersion.includes("spectralforge-carrier-integral-rendered-material")
  );
}
function WM(e) {
  if (!e) return !1;
  const t = zR(e);
  return (
    t.workspaceOrigin.includes("spectralforge-carrier-integral-granular-material") ||
    t.renderMode.startsWith("carrier-integral-granular-material") ||
    t.sourceVersion.includes("spectralforge-carrier-integral-granular-material") ||
    t.routeSummary.includes("granular carrier-material body")
  );
}
function jR(e) {
  if (!e || Cje(e) || WM(e)) return !1;
  const t = zR(e);
  return (
    t.workspaceOrigin.includes("spectralforge-carrier-integral") ||
    t.renderMode.startsWith("carrier-integral-") ||
    jE(t.routeSummary, ["carrier-integral", "carrier integral"])
  );
}
function GE(e) {
  if (!e) return !1;
  const t = zR(e);
  return (
    t.workspaceOrigin.includes("spectralforge-raw-oscillator-material") ||
    t.renderMode.startsWith("spectralforge-raw-oscillator-material") ||
    jE(t.sourceVersion, ["spectralforge-raw-oscillator", "spectralforge-raw-carrier-material"]) ||
    jE(t.routeSummary, ["pure dieter", "roh-oszillator"])
  );
}
function kje(e) {
  return !e ||
    jR(e) ||
    !(e.blob instanceof Blob) ||
    (typeof e.blob.size == "number" && e.blob.size <= 0)
    ? !1
    : ["loop", "waveMaterial", "particleExciter", "droneTexture"].includes(e.role);
}
function Pje(e) {
  return jR(e) ? "audio-paint" : "raw-audio";
}
function Ije(e) {
  return e ? jR(e) || kje(e) : !1;
}
function Eje(e, t) {
  const n = Pje(e),
    r = GE(e) || WM(e),
    a = n === "audio-paint" || r,
    o = a ? (Mje(e) ?? Rje(e.id)) : null,
    i = a ? qK(o) : void 0,
    s = i?.ok ? (i.normalized ?? o) : null,
    l = a ? !!(o?.carrierProjectId && o?.machineId) : !1,
    c = a ? !!(o?.carrierProjectId || o?.materialName || e.name) : !1,
    d =
      e.rawAudioUnavailable !== true &&
      e.blob instanceof Blob &&
      (typeof e.blob.size !== "number" || e.blob.size > 0),
    p = !!i?.ok,
    f = d || p,
    b = i?.normalized?.bpm ?? o?.bpm;
  return {
    id: e.id,
    name: e.name,
    bars: Math.max(1, Math.round(i?.normalized?.bars ?? o?.bars ?? e.bars ?? 1)),
    bpm: n === "audio-paint" && Number.isFinite(Number(b)) && Number(b) > 0 ? Number(b) : t,
    renderMode: e.renderMode,
    role: e.role,
    lane: n,
    laneLabel:
      n === "audio-paint"
        ? "Carrier Field / Listening Field (SpectralForge)"
        : GE(e)
          ? "Raw Audio (Pure Dieter)"
          : WM(e)
            ? "Raw Audio (Carrier Body)"
            : "Raw Audio Loops (Material Track)",
    transferReady: f,
    rawAudioReady: d,
    rawAudioReason: e.rawAudioReason,
    structuredCarrierModesReady: p,
    structuredCarrierModesReason: i?.reason,
    audioPaintDetail: s,
    audioPaintRepairDetail: o,
    audioPaintValidation: i,
    canRebuildAudioPaint: l,
    canEditAudioPaint: c,
    disabledReason: f
      ? void 0
      : n === "audio-paint"
        ? (i?.reason ??
          "This lab interpretation cannot be imported; resend it from Figure Projects.")
        : "No raw-audio blob is available for the Material Track import."
  };
}
function Fje() {
  typeof window > "u" || window.dispatchEvent(new CustomEvent(_E));
}
function q6e(e, t, n, r, a) {
  const o = (60 / n) * 4,
    s = (t - e) / o,
    l = Math.max(1, Math.round(s)),
    c = e - r,
    d = Math.round(c / o) * o + r,
    p = d + l * o,
    f = Math.max(0, d),
    b = Math.min(a, p);
  return { start: f, end: b, bars: l };
}
function NHe(e) {
  return XB({
    ...e,
    reason: e.reason ?? "edit-audio-paint-entry",
    focusTarget: e.focusTarget ?? "melodic-pink-send",
    token: `carrier-editor:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now()
  });
}
function OHe(e) {
  if (!(typeof window > "u"))
    try {
      window.sessionStorage.setItem(KM, JSON.stringify(e));
    } catch {}
}
function zHe(e) {
  typeof window > "u" || (OHe(e), window.dispatchEvent(new CustomEvent(uS, { detail: e })));
}
function dz() {
  return (ov(), v$);
}
function KWe(e) {
  return (ov(), cz.add(e), () => cz.delete(e));
}
function $We() {
  return (ov(), P.useSyncExternalStore(KWe, dz, dz));
}
function XWe(e) {
  return WLe({
    name: `${e.meta.name}-external`,
    blob: e.blob,
    bpm: e.meta.bpm,
    bars: e.meta.bars,
    loopStartSec: e.meta.loopStartSec,
    loopEndSec: e.meta.loopEndSec,
    intendedLoopDurationSec: e.meta.intendedLoopDurationSec,
    segmentsPerBar: e.meta.guideSegments,
    markers16: e.meta.guideMarkers,
    sourceDevice: e.producer.producerName,
    sourceVersion: e.producer.version,
    renderMode: `${e.meta.renderMode}:external-probe`,
    rootHz: e.meta.rootHz
  });
}
function oP(e) {
  return Object.assign({}, ...Object.values(e).filter(Boolean));
}
function YE(e) {
  return Math.max(0, Math.min(1, e));
}
function sqe(e) {
  return Math.max(1, Math.min(8, Math.round(e)));
}
function cqe(e, t, n) {
  let r = t,
    a = n;
  for (const o of e) {
    const i = Math.abs(o - t);
    i <= a && ((a = i), (r = o));
  }
  return r;
}
function fz(e, t, n) {
  const r = Math.max(0, Math.floor(t * e.sampleRate)),
    a = Math.max(1, Math.floor(n * e.sampleRate)),
    o = Math.min(e.monoSamples.length, r + a),
    i = Math.max(1, o - r),
    s = Math.max(32, Math.min(Math.floor(e.sampleRate * 0.03), Math.max(32, Math.floor(i * 0.12))));
  let l = 0,
    c = 0,
    d = 0;
  for (let b = 0; b < s && r + b < o && o - s + b >= r; b += 1) {
    const g = e.monoSamples[r + b] ?? 0,
      y = e.monoSamples[o - s + b] ?? 0,
      x = g - y;
    ((l += x * x), (c += (g * g + y * y) * 0.5), (d += 1));
  }
  if (d === 0) return 0;
  const p = Math.sqrt(l / d),
    f = Math.sqrt(Math.max(1e-8, c / d));
  return YE(1 - p / Math.max(0.02, f * 1.15));
}
function uqe(e, t, n) {
  const r = Q6e(e),
    a = n$(r, t, Math.min(e.originalDuration, t + n), 60, 210),
    o = Math.max(60, Math.min(220, Math.round(a.bpm))),
    i = q6e(t, t + n, o, a.downbeatOffset, e.originalDuration),
    s = 60 / Math.max(1, o);
  let l = cqe(a.onsets, i.start, s * 0.45),
    c = l + Math.max(0.25, i.end - i.start);
  const d = Math.max(8, Math.floor(e.sampleRate * 0.02));
  ((l = U6e(e.monoSamples, Math.floor(l * e.sampleRate), d) / e.sampleRate),
    (c = U6e(e.monoSamples, Math.floor(c * e.sampleRate), d) / e.sampleRate));
  const p = H_(e, l, c - l);
  ((l = p.startSec), (c = p.startSec + p.durationSec));
  const f = (60 / o) * 4,
    b = Math.max(1, (c - l) / Math.max(0.001, f)),
    g = sqe(Math.round(b)),
    y = Array.from({ length: 8 }, (w, R) => R + 1)
      .map((w) => {
        const R = Math.max(0.25, Math.min(e.originalDuration, w * f)),
          k = 1 - Math.min(1, Math.abs(R - n) / Math.max(0.25, n)),
          I = fz(e, l, R),
          E = YE(k * 0.62 + I * 0.22 + a.confidence * 0.16);
        return { bars: w, durationSec: R, fitScore: E };
      })
      .sort((w, R) =>
        R.fitScore !== w.fitScore
          ? R.fitScore - w.fitScore
          : Math.abs(w.durationSec - n) - Math.abs(R.durationSec - n)
      ),
    x = y.find((w) => w.bars === g) ?? y[0],
    A = H_(e, l, x.durationSec),
    M = fz(e, A.startSec, A.durationSec),
    v = YE(a.confidence * 0.72 + M * 0.18 + a.tempoStability * 0.1);
  return {
    bpm: o,
    confidence: v,
    startSec: A.startSec,
    durationSec: A.durationSec,
    bars: x.bars,
    candidates: y.slice(0, 5)
  };
}
function mqe(e, t, n) {
  return uqe(e, t, n);
}
function Sz(e) {
  const {
      materialExport: t,
      transfer: n,
      selectionDurationSec: r,
      activeWorkspace: a,
      activeHandoffProfile: o,
      effectiveTransferMode: i,
      stableId: s,
      projectLabel: l
    } = e,
    c = t.role === "loop";
  return {
    name: l ?? t.name,
    role: t.role,
    bpm: c ? x$ : t.bpm,
    bars: t.bars,
    guideSegments: t.guideSegments,
    guideMarkers: t.guideMarkers,
    loopStartSec: 0,
    loopEndSec: r,
    rootHz: null,
    sourceVersion: n.sourceVersion,
    renderMode: n.renderMode,
    durationSec: r,
    intendedLoopDurationSec: r,
    preferredMyzelGroup: o.preferredMyzelGroup,
    workspaceOrigin: a,
    transitionGuard: o.transitionGuard,
    balanceCarrier: o.balanceCarrier,
    routeSummary:
      i === "source-direct"
        ? "The selected source loop may pass unaltered to Xensonar; Xensonar receives only the bar count plus the current loop duration, not Forge's BPM interpretation."
        : o.routeSummary,
    stabilizeBy: o.stabilizeBy,
    stableId: s
  };
}
function XM(e) {
  return { variants: e.patternVariantsRef.current, links: e.patternLinksRef.current };
}
function pqe(e) {
  return { variants: Bi(e.variants), links: Di(e.links) };
}
function hu(e) {
  return (
    (e.patternVariantsRef.current = e.stores.variants),
    (e.patternLinksRef.current = e.stores.links),
    e.setLoopPatternVariants(e.stores.variants),
    e.setLoopPatternLinks(e.stores.links),
    e.stores
  );
}
function w$(e) {
  return {
    composer: $n(e.composer),
    patternVariants: Bi(e.patternVariants),
    patternLinks: Di(e.patternLinks),
    selectedMelodicProjectId: e.selectedMelodicProjectId
  };
}
function mS(e) {
  return w$(e);
}
function R$(e) {
  const t = Xa(e),
    n = Math.max(8, Math.min(t, Math.round(t / Math.max(1, e.zoom)))),
    r = Math.max(0, t - n),
    a = Math.round(vu(e.scrollX) * r);
  return { totalSteps: t, visibleSteps: n, scrollStart: a, scrollEnd: a + n };
}
function tD(e) {
  const { totalSteps: t, visibleSteps: n, scrollStart: r, scrollEnd: a } = R$(e),
    o = Math.max(1, t);
  return {
    totalSteps: t,
    visibleSteps: n,
    scrollStart: r,
    scrollEnd: a,
    startRatio: r / o,
    endRatio: a / o,
    widthRatio: Math.max(0.04, n / o)
  };
}
function nD(e) {
  const t = Math.max(1, Ra(e)),
    n = Math.max(8, Math.min(t, Math.round(t / Math.max(1, e.zoomY || 1)))),
    r = Math.max(0, t - n),
    a = Math.round(vu(e.scrollY || 0) * r);
  return { totalLines: t, visibleLines: n, scrollStart: a, scrollEnd: a + n };
}
/* PINK-REVEAL-01: after an import the new track must be SEEN. A raw pink track is anchored at 55 Hz, i.e. on the LOWEST pitch line;
   with a zoomed grid that line is below the visible window (it sounded, the navigator showed it, the grid did not). If none of the
   track's notes is inside the vertical window, scroll (zoom unchanged) so their middle line is centred. Returns true when it scrolled. */
function __mlRevealTrack(c, trackId) {
  const ns = (c?.notes || []).filter(
    (n) => n.trackId === trackId && Number.isFinite(n.channelIndex)
  );
  if (!ns.length) return false;
  const { totalLines: t, visibleLines: n, scrollStart: a, scrollEnd: b } = nD(c);
  if (ns.some((x) => x.channelIndex >= a && x.channelIndex < b)) return false;
  const chs = ns.map((x) => x.channelIndex),
    mid = Math.round((Math.min(...chs) + Math.max(...chs)) / 2),
    r = Math.max(0, t - n),
    st = Math.max(0, Math.min(r, mid - Math.floor(n / 2)));
  c.scrollY = r > 0 ? vu(st / r) : 0;
  return true;
}
/* PINK-STACK-01: default anchor of a raw pink track (Import Audio · Send as Pink Track carries a fixed 55 Hz, i.e. the lowest line):
   the MIDDLE pitch line; every further pink track one grid step below the previous one (k = pink tracks already in the loop),
   past the bottom it continues above the middle. Several sends lie in the middle, each on its own grid level. */
function __mlDefaultPinkAnchorHz(c) {
  const L = c?.pitchLines || [];
  if (!L.length) return null;
  const k = new Set(
      (c.notes || []).filter((n) => n.noteClass === "material-base").map((n) => n.trackId)
    ).size,
    mid = Math.floor((L.length - 1) / 2),
    room = L.length - 1 - mid;
  const idx = k <= room ? mid + k : Math.max(0, mid - (k - room)),
    line = L[idx];
  return line.hz * Math.pow(2, (line.offsetCents ?? 0) / 1200);
}
function rD(e) {
  const { totalLines: t, visibleLines: n, scrollStart: r, scrollEnd: a } = nD(e),
    o = Math.max(1, t);
  return {
    totalLines: t,
    visibleLines: n,
    scrollStart: r,
    scrollEnd: a,
    startRatio: Math.max(0, 1 - a / o),
    endRatio: Math.max(0, 1 - r / o),
    heightRatio: Math.max(0.08, n / o)
  };
}
function By(e, t, n) {
  const r = Math.max(1, Ra(e)),
    a = Math.min(r, 8),
    o = Math.max(a, Math.min(r, n)),
    i = Math.max(0, r - o),
    s = Math.max(0, Math.min(i, t));
  ((e.zoomY = Math.min(12, Math.max(1, r / Math.max(a || 1, o)))),
    (e.scrollY = i > 0 ? vu(s / i) : 0));
}
function hqe(e, t, n) {
  const r = ii(e, n),
    a = HR(n),
    o = Math.max(0, Math.min(r.endRatio - a, t));
  return ii({ startRatio: o, endRatio: r.endRatio }, n);
}
function fqe(e, t, n) {
  const r = ii(e, n),
    a = HR(n),
    o = Math.min(1, Math.max(r.startRatio + a, t));
  return ii({ startRatio: r.startRatio, endRatio: o }, n);
}
function vz(e, t, n) {
  const r = ii(e, n),
    a = r.endRatio - r.startRatio;
  let o = r.startRatio + t,
    i = r.endRatio + t;
  return (
    o < 0 && ((i -= o), (o = 0)),
    i > 1 && ((o -= i - 1), (i = 1)),
    i - o !== a && ((i = Math.min(1, o + a)), (o = Math.max(0, i - a))),
    ii({ startRatio: o, endRatio: i }, n)
  );
}
function gqe(e, t, n, r) {
  const a = ii(e, r),
    o = HR(r),
    i = a.endRatio - a.startRatio,
    s = Math.max(o, Math.min(1, i * t)),
    l = vu(n),
    c = i > 0 ? (l - a.startRatio) / i : 0.5;
  let d = l - c * s,
    p = d + s;
  return (
    d < 0 && ((p -= d), (d = 0)),
    p > 1 && ((d -= p - 1), (p = 1)),
    ii({ startRatio: d, endRatio: p }, r)
  );
}
function aD(e, t, n) {
  const r = e.width,
    a = e.height,
    o = 34,
    i = 96,
    s = Math.max(1, t.laneOrder.length),
    l = (a - o) / s,
    c = ii(n, t.stepCount);
  return {
    headerH: o,
    labelW: i,
    rowH: l,
    rows: s,
    totalSteps: Math.max(1, t.stepCount),
    timelineW: Math.max(1, r - i),
    width: r,
    height: a,
    viewStartRatio: c.startRatio,
    viewEndRatio: c.endRatio,
    viewSpan: Math.max(1e-6, c.endRatio - c.startRatio)
  };
}
function yp(e, t) {
  const n = (Math.max(0, Math.min(1, t)) - e.viewStartRatio) / e.viewSpan;
  return e.labelW + n * e.timelineW;
}
function C$(e, t) {
  const n = (t - e.labelW) / Math.max(1, e.timelineW);
  return vu(e.viewStartRatio + n * e.viewSpan);
}
function bqe(e, t, n = 0.018) {
  const r = sl(t.segmentMarkers, t.segmentsPerBar);
  if (!r.length) return null;
  let a = -1,
    o = Number.POSITIVE_INFINITY;
  return (
    r.forEach((i, s) => {
      const l = Math.abs(e - i);
      l < o && ((o = l), (a = s));
    }),
    o <= n ? a : null
  );
}
function yqe(e, t, n, r = {}) {
  const a = r.width ?? 14,
    o = r.height ?? 10,
    i = a / 2;
  (e.save(),
    e.beginPath(),
    e.moveTo(t, n),
    e.lineTo(t - i, n - o),
    e.lineTo(t + i, n - o),
    e.closePath(),
    (e.fillStyle = r.fillStyle ?? "rgba(103,232,249,0.86)"),
    e.fill(),
    r.strokeStyle &&
      ((e.lineWidth = r.lineWidth ?? 1), (e.strokeStyle = r.strokeStyle), e.stroke()),
    e.restore());
}
function Sqe(e, t, n = {}) {
  const r = aD(e.canvas, t, n.viewport ?? { startRatio: 0, endRatio: 1 }),
    {
      width: a,
      height: o,
      headerH: i,
      labelW: s,
      rowH: l,
      totalSteps: c,
      timelineW: d,
      viewStartRatio: p,
      viewEndRatio: f
    } = r,
    b = Math.max(1, t.bars),
    g = No(t.segmentsPerBar || 16),
    y = sl(t.segmentMarkers, g),
    x = _T(g, y);
  (e.clearRect(0, 0, a, o),
    (e.fillStyle = "#04070f"),
    e.fillRect(0, 0, a, o),
    (e.fillStyle = "#0b1220"),
    e.fillRect(0, 0, s, o),
    (e.fillStyle = "rgba(236,254,255,0.86)"),
    (e.font = "11px ui-sans-serif, system-ui"),
    e.fillText(
      `Drum Machine · ${t.useCustom ? "Custom Grid" : "Preset im Grid"} · ${GL(t)} Hits`,
      10,
      15
    ),
    (e.fillStyle = "rgba(148,163,184,0.8)"),
    e.fillText(
      `${b} bars · ${g} Segmente/Takt · Sicht ${(p * 100).toFixed(0)}–${(f * 100).toFixed(0)} %`,
      10,
      28
    ));
  for (let A = 0; A <= b; A += 1) {
    const M = A / b,
      v = yp(r, M);
    v < s - 2 ||
      v > a + 2 ||
      ((e.strokeStyle = A === 0 || A === b ? "rgba(34,211,238,0.5)" : "rgba(34,211,238,0.34)"),
      e.beginPath(),
      e.moveTo(v + 0.5, i - 2),
      e.lineTo(v + 0.5, o),
      e.stroke(),
      A < b &&
        v < a - 18 &&
        ((e.fillStyle = "rgba(103,232,249,0.82)"),
        e.fillText(`${A + 1}`, Math.max(s + 4, v + 6), i - 12)));
  }
  for (let A = 0; A < b; A += 1)
    x.forEach((M, v) => {
      const w = (A + M) / b,
        R = yp(r, w);
      if (!(R < s - 10 || R > a + 10) && v > 0 && v < x.length - 1) {
        ((e.strokeStyle = "rgba(148,163,184,0.22)"),
          e.beginPath(),
          e.moveTo(R + 0.5, i),
          e.lineTo(R + 0.5, o),
          e.stroke());
        const k = n.markerDragIndex === v - 1;
        yqe(e, R, i - 1, {
          width: 16,
          height: 12,
          fillStyle: k ? "rgba(103,232,249,0.98)" : "rgba(103,232,249,0.84)",
          strokeStyle: k ? "rgba(236,254,255,0.92)" : "rgba(12,18,32,0.58)",
          lineWidth: k ? 1.2 : 1
        });
      }
    });
  if (
    (t.laneOrder.forEach((A, M) => {
      const v = i + M * l;
      ((e.fillStyle = "#94a3b8"),
        e.fillText(__f52DrumLaneNames[A] || wM[A] || A, 10, v + l * 0.62),
        (e.fillStyle = M % 2 === 0 ? "rgba(255,255,255,0.012)" : "rgba(255,255,255,0.02)"),
        e.fillRect(s, v, d, l),
        (e.strokeStyle = "rgba(148,163,184,0.14)"),
        e.beginPath(),
        e.moveTo(s, v + l - 0.5),
        e.lineTo(a, v + l - 0.5),
        e.stroke());
      for (let w = 0; w < c; w += 1) {
        const R = Td(w, b, g, y, "start"),
          k = Td(w, b, g, y, "end");
        if (k < p || R > f) continue;
        const I = Td(w, b, g, y, "center"),
          E = yp(r, R),
          F = yp(r, k),
          L = yp(r, I),
          B = Math.max(4, F - E),
          O = t.laneSteps[A]?.[w] ?? 0;
        if (O > 0) {
          const T = O >= 0.95 ? 0.98 : O >= 0.8 ? 0.84 : 0.62;
          e.fillStyle = `${RM[A] || __f52DrumLaneColors[A] || "#64748b"}${Math.round(T * 255)
            .toString(16)
            .padStart(2, "0")}`;
          const _ = Math.max(
              6,
              Math.min(Math.max(6, B - 4), B * (O >= 0.95 ? 0.82 : O >= 0.8 ? 0.7 : 0.56))
            ),
            G = Math.max(8, l * (O >= 0.95 ? 0.6 : O >= 0.8 ? 0.5 : 0.42)),
            j = L - _ * 0.5,
            N = v + (l - G) * 0.5;
          (e.beginPath(), e.roundRect(j, N, _, G, Math.min(8, G * 0.32)), e.fill());
        }
      }
    }),
    n.playheadRatio != null && Number.isFinite(n.playheadRatio))
  ) {
    const A = vu(n.playheadRatio);
    if (A >= p && A <= f) {
      const M = yp(r, A);
      ((e.fillStyle = "rgba(255,255,255,0.18)"), e.fillRect(M - 1.25, i, 2.5, o - i));
    }
  }
  ((e.fillStyle = "rgba(148,163,184,0.62)"), (e.font = "10px ui-sans-serif, system-ui"));
  for (let A = 0; A < c; A += 1) {
    const M = Td(A, b, g, y, "start");
    if (Td(A, b, g, y, "end") < p || M > f) continue;
    const w = Td(A, b, g, y, "center"),
      R = yp(r, w);
    if (R < s + 8 || R > a - 8) continue;
    const k = A % g;
    e.fillText(String(k + 1), R - 3, o - 6);
  }
}
function k$(e, t, n, r) {
  const a = e.getBoundingClientRect(),
    o = (t.clientX - a.left) / Math.max(1, a.width),
    i = (t.clientY - a.top) / Math.max(1, a.height),
    s = aD(e, n, r),
    l = o * s.width,
    c = i * s.height,
    d = Math.max(1, n.bars),
    p = No(n.segmentsPerBar || 16);
  if (l < s.labelW) return null;
  const f = C$(s, l),
    b = f * d,
    g = b - Math.floor(b);
  if (c < s.headerH) {
    const x = bqe(g, n, 12 / Math.max(1, s.timelineW / d));
    return x == null ? null : { kind: "marker", markerIndex: x, localRatio: g };
  }
  const y = Math.max(0, Math.min(s.rows - 1, Math.floor((c - s.headerH) / Math.max(1, s.rowH))));
  return { kind: "step", laneId: n.laneOrder[y], step: Jhe(f, d, p, n.segmentMarkers) };
}
function _qe(e) {
  async function t(o) {
    return (
      e.invalidateAudioBuffer(),
      cS({
        transferMode: o,
        spectralData: e.spectralData,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        rawSourceAsset: e.rawSourceAsset,
        selectionStartSec: e.selectionStartSec,
        selectionDurationSec: e.selectionDurationSec,
        sourceView: e.sourceView,
        activeWorkspace: e.activeWorkspace,
        destructiveProfile: e.destructiveAudioProfile,
        warpProfile: e.warpAudioProfile
      })
    );
  }
  async function n(o) {
    const i = o ?? e.materialExport.transferMode;
    (e.setBusy(!0),
      e.setStatus(
        i === "source-direct"
          ? "Preparing direct source for Xensonar ..."
          : "Rendering SyntheticForge material ..."
      ));
    try {
      const s = await t(i),
        l = e.createTransferMetadata({
          materialExport: e.materialExport,
          transfer: s,
          selectionDurationSec: e.selectionDurationSec,
          activeWorkspace: e.activeWorkspace,
          activeHandoffProfile: e.activeHandoffProfile,
          effectiveTransferMode: i
        }),
        c = $M(e.materialExport.adapterId, Ly(l, __XenDataContractsV1.forwardWav(s), e.producer));
      (e.registerExternalMaterialPackage(c),
        e.setStatus(
          `${e.materialExport.role === "loop" ? "Loop" : "Material"} sent to Xensonar via ${e.selectedAdapterName}${i === "source-direct" ? " (direct source)" : ""}.`
        ));
    } catch (s) {
      (console.error(s), e.setStatus("Export failed."));
    } finally {
      e.setBusy(!1);
    }
  }
  async function r() {
    (e.setBusy(!0),
      e.setStatus(
        e.materialExport.transferMode === "source-direct"
          ? "Registering external direct-source probe ..."
          : "Registering external probe through the same bridge ..."
      ));
    try {
      const o = await t(e.materialExport.transferMode),
        i = e.createTransferMetadata({
          materialExport: { ...e.materialExport, name: `${e.materialExport.name}-probe` },
          transfer: o,
          selectionDurationSec: e.selectionDurationSec,
          activeWorkspace: e.activeWorkspace,
          activeHandoffProfile: e.activeHandoffProfile,
          effectiveTransferMode: e.materialExport.transferMode
        }),
        s = Ly(i, __XenDataContractsV1.forwardWav(o), e.producer);
      (e.registerExternalMaterialPackage(XWe(s)),
        e.setStatus(
          `External probe registered${e.materialExport.transferMode === "source-direct" ? " (direct source)" : ""}. This also allows your friend's app to connect later.`
        ));
    } catch (o) {
      (console.error(o), e.setStatus("Probe failed."));
    } finally {
      e.setBusy(!1);
    }
  }
  async function a(o, i) {
    const s =
        e.rawSourceAsset && bR(e.rawSourceAsset) ? "source-direct" : e.materialExport.transferMode,
      l = await t(s),
      c = e.createTransferMetadata({
        materialExport: e.materialExport,
        transfer: l,
        selectionDurationSec: e.selectionDurationSec,
        activeWorkspace: e.activeWorkspace,
        activeHandoffProfile: e.activeHandoffProfile,
        effectiveTransferMode: s,
        stableId: `canonical-forge-project-${o}`,
        projectLabel: i
      }),
      d = $M(e.materialExport.adapterId, Ly(c, __XenDataContractsV1.forwardWav(l), e.producer));
    e.registerExternalMaterialPackage(d);
  }
  return { handleExport: n, handleProbe: r, syncProjectMaterialToXensonar: a };
}
function Hqe() {
  try {
    if (typeof crypto < "u" && typeof crypto.randomUUID == "function") return crypto.randomUUID();
  } catch {}
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function P$(e) {
  const t = String(e ?? "")
    .trim()
    .toLowerCase();
  return t === oD || t === zqe;
}
function Vqe(e) {
  const t = new Set(e.notes.filter((n) => Tp(n.trackId)).map((n) => n.trackId));
  return e.tracks.some((n) => t.has(n.id) && P$(n.color));
}
function Wqe(e) {
  return new Set(e.notes.filter((n) => Tp(n.trackId)).map((n) => n.trackId)).size;
}
function Az(e, t = oD) {
  return {
    trackId: `${e === "carrier-field" ? Gqe : jqe}:${Hqe()}`,
    color: t,
    pendingPitchAnchor: !0
  };
}
function YM(e) {
  const t = new Set(e.notes.map((r) => r.trackId)),
    n = new Set(
      e.tracks.filter((r) => Tp(r.id) && r.id.includes(":") && !t.has(r.id)).map((r) => r.id)
    );
  n.size &&
    ((e.tracks = e.tracks.filter((r) => !n.has(r.id))),
    (e.activeTrackIds = e.activeTrackIds.filter((r) => !n.has(r))),
    n.has(e.selectedTrackId) && (e.selectedTrackId = e.tracks[0]?.id ?? "bass"));
}
function qqe(e) {
  const t = new Set(e.tracks.map((n) => n.color.toLowerCase()));
  return lP.find((n) => !t.has(n.toLowerCase())) ?? lP[Wqe(e) % lP.length] ?? "#22d3ee";
}
function __mlPrepareExplicitBarResize(previous, stores, bars) {
  const next = $n(previous),
    out = { variants: Bi(stores.variants), links: Di(stores.links) };
  next.bars = bars;
  next.timeGuideMarkers = ll(bars, next.beatsPerBar, next.segmentCount);
  const end = Mu(next),
    shortening = bars < previous.bars;
  let affected = 0;
  const fit = (notes) =>
    notes.flatMap((note) => {
      const start = cn(previous, note),
        duration = yr(previous, note),
        left = end - start;
      if (shortening && left < 0.125 - 1e-8) {
        affected++;
        return [];
      }
      const clipped = shortening && duration > left + 1e-8;
      if (clipped) affected++;
      return [
        pr(next, {
          ...note,
          startUnit: start,
          durationUnits: clipped ? Math.max(0.125, left) : duration
        })
      ];
    });
  // Collect and normalize the visible notes first; kM already holds any active-edit sync.
  next.notes = fit(previous.notes);
  for (const patterns of Object.values(out.variants))
    for (const key of ZL) {
      if (Array.isArray(patterns[key])) patterns[key] = fit(patterns[key]);
    }
  if (next.selectedNoteId && !next.notes.some((note) => note.id === next.selectedNoteId))
    next.selectedNoteId = next.notes[0]?.id ?? null;
  YM(next);
  next.scrollX = Math.max(0, Math.min(1, next.scrollX));
  return { composer: next, stores: out, affected };
}
function Qqe(e) {
  const t = (c, d, p) => {
    const f = p?.history !== !1;
    // Explicit multi-owner edits capture one original snapshot before preparing
    // composer and pattern stores. Do not put cross-owner writes in a deferred
    // React updater: it could observe already-transformed variant refs for Undo.
    if (typeof p?.transformPatternStores === "function") {
      const beforeStores = XM({
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef
      });
      const previous = $n(e.loopComposer),
        next = $n(previous);
      const undo = mS({
        composer: previous,
        patternVariants: beforeStores.variants,
        patternLinks: beforeStores.links,
        selectedMelodicProjectId: e.selectedMelodicProjectId
      });
      c(next);
      const aligned = kM({
        previousComposer: previous,
        nextComposer: next,
        variants: beforeStores.variants,
        links: beforeStores.links
      });
      const stores = p.transformPatternStores(aligned);
      if (
        JSON.stringify(previous) !== JSON.stringify(next) ||
        JSON.stringify(beforeStores) !== JSON.stringify(stores)
      ) {
        if (f) e.pushLoopComposerUndo(undo);
        e.setLoopComposer(next);
        hu({
          stores,
          patternVariantsRef: e.loopPatternVariantsRef,
          patternLinksRef: e.loopPatternLinksRef,
          setLoopPatternVariants: e.setLoopPatternVariants,
          setLoopPatternLinks: e.setLoopPatternLinks
        });
      }
      if (d) e.setStatus(d);
      return;
    }
    let b = XM({
      patternVariantsRef: e.loopPatternVariantsRef,
      patternLinksRef: e.loopPatternLinksRef
    });
    (e.setLoopComposer((g) => {
      const y = $n(g),
        x = $n(g);
      if ((c(x), JSON.stringify(y) !== JSON.stringify(x))) {
        const M = XM({
          patternVariantsRef: e.loopPatternVariantsRef,
          patternLinksRef: e.loopPatternLinksRef
        });
        ((b = kM({ previousComposer: y, nextComposer: x, variants: M.variants, links: M.links })),
          f &&
            e.pushLoopComposerUndo(
              mS({
                composer: y,
                patternVariants: M.variants,
                patternLinks: M.links,
                selectedMelodicProjectId: e.selectedMelodicProjectId
              })
            ));
      }
      return x;
    }),
      hu({
        stores: b,
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef,
        setLoopPatternVariants: e.setLoopPatternVariants,
        setLoopPatternLinks: e.setLoopPatternLinks
      }),
      d && e.setStatus(d));
  };
  return {
    mutateLoopComposer: t,
    handleLoopBarsChange: (c) => {
      const bars = Da(c || e.loopComposer.bars);
      if (bars === e.loopComposer.bars) return;
      const beforeStores = XM({
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef
      });
      // The visible pattern is authoritative; synchronize it into the pattern bank before resizing.
      const alignedStores = kM({
        previousComposer: e.loopComposer,
        nextComposer: e.loopComposer,
        variants: beforeStores.variants,
        links: beforeStores.links
      });
      const result = __mlPrepareExplicitBarResize(e.loopComposer, alignedStores, bars);
      if (
        result.affected > 0 &&
        typeof window !== "undefined" &&
        typeof window.confirm === "function" &&
        !window.confirm(
          `Shorten Melodic Loop to ${bars} bars? ${result.affected} note event(s) across active and pattern variants would be removed or shortened. Undo will restore the original project and pattern variants.`
        )
      ) {
        e.setStatus("Melodic Loop shortening cancelled; no notes or patterns changed.");
        return;
      }
      // A single undo entry owns composer, all A/B/C patterns and their links.
      e.pushLoopComposerUndo(
        mS({
          composer: e.loopComposer,
          patternVariants: beforeStores.variants,
          patternLinks: beforeStores.links,
          selectedMelodicProjectId: e.selectedMelodicProjectId
        })
      );
      e.setLoopComposer(result.composer);
      hu({
        stores: result.stores,
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef,
        setLoopPatternVariants: e.setLoopPatternVariants,
        setLoopPatternLinks: e.setLoopPatternLinks
      });
      e.setSelectedLoopNoteIds((ids) =>
        ids.filter((id) => result.composer.notes.some((note) => note.id === id))
      );
      e.setComposerSelectionBox(null);
      e.setStatus(
        result.affected > 0
          ? `Melodic Loop: ${bars} bars. ${result.affected} note event(s) cut/shortened; Undo restores all patterns.`
          : `Melodic Loop: ${bars} bars.`
      );
    },
    handleLoopSegmentCountChange: (c) => {
      const d = cc(c || e.loopComposer.segmentCount);
      t((p) => {
        ((p.segmentCount = d),
          (p.timeGuideMarkers = ll(p.bars, p.beatsPerBar, d)),
          (p.notes = p.notes.map((f) => pr(p, { ...f }))));
      }, `Melodic Loop: ${d} Taktsegmente.`);
    },
    refreshSelectionFromBox: (c, d = !1) => {
      const p = e.loopComposer.notes.filter((f) => T7(e.loopComposer, f, c)).map((f) => f.id);
      if (
        (e.setSelectedLoopNoteIds((f) => (d ? Array.from(new Set([...f, ...p])) : p)), p.length > 0)
      ) {
        const f = e.loopComposer.notes.find((b) => b.id === p[0]);
        f &&
          t(
            (b) => {
              ((b.selectedNoteId = f.id), (b.selectedTrackId = f.trackId));
            },
            void 0,
            { history: !1 }
          );
      }
    },
    applyToSelectedNotes: (c, d) => {
      e.selectedLoopNoteIds.length !== 0 &&
        t((p) => {
          p.notes.forEach((f) => {
            e.selectedLoopNoteIds.includes(f.id) && c(f, p);
          });
        }, d);
    },
    clearSelectedNotes: () => {
      e.selectedLoopNoteIds.length !== 0 &&
        (t((c) => {
          ((c.notes = c.notes.filter((d) => !e.selectedLoopNoteIds.includes(d.id))),
            c.selectedNoteId &&
              e.selectedLoopNoteIds.includes(c.selectedNoteId) &&
              (c.selectedNoteId = null),
            YM(c));
        }, `${e.selectedLoopNoteIds.length} notes deleted.`),
        e.setSelectedLoopNoteIds([]),
        e.setComposerSelectionBox(null));
    },
    shiftPitchWindow: (c) => {
      c &&
        t(
          (d) => {
            const p = nD(d),
              f = Math.max(1, Math.round(p.visibleLines * 0.42));
            By(d, p.scrollStart + c * f, p.visibleLines);
          },
          c > 0 ? "Pitch window shifted down." : "Pitch window shifted up."
        );
    },
    updateSelectedNote: (c) => {
      t((d) => {
        const p = d.notes.find((f) => f.id === d.selectedNoteId);
        p && (c(p), pr(d, p));
      });
    }
  };
}
function Uqe(e) {
  const t = e.stores ?? {
      variants: e.loopPatternVariantsRef.current,
      links: e.loopPatternLinksRef.current
    },
    n = t.links[e.trackId] ?? mR();
  if (!(n.patternA !== "patternA" || n.patternB !== "patternB" || n.patternC !== "patternC"))
    return t;
  const a = Bi(t.variants),
    o = Di(t.links),
    i = e.loopComposer.notes.filter((s) => s.trackId === e.trackId).map((s) => ({ ...s }));
  return (
    (a[e.trackId] = {
      patternA: i.map((s) => ({ ...s })),
      patternB: i.map((s) => ({ ...s })),
      patternC: i.map((s) => ({ ...s }))
    }),
    (o[e.trackId] = eB()),
    hu({
      stores: { variants: a, links: o },
      patternVariantsRef: e.loopPatternVariantsRef,
      patternLinksRef: e.loopPatternLinksRef,
      setLoopPatternVariants: e.setLoopPatternVariants,
      setLoopPatternLinks: e.setLoopPatternLinks
    })
  );
}
function Kqe(e) {
  e.mutateLoopComposer(
    (t) => {
      const n = t.tracks.find((a) => a.id === e.trackId);
      if (!n) return;
      ((n.patternPresetId = e.patternPresetId),
        (n.enabled = !0),
        (t.notes = t.notes.filter((a) => a.trackId !== e.trackId)));
      const r = KS(e.stores.variants, e.stores.links, e.trackId, e.patternPresetId).map((a) =>
        pr(t, { ...a, trackId: e.trackId })
      );
      (t.notes.push(...r),
        t.notes.sort((a, o) => cn(t, a) - cn(t, o)),
        t.activeTrackIds.includes(e.trackId) || t.activeTrackIds.push(e.trackId),
        (t.selectedTrackId = e.trackId),
        (t.selectedNoteId = t.notes.find((a) => a.trackId === e.trackId)?.id ?? null));
    },
    `Pattern for ${Bo(e.loopComposer, e.trackId)?.label ?? e.trackId}.`
  );
}
function $qe(e) {
  e.mutateLoopComposer(
    (t) => {
      const n = t.tracks.find((r) => r.id === e.trackId);
      if (n) {
        if (
          ((n.enabled = !n.enabled),
          t.activeTrackIds.includes(e.trackId) || t.activeTrackIds.push(e.trackId),
          n.enabled && !t.notes.some((r) => r.trackId === e.trackId))
        ) {
          const r = n.patternPresetId ?? US(e.trackId),
            a = KS(
              e.loopPatternVariantsRef.current,
              e.loopPatternLinksRef.current,
              e.trackId,
              r
            ).map((o) => pr(t, { ...o, trackId: e.trackId }));
          (t.notes.push(...a), t.notes.sort((o, i) => cn(t, o) - cn(t, i)));
          return;
        }
        ((t.selectedTrackId = e.trackId),
          (t.selectedNoteId = t.notes.find((r) => r.trackId === e.trackId)?.id ?? null));
      }
    },
    void 0
  );
}
function Xqe(e) {
  const isCurrentSolo =
      e.loopComposer.tracks.length > 1 &&
      e.loopComposer.tracks.every((r) => r.enabled === (r.id === e.trackId)),
    nextSolo = isCurrentSolo ? null : e.trackId;
  __mlSoloTrackId = nextSolo;
  __mlApplyLiveSolo(
    nextSolo,
    nextSolo === null ? e.loopComposer.tracks.map((r) => r.id) : [nextSolo]
  );
  e.mutateLoopComposer(
    (t) => {
      t.tracks.forEach((r) => {
        r.enabled = nextSolo === null || r.id === nextSolo;
      });
      t.selectedTrackId = e.trackId;
      t.selectedNoteId = t.notes.find((r) => r.trackId === e.trackId)?.id ?? null;
    },
    nextSolo === null
      ? "All Together Now · all tracks active."
      : `${Bo(e.loopComposer, e.trackId)?.label ?? e.trackId}: Only You.`,
    { history: !1 }
  );
}
function Yqe(e) {
  e.mutateLoopComposer(
    (t) => {
      const n =
        e.patternPresetId ??
        t.tracks.find((r) => r.id === e.trackId)?.patternPresetId ??
        US(e.trackId);
      YL(t, e.trackId, n);
    },
    `Instrument ${Math.max(1, e.loopComposer.tracks.findIndex((t) => t.id === e.trackId) + 1)} reset to pattern.`
  );
}
/* ML-PT-01 S1: an explicit track instrument choice replaces imported
   Scattered timbre only. Geometry, provenance and other block overrides survive. */
function __mlScatteredTrackVoice(note, trackId) {
  if (
    note.trackId !== trackId ||
    !["scattered", "last-hearing", "monotone"].includes(note.carrierTransfer?.mode)
  )
    return note;
  if (
    note.instrumentPresetOverride == null &&
    note.carrierIntegralTimbre == null &&
    (note.carrierTransfer.mode !== "last-hearing" ||
      note.carrierTransfer.instrumentPolicy === "track")
  )
    return note;
  return {
    ...note,
    instrumentPresetOverride: null,
    carrierIntegralTimbre: null,
    ...(note.carrierTransfer.mode === "last-hearing"
      ? { carrierTransfer: { ...note.carrierTransfer, instrumentPolicy: "track" } }
      : {})
  };
}
function __mlSelectScatteredTrackVoice(composer, trackId) {
  composer.notes = composer.notes.map((note) => __mlScatteredTrackVoice(note, trackId));
}
function __mlSelectScatteredPatternVoices(stores, trackId) {
  const prior = stores.variants?.[trackId];
  if (!prior) return stores;
  let changed = false;
  const next = Object.fromEntries(
    Object.entries(prior).map(([key, notes]) => [
      key,
      Array.isArray(notes)
        ? notes.map((note) => {
            const updated = __mlScatteredTrackVoice(note, trackId);
            if (updated !== note) changed = true;
            return updated;
          })
        : notes
    ])
  );
  return changed
    ? { variants: { ...stores.variants, [trackId]: next }, links: stores.links }
    : stores;
}
function Jqe(e) {
  const t = uL(e.preset, e.melodicSampleEntries);
  (e.mutateLoopComposer(
    (n) => {
      const r = n.tracks.find((a) => a.id === e.trackId);
      __mlEmbedCustomInstrument(n, e.preset);
      if (isSavedEntrophonSound(e.preset)) {
        const instrument = entrophonFindInstrument(e.preset, n);
        if (!instrument) throw new Error("Entrophon instrument missing");
        n.entrophonInstruments = { ...n.entrophonInstruments, [e.preset]: instrument };
      }
      (r &&
        ((r.instrumentPreset = e.preset),
        (r.enabled = !0),
        __mlSelectScatteredTrackVoice(n, e.trackId)),
        (n.selectedTrackId = e.trackId),
        n.activeTrackIds.includes(e.trackId) || n.activeTrackIds.push(e.trackId));
    },
    `${Bo(e.loopComposer, e.trackId)?.label ?? e.trackId}: ${t}.`,
    { transformPatternStores: (stores) => __mlSelectScatteredPatternVoices(stores, e.trackId) }
  ),
    e.previewTrackInstrumentSelection(e.trackId, e.preset));
}
function Zqe(e) {
  const t = (s, l) =>
    Uqe({
      trackId: s,
      loopComposer: e.loopComposer,
      stores: l,
      loopPatternVariantsRef: e.loopPatternVariantsRef,
      loopPatternLinksRef: e.loopPatternLinksRef,
      setLoopPatternVariants: e.setLoopPatternVariants,
      setLoopPatternLinks: e.setLoopPatternLinks
    });
  return {
    freezeTrackPatternVariantsFromVisible: t,
    resetTrackPattern: (s, l) => {
      Yqe({
        trackId: s,
        patternPresetId: l,
        loopComposer: e.loopComposer,
        mutateLoopComposer: e.mutateLoopComposer
      });
    },
    applyTrackPatternPreset: (s, l) => {
      const c = t(s);
      Kqe({
        trackId: s,
        patternPresetId: l,
        loopComposer: e.loopComposer,
        stores: c,
        mutateLoopComposer: e.mutateLoopComposer
      });
    },
    setLoopTrackInstrumentPreset: (s, l) => {
      Jqe({
        trackId: s,
        preset: l,
        melodicSampleEntries: e.melodicSampleEntries,
        loopComposer: e.loopComposer,
        mutateLoopComposer: e.mutateLoopComposer,
        previewTrackInstrumentSelection: e.previewTrackInstrumentSelection,
        loopPatternVariantsRef: e.loopPatternVariantsRef,
        loopPatternLinksRef: e.loopPatternLinksRef,
        setLoopPatternVariants: e.setLoopPatternVariants,
        setLoopPatternLinks: e.setLoopPatternLinks
      });
    },
    toggleLoopTrackEnabled: (s) => {
      $qe({
        trackId: s,
        loopPatternVariantsRef: e.loopPatternVariantsRef,
        loopPatternLinksRef: e.loopPatternLinksRef,
        mutateLoopComposer: e.mutateLoopComposer
      });
    },
    onlyYouTrack: (s) => {
      Xqe({
        trackId: s,
        loopComposer: e.loopComposer,
        loopPatternVariantsRef: e.loopPatternVariantsRef,
        loopPatternLinksRef: e.loopPatternLinksRef,
        mutateLoopComposer: e.mutateLoopComposer
      });
    }
  };
}
function e9e(e) {
  const t = (l) => {
      if (!e.bundle) return;
      e.pushUndo();
      const c = iS(e.bundle, l, e.secondaryView, e.viewBlend);
      (e.updateProxyBaselineSnapshot(c),
        e.setSpectralData(c),
        xt.invalidateBuffer(),
        e.setRevision((p) => p + 1));
      const d =
        e.secondaryView && e.secondaryView !== "none" && e.viewBlend > 0
          ? ` + ${e.sourceViews.find((p) => p.id === e.secondaryView)?.label ?? e.secondaryView} ${(e.viewBlend * 100).toFixed(0)}%`
          : "";
      e.setStatus(
        `Workspace rebuilt from ${e.sourceViews.find((p) => p.id === l)?.label ?? l}${d}.`
      );
    },
    n = (l, c) => {
      if (!e.bundle) return 0;
      const d = AO(e.bundle, e.sourceView, l, c);
      if (!e.secondaryView || e.secondaryView === "none" || e.viewBlend <= 0) return d;
      const p = AO(e.bundle, e.secondaryView, l, c);
      return Math.max(0, Math.min(1, d * (1 - e.viewBlend) + p * e.viewBlend));
    },
    r = async (l, c, d, p = "manual", f = {}) => {
      (e.setBusy(!0),
        e.setStatus(
          p === "autocorrect"
            ? "Auto-correcting loop selection …"
            : "Loading selection into SyntheticForge …"
        ));
      try {
        const b = sg(l, { startSec: c, durationSec: d }),
          g = await av(b, (M) => e.setStatus(`Building analysis bundle ${(M * 100).toFixed(0)}%`)),
          y = dQ(g),
          x = tLe(g.importStartSec, g.importDurationSec, Math.max(0.05, l.originalDuration)),
          A = iS(y, e.sourceView, e.secondaryView, e.viewBlend);
        (e.pushUndo(),
          e.setSourceAsset(g),
          e.setBundle(y),
          e.updateProxyBaselineSnapshot(A),
          e.setSpectralData(A),
          e.setSelectionStartSec(g.importStartSec),
          e.setSelectionDurationSec(g.importDurationSec),
          e.setSelectionDirty(!1),
          f.preserveDetailSelection ||
            (e.setDetailSelectionStartSec(g.importStartSec),
            e.setDetailSelectionDurationSec(g.importDurationSec),
            e.setDetailSelectionDirty(!1)),
          (f.resetDetailViewport ?? !f.preserveDetailSelection) &&
            (e.setDetailViewportStartSec(x.startSec),
            e.setDetailViewportDurationSec(x.durationSec)),
          e.setDetailOffset(0),
          xt.invalidateBuffer(),
          e.setRevision((M) => M + 1),
          e.setStatus(
            `${p === "autocorrect" ? "Loop selection autocorrected" : "Selection loaded"}: ${g.importStartSec.toFixed(2)} s → ${(g.importStartSec + g.importDurationSec).toFixed(2)}s (${g.importDurationSec.toFixed(2)}s).`
          ));
      } catch (b) {
        (console.error(b), e.setStatus("Selection could not be loaded."));
      } finally {
        e.setBusy(!1);
      }
    },
    a = async (l, c, d = !0) => {
      if (!e.rawSourceAsset) return;
      const p = Da(c ?? l.bars),
        b = l.candidates.find((g) => g.bars === p)?.durationSec ?? l.durationSec;
      (e.setMaterialExport((g) => ({
        ...g,
        bpm: l.bpm,
        bars: p,
        guideSegments: cc(p),
        guideMarkers: yu(cc(p))
      })),
        d
          ? await r(e.rawSourceAsset, l.startSec, b, "autocorrect", {
              preserveDetailSelection: !0,
              resetDetailViewport: !1
            })
          : (e.setSelectionStartSec(l.startSec),
            e.setSelectionDurationSec(b),
            e.setSelectionDirty(!0)));
    };
  return {
    rebuildFromView: t,
    sampleActiveSource: n,
    applySelection: r,
    applyLoopSuggestion: a,
    handleAutoCorrect: async () => {
      if (!e.rawSourceAsset) return;
      const l = e.estimateLoopAutocorrect(
        e.rawSourceAsset,
        e.selectionStartSec,
        e.selectionDurationSec
      );
      (e.setLastAutoCorrect(l),
        await a(l, l.bars, !1),
        e.setStatus(
          `Loop selection corrected: ${l.bars} bars · analysis ${l.bpm} BPM (Forge-internal only) · confidence ${(l.confidence * 100).toFixed(0)}%. If it fits, apply it.`
        ));
    },
    handleImport: async (l) => {
      if (l.type.startsWith("image/")) {
        (e.setBusy(!0), e.setStatus(`Loading image ${l.name} ...`));
        try {
          const c = await XK(l);
          (e.setPendingImageImport({
            file: l,
            image: c,
            fitMode: "crop",
            shiftX: 0,
            shiftY: 0,
            contrast: 0.22,
            readMode: "hybrid"
          }),
            e.setStatus(
              `Image ready: ${c.naturalWidth}×${c.naturalHeight}. Translation into SyntheticForge can now be fine-tuned below.`
            ));
        } catch (c) {
          (console.error(c), e.setStatus("Image could not be loaded."));
        } finally {
          e.setBusy(!1);
        }
        return;
      }
      (e.setBusy(!0), e.setStatus(`Loading ${l.name} ...`));
      try {
        const c = await Cg(l, (p) => e.setStatus(`Decoding source ${(p * 100).toFixed(0)}%`)),
          d = Math.min(Math.max(1, c.importDurationSec), c.originalDuration);
        (e.setPendingImageImport(null),
          e.setRawSourceAsset(c),
          e.setSelectionStartSec(0),
          e.setSelectionDurationSec(d),
          e.setMaterialExport((p) => ({ ...p, name: Wp(l.name.replace(/\.[^.]+$/, "")) })),
          e.setLastAutoCorrect(null),
          e.setSourceView("synesthetic"),
          e.setSecondaryView("harmonic"),
          e.setViewBlend(0.26),
          await r(c, 0, d),
          e.setSourcePreviewMode("sourceWindow"),
          e.setStatus(
            `Canonical import complete: ${l.name}. Full source, loop selection, and workspace are now available separately.`
          ));
      } catch (c) {
        (console.error(c), e.setStatus("Import failed."), e.setBusy(!1));
      }
    },
    confirmImageImport: async () => {
      const l = e.pendingImageImport;
      if (l) {
        (e.setBusy(!0), e.setStatus(`Translating image ${l.file.name} into Forge material ...`));
        try {
          (e.stopAllForge2Preview("Starting image import …"),
            e.pushUndo(),
            await JK(
              l.image,
              e.spectralData,
              {
                fitMode: l.fitMode,
                shiftX: l.shiftX,
                shiftY: l.shiftY,
                contrast: l.contrast,
                readMode: l.readMode
              },
              (c) => e.setStatus(`Image translation ${(c * 100).toFixed(0)}%`)
            ),
            e.setRawSourceAsset(null),
            e.setSourceAsset(null),
            e.setBundle(null),
            e.updateProxyBaselineSnapshot(null),
            e.setSelectionDirty(!1),
            e.setSelectionStartSec(0),
            e.setSelectionDurationSec(e.loopDurationSec),
            e.setMaterialExport((c) => ({ ...c, name: Wp(l.file.name.replace(/\.[^.]+$/, "")) })),
            e.setPendingImageImport(null),
            xt.invalidateBuffer(),
            e.setRevision((c) => c + 1),
            e.setStatus(
              `Image imported: ${l.file.name} · ${l.readMode === "legacy" ? "Legacy" : l.readMode === "contour" ? "Contour" : "Hybrid"} · ${l.fitMode === "crop" ? "Crop" : l.fitMode === "stretch" ? "Stretch" : l.fitMode === "containLeft" ? "Contain left" : "Contain right"}.`
            ));
        } catch (c) {
          (console.error(c), e.setStatus("Image import failed."));
        } finally {
          e.setBusy(!1);
        }
      }
    }
  };
}
function t9e(e) {
  e.audioPreviewRef.current &&
    (e.audioPreviewRef.current.pause(), (e.audioPreviewRef.current = null));
}
function n9e(e) {
  const { refs: t, setPlayheadPosition: n, resetPlayhead: r = !0 } = e;
  t.sourceAuditionSourceRef.__xenPreviewEpoch =
    (t.sourceAuditionSourceRef.__xenPreviewEpoch || 0) + 1;
  if (
    (t.sourceAuditionAnimationRef.current != null &&
      (cancelAnimationFrame(t.sourceAuditionAnimationRef.current),
      (t.sourceAuditionAnimationRef.current = null)),
    t.sourceAuditionSourceRef.current)
  ) {
    try {
      t.sourceAuditionSourceRef.current.stop();
    } catch {}
    try {
      t.sourceAuditionSourceRef.current.disconnect();
    } catch {}
    t.sourceAuditionSourceRef.current = null;
  }
  if (t.sourceAuditionGainRef.current) {
    try {
      t.sourceAuditionGainRef.current.disconnect();
    } catch {}
    t.sourceAuditionGainRef.current = null;
  }
  ((t.sourceAuditionModeRef.current = null), r && n(0));
}
function JE(e) {
  const { refs: t, setSelectionLoopPreviewPlaying: n, setSelectionLoopPreviewPlayheadSec: r } = e;
  t.selectionLoopPreviewSourceRef.__xenPreviewEpoch =
    (t.selectionLoopPreviewSourceRef.__xenPreviewEpoch || 0) + 1;
  if (
    (t.selectionLoopPreviewAnimationRef.current != null &&
      (cancelAnimationFrame(t.selectionLoopPreviewAnimationRef.current),
      (t.selectionLoopPreviewAnimationRef.current = null)),
    t.selectionLoopPreviewSourceRef.current)
  ) {
    try {
      t.selectionLoopPreviewSourceRef.current.stop();
    } catch {}
    try {
      t.selectionLoopPreviewSourceRef.current.disconnect();
    } catch {}
    t.selectionLoopPreviewSourceRef.current = null;
  }
  if (t.selectionLoopPreviewGainRef.current) {
    try {
      t.selectionLoopPreviewGainRef.current.disconnect();
    } catch {}
    t.selectionLoopPreviewGainRef.current = null;
  }
  (n(!1), r(null));
}
async function r9e(e) {
  const {
    rawSourceAsset: t,
    effectiveLoopPreviewSelection: n,
    stopAllForge2Preview: r,
    refs: a,
    bundle: o,
    auditionView: i,
    audioEngine: s,
    synthMode: l,
    waveformMix: c,
    auditionBlendAmount: d,
    destructiveAudioProfile: p,
    warpAudioProfile: f,
    selectionSeamScore: b,
    setSelectionLoopPreviewPlayheadSec: g,
    setSelectionLoopPreviewPlaying: y,
    setStatus: x,
    sourceViewOptions: A
  } = e;
  if (!t) {
    x("No raw source loaded for loop preview.");
    return;
  }
  let __f35633Alive = () => !0;
  try {
    const M = n;
    r("Starting loop preview …");
    const __f35633Src = a.selectionLoopPreviewSourceRef,
      __f35633Ticket = __f35633Src.__xenPreviewEpoch || 0;
    __f35633Alive = () => (__f35633Src.__xenPreviewEpoch || 0) === __f35633Ticket;
    const v =
      a.selectionLoopPreviewCtxRef.current ?? new AudioContext({ sampleRate: t.sampleRate });
    ((a.selectionLoopPreviewCtxRef.current = v), v.state === "suspended" && (await v.resume()));
    if (!__f35633Alive()) return;
    const w =
        o && i !== "none"
          ? {
              audioEngine: s,
              spectralData: iS(o, i, "none", 0),
              synthMode: l,
              waveformMix: c,
              amount: d
            }
          : null,
      R = await Kze(v, t, M.startSec, M.durationSec, w, p, f);
    if (!__f35633Alive()) return;
    const k = v.createBufferSource(),
      I = v.createGain();
    ((k.buffer = R),
      (k.loop = !0),
      k.connect(I),
      I.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(v) || v.destination),
      I.gain.setValueAtTime(1e-4, v.currentTime),
      I.gain.exponentialRampToValueAtTime(0.9, v.currentTime + 0.02),
      k.start(),
      (a.selectionLoopPreviewSourceRef.current = k),
      (a.selectionLoopPreviewGainRef.current = I),
      (a.selectionLoopPreviewStartTimeRef.current = v.currentTime),
      (a.selectionLoopPreviewDurationRef.current = Math.max(0.05, M.durationSec)));
    const __vc = globalThis.__XenVisualClock,
      __vSt = __vc?.create?.(v, a.selectionLoopPreviewStartTimeRef.current);
    const E = (rafMs) => {
      if (
        !__f35633Alive() ||
        !a.selectionLoopPreviewSourceRef.current ||
        !a.selectionLoopPreviewCtxRef.current
      )
        return;
      const F = Math.max(0.05, a.selectionLoopPreviewDurationRef.current),
        L =
          __vc && __vSt
            ? __vc.stepAudible(
                __vSt,
                a.selectionLoopPreviewCtxRef.current,
                a.selectionLoopPreviewStartTimeRef.current,
                rafMs
              )
            : Math.max(
                0,
                a.selectionLoopPreviewCtxRef.current.currentTime -
                  a.selectionLoopPreviewStartTimeRef.current
              ),
        B = F > 0 ? (L % F) / F : 0;
      (g(M.startSec + B * F),
        (a.selectionLoopPreviewAnimationRef.current = requestAnimationFrame(E)));
    };
    (a.selectionLoopPreviewAnimationRef.current != null &&
      cancelAnimationFrame(a.selectionLoopPreviewAnimationRef.current),
      (a.selectionLoopPreviewAnimationRef.current = requestAnimationFrame(E)),
      (k.onended = () => {
        a.selectionLoopPreviewSourceRef.current === k &&
          JE({ refs: a, setSelectionLoopPreviewPlaying: y, setSelectionLoopPreviewPlayheadSec: g });
      }),
      y(!0),
      x(
        `Loop preview running${M.isDetail ? " on fine selection" : ""} · seam ${(b * 100).toFixed(0)}%${p ? " · destructive level mask active" : ""}${f ? " · morph warp follows the source" : ""}${i !== "none" && d > 0 ? ` · ${A.find((F) => F.id === i)?.label ?? i} ${(d * 100).toFixed(0)}%` : ""} · crossfade 24ms.`
      ));
  } catch (M) {
    if (!__f35633Alive()) return;
    (console.error("[xensonar][forge2][selection-loop-preview]", M),
      JE({ refs: a, setSelectionLoopPreviewPlaying: y, setSelectionLoopPreviewPlayheadSec: g }),
      x(`Loop preview failed: ${M instanceof Error ? M.message : String(M)}`));
  }
}
async function a9e(e) {
  const {
    selectionLoopPreviewPlaying: t,
    stopSelectionLoopPreview: n,
    startSelectionLoopPreview: r,
    setStatus: a
  } = e;
  if (t) {
    (n(), a("Loop preview stopped."));
    return;
  }
  await r();
}
async function o9e(e) {
  const {
    previewMode: t,
    fromPosition: n = 0,
    rawSourceAsset: r,
    refs: a,
    stopPreviewAudio: o,
    stopSelectionLoopPreview: i,
    stopSourceAuditionPreview: s,
    bundle: l,
    auditionView: c,
    audioEngine: d,
    synthMode: p,
    waveformMix: f,
    auditionBlendAmount: b,
    selectionStartSec: g,
    selectionDurationSec: y,
    destructiveAudioProfile: x,
    warpAudioProfile: A,
    setPlayheadPosition: M,
    setIsPlaying: v
  } = e;
  if (!r) return !1;
  const w = a.sourceAuditionCtxRef.current ?? new AudioContext({ sampleRate: r.sampleRate });
  ((a.sourceAuditionCtxRef.current = w), o(), i(), s(!1));
  const __f35633Src = a.sourceAuditionSourceRef,
    __f35633Ticket = __f35633Src.__xenPreviewEpoch || 0,
    __f35633Alive = () => (__f35633Src.__xenPreviewEpoch || 0) === __f35633Ticket;
  if (w.state === "suspended") await w.resume();
  if (!__f35633Alive()) return !1;
  const k =
      t === "sourceWindow" && l && c !== "none" && b > 0 && l
        ? {
            audioEngine: d,
            spectralData: iS(l, c, "none", 0),
            synthMode: p,
            waveformMix: f,
            amount: b
          }
        : null,
    I = t === "sourceFull" ? VB(w, r, 0, r.originalDuration) : await $ze(w, r, g, y, k, x, A);
  if (!__f35633Alive()) return !1;
  const E = w.createBufferSource(),
    F = w.createGain();
  ((E.buffer = I),
    E.connect(F),
    F.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(w) || w.destination),
    F.gain.setValueAtTime(1e-4, w.currentTime),
    F.gain.exponentialRampToValueAtTime(0.92, w.currentTime + 0.02));
  const L = Math.max(0.05, I.duration),
    B = Math.max(0, Math.min(L - 0.001, n * L));
  (E.start(0, B),
    (a.sourceAuditionSourceRef.current = E),
    (a.sourceAuditionGainRef.current = F),
    (a.sourceAuditionModeRef.current = t),
    (a.sourceAuditionStartTimeRef.current = w.currentTime - B),
    (a.sourceAuditionDurationRef.current = L));
  const __vc = globalThis.__XenVisualClock,
    __vSt = __vc?.create?.(w, a.sourceAuditionStartTimeRef.current);
  const O = (rafMs) => {
    if (!__f35633Alive() || !a.sourceAuditionSourceRef.current || !a.sourceAuditionCtxRef.current)
      return;
    const T =
      __vc && __vSt
        ? __vc.stepAudible(
            __vSt,
            a.sourceAuditionCtxRef.current,
            a.sourceAuditionStartTimeRef.current,
            rafMs
          )
        : Math.max(
            0,
            a.sourceAuditionCtxRef.current.currentTime - a.sourceAuditionStartTimeRef.current
          );
    (M(Math.max(0, Math.min(1, T / Math.max(0.05, a.sourceAuditionDurationRef.current)))),
      (a.sourceAuditionAnimationRef.current = requestAnimationFrame(O)));
  };
  return (
    (a.sourceAuditionAnimationRef.current = requestAnimationFrame(O)),
    (E.onended = () => {
      a.sourceAuditionSourceRef.current === E && (s(), v(!1));
    }),
    !0
  );
}
function i9e(e) {
  const t = () => t9e({ audioPreviewRef: e.previewAudioRef }),
    n = (s = !0) =>
      n9e({
        refs: {
          sourceAuditionCtxRef: e.sourceAuditionCtxRef,
          sourceAuditionSourceRef: e.sourceAuditionSourceRef,
          sourceAuditionGainRef: e.sourceAuditionGainRef,
          sourceAuditionStartTimeRef: e.sourceAuditionStartTimeRef,
          sourceAuditionDurationRef: e.sourceAuditionDurationRef,
          sourceAuditionAnimationRef: e.sourceAuditionAnimationRef,
          sourceAuditionModeRef: e.sourceAuditionModeRef
        },
        setPlayheadPosition: e.setPlayheadPosition,
        resetPlayhead: s
      }),
    r = () =>
      JE({
        refs: {
          selectionLoopPreviewCtxRef: e.selectionLoopPreviewCtxRef,
          selectionLoopPreviewSourceRef: e.selectionLoopPreviewSourceRef,
          selectionLoopPreviewGainRef: e.selectionLoopPreviewGainRef,
          selectionLoopPreviewStartTimeRef: e.selectionLoopPreviewStartTimeRef,
          selectionLoopPreviewDurationRef: e.selectionLoopPreviewDurationRef,
          selectionLoopPreviewAnimationRef: e.selectionLoopPreviewAnimationRef
        },
        setSelectionLoopPreviewPlaying: e.setSelectionLoopPreviewPlaying,
        setSelectionLoopPreviewPlayheadSec: e.setSelectionLoopPreviewPlayheadSec
      }),
    a = async () => {
      await r9e({
        rawSourceAsset: e.rawSourceAsset,
        effectiveLoopPreviewSelection: e.effectiveLoopPreviewSelection,
        stopAllForge2Preview: e.stopAllForge2Preview,
        refs: {
          selectionLoopPreviewCtxRef: e.selectionLoopPreviewCtxRef,
          selectionLoopPreviewSourceRef: e.selectionLoopPreviewSourceRef,
          selectionLoopPreviewGainRef: e.selectionLoopPreviewGainRef,
          selectionLoopPreviewStartTimeRef: e.selectionLoopPreviewStartTimeRef,
          selectionLoopPreviewDurationRef: e.selectionLoopPreviewDurationRef,
          selectionLoopPreviewAnimationRef: e.selectionLoopPreviewAnimationRef
        },
        bundle: e.bundle,
        auditionView: e.auditionView,
        audioEngine: e.audioEngine,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        auditionBlendAmount: e.auditionBlendAmount,
        destructiveAudioProfile: e.destructiveAudioProfile,
        warpAudioProfile: e.warpAudioProfile,
        selectionSeamScore: e.selectionSeamScore,
        setSelectionLoopPreviewPlayheadSec: e.setSelectionLoopPreviewPlayheadSec,
        setSelectionLoopPreviewPlaying: e.setSelectionLoopPreviewPlaying,
        setStatus: e.setStatus,
        sourceViewOptions: e.sourceViewOptions
      });
    };
  return {
    stopPreviewAudio: t,
    stopSourceAuditionPreview: n,
    stopSelectionLoopPreview: r,
    startSelectionLoopPreview: a,
    toggleSelectionLoopPreview: async () => {
      await a9e({
        selectionLoopPreviewPlaying: e.selectionLoopPreviewPlaying,
        stopSelectionLoopPreview: r,
        startSelectionLoopPreview: a,
        setStatus: e.setStatus
      });
    },
    startSourceAuditionPreview: async (s, l = 0) =>
      o9e({
        previewMode: s,
        fromPosition: l,
        rawSourceAsset: e.rawSourceAsset,
        refs: {
          sourceAuditionCtxRef: e.sourceAuditionCtxRef,
          sourceAuditionSourceRef: e.sourceAuditionSourceRef,
          sourceAuditionGainRef: e.sourceAuditionGainRef,
          sourceAuditionStartTimeRef: e.sourceAuditionStartTimeRef,
          sourceAuditionDurationRef: e.sourceAuditionDurationRef,
          sourceAuditionAnimationRef: e.sourceAuditionAnimationRef,
          sourceAuditionModeRef: e.sourceAuditionModeRef
        },
        stopPreviewAudio: t,
        stopSelectionLoopPreview: r,
        stopSourceAuditionPreview: n,
        bundle: e.bundle,
        auditionView: e.auditionView,
        audioEngine: e.audioEngine,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        auditionBlendAmount: e.auditionBlendAmount,
        selectionStartSec: e.selectionStartSec,
        selectionDurationSec: e.selectionDurationSec,
        destructiveAudioProfile: e.destructiveAudioProfile,
        warpAudioProfile: e.warpAudioProfile,
        setPlayheadPosition: e.setPlayheadPosition,
        setIsPlaying: e.setIsPlaying
      })
  };
}
function s9e(e) {
  const t = (s) => e.setStampData(s ? yR(s) : null),
    n = () => {
      (e.setStampScaleX(1),
        e.setStampScaleY(1),
        e.setStampRotation(0),
        e.setStampFlipX(!1),
        e.setStampFlipY(!1),
        e.setStatus("Stamp transformation reset."));
    };
  return {
    resetStampTransforms: n,
    clearStampAndRestoreWorkflow: (s = "Stamp cleared.") => {
      ((e.isStampSelectingRef.current = !1),
        e.setStampSelStart(null),
        (e.stampSelEndRef.current = null),
        t(null),
        e.setStampPhase("idle"),
        e.setEraseMode(e.stampLoadedModeRef.current === "erase"),
        (e.stampArrowHoldRef.current = {}),
        e.setStatus(s));
    },
    loadStampForPlacement: (s, l) => {
      (t(s),
        e.setStampPhase("stamping"),
        n(),
        (e.stampLoadedModeRef.current = l?.loadedFromMode ?? (e.eraseMode ? "erase" : "positive")),
        l?.autoReturnToPositive && e.setEraseMode(!1),
        l?.status && e.setStatus(l.status));
    },
    getStampArrowDelta: (s, l) => {
      const c = typeof performance < "u" ? performance.now() : Date.now();
      if (!s.repeat || !(l in e.stampArrowHoldRef.current))
        return ((e.stampArrowHoldRef.current[l] = c), 0.004);
      const d = c - e.stampArrowHoldRef.current[l];
      return d >= 6e3 ? 0.06 : d >= 4e3 ? 0.03 : d >= 2e3 ? 0.015 : 0.004;
    },
    getEffectiveStampIntensity: () =>
      e.eraseMode || e.stampLoadedModeRef.current === "erase" ? 1 : 0.25
  };
}
function __mlTrackFaderValue(playing, trackId) {
  const raw = playing?.liveTrackVolumes?.get(trackId);
  const level = Number.isFinite(raw) ? raw : 0.8;
  return Math.max(0, Math.min(1, level)) / 0.8;
}
function __mlApplyLiveSolo(id, enabledIds = null) {
  const playing = b9e();
  if (!playing?.stemGains) return false;
  const enabled = enabledIds ? new Set(enabledIds) : playing.liveEnabledIds;
  if (enabledIds) playing.liveEnabledIds = enabled;
  const now = playing.ctx.currentTime;
  for (const [trackId, gain] of playing.stemGains) {
    const isActive =
      id !== null
        ? trackId === id
        : trackId === "__drums__"
          ? playing.drumMonitorExplicit || __mlDrumsAudible
          : enabled.has(trackId);
    const target = isActive
      ? trackId === "__drums__"
        ? 1
        : __mlTrackFaderValue(playing, trackId)
      : 0;
    if (typeof gain.gain.cancelAndHoldAtTime === "function") gain.gain.cancelAndHoldAtTime(now);
    else {
      const current = Math.max(0, Math.min(1.25, gain.gain.value));
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(current, now);
    }
    gain.gain.linearRampToValueAtTime(target, now + 0.014);
  }
  return true;
}
function __mlSetLiveTrackVolume(trackId, value) {
  const playing = b9e();
  if (!playing?.stemGains?.has(trackId)) return false;
  if (!(typeof value === "number" && Number.isFinite(value))) return false;
  playing.liveTrackVolumes.set(trackId, Math.max(0, Math.min(1, value)));
  // Include the current solo state; avoid recalculating any stem buffer.
  return __mlApplyLiveSolo(__mlSoloTrackId);
}
function __mlToggleDrums(enabled) {
  __mlDrumsAudible = !!enabled;
  const playing = b9e();
  if (!playing?.stemGains) return false;
  __mlFadeGain(
    playing.stemGains.get("__drums__"),
    (playing.drumMonitorExplicit || __mlDrumsAudible) && __mlSoloTrackId === null ? 1 : 0,
    playing.ctx.currentTime
  );
  return true;
}
function __mlSubscribe(e) {
  __mlPhaseListeners.add(e);
  e(__mlPhase);
  return () => __mlPhaseListeners.delete(e);
}
function L$(e, t, n, r) {
  const a = e.createBufferSource();
  return (
    (a.buffer =
      globalThis.__xenLoopSeam?.(t.renderedBuffer, 0, Math.max(0.05, t.totalDurationSec)) ??
      t.renderedBuffer),
    (a.loop = !0),
    (a.loopStart = 0),
    (a.loopEnd = Math.max(0.05, t.totalDurationSec)),
    a.connect(t.master),
    a.start(r, n),
    Mx(a),
    a
  );
}
function S9e() {
  return iv !== null;
}
function v9e(e) {
  const t = iv;
  if (!t) return !1;
  if (t.nodalTransport) return t.nodalTransport.seek(e);
  const n = Math.max(1, t.totalSteps),
    r = ((e % n) + n) % n,
    a = t.totalDurationSec > 0 ? (r / n) * t.totalDurationSec : 0,
    o = t.ctx.currentTime,
    s = o + 0.012;
  (t.stemSources ?? [t.source]).filter(Boolean).forEach((source) => {
    try {
      source.stop(o);
    } catch {}
    try {
      source.disconnect();
    } catch {}
    h9e(source);
  });
  t.master.gain.cancelScheduledValues(o);
  t.master.gain.setValueAtTime(Math.max(1e-4, t.master.gain.value || 0.82), o);
  t.master.gain.linearRampToValueAtTime(1e-4, o + 0.005);
  t.master.gain.linearRampToValueAtTime(0.82, s + 0.012);
  if (t.stemBuffers) __mlLaunchStemSources(t, a, s);
  else t.source = L$(t.ctx, t, a, s);
  return (
    (t.startTime = s),
    (t.loopOffsetSec = a),
    t.playheadCallback?.(r),
    t.globalPlayheadCallback?.(Math.max(0, Math.min(1, a / Math.max(0.001, t.totalDurationSec)))),
    !0
  );
}
function E9e(e) {
  const { materialName: t, rendered: n } = e;
  return {
    nextMaterialName: t || n.safeName,
    nextRole: "loop",
    nextBars: n.bars,
    nextSourceView: "synesthetic",
    nextSecondaryView: "harmonic",
    nextViewBlend: 0.26
  };
}
async function B9e(e) {
  ULe("legacy");
  const t = await VR(e),
    n = I9e({
      material: {
        name: e.materialExport.name,
        role: e.materialExport.role,
        bpm: e.materialExport.bpm
      },
      loopComposer: e.loopComposer,
      rendered: t,
      handoff: e.activeHandoffProfile,
      referenceBpm: e.referenceBpm
    }),
    r = $M(e.materialExport.adapterId, Ly(n, t.blob, e.canonicalProducer));
  let a;
  try {
    // An editable Melodic project is NOT the exported snapshot. The actual WAV blob must be durable
    // before its Root Follow membership (a localStorage reference) can be published.
    a = await __registerDurableMaterial(r);
  } catch (error) {
    e.setStatus(
      "Melodic Loop snapshot NOT saved [" +
        (error?.stage ?? "export") +
        "/" +
        (error?.name ?? "Error") +
        "]: " +
        String(error?.message ?? error) +
        " · Root Follow assignment cancelled."
    );
    throw error;
  }
  (e.materialExport.rootFollowPreferred &&
    ri("rootFollowBankMembership", {
      entryId: a.id,
      enabled: !0,
      config: __mlNodalRflConfig(e.loopComposer)
    }),
    e.setStatus(
      e.materialExport.rootFollowPreferred
        ? `Melodic Loop sent to Xensonar via ${e.selectedAdapterName} · ${__mlRflRouteLabel(e.loopComposer)}.`
        : `Melodic Loop sent to Xensonar via ${e.selectedAdapterName}.`
    ));
  /* ROOM4-03: the same durable material, laid on a new Multitrack track at the render tempo. */ if (
    e.materialExport.toMultitrack
  ) {
    const bpm = Number(e.materialExport.bpm) || null;
    await globalThis.__XenMultitrackInbox.add({
      materialId: a.id,
      name: a.name || e.materialExport.name,
      origin: "melodic-loop",
      sourceBpm: bpm,
      tempoSource: bpm ? "known" : "none",
      tempoConfidence: 1,
      offsetSec: 0
    });
    e.setStatus(
      "Melodic Loop sent to Multitrack · new track" +
        (bpm ? " · " + bpm + " BPM" : "") +
        " · open Room IV."
    );
  }
}
async function D9e(e) {
  const transfer = __f334CreateTransfer(e.loopComposer, e.materialExport);
  QLe(transfer);
  e.onRequestModeChange?.("experimental");
  e.setStatus(
    "Carrier figure ready for Spectral Forge · " +
      transfer.bars +
      " bars · " +
      transfer.beatsPerBar +
      "/4 · " +
      transfer.bpm +
      " BPM"
  );
}
async function N9e(e) {
  const t = await VR(e);
  e.stopAllForge2Preview("Transferring Melodic Loop to the Wave/Material canvas …");
  const n = new File([t.blob], t.fileName, { type: t.blob.type || "audio/wav" }),
    r = await Cg(n, (i) => e.setStatus(`Decoding source ${(i * 100).toFixed(0)}%`)),
    a = Math.min(Math.max(1, r.importDurationSec), r.originalDuration);
  (e.setPendingImageImport(null),
    e.setRawSourceAsset(r),
    e.setSelectionStartSec(0),
    e.setSelectionDurationSec(a));
  const o = E9e({ materialName: e.materialExport.name, rendered: t });
  (e.setMaterialExport((i) => ({
    ...i,
    name: o.nextMaterialName,
    role: o.nextRole,
    bars: __xenAudioMaterialBars(o.nextBars)
  })),
    e.setLastAutoCorrect(null),
    e.setSourceView(o.nextSourceView),
    e.setSecondaryView(o.nextSecondaryView),
    e.setViewBlend(o.nextViewBlend),
    await e.applySelection(r, 0, a),
    e.setActiveWorkspace("wave-material"),
    e.setStatus("Melodic Loop is now ready in SyntheticForge."));
}
function Jd(e) {
  const { actions: t, statusMessage: n = "Preview stopped." } = e;
  (xt.stop(),
    t.stopPreviewAudio(),
    hS(),
    t.stopSelectionLoopPreview(),
    t.stopSourceAuditionPreview?.(!1),
    t.setIsPlaying(!1),
    t.setPlayheadPosition(0),
    t.setClipPreviewStep(null),
    t.setStatus(n));
}
async function O9e(e) {
  const {
    withDrums: t,
    trackMode: n = "visible",
    spectralData: r,
    synthMode: a,
    waveformMix: o,
    loopDurationSec: i,
    materialExport: s,
    loopComposer: l,
    grooveMachine: c,
    drumComputer: d,
    actions: p
  } = e;
  try {
    Jd({ actions: p, statusMessage: "Starting Material Track with Groove ..." });
    const f = (
      n === "visible" ? l.activeTrackIds : l.tracks.filter((y) => y.enabled).map((y) => y.id)
    ).filter((y) => Bo(l, y)?.enabled);
    p.setIsPlaying(!0);
    const b = () => {
        (p.setIsPlaying(!1),
          p.setPlayheadPosition(0),
          hS(),
          p.setClipPreviewStep(null),
          p.setStatus(
            t ? "Material Track + Groove stopped." : "Material Track + Clip Tracks stopped."
          ));
      },
      g = 10 / Math.max(0.05, i);
    (await xt.play(r, a, o, 0, p.setPlayheadPosition, b, void 0, {
      beatGuideAudible: s.beatGuideAudible,
      beatGuideVolume: s.beatGuideVolume,
      bars: s.bars,
      guideSegments: s.guideSegments,
      guideMarkers: s.guideMarkers,
      loopPreview: s.loopPreview,
      loopDurationSec: i,
      playbackRate: g
    }),
      await hh({
        composer: l,
        bpm: s.bpm,
        bars: l.bars,
        trackIds: f,
        drumPattern: t && !d.useCustom ? c.drumPattern : void 0,
        drumKit: t ? c.drumKit : void 0,
        drumLevel: t ? 0.9 : void 0,
        customDrumPattern: t && d.useCustom ? d : null,
        drumLaneKitOverrides: t ? c.drumLaneKitOverrides : void 0,
        drumLaneSettings: t ? c.drumLaneSettings : void 0,
        onPlayhead: (y) => p.setClipPreviewStep(y),
        onEnded: () => {
          p.setClipPreviewStep(null);
        }
      }),
      p.setStatus(
        t
          ? "Previewed Material Track with drums + Clip Tracks."
          : "Previewed Material Track with Clip Tracks."
      ));
  } catch (f) {
    (console.error("[xensonar][forge2][material-groove-preview]", f),
      Jd({
        actions: p,
        statusMessage: `Material/Groove preview failed: ${f instanceof Error ? f.message : String(f)}`
      }));
  }
}
async function _9e(e) {
  const {
    withTracks: t = "none",
    loopComposer: n,
    materialExport: r,
    grooveMachine: a,
    drumComputer: o,
    actions: i
  } = e;
  let token = null;
  try {
    Jd({ actions: i, statusMessage: "Starting drum preview ..." });
    const s =
      t === "visible"
        ? n.activeTrackIds.filter((l) => Bo(n, l)?.enabled)
        : t === "enabled"
          ? n.tracks.filter((l) => l.enabled).map((l) => l.id)
          : [];
    const started = await hh({
      composer: t === "none" ? { ...n, notes: [], tracks: [], activeTrackIds: [] } : n,
      drumPreviewOnly: t === "none",
      onToken: (value) => {
        token = value;
      },
      bpm: r.bpm,
      bars: n.bars,
      trackIds: s,
      drumPattern: o.useCustom ? void 0 : a.drumPattern,
      drumKit: a.drumKit,
      drumLevel: 0.92,
      drumMonitorEnabled: !0,
      customDrumPattern: o.useCustom ? o : null,
      drumLaneKitOverrides: a.drumLaneKitOverrides,
      drumLaneSettings: a.drumLaneSettings,
      loop: !0,
      onPlayhead: (l) => i.setClipPreviewStep(l),
      onEnded: () => {
        (i.setClipPreviewStep(null),
          i.setStatus(t === "none" ? "Drum preview stopped." : "Groove preview stopped."));
      }
    });
    if (!started || token === null || !uP(token)) return false;
    i.setStatus(
      t === "none"
        ? "Drum Pattern is running in the preview loop."
        : "Drums with Clip Tracks are running in the preview loop."
    );
  } catch (s) {
    if (token !== null && !uP(token)) return false;
    (console.error("[xensonar][forge2][drum-preview]", s),
      i.setClipPreviewStep(null),
      i.setStatus(`Drum preview failed: ${s instanceof Error ? s.message : String(s)}`));
  }
}
async function z9e(e) {
  const { loopComposer: t, materialExport: n, actions: r } = e;
  let a = null;
  try {
    Jd({ actions: r, statusMessage: "Starting loop preview of active instruments ..." });
    const o = t.tracks.filter((i) => i.enabled).map((i) => i.id),
      i = await hh({
        composer: t,
        bpm: n.bpm,
        bars: t.bars,
        trackIds: o,
        ...__mlCanonicalDrumSpec(__mlSharedDrumMachine.snapshot, e.grooveMachine, e.drumComputer),
        loop: !0,
        startStep: e.startStep,
        onPlayhead: (l) => r.setClipPreviewStep(l),
        onToken: (l) => {
          a = l;
        },
        onPhase: __mlSetPhase
      });
    i &&
      a !== null &&
      uP(a) &&
      (void __mlRefreshLiveDrumStem({
        composer: t,
        bpm: n.bpm,
        bars: t.bars,
        trackIds: o,
        loop: true,
        ...__mlCanonicalDrumSpec(__mlSharedDrumMachine.snapshot, e.grooveMachine, e.drumComputer)
      }).catch((err) => console.error("[ml drum ready reconciliation]", err)),
      r.setStatus(
        Number.isFinite(e.startStep)
          ? `Playing from step ${e.startStep.toFixed(2)}.`
          : "Active instruments are running in the preview loop."
      ));
  } catch (o) {
    if (a === null || uP(a)) {
      (__mlSetPhase("idle"),
        r.setClipPreviewStep(null),
        r.setStatus(
          `Preview of active instruments failed: ${o instanceof Error ? o.message : String(o)}`
        ));
    }
    console.error("[xensonar][forge2][enabled-track-preview]", o);
  }
}
async function j9e(e) {
  const { trackId: t, presetId: n, loopComposer: r, materialExport: a, actions: o } = e;
  try {
    Jd({ actions: o, statusMessage: "Previewing instrument selection ..." });
    const i = $n(r),
      s = i.tracks.find((d) => d.id === t);
    if (!s) throw new Error("Track not found");
    ((s.instrumentPreset = n),
      (s.enabled = !0),
      __mlSelectScatteredTrackVoice(i, t),
      (i.selectedTrackId = t),
      (i.activeTrackIds = Array.from(new Set([...i.activeTrackIds, t]))));
    const l = i.notes.find((d) => d.trackId === t),
      c = pr(
        i,
        l
          ? { ...l, id: `audition-${t}` }
          : {
              id: `audition-${t}`,
              trackId: t,
              channelIndex: Math.max(
                0,
                Math.min(i.pitchSteps.length - 1, Math.floor(i.pitchSteps.length * 0.45))
              ),
              lineId:
                i.pitchLines[
                  Math.max(
                    0,
                    Math.min(i.pitchLines.length - 1, Math.floor(i.pitchLines.length * 0.45))
                  )
                ]?.id,
              octaveOffset: 0,
              startUnit: 0,
              durationUnits: Math.max(1.5, i.stepsPerBar / 2),
              fadeInUnits: 0,
              fadeOutUnits: Math.max(0.5, i.stepsPerBar / 6),
              velocity: 0.92
            }
      );
    ((i.notes = [c]),
      (i.selectedNoteId = c.id),
      await hh({
        composer: i,
        bpm: a.bpm,
        bars: i.bars,
        trackIds: [t],
        noteId: c.id,
        onPlayhead: (d) => o.setClipPreviewStep(d),
        onEnded: () => {
          (o.setClipPreviewStep(null), o.setStatus("Instrument selection previewed."));
        }
      }),
      o.setStatus("Instrument selection is playing."));
  } catch (i) {
    (console.error("[xensonar][forge2][instrument-audition]", i),
      o.setClipPreviewStep(null),
      o.setStatus(`Instrument preview failed: ${i instanceof Error ? i.message : String(i)}`));
  }
}
async function G9e(e) {
  const { trackId: t, loopComposer: n, materialExport: r, actions: a } = e;
  try {
    (Jd({ actions: a, statusMessage: "Starting track preview ..." }),
      await hh({
        composer: n,
        bpm: r.bpm,
        bars: n.bars,
        trackIds: [t],
        onPlayhead: (o) => a.setClipPreviewStep(o),
        onEnded: () => {
          (a.setClipPreviewStep(null), a.setStatus("Track preview ended."));
        }
      }),
      a.setStatus("Track previewed."));
  } catch (o) {
    (console.error("[xensonar][forge2][track-preview]", o),
      a.setClipPreviewStep(null),
      a.setStatus(`Track preview failed: ${o instanceof Error ? o.message : String(o)}`));
  }
}
function H9e(e, t = "Preview stopped.") {
  Jd({ actions: e, statusMessage: t });
}
async function V9e(e) {
  return O9e(e);
}
async function W9e(e) {
  return _9e(e);
}
async function q9e(e) {
  return G9e(e);
}
async function Q9e(e) {
  return j9e(e);
}
async function U9e(e) {
  return z9e(e);
}
async function K9e(e) {
  (e.setBusy(!0), e.setStatus("Rendering Melodic Loop for Xensonar ..."));
  try {
    await B9e({
      loopComposer: e.loopComposer,
      materialExport: e.materialExport,
      activeHandoffProfile: e.activeHandoffProfile,
      referenceBpm: e.referenceBpm,
      selectedAdapterName: e.selectedAdapterName,
      canonicalProducer: e.canonicalProducer,
      setStatus: e.setStatus
    });
  } catch (t) {
    (console.error("[xensonar][melodic-loop][export]", t),
      e.setStatus(`Melodic Loop export failed: ${t instanceof Error ? t.message : String(t)}`));
  } finally {
    e.setBusy(!1);
  }
}
async function $9e(e) {
  (e.setBusy(!0), e.setStatus("Preparing Melodic carrier figure for Spectral Forge …"));
  try {
    await D9e({
      loopComposer: e.loopComposer,
      materialExport: e.materialExport,
      onRequestModeChange: e.onRequestModeChange,
      setStatus: e.setStatus
    });
  } catch (t) {
    (console.error("[xensonar][melodic-loop][forge1-export]", t),
      e.setStatus(
        `Melodic Loop handoff to SpectralForge failed: ${t instanceof Error ? t.message : String(t)}`
      ));
  } finally {
    e.setBusy(!1);
  }
}
async function X9e(e) {
  (e.setBusy(!0), e.setStatus("Rendering Melodic Loop inside SyntheticForge ..."));
  try {
    if (e.destination === "spectral") {
      await __mlSendRenderedAudioToSpectral(e);
      return;
    }
    if (e.destination === "audio-import") {
      await __mlSendRawToAudioImport(e);
      return;
    }
    (await N9e({
      loopComposer: e.loopComposer,
      materialExport: e.materialExport,
      stopAllForge2Preview: e.stopAllForge2Preview,
      setPendingImageImport: e.setPendingImageImport,
      setRawSourceAsset: e.setRawSourceAsset,
      setSelectionStartSec: e.setSelectionStartSec,
      setSelectionDurationSec: e.setSelectionDurationSec,
      setMaterialExport: e.setMaterialExport,
      setLastAutoCorrect: e.setLastAutoCorrect,
      setSourceView: e.setSourceView,
      setSecondaryView: e.setSecondaryView,
      setViewBlend: e.setViewBlend,
      applySelection: e.applySelection,
      setActiveWorkspace: e.setActiveWorkspace,
      setStatus: e.setStatus
    }),
      e.setSourcePreviewMode("sourceWindow"));
  } catch (t) {
    (console.error("[xensonar][melodic-loop][forge2-export]", t),
      e.setStatus(
        `Melodic Loop handoff inside SyntheticForge failed: ${t instanceof Error ? t.message : String(t)}`
      ));
  } finally {
    e.setBusy(!1);
  }
}
async function Y9e(e) {
  try {
    e.stopAllForge2Preview("Starting clip preview ...");
    const t =
        e.mode === "selected-note" && e.noteOverride
          ? {
              ...e.loopComposer,
              selectedNoteId: e.noteOverride.id,
              selectedTrackId: e.noteOverride.trackId,
              notes: e.loopComposer.notes.map((o) =>
                o.id === e.noteOverride?.id ? { ...e.noteOverride } : o
              )
            }
          : e.loopComposer,
      r = (
        e.mode === "selected-track"
          ? [t.selectedTrackId]
          : e.mode === "visible-tracks"
            ? t.activeTrackIds
            : t.tracks.filter((o) => o.enabled).map((o) => o.id)
      ).filter((o) => Bo(t, o)?.enabled),
      a = e.mode === "selected-note" ? t.selectedNoteId : null;
    if (e.mode === "selected-note" && !a) {
      e.setStatus("No note selected.");
      return;
    }
    if (e.mode !== "selected-note" && r.length === 0) {
      e.setStatus("No active track for preview.");
      return;
    }
    (e.setClipPreviewStep(null),
      await hh({
        composer: t,
        bpm: e.materialExport.bpm,
        bars: t.bars,
        trackIds: r,
        noteId: a,
        onPlayhead: (o) => e.setClipPreviewStep(o),
        onEnded: () => {
          (e.setClipPreviewStep(null), e.setStatus("Clip preview stopped."));
        }
      }),
      e.setStatus(
        e.mode === "selected-note"
          ? "Selected note previewed."
          : e.mode === "selected-track"
            ? "Active track previewed."
            : e.mode === "visible-tracks"
              ? "Visible tracks previewed."
              : "All active tracks previewed."
      ));
  } catch (t) {
    (console.error("[xensonar][forge2][clip-preview]", t),
      e.setClipPreviewStep(null),
      e.setStatus(`Clip preview failed: ${t instanceof Error ? t.message : String(t)}`));
  }
}
function J9e(e) {
  const t = (f = "Preview stopped.") => H9e(e.forge2PreviewActions, f),
    audioHandoff = (destination = "canonical") =>
      X9e({
        destination,
        onRequestModeChange: e.onRequestModeChange,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        stopAllForge2Preview: t,
        setPendingImageImport: e.setPendingImageImport,
        setRawSourceAsset: e.setRawSourceAsset,
        setSelectionStartSec: e.setSelectionStartSec,
        setSelectionDurationSec: e.setSelectionDurationSec,
        setMaterialExport: e.setMaterialExport,
        setLastAutoCorrect: e.setLastAutoCorrect,
        setSourceView: e.setSourceView,
        setSecondaryView: e.setSecondaryView,
        setViewBlend: e.setViewBlend,
        applySelection: e.applySelection,
        setActiveWorkspace: e.setActiveWorkspace,
        setSourcePreviewMode: e.setSourcePreviewMode,
        setBusy: e.setBusy,
        setStatus: e.setStatus
      });
  return {
    stopAllForge2Preview: t,
    startMaterialGroovePreview: async (f, b = "visible") =>
      V9e({
        withDrums: f,
        trackMode: b,
        spectralData: e.spectralData,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        loopDurationSec: e.loopDurationSec,
        materialExport: e.materialExport,
        loopComposer: e.loopComposer,
        grooveMachine: e.grooveMachine,
        drumComputer: e.drumComputer,
        actions: e.forge2PreviewActions
      }),
    startDrumPreview: async (f = "none") =>
      W9e({
        withTracks: f,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        grooveMachine: e.grooveMachine,
        drumComputer: e.drumComputer,
        actions: e.forge2PreviewActions
      }),
    startSpecificTrackPreview: async (f) =>
      q9e({
        trackId: f,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        actions: e.forge2PreviewActions
      }),
    previewTrackInstrumentSelection: async (f, b) =>
      Q9e({
        trackId: f,
        presetId: b,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        actions: e.forge2PreviewActions
      }),
    startEnabledTracksPreview: async (opts) =>
      U9e({
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        grooveMachine: e.grooveMachine,
        drumComputer: e.drumComputer,
        actions: e.forge2PreviewActions,
        startStep: opts?.startStep
      }),
    getMelodicLoopRenderPayload: async () =>
      VR({ loopComposer: e.loopComposer, materialExport: e.materialExport }),
    handleLoopComposerExport: async (preferRoot) =>
      K9e({
        loopComposer: e.loopComposer,
        materialExport: {
          ...e.materialExport,
          rootFollowPreferred: preferRoot === true,
          toMultitrack: preferRoot === "multitrack"
        },
        activeHandoffProfile: e.activeHandoffProfile,
        referenceBpm: e.referenceBpm,
        selectedAdapterName: e.selectedAdapterName,
        canonicalProducer: e.canonicalProducer,
        setBusy: e.setBusy,
        setStatus: e.setStatus
      }),
    handleLoopComposerExportToForge1: async () =>
      __mlContainsNodalTracks(e.loopComposer)
        ? audioHandoff("spectral")
        : $9e({
            loopComposer: e.loopComposer,
            materialExport: e.materialExport,
            onRequestModeChange: e.onRequestModeChange,
            setBusy: e.setBusy,
            setStatus: e.setStatus
          }),
    handleLoopComposerSendRawToAudioImport: () => audioHandoff("audio-import"),
    handleLoopComposerExportToForge2: audioHandoff,
    startComposerPreviewMode: async (f, b) =>
      Y9e({
        mode: f,
        noteOverride: b?.noteOverride,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        stopAllForge2Preview: t,
        setClipPreviewStep: e.forge2PreviewActions.setClipPreviewStep,
        setStatus: e.setStatus
      })
  };
}
/* ML-SAVE-01: project titles belong to project records, independently of material/composition names. */
function __mlProjectSaveRequest(request, projects, selectedId) {
  if (request?.mode !== "new" && request?.mode !== "update")
    return { ok: false, reason: "Choose how to save this project." };
  const name = typeof request?.name === "string" ? request.name.trim().slice(0, 100) : "";
  if (!name) return { ok: false, reason: "Enter a project name." };
  const current =
    request.mode === "update" ? projects.find((project) => project.id === selectedId) : null;
  if (request.mode === "update" && !current)
    return { ok: false, reason: "Choose a saved project to update, or save as a new project." };
  if (
    projects.some(
      (project) =>
        project.id !== current?.id &&
        project.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()
    )
  )
    return {
      ok: false,
      reason:
        "A project with this name already exists. Choose another name, or load that project to update it."
    };
  return { ok: true, name, current };
}
function Z9e(e) {
  function t(l) {
    if (!l) {
      e.setSelectedMelodicProjectId("");
      return;
    }
    const c = e.melodicProjectChoices.find((b) => b.id === l);
    if (!c) return;
    const d = XM({
      patternVariantsRef: e.loopPatternVariantsRef,
      patternLinksRef: e.loopPatternLinksRef
    });
    e.pushLoopComposerUndo(
      mS({
        composer: e.loopComposer,
        patternVariants: d.variants,
        patternLinks: d.links,
        selectedMelodicProjectId: e.selectedMelodicProjectId
      })
    );
    const p = _7(c.project.composer, c.project.patternVariants, c.project.patternLinks),
      f = pqe({ variants: c.project.patternVariants, links: c.project.patternLinks });
    (e.setLoopComposer(p),
      hu({
        stores: f,
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef,
        setLoopPatternVariants: e.setLoopPatternVariants,
        setLoopPatternLinks: e.setLoopPatternLinks
      }),
      e.setSelectedMelodicProjectId(c.id),
      e.setSelectedLoopNoteIds(p.selectedNoteId ? [p.selectedNoteId] : []),
      e.setStatus(`${c.name} loaded.`));
  }
  function n() {
    const l = XM({
      patternVariantsRef: e.loopPatternVariantsRef,
      patternLinksRef: e.loopPatternLinksRef
    });
    e.pushLoopComposerUndo(
      mS({
        composer: e.loopComposer,
        patternVariants: l.variants,
        patternLinks: l.links,
        selectedMelodicProjectId: e.selectedMelodicProjectId
      })
    );
    const c = iB(e.loopComposer);
    (e.setLoopComposer(c.composer),
      hu({
        stores: { variants: c.patternVariants, links: c.patternLinks },
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef,
        setLoopPatternVariants: e.setLoopPatternVariants,
        setLoopPatternLinks: e.setLoopPatternLinks
      }),
      e.setSelectedMelodicProjectId(""),
      e.setSelectedLoopNoteIds([]),
      e.setStatus(
        "Melodic Forge cleared. Patterns A, B, and C now start from the same state and diverge only when edited."
      ));
  }
  async function r(request) {
    if (__mlSavedProjectsStorageStatus().protected) {
      const reason =
        "Melodic save blocked: unreadable library preserved. Export your workspace to protect it before recovery.";
      e.setStatus(reason);
      return { ok: false, reason };
    }
    const choice = __mlProjectSaveRequest(
      request,
      e.savedMelodicProjects,
      e.selectedMelodicProjectId
    );
    if (!choice.ok) {
      e.setStatus(choice.reason);
      return choice;
    }
    const l = e.syncVisiblePatternStores(),
      c = choice.current,
      d = c?.id ?? `melodic-project-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      p = choice.name,
      f = {
        id: d,
        name: p,
        composer: $n(e.loopComposer),
        patternVariants: Bi(l.variants),
        patternLinks: Di(l.links),
        origin: c?.origin ?? "browserLocal",
        sourcePackageId: c?.sourcePackageId ?? null,
        syncState: c?.origin === "importedPackage" ? "modifiedSinceImport" : "localOnly",
        contentHash: YS({
          composer: e.loopComposer,
          patternVariants: l.variants,
          patternLinks: l.links
        })
      };
    const next = [...e.savedMelodicProjects.filter((y) => y.id !== d), f].sort((y, x) =>
      y.name.localeCompare(x.name)
    );
    const __xmem02c = window.XenSonarXMemMelodicCutoverTest;
    if (__xmem02c?.active()) {
      try {
        await __xmem02c.commit({
          projects: next,
          expectedProjects: e.savedMelodicProjects,
          description: "Melodic UI Save"
        });
      } catch (err) {
        const reason = "IDB save not confirmed: " + String(err?.message || err);
        e.setStatus(reason);
        return { ok: false, reason };
      }
    } else if (!G7(next)) {
      const reason =
        "Project could not be saved to browser storage. Existing projects remain selected.";
      e.setStatus(reason);
      return { ok: false, reason };
    }
    (e.setSavedMelodicProjects(next),
      e.setSelectedMelodicProjectId(d),
      e.setStatus(`${p} saved to Presets & Projects.`));
    return { ok: true, id: d, name: p };
  }
  async function a() {
    const l = e.savedMelodicProjects.find((c) => c.id === e.selectedMelodicProjectId);
    if (!l) return;
    const next = e.savedMelodicProjects.filter((d) => d.id !== l.id);
    const __xmem02c = window.XenSonarXMemMelodicCutoverTest;
    if (__xmem02c && __xmem02c.status().status !== "inactive" && !__xmem02c.active()) {
      e.setStatus("IDB deletion blocked: adapter is not ready; existing project kept.");
      return;
    }
    if (__xmem02c?.active()) {
      try {
        await __xmem02c.commit({
          projects: next,
          expectedProjects: e.savedMelodicProjects,
          description: "Melodic UI Delete"
        });
      } catch (err) {
        e.setStatus("IDB deletion not confirmed: " + String(err?.message || err));
        return;
      }
    }
    e.setSavedMelodicProjects(next);
    e.setSelectedMelodicProjectId("");
    e.setStatus(`${l.name} removed from Presets & Projects.`);
  }
  async function o() {
    const l = e.syncVisiblePatternStores(),
      c =
        e.melodicProjectChoices.find((p) => p.id === e.selectedMelodicProjectId)?.name ??
        "Current working copy",
      { statusMessage: d } = await OQ({
        selectedProjectName: c,
        loopComposer: e.loopComposer,
        patternVariants: l.variants,
        patternLinks: l.links,
        savedMelodicProjects: e.savedMelodicProjects,
        melodicSampleEntries: e.melodicSampleEntries
      });
    e.setStatus(d);
  }
  async function i(l) {
    const c = e.syncVisiblePatternStores(),
      d =
        e.melodicProjectChoices.find((f) => f.id === e.selectedMelodicProjectId)?.name ??
        "Current working copy";
    e.setStatus("Preparing workspace package …");
    const p = await NQ({
      selectedProjectName: d,
      packageLabel: l?.packageLabel,
      loopComposer: e.loopComposer,
      patternVariants: c.variants,
      patternLinks: c.links,
      savedMelodicProjects: e.savedMelodicProjects,
      melodicSampleEntries: e.melodicSampleEntries
    });
    return (e.setStatus(`${p.statusMessage} Save link is ready.`), p);
  }
  async function s(l, c) {
    try {
      await __XenProjectCommitP37.runExclusive(async () => {
        if (__mlSavedProjectsStorageStatus().protected)
          throw new Error(
            "Melodic project library is protected; export and recover the original browser data before import."
          );
        // P3.7: capture the project library BEFORE the asynchronous repository import.
        const __xmem02c = window.XenSonarXMemMelodicCutoverTest;
        const __xenP37RawBefore = window.localStorage.getItem(D7);
        if (__xmem02c?.active()) {
          const persisted = __xmem02c.snapshot();
          if (JSON.stringify(persisted) !== JSON.stringify(e.savedMelodicProjects))
            throw Error("P3.7 stale IDB/React project contents; import refused");
        } else __XenProjectCommitP37.assertBaseline(__xenP37RawBefore, e.savedMelodicProjects);
        const d = await _Q({ file: l, mode: c, savedMelodicProjects: e.savedMelodicProjects });
        // P3.7: commit and read back project data BEFORE announcing success or
        // requesting React to apply it. The later useEffect may persist it again.
        const __p37Commit = __xmem02c?.active()
          ? await (async () => {
              const next = __XenProjectCommitP37.plan({
                mode: d.mode,
                existing: e.savedMelodicProjects,
                incoming: d.importedProjects,
                reserved: !!d.projectReservationP36,
                mergeReserved: __XenMelodicProjectReservationsP36.applyMerge
              });
              await __xmem02c.commit({
                projects: next,
                expectedProjects: e.savedMelodicProjects,
                description: "P3.7 package project import"
              });
              return { projects: next, stored: true, count: next.length };
            })()
          : __XenProjectCommitP37.commit({
              mode: d.mode,
              existing: e.savedMelodicProjects,
              incoming: d.importedProjects,
              expectedRaw: __xenP37RawBefore,
              readRaw: () => window.localStorage.getItem(D7),
              write: (projects) => G7(projects),
              reserved: !!d.projectReservationP36,
              mergeReserved: __XenMelodicProjectReservationsP36.applyMerge
            });
        e.setSavedMelodicProjects(__p37Commit.projects);
        e.setMelodicSampleEntries(d.refreshedSamples);
        if (d.mode === "replace" || d.mode === "differential") {
          e.setLoopComposer(d.workspaceComposer);
          hu({
            stores: { variants: d.workspaceVariants, links: d.workspaceLinks },
            patternVariantsRef: e.loopPatternVariantsRef,
            patternLinksRef: e.loopPatternLinksRef,
            setLoopPatternVariants: e.setLoopPatternVariants,
            setLoopPatternLinks: e.setLoopPatternLinks
          });
          e.setSelectedMelodicProjectId("");
          e.setSelectedLoopNoteIds(
            d.workspaceComposer.selectedNoteId ? [d.workspaceComposer.selectedNoteId] : []
          );
          e.setActiveWorkspace("microtonal-logic");
          e.applyLogicView("melodic");
        }
        e.setStatus(d.statusMessage);
      }, window.navigator?.locks);
    } catch (d) {
      (console.error("[xensonar][workspace-archive][import]", d),
        e.setStatus(
          d instanceof Error
            ? `Workspace Package could not be loaded: ${d.message}`
            : "Workspace Package could not be loaded."
        ));
    }
  }
  return {
    loadMelodicProject: t,
    composeMelodicFromScratch: n,
    saveMelodicProject: r,
    deleteMelodicProject: a,
    exportMelodicWorkspaceArchive: o,
    prepareMelodicWorkspaceArchiveDownload: i,
    importMelodicWorkspaceArchive: s
  };
}
async function cg(e) {
  const t = await gs();
  return (e(t), t);
}
function ZE(e, t, n) {
  e((r) => r.map((a) => (a.id === t ? n(a) : a)));
}
function e7e(e) {
  Aee(e.files)
    .then(async () => {
      (await cg(e.setMelodicSampleEntries),
        e.setStatus(
          `${e.files.length} sample${e.files.length === 1 ? "" : "s"} added to the sample database.`
        ));
    })
    .catch((t) => {
      (hr("samples", "upload-melodic-samples", t, { fileCount: e.files.length }),
        e.setStatus("Sample upload failed."));
    });
}
function t7e(e) {
  (async () => {
    const t =
        e.rawSourceAsset && bR(e.rawSourceAsset) ? "source-direct" : e.materialExport.transferMode,
      n = await cS({
        transferMode: t,
        spectralData: e.spectralData,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        rawSourceAsset: e.rawSourceAsset,
        selectionStartSec: e.selectionStartSec,
        selectionDurationSec: e.selectionDurationSec,
        sourceView: e.sourceView,
        activeWorkspace: e.activeWorkspace,
        destructiveProfile: e.destructivePreviewProfile,
        warpProfile: e.warpAudioProfile
      }),
      r =
        (e.rawSourceAsset?.fileName || e.materialExport.name || "spectralforge-sample")
          .replace(/\.[a-z0-9]+$/i, "")
          .replace(/[^a-z0-9äöüß _-]+/gi, "-")
          .trim() || "spectralforge-sample",
      a = Math.max(0, e.selectionStartSec).toFixed(2).replace(".", "-"),
      o = Math.max(e.selectionStartSec + e.selectionDurationSec, 0)
        .toFixed(2)
        .replace(".", "-"),
      i = `${r} ${a}-${o}.wav`;
    await e.registerMelodicSampleFromBlob(n.blob, i, {
      successStatus: `${i} transferred from SpectralForge into the sample database.`,
      failureStatus: "Transfer from SpectralForge failed."
    });
  })().catch((t) => {
    (hr("spectralforge", "import-spectral-selection-as-melodic-sample", t),
      e.setStatus("Transfer from SpectralForge failed."));
  });
}
function n7e(e) {
  const sample = e.melodicSampleEntries.find((row) => row.id === e.sampleId);
  DP(e.sampleId)
    .then(async (removed) => {
      if (!removed) throw new Error("Sample was not found; no deletion committed");
      const rows = await __xenP23SampleListStrict();
      if (rows.some((row) => row.id === e.sampleId))
        throw new Error("Deleted sample still present in readback");
      e.setMelodicSampleEntries(rows);
      e.setStatus(sample ? `${sample.name} removed from the Sample Database.` : "Sample removed.");
    })
    .catch((error) => {
      hr("samples", "delete-melodic-sample", error, { sampleId: e.sampleId });
      e.setStatus(
        sample
          ? `${sample.name} could not be removed or verified.`
          : "Sample could not be removed or verified."
      );
    });
}
/* No optimistic rename; persistence and strict IDB readback precede success. */
function r7e(e) {
  const title = e.name.trim();
  if (!title) {
    e.setStatus("Sample name unchanged: the new title is empty.");
    return;
  }
  const previous = e.melodicSampleEntries.find((row) => row.id === e.sampleId);
  mg(e.sampleId, { name: title })
    .then(async (saved) => {
      if (!saved || saved.id !== e.sampleId || saved.name !== title)
        throw new Error("Rename owner did not confirm the requested update");
      const rows = await __xenP23SampleListStrict();
      if (!rows.some((row) => row.id === e.sampleId && row.name === title))
        throw new Error("Sample rename failed strict readback");
      e.setMelodicSampleEntries(rows);
      e.setStatus(previous ? `${previous.name} renamed to ${title}.` : `${title} saved.`);
    })
    .catch((error) => {
      hr("samples", "rename-melodic-sample", error, { sampleId: e.sampleId });
      e.setStatus(
        previous
          ? `${previous.name}: rename failed or could not be confirmed.`
          : "Sample rename failed or could not be confirmed."
      );
    });
}
function a7e(e) {
  const t = e.melodicSampleEntries.find((n) => n.id === e.sampleId);
  mg(e.sampleId, { baseHz: e.baseHz })
    .then(async (result) => {
      if (!result) throw new Error("Sample original pitch not committed");
      await cg(e.setMelodicSampleEntries);
      e.setStatus(
        t ? `${t.name}: assumed original pitch updated.` : "Sample assumed original pitch updated."
      );
    })
    .catch((n) => {
      (hr("samples", "update-melodic-sample-base-hz", n, {
        sampleId: e.sampleId,
        baseHz: e.baseHz
      }),
        e.setStatus(
          t
            ? `${t.name}: original pitch could not be saved.`
            : "Sample original pitch could not be saved."
        ));
    });
}
function o7e(e) {
  const t = e.melodicSampleEntries.find((s) => s.id === e.sampleId),
    n = e.target === "pitchEnvelope" ? "Pitch Envelope" : "Volume Envelope",
    r = e.field
      ? Zr({
          ...e.field,
          interpreterKind: e.target === "pitchEnvelope" ? "pitch-elastic" : "dynamic-fade"
        })
      : null;
  ZE(e.setMelodicSampleEntries, e.sampleId, (s) => ({
    ...s,
    [e.target]: r,
    syncState: s.origin === "importedPackage" ? "modifiedSinceImport" : (s.syncState ?? "localOnly")
  }));
  const a = `${e.sampleId}:${e.target}`,
    o = dP.get(a);
  o != null && window.clearTimeout(o);
  const i = window.setTimeout(() => {
    (dP.delete(a),
      mg(e.sampleId, { [e.target]: r })
        .then((s) => {
          if (!s) {
            e.setStatus(t ? `${t.name}: ${n} could not be saved.` : `${n} could not be saved.`);
            return;
          }
          (ZE(e.setMelodicSampleEntries, e.sampleId, (l) => ({
            ...l,
            volumeEnvelope: s.volumeEnvelope ?? l.volumeEnvelope ?? null,
            pitchEnvelope: s.pitchEnvelope ?? l.pitchEnvelope ?? null,
            syncState: s.syncState ?? l.syncState
          })),
            e.setStatus(t ? `${t.name}: ${n} saved.` : `${n} saved.`));
        })
        .catch((s) => {
          (hr("samples", "save-melodic-sample-envelope", s, {
            sampleId: e.sampleId,
            target: e.target
          }),
            e.setStatus(t ? `${t.name}: ${n} could not be saved.` : `${n} could not be saved.`));
        }));
  }, 180);
  dP.set(a, i);
}
async function i7e(e) {
  const t = e.melodicSampleEntries.find((a) => a.id === e.sampleId),
    n = window.AudioContext || window.webkitAudioContext;
  if (!n) {
    e.setStatus("AudioContext unavailable for sample preview.");
    return;
  }
  let r,
    scheduledClose = !1;
  try {
    r = new n();
    const a = await pg(e.sampleId, r);
    if (!a?.buffer) {
      e.setStatus("Sample preview failed.");
      return;
    }
    const o = {
        ...a,
        baseHz:
          typeof e.overrideBaseHz == "number" &&
          Number.isFinite(e.overrideBaseHz) &&
          e.overrideBaseHz > 0
            ? e.overrideBaseHz
            : a.baseHz
      },
      i = r.currentTime + 0.02,
      s = vg({ loaded: o, targetHz: 220, minRate: 0.125, maxRate: 8 }),
      l = Math.max(0.18, Math.min(1.4, s.targetDurationSec)),
      c = r.createBufferSource(),
      d = r.createBiquadFilter(),
      p = r.createGain();
    ((c.buffer = a.buffer),
      c.playbackRate.setValueAtTime(s.playbackRate, i),
      (c.loop = s.shouldLoop),
      (d.type = "lowpass"),
      d.frequency.setValueAtTime(5800, i),
      p.gain.setValueAtTime(1e-4, i),
      p.gain.linearRampToValueAtTime(0.2, i + 0.01),
      p.gain.setValueAtTime(0.2, Math.max(i + 0.04, i + l - 0.06)),
      p.gain.exponentialRampToValueAtTime(1e-4, i + l),
      c.connect(d),
      d.connect(p),
      p.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(r) || r.destination),
      c.start(
        i,
        0,
        s.shouldLoop ? void 0 : Math.min(a.buffer.duration, l * Math.max(s.playbackRate, 1e-4))
      ),
      c.stop(i + l + 0.02),
      e.setStatus(
        t ? `${t.name}: centered original-pitch preview started.` : "Sample preview started."
      ),
      window.setTimeout(
        () => {
          r.close().catch(() => {});
        },
        Math.ceil((l + 0.3) * 1e3)
      ));
    scheduledClose = !0;
  } catch (a) {
    (console.warn("[xensonar][melodic-samples][basehz-preview]", a),
      e.setStatus("Sample preview failed."));
  } finally {
    if (r && !scheduledClose) await r.close().catch(() => {});
  }
}
function s7e(e) {
  const t = e.melodicSampleEntries.find((n) => n.id === e.sampleId);
  mg(e.sampleId, e.options)
    .then(async () => {
      (await cg(e.setMelodicSampleEntries),
        e.setStatus(t ? `${t.name}: tempo/pitch profile updated.` : "Sample profile updated."));
    })
    .catch((n) => {
      (hr("samples", "update-melodic-sample-tempo-profile", n, { sampleId: e.sampleId }),
        e.setStatus(
          t
            ? `${t.name}: tempo/pitch profile could not be saved.`
            : "Sample profile could not be saved."
        ));
    });
}
async function l7e(e) {
  const t = e.melodicSampleEntries.find((a) => a.id === e.sampleId),
    n = window.AudioContext || window.webkitAudioContext;
  if (!n) {
    e.setStatus("AudioContext unavailable for sample preview.");
    return;
  }
  let r,
    scheduledClose = !1;
  try {
    r = new n();
    const a = await pg(e.sampleId, r);
    if (!a?.buffer) {
      e.setStatus("Sample preview failed.");
      return;
    }
    const o = Math.max(30, a.baseHz ?? 220),
      i = Math.max(0.02, e.playbackDurationSec),
      s = [o, o * 2, o * 0.5];
    let l = r.currentTime + 0.02;
    const dest = globalThis.__XenAudioSafety?.getSafeDestination?.(r) || r.destination;
    (s.forEach((c) => {
      const d = r.createBufferSource(),
        p = r.createGain(),
        f = Math.max(0.125, Math.min(8, c / o));
      ((d.buffer = a.buffer),
        d.playbackRate.setValueAtTime(f, l),
        (d.loop = !0),
        p.gain.setValueAtTime(1e-4, l),
        p.gain.linearRampToValueAtTime(0.18, l + 0.01),
        p.gain.setValueAtTime(0.18, Math.max(l + 0.02, l + i - 0.04)),
        p.gain.exponentialRampToValueAtTime(1e-4, l + i),
        d.connect(p),
        p.connect(dest),
        d.start(l),
        d.stop(l + i + 0.01),
        (l += i + 0.06));
    }),
      e.setStatus(
        t ? `${t.name}: tempo preview started in three registers.` : "Tempo preview started."
      ),
      window.setTimeout(
        () => {
          r.close().catch(() => {});
        },
        Math.ceil((l - r.currentTime + 0.2) * 1e3)
      ));
    scheduledClose = !0;
  } catch (a) {
    (console.warn("[xensonar][melodic-samples][tempo-preview]", a),
      e.setStatus("Tempo preview failed."));
  } finally {
    if (r && !scheduledClose) await r.close().catch(() => {});
  }
}
async function c7e(e) {
  const t = e.materialEntries.find((b) => b.id === e.materialId);
  if (!t) {
    e.setStatus("Material Track entry not found.");
    return;
  }
  const {
      anchorIndex: n,
      roundedAnchorHz: r,
      roundedAnchorLabel: a
    } = WB(e.loopComposer, e.anchorHz),
    o = GE(t) || WM(t) || jR(t),
    i = o && Number.isFinite(e.anchorHz) && e.anchorHz > 0 ? e.anchorHz : r,
    s = GK(t, e.loopComposer.beatsPerBar || 4),
    l = Zze(t, s, e.loopComposer.beatsPerBar || 4),
    c = `${t.name} [${Math.round(s)} BPM] [${Math.max(1, t.bars)} bars]`,
    d = await xS(c, t.blob);
  await mg(d.id, { baseHz: i });
  const p = await gs();
  (e.setMelodicSampleEntries(p),
    e.setMaterialExport((b) => ({ ...b, bpm: s })),
    e.setMaterialFragmentGuideSnapshot(null));
  const f = o
    ? `Raw/Carrier material "${t.name}" inserted as separate import track · source reference ${i.toFixed(2)} Hz · starting position ${a} · first drag/click selects the raw anchor grip step; regular dragging remains active afterwards · ${Math.max(1, t.bars)} bars · reference ${Math.round(s)} BPM.`
    : `Material Track "${t.name}" inserted as separate import track · starting position ${a} (${r.toFixed(2)} Hz) · first drag/click selects the raw anchor grip step; regular dragging remains active afterwards · ${Math.max(1, t.bars)} bars · reference ${Math.round(s)} BPM.`;
  e.mutateLoopComposer((b) => {
    eje(b, {
      sampleId: d.id,
      entry: t,
      anchorIndex: n,
      roundedAnchorHz: i,
      sourceBpm: s,
      sourceLoopDurationSec: l,
      materialPitchMode: o ? "source-granular" : "grid-elastic",
      lanePlacement: e.lanePlacement ?? null
    });
  }, f);
}
function u7e(e) {
  if (
    (e.loopComposer.notes.find((o) => o.id === e.loopComposer.selectedNoteId) ?? null)
      ?.pendingPitchAnchor
  ) {
    e.setStatus(
      "This import track is not yet anchored to a grid step. Click or drag vertically first, then slice it."
    );
    return;
  }
  const n = tje(e.loopComposer);
  if (!n) {
    e.setStatus("First select the exact import body you want to slice.");
    return;
  }
  if (!e.materialFragmentGuideSnapshot) {
    (e.setMaterialFragmentGuideSnapshot(e.loopComposer.timeGuideMarkers.map((o) => ({ ...o }))),
      e.mutateLoopComposer(
        (o) => {
          nje(o, n);
        },
        `Segment marker for ${uc(n)} decoupled. Align it freely; the next click fragments it and restores periodic coupling.`,
        { history: !1 }
      ),
      e.setSelectedLoopNoteIds([n.id]));
    return;
  }
  const r = e.materialFragmentGuideSnapshot.map((o) => ({ ...o }));
  let a = { selectedIds: [], spanCount: 0, bodyLabel: uc(n), restoredOnly: !0 };
  if (
    (e.mutateLoopComposer((o) => {
      a = rje(o, n.id, r);
    }),
    e.setMaterialFragmentGuideSnapshot(null),
    e.setSelectedLoopNoteIds(a.selectedIds.length ? a.selectedIds : [n.id]),
    a.restoredOnly)
  ) {
    e.setStatus(
      a.spanCount <= 1
        ? "The current segment markers do not create additional fragments inside this block yet; periodic marker coupling has been restored."
        : "Import body no longer found; periodic marker coupling has been restored."
    );
    return;
  }
  e.setStatus(`${a.bodyLabel} split into ${a.spanCount} fragments along the current bar segments.`);
}
async function d7e(e) {
  try {
    const t = await xS(e.name, e.blob),
      n = await gs();
    if ((e.setMelodicSampleEntries(n), e.assignToSelectedTrack !== !1)) {
      const r = e.loopComposer.selectedTrackId || e.loopComposer.tracks[0]?.id;
      r &&
        e.mutateLoopComposer(
          (a) => {
            const o = a.tracks.find((i) => i.id === r);
            o && (o.instrumentPreset = `sample:${t.id}`);
          },
          void 0,
          { history: !1 }
        );
    }
    return (e.setStatus(e.successStatus ?? `${e.name} stored as a sample in Melodic Loop.`), t);
  } catch (t) {
    throw (
      console.warn("[xensonar][melodic-samples][register-blob]", t),
      e.setStatus(e.failureStatus ?? "Sample transfer to Melodic Loop failed."),
      t
    );
  }
}
function m7e(e) {
  async function t(g, y, x) {
    return d7e({
      blob: g,
      name: y,
      loopComposer: e.loopComposer,
      assignToSelectedTrack: x?.assignToSelectedTrack,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      mutateLoopComposer: e.mutateLoopComposer,
      setStatus: e.setStatus,
      successStatus: x?.successStatus,
      failureStatus: x?.failureStatus
    });
  }
  async function n(g, y, x) {
    await c7e({
      materialEntries: e.materialEntries,
      materialId: g,
      anchorHz: y,
      lanePlacement: x,
      loopComposer: e.loopComposer,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setMaterialExport: e.setMaterialExport,
      setMaterialFragmentGuideSnapshot: e.setMaterialFragmentGuideSnapshot,
      mutateLoopComposer: e.mutateLoopComposer,
      setStatus: e.setStatus
    });
  }
  function r() {
    u7e({
      loopComposer: e.loopComposer,
      materialFragmentGuideSnapshot: e.materialFragmentGuideSnapshot,
      setMaterialFragmentGuideSnapshot: e.setMaterialFragmentGuideSnapshot,
      setSelectedLoopNoteIds: e.setSelectedLoopNoteIds,
      mutateLoopComposer: e.mutateLoopComposer,
      setStatus: e.setStatus
    });
  }
  function a(g) {
    e7e({ files: g, setMelodicSampleEntries: e.setMelodicSampleEntries, setStatus: e.setStatus });
  }
  function o() {
    t7e({
      rawSourceAsset: e.rawSourceAsset,
      materialExport: e.materialExport,
      spectralData: e.spectralData,
      synthMode: e.synthMode,
      waveformMix: e.waveformMix,
      selectionStartSec: e.selectionStartSec,
      selectionDurationSec: e.selectionDurationSec,
      sourceView: e.sourceView,
      activeWorkspace: e.activeWorkspace,
      destructivePreviewProfile: e.destructivePreviewProfile,
      warpAudioProfile: e.warpAudioProfile,
      registerMelodicSampleFromBlob: t,
      setStatus: e.setStatus
    });
  }
  function i(g) {
    n7e({
      sampleId: g,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  function s(g, y) {
    r7e({
      sampleId: g,
      name: y,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  function l(g, y) {
    a7e({
      sampleId: g,
      baseHz: y,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  async function c(g, y) {
    await i7e({
      sampleId: g,
      melodicSampleEntries: e.melodicSampleEntries,
      overrideBaseHz: y,
      setStatus: e.setStatus
    });
  }
  function d(g, y) {
    s7e({
      sampleId: g,
      options: y,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  async function p(g, y) {
    await l7e({
      sampleId: g,
      playbackDurationSec: y,
      melodicSampleEntries: e.melodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  function f(g, y, x) {
    o7e({
      sampleId: g,
      target: y,
      field: x,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  async function b() {
    const g = e.loopComposer.selectedNoteId;
    if (!g) {
      e.setStatus("No note block selected.");
      return;
    }
    const y = e.loopComposer.notes.find((F) => F.id === g);
    if (!y) {
      e.setStatus("The selected note block was not found.");
      return;
    }
    const x = e.loopComposer.tracks.find((F) => F.id === y.trackId);
    if (!x) {
      e.setStatus("The track of the selected note block was not found.");
      return;
    }
    const A =
      typeof y.instrumentPresetOverride == "string" && y.instrumentPresetOverride.trim()
        ? y.instrumentPresetOverride
        : x.instrumentPreset;
    if (!A) {
      e.setStatus("This block has no rendered instrument.");
      return;
    }
    const M = A.startsWith("sample:"),
      v = $n(e.loopComposer),
      w = v.tracks.find((F) => F.id === x.id),
      R = v.notes.find((F) => F.id === y.id);
    if (!w || !R) {
      e.setStatus("Render preparation for the selected block failed.");
      return;
    }
    const k = yr(v, R),
      I = Math.max(1, Math.ceil(k / Math.max(1, v.stepsPerBar)));
    ((v.bars = I),
      (w.instrumentPreset = A),
      (R.instrumentPresetOverride = null),
      M ||
        ((R.localField = null), (R.sampleOffsetSec = null), (R.samplePlaybackDurationSec = null)),
      (R.startUnit = 0),
      (R.startStep = 0),
      (R.startBeat = 0),
      (R.endBeat = k / Math.max(0.25, Li(v))),
      (v.notes = [pr(v, { ...R })]),
      (v.selectedNoteId = R.id),
      (v.selectedTrackId = w.id));
    const E = uL(A, e.melodicSampleEntries);
    e.setStatus(`Rendering ${E} as a custom sample …`);
    try {
      const F = await j$(
          { composer: v, bpm: e.materialExport.bpm, bars: v.bars, trackIds: [w.id], noteId: R.id },
          { tailSec: 0.24 }
        ),
        L = wa(e.loopComposer, y),
        B = e.loopComposer.pitchLines?.[L],
        O = e.loopComposer.pitchSteps[L] ?? e.loopComposer.pitchSteps[0],
        T = Math.max(
          30,
          Math.min(1200, Number.isFinite(e.loopComposer.baseHz) ? e.loopComposer.baseHz : 220)
        ),
        _ = B?.hz ?? T * (O?.ratio ?? 1),
        G = (B?.offsetCents ?? O?.offsetCents ?? 0) / 1200,
        j = e.loopComposer.repetitionModel === "tritave" ? 3 : 2,
        N = M ? null : dL(A, new Map()),
        W = N?.kind === "synth" ? (N.voice.octaveBias ?? 0) : 0,
        V = Math.max(20, Math.min(12e3, _ * Math.pow(j, om(y) + W) * Math.pow(2, G))),
        U = await xS(M ? `${E} Block Copy` : `${E} Block`, F);
      await mg(U.id, { baseHz: V });
      const H = await gs();
      (e.setMelodicSampleEntries(H),
        e.mutateLoopComposer(
          (q) => {
            const K = q.notes.find((Y) => Y.id === g);
            K &&
              ((K.instrumentPresetOverride = `sample:${U.id}`),
              (K.renderSourceKind = "synth-frozen-sample"),
              (K.sampleOffsetSec = 0),
              (K.samplePlaybackDurationSec = null),
              (K.localField = null),
              (K.anchorHz = V));
          },
          M
            ? `${E} baked as a new sample block.`
            : `${E} saved as a separate sample block · pitch anchor ${V.toFixed(1)} Hz.`
        ));
    } catch (F) {
      (console.warn("[xensonar][melodic-loop][freeze-note-to-sample]", F),
        e.setStatus(
          F instanceof Error
            ? `Block sample could not be created: ${F.message}`
            : "Block sample could not be created."
        ));
    }
  }
  return {
    registerMelodicSampleFromBlob: t,
    importMaterialEntryIntoMelodicLoop: n,
    fragmentSelectedMaterialBaseNote: r,
    uploadMelodicSamples: a,
    importSpectralSelectionAsMelodicSample: o,
    deleteMelodicSample: i,
    renameMelodicSample: s,
    updateMelodicSampleBaseHz: l,
    previewMelodicSampleReferencePitch: c,
    setMelodicSampleTempoProfile: d,
    previewMelodicSampleTempoProfile: p,
    updateMelodicSampleEnvelope: f,
    freezeSelectedLoopNoteToSample: b
  };
}
