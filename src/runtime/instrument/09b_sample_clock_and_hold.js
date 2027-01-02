/**
 * Live Room — Sample-Clock Synchronization & Sustained Hold State
 *
 * Part of js-010-main-bundle. Tracks sample-accurate hold slots, pitch offsets,
 * and synchronized playback clock alignment across live sustain layers.
 */

function k1(e) {
  if (typeof __XenSampleClock04 !== "undefined") {
    for (const lane of e.lane ? [e.lane] : ["wellenstart", "klaviatur"])
      for (const [code, g] of Object.entries(e.state.gestures[lane] || {})) {
        if ((!e.keyId || e.keyId === code) && Number.isFinite(g.startedAtMs))
          __XenSampleClock04.cancelKey(g.sampleClock04Ctx, lane, code, g.startedAtMs, true);
      }
  }
  if (typeof __XenNodalSurfaces !== "undefined") {
    // The Hold gesture owns its terminal epoch, even when no Nodal voice was admitted.
    for (const lane of e.lane ? [e.lane] : ["wellenstart", "klaviatur"]) {
      const gestures = e.state.gestures[lane],
        keys = e.keyId ? [e.keyId] : Object.keys(gestures);
      for (const key of keys) {
        const epoch = gestures[lT(key)]?.startedAtMs;
        if (Number.isFinite(epoch))
          __XenNodalSurfaces.endFallbackHoldGesture?.(
            lane === "klaviatur" ? "keyboard" : "wave",
            key,
            epoch
          );
      }
    }
    if (!e.lane || e.lane === "klaviatur")
      __XenNodalSurfaces.releaseFallbackHold?.("keyboard", e.keyId || null);
    if (!e.lane || e.lane === "wellenstart")
      __XenNodalSurfaces.releaseFallbackHold?.("wave", e.keyId || null);
  }
  if (typeof __XenNodalHoldPCM !== "undefined")
    __XenNodalHoldPCM.release(e.lane === "klaviatur" ? "keyboard" : "wave", e.keyId || null);
  const t = e.lane ? [e.lane] : ["wellenstart", "klaviatur"];
  for (const n of t) {
    if (e.keyId) {
      const a = lT(e.keyId);
      (e.state.gestures[n][a]?.active && (e.state.releaseCount += 1),
        delete e.state.gestures[n][a]);
      continue;
    }
    const r = Object.values(e.state.gestures[n]).filter((a) => a.active).length;
    ((e.state.releaseCount += r), (e.state.gestures[n] = {}));
  }
}
function C2(e) {
  return (e.lane ? [e.lane] : ["wellenstart", "klaviatur"]).some((n) =>
    Object.values(e.state.gestures[n]).some((r) =>
      r.active
        ? e.requireSustainExtend
          ? r.sustainExtendActive ||
            r.sustainExtendLatched ||
            r.extendPolicy === "apostrophe-safe-extend"
          : !0
        : !1
    )
  );
}
/** @param {number} e */ const eu = e => Math.max(1, Math.min(256, Math.round(Number.isFinite(e) ? e : 24)));
function Pw(/** @type {number} */ e) {
  return Array.from({ length: eu(e) }, () => 1);
}
function Oie(/** @type {number} */ e) {
  return Pw(e).map((t, n) => (n >= 1 && n <= 4 ? 0 : t));
}
function _ie(/** @type {number} */ e) {
  return Array.from({ length: eu(e) }, (_, i) => (i === 0 ? 1 : 0));
}
function zie(/** @type {number} */ e) {
  return Pw(e).map((t, n) => {
    const r = n % 6;
    return r === 0 || r === 2 || r === 3 ? 1 : 0;
  });
}
function jie(/** @type {number} */ e) {
  return Pw(e).map((t, n) => (n % 2 === 1 ? 1 : 0));
} /* THUNDER-HPM01: small, non-destructive named-memory controls inside each existing R4 Hold editor. */
function __xenGetHoldPatternMemory() {
  return (
    globalThis.__XenHoldPatternMemory ??
    (globalThis.__XenHoldPatternMemory = __xenGetDeferredFn("__xenHoldPatternMemoryFactory")())
  );
}
function __XenHPM01Controls({
  lane,
  slots,
  referenceBars,
  muteSteps,
  pitchCents,
  slotVolumes,
  microtiming,
  tuningOrigin,
  onLoad
}) {
  const [rows, setRows] = P.useState([]),
    [factory, setFactory] = P.useState([]),
    [selected, setSelected] = P.useState(""),
    [name, setName] = P.useState(""),
    [baseline, setBaseline] = P.useState(null),
    [loadedRow, setLoadedRow] = P.useState(null),
    [pending, setPending] = P.useState(null),
    [busy, setBusy] = P.useState(false),
    [message, setMessage] = P.useState("");
  /* ROOM4 cleanup: the storage owner is a lazy function island. It is evaluated (and its IndexedDB opened) on the first touch of this control, never at boot and never in the audio path. */
  const real = () => {
    const o = __xenGetHoldPatternMemory();
    if (!o) throw Error("Hold Pattern Memory storage is unavailable");
    return o;
  };
  const owner = P.useMemo(
    () => ({
      list: (...a) => real().list(...a),
      get: (...a) => real().get(...a),
      saveAs: (...a) => real().saveAs(...a),
      rename: (...a) => real().rename(...a),
      duplicate: (...a) => real().duplicate(...a),
      remove: (...a) => real().remove(...a)
    }),
    []
  );
  const current = () => ({
    sourceLane: lane,
    slots,
    referenceBars,
    muteSteps: l0(muteSteps, slots),
    pitchCents: __xenHoldPitchVector(pitchCents, slots),
    slotVolumes: __xenHoldVolumeVector(slotVolumes, slots),
    microtiming: __xenHoldMicroVector(microtiming, slots)
  });
  const currentRow = rows.find((r) => r.id === selected) || factory.find((r) => r.id === selected),
    isFactory = !!currentRow?.factory;
  const dirty =
    baseline?.id === selected &&
    JSON.stringify({
      sourceLane: baseline.sourceLane,
      slots: baseline.slots,
      referenceBars: baseline.referenceBars,
      muteSteps: baseline.muteSteps,
      pitchCents: baseline.pitchCents,
      slotVolumes: baseline.slotVolumes,
      microtiming: baseline.microtiming
    }) !== JSON.stringify(current());
  const fields = (r) =>
    JSON.stringify({
      s: r.slots,
      b: r.referenceBars,
      m: r.muteSteps,
      p: r.pitchCents,
      v: r.slotVolumes,
      t: r.microtiming
    });
  /* the pattern that was loaded / saved last, compared with what is on the cards now: switching to another pattern then asks "Save changes to …?" */
  const modified = !!loadedRow && fields(loadedRow) !== fields(current());
  const refresh = async () => {
    if (!owner) throw Error("Hold Pattern Memory storage is unavailable");
    const all = await owner.list();
    setRows(all);
    setFactory(real().factory(lane));
    return all;
  };
  const warmed = P.useRef(false),
    alive = P.useRef(true);
  P.useEffect(() => {
    alive.current = true;
    warmed.current = false;
    setRows([]);
    setFactory([]);
    return () => {
      alive.current = false;
    };
  }, [lane]);
  const warm = () => {
    if (warmed.current) return;
    warmed.current = true;
    try {
      owner
        .list()
        .then((all) => {
          if (alive.current) {
            setRows(all);
            setFactory(real().factory(lane));
          }
        })
        .catch((e) => {
          warmed.current = false;
          if (alive.current) setMessage("Storage error: " + e.message);
        });
    } catch (e) {
      warmed.current = false;
      setMessage("Pattern memory unavailable");
    }
  };
  const perform = async (fn) => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage("Not saved: " + (e?.message || e));
    } finally {
      setBusy(false);
    }
  };
  const snap = () => ({ ...current(), tuningOrigin });
  const tuningText = (x) =>
    x?.tuningId
      ? x.tuningId +
        " · " +
        x.modeId +
        (x.mainStepOffsets?.some((v) => v !== 0) ? " · fine-tuned" : "") +
        (x.mainMutedDegrees?.length ? " · grid mutes saved" : "")
      : "No grid metadata";
  /** @param {string} id */ const select = id => {
    setSelected(id);
    setBaseline(null);
    const row = rows.find((r) => r.id === id) || factory.find((r) => r.id === id);
    setName(row?.name || "");
    setMessage("");
  };
  const button = (/** @type {string} */ label, action, disabled = false, title = "") =>
    u.jsx(
      "button",
      {
        type: "button",
        disabled: busy || disabled,
        title,
        className: "xen-hpm01-button",
        onClick: () => perform(action),
        children: label
      },
      label
    );
  return u.jsxs("div", {
    className: "xen-hpm01",
    "data-xen-hpm01": lane,
    onPointerEnter: warm,
    onFocusCapture: warm,
    children: [
      u.jsxs("div", {
        className: "xen-hpm01-head",
        children: [
          u.jsx("strong", { children: "Arpeggio Patterns" }),
          u.jsx("span", {
            className: "xen-hpm01-hint",
            children: dirty
              ? "Edited working copy · saved pattern unchanged"
              : baseline?.id === selected
                ? isFactory
                  ? "Factory pattern loaded"
                  : "Saved pattern loaded"
                : "Named patterns · shared by Enter and Keyboard"
          })
        ]
      }),
      u.jsx("div", {
        className: "xen-hpm01-hint",
        title:
          "Tuning origin is descriptive only for individual patterns. A future Hold Pattern Plan will store and restore the full native Grid.",
        children: "Tuned on: " + tuningText(currentRow?.tuningOrigin || tuningOrigin)
      }),
      u.jsxs("div", {
        className: "xen-hpm01-fields",
        children: [
          u.jsx("select", {
            "aria-label": lane + " saved Arpeggio Patterns",
            value: selected,
            disabled: busy,
            onFocus: () => {
              refresh().catch((e) => setMessage("Storage error: " + e.message));
            },
            onChange: (e) => select(e.target.value),
            children: [
              u.jsx("option", { value: "", children: "Choose " + lane + " Arpeggio Pattern…" }),
              factory.length
                ? u.jsx(
                    "optgroup",
                    {
                      label: "Factory",
                      children: factory.map((r) =>
                        u.jsx(
                          "option",
                          { value: r.id, children: r.name + " · " + r.slots + " slots" },
                          r.id
                        )
                      )
                    },
                    "factory"
                  )
                : null,
              rows.length
                ? u.jsx(
                    "optgroup",
                    {
                      label: "Saved · shared by Enter and Keyboard",
                      children: rows.map((r) =>
                        u.jsx(
                          "option",
                          {
                            value: r.id,
                            children:
                              r.name +
                              " · " +
                              r.slots +
                              " slots" +
                              (r.sourceLane !== lane
                                ? " · from " + (r.sourceLane === "enter" ? "Enter" : "Keyboard")
                                : "")
                          },
                          r.id
                        )
                      )
                    },
                    "saved"
                  )
                : null
            ]
          }),
          u.jsx("input", {
            type: "text",
            maxLength: 80,
            placeholder: "Arpeggio Pattern name",
            value: name,
            "aria-label": lane + " pattern name",
            onChange: (e) => setName(e.target.value),
            onKeyDown: (e) => e.stopPropagation(),
            onKeyUp: (e) => e.stopPropagation()
          })
        ]
      }),
      u.jsxs("div", {
        className: "xen-hpm01-actions",
        children: [
          button(
            "Save As",
            async () => {
              const row = await owner.saveAs(name, snap());
              await refresh();
              setSelected(row.id);
              setName(row.name);
              setBaseline(row);
              setLoadedRow(row);
              setMessage("Saved " + row.name + ".");
            },
            !name.trim(),
            "Save the current Hold Pattern under a new name; never overwrites a previously saved pattern."
          ),
          button(
            "Load",
            async () => {
              const go = async () => {
                const row = isFactory ? currentRow : await owner.get(selected);
                onLoad(row);
                setBaseline(row);
                setLoadedRow(row);
                setName(row.name);
                setMessage("Loaded " + row.name + " into " + lane + " Hold.");
              };
              if (modified) {
                setPending({ go });
                return;
              }
              await go();
            },
            !currentRow,
            "Replace only this lane’s working Hold Pattern with the saved snapshot."
          ),
          button(
            "Duplicate",
            async () => {
              const row = await owner.duplicate(selected, currentRow.revision);
              await refresh();
              setSelected(row.id);
              setName(row.name);
              setBaseline(null);
              setMessage("Duplicated " + row.name + ". Load to use it.");
            },
            !currentRow || isFactory,
            isFactory
              ? "Factory patterns are read-only. Load one, change it, then Save As."
              : "Duplicate the saved pattern; does not change the active working Hold."
          ),
          button(
            "Rename",
            async () => {
              const row = await owner.rename(selected, name, currentRow.revision);
              await refresh();
              setName(row.name);
              if (baseline?.id === row.id) setBaseline(row);
              setMessage("Renamed " + row.name + ".");
            },
            !currentRow || isFactory || !name.trim(),
            isFactory
              ? "Factory patterns are read-only."
              : "Rename only the saved pattern; the working Hold is not changed."
          ),
          button(
            "Delete",
            async () => {
              if (
                !globalThis.confirm(
                  "Delete saved Hold Pattern “" +
                    currentRow.name +
                    "”? Your current working Hold stays unchanged."
                )
              )
                return;
              await owner.remove(selected, currentRow.revision);
              await refresh();
              setSelected("");
              setName("");
              setBaseline(null);
              setMessage("Saved pattern deleted; working Hold unchanged.");
            },
            !currentRow || isFactory,
            isFactory
              ? "Factory patterns are read-only."
              : "Delete only this named memory entry, not the current Hold or the song."
          )
        ]
      }),
      pending
        ? u.jsxs("div", {
            className: "xen-hpm01-message",
            role: "alertdialog",
            "aria-label": "Save changes?",
            children: [
              u.jsx("strong", { children: "Save changes to “" + loadedRow.name + "”?" }),
              u.jsxs("div", {
                className: "xen-hpm01-actions",
                children: [
                  button(
                    "Save as “" + (loadedRow.name + " (edited)").slice(0, 80) + "”",
                    async () => {
                      const row = await owner.saveAs(
                        (loadedRow.name.replace(/ \(edited\)$/, "") + " (edited)").slice(0, 80),
                        snap()
                      );
                      await refresh();
                      const g = pending.go;
                      setPending(null);
                      await g();
                    },
                    false,
                    "Keep the changes as a new pattern, then load the chosen one. The pattern you loaded stays unchanged."
                  ),
                  button(
                    "Discard changes",
                    async () => {
                      const g = pending.go;
                      setPending(null);
                      await g();
                    },
                    false,
                    "Load the chosen pattern; the changes on the cards are lost."
                  ),
                  button(
                    "Cancel",
                    async () => {
                      setPending(null);
                    },
                    false,
                    "Keep what is on the cards."
                  )
                ]
              })
            ]
          })
        : null,
      message
        ? u.jsx("div", { className: "xen-hpm01-message", role: "status", children: message })
        : null
    ]
  });
}

/* THUNDER-HPM02-EDITOR01: a large, optional editing surface backed by the canonical
   R4 patterns. Reference pitches are guides, never an enforced tuning or Grid reset.
   For non-octave custom tunings, show only their real degrees within +/-1200 cents. */
function __xenHoldDetailReferences(/** @type {string} */ mode, origin) {
  const out = [],
    seen = new Set();
  const add = (/** @type {number} */ cents, /** @type {string} */ label, muted = false) => {
    if (!Number.isFinite(cents) || Math.abs(cents) > 1200.00001) return;
    const n = Math.round(cents * 1000) / 1000;
    const key = n + "|" + label;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ cents: n, label, muted: !!muted });
    }
  };
  if (mode === "ji") {
    for (const v of __xenHoldPitchJITicks) add(v.cents, v.ratio + " · " + v.name);
  } else if (mode === "current") {
    const id = origin?.tuningId;
    if (typeof id === "string" && id) {
      try {
        const desc = __XenBassGrid.descriptor(id);
        if (Array.isArray(desc.steps) && desc.steps.length) {
          const muted = new Set(origin.mainMutedDegrees || []);
          desc.steps.forEach((_, degree) => {
            const cents = __XenBassGrid.effectiveCents(id, degree);
            add(cents, "Step " + degree + (muted.has(degree) ? " · muted" : ""), muted.has(degree));
            if (degree > 0) add(-cents, "− Step " + degree, muted.has(degree));
          });
        }
      } catch (err) {
        console.warn("[HPM02] Current Grid references unavailable:", err);
      }
    }
  } else {
    const edo = Number(String(mode).replace("edo", ""));
    if (Number.isInteger(edo) && edo >= 2 && edo <= 256) {
      for (let i = -edo; i <= edo; i++)
        add((1200 * i) / edo, (i < 0 ? "−" : "+") + Math.abs(i) + " / " + edo + " EDO");
    }
  }
  return out.sort((a, b) => b.cents - a.cents || a.label.localeCompare(b.label)); // high pitch on top, like the pitch rail
}
/* HPM02-TUNINGPREVIEW01: reference preview is explicitly an audition, not a live gesture.
   WebAudio timeline owns pattern timing; all created voices are scoped to this dialog. */
function __xenHPM03PreviewPatternEvents({
  slots,
  referenceBars,
  bpm,
  beatsPerBar,
  muteSteps,
  pitches,
  volumes,
  microtiming
}) {
  const n = Math.max(1, Math.min(256, Math.round(Number(slots) || 1)));
  const total =
    (Math.max(0.125, Number(referenceBars) || 1) * Math.max(0.5, Number(beatsPerBar) || 4) * 60) /
    Math.max(20, Number(bpm) || 120);
  const step = total / n,
    out = [];
  for (let i = 0; i < n; i++) {
    if (muteSteps?.[i] === 0) continue;
    const gain = __xenHoldSlotGain(volumes, i);
    if (gain <= 0) continue;
    const delta = __xenHoldMicroRatio(microtiming, i) * step;
    out.push({
      index: i,
      atSec: Math.max(0, i * step + delta),
      durationSec: Math.max(0.035, Math.min(0.45, step * 0.68)),
      pitchCents: __xenHoldPitchValue(pitches, i),
      gain
    });
  }
  return out;
}
/* THUNDER-HPP01-PREP01: gentle reference waveform. The timbre changes, not tuning, note frequency,
   routing, or the existing instrument-specific audition paths. One PeriodicWave per AudioContext. */
const __xenHPM04WaveCache = new WeakMap();
function __xenHPM04WarmVoice(
  /** @type {BaseAudioContext} */ ctx,
  /** @type {number} */ hz,
  at,
  /** @type {number} */ duration,
  /** @type {number} */ gain,
  destination,
  { continuous = false } = {}
) {
  const osc = ctx.createOscillator(),
    lowpass = ctx.createBiquadFilter(),
    amp = ctx.createGain();
  if (typeof ctx.createPeriodicWave === "function" && typeof osc.setPeriodicWave === "function") {
    let wave = __xenHPM04WaveCache.get(ctx);
    if (!wave) {
      wave = ctx.createPeriodicWave(
        new Float32Array(6),
        new Float32Array([0, 1, 0.2, 0.075, 0.025, 0.009])
      );
      __xenHPM04WaveCache.set(ctx, wave);
    }
    osc.setPeriodicWave(wave);
  } else osc.type = "triangle"; // WebAudio compatibility fallback, still a gently filtered reference.
  const begin = Math.max(ctx.currentTime + 0.001, at),
    seconds = Math.max(0.06, Number(duration) || 0.6);
  osc.frequency.setValueAtTime(hz, begin);
  lowpass.type = "lowpass";
  lowpass.Q.value = 0.4;
  const cutoff = (/** @type {number} */ f) => Math.min((ctx.sampleRate || 48000) * 0.44, Math.max(850, f * 3.8));
  lowpass.frequency.setValueAtTime(cutoff(hz), begin);
  const level = Math.max(0.00001, Math.min(0.125, (Number(gain) || 0) * 0.102));
  amp.gain.setValueAtTime(0.00001, begin);
  amp.gain.linearRampToValueAtTime(level, begin + 0.026);
  if (!continuous) {
    const release = Math.max(begin + 0.03, begin + seconds - Math.min(0.15, seconds * 0.3));
    amp.gain.setValueAtTime(level, release);
    amp.gain.linearRampToValueAtTime(0.00001, begin + seconds);
  }
  osc.connect(lowpass);
  lowpass.connect(amp);
  amp.connect(destination);
  let stopped = false;
  osc.onended = () => {
    try {
      osc.disconnect();
      lowpass.disconnect();
      amp.disconnect();
    } catch {}
  };
  osc.start(begin);
  if (!continuous) {
    osc.stop(begin + seconds + 0.02);
  } else osc.stop(begin + 180); // Failsafe for unbounded drag if pointer teardown is lost.
  return {
    osc,
    ctx,
    updateHz(f) {
      if (Number.isFinite(f) && f > 0) {
        const now = Math.max(ctx.currentTime, begin);
        osc.frequency.setTargetAtTime(f, now, 0.012);
        lowpass.frequency.setTargetAtTime(cutoff(f), now, 0.025);
      }
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      try {
        amp.gain.cancelScheduledValues(now);
        amp.gain.setTargetAtTime(0.00001, now, 0.035);
        osc.stop(now + 0.16);
      } catch {}
    }
  };
}
const __XenHPM03LivePreviewBridge = { current: /** @type {{ getContext(): any; ensureReady(): Promise<any>; getDestination(ctx: any, lane: any): any; sourceForLane(lane: any): any } | null} */ (null) };
function __XenHoldDetailEditor({
  lane,
  slots,
  referenceBars,
  muteSteps,
  pitches,
  volumes,
  microtiming,
  tuningOrigin,
  previewRuntime,
  onMute,
  onPitch,
  onVolume,
  onMicrotiming,
  onSlots,
  onBars,
  onClose,
  holdPlan,
  onHoldPlanChange,
  onRestoreGrid,
  onLoadPattern
}) {
  const [selected, setSelected] = P.useState(0),
    [refMode, setRefMode] = P.useState("ji");
  /* THUNDER-HPP01: one studio, two views. Plan view is a lazy function island (Keyboard lane only). */
  const planCapable = lane === "Keyboard" && typeof onHoldPlanChange === "function";
  const [view, setView] = P.useState("pattern"),
    [planEdit, setPlanEdit] = P.useState(null),
    [planApi, setPlanApi] = P.useState(null),
    [planError, setPlanError] = P.useState("");
  const openPlan = () => {
    try {
      setPlanApi(
        (a) =>
          a ??
          globalThis.__XenHoldPatternPlan ??
          (globalThis.__XenHoldPatternPlan = __xenGetDeferredFn("__xenHoldPatternPlanFactory")())
      );
      setView("plan");
    } catch (e) {
      setPlanError("Plan view unavailable: " + (e?.message || e));
    }
  };
  const [rootHz, setRootHz] = P.useState(() =>
    Math.max(5, Number(tuningOrigin?.gridBaseHz) || 220)
  );
  const [hzDraft, setHzDraft] = P.useState(""),
    [previewMessage, setPreviewMessage] = P.useState(""),
    [previewPlaying, setPreviewPlaying] = P.useState(false);
  const drag = P.useRef(/** @type {number | null} */ (null)),
    panel = P.useRef(/** @type {HTMLElement | null} */ (null)),
    returnFocus = P.useRef(null),
    hzInput = P.useRef(/** @type {HTMLInputElement | null} */ (null));
  /** What sounds in the panel. A higher `token` makes everything started earlier void. */
  const preview = P.useRef({ token: 0, nodes: /** @type {{ stop?(): void }[]} */ ([]), timer: /** @type {any} */ (null), dragTone: /** @type {any} */ (null) }),
    rootRef = P.useRef(rootHz);
  rootRef.current = rootHz;
  const n = Math.max(1, Math.min(256, Math.round(Number(slots) || 1))),
    idx = Math.min(selected, n - 1);
  const current = __xenHoldPitchValue(pitches, idx),
    slotGain = __xenHoldSlotGain(volumes, idx),
    slotMicro = __xenHoldMicroRatio(microtiming, idx);
  const working = () => ({
    slots: n,
    referenceBars,
    muteSteps: l0(muteSteps, n),
    pitchCents: __xenHoldPitchVector(pitches, n),
    slotVolumes: __xenHoldVolumeVector(volumes, n),
    microtiming: __xenHoldMicroVector(microtiming, n)
  });
  const editPlanStep = (pos, pattern, label, hz) => {
    const stash = working();
    if (pattern) onLoadPattern?.(pattern);
    setRootHz(hz);
    setSelected(0);
    setPlanEdit({ pos, label, stash });
    setView("pattern");
    setPreviewMessage("Editing plan step " + label + " · preview root " + hz.toFixed(2) + " Hz");
  };
  const finishPlanEdit = (/** @type {boolean} */ store) => {
    const e = planEdit;
    if (!e) return;
    try {
      if (store && holdPlan && planApi)
        onHoldPlanChange(
          planApi.assign(holdPlan, e.pos, working(), {
            kind: "edited",
            name:
              holdPlan.entries[e.pos]?.source?.name ||
              planApi.suggestName(holdPlan.nativeGrid, e.pos)
          })
        );
      onLoadPattern?.(e.stash);
      setPlanEdit(null);
      setView("plan");
    } catch (err) {
      setPreviewMessage("Not stored: " + (err?.message || err));
    }
  };
  const refs = P.useMemo(
    () => __xenHoldDetailReferences(refMode, tuningOrigin),
    [refMode, tuningOrigin]
  );
  const options = [
    ["ji", "JI ratios"],
    ["current", "Current Grid"],
    ...[12, 17, 19, 22, 24, 31, 53].map((edo) => [edo + "edo", edo + " EDO"])
  ];
  const noteHz = rootHz * Math.pow(2, current / 1200),
    formatC = (/** @type {number} */ v) => (v > 0 ? "+" : "") + Number(v.toFixed(3)) + " ¢";
  const formattedHz = (/** @type {number} */ v) => (v >= 1000 ? v.toFixed(3) : v.toFixed(4));
  P.useEffect(() => {
    if (document.activeElement !== hzInput.current) setHzDraft(formattedHz(noteHz));
  }, [noteHz]);
  const gridDegrees = P.useMemo(() => {
    const base = Number(tuningOrigin?.gridBaseHz) || 220,
      id = tuningOrigin?.tuningId;
    const choices = [{ id: "root", label: "Root · 0 ¢", hz: base }];
    try {
      const d = id && __XenBassGrid.descriptor(id);
      if (d?.steps?.length)
        for (let degree = 1; degree < Math.min(d.steps.length, 64); degree++) {
          const cents = __XenBassGrid.effectiveCents(id, degree);
          if (!Number.isFinite(cents)) continue;
          const mute = (tuningOrigin.mainMutedDegrees || []).includes(degree);
          choices.push({
            id: "degree-" + degree,
            label: "Degree " + degree + (mute ? " · muted" : ""),
            hz: base * Math.pow(2, cents / 1200)
          });
        }
    } catch {}
    return choices;
  }, [tuningOrigin]);
  const putPitch = (/** @type {number} */ cents) => {
    if (!Number.isFinite(cents)) return;
    const next = __xenHoldPitchVector(pitches, n);
    next[idx] = Math.max(-1200, Math.min(1200, Math.round(cents * 1000) / 1000));
    onPitch(next);
  };
  const setVolume = (/** @type {number} */ value) => {
    const next = __xenHoldVolumeVector(volumes, n);
    next[idx] = Math.max(0, Math.min(1.5, Math.round(Number(value) * 100) / 100));
    onVolume(next);
  };
  const setMicro = (/** @type {number} */ value) => {
    const next = __xenHoldMicroVector(microtiming, n);
    next[idx] = Math.max(-0.45, Math.min(0.45, Math.round(Number(value) * 100) / 100));
    onMicrotiming(next);
  };
  const commitHz = () => {
    const hz = Number(hzDraft);
    if (Number.isFinite(hz) && hz >= 5 && hz <= 12000 && rootHz > 0) {
      putPitch(1200 * Math.log2(hz / rootHz));
      setPreviewMessage("Frequency set relative to preview root.");
    } else setPreviewMessage("Enter 5–12000 Hz.");
  };
  const outLane = lane === "Keyboard" ? "keyboard" : "wave";
  const stopPreview = (display = true) => {
    const state = preview.current;
    state.token++;
    if (state.timer !== null) clearTimeout(state.timer);
    state.timer = null;
    for (const node of state.nodes.splice(0))
      try {
        node.stop?.();
      } catch {}
    const t = state.dragTone;
    state.dragTone = null;
    if (t)
      try {
        t.stop?.();
      } catch {}
    if (display) {
      setPreviewPlaying(false);
      setPreviewMessage("Preview stopped.");
    }
  };
  P.useEffect(() => {
    returnFocus.current = document.activeElement;
    const key = (/** @type {Xen.KeyInput} */ ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        onClose();
      }
      if (ev.key === "Tab") {
        const focusables = [
          ...(panel.current?.querySelectorAll(
            'button:not([disabled]),select,input,[tabindex="0"]'
          ) || [])
        ];
        if (!focusables.length) return;
        const first = focusables[0],
          last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", key, true);
    panel.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", key, true);
      stopPreview(false);
      returnFocus.current?.focus?.({ preventScroll: true });
    };
  }, []);
  const requireContext = async () => {
    let ctx = previewRuntime?.getContext?.();
    if (!ctx || ctx.state !== "running") {
      await previewRuntime?.ensureReady?.();
      ctx = previewRuntime?.getContext?.();
    }
    if (!ctx || ctx.state !== "running")
      throw Error("Enable Live Room audio (Power) to hear the preview.");
    return ctx;
  };
  const outputFor = (/** @type {BaseAudioContext} */ ctx) => {
    const out = previewRuntime?.getDestination?.(ctx, outLane);
    if (!out) throw Error("Live Room preview output is unavailable.");
    return out;
  };
  const scheduleOsc = (ctx, /** @type {number} */ hz, at, /** @type {number} */ duration, /** @type {number} */ gain) =>
    __xenHPM04WarmVoice(ctx, hz, at, duration, gain, outputFor(ctx));
  const scheduleSample = (/** @type {BaseAudioContext} */ ctx, loaded, /** @type {number} */ hz, at, /** @type {number} */ duration, /** @type {number} */ gain) => {
    const src = ctx.createBufferSource(),
      g = ctx.createGain();
    src.buffer = loaded.buffer;
    const base = Number(loaded.baseHz) || hz;
    src.playbackRate.value = Math.max(0.04, Math.min(16, hz / base));
    const a = Math.max(0.00001, Math.min(0.28, gain * 0.18));
    g.gain.setValueAtTime(0.00001, at);
    g.gain.linearRampToValueAtTime(a, at + 0.008);
    g.gain.setValueAtTime(a, at + Math.max(0.015, duration - 0.045));
    g.gain.linearRampToValueAtTime(0.00001, at + duration);
    src.connect(g);
    g.connect(outputFor(ctx));
    src.start(at);
    src.stop(at + duration + 0.01);
    src.onended = () => {
      try {
        src.disconnect();
        g.disconnect();
      } catch {}
    };
    return {
      stop: () => {
        try {
          src.stop(ctx.currentTime + 0.02);
        } catch {}
      }
    };
  };
  const source = () => String(previewRuntime?.sourceForLane?.(lane) || "");
  const playSingle = async (hz = noteHz, label = "Tuned note") => {
    stopPreview(false);
    const token = preview.current.token;
    setPreviewPlaying(true);
    setPreviewMessage("Preparing " + label + "…");
    try {
      const ctx = await requireContext();
      if (token !== preview.current.token) return;
      const preset = source(),
        dur = 0.62,
        now = ctx.currentTime + 0.02;
      if (preset.startsWith("nodal:") && typeof __XenNodalSurfaces !== "undefined") {
        const voice = await __XenNodalSurfaces.preview(
          outLane,
          preset,
          {
            frequency: hz,
            gain: 0.24,
            durationSec: dur,
            isCurrent: () => token === preview.current.token
          },
          ctx
        );
        if (token !== preview.current.token) {
          voice?.noteOff?.();
          return;
        }
        if (voice) {
          preview.current.nodes.push({ stop: () => voice.noteOff?.() });
          setPreviewMessage(label + " · selected Nodal sound");
        } else {
          preview.current.nodes.push(scheduleOsc(ctx, hz, now, dur, 1));
          setPreviewMessage(label + " · warm reference (Nodal unavailable)");
        }
      } else if (preset.startsWith("sample:")) {
        const loaded = await bw(preset.slice(7), ctx);
        if (token !== preview.current.token) return;
        if (loaded?.buffer) {
          preview.current.nodes.push(scheduleSample(ctx, loaded, hz, now, dur, 1));
          setPreviewMessage(label + " · selected sample");
        } else {
          preview.current.nodes.push(scheduleOsc(ctx, hz, now, dur, 1));
          setPreviewMessage(label + " · warm reference (sample unavailable)");
        }
      } else if (
        typeof __XenSynthRegistry !== "undefined" &&
        __XenSynthRegistry.isDirectProvider(preset)
      ) {
        __XenSynthRegistry.warm(outLane, preset);
        const keyId = "hpm-prev";
        const ok = __XenSynthRegistry.trigger({
          lane: outLane,
          keyId,
          id: preset,
          hz,
          velocity: 0.72,
          gateMs: dur * 1000,
          isPreview: true
        });
        if (ok) {
          preview.current.nodes.push({
            stop: () => __XenSynthRegistry.stop(outLane, keyId, { fast: true })
          });
          setPreviewMessage(
            label + " · selected " + __XenSynthRegistry.familyOf(preset) + " sound"
          );
        } else {
          preview.current.nodes.push(scheduleOsc(ctx, hz, now, dur, 1));
          setPreviewMessage(label + " · warm reference (synth unavailable)");
        }
      } else {
        preview.current.nodes.push(scheduleOsc(ctx, hz, now, dur, 1));
        setPreviewMessage(label + " · warm reference (not factory synth timbre)");
      }
      preview.current.timer = setTimeout(() => {
        if (token === preview.current.token) setPreviewPlaying(false);
      }, 900);
    } catch (e) {
      if (token === preview.current.token) {
        setPreviewPlaying(false);
        setPreviewMessage("Preview unavailable: " + (e?.message || e));
      }
    }
  };
  const playPattern = async (/** @type {any} */ other = null, /** @type {number | null} */ otherRootHz = null) => {
    stopPreview(false);
    const token = preview.current.token;
    setPreviewPlaying(true);
    setPreviewMessage("Preparing Pattern preview…");
    try {
      const ctx = await requireContext();
      if (token !== preview.current.token) return;
      const pat = other
        ? {
            slots: other.slots,
            referenceBars: other.referenceBars,
            muteSteps: other.muteSteps,
            pitches: other.pitchCents,
            volumes: other.slotVolumes,
            microtiming: other.microtiming
          }
        : { slots: n, referenceBars, muteSteps, pitches, volumes, microtiming };
      const root = /** @type {number} */ (/** @type {number} */ (otherRootHz) > 0 ? otherRootHz : rootHz);
      const clock = __XenMainRoomSessionBridge.liveClock(),
        events = __xenHPM03PreviewPatternEvents({
          ...pat,
          bpm: clock.bpm,
          beatsPerBar: clock.beatsPerBar
        });
      const preset = source();
      let loaded = null;
      const isDirect =
        typeof __XenSynthRegistry !== "undefined" && __XenSynthRegistry.isDirectProvider(preset);
      if (preset.startsWith("sample:")) loaded = await bw(preset.slice(7), ctx);
      else if (isDirect) __XenSynthRegistry.warm(outLane, preset);
      if (token !== preview.current.token) return;
      const start = ctx.currentTime + 0.06,
        cycle = (pat.referenceBars * clock.beatsPerBar * 60) / clock.bpm;
      if (isDirect) {
        const keyId = "hpm-pat";
        const timers = [];
        for (const step of events) {
          const hz = root * Math.pow(2, step.pitchCents / 1200);
          const delayMs = Math.max(0, Math.round(step.atSec * 1000 + 40));
          const gateMs = Math.max(45, Math.min(1800, Math.round(step.durationSec * 1000)));
          const vel = Math.max(
            0.08,
            Math.min(1, 0.72 * (Number.isFinite(step.gain) ? step.gain : 1))
          );
          const tid = setTimeout(() => {
            if (token !== preview.current.token) return;
            __XenSynthRegistry.trigger({
              lane: outLane,
              keyId,
              id: preset,
              hz,
              velocity: vel,
              gateMs,
              isPreview: true
            });
          }, delayMs);
          timers.push(tid);
        }
        preview.current.nodes.push({
          stop: () => {
            for (const tid of timers) clearTimeout(tid);
            __XenSynthRegistry.stop(outLane, keyId, { fast: true });
          }
        });
        setPreviewMessage(
          events.length +
            " active attacks · selected " +
            __XenSynthRegistry.familyOf(preset) +
            " · " +
            clock.bpm +
            " BPM"
        );
      } else {
        for (const step of events) {
          const hz = root * Math.pow(2, step.pitchCents / 1200),
            when = start + step.atSec;
          preview.current.nodes.push(
            loaded?.buffer
              ? scheduleSample(ctx, loaded, hz, when, step.durationSec, step.gain)
              : scheduleOsc(ctx, hz, when, step.durationSec, step.gain)
          );
        }
        setPreviewMessage(
          events.length +
            " active attacks · " +
            (loaded?.buffer ? "selected sample" : "warm reference") +
            " · " +
            clock.bpm +
            " BPM"
        );
      }
      preview.current.timer = setTimeout(
        () => {
          if (token === preview.current.token) {
            setPreviewPlaying(false);
            setPreviewMessage("Pattern preview finished.");
          }
        },
        Math.min(60000, (cycle + 0.2) * 1000)
      );
    } catch (e) {
      if (token === preview.current.token) {
        setPreviewPlaying(false);
        setPreviewMessage("Pattern preview unavailable: " + (e?.message || e));
      }
    }
  };
  const updateDrag = (/** @type {Xen.MouseInput} */ ev) => {
    const r = ev.currentTarget.getBoundingClientRect(),
      c = (1200 * (r.top + r.height / 2 - ev.clientY)) / (r.height / 2),
      v = Math.max(-1200, Math.min(1200, Math.round(c * 1000) / 1000));
    putPitch(v);
    const d = preview.current.dragTone;
    if (d?.ctx?.state === "running") d.updateHz(rootRef.current * Math.pow(2, v / 1200));
    return v;
  };
  const startDrag = async () => {
    stopPreview(false);
    const token = preview.current.token;
    try {
      const ctx = await requireContext();
      if (token !== preview.current.token || drag.current === null) return;
      const warm = __xenHPM04WarmVoice(
        ctx,
        rootRef.current * Math.pow(2, current / 1200),
        ctx.currentTime + 0.008,
        180,
        1,
        outputFor(ctx),
        { continuous: true }
      );
      preview.current.dragTone = warm;
      setPreviewPlaying(true);
      setPreviewMessage("Tuning · warm reference tone");
    } catch (e) {
      setPreviewMessage("Tuning preview unavailable: " + (e?.message || e));
    }
  };
  const finishDrag = (/** @type {Xen.PointerInput} */ ev, canceled = false) => {
    if (drag.current !== ev.pointerId) return;
    const value = canceled ? current : updateDrag(ev);
    drag.current = null;
    try {
      ev.currentTarget.releasePointerCapture?.(ev.pointerId);
    } catch {}
    const d = preview.current.dragTone;
    preview.current.dragTone = null;
    d?.stop();
    setPreviewPlaying(false);
    if (!canceled) void playSingle(rootRef.current * Math.pow(2, value / 1200));
  };
  const closeOnBackdrop = (/** @type {Xen.FieldInput} */ ev) => {
    if (ev.target === ev.currentTarget) onClose();
  };
  return ao.createPortal(
    u.jsx("div", {
      "data-xen-hold-detail-dialog": "true",
      className: "xen-hpm02-backdrop",
      onPointerDown: closeOnBackdrop,
      children: u.jsxs("section", {
        ref: panel,
        className: "xen-hpm02-dialog",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": lane + " detailed Hold Pattern editor",
        onKeyDown: (ev) => ev.stopPropagation(),
        onKeyUp: (ev) => ev.stopPropagation(),
        children: [
          u.jsxs("header", {
            className: "xen-hpm02-header",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsx("strong", { children: lane + " · Hold Pattern Studio (Thunder Mode)" }),
                  u.jsx("p", {
                    children:
                      view === "plan"
                        ? "Plan: give every audible step of the period its own Arpeggio Pattern. Drag patterns onto steps; the keyboard projects them onto every row and window position."
                        : "Tune by ear: drag the full-height pitch axis, use ±1 cent or type an exact frequency. Preview never changes held Live Room gestures."
                  })
                ]
              }),
              planCapable
                ? u.jsxs("div", {
                    className: "xen-hpp-tabs",
                    role: "tablist",
                    "aria-label": "Studio view",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        role: "tab",
                        "aria-selected": view === "pattern",
                        onClick: () => setView("pattern"),
                        children: "Arpeggio Pattern"
                      }),
                      u.jsx("button", {
                        type: "button",
                        role: "tab",
                        "aria-selected": view === "plan",
                        disabled: !!planEdit,
                        title: planEdit
                          ? "Store or cancel the step edit first"
                          : "Hold Pattern Plan: one Arpeggio Pattern per Grid step",
                        onClick: openPlan,
                        children: "Plan" + (holdPlan && holdPlan.enabled !== false ? " ●" : "")
                      })
                    ]
                  })
                : null,
              u.jsx("button", {
                type: "button",
                onClick: onClose,
                "aria-label": "Close detailed Hold Pattern editor",
                children: "✕ Close"
              })
            ]
          }),
          planError
            ? u.jsx("div", { className: "xen-hpp-banner", role: "alert", children: planError })
            : null,
          view === "plan" && planApi
            ? u.jsx(planApi.PlanView, {
                plan: holdPlan || null,
                origin: tuningOrigin,
                workingPattern: working(),
                onPlanChange: onHoldPlanChange,
                onRestoreGrid,
                onEditPosition: editPlanStep,
                onAudition: (pat, hz) => void playPattern(pat, hz),
                armedPosition: planEdit?.pos,
                onOpenGridWorkbench:
                  typeof globalThis.__XenOpenGridWorkbench === "function"
                    ? () => {
                        onClose();
                        globalThis.__XenOpenGridWorkbench();
                      }
                    : null
              })
            : null,
          view === "pattern" && planEdit
            ? u.jsxs("div", {
                className: "xen-hpp-banner",
                role: "status",
                children: [
                  u.jsx("span", {
                    children:
                      "Editing the Arpeggio Pattern of " +
                      planEdit.label +
                      ". Keys keep playing the stored step until you store it; your lane pattern returns afterwards."
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: () => finishPlanEdit(true),
                    children: "Store into " + planEdit.label
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: () => finishPlanEdit(false),
                    children: "Cancel"
                  })
                ]
              })
            : null,
          view === "pattern"
            ? u.jsxs("div", {
                className: "xen-hpm02-settings",
                children: [
                  u.jsxs("label", {
                    children: [
                      "Slots ",
                      u.jsx("input", {
                        type: "number",
                        min: 1,
                        max: 256,
                        step: 1,
                        value: n,
                        onChange: (e) =>
                          onSlots(
                            Math.max(1, Math.min(256, Math.round(Number(e.target.value) || 1)))
                          )
                      })
                    ]
                  }),
                  u.jsxs("label", {
                    children: [
                      "Bars ",
                      u.jsx("input", {
                        type: "number",
                        min: 0.125,
                        max: 16,
                        step: 0.125,
                        value: referenceBars,
                        onChange: (e) =>
                          onBars(Math.max(0.125, Math.min(16, Number(e.target.value) || 1)))
                      })
                    ]
                  }),
                  u.jsxs("label", {
                    children: [
                      "Pitch reference ",
                      u.jsx("select", {
                        "aria-label": "Pitch reference grid",
                        value: refMode,
                        onChange: (e) => setRefMode(e.target.value),
                        children: options.map(([id, label]) =>
                          u.jsx("option", { value: id, children: label }, id)
                        )
                      })
                    ]
                  }),
                  u.jsx("span", {
                    className: "xen-hpm02-summary",
                    children:
                      n +
                      " slots · " +
                      referenceBars +
                      " bars · " +
                      (tuningOrigin?.tuningId || "no native Grid metadata")
                  })
                ]
              })
            : null,
          view === "pattern"
            ? u.jsxs("div", {
                className: "xen-hpm02-layout",
                children: [
                  u.jsxs("div", {
                    className: "xen-hpm02-slots",
                    children: [
                      u.jsx("strong", { children: "Select slot" }),
                      u.jsx("div", {
                        className: "xen-hpm02-slot-grid",
                        children: Array.from({ length: n }, (_, i) =>
                          u.jsx(
                            "button",
                            {
                              type: "button",
                              "aria-label": "Select slot " + (i + 1),
                              "aria-pressed": idx === i,
                              className:
                                "xen-hold-pitch-slot " +
                                (muteSteps?.[i] === 0 ? "muted" : "on") +
                                (idx === i ? " selected" : ""),
                              onClick: () => setSelected(i),
                              title:
                                "Slot " +
                                (i + 1) +
                                (muteSteps?.[i] === 0 ? " · muted" : "") +
                                " · " +
                                __xenHoldPitchValue(pitches, i) +
                                " cents · " +
                                Math.round(__xenHoldSlotGain(volumes, i) * 100) +
                                "% volume · " +
                                Math.round(__xenHoldMicroRatio(microtiming, i) * 100) +
                                "% microtiming",
                              children: __xenHoldPitchSlotFace(i, __xenHoldPitchValue(pitches, i))
                            },
                            i
                          )
                        )
                      }),
                      u.jsx("button", {
                        type: "button",
                        onClick: () => {
                          const next = Array.from({ length: n }, (_, i) =>
                            muteSteps?.[i] === 0 ? 0 : 1
                          );
                          next[idx] = next[idx] === 0 ? 1 : 0;
                          onMute(next);
                        },
                        "aria-pressed": muteSteps?.[idx] !== 0,
                        children:
                          "Slot " +
                          (idx + 1) +
                          ": " +
                          (muteSteps?.[idx] === 0 ? "Muted · unmute" : "Active · mute")
                      }),
                      u.jsxs("div", {
                        className: "xen-hpm03-preview",
                        children: [
                          u.jsx("strong", { children: "Audition · " + lane }),
                          u.jsxs("label", {
                            children: [
                              "Preview note from current Grid",
                              u.jsxs("select", {
                                "aria-label": "Preview root degree",
                                defaultValue: "root",
                                onChange: (ev) => {
                                  const r = gridDegrees.find((x) => x.id === ev.target.value);
                                  if (r) {
                                    setRootHz(r.hz);
                                    stopPreview(false);
                                  }
                                },
                                children: gridDegrees.map((g) =>
                                  u.jsx("option", { value: g.id, children: g.label }, g.id)
                                )
                              })
                            ]
                          }),
                          u.jsxs("label", {
                            children: [
                              "Reference root (Hz)",
                              u.jsx("input", {
                                type: "number",
                                min: 5,
                                max: 12000,
                                step: 0.001,
                                value: Number(rootHz.toFixed(4)),
                                "aria-label": "Preview root frequency in hertz",
                                onChange: (ev) => {
                                  const x = Number(ev.target.value);
                                  if (x >= 5 && x <= 12000) setRootHz(x);
                                }
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "xen-hpm03-play-row",
                            children: [
                              u.jsx("button", {
                                type: "button",
                                onClick: () => void playSingle(rootHz, "Root reference"),
                                children: "▶ Root"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => void playSingle(noteHz),
                                children: "▶ Tuned note"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => void playPattern(),
                                children: "▶ Pattern"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => stopPreview(),
                                disabled: !previewPlaying,
                                children: "■ Stop preview"
                              })
                            ]
                          }),
                          u.jsx("p", {
                            className: "xen-hpm03-preview-state",
                            role: "status",
                            children:
                              previewMessage ||
                              "Click/drag pitch to hear a warm reference tone. Play tuned note for selected Nodal/sample sound when available."
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "xen-hpm02-pitch",
                    children: [
                      u.jsx("strong", { children: "Pitch · slot " + (idx + 1) }),
                      u.jsx("p", { className: "xen-hpm02-value", children: formatC(current) }),
                      u.jsx("div", {
                        className: "xen-hpm02-rail",
                        role: "slider",
                        tabIndex: 0,
                        "aria-label": "Free pitch in cents",
                        "aria-valuemin": -1200,
                        "aria-valuemax": 1200,
                        "aria-valuenow": current,
                        onPointerDown: (ev) => {
                          if (ev.button !== 0) return;
                          drag.current = ev.pointerId;
                          ev.currentTarget.setPointerCapture(ev.pointerId);
                          updateDrag(ev);
                          void startDrag();
                        },
                        onPointerMove: (ev) => {
                          if (drag.current === ev.pointerId) updateDrag(ev);
                        },
                        onPointerUp: (ev) => finishDrag(ev),
                        onPointerCancel: (ev) => finishDrag(ev, true),
                        onKeyDown: (ev) => {
                          const k = ev.key,
                            delta = {
                              ArrowUp: ev.shiftKey ? 1 : 5,
                              ArrowRight: ev.shiftKey ? 1 : 5,
                              ArrowDown: ev.shiftKey ? -1 : -5,
                              ArrowLeft: ev.shiftKey ? -1 : -5,
                              PageUp: 100,
                              PageDown: -100
                            }[k];
                          if (delta !== undefined) {
                            ev.preventDefault();
                            putPitch(current + delta);
                          } else if (k === "Home" || k === "End") {
                            ev.preventDefault();
                            putPitch(k === "Home" ? -1200 : 1200);
                          }
                        },
                        children: [
                          u.jsx("div", { className: "xen-hpm02-zero", style: { top: "50%" } }),
                          ...refs.map((reference, i) =>
                            u.jsx(
                              "div",
                              {
                                className: "xen-hpm02-tick" + (reference.muted ? " muted" : ""),
                                style: { top: __xenHoldPitchVisualPct(reference.cents) + "%" },
                                title: reference.label
                              },
                              i
                            )
                          ),
                          u.jsx("div", {
                            className: "xen-hpm02-current",
                            style: { top: __xenHoldPitchVisualPct(current) + "%" }
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "xen-hpm03-side",
                    children: [
                      u.jsxs("div", {
                        className: "xen-hpm03-finetune",
                        children: [
                          u.jsx("strong", { children: "Precise tuning · slot " + (idx + 1) }),
                          u.jsxs("label", {
                            children: [
                              "Pitch (cents)",
                              u.jsx("input", {
                                type: "number",
                                min: -1200,
                                max: 1200,
                                step: 0.001,
                                "aria-label": "Precise pitch in cents",
                                value: current,
                                onChange: (ev) => putPitch(Number(ev.target.value))
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "xen-hpm03-cent-row",
                            children: [
                              u.jsx("button", {
                                type: "button",
                                onClick: () => putPitch(current - 1),
                                children: "−1 ¢"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => putPitch(current + 1),
                                children: "+1 ¢"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => putPitch(0),
                                children: "Root · 0 ¢"
                              })
                            ]
                          }),
                          u.jsxs("label", {
                            children: [
                              "Tuned frequency (Hz)",
                              u.jsx("input", {
                                ref: hzInput,
                                type: "number",
                                min: 5,
                                max: 12000,
                                step: 0.0001,
                                value: hzDraft,
                                "aria-label": "Tuned frequency in hertz",
                                onChange: (ev) => setHzDraft(ev.target.value),
                                onBlur: commitHz,
                                onKeyDown: (ev) => {
                                  if (ev.key === "Enter") {
                                    ev.preventDefault();
                                    commitHz();
                                    ev.currentTarget.blur();
                                  }
                                }
                              })
                            ]
                          }),
                          u.jsx("p", {
                            className: "xen-hpm02-info",
                            children:
                              "The Hertz value changes this slot relative to the preview root. Values are stored to 0.001 cent; 1-cent buttons remain available."
                          }),
                          u.jsx("strong", { children: "Slot dynamics" }),
                          u.jsxs("label", {
                            children: [
                              "Volume · " + Math.round(slotGain * 100) + "%",
                              u.jsx("input", {
                                type: "range",
                                min: 0,
                                max: 150,
                                step: 1,
                                value: Math.round(slotGain * 100),
                                "aria-label": "Slot " + (idx + 1) + " volume percent",
                                onChange: (ev) => setVolume(Number(ev.target.value) / 100)
                              })
                            ]
                          }),
                          u.jsx("button", {
                            type: "button",
                            onClick: () => setVolume(1),
                            children: "Reset volume · 100%"
                          }),
                          u.jsxs("label", {
                            children: [
                              "Microtiming · " + Math.round(slotMicro * 100) + "% of slot",
                              u.jsx("input", {
                                type: "range",
                                min: -45,
                                max: 45,
                                step: 1,
                                value: Math.round(slotMicro * 100),
                                "aria-label": "Slot " + (idx + 1) + " microtiming percent",
                                onChange: (ev) => setMicro(Number(ev.target.value) / 100)
                              })
                            ]
                          }),
                          u.jsx("button", {
                            type: "button",
                            onClick: () => setMicro(0),
                            children: "Reset timing · 0%"
                          }),
                          u.jsx("p", {
                            className: "xen-hpm02-info",
                            children:
                              "Negative = earlier, positive = later. First attack never moves before the gesture starts. Muting preserves these values."
                          }),
                          u.jsx(__XenHPM01Controls, {
                            lane: lane === "Keyboard" ? "keyboard" : "enter",
                            slots: n,
                            referenceBars,
                            muteSteps,
                            pitchCents: pitches,
                            slotVolumes: volumes,
                            microtiming,
                            tuningOrigin,
                            onLoad: onLoadPattern
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "xen-hpm02-refs",
                        children: [
                          u.jsx("strong", { children: "Exact reference steps" }),
                          refs.length
                            ? u.jsx("div", {
                                className: "xen-hpm02-ref-list",
                                children: refs.map((reference, i) =>
                                  u.jsx(
                                    "button",
                                    {
                                      type: "button",
                                      "aria-label":
                                        "Set pitch to " +
                                        reference.label +
                                        " " +
                                        reference.cents +
                                        " cents",
                                      onClick: () => {
                                        putPitch(reference.cents);
                                        void playSingle(
                                          rootHz * Math.pow(2, reference.cents / 1200),
                                          "Reference step"
                                        );
                                      },
                                      className:
                                        (reference.muted ? " muted" : "") +
                                        (Math.abs(current - reference.cents) < 0.0005
                                          ? " selected"
                                          : ""),
                                      children: [reference.label, " · ", formatC(reference.cents)]
                                    },
                                    i
                                  )
                                )
                              })
                            : u.jsx("p", {
                                children: "No reference steps. Free tuning is available."
                              }),
                          u.jsx("p", {
                            className: "xen-hpm02-info",
                            children:
                              "References guide pitch only; they never switch the Live Room Grid or change its mutes."
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            : null
        ]
      })
    }),
    document.body
  );
}

function R4({
  holdPlan: __holdPlan,
  onHoldPlanChange: __onHoldPlan,
  onRestoreGrid: __onRestoreGrid,
  title: e,
  laneLabel: t,
  segments: n,
  customSegments: r,
  referenceBars: a,
  patternSteps: o,
  pitchCents: Q,
  slotVolumes: V,
  microtiming: Y,
  onPitchChange: W,
  onVolumeChange: WV,
  onMicrotimingChange: WY,
  onMemoryLoad: H,
  tuningOrigin: T,
  previewRuntime: __holdPreviewRuntime,
  open: i,
  onToggle: s,
  onSegmentsChange: l,
  onCustomSegmentsChange: c,
  onReferenceBarsChange: d,
  onPatternChange: p
}) {
  const [f, b] = P.useState(eu(n)),
    [g, y] = P.useState(eu(r)),
    [x, A] = P.useState(() => Math.max(0.125, Math.min(16, Number.isFinite(a) ? a : 1))),
    [M, v] = P.useState(() => l0(o, eu(n)));
  const [detailOpen, setDetailOpen] = P.useState(false);
  P.useEffect(() => {
    if (!i) setDetailOpen(false);
  }, [i]);
  /* HPP-LIVEVIEW: with an active plan the SAME slot cards and info line show the figure of the step the last key attack played (read-only);
    the step numbers above them select a step by hand, "Lane" returns to the editable lane pattern (which also plays on empty / off-grid steps).
    WARM: reads __XenHoldPlanRuntime.last every 90 ms only while this tab is open with an active plan. */
  const planExists = !!(
      __onHoldPlan &&
      __holdPlan &&
      Array.isArray(__holdPlan.entries) &&
      __holdPlan.entries.length
    ),
    planOn = planExists && __holdPlan.enabled !== false;
  /* the cards stay fully editable whatever they show: click = rest / sound, right-click = fretless pitch slider (±1 octave). For a plan step the change is written into that step of the plan. */
  const editPlanStep = (/** @type {number} */ planAtNow, patch) => {
    const e0 = __holdPlan.entries[planAtNow];
    if (!e0) return;
    const entries = __holdPlan.entries.slice(),
      nm = String(e0.source?.name || "Pattern").replace(/ \(edited\)$/, "");
    entries[planAtNow] = {
      ...e0,
      pattern: { ...e0.pattern, ...patch },
      source: {
        kind:
          e0.source?.kind === "factory" || e0.source?.kind === "edited"
            ? "edited"
            : e0.source?.kind || "edited",
        name: (nm + " (edited)").slice(0, 80)
      }
    };
    __onHoldPlan({ ...__holdPlan, entries });
  };
  const [planShow, setPlanShow] = P.useState(-1);
  P.useEffect(() => {
    if (!planOn || !i) {
      setPlanShow(-1);
      return;
    }
    let seen = __XenHoldPlanRuntime.last.serial;
    const t = setInterval(() => {
      const l = __XenHoldPlanRuntime.last;
      if (l.serial !== seen) {
        seen = l.serial;
        setPlanShow(l.position);
      }
    }, 90);
    return () => clearInterval(t);
  }, [planOn, i]);
  const planN = planOn ? __holdPlan.entries.length : 0,
    planAt = planOn && planShow >= 0 ? planShow % planN : -1,
    planEntry = planAt >= 0 ? __holdPlan.entries[planAt] : null,
    planPat = planEntry?.pattern || null,
    planSlots = planPat ? eu(planPat.slots) : 0;
  const planLabel = (/** @type {number} */ k) => (__holdPlan?.labels?.[k] || "").trim() || String(k + 1);
  /* HOLD-PLAYHEAD: golden border on the slot card that is playing now (the figure shown = the figure that plays); direct class toggle, no React render per pulse */
  const panelRef = P.useRef(/** @type {HTMLDivElement | null} */ (null));
  P.useEffect(() => {
    if (!i) return;
    let raf = 0,
      /** @type {HTMLElement | null} */ lit = null,
      cards = null,
      /** @type {HTMLDivElement | null} */ cardsRoot = null;
    const laneName = t === "Keyboard" ? "klaviatur" : "wellenstart";
    const clearLit = () => {
      if (lit) {
        lit.classList.remove("xen-hold-playing");
        lit = null;
      }
    };
    const tick = () => {
      raf = 0;
      if (typeof document !== "undefined" && document.hidden) {
        clearLit();
        return;
      }
      const ph = __XenHoldPlayhead,
        root = panelRef.current;
      if (!root) {
        clearLit();
        return;
      }
      if (ph.lane !== laneName || performance.now() - ph.at >= ph.gap) {
        clearLit();
        return;
      }
      const shownPlan = root.hasAttribute("data-xen-plan-step");
      if (ph.plan !== shownPlan) {
        clearLit();
        raf = requestAnimationFrame(tick);
        return;
      }
      /* HOTPATH-CLEAN-01: reuse the card list while it is still the live one (same root, same count, ends still in the document) instead of querySelectorAll every frame */
      if (
        !cards ||
        cardsRoot !== root ||
        cards.length !== ph.slots ||
        !cards[0]?.isConnected ||
        !cards[cards.length - 1]?.isConnected
      ) {
        cards = root.querySelectorAll("[data-xensonar-shared-segment-pattern-grid] > button");
        cardsRoot = root;
      }
      const /** @type {HTMLElement} */ want = ph.slots === cards.length ? cards[ph.slot] || null : null;
      if (want !== lit) {
        if (lit) lit.classList.remove("xen-hold-playing");
        if (want) want.classList.add("xen-hold-playing");
        lit = want;
      }
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      const ph = __XenHoldPlayhead;
      if (ph.lane === laneName && performance.now() - ph.at < ph.gap && !raf)
        raf = requestAnimationFrame(tick);
    };
    const unsub = __XenHoldPlayhead.subscribe(wake);
    wake();
    return () => {
      unsub();
      if (raf) cancelAnimationFrame(raf);
      clearLit();
    };
  }, [i, t]);
  const qRef = P.useRef(Q);
  qRef.current = Q;
  const qChange = (/** @type {number[]} */ B) => {
    qRef.current = B;
    W?.(B);
  };
  const vRef = P.useRef(V);
  vRef.current = V;
  const vChange = (/** @type {number[]} */ B) => {
    vRef.current = B;
    WV?.(B);
  };
  const mRef = P.useRef(Y);
  mRef.current = Y;
  const mChange = (/** @type {number[]} */ B) => {
    mRef.current = B;
    WY?.(B);
  };
  (P.useEffect(() => {
    const B = eu(n);
    (b(B), v(l0(o, B)));
  }, [n, o]),
    P.useEffect(() => {
      y(eu(r));
    }, [r]),
    P.useEffect(() => {
      A(Math.max(0.125, Math.min(16, Number.isFinite(a) ? a : 1)));
    }, [a]));
  const w = P.useMemo(() => M.reduce((/** @type {number} */ B, O) => B + (O === 0 ? 0 : 1), 0), [M]),
    k = eG(f) ? String(f) : "other",
    I = (B) => {
      const O = l0(B, f);
      (v(O), p(O));
    },
    E = (/** @type {number} */ B) => {
      const O = eu(B);
      b(O);
      const T = l0(M, O);
      (v(T),
        l(O),
        p(T),
        W && qChange(__xenHoldPitchVector(qRef.current, O)),
        WV && vChange(__xenHoldVolumeVector(vRef.current, O)),
        WY && mChange(__xenHoldMicroVector(mRef.current, O)));
    },
    F = (/** @type {number} */ B) => {
      const O = eu(B);
      (y(O), c(O), E(O));
    },
    L = (/** @type {number} */ B) => {
      const O = Math.max(0.125, Math.min(16, Number.isFinite(B) ? B : 1));
      (A(O), d(O));
    },
    loadMemory = (B) => {
      b(B.slots);
      v(B.muteSteps.slice());
      A(B.referenceBars);
      qRef.current = B.pitchCents.slice();
      vRef.current = __xenHoldVolumeVector(B.slotVolumes, B.slots);
      mRef.current = __xenHoldMicroVector(B.microtiming, B.slots);
      if (!eG(B.slots)) y(B.slots);
      H?.(B);
    };
  return u.jsx("div", {
    className: "xen-hold-pattern-panel",
    children: u.jsx(X6, {
      title: e,
      open: i,
      onToggle: s,
      tabMode: true,
      children: u.jsxs("div", {
        ref: panelRef,
        className: "xen-hold-pattern flex flex-col gap-2",
        "data-xen-plan-step": planPat ? "" : void 0,
        onPointerDownCapture: planPat
          ? (ev) => {
              /* the pitch slider is a portal: its events bubble through here too, it belongs to the cards */ if (
                !ev.target.closest?.(
                  ".xen-hpp-steps,[data-xensonar-shared-segment-pattern-grid],[data-xen-hold-pitch-popup],.xen-hpm01,.xen-hpm02-open"
                )
              )
                setPlanShow(-1);
            }
          : void 0,
        children: [
          u.jsx(__XenHPM01Controls, {
            lane: t === "Keyboard" ? "keyboard" : "enter",
            slots: f,
            referenceBars: x,
            muteSteps: M,
            pitchCents: qRef.current,
            slotVolumes: vRef.current,
            microtiming: mRef.current,
            tuningOrigin: T,
            onLoad: loadMemory
          }),
          u.jsx("button", {
            type: "button",
            title:
              __holdPlan && __holdPlan.enabled !== false
                ? "Active Hold Pattern Plan: " + (__holdPlan.name || "Untitled plan")
                : "Open detailed Hold Pattern editor",
            onClick: () => setDetailOpen(true),
            className: "xen-hpm02-open",
            children: __onHoldPlan
              ? __holdPlan && __holdPlan.enabled !== false
                ? "↗ Hold Pattern Studio · Plan: " +
                  (__holdPlan.name || "Untitled plan") +
                  " (" +
                  (__holdPlan.entries || []).filter(Boolean).length +
                  "/" +
                  (__holdPlan.entries || []).length +
                  " steps)"
                : __holdPlan && (__holdPlan.entries || []).length
                  ? "↗ Hold Pattern Studio · Plan off: " + (__holdPlan.name || "Untitled plan")
                  : "↗ Hold Pattern Studio · Pattern & Plan"
              : "↗ Detailed Editor · reference grids"
          }),
          detailOpen
            ? u.jsx(__XenHoldDetailEditor, {
                lane: t,
                slots: f,
                referenceBars: x,
                muteSteps: M,
                pitches: Q,
                volumes: V,
                microtiming: Y,
                tuningOrigin: T,
                previewRuntime: __holdPreviewRuntime,
                onMute: I,
                onPitch: qChange,
                onVolume: vChange,
                onMicrotiming: mChange,
                onSlots: E,
                onBars: L,
                onClose: () => setDetailOpen(false),
                holdPlan: __holdPlan,
                onHoldPlanChange: __onHoldPlan,
                onRestoreGrid: __onRestoreGrid,
                onLoadPattern: (B) =>
                  loadMemory({
                    ...B,
                    slots: eu(B.slots),
                    muteSteps: l0(B.muteSteps, eu(B.slots)),
                    pitchCents: __xenHoldPitchVector(B.pitchCents, eu(B.slots))
                  })
              })
            : null,
          u.jsxs("div", {
            className: "grid grid-cols-2 gap-2 sm:grid-cols-5",
            children: [
              u.jsx("button", {
                type: "button",
                onClick: () => I(Pw(f)),
                className:
                  "rounded border border-emerald-700 bg-emerald-950/30 px-2 py-2 text-xs text-emerald-100 hover:bg-emerald-900/40",
                children: "All"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => I(_ie(f)),
                className:
                  "rounded border border-neutral-700 bg-neutral-950 px-2 py-2 text-xs text-neutral-300 hover:bg-neutral-900",
                children: "Only 1"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => I(Oie(f)),
                className:
                  "rounded border border-neutral-700 bg-neutral-950 px-2 py-2 text-xs text-neutral-300 hover:bg-neutral-900",
                children: "delayed"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => I(zie(f)),
                className:
                  "rounded border border-neutral-700 bg-neutral-950 px-2 py-2 text-xs text-neutral-300 hover:bg-neutral-900",
                children: "Gallop"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => I(jie(f)),
                className:
                  "rounded border border-neutral-700 bg-neutral-950 px-2 py-2 text-xs text-neutral-300 hover:bg-neutral-900",
                children: "Afterbeat"
              })
            ]
          }),
          u.jsxs("div", {
            className: "grid grid-cols-3 gap-2",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsx("label", {
                    className: "mb-1 block text-[10px] uppercase tracking-widest text-neutral-500",
                    children: "Slots"
                  }),
                  u.jsxs("select", {
                    value: planPat ? (eG(planSlots) ? planSlots : "other") : k,
                    disabled: !!planPat,
                    title: planPat
                      ? "Slots of the shown plan step: the notes of its bar. Change it in the Hold Pattern Studio, or press Lane to edit the lane pattern."
                      : void 0,
                    onChange: (B) => {
                      if (B.target.value === "other") {
                        E(g || 48);
                        return;
                      }
                      E(parseInt(B.target.value, 10));
                    },
                    className:
                      "w-full border border-neutral-700 bg-neutral-950 p-1 text-xs text-neutral-300",
                    children: [
                      Z6.map((B) => u.jsx("option", { value: B, children: B }, `${t}-${B}`)),
                      u.jsx("option", { value: "other", children: "other" })
                    ]
                  })
                ]
              }),
              u.jsxs("div", {
                children: [
                  u.jsx("label", {
                    className: "mb-1 block text-[10px] uppercase tracking-widest text-neutral-500",
                    children: "Other"
                  }),
                  u.jsx("input", {
                    type: "number",
                    min: 1,
                    max: 256,
                    step: 1,
                    value: planPat ? planSlots : g,
                    disabled: !!planPat,
                    onChange: (B) => F(parseInt(B.target.value || "1", 10)),
                    className:
                      "w-full border border-neutral-700 bg-neutral-950 p-1 text-xs text-neutral-300"
                  })
                ]
              }),
              u.jsxs("div", {
                children: [
                  u.jsx("label", {
                    className: "mb-1 block text-[10px] uppercase tracking-widest text-neutral-500",
                    children: "Bars"
                  }),
                  u.jsx("input", {
                    type: "number",
                    min: 0.125,
                    max: 16,
                    step: 0.125,
                    value: planPat ? +(Number(planPat.referenceBars) || 1).toFixed(3) : x,
                    disabled: !!planPat,
                    onChange: (B) => L(parseFloat(B.target.value || "1")),
                    className:
                      "w-full border border-neutral-700 bg-neutral-950 p-1 text-xs text-neutral-300",
                    title: "Reference Duration in Bars"
                  })
                ]
              })
            ]
          }),
          planExists
            ? u.jsxs("div", {
                className: "xen-hpp-steps",
                role: "group",
                "aria-label": "Plan steps",
                children: [
                  u.jsx("button", {
                    type: "button",
                    role: "switch",
                    "aria-checked": planOn,
                    "aria-label": "Hold Pattern Plan " + (__holdPlan.name || "Untitled plan"),
                    className: "xen-hpp-steps-toggle " + (planOn ? "on" : "off"),
                    title: planOn
                      ? "Plan ON: every key plays the figure of its step. Switch off: the lane pattern below plays on every key."
                      : "Plan OFF: the lane pattern below plays on every key. Switch on: every key plays the figure of its step.",
                    onClick: () => {
                      __onHoldPlan({ ...__holdPlan, enabled: !planOn });
                      setPlanShow(-1);
                    },
                    children: planOn ? "Plan ON" : "Plan OFF"
                  }),
                  ...(planOn
                    ? [
                        u.jsx(
                          "button",
                          {
                            type: "button",
                            "aria-pressed": planAt < 0,
                            className: "xen-hpp-steps-lane" + (planAt < 0 ? " on" : ""),
                            title: "Edit the lane pattern (plays on empty and off-grid steps)",
                            onClick: () => setPlanShow(-1),
                            children: "Lane"
                          },
                          "lane"
                        ),
                        ...__holdPlan.entries.map((pe, k) =>
                          u.jsx(
                            "button",
                            {
                              type: "button",
                              "aria-pressed": k === planAt,
                              className: (k === planAt ? "on" : "") + (pe ? "" : " empty"),
                              title: pe?.source?.name || "empty: lane pattern",
                              onClick: () => setPlanShow(k),
                              children: planLabel(k)
                            },
                            k
                          )
                        )
                      ]
                    : [])
                ]
              })
            : null,
          planOn && planAt < 0
            ? u.jsx("div", {
                className: "text-[11px] text-amber-300/90",
                "data-xen-plan-overrides": "",
                children:
                  "Plan “" +
                  (__holdPlan.name || "Untitled plan") +
                  "” is ON: on its Grid every key plays its step’s figure, so this lane pattern only sounds on empty or off-Grid keys. Switch the plan OFF to use it on every key."
              })
            : null,
          planPat
            ? u.jsxs("div", {
                className: "flex items-center justify-between gap-2 text-[11px] text-neutral-400",
                "data-xen-hpp-live-name": "",
                children: [
                  u.jsx("span", {
                    className: "min-w-0",
                    children:
                      "Plan step " +
                      planLabel(planAt) +
                      " · " +
                      (planEntry.source?.name || "pattern")
                  }),
                  u.jsxs("span", {
                    className: "shrink-0",
                    children: [
                      l0(planPat.muteSteps, eu(planPat.slots)).filter(Boolean).length,
                      "/",
                      eu(planPat.slots),
                      " active ·",
                      +(Number(planPat.referenceBars) || 1).toFixed(3),
                      " T."
                    ]
                  })
                ]
              })
            : u.jsxs("div", {
                className: "flex items-center justify-between text-[11px] text-neutral-400",
                children: [
                  u.jsx("span", { children: t }),
                  u.jsxs("span", { children: [w, "/", M.length, " active ·", x, " T."] })
                ]
              }),
          planPat
            ? u.jsx(
                iT,
                {
                  label: t + " plan step " + planLabel(planAt),
                  steps: l0(planPat.muteSteps, eu(planPat.slots)),
                  tone: "neutral",
                  pitches: __xenHoldPitchVector(planPat.pitchCents, eu(planPat.slots)),
                  onChange: (B) => editPlanStep(planAt, { muteSteps: B.slice() }),
                  onPitchChange: (B) => editPlanStep(planAt, { pitchCents: B.slice() })
                },
                "plan-" + planAt
              )
            : u.jsx(
                iT,
                {
                  label: t,
                  steps: M,
                  tone: "neutral",
                  onChange: (B) => I(B),
                  pitches: Q,
                  onPitchChange: qChange
                },
                "lane"
              )
        ]
      })
    })
  });
}
/* THUNDER-HPP01: Hold Pattern Plan runtime. A plan assigns one Hold Pattern to each AUDIBLE
   step of one tuning period (octave, tritave, ...), not to physical keys. A key's position is
   derived from its own frequency, so it follows any number of keyboard rows, the movable
   window and octave shifts. HOT ZONE contract: resolved once per key attack (never per pulse);
   the audible-step table is rebuilt only when the Grid changes; resolved overrides are cached
   per plan entry object. No React, storage or allocation per scheduler tick. */
const __XenHoldPlanRuntime = (() => {
  let tableKey = "",
    table = null,
    /** @type {string | null} */ seenId = null,
    seenBase = 0,
    /** @type {number[] | null} */ seenMutes = null,
    /** @type {number[] | null} */ seenOffs = null;
  const overrides = new WeakMap();
  const last = { position: -1, serial: 0 };
  function gridTable(/** @type {Xen.LiveParams | null | undefined} */ p) {
    const id = String(p?.gridTuning || "12edo"),
      base = Number(p?.gridBase) || 0;
    const mutes = Array.isArray(p?.manualGridMutedSteps) ? p.manualGridMutedSteps : [],
      offs = Array.isArray(p?.manualGridStepOffsets) ? p.manualGridStepOffsets : [];
    // Fast path: nothing changed by identity (the normal case, once per key attack, no string building).
    if (table && id === seenId && base === seenBase && mutes === seenMutes && offs === seenOffs)
      return table;
    seenId = id;
    seenBase = base;
    seenMutes = mutes;
    seenOffs = offs;
    const key = id + "|" + base + "|" + mutes.join(",") + "|" + offs.join(",");
    if (key === tableKey && table) return table;
    let steps = [],
      period = 1200;
    try {
      steps = Kp(id) || [];
      period = Number(vF(id)) || 1200;
    } catch {
      steps = [];
    }
    if (!(period > 1)) period = 1200;
    const muted = new Set(mutes),
      audible = [];
    for (let degree = 0; degree < steps.length; degree++) {
      if (muted.has(degree)) continue;
      const raw = Number(steps[degree]) + (Number(offs[degree]) || 0) * 10;
      if (!Number.isFinite(raw)) continue;
      audible.push({ degree, cents: ((raw % period) + period) % period });
    }
    audible.sort((a, b) => a.cents - b.cents || a.degree - b.degree);
    let spacing = period;
    for (let i = 0; i < audible.length; i++) {
      const next = i + 1 < audible.length ? audible[i + 1].cents : audible[0].cents + period;
      spacing = Math.min(spacing, next - audible[i].cents || period);
    }
    tableKey = key;
    table = {
      tuningId: id,
      base,
      period,
      audible,
      tolerance: Math.max(3, Math.min(45, spacing * 0.45))
    };
    return table;
  }
  function position(t, hz) {
    if (!t || !(hz > 0) || !(t.base > 0) || !t.audible.length) return -1;
    const P = t.period;
    let c = 1200 * Math.log2(hz / t.base);
    c = ((c % P) + P) % P;
    let best = -1,
      dist = Infinity;
    for (let i = 0; i < t.audible.length; i++) {
      const d0 = Math.abs(c - t.audible[i].cents),
        d = Math.min(d0, P - d0);
      if (d < dist) {
        dist = d;
        best = i;
      }
    }
    return dist <= t.tolerance ? best : -1;
  }
  function override(entry) {
    let o = overrides.get(entry);
    if (o) return o;
    const p = entry.pattern,
      slots = eu(p.slots),
      bars = Math.max(0.125, Math.min(16, Number.isFinite(p.referenceBars) ? p.referenceBars : 1));
    const steps = l0(p.muteSteps, slots),
      pitch = __xenHoldPitchVector(p.pitchCents, slots);
    const pitchState = __xenHoldPitchState(pitch),
      volumes = __xenHoldVolumeVector(p.slotVolumes, slots),
      micro = __xenHoldMicroVector(p.microtiming, slots);
    o = Object.freeze({
      slots,
      bars,
      steps,
      pitches: pitch,
      pitchState,
      volumes,
      micro,
      signature: [
        "hpp",
        slots,
        bars,
        steps.join(""),
        pitchState?.signature ?? "",
        volumes.join(","),
        micro.join(",")
      ].join("|")
    });
    overrides.set(entry, o);
    return o;
  }
  /* Returns the frozen override for this key frequency, or null = lane working pattern. */
  function forHz(/** @type {Xen.LiveParams} */ params, /** @type {number | undefined} */ hz) {
    const plan = params?.keyboardHoldPlan;
    if (!plan || plan.enabled === false || !Array.isArray(plan.entries) || !plan.entries.length)
      return null;
    const pos = position(gridTable(__xenLiveGridParams(params)), hz);
    /* HPP-LIVEVIEW: remember what this attack plays (plain assignments; the panel reads them while it is open) */
    if (pos < 0) {
      last.position = -1;
      last.serial++;
      return null;
    }
    last.position = pos;
    last.serial++;
    const entry = plan.entries[pos % plan.entries.length];
    return entry && entry.pattern && typeof entry.pattern === "object" ? override(entry) : null;
  }
  return Object.freeze({ forHz, gridTable, position, last });
})();
