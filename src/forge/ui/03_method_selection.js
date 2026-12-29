/* F3.56.45: display-only grouping. Internal preset ids, recipe values and DSP stay unchanged. */
const __f35645PairedMethods = Object.freeze([
  "gestalt-articulation",
  "gestalt-imprint",
  "gestalt-motion",
  "gestalt-weave",
  "material-flow",
  "signature-pilot",
  "film",
  "air",
  "freeze",
  "wander"
]);

/* xen-lazy:lab */

/* UI summary uses effective connection modes, never the new-link default mode. */

/* xen-lazy:lab */

/* xen-lazy:lab */

/** The preparation that is running; everybody who asks meanwhile gets the same one.
 * @type {Promise<any> | null} */
__f3562EnsureDonor.inFlight = null;
function __f3562EnsureDonor() {
  // The currently committed purple mask (or the last library donor) owns Donor preparation.
  // Deduplicate competing Play requests and allow cached exact-mask reuse in its resolver.
  if (__f3562EnsureDonor.inFlight) return __f3562EnsureDonor.inFlight;
  const pending = new Promise((resolve, reject) => {
    const req = { handled: false, resolve, reject };
    window.dispatchEvent(new CustomEvent("xensonar:forge:resolve-last-donor", { detail: req }));
    if (!req.handled) {
      if (Vt.selectDonor()) resolve({ source: "prepared-runtime" });
      else {
        /* DONOR-MASK-01: the Sound Material panel re-registers its resolver whenever its source or mask changes (effect clean-up, then add); a request that falls into that gap
       was refused although the purple mask was there. Ask again after the panel has re-rendered, then give up. */
        setTimeout(() => {
          const again = { handled: false, resolve, reject };
          window.dispatchEvent(
            new CustomEvent("xensonar:forge:resolve-last-donor", { detail: again })
          );
          if (!again.handled) {
            if (Vt.selectDonor()) resolve({ source: "prepared-runtime" });
            else
              reject(
                Error(
                  "Select a purple donor mask in Sound Material or load a donor from the library."
                )
              );
          }
        }, 120);
      }
    }
  });
  __f3562EnsureDonor.inFlight = pending;
  const release = () => {
    if (__f3562EnsureDonor.inFlight === pending) __f3562EnsureDonor.inFlight = null;
  };
  pending.then(release, release);
  return pending;
}

/* xen-lazy:lab */

function eVe({ compact = false } = {}) {
  const createSnapshot = pe((st) => st.createProjectSnapshot),
    projectName = pe((st) => st.materialExport.name);
  const [name, setName] = P.useState(projectName || "spectral-forge-project"),
    [saving, setSaving] = P.useState(false),
    [success, setSuccess] = P.useState(null),
    [error, setError] = P.useState(null);
  P.useEffect(() => {
    projectName && setName(projectName);
  }, [projectName]);
  // ROOM4-03: in the rack the confirmation floats over Figure Projects, so it fades after 5 s (errors stay).
  P.useEffect(() => {
    if (!compact || !success) return;
    const t = setTimeout(() => setSuccess(null), 5000);
    return () => clearTimeout(t);
  }, [compact, success]);
  const save = async () => {
    setSaving(true);
    setSuccess(null);
    setError(null);
    try {
      const entry = await X7({ name, snapshot: createSnapshot() });
      setName(entry.name);
      setSuccess("Gesichert · " + entry.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Project could not be saved");
    } finally {
      setSaving(false);
    }
  };
  return u.jsxs("section", {
    className: compact
      ? "f33-project-save"
      : "space-y-2 rounded border border-neutral-800 bg-black/20 p-2",
    "data-xensonar-project-library-save-only": "true",
    "data-forge-project-save-in-rack": compact ? "true" : undefined,
    children: [
      u.jsxs("label", {
        className: compact
          ? "f33-project-name-label"
          : "block space-y-1 text-[11px] text-neutral-400",
        children: [
          u.jsx("span", {
            className: compact
              ? "f33-project-name-text"
              : "uppercase tracking-[0.2em] text-neutral-500",
            children: compact ? "Project Name:" : "Project Name"
          }),
          u.jsx("input", {
            value: name,
            onChange: (e) => setName(e.currentTarget.value),
            "aria-label": "Project Name",
            className: compact
              ? "f33-project-name-input"
              : "w-full border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-100"
          })
        ]
      }),
      u.jsx("button", {
        type: "button",
        disabled: saving,
        onClick: () => void save(),
        "aria-label": "Save as New Project",
        title: compact
          ? "Save as New Project · Saves carrier drawing without specific timbre"
          : void 0,
        className: compact
          ? "f33-project-save-button"
          : "w-full rounded border border-cyan-700/60 bg-cyan-950/30 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-900/30 disabled:opacity-50",
        children: compact
          ? u.jsxs(P.Fragment, {
              children: [
                /* SAVE-UNIT-01: a floppy disk whose label carries the Spectral Forge symbol (carrier line with its overtones) */ u.jsxs(
                  "svg",
                  {
                    className: "f33-save-ic",
                    "aria-hidden": true,
                    width: 30,
                    height: 30,
                    viewBox: "0 0 32 32",
                    fill: "none",
                    strokeLinecap: "round",
                    children: [
                      u.jsx("path", {
                        d: "M4 1h20.5L31 7.5V28a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z",
                        fill: "#475569",
                        stroke: "#1e293b",
                        strokeWidth: 1
                      }),
                      u.jsx("rect", {
                        x: 8,
                        y: 1,
                        width: 15,
                        height: 9.5,
                        rx: 1,
                        fill: "#cbd5e1",
                        stroke: "#1e293b",
                        strokeWidth: 0.8
                      }),
                      u.jsx("rect", {
                        x: 17.5,
                        y: 2.6,
                        width: 3.4,
                        height: 6.2,
                        rx: 0.6,
                        fill: "#334155"
                      }),
                      u.jsx("rect", {
                        x: 4.5,
                        y: 14.5,
                        width: 23,
                        height: 15.5,
                        rx: 1.6,
                        fill: "#f8fafc",
                        stroke: "#94a3b8",
                        strokeWidth: 0.6
                      }),
                      u.jsx("g", {
                        transform: "translate(6.2 18.4) scale(.66)",
                        children: globalThis.__xenSymForgeLines(2, true)
                      })
                    ]
                  }
                ),
                u.jsx("span", { children: "Save" })
              ]
            })
          : "Save as New Project"
      }),
      compact
        ? u.jsx("div", {
            className: "f33-project-save-feedback",
            role: "status",
            "aria-live": "polite",
            title: error || success || "",
            children: error
              ? u.jsx("span", { className: "text-red-300", children: error })
              : success
                ? u.jsx("span", { className: "text-emerald-200", children: success })
                : " "
          })
        : u.jsxs(P.Fragment, {
            children: [
              success
                ? u.jsx("div", { className: "text-[10px] text-emerald-200", children: success })
                : null,
              error
                ? u.jsx("div", { className: "text-[10px] text-red-200", children: error })
                : null
            ]
          })
    ]
  });
}

/* xen-lazy:lab */

function nVe(e) {
  return (
    e
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "") || "source"
  );
}
const rVe = {
    id: "local-file",
    label: "Local File",
    canImportFile: !0,
    async loadFromFile(e) {
      const t = await Cg(e);
      return {
        id: `local-${nVe(e.name)}-${Math.random().toString(36).slice(2, 8)}`,
        label: e.name,
        kind: "audio",
        durationSec: t.originalDuration,
        waveformPreview: t.waveformPreview,
        sourceAsset: t,
        nativeAsset: e
      };
    }
  },
  aVe = {
    id: "external-device-slot",
    label: "External Device Slot",
    unavailableReason:
      "The adapter slot is prepared, but this build is not yet connected to an external device."
  },
  oVe = {
    id: "forge3-workbench",
    label: "Spectral Workbench",
    acceptsRawLoop: !1,
    acceptsAnalysisMeta: !0,
    acceptsSpectralProjection: !0,
    async commitLoop(e) {
      const t = pe.getState();
      (t.isPlaying &&
        (xt.stop(), t.setIsPlaying(!1), t.setPlayheadPosition(0), t.setShowPlayheadMarker(!1)),
        t.pushUndo());
      const n = sg(e.source.sourceAsset, e.selection.fineLoopRange),
        r = await PB(n, t.spectralData, { readMode: e.readMode }),
        a = await av({ ...n, projectionReadMode: e.readMode });
      (t.setSourceAsset(a),
        t.setSourcePreviewMode("forge"),
        t.setAudioBufferDirty(!0),
        t.triggerRender(),
        t.updateMaterialExport({ bpm: t.materialExport.bpm, bars: t.materialExport.bars }),
        window.dispatchEvent(
          new CustomEvent("xensonar:forge3-commit", {
            detail: {
              startSec: r.importStartSec,
              durationSec: r.importedDuration,
              readMode: e.readMode
            }
          })
        ));
    }
  }; /* SEND-MT-01: the meter (bars / Taktometer guides) belongs to the purple mask. A Full Track send keeps the mask's TEMPO: its bar count
   is scaled to the track length (fractional bars, like a raw import), the mask-relative guides are left out. Before, 4 mask bars on a 3-minute track meant 5 BPM. */
function __xenScopedMeter(l, e, d) {
  if (!e?.fullTrack || !l) return l;
  const bpb = l.beatsPerBar || 4,
    bars =
      e.meterScale > 0 && l.bars > 0
        ? l.bars * e.meterScale
        : l.bpm > 0
          ? (d * l.bpm) / 60 / bpb
          : l.bars;
  return {
    ...l,
    bars: Math.max(0.25, Math.round(bars * 100) / 100),
    guideSegments: void 0,
    guideMarkers: void 0
  };
}
function m$(e) {
  const t = pe.getState(),
    n = e.selection.fineLoopRange,
    r = e.source.sourceAsset,
    a = Math.max(0, Math.floor(n.startSec * r.sampleRate)),
    o = Math.max(
      1,
      Math.min(r.monoSamples.length - a, Math.floor(Math.max(0.05, n.durationSec) * r.sampleRate))
    ),
    i = __XenForgeRawGain.apply(
      globalThis.__xenSeamRegion
        ? __xenSeamRegion(r.monoSamples, a, a + o, r.sampleRate).data
        : Float32Array.from(r.monoSamples.subarray(a, a + o)),
      e.source
    ),
    s = (() => {
      let peak = 0;
      for (const sample of i) peak = Math.max(peak, Math.abs(sample));
      return peak > 1 && globalThis.__XenWaveCoreW01?.exportWav
        ? globalThis.__XenWaveCoreW01.exportWav(
            {
              channels: [i],
              frames: i.length,
              sampleRate: r.sampleRate,
              selection: { start: 0, end: i.length }
            },
            { format: "float32" }
          )
        : xt.encodeSamplesToWAV(i, r.sampleRate);
    })(),
    l = __xenScopedMeter(t.materialExport, e, o / Math.max(1, r.sampleRate)),
    c = e.exportTitle?.trim() || l.name,
    d = o / Math.max(1, r.sampleRate),
    p = Yd(
      {
        name: c,
        role: "loop",
        bpm: Number.isFinite((l.bars * (l.beatsPerBar || 4) * 60) / Math.max(0.001, d))
          ? Math.max(1, Math.min(999, (l.bars * (l.beatsPerBar || 4) * 60) / Math.max(0.001, d)))
          : l.bpm,
        bars: l.bars,
        beatsPerBar: l.beatsPerBar,
        guideSegments: l.guideSegments,
        guideMarkers: l.guideMarkers,
        loopStartSec: 0,
        loopEndSec: d,
        rootHz: __forgeMaterialRootHz(l.rootHz),
        sourceVersion: "xensonar-material-intake-v1",
        renderMode: "raw-loop-selection",
        durationSec: d,
        intendedLoopDurationSec: d
      },
      s
    );
  return bu(p);
}
const iVe = {
    id: "raw-xensonar-send",
    label: "Raw to Xensonar",
    acceptsRawLoop: !0,
    acceptsAnalysisMeta: !0,
    acceptsSpectralProjection: !1,
    async commitLoop(e) {
      m$(e);
    }
  },
  sVe = {
    id: "raw-root-follow-send",
    label: "Use as Root Follow Loop",
    acceptsRawLoop: !0,
    acceptsAnalysisMeta: !0,
    acceptsSpectralProjection: !1,
    async commitLoop(e) {
      const t = pe.getState(),
        n = e.selection.fineLoopRange,
        r = e.source.sourceAsset,
        a = Math.max(0, Math.floor(n.startSec * r.sampleRate)),
        o = Math.max(
          1,
          Math.min(
            r.monoSamples.length - a,
            Math.floor(Math.max(0.05, n.durationSec) * r.sampleRate)
          )
        ),
        i = r.channelCount > 1 ? [r.leftSamples, r.rightSamples] : [r.monoSamples],
        s = gU(
          globalThis.__xenSeamChannels
            ? __xenSeamChannels(i, r.monoSamples, a, a + o, r.sampleRate).channels
            : i.map((b) => b.subarray(a, a + o)),
          r.sampleRate
        ),
        l = __xenScopedMeter(t.materialExport, e, o / Math.max(1, r.sampleRate)),
        c = e.exportTitle?.trim() || l.name,
        d = o / Math.max(1, r.sampleRate),
        p = Yd(
          {
            name: c,
            role: "loop",
            bpm: Number.isFinite((l.bars * (l.beatsPerBar || 4) * 60) / Math.max(0.001, d))
              ? Math.max(
                  1,
                  Math.min(999, (l.bars * (l.beatsPerBar || 4) * 60) / Math.max(0.001, d))
                )
              : l.bpm,
            bars: l.bars,
            beatsPerBar: l.beatsPerBar,
            guideSegments: l.guideSegments,
            guideMarkers: l.guideMarkers,
            loopStartSec: 0,
            loopEndSec: d,
            rootHz: __forgeMaterialRootHz(l.rootHz),
            sourceVersion: "xensonar-material-intake-v1",
            renderMode: "raw-root-follow-loop-selection",
            durationSec: d,
            intendedLoopDurationSec: d,
            rootFollowPreferred: !0,
            workspaceOrigin: "spectral-forge-cut-root-follow",
            routeSummary: "Cut in SpectralForge and marked directly as a Root Follow Loop.",
            stabilizeBy:
              "The fine selection from Audio Import is stored as the loop body; pitch then follows the grid live in the Main Room."
          },
          s
        ),
        f = bu(p);
      ri("rootFollowBankMembership", {
        entryId: f.id,
        enabled: !0,
        activate: !0,
        config: { sourceKind: "material", renderMode: "flowing" }
      });
    }
  },
  yx = "xensonar:pending-material-intake-raw-melodic-import-v1",
  lVe = {
    id: "raw-melodic-pink-lane-send",
    label: "Send as Pink Track to Melodic Loop",
    acceptsRawLoop: !0,
    acceptsAnalysisMeta: !0,
    acceptsSpectralProjection: !1,
    async commitLoop(e) {
      const t = m$(e),
        n = { entryId: t.id, anchorHz: 55, source: "spectral-forge-raw-audio" };
      try {
        window.sessionStorage.setItem(yx, JSON.stringify(n));
      } catch {}
      (ri("materialIntakeRawMelodicImport", n),
        ri("openCanonicalMelodicLoop", {
          reason: "material-intake-raw-audio-direct",
          entryId: t.id
        }));
    }
  };
/* xen-lazy:lab */
const uVe = {
  maxAnchorsPerFrame: 5,
  minPeakAmplitude: 0.09,
  verticalSmoothingRadius: 2,
  minPeakDistanceBins: 5
};
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const nP = 12;
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const KE = 16,
  fy = 3;
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const hWe = {
  envelopeRadiusBins: 18,
  formantSmoothingRadius: 2,
  residualBandCount: 12,
  minAtomQuality: 0.08
};
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* aP (parked Forge workshop snapshot) is owned by src/rooms/lab.js: the lab room
   reassigns it on unmount, which a chunk-exported binding cannot support. */
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
