/**
 * Material Forge — SpectralForge Shell, SyntheticForge Integration & Handoffs
 *
 * Part of the js-019-xen-room-lab IIFE. Owns:
 *   - Pointer pitch header (__XenForgePitchHeaderState) & FP9 bottom status bar
 *   - BWe (main SpectralForge editor shell), OWe / jWe / GWe / WWe (SyntheticForge & Material Lab)
 *   - Melodic Loop carrier handoff (__f334*) & Donor Workshop spectrogram renderer (__f341Spectrogram)
 */
/* Spectral Forge UI-only pointer pitch. No influence on material, audio, or tuning. */
const __XenForgePitchHeaderState = (() => {
  let snapshot = Object.freeze({ active: false, note: "—", hz: "—", near: false });
  const listeners = new Set();
  const subscribe = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };
  const getSnapshot = () => snapshot;
  const publish = (next) => {
    if (
      snapshot.active === next.active &&
      snapshot.note === next.note &&
      snapshot.hz === next.hz &&
      snapshot.near === next.near
    )
      return;
    snapshot = Object.freeze(next);
    for (const listener of listeners) listener();
  };
  function update(/** @type {number} */ hz, /** @type {number} */ gridHeight) {
    if (!(Number.isFinite(hz) && hz > 0)) {
      clear();
      return;
    }
    const midi = 69 + 12 * Math.log2(hz / 440),
      rounded = Math.round(midi);
    const noteHz = 440 * Math.pow(2, (rounded - 69) / 12);
    const cents = Math.abs(1200 * Math.log2(hz / noteHz));
    // The cursor is mapped to discrete spectral rows; take that spatial precision
    // into account so a conventional note centre can actually be hit.
    const rowCents = (1200 * Math.log2(1000)) / Math.max(1, gridHeight);
    const near = cents <= Math.min(29, Math.max(5, rowCents * 0.52));
    publish({ active: true, note: NFe(hz), hz: hz.toFixed(1), near });
  }
  function clear() {
    publish({ active: false, note: "—", hz: "—", near: false });
  }
  return Object.freeze({ subscribe, getSnapshot, update, clear });
})();
function __ForgeHeaderPitch() {
  const store = __XenForgePitchHeaderState;
  const init = store.getSnapshot();
  const markerRef = P.useRef(/** @type {HTMLSpanElement | null} */ (null)),
    noteRef = P.useRef(/** @type {HTMLSpanElement | null} */ (null)),
    freqRef = P.useRef(/** @type {HTMLSpanElement | null} */ (null));
  P.useEffect(() => {
    const apply = () => {
      const v = store.getSnapshot();
      const m = markerRef.current,
        n = noteRef.current,
        f = freqRef.current;
      if (m) {
        const cls = "xen-forge-note-marker" + (v.near ? " xen-forge-pitch-near" : "");
        if (m.className !== cls) m.className = cls;
      }
      if (n && n.textContent !== v.note) n.textContent = v.note;
      const hzTxt = v.hz + " Hz";
      if (f && f.textContent !== hzTxt) f.textContent = hzTxt;
    };
    apply();
    return store.subscribe(apply);
  }, []);
  return u.jsxs("div", {
    "data-forge-header-pitch": true,
    "data-forge-pitch-readout": true,
    role: "status",
    "aria-live": "off",
    title: "Cursor pitch · Hz is continuous; note names reference 12-tone equal temperament only",
    className: "xen-forge-header-pitch",
    children: [
      u.jsx("span", {
        ref: markerRef,
        className: "xen-forge-note-marker" + (init.near ? " xen-forge-pitch-near" : ""),
        "aria-hidden": "true",
        children: "≈"
      }),
      u.jsx("span", { ref: noteRef, className: "xen-forge-note-name", children: init.note }),
      u.jsx("span", { ref: freqRef, className: "xen-forge-note-freq", children: init.hz + " Hz" })
    ]
  });
}
/* FP9: one projected Forge transport-status owner, not a second persisted status. */
const __ForgeBottomStatusState = (() => {
  /** @type {Readonly<{ message: string; error: boolean }>} */
  let current = Object.freeze({ message: "", error: false });
  const listeners = new Set();
  const subscribe = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };
  const getSnapshot = () => current;
  const publish = (raw) => {
    const message = String(raw || "");
    const error =
      /^(Transfer failed|Listening-mode transfer failed|Error|Failed|Cannot |Unable )/i.test(
        message
      );
    // A later preview tick must never erase a transfer failure. A new explicit send can release it.
    if (
      current.error &&
      !error &&
      !/^(Preparing (?:Pink|Carrier|Raw|material|transfer)|Sending|Transfer started|Importing)/i.test(
        message
      )
    )
      return;
    if (current.message === message && current.error === error) return;
    current = Object.freeze({ message, error });
    for (const fn of listeners) fn();
  };
  return Object.freeze({ subscribe, getSnapshot, publish });
})();
function __ForgeBottomStatus() {
  const store = __ForgeBottomStatusState;
  const init = store.getSnapshot();
  const ref = P.useRef(null);
  P.useEffect(() => {
    const apply = () => {
      const st = store.getSnapshot(),
        el = ref.current;
      if (!el) return;
      const role = st.error ? "alert" : "status",
        live = st.error ? "assertive" : "polite";
      const cls = "xen-forge-progress-line" + (st.error ? " xen-forge-progress-error" : "");
      const txt = st.message || " ";
      if (el.getAttribute("role") !== role) el.setAttribute("role", role);
      if (el.getAttribute("aria-live") !== live) el.setAttribute("aria-live", live);
      if (el.className !== cls) el.className = cls;
      if (st.message) {
        if (el.getAttribute("title") !== st.message) el.setAttribute("title", st.message);
      } else if (el.hasAttribute("title")) el.removeAttribute("title");
      if (el.textContent !== txt) el.textContent = txt;
    };
    apply();
    return store.subscribe(apply);
  }, []);
  return u.jsx("div", {
    ref,
    "data-forge-progress-line": "true",
    "data-forge-hearing-status": "true",
    role: init.error ? "alert" : "status",
    "aria-live": init.error ? "assertive" : "polite",
    "aria-atomic": "true",
    className: "xen-forge-progress-line" + (init.error ? " xen-forge-progress-error" : ""),
    title: init.message || undefined,
    children: init.message || " "
  });
}
window.__ForgeBottomStatusState = __ForgeBottomStatusState;
function __ForgeF38History() {
  const undo = pe((z) => z.undo),
    redo = pe((z) => z.redo),
    clear = pe((z) => z.clearCanvas),
    reset = pe((z) => z.resetForgeMainPath),
    uN = pe((z) => z.undoStack.length),
    rN = pe((z) => z.redoStack.length),
    ctx = pe((z) => z.sourceAssetContext);
  return u.jsxs("div", {
    className: "flex flex-wrap items-center gap-1.5",
    role: "group",
    "aria-label": "Workbench history",
    "data-forge-draw-history": "true",
    children: [
      u.jsx(__ForgeSpectrumToggle, {}),
      u.jsx("button", {
        type: "button",
        onClick: undo,
        disabled: uN === 0,
        title: ctx === "forge3_main" ? "Undo: Main Path (Ctrl+Z)" : "Undo: Workbench (Ctrl+Z)",
        className:
          "h-7 rounded bg-gray-800 px-2 text-gray-200 hover:bg-gray-700 disabled:opacity-30",
        children: "↶ Undo"
      }),
      u.jsx("button", {
        type: "button",
        onClick: redo,
        disabled: rN === 0,
        title: "Redo (Ctrl+Y)",
        className:
          "h-7 rounded bg-gray-800 px-2 text-gray-200 hover:bg-gray-700 disabled:opacity-30",
        children: "↷ Redo"
      }),
      u.jsx("button", {
        type: "button",
        onClick: clear,
        title: "Clear Workbench",
        className: "h-7 rounded bg-red-900/50 px-2 text-red-300 hover:bg-red-800",
        "aria-label": "Clear Workbench",
        children: "🗑️"
      }),
      u.jsx("button", {
        type: "button",
        onClick: reset,
        title: "Reset Forge Main Path",
        className: "h-7 rounded bg-amber-900/50 px-2 text-amber-200 hover:bg-amber-800",
        "aria-label": "Reset Forge Main Path",
        children: "⟲"
      })
    ]
  });
}
function BWe({
  onBack: e,
  variant: t = "legacy",
  sidebarTop: n,
  forge3Lens: r = "hear",
  footerContent: a,
  externalAudioUploadFile: o = null,
  externalAudioUploadOrigin: i = null,
  entryScrollIntent: s = null,
  onExternalAudioUploadConsumed: l,
  onEntryScrollIntentConsumed: c
}) {
  const d = P.useRef(/** @type {HTMLElement | null} */ (null)),
    p = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    [f, b] = P.useState(!0),
    [__forgeSidebarCollapsed, __setForgeSidebarCollapsed] = P.useState(!1),
    [__forgeWaveFirst, __setForgeWaveFirst] = P.useState(() => {
      try {
        return !!(
          typeof __xenLoadForgeViewPrefs === "function" && __xenLoadForgeViewPrefs().waveFirst
        );
      } catch {
        return false;
      }
    }),
    [__swappedRackHost, __setSwappedRackHost] = P.useState(null),
    [__swappedDonorHost, __setSwappedDonorHost] = P.useState(null),
    [__advancedOpen, __setAdvancedOpen] = P.useState(false),
    [g] = P.useState(!1),
    [y, x] = P.useState("classic"),
    [A, M] = P.useState(null),
    [v, w] = P.useState(!1),
    [R, k] = P.useState(!1),
    [I, E] = P.useState(null),
    B = pe((Se) => Se.materialExport),
    O = pe((Se) => Se.updateMaterialExport),
    _ = pe((Se) => Se.spectralData),
    G = pe((Se) => Se.sourceAsset),
    j = pe((Se) => Se.synthMode),
    N = pe((Se) => Se.waveformMix),
    W = pe((Se) => Se.embodimentField),
    V = pe((Se) => Se.embodimentStatus),
    U = pe((Se) => Se.embodimentMessage),
    H = pe((Se) => Se.embodimentLayersVisibility),
    q = pe((Se) => Se.setEmbodimentField),
    K = pe((Se) => Se.setEmbodimentStatus),
    Y = pe((Se) => Se.setEmbodimentLayersVisibility),
    J = pe((Se) => Se.carrierDonorV2),
    Z = pe((Se) => Se.carrierIntegralSelection),
    te = pe((Se) => Se.carrierIntegralSynthLab),
    X = pe((Se) => Se.spectralEmbodimentSourceAsset),
    {
      donorState: Q,
      donorReady: ne,
      donorPhase: ee,
      donorError: ie,
      donorRenderProgress: de,
      donorFigurePrepared: oe,
      extractionGeneration: ue,
      donorProofActive: fe,
      stopDonorAudition: he,
      handleDonorInputChange: re,
      handleDonorPreview: le,
      handleDonorProof: Ae,
      selectOtherHearing: ce,
      donorRegisterPolicy: ge,
      donorRegisterAvailable: Ce,
      handleDonorRegisterPolicy: Re,
      donorRenderMethod: se,
      donorHybridAvailable: xe,
      handleDonorRenderMethod: Be
    } = v5e(),
    Ie = P.useRef(null);
  const __toggleForgeWaveFirst = P.useCallback(() => {
    __setForgeWaveFirst((prev) => {
      const next = !prev;
      try {
        if (typeof __xenSaveForgeViewPrefs === "function")
          __xenSaveForgeViewPrefs({ waveFirst: next });
      } catch {}
      return next;
    });
  }, []);
  P.useEffect(() => {
    if (t !== "forge3") return;
    window.dispatchEvent(
      new CustomEvent("xensonar:forge-layout-swap", { detail: { waveFirst: __forgeWaveFirst } })
    );
    const raf =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(() => window.dispatchEvent(new Event("resize")))
        : 0;
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [t, __forgeWaveFirst]);
  const __waveAutoCollapseOwned = P.useRef(false),
    __forgeSidebarNow = P.useRef(__forgeSidebarCollapsed);
  P.useEffect(() => {
    __forgeSidebarNow.current = __forgeSidebarCollapsed;
  }, [__forgeSidebarCollapsed]);
  P.useEffect(() => {
    if (t !== "forge3") return;
    const onVisibility = (event) => {
      if (event.detail?.open === true) {
        if (!__forgeSidebarNow.current) {
          __waveAutoCollapseOwned.current = true;
          __forgeSidebarNow.current = true;
          __setForgeSidebarCollapsed(true);
        }
      } else if (event.detail?.open === false && __waveAutoCollapseOwned.current) {
        __waveAutoCollapseOwned.current = false;
        __forgeSidebarNow.current = false;
        __setForgeSidebarCollapsed(false);
      }
    };
    window.addEventListener("xensonar:wave-editor-visibility", onVisibility);
    return () => window.removeEventListener("xensonar:wave-editor-visibility", onVisibility);
  }, [t]);

  (P.useEffect(() => {
    d.current?.focus({
      preventScroll: !0
    });
  }, []),
    P.useEffect(() => {
      const flushDirty = () => {
        const st = pe.getState();
        st.audioBufferDirty && (xt.invalidateBuffer(), st.setAudioBufferDirty(!1));
      };
      flushDirty();
      return pe.subscribe(flushDirty);
    }, []),
    P.useEffect(() => {
      const Se = g3(G, "main");
      return () => {
        Se?.markReleased("spectral-forge-main-source-asset-context-replaced");
      };
    }, [G]),
    P.useEffect(() => {
      const Se = g3(X, "embodiment");
      return () => {
        Se?.markReleased("spectral-forge-embodiment-source-asset-context-replaced");
      };
    }, [X]),
    FWe(f, B, t, y));
  const Qe = () => {
      window.setTimeout(() => {
        p.current?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }, 80);
    },
    Ne = P.useMemo(() => Zp(B.bars, B.bpm, B.beatsPerBar), [B.bars, B.bpm, B.beatsPerBar]),
    Ye = P.useRef(`${pe.getState().renderVersion}:${Ne}`),
    eeRef = P.useRef(ee),
    heRef = P.useRef(he);
  eeRef.current = ee;
  heRef.current = he;
  P.useEffect(() => {
    let timer = 0;
    const scheduleEmbodiment = () => {
      timer && (window.clearTimeout(timer), (timer = 0));
      if (!ne || (J.donorUseMode !== "timbre_projection" && !Q.selected)) return;
      timer = window.setTimeout(() => {
        timer = 0;
        const be = pe.getState();
        q(GU(be.spectralData, Ne), "ready", "Carrier Figure · Sound Material Ready");
      }, 150);
    };
    const syncVersion = () => {
      const nextKey = `${pe.getState().renderVersion}:${Ne}`;
      if (Ye.current !== nextKey) {
        Ye.current = nextKey;
        (eeRef.current === "rendering" || eeRef.current === "playing") && heRef.current();
        scheduleEmbodiment();
      }
    };
    scheduleEmbodiment();
    syncVersion();
    const unsub = pe.subscribe(syncVersion);
    return () => {
      unsub();
      timer && window.clearTimeout(timer);
    };
  }, [ne, Q.model, Q.selected, J.donorUseMode, Ne, q]);
  const Ve = t === "forge3" ? "← Back to III.2" : "← Back to V",
    tt = P.useMemo(
      () =>
        cVe({
          spectralData: _,
          synthMode: j,
          waveformMix: N,
          sourceView: "energy",
          activeWorkspace: "wave-material"
        }),
      [_, j, N]
    ),
    dt = async ({ name: Se, stampData: be }) => {
      const ve = await xt.renderToBuffer(LWe(be), j, N),
        Je = lg(ve);
      await u$({
        blob: Je,
        name: `${az(Se, "stempel-sample")}.wav`
      });
    },
    {
      isFrontV2Field: gt,
      runValidation: Ge,
      downloadValidationReport: Te,
      sendToMaterialspur: rt,
      downloadValidationBundle: lt
    } = EWe({
      spectralData: _,
      synthMode: j,
      waveformMix: N,
      sourceAsset: G,
      spectralEmbodimentSourceAsset: X,
      embodimentField: W,
      embodimentStatus: V,
      donorReady: ne,
      carrierIntegralSelection: Z,
      carrierIntegralSynthLab: te,
      materialExport: B,
      intendedLoopDuration: Ne,
      validationReport: A,
      setValidationBusy: w,
      setValidationReport: M,
      setMaterialSendBusy: k,
      setLastMaterialEntry: E,
      setEmbodimentStatus: K
    }),
    ut = (Se) =>
      IWe({
        payload: Se,
        extractionGeneration: ue,
        stopDonorAudition: he,
        clearLocalValidationState: () => {
          (M(null), E(null));
        },
        setForge3AudioMode: x,
        renderVersion: pe.getState().renderVersion,
        spectralData: _,
        materialExport: /** @type {any} */ ({
          bars: B.bars,
          bpm: B.bpm
        }),
        transferProfile: J.transferProfile,
        intendedLoopDuration: Ne
      }),
    at = (Se) => {
      Y({
        [Se]: !H[Se]
      });
    },
    qe = async () => {
      if (pe.getState().carrierDonorV2.donorUseMode === "timbre_projection") {
        await le();
        return;
      }
      if (!gt()) return;
      const Se = pe.getState().carrierDonorV2,
        be = pe.getState().spectralEmbodimentSourceAsset ?? G;
      !Se.skeleton ||
        !Se.donorAtlas ||
        (Se.donorUseMode !== "timbre_projection" && !Se.bindingPreview.length) ||
        (await xt.playCarrierDonorV2Preview(
          _,
          j,
          N,
          Se.skeleton,
          Se.bindingPreview,
          Se.donorAtlas,
          Se.materialField,
          Se.materialAllocationPreview,
          be,
          Se.transferProfile,
          Ne,
          Se.donorUseMode,
          0
        ));
    },
    mt =
      ne || W?.builtFromSignature?.startsWith("carrier-donor-v2:") ? "carrier_donor_v2" : "legacy",
    It =
      J.donorUseMode === "timbre_projection" || Q.selected
        ? ne
        : mt === "carrier_donor_v2" && J.freshness.renderEligibility.canPreviewV2,
    Ct = It ? (ne ? "Sound Material Ready" : "V2 Ready") : "missing",
    St = It
      ? "V2 Ready · " + B.bars + " bars · " + Ne.toFixed(2) + "s"
      : V === "ready"
        ? "ready"
        : V === "building"
          ? "building"
          : V === "error"
            ? "Error"
            : "missing",
    At =
      t === "forge3"
        ? u.jsxs("div", {
            "data-forge-wave-first": __forgeWaveFirst ? "true" : "false",
            className: "flex flex-col gap-3 text-white select-none",
            children: [
              u.jsxs("section", {
                id: "spectralforge-station-draw",
                "data-forge-station": "draw",
                style: { order: __forgeWaveFirst ? 2 : 1 },
                className:
                  "scroll-mt-4 overflow-hidden border border-neutral-800 border-t-2 border-t-violet-500/70 bg-gray-950",
                children: [
                  u.jsx("header", {
                    className:
                      "xen-forge-draw-header flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 bg-neutral-950 px-3 py-2",
                    children: u.jsxs(u.Fragment, {
                      children: [
                        u.jsxs("div", {
                          className: "xen-forge-draw-lead flex items-center gap-2",
                          children: [
                            u.jsx("button", {
                              type: "button",
                              "data-forge-layout-swap": "true",
                              "aria-pressed": __forgeWaveFirst,
                              "aria-label": __forgeWaveFirst
                                ? "Restore Spectral Forge above Audio Intake"
                                : "Swap Audio Intake above Spectral Forge",
                              title: __forgeWaveFirst
                                ? "Restore layout · Spectral Forge on top, Audio Intake below"
                                : "Swap layout · Move Audio Intake to top, Spectral Forge below above the action rack",
                              onClick: __toggleForgeWaveFirst,
                              className:
                                "xen-forge-layout-swap-btn flex h-[31px] w-[34px] items-center justify-center rounded border text-base font-bold leading-none transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300 " +
                                (__forgeWaveFirst
                                  ? "border-cyan-400 bg-cyan-900/60 text-cyan-100 shadow-[0_0_8px_rgba(34,211,238,0.35)] hover:bg-cyan-800/70"
                                  : "border-pink-600/80 bg-pink-950/40 text-pink-200 hover:bg-pink-900/60"),
                              children: u.jsxs("svg", {
                                width: "18",
                                height: "18",
                                viewBox: "0 0 20 20",
                                fill: "none",
                                stroke: "currentColor",
                                strokeWidth: "1.9",
                                strokeLinecap: "round",
                                strokeLinejoin: "round",
                                "aria-hidden": "true",
                                children: [
                                  u.jsx("path", { d: "M6.5 16V4" }),
                                  u.jsx("path", { d: "M3 7.5L6.5 4L10 7.5" }),
                                  u.jsx("path", { d: "M13.5 4V16" }),
                                  u.jsx("path", { d: "M10 12.5L13.5 16L17 12.5" })
                                ]
                              })
                            }),
                            u.jsx(__ForgeHeaderPlay, {})
                          ]
                        }),
                        u.jsx(__ForgeHeaderPitch, {}),
                        u.jsx(__ForgeF38History, {}),
                        u.jsxs(u.Fragment, {
                          children: [
                            u.jsx("button", {
                              type: "button",
                              "data-forge-down-corner": true,
                              className: "xen-forge-down-corner",
                              "aria-label": "Scroll to the very bottom",
                              onClick: (e) => __forgeScrollCompletelyDown(e.currentTarget)
                            }),
                            u.jsx("button", {
                              type: "button",
                              "data-forge-down-corner-inner": true,
                              className: "xen-forge-down-corner-inner",
                              "aria-label": "Scroll down to the Forge UP controls",
                              onClick: __forgeScrollToForgeActionRack
                            })
                          ]
                        })
                      ]
                    })
                  }),
                  u.jsxs("div", {
                    className: "flex min-h-[560px] min-w-0 overflow-hidden",
                    children: [
                      u.jsx(b4e, {}),
                      u.jsxs("div", {
                        className: "flex min-w-0 flex-1 flex-col",
                        children: [
                          u.jsx("div", {
                            className:
                              t === "forge3"
                                ? "flex min-h-[470px] shrink-0 flex-col md:min-h-[550px] lg:min-h-[630px]"
                                : "flex min-h-[440px] shrink-0 flex-col md:min-h-[520px] lg:min-h-[600px]",
                            style:
                              t === "forge3" &&
                              __forgeSidebarCollapsed &&
                              !__waveAutoCollapseOwned.current
                                ? {
                                    minHeight: "min(88vh, 1000px)"
                                  }
                                : void 0,
                            children: u.jsx(r4e, {
                              variant: t,
                              forge3Lens: r,
                              showTraceLayer: g
                            })
                          }),
                          u.jsx("div", { "data-forge-brush-row": true, children: u.jsx(C4e, {}) }),
                          u.jsx("section", {
                            id: "spectralforge-station-output",
                            "data-forge-transport-under-canvas": true,
                            className: "min-w-0 border-t border-emerald-900/60",
                            children: u.jsx(C6e, {
                              ref: Ie,
                              variant: t,
                              forge3AudioMode: y,
                              onChangeForge3AudioMode: x
                            })
                          })
                        ]
                      })
                    ]
                  })
                ]
              }),
              u.jsxs("section", {
                id: "spectralforge-station-material",
                "data-forge-station": "material",
                style: { order: __forgeWaveFirst ? 1 : 2 },
                className:
                  "scroll-mt-4 overflow-hidden border border-neutral-800 border-t-2 border-t-cyan-500/70 bg-gray-950",
                children: [
                  u.jsx("header", {
                    className:
                      "flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 bg-neutral-950 px-3 py-2",
                    children: u.jsx("h2", {
                      className: "text-sm font-semibold text-neutral-100",
                      children: "Sound Material · Donor"
                    })
                  }),
                  u.jsx(CGe, {
                    sourceAdapters: [rVe, aVe],
                    targetAdapter: oVe,
                    rawTargetAdapter: iVe,
                    rawRootFollowTargetAdapter: sVe,
                    rawMelodicPinkLaneTargetAdapter: lVe,
                    rawMelodicSampleTargetAdapter: tt,
                    onMetaPatch: (Se) => O(Se),
                    meter: {
                      bpm: B.bpm,
                      bars: B.bars,
                      guideSegments: B.guideSegments,
                      guideMarkers: B.guideMarkers
                    },
                    persistenceKey: `spectral-${t}`,
                    externalLoadFile: o,
                    externalLoadOrigin: i,
                    entryScrollIntent: s,
                    onExternalLoadConsumed: l,
                    onEntryScrollIntentConsumed: c,
                    loadButtonLabel: "Import Audio",
                    onDonorInputChange: re,
                    onEmbodyTimbre: ut,
                    exportMeta: {
                      name: B.name,
                      role: B.role,
                      bpm: B.bpm,
                      bars: B.bars,
                      beatsPerBar: B.beatsPerBar,
                      guideSegments: B.guideSegments,
                      rootHz: B.rootHz
                    },
                    timbreStatusLabel: Ct,
                    embodimentStatusLabel: St,
                    controlsPortalTarget:
                      t === "forge3" && __forgeWaveFirst ? __swappedRackHost : null,
                    donorLibraryPortalTarget:
                      t === "forge3" && __forgeWaveFirst ? __swappedDonorHost : null,
                    waveFirst: t === "forge3" && __forgeWaveFirst
                  })
                ]
              }),
              u.jsx("div", {
                ref: __setSwappedDonorHost,
                "data-forge-swapped-donor-host": "true",
                hidden: !__forgeWaveFirst,
                style: { order: 3 },
                className: __forgeWaveFirst
                  ? "xen-raw-intake-compact text-xs text-neutral-300"
                  : "hidden"
              }),
              u.jsx("div", {
                ref: __setSwappedRackHost,
                "data-forge-swapped-action-rack": "true",
                hidden: !__forgeWaveFirst,
                style: { order: 4 },
                className: __forgeWaveFirst
                  ? "xen-raw-intake-compact border border-neutral-800 bg-neutral-950/80 px-2.5 py-2 text-xs text-neutral-300"
                  : "hidden"
              }),
              null,
              null,
              t === "forge3"
                ? u.jsxs("details", {
                    "data-forge-advanced": "v1",
                    style: { order: 5 },
                    className:
                      "mx-3 mb-3 rounded border border-neutral-800 bg-neutral-950/50 text-xs text-neutral-300",
                    onToggle: (Se) => __setAdvancedOpen(Se.currentTarget.open),
                    children: [
                      u.jsx("summary", {
                        className:
                          "cursor-pointer select-none px-3 py-2 text-neutral-400 hover:text-neutral-100",
                        children: "Additional Sound Paths & Diagnostics"
                      }),
                      u.jsx("div", {
                        "data-forge-material-diagnostics-slot": "true",
                        className: "space-y-2 border-t border-neutral-800 p-3"
                      }),
                      __advancedOpen &&
                        u.jsxs("div", {
                          className: "space-y-3 border-t border-neutral-800 p-3",
                          children: [
                            u.jsxs("label", {
                              className:
                                "flex items-center gap-3 px-3 py-2 text-xs text-neutral-300",
                              children: [
                                "Sound Transfer",
                                u.jsx("select", {
                                  className:
                                    "rounded border border-neutral-700 bg-neutral-900 px-2 py-1",
                                  value: J.donorUseMode,
                                  disabled: J.busy !== "none",
                                  onChange: (Se) => {
                                    (xt.stop(),
                                      pe.getState().setCarrierDonorV2DonorUseMode(/** @type {any} */ (Se.target.value)),
                                      M(null),
                                      E(null));
                                  },
                                  children: Object.entries(XLe).map(([Se, be]) =>
                                    u.jsx(
                                      "option",
                                      {
                                        value: Se,
                                        children: be
                                      },
                                      Se
                                    )
                                  )
                                })
                              ]
                            }),
                            u.jsx(YGe, {
                              embodimentField: W,
                              embodimentStatus: V,
                              embodimentMessage: U,
                              embodimentLayersVisibility: H,
                              v2ValidationReport: A,
                              fieldMode: mt,
                              previewAvailable: It,
                              previewPhase: ee,
                              previewError: ie,
                              validationBusy: v,
                              onToggleLayer: at,
                              onPlayPreview: qe,
                              onRunValidation: Ge,
                              onDownloadValidationReport: Te,
                              onDownloadValidationBundle: lt,
                              onSendToMaterialspur: rt,
                              materialspurSendBusy: R,
                              materialspurEntryLabel: I ? I.name + " · " + I.bars + " bars" : null
                            }),
                            a
                          ]
                        })
                    ]
                  })
                : u.jsxs(u.Fragment, {
                    children: [
                      u.jsxs("label", {
                        className: "flex items-center gap-3 px-3 py-2 text-xs text-neutral-300",
                        children: [
                          "Sound Transfer",
                          u.jsx("select", {
                            className: "rounded border border-neutral-700 bg-neutral-900 px-2 py-1",
                            value: J.donorUseMode,
                            disabled: J.busy !== "none",
                            onChange: (Se) => {
                              (xt.stop(),
                                pe.getState().setCarrierDonorV2DonorUseMode(/** @type {any} */ (Se.target.value)),
                                M(null),
                                E(null));
                            },
                            children: Object.entries(XLe).map(([Se, be]) =>
                              u.jsx(
                                "option",
                                {
                                  value: Se,
                                  children: be
                                },
                                Se
                              )
                            )
                          })
                        ]
                      }),
                      u.jsx(YGe, {
                        embodimentField: W,
                        embodimentStatus: V,
                        embodimentMessage: U,
                        embodimentLayersVisibility: H,
                        v2ValidationReport: A,
                        fieldMode: mt,
                        previewAvailable: It,
                        previewPhase: ee,
                        previewError: ie,
                        validationBusy: v,
                        onToggleLayer: at,
                        onPlayPreview: qe,
                        onRunValidation: Ge,
                        onDownloadValidationReport: Te,
                        onDownloadValidationBundle: lt,
                        onSendToMaterialspur: rt,
                        materialspurSendBusy: R,
                        materialspurEntryLabel: I ? I.name + " · " + I.bars + " bars" : null
                      })
                    ]
                  })
            ]
          })
        : u.jsx("div", {
            className: "space-y-3",
            children: u.jsxs("div", {
              className:
                "flex min-h-[720px] overflow-hidden border border-neutral-800 bg-gray-950 text-white select-none",
              children: [
                u.jsx(b4e, {}),
                u.jsxs("div", {
                  className: "flex min-h-0 min-w-0 flex-1 flex-col",
                  style: {
                    overscrollBehavior: "auto"
                  },
                  children: [
                    u.jsx("div", {
                      className:
                        "flex min-h-[440px] shrink-0 flex-col md:min-h-[520px] lg:min-h-[600px]",
                      children: u.jsx(r4e, {
                        variant: t,
                        forge3Lens: r,
                        showTraceLayer: g
                      })
                    }),
                    u.jsx(C6e, {
                      ref: Ie,
                      variant: t,
                      forge3AudioMode: y,
                      onChangeForge3AudioMode: x
                    }),
                    u.jsx(C4e, {}),
                    u.jsx(CGe, {
                      sourceAdapters: [rVe, aVe],
                      targetAdapter: oVe,
                      rawTargetAdapter: iVe,
                      rawRootFollowTargetAdapter: sVe,
                      rawMelodicPinkLaneTargetAdapter: lVe,
                      rawMelodicSampleTargetAdapter: tt,
                      onMetaPatch: (Se) => O(Se),
                      meter: {
                        bpm: B.bpm,
                        bars: B.bars,
                        guideSegments: B.guideSegments,
                        guideMarkers: B.guideMarkers
                      },
                      persistenceKey: `spectral-${t}`,
                      externalLoadFile: o,
                      externalLoadOrigin: i,
                      entryScrollIntent: s,
                      onExternalLoadConsumed: l,
                      onEntryScrollIntentConsumed: c,
                      loadButtonLabel: "Import Audio",
                      onDonorInputChange: re,
                      onEmbodyTimbre: ut,
                      exportMeta: {
                        name: B.name,
                        role: B.role,
                        bpm: B.bpm,
                        bars: B.bars,
                        beatsPerBar: B.beatsPerBar,
                        guideSegments: B.guideSegments
                      },
                      timbreStatusLabel: Ct,
                      embodimentStatusLabel: St
                    }),
                    t === "forge3"
                      ? u.jsxs("details", {
                          "data-forge-advanced": "v1",
                          className:
                            "mx-3 mb-3 rounded border border-neutral-800 bg-neutral-950/50 text-xs text-neutral-300",
                          onToggle: (Se) => __setAdvancedOpen(Se.currentTarget.open),
                          children: [
                            u.jsx("summary", {
                              className:
                                "cursor-pointer select-none px-3 py-2 text-neutral-400 hover:text-neutral-100",
                              children: "Additional Sound Paths & Diagnostics"
                            }),
                            u.jsx("div", {
                              "data-forge-material-diagnostics-slot": "true",
                              className: "space-y-2 border-t border-neutral-800 p-3"
                            }),
                            __advancedOpen &&
                              u.jsxs("div", {
                                className: "space-y-3 border-t border-neutral-800 p-3",
                                children: [
                                  u.jsxs("label", {
                                    className:
                                      "flex items-center gap-3 px-3 py-2 text-xs text-neutral-300",
                                    children: [
                                      "Sound Transfer",
                                      u.jsx("select", {
                                        className:
                                          "rounded border border-neutral-700 bg-neutral-900 px-2 py-1",
                                        value: J.donorUseMode,
                                        disabled: J.busy !== "none",
                                        onChange: (Se) => {
                                          (xt.stop(),
                                            pe
                                              .getState()
                                              .setCarrierDonorV2DonorUseMode(/** @type {any} */ (Se.target.value)),
                                            M(null),
                                            E(null));
                                        },
                                        children: Object.entries(XLe).map(([Se, be]) =>
                                          u.jsx(
                                            "option",
                                            {
                                              value: Se,
                                              children: be
                                            },
                                            Se
                                          )
                                        )
                                      })
                                    ]
                                  }),
                                  u.jsx(YGe, {
                                    embodimentField: W,
                                    embodimentStatus: V,
                                    embodimentMessage: U,
                                    embodimentLayersVisibility: H,
                                    v2ValidationReport: A,
                                    fieldMode: mt,
                                    previewAvailable: It,
                                    previewPhase: ee,
                                    previewError: ie,
                                    validationBusy: v,
                                    onToggleLayer: at,
                                    onPlayPreview: qe,
                                    onRunValidation: Ge,
                                    onDownloadValidationReport: Te,
                                    onDownloadValidationBundle: lt,
                                    onSendToMaterialspur: rt,
                                    materialspurSendBusy: R,
                                    materialspurEntryLabel: I
                                      ? I.name + " · " + I.bars + " bars"
                                      : null
                                  }),
                                  a
                                ]
                              })
                          ]
                        })
                      : u.jsxs(u.Fragment, {
                          children: [
                            u.jsxs("label", {
                              className:
                                "flex items-center gap-3 px-3 py-2 text-xs text-neutral-300",
                              children: [
                                "Sound Transfer",
                                u.jsx("select", {
                                  className:
                                    "rounded border border-neutral-700 bg-neutral-900 px-2 py-1",
                                  value: J.donorUseMode,
                                  disabled: J.busy !== "none",
                                  onChange: (Se) => {
                                    (xt.stop(),
                                      pe.getState().setCarrierDonorV2DonorUseMode(/** @type {any} */ (Se.target.value)),
                                      M(null),
                                      E(null));
                                  },
                                  children: Object.entries(XLe).map(([Se, be]) =>
                                    u.jsx(
                                      "option",
                                      {
                                        value: Se,
                                        children: be
                                      },
                                      Se
                                    )
                                  )
                                })
                              ]
                            }),
                            u.jsx(YGe, {
                              embodimentField: W,
                              embodimentStatus: V,
                              embodimentMessage: U,
                              embodimentLayersVisibility: H,
                              v2ValidationReport: A,
                              fieldMode: mt,
                              previewAvailable: It,
                              previewPhase: ee,
                              previewError: ie,
                              validationBusy: v,
                              onToggleLayer: at,
                              onPlayPreview: qe,
                              onRunValidation: Ge,
                              onDownloadValidationReport: Te,
                              onDownloadValidationBundle: lt,
                              onSendToMaterialspur: rt,
                              materialspurSendBusy: R,
                              materialspurEntryLabel: I ? I.name + " · " + I.bars + " bars" : null
                            })
                          ]
                        })
                  ]
                }),
                u.jsx(QGe, {
                  donorReady: ne,
                  donorProofReady: !!Q.model?.bodyV3?.frames.length,
                  donorSelected: Q.selected,
                  donorPhase: ee,
                  donorError: ie,
                  donorProgress: de,
                  donorPrepared: oe,
                  onDonorPreview: () => le(),
                  onOtherHearing: ce,
                  donorProofActive: fe,
                  donorSimilarity: Q.model?.bodyV3?.reconstructionSimilarity,
                  donorEventCount: Q.model?.bodyV3?.detectedEventCount,
                  donorRegisterPolicy: ge,
                  donorRegisterAvailable: Ce,
                  onDonorRegisterPolicy: Re,
                  donorRenderMethod: se,
                  donorHybridAvailable: xe,
                  onDonorRenderMethod: Be,
                  onDonorProof: (Se) => Ae(Se)
                })
              ]
            })
          });
  return u.jsxs("section", {
    ref: d,
    tabIndex: 0,
    onFocus: () => b(!0),
    onBlur: (Se) => {
      d.current?.contains(/** @type {Node | null} */ (Se.relatedTarget)) || b(!1);
    },
    onMouseDown: () => b(!0),
    "data-wheel-allow-scroll": "true",
    "data-xensonar-scroll-island": "spectralforge-page",
    className: "space-y-4 outline-none",
    children: [
      t === "forge3"
        ? null
        : u.jsx(JGe, {
            bars: B.bars,
            guideSegments: B.guideSegments,
            backLabel: Ve,
            showImageImport: t === "forge3",
            onBarsChange: (Se) =>
              O({
                bars: Se
              }),
            onGuideSegmentsChange: (Se) =>
              O({
                guideSegments: Se
              }),
            onBack: e,
            onOpenImageImport: () => Ie.current?.openImageImportDialog(),
            showStationNav: t === "forge3"
          }),
      u.jsxs("div", {
        "data-forge-sidebar-grid": t === "forge3" ? "true" : "legacy",
        "data-forge-sidebar-collapsed":
          t === "forge3" && __forgeSidebarCollapsed ? "true" : "false",
        "data-forge-wave-first": t === "forge3" && __forgeWaveFirst ? "true" : "false",
        style:
          t === "forge3" && __forgeSidebarCollapsed
            ? {
                gridTemplateColumns: "minmax(0,1fr) 44px"
              }
            : void 0,
        className:
          "grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_26rem]",
        children: [
          u.jsxs("div", {
            className: "space-y-3",
            children: [
              u.jsx("div", {
                ref: p,
                "data-xensonar-spectralforge-workmode-header": "true",
                className: "h-0",
                "aria-hidden": "true"
              }),
              u.jsx("div", {
                className: "space-y-3",
                children: At
              }),
              t === "forge3" ? null : a
            ]
          }),
          u.jsx(tVe, {
            variant: t,
            sidebarTop: n,
            collapsed: t === "forge3" && __forgeSidebarCollapsed,
            onToggle: () => {
              __waveAutoCollapseOwned.current = false;
              __forgeSidebarNow.current = !__forgeSidebarNow.current;
              __setForgeSidebarCollapsed((Se) => !Se);
            },
            onOpenGestureProjectsInSpectralForge: Qe,
            onSendStampAsMelodicSample: dt,
            donorSelected: Q.selected,
            hearingPanel:
              t === "forge3"
                ? u.jsx(QGe, {
                    layout: "picker",
                    donorReady: ne,
                    donorProofReady: !!Q.model?.bodyV3?.frames.length,
                    donorSelected: Q.selected,
                    donorPhase: ee,
                    donorError: ie,
                    donorProgress: de,
                    donorPrepared: oe,
                    onDonorPreview: () => le(),
                    onOtherHearing: ce,
                    donorProofActive: fe,
                    donorSimilarity: Q.model?.bodyV3?.reconstructionSimilarity,
                    donorEventCount: Q.model?.bodyV3?.detectedEventCount,
                    donorRegisterPolicy: ge,
                    donorRegisterAvailable: Ce,
                    onDonorRegisterPolicy: Re,
                    donorRenderMethod: se,
                    donorHybridAvailable: xe,
                    onDonorRenderMethod: Be,
                    onDonorProof: (Se) => Ae(Se)
                  })
                : null
          })
        ]
      })
    ]
  });
}
function Zl() {
  const e = AB();
  return CR({
    ...e,
    brush: { ...e.brush, brushSize: 7, intensity: 0.42, hardness: 0.46, grainSize: 0.56 },
    hardBrush: { ...e.hardBrush, brushSize: 4, intensity: 0.52, hardness: 1, grainSize: 0.55 },
    stamp: { ...e.stamp, brushSize: 22, intensity: 0.62, hardness: 0.52, grainSize: 0.58 },
    morph: {
      ...e.morph,
      brushSize: 80,
      intensity: 0.8,
      hardness: 0.46,
      grainSize: 0.6,
      morphMode: "push"
    },
    smudge: { ...e.smudge, brushSize: 14, intensity: 0.31, hardness: 0.54, grainSize: 0.6 },
    sourceTrace: {
      ...e.sourceTrace,
      brushSize: 18,
      intensity: 0.4,
      hardness: 0.62,
      grainSize: 0.62
    },
    threshold: { ...e.threshold, brushSize: 14, intensity: 0.34, hardness: 0.74, grainSize: 0.56 }
  });
}
function DWe() {
  const __fp = typeof __xenLoadForgeViewPrefs === "function" ? __xenLoadForgeViewPrefs() : null;
  return {
    version: "spectral-forge-project-v1",
    activeTool: "brush",
    toolProfiles: Zl(),
    spectralSnapshot: pe.getState().spectralData.cloneData(),
    materialExport: {
      name: "forge3-workshop",
      role: "loop",
      bpm: 108,
      bars: 4,
      beatsPerBar: 4,
      guideSegments: 4,
      guideMarkers: [0.25, 0.5, 0.75],
      beatGuideAudible: !1,
      beatGuideVolume: 0.35,
      loopPreview: !0
    },
    viewPort: { offsetX: 0, offsetY: 0, zoomX: 1, zoomY: 1 },
    synthMode: "granular",
    waveformMix: { sine: 1, sawtooth: 0, square: 0, triangle: 0 },
    colorMapName: __fp?.colorMapName || "magma",
    showGrainLayer: typeof __fp?.showGrainLayer === "boolean" ? __fp.showGrainLayer : !0,
    logScale: typeof __fp?.logScale === "boolean" ? __fp.logScale : !0,
    stampTransform: { scaleX: 1, scaleY: 1, rotation: 0, flipX: !1, flipY: !1 },
    sourceMeta: null
  };
}
/* Parked Forge workshop snapshot: captured when the workshop unmounts, restored on the next mount.
   Owned here (module scope of the cached lab room) because it is reassigned. */
let aP = null;
function oz() {
  const e = pe.getState();
  return {
    snapshot: e.createProjectSnapshot(),
    sourceAsset: e.sourceAsset,
    sourceAssetContext: e.sourceAssetContext,
    sourcePreviewMode: e.sourcePreviewMode,
    stampData: e.stampData,
    stampPhase: e.stampPhase,
    stampSelStart: e.stampSelStart,
    lineStart: e.lineStart
  };
}
function NWe(e) {
  (pe.getState().loadProjectSnapshot(e.snapshot),
    pe.setState((n) => ({
      toolProfiles: Zl(),
      toolSettings: qr(e.snapshot.activeTool, Zl()[e.snapshot.activeTool]),
      sourceAsset: e.sourceAsset,
      sourceAssetContext: e.sourceAssetContext ?? "forge3_reference",
      sourcePreviewMode: e.sourcePreviewMode,
      stampData: e.stampData,
      stampPhase: e.stampPhase,
      stampSelStart: e.stampSelStart,
      lineStart: e.lineStart,
      renderVersion: n.renderVersion + 1,
      audioBufferDirty: !0
    })));
}
function a0(/** @type {string} */ e, t) {
  pe.setState((n) => {
    const r = CR({ ...Zl(), ...(t ?? {}) });
    return {
      activeTool: e,
      toolProfiles: r,
      toolSettings: qr(e, r[e]),
      showGrainLayer: n.showGrainLayer,
      synthMode: "granular",
      renderVersion: n.renderVersion + 1,
      audioBufferDirty: !0
    };
  });
}
/** @param {string} e */ function ey(e) {
  if (e === "forge1") {
    a0("brush");
    return;
  }
  if (e === "steinmetz") {
    a0("hardBrush", {
      hardBrush: { ...Zl().hardBrush, eraseMode: !0, brushSize: 5, intensity: 0.58 }
    });
    return;
  }
  if (e === "knetmasse") {
    a0("morph", {
      morph: { ...Zl().morph, brushSize: 30, intensity: 0.3, hardness: 0.5, morphMode: "push" },
      smudge: { ...Zl().smudge, brushSize: 12, intensity: 0.28, hardness: 0.56 }
    });
    return;
  }
  if (e === "transplant") {
    a0("stamp", { stamp: { ...Zl().stamp, brushSize: 26, intensity: 0.66, hardness: 0.56 } });
    return;
  }
  a0("sourceTrace");
}
function iz() {
  __f333Stop();
  ys().clear();
  const e = DWe();
  (e.spectralSnapshot.fill(0),
    pe.getState().loadProjectSnapshot(e),
    pe.setState((n) => ({
      undoStack: [],
      redoStack: [],
      sourceAsset: null,
      sourcePreviewMode: "forge",
      stampData: null,
      stampPhase: "idle",
      stampSelStart: null,
      lineStart: null,
      toolProfiles: Zl(),
      toolSettings: qr("brush", Zl().brush),
      renderVersion: n.renderVersion + 1,
      audioBufferDirty: !0
    })));
}
function OWe({
  onBack: e,
  externalAudioUploadFile: t = null,
  externalAudioUploadOrigin: n = null,
  entryScrollIntent: r = null,
  onExternalAudioUploadConsumed: a,
  onEntryScrollIntentConsumed: o
}) {
  const i = P.useRef(null),
    [__carrierEntry, __setCarrierEntry] = P.useState(() => __f334HasPendingCarrier()),
    __externalEntry = P.useRef({ file: t, intent: r });
  P.useEffect(() => {
    const previous = __externalEntry.current;
    __externalEntry.current = { file: t, intent: r };
    if ((t !== previous.file || r !== previous.intent) && (t || r)) __setCarrierEntry(false);
  }, [t, r]);
  return (
    P.useLayoutEffect(() => {
      i.current = oz();
      aP ? NWe(aP) : __f333ReadCarrier(pe.getState().spectralData) || (iz(), a0("brush"));
      const receive = () => {
        if (__f334ReceiveCarrier()) __setCarrierEntry(true);
      };
      let live = true;
      const receiveField = async () => {
        const original = await __XenMetaEditE4Project.consumeValidated({
          inspectSource: (q) => __XenMetaEditResolver.inspectSource(q),
          readProject: (id) => Y7(id)
        });
        if (!live) return;
        if (original) {
          if (original.status !== "ready") {
            __f334Notice("Edit: " + original.reason);
            return;
          }
          try {
            pe.getState().loadProjectSnapshot(original.snapshot);
            __setCarrierEntry(true);
            __f334Notice(
              "Saved Figure Project opened in native Spectral Forge · original library entry unchanged."
            );
            requestAnimationFrame(() =>
              document
                .querySelector("#spectralforge-station-draw")
                ?.scrollIntoView({ block: "start", behavior: "auto" })
            );
          } catch (error) {
            __f334Notice(
              "Edit: " +
                (error instanceof Error ? error.message : "Project load failed.") +
                " Source archive unchanged."
            );
          }
          return;
        }
        const intent = await __XenMetaEditE4.consumeValidated({
          readBank: async () => Yp(),
          readMaterial: async (id) => {
            await __ensureMaterialLibraryHydrated();
            return (
              bs().entries.find((x) => x.id === id) ??
              (await Uhe(QT, id, "Failed to read field source"))
            );
          }
        });
        if (!live || !intent) return;
        if (intent.status !== "ready") {
          __f334Notice("Edit: " + intent.reason);
          return;
        }
        try {
          const carrier = __f334CommitCarrier(intent.transfer, {
            neutral: true,
            message:
              "Derived carrier field · stored continuous geometry is editable; this is not the original brush snapshot."
          });
          __setCarrierEntry(true);
          __f334Notice(
            "Derived carrier field opened in Spectral Forge · " +
              carrier.notes.length +
              " voices · source unchanged."
          );
          requestAnimationFrame(() =>
            document
              .querySelector("#spectralforge-station-draw")
              ?.scrollIntoView({ block: "start", behavior: "auto" })
          );
        } catch (error) {
          __f334Notice(
            "Edit: " +
              (error instanceof Error ? error.message : "Failed to materialize field.") +
              " Original source unchanged."
          );
        }
      };
      window.addEventListener(__f334TransferEvent, receive);
      window.addEventListener("xensonar:meta-edit-forge-field-ready", receiveField);
      receive();
      receiveField();
      return () => {
        live = false;
        window.removeEventListener(__f334TransferEvent, receive);
        window.removeEventListener("xensonar:meta-edit-forge-field-ready", receiveField);
        aP = oz();
        const s = i.current;
        if (!s) return;
        (pe.getState().loadProjectSnapshot(s.snapshot),
          pe.setState((c) => ({
            sourceAsset: s.sourceAsset,
            sourceAssetContext: s.sourceAssetContext ?? "forge3_reference",
            sourcePreviewMode: s.sourcePreviewMode,
            stampData: s.stampData,
            stampPhase: s.stampPhase,
            stampSelStart: s.stampSelStart,
            lineStart: s.lineStart,
            renderVersion: c.renderVersion + 1,
            audioBufferDirty: !0
          })));
      };
    }, []),
    u.jsx(BWe, {
      onBack: e,
      variant: "forge3",
      forge3Lens: "hear",
      externalAudioUploadFile: __carrierEntry ? null : t,
      externalAudioUploadOrigin: __carrierEntry ? null : n,
      entryScrollIntent: __carrierEntry ? null : r,
      onExternalAudioUploadConsumed: a,
      onEntryScrollIntentConsumed: o,
      footerContent: u.jsxs("div", {
        className:
          "space-y-3 rounded border border-neutral-800 bg-neutral-950/70 p-3 text-xs text-neutral-300",
        children: [
          u.jsxs("div", {
            className: "flex flex-wrap items-center gap-2",
            children: [
              u.jsx("span", {
                className: "uppercase tracking-[0.22em] text-neutral-500",
                children: "Quick Profiles"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => ey("forge1"),
                className: "rounded border border-neutral-700 px-3 py-1.5 hover:bg-neutral-900",
                children: "Direct Default"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => ey("steinmetz"),
                className: "rounded border border-neutral-700 px-3 py-1.5 hover:bg-neutral-900",
                children: "Stonecutter"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => ey("knetmasse"),
                className: "rounded border border-neutral-700 px-3 py-1.5 hover:bg-neutral-900",
                children: "Clay"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => ey("transplant"),
                className: "rounded border border-neutral-700 px-3 py-1.5 hover:bg-neutral-900",
                children: "Transplantation"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => ey("trace"),
                className: "rounded border border-neutral-700 px-3 py-1.5 hover:bg-neutral-900",
                children: "Trace Reading"
              }),
              u.jsx("button", {
                type: "button",
                onClick: iz,
                className:
                  "rounded border border-red-900/70 px-3 py-1.5 text-red-200 hover:bg-red-950/30",
                children: "Neutral-Reset"
              })
            ]
          }),
          u.jsxs("div", {
            className: "grid gap-3 md:grid-cols-2",
            children: [
              u.jsxs("div", {
                className:
                  "rounded border border-neutral-800 bg-neutral-950/60 p-3 leading-relaxed text-neutral-400",
                children: [
                  "Audio is imported below, roughly selected, finely set below, and previewed. Only after",
                  u.jsx("span", { className: "text-neutral-200", children: "Apply" }),
                  " does the loop land above as material in the spectral canvas. Images can be loaded directly into the workspace through the new Import Image button in SpectralForge."
                ]
              }),
              u.jsx("div", {
                className:
                  "rounded border border-neutral-800 bg-neutral-950/60 p-3 leading-relaxed text-neutral-400",
                children:
                  "SpectralForge is the body workbench for material you have already selected: morph, stamp, cut and read traces. For anyone extending it, the rule is simple: make the controls readable first, then bring the theory along."
              })
            ]
          })
        ]
      })
    })
  );
}
function jWe({
  onBack: e,
  onRequestModeChange: t,
  syntheticForgeLogicView: n,
  onSyntheticForgeLogicViewChange: r
}) {
  const [a, o] = P.useState(0);
  return (
    P.useEffect(() => {
      if (typeof window > "u") return;
      const i = () => o((s) => s + 1);
      return (window.addEventListener(yE, i), () => window.removeEventListener(yE, i));
    }, []),
    u.jsx(zWe, {
      onReset: () => t("experimental"),
      children: u.jsx(P.Suspense, {
        fallback: u.jsx("div", {
          className: "border border-violet-900/60 bg-violet-950/20 p-4 text-sm text-violet-100",
          children: "Loading SyntheticForge …"
        }),
        children: u.jsx(
          _We,
          {
            onBack: e,
            onRequestModeChange: t,
            externalLogicView: n,
            onExternalLogicViewChange: r,
            hideTopLogicSwitch: !0
          },
          a
        )
      })
    })
  );
}
function GWe({
  mode: e,
  syntheticForgeLogicView: t,
  modeHint: n,
  onModeChange: r,
  onSyntheticForgeLogicViewChange: a
}) {
  return u.jsxs("div", {
    className: "space-y-3 border border-neutral-800 bg-neutral-950/60 p-3 text-xs text-neutral-400",
    children: [
      u.jsx("div", {
        className: "uppercase tracking-[0.2em] text-neutral-500",
        children: "II Material Forge"
      }),
      u.jsxs("div", {
        className: "grid gap-3 md:grid-cols-2 xl:grid-cols-2",
        children: [
          u.jsxs("div", {
            className: "relative min-w-0",
            "data-xen-workflow-tile": "spectral-forge",
            children: [
              u.jsxs("button", {
                type: "button",
                "data-xen-workflow-select": true,
                "data-xen-tile": "forge",
                onClick: () => r("experimental"),
                className: `w-full h-full rounded-2xl border px-5 py-4 text-left transition ${e === "experimental" ? "border-cyan-500 bg-cyan-950/40 text-cyan-100 shadow-[0_0_0_1px_rgba(6,182,212,0.15)]" : "border-neutral-700 bg-neutral-950/70 text-neutral-200 hover:bg-neutral-900"}`,
                children: [
                  u.jsx("span", {
                    className: "xen-tile-art xen-tile-art-forge",
                    "aria-hidden": true,
                    dangerouslySetInnerHTML: { __html: __xenTileArtForge }
                  }),
                  u.jsx("div", {
                    className:
                      "text-lg font-semibold uppercase tracking-[0.22em] text-cyan-200 md:text-xl",
                    children: "SpectralForge"
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-lg font-semibold",
                    children: "Import Audio · Paint Figures"
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-[11px] leading-relaxed text-neutral-400",
                    children:
                      "Paint melodies, glissandi and chords as free, fretless lines, then hear the same figure through different sound bodies: from pure tones to your own donor sounds."
                  })
                ]
              }),
              e === "experimental"
                ? u.jsx("button", {
                    type: "button",
                    "data-xen-workflow-more": true,
                    className: "xen-wf-more",
                    title: "Explore the creative workflow",
                    "aria-label": "More about Spectral Forge workflow",
                    "aria-haspopup": "dialog",
                    "aria-controls": "xen-creative-workflow",
                    onClick: (v) => {
                      v.stopPropagation();
                      window.__xenOpenForgeWorkflow?.(v.currentTarget);
                    },
                    children: "More ↗"
                  })
                : null
            ]
          }),
          u.jsxs("button", {
            type: "button",
            "data-xen-tile": "melodic",
            onClick: () => r("canonical"),
            className: `rounded-2xl border px-5 py-4 text-left transition ${e === "canonical" ? "border-violet-500 bg-violet-950/40 text-violet-100 shadow-[0_0_0_1px_rgba(139,92,246,0.15)]" : "border-neutral-700 bg-neutral-950/70 text-neutral-200 hover:bg-neutral-900"}`,
            children: [
              u.jsx("span", {
                className: "xen-tile-art xen-tile-art-melodic",
                "aria-hidden": true,
                dangerouslySetInnerHTML: { __html: __xenTileArtMelodic }
              }),
              u.jsx("div", {
                className:
                  "text-lg font-semibold uppercase tracking-[0.22em] text-violet-200 md:text-xl",
                children: "Melodic Loop"
              }),
              u.jsx("div", {
                className: "mt-1 text-lg font-semibold",
                children: "Microtonal Loop Composer"
              }),
              u.jsx("div", {
                className: "mt-1 text-[11px] leading-relaxed text-neutral-400",
                children:
                  "Write note blocks on freely tuned pitch lines, any scale, any meter, with up to 8 instrument lanes, each a synth sound or a sample."
              })
            ]
          })
        ]
      }),
      e === "external"
        ? u.jsx("div", {
            className:
              "rounded border border-cyan-900/40 bg-cyan-950/15 p-3 text-[11px] leading-relaxed text-cyan-100",
            children:
              "Xenpolar uses the same technical slot, but the adapter-dock path is no longer part of the visible Material Forge navigation. Switch back to SpectralForge or SyntheticForge as needed."
          })
        : null,
      e ? null : u.jsx("div", { className: "text-neutral-500", children: n })
    ]
  });
}
/* ML01: The Melodic Loop workbench always opens on its primary composer; a deliberate Drum Machine intent is handled by the existing host/event route. */
function HWe() {
  return "melodic";
}
function VWe() {
  const e = iH();
  return e === "canonical" ? "canonical" : e === "experimental" ? "experimental" : null;
}
function WWe({
  onBack: e,
  packageStationKeepAlive: t = !1,
  externalAudioUploadFile: n = null,
  externalAudioUploadOrigin: r = null,
  entryScrollIntent: a = null,
  onExternalAudioUploadConsumed: o,
  onEntryScrollIntentConsumed: i,
  __xenFirstForgeIntent = /** @type {any} */ (null)
}) {
  const [s, l] = P.useState(() => VWe()),
    [c, d] = P.useState(() =>
      __xenFirstForgeIntent?.mode === "canonical" && __xenFirstForgeIntent.view === "drums"
        ? "drums"
        : HWe()
    );
  const __xenCanonicalEverOpened = P.useRef(s === "canonical");
  if (s === "canonical") __xenCanonicalEverOpened.current = true;
  P.useEffect(() => {
    if (!__xenFirstForgeIntent) return;
    if (__xenFirstForgeIntent.mode === "canonical") {
      l("canonical");
      d(__xenFirstForgeIntent.view || "melodic");
    } else if (__xenFirstForgeIntent.mode === "experimental") l("experimental");
  }, [__xenFirstForgeIntent]);
  (P.useEffect(() => {
    typeof window < "u" &&
      (s
        ? CT(s)
        : (window.localStorage.setItem(wT, "legacy"), window.sessionStorage.setItem(RT, "legacy")));
  }, [s]),
    P.useEffect(() => {
      (!n && !dy(a)) || l((f) => (f === "experimental" ? f : "experimental"));
    }, [a, n]),
    P.useEffect(() => {
      typeof window > "u" ||
        (window.localStorage.setItem(y$, c), window.sessionStorage.setItem(S$, c));
    }, [c]),
    P.useEffect(() => {
      if (typeof window > "u") return;
      window.__XenForgeBridgeReady = true;
      const f = () => {
          (l("canonical"), d("melodic"));
        },
        b = () => {
          l("experimental");
        },
        g = Xd("openSyntheticForgeMelodicLoop", f);
      const openDrums = () => {
        l("canonical");
        d("drums");
      };
      window.addEventListener(__mlOpenDrumMachineEvent, openDrums);
      window.addEventListener("xensonar:nodal-open-melodic", f);
      const __xenWheelOpen = (e) => {
        if (
          ["wheel-melodic-discovery", "meta-melodic-project", "meta-melodic-derived"].includes(
            e.detail?.source
          )
        )
          f();
      };
      window.addEventListener("xensonar:open-canonical-melodic-loop", __xenWheelOpen);
      return (
        window.addEventListener(uS, b),
        () => {
          window.__XenForgeBridgeReady = false;
          (g(), window.removeEventListener(uS, b));
          window.removeEventListener(__mlOpenDrumMachineEvent, openDrums);
          window.removeEventListener("xensonar:nodal-open-melodic", f);
          window.removeEventListener("xensonar:open-canonical-melodic-loop", __xenWheelOpen);
        }
      );
    }, []));
  const p = P.useMemo(() => (s ? "" : "Choose the workbench here first."), [s]);
  return u.jsxs("div", {
    className: "space-y-3",
    children: [
      u.jsx(GWe, {
        mode: s,
        syntheticForgeLogicView: c,
        modeHint: p,
        onModeChange: (mode) => {
          l(mode);
          if (mode === "canonical") d("melodic");
        },
        onSyntheticForgeLogicViewChange: d
      }),
      s === "canonical" || (t && __xenCanonicalEverOpened.current)
        ? u.jsx("div", {
            className: s === "canonical" ? void 0 : "sr-only pointer-events-none",
            "aria-hidden": s === "canonical" ? void 0 : !0,
            "data-package-station-keepalive": s === "canonical" ? void 0 : "true",
            children: u.jsx(jWe, {
              onBack: e,
              onRequestModeChange: l,
              syntheticForgeLogicView: c,
              onSyntheticForgeLogicViewChange: d
            })
          })
        : null,
      s === null || s === "canonical"
        ? null
        : s === "experimental"
          ? u.jsx(OWe, {
              onBack: e,
              externalAudioUploadFile: n,
              externalAudioUploadOrigin: r,
              entryScrollIntent: a,
              onExternalAudioUploadConsumed: o,
              onEntryScrollIntentConsumed: i
            })
          : null
    ]
  });
}
function __f334Notice(/** @type {string} */ message) {
  __f334TransferNotice = message;
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(__f334NoticeEvent, { detail: message }));
}
function __f334HasPendingCarrier() {
  const pending = DM.get("legacy");
  return (
    pending?.carrier?.version === "melodic-carrier-v1" ||
    pending?.audioPrepared?.version === "melodic-audio-v1"
  );
}
function __f334CommitCarrier(
  transfer,
  { neutral = false, message = "Melodic Loop transferred as carrier figure." } = {}
) {
  const state = pe.getState(),
    target = state.spectralData,
    grid = new ph(target.width, target.height);
  // Validate and prepare everything before touching the current drawing.
  const carrier = __f333MaterializeCarrier(transfer.carrier, grid);
  const materialExport = IDe(state.materialExport, {
    name: transfer.name,
    role: "loop",
    bars: transfer.bars,
    bpm: transfer.bpm,
    beatsPerBar: transfer.beatsPerBar,
    guideSegments: transfer.guideSegments,
    guideMarkers: transfer.guideMarkers
  });
  const canvas =
    typeof document === "undefined"
      ? null
      : document.querySelector('[data-forge-carrier-canvas="true"]');
  const bounds = canvas?.getBoundingClientRect();
  // The element's premount bounding height is not the painted canvas height.
  // Let the mounted drawing surface own vertical fit; keep the request across resizes.
  const viewPort = {
    offsetX: 0,
    offsetY: 0,
    zoomX: /** @type {number} */ (bounds?.width) > 0 ? /** @type {DOMRect} */ (bounds).width / target.width : 1,
    zoomY: 1,
    autoFitY: true
  };
  state.pushUndo();
  if (neutral) {
    Vt.selectCarrier();
    __F35611DonorIntent = false;
  }
  ++__f333RestoreBarrier;
  __f333Stop();
  ys().clear();
  target.restoreData(grid.cloneData());
  target.melodicCarrier = carrier;
  pe.setState((current) => ({
    ...__f333Idle(),
    melodicCarrier: carrier,
    lastCommitDomain: "carrier",
    sourceAsset: null,
    sourceAssetContext: "none",
    sourcePreviewMode: "forge",
    forge3EditTarget: "workbench",
    spectralEmbodimentSourceAsset: null,
    embodimentField: null,
    embodimentStatus: "missing",
    embodimentMessage: message,
    stampData: null,
    stampPhase: "idle",
    stampSelStart: null,
    lineStart: null,
    carrierDonorV2: {
      ...current.carrierDonorV2,
      skeleton: null,
      summary: null,
      continuityGraph: null,
      bindingPreview: [],
      overlayVisible: false,
      continuityOverlayVisible: false,
      bindingOverlayVisible: false
    },
    carrierIntegralSelection: { ...current.carrierIntegralSelection, source: "user" },
    materialExport,
    viewPort,
    showGrainLayer: false,
    renderVersion: current.renderVersion + 1,
    audioBufferDirty: true
  }));
  return carrier;
}
function __f334ReceiveCarrier() {
  const transfer = DM.get("legacy");
  if (!transfer) return false;
  try {
    if (transfer.audioPrepared) return __mlReceiveRenderedAudio(transfer);
    if (transfer.origin !== "melodic-loop" || !transfer.carrier)
      throw new Error(
        "This transfer contains no Melodic carrier figure. Please send again from Melodic Loop."
      );
    const carrier = __f334CommitCarrier(transfer);
    // Acknowledge only the exact successfully committed item.
    if (DM.get("legacy") === transfer) DM.delete("legacy");
    __f333PersistNow();
    __f334Notice(
      "Pitch figure transferred · " +
        carrier.notes.length +
        " notes · " +
        transfer.bars +
        " bars · carrier without body lens"
    );
    requestAnimationFrame(() =>
      document
        .querySelector("#spectralforge-station-draw")
        ?.scrollIntoView({ block: "start", behavior: "auto" })
    );
    return true;
  } catch (error) {
    __f334Notice(error instanceof Error ? error.message : "Melodic carrier transfer failed.");
    return false;
  }
}
function __f340SeekFromNavigator(/** @type {number} */ position) {
  if (!Number.isFinite(position)) return false;
  const at = Math.max(0, Math.min(1, position));
  const state = pe.getState();
  state.setPlayheadPosition(at);
  state.setShowPlayheadMarker(true);
  // Seek the active Forge transport, regardless of its listening mode.
  // The session owns the actual audio buffer; moving the marker alone is not a seek.
  if (state.isPlaying && xt.isPlaying && xt.__f340PreviewSession?.buffer) {
    void xt
      .seekNormalized(at)
      .catch((error) => console.warn("Spectral Forge Navigator seek failed", error));
  }
  return true;
}
async function __f341Spectrogram(/** @type {Float32Array} */ samples, /** @type {number} */ sampleRate, isCancelled = () => false) {
  const width = Math.max(64, Math.min(360, Math.ceil((samples.length / sampleRate) * 55))),
    height = 150,
    size = 2048,
    values = new Float32Array(width * height),
    input = new Float32Array(size);
  let maximum = 0;
  for (let x = 0; x < width; x++) {
    if (isCancelled()) return null;
    const center = Math.round(((x + 0.5) / width) * samples.length);
    for (let i = 0; i < size; i++)
      input[i] =
        (samples[center + i - size / 2] ?? 0) *
        (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
    const spectrum = ah(input);
    for (let y = 0; y < height; y++) {
      const high = 35 * ((sampleRate * 0.46) / 35) ** (1 - y / height),
        low = 35 * ((sampleRate * 0.46) / 35) ** (1 - (y + 1) / height);
      const a = Math.max(1, Math.floor((low / sampleRate) * size)),
        b = Math.min(spectrum.length - 1, Math.max(a, Math.ceil((high / sampleRate) * size)));
      let power = 0;
      for (let k = a; k <= b; k++) power = Math.max(power, spectrum[k]);
      values[y * width + x] = power;
      maximum = Math.max(maximum, power);
    }
    if (x % 24 === 23) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return { width, height, values, maximum };
}
function __mlReceiveRenderedAudio(transfer) {
  const state = pe.getState(),
    prepared = transfer.audioPrepared,
    target = state.spectralData;
  if (
    transfer.origin !== "melodic-loop" ||
    prepared.version !== "melodic-audio-v1" ||
    prepared.width !== target.width ||
    prepared.height !== target.height ||
    !(prepared.data instanceof Float32Array) ||
    prepared.data.length !== target.width * target.height * 2 ||
    !prepared.asset
  )
    throw new Error("Invalid prepared Melodic audio transfer. Please send again.");
  const materialExport = IDe(state.materialExport, {
    name: transfer.name,
    role: "loop",
    bars: transfer.bars,
    beatsPerBar: transfer.beatsPerBar,
    bpm: transfer.bpm,
    guideSegments: transfer.guideSegments,
    guideMarkers: transfer.guideMarkers
  });
  state.pushUndo();
  __f333Stop();
  ys().clear();
  xt.invalidateBuffer();
  target.restoreData(prepared.data);
  delete target.melodicCarrier;
  state.setSourceAsset(prepared.asset, "forge3_main");
  pe.setState((current) => ({
    ...__f333Idle(),
    melodicCarrier: null,
    lastCommitDomain: "audio",
    materialExport,
    stampData: null,
    stampPhase: "idle",
    stampSelStart: null,
    lineStart: null,
    renderVersion: current.renderVersion + 1,
    audioBufferDirty: true
  }));
  if (DM.get("legacy") === transfer) DM.delete("legacy");
  __f333PersistNow();
  __f334Notice("Rendered composition received · " + transfer.name);
  return true;
}
