/**
 * Spectral Forge — Listening-Mode Profiles & Acoustic Body Models
 *
 * Part of js-010-main-bundle. Declares the canonical listening-mode catalog
 * (Dieter, HarmonicXplorE, Antonia, Bert, Cecilia, Emilia, Fractalia, Gahjer,
 * Holgriot, Ingor, Passage Implant) and carrier body model contracts.
 */

const VLe = Object.freeze(
  Object.defineProperty(
    {
      __proto__: null,
      buildMelodicWorkspaceArchiveExport: pB,
      createImportedProjectId: FQ,
      ensureUniqueImportedProjectName: TQ,
      exportMelodicWorkspaceArchiveAction: OQ,
      hashProjectPayload: YS,
      importMelodicWorkspaceArchiveAction: _Q,
      prepareMelodicWorkspaceArchiveDownloadAction: NQ,
      readMelodicWorkspaceExternalPackageContentSummary: DQ,
      toArchiveProject: BQ
    },
    Symbol.toStringTag,
    { value: "Module" }
  )
);
/* xen-lazy:canonical */
let kO = null;
/* xen-lazy:canonical */
const DM = new Map();
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function KLe(e) {
  let t;
  const n = new Set(),
    r = () => t,
    a = (s, l = !1) => {
      const c = typeof s == "function" ? s(t) : s,
        d = l ? c : Object.assign({}, t, c);
      Object.is(d, t) || ((t = d), n.forEach((p) => p()));
    },
    o = (s) => (n.add(s), () => n.delete(s));
  t = e(a, r);
  function i(s) {
    const l = s ?? ((c) => c);
    return P.useSyncExternalStore(
      o,
      () => l(t),
      () => l(t)
    );
  }
  return ((i.getState = r), (i.setState = a), (i.subscribe = o), i);
}
const $Le = "timbre_projection",
  XLe = {
    timbre_projection: "Donor Projection",
    synthetic_pigment: "Synthetic Pigment",
    raw_texture_overlay: "Raw Texture Layer"
  };
function YLe(e) {
  return e === "raw_texture_overlay";
}
const Bp = { carrierFidelity: 0.72, donorLoad: 0.45, materialFocus: 0.5, leakProtection: 0.68 },
  JLe = {
    custom: { ...Bp },
    carrier_strict: {
      carrierFidelity: 0.86,
      donorLoad: 0.34,
      materialFocus: 0.44,
      leakProtection: 0.82
    },
    resonant_voice: {
      carrierFidelity: 0.8,
      donorLoad: 0.52,
      materialFocus: 0.28,
      leakProtection: 0.86
    },
    noisy_cluster: {
      carrierFidelity: 0.58,
      donorLoad: 0.72,
      materialFocus: 0.78,
      leakProtection: 0.48
    },
    experimental_loose: {
      carrierFidelity: 0.42,
      donorLoad: 0.84,
      materialFocus: 0.63,
      leakProtection: 0.18
    }
  };
function br(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
}
function ZLe(e, t, n) {
  return e + (t - e) * n;
}
function jQ(e, t) {
  if (!e.length) return 0;
  const n = Math.max(0, Math.min(e.length - 1, t)),
    r = Math.floor(n),
    a = Math.min(e.length - 1, r + 1),
    o = n - r,
    i = e[r] ?? 0,
    s = e[a] ?? i;
  return i * (1 - o) + s * o;
}
function eBe(e, t) {
  const n = e.length ? e.map((r) => br(r)) : [0, 1];
  return t <= 1
    ? [n[0] ?? 0]
    : n.length === t
      ? n
      : new Array(t).fill(0).map((r, a) => {
          const i = (a / Math.max(1, t - 1)) * Math.max(0, n.length - 1);
          return jQ(n, i);
        });
}
function U1(e) {
  const t = Dx(),
    n = Math.max(96, e.length * 32),
    a = eBe(e, n).map((o) => ZLe(-1, 1, o));
  return (
    (t.deformation.resolution = n),
    (t.deformation.curve = [...a]),
    (t.deformation.interior = [...a]),
    (t.edgeHandles.left = a[0] ?? 0),
    (t.edgeHandles.right = a[a.length - 1] ?? 0),
    t.targetSlots?.["dynamic-fade"] &&
      ((t.targetSlots["dynamic-fade"].deformation.resolution = n),
      (t.targetSlots["dynamic-fade"].deformation.curve = [...a]),
      (t.targetSlots["dynamic-fade"].deformation.interior = [...a]),
      (t.targetSlots["dynamic-fade"].edgeHandles.left = a[0] ?? 0),
      (t.targetSlots["dynamic-fade"].edgeHandles.right = a[a.length - 1] ?? 0)),
    t
  );
}
function K1(e, t) {
  const n = gc(e, 192).resolved,
    r = br(t) * Math.max(0, n.length - 1),
    a = jQ(n, r);
  return br((a + 1) * 0.5);
}
function Lk(e, t, n) {
  return t <= 0 ? 0 : br(1 - Math.abs(n - e) / t);
}
function tBe() {
  return {
    carrierFidelity: U1([0, 0.08, 0.24, 0.58, 0.84, 1]),
    donorLoad: U1([0, 0.04, 0.18, 0.42, 0.72, 1]),
    materialFocus: U1([0, 0.14, 0.36, 0.58, 0.82, 1]),
    leakProtection: U1([0, 0.18, 0.4, 0.68, 0.9, 1])
  };
}
function GQ(e) {
  return {
    carrierFidelity: br(e.carrierFidelity ?? Bp.carrierFidelity),
    donorLoad: br(e.donorLoad ?? Bp.donorLoad),
    materialFocus: br(e.materialFocus ?? Bp.materialFocus),
    leakProtection: br(e.leakProtection ?? Bp.leakProtection)
  };
}
function HQ(e) {
  return { ...JLe[e] };
}
function JS(e) {
  const t = e?.presetId ?? "carrier_strict",
    n = GQ({ ...HQ(t), ...(e?.macro ?? {}) }),
    r = { ...tBe(), ...(e?.curves ?? {}) },
    a = K1(r.carrierFidelity, n.carrierFidelity),
    o = K1(r.donorLoad, n.donorLoad),
    i = K1(r.materialFocus, n.materialFocus),
    s = K1(r.leakProtection, n.leakProtection),
    l = Lk(0.2, 0.28, i),
    c = Lk(0.5, 0.24, i),
    d = Lk(0.78, 0.26, i),
    p = br((i - 0.52) / 0.48),
    f = br((0.6 - i) / 0.6),
    b = {
      verticalFidelity: br(0.18 + 0.82 * a),
      continuityFidelity: br(0.12 + 0.88 * Math.pow(a, 0.85)),
      sparseRespect: br(0.16 + 0.84 * a),
      anchorFocus: br(0.22 + 0.78 * a * (1 - o * 0.18)),
      resonanceLoad: br(o * (0.25 + 0.75 * l)),
      residualLoad: br(o * (0.2 + 0.8 * d)),
      transientLoad: br(o * (0.18 + 0.82 * p)),
      microModulationLoad: br(o * (0.2 + 0.45 * c + 0.2 * l) * (1 - s * 0.35)),
      bandwidthSpread: br(0.16 + o * 0.44 + d * 0.22 + (1 - a) * 0.18),
      inharmonicFreedom: br(0.12 + d * 0.38 + p * 0.18 + (1 - a) * 0.2 + c * 0.12),
      zoneCoupling: br(0.14 + (1 - a) * 0.28 + o * 0.22 + c * 0.18 + d * 0.12),
      polyAnchorBlend: br(0.2 + a * 0.42 + o * 0.12 + c * 0.16 + d * 0.08),
      prosodySuppression: br(0.08 + 0.92 * s),
      sequenceDecoupling: br(0.1 + 0.9 * Math.pow(s, 0.85)),
      cellDisentanglement: br(0.06 + 0.94 * s),
      orderednessPenalty: br(0.08 + s * (0.58 + 0.22 * f + 0.12 * o))
    };
  return { presetId: t, macro: n, detail: b };
}
function vd(e = "") {
  return { status: "missing", fingerprint: null, reason: e, lastError: null };
}
function nBe() {
  return {
    carrierInput: null,
    donorInput: null,
    skeletonMeta: vd("No carrier skeleton available yet."),
    continuityMeta: vd("No continuity analysis available yet."),
    donorAnalysisMeta: vd("No donor analysis available yet."),
    donorAtlasMeta: vd("No donor atlas available yet."),
    bindingMeta: vd("No binding preview available yet."),
    gestaltFieldMeta: vd("No Gestalt field available yet."),
    materialFieldMeta: vd("No material field available yet."),
    materialAllocationMeta: vd("No material allocation available yet."),
    renderEligibility: { canPreviewV2: !1, reason: "V2 preview not ready yet." }
  };
}
/* xen-lazy:lab */

/* xen-lazy:lab */
function PO(e, t) {
  return e.status === "building"
    ? "V2 derivations are currently being updated."
    : e.status === "dirty"
      ? "V2 derivations are updated automatically."
      : e.status === "error"
        ? e.lastError || e.reason || "V2 derivation failed."
        : e.reason || t;
}
function oBe(e) {
  const t = e.freshness,
    n = e.donorUseMode === "raw_texture_overlay",
    r =
      [
        t.skeletonMeta,
        t.continuityMeta,
        t.gestaltFieldMeta,
        t.donorAnalysisMeta,
        t.donorAtlasMeta,
        n ? t.materialFieldMeta : null,
        n ? t.materialAllocationMeta : null,
        t.bindingMeta
      ].find((i) => i?.status === "error") ?? null;
  if (r) return { canPreviewV2: !1, reason: r.lastError || r.reason || "V2 derivation failed." };
  if (e.busy !== "none")
    return { canPreviewV2: !1, reason: "v2 derivations are currently being updated." };
  if (t.continuityMeta.status === "dirty" || t.continuityMeta.status === "building")
    return {
      canPreviewV2: !1,
      reason: PO(t.continuityMeta, "Continuity analysis is being updated.")
    };
  const a = [
    { meta: t.skeletonMeta, fallback: "Carrier analysis is not available yet." },
    { meta: t.gestaltFieldMeta, fallback: "Carrier analysis is not available yet." },
    { meta: t.donorAnalysisMeta, fallback: "Donor atlas is not available yet." },
    { meta: t.donorAtlasMeta, fallback: "Donor atlas is not available yet." },
    { meta: t.bindingMeta, fallback: "Synthetic mapping is not available yet." }
  ];
  n &&
    a.push(
      {
        meta: t.materialFieldMeta,
        fallback: "Raw Texture Layer also requires the donor material field."
      },
      {
        meta: t.materialAllocationMeta,
        fallback: "Raw Texture Layer also requires material allocation."
      }
    );
  const o = a.find(({ meta: i }) => i.status !== "ready");
  return o
    ? { canPreviewV2: !1, reason: PO(o.meta, o.fallback) }
    : {
        canPreviewV2: !0,
        reason: n
          ? "V2 preview ready · Raw Texture Layer is explicitly active."
          : e.donorUseMode === "timbre_projection"
            ? "Donor Projection ready."
            : "V2 preview ready · synthetic pigment without Raw Texture Layer."
      };
}
function VQ() {
  return {
    skeleton: null,
    summary: null,
    continuityGraph: null,
    continuitySummary: null,
    donorAnchors: [],
    donorTensor: null,
    donorSummary: null,
    donorAtlas: null,
    donorAtlasSummary: null,
    gestaltField: null,
    gestaltFieldSummary: null,
    materialField: null,
    materialFieldSummary: null,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    bindingPreview: [],
    bindingSummary: null,
    overlayVisible: !1,
    continuityOverlayVisible: !1,
    bindingOverlayVisible: !1,
    busy: "none",
    transferPresetId: "carrier_strict",
    transferMacroAxes: { ...Bp },
    transferProfile: JS({ presetId: "carrier_strict", macro: Bp }),
    donorUseMode: $Le,
    freshness: nBe()
  };
}
const iBe = {
    skeleton: "skeletonMeta",
    continuity: "continuityMeta",
    donorAnalysis: "donorAnalysisMeta",
    donorAtlas: "donorAtlasMeta",
    binding: "bindingMeta",
    gestaltField: "gestaltFieldMeta",
    materialField: "materialFieldMeta",
    materialAllocation: "materialAllocationMeta"
  },
  sBe = Object.freeze({
    carrierInput: ["skeleton", "continuity"],
    donorInput: ["donorAnalysis"],
    transferProfile: ["materialAllocation"],
    skeleton: ["binding", "gestaltField"],
    continuity: [],
    donorAnalysis: ["donorAtlas"],
    donorAtlas: ["binding", "materialField"],
    binding: [],
    gestaltField: ["materialAllocation"],
    materialField: ["materialAllocation"],
    materialAllocation: []
  });
function lBe(e) {
  const t = [],
    n = new Set(),
    r = [e];
  for (; r.length;) {
    const a = r.shift();
    for (const o of sBe[a]) n.has(o) || (n.add(o), t.push(o), r.push(o));
  }
  return t;
}
function cBe(e, t) {
  switch (t) {
    case "skeleton":
      return !!e.skeleton;
    case "continuity":
      return !!e.continuityGraph;
    case "donorAnalysis":
      return !!e.donorTensor;
    case "donorAtlas":
      return !!e.donorAtlas;
    case "binding":
      return e.bindingPreview.length > 0;
    case "gestaltField":
      return !!e.gestaltField;
    case "materialField":
      return !!e.materialField;
    case "materialAllocation":
      return !!e.materialAllocationPreview;
  }
}
function vR(e, t, n) {
  const r = { ...e.freshness };
  for (const a of lBe(t)) {
    const o = iBe[a],
      i = r[o];
    r[o] = {
      ...i,
      status: cBe(e, a) ? "dirty" : "missing",
      reason: n[a] ?? i.reason,
      lastError: null
    };
  }
  return r;
}
function gr(e) {
  return ((e.freshness.renderEligibility = oBe(e)), e);
}
function uBe(e, t, n = "Workbench has changed.") {
  const r = vR(e, "carrierInput", {
      skeleton: n,
      continuity: e.continuityGraph
        ? "Continuity is no longer synchronized with the Carrier skeleton."
        : "No continuity analysis available yet.",
      binding: "Mapping must be recalculated after the carrier changes.",
      gestaltField: e.gestaltField
        ? "Gestalt field is no longer synchronized with the carrier skeleton."
        : "No Gestalt field available yet.",
      materialAllocation: e.materialAllocationPreview
        ? "Material allocation must be recalculated after the carrier changes."
        : "No material allocation available yet."
    }),
    a = { ...e, freshness: { ...r, carrierInput: t } };
  return gr(a);
}
function dBe(e, t, n = "Donor source has changed.") {
  const r = vR(e, "donorInput", {
      donorAnalysis: n,
      donorAtlas: e.donorAtlas
        ? "Atlas must be regenerated after changing the donor."
        : "No donor atlas available yet.",
      binding: "Mapping must be regenerated after changing the donor.",
      materialField: e.materialField
        ? "Material field is no longer synchronized with the donor atlas."
        : "No material field available yet.",
      materialAllocation: e.materialAllocationPreview
        ? "Material allocation must be regenerated after changing the donor."
        : "No material allocation available yet."
    }),
    a = { ...e, freshness: { ...r, donorInput: t } };
  return gr(a);
}
function mBe(e, t) {
  const n = {
    ...e,
    busy: "carrier",
    freshness: {
      ...e.freshness,
      carrierInput: t,
      skeletonMeta: {
        ...e.freshness.skeletonMeta,
        status: "building",
        reason: "Calculating carrier skeleton …",
        lastError: null
      },
      continuityMeta: {
        ...e.freshness.continuityMeta,
        status: "building",
        reason: "Calculating continuity graph …",
        lastError: null
      }
    }
  };
  return gr(n);
}
function pBe(e, t, n, r, a, o) {
  const i = {
    ...e,
    skeleton: n,
    summary: r,
    continuityGraph: a,
    continuitySummary: o,
    gestaltField: null,
    gestaltFieldSummary: null,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    overlayVisible: e.overlayVisible,
    continuityOverlayVisible: e.continuityOverlayVisible,
    busy: "none",
    freshness: {
      ...e.freshness,
      carrierInput: t,
      skeletonMeta: {
        status: "ready",
        fingerprint: t,
        reason: "Carrier skeleton is up to date.",
        lastError: null
      },
      continuityMeta: a
        ? {
            status: "ready",
            fingerprint: t,
            reason: "Continuity graph is current.",
            lastError: null
          }
        : {
            status: "missing",
            fingerprint: null,
            reason: "No continuity graph available.",
            lastError: null
          },
      bindingMeta: {
        ...e.freshness.bindingMeta,
        status: e.donorAtlas ? "dirty" : "missing",
        reason: e.donorAtlas
          ? "Binding must be recalculated after a new carrier analysis."
          : "Binding not possible yet: Donor Atlas missing.",
        lastError: null
      },
      gestaltFieldMeta: {
        status: "missing",
        fingerprint: null,
        reason: "Shape field must be rebuilt from the new carrier skeleton.",
        lastError: null
      },
      materialAllocationMeta: {
        status: "missing",
        fingerprint: null,
        reason: "Material allocation requires a current shape field.",
        lastError: null
      }
    }
  };
  return gr(i);
}
function hBe(e, t) {
  const n = {
    ...e,
    busy: "none",
    freshness: {
      ...e.freshness,
      skeletonMeta: {
        ...e.freshness.skeletonMeta,
        status: "error",
        reason: "Carrier skeleton could not be calculated.",
        lastError: t
      },
      continuityMeta: {
        ...e.freshness.continuityMeta,
        status: "error",
        reason: "Continuity graph could not be calculated.",
        lastError: t
      }
    }
  };
  return gr(n);
}
function fBe(e, t) {
  const n = {
    ...e,
    busy: "donor",
    freshness: {
      ...e.freshness,
      donorInput: t,
      donorAnalysisMeta: {
        ...e.freshness.donorAnalysisMeta,
        status: "building",
        reason: "Calculating donor analysis …",
        lastError: null
      }
    }
  };
  return gr(n);
}
function gBe(e, t, n, r, a) {
  const o = {
    ...e,
    donorAnchors: n,
    donorTensor: r,
    donorSummary: a,
    donorAtlas: null,
    donorAtlasSummary: null,
    materialField: null,
    materialFieldSummary: null,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    bindingPreview: [],
    bindingSummary: null,
    bindingOverlayVisible: !1,
    busy: "none",
    freshness: {
      ...e.freshness,
      donorInput: t,
      donorAnalysisMeta: {
        status: "ready",
        fingerprint: t,
        reason: "Donor analysis is up to date.",
        lastError: null
      },
      donorAtlasMeta: {
        status: "missing",
        fingerprint: null,
        reason: "Atlas must be rebuilt from the new donor analysis.",
        lastError: null
      },
      materialFieldMeta: {
        status: "missing",
        fingerprint: null,
        reason: "Material field requires a current donor atlas.",
        lastError: null
      },
      materialAllocationMeta: {
        status: "missing",
        fingerprint: null,
        reason: "Material allocation requires a current material field.",
        lastError: null
      },
      bindingMeta: {
        status: "missing",
        fingerprint: null,
        reason: "Binding requires a current donor atlas.",
        lastError: null
      }
    }
  };
  return gr(o);
}
function bBe(e, t) {
  const n = {
    ...e,
    busy: "none",
    freshness: {
      ...e.freshness,
      donorAnalysisMeta: {
        ...e.freshness.donorAnalysisMeta,
        status: "error",
        reason: "Donor analysis could not be calculated.",
        lastError: t
      }
    }
  };
  return gr(n);
}
function yBe(e) {
  const t = {
    ...e,
    busy: "donor",
    freshness: {
      ...e.freshness,
      donorAtlasMeta: {
        ...e.freshness.donorAtlasMeta,
        status: "building",
        reason: "Building donor atlas …",
        lastError: null
      }
    }
  };
  return gr(t);
}
function SBe(e, t, n) {
  const r = e.freshness.donorInput,
    a = {
      ...e,
      donorAtlas: t,
      donorAtlasSummary: n,
      materialField: null,
      materialFieldSummary: null,
      materialAllocationPreview: null,
      materialAllocationSummary: null,
      bindingPreview: [],
      bindingSummary: null,
      bindingOverlayVisible: !1,
      busy: "none",
      freshness: {
        ...e.freshness,
        donorAtlasMeta: {
          status: "ready",
          fingerprint: r,
          reason: "Donor atlas is up to date.",
          lastError: null
        },
        materialFieldMeta: {
          status: "missing",
          fingerprint: null,
          reason: "Material field must be built from the current donor atlas.",
          lastError: null
        },
        materialAllocationMeta: {
          status: "missing",
          fingerprint: null,
          reason: "Material allocation requires a current material field.",
          lastError: null
        },
        bindingMeta: {
          status: e.skeleton ? "dirty" : "missing",
          fingerprint: null,
          reason: e.skeleton
            ? "Binding must be recalculated on the current atlas."
            : "Binding not possible yet: Carrier Skeleton missing.",
          lastError: null
        }
      }
    };
  return gr(a);
}
function vBe(e, t) {
  const n = {
    ...e,
    busy: "none",
    freshness: {
      ...e.freshness,
      donorAtlasMeta: {
        ...e.freshness.donorAtlasMeta,
        status: "error",
        reason: "Donor atlas could not be built.",
        lastError: t
      }
    }
  };
  return gr(n);
}
function ABe(e) {
  const t = {
    ...e,
    freshness: {
      ...e.freshness,
      gestaltFieldMeta: {
        ...e.freshness.gestaltFieldMeta,
        status: "building",
        reason: "Building shape field …",
        lastError: null
      }
    }
  };
  return gr(t);
}
function xBe(e, t, n) {
  const r = e.freshness.skeletonMeta.fingerprint,
    a = {
      ...e,
      gestaltField: t,
      gestaltFieldSummary: n,
      materialAllocationPreview: null,
      materialAllocationSummary: null,
      freshness: {
        ...e.freshness,
        gestaltFieldMeta: {
          status: "ready",
          fingerprint: r,
          reason: "Figure field is up to date.",
          lastError: null
        },
        materialAllocationMeta: {
          status: e.materialField ? "dirty" : "missing",
          fingerprint: null,
          reason: e.materialField
            ? "Material Allocation must be recalculated with the current shape field."
            : "Material Allocation requires a material field.",
          lastError: null
        }
      }
    };
  return gr(a);
}
function MBe(e, t) {
  const n = {
    ...e,
    freshness: {
      ...e.freshness,
      gestaltFieldMeta: {
        ...e.freshness.gestaltFieldMeta,
        status: "error",
        reason: "Shape field could not be built.",
        lastError: t
      }
    }
  };
  return gr(n);
}
function wBe(e) {
  const t = {
    ...e,
    freshness: {
      ...e.freshness,
      materialFieldMeta: {
        ...e.freshness.materialFieldMeta,
        status: "building",
        reason: "Building material field …",
        lastError: null
      }
    }
  };
  return gr(t);
}
function RBe(e, t, n) {
  const r = e.freshness.donorAtlasMeta.fingerprint,
    a = {
      ...e,
      materialField: t,
      materialFieldSummary: n,
      materialAllocationPreview: null,
      materialAllocationSummary: null,
      freshness: {
        ...e.freshness,
        materialFieldMeta: {
          status: "ready",
          fingerprint: r,
          reason: "Material field is up to date.",
          lastError: null
        },
        materialAllocationMeta: {
          status: e.gestaltField ? "dirty" : "missing",
          fingerprint: null,
          reason: e.gestaltField
            ? "Material Allocation must be recalculated with the current material field."
            : "Material Allocation requires a shape field.",
          lastError: null
        }
      }
    };
  return gr(a);
}
function CBe(e, t) {
  const n = {
    ...e,
    freshness: {
      ...e.freshness,
      materialFieldMeta: {
        ...e.freshness.materialFieldMeta,
        status: "error",
        reason: "Material field could not be built.",
        lastError: t
      }
    }
  };
  return gr(n);
}
function kBe(e) {
  const t = {
    ...e,
    freshness: {
      ...e.freshness,
      materialAllocationMeta: {
        ...e.freshness.materialAllocationMeta,
        status: "building",
        reason: "Calculating material allocation …",
        lastError: null
      }
    }
  };
  return gr(t);
}
function PBe(e, t, n) {
  const r = e.freshness.gestaltFieldMeta.fingerprint,
    a = e.freshness.materialFieldMeta.fingerprint,
    o = r && a ? { key: `materialAllocation:${r.key}:${a.key}`, updatedAt: Date.now() } : null,
    i = {
      ...e,
      materialAllocationPreview: t,
      materialAllocationSummary: n,
      freshness: {
        ...e.freshness,
        materialAllocationMeta: {
          status: "ready",
          fingerprint: o,
          reason: "Material allocation is up to date.",
          lastError: null
        }
      }
    };
  return gr(i);
}
function IBe(e, t) {
  const n = {
    ...e,
    freshness: {
      ...e.freshness,
      materialAllocationMeta: {
        ...e.freshness.materialAllocationMeta,
        status: "error",
        reason: "Material allocation could not be calculated.",
        lastError: t
      }
    }
  };
  return gr(n);
}
function EBe(e) {
  const t = {
    ...e,
    busy: "binding",
    freshness: {
      ...e.freshness,
      bindingMeta: {
        ...e.freshness.bindingMeta,
        status: "building",
        reason: "Calculating binding preview …",
        lastError: null
      }
    }
  };
  return gr(t);
}
function FBe(e, t, n) {
  const r = e.freshness.skeletonMeta.fingerprint,
    a = e.freshness.donorAtlasMeta.fingerprint,
    o = r && a ? { key: `binding:${r.key}:${a.key}`, updatedAt: Date.now() } : null,
    i = {
      ...e,
      bindingPreview: t,
      bindingSummary: n,
      bindingOverlayVisible: e.bindingOverlayVisible,
      busy: "none",
      freshness: {
        ...e.freshness,
        bindingMeta: {
          status: "ready",
          fingerprint: o,
          reason: "Binding preview is up to date.",
          lastError: null
        }
      }
    };
  return gr(i);
}
function TBe(e, t) {
  const n = {
    ...e,
    busy: "none",
    freshness: {
      ...e.freshness,
      bindingMeta: {
        ...e.freshness.bindingMeta,
        status: "error",
        reason: "Binding preview could not be calculated.",
        lastError: t
      }
    }
  };
  return gr(n);
}
function LBe(e) {
  return gr({ ...e, freshness: { ...e.freshness } });
}
function BBe(e, t) {
  const n = HQ(t),
    r = {
      ...e,
      transferPresetId: t,
      transferMacroAxes: n,
      transferProfile: JS({ presetId: t, macro: n }),
      freshness: vR(e, "transferProfile", {
        materialAllocation:
          "Material allocation is automatically rebuilt using the new transfer profile."
      })
    };
  return gr(r);
}
function DBe(e, t) {
  const n = GQ({ ...e.transferMacroAxes, ...t }),
    r = {
      ...e,
      transferPresetId: "custom",
      transferMacroAxes: n,
      transferProfile: JS({ presetId: "custom", macro: n }),
      freshness: vR(e, "transferProfile", {
        materialAllocation:
          "Material allocation is automatically rebuilt using the new transfer values."
      })
    };
  return gr(r);
}
function NBe(e, t) {
  const n = { ...e, donorUseMode: t };
  return gr(n);
}
function OBe(e) {
  const t = (n) => {
    e((r) => ({ carrierDonorV2: n(r.carrierDonorV2) }));
  };
  return {
    setCarrierDonorV2Patch: (n) => t((r) => ({ ...r, ...(typeof n == "function" ? n(r) : n) })),
    resetCarrierDonorV2State: () => e({ carrierDonorV2: VQ() }),
    markCarrierV2Dirty: (n, r = "Workbench has changed.") => t((a) => uBe(a, n, r)),
    markDonorV2Dirty: (n, r = "Donor source has changed.") => t((a) => dBe(a, n, r)),
    beginCarrierSkeletonBuild: (n) => t((r) => mBe(r, n)),
    finishCarrierSkeletonBuild: (n, r, a, o, i) => t((s) => pBe(s, n, r, a, o, i)),
    failCarrierSkeletonBuild: (n) => t((r) => hBe(r, n)),
    beginDonorAnalysisBuild: (n) => t((r) => fBe(r, n)),
    finishDonorAnalysisBuild: (n, r, a, o) => t((i) => gBe(i, n, r, a, o)),
    failDonorAnalysisBuild: (n) => t((r) => bBe(r, n)),
    beginDonorAtlasBuild: () => t((n) => yBe(n)),
    finishDonorAtlasBuild: (n, r) => t((a) => SBe(a, n, r)),
    failDonorAtlasBuild: (n) => t((r) => vBe(r, n)),
    beginGestaltFieldBuild: () => t((n) => ABe(n)),
    finishGestaltFieldBuild: (n, r) => t((a) => xBe(a, n, r)),
    failGestaltFieldBuild: (n) => t((r) => MBe(r, n)),
    beginMaterialFieldBuild: () => t((n) => wBe(n)),
    finishMaterialFieldBuild: (n, r) => t((a) => RBe(a, n, r)),
    failMaterialFieldBuild: (n) => t((r) => CBe(r, n)),
    beginMaterialAllocationBuild: () => t((n) => kBe(n)),
    finishMaterialAllocationBuild: (n, r) => t((a) => PBe(a, n, r)),
    failMaterialAllocationBuild: (n) => t((r) => IBe(r, n)),
    beginBindingBuild: () => t((n) => EBe(n)),
    finishBindingBuild: (n, r) => t((a) => FBe(a, n, r)),
    failBindingBuild: (n) => t((r) => TBe(r, n)),
    recomputeCarrierDonorV2Eligibility: () => t((n) => LBe(n)),
    setCarrierDonorTransferPreset: (n) => t((r) => BBe(r, n)),
    setCarrierDonorTransferMacroAxes: (n) => t((r) => DBe(r, n)),
    setCarrierDonorV2DonorUseMode: (n) => t((r) => NBe(r, n))
  };
}
const _Be = { carrierTrace: !0, ordered: !0, body: !0, residual: !0, transient: !0, composite: !0 };
function wE() {
  return { ..._Be };
}
function RE(e = "No timbre extracted for the Embodiment Room yet.") {
  return { stage: "donor_missing", freshness: "clean", message: e, lastUpdatedAt: null };
}
function zBe(e) {
  return {
    setActiveMediatedBody: (t) => e({ activeMediatedBody: t }),
    setSpectralEmbodimentSourceAsset: (t) => e({ spectralEmbodimentSourceAsset: t }),
    setEmbodimentField: (t, n = t ? "ready" : "missing", r) =>
      e((a) => ({
        embodimentField: t,
        embodimentStatus: n,
        embodimentMessage:
          r ?? (t ? "Embodiment space ready." : "No embodiment space has been built yet."),
        embodimentPipelineState:
          n === "error"
            ? {
                ...a.embodimentPipelineState,
                stage: "error",
                freshness: "stale",
                message: r ?? "Embodiment space could not be constructed.",
                lastUpdatedAt: Date.now()
              }
            : a.embodimentPipelineState
      })),
    setEmbodimentStatus: (t, n) =>
      e((r) => ({
        embodimentStatus: t,
        embodimentMessage: n ?? r.embodimentMessage,
        embodimentPipelineState:
          t === "error"
            ? {
                ...r.embodimentPipelineState,
                stage: "error",
                freshness: "stale",
                message: n ?? r.embodimentPipelineState.message,
                lastUpdatedAt: Date.now()
              }
            : r.embodimentPipelineState
      })),
    setEmbodimentLayersVisibility: (t) =>
      e((n) => ({ embodimentLayersVisibility: { ...n.embodimentLayersVisibility, ...t } })),
    setEmbodimentPipelineState: (t) =>
      e((n) => ({
        embodimentPipelineState: {
          ...n.embodimentPipelineState,
          ...(typeof t == "function" ? t(n.embodimentPipelineState) : t)
        }
      })),
    clearEmbodimentField: () =>
      e({
        embodimentField: null,
        embodimentStatus: "missing",
        embodimentMessage: "No embodiment space has been built yet.",
        embodimentLayersVisibility: wE(),
        embodimentPipelineState: RE("No embodiment space has been built yet.")
      }),
    resetEmbodimentPipeline: () =>
      e({
        embodimentField: null,
        embodimentStatus: "missing",
        embodimentMessage: "No embodiment space has been built yet.",
        embodimentLayersVisibility: wE(),
        embodimentPipelineState: RE()
      })
  };
}
function Ti(e) {
  if (e === null || typeof e != "object") return JSON.stringify(e);
  if (Array.isArray(e)) return `[${e.map(Ti).join(",")}]`;
  const t = e;
  return `{${Object.keys(t)
    .sort()
    .map((n) => `${JSON.stringify(n)}:${Ti(t[n])}`)
    .join(",")}}`;
}
function jBe(e) {
  let t = 2166136261;
  for (let n = 0; n < e.length; n += 1) ((t ^= e.charCodeAt(n)), (t = Math.imul(t, 16777619)));
  return (t >>> 0).toString(36);
}
function da(e) {
  let t = 0;
  for (let n = 0; n < e.length; n += 1) t = (t * 31 + e.charCodeAt(n)) >>> 0;
  return t.toString(36);
}
function _n(e) {
  return Math.round(e * 1e3) / 1e3;
}
function IO(e) {
  return Number(e || 0).toFixed(4);
}
const GBe = {
  maxVoices: 96,
  maxLines: 96,
  maxWindows: 32,
  minVoiceDurationBeats: 0.18,
  fadeInBeats: 0.035,
  fadeOutBeats: 0.08,
  densityCompression: 0.35,
  energyThreshold: 0.08,
  clusterMergeStrength: 0.42,
  microOffsetStrength: 0.18,
  localFieldDepth: 0.52,
  stretchElasticity: 0.5,
  headroomDb: -7,
  safetyMode: "ausgewogen"
};
function pp(e) {
  return { ...GBe, ...e };
}
const WQ = [
    {
      id: "legacy-supernote-5.69",
      label: "5.69 Legacy · Archive",
      shortLabel: "5.69 Legacy",
      family: "legacy-direct-segment-machine",
      sourceBranches: ["5.69"],
      bodySourceModes: ["legacy_direct", "neutral_pigment"],
      antiBurstStrategy: "direct-segment-supernote",
      rootFollowRoute: "synthetic-root-follow-plan",
      materialRoute: "rendered-material-body",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0,
        "abc-root-comparison": !0
      },
      defaultParams: pp({
        maxVoices: 220,
        maxLines: 220,
        fadeInBeats: 0,
        fadeOutBeats: 0,
        densityCompression: 0.08,
        safetyMode: "frei"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "5.69 Legacy: older direct carrier-to-synth reading. Remains resolvable for legacy projects but is not the active Antonia listening mode.",
      guardrail:
        "Do not route this back as active Antonia; active Antonia is the Branch-A line-body interpretation."
    },
    {
      id: "raw-darkpsy-oscillator",
      label: "Raw Oscillator",
      shortLabel: "Darkpsy Direct",
      family: "raw-oscillator-direct-machine",
      sourceBranches: ["5.69", "new-integral"],
      bodySourceModes: ["raw_oscillator"],
      antiBurstStrategy: "raw-oscillator-direct",
      rootFollowRoute: "raw-loop-track-synth-body",
      materialRoute: "raw-loop-track-synth-body",
      targetSupport: {
        "loop-track-direct-export": !0,
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0
      },
      defaultParams: pp({
        maxVoices: 64,
        maxLines: 128,
        fadeInBeats: 0.01,
        fadeOutBeats: 0.04,
        densityCompression: 0.18,
        localFieldDepth: 0.22,
        stretchElasticity: 0.18,
        safetyMode: "frei"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Deliberately raw listening-mode send route without prior timbre extraction: abstract synth/darkpsy body directly into a loop track.",
      guardrail:
        "Do not treat a missing extracted donor as an error; raw_oscillator is its own aesthetic body source."
    },
    {
      id: "harmonic-xplore-direct-carrier",
      label: "HarmonicXplorE · Direct Body",
      shortLabel: "HarmonicXplorE",
      family: "harmonic-ratio-carrier-machine",
      sourceBranches: ["harmonic-xplore", "new-integral"],
      bodySourceModes: ["harmonic_xplore"],
      antiBurstStrategy: "harmonic-xplore-direct-carrier",
      rootFollowRoute: "harmonic-xplore-direct-carrier",
      materialRoute: "harmonic-xplore-direct-carrier",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0
      },
      defaultParams: pp({
        maxVoices: 18,
        maxLines: 64,
        maxWindows: 16,
        minVoiceDurationBeats: 0.24,
        fadeInBeats: 0.012,
        fadeOutBeats: 0.09,
        densityCompression: 0.22,
        energyThreshold: 0.04,
        clusterMergeStrength: 0.18,
        microOffsetStrength: 0.08,
        localFieldDepth: 0.28,
        stretchElasticity: 0.22,
        headroomDb: -10,
        safetyMode: "frei"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "HarmonicXplorE Direct: alien ratio/geometry carrier as its own timbre renderer. Includes deterministic resonator/scatter/metallic profiles without new machine IDs and may reshape legacy synth residue without touching the main-room hot path or Wave Starter counts.",
      guardrail:
        "Search space: do not canonize existing Synth Lab beep bodies. This mode may sound substantially different, but it does not claim to be the final Carrier solution."
    },
    {
      id: "spektral-synthese-body",
      label: "Spectral Synthesis · Image Body",
      shortLabel: "Spectral Synthesis",
      family: "harmonic-ratio-carrier-machine",
      sourceBranches: ["harmonic-xplore", "new-integral"],
      bodySourceModes: ["harmonic_xplore", "spektral_synthese"],
      antiBurstStrategy: "harmonic-xplore-direct-carrier",
      rootFollowRoute: "harmonic-xplore-direct-carrier",
      materialRoute: "harmonic-xplore-direct-carrier",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0
      },
      defaultParams: pp({
        maxVoices: 18,
        maxLines: 64,
        maxWindows: 16,
        minVoiceDurationBeats: 0.24,
        fadeInBeats: 0.012,
        fadeOutBeats: 0.09,
        densityCompression: 0.22,
        energyThreshold: 0.04,
        clusterMergeStrength: 0.18,
        microOffsetStrength: 0.08,
        localFieldDepth: 0.28,
        stretchElasticity: 0.22,
        headroomDb: -10,
        safetyMode: "frei"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Spectral Synthesis reads the painting as compact image descriptors and uses them to modulate the HarmonicXplorE direct body. Goal: stronger image differentiation without the rendering weight of Pure Dieter pixel rendering.",
      guardrail:
        "New interpretation, not a silent replacement for HarmonicXplorE or Pure Dieter. Descriptor parameters may create timbral variety, but must not imply automatic interpretation selection or black-box ML."
    },
    {
      id: "branch-a-line-traffic",
      label: "Antonia",
      shortLabel: "Antonia",
      family: "line-traffic-machine",
      sourceBranches: ["branch-a-5.80"],
      bodySourceModes: ["neutral_pigment", "audio_donor"],
      antiBurstStrategy: "traffic-line-shaping",
      rootFollowRoute: "synthetic-root-follow-plan",
      materialRoute: "rendered-material-body",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0,
        "abc-root-comparison": !0
      },
      defaultParams: pp({
        maxVoices: 96,
        maxLines: 144,
        maxWindows: 40,
        fadeInBeats: 0.025,
        fadeOutBeats: 0.07,
        densityCompression: 0.46,
        microOffsetStrength: 0.34,
        localFieldDepth: 0.34
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Antonia: Branch-A line-body/FM-polytrace reading as the only active Antonia listening mode. Its sound surface must not be replaced by 5.69 Legacy, Bert, or Cecilia.",
      guardrail:
        "Keep exactly one Antonia active: Branch A is Antonia; 5.69 Legacy remains archive material and must not return as a second or supposedly real Antonia."
    },
    {
      id: "branch-b573-synth-window",
      label: "B · B_5.73 Synth Window",
      shortLabel: "B_5.73 Stretch",
      family: "synth-window-machine",
      sourceBranches: ["branch-b-5.73", "branch-c-5.87-reconstruction"],
      bodySourceModes: ["neutral_pigment", "audio_donor"],
      antiBurstStrategy: "b573-synth-window-body",
      rootFollowRoute: "synthetic-root-follow-plan",
      materialRoute: "rendered-material-body",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0,
        "abc-root-comparison": !0
      },
      defaultParams: pp({
        maxVoices: 72,
        maxLines: 96,
        maxWindows: 28,
        minVoiceDurationBeats: 0.32,
        fadeInBeats: 0.055,
        fadeOutBeats: 0.14,
        densityCompression: 0.62,
        clusterMergeStrength: 0.58,
        localFieldDepth: 0.82,
        stretchElasticity: 0.78,
        safetyMode: "ausgewogen"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Reproducible B_5.73 Root Follow reading: dense carrier columns are read as stretchable synthetic window voices with localField curves.",
      guardrail:
        "Must not be confused with the rougher material-body listening mode or the C interval body."
    },
    {
      id: "branch-c-interval-body",
      label: "C · Interval Body",
      shortLabel: "C Body",
      family: "interval-body-machine",
      sourceBranches: ["branch-c-5.84", "branch-c-5.87"],
      bodySourceModes: ["neutral_pigment", "audio_donor"],
      antiBurstStrategy: "interval-window-body",
      rootFollowRoute: "synthetic-root-follow-plan",
      materialRoute: "rendered-material-body",
      targetSupport: {
        "root-follow-preview": !0,
        "root-follow-export": !0,
        "material-preview": !0,
        "materialspur-export": !0,
        "melodic-pink-export": !0,
        validation: !0,
        "abc-root-comparison": !0
      },
      defaultParams: pp({
        maxVoices: 48,
        maxLines: 72,
        maxWindows: 24,
        minVoiceDurationBeats: 0.48,
        fadeInBeats: 0.075,
        fadeOutBeats: 0.18,
        densityCompression: 0.72,
        clusterMergeStrength: 0.72,
        localFieldDepth: 0.7,
        stretchElasticity: 0.66,
        safetyMode: "streng"
      }),
      treatAsDistinctMachine: !0,
      summary:
        "Interval-window body: dense time-frequency zones are read as a few longer role/window voices before note formation.",
      guardrail:
        "C must not absorb B_5.73; identical window terminology does not imply the same machine."
    }
  ],
  AR = [
    {
      id: "raw-darkpsy-direkt",
      machineId: "raw-darkpsy-oscillator",
      label: "Darkpsy Raw Direct",
      source: "new-integral",
      params: { maxVoices: 64, maxLines: 128, localFieldDepth: 0.18, densityCompression: 0.16 },
      intendedCarrierUse:
        "Send listening mode directly to Root Follow Loop, Material Track or Loop Track without timbre extraction."
    },
    {
      id: "harmonic-xplore-prime-direct",
      machineId: "harmonic-xplore-direct-carrier",
      label: "Prime Skeleton Direct",
      source: "harmonic-xplore",
      bodySourceMode: "harmonic_xplore",
      params: {
        maxVoices: 18,
        maxLines: 64,
        safetyMode: "frei",
        headroomDb: -10,
        densityCompression: 0.18
      },
      intendedCarrierUse:
        "HarmonicXplorE as its own ratio body: not just a preset lens, but a directly rendered carrier sound body."
    },
    {
      id: "a-linienverkehr-standard",
      machineId: "branch-a-line-traffic",
      label: "Antonia Line-Body Standard",
      source: "branch-a",
      params: { maxLines: 144, microOffsetStrength: 0.34, densityCompression: 0.46 },
      intendedCarrierUse:
        "Active Antonia interpretation with audible line contour and dense onset distribution."
    },
    {
      id: "b573-stretch-standard",
      machineId: "branch-b573-synth-window",
      label: "B_5.73 Stretch Standard",
      source: "branch-b-5.73",
      params: {
        maxWindows: 28,
        localFieldDepth: 0.82,
        stretchElasticity: 0.78,
        densityCompression: 0.62
      },
      intendedCarrierUse: "The reproduced B_5.73 synth-window conversion."
    },
    {
      id: "b573-neutral-pigment-stretch",
      machineId: "branch-b573-synth-window",
      label: "B_5.73 Neutral-Pigment Stretch",
      bodySourceMode: "neutral_pigment",
      source: "branch-b-5.82",
      params: {
        maxWindows: 28,
        localFieldDepth: 0.82,
        stretchElasticity: 0.78,
        densityCompression: 0.62
      },
      intendedCarrierUse:
        "B_5.73 synth window with a neutral pigment stub: no audio donor is assumed or implied."
    },
    {
      id: "c-intervallkoerper-standard",
      machineId: "branch-c-interval-body",
      label: "C Interval-Body Standard",
      source: "branch-c",
      params: {
        maxWindows: 24,
        localFieldDepth: 0.7,
        stretchElasticity: 0.66,
        densityCompression: 0.72
      },
      intendedCarrierUse: "Dense carrier fields as a few longer interval-window voices."
    }
  ];
WQ.push({
  ...WQ.find((e) => e.id === "branch-c-interval-body"),
  id: "emilia-nodal-carrier",
  label: "Emilia · Nodal Timbre",
  shortLabel: "Emilia",
  family: "nodal-timbre-carrier",
  sourceBranches: ["nodal-coupled-modal-v1"],
  bodySourceModes: ["neutral_pigment"],
  rootFollowRoute: "rendered-material-body",
  materialRoute: "rendered-material-body",
  summary: "Nodal timbre carried by the spectral gesture",
  guardrail: "Carrier is the sole source of pitch, dynamics and timing; nodes provide timbre only."
});
WQ.push({
  ...WQ[WQ.length - 1],
  id: "fractalia-self-carrier",
  label: "Fractalia · Relational Instruments",
  shortLabel: "Fractalia",
  family: "fractal-self-carrier",
  sourceBranches: ["fractalia-self-fold-f1"],
  summary: "Draw a timbre instrument, then play another figure with it",
  guardrail: "Original Carrier pitch, timing and dynamics; no independent grain-window oscillator."
});
WQ.push({
  ...WQ[WQ.length - 1],
  id: "rich-transfer-carrier",
  label: "Passage Implant · Passage × Carrier",
  shortLabel: "Passage Implant",
  family: "rich-transfer-carrier",
  sourceBranches: ["rich-transfer-v1"],
  summary:
    "Keeps a living audio passage’s texture, transients and formants while implanting the Carrier skeleton.",
  guardrail: "Living passage audio fused with Carrier skeleton; rendered in the workshop."
});
for (const __v of __ForgeVoices.spec.ids) {
  const __e = __ForgeVoices.spec.engines[__v];
  WQ.push({
    ...WQ[WQ.length - 1],
    id: __e.machineId,
    label: __e.title,
    shortLabel: __e.label,
    family: "forge-voice-" + __v,
    sourceBranches: ["forge-voice-" + __v + "-v1"],
    summary: __e.summary,
    guardrail:
      "Carrier supplies pitch, timing and dynamics; the heard PCM is rendered in the workshop."
  });
}
const EO = new Map(WQ.map((e) => [e.id, e]));
function HBe() {
  return WQ.filter((e) => e.id !== "legacy-supernote-5.69").map((e) => ({
    ...e,
    defaultParams: { ...e.defaultParams },
    targetSupport: { ...e.targetSupport },
    bodySourceModes: [...e.bodySourceModes],
    sourceBranches: [...e.sourceBranches]
  }));
}
function mo(e) {
  return EO.get(e) ?? EO.get("branch-c-interval-body");
}
function qQ(e, t) {
  const n = mo(e);
  return VBe({ ...n.defaultParams, ...(t ?? {}) });
}
function VBe(e) {
  return {
    maxVoices: Bk(e.maxVoices, 1, 512),
    maxLines: Bk(e.maxLines, 1, 512),
    maxWindows: Bk(e.maxWindows, 1, 256),
    minVoiceDurationBeats: y0(e.minVoiceDurationBeats, 0, 8),
    fadeInBeats: y0(e.fadeInBeats, 0, 4),
    fadeOutBeats: y0(e.fadeOutBeats, 0, 4),
    densityCompression: jf(e.densityCompression),
    energyThreshold: jf(e.energyThreshold),
    clusterMergeStrength: jf(e.clusterMergeStrength),
    microOffsetStrength: jf(e.microOffsetStrength),
    localFieldDepth: jf(e.localFieldDepth),
    stretchElasticity: jf(e.stretchElasticity),
    headroomDb: y0(e.headroomDb, -36, 3),
    safetyMode: e.safetyMode === "frei" || e.safetyMode === "streng" ? e.safetyMode : "ausgewogen"
  };
}
function QQ(e) {
  const t = mo(e.machineId),
    n = qQ(t.id, e.params),
    r =
      e.bodySourceMode && t.bodySourceModes.includes(e.bodySourceMode)
        ? e.bodySourceMode
        : t.bodySourceModes[0];
  return {
    machineId: t.id,
    bodySourceMode: r,
    antiBurstStrategy: t.antiBurstStrategy,
    rootFollowRoute: t.rootFollowRoute,
    materialRoute: t.materialRoute,
    paramsHash: WBe(n)
  };
}
function WBe(e) {
  const t = [
    e.maxVoices,
    e.maxLines,
    e.maxWindows,
    _n(e.minVoiceDurationBeats),
    _n(e.fadeInBeats),
    _n(e.fadeOutBeats),
    _n(e.densityCompression),
    _n(e.energyThreshold),
    _n(e.clusterMergeStrength),
    _n(e.microOffsetStrength),
    _n(e.localFieldDepth),
    _n(e.stretchElasticity),
    _n(e.headroomDb),
    e.safetyMode
  ].join("|");
  return da(t);
}
function y0(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function Bk(e, t, n) {
  return Math.round(y0(e, t, n));
}
function jf(e) {
  return y0(e, 0, 1);
}
function qBe() {
  const e = ["low", "mid", "high"],
    t = ["attack", "sustain", "release"],
    n = ["tonal", "cluster", "noise", "transient"],
    r = { low: 110, mid: 440, high: 1760 },
    a = [],
    o = [];
  let i = 0;
  const s = (l, c, d, p, f) => {
    const g = new Float32Array(32),
      y = p === "low" ? 0.22 : p === "mid" ? 0.48 : 0.74,
      x = c === "tonal" ? 0.16 : c === "cluster" ? 0.24 : c === "noise" ? 0.36 : 0.12,
      A = d === "attack" ? 0.12 : d === "release" ? -0.08 : 0;
    for (let M = 0; M < 32; M += 1) {
      const v = M / 31,
        w = Math.abs(v - Math.min(0.95, Math.max(0.05, y + A * 0.18 + (f - 1) * 0.025))),
        R = Math.max(0, 1 - w / Math.max(0.08, x)),
        k = 0.08 * Math.sin((M + 1) * (f + 1) * 0.73);
      l === "envelope"
        ? (g[M] = Math.max(0.04, R * (c === "noise" ? 0.55 : 0.86) + 0.08 + k))
        : l === "residual"
          ? (g[M] = Math.max(
              0.03,
              (c === "noise" ? 0.54 : c === "transient" ? 0.32 : 0.14) + R * 0.16 + k * 0.35
            ))
          : l === "formant"
            ? (g[M] = Math.max(0.03, R * (c === "cluster" ? 0.56 : 0.42) + 0.08 + k * 0.25))
            : (g[M] = Math.max(
                0.02,
                (d === "attack" ? 0.44 : d === "release" ? 0.18 : 0.26) * R + 0.04 + k * 0.2
              ));
    }
    return g;
  };
  for (const l of e)
    for (const c of t)
      for (const d of n)
        for (let p = 0; p < 3; p += 1) {
          const f = `neutral-${l}-${c}-${d}-${p}`,
            b = r[l] * (1 + (p - 1) * 0.035);
          (o.push({
            id: `anchor-${f}`,
            frameIndex: i,
            centerBin: Math.max(
              1,
              Math.min(511, Math.round(Math.log2(Math.max(20, b) / 27.5) * 36 + 24))
            ),
            centerHz: b,
            bandwidthBins: d === "noise" ? 28 : d === "cluster" ? 18 : 8,
            bandwidthHz: Math.max(40, b * (d === "noise" ? 0.42 : d === "cluster" ? 0.24 : 0.08)),
            energy: c === "attack" ? 0.72 : c === "release" ? 0.44 : 0.6,
            regime: d,
            phase: c,
            register: l
          }),
            a.push({
              id: f,
              anchorId: `anchor-${f}`,
              frameIndex: i,
              centerHz: b,
              transientValue: c === "attack" || d === "transient" ? 0.58 : 0.18,
              register: l,
              phase: c,
              regime: d,
              relativeSpectralEnvelope: s("envelope", d, c, l, p),
              residualBands: s("residual", d, c, l, p),
              formantEnvelope: s("formant", d, c, l, p),
              modulationProfile: s("modulation", d, c, l, p),
              quality: 0.72
            }),
            (i += 1));
        }
  return {
    anchors: o,
    tensor: {
      atoms: a,
      registerBoundariesHz: [220, 1760],
      sourceFrameCount: Math.max(1, i),
      orderedFrames: [],
      orderedSummary: null,
      resonanceFrames: [],
      resonanceSummary: null,
      residualFrames: [],
      residualSummary: null,
      transientFrames: [],
      transientSummary: null,
      leakAuditFrames: [],
      leakAuditSummary: null
    }
  };
}
const FO = {
  raw_oscillator: {
    mode: "raw_oscillator",
    label: "Raw Oscillator",
    role: "direct-synth-source",
    requiresAudioDonor: !1,
    providesSyntheticPigment: !1,
    providesDonorTensor: !1,
    mayRenderAudioBody: !1,
    isFallback: !1,
    summary:
      "Deliberately donorless abstract synth/darkpsy body for direct listening-mode send paths.",
    guardrail:
      "Raw Oscillator is neither neutral_pigment nor audio_donor; omitting timbre extraction is an aesthetic choice here."
  },
  neutral_pigment: {
    mode: "neutral_pigment",
    label: "Neutral-Pigment",
    role: "neutral-synthetic-pigment",
    requiresAudioDonor: !1,
    providesSyntheticPigment: !0,
    providesDonorTensor: !0,
    mayRenderAudioBody: !1,
    isFallback: !1,
    summary:
      "Synthetic donor/pigment stub from Branch B: carrier readings can be prepared without claiming real timbre extraction.",
    guardrail:
      "Neutral Pigment must not replace Raw Oscillator and must not be labeled as genuine audio-donor analysis."
  },
  audio_donor: {
    mode: "audio_donor",
    label: "Audio-Donor",
    role: "audio-donor-analysis",
    requiresAudioDonor: !0,
    providesSyntheticPigment: !1,
    providesDonorTensor: !0,
    mayRenderAudioBody: !0,
    isFallback: !1,
    summary:
      "Rudimentary donor-informed V2 path; it may become more timbrally developed later but remains optional for now.",
    guardrail:
      "Audio Donor must not silently become a prerequisite for every Carrier interpretation."
  },
  legacy_direct: {
    mode: "legacy_direct",
    label: "5.69 Legacy",
    role: "legacy-direct-source",
    requiresAudioDonor: !1,
    providesSyntheticPigment: !1,
    providesDonorTensor: !1,
    mayRenderAudioBody: !1,
    isFallback: !0,
    summary: "Preserved 5.69 direct reading / Legacy Supernote as an explicit compatibility body.",
    guardrail:
      "Legacy Direct remains limited to 5.69 compatibility and must be labeled neither as active Antonia nor as Raw Oscillator."
  },
  harmonic_xplore: {
    mode: "harmonic_xplore",
    label: "HarmonicXplorE Direct",
    role: "harmonic-xplore-source",
    requiresAudioDonor: !1,
    providesSyntheticPigment: !1,
    providesDonorTensor: !1,
    mayRenderAudioBody: !0,
    isFallback: !1,
    summary:
      "Alien ratio/geometry sound body: HarmonicXplorE may sound distinctly different as its own carrier-timbre renderer.",
    guardrail:
      "HarmonicXplorE Direct may reshape the legacy Synth Lab, but must not change Main Room, Wave Starter, or burst parameters, nor claim audio truth for mPRG."
  },
  spektral_synthese: {
    mode: "spektral_synthese",
    label: "Spectral Synthesis",
    role: "spektral-synthese-source",
    requiresAudioDonor: !1,
    providesSyntheticPigment: !1,
    providesDonorTensor: !1,
    mayRenderAudioBody: !0,
    isFallback: !1,
    summary:
      "Descriptor-informed image body: density, contrast, center of mass, and edges modulate an HX-compatible direct body.",
    guardrail:
      "Spectral Synthesis is an explicit interpretation; it must not silently become the HarmonicXplorE default or a Pure Dieter replacement."
  }
};
function QBe(e) {
  return FO[e] ?? FO.raw_oscillator;
}
function hB(e) {
  return mo(e).bodySourceModes[0];
}
function UQ(e, t) {
  return mo(e).bodySourceModes.includes(t);
} /* P7.22: a virgin browser opens Forge in Emilia. An explicit listening
   selection remembered in this browser takes precedence; project snapshots
   subsequently restore their own complete carrier selection as before. */
const __ForgePreferredListeningKey = "xensonar:forge:preferred-listening-machine:v1";
function KQ() {
  let e = "emilia-nodal-carrier";
  try {
    if (typeof window !== "undefined") {
      const remembered = window.localStorage.getItem(__ForgePreferredListeningKey);
      if (remembered && EO.has(remembered)) e = remembered;
    }
  } catch {} // Private mode or forbidden storage must not block Forge startup.
  const t = hB(e);
  return {
    version: "carrier-integral-selection-v1",
    machineId: e,
    bodySourceMode: t,
    presetId: fB(e),
    paramsPatch: {},
    updatedAt: null,
    source: "default"
  };
}
function fB(e) {
  return AR.find((t) => t.machineId === e)?.id ?? null;
}
function UBe(e) {
  return AR.find((t) => t.id === e)?.params ?? {};
}
function F0(e, t) {
  const n = t ?? KQ(),
    r = e?.machineId ?? n.machineId,
    a = mo(r),
    o = e?.bodySourceMode ?? n.bodySourceMode,
    i = UQ(a.id, o) ? o : hB(a.id),
    s = e?.presetId ?? n.presetId,
    l = AR.some((c) => c.id === s && c.machineId === a.id) ? s : fB(a.id);
  return {
    version: "carrier-integral-selection-v1",
    machineId: a.id,
    bodySourceMode: i,
    presetId: l,
    paramsPatch: { ...(e?.paramsPatch ?? n.paramsPatch ?? {}) },
    updatedAt: typeof e?.updatedAt == "number" ? e.updatedAt : n.updatedAt,
    source: e?.source ?? n.source
  };
}
function $Q(e, t) {
  const n = t.machineId ?? e.machineId,
    r = n !== e.machineId,
    a = mo(n),
    o = t.bodySourceMode ? t.bodySourceMode : r ? hB(a.id) : e.bodySourceMode,
    i = t.presetId !== void 0 ? t.presetId : r ? fB(a.id) : e.presetId,
    s = t.paramsPatch !== void 0 ? { ...t.paramsPatch } : r ? {} : { ...e.paramsPatch };
  return F0(
    {
      ...e,
      machineId: a.id,
      bodySourceMode: o,
      presetId: i,
      paramsPatch: s,
      updatedAt: Date.now(),
      source: t.source ?? "user"
    },
    e
  );
}
function ZS(e) {
  return qQ(e.machineId, { ...UBe(e.presetId), ...e.paramsPatch });
}
const ix = {
  maxVoices: [1, 20],
  attackMs: [2, 240],
  releaseMs: [8, 300],
  glideMs: [0, 180],
  outputGain: [0, 1.5],
  vowel: [0, 4],
  formantShift: [-10, 10],
  breath: [0, 1],
  presence: [0, 1],
  vibratoCents: [0, 120],
  vibratoHz: [2, 8],
  humanize: [0, 1],
  fmDepth: [0, 4],
  acidColor: [0, 2]
};
function gB(e) {
  return e === "branch-a-line-traffic"
    ? "fm"
    : e === "branch-b573-synth-window"
      ? "acid"
      : e === "branch-c-interval-body"
        ? "vocal"
        : null;
}
function xR(e, t) {
  const n = {
    maxVoices: e === "fm" ? 12 : e === "acid" ? 14 : 16,
    attackMs: 14,
    releaseMs: 72,
    glideMs: 14,
    outputGain: 1,
    vowel: 0,
    formantShift: 0,
    breath: 0.06,
    presence: 0.5,
    vibratoCents: 45,
    vibratoHz: 5,
    humanize: 0.22,
    fmDepth: 1,
    acidColor: 1
  };
  for (const r of Object.keys(ix)) {
    const a = t?.[e]?.[r];
    typeof a == "number" &&
      Number.isFinite(a) &&
      (n[r] = Math.min(ix[r][1], Math.max(ix[r][0], a)));
  }
  return ((n.maxVoices = Math.round(n.maxVoices)), n);
}
function KBe(e) {
  const t = {};
  for (const n of ["fm", "acid", "vocal"]) {
    if (!e?.[n] || typeof e[n] != "object") continue;
    const r = xR(n, e),
      a = {};
    for (const o of Object.keys(ix))
      typeof e[n]?.[o] == "number" && Number.isFinite(e[n]?.[o]) && (a[o] = r[o]);
    t[n] = a;
  }
  return t;
}
const $Be = [
    { label: "Vowel · P1.2", params: {} },
    {
      label: "Soft U",
      params: { vowel: 4, formantShift: -2, breath: 0.15, vibratoCents: 24, presence: 0.25 }
    },
    {
      label: "Bright E",
      params: { vowel: 1, formantShift: 2, breath: 0.04, vibratoCents: 36, presence: 0.7 }
    },
    {
      label: "Breathy Voice",
      params: { vowel: 0.3, breath: 0.18, vibratoCents: 20, humanize: 0.5, presence: 0.35 }
    }
  ],
  XQ = {
    sine: 0.48,
    triangle: 0.34,
    sawtooth: 0.14,
    square: 0.04,
    sub: 0.12,
    overtone: 0.16,
    detuneCents: 5,
    harmonicSpread: 0.18,
    filterFrequency: 1650,
    filterQ: 0.9,
    attackScale: 0.08,
    releaseScale: 0.42,
    transientGain: 0.1,
    panSpread: 0.14,
    drive: 0.18,
    outputGain: 0.82
  },
  bB = [
    {
      id: "neutral-body",
      label: "Base Body",
      params: XQ,
      summary: "Balanced base color without a strong register or filter bias."
    },
    {
      id: "saw-square-body",
      label: "Saw/Square",
      params: {
        sine: 0.22,
        triangle: 0.16,
        sawtooth: 0.46,
        square: 0.28,
        sub: 0.22,
        overtone: 0.26,
        detuneCents: 9,
        harmonicSpread: 0.34,
        filterFrequency: 1150,
        filterQ: 2.2,
        attackScale: 0.025,
        releaseScale: 0.24,
        transientGain: 0.2,
        panSpread: 0.08,
        drive: 0.48,
        outputGain: 0.74
      },
      summary:
        "Angular saw/square body for direct Carrier contours; not a Pure Dieter darkpsy mode."
    },
    {
      id: "glass-air",
      label: "Glass/Air",
      params: {
        sine: 0.62,
        triangle: 0.42,
        sawtooth: 0.03,
        square: 0,
        sub: 0.02,
        overtone: 0.3,
        detuneCents: 7,
        harmonicSpread: 0.26,
        filterFrequency: 3100,
        filterQ: 0.65,
        attackScale: 0.11,
        releaseScale: 0.58,
        transientGain: 0.05,
        panSpread: 0.24,
        drive: 0.05,
        outputGain: 0.78
      },
      summary: "Brighter, glassy timbre for window and interval bodies."
    },
    {
      id: "soft-sub-body",
      label: "Sub Body",
      params: {
        sine: 0.72,
        triangle: 0.24,
        sawtooth: 0.04,
        square: 0,
        sub: 0.34,
        overtone: 0.08,
        detuneCents: 2,
        harmonicSpread: 0.08,
        filterFrequency: 820,
        filterQ: 0.75,
        attackScale: 0.16,
        releaseScale: 0.72,
        transientGain: 0.04,
        panSpread: 0.08,
        drive: 0.12,
        outputGain: 0.86
      },
      summary: "Calm, deep synthetic body for longer Carrier and undertone fields."
    }
  ],
  YQ = new Map(bB.map((e) => [e.id, e]));
function so(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function XBe(e) {
  const t = [
    e.sine,
    e.triangle,
    e.sawtooth,
    e.square,
    e.sub,
    e.overtone,
    e.detuneCents,
    e.harmonicSpread,
    e.filterFrequency,
    e.filterQ,
    e.attackScale,
    e.releaseScale,
    e.transientGain,
    e.panSpread,
    e.drive,
    e.outputGain
  ]
    .map((n) => _n(n))
    .join("|");
  return da(t);
}
function YBe(e) {
  const t = { ...XQ, ...(e ?? {}) };
  return {
    sine: so(t.sine, 0, 1),
    triangle: so(t.triangle, 0, 1),
    sawtooth: so(t.sawtooth, 0, 1),
    square: so(t.square, 0, 1),
    sub: so(t.sub, 0, 1),
    overtone: so(t.overtone, 0, 1),
    detuneCents: so(t.detuneCents, -48, 48),
    harmonicSpread: so(t.harmonicSpread, 0, 1),
    filterFrequency: so(t.filterFrequency, 160, 7200),
    filterQ: so(t.filterQ, 0.1, 8),
    attackScale: so(t.attackScale, 0.005, 0.6),
    releaseScale: so(t.releaseScale, 0.04, 1.4),
    transientGain: so(t.transientGain, 0, 0.45),
    panSpread: so(t.panSpread, 0, 0.65),
    drive: so(t.drive, 0, 1),
    outputGain: so(t.outputGain, 0.18, 1)
  };
}
function JQ() {
  return {
    version: "carrier-integral-synth-lab-v1",
    presetId: "neutral-body",
    paramsPatch: {},
    updatedAt: null,
    source: "default"
  };
}
function Rg(e, t) {
  const n = t ?? JQ();
  return {
    version: "carrier-integral-synth-lab-v1",
    presetId: typeof e?.presetId == "string" && YQ.has(e.presetId) ? e.presetId : n.presetId,
    paramsPatch: { ...(e?.paramsPatch ?? n.paramsPatch ?? {}) },
    readerSettings: KBe(e?.readerSettings ?? n.readerSettings),
    updatedAt: typeof e?.updatedAt == "number" ? e.updatedAt : n.updatedAt,
    source: e?.source ?? n.source
  };
}
function MR(e) {
  const t = YQ.get(e.presetId) ?? bB[0];
  return YBe({ ...t.params, ...e.paramsPatch });
}
function yB(e) {
  const t = MR(e),
    n = Math.max(0.001, t.sine + t.triangle + t.sawtooth + t.square),
    r = 1 + t.drive * 0.42,
    a = [
      { type: "sine", gain: (t.sine / n) * 0.34 * t.outputGain * r, freqMul: 1, detune: 0 },
      {
        type: "triangle",
        gain: (t.triangle / n) * 0.3 * t.outputGain * r,
        freqMul: 1,
        detune: -t.detuneCents * 0.22
      },
      {
        type: "sawtooth",
        gain: (t.sawtooth / n) * 0.28 * t.outputGain * r,
        freqMul: 1,
        detune: t.detuneCents
      },
      {
        type: "square",
        gain: (t.square / n) * 0.24 * t.outputGain * r,
        freqMul: 1,
        detune: -t.detuneCents
      },
      { type: "sine", gain: t.sub * 0.18 * t.outputGain, freqMul: 0.5, detune: 0 },
      {
        type: "sine",
        gain: t.overtone * 0.16 * t.outputGain,
        freqMul: 2 + t.harmonicSpread * 1.5,
        detune: t.detuneCents * 0.5
      }
    ]
      .filter((o) => o.gain > 0.003)
      .slice(0, 6);
  return {
    schemaVersion: "carrier-integral-timbre-v1",
    presetId: e.presetId,
    paramsHash: XBe(t),
    oscillators: a,
    filterType:
      t.filterFrequency < 950 ? "lowpass" : t.filterFrequency > 2400 ? "highpass" : "bandpass",
    filterFrequency: t.filterFrequency,
    filterQ: t.filterQ,
    attackScale: t.attackScale,
    releaseScale: t.releaseScale,
    transientGain: t.transientGain,
    panSpread: t.panSpread,
    drive: t.drive,
    outputGain: t.outputGain
  };
}
function lo(e, t) {
  switch (e) {
    case "sine":
    case "triangle":
    case "sawtooth":
    case "square":
    case "sub":
    case "overtone":
      return !1;
    case "detuneCents":
      return Math.abs(t) >= 30;
    case "harmonicSpread":
      return t >= 0.9;
    case "filterFrequency":
      return t <= 220 || t >= 6800;
    case "filterQ":
      return t >= 5.8;
    case "attackScale":
      return t <= 0.01 || t >= 0.52;
    case "releaseScale":
      return t >= 1.24;
    case "transientGain":
      return t >= 0.38;
    case "panSpread":
      return t >= 0.58;
    case "drive":
      return t >= 0.86;
    case "outputGain":
      return t >= 0.98;
  }
}
function JBe(e) {
  if (!Number.isFinite(e) || e < 2) return !1;
  for (let t = 2; t <= Math.sqrt(e); t += 1) if (e % t === 0) return !1;
  return !0;
}
function ZBe(e) {
  const t = [];
  let n = 2;
  for (; t.length < e;) (JBe(n) && t.push(n), (n += 1));
  return t;
}
function eDe(e) {
  if (e <= 0) return [];
  if (e === 1) return [1];
  const t = [1, 2];
  for (; t.length < e;) t.push(t[t.length - 1] + t[t.length - 2]);
  return t;
}
function ZQ(e, t, n = "phaseFull") {
  const r = Math.max(1, Math.min(32, Math.floor(e || 1)));
  let a;
  switch (t) {
    case "singular":
      a = [1];
      break;
    case "octave":
      a = Array.from({ length: r }, (o, i) => 2 ** i);
      break;
    case "numOdd":
      a = Array.from({ length: r }, (o, i) => 2 * i + 1);
      break;
    case "numEven":
      a = Array.from({ length: r }, (o, i) => 2 * (i + 1));
      break;
    case "numPrime":
      a = ZBe(r);
      break;
    case "numFibo":
      a = eDe(r);
      break;
    case "upper":
      a = Array.from({ length: r }, (o, i) => i + 2);
      break;
    case "lower":
      a = Array.from({ length: r }, (o, i) => 1 / (i + 2));
      break;
    case "under":
      a = Array.from({ length: r }, (o, i) => 1 / (i + 1));
      break;
    case "inharmonic":
      a = Array.from({ length: r }, (o, i) => Math.pow(i + 1, 1.41421356237));
      break;
    case "natural":
    default:
      a = Array.from({ length: r }, (o, i) => i + 1);
      break;
  }
  return n === "phaseDown" ? a.map((o) => -Math.abs(o)) : a.map((o) => Math.abs(o));
}
const SB = [
    {
      id: "harmonic-xplore-natural-ribbon",
      label: "Natur",
      seriesType: "natural",
      phase: "phaseUp",
      count: 8,
      carrierReading: "overtone-ribbon",
      summary:
        "HarmonicXplorE: natural harmonic series as a carrier band with freely adjustable partial count."
    },
    {
      id: "harmonic-xplore-prime-spine",
      label: "Prim",
      seriesType: "numPrime",
      phase: "phaseUp",
      count: 8,
      carrierReading: "prime-skeleton",
      summary:
        "HarmonicXplorE: prime numbers as an angular ratio body; high primes are register-folded rather than clipped."
    },
    {
      id: "harmonic-xplore-resonator-body",
      label: "Resonator",
      seriesType: "numOdd",
      phase: "phaseUp",
      count: 10,
      carrierReading: "prime-skeleton",
      timbreFlavor: "resonator",
      formantFocus: 0.48,
      summary: "HarmonicXplorE: hollow odd-harmonic resonance body with a gentle formant contour."
    },
    {
      id: "harmonic-xplore-scatter-body",
      label: "Scatter",
      seriesType: "numPrime",
      phase: "phaseUp",
      count: 10,
      carrierReading: "prime-skeleton",
      timbreFlavor: "scatter",
      swarmDispersion: 0.62,
      summary: "HarmonicXplorE: deterministic swarm spread in tuning and phase."
    },
    {
      id: "harmonic-xplore-metallic-inharmonic",
      label: "Metallic",
      seriesType: "inharmonic",
      phase: "phaseUp",
      count: 12,
      carrierReading: "fibonacci-shell",
      timbreFlavor: "metallic",
      swarmDispersion: 0.24,
      formantFocus: 0.22,
      summary: "HarmonicXplorE: inharmonic spread for bell-like, clanging bodies."
    },
    {
      id: "harmonic-xplore-fibonacci-shell",
      label: "Fibonacci",
      seriesType: "numFibo",
      phase: "phaseUp",
      count: 8,
      carrierReading: "fibonacci-shell",
      summary:
        "HarmonicXplorE: Fibonacci ratios as an organic growth figure with adjustable partial count."
    },
    {
      id: "harmonic-xplore-undertone-mirror",
      label: "Unterton",
      seriesType: "under",
      phase: "phaseFull",
      count: 8,
      carrierReading: "undertone-mirror",
      summary:
        "HarmonicXplorE: subharmonic series for sub/counter bodies without overriding the host grid."
    },
    {
      id: "harmonic-xplore-gerade-halo",
      label: "Straight",
      seriesType: "numEven",
      phase: "phaseUp",
      count: 9,
      carrierReading: "overtone-ribbon",
      timbreFlavor: "warm",
      summary:
        "HarmonicXplorE: even harmonics as a warm, flute-like body — the fundamental is absent and the fifth dominates."
    },
    {
      id: "harmonic-xplore-oktave-turm",
      label: "Octave",
      seriesType: "octave",
      phase: "phaseUp",
      count: 7,
      carrierReading: "overtone-ribbon",
      timbreFlavor: "bell",
      summary:
        "HarmonicXplorE: pure octave ladder as a crystalline bell body with steep partial decay."
    },
    {
      id: "harmonic-xplore-chorus-raum",
      label: "Choir",
      seriesType: "natural",
      phase: "phaseUp",
      count: 10,
      carrierReading: "overtone-ribbon",
      timbreFlavor: "chorus",
      swarmDispersion: 0.38,
      summary:
        "HarmonicXplorE: natural series as a deterministic choir ensemble — soft beating width, broad stereo space."
    },
    {
      id: "harmonic-xplore-upper-krone",
      label: "Crown",
      seriesType: "upper",
      phase: "phaseUp",
      count: 9,
      carrierReading: "prime-skeleton",
      timbreFlavor: "bright",
      summary:
        "HarmonicXplorE: overtone crown starting from the second partial — bright, buzzy body without a fundamental."
    },
    {
      id: "harmonic-xplore-tief-spiegel",
      label: "Tief",
      seriesType: "lower",
      phase: "phaseUp",
      count: 6,
      carrierReading: "undertone-mirror",
      timbreFlavor: "resonator",
      formantFocus: 0.62,
      summary:
        "HarmonicXplorE: sub-register mirror — reciprocal frequency ratios below the baseline with a formant contour."
    }
  ],
  tDe = new Map(SB.map((e) => [e.id, e]));
function mc(e) {
  return typeof e == "string" ? (tDe.get(e) ?? null) : null;
}
function eU(e) {
  const t = mc(e);
  if (!t) return null;
  const n = ZQ(t.count, t.seriesType, t.phase).map((a) => _n(a)),
    r = da(Ti({ id: t.id, series: n }));
  return `${t.carrierReading} · ${t.seriesType}/${t.phase} · ${n.join(" : ")} · ${r}`;
}
const cu = (e, t, n) => (Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t),
  nDe = {
    version: "carrier-integral-harmonic-xplore-v1",
    profileId: "harmonic-xplore-natural-ribbon",
    seriesType: "natural",
    phase: "phaseUp",
    count: 8,
    rolloff: 0.82,
    registerFold: "balanced",
    detailDensity: 0.62,
    detailMode: "balanced",
    updatedAt: null,
    source: "default"
  },
  rDe = new Set(SB.map((e) => e.id));
function vB(e) {
  return typeof e == "string" && rDe.has(e);
}
function wR() {
  return { ...nDe };
}
function aDe(e, t) {
  return e === "compact" || e === "balanced" || e === "open" ? e : t;
}
function oDe(e, t) {
  return e === "balanced" || e === "dense" ? e : e === "stamp-dense" ? "dense" : t;
}
function iDe(e, t) {
  return e === "phaseFull" || e === "phaseUp" || e === "phaseDown" ? e : t;
}
function sDe(e, t) {
  return e === "singular" ||
    e === "natural" ||
    e === "octave" ||
    e === "numOdd" ||
    e === "numEven" ||
    e === "numPrime" ||
    e === "numFibo" ||
    e === "upper" ||
    e === "lower" ||
    e === "under" ||
    e === "inharmonic"
    ? e
    : t;
}
function oi(e, t) {
  const n = t ?? wR(),
    r = vB(e?.profileId) ? e.profileId : n.profileId,
    a = mc(r) ?? mc(n.profileId),
    o = sDe(e?.seriesType, a?.seriesType ?? n.seriesType),
    i = iDe(e?.phase, a?.phase ?? n.phase);
  return {
    version: "carrier-integral-harmonic-xplore-v1",
    profileId: a?.id ?? n.profileId,
    seriesType: o,
    phase: i,
    count: Math.max(1, Math.min(32, Math.round(Number(e?.count ?? n.count ?? a?.count ?? 8)))),
    rolloff: cu(Number(e?.rolloff ?? n.rolloff ?? 0.82), 0.35, 2.25),
    registerFold: aDe(e?.registerFold, n.registerFold ?? "balanced"),
    detailDensity: cu(Number(e?.detailDensity ?? n.detailDensity ?? 0.62), 0.2, 1),
    detailMode: oDe(e?.detailMode, n.detailMode ?? "balanced"),
    updatedAt: typeof e?.updatedAt == "number" ? e.updatedAt : n.updatedAt,
    source: e?.source ?? n.source ?? "default"
  };
}
function tU(e, t) {
  const n = vB(t.profileId) ? mc(t.profileId) : null;
  return oi(
    {
      ...e,
      ...t,
      seriesType: t.seriesType ?? n?.seriesType ?? e.seriesType,
      phase: t.phase ?? n?.phase ?? e.phase,
      updatedAt: Date.now(),
      source: t.source ?? "user"
    },
    e
  );
}
function NM(e, t) {
  const n = e?.presetId;
  if (vB(n)) {
    const r = mc(n);
    return oi(
      {
        profileId: r.id,
        seriesType: r.seriesType,
        phase: r.phase,
        count: r.count,
        source: "legacy-migration"
      },
      t
    );
  }
  return oi(null, t);
}
function lDe(e) {
  switch (e) {
    case "compact":
      return { min: 0.25, max: 6 };
    case "open":
      return { min: 0.125, max: 16 };
    case "balanced":
    default:
      return { min: 0.125, max: 12 };
  }
}
function cDe(e, t) {
  const { min: n, max: r } = lDe(t),
    a = e < 0 ? Math.PI : 0;
  let o = Math.abs(Number.isFinite(e) && e !== 0 ? e : 1),
    i = 0;
  for (; o > r;) ((o /= 2), (i += 1));
  for (; o < n;) ((o *= 2), (i -= 1));
  return { rawRatio: e, renderRatio: o, foldOctaves: i, phaseOffset: a };
}
function uDe(e) {
  const t = Math.max(0.001, e.sine + e.triangle + e.sawtooth + e.square);
  return {
    sine: e.sine / t,
    triangle: e.triangle / t,
    sawtooth: e.sawtooth / t,
    square: e.square / t
  };
}
function dDe(e) {
  const t = [
    ["sine", e.sine],
    ["triangle", e.triangle],
    ["sawtooth", e.sawtooth],
    ["square", e.square]
  ];
  return (t.sort((n, r) => r[1] - n[1]), t[0]?.[0] ?? "sine");
}
function RR(e) {
  const t = MR(e.synthLab),
    n = oi(e.harmonicXplore),
    r = ZQ(n.count, n.seriesType, n.phase),
    a = cu(n.detailMode === "dense" ? Math.max(n.detailDensity, 0.86) : n.detailDensity, 0.2, 1),
    o = uDe(t),
    i = dDe(o),
    s = r.map((g) => cDe(g, n.registerFold)),
    l = cu(n.rolloff, 0.35, 2.25),
    c = s.map((g, y) => {
      const x = 1 / Math.pow(y + 1, l),
        A = g.renderRatio < 1 ? 1.18 : 1,
        M = g.renderRatio > 10 ? 0.88 : 1;
      return x * A * M;
    }),
    d = Math.max(
      0.001,
      c.reduce((g, y) => g + y, 0)
    ),
    p = t.outputGain * (0.78 + t.overtone * 0.18) * (1 + t.drive * 0.2),
    f = s.map((g, y) => ({
      index: y,
      rawRatio: _n(g.rawRatio),
      renderRatio: _n(g.renderRatio),
      foldOctaves: g.foldOctaves,
      gain: cu((c[y] / d) * p, 0.002, 0.36),
      phaseOffset: g.phaseOffset,
      detune: cu(
        (n.phase === "phaseDown" ? -1 : 1) * t.detuneCents * (y / Math.max(1, s.length - 1)) * 0.62,
        -120,
        120
      ),
      waveMix: o,
      dominantType: i
    })),
    b = {
      version: "carrier-integral-harmonic-xplore-render-config-v1",
      timbrePresetId: e.synthLab.presetId,
      params: t,
      harmonicXplore: n,
      partials: f.map((g) => ({
        rawRatio: g.rawRatio,
        renderRatio: g.renderRatio,
        gain: _n(g.gain),
        detune: _n(g.detune),
        waveMix: g.waveMix,
        dominantType: g.dominantType
      }))
    };
  return {
    version: "carrier-integral-harmonic-xplore-render-config-v1",
    configHash: da(Ti(b)),
    timbrePresetId: e.synthLab.presetId,
    harmonicProfileId: n.profileId,
    seriesType: n.seriesType,
    phase: n.phase,
    count: n.count,
    rolloff: n.rolloff,
    registerFold: n.registerFold,
    detailDensity: a,
    detailMode: n.detailMode,
    rawSeries: r.map((g) => _n(g)),
    renderSeries: f.map((g) => g.renderRatio),
    partials: f,
    estimatedVoiceCost: Math.max(1, Math.round((e.carrierVoiceCount ?? 6) * f.length))
  };
}
const mDe = [
  ["sine", "sine", 1, 0],
  ["triangle", "triangle", 0.96, -1.5],
  ["sawtooth", "sawtooth", 0.82, 2],
  ["square", "square", 0.78, -2.25]
];
function pDe(e) {
  const t = mDe
    .map(([r, a, o, i]) => {
      const s = cu(e.waveMix[a], 0, 1);
      return {
        type: r,
        amount: s,
        oscillator: {
          type: r,
          gain: e.gain * s * o,
          freqMul: e.renderRatio,
          detune: e.detune + i * s
        }
      };
    })
    .filter((r) => r.amount > 1e-4 && r.oscillator.gain > 8e-4);
  if (t.length === 0)
    return [{ type: e.dominantType, gain: e.gain, freqMul: e.renderRatio, detune: e.detune }];
  const n = Math.max(
    0.001,
    t.reduce((r, a) => r + a.oscillator.gain, 0)
  );
  return t.map((r) => ({ ...r.oscillator, gain: r.oscillator.gain * (e.gain / n) }));
}
function nU(e, t = 32) {
  const n = Math.max(1, Math.min(32, Math.round(t))),
    r = e.map((o) => pDe(o).sort((i, s) => cu(s.gain, 0, 1) - cu(i.gain, 0, 1))),
    a = [];
  for (const o of r) {
    const i = o[0];
    if (i && (a.push(i), a.length >= n)) return a;
  }
  for (let o = 1; a.length < n; o += 1) {
    let i = !1;
    for (const s of r) {
      const l = s[o];
      if (l && (a.push(l), (i = !0), a.length >= n)) return a;
    }
    if (!i) break;
  }
  return a;
}
function rU(e) {
  const t = oi(e),
    n = mc(t.profileId),
    r = t.detailMode === "dense" ? "dense" : `Details ${_n(t.detailDensity)}`;
  return `${n?.label ?? t.seriesType} · ${t.count} Harmonics · ${t.registerFold} · ${r} · Roll-off ${_n(t.rolloff)}`;
}
function aU() {
  return KQ();
}
function oU() {
  return JQ();
}
function iU() {
  return wR();
}
function hDe(e) {
  return {
    setCarrierIntegralSelection: (t) => {
      __f333Stop();
      e((n) => ({
        ...__f333Idle(),
        sourcePreviewMode: "forge",
        carrierIntegralSelection: $Q(n.carrierIntegralSelection, t)
      }));
    },
    resetCarrierIntegralSelection: () => e({ carrierIntegralSelection: aU() }),
    setCarrierIntegralSynthLab: (t) => {
      __f333Stop();
      return e((n) => ({
        ...__f333Idle(),
        carrierIntegralSynthLab: Rg(
          {
            ...n.carrierIntegralSynthLab,
            ...t,
            paramsPatch:
              t.paramsPatch !== void 0
                ? { ...t.paramsPatch }
                : { ...n.carrierIntegralSynthLab.paramsPatch },
            updatedAt: Date.now(),
            source: t.source ?? "user"
          },
          n.carrierIntegralSynthLab
        )
      }));
    },
    resetCarrierIntegralSynthLab: () => e({ carrierIntegralSynthLab: oU() }),
    setCarrierIntegralHarmonicXplore: (t) =>
      e((n) => ({ carrierIntegralHarmonicXplore: tU(n.carrierIntegralHarmonicXplore, t) })),
    resetCarrierIntegralHarmonicXplore: () => e({ carrierIntegralHarmonicXplore: iU() })
  };
}
function fDe() {
  return {
    brushSize: 6,
    intensity: 0.4,
    hardness: 0.3,
    numHarmonics: 5,
    harmonicDecay: 0.6,
    formantVowel: "a",
    sprayDensity: 0.3,
    eraseMode: !1,
    grainSize: 0.5,
    morphMode: "push"
  };
}
function qa(e) {
  const t = fDe();
  switch (e) {
    case "harmonicBrush":
      return {
        ...t,
        brushSize: 2,
        intensity: 0.55,
        hardness: 0.45,
        numHarmonics: 5,
        harmonicDecay: 0.58
      };
    case "noiseBrush":
      return { ...t, brushSize: 10, intensity: 0.28, hardness: 0.2, grainSize: 0.18 };
    case "spray":
      return { ...t, brushSize: 18, intensity: 0.3, sprayDensity: 0.3, grainSize: 0.32 };
    case "formant":
      return { ...t, brushSize: 12, intensity: 0.45, formantVowel: "a" };
    case "stamp":
      return { ...t, brushSize: 24, intensity: 0.5 };
    case "morph":
      return {
        ...t,
        brushSize: 80,
        intensity: 0.8,
        hardness: 0.2,
        grainSize: 0.5,
        morphMode: "push"
      };
    case "hardBrush":
      return { ...t, brushSize: 5, intensity: 0.48, hardness: 1 };
    case "line":
      return { ...t, brushSize: 4, intensity: 0.42, hardness: 0.55 };
    case "smudge":
      return { ...t, brushSize: 18, intensity: 0.45, hardness: 0.38, grainSize: 0.5 };
    case "dodgeBurn":
      return { ...t, brushSize: 14, intensity: 0.32, hardness: 0.45, grainSize: 0.5 };
    case "blurSharpen":
      return { ...t, brushSize: 16, intensity: 0.35, hardness: 0.4, grainSize: 0.5 };
    case "delaySmear":
      return { ...t, brushSize: 12, intensity: 0.36, hardness: 0.42, grainSize: 0.55 };
    case "threshold":
      return { ...t, brushSize: 18, intensity: 0.35, hardness: 0.65, grainSize: 0.5 };
    case "sourceTrace":
      return { ...t, brushSize: 26, intensity: 0.42, hardness: 0.5, grainSize: 0.52 };
    case "brush":
    default:
      return t;
  }
}
function AB() {
  return {
    brush: qa("brush"),
    hardBrush: qa("hardBrush"),
    line: qa("line"),
    harmonicBrush: qa("harmonicBrush"),
    noiseBrush: qa("noiseBrush"),
    spray: qa("spray"),
    formant: qa("formant"),
    stamp: qa("stamp"),
    morph: qa("morph"),
    smudge: qa("smudge"),
    dodgeBurn: qa("dodgeBurn"),
    blurSharpen: qa("blurSharpen"),
    delaySmear: qa("delaySmear"),
    threshold: qa("threshold"),
    sourceTrace: qa("sourceTrace")
  };
}
function qr(e, t) {
  return { ...qa(e), ...(t ?? {}) };
}
function CR(e) {
  const t = AB();
  return {
    brush: qr("brush", e?.brush ?? t.brush),
    hardBrush: qr("hardBrush", e?.hardBrush ?? t.hardBrush),
    line: qr("line", e?.line ?? t.line),
    harmonicBrush: qr("harmonicBrush", e?.harmonicBrush ?? t.harmonicBrush),
    noiseBrush: qr("noiseBrush", e?.noiseBrush ?? t.noiseBrush),
    spray: qr("spray", e?.spray ?? t.spray),
    formant: qr("formant", e?.formant ?? t.formant),
    stamp: qr("stamp", e?.stamp ?? t.stamp),
    morph: qr("morph", e?.morph ?? t.morph),
    smudge: qr("smudge", e?.smudge ?? t.smudge),
    dodgeBurn: qr("dodgeBurn", e?.dodgeBurn ?? t.dodgeBurn),
    blurSharpen: qr("blurSharpen", e?.blurSharpen ?? t.blurSharpen),
    delaySmear: qr("delaySmear", e?.delaySmear ?? t.delaySmear),
    threshold: qr("threshold", e?.threshold ?? t.threshold),
    sourceTrace: qr("sourceTrace", e?.sourceTrace ?? t.sourceTrace)
  };
}
function gDe(e) {
  return CR(e);
}
function bDe(e) {
  return {
    carrierDetune: __forgeDetuneAmount(e.spectralData.carrierDetune),
    fractaliaInstrument:
      typeof __xenFractaliaColdSnapshot === "function"
        ? __xenFractaliaColdSnapshot()
        : __Fractalia.snapshot(),
    emiliaInstrument: __Emilia.snapshot(),
    forgeVoices: __ForgeVoices.snapshot(),
    richTransfer:
      typeof __ForgePassageImplant !== "undefined" ? __ForgePassageImplant.snapshot() : null,
    donorWorkbench: __f342ProjectState(e),
    version: "spectral-forge-project-v1",
    routingContractVersion: 1,
    melodicCarrier: __f333ReadCarrier(e.spectralData),
    bodySnapshot: ys().captureSnapshot(),
    activeTool: e.activeTool,
    toolProfiles: gDe(e.toolProfiles),
    spectralSnapshot: e.spectralData.cloneData(),
    materialExport: { ...e.materialExport, guideMarkers: [...e.materialExport.guideMarkers] },
    viewPort: { ...e.viewPort },
    synthMode: e.synthMode,
    waveformMix: { ...e.waveformMix },
    colorMapName: e.colorMapName,
    showGrainLayer: e.showGrainLayer,
    logScale: e.logScale,
    stampTransform: {
      scaleX: e.stampScaleX,
      scaleY: e.stampScaleY,
      rotation: e.stampRotation,
      flipX: e.stampFlipX,
      flipY: e.stampFlipY
    },
    sourceMeta: e.sourceAsset
      ? {
          kind: "audio",
          fileName: e.sourceAsset.fileName,
          originalDuration: e.sourceAsset.originalDuration,
          sampleRate: e.sourceAsset.sampleRate,
          importStartSec: e.sourceAsset.importStartSec,
          importDurationSec: e.sourceAsset.importDurationSec
        }
      : null,
    carrierIntegralSelection: F0(e.carrierIntegralSelection),
    carrierIntegralSynthLab: Rg(e.carrierIntegralSynthLab),
    carrierIntegralHarmonicXplore: oi(e.carrierIntegralHarmonicXplore)
  };
}
function yDe(set, get, input) {
  const prepared = __ForgeProjectSnapshot.prepare(input, get()),
    n = prepared.snapshot;
  // Fractalia persists before applying its recipe. A storage error therefore
  // leaves the current workspace and transport intact.
  if (
    n.fractaliaInstrument != null ||
    (typeof __xenLazyRuntime !== "undefined" &&
      __xenLazyRuntime.isLoaded("chunk", "forge-fractalia"))
  )
    __Fractalia.loadProject(n.fractaliaInstrument ?? null);
  __f333Stop();
  __Emilia.loadProject(n.emiliaInstrument ?? null);
  __ForgeVoices.loadProject(n.forgeVoices ?? null);
  if (typeof __ForgePassageImplant !== "undefined")
    __ForgePassageImplant.loadProject(n.richTransfer ?? null);
  const grid = get().spectralData;
  grid.restoreData(n.spectralSnapshot);
  grid.melodicCarrier = n.melodicCarrier ?? null;
  grid.carrierDetune = __forgeDetuneAmount(n.carrierDetune);
  Object.assign(ys(), prepared.body);
  set((state) => ({
    ...prepared.fields,
    synthMode: n.synthMode,
    waveformMix: { ...n.waveformMix },
    colorMapName: n.colorMapName,
    showGrainLayer: n.showGrainLayer,
    logScale: n.logScale,
    stampScaleX: n.stampTransform?.scaleX ?? 1,
    stampScaleY: n.stampTransform?.scaleY ?? 1,
    stampRotation: n.stampTransform?.rotation ?? 0,
    stampFlipX: n.stampTransform?.flipX ?? false,
    stampFlipY: n.stampTransform?.flipY ?? false,
    ...__f333Idle(),
    melodicCarrier: n.melodicCarrier ?? null,
    sourceAsset: null,
    sourceAssetContext: "none",
    sourcePreviewMode: "forge",
    lastCommitDomain: "none",
    forge3EditTarget: "linked_body",
    renderVersion: state.renderVersion + 1,
    audioBufferDirty: true
  }));
  if (!__F341Workbench.isProjectRestore()) void __f342RestoreProject(n.donorWorkbench);
}
function SDe(e, t) {
  return { createProjectSnapshot: () => bDe(t()), loadProjectSnapshot: (n) => yDe(e, t, n) };
}
function vDe(e, t, n = {}) {
  const r = e.height,
    a = e.width;
  switch (t) {
    case "overtones": {
      const o = n.harmonics ?? 6,
        i = n.decay ?? 0.5,
        s = e.cloneData(),
        l = a * r,
        c = s.subarray(0, l);
      for (let d = 0; d < a; d++)
        for (let p = 0; p < r; p++) {
          const f = e.get(d, p);
          if (f < 0.05) continue;
          const b = 1 - p / r,
            g = 20 * Math.pow(1e3, b);
          for (let y = 2; y <= o + 1; y++) {
            const x = g * y;
            if (x > 2e4) break;
            const A = Math.log(x / 20) / Math.log(1e3),
              M = Math.round((1 - A) * r);
            if (M < 0 || M >= r) continue;
            const v = M * a + d;
            c[v] = Math.min(1, c[v] + f * Math.pow(i, y - 1));
          }
        }
      e.restoreData(s);
      break;
    }
    case "intervals": {
      const i =
          Number.isFinite(n.ratio) && n.ratio > 0
            ? n.ratio
            : Number.isFinite(n.cents)
              ? Math.pow(2, n.cents / 1200)
              : Math.pow(2, (n.semitones ?? 7) / 12),
        s = n.amount ?? 0.7,
        l = e.cloneData(),
        c = a * r,
        d = l.subarray(0, c);
      for (let p = 0; p < a; p++)
        for (let f = 0; f < r; f++) {
          const b = e.get(p, f);
          if (b < 0.05) continue;
          const g = 1 - f / r,
            x = 20 * Math.pow(1e3, g) * i;
          if (x < 20 || x > 2e4) continue;
          const A = Math.log(x / 20) / Math.log(1e3),
            M = Math.round((1 - A) * r);
          if (M < 0 || M >= r) continue;
          const v = M * a + p;
          d[v] = Math.min(1, d[v] + b * s);
        }
      e.restoreData(l);
      break;
    }
    case "inharmonic": {
      const o = n.partials ?? 5,
        i = n.spread ?? 1.4,
        s = n.decay ?? 0.5,
        l = e.cloneData(),
        c = a * r,
        d = l.subarray(0, c);
      for (let p = 0; p < a; p++)
        for (let f = 0; f < r; f++) {
          const b = e.get(p, f);
          if (b < 0.05) continue;
          const g = 1 - f / r,
            y = 20 * Math.pow(1e3, g);
          for (let x = 2; x <= o + 1; x++) {
            const A = y * Math.pow(x, i);
            if (A > 2e4) break;
            const M = Math.log(A / 20) / Math.log(1e3),
              v = Math.round((1 - M) * r);
            if (v < 0 || v >= r) continue;
            const w = v * a + p;
            d[w] = Math.min(1, d[w] + b * Math.pow(s, x - 1));
          }
        }
      e.restoreData(l);
      break;
    }
    case "spectralBlur": {
      const o = n.radius ?? 3,
        i = e.cloneData(),
        s = a * r,
        l = i.subarray(0, s);
      for (let c = 0; c < a; c++)
        for (let d = 0; d < r; d++) {
          let p = 0,
            f = 0;
          for (let b = -o; b <= o; b++)
            for (let g = -o; g <= o; g++) {
              const y = c + b,
                x = d + g;
              y >= 0 && y < a && x >= 0 && x < r && ((p += e.get(y, x)), f++);
            }
          l[d * a + c] = p / f;
        }
      e.restoreData(i);
      break;
    }
  }
}
function ADe(e, t) {
  return {
    applyHarmonizer: (n, r = {}) => {
      const { spectralData: a } = t();
      (t().pushUndo(), vDe(a, n, r), e((o) => nNe(o)));
    }
  };
}
function Ks(e) {
  return Math.max(0, Math.min(1, e));
}
function TO(e) {
  const t = Ks(e);
  return t * t * (3 - 2 * t);
}
class xDe {
  width = 0;
  height = 0;
  bodyMass = new Float32Array(0);
  sourceTime = new Float32Array(0);
  sourceBand = new Float32Array(0);
  sourceWeight = new Float32Array(0);
  bodyBias = new Float32Array(0);
  airBias = new Float32Array(0);
  impactBias = new Float32Array(0);
  traceBias = new Float32Array(0);
  initialized = !1;
  sourceSignature = "none";
  stampMeta = null;
  resize(t, n) {
    (this.width === t && this.height === n && this.bodyMass.length === t * n) ||
      ((this.width = t),
      (this.height = n),
      (this.bodyMass = new Float32Array(t * n)),
      (this.sourceTime = new Float32Array(t * n)),
      (this.sourceBand = new Float32Array(t * n)),
      (this.sourceWeight = new Float32Array(t * n)),
      (this.bodyBias = new Float32Array(t * n)),
      (this.airBias = new Float32Array(t * n)),
      (this.impactBias = new Float32Array(t * n)),
      (this.traceBias = new Float32Array(t * n)));
  }
  clear() {
    ((this.width = 0),
      (this.height = 0),
      (this.bodyMass = new Float32Array(0)),
      (this.sourceTime = new Float32Array(0)),
      (this.sourceBand = new Float32Array(0)),
      (this.sourceWeight = new Float32Array(0)),
      (this.bodyBias = new Float32Array(0)),
      (this.airBias = new Float32Array(0)),
      (this.impactBias = new Float32Array(0)),
      (this.traceBias = new Float32Array(0)),
      (this.initialized = !1),
      (this.sourceSignature = "none"),
      (this.stampMeta = null));
  }
  getIndex(t, n) {
    return n * this.width + t;
  }
  sampleBilinear(t, n, r, a, o, i = 0) {
    if (a < 0 || a >= n || o < 0 || o >= r) return i;
    const s = Math.floor(a),
      l = Math.floor(o),
      c = Math.min(s + 1, n - 1),
      d = Math.min(l + 1, r - 1),
      p = a - s,
      f = o - l,
      b = t[l * n + s] ?? i,
      g = t[l * n + c] ?? i,
      y = t[d * n + s] ?? i,
      x = t[d * n + c] ?? i;
    return b * (1 - p) * (1 - f) + g * p * (1 - f) + y * (1 - p) * f + x * p * f;
  }
  buildSignature(t, n) {
    return t
      ? `${t.fileName}:${t.originalDuration}:${t.importStartSec}:${t.importDurationSec}:${n.width}x${n.height}`
      : `none:${n.width}x${n.height}`;
  }
  computeDefaultCellState(t, n, r) {
    const a = t / Math.max(1, this.width - 1),
      o = n / Math.max(1, this.height - 1),
      i = TO((o - 0.2) / 0.8),
      s = TO((0.82 - o) / 0.82);
    return {
      xNorm: a,
      yNorm: o,
      bodyBias: Ks(i * (0.45 + r * 0.55)),
      airBias: Ks(s * (0.35 + r * 0.65)),
      impactBias: Ks(r * 0.15),
      traceBias: r > 0.01 ? 0.06 : 0
    };
  }
  reseedCellFromSpectralData(t, n, r, a = "reseed") {
    const o = this.getIndex(n, r),
      i = t.get(n, r),
      s = this.computeDefaultCellState(n, r, i);
    if (
      ((this.bodyMass[o] = i),
      (this.sourceTime[o] = s.xNorm),
      (this.sourceBand[o] = s.yNorm),
      i <= 0.0025)
    ) {
      ((this.sourceWeight[o] = 0),
        (this.bodyBias[o] = 0),
        (this.airBias[o] = 0),
        (this.impactBias[o] = 0),
        (this.traceBias[o] = 0));
      return;
    }
    if (a === "preserve") {
      ((this.sourceWeight[o] = Math.max(i, this.sourceWeight[o] * 0.9)),
        (this.bodyBias[o] = Math.max(s.bodyBias, this.bodyBias[o] * 0.8)),
        (this.airBias[o] = Math.max(s.airBias, this.airBias[o] * 0.8)),
        (this.impactBias[o] = Math.max(s.impactBias, this.impactBias[o] * 0.7)),
        (this.traceBias[o] = Math.min(this.traceBias[o], Math.max(s.traceBias, i * 0.18))));
      return;
    }
    ((this.sourceWeight[o] = Ks(i)),
      (this.bodyBias[o] = s.bodyBias),
      (this.airBias[o] = s.airBias),
      (this.impactBias[o] = s.impactBias),
      (this.traceBias[o] = s.traceBias));
  }
  ensureInitialized(t, n) {
    const r = this.buildSignature(n, t);
    (!this.initialized ||
      this.width !== t.width ||
      this.height !== t.height ||
      r !== this.sourceSignature) &&
      this.seedFromSpectralData(t, n);
  }
  seedFromSpectralData(t, n) {
    this.resize(t.width, t.height);
    const r = n?.analysisCache?.transientEnvelope;
    for (let a = 0; a < this.height; a++)
      for (let o = 0; o < this.width; o++) {
        const i = this.getIndex(o, a),
          s = t.get(o, a),
          l = this.computeDefaultCellState(o, a, s),
          c = r
            ? (r[Math.max(0, Math.min(r.length - 1, Math.round(l.xNorm * (r.length - 1))))] ?? 0)
            : 0;
        ((this.bodyMass[i] = s),
          (this.sourceTime[i] = l.xNorm),
          (this.sourceBand[i] = l.yNorm),
          (this.sourceWeight[i] = s > 0.002 ? 1 : 0),
          (this.bodyBias[i] = l.bodyBias),
          (this.airBias[i] = l.airBias),
          (this.impactBias[i] = Ks(c * 0.85 + s * 0.15)),
          (this.traceBias[i] = s > 0.01 ? 0.14 : 0));
      }
    ((this.initialized = !0), (this.sourceSignature = this.buildSignature(n, t)));
  }
  syncRegionFromSpectralData(t, n, r, a, o = "reseed") {
    if (!this.initialized) return;
    const i = Math.max(1, Math.ceil(a + 2)),
      s = Math.max(0, n - i),
      l = Math.min(this.width - 1, n + i),
      c = Math.max(0, r - i),
      d = Math.min(this.height - 1, r + i);
    for (let p = c; p <= d; p++)
      for (let f = s; f <= l; f++) this.reseedCellFromSpectralData(t, f, p, o);
  }
  scrubSilentRegionFromSpectralData(t, n, r, a) {
    this.syncRegionFromSpectralData(t, n, r, a, "preserve");
  }
  captureStampMeta(t, n, r, a) {
    if (!this.initialized || r <= 0 || a <= 0) {
      this.stampMeta = null;
      return;
    }
    const o = new Float32Array(r * a),
      i = new Float32Array(r * a),
      s = new Float32Array(r * a),
      l = new Float32Array(r * a),
      c = new Float32Array(r * a),
      d = new Float32Array(r * a),
      p = new Float32Array(r * a),
      f = new Float32Array(r * a);
    for (let b = 0; b < a; b++)
      for (let g = 0; g < r; g++) {
        const y = t + g,
          x = n + b,
          A = b * r + g;
        if (y < 0 || y >= this.width || x < 0 || x >= this.height) continue;
        const M = this.getIndex(y, x);
        ((o[A] = this.bodyMass[M]),
          (i[A] = this.sourceTime[M]),
          (s[A] = this.sourceBand[M]),
          (l[A] = this.sourceWeight[M]),
          (c[A] = this.bodyBias[M]),
          (d[A] = this.airBias[M]),
          (p[A] = this.impactBias[M]),
          (f[A] = this.traceBias[M]));
      }
    this.stampMeta = {
      width: r,
      height: a,
      bodyMass: o,
      sourceTime: i,
      sourceBand: s,
      sourceWeight: l,
      bodyBias: c,
      airBias: d,
      impactBias: p,
      traceBias: f
    };
  }
  excavateCapturedRegion(t, n, r, a) {
    if (this.initialized)
      for (let o = 0; o < a; o++)
        for (let i = 0; i < r; i++) {
          const s = t + i,
            l = n + o;
          if (s < 0 || s >= this.width || l < 0 || l >= this.height) continue;
          const c = this.getIndex(s, l);
          ((this.bodyMass[c] *= 0.72),
            (this.sourceWeight[c] = Math.max(this.sourceWeight[c], 0.42)),
            (this.traceBias[c] = Math.min(1, this.traceBias[c] + 0.25)));
        }
  }
  pasteCapturedStampMetadata(t, n, r, a, o, i, s = {}) {
    if (!this.stampMeta) {
      this.syncRegionFromSpectralData(t, r, a, Math.max(n.width, n.height) * 0.6);
      return;
    }
    const l = {
        scaleX: s.scaleX ?? 1,
        scaleY: s.scaleY ?? 1,
        rotation: s.rotation ?? 0,
        flipX: s.flipX ?? !1,
        flipY: s.flipY ?? !1
      },
      c = Math.cos(l.rotation),
      d = Math.sin(l.rotation),
      p = (n.width * Math.abs(l.scaleX)) / 2,
      f = (n.height * Math.abs(l.scaleY)) / 2,
      b = Math.max(1, Math.ceil(Math.abs(p * c) + Math.abs(f * d))),
      g = Math.max(1, Math.ceil(Math.abs(p * d) + Math.abs(f * c))),
      y = b * 2,
      x = g * 2,
      A = Math.floor(y / 2),
      M = Math.floor(x / 2),
      v = Math.max(0.05, Math.abs(l.scaleX)),
      w = Math.max(0.05, Math.abs(l.scaleY)),
      R = l.flipX ? -1 : 1,
      k = l.flipY ? -1 : 1,
      I = Math.cos(-l.rotation),
      E = Math.sin(-l.rotation),
      F = n.width / 2,
      L = n.height / 2,
      B = this.stampMeta;
    for (let O = 0; O < x; O++)
      for (let T = 0; T < y; T++) {
        const _ = T - A,
          G = O - M,
          j = _ / v,
          N = G / w,
          W = R * j,
          V = k * N,
          U = W * I - V * E,
          H = W * E + V * I,
          q = U + F,
          K = H + L,
          Y = t.sampleStampTransformed(n, _, G, l).amp;
        if (Y <= 0.001) continue;
        const J = r - A + T,
          Z = a - M + O;
        if (J < 0 || J >= this.width || Z < 0 || Z >= this.height) continue;
        const te = this.getIndex(J, Z),
          X = Ks(Y * o),
          Q = this.sampleBilinear(B.bodyMass, B.width, B.height, q, K, 0),
          ne = this.sampleBilinear(
            B.sourceTime,
            B.width,
            B.height,
            q,
            K,
            J / Math.max(1, this.width - 1)
          ),
          ee = this.sampleBilinear(
            B.sourceBand,
            B.width,
            B.height,
            q,
            K,
            Z / Math.max(1, this.height - 1)
          ),
          ie = this.sampleBilinear(B.sourceWeight, B.width, B.height, q, K, 0.25),
          de = this.sampleBilinear(B.bodyBias, B.width, B.height, q, K, 0.5),
          oe = this.sampleBilinear(B.airBias, B.width, B.height, q, K, 0.5),
          ue = this.sampleBilinear(B.impactBias, B.width, B.height, q, K, 0.3),
          fe = this.sampleBilinear(B.traceBias, B.width, B.height, q, K, 0.3);
        i
          ? ((this.bodyMass[te] *= 1 - X),
            (this.sourceWeight[te] = Math.max(this.sourceWeight[te] * (1 - X * 0.35), 0.08)),
            (this.traceBias[te] = Math.min(1, this.traceBias[te] + X * 0.25)))
          : ((this.bodyMass[te] = Math.max(this.bodyMass[te], Q * X)),
            (this.sourceTime[te] = this.sourceTime[te] * (1 - X) + ne * X),
            (this.sourceBand[te] = this.sourceBand[te] * (1 - X) + ee * X),
            (this.sourceWeight[te] = Math.min(1, this.sourceWeight[te] * (1 - X * 0.4) + ie * X)),
            (this.bodyBias[te] = this.bodyBias[te] * (1 - X * 0.5) + de * X * 0.5),
            (this.airBias[te] = this.airBias[te] * (1 - X * 0.5) + oe * X * 0.5),
            (this.impactBias[te] = this.impactBias[te] * (1 - X * 0.5) + ue * X * 0.5),
            (this.traceBias[te] = Math.max(this.traceBias[te], fe * X)));
      }
  }
  applySteinmetz(t, n, r, a, o, i, s) {
    if (!this.initialized) return;
    const l = Math.max(1, Math.ceil(a));
    for (let c = -l; c <= l; c++)
      for (let d = -l; d <= l; d++) {
        const p = Math.sqrt(d * d + c * c);
        if (p > a) continue;
        const f = n + d,
          b = r + c;
        if (f < 0 || f >= this.width || b < 0 || b >= this.height) continue;
        const g = this.getIndex(f, b),
          y = Math.pow(1 - p / Math.max(1, a), 2),
          x = t.get(f, b),
          A = 0.65 + this.bodyBias[g] * 0.55;
        if (i) {
          const M = o * y * A,
            v = x * Math.max(0, 1 - M);
          (t.set(f, b, v),
            t.setGrain(f, b, t.getGrain(f, b) * (1 - y * 0.25) + s * 0.25 * y),
            (this.bodyMass[g] = Math.max(this.bodyMass[g] * 0.88, v)),
            (this.sourceWeight[g] = Math.max(this.sourceWeight[g] * 0.95, v > 0.01 ? 0.22 : 0.08)),
            (this.traceBias[g] = Math.min(1, this.traceBias[g] + y * 0.18)));
        } else {
          const v = Math.max(this.bodyMass[g], x) * o * y * (0.35 + this.sourceWeight[g] * 0.65),
            w = Math.min(1, x + v * A);
          (t.set(f, b, w),
            t.setGrain(f, b, t.getGrain(f, b) * (1 - y * 0.3) + s * 0.3 * y),
            (this.bodyMass[g] = Math.max(this.bodyMass[g], w)),
            (this.sourceWeight[g] = Math.min(1, this.sourceWeight[g] + y * 0.08)));
        }
      }
  }
  applyMorph(t, n, r, a, o, i, s, l) {
    if (!this.initialized) return;
    const c = Math.max(2, Math.ceil(a)),
      d = Math.max(0, n - c - 2),
      p = Math.max(0, r - c - 2),
      f = Math.min(this.width - 1, n + c + 2),
      b = Math.min(this.height - 1, r + c + 2),
      g = f - d + 1,
      y = b - p + 1,
      sz = g * y;
    let sc = this._morphScratch;
    if (!sc || sc.cap < sz) {
      sc = {
        cap: sz,
        x: new Float32Array(sz),
        A: new Float32Array(sz),
        M: new Float32Array(sz),
        v: new Float32Array(sz),
        w: new Float32Array(sz),
        R: new Float32Array(sz),
        k: new Float32Array(sz),
        I: new Float32Array(sz),
        E: new Float32Array(sz),
        F: new Float32Array(sz)
      };
      this._morphScratch = sc;
    }
    const { x, A, M, v, w, R, k, I, E, F } = sc,
      W = this.width,
      invWm1 = 1 / Math.max(1, W - 1),
      invHm1 = 1 / Math.max(1, this.height - 1),
      tD = t.data,
      tG = t.grainData,
      bM = this.bodyMass,
      sT = this.sourceTime,
      sB = this.sourceBand,
      sW = this.sourceWeight,
      bB = this.bodyBias,
      aB = this.airBias,
      iB = this.impactBias,
      tB = this.traceBias;
    for (let B = 0; B < y; B++) {
      const sr = (p + B) * W + d,
        dr = B * g;
      for (let O = 0; O < g; O++) {
        const G = sr + O,
          j = dr + O;
        x[j] = tD[G];
        A[j] = tG[G];
        M[j] = bM[G];
        v[j] = sT[G];
        w[j] = sB[G];
        R[j] = sW[G];
        k[j] = bB[G];
        I[j] = aB[G];
        E[j] = iB[G];
        F[j] = tB[G];
      }
    }
    const L = Ks(o),
      a2 = a * a,
      invA = 1 / Math.max(1, a),
      gm1 = g - 1,
      ym1 = y - 1;
    for (let B = 0; B < y; B++) {
      const _ = p + B,
        j = _ - r,
        j2 = j * j,
        dstRow = _ * W;
      for (let O = 0; O < g; O++) {
        const T = d + O,
          G = T - n,
          d2 = G * G + j2;
        if (d2 > a2) continue;
        const Wf = 1 - Math.sqrt(d2) * invA,
          V = Wf * Wf;
        let U = O,
          H = B;
        if (i === "push") ((U = O - s * L * V), (H = B - l * L * V));
        else if (i === "pinch" || i === "bloat") {
          const K = i === "pinch" ? 1 + L * V * 0.9 : 1 - L * V * 0.6,
            Y = Math.max(0.15, K);
          ((U = G * Y + n - d), (H = j * Y + r - p));
        } else {
          const Y = (i === "twirlCW" ? -1 : 1) * L * V * 1.5,
            J = Math.cos(-Y),
            Z = Math.sin(-Y);
          ((U = G * J - j * Z + n - d), (H = G * Z + j * J + r - p));
        }
        const q = dstRow + T;
        if (U >= 0 && U < g && H >= 0 && H < y) {
          const sx = U | 0,
            sy = H | 0,
            sx1 = sx < gm1 ? sx + 1 : gm1,
            sy1 = sy < ym1 ? sy + 1 : ym1,
            fx = U - sx,
            fy = H - sy,
            w00 = (1 - fx) * (1 - fy),
            w10 = fx * (1 - fy),
            w01 = (1 - fx) * fy,
            w11 = fx * fy,
            r0 = sy * g,
            r1 = sy1 * g,
            i00 = r0 + sx,
            i10 = r0 + sx1,
            i01 = r1 + sx,
            i11 = r1 + sx1;
          const xv = x[i00] * w00 + x[i10] * w10 + x[i01] * w01 + x[i11] * w11,
            av = A[i00] * w00 + A[i10] * w10 + A[i01] * w01 + A[i11] * w11;
          tD[q] = xv < 0 ? 0 : xv > 1 ? 1 : xv;
          tG[q] = av < 0 ? 0 : av > 1 ? 1 : av;
          bM[q] = M[i00] * w00 + M[i10] * w10 + M[i01] * w01 + M[i11] * w11;
          sT[q] = v[i00] * w00 + v[i10] * w10 + v[i01] * w01 + v[i11] * w11;
          sB[q] = w[i00] * w00 + w[i10] * w10 + w[i01] * w01 + w[i11] * w11;
          sW[q] = R[i00] * w00 + R[i10] * w10 + R[i01] * w01 + R[i11] * w11;
          bB[q] = k[i00] * w00 + k[i10] * w10 + k[i01] * w01 + k[i11] * w11;
          aB[q] = I[i00] * w00 + I[i10] * w10 + I[i01] * w01 + I[i11] * w11;
          iB[q] = E[i00] * w00 + E[i10] * w10 + E[i01] * w01 + E[i11] * w11;
          tB[q] = F[i00] * w00 + F[i10] * w10 + F[i01] * w01 + F[i11] * w11;
        } else {
          tD[q] = 0;
          tG[q] = 0.5;
          bM[q] = 0;
          sT[q] = T * invWm1;
          sB[q] = _ * invHm1;
          sW[q] = 0;
          bB[q] = 0.5;
          aB[q] = 0.5;
          iB[q] = 0.2;
          tB[q] = 0.2;
        }
      }
    }
    this.scrubSilentRegionFromSpectralData(t, n, r, a + 2);
  }
  applySourceTraceMetadata(t, n, r, a, o, i, s, l) {
    if (!this.initialized) return;
    const c = n.analysisCache;
    if (!c) return;
    const d = c.data,
      p = c.width,
      f = c.height,
      b = c.transientEnvelope,
      g = Math.max(1, Math.ceil(o)),
      y = (p - 1) / Math.max(1, this.width - 1),
      x = (f - 1) / Math.max(1, this.height - 1),
      A = (r / Math.max(1, this.width - 1)) * (p - 1);
    let M = 0,
      v = 0;
    const w = Math.max(1, Math.round(o * y * 1.8));
    for (let E = Math.max(0, Math.floor(A - w)); E <= Math.min(p - 1, Math.ceil(A + w)); E++) {
      const L = 0.7 + (b ? (b[E] ?? 0) : 0) * 0.9;
      for (let B = 0; B < f; B++) {
        const O = d[B * p + E] ?? 0;
        if (O <= 0.002) continue;
        const T = O * L;
        ((M += B * T), (v += T));
      }
    }
    const k = ((v > 1e-6 ? M / v : f * 0.5) / Math.max(1, f - 1)) * Math.max(1, this.height - 1),
      I = a - k;
    for (let E = -g; E <= g; E++)
      for (let F = -g; F <= g; F++) {
        const L = Math.sqrt(F * F + E * E);
        if (L > o) continue;
        const B = r + F,
          O = a + E;
        if (B < 0 || B >= this.width || O < 0 || O >= this.height) continue;
        const T = this.getIndex(B, O),
          _ = s >= 1 ? 1 : Math.exp(-((L / Math.max(1, o)) ** 2 / (2 * (1 - s * 0.88) * 0.18))),
          G = A + F * y * (0.75 + s * 0.7),
          j = (O - I) * x,
          N = b ? (b[Math.max(0, Math.min(p - 1, Math.round(G)))] ?? 0) : 0,
          W = 1 - Math.max(0, Math.min(1, j / Math.max(1, f - 1))),
          V = Ks(i * (0.25 + 0.75 * _));
        l
          ? ((this.sourceWeight[T] = Math.max(0, this.sourceWeight[T] * (1 - V * 0.8))),
            (this.traceBias[T] = Math.min(1, this.traceBias[T] + V * 0.2)))
          : ((this.sourceTime[T] = this.sourceTime[T] * (1 - V) + Ks(G / Math.max(1, p - 1)) * V),
            (this.sourceBand[T] = this.sourceBand[T] * (1 - V) + Ks(j / Math.max(1, f - 1)) * V),
            (this.sourceWeight[T] = Math.min(1, this.sourceWeight[T] + V * (0.5 + N * 0.4))),
            (this.traceBias[T] = Math.min(1, this.traceBias[T] + V * 0.35)),
            (this.impactBias[T] = this.impactBias[T] * (1 - V * 0.5) + N * V * 0.5),
            (this.airBias[T] = this.airBias[T] * (1 - V * 0.35) + W * V * 0.35),
            (this.bodyBias[T] = this.bodyBias[T] * (1 - V * 0.35) + (1 - W) * V * 0.35),
            (this.bodyMass[T] = Math.max(this.bodyMass[T], t.get(B, O))));
      }
  }
  captureSnapshot() {
    const t = (n) =>
      n
        ? {
            width: n.width,
            height: n.height,
            bodyMass: n.bodyMass.slice(),
            sourceTime: n.sourceTime.slice(),
            sourceBand: n.sourceBand.slice(),
            sourceWeight: n.sourceWeight.slice(),
            bodyBias: n.bodyBias.slice(),
            airBias: n.airBias.slice(),
            impactBias: n.impactBias.slice(),
            traceBias: n.traceBias.slice()
          }
        : null;
    return {
      width: this.width,
      height: this.height,
      bodyMass: this.bodyMass.slice(),
      sourceTime: this.sourceTime.slice(),
      sourceBand: this.sourceBand.slice(),
      sourceWeight: this.sourceWeight.slice(),
      bodyBias: this.bodyBias.slice(),
      airBias: this.airBias.slice(),
      impactBias: this.impactBias.slice(),
      traceBias: this.traceBias.slice(),
      initialized: this.initialized,
      sourceSignature: this.sourceSignature,
      stampMeta: t(this.stampMeta)
    };
  }
  restoreSnapshot(t) {
    ((this.width = t.width),
      (this.height = t.height),
      (this.bodyMass = t.bodyMass.slice()),
      (this.sourceTime = t.sourceTime.slice()),
      (this.sourceBand = t.sourceBand.slice()),
      (this.sourceWeight = t.sourceWeight.slice()),
      (this.bodyBias = t.bodyBias.slice()),
      (this.airBias = t.airBias.slice()),
      (this.impactBias = t.impactBias.slice()),
      (this.traceBias = t.traceBias.slice()),
      (this.initialized = t.initialized),
      (this.sourceSignature = t.sourceSignature),
      (this.stampMeta = t.stampMeta
        ? {
            width: t.stampMeta.width,
            height: t.stampMeta.height,
            bodyMass: t.stampMeta.bodyMass.slice(),
            sourceTime: t.stampMeta.sourceTime.slice(),
            sourceBand: t.stampMeta.sourceBand.slice(),
            sourceWeight: t.stampMeta.sourceWeight.slice(),
            bodyBias: t.stampMeta.bodyBias.slice(),
            airBias: t.stampMeta.airBias.slice(),
            impactBias: t.stampMeta.impactBias.slice(),
            traceBias: t.stampMeta.traceBias.slice()
          }
        : null));
  }
  describeCell(t, n) {
    if (!this.initialized || t < 0 || t >= this.width || n < 0 || n >= this.height) return null;
    const r = this.getIndex(t, n),
      a = this.bodyBias[r],
      o = this.airBias[r],
      i = this.impactBias[r],
      s = this.traceBias[r];
    let l = "body",
      c = a;
    return (
      o > c && ((c = o), (l = "air")),
      i > c && ((c = i), (l = "impact")),
      s > c && (l = "trace"),
      {
        sourceWeight: this.sourceWeight[r],
        sourceTime: this.sourceTime[r],
        sourceBand: this.sourceBand[r],
        classLabel: l
      }
    );
  }
  getSummary(t) {
    if (!this.initialized || this.width !== t.width || this.height !== t.height)
      return { activeCells: 0, avgSourceWeight: 0, avgTrace: 0, latentCells: 0 };
    let n = 0,
      r = 0,
      a = 0,
      o = 0;
    for (let i = 0; i < this.bodyMass.length; i++)
      this.bodyMass[i] > 0.01
        ? (n++, (a += this.sourceWeight[i]), (o += this.traceBias[i]))
        : this.sourceWeight[i] > 0.2 && r++;
    return {
      activeCells: n,
      avgSourceWeight: n ? a / n : 0,
      avgTrace: n ? o / n : 0,
      latentCells: r
    };
  }
}
