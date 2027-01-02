/**
 * Material Forge — Hearing Mode Switcher & Donor Selection UI
 * (split from 02d_lab_workspace_and_hearing.js within js-019-xen-room-lab)
 *
 * Owns hearing mode switching (PGe, OGe, gp), donor routing panels,
 * and Material Forge workspace auxiliary view controls.
 */

function PGe(props) {
  const session = P.useSyncExternalStore(
      __F352Session.subscribe,
      __F352Session.getSnapshot,
      __F352Session.getSnapshot
    ),
    workbench = P.useSyncExternalStore(
      __F341Workbench.subscribe,
      __F341Workbench.getSnapshot,
      __F341Workbench.getSnapshot
    ),
    runtime = cU();
  return workbench.config.params.materialPilot && runtime.selected
    ? u.jsx(__F352ResultPanel, {})
    : __F33BaseProof(props);
}
function NGe(e, t) {
  return t !== e
    ? "bg-gray-800 text-gray-400 hover:bg-gray-700"
    : e === "granular"
      ? "bg-cyan-700 text-white ring-1 ring-cyan-400"
      : "bg-green-700 text-white";
}
function OGe({
  expanded: e,
  onToggle: t,
  synthMode: n,
  setSynthMode: r,
  showGrainLayer: a,
  setShowGrainLayer: o
}) {
  const i = (s) => {
    (r(s), xt.invalidateBuffer());
  };
  return u.jsxs("div", {
    className: "p-2 border-b border-gray-800",
    "data-spectral-forge-legacy-renderer-surface": "true",
    "data-spectral-forge-direct-renderer-reference-surface": "true",
    children: [
      u.jsxs("button", {
        onClick: t,
        className: "text-gray-500 font-semibold mb-1.5 w-full text-left flex items-center gap-1",
        children: [
          u.jsx("span", {
            className: `transition-transform ${e ? "rotate-90" : ""}`,
            children: "▶"
          }),
          "⚙️ Direct Renderer (Reference)"
        ]
      }),
      e &&
        u.jsxs("div", {
          className: "flex flex-col gap-2",
          children: [
            u.jsx("div", {
              className: "rounded bg-gray-800/50 p-1.5 text-[10px] leading-relaxed text-gray-500",
              children: BGe
            }),
            u.jsx("div", {
              className: "flex flex-col gap-1",
              children: DGe.map((s) =>
                u.jsxs(
                  "button",
                  {
                    onClick: () => i(s.id),
                    className: `h-8 rounded text-xs font-medium transition-colors flex items-center justify-between px-2 ${NGe(s.id, n)}`,
                    children: [
                      u.jsx("span", { children: s.label }),
                      u.jsx("span", { className: "text-[10px] opacity-60", children: s.desc })
                    ]
                  },
                  s.id
                )
              )
            }),
            u.jsxs("div", {
              className: "mt-2",
              children: [
                u.jsxs("label", {
                  className: "flex items-center gap-2 cursor-pointer",
                  children: [
                    u.jsx("input", {
                      type: "checkbox",
                      checked: a,
                      onChange: (s) => o(s.target.checked),
                      className: "accent-cyan-500"
                    }),
                    u.jsx("span", {
                      className: "text-gray-400",
                      children: "🌾 Show Granulation Layer"
                    })
                  ]
                }),
                (a || n === "granular") &&
                  u.jsxs("div", {
                    className:
                      "mt-1.5 text-[10px] text-gray-500 leading-relaxed bg-gray-800/50 p-1.5 rounded",
                    children: [
                      u.jsxs("div", {
                        className: "flex items-center gap-1.5 mb-0.5",
                        children: [
                          u.jsx("span", {
                            className: "w-3 h-3 rounded-full bg-red-500 inline-block"
                          }),
                          u.jsx("span", { children: "Short = Noise/Clicks" })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "flex items-center gap-1.5 mb-0.5",
                        children: [
                          u.jsx("span", {
                            className: "w-3 h-3 rounded-full bg-gray-400 inline-block"
                          }),
                          u.jsx("span", { children: "Medium = Texture" })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "flex items-center gap-1.5",
                        children: [
                          u.jsx("span", {
                            className: "w-3 h-3 rounded-full bg-cyan-400 inline-block"
                          }),
                          u.jsx("span", { children: "Long = Tonal/Smooth" })
                        ]
                      })
                    ]
                  })
              ]
            })
          ]
        })
    ]
  });
}
function Y_(e) {
  return { cacheKey: e.cacheKey, rendered: e.rendered, machineId: e.machineId };
}
function _Ge(/** @type {Xen.Props<'synthLab' | 'harmonicXplore'>} */ e) {
  return Ti({
    version: "basis-hearing-stable-request-v1",
    optionId: e.option.id,
    machineId: e.option.machineId,
    harmonicXploreProfileId: e.option.harmonicXploreProfileId ?? null,
    spectralSignature: ER(e.snapshot),
    synthMode: e.snapshot.synthMode,
    waveformMix: e.snapshot.waveformMix,
    bars: e.snapshot.materialExport.bars,
    selection: zGe(e.selection, e.option.machineId),
    synthLab: jGe(e.synthLab),
    harmonicXplore: $je(e.harmonicXplore),
    previewBpm: Math.round(e.previewBpm * 10),
    previewGain: Math.round(e.previewGain * 1e4),
    previewPitchSemitones: Math.round(e.previewPitchSemitones * 100)
  });
}
function zGe(e, t) {
  const n = e;
  return {
    machineId: n?.machineId ?? t,
    bodySourceMode: n?.bodySourceMode ?? null,
    presetId: n?.presetId ?? null,
    paramsPatch: n?.paramsPatch ?? {}
  };
}
function jGe(/** @type {import('../ts/runtime/carrierBodyProfiles').SynthLabState | null} */ e) {
  const t = e;
  return { presetId: t?.presetId ?? null, paramsPatch: t?.paramsPatch ?? {} };
}
function HGe(e) {
  const t = e.audition.optionId === e.optionId ? e.audition : null,
    n = e.chosenOptionId ? e.chosenOptionId === e.optionId : e.activeBySelection,
    r = t?.phase === "preparing",
    a = r
      ? "loading"
      : t?.phase === "playing"
        ? "spielt"
        : t?.phase === "ready"
          ? "ready"
          : t?.phase === "error"
            ? "Error"
            : n
              ? "selected"
              : "Play";
  return {
    visuallyActive: n,
    pending: r,
    statusLabel: a,
    progressPercent: t ? String(Math.round(t.progress * 100)) : "",
    phase: t?.phase ?? "idle"
  };
}
function gp(e) {
  switch (e.session.type) {
    case "progress":
      e.previewSessionDriver.reportProgress(e.previewRequest, e.session.progress);
      break;
    case "ready":
      e.previewSessionDriver.markReady(e.previewRequest, e.session.cacheHit);
      break;
    case "playing":
      e.previewSessionDriver.markPlaying(e.previewRequest);
      break;
    case "play-ended":
      e.previewSessionDriver.markPlayEnded(e.previewRequest);
      break;
    case "error":
      e.previewSessionDriver.markError(e.previewRequest, e.session.message);
      break;
  }
  e.setBasisHearingAudition(e.ui);
}
function VGe() {
  const e = pe((T) => T.carrierIntegralSelection),
    t = pe((T) => T.setCarrierIntegralSelection),
    n = pe((T) => T.carrierIntegralSynthLab),
    r = pe((T) => T.carrierIntegralHarmonicXplore),
    a = pe((T) => T.setCarrierIntegralHarmonicXplore),
    o = pe((T) => T.materialExport),
    s = pe((T) => T.synthMode),
    l = pe((T) => T.waveformMix),
    c = pe((T) => T.setBasisHearingTransportBridge),
    d = pe((T) => T.createProjectSnapshot),
    p = pe((T) => T.setIsPlaying),
    f = pe((T) => T.setPlayheadPosition),
    b = pe((T) => T.setShowPlayheadMarker),
    [g, y] = P.useState(null),
    [x, A] = P.useState(/** @type {import('../ts/forge/labState').HearingPreparation} */ ({ optionId: null, phase: "idle", progress: 0, cacheHit: null })),
    M = $K(),
    {
      beginGeneration: v,
      getOrStartInflight: w,
      getPreparedEntry: R,
      isCurrentGeneration: k,
      previewSessionDriver: I,
      rememberPreparedEntry: E
    } = M,
    F = e.machineId,
    L = P.useCallback(
      (T) => {
        Vt.selectCarrier();
        const _ = v(),
          G = T.harmonicXploreProfileId
            ? { profileId: T.harmonicXploreProfileId, source: /** @type {const} */ ("user") }
            : null,
          j = G ? tU(r, G) : r,
          N = $Q(e, { machineId: T.machineId, source: "user" }),
          V = {
            ...d(),
            carrierIntegralSelection: N,
            carrierIntegralSynthLab: n,
            carrierIntegralHarmonicXplore: j
          },
          U = {
            snapshot: V,
            machineId: T.machineId,
            selection: N,
            synthLab: n,
            harmonicXplore: j,
            previewBpm: o.bpm,
            previewGain: 1,
            previewPitchSemitones: __f3565PitchSemis(),
            loopPreview: !!o.loopPreview
          },
          H = _Ge({
            option: T,
            snapshot: V,
            selection: N,
            synthLab: n,
            harmonicXplore: j,
            previewBpm: o.bpm,
            previewGain: 1,
            previewPitchSemitones: __f3565PitchSemis()
          }),
          q = KK({
            routeKind: "basis-hearing",
            renderVersion: pe.getState().renderVersion,
            synthMode: s,
            waveformMix: l,
            machineId: T.machineId,
            carrierIntegralSource: N.source,
            carrierIntegralPreset: N.presetId,
            carrierIntegralBodySource: N.bodySourceMode,
            carrierIntegralParams: N.paramsPatch,
            synthLab: n,
            harmonicXplore: j,
            bars: o.bars,
            bpm: o.bpm,
            beatsPerBar: o.beatsPerBar
          }),
          K = R(H),
          Y = n0({
            identity: { requestKey: H, routeKind: "basis-hearing" },
            reason: K ? "prepared-cache-reuse" : "basis-hearing-click",
            loopPreview: U.loopPreview
          });
        (I.schedule(Y),
          y(T.id),
          G && a(G),
          t({ machineId: T.machineId, source: "user" }),
          xt.stop(),
          p(!1),
          b(!1),
          f(0),
          A({
            optionId: T.id,
            phase: K ? "ready" : "preparing",
            progress: K ? 1 : 0.035,
            cacheHit: K ? !0 : null
          }),
          c({
            requestKey: q,
            optionId: T.id,
            machineId: T.machineId,
            phase: K ? "ready" : "preparing",
            progress: K ? 1 : 0.035,
            loopPreview: U.loopPreview,
            updatedAt: Date.now()
          }));
        const J = () => k(_) && I.isCurrentRequest(Y),
          Z = (Q) =>
            J()
              ? (p(!0),
                b(!0),
                f(0),
                c({
                  requestKey: q,
                  optionId: T.id,
                  machineId: T.machineId,
                  phase: "playing",
                  progress: 1,
                  loopPreview: U.loopPreview,
                  updatedAt: Date.now()
                }),
                gp({
                  previewSessionDriver: I,
                  previewRequest: Y,
                  setBasisHearingAudition: A,
                  session: { type: "playing" },
                  ui: { optionId: T.id, phase: "playing", progress: 1, cacheHit: Q ?? !0 }
                }),
                _B({
                  ...U,
                  onAudioPosition: (ne) => {
                    J() && f(ne);
                  },
                  onAudioEnd: () => {
                    J() &&
                      (p(!1),
                      b(!1),
                      f(0),
                      c({
                        requestKey: q,
                        optionId: T.id,
                        machineId: T.machineId,
                        phase: "ready",
                        progress: 1,
                        loopPreview: U.loopPreview,
                        updatedAt: Date.now()
                      }),
                      gp({
                        previewSessionDriver: I,
                        previewRequest: Y,
                        setBasisHearingAudition: A,
                        session: { type: "play-ended" },
                        ui: { optionId: T.id, phase: "ready", progress: 1, cacheHit: !0 }
                      }));
                  }
                }).then((ne) => ({ ...ne, cacheHit: ne.cacheHit ?? Q ?? void 0 })))
              : Promise.resolve({
                  played: !1,
                  reason: "basis hearing request is stale before playback start",
                  machineId: T.machineId,
                  cacheHit: Q ?? void 0
                });
        (K
          ? Promise.resolve({
              warmed: !0,
              cacheHit: !0,
              cacheKey: K.cacheKey,
              rendered: !1,
              reason: "Basis-Hearing prepared cache reused",
              machineId: T.machineId
            })
          : w(
              H,
              () =>
                EK({
                  ...U,
                  onRenderProgress: (Q) => {
                    if (!J()) return;
                    const ne = Math.max(0.035, Math.min(1, Q));
                    (gp({
                      previewSessionDriver: I,
                      previewRequest: Y,
                      setBasisHearingAudition: A,
                      session: { type: "progress", progress: ne },
                      ui: (ee) =>
                        ee.optionId === T.id ? { ...ee, phase: "preparing", progress: ne } : ee
                    }),
                      c({
                        requestKey: q,
                        optionId: T.id,
                        machineId: T.machineId,
                        phase: "preparing",
                        progress: ne,
                        loopPreview: U.loopPreview,
                        updatedAt: Date.now()
                      }));
                  }
                }).then((Q) => (E(H, Y_(Q)), Q)),
              () => {
                I.beginPrewarm(Y);
              }
            )
        )
          .then((Q) =>
            !J() ||
            (E(H, Y_(Q)),
            gp({
              previewSessionDriver: I,
              previewRequest: Y,
              setBasisHearingAudition: A,
              session: { type: "ready", cacheHit: Q.cacheHit || !!K },
              ui: { optionId: T.id, phase: "ready", progress: 1, cacheHit: Q.cacheHit || !!K }
            }),
            c({
              requestKey: q,
              optionId: T.id,
              machineId: T.machineId,
              phase: "ready",
              progress: 1,
              loopPreview: U.loopPreview,
              updatedAt: Date.now()
            }),
            !I.canPlay(Y))
              ? null
              : Z(Q.cacheHit || !!K)
          )
          .then((Q) => {
            if (!(!Q || !J())) {
              if (!Q.played) {
                (p(!1),
                  b(!1),
                  f(0),
                  gp({
                    previewSessionDriver: I,
                    previewRequest: Y,
                    setBasisHearingAudition: A,
                    session: {
                      type: "error",
                      message: Q.reason || "basis hearing preview did not play"
                    },
                    ui: {
                      optionId: T.id,
                      phase: "error",
                      progress: 0,
                      cacheHit: Q.cacheHit ?? null
                    }
                  }),
                  c({
                    requestKey: q,
                    optionId: T.id,
                    machineId: T.machineId,
                    phase: "error",
                    progress: 0,
                    loopPreview: U.loopPreview,
                    updatedAt: Date.now()
                  }));
                return;
              }
              (p(!0),
                b(!0),
                c({
                  requestKey: q,
                  optionId: T.id,
                  machineId: T.machineId,
                  phase: "playing",
                  progress: 1,
                  loopPreview: U.loopPreview,
                  updatedAt: Date.now()
                }),
                gp({
                  previewSessionDriver: I,
                  previewRequest: Y,
                  setBasisHearingAudition: A,
                  session: { type: "playing" },
                  ui: { optionId: T.id, phase: "playing", progress: 1, cacheHit: Q.cacheHit ?? !0 }
                }));
            }
          })
          .catch((Q) => {
            if (!J()) return;
            const ne = Q instanceof Error ? Q.message : String(Q);
            (console.error("[xensonar][spectralforge][basis-hearing-preview]", Q),
              p(!1),
              b(!1),
              f(0),
              gp({
                previewSessionDriver: I,
                previewRequest: Y,
                setBasisHearingAudition: A,
                session: { type: "error", message: ne },
                ui: { optionId: T.id, phase: "error", progress: 0, cacheHit: null }
              }),
              c({
                requestKey: q,
                optionId: T.id,
                machineId: T.machineId,
                phase: "error",
                progress: 0,
                loopPreview: U.loopPreview,
                updatedAt: Date.now()
              }));
          });
      },
      [r, e, n, d, v, w, R, k, o.bars, o.bpm, o.loopPreview, s, l, I, E, a, t, c, p, f, b]
    ),
    B = P.useCallback(
      (T) => {
        const _ =
          F === T.machineId &&
          (!T.harmonicXploreProfileId || r.profileId === T.harmonicXploreProfileId);
        return HGe({ optionId: T.id, activeBySelection: _, chosenOptionId: g, audition: x });
      },
      [x, g, r.profileId, F]
    );
  return {
    cancelPendingAudition: P.useCallback(
      (T = !0) => {
        (v(),
          T && xt.stop(),
          y(null),
          A({ optionId: null, phase: "idle", progress: 0, cacheHit: null }),
          p(!1));
      },
      [v, p]
    ),
    selectedHearingMachine: F,
    selectAndPreviewHearingOption: L,
    resolveOptionUi: B
  };
}
function __F341BaseHearing({
  donorReady: e = !1,
  donorProofReady: t = !1,
  donorSelected: n = !1,
  donorPhase: r = "idle",
  donorError: a,
  donorProgress: o = 0,
  donorPrepared: i = !1,
  onDonorPreview: s,
  onOtherHearing: l,
  donorProofActive: c = null,
  donorSimilarity: d,
  donorEventCount: p,
  onDonorProof: f,
  donorRegisterPolicy: b,
  donorRegisterAvailable: g,
  onDonorRegisterPolicy: y,
  donorRenderMethod: x,
  donorHybridAvailable: A,
  onDonorRenderMethod: M,
  layout: __layout = "rail",
  selectedPicker: __selectedPicker = null,
  onPickerChange: __onPickerChange = /** @type {any} */ (null)
}) {
  const __route = P.useSyncExternalStore(
      __ForgeDonorRoutingF317.subscribe,
      __ForgeDonorRoutingF317.getSnapshot,
      __ForgeDonorRoutingF317.getSnapshot
    ),
    __busy = __route.phase !== "idle" || r === "analyzing";
  const __machine = pe((se) => se.carrierIntegralSelection.machineId),
    v = pe((se) => se.applyHarmonizer),
    w = pe((se) => se.synthMode),
    R = pe((se) => se.setSynthMode),
    k = pe((se) => se.colorMapName),
    I = pe((se) => se.setColorMapName),
    E = pe((se) => se.clearCanvas),
    F = pe((se) => se.undo),
    L = pe((se) => se.redo),
    B = pe((se) => se.undoStack),
    O = pe((se) => se.redoStack),
    T = pe((se) => se.sourceAssetContext),
    _ = pe((se) => se.resetForgeMainPath),
    G = pe((se) => se.waveformMix),
    j = pe((se) => se.setWaveformMix),
    N = pe((se) => se.showGrainLayer),
    W = pe((se) => se.setShowGrainLayer),
    [V, U] = P.useState(6),
    [H, q] = P.useState(0.5),
    [K, Y] = P.useState(701.955),
    [__ivTxt, __setIvTxt] = P.useState("3/2"),
    [J, Z] = P.useState(0.7),
    [te, X] = P.useState(5),
    [Q, ne] = P.useState(1.4),
    [ee, ie] = P.useState(3),
    [de, oe] = P.useState(/** @type {string | null} */ (null)),
    [__diagOpen, __setDiagOpen] = P.useState(!1),
    ue = (/** @type {string} */ se) => oe((xe) => (xe === se ? null : se)),
    __applyIvTxt = (/** @type {string} */ raw) => {
      __setIvTxt(raw);
      const t = String(raw ?? "")
          .trim()
          .replace(/,/g, ".")
          .replace(/\s+/g, ""),
        m = /^(\d+(?:\.\d+)?)[/:](\d+(?:\.\d+)?)$/.exec(t);
      if (m) {
        const r = Number(m[1]) / Number(m[2]);
        if (r > 0 && Number.isFinite(r)) {
          Y(Math.max(-1200, Math.min(2400, 1200 * Math.log2(r))));
          return;
        }
      }
      const c = Number(t.replace(/c(t|ents)?$/i, ""));
      if (Number.isFinite(c)) Y(Math.max(-1200, Math.min(2400, c)));
    },
    __pickIv = (lbl, ct) => {
      __setIvTxt(lbl);
      Y(ct);
    },
    { cancelPendingAudition: fe, selectAndPreviewHearingOption: he, resolveOptionUi: re } = VGe();
  P.useEffect(() => {
    r === "rendering" && fe(!1);
  }, [r, fe]);
  const le = [
      { type: "overtones", label: "Overtones", icon: "🔔", params: { harmonics: V, decay: H } },
      { type: "intervals", label: "Interval", icon: "🎼", params: { cents: K, amount: J } },
      {
        type: "inharmonic",
        label: "Inharmonic",
        icon: "🔩",
        params: { partials: te, spread: Q, decay: H }
      },
      { type: "spectralBlur", label: "Spectral Blur", icon: "🌫️", params: { radius: ee } }
    ],
    Ae = [
      { id: "magma", label: "🟣 Magma" },
      { id: "hot", label: "🔥 Hot" },
      { id: "ice", label: "🧊 Ice" },
      { id: "phosphor", label: "💚 Phosphor" },
      { id: "rainbow", label: "🌈 Rainbow" }
    ],
    ce = (/** @type {string} */ se, /** @type {number} */ xe) => {
      (j({ [se]: xe }), xt.invalidateBuffer());
    },
    ge = (se) => {
      (j(se), xt.invalidateBuffer());
    },
    Ce = T === "forge3_main" ? "Undo: Main Path" : "Undo: Workbench";
  const __listeningParams =
    __layout === "picker"
      ? null
      : u.jsxs(u.Fragment, {
          children: [
            u.jsxs("div", {
              className: "p-2 border-b border-gray-800",
              children: [
                u.jsxs("button", {
                  onClick: () => ue("waveform"),
                  "aria-expanded": de === "waveform",
                  className:
                    "text-gray-500 font-semibold mb-1.5 w-full text-left flex items-center gap-1",
                  children: [
                    u.jsx("span", {
                      className: `transition-transform ${de === "waveform" ? "rotate-90" : ""}`,
                      children: "▶"
                    }),
                    "🔊 Waveform"
                  ]
                }),
                de === "waveform" &&
                  u.jsxs("div", {
                    className: "flex flex-col gap-2 mt-2",
                    children: [
                      u.jsx("div", {
                        className: "flex flex-wrap gap-1",
                        children: qGe.map((se, xe) =>
                          u.jsx(
                            "button",
                            {
                              onClick: () => ge(se.mix),
                              className:
                                "h-6 px-1.5 rounded bg-gray-800 hover:bg-gray-700 text-gray-400 text-[10px]",
                              title: se.label,
                              children: se.label
                            },
                            xe
                          )
                        )
                      }),
                      u.jsxs("label", {
                        className: "flex items-center gap-1",
                        children: [
                          u.jsx("span", { className: "text-gray-500 w-12", children: "Sine" }),
                          u.jsx("input", {
                            type: "range",
                            min: 0,
                            max: 1,
                            step: 0.05,
                            value: G.sine,
                            onChange: (se) => ce("sine", Number(se.target.value)),
                            className: "flex-1 accent-blue-400",
                            ...gA
                          }),
                          u.jsxs("span", {
                            className: "w-8 text-gray-400 font-mono text-right",
                            children: [(G.sine * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("label", {
                        className: "flex items-center gap-1",
                        children: [
                          u.jsx("span", { className: "text-gray-500 w-12", children: "Saw" }),
                          u.jsx("input", {
                            type: "range",
                            min: 0,
                            max: 1,
                            step: 0.05,
                            value: G.sawtooth,
                            onChange: (se) => ce("sawtooth", Number(se.target.value)),
                            className: "flex-1 accent-orange-400",
                            ...gA
                          }),
                          u.jsxs("span", {
                            className: "w-8 text-gray-400 font-mono text-right",
                            children: [(G.sawtooth * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("label", {
                        className: "flex items-center gap-1",
                        children: [
                          u.jsx("span", { className: "text-gray-500 w-12", children: "Square" }),
                          u.jsx("input", {
                            type: "range",
                            min: 0,
                            max: 1,
                            step: 0.05,
                            value: G.square,
                            onChange: (se) => ce("square", Number(se.target.value)),
                            className: "flex-1 accent-green-400",
                            ...gA
                          }),
                          u.jsxs("span", {
                            className: "w-8 text-gray-400 font-mono text-right",
                            children: [(G.square * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("label", {
                        className: "flex items-center gap-1",
                        children: [
                          u.jsx("span", { className: "text-gray-500 w-12", children: "Triangle" }),
                          u.jsx("input", {
                            type: "range",
                            min: 0,
                            max: 1,
                            step: 0.05,
                            value: G.triangle,
                            onChange: (se) => ce("triangle", Number(se.target.value)),
                            className: "flex-1 accent-pink-400",
                            ...gA
                          }),
                          u.jsxs("span", {
                            className: "w-8 text-gray-400 font-mono text-right",
                            children: [(G.triangle * 100).toFixed(0), "%"]
                          })
                        ]
                      })
                    ]
                  })
              ]
            }),
            u.jsx(OGe, {
              expanded: de === "legacy-renderer",
              onToggle: () => ue("legacy-renderer"),
              synthMode: w,
              setSynthMode: R,
              showGrainLayer: N,
              setShowGrainLayer: W
            }),
            u.jsxs("div", {
              className: "p-2 border-b border-gray-800",
              children: [
                u.jsx("div", {
                  className: "text-gray-500 font-semibold mb-1.5",
                  children: "🎨 Color Palette"
                }),
                u.jsx(__ForgeVisualKey, { colorMapName: k, showGrain: N, onGrain: W }),
                u.jsx("div", {
                  className:
                    __layout === "sidebar"
                      ? "grid grid-cols-2 gap-1"
                      : __layout === "deck"
                        ? "grid grid-cols-2 gap-1 sm:grid-cols-5"
                        : "flex flex-col gap-1",
                  children: Ae.map((se) =>
                    u.jsx(
                      "button",
                      {
                        onClick: () => I(se.id),
                        "aria-pressed": k === se.id,
                        className: `h-6 rounded text-left px-2 transition-colors
                ${k === se.id ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`,
                        children: se.label
                      },
                      se.id
                    )
                  )
                })
              ]
            }),
            u.jsxs("div", {
              className: "p-2 border-b border-gray-800",
              children: [
                u.jsxs("button", {
                  onClick: () => ue("harmonizer"),
                  "aria-expanded": de === "harmonizer",
                  className:
                    "text-gray-500 font-semibold mb-1.5 w-full text-left flex items-center gap-1",
                  children: [
                    u.jsx("span", {
                      className: `transition-transform ${de === "harmonizer" ? "rotate-90" : ""}`,
                      children: "▶"
                    }),
                    "🎵 Material Operators"
                  ]
                }),
                de === "harmonizer" &&
                  u.jsx("div", {
                    className: "flex flex-col gap-2 mt-2",
                    children: le.map((se) =>
                      u.jsxs(
                        "div",
                        {
                          className: "bg-gray-800/50 rounded p-2",
                          children: [
                            u.jsxs("button", {
                              onClick: () => v(se.type, se.params),
                              className:
                                "w-full h-7 rounded bg-amber-700 hover:bg-amber-600 text-white text-xs font-medium mb-1.5 flex items-center justify-center gap-1",
                              children: [se.icon, " ", se.label, " Apply"]
                            }),
                            se.type === "overtones" &&
                              u.jsxs("div", {
                                className: "flex flex-col gap-1",
                                children: [
                                  u.jsxs("label", {
                                    className: "flex items-center gap-1",
                                    children: [
                                      u.jsx("span", {
                                        className: "text-gray-500 w-14",
                                        children: "Count"
                                      }),
                                      u.jsx("input", {
                                        type: "range",
                                        min: 1,
                                        max: 16,
                                        value: V,
                                        onChange: (xe) => U(Number(xe.target.value)),
                                        className: "flex-1 accent-amber-500"
                                      }),
                                      u.jsx("span", {
                                        className: "w-5 text-gray-400 font-mono text-right",
                                        children: V
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "flex items-center gap-1",
                                    children: [
                                      u.jsx("span", {
                                        className: "text-gray-500 w-14",
                                        children: "Decay"
                                      }),
                                      u.jsx("input", {
                                        type: "range",
                                        min: 0.1,
                                        max: 0.95,
                                        step: 0.05,
                                        value: H,
                                        onChange: (xe) => q(Number(xe.target.value)),
                                        className: "flex-1 accent-amber-500"
                                      }),
                                      u.jsxs("span", {
                                        className: "w-8 text-gray-400 font-mono text-right",
                                        children: [(H * 100).toFixed(0), "%"]
                                      })
                                    ]
                                  })
                                ]
                              }),
                            se.type === "intervals" &&
                              u.jsxs("div", {
                                className: "flex flex-col gap-1",
                                children: [
                                  u.jsxs("label", {
                                    className: "flex items-center gap-1",
                                    children: [
                                      u.jsx("span", {
                                        className: "text-gray-500 w-14",
                                        children: "Cents"
                                      }),
                                      u.jsx("input", {
                                        type: "range",
                                        min: -1200,
                                        max: 2400,
                                        step: 1,
                                        value: Math.round(K),
                                        onChange: (xe) => {
                                          const c = Number(xe.target.value);
                                          Y(c);
                                          __setIvTxt((c >= 0 ? "+" : "") + c + "c");
                                        },
                                        className: "flex-1 accent-amber-500"
                                      }),
                                      u.jsx("span", {
                                        className: "w-12 text-gray-400 font-mono text-right",
                                        children: (K >= 0 ? "+" : "") + Math.round(K) + "c"
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "flex items-center gap-1",
                                    children: [
                                      u.jsx("span", {
                                        className: "text-gray-500 w-14",
                                        children: "Ratio/ct"
                                      }),
                                      u.jsx("input", {
                                        type: "text",
                                        value: __ivTxt,
                                        onChange: (xe) => __applyIvTxt(xe.target.value),
                                        placeholder: "3/2, 11/8, -500c",
                                        "aria-label": "Interval ratio or cents",
                                        className:
                                          "flex-1 min-w-0 rounded border border-gray-700 bg-gray-900 px-1.5 py-0.5 text-[10px] font-mono text-amber-200"
                                      })
                                    ]
                                  }),
                                  u.jsx("div", {
                                    className: "flex flex-wrap gap-1",
                                    children: [
                                      ["9/8", 203.91],
                                      ["5/4", 386.314],
                                      ["4/3", 498.045],
                                      ["11/8", 551.318],
                                      ["3/2", 701.955],
                                      ["7/4", 968.826],
                                      ["2/1", 1200]
                                    ].map(([lbl, ct]) =>
                                      u.jsx(
                                        "button",
                                        {
                                          type: "button",
                                          onClick: () => __pickIv(lbl, ct),
                                          className:
                                            "rounded border border-gray-700 bg-gray-900 px-1 py-0.5 text-[9px] font-mono text-amber-200 hover:border-amber-500",
                                          children: lbl
                                        },
                                        lbl
                                      )
                                    )
                                  }),
                                  u.jsxs("label", {
                                    className: "flex items-center gap-1",
                                    children: [
                                      u.jsx("span", {
                                        className: "text-gray-500 w-14",
                                        children: "Strength"
                                      }),
                                      u.jsx("input", {
                                        type: "range",
                                        min: 0.1,
                                        max: 1,
                                        step: 0.05,
                                        value: J,
                                        onChange: (xe) => Z(Number(xe.target.value)),
                                        className: "flex-1 accent-amber-500"
                                      }),
                                      u.jsxs("span", {
                                        className: "w-8 text-gray-400 font-mono text-right",
                                        children: [(J * 100).toFixed(0), "%"]
                                      })
                                    ]
                                  })
                                ]
                              }),
                            se.type === "inharmonic" &&
                              u.jsxs("div", {
                                className: "flex flex-col gap-1",
                                children: [
                                  u.jsxs("label", {
                                    className: "flex items-center gap-1",
                                    children: [
                                      u.jsx("span", {
                                        className: "text-gray-500 w-14",
                                        children: "Partials"
                                      }),
                                      u.jsx("input", {
                                        type: "range",
                                        min: 2,
                                        max: 12,
                                        value: te,
                                        onChange: (xe) => X(Number(xe.target.value)),
                                        className: "flex-1 accent-amber-500"
                                      }),
                                      u.jsx("span", {
                                        className: "w-5 text-gray-400 font-mono text-right",
                                        children: te
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "flex items-center gap-1",
                                    children: [
                                      u.jsx("span", {
                                        className: "text-gray-500 w-14",
                                        children: "Spread"
                                      }),
                                      u.jsx("input", {
                                        type: "range",
                                        min: 1.05,
                                        max: 2.5,
                                        step: 0.05,
                                        value: Q,
                                        onChange: (xe) => ne(Number(xe.target.value)),
                                        className: "flex-1 accent-amber-500"
                                      }),
                                      u.jsx("span", {
                                        className: "w-8 text-gray-400 font-mono text-right",
                                        children: Q.toFixed(2)
                                      })
                                    ]
                                  })
                                ]
                              }),
                            se.type === "spectralBlur" &&
                              u.jsxs("label", {
                                className: "flex items-center gap-1",
                                children: [
                                  u.jsx("span", {
                                    className: "text-gray-500 w-14",
                                    children: "Radius"
                                  }),
                                  u.jsx("input", {
                                    type: "range",
                                    min: 1,
                                    max: 10,
                                    value: ee,
                                    onChange: (xe) => ie(Number(xe.target.value)),
                                    className: "flex-1 accent-amber-500"
                                  }),
                                  u.jsx("span", {
                                    className: "w-5 text-gray-400 font-mono text-right",
                                    children: ee
                                  })
                                ]
                              })
                          ]
                        },
                        se.type
                      )
                    )
                  })
              ]
            }),
            __layout !== "rail"
              ? u.jsxs("details", {
                  className: "border-t border-neutral-800 px-3 py-2 text-[10px] text-gray-500",
                  children: [
                    u.jsx("summary", {
                      className: "cursor-pointer select-none",
                      children: "Show keyboard shortcuts"
                    }),
                    u.jsxs("div", {
                      className: "p-2 text-[10px] text-gray-600 leading-relaxed",
                      children: [
                        u.jsx("div", {
                          className: "font-semibold text-gray-500 mb-1",
                          children: "⌨️ Shortcuts"
                        }),
                        u.jsx("div", { children: "B/H/L/A/N/S/F/T/M = tools" }),
                        u.jsx("div", { children: "X = Eraser Mode" }),
                        u.jsx("div", { children: "T + right-click = Stamp Presets" }),
                        u.jsx("div", { children: "Arrow keys = stretch stamp X/Y" }),
                        u.jsx("div", { children: "Q / E = rotate stamp" }),
                        u.jsx("div", { children: "G = toggle grain layer" }),
                        u.jsx("div", { children: "Mouse wheel = zoom" }),
                        u.jsx("div", { children: "Shift+wheel = Y-only zoom" }),
                        u.jsx("div", { children: "Alt+Drag = Pan" }),
                        u.jsx("div", { children: "Double-click = preview" }),
                        u.jsx("div", { children: "Ctrl+Z / Ctrl+Y = Undo/Redo" }),
                        u.jsx("div", { children: "Space = Play/Stop" }),
                        u.jsx("div", { children: "Right-click = cancel" })
                      ]
                    })
                  ]
                })
              : u.jsxs("div", {
                  className: "p-2 text-[10px] text-gray-600 leading-relaxed",
                  children: [
                    u.jsx("div", {
                      className: "font-semibold text-gray-500 mb-1",
                      children: "⌨️ Shortcuts"
                    }),
                    u.jsx("div", { children: "B/H/L/A/N/S/F/T/M = tools" }),
                    u.jsx("div", { children: "X = Eraser Mode" }),
                    u.jsx("div", { children: "T + right-click = Stamp Presets" }),
                    u.jsx("div", { children: "Arrow keys = stretch stamp X/Y" }),
                    u.jsx("div", { children: "Q / E = rotate stamp" }),
                    u.jsx("div", { children: "G = toggle grain layer" }),
                    u.jsx("div", { children: "Mouse wheel = zoom" }),
                    u.jsx("div", { children: "Shift+wheel = Y-only zoom" }),
                    u.jsx("div", { children: "Alt+Drag = Pan" }),
                    u.jsx("div", { children: "Double-click = preview" }),
                    u.jsx("div", { children: "Ctrl+Z / Ctrl+Y = Undo/Redo" }),
                    u.jsx("div", { children: "Space = Play/Stop" }),
                    u.jsx("div", { children: "Right-click = cancel" })
                  ]
                })
          ]
        });
  return __layout === "picker"
    ? u.jsxs("div", {
        className: "min-w-0 flex-1",
        children: [
          u.jsxs("select", {
            "aria-label": "Select Listening Mode",
            title: "Select Listening Mode and open Synth Lab",
            className:
              "w-full min-w-0 rounded border border-fuchsia-700/60 bg-neutral-900 px-2 py-2 text-xs text-neutral-100",
            "data-forge-hearing-picker": "true",
            value:
              (__selectedPicker === "rich-transfer" ? "donor" : __selectedPicker) ??
              (n || __machine === "rich-transfer-carrier"
                ? "donor"
                : (LGe.find((__opt) => __opt.machineId === __machine)?.id ?? "pure-dieter")),
            onChange: (__ev) => {
              const __choice = __ev.currentTarget.value;
              fe();
              __setDiagOpen(!1);
              __onPickerChange?.(__choice);
            },
            children: [
              ...LGe.filter((__opt) => !__forgeSelfMachine(__opt.machineId)).map((__opt) =>
                u.jsx("option", { value: __opt.id, children: __opt.label }, __opt.id)
              ),
              u.jsx("option", { value: "donor", children: "Donor" }),
              ...LGe.filter(
                (__opt) => __forgeSelfMachine(__opt.machineId) && __opt.id !== "rich-transfer"
              ).map((__opt) =>
                u.jsx("option", { value: __opt.id, children: __opt.label }, __opt.id)
              )
            ]
          })
        ]
      })
    : u.jsxs("div", {
        className:
          __layout !== "rail"
            ? "w-full min-w-0 bg-gray-950 flex flex-col text-xs [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-cyan-300 [&_input:focus-visible]:outline [&_input:focus-visible]:outline-cyan-300"
            : "w-56 shrink-0 bg-gray-950 border-l border-gray-700 flex flex-col overflow-y-auto text-xs [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-cyan-300 [&_input:focus-visible]:outline [&_input:focus-visible]:outline-cyan-300",
        "data-forge-harmonizer-layout": __layout,
        "aria-label": "Interpretations and Sound Design",
        children: [
          __layout !== "rail"
            ? null
            : u.jsxs("div", {
                className: "p-2 border-b border-gray-800 flex gap-1",
                children: [
                  u.jsxs("button", {
                    onClick: F,
                    disabled: B.length === 0,
                    className:
                      "flex-1 h-7 rounded bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-gray-300",
                    title: `${Ce} (Ctrl+Z)`,
                    children: ["↶ ", T === "forge3_main" ? "Main Path" : "Workbench"]
                  }),
                  u.jsx("button", {
                    onClick: L,
                    disabled: O.length === 0,
                    className:
                      "flex-1 h-7 rounded bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-gray-300",
                    title: "Redo (Ctrl+Y)",
                    children: "↷ Redo"
                  }),
                  u.jsx("button", {
                    onClick: E,
                    className: "h-7 px-2 rounded bg-red-900/50 hover:bg-red-800 text-red-300",
                    "aria-label": "Clear Workbench",
                    title: "Clear Workbench",
                    children: "🗑️"
                  }),
                  u.jsx("button", {
                    onClick: _,
                    className: "h-7 px-2 rounded bg-amber-900/50 hover:bg-amber-800 text-amber-200",
                    "aria-label": "Reset Forge Main Path",
                    title: "Reset Forge Main Path",
                    children: "⟲"
                  })
                ]
              }),
          __layout !== "rail"
            ? null
            : u.jsxs("div", {
                className: "px-2 pb-2 flex flex-wrap gap-1 border-b border-gray-800",
                children: [
                  u.jsx("span", {
                    className:
                      "rounded border border-neutral-700 px-2 py-0.5 text-[10px] text-neutral-400",
                    children: Ce
                  }),
                  u.jsxs("span", {
                    className:
                      "rounded border border-neutral-700 px-2 py-0.5 text-[10px] text-neutral-400",
                    children: ["Trash: ", "Clear Workbench"]
                  }),
                  T === "forge3_main"
                    ? u.jsx("span", {
                        className:
                          "rounded border border-amber-500/40 px-2 py-0.5 text-[10px] text-amber-200",
                        children: "Reset: Forge Main Path"
                      })
                    : null,
                  T === "forge3_main"
                    ? u.jsx("span", {
                        className:
                          "rounded border border-fuchsia-500/40 px-2 py-0.5 text-[10px] text-fuchsia-300",
                        children: "Forge Source Active"
                      })
                    : null
                ]
              }),
          u.jsxs("div", {
            className: "p-2 border-b border-gray-800",
            "data-spectral-forge-basis-hearing-modes": "carrier-integral",
            children: [
              u.jsx("h2", {
                className: "font-semibold text-fuchsia-100",
                children: "Interpretations"
              }),
              u.jsx("p", {
                className: "mt-1 text-[10px] leading-relaxed text-neutral-400",
                children: "One figure, different sound bodies. Tap to listen."
              }),
              u.jsx("div", {
                className: "mt-2 rounded-lg border border-fuchsia-900/35 bg-black/20 p-2",
                children: u.jsxs("div", {
                  className:
                    __layout === "sidebar"
                      ? "grid grid-cols-2 gap-1.5"
                      : __layout === "deck"
                        ? "grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3"
                        : "grid grid-cols-1 gap-1",
                  children: [
                    LGe.filter((se) => se.id !== "rich-transfer").map((se) => {
                      const xe = mo(se.machineId),
                        Be = l$(se.machineId),
                        Ie = se.summary
                          ? `${se.label} · ${se.summary}`
                          : `${xe.label} · ${xe.summary}`,
                        {
                          visuallyActive: Qe,
                          pending: Ne,
                          statusLabel: Ue,
                          progressPercent: Ye,
                          phase: Ve
                        } = re(se),
                        tt = Qe && !n && r !== "rendering" && r !== "playing";
                      return u.jsx(
                        "button",
                        {
                          type: "button",
                          onClick: () => {
                            (l?.(),
                              he(se),
                              __layout === "sidebar" &&
                                window.dispatchEvent(
                                  new CustomEvent("xensonar:forge-hearing-pick")
                                ));
                          },
                          "aria-pressed": tt,
                          "aria-label": `${se.label}: ${Ue}`,
                          className: `min-h-10 rounded-lg border px-2 py-2 text-left transition ${tt ? Be.active : "border-neutral-800 bg-gray-900/80 text-gray-300 hover:border-neutral-500/70 hover:bg-gray-800/70"} ${Ne ? "ring-1 ring-lime-300/45" : ""}`,
                          title: Ie,
                          "data-spectral-forge-basis-hearing-mode": se.machineId,
                          "data-spectral-forge-basis-hearing-option": se.id,
                          "data-spectral-forge-basis-hearing-profile":
                            se.harmonicXploreProfileId ?? "",
                          "data-spectral-forge-basis-hearing-active": tt ? "true" : "false",
                          "data-spectral-forge-basis-hearing-phase": Ve,
                          "data-spectral-forge-basis-hearing-progress": Ye,
                          "data-spectral-forge-basis-hearing-click-previews": "true",
                          children: u.jsxs("div", {
                            className: "flex items-center justify-between gap-2",
                            children: [
                              u.jsxs("span", {
                                className: "flex items-center gap-2",
                                children: [
                                  u.jsx("span", {
                                    className: `rounded border px-1.5 py-0.5 text-[10px] ${Be.chip}`,
                                    children: Be.glyph
                                  }),
                                  u.jsx("span", {
                                    className: "text-[11px] font-semibold text-neutral-100",
                                    children: se.label
                                  })
                                ]
                              }),
                              u.jsx("span", {
                                className: `text-[10px] ${Ne ? "text-lime-200" : "text-neutral-500"}`,
                                children: Ue
                              })
                            ]
                          })
                        },
                        se.id
                      );
                    }),
                    u.jsx(kGe, {
                      ready: e,
                      selected: n,
                      phase: r,
                      error: a,
                      progress: o,
                      prepared: i,
                      onPreview: s
                        ? () => {
                            (r !== "playing" && r !== "rendering" && fe(), s());
                          }
                        : void 0
                    }),
                    u.jsx(PGe, {
                      ready: t && !__busy,
                      active: c,
                      similarity: d,
                      eventCount: p,
                      renderMethod: x,
                      hybridAvailable: A,
                      onRenderMethod: M
                        ? (se) => {
                            (fe(), M(se));
                          }
                        : void 0,
                      registerPolicy: b,
                      registerAvailable: g,
                      onRegisterPolicy: y
                        ? (se) => {
                            (fe(), y(se));
                          }
                        : void 0,
                      onSelect: f
                        ? (se) => {
                            (r !== "playing" && r !== "rendering" && fe(), f(se));
                          }
                        : void 0
                    })
                  ]
                })
              })
            ]
          }),
          __layout === "sidebar"
            ? u.jsxs("details", {
                className: "border-t border-neutral-800 px-2 py-2",
                children: [
                  u.jsx("summary", {
                    className: "cursor-pointer text-[11px] text-neutral-400",
                    children: "Additional Listening Parameters"
                  }),
                  __listeningParams
                ]
              })
            : __listeningParams
        ]
      });
}
