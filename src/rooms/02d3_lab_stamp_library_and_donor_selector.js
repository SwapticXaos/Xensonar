function UGe(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
}
function KGe(/** @type {ImageData} */ e, t, n, r, /** @type {number[]} */ a, /** @type {number} */ o) {
  for (let i = 0; i < r; i += 1)
    for (let s = 0; s < n; s += 1) {
      const l = UGe(t[i * n + s] ?? 0);
      if (l <= 1e-4) continue;
      const c = (i * n + s) * 4,
        d = l * o;
      ((e.data[c] = Math.min(255, e.data[c] + a[0] * d)),
        (e.data[c + 1] = Math.min(255, e.data[c + 1] + a[1] * d)),
        (e.data[c + 2] = Math.min(255, e.data[c + 2] + a[2] * d)),
        (e.data[c + 3] = 255));
    }
}
function $Ge(/** @type {string} */ e) {
  switch (e) {
    case "carrierTrace":
      return "Figure";
    case "ordered":
      return "Overtones";
    case "body":
      return "Resonance";
    case "residual":
      return "Noise";
    case "transient":
      return "Attack";
    case "composite":
      return "Overall";
  }
}
function XGe(e) {
  switch (e) {
    case "ready":
      return "ready";
    case "building":
      return "building";
    case "error":
      return "Error";
    case "missing":
    default:
      return "missing";
  }
}
function Zb(e, t = 2) {
  return Number.isFinite(e) ? e.toFixed(t) : "—";
}
function YGe({
  embodimentField: e,
  embodimentStatus: t,
  embodimentMessage: n,
  embodimentLayersVisibility: r,
  v2ValidationReport: a = /** @type {Record<string, any> | null} */ (null),
  fieldMode: o = "legacy",
  previewAvailable: i,
  previewPhase: s = "idle",
  previewError: l,
  validationBusy: c,
  onToggleLayer: d,
  onPlayPreview: p,
  onRunValidation: f,
  onDownloadValidationReport: b,
  onDownloadValidationBundle: g,
  onSendToMaterialspur: y,
  materialspurSendBusy: x = !1,
  materialspurEntryLabel: A = null
}) {
  const M = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    v = o === "carrier_donor_v2",
    w = v && !!(i ?? e),
    R = s === "rendering" || s === "playing",
    k =
      s === "rendering"
        ? "Cancel Rendering"
        : s === "playing"
          ? "Stop"
          : s === "error"
            ? "Listen Again"
            : "Listen to Body",
    I = w && !!y,
    E = P.useMemo(() => {
      if (!e) return [];
      const F = [
        { key: "carrierTrace", field: e.carrierTrace, color: [180, 210, 255], scale: 0.85 },
        { key: "ordered", field: e.orderedField, color: [86, 243, 255], scale: 0.9 },
        { key: "body", field: e.bodyField, color: [162, 92, 255], scale: 0.8 },
        { key: "residual", field: e.residualField, color: [255, 177, 71], scale: 0.7 },
        { key: "transient", field: e.transientField, color: [255, 245, 112], scale: 0.95 }
      ];
      return (
        r.composite &&
          F.unshift({
            key: "composite",
            field: e.compositeField,
            color: [245, 245, 255],
            scale: 0.35
          }),
        F.filter((L) => r[L.key])
      );
    }, [e, r]);
  return (
    P.useEffect(() => {
      const F = M.current;
      if (!F) return;
      const L = F.getContext("2d");
      if (!L) return;
      if (
        (L.clearRect(0, 0, F.width, F.height),
        (L.fillStyle = "#020617"),
        L.fillRect(0, 0, F.width, F.height),
        !e)
      ) {
        ((L.fillStyle = "rgba(148, 163, 184, 0.7)"),
          (L.font = "13px monospace"),
          L.fillText("No embodiment space has been built yet.", 18, 26));
        return;
      }
      const B = L.createImageData(e.width, e.height);
      for (const O of E) KGe(B, O.field, e.width, e.height, O.color, O.scale);
      L.putImageData(B, 0, 0);
    }, [e, E]),
    u.jsxs("section", {
      className:
        "rounded-xl border border-neutral-800 bg-neutral-950/70 p-3 text-xs text-neutral-300 [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-cyan-300",
      "aria-label": "Sound Body",
      children: [
        u.jsxs("div", {
          className: "flex flex-wrap items-start justify-between gap-3",
          children: [
            u.jsxs("div", {
              className: "space-y-1",
              children: [
                u.jsx("div", {
                  className: "font-mono uppercase tracking-[0.2em] text-neutral-500",
                  children: "Sound Body"
                }),
                u.jsx("div", {
                  className: "text-sm text-neutral-100",
                  children: "Timbre follows your figure."
                }),
                u.jsx("div", {
                  className: "max-w-4xl text-neutral-400",
                  children:
                    "The layers show the prepared material distribution. Preview them for sound comparison."
                })
              ]
            }),
            u.jsxs("div", {
              className:
                "rounded border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-[11px] text-neutral-300",
              children: [
                u.jsx("div", { role: "status", children: XGe(t) }),
                u.jsx("div", { className: "mt-1 text-neutral-500", children: n })
              ]
            })
          ]
        }),
        u.jsxs("div", {
          className: "mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]",
          children: [
            u.jsxs("div", {
              className: "space-y-2",
              children: [
                u.jsx("canvas", {
                  ref: M,
                  width: e?.width ?? 640,
                  height: e?.height ?? 192,
                  className: "w-full rounded border border-neutral-800 bg-black",
                  role: "img",
                  "aria-label": "Material distribution along the painted figure"
                }),
                u.jsx("div", {
                  className: "flex flex-wrap gap-2 text-[11px]",
                  children: [
                    "carrierTrace",
                    "ordered",
                    "body",
                    "residual",
                    "transient",
                    "composite"
                  ].map((F) =>
                    u.jsx(
                      "button",
                      {
                        type: "button",
                        onClick: () => d(F),
                        "aria-pressed": r[F],
                        className: `rounded border px-2 py-1 ${r[F] ? "border-cyan-700 bg-cyan-950/25 text-cyan-100" : "border-neutral-700 text-neutral-400 hover:bg-neutral-900"}`,
                        children: $Ge(F)
                      },
                      F
                    )
                  )
                })
              ]
            }),
            u.jsxs("div", {
              className: "space-y-3",
              children: [
                u.jsxs("div", {
                  className: "space-y-2",
                  children: [
                    u.jsx("button", {
                      type: "button",
                      disabled: !w && !R,
                      "aria-pressed": R,
                      onClick: p,
                      className: `rounded border px-3 py-2 text-left ${w ? "border-cyan-600/70 bg-cyan-950/30 text-cyan-100 hover:bg-cyan-950/45" : "border-neutral-700 text-neutral-400 opacity-50"}`,
                      children: k
                    }),
                    l && u.jsx("div", { role: "alert", className: "text-amber-200", children: l }),
                    u.jsx("button", {
                      type: "button",
                      disabled: !I || x,
                      onClick: y,
                      className: `rounded border px-3 py-2 text-left ${I ? "border-violet-600/70 bg-violet-950/30 text-violet-100 hover:bg-violet-950/45" : "border-neutral-700 text-neutral-400 opacity-50"}`,
                      children: x ? "Material Track is being built …" : "Send to Material Track"
                    }),
                    A
                      ? u.jsxs("div", {
                          className:
                            "rounded border border-violet-800/50 bg-violet-950/20 px-3 py-2 text-[11px] text-violet-100",
                          children: ["Sent:", A]
                        })
                      : null
                  ]
                }),
                u.jsxs("details", {
                  className: "rounded border border-neutral-800 p-2",
                  children: [
                    u.jsx("summary", {
                      className: "cursor-pointer py-1 text-neutral-300",
                      children: "Analysis and Comparison"
                    }),
                    u.jsx("button", {
                      type: "button",
                      disabled: !w || c,
                      onClick: f,
                      className: `rounded border px-3 py-2 text-left ${w ? "border-amber-600/70 bg-amber-950/30 text-amber-100 hover:bg-amber-950/45" : "border-neutral-700 text-neutral-400 opacity-50"}`,
                      children: c ? "Validation running …" : "Inspect Sound Body"
                    }),
                    u.jsxs("div", {
                      className: "grid gap-2 sm:grid-cols-2",
                      children: [
                        u.jsx("button", {
                          type: "button",
                          disabled: !w,
                          onClick: b,
                          className: `rounded border px-3 py-2 text-left ${w ? "border-sky-700/70 bg-sky-950/30 text-sky-100 hover:bg-sky-950/45" : "border-neutral-700 text-neutral-400 opacity-50"}`,
                          children: "Load Inspection Report"
                        }),
                        u.jsx("button", {
                          type: "button",
                          disabled: !w || c,
                          onClick: g,
                          className: `rounded border px-3 py-2 text-left ${w ? "border-indigo-700/70 bg-indigo-950/30 text-indigo-100 hover:bg-indigo-950/45" : "border-neutral-700 text-neutral-400 opacity-50"}`,
                          children: "Load Comparison WAV"
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className:
                        "rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-400",
                      children: [
                        u.jsx("div", {
                          className: "uppercase tracking-[0.2em] text-neutral-500",
                          children: "Material Image"
                        }),
                        v && e
                          ? u.jsxs(u.Fragment, {
                              children: [
                                u.jsxs("div", {
                                  className: "mt-1 text-neutral-100",
                                  children: [
                                    e.width,
                                    " × ",
                                    e.height,
                                    " ·",
                                    " ",
                                    e.durationSec.toFixed(2),
                                    "s"
                                  ]
                                }),
                                u.jsxs("div", {
                                  className: "mt-1",
                                  children: ["Signature: ", e.builtFromSignature]
                                })
                              ]
                            })
                          : u.jsx("div", {
                              className: "mt-1",
                              children: "No material image prepared yet."
                            })
                      ]
                    }),
                    u.jsxs("div", {
                      className:
                        "rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-400",
                      children: [
                        u.jsx("div", {
                          className: "uppercase tracking-[0.2em] text-neutral-500",
                          children: "Measurements"
                        }),
                        a
                          ? u.jsxs(u.Fragment, {
                              children: [
                                u.jsx("div", {
                                  className: "mt-1 text-neutral-100",
                                  children: a.summaryLine
                                }),
                                u.jsxs("div", {
                                  className: "mt-1",
                                  children: [
                                    "Energy ",
                                    Zb(a.metrics.renderRms, 4),
                                    " RMS · Peak ",
                                    Zb(a.metrics.renderPeak, 3)
                                  ]
                                }),
                                u.jsxs("div", {
                                  className: "mt-1",
                                  children: [
                                    "Presence",
                                    " ",
                                    Zb(a.metrics.presenceActiveColumnRatio),
                                    " ",
                                    "→ Skeleton",
                                    " ",
                                    Zb(a.metrics.skeletonActiveColumnRatio),
                                    " ",
                                    "→ Binding",
                                    " ",
                                    Zb(a.metrics.bindingActiveColumnRatio)
                                  ]
                                }),
                                u.jsxs("div", {
                                  className: "mt-1",
                                  children: [
                                    "Anchor: ",
                                    a.metrics.anchorCount,
                                    " · Atlas Cells",
                                    " ",
                                    a.metrics.donorAtlasCellCount,
                                    " · Bindings",
                                    " ",
                                    a.metrics.bindingCount,
                                    " · Allocation",
                                    " ",
                                    a.metrics.materialAllocationCount
                                  ]
                                }),
                                u.jsxs("div", {
                                  className: "mt-1",
                                  children: [
                                    "Mode ",
                                    a.loopMetadata.donorUseMode,
                                    " · Material Track",
                                    " ",
                                    a.loopMetadata.materialspurEligibility.mode,
                                    " ",
                                    "· Root Follow",
                                    " ",
                                    a.loopMetadata.rootFollowEligibility.mode
                                  ]
                                }),
                                u.jsx("div", {
                                  className: "mt-2 space-y-1",
                                  children: a.checks.map((F) =>
                                    u.jsxs(
                                      "div",
                                      {
                                        className: `rounded border px-2 py-1 ${F.passed ? "border-emerald-800/70 bg-emerald-950/25 text-emerald-100" : F.severity === "fail" ? "border-rose-800/70 bg-rose-950/25 text-rose-100" : "border-amber-800/70 bg-amber-950/25 text-amber-100"}`,
                                        children: [
                                          u.jsx("div", {
                                            className: "font-medium",
                                            children: F.label
                                          }),
                                          u.jsx("div", {
                                            className: "mt-0.5 text-[10px]",
                                            children: F.detail
                                          })
                                        ]
                                      },
                                      F.id
                                    )
                                  )
                                }),
                                a.warnings.length
                                  ? u.jsxs("div", {
                                      className:
                                        "mt-2 rounded border border-amber-800/70 bg-amber-950/25 px-2 py-1 text-amber-100",
                                      children: [
                                        u.jsx("div", {
                                          className: "font-medium",
                                          children: "Warnings"
                                        }),
                                        u.jsx("div", {
                                          className: "mt-0.5 space-y-0.5 text-[10px]",
                                          children: a.warnings.map((F, L) =>
                                            u.jsxs("div", { children: ["• ", F] }, L)
                                          )
                                        })
                                      ]
                                    })
                                  : null
                              ]
                            })
                          : u.jsx("div", {
                              className: "mt-1",
                              children:
                                "No inspection yet. Measurements help with troubleshooting; they do not judge musical quality."
                            })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  );
}
function JGe({
  bars: e,
  guideSegments: t,
  backLabel: n,
  showImageImport: r,
  onBarsChange: a,
  onGuideSegmentsChange: o,
  onBack: i,
  onOpenImageImport: s,
  showStationNav: __showStations = false
}) {
  return u.jsxs("div", {
    className:
      "flex flex-wrap items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-950/70 px-3 py-2 text-xs [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-cyan-300",
    "data-xensonar-spectralforge-functional-header": "true",
    children: [
      u.jsxs("div", {
        className: __showStations
          ? "flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2 lg:w-auto lg:flex-1"
          : "flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1",
        "aria-label": "Workflow",
        children: [
          u.jsx("span", { className: "font-semibold text-neutral-100", children: "SpectralForge" }),
          __showStations
            ? u.jsx("nav", {
                "aria-label": "Spectral Forge Stations",
                children: u.jsx("ol", {
                  className: "flex flex-wrap items-center gap-1 text-[11px]",
                  children: [
                    ["draw", "Draw"],
                    ["material", "Sound Material"],
                    ["listen", "Listen"],
                    ["output", "Output"]
                  ].map(([id, label], idx) =>
                    u.jsx(
                      "li",
                      {
                        children: u.jsxs("button", {
                          type: "button",
                          className:
                            "rounded border border-neutral-700 bg-neutral-900/70 px-2 py-1 text-neutral-300 hover:border-cyan-600 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-300",
                          onClick: () =>
                            document
                              .getElementById("spectralforge-station-" + id)
                              ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                          children: [
                            u.jsx("span", {
                              "aria-hidden": "true",
                              className: "mr-1 text-violet-400",
                              children: idx + 1
                            }),
                            label
                          ]
                        })
                      },
                      id
                    )
                  )
                })
              })
            : u.jsx("ol", {
                className: "flex flex-wrap items-center gap-1 text-[10px] text-neutral-400",
                children: ["Draw", "Sound Material", "Listen", "Output"].map((l, c) =>
                  u.jsxs(
                    "li",
                    {
                      className: "flex items-center gap-1",
                      children: [
                        u.jsx("span", {
                          "aria-hidden": "true",
                          className: "text-violet-400",
                          children: c + 1
                        }),
                        l,
                        c < 3 &&
                          u.jsx("span", {
                            "aria-hidden": "true",
                            className: "px-1 text-neutral-600",
                            children: "→"
                          })
                      ]
                    },
                    l
                  )
                )
              })
        ]
      }),
      u.jsx(Z_, {
        label: "Bars",
        value: e,
        min: 1,
        max: __xenMaxPatternBars,
        onChange: (l) => a(J_(l, 1, __xenMaxPatternBars, e))
      }),
      u.jsx(Z_, {
        label: "Counts / Bar",
        value: t,
        min: 1,
        max: 16,
        onChange: (l) => o(J_(l, 1, 16, t))
      }),
      u.jsx("button", {
        type: "button",
        onClick: i,
        className: "border border-neutral-700 px-3 py-1.5 text-neutral-300 hover:bg-neutral-900",
        children: n
      }),
      r
        ? u.jsx("button", {
            type: "button",
            onClick: s,
            className:
              "border border-fuchsia-700 bg-fuchsia-950/35 px-3 py-1.5 text-fuchsia-100 hover:bg-fuchsia-900/35",
            title: "Open dedicated image import for SpectralForge",
            children: "Import Image"
          })
        : null
    ]
  });
}
function ZGe(/** @type {string} */ e, /** @type {string} */ t) {
  return (
    e
      .trim()
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || t
  );
}
async function eHe(/** @type {Xen.Props<'spectralData' | 'waveformMix'>} */ e) {
  const { payload: t } = e,
    n = t.selection.fineLoopRange.durationSec;
  if (!(n > 0)) throw new Error("There is no valid raw excerpt yet.");
  if (n > 5.001)
    throw new Error(`Raw sample for Melodic Loop is limited to 5.0 s · current ${n.toFixed(2)}s.`);
  const r = await cS({
      transferMode: "source-direct",
      spectralData: e.spectralData,
      synthMode: e.synthMode,
      waveformMix: e.waveformMix,
      rawSourceAsset: t.source.sourceAsset,
      selectionStartSec: t.selection.fineLoopRange.startSec,
      selectionDurationSec: t.selection.fineLoopRange.durationSec,
      sourceView: e.sourceView ?? "energy",
      activeWorkspace: e.activeWorkspace ?? "wave-material",
      destructiveProfile: e.destructiveProfile ?? null,
      warpProfile: e.warpProfile ?? null
    }),
    a = (t.exportTitle?.trim() || t.source.label.replace(/\.[^.]+$/, "") || "raw-sample").trim(),
    o = `${ZGe(Wp(a), "raw-sample")}.wav`;
  return xS(o, r.blob);
}
function GHe(e) {
  try {
    return new Date(e).toLocaleString();
  } catch {
    return String(e);
  }
}
function HHe(/** @type {boolean} */ e, t = "cyan") {
  return e
    ? t === "cyan"
      ? "border-cyan-600/70 bg-cyan-950/20"
      : "border-neutral-600/70 bg-neutral-900/50"
    : "border-neutral-800 bg-neutral-950/40";
}
function VHe(e, /** @type {string} */ t, n = t) {
  return `${e} ${e === 1 ? t : n}`;
}
function qHe(e) {
  return GHe(e);
}
function QHe(e) {
  return VHe(e, "Stamp");
}
function UHe(/** @type {boolean} */ e) {
  return e ? "▲" : "▼";
}
function KHe(/** @type {boolean} */ e) {
  return e ? "Sent ✓" : "Send Stamp as Sample to Melodic Loop";
}
function $He(e) {
  return `Current stamp in tool: ${e.width}×${e.height} · can be saved directly.`;
}
function XHe(e) {
  return `${e.width}×${e.height} · modified ${qHe(e.updatedAt)}`;
}
function YHe(/** @type {boolean} */ e) {
  return HHe(e);
}
function __CustomStampLibrary({ onSendStampAsMelodicSample: e }) {
  const t = pe((L) => L.stampData),
    n = pe((L) => L.setStampData),
    r = pe((L) => L.setStampPhase),
    a = pe((L) => L.setActiveTool),
    o = pe((L) => L.resetStampTransform),
    i = dB((L) => L.entries),
    [s, l] = P.useState(null),
    [c, d] = P.useState("custom-stamp"),
    [p, f] = P.useState(!0),
    [b, g] = P.useState(!1),
    [y, x] = P.useState(!1),
    [A, M] = P.useState(/** @type {string | null} */ (null)),
    v = P.useMemo(() => i.find((L) => L.id === s) ?? null, [i, s]);
  (P.useEffect(() => {
    v && d(v.name);
  }, [v]),
    P.useEffect(() => {
      !s && i.length > 0 && l(i[0].id);
    }, [i, s]),
    P.useEffect(() => {
      if (!y) return;
      const L = window.setTimeout(() => x(!1), 1400);
      return () => window.clearTimeout(L);
    }, [y]));
  const w = async (L) => {
      (g(!0), M(null));
      try {
        await L();
      } catch (B) {
        M(B instanceof Error ? B.message : "Stamp library failed");
      } finally {
        g(!1);
      }
    },
    R = () => {
      v &&
        (a("stamp"),
        n({
          width: v.stamp.width,
          height: v.stamp.height,
          data: v.stamp.data.slice(),
          grainData: v.stamp.grainData.slice()
        }),
        o(),
        r("stamping"));
    },
    k = () =>
      w(async () => {
        if (!t) throw new Error("There is currently no stamp to save");
        const L = await fE({ name: c, stamp: t });
        (l(L.id), d(L.name));
      }),
    I = () =>
      w(async () => {
        if (!t) throw new Error("There is currently no stamp to save");
        const L = await fE({ id: s ?? void 0, name: c, stamp: t });
        (l(L.id), d(L.name));
      }),
    E = () =>
      w(async () => {
        s && (await aQ(s), l(null));
      }),
    F = () =>
      w(async () => {
        if (!t) throw new Error("There is currently no stamp to send");
        if (!e) throw new Error("The Melodic Loop sample route is not available here");
        (await e({ name: c, stampData: t }), x(!0));
      });
  return u.jsxs("section", {
    className: "space-y-2 rounded border border-neutral-800 bg-black/20 p-2",
    "data-xensonar-custom-stamp-library-collapsible": "true",
    "data-xensonar-custom-stamp-library-expanded": p ? "true" : "false",
    children: [
      u.jsxs("button", {
        type: "button",
        onClick: () => f((L) => !L),
        className: "flex w-full items-center justify-between gap-2 text-left",
        "aria-expanded": p,
        children: [
          u.jsx("div", {
            children: u.jsx("div", {
              className: "text-[11px] uppercase tracking-[0.2em] text-neutral-500",
              children: "Custom Stamps"
            })
          }),
          u.jsxs("div", {
            className: "flex items-center gap-2 text-[10px] text-cyan-300",
            children: [
              u.jsx("span", { children: QHe(i.length) }),
              u.jsx("span", {
                className: "rounded border border-neutral-700 px-1.5 py-0.5 text-neutral-300",
                children: UHe(p)
              })
            ]
          })
        ]
      }),
      p
        ? u.jsxs("div", {
            className: "space-y-2",
            "data-xensonar-custom-stamp-library-body": "true",
            children: [
              u.jsxs("label", {
                className: "block space-y-1 text-xs text-neutral-400",
                children: [
                  u.jsx("span", {
                    className: "uppercase tracking-[0.2em] text-neutral-500",
                    children: "Stamp Name"
                  }),
                  u.jsx("input", {
                    value: c,
                    onChange: (L) => d(L.target.value),
                    className:
                      "w-full border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-100"
                  })
                ]
              }),
              u.jsxs("div", {
                className: "grid grid-cols-2 gap-2 text-xs md:grid-cols-3",
                children: [
                  u.jsx("button", {
                    type: "button",
                    disabled: b || !t,
                    onClick: () => void k(),
                    className:
                      "rounded border border-cyan-700/60 bg-cyan-950/30 px-2 py-1 text-cyan-200 hover:bg-cyan-900/30 disabled:opacity-50",
                    children: "Save Current Stamp Again"
                  }),
                  u.jsx("button", {
                    type: "button",
                    disabled: b || !t || !e,
                    onClick: () => void F(),
                    className:
                      "rounded border border-violet-700/70 bg-violet-950/30 px-2 py-1 text-violet-100 hover:bg-violet-900/30 disabled:opacity-50",
                    children: KHe(y)
                  }),
                  u.jsx("button", {
                    type: "button",
                    disabled: b || !t,
                    onClick: () => void I(),
                    className:
                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-50",
                    children: "Overwrite Selected"
                  }),
                  u.jsx("button", {
                    type: "button",
                    disabled: !v,
                    onClick: R,
                    className:
                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-50",
                    children: "Load into Stamp Tool"
                  }),
                  u.jsx("button", {
                    type: "button",
                    disabled: b || !v,
                    onClick: () => void E(),
                    className:
                      "rounded border border-red-900/70 px-2 py-1 text-red-200 hover:bg-red-950/40 disabled:opacity-50",
                    children: "Delete from Database"
                  })
                ]
              }),
              t &&
                u.jsx("div", {
                  className:
                    "rounded border border-neutral-800 bg-neutral-950/40 px-2 py-1 text-[10px] text-neutral-500",
                  children: $He(t)
                }),
              A &&
                u.jsx("div", {
                  className:
                    "rounded border border-red-900/70 bg-red-950/40 px-2 py-1 text-[11px] text-red-200",
                  children: A
                }),
              u.jsxs("div", {
                className: "max-h-72 space-y-2 overflow-y-auto pr-1",
                children: [
                  i.length === 0 &&
                    u.jsx("div", {
                      className:
                        "rounded border border-dashed border-neutral-800 px-3 py-3 text-[11px] text-neutral-500",
                      children: WHe
                    }),
                  i.map((L) => {
                    const B = L.id === s;
                    return u.jsx(
                      "button",
                      {
                        type: "button",
                        onClick: () => l(L.id),
                        className: `block w-full rounded border p-2 text-left ${YHe(B)}`,
                        children: u.jsxs("div", {
                          className: "flex items-start justify-between gap-2",
                          children: [
                            u.jsxs("div", {
                              children: [
                                u.jsx("div", {
                                  className: "text-sm text-neutral-100",
                                  children: L.name
                                }),
                                u.jsx("div", {
                                  className: "text-[10px] text-neutral-500",
                                  children: XHe(L)
                                })
                              ]
                            }),
                            u.jsx("span", {
                              className:
                                "rounded bg-neutral-900 px-1.5 py-0.5 text-[9px] text-neutral-400",
                              children: "Forge Only"
                            })
                          ]
                        })
                      },
                      L.id
                    );
                  })
                ]
              })
            ]
          })
        : null
    ]
  });
}
function __f35645PresetItems(allRecipes, /** @type {number} */ group) {
  const family = (id) => (id.endsWith("-original") ? id.slice(0, -9) : id);
  const paired = (item) => __f35645PairedMethods.includes(family(item.id));
  if (group === 0)
    return allRecipes.filter(paired).sort((a, b) => {
      const i =
        __f35645PairedMethods.indexOf(family(a.id)) - __f35645PairedMethods.indexOf(family(b.id));
      return i || Number(!a.id.endsWith("-original")) - Number(!b.id.endsWith("-original"));
    });
  if (group === 2) return allRecipes.filter((item) => item.id.startsWith("user-"));
  return allRecipes.filter(
    (item) => !item.id.startsWith("user-") && !paired(item) && item.values?.engine === "spectral"
  );
}
const __forgePhrasePaths = [
  ["flow", "Flow", "Travel through the donor once across the whole figure."],
  ["lock", "Lock", "Line up donor attacks with the start of each phrase."],
  ["reply", "Reply", "Use donor events in reverse order. Each event plays forward."]
];
const __forgePhraseControls = [
  ["phrasePulse", "Pulse", "Follow the donor’s swells, accents and quiet moments."],
  ["phraseAttack", "Attack", "Keep the unpitched edge of each donor attack."],
  ["phraseBend", "Bend", "Let local donor pitch movement bend the carrier notes."],
  [
    "gestaltIdentity",
    "Resonance",
    "Protect the original resonances of the donor as the melody changes."
  ]
];
const __forgePhraseGrids = [
  ["off", "Off", "Keep exact painted carrier frequencies."],
  ["grid", "Live Grid", "Snap carrier voices to the active Live Room tuning grid."],
  [
    "triad",
    "+Triad",
    "Snap to Live Room Grid and harmonize each voice into a triad sharing the donor clock."
  ],
  [
    "seventh",
    "+7th",
    "Snap to Live Room Grid and harmonize each voice into a seventh chord sharing the donor clock."
  ]
];
// Uses canonical null-safe __forgeRichActive(params) from src/forge/rich_transfer/00_passage_source.js
function __ForgeRichTransfer({ params, busy = false }) {
  const group = P.useId();
  const [liveGrid, setLiveGrid] = P.useState(() => globalThis.__XenLiveGrid?.snapshot?.() || null);
  P.useEffect(() => {
    const unsub = globalThis.__XenLiveGrid?.subscribe?.(() =>
      setLiveGrid(globalThis.__XenLiveGrid?.snapshot?.() || null)
    );
    return () => unsub?.();
  }, []);
  if (!__forgeRichActive(params)) return null;
  const path = __forgePhrasePaths.find(([id]) => id === params.phrasePath) ?? __forgePhrasePaths[1];
  const gridOpt =
    __forgePhraseGrids.find(([id]) => id === params.phraseGridLock) ?? __forgePhraseGrids[0];
  return u.jsxs("section", {
    className: "dw-phrase-studio",
    "aria-label": "Rich Transfer · Phrase",
    "data-forge-rich-transfer": "true",
    children: [
      u.jsxs("div", {
        className: "dw-card",
        children: [
          u.jsxs("div", {
            className: "dw-card-head",
            children: [
              u.jsx("span", { className: "dw-card-kicker", children: "Donor Timing Path" }),
              u.jsx("button", {
                type: "button",
                className: "dw-btn-ghost",
                disabled: busy,
                "aria-label": "Reset Rich Transfer",
                onClick: () => __F341Workbench.preset("gestalt-phrase"),
                children: "Reset Phrase"
              })
            ]
          }),
          u.jsx("div", {
            className: "dw-path-grid",
            role: "radiogroup",
            "aria-label": "Donor timing",
            "aria-describedby": group + "-hint",
            children: __forgePhrasePaths.map(([id, label, help]) => {
              const active = path[0] === id;
              return u.jsxs(
                "label",
                {
                  className: "dw-path-card" + (active ? " is-active" : ""),
                  title: help,
                  children: [
                    u.jsx("input", {
                      type: "radio",
                      name: group,
                      value: id,
                      checked: active,
                      disabled: busy,
                      "data-phrase-path": id,
                      onChange: () => __F341Workbench.patch({ phrasePath: id })
                    }),
                    u.jsxs("span", {
                      className: "dw-path-title",
                      children: [active ? "● " : "", label]
                    }),
                    u.jsx("span", { className: "dw-path-desc", children: help })
                  ]
                },
                id
              );
            })
          }),
          u.jsx("span", { id: group + "-hint", hidden: true, children: path[2] })
        ]
      }),
      u.jsxs("div", {
        className: "dw-card",
        children: [
          u.jsxs("div", {
            className: "dw-card-head",
            children: [
              u.jsx("span", {
                className: "dw-card-kicker",
                children: "Phrase Articulation & Colour"
              }),
              u.jsx("span", {
                className: "dw-card-note",
                children: "Retunes the recording along your painted figure"
              })
            ]
          }),
          u.jsx("div", {
            className: "dw-fader-grid",
            children: __forgePhraseControls.map(([key, label, help]) => {
              const value = params[key],
                percent = Math.round(value * 100) + "%";
              return u.jsxs(
                "label",
                {
                  className: "dw-fader",
                  title: help,
                  children: [
                    u.jsxs("div", {
                      className: "dw-fader-head",
                      children: [
                        u.jsx("span", { className: "dw-fader-label", children: label }),
                        u.jsx("output", {
                          className: "dw-fader-val",
                          "aria-hidden": "true",
                          children: percent
                        })
                      ]
                    }),
                    u.jsx("input", {
                      type: "range",
                      className: "dw-range",
                      min: 0,
                      max: 1,
                      step: 0.01,
                      value,
                      disabled: busy,
                      "aria-label": label,
                      "aria-valuetext": percent,
                      "aria-describedby": group + key,
                      "data-phrase-param": key,
                      onChange: (e) =>
                        __F341Workbench.patch({ [key]: Number(e.currentTarget.value) })
                    }),
                    u.jsx("span", { id: group + key, hidden: true, children: help })
                  ]
                },
                key
              );
            })
          })
        ]
      }),
      u.jsxs("div", {
        className: "dw-card",
        children: [
          u.jsxs("div", {
            className: "dw-card-head",
            children: [
              u.jsx("span", { className: "dw-card-kicker", children: "Live Grid / Chord Lock" }),
              u.jsx("span", {
                className: "dw-card-note",
                children:
                  gridOpt[0] === "off"
                    ? "Free microtonal pitch"
                    : liveGrid
                      ? liveGrid.tuningLabel
                      : "12-EDO"
              })
            ]
          }),
          u.jsx("div", {
            className: "dw-seg-row",
            role: "radiogroup",
            "aria-label": "Live Room Grid and Chord",
            "aria-describedby": group + "-grid-hint",
            children: __forgePhraseGrids.map(([id, label, help]) => {
              const active = gridOpt[0] === id;
              return u.jsxs(
                "label",
                {
                  className: "dw-seg-btn" + (active ? " is-active" : ""),
                  title: help,
                  children: [
                    u.jsx("input", {
                      type: "radio",
                      className: "dw-sr-radio",
                      name: group + "-grid",
                      value: id,
                      checked: active,
                      disabled: busy,
                      "data-phrase-grid": id,
                      onChange: () => __F341Workbench.patch({ phraseGridLock: id })
                    }),
                    u.jsx("span", { children: active ? "● " + label : label })
                  ]
                },
                id
              );
            })
          }),
          u.jsx("p", {
            className: "dw-hint",
            id: group + "-grid-hint",
            children:
              gridOpt[0] === "off"
                ? gridOpt[2]
                : liveGrid
                  ? `${liveGrid.tuningLabel} · ${liveGrid.modeLabel} (${liveGrid.allowed.length} steps · ${Math.round(liveGrid.rootHz || 220)} Hz)`
                  : gridOpt[2]
          })
        ]
      })
    ]
  });
}
function __DonorSelectorF315({ onAudition }) {
  const runtime = cU(),
    routing = P.useSyncExternalStore(
      __ForgeDonorRoutingF317.subscribe,
      __ForgeDonorRoutingF317.getSnapshot,
      __ForgeDonorRoutingF317.getSnapshot
    );
  const workbench = P.useSyncExternalStore(
    __F341Workbench.subscribe,
    __F341Workbench.getSnapshot,
    __F341Workbench.getSnapshot
  );
  const mode = __useForgeListeningMode();
  const transport = P.useSyncExternalStore(
    __ForgeTransportAccess.subscribe,
    __ForgeTransportAccess.snapshot,
    __ForgeTransportAccess.snapshot
  );
  const spectralRecipe = P.useSyncExternalStore(
    __ForgePassageImplant.subscribe,
    __ForgePassageImplant.snapshot,
    __ForgePassageImplant.snapshot
  );
  const [items, setItems] = P.useState(/** @type {import('../ts/runtime/recordStore').DonorPreset[]} */ ([])),
    [message, setMessage] = P.useState(""),
    alive = P.useRef(true);
  P.useEffect(() => {
    alive.current = true;
    let serial = 0;
    const refresh = async () => {
      const n = ++serial;
      try {
        const list = await __DonorLibraryF36.donorLibrary.list();
        if (alive.current && n === serial) setItems(list);
      } catch (error) {
        if (alive.current) setMessage("Library unavailable: " + String(error?.message ?? error));
      }
    };
    refresh();
    window.addEventListener("xensonar:donor-library-changed", refresh);
    return () => {
      alive.current = false;
      window.removeEventListener("xensonar:donor-library-changed", refresh);
    };
  }, []);
  const selected = items.some((x) => x.id === routing.draftId) ? routing.draftId : "",
    busy = routing.phase !== "idle" || runtime.phase === "analyzing";
  const isSpectral = mode.value === "rich-transfer";
  const isPhrase = !isSpectral && __forgeRichActive(workbench.config.params);
  const allRecipes = __F341Workbench.getPresets(),
    recipeId = workbench.config.preset;
  const recipeName =
    allRecipes.find((item) => item.id === recipeId)?.name ??
    (recipeId === "custom" ? "Custom" : "");
  const recipeGroups = [
    { name: "Listening modes · interpretations", items: __f35645PresetItems(allRecipes, 0) },
    { name: "Spectral Listening Modes", items: __f35645PresetItems(allRecipes, 1) },
    { name: "Custom Recipes", items: __f35645PresetItems(allRecipes, 2) }
  ];
  const applyRecipe = (/** @type {string} */ id) => {
    const item = allRecipes.find((entry) => entry.id === id);
    if (!item) return;
    if (item.variant && item.variant.sourceKey !== __F341Workbench.getConfig().sourceKey) {
      setMessage(
        "This recipe contains source-specific markings. Please load the associated donor first."
      );
      return;
    }
    setMessage("");
    if (isSpectral) __ForgeListeningMode.choose("donor", { prepare: false });
    __F341Workbench.preset(id);
  };
  const apply = async (id = selected) => {
    if (!id) return !!runtime.model;
    try {
      await new Promise((resolve, reject) => {
        const req = { id, resolve, reject, handled: false };
        window.dispatchEvent(
          new CustomEvent("xensonar:forge:apply-library-donor", { detail: req })
        );
        if (!req.handled) reject(Error("Material Intake is unavailable."));
      });
      return true;
    } catch (error) {
      if (alive.current && error?.name !== "AbortError")
        setMessage("Error: " + String(error?.message ?? error));
      return false;
    }
  };
  const hear = async (/** @type {string} */ kind) => {
    setMessage("");
    if (isSpectral && kind === "carrier") {
      if (transport.phase === "playing" || transport.phase === "rendering")
        __ForgeTransportAccess.stop();
      else __ForgeTransportAccess.activate();
      return;
    }
    try {
      const result = await onAudition?.(kind);
      if (result === false && !Vt.getSnapshot().model && runtime.phase !== "rendering") {
        const vs = Vt.getSnapshot(),
          rt = __ForgeDonorRoutingF317.getSnapshot();
        setMessage(
          "The donor could not be prepared from the current purple mask (source " +
            (vs.source ? "present" : "none") +
            ", donor " +
            (vs.model ? "ready" : "not extracted") +
            ", state " +
            (rt.phase || vs.phase || "idle") +
            "). Click again; if it stays, select the purple mask once or load a donor from the library."
        );
      }
    } catch (error) {
      setMessage(String(error?.message ?? error));
    }
  };
  const active = __ForgeDonorRoutingF317.activeId(),
    activeName =
      items.find((x) => x.id === active)?.name ??
      (runtime.model
        ? (runtime.source?.fileName ?? "Current Sound Material Selection")
        : "Current Purple Mask");
  const spectralPresetName =
    __ForgePassageImplant.presets.find((p) => p.id === spectralRecipe.preset)?.name ?? "Custom";
  const available = true;
  const spectralBusy =
    isSpectral && (transport.phase === "rendering" || transport.phase === "playing");
  const stoppable =
    busy || runtime.phase === "rendering" || runtime.phase === "playing" || spectralBusy;
  const figureRendering = isSpectral
    ? transport.phase === "rendering"
    : runtime.phase === "rendering" && runtime.auditionKind === "carrier";
  const figurePlaying = isSpectral
    ? transport.phase === "playing"
    : runtime.phase === "playing" && runtime.auditionKind === "carrier";
  const figurePercent = figureRendering
    ? Math.max(
        2,
        Math.min(
          100,
          Math.round(((isSpectral ? transport.progress : runtime.renderProgress) ?? 0) * 100)
        )
      )
    : 0;
  return u.jsxs("div", {
    "data-synth-lab-donor-library": "true",
    className: "dw-inline-panel",
    children: [
      u.jsxs("div", {
        className: "dw-inline-field",
        children: [
          u.jsx("label", {
            htmlFor: "forge-donor-presets-f317",
            className: "dw-inline-label",
            children: "Saved Donor Selection"
          }),
          u.jsx("select", {
            id: "forge-donor-presets-f317",
            "aria-label": "Select donor from library",
            value: selected,
            onChange: (event) => {
              const id = event.currentTarget.value;
              setMessage("");
              __ForgeDonorRoutingF317.setDraft(id);
              if (id) void apply(id);
            },
            className: "dw-inline-select",
            children: [
              u.jsx("option", {
                value: "",
                children: runtime.model ? "Current Sound Material Selection" : "Select donor …"
              }),
              ...items.map((item) =>
                u.jsx(
                  "option",
                  {
                    value: item.id,
                    children: (item.favorite ? "★ " : "") + item.name + " · " + item.sourceLabel
                  },
                  item.id
                )
              )
            ]
          })
        ]
      }),
      isSpectral
        ? u.jsxs("div", {
            className: "dw-inline-field",
            children: [
              u.jsx("label", {
                htmlFor: "forge-donor-spectral-presets",
                className: "dw-inline-label",
                children: "Spectral Preset"
              }),
              u.jsxs("select", {
                id: "forge-donor-spectral-presets",
                "aria-label": "Quickly select a Spectral Implant preset",
                value: spectralRecipe.preset || "custom",
                onChange: (event) => {
                  const id = event.currentTarget.value;
                  if (id && id !== "custom") __ForgePassageImplant.preset(id);
                },
                className: "dw-inline-select",
                children: [
                  ...__ForgePassageImplant.presets.map((pr) =>
                    u.jsx("option", { value: pr.id, children: pr.name }, pr.id)
                  ),
                  !spectralRecipe.preset || spectralRecipe.preset === "custom"
                    ? u.jsx("option", {
                        value: "custom",
                        disabled: true,
                        children: "Custom · Edit in Workshop"
                      })
                    : null
                ]
              })
            ]
          })
        : u.jsxs("div", {
            className: "dw-inline-field",
            children: [
              u.jsx("label", {
                htmlFor: "forge-donor-recipes-f3563",
                className: "dw-inline-label",
                children: "Saved Recipe"
              }),
              u.jsxs("select", {
                id: "forge-donor-recipes-f3563",
                "aria-label": "Quickly select a saved recipe",
                value: recipeId,
                onChange: (event) => applyRecipe(event.currentTarget.value),
                className: "dw-inline-select",
                children: [
                  ...recipeGroups.map((group) =>
                    u.jsx(
                      "optgroup",
                      {
                        label: group.name,
                        children: group.items.length
                          ? group.items.map((item) => {
                              const mismatched =
                                !!item.variant &&
                                item.variant.sourceKey !== workbench.config.sourceKey;
                              return u.jsx(
                                "option",
                                {
                                  value: item.id,
                                  disabled: mismatched,
                                  title: mismatched
                                    ? "Belongs to a different donor selection"
                                    : (item.description ?? ""),
                                  children: item.name + (mismatched ? " · other donor" : "")
                                },
                                item.id
                              );
                            })
                          : [
                              u.jsx("option", {
                                disabled: true,
                                value: "__empty_" + group.name,
                                children: "No recipes saved yet"
                              })
                            ]
                      },
                      group.name
                    )
                  ),
                  recipeId === "custom"
                    ? u.jsx("option", {
                        value: "custom",
                        disabled: true,
                        children: "Custom · Edit in Workshop"
                      })
                    : null
                ]
              })
            ]
          }),
      u.jsx("div", {
        "data-forge-active-donor": "true",
        className: "dw-inline-meta",
        children: busy
          ? routing.message
          : "Source: " +
            activeName +
            " · " +
            (isSpectral
              ? "Spectral: " + spectralPresetName
              : isPhrase
                ? "Phrase Transfer"
                : recipeName || "Custom")
      }),
      u.jsx(__F341WorkbenchEntry, {}),
      u.jsxs("div", {
        "data-forge-donor-audition-actions": "v1",
        className: "dw-inline-audition",
        children: [
          u.jsx("button", {
            type: "button",
            disabled: busy || !available,
            "aria-pressed": runtime.phase === "playing" && runtime.auditionKind === "sample",
            onClick: () => void hear("sample"),
            className: "dw-inline-btn",
            children: "Listen to Sample"
          }),
          u.jsxs("button", {
            type: "button",
            disabled: busy || !available,
            "aria-pressed": figurePlaying,
            "aria-busy": figureRendering,
            "aria-label": figureRendering
              ? "Listen to Figure with Donor · Rendering " + figurePercent + "%"
              : "Listen to Figure with Donor",
            "data-donor-figure-render-percent": figureRendering ? figurePercent : undefined,
            onClick: () => void hear("carrier"),
            className: "dw-inline-btn dw-inline-btn-primary" + (figurePlaying ? " is-playing" : ""),
            children: [
              figureRendering &&
                u.jsx("span", {
                  "aria-hidden": "true",
                  className: "dw-inline-progress",
                  style: { width: figurePercent + "%" }
                }),
              u.jsx("span", {
                className: "dw-inline-btn-text",
                children: figurePlaying
                  ? "■ Stop Figure"
                  : isSpectral
                    ? "▶ Play Spectral Implant"
                    : "▶ Listen to Figure"
              })
            ]
          }),
          stoppable &&
            u.jsx("button", {
              type: "button",
              onClick: () => {
                __ForgeDonorRoutingF317.cancel();
                __ForgeTransportAccess.stop();
              },
              className: "dw-inline-btn dw-inline-btn-stop",
              children: busy || figureRendering ? "Cancel" : "Stop"
            })
        ]
      }),
      (message ||
        (/^(?:Error|Fehler):/.test(routing.message || "") && routing.message) ||
        runtime.error) &&
        u.jsx("div", {
          role: "alert",
          className: "dw-inline-alert",
          children:
            message ||
            (/^(?:Error|Fehler):/.test(routing.message || "") ? routing.message : "") ||
            runtime.error
        })
    ]
  });
}
function ZHe({ hearingPanel: __hearingPanel = /** @type {any} */ (null), donorSelected: __donorSelected = !1 }) {
  const e = P.useMemo(() => TK(), []),
    t = pe((F) => F.carrierIntegralSelection),
    n = pe((F) => F.carrierIntegralSynthLab),
    r = pe((F) => F.carrierIntegralHarmonicXplore),
    a = pe((F) => F.setCarrierIntegralSelection),
    o = pe((F) => F.setCarrierIntegralSynthLab),
    i = pe((F) => F.setCarrierIntegralHarmonicXplore),
    s = e.machineItems.find((F) => F.id === t.machineId) ?? e.machineItems[0],
    l = s.id,
    c = e.presetsByMachine[l] ?? [],
    d = c$(l, s.bodySourceModes),
    p = ZS(t),
    f = MR(n),
    b = mc(r.profileId),
    g = RR({
      synthLab: n,
      harmonicXplore: r
    }),
    y = rU(r),
    x = eU(r.profileId),
    [A, M] = P.useState("synth"),
    [v, w] = P.useState(!1),
    [R, k] = P.useState(!0),
    [__labExpanded, __setLabExpanded] = P.useState(!1),
    __mode = __useForgeListeningMode(),
    I = (F, L) =>
      a({
        paramsPatch: {
          ...t.paramsPatch,
          [F]: L
        },
        source: "user"
      }),
    E = (F, L) =>
      o({
        paramsPatch: {
          ...n.paramsPatch,
          [F]: L
        },
        source: "user"
      });
  P.useEffect(() => {
    const open = () => {
      __setLabExpanded(true);
      M("synth");
    };
    window.addEventListener("xensonar:forge:listening-choice", open);
    return () => window.removeEventListener("xensonar:forge:listening-choice", open);
  }, []);
  const __selectedDonor = __mode.value === "donor" || __mode.value === "rich-transfer";
  return u.jsxs("section", {
    className: "rounded border border-fuchsia-900/60 bg-fuchsia-950/10 p-2",
    "data-xensonar-spectralforge-inline-synth-lab": "true",
    "data-xensonar-spectralforge-inline-synth-lab-compact": "true",
    "data-forge-merged-lab-picker": "true",
    style: {
      overflowAnchor: "none"
    },
    children: [
      __mode.error
        ? u.jsx("p", {
            role: "status",
            className: "text-xs text-amber-200",
            children: __mode.error
          })
        : null,
      __selectedDonor
        ? u.jsx("div", {
            className: "min-w-0",
            children: u.jsx(__DonorSelectorF315, {
              onAudition: (kind) => __hearingPanel?.props.onDonorProof?.(kind)
            })
          })
        : l === "fractalia-self-carrier"
          ? u.jsx(FractaliaForgeLab, {})
          : __ForgeVoices.is(l)
            ? u.jsx(ForgeVoiceLab, { engine: __ForgeVoices.engineOf(l) }, l)
            : l === "emilia-nodal-carrier"
              ? u.jsx(EmiliaForgeLab, {})
              : l === "raw-darkpsy-oscillator"
                ? u.jsx(__PureDieterControls, {})
                : __labExpanded
                  ? u.jsx(d$, {
                      auditionValueSource: "right-override",
                      compactLayout: !__labExpanded,
                      activeDeviceLayer: A,
                      setActiveDeviceLayer: M,
                      selectedMachine: l,
                      selectedProjectAvailable: !1,
                      auditionBusyKey: null,
                      selection: t,
                      setCarrierIntegralSelection: a,
                      params: p,
                      updateMachineParam: I,
                      shownBodySourceModes: d,
                      selectedPresets: c,
                      showLesartLab: v,
                      setShowLesartLab: w,
                      synthLab: n,
                      synthParams: f,
                      setCarrierIntegralSynthLab: o,
                      updateSynthParam: E,
                      showSynthLab: R,
                      setShowSynthLab: k,
                      harmonicXplore: r,
                      harmonicXploreSummary: y,
                      harmonicXploreDescriptor: x,
                      harmonicXploreProfileSummary: b?.summary,
                      harmonicXploreConfig: g,
                      updateHarmonicXplore: (F) =>
                        i({
                          ...F,
                          source: "user"
                        }),
                      onPreviewSelectedMachine: () => void __ForgeTransportAccess.toggle()
                    })
                  : u.jsx("button", {
                      type: "button",
                      onClick: () => __setLabExpanded(!0),
                      className:
                        "mt-2 w-full rounded border border-fuchsia-900/50 px-2 py-1.5 text-left text-[10px] text-fuchsia-200",
                      children: "Open controls for selected listening mode ▾"
                    }),
      u.jsx("div", {
        "data-forge-synth-snap-footer": true,
        className: "mt-3 flex items-center gap-2 border-t border-fuchsia-900/40 pt-2",
        children: u.jsxs(P.Fragment, {
          children: [u.jsx(__ForgeMiniPlay, {}), u.jsx(__ForgeDetuneControl, {})]
        })
      })
    ]
  });
}
function tVe({
  variant: e,
  sidebarTop: t,
  onOpenGestureProjectsInSpectralForge: n,
  onSendStampAsMelodicSample: r,
  hearingPanel: __hearingPanel = null,
  donorSelected: __donorSelected = !1,
  collapsed: __collapsed = !1,
  onToggle: __onToggle
}) {
  const forge = e === "forge3",
    active = __useForgeListeningMode();
  const choose = (mode) => __ForgeListeningMode.choose(mode); // Emits the original choice event and opens the same lab controls.
  return u.jsxs("aside", {
    className: __collapsed
      ? "min-w-0 self-start overflow-hidden rounded-lg border border-pink-700/70 bg-neutral-950/80 p-1 text-xs text-neutral-300"
      : "min-w-0 space-y-2 rounded-lg border border-neutral-800 bg-neutral-950/70 p-2 text-xs text-neutral-400",
    "aria-label": forge ? "Synth Lab" : "Projects and Sound Material",
    "data-xensonar-spectralforge-sidebar-compact-workbench": "true",
    children: [
      __collapsed
        ? u.jsx("button", {
            type: "button",
            onClick: __onToggle,
            "aria-label": "Expand Synth Lab",
            title: "Expand Synth Lab",
            "aria-expanded": !1,
            className: "xen-forge-lab-collapse-trigger is-collapsed",
            children:
              typeof __xenQuickCollapseArrow === "function" ? __xenQuickCollapseArrow(!0) : "<"
          })
        : null,
      u.jsxs("div", {
        style: __collapsed ? { display: "none" } : void 0,
        className: "space-y-2",
        children: [
          t,
          u.jsxs("div", {
            className: forge
              ? "f33-synth-lab-header"
              : "flex flex-wrap items-center justify-between gap-2 px-1",
            "data-forge-synth-lab-header": forge ? "true" : undefined,
            children: [
              u.jsx("h2", {
                className:
                  "inline-flex items-center gap-2 text-[12px] font-semibold text-fuchsia-100",
                children: forge
                  ? u.jsxs(P.Fragment, {
                      children: [
                        u.jsx("span", {
                          className: "shrink-0 text-[28px] leading-none",
                          style: { fontSize: "28px" },
                          "aria-hidden": "true",
                          children: "🎛️"
                        }),
                        u.jsx("span", { children: "Synth Lab" })
                      ]
                    })
                  : "Projects and Material"
              }),
              forge && __hearingPanel
                ? P.cloneElement(__hearingPanel, {
                    onPickerChange: choose,
                    selectedPicker: active.value
                  })
                : null,
              forge
                ? u.jsx("button", {
                    type: "button",
                    onClick: __onToggle,
                    "aria-label": "Collapse Synth Lab",
                    title: "Collapse Synth Lab",
                    "aria-expanded": !0,
                    className: "xen-forge-lab-collapse-trigger",
                    children:
                      typeof __xenQuickCollapseArrow === "function"
                        ? __xenQuickCollapseArrow(!1)
                        : ">"
                  })
                : null
            ]
          }),
          forge ? null : u.jsx(eVe, {}),
          forge
            ? u.jsx(ZHe, { hearingPanel: __hearingPanel, donorSelected: __donorSelected })
            : null,
          u.jsx(JHe, { onSendStampAsMelodicSample: r })
        ]
      })
    ]
  });
}
