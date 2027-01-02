/**
 * Live Room Bass Editor & Control Panels
 * (split from 12_rhythm_and_bass_editor.js within js-010-main-bundle)
 *
 * Owns bass sequencing widgets, numeric parameter controls (WG, uce),
 * and bassline editor UI bindings.
 */

function WG({ label: e, value: t, onChange: n }) {
  return u.jsxs("label", {
    className:
      "block rounded border border-neutral-800 bg-black/25 px-2 py-1 text-[10px] leading-tight text-neutral-300",
    children: [
      u.jsxs("div", {
        className: "mb-1 flex items-center justify-between gap-2",
        children: [
          u.jsx("span", { children: e }),
          u.jsxs("span", { className: "text-neutral-500", children: [Math.round(t * 100), "%"] })
        ]
      }),
      u.jsx(__XenRange, {
        type: "range",
        min: "0",
        max: "1",
        step: "0.01",
        value: t,
        onChange: (r) => n(parseFloat(r.target.value)),
        className: "w-full cursor-pointer accent-fuchsia-500"
      })
    ]
  });
}
function uce(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ {
  activeName: e,
  nParamsUI: t,
  updateNParams: n,
  bassPatterns: r,
  bassPreviewContext: a,
  bassClips: o,
  dragId: i,
  dropId: s,
  dragHud: l,
  setDragHud: c,
  onDragStart: d,
  onDragOver: p,
  onDrop: f,
  onDragEnd: b,
  onSaveClip: g,
  onUpdateClip: y,
  onRenameClip: x,
  onRemoveClip: A,
  onSelectPreset: M,
  onSelectClip: v,
  onClose: w,
  focusFromMeta = false
}) {
  const [__leftCollapsed, __setLeftCollapsed] = P.useState(!!focusFromMeta),
    [__rightCollapsed, __setRightCollapsed] = P.useState(!!focusFromMeta);
  function __bassLiveClip() {
    return Pr({ ...I, timbre: __xenBassTimbreCapture(t), tuning: __XenBassGrid.captureTuning(t) });
  }
  const __bassAudition = P.useSyncExternalStore(
    __XenMetaAudition.subscribe,
    __XenMetaAudition.snapshot,
    __XenMetaAudition.snapshot
  );
  const __bassPreviewItem = {
    kind: "bass",
    id: t.bassPatternMode === "clip" ? "clip:" + t.bassClipId : "preset:" + t.bassPattern,
    name: e
  };
  const __bassPreviewActive = __bassAudition === __xenGridKey(__bassPreviewItem);
  const __bassPreview = () =>
    __XenMetaAudition
      .toggle({ ...__bassPreviewItem, previewClip: __bassLiveClip() })
      .catch((error) => console.warn("[xensonar][bass-workshop][preview]", error));
  P.useEffect(
    () => () => {
      if (__XenMetaAudition.snapshot()?.startsWith("bass\0")) __XenMetaAudition.stop();
    },
    []
  );
  __useQuickActive(
    "bass",
    t.bassPatternMode === "clip" ? "clip:" + t.bassClipId : "preset:" + t.bassPattern,
    e,
    true,
    w
  );
  const [, __f351Rerender] = P.useReducer((v) => v + 1, 0);
  P.useEffect(() => {
    const refresh = () => __f351Rerender();
    window.addEventListener(Cce, refresh);
    window.addEventListener(__f351BassUiEvent, refresh);
    return () => {
      window.removeEventListener(Cce, refresh);
      window.removeEventListener(__f351BassUiEvent, refresh);
    };
  }, []);
  const R =
      t.bassPatternMode === "clip"
        ? (eH(t.bassClipId) ?? o.find((ce) => ce.id === t.bassClipId))
        : null,
    k = P.useMemo(
      () =>
        Gle({
          pattern: String(t.bassPattern ?? "offbeat"),
          rootHz: Number(t.bassRootHz ?? 49),
          swing: Number(t.grooveSwing ?? 0.06),
          bassGrit: Number(t.bassGrit ?? 0.18),
          seed: a?.seed,
          barIndex: a?.barIndex,
          descriptors: a?.descriptors,
          pitchMode: t.psyBassPitchMode,
          tuningId: t.gridTuning
        }),
      [
        t.bassPattern,
        t.bassRootHz,
        t.grooveSwing,
        t.bassGrit,
        t.psyBassPitchMode,
        t.gridTuning,
        a?.seed,
        a?.barIndex,
        a?.descriptors
      ]
    ),
    I = R ?? k,
    E = !0,
    [F, L] = P.useState(""),
    [B, O] = P.useState(""),
    [T, _] = P.useState({}),
    G = P.useRef(/** @type {{ clipId: string; signature: string; } | null} */ (null)),
    j = I.events.find((ce) => ce.id === F) ?? I.events[0] ?? null,
    [N, W] = P.useState("frei"),
    V = Mw(
      s,
      o.map((ce) => ({ id: ce.id, title: ce.name })),
      i
    ),
    U = o.find((ce) => ce.id === i) ?? null,
    H = new Set(V && V.operation !== "swap" ? V.highlightedEntryIds : []),
    q = Cw(),
    K = (/** @type {Xen.ClientPoint} */ ce, showHud = true) => {
      const ge = q.updatePreviewFromDragEvent(ce);
      ge && (showHud && c({ x: ce.clientX, y: ce.clientY }), p(ce, ge.entryId, ge.operation));
    },
    Y = (/** @type {Xen.FieldInput} */ ce) => {
      if (!q.getSession()) return;
      const Ce = q.getDropTarget();
      if ((c(null), !Ce)) {
        ce.preventDefault();
        return;
      }
      f(ce, Ce.entryId, Ce.operation);
    };
  P.useEffect(() => {
    (L((ce) => (I.events.some((ge) => ge.id === ce) ? ce : (I.events[0]?.id ?? ""))),
      O(R?.name ?? ""));
  }, [R?.id, I.id]);
  const [__selIds, __setSelIds] = P.useState(() => new Set()),
    [__bounceBusy, __setBounceBusy] = P.useState(""),
    [__bounceMsg, __setBounceMsg] = P.useState("");
  P.useEffect(() => {
    __setSelIds((prev) => {
      const kept = new Set([...prev].filter((id) => I.events.some((ev) => ev.id === id)));
      if (!kept.size && F && I.events.some((ev) => ev.id === F)) kept.add(F);
      return kept;
    });
  }, [I.id, I.events.length, F]);
  const J = T[__f351BassScratchId] ?? { past: [], future: [] },
    Z = () => {
      const source = R ?? I,
        ce = JSON.stringify(source);
      G.current?.signature === ce ||
        ((G.current = { clipId: __f351BassScratchId, signature: ce }),
        _((ge) => {
          const Ce = ge[__f351BassScratchId] ?? { past: [] },
            Re = Ce.past[Ce.past.length - 1];
          return Re && JSON.stringify(Re) === ce
            ? ge
            : {
                ...ge,
                [__f351BassScratchId]: { past: [...Ce.past.slice(-19), source], future: [] }
              };
        }));
    },
    te = (ce, ge = {}) => {
      (ge.history !== !1 && Z(), __f351CommitBass(ce, t, n, ge.history === !1));
    },
    X = () => {
      if (!J.past.length) return;
      const ce = J.past[J.past.length - 1];
      (_((ge) => {
        const Ce = ge[__f351BassScratchId] ?? { past: [], future: [] };
        return {
          ...ge,
          [__f351BassScratchId]: {
            past: Ce.past.slice(0, -1),
            future: [I, ...Ce.future].slice(0, 20)
          }
        };
      }),
        (G.current = null),
        __f351CommitBass(ce, t, n),
        L(ce.events[0]?.id ?? ""));
    },
    Q = () => {
      if (!J.future.length) return;
      const ce = J.future[0];
      (_((ge) => {
        const Ce = ge[__f351BassScratchId] ?? { past: [], future: [] };
        return {
          ...ge,
          [__f351BassScratchId]: { past: [...Ce.past.slice(-19), I], future: Ce.future.slice(1) }
        };
      }),
        (G.current = null),
        __f351CommitBass(ce, t, n),
        L(ce.events[0]?.id ?? ""));
    },
    ne = (ce, ge, Ce = {}) => {
      te(ice(I, ce, ge), Ce);
    },
    ee = (ce) => {
      j && ne(j.id, ce);
    },
    ie = (ce) => {
      const ge = ce ?? j ?? I.events[I.events.length - 1],
        Ce = ce?.startStep ?? (ge ? Math.min(I.stepCount - 1, (ge.startStep ?? 0) + 1) : 0),
        Re = ge
          ? {
              startStep: Ce,
              durationSteps: ge.durationSteps,
              ratioFromRoot: ge.ratioFromRoot,
              octave: ge.octave,
              velocity: ge.velocity,
              accent: ge.accent,
              ghost: ge.ghost,
              tie: ge.tie,
              glide: ge.glide
            }
          : { startStep: Ce },
        se = ace(I, Re),
        xe = se.events.find((Be) => !I.events.some((Ie) => Ie.id === Be.id));
      (te(se), xe && L(xe.id));
    },
    de = () => {
      if (!j) return;
      const ce = oce(I, j.id);
      (te(ce), L(ce.events[0]?.id ?? ""));
    },
    oe = () => {
      const name = B.trim() || (!R ? I.name?.trim() : "");
      if (!name) return;
      const ce = g(I, name);
      if (ce) {
        __f351ClearBassDraft();
        v(ce);
        O(ce.name);
      }
    },
    ue = () => {
      const ge = nce(I, { character: N });
      (te(ge), L(ge.events[0]?.id ?? ""));
    },
    fe = (/** @type {number} */ ce, /** @type {number} */ ge, Ce = I.segmentCount) => {
      te($le(I, ce, ge, Ce));
    },
    he = (/** @type {string} */ ce, /** @type {string=} */ ge) => {
      te(Zle(I, ce, ge));
    },
    re = (ce, ge, Ce = {}) => {
      te(Xle(I, ce, ge), Ce);
    },
    le = () => {
      const ce = j?.startStep ?? I.stepCount / 2;
      te(Yle(I, ce));
    },
    Ae = () => {
      const ce = j?.startStep ?? I.stepCount / 2,
        ge = I.segmentMarkers
          .filter((Ce) => !Ce.locked)
          .sort((Ce, Re) => Math.abs(Ce.step - ce) - Math.abs(Re.step - ce))[0];
      ge && te(Jle(I, ge.id));
    };
  const __batchPatch = (patches, opts = {}) => {
    const nextEvents = I.events.map((ev) => (patches[ev.id] ? { ...ev, ...patches[ev.id] } : ev));
    te(
      Pr({ ...I, events: nextEvents, generatorMeta: { ...I.generatorMeta, kind: "manual" } }),
      opts
    );
  };
  const __dawTransform = (/** @type {string} */ kind, opts = {}) => {
    const bd = typeof __XenTs_bassDawTools !== "undefined" ? __XenTs_bassDawTools : null;
    if (!bd) return;
    const multi = __selIds.size > 1 ? __selIds : null;
    if (kind === "double-bars") {
      te(Pr(bd.doubleBassClip(I)));
      return;
    }
    if (kind === "duplicate") {
      const ids = __selIds.size ? __selIds : j ? new Set([j.id]) : new Set();
      const res = bd.duplicateBassEvents(I.events, I.stepCount, ids);
      if (!res.createdIds.length) return;
      te(Pr({ ...I, events: res.events, generatorMeta: { ...I.generatorMeta, kind: "manual" } }));
      __setSelIds(new Set(res.createdIds));
      L(res.createdIds[0]);
      return;
    }
    let nextEvents = I.events;
    if (kind === "quantize")
      nextEvents = bd.quantizeBassEvents(
        I.events,
        I.stepCount,
        I.stepsPerBar,
        opts.grid || "1/16",
        opts.strength ?? 1,
        multi
      );
    else if (kind === "humanize")
      nextEvents = bd.humanizeBassEvents(
        I.events,
        I.stepCount,
        0.08,
        0.12,
        Date.now() & 0xffff,
        multi
      );
    else if (kind === "legato")
      nextEvents = bd.legatoBassEvents(I.events, I.stepCount, 0.02, multi);
    else if (kind === "rotate")
      nextEvents = bd.rotateBassEvents(I.events, I.stepCount, opts.delta || 1, multi);
    else if (kind === "transpose")
      nextEvents = bd.transposeBassEvents(I.events, opts.ratio || 1, multi);
    else if (kind === "scale-time")
      nextEvents = bd.scaleBassTime(I.events, I.stepCount, opts.factor || 1, multi);
    else if (kind === "reverse") nextEvents = bd.reverseBassEvents(I.events, I.stepCount, multi);
    te(Pr({ ...I, events: nextEvents, generatorMeta: { ...I.generatorMeta, kind: "manual" } }));
  };
  const __deleteSelection = () => {
    const ids = __selIds.size ? __selIds : j ? new Set([j.id]) : new Set();
    if (!ids.size) return;
    const next = Pr({
      ...I,
      events: I.events.filter((ev) => !ids.has(ev.id)),
      generatorMeta: { ...I.generatorMeta, kind: "manual" }
    });
    te(next);
    const first = next.events[0]?.id ?? "";
    L(first);
    __setSelIds(new Set(first ? [first] : []));
  };
  const __bounceBass = async (/** @type {string} */ target) => {
    if (__bounceBusy) return;
    __setBounceBusy(target);
    __setBounceMsg("");
    try {
      const api = __XenRhythmSources.current;
      if (!api?.renderBass) throw Error("Bass renderer unavailable.");
      const liveClip = __bassLiveClip();
      const rendered = await api.renderBass(__bassPreviewItem.id, {
        previewClip: liveClip,
        name: liveClip.name || e
      });
      const /** @type {AudioBuffer} */ buf = rendered.buffer,
        ch = [];
      for (let c = 0; c < buf.numberOfChannels; c++)
        ch.push(new Float32Array(buf.getChannelData(c)));
      const safeName = (rendered.name || "Bass").replace(/[\\/<>:"|?*]/g, " ").trim() || "Bass";
      if (target === "multitrack") {
        if (!globalThis.__XenMultitrackInbox?.send) throw Error("Multitrack inbox unavailable.");
        await globalThis.__XenMultitrackInbox.send({
          channels: ch,
          sampleRate: buf.sampleRate,
          name: safeName,
          origin: "bass-workshop",
          bpm: rendered.bpm,
          bars: rendered.bars
        });
        __setBounceMsg(
          `Sent "${safeName}" (${rendered.bars} bars @ ${Math.round(rendered.bpm)} BPM) to Multitrack.`
        );
      } else if (target === "wave") {
        if (!globalThis.__XenWaveCoreW01?.encodeWav || !globalThis.__XenSendToWaveEditor?.send)
          throw Error("Wave Editor handoff unavailable.");
        const wavBytes = globalThis.__XenWaveCoreW01.encodeWav(
          { channels: ch, sampleRate: buf.sampleRate, frames: buf.length },
          { format: "float32" }
        );
        const file = new File([wavBytes], safeName + ".wav", {
          type: "audio/wav",
          lastModified: Date.now()
        });
        w();
        await globalThis.__XenSendToWaveEditor.send(file);
      } else {
        if (!globalThis.__XenWaveCoreW01?.encodeWav) throw Error("WAV encoder unavailable.");
        const wavBytes = globalThis.__XenWaveCoreW01.encodeWav(
          { channels: ch, sampleRate: buf.sampleRate, frames: buf.length },
          { format: "float32" }
        );
        const url = URL.createObjectURL(new Blob([wavBytes], { type: "audio/wav" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = safeName + ".wav";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        __setBounceMsg(`Exported ${safeName}.wav.`);
      }
    } catch (err) {
      __setBounceMsg("Bounce failed: " + (err?.message || err));
    } finally {
      __setBounceBusy("");
    }
  };
  return u.jsxs("div", {
    "data-xen-header-menu": "bass",
    tabIndex: -1,
    "data-hotkey-scope": "bass-pattern-manager",
    className: "fixed inset-0 z-[145] flex items-center justify-center bg-black/65 p-4",
    onKeyDownCapture: (ce) => {
      ce.stopPropagation();
      if (ce.key === "Escape") {
        ce.preventDefault();
        w();
        return;
      }
      const tag = ce.target?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      const mod = ce.ctrlKey || ce.metaKey;
      if (mod && ce.key.toLowerCase() === "a") {
        ce.preventDefault();
        const all = new Set(I.events.map((ev) => ev.id));
        __setSelIds(all);
        if (I.events[0]) L(I.events[0].id);
        return;
      }
      if (mod && ce.key.toLowerCase() === "d") {
        ce.preventDefault();
        __dawTransform("duplicate");
        return;
      }
      if (mod && ce.key.toLowerCase() === "z") {
        ce.preventDefault();
        ce.shiftKey ? Q() : X();
        return;
      }
      if (mod && ce.key.toLowerCase() === "y") {
        ce.preventDefault();
        Q();
        return;
      }
      if (ce.key === "Delete" || ce.key === "Backspace") {
        ce.preventDefault();
        __deleteSelection();
        return;
      }
      if (ce.key === "ArrowLeft" || ce.key === "ArrowRight") {
        ce.preventDefault();
        __dawTransform("rotate", {
          delta: (ce.key === "ArrowRight" ? 1 : -1) * (ce.shiftKey ? 1 : 0.25)
        });
        return;
      }
      if (ce.key === "ArrowUp" || ce.key === "ArrowDown") {
        ce.preventDefault();
        const dir = ce.key === "ArrowUp" ? 1 : -1;
        __dawTransform("transpose", {
          ratio: ce.shiftKey ? (dir > 0 ? 2 : 0.5) : Math.pow(2, dir / 24)
        });
        return;
      }
    },
    children: [
      u.jsx(Rw, {
        state: l,
        label: V?.label ?? "",
        title: V?.targetLine ?? "",
        sourceTitle: U?.name,
        sourceSubtitle: U ? "Working Copy" : "",
        tone: "cyan"
      }),
      u.jsxs("div", {
        className:
          "xen-bass-manager-modal flex h-[min(94dvh,1080px)] max-h-[94dvh] w-full max-w-[1560px] flex-col rounded-2xl border border-fuchsia-800/70 bg-neutral-950 p-4 text-[11px] shadow-2xl shadow-black/60",
        onClick: (ce) => ce.stopPropagation(),
        children: [
          u.jsxs("div", {
            className: "flex items-start justify-between gap-3",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsx("div", {
                    className: "text-[10px] uppercase tracking-[0.3em] text-fuchsia-300/80",
                    children: "🎸 Bass Workshop"
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-base font-semibold text-fuchsia-50",
                    children: R ? R.name : e
                  }),
                  u.jsx("div", {
                    className: "text-fuchsia-100/65",
                    children:
                      "Shape patterns, sound synthesis, and live groove directly in the main-room bass."
                  })
                ]
              }),
              u.jsx("button", {
                type: "button",
                className: `rounded border px-3 py-2 text-xs transition disabled:opacity-40 ${__bassPreviewActive ? "border-amber-400/85 bg-amber-950/40 text-amber-100 hover:bg-amber-900/45" : "border-cyan-500/65 bg-cyan-950/25 text-cyan-100 hover:bg-cyan-900/35"}`,
                title: __bassPreviewActive
                  ? "Stop bass preview"
                  : "Preview the selected bass using the Meta Menu audio renderer",
                "aria-label": __bassPreviewActive ? "Stop bass preview" : "Preview bass pattern",
                disabled: !__XenMetaAudition.available(__bassPreviewItem),
                onClick: __bassPreview,
                children: __bassPreviewActive ? "■ Stop" : "▶ Preview"
              }),
              u.jsxs("div", {
                className: "xen-bass-bounce-group",
                "data-bass-bounce-bar": "true",
                children: [
                  u.jsx("button", {
                    type: "button",
                    "data-bass-bounce": "wave",
                    disabled: !!__bounceBusy,
                    title: "Bounce current bass loop and open in Stereo Wave Editor",
                    onClick: () => void __bounceBass("wave"),
                    children: __bounceBusy === "wave" ? "…" : "✂ Wave"
                  }),
                  u.jsx("button", {
                    type: "button",
                    "data-bass-bounce": "multitrack",
                    disabled: !!__bounceBusy,
                    title: "Bounce current bass loop directly to a new Multitrack track",
                    onClick: () => void __bounceBass("multitrack"),
                    children: __bounceBusy === "multitrack" ? "…" : "🎚 Multitrack"
                  }),
                  u.jsx("button", {
                    type: "button",
                    "data-bass-bounce": "wav",
                    disabled: !!__bounceBusy,
                    title: "Export current bass loop as Float32 WAV",
                    onClick: () => void __bounceBass("wav"),
                    children: __bounceBusy === "wav" ? "…" : "⬇ WAV"
                  }),
                  __bounceMsg
                    ? u.jsx("span", {
                        role: "status",
                        className: "text-[10px] text-cyan-200/85",
                        children: __bounceMsg
                      })
                    : null
                ]
              }),
              u.jsx("div", {
                className: "ml-auto min-w-[12rem] max-w-xs flex-1",
                children: u.jsx(__PanVolume, {
                  kind: "bass",
                  label: "Bass",
                  volume: u.jsx(WG, {
                    label: "Bass Volume",
                    value: t.bassVolume,
                    onChange: (ce) => n({ bassVolume: ce })
                  })
                })
              }),
              u.jsxs("div", {
                className: "flex shrink-0 gap-1",
                role: "group",
                "aria-label": "Bass Workshop side panels",
                children: [
                  u.jsx("button", {
                    type: "button",
                    "aria-label": __leftCollapsed ? "Show sources" : "Hide sources",
                    "aria-pressed": !__leftCollapsed,
                    onClick: () => __setLeftCollapsed((v) => !v),
                    className:
                      "rounded border border-fuchsia-700/60 bg-fuchsia-950/20 px-2 py-1.5 text-[10px] text-fuchsia-100 hover:bg-fuchsia-900/45",
                    children: __leftCollapsed ? "Sources ▸" : "◂ Sources"
                  }),
                  u.jsx("button", {
                    type: "button",
                    "aria-label": __rightCollapsed ? "Show controls" : "Hide controls",
                    "aria-pressed": !__rightCollapsed,
                    onClick: () => __setRightCollapsed((v) => !v),
                    className:
                      "rounded border border-cyan-700/60 bg-cyan-950/20 px-2 py-1.5 text-[10px] text-cyan-100 hover:bg-cyan-900/45",
                    children: __rightCollapsed ? "◂ Controls" : "Controls ▸"
                  })
                ]
              }),
              u.jsx("button", {
                type: "button",
                onClick: w,
                "aria-label": "Close Window",
                className:
                  "rounded-full border border-fuchsia-800/70 px-3 py-1 text-base font-bold leading-none text-fuchsia-100 hover:bg-fuchsia-950/40",
                children: "×"
              })
            ]
          }),
          u.jsxs("div", {
            "data-left-collapsed": String(__leftCollapsed),
            "data-right-collapsed": String(__rightCollapsed),
            className:
              "xen-bass-manager-columns mt-4 grid min-h-0 flex-1 gap-4 overflow-hidden lg:grid-cols-[minmax(13rem,0.68fr)_minmax(36rem,1.72fr)_minmax(15rem,0.8fr)]",
            children: [
              u.jsxs("div", {
                style: __leftCollapsed ? { display: "none" } : undefined,
                className:
                  "min-h-0 overflow-y-auto rounded border border-fuchsia-900/45 bg-fuchsia-950/10 p-3 pr-2",
                children: [
                  u.jsx("div", {
                    className: "mb-2 text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                    children: "Sources"
                  }),
                  !R && Dle(t.bassPattern)
                    ? u.jsxs("label", {
                        className:
                          "mb-3 block rounded border border-fuchsia-800/50 bg-black/20 p-2 text-[11px] text-fuchsia-100",
                        children: [
                          u.jsx("span", { className: "block mb-1", children: "PsyBass intervals" }),
                          u.jsxs("select", {
                            "aria-label": "PsyBass interval interpretation",
                            value:
                              t.psyBassPitchMode === "follow-grid"
                                ? "follow-grid"
                                : "classic-semitone",
                            onChange: (ce) => n({ psyBassPitchMode: ce.target.value }),
                            className:
                              "w-full rounded border border-fuchsia-800 bg-neutral-950 p-1 text-fuchsia-100",
                            children: [
                              u.jsx("option", {
                                value: "classic-semitone",
                                children: "Classic · 12-EDO semitones"
                              }),
                              u.jsx("option", {
                                value: "follow-grid",
                                children: "Follow tuning · nearest pitch"
                              })
                            ]
                          }),
                          u.jsx("small", {
                            className: "mt-1 block text-fuchsia-200/60",
                            children:
                              t.psyBassPitchMode === "follow-grid"
                                ? "Map each classic motif to " +
                                  (t.gridTuning || "12edo") +
                                  ". Saved clips preserve ratios."
                                : "Original PsyBass notes, unchanged in all tunings."
                          })
                        ]
                      })
                    : null,
                  u.jsx("div", {
                    className: "space-y-1",
                    children: r.map((ce) => {
                      const ge = !R && t.bassPattern === ce.value;
                      return u.jsxs(
                        "button",
                        {
                          type: "button",
                          ...__quickProps("bass", "preset:" + ce.value, ce.label),
                          onClick: () => {
                            _({});
                            G.current = null;
                            M(ce.value);
                          },
                          className: `flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left ${ge ? "border-fuchsia-400 bg-fuchsia-950/40 text-fuchsia-50" : "border-fuchsia-900/30 bg-black/25 text-fuchsia-100/75 hover:bg-fuchsia-950/20"}`,
                          children: [
                            u.jsx("span", {
                              className: "truncate",
                              children: [
                                ce.label,
                                u.jsx(__QuickBadge, { kind: "bass", id: "preset:" + ce.value })
                              ]
                            }),
                            u.jsx("span", {
                              className:
                                "rounded border border-fuchsia-900/40 px-1.5 py-0.5 text-[9px] uppercase tracking-widest text-fuchsia-100/55",
                              children: "Preset"
                            })
                          ]
                        },
                        ce.value
                      );
                    })
                  }),
                  u.jsxs("div", {
                    className: "mt-4 flex items-center justify-between gap-2",
                    children: [
                      u.jsx("div", {
                        className: "text-[10px] uppercase tracking-[0.25em] text-cyan-200/70",
                        children: "Working Copies"
                      }),
                      u.jsx("button", {
                        type: "button",
                        onClick: oe,
                        className:
                          "rounded border border-cyan-800/70 px-2 py-1 text-[10px] text-cyan-100 hover:bg-cyan-950/35",
                        children: "Save As…"
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "mt-2 space-y-1",
                    "data-xen-sort-zone": "bass",
                    onDragOver: K,
                    onDrop: Y,
                    children: o.length
                      ? o.map((ce, ge) => {
                          const Ce = R?.id === ce.id,
                            Re = PS(s),
                            se =
                              Re?.entryId === ce.id && Re?.operation === "swap" && i && i !== ce.id,
                            xe = H.has(ce.id) && i && i !== ce.id;
                          return u.jsx(
                            "div",
                            {
                              ref: (Be) => {
                                q.registerRow(ce.id, Be);
                              },
                              className: "relative",
                              children: u.jsxs("button", {
                                type: "button",
                                onDragStart: (Be) => {
                                  (q.beginDrag({
                                    draggedId: ce.id,
                                    originVisibleIds: o.map((Ie) => Ie.id),
                                    payload: void 0
                                  }),
                                    d(Be, ce.id));
                                },
                                onDragEnd: () => {
                                  (q.clearDrag(), c(null), b());
                                },
                                ...__quickProps("bass", "clip:" + ce.id, ce.name, {
                                  zone: "bass",
                                  start: (Be) => {
                                    q.beginDrag({
                                      draggedId: ce.id,
                                      originVisibleIds: o.map((Ie) => Ie.id),
                                      payload: void 0
                                    });
                                    d(Be, ce.id);
                                  },
                                  over: (Be) => K(Be, false),
                                  drop: Y,
                                  end: () => {
                                    q.clearDrag();
                                    c(null);
                                    b();
                                  },
                                  preview: () => (V ? V.label + " · " + V.targetLine : "")
                                }),
                                onClick: () => {
                                  _({});
                                  G.current = null;
                                  v(ce);
                                },
                                className: `flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left ${Ce ? "border-cyan-300 bg-cyan-950/35 text-cyan-50" : "border-cyan-900/35 bg-black/25 text-cyan-100/75 hover:bg-cyan-950/20"} ${se ? "ring-1 ring-amber-300" : xe ? "ring-1 ring-cyan-300" : ""}`,
                                children: [
                                  u.jsx("span", {
                                    className: "min-w-0 truncate",
                                    children: [
                                      ce.name,
                                      u.jsx(__QuickBadge, { kind: "bass", id: "clip:" + ce.id })
                                    ]
                                  }),
                                  u.jsx("span", {
                                    className:
                                      "rounded border border-cyan-900/45 px-1.5 py-0.5 text-[9px] uppercase tracking-widest text-cyan-100/55",
                                    children: ge + 1
                                  })
                                ]
                              })
                            },
                            ce.id
                          );
                        })
                      : u.jsx("div", {
                          className:
                            "rounded border border-cyan-900/30 bg-black/20 px-2 py-2 text-cyan-100/55",
                          children: "No working copy yet."
                        })
                  })
                ]
              }),
              u.jsxs("div", {
                className: "min-h-0 overflow-y-auto pr-1",
                children: [
                  u.jsx(cce, {
                    clip: I,
                    editable: !0,
                    selectedEventId: F,
                    selectedEventIds: __selIds,
                    onSelectEvent: L,
                    onSelectEvents: __setSelIds,
                    onPatchEvent: ne,
                    onBatchPatchEvents: __batchPatch,
                    onBeginEventEdit: Z,
                    onCreateEvent: (ce) => ie(ce),
                    onPatchSegment: re,
                    onBeginSegmentEdit: Z,
                    onDawTransform: __dawTransform,
                    bassActive: !!t.bassActive,
                    previewActive: __bassPreviewActive,
                    canUndo: !!J.past.length,
                    canRedo: !!J.future.length,
                    onUndo: X,
                    onRedo: Q
                  }),
                  null,
                  u.jsxs("div", {
                    className: "mt-3 rounded border border-cyan-900/45 bg-cyan-950/10 p-3",
                    children: [
                      u.jsx("div", {
                        className: "mb-2 text-[10px] uppercase tracking-[0.25em] text-cyan-200/70",
                        children: "Time Body"
                      }),
                      u.jsxs("div", {
                        className: "grid gap-2 md:grid-cols-5",
                        children: [
                          u.jsxs("label", {
                            className: "block text-[10px] text-cyan-100/70",
                            children: [
                              "Bars",
                              u.jsx("input", {
                                type: "number",
                                min: "1",
                                max: "16",
                                step: "1",
                                disabled: !E,
                                value: I.bars,
                                onChange: (ce) =>
                                  fe(
                                    parseInt(ce.target.value || "1", 10),
                                    I.stepsPerBar,
                                    I.segmentCount
                                  ),
                                className:
                                  "mt-1 w-full rounded border border-cyan-900/50 bg-neutral-950 px-2 py-1 text-cyan-50 disabled:opacity-40"
                              })
                            ]
                          }),
                          u.jsxs("label", {
                            className: "block text-[10px] text-cyan-100/70",
                            children: [
                              "Time Units/Bar",
                              u.jsx("input", {
                                type: "number",
                                min: "1",
                                max: "96",
                                step: "1",
                                disabled: !E,
                                value: I.stepsPerBar,
                                onChange: (ce) =>
                                  fe(I.bars, parseInt(ce.target.value || "16", 10), I.segmentCount),
                                className:
                                  "mt-1 w-full rounded border border-cyan-900/50 bg-neutral-950 px-2 py-1 text-cyan-50 disabled:opacity-40"
                              })
                            ]
                          }),
                          u.jsxs("label", {
                            className: "block text-[10px] text-cyan-100/70",
                            children: [
                              "Bar Segments",
                              u.jsx("input", {
                                type: "number",
                                min: "1",
                                max: "32",
                                step: "1",
                                disabled: !E,
                                value: I.segmentCount,
                                onChange: (ce) =>
                                  fe(I.bars, I.stepsPerBar, parseInt(ce.target.value || "4", 10)),
                                className:
                                  "mt-1 w-full rounded border border-cyan-900/50 bg-neutral-950 px-2 py-1 text-cyan-50 disabled:opacity-40"
                              })
                            ]
                          }),
                          u.jsx("button", {
                            type: "button",
                            disabled: !E,
                            onClick: le,
                            className:
                              "self-end rounded border border-amber-700/70 px-2 py-1.5 text-amber-100 disabled:opacity-35 hover:bg-amber-950/30",
                            children: "Segment +"
                          }),
                          u.jsx("button", {
                            type: "button",
                            disabled:
                              !E ||
                              I.segmentMarkers.filter((ce) => ce.kind === "segment").length < 1,
                            onClick: Ae,
                            className:
                              "self-end rounded border border-amber-900/70 px-2 py-1.5 text-amber-200 disabled:opacity-35 hover:bg-amber-950/25",
                            children: "Segment −"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "mt-3 rounded border border-neutral-800 bg-neutral-950/60 p-3",
                    children: [
                      u.jsxs("div", {
                        className: "mb-2 flex flex-wrap items-center justify-between gap-2",
                        children: [
                          u.jsx("div", {
                            className: "text-[10px] uppercase tracking-[0.25em] text-neutral-400",
                            children: "Event"
                          }),
                          u.jsx("span", {
                            className: "text-[10px] text-cyan-100/60",
                            children:
                              "Double-click: add · drag: move · right edge: length · Shift/lasso: multi-select · lane: Vel/Acc/Cut/Prob/Ratch"
                          })
                        ]
                      }),
                      j
                        ? u.jsxs("div", {
                            className: "space-y-3",
                            children: [
                              u.jsxs("div", {
                                className: "grid gap-2 md:grid-cols-6",
                                children: [
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Step",
                                      u.jsx("input", {
                                        type: "number",
                                        min: "0",
                                        max: Math.max(0, I.stepCount - 0.1),
                                        step: "0.25",
                                        disabled: !E,
                                        value: Number(j.startStep.toFixed(2)),
                                        onChange: (ce) =>
                                          ee({
                                            startStep: Math.max(
                                              0,
                                              Math.min(
                                                I.stepCount - 0.1,
                                                parseFloat(ce.target.value || "0")
                                              )
                                            )
                                          }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35"
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Length",
                                      u.jsx("input", {
                                        type: "number",
                                        min: "0.1",
                                        max: I.stepCount,
                                        step: "0.05",
                                        disabled: !E,
                                        value: Number(j.durationSteps.toFixed(2)),
                                        onChange: (ce) =>
                                          ee({
                                            durationSteps: Math.max(
                                              0.1,
                                              Math.min(
                                                I.stepCount,
                                                parseFloat(ce.target.value || "0.1")
                                              )
                                            )
                                          }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35"
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Ratio",
                                      u.jsx("input", {
                                        type: "number",
                                        min: "0.03125",
                                        max: "32",
                                        step: "0.001",
                                        disabled: !E,
                                        value: Number(j.ratioFromRoot.toFixed(4)),
                                        onChange: (ce) =>
                                          ee({
                                            ratioFromRoot: Math.max(
                                              0.03125,
                                              Math.min(32, parseFloat(ce.target.value || "1"))
                                            ),
                                            octave: j.octave
                                          }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35"
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Accent",
                                      u.jsx("input", {
                                        type: "number",
                                        min: "0",
                                        max: "1.5",
                                        step: "0.01",
                                        disabled: !E,
                                        value: Number(j.accent.toFixed(2)),
                                        onChange: (ce) =>
                                          ee({
                                            accent: Math.max(
                                              0,
                                              Math.min(1.5, parseFloat(ce.target.value || "0"))
                                            )
                                          }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35"
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Velocity",
                                      u.jsx("input", {
                                        type: "number",
                                        min: "0",
                                        max: "1.5",
                                        step: "0.01",
                                        disabled: !E,
                                        value: Number(j.velocity.toFixed(2)),
                                        onChange: (ce) =>
                                          ee({
                                            velocity: Math.max(
                                              0,
                                              Math.min(1.5, parseFloat(ce.target.value || "0"))
                                            )
                                          }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35"
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Octave",
                                      u.jsx("input", {
                                        type: "number",
                                        min: "-4",
                                        max: "4",
                                        step: "1",
                                        disabled: !E,
                                        value: j.octave,
                                        onChange: (ce) =>
                                          ee({
                                            octave: Math.max(
                                              -4,
                                              Math.min(4, parseInt(ce.target.value || "0", 10))
                                            )
                                          }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35"
                                      })
                                    ]
                                  })
                                ]
                              }),
                              u.jsxs("div", {
                                className: "grid gap-2 md:grid-cols-4",
                                children: [
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    onClick: () => ee({ startStep: Math.max(0, j.startStep - 1) }),
                                    className:
                                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-35",
                                    children: "Step −"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    onClick: () =>
                                      ee({ startStep: Math.min(I.stepCount - 1, j.startStep + 1) }),
                                    className:
                                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-35",
                                    children: "Step +"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    onClick: () =>
                                      ee({
                                        ratioFromRoot: j.ratioFromRoot / Math.pow(2, 1 / 24),
                                        octave: j.octave
                                      }),
                                    className:
                                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-35",
                                    children: "Depth −"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    onClick: () =>
                                      ee({
                                        ratioFromRoot: j.ratioFromRoot * Math.pow(2, 1 / 24),
                                        octave: j.octave
                                      }),
                                    className:
                                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-35",
                                    children: "Pitch +"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    onClick: () =>
                                      ee({ durationSteps: Math.max(0.1, j.durationSteps - 0.25) }),
                                    className:
                                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-35",
                                    children: "Shorter"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    onClick: () =>
                                      ee({
                                        durationSteps: Math.min(I.stepCount, j.durationSteps + 0.25)
                                      }),
                                    className:
                                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-35",
                                    children: "Longer"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    "aria-pressed": !!j.ghost,
                                    onClick: () => ee({ ghost: !j.ghost }),
                                    className: `rounded border px-2 py-1 disabled:opacity-35 ${j.ghost ? "border-cyan-400/80 bg-cyan-950/45 text-cyan-100" : "border-neutral-700 text-neutral-200 hover:bg-neutral-900"}`,
                                    children: "Ghost"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    "aria-pressed": !!j.glide,
                                    onClick: () =>
                                      ee({ glide: j.glide ? void 0 : { mode: "to-next" } }),
                                    className: `rounded border px-2 py-1 disabled:opacity-35 ${j.glide ? "border-cyan-400/80 bg-cyan-950/45 text-cyan-100" : "border-neutral-700 text-neutral-200 hover:bg-neutral-900"}`,
                                    children: "Glide"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    onClick: () => ie(),
                                    className:
                                      "rounded border border-cyan-800/70 px-2 py-1 text-cyan-100 hover:bg-cyan-950/35",
                                    children: "Note +"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E,
                                    onClick: de,
                                    className:
                                      "rounded border border-red-900/70 px-2 py-1 text-red-200 disabled:opacity-35 hover:bg-red-950/35",
                                    children: "Delete"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E || !J.past.length,
                                    onClick: X,
                                    className:
                                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-35",
                                    children: "Undo"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !E || !J.future.length,
                                    onClick: Q,
                                    className:
                                      "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-35",
                                    children: "Redo"
                                  })
                                ]
                              }),
                              u.jsxs("div", {
                                className:
                                  "grid gap-2 md:grid-cols-4 border-t border-neutral-800/80 pt-2",
                                "data-bass-event-daw-locks": "true",
                                children: [
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Glide Mode",
                                      u.jsxs("select", {
                                        "aria-label": "Event Glide Mode",
                                        disabled: !E,
                                        value: j.glide?.mode || "none",
                                        onChange: (ce) =>
                                          ee({
                                            glide:
                                              ce.target.value === "none"
                                                ? void 0
                                                : { mode: ce.target.value }
                                          }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35",
                                        children: [
                                          u.jsx("option", { value: "none", children: "Off" }),
                                          u.jsx("option", {
                                            value: "to-next",
                                            children: "To Next (True Glide)"
                                          }),
                                          u.jsx("option", {
                                            value: "bend-up",
                                            children: "Bend Up (+200¢)"
                                          })
                                        ]
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Cutoff ×",
                                      u.jsx("input", {
                                        type: "number",
                                        "aria-label": "Event Cutoff Scale",
                                        min: "0.35",
                                        max: "2.4",
                                        step: "0.05",
                                        disabled: !E,
                                        value: Number((j.cutoffScale ?? 1).toFixed(2)),
                                        onChange: (ce) =>
                                          ee({ cutoffScale: parseFloat(ce.target.value || "1") }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35"
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Prob %",
                                      u.jsx("input", {
                                        type: "number",
                                        "aria-label": "Event Probability Percent",
                                        min: "5",
                                        max: "100",
                                        step: "5",
                                        disabled: !E,
                                        value: Math.round((j.probability ?? 1) * 100),
                                        onChange: (ce) =>
                                          ee({
                                            probability: Math.max(
                                              0.05,
                                              Math.min(
                                                1,
                                                parseFloat(ce.target.value || "100") / 100
                                              )
                                            )
                                          }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35"
                                      })
                                    ]
                                  }),
                                  u.jsxs("label", {
                                    className: "block text-[10px] text-neutral-400",
                                    children: [
                                      "Ratchet",
                                      u.jsxs("select", {
                                        "aria-label": "Event Ratchet",
                                        disabled: !E,
                                        value: String(j.ratchet ?? 1),
                                        onChange: (ce) =>
                                          ee({ ratchet: parseInt(ce.target.value || "1", 10) }),
                                        className:
                                          "mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 disabled:opacity-35",
                                        children: [
                                          u.jsx("option", { value: "1", children: "1× (Normal)" }),
                                          u.jsx("option", { value: "2", children: "2× Roll" }),
                                          u.jsx("option", {
                                            value: "3",
                                            children: "3× Triplet Roll"
                                          }),
                                          u.jsx("option", { value: "4", children: "4× Fast Roll" })
                                        ]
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
                ]
              }),
              u.jsx("div", {
                style: __rightCollapsed ? { display: "none" } : undefined,
                className:
                  "min-h-0 overflow-y-auto rounded border border-neutral-800 bg-neutral-950/60 p-3",
                children: u.jsxs("div", {
                  className: "space-y-3 text-neutral-300",
                  children: [
                    u.jsxs("label", {
                      className: "flex cursor-pointer items-center gap-2 text-sm font-semibold",
                      children: [
                        u.jsx("input", {
                          type: "checkbox",
                          checked: t.bassActive,
                          onChange: (ce) => n({ bassActive: ce.target.checked })
                        }),
                        "Bass Active"
                      ]
                    }),
                    u.jsxs("div", {
                      className: "rounded border border-emerald-900/45 bg-emerald-950/10 p-2",
                      children: [
                        u.jsx("div", {
                          className:
                            "mb-2 text-[10px] uppercase tracking-[0.22em] text-emerald-200/70",
                          children: "Reroll"
                        }),
                        u.jsxs("div", {
                          className: "grid grid-cols-[1fr_auto] gap-2",
                          children: [
                            u.jsxs("select", {
                              value: N,
                              onChange: (ce) => W(ce.target.value),
                              className:
                                "rounded border border-emerald-900/60 bg-neutral-950 px-2 py-1 text-xs text-emerald-50",
                              children: [
                                u.jsx("option", { value: "frei", children: "Free" }),
                                u.jsx("option", { value: "sparsam", children: "Sparse" }),
                                u.jsx("option", { value: "dicht", children: "Dense" }),
                                u.jsx("option", { value: "psy", children: "Psy" }),
                                u.jsx("option", { value: "forge", children: "Forge" }),
                                u.jsx("option", { value: "kick-nah", children: "Kick-tight" })
                              ]
                            }),
                            u.jsx("button", {
                              type: "button",
                              onClick: ue,
                              className:
                                "rounded border border-emerald-700/80 px-2 py-1 text-emerald-100 hover:bg-emerald-950/35",
                              children: "Reroll"
                            })
                          ]
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className: "rounded border border-cyan-900/45 bg-cyan-950/10 p-2",
                      children: [
                        u.jsx("div", {
                          className:
                            "mb-2 text-[10px] uppercase tracking-[0.22em] text-cyan-200/70",
                          children: "Pitch Snap"
                        }),
                        u.jsxs("div", {
                          className: "grid grid-cols-2 gap-2",
                          children: [
                            u.jsxs("select", {
                              value: I.pitchSnapMode ?? "magnet",
                              onChange: (ce) => he(ce.target.value),
                              className:
                                "rounded border border-cyan-900/60 bg-neutral-950 px-2 py-1 text-xs text-cyan-50",
                              children: [
                                u.jsx("option", { value: "free", children: "Free" }),
                                u.jsx("option", { value: "magnet", children: "Magnet" }),
                                u.jsx("option", { value: "locked", children: "Locked" })
                              ]
                            }),
                            u.jsxs("select", {
                              value: I.pitchGuideKind ?? "ji",
                              onChange: (ce) => he(I.pitchSnapMode ?? "magnet", ce.target.value),
                              className:
                                "rounded border border-cyan-900/60 bg-neutral-950 px-2 py-1 text-xs text-cyan-50",
                              children: [
                                u.jsx("option", { value: "ji", children: "JI" }),
                                u.jsx("option", { value: "grid", children: "Grid" }),
                                u.jsx("option", { value: "both", children: "Both" })
                              ]
                            })
                          ]
                        })
                      ]
                    }),
                    u.jsxs("label", {
                      className: "block",
                      children: [
                        u.jsx("span", {
                          className: "mb-1 block text-xs text-neutral-400",
                          children: "Bass Root Mode"
                        }),
                        u.jsxs("select", {
                          value: t.bassRootMode,
                          onChange: (ce) => n({ bassRootMode: ce.target.value }),
                          className:
                            "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                          children: [
                            u.jsx("option", { value: "auto", children: "Auto" }),
                            u.jsx("option", { value: "fixed", children: "Fixed" })
                          ]
                        })
                      ]
                    }),
                    t.bassRootMode === "fixed"
                      ? u.jsxs("label", {
                          className: "block",
                          children: [
                            u.jsxs("span", {
                              className: "mb-1 block text-xs text-neutral-400",
                              children: ["Root Hz: ", t.bassRootHz, "Hz"]
                            }),
                            u.jsx(__XenRange, {
                              type: "range",
                              min: "30",
                              max: "100",
                              step: "1",
                              value: t.bassRootHz,
                              onChange: (ce) => n({ bassRootHz: parseInt(ce.target.value) }),
                              className: "w-full cursor-pointer accent-fuchsia-500"
                            })
                          ]
                        })
                      : null,
                    u.jsxs("label", {
                      className: "block",
                      children: [
                        u.jsx("span", {
                          className: "mb-1 block text-xs text-neutral-400",
                          children: "Root Coupling"
                        }),
                        u.jsxs("select", {
                          value: I.generatorMeta.rootBinding ?? "live-step-root",
                          onChange: (ce) =>
                            te(
                              rce(
                                I,
                                ce.target.value,
                                Number(t.bassRootHz ?? I.generatorMeta.rootHz ?? 49)
                              )
                            ),
                          className:
                            "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                          children: [
                            u.jsx("option", { value: "live-step-root", children: "Follows Live" }),
                            u.jsx("option", { value: "bar-frozen", children: "Hold Bar Root" }),
                            u.jsx("option", { value: "free", children: "Free Base" })
                          ]
                        })
                      ]
                    }),
                    u.jsx(__XenBassGridSource, {
                      params: t,
                      update: n,
                      clip: I,
                      onTuningChange: te
                    }),
                    u.jsx(__f48BassSound, { params: t, update: n }),
                    u.jsx("small", {
                      "data-bass-sound-ownership": true,
                      className: "block text-[10px] text-neutral-400",
                      children: !R
                        ? "Pattern template · current workbench sound"
                        : !R.timbre
                          ? "Legacy clip · current workbench sound"
                          : JSON.stringify(__xenBassTimbreCapture(t)) ===
                              JSON.stringify(__xenBassTimbreCapture(R.timbre))
                            ? "Saved clip sound"
                            : "Sound edited · Save As / Update"
                    }),
                    u.jsxs("div", {
                      className: "rounded border border-neutral-800/90 bg-black/25 p-2 space-y-2",
                      children: [
                        u.jsx("div", {
                          className: "text-[10px] uppercase tracking-[0.2em] text-neutral-400",
                          children: "Macro Tone"
                        }),
                        u.jsxs("label", {
                          className: "block",
                          children: [
                            u.jsxs("span", {
                              className: "mb-1 block text-xs text-neutral-400",
                              children: ["Bass Tone: ", t.bassTone.toFixed(2)]
                            }),
                            u.jsx(__XenRange, {
                              type: "range",
                              min: "0",
                              max: "1",
                              step: "0.01",
                              value: t.bassTone,
                              onChange: (ce) => n({ bassTone: parseFloat(ce.target.value) }),
                              className: "w-full cursor-pointer accent-fuchsia-500"
                            })
                          ]
                        }),
                        u.jsxs("label", {
                          className: "block",
                          children: [
                            u.jsxs("span", {
                              className: "mb-1 block text-xs text-neutral-400",
                              children: ["Bass Grit: ", t.bassGrit.toFixed(2)]
                            }),
                            u.jsx(__XenRange, {
                              type: "range",
                              min: "0",
                              max: "1",
                              step: "0.01",
                              value: t.bassGrit,
                              onChange: (ce) => n({ bassGrit: parseFloat(ce.target.value) }),
                              className: "w-full cursor-pointer accent-fuchsia-500"
                            })
                          ]
                        })
                      ]
                    }),
                    R
                      ? u.jsxs("div", {
                          className: "rounded border border-cyan-900/45 bg-cyan-950/10 p-2",
                          children: [
                            u.jsx("div", {
                              className:
                                "mb-2 text-[10px] uppercase tracking-[0.2em] text-cyan-200/70",
                              children: "Working Copy"
                            }),
                            u.jsx("input", {
                              value: B,
                              onChange: (ce) => O(ce.target.value),
                              "aria-label": "New Bass Pattern Name",
                              placeholder: "New name for Save As",
                              className:
                                "w-full rounded border border-cyan-900/50 bg-neutral-950 px-2 py-1 text-cyan-50"
                            }),
                            u.jsxs("div", {
                              className: "mt-2 grid grid-cols-2 gap-2",
                              children: [
                                u.jsx("button", {
                                  type: "button",
                                  onClick: oe,
                                  className:
                                    "rounded border border-cyan-800/70 px-2 py-1 text-cyan-100 hover:bg-cyan-950/35",
                                  children: "Save As…"
                                }),
                                u.jsx("button", {
                                  type: "button",
                                  onClick: () => A(R.id),
                                  disabled: R.id === __f351BassScratchId,
                                  className:
                                    "rounded border border-red-900/70 px-2 py-1 text-red-200 disabled:opacity-35 hover:bg-red-950/35",
                                  children: "Remove"
                                })
                              ]
                            })
                          ]
                        })
                      : u.jsx("button", {
                          type: "button",
                          onClick: oe,
                          className:
                            "w-full rounded border border-cyan-800/70 px-3 py-2 text-cyan-100 hover:bg-cyan-950/35",
                          children: "Save As…"
                        }),
                    u.jsx("div", {
                      className:
                        "rounded border border-neutral-800 bg-black/25 p-2 text-[10px] leading-relaxed text-neutral-400",
                      children:
                        "Working copies play through the main-room bass synth and inherit RhythmForge/PsyBass timing from the source."
                    })
                  ]
                })
              })
            ]
          })
        ]
      })
    ]
  });
}
const vT = {
  kick: "Kick",
  snare: "Snare",
  hatClosed: "Closed hi-hat",
  hatOpen: "Open hi-hat",
  clap: "Clap",
  perc: "Perc"
};
function AT(/** @type {string} */ e) {
  return typeof e == "string" && Ny.some((t) => t.value === e);
}
const Ky = {
  kick: void 0,
  snare: void 0,
  hatClosed: void 0,
  hatOpen: void 0,
  clap: void 0,
  perc: void 0
};
function bc(e) {
  if (!e || typeof e != "object") return { ...Ky };
  const t = e,
    n = { ...Ky };
  return (
    Object.keys(vT).forEach((r) => {
      const a = t[r];
      AT(a) && (n[r] = a);
    }),
    n
  );
}
function fg(e, t = "dusty_tape") {
  return AT(e) ? e : t;
}
function xT(e) {
  return { drumKit: fg(e.drumKit, e.fallbackKit), drumLaneKits: bc(e.laneKitOverrides) };
}
function dce(e, t) {
  const n = {};
  return (
    Object.keys(vT).forEach((r) => {
      n[r] = e?.[r] ?? t?.[r] ?? void 0;
    }),
    n
  );
}
function qG(e, /** @type {string} */ t, /** @type {string} */ n) {
  const r = bc(e);
  return ((r[t] = AT(n) ? n : void 0), r);
}
function C0(e) {
  return e.overrides?.[e.laneId] ?? e.globalKit;
}
function mce(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ { nParamsUI: e, updateNParams: t, drumKits: n, drumLaneKitOverrides: r }) {
  return u.jsxs("div", {
    className: "rounded border border-neutral-800 bg-neutral-950/60 p-3 space-y-3 text-neutral-300",
    children: [
      u.jsxs("div", {
        children: [
          u.jsx("div", {
            className: "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
            children: "Drum Sound and Fine Tuning"
          }),
          u.jsx("div", {
            className: "mt-1 text-[10px] leading-relaxed text-neutral-500",
            children:
              "Live palette: applies to presets and exported Drum Machine patterns. Track sounds override the base kit."
          })
        ]
      }),
      u.jsxs("label", {
        className: "flex items-center gap-2 cursor-pointer text-sm font-semibold",
        children: [
          u.jsx("input", {
            type: "checkbox",
            checked: e.drumActive,
            onChange: (a) => t({ drumActive: a.target.checked })
          }),
          "Drums Active"
        ]
      }),
      u.jsxs("label", {
        className: "block",
        children: [
          u.jsx("span", {
            className: "mb-1 block text-xs text-neutral-400",
            children: "Drum Base Kit"
          }),
          u.jsx("select", {
            value: e.drumKit ?? "dusty_tape",
            onChange: (a) => t({ drumKit: fg(a.target.value) }),
            className:
              "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
            children: n.map((a) => u.jsx("option", { value: a.value, children: a.label }, a.value))
          })
        ]
      }),
      u.jsxs("div", {
        className: "rounded border border-neutral-800 bg-neutral-950/40 p-2",
        children: [
          u.jsx("div", {
            className: "mb-2 text-[10px] uppercase tracking-widest text-neutral-500",
            children: "Individual Track Sounds"
          }),
          u.jsx("div", {
            className: "grid grid-cols-1 gap-2",
            children: Object.entries(vT).map(([a, o]) =>
              u.jsxs(
                "label",
                {
                  className:
                    "grid grid-cols-[88px_1fr] items-center gap-2 text-xs text-neutral-300",
                  children: [
                    u.jsx("span", {
                      onContextMenu: (event) => __LanePan.open(event, a),
                      title: "Right-click: Mixer & EQ",
                      children: o
                    }),
                    u.jsxs("select", {
                      value: r[a] ?? "",
                      onChange: (i) => t({ drumLaneKits: qG(r, a, i.target.value) }),
                      className:
                        "w-full bg-neutral-950 border border-neutral-700 p-1 text-xs text-neutral-300",
                      children: [
                        u.jsx("option", { value: "", children: "use base kit" }),
                        n.map((i) =>
                          u.jsx("option", { value: i.value, children: i.label }, `${a}-${i.value}`)
                        )
                      ]
                    })
                  ]
                },
                a
              )
            )
          })
        ]
      }),
      u.jsxs("div", {
        className: "grid gap-3 md:grid-cols-2",
        children: [
          u.jsxs("label", {
            className: "block",
            children: [
              u.jsxs("span", {
                className: "mb-1 block text-xs text-neutral-400",
                children: ["Edge: ", e.drumEdge.toFixed(2)]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.drumEdge,
                onChange: (a) => t({ drumEdge: parseFloat(a.target.value) }),
                className: "w-full cursor-pointer accent-fuchsia-500"
              })
            ]
          }),
          u.jsxs("label", {
            className: "block",
            children: [
              u.jsxs("span", {
                className: "mb-1 block text-xs text-neutral-400",
                children: ["Softness: ", e.drumSoftness.toFixed(2)]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.drumSoftness,
                onChange: (a) => t({ drumSoftness: parseFloat(a.target.value) }),
                className: "w-full cursor-pointer accent-fuchsia-500"
              })
            ]
          }),
          u.jsxs("label", {
            className: "block",
            children: [
              u.jsxs("span", {
                className: "mb-1 block text-xs text-neutral-400",
                children: ["Air: ", e.drumAir.toFixed(2)]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.drumAir,
                onChange: (a) => t({ drumAir: parseFloat(a.target.value) }),
                className: "w-full cursor-pointer accent-fuchsia-500"
              })
            ]
          }),
          u.jsxs("label", {
            className: "block",
            children: [
              u.jsxs("span", {
                className: "mb-1 block text-xs text-neutral-400",
                children: ["Snap: ", e.drumSnap.toFixed(2)]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.drumSnap,
                onChange: (a) => t({ drumSnap: parseFloat(a.target.value) }),
                className: "w-full cursor-pointer accent-fuchsia-500"
              })
            ]
          }),
          u.jsxs("label", {
            className: "block md:col-span-2",
            children: [
              u.jsxs("span", {
                className: "mb-1 block text-xs text-neutral-400",
                children: ["Shuffle: ", e.grooveSwing.toFixed(2)]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.grooveSwing,
                onChange: (a) => t({ grooveSwing: parseFloat(a.target.value) }),
                className: "w-full cursor-pointer accent-fuchsia-500"
              })
            ]
          })
        ]
      })
    ]
  });
}
