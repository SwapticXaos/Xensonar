/**
 * Entrophon — Desktop Native Audio Bridge & Worklet Fallback Adapter
 *
 * Part of js-010-main-bundle. Bridges optional desktop native audio hooks while
 * defaulting cleanly to browser AudioWorklet execution.
 */

/* C11 instrumentation is preserved; the HUD is explicitly opt-in for diagnosis. */
function __f356ShowRuntimeDiagnosis() {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("c11Diagnosis") !== "0";
  } catch {
    return false;
  }
}
function WRe({
  snapshot: e,
  entrophonSnapshot: t,
  recorder: n,
  onStartRecorder: r,
  onStopRecorder: a,
  onMarkAudibleDropout: o,
  onTestTone: i,
  onPanic: s,
  onDownloadDiagnostic: l
}) {
  const [c, d] = P.useState(!1),
    [p, f] = P.useState(null),
    [b, g] = P.useState(0),
    [__traceTick, __setTraceTick] = P.useState(0),
    [__d3Enabled, __setD3Enabled] = P.useState(() => !!window.__XenOperaPowerD3?.enabled?.());
  /* Audio diagnostic capture is manual via the existing Start new measurement button. */ P.useEffect(() => {
    window.dispatchEvent(new CustomEvent("xensonar-runtime-hud-open", { detail: c }));
    return () =>
      window.dispatchEvent(new CustomEvent("xensonar-runtime-hud-open", { detail: false }));
  }, [c]);
  P.useEffect(() => {
    const w = (R) => {
      const k = R.detail;
      k && (f(k), g((I) => I + 1));
    };
    const onSide = () => __setTraceTick((v) => v + 1);
    window.addEventListener("xensonar-recorder-side-marker", onSide);
    return (
      window.addEventListener(_x, w),
      () => {
        window.removeEventListener(_x, w);
        window.removeEventListener("xensonar-recorder-side-marker", onSide);
      }
    );
  }, []);
  const y = Number(n?.markerCount ?? 0),
    x = Math.max(y, b),
    A =
      e.lastBypassReason === "sample-preset"
        ? "Legacy · Sample-Preset"
        : e.ownsLane
          ? "C11/WASM Direct-Synth-Core"
          : "Legacy",
    M = P.useMemo(() => {
      if (!p) return "no audible dropout marked yet";
      const w =
        typeof p.audioNowSec == "number" ? `${p.audioNowSec.toFixed(3)} s Audio` : "Audiozeit —";
      return `${p.source === "f8" ? "F8" : "Panel"} · perf ${p.perfNowMs.toFixed(1)} ms · ${w}`;
    }, [p]),
    v = {
      position: "fixed",
      right: 10,
      bottom: 10,
      zIndex: 99999,
      border: "1px solid rgba(167,243,208,0.55)",
      background: "rgba(4,18,14,0.94)",
      color: "#d1fae5",
      borderRadius: 8,
      fontSize: 11,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
      boxShadow: "0 8px 28px rgba(0,0,0,0.35)"
    };
  return c
    ? u.jsxs("div", {
        "data-xensonar-browser-wave-starter-implant": !0,
        "data-runtime-diagnostic-expanded": "true",
        style: {
          ...v,
          width: 268,
          maxWidth: "calc(100vw - 20px)",
          maxHeight: "72vh",
          overflowY: "auto",
          padding: "9px 10px"
        },
        children: [
          u.jsxs("div", {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8
            },
            children: [
              u.jsx("strong", { children: "C11 Runtime-Diagnose" }),
              u.jsx("button", {
                type: "button",
                onClick: () => d(!1),
                style: { fontSize: 11 },
                children: "einklappen ◂"
              })
            ]
          }),
          u.jsxs("div", {
            style: { marginTop: 8, paddingTop: 7, borderTop: "1px solid rgba(167,243,208,0.22)" },
            children: [
              u.jsx("div", {
                children: u.jsx("strong", {
                  children: "Primary: internal load correlation over time"
                })
              }),
              u.jsx("div", {
                style: { marginTop: 3, opacity: 0.78 },
                children: "60 s load buckets + full source-switch timeline · P3B6/P3C"
              }),
              u.jsxs("div", {
                style: { marginTop: 3, opacity: 0.7 },
                children: ["Optional listening marker: ", M]
              }),
              u.jsxs("div", {
                style: { marginTop: 3 },
                children: [
                  "Recorder: ",
                  n?.isRecording ? "running" : "ready",
                  " · entries ",
                  n?.entries?.length ?? 0,
                  " · Marker ",
                  x
                ]
              }),
              u.jsxs("div", {
                style: { display: "grid", gap: 5, marginTop: 6 },
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: n?.isRecording ? a : r,
                    children: n?.isRecording ? "Stop recorder" : "Start recorder"
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: o,
                    style: { fontWeight: 800 },
                    children: "Add marker now (or click an edge area)"
                  })
                ]
              }),
              u.jsx("div", {
                style: { marginTop: 5, opacity: 0.7 },
                children:
                  "Admission trace starts automatically. Click either edge area to add a time marker; when recording, this also adds a green line to the take. No DSP hot-path measurement."
              })
            ]
          }),
          u.jsxs("div", {
            style: { marginTop: 8, paddingTop: 7, borderTop: "1px solid rgba(167,243,208,0.22)" },
            children: [
              u.jsx("div", { children: u.jsx("strong", { children: "Execution" }) }),
              u.jsxs("div", { children: ["state: ", e.state] }),
              u.jsxs("div", { children: ["owner: ", e.ownsLane ? "c11-wasm/reserved" : "legacy"] }),
              u.jsxs("div", { children: [e.sampleRate || "-", " Hz · ", e.transport ?? "-"] }),
              u.jsxs("div", { children: ["Direct: ", A] }),
              u.jsxs("div", { children: ["submitted: ", e.submittedAttacks] }),
              u.jsxs("div", { children: ["ingress failed: ", e.failedSubmissions] }),
              u.jsxs("div", {
                children: ["legacy bypass: ", e.legacyBypasses, " · ", e.lastBypassReason ?? "-"]
              }),
              u.jsxs("div", { children: ["last sound: ", e.lastSoundId ?? "-"] }),
              e.lastError
                ? u.jsxs("div", { style: { color: "#fecaca" }, children: ["error: ", e.lastError] })
                : null
            ]
          }),
          u.jsxs("div", {
            style: { marginTop: 8, paddingTop: 7, borderTop: "1px solid rgba(167,243,208,0.22)" },
            children: [
              u.jsx("div", { children: u.jsx("strong", { children: "Entrophon" }) }),
              u.jsxs("div", {
                children: [
                  t.state,
                  " · ",
                  t.ownsRenderClass ? "C11/WASM normal · Hold Legacy" : "Legacy bis C11 READY"
                ]
              })
            ]
          }),
          u.jsxs("div", {
            style: { marginTop: 8, paddingTop: 7, borderTop: "1px solid rgba(167,243,208,0.22)" },
            children: [
              u.jsx("div", {
                children: u.jsx("strong", { children: "ZIP contains more than this view" })
              }),
              u.jsx("div", {
                style: { opacity: 0.72, marginTop: 3 },
                children:
                  "60-second load correlation (250 ms): host and consumer, context gaps, admissions/rejections, environment, event timeline, optional listening markers and, when available, the general Xensonar burst recorder."
              }),
              u.jsxs("div", {
                style: { display: "grid", gap: 5, marginTop: 6 },
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: i,
                    disabled: e.state !== "ready",
                    style: { fontWeight: 700 },
                    children: "C11 Testton"
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: s,
                    disabled: !e.ownsLane || e.state === "panicked",
                    children: "Browser Panic"
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: () => {
                      if (__XenAudioProbe.enabled) {
                        __XenAudioProbe.stop();
                        __XenSoundTrace.stop();
                      } else {
                        __XenSoundTrace.start();
                        __XenAudioProbe.start();
                      }
                      __setTraceTick((v) => v + 1);
                    },
                    style: { fontWeight: 700 },
                    children: __XenAudioProbe.enabled
                      ? "● Stop measurement"
                      : "◉ Start new measurement"
                  }),
                  u.jsx("div", {
                    style: { opacity: 0.8, fontSize: 10 },
                    children: `Quellenereignisse: ${__XenSoundTrace.stats().events} · Randmarker: ${__XenSoundTrace.stats().markerCount} · Admission: ${__XenAudioProbe.stats().events} · ${__XenAudioProbe.enabled ? "MEASUREMENT RUNNING" : "DETAILED MEASUREMENT STOPPED – restart for complete data"}`
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: () => {
                      __XenRFLPitchReentryProbe.setEnabled(!__XenRFLPitchReentryProbe.isEnabled());
                      __setTraceTick((v) => v + 1);
                    },
                    style: { fontWeight: 700 },
                    title:
                      "RFL Pitch input/output signal-step metrics; OFF reduces observer overhead",
                    children: __XenRFLPitchReentryProbe.isEnabled()
                      ? "● RFL Pitch-Analyse AN"
                      : "○ RFL Pitch-Analyse AUS"
                  }),
                  u.jsxs("label", {
                    style: {
                      display: "flex",
                      gap: 6,
                      alignItems: "center",
                      padding: "5px 0",
                      fontSize: 10
                    },
                    children: [
                      u.jsx("input", {
                        type: "checkbox",
                        checked: __d3Enabled,
                        onChange: (ev) => {
                          const enabled = window.__XenOperaPowerD3?.setEnabled?.(ev.target.checked);
                          __setD3Enabled(!!enabled);
                        }
                      }),
                      " D3 Power-Trace im Runtime-ZIP (aus = keine Erfassung)"
                    ]
                  }),
                  u.jsxs("div", {
                    style: { display: "flex", gap: 5, flexWrap: "wrap" },
                    children: [
                      u.jsx("button", {
                        type: "button",
                        onClick: l,
                        style: { fontWeight: 800 },
                        children: "Download runtime diagnostics ZIP"
                      }),
                      u.jsx("button", {
                        type: "button",
                        "data-xen-recipe-export": true,
                        title:
                          "Export exact Nodal and Entrophon sound recipes only (no BPM or Hold)",
                        onClick: () => window.__XenSoundRecipeExportUI?.open(),
                        style: { fontWeight: 700 },
                        children: "Export Nodal / Entrophon sound recipes"
                      })
                    ]
                  }),
                  !__XenAudioProbe.enabled
                    ? u.jsx("div", {
                        style: { color: "#fecaca", fontSize: 10 },
                        children:
                          __XenAudioProbe.stats().session === 0
                            ? "Admission trace OFF · no individual admission events in ZIP."
                            : "Admission trace stopped · subsequent events not recorded."
                      })
                    : null
                ]
              })
            ]
          })
        ]
      })
    : u.jsx("button", {
        type: "button",
        "data-xensonar-browser-wave-starter-implant": !0,
        "data-runtime-diagnostic-collapsed": "true",
        "aria-label": "Open runtime diagnostics",
        title: "Runtime diagnostics",
        onClick: () => d(!0),
        style: {
          position: "fixed",
          right: 10,
          bottom: 10,
          zIndex: 99999,
          padding: 0,
          border: 0,
          background: "transparent",
          boxShadow: "none",
          color: "inherit",
          fontSize: 34,
          lineHeight: 1.15,
          width: 43,
          height: 43,
          cursor: "pointer",
          display: "grid",
          placeItems: "center",
          appearance: "none"
        },
        children: "⚙️"
      });
}
