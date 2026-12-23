/**
 * Session Recording Contour, Quiet Core Power, Traffic/Wake Guards & Room Playfield Entry
 * Sequential slice inside `js-010-main-bundle` between `02_bass_and_rack.js` and `02b_room_shell_and_playfield_handlers.js`.
 */
function sc() {
  __f48BassStorageListener();
  if (__f48BassLibrary.state) return __f48BassLibrary.state;
  if (typeof window === "undefined") return __f48IndexBass(I2());
  try {
    const raw = window.localStorage.getItem(MT);
    return __f48IndexBass(raw ? AI(JSON.parse(raw)) : I2());
  } catch {
    return __f48IndexBass(I2());
  }
}
function gg(value) {
  const state = AI(value);
  if (typeof window !== "undefined") window.localStorage.setItem(MT, JSON.stringify(state));
  __f48IndexBass(state);
  if (typeof window !== "undefined") kce();
  return state;
}
function ZG(e = sc()) {
  const t = new Map(e.clips.map((n) => [n.id, n]));
  return e.order.map((n) => t.get(n)).filter((n) => !!n);
}
function eH(id) {
  if (!id) return null;
  if (__xenSessionBassClip?.id === id) return __xenSessionBassClip;
  if (id === __f351BassScratchId) return __f351BassDraft?.clip || null;
  sc();
  return __f48BassLibrary.byId.get(id) || null;
}
function Pce(e, t) {
  const n = sc(),
    r = Kle({
      ...e,
      timbre: __xenBassTimbreCapture(t?.params ?? {}),
      ...(typeof __XenBassGrid !== "undefined" && __XenBassGrid.captureTuning
        ? { tuning: __XenBassGrid.captureTuning() }
        : {})
    });
  if (t?.name?.trim()) r.name = t.name.trim();
  return (
    gg({ clips: [...n.clips, r], order: [...n.order.filter((a) => a !== r.id), r.id] }).clips.find(
      (a) => a.id === r.id
    ) ?? r
  );
}
function Ice(e, params) {
  const t = sc(),
    n = Pr({
      ...e,
      timbre: params ? __xenBassTimbreCapture(params) : e.timbre,
      ...(typeof __XenBassGrid !== "undefined" && __XenBassGrid.captureTuning
        ? { tuning: __XenBassGrid.captureTuning() }
        : {})
    }),
    r = t.clips.some((a) => a.id === n.id);
  return gg({
    clips: r ? t.clips.map((a) => (a.id === n.id ? n : a)) : [...t.clips, n],
    order: t.order.includes(n.id) ? t.order : [...t.order, n.id]
  });
}
function Ece(e, t) {
  const n = sc(),
    r = t.trim();
  return !e || !r
    ? n
    : gg({ ...n, clips: n.clips.map((a) => (a.id === e ? { ...a, name: r } : a)) });
}
async function Fce(e, ask) {
  const entry = eH(e);
  if (!entry) return false;
  const deleted = await __xenDeleteLibraryEntry(
    { kind: "bass", id: "clip:" + e, name: entry.name },
    () => {
      const t = sc();
      gg({ clips: t.clips.filter((n) => n.id !== e), order: t.order.filter((n) => n !== e) });
      return true;
    },
    ask
  );
  if (deleted && __XenMainRoomSessionBridge.activeBassClipId?.() === e) {
    try {
      __XenMainRoomSessionBridge.patch({
        bassPatternMode: "preset",
        bassClipId: "",
        bassActive: false
      });
      __xenBassSessionClipInstall(null, null);
    } catch (error) {
      console.warn("[xensonar][bass-delete] Live Bass role could not be stopped:", error);
    }
  }
  return deleted;
}
function Tce(e) {
  const t = sc(),
    n = t.order.filter((i) => t.clips.some((s) => s.id === i)),
    r = n.indexOf(e.draggedId),
    a = n.indexOf(e.targetId);
  if (r < 0 || a < 0 || e.draggedId === e.targetId) return t;
  const o = [...n];
  if (e.operation === "swap") [o[r], o[a]] = [o[a], o[r]];
  else {
    const [i] = o.splice(r, 1),
      s = o.indexOf(e.targetId),
      l = s < 0 ? o.length : e.operation === "insert-after" ? s + 1 : s;
    o.splice(l, 0, i);
  }
  return gg({ ...t, order: o });
}
function Lce(e) {
  const {
      nParamsUI: t,
      updateNParams: n,
      exportedDrumConfigs: r,
      drumPatterns: a,
      bassPatterns: o
    } = e,
    [i, s] = P.useState(() => Yl()),
    [l, c] = P.useState(!1),
    [d, p] = P.useState(!1),
    [f, b] = P.useState(() => sc()),
    [g, y] = P.useState(""),
    [x, A] = P.useState(""),
    [M, v] = P.useState(null),
    [w, R] = P.useState(""),
    [k, I] = P.useState("");
  /* M2a: focus is an ephemeral entry intent, not persisted session state. */
  const [__metaDrumFocus, __setMetaDrumFocus] = P.useState(null),
    __metaDrumCounter = P.useRef(0),
    __metaDrumContext = P.useRef(null);
  __metaDrumContext.current = { drumPatterns: a, exportedDrumConfigs: r, update: n };
  P.useEffect(() => {
    if (typeof window > "u") return;
    const __openFocused = (event) => {
      const requested = event?.detail?.entryId;
      if (typeof requested !== "string" || !requested) return;
      const ctx = __metaDrumContext.current;
      const entries = nM({
        drumPatterns: ctx.drumPatterns,
        exportedDrumConfigs: ctx.exportedDrumConfigs,
        state: Yl()
      });
      const entry = entries.find((row) => row.id === requested);
      if (!entry) {
        window.dispatchEvent(
          new CustomEvent("xensonar:meta-drum-edit-unavailable", { detail: { entryId: requested } })
        );
        return;
      }
      /* The native grid works on the selected LIVE pattern. This change is an
     explicit Edit action, never a mutation of the Meta draft or source library. */
      ctx.update(YG(entry));
      s(Yl());
      __setMetaDrumFocus({ id: entry.id, nonce: ++__metaDrumCounter.current });
      c(true);
    };
    window.addEventListener("xensonar:meta-drum-edit-focus", __openFocused);
    return () => window.removeEventListener("xensonar:meta-drum-edit-focus", __openFocused);
  }, []);
  P.useEffect(() => {
    if (typeof window > "u") return;
    const ee = () => s(Yl()),
      ie = () => {
        ee();
        __setMetaDrumFocus(null);
        c(!0);
      },
      de = () => p(!0),
      oe = QG(ee);
    return (
      window.addEventListener(lI, ie),
      window.addEventListener(cI, de),
      window.addEventListener("storage", ee),
      () => {
        (oe(),
          window.removeEventListener(lI, ie),
          window.removeEventListener(cI, de),
          window.removeEventListener("storage", ee));
      }
    );
  }, []);
  const E = P.useMemo(() => nM({ drumPatterns: a, exportedDrumConfigs: r, state: i }), [a, r, i]),
    F = P.useMemo(
      () =>
        JG({
          entries: E,
          drumConfigMode: t.drumConfigMode,
          drumPattern: t.drumPattern,
          drumConfigId: t.drumConfigId
        }),
      [E, t.drumConfigMode, t.drumPattern, t.drumConfigId]
    ),
    L = o.find((ee) => ee.value === t.bassPattern) ?? null,
    B = P.useMemo(() => ZG(f), [f]),
    O = (ee) => {
      ee && n(YG(ee));
    },
    T = () => s(Yl()),
    _ = (ee, ie) => {
      (xce(ee, ie), T());
    },
    G = async (ee) => {
      try {
        if (
          !(await __xenDeleteLibraryEntry(
            { kind: "drum", id: ee, name: E.find((x) => x.id === ee)?.name },
            () => Mce(ee)
          ))
        )
          return;
      } catch (error) {
        globalThis.__XenNotice?.show?.(error.message, { title: "Drum Library" });
        return;
      }
      const ie = Yl();
      s(ie);
      const oe = nM({ drumPatterns: a, exportedDrumConfigs: r, state: ie })[0] ?? null;
      oe && F?.id === ee && O(oe);
    },
    j = (ee, ie) => {
      ((ee.dataTransfer.effectAllowed = "move"),
        ee.dataTransfer.setData("text/plain", ie),
        Q0(ee.dataTransfer),
        R(ie),
        I(""));
    },
    N = (ee, ie, de) => {
      (ee.preventDefault(), (ee.dataTransfer.dropEffect = "move"), I(Hy(de, ie)));
    },
    W = (ee, ie, de, oe, ue) => {
      ee.preventDefault();
      const fe = ue || w || ee.dataTransfer.getData("text/plain");
      (R(""),
        I(""),
        !(!fe || fe === ie || !oe?.length) &&
          (Rce({ draggedId: fe, targetId: ie, operation: de, currentIds: oe }), T()));
    },
    V = () => {
      (R(""), I(""));
    },
    U = () => b(sc());
  return {
    drumManagerOpen: l,
    setDrumManagerOpen: c,
    metaDrumFocus: __metaDrumFocus,
    bassManagerOpen: d,
    setBassManagerOpen: p,
    drumPlaylistEntries: E,
    activeDrumEntry: F,
    activeBassEntry: L,
    bassClipEntries: B,
    drumDragId: w,
    drumDropId: k,
    bassDragId: g,
    bassDropId: x,
    bassDragHud: M,
    setBassDragHud: v,
    selectDrumEntry: O,
    handleRenameDrumEntry: _,
    handleDeleteDrumEntry: G,
    handleDrumDragStart: j,
    handleDrumDragOver: N,
    handleDrumDrop: W,
    handleDrumDragEnd: V,
    handleSaveBassClip: (ee, ne) => {
      const sound = __XenMainRoomSessionBridge.available()
        ? __XenMainRoomSessionBridge.readBassTimbre()
        : t;
      const ie = Pce(ee, { name: ne, params: sound });
      return (U(), ie);
    },
    handleUpdateBassClip: (ee) => {
      (Ice(
        ee,
        __XenMainRoomSessionBridge.available() ? __XenMainRoomSessionBridge.readBassTimbre() : t
      ),
        U());
    },
    handleRenameBassClip: (ee, ie) => {
      (Ece(ee, ie), U());
    },
    handleRemoveBassClip: async (ee) => {
      try {
        if (!(await Fce(ee))) return;
        U();
        t.bassClipId === ee && n({ bassPatternMode: "preset", bassClipId: "" });
      } catch (error) {
        globalThis.__XenNotice?.show?.(error.message, { title: "Bass Library" });
      }
    },
    handleSelectBassPreset: (ee) => {
      __xenBassSessionClipInstall(null);
      __f351ClearBassDraft();
      n({ bassPatternMode: "preset", bassClipId: "", bassPattern: ee });
    },
    handleSelectBassClip: (ee) => {
      __xenBassSessionClipInstall(null);
      __f351ClearBassDraft();
      const currentClip = eH(ee.id) ?? ee;
      if (currentClip.tuning && typeof __XenBassGrid !== "undefined")
        __XenBassGrid.applyTuning(currentClip.tuning, t);
      n({
        bassPatternMode: "clip",
        bassClipId: currentClip.id,
        ...(__XenMetaSessions.bassTimbreForTile("clip:" + currentClip.id) ??
          __xenBassTimbreCapture(currentClip.timbre))
      });
    },
    handleBassClipDragStart: (ee, ie) => {
      ((ee.dataTransfer.effectAllowed = "move"),
        ee.dataTransfer.setData("text/plain", ie),
        Q0(ee.dataTransfer),
        y(ie),
        A(""));
    },
    handleBassClipDragOver: (ee, ie, de) => {
      !g || g === ie || (ee.preventDefault(), (ee.dataTransfer.dropEffect = "move"), A(Hy(de, ie)));
    },
    handleBassClipDrop: (ee, ie, de) => {
      ee.preventDefault();
      const oe = g || ee.dataTransfer.getData("text/plain");
      (y(""),
        A(""),
        !(!oe || oe === ie) && (Tce({ draggedId: oe, targetId: ie, operation: de }), U()));
    },
    handleBassClipDragEnd: () => {
      (y(""), A(""));
    }
  };
}
function Bce({
  nParamsUI: e,
  updateNParams: t,
  onOpenTempWorkspace: n,
  exportedDrumConfigs: r,
  drumPatterns: a,
  drumKits: o,
  bassPatterns: __bassPatterns,
  bassPreviewContext: s,
  materialLoopPanelProps: l
}) {
  const [, __setBassPresetOrderRevision] = P.useState(0);
  P.useEffect(() => {
    const onOrder = () => __setBassPresetOrderRevision((n) => n + 1);
    window.addEventListener("xensonar:bass-preset-order-changed", onOrder);
    return () => window.removeEventListener("xensonar:bass-preset-order-changed", onOrder);
  }, []);
  const i = __xenBassPresetCanonicalOrder(__bassPatterns);
  const c = Lce({
    nParamsUI: e,
    updateNParams: t,
    exportedDrumConfigs: r,
    drumPatterns: a,
    bassPatterns: i
  });
  __useSessionRhythmAuditions({
    params: e,
    drumEntries: c.drumPlaylistEntries,
    exportedDrums: r,
    bassPatterns: i,
    bassContext: s,
    bassClips: c.bassClipEntries
  });
  /* M2b: Meta Edit selects a VERIFIED source, never the nearest surviving preset.
   This opens the existing LIVE Bass editor; no Meta draft/library writer is called. */
  const [__bassFocus, __setBassFocus] = P.useState(null),
    __bassFocusNonce = P.useRef(0),
    __bassFocusContext = P.useRef(null);
  __bassFocusContext.current = {
    patterns: i,
    clips: c.bassClipEntries,
    selectPreset: c.handleSelectBassPreset,
    selectClip: c.handleSelectBassClip,
    open: c.setBassManagerOpen
  };
  P.useEffect(() => {
    if (typeof window > "u") return;
    const focused = (event) => {
      const id = event?.detail?.entryId;
      if (typeof id !== "string" || !id) return;
      const ctx = __bassFocusContext.current;
      if (!ctx) return;
      if (id.startsWith("preset:")) {
        const preset = ctx.patterns.find((p) => "preset:" + p.value === id);
        if (!preset) {
          window.dispatchEvent(
            new CustomEvent("xensonar:meta-bass-edit-unavailable", { detail: { entryId: id } })
          );
          return;
        }
        ctx.selectPreset(preset.value);
      } else if (id.startsWith("clip:")) {
        const clip = ctx.clips.find((p) => "clip:" + p.id === id);
        if (!clip) {
          window.dispatchEvent(
            new CustomEvent("xensonar:meta-bass-edit-unavailable", { detail: { entryId: id } })
          );
          return;
        }
        ctx.selectClip(clip);
      } else {
        window.dispatchEvent(
          new CustomEvent("xensonar:meta-bass-edit-unavailable", { detail: { entryId: id } })
        );
        return;
      }
      __setBassFocus({ id, nonce: ++__bassFocusNonce.current });
      ctx.open(true);
    };
    const normal = () => __setBassFocus(null);
    window.addEventListener("xensonar:meta-bass-edit-focus", focused);
    window.addEventListener(cI, normal);
    return () => {
      window.removeEventListener("xensonar:meta-bass-edit-focus", focused);
      window.removeEventListener(cI, normal);
    };
  }, []);
  __useQuickAdapter(
    "drum",
    c.drumPlaylistEntries.map((x) => ({
      id: x.id,
      name: x.name,
      bars: __xenTimedBarsFromRecord(x)
    })),
    c.activeDrumEntry?.id,
    (id) => c.selectDrumEntry(c.drumPlaylistEntries.find((x) => x.id === id))
  );
  __useQuickAdapter(
    "bass",
    [
      ...i.map((x) => ({
        id: "preset:" + x.value,
        name: x.label,
        bars: __xenTimedBarsFromRecord(x)
      })),
      ...c.bassClipEntries.map((x) => ({
        id: "clip:" + x.id,
        name: x.name,
        bars: __xenTimedBarsFromRecord(x)
      }))
    ],
    e.bassPatternMode === "clip" ? "clip:" + e.bassClipId : "preset:" + e.bassPattern,
    (id) => {
      if (id.startsWith("preset:")) c.handleSelectBassPreset(id.slice(7));
      else {
        const x = c.bassClipEntries.find((x) => x.id === id.slice(5));
        if (x) c.handleSelectBassClip(x);
      }
    }
  );
  const d = e.drumLaneKits ?? {},
    p = u.jsx(mce, { nParamsUI: e, updateNParams: t, drumKits: o, drumLaneKitOverrides: d });
  return u.jsxs(u.Fragment, {
    children: [
      u.jsx(gle, { ...l }),
      c.drumManagerOpen
        ? u.jsx(
            pce,
            {
              focusFromMeta: !!c.metaDrumFocus,
              entries: c.drumPlaylistEntries,
              activeEntry: c.activeDrumEntry,
              dragId: c.drumDragId,
              dropId: c.drumDropId,
              headerControl: u.jsx(__PanVolume, {
                kind: "drum",
                label: "Drum",
                pan: e.drumPan ?? 0,
                onPan: (v) => t({ drumPan: v }),
                volume: u.jsx(WG, {
                  label: "Drum Volume",
                  value: e.drumVolume,
                  onChange: (f) => t({ drumVolume: f })
                })
              }),
              detailControls: p,
              rackControls: u.jsx(__f48DrumRack, { params: e, update: t }),
              onClose: () => c.setDrumManagerOpen(!1),
              onSelectEntry: c.selectDrumEntry,
              onRenameEntry: c.handleRenameDrumEntry,
              onDeleteEntry: c.handleDeleteDrumEntry,
              onDragStart: c.handleDrumDragStart,
              onDragOver: c.handleDrumDragOver,
              onDrop: c.handleDrumDrop,
              onDragEnd: c.handleDrumDragEnd,
              onOpenDrumMachine: () => {
                (yce(), c.setDrumManagerOpen(!1), n());
              }
            },
            c.metaDrumFocus?.nonce ?? "normal-drum-manager"
          )
        : null,
      c.bassManagerOpen
        ? u.jsx(
            uce,
            {
              focusFromMeta: !!__bassFocus,
              activeName: c.activeBassEntry?.label ?? "No Bass Pattern",
              nParamsUI: e,
              updateNParams: t,
              bassPatterns: i,
              bassPreviewContext: s,
              bassClips: c.bassClipEntries,
              dragId: c.bassDragId,
              dropId: c.bassDropId,
              dragHud: c.bassDragHud,
              setDragHud: c.setBassDragHud,
              onDragStart: c.handleBassClipDragStart,
              onDragOver: c.handleBassClipDragOver,
              onDrop: c.handleBassClipDrop,
              onDragEnd: c.handleBassClipDragEnd,
              onSaveClip: c.handleSaveBassClip,
              onUpdateClip: c.handleUpdateBassClip,
              onRenameClip: c.handleRenameBassClip,
              onRemoveClip: c.handleRemoveBassClip,
              onSelectPreset: c.handleSelectBassPreset,
              onSelectClip: c.handleSelectBassClip,
              onClose: () => {
                __setBassFocus(null);
                c.setBassManagerOpen(!1);
              }
            },
            __bassFocus?.nonce ?? "normal-bass-manager"
          )
        : null
    ]
  });
}
function Dce(e, t) {
  e.clearRect(0, 0, t.width, t.height);
  const n = t.entities.filter((a) => a.kind === "ji-node"),
    r = t.entities.find((a) => a.kind === "oscillator-ball");
  for (const a of n) {
    const o = Math.min(1, Math.max(0, a.energy)),
      i = 6 + o * 16,
      s = i + 8 + o * 12;
    (e.beginPath(),
      e.arc(a.position.x, a.position.y, s, 0, Math.PI * 2),
      (e.fillStyle = `rgba(251, 191, 36, ${0.08 + o * 0.18})`),
      e.fill(),
      e.beginPath(),
      e.arc(a.position.x, a.position.y, i, 0, Math.PI * 2),
      (e.fillStyle = `rgba(251, 191, 36, ${0.48 + o * 0.36})`),
      e.fill(),
      (e.lineWidth = 1),
      (e.strokeStyle = `rgba(255, 245, 200, ${0.3 + o * 0.45})`),
      e.stroke(),
      (e.fillStyle = "rgba(255, 248, 220, 0.85)"),
      (e.font = "10px monospace"),
      e.fillText(a.label, a.position.x + 10, a.position.y - 8));
  }
  if (r && r.kind === "oscillator-ball") {
    const a = r.position.x - r.velocity.x * 8,
      o = r.position.y - r.velocity.y * 8;
    (e.beginPath(),
      e.moveTo(r.position.x, r.position.y),
      e.lineTo(a, o),
      (e.lineWidth = 1.25),
      (e.strokeStyle = "rgba(255,255,255,0.35)"),
      e.stroke(),
      e.beginPath(),
      e.arc(r.position.x, r.position.y, 5, 0, Math.PI * 2),
      (e.fillStyle = "rgba(255,255,255,0.96)"),
      e.fill(),
      e.beginPath(),
      e.arc(r.position.x, r.position.y, 13, 0, Math.PI * 2),
      (e.strokeStyle = "rgba(255,255,255,0.18)"),
      (e.lineWidth = 1),
      e.stroke());
  }
}
function Nce({
  width: e,
  height: t,
  controller: n,
  active: r = n?.active ?? !1,
  interactive: a = n?.interactive ?? !1
}) {
  const o = P.useRef(null),
    i = P.useRef(null),
    s = P.useRef(null),
    lastSigRef = P.useRef(""),
    [l, c] = P.useState({ width: e, height: t, entities: [] });
  (P.useEffect(() => {
    const p = o.current;
    if (!p) return;
    const f = p.getContext("2d");
    if (!f) return;
    if (!r || !n) {
      f.clearRect(0, 0, e, t);
      if (lastSigRef.current !== "") {
        lastSigRef.current = "";
        c({ width: e, height: t, entities: [] });
      }
      return;
    }
    let b = 0,
      g = !0;
    const y = () => {
      if (!g) return;
      const x = n.getSnapshot(e, t);
      Dce(f, x);
      if (a) {
        let sig = `${x.width}|${x.height}`;
        for (let idx = 0; idx < x.entities.length; idx++) {
          const ent = x.entities[idx];
          if (ent.kind === "ji-node")
            sig += `|${ent.id}:${Math.round(ent.position.x)},${Math.round(ent.position.y)},${Math.round(ent.energy * 20)}`;
        }
        if (sig !== lastSigRef.current) {
          lastSigRef.current = sig;
          c(x);
        }
      }
      b = requestAnimationFrame(y);
    };
    return (
      (b = requestAnimationFrame(y)),
      () => {
        ((g = !1), cancelAnimationFrame(b), f.clearRect(0, 0, e, t));
      }
    );
  }, [r, n, t, e, a]),
    P.useEffect(() => {
      if (!a || !n) return;
      const p = (b) => {
          const g = s.current,
            y = i.current?.getBoundingClientRect();
          !g || !y || n.onNodeDragMove?.(g, b.clientX, b.clientY, y);
        },
        f = () => {
          s.current && ((s.current = null), n.onNodeDragEnd?.());
        };
      return (
        window.addEventListener("mousemove", p),
        window.addEventListener("mouseup", f),
        () => {
          (window.removeEventListener("mousemove", p), window.removeEventListener("mouseup", f));
        }
      );
    }, [n, a]));
  const d = P.useMemo(() => l.entities.filter((p) => p.kind === "ji-node"), [l]);
  return u.jsxs("div", {
    ref: i,
    className: "pointer-events-none absolute inset-0 h-full w-full",
    "aria-hidden": "true",
    children: [
      u.jsx("canvas", {
        ref: o,
        width: e,
        height: t,
        className: "pointer-events-none absolute inset-0 h-full w-full"
      }),
      r && a && n
        ? d.map((p) => {
            const f = Math.max(22, 26 + p.energy * 18);
            return u.jsx(
              "button",
              {
                type: "button",
                "aria-label": `Move Resident Node ${p.label}`,
                title: `Move Resident ${p.label}`,
                className:
                  "pointer-events-auto absolute rounded-full border-0 bg-transparent p-0 cursor-crosshair",
                "data-xen-resident-hit": p.id,
                style: {
                  left: `${(p.position.x / Math.max(1, l.width)) * 100}%`,
                  top: `${(p.position.y / Math.max(1, l.height)) * 100}%`,
                  width: f,
                  height: f,
                  transform: "translate(-50%, -50%)",
                  outline: "none",
                  background: "transparent"
                },
                onMouseDown: (b) => {
                  (b.preventDefault(), b.stopPropagation());
                  const g = i.current?.getBoundingClientRect();
                  g && ((s.current = p.id), n.onNodeDragStart?.(p.id, b.clientX, b.clientY, g));
                }
              },
              p.id
            );
          })
        : null
    ]
  });
}
function __f447TogglePower(e) {
  const owner = e.nexusRefs;
  if (owner.__f447PowerPromise) {
    // POWER D3: a second trusted click rescues a pending POWER init too.
    if (navigator.userActivation?.isActive === true) {
      try {
        Promise.resolve(e.ensureAudioReady()).catch((error) =>
          console.warn("[xensonar][power][gesture-rescue]", error)
        );
      } catch (error) {
        console.warn("[xensonar][power][gesture-rescue]", error);
      }
    }
    return owner.__f447PowerPromise;
  }
  if (e.nexusActive) {
    e.retireParticleTraffic?.();
    e.updateNParams({ echoOn: false });
    const feedback = e.nexusRefs?.current?.delayFeedback;
    if (feedback?.gain) {
      try {
        const now = feedback.context?.currentTime ?? e.audioCtx?.currentTime ?? 0;
        feedback.gain.cancelScheduledValues(now);
        feedback.gain.setValueAtTime(0, now);
        e.nexusRefs.current.__xenEchoForceResync = true;
      } catch (error) {
        console.warn("[xensonar][power][echo-reset]", error);
      }
    }
    e.resetResonanceTransientState();
    e.setNexusActive(false);
    return Promise.resolve();
  }
  const work = (async () => {
    const ready = e.ensureAudioReady(); // begin resume inside user activation
    const ctx = await ready;
    await e.prewarmAudioRuntime(ctx);
    if (ctx.state !== "running") throw Error("Audio context stopped before POWER");
    owner.current.__xenParticlePowerActive = true;
    e.resetResonanceTransientState();
    e.setNexusActive(true);
    window.__XenOperaPowerD3?.log("Power ON requested", { context: ctx });
  })();
  const owned = work.finally(() => {
    if (owner.__f447PowerPromise === owned) owner.__f447PowerPromise = null;
  });
  owner.__f447PowerPromise = owned;
  return owned;
}
/* Power and Loop-Rec share one measured contour, without sharing their hit boxes.
   The path follows the mounted controls; no duplicate transport or power owner. */
/* Presentation-only state. The recorder and its take lifecycle remain owned by
   __XenLoopRec; visibility never changes a recording or its session. */
const __XenLoopRecVisibility = (() => {
  const key = "xensonar.looprec.presentation.hidden.v1";
  let hidden = false;
  const listeners = new Set();
  try {
    hidden = localStorage.getItem(key) === "true";
  } catch {}
  const publish = () => {
    for (const notify of listeners) notify();
  };
  return {
    snapshot: () => hidden,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    hide: () => {
      if (hidden) return;
      hidden = true;
      try {
        localStorage.setItem(key, "true");
      } catch {}
      publish();
    },
    show: () => {
      if (!hidden) return;
      hidden = false;
      try {
        localStorage.setItem(key, "false");
      } catch {}
      publish();
    }
  };
})();
function __XenPowerRecContour() {
  const recStatus = P.useSyncExternalStore(
    __XenLoopRec.subscribe,
    __XenLoopRec.snapshot,
    __XenLoopRec.snapshot
  );
  const phase = recStatus.phase;
  const recording = phase === "recording";
  const clickable = !["arming", "finishing", "saving"].includes(phase);
  P.useEffect(() => {
    const svg = document.querySelector(".xen-power-loop-dock>.xen-power-rec-contour");
    const dock = svg?.parentElement;
    if (!dock) return;
    const path = svg.querySelector("path");
    let pending = 0;
    const redraw = () => {
      pending = 0;
      syncRecObserver();
      const rec = dock.querySelector("[data-xen-loop-rec]");
      const power = dock.querySelector("[data-xen-power-button]");
      if (!power) return;
      const d = dock.getBoundingClientRect();
      const b = power.getBoundingClientRect();
      const restore = dock.querySelector("[data-xen-loop-rec-restore]");
      if (restore && d.width && b.width) {
        const chipWidth = restore.getBoundingClientRect().width;
        restore.style.left = `${(b.left - d.left + b.width / 2 - chipWidth / 2).toFixed(2)}px`;
        restore.style.top = `${(b.bottom - d.top + 6).toFixed(2)}px`;
        restore.style.right = "auto";
        restore.style.bottom = "auto";
      }
      if (!rec) return;
      const a = rec.getBoundingClientRect();
      if (!d.width || !a.width || !b.width) return;
      const left = a.left - d.left,
        top = a.top - d.top,
        bottom = a.bottom - d.top;
      const recRight = a.right - d.left;
      const r = b.width / 2 + 2.4,
        cx = b.left - d.left + b.width / 2,
        cy = b.top - d.top + b.height / 2;
      // The ramp and circular arc share one tangent, like a continuous sled slope.
      // Never join the circle in its lower-left quadrant: that reverses the path.
      const clearance = Math.min(12, Math.max(7, r * 0.28));
      const riseNeeded = Math.max(0, (cy - top + clearance) / r);
      const theta = Math.PI + Math.asin(Math.min(0.97, riseNeeded));
      const joinX = cx + r * Math.cos(theta),
        joinY = cy + r * Math.sin(theta);
      const outX = cx + r;
      const rampWidth = Math.max(36, Math.min(82, r * 1.6));
      const curveStart = Math.max(left + 8, Math.min(recRight - 12, joinX - rampWidth));
      const rampDx = Math.max(0, joinX - curveStart);
      // Unit tangent of a clockwise SVG circle at the attachment point.
      const tangentX = -Math.sin(theta),
        tangentY = Math.cos(theta);
      const rise = Math.max(0, top - joinY);
      const finalHandle = Math.min(rampDx * 0.38, (rise / Math.max(0.05, -tangentY)) * 0.62);
      const c1x = curveStart + rampDx * 0.55,
        c1y = top;
      const c2x = joinX - tangentX * finalHandle,
        c2y = joinY - tangentY * finalHandle;
      const fmt = (n) => Number(n.toFixed(2));
      const gap = outX - recRight;
      const closeRight =
        gap > 10
          ? `C ${fmt(outX)} ${fmt(bottom - 1)} ${fmt(recRight + Math.min(30, gap / 2))} ${fmt(bottom)} ${fmt(recRight)} ${fmt(bottom)}`
          : `L ${fmt(outX)} ${fmt(bottom - 5)} Q ${fmt(outX)} ${fmt(bottom)} ${fmt(outX - 5)} ${fmt(bottom)}`;
      // Extend the lower-left edge only into the reserved space beside the prose.
      const copy = dock.previousElementSibling?.getBoundingClientRect();
      const sharesVerticalBand = !!copy && copy.top < a.bottom && copy.bottom > a.top;
      const freeLeft = sharesVerticalBand
        ? Math.max(0, d.left - copy.right - 12)
        : Math.max(0, d.left - 8);
      const prow = Math.min(48, freeLeft);
      const prowX = left - prow;
      const edge =
        `M ${fmt(left + 5)} ${fmt(top)} L ${fmt(curveStart)} ${fmt(top)} ` +
        `C ${fmt(c1x)} ${fmt(c1y)} ` +
        `${fmt(c2x)} ${fmt(c2y)} ${fmt(joinX)} ${fmt(joinY)} ` +
        `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(outX)} ${fmt(cy)} ` +
        closeRight +
        ` L ${fmt(prowX)} ${fmt(bottom)} Z`;
      path.setAttribute("d", edge);
      // Decorative parallel traces follow the ORIGINAL slanted edge on each resize.
      // They are not hit targets and do not change the Loop-Rec silhouette.
      const echoes = svg.querySelectorAll(".xen-looprec-slope-echo");
      if (echoes.length === 3) {
        const y1 = top,
          y2 = bottom;
        const xAt = (y) => left + 5 + (prowX - left - 5) * ((y - top) / Math.max(1, bottom - top));
        echoes.forEach((line, i) =>
          line.setAttribute(
            "d",
            `M ${fmt(xAt(y1) + (i + 1) * 6)} ${fmt(y1)} L ${fmt(xAt(y2) + (i + 1) * 6)} ${fmt(y2)}`
          )
        );
      }
      // The running Enough light lives behind the SAME hit path. The clipPath's
      // <use> targets that path by ID, so the aurora and pointer boundary cannot drift.
      const auroraLayer = svg.querySelector(".xen-rec-aurora-foreign");
      if (auroraLayer) {
        const topY = Math.min(-72, Math.floor(joinY) - 12);
        auroraLayer.setAttribute("x", String(fmt(-prow)));
        auroraLayer.setAttribute("y", String(topY));
        auroraLayer.setAttribute("width", String(fmt(d.width + prow)));
        // Cover the path's full vertical extent even when it extends below the dock.
        const shapeBottom = Math.max(bottom, cy, joinY);
        auroraLayer.setAttribute("height", String(fmt(shapeBottom - topY + 8)));
      }
      // SVG hit-testing and the visible contour use the same downward prow.
      svg.style.left = `${fmt(-prow)}px`;
      svg.style.width = `calc(100% + ${fmt(prow)}px)`;
      svg.setAttribute("viewBox", `${fmt(-prow)} 0 ${fmt(d.width + prow)} ${fmt(d.height)}`);
    };
    const schedule = () => {
      if (!pending) pending = requestAnimationFrame(redraw);
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    if (observer && dock instanceof Element) observer.observe(dock);
    const power = dock.querySelector(".xen-qc-wrap");
    if (observer && power instanceof Element) observer.observe(power);
    // Observe the currently mounted transport after each visibility switch.
    let observedRec = null;
    const syncRecObserver = () => {
      const current = dock.querySelector("[data-xen-loop-rec]");
      if (current === observedRec) return;
      if (observedRec) observer.unobserve(observedRec);
      observedRec = current;
      if (observedRec instanceof Element) observer.observe(observedRec);
    };
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("xen-loop-rec-layout", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("xen-loop-rec-layout", schedule);
      cancelAnimationFrame(pending);
    };
  }, [recording]);
  return u.jsxs("svg", {
    className: "xen-power-rec-contour",
    viewBox: "0 0 100 48",
    preserveAspectRatio: "none",
    "data-xen-recording": recording ? "true" : "false",
    "aria-hidden": "true",
    focusable: "false",
    children: [
      u.jsx("defs", {
        children: u.jsx("clipPath", {
          id: "xen-looprec-silhouette-clip",
          clipPathUnits: "userSpaceOnUse",
          children: u.jsx("use", { href: "#xen-looprec-silhouette" })
        })
      }),
      // Clip at the SVG group (native silhouette coordinates), not the XHTML foreignObject rectangle.
      // Both painted aurora and pointer hit route use #xen-looprec-silhouette.
      recording &&
        u.jsx("g", {
          clipPath: "url(#xen-looprec-silhouette-clip)",
          children: u.jsx("foreignObject", {
            className: "xen-rec-aurora-foreign",
            x: 0,
            y: -72,
            width: "100%",
            height: 160,
            style: { pointerEvents: "none" },
            children: u.jsxs("div", {
              className: "xen-rec-aurora",
              children: [
                u.jsx("span", {
                  className: "xen-enough-veil xen-enough-veil--left",
                  "aria-hidden": true
                }),
                u.jsx("span", {
                  className: "xen-enough-veil xen-enough-veil--right",
                  "aria-hidden": true
                }),
                u.jsx("span", { className: "xen-enough-ripples", "aria-hidden": true }),
                u.jsx("span", { className: "xen-enough-filaments", "aria-hidden": true })
              ]
            })
          })
        }),
      u.jsx("path", {
        id: "xen-looprec-silhouette",
        className: "xen-power-rec-hit",
        onClick: (e) => {
          e.stopPropagation();
          if (!clickable) return;
          if (e.shiftKey && (phase === "idle" || phase === "failed")) {
            void __XenLoopRec.retryPending();
            return;
          }
          void __XenLoopRec.toggle();
        },
        children: u.jsx("title", {
          children:
            (recStatus.message ? recStatus.message + " · " : "") +
            "Record Keyboard, Wave Starter, Particles and active Root Follow Loop. Right-click: hide Loop-Rec shape; Shift-click: recover pending Session Takes. After a failure a click retries (takes over the working session from another tab, recovers retained audio)."
        }),
        onContextMenu: (e) => {
          e.preventDefault();
          e.stopPropagation();
          __XenLoopRecVisibility.hide();
        }
      }),
      u.jsxs("g", {
        className: "xen-looprec-slope-echoes",
        "aria-hidden": true,
        children: [
          u.jsx("path", { className: "xen-looprec-slope-echo" }),
          u.jsx("path", { className: "xen-looprec-slope-echo" }),
          u.jsx("path", { className: "xen-looprec-slope-echo" })
        ]
      })
    ]
  });
}
/* Quiet Core / power appearance only. The original onToggle still owns audio lifecycle. */
function __XenQuietCorePower({ on, onToggle }) {
  const [burst, setBurst] = P.useState(0),
    ready = P.useRef(false);
  P.useEffect(() => {
    __XenOneShotLivePort.setPower(on === true);
  }, [on]);
  P.useEffect(() => {
    __mlSharedDrumMachine.setMainPower(on === true);
  }, [on]);
  P.useEffect(() => {
    const dock = document.querySelector(".xen-power-loop-dock");
    dock?.classList.remove("xen-looprec-revealed");
    // The recorder is revealed by the SAME completion event as the final spark.
    // Until then it must not appear or receive pointer/keyboard focus.
    if (!ready.current) {
      ready.current = true;
      if (!on) return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const raf = on ? requestAnimationFrame(() => dock?.classList.add("xen-looprec-revealed")) : 0;
      return () => {
        if (raf) cancelAnimationFrame(raf);
        dock?.classList.remove("xen-looprec-revealed");
      };
    }
    setBurst((v) => v + 1);
    const timer = window.setTimeout(() => {
      setBurst(0);
      if (on) dock?.classList.add("xen-looprec-revealed");
    }, 930);
    return () => {
      window.clearTimeout(timer);
      dock?.classList.remove("xen-looprec-revealed");
    };
  }, [on]);

  P.useEffect(() => {
    const wrap = document.querySelector(".xen-power-loop-dock>.xen-qc-wrap");
    const dock = wrap?.parentElement;
    const quickDock = document.querySelector(".xen-quick-dock");
    if (!wrap || !dock) return;
    let raf = 0;
    const align = () => {
      raf = 0;
      if (window.innerWidth < 1024) {
        wrap.style.removeProperty("--xen-qc-size");
        return;
      }
      // React replaces the Quick Rack save button when collapsing/expanding.
      // Measure only the current, connected disk; preserve size while hidden.
      const disk = document.querySelector(".xen-quick-save-trigger");
      const k = disk?.getBoundingClientRect();
      if (!disk?.isConnected || !k?.width || !k?.height) {
        const size = parseFloat(wrap.style.getPropertyValue("--xen-qc-size"));
        if (!Number.isFinite(size) || size > 77) wrap.style.removeProperty("--xen-qc-size");
        return;
      }
      const d = dock.getBoundingClientRect();
      const desired = d.top + 30 - k.top;
      const size = Math.max(60, Math.min(desired, d.width, 77));
      wrap.style.setProperty("--xen-qc-size", size.toFixed(2) + "px");
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(align);
    };
    const obs = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    if (obs && dock instanceof Element) obs.observe(dock);
    // Stable owner survives React's save-button replacement.
    if (obs && quickDock instanceof Element) obs.observe(quickDock);
    const contentChanges =
      quickDock instanceof Element && typeof MutationObserver === "function"
        ? new MutationObserver(schedule)
        : null;
    if (contentChanges) contentChanges.observe(quickDock, { childList: true, subtree: true });
    window.addEventListener("resize", schedule, { passive: true });
    schedule();
    return () => {
      window.removeEventListener("resize", schedule);
      obs.disconnect();
      contentChanges?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  const powerGlyph = u.jsx("svg", {
    className: "xen-qc-glyph",
    viewBox: "0 0 100 100",
    "aria-hidden": "true",
    children: u.jsx("path", { d: "M50 10V48M27 27A34 34 0 1 0 73 27" })
  });
  return u.jsxs("div", {
    className: "xen-qc-wrap",
    children: [
      u.jsx("button", {
        type: "button",
        "data-xen-power-button": true,
        "aria-label": "Power",
        "aria-pressed": !!on,
        title: on ? "Power – ON" : "Power – OFF",
        onClick: onToggle,
        className: "xen-qc-switch" + (on ? " is-on" : ""),
        children: powerGlyph
      }),
      burst > 0 &&
        u.jsxs("span", {
          key: burst,
          className: "xen-qc-burst",
          "aria-hidden": "true",
          children: [
            u.jsx("svg", {
              className: "xen-qc-electric",
              viewBox: "0 0 180 180",
              children: u.jsxs("g", {
                fill: "none",
                stroke: "#ffea9c",
                strokeLinecap: "round",
                children: [
                  u.jsx("path", { d: "M19 113L31 104 21 95 39 86 32 69 46 61", strokeWidth: "2" }),
                  u.jsx("path", {
                    d: "M145 58L158 66 149 81 169 87 157 101 165 110",
                    strokeWidth: "2"
                  }),
                  u.jsx("path", {
                    d: "M44 56L34 37 49 45 56 25",
                    stroke: "#f8ffff",
                    strokeWidth: "1.3"
                  })
                ]
              })
            }),
            u.jsx("i", { className: "xen-qc-flash" }),
            u.jsx("i", { className: "xen-qc-particle xen-qc-particle-one" }),
            u.jsx("i", { className: "xen-qc-particle xen-qc-particle-two" })
          ]
        })
    ]
  });
}
function Oce({
  nexusActive: e,
  resonanceInputIndicator: t,
  nexusCanvasRef: n,
  gameWidth: r,
  gameHeight: a,
  installationSharedFieldActive: o,
  installationSharedFieldController: i,
  onTogglePower: s,
  onCanvasContextMenu: l,
  onCanvasMouseMove: c,
  onCanvasMouseDown: d,
  onCanvasMouseUp: p,
  onCanvasMouseLeave: f
}) {
  const ballRef = P.useRef(null);
  P.useLayoutEffect(() => {
    window.__xnoIdlePrototype?.setPower(!!e);
    return () => window.__xnoIdlePrototype?.detach();
  }, [e]);
  P.useLayoutEffect(() => {
    const cv = n.current,
      el = ballRef.current;
    if (!cv || !el) return;
    if (!e) {
      el.style.display = "none";
      delete cv.__xenSyncGpuBall;
      return;
    }
    let lastScale = 1;
    cv.__xenSyncGpuBall = (lx, ly, gw, gh, sc) => {
      if (typeof sc === "number" && Number.isFinite(sc)) lastScale = sc;
      const rect = __xenGetCachedRect(cv);
      if (!rect || !(rect.width > 0 && rect.height > 0)) return;
      const px = (lx / (gw || r || 1100)) * rect.width,
        py = (ly / (gh || a || 580)) * rect.height;
      if (el.style.display !== "block") el.style.display = "block";
      el.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scale(${lastScale.toFixed(3)})`;
    };
    return () => {
      el.style.display = "none";
      delete cv.__xenSyncGpuBall;
    };
  }, [e, n, r, a]);
  return u.jsxs("div", {
    className: "xen-h1-tonal-stage border border-neutral-800 bg-black p-5",
    children: [
      u.jsxs("div", {
        className:
          "relative mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between",
        children: [
          u.jsxs("div", {
            children: [
              u.jsxs("div", {
                className: "xta-live-wrap",
                children: [
                  u.jsx("div", {
                    className: "xta-live-eyebrow",
                    children: "ROOM I · LIVE PERFORMANCE"
                  }),
                  u.jsx("h2", {
                    className: "text-2xl text-purple-200",
                    children: window.__XenTitleArt
                      ? u.jsx(window.__XenTitleArt.Title, {
                          react: P,
                          room: "live",
                          text: "Live Room",
                          height: 33,
                          smallHeight: 26
                        })
                      : "Live Room"
                  })
                ]
              }),
              /* LIVE-HEAD-02: the description text is gone, its BOX stays (invisible, same classes, same wrapping at every width) so the head keeps its height and the power button / Loop-Rec dock and the playfield keep their place. Do not remove this element without moving the dock on purpose. */ u.jsx(
                "p",
                {
                  className: "text-sm text-neutral-400",
                  "aria-hidden": "true",
                  style: { visibility: "hidden" },
                  children:
                    "Move the mouse/touch or arrow keys as a focus vector through harmonic space. A click creates a resonance ripple. Thin crosshair = focus cursor, bright ball = Wave Starter ball. Reference-pitch keys: 1-0, Q-P (descending). Directed waves: Y left, X right, C up, V down."
                }
              )
            ]
          }),
          u.jsxs("div", {
            className: "xen-power-loop-dock",
            children: [
              u.jsx(__XenPowerRecContour, {}),
              u.jsx(__XenQuietCorePower, { on: e, onToggle: s }),
              u.jsx(__XenLoopRecButton, {})
            ]
          })
        ]
      }),
      u.jsx("div", {
        className: "mb-4 flex flex-col gap-4",
        children: u.jsxs("div", {
          className:
            "relative overflow-hidden border border-neutral-800 bg-neutral-900 cursor-crosshair",
          onMouseMove: (g) => {
            const stage = n.current;
            stage &&
              c?.({
                clientX: g.clientX,
                clientY: g.clientY,
                buttons: g.buttons,
                currentTarget: stage
              });
          },
          onMouseLeave: (g) => f?.({ currentTarget: n.current ?? g.currentTarget }),
          children: [
            !e &&
              u.jsx("div", {
                className:
                  "pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-neutral-700",
                children: "[ OFFLINE - ENABLE FOR AUDIO & DRIFT ]"
              }),
            u.jsx("canvas", {
              ref: n,
              "data-xen-play-area": true,
              width: r,
              height: a,
              className: "block h-auto w-full",
              onContextMenu: l,
              onMouseDown: d,
              onMouseUp: p
            }),
            u.jsx("div", {
              ref: ballRef,
              "data-xen-wave-starter-ball": "true",
              "aria-hidden": "true",
              style: {
                display: "none",
                position: "absolute",
                left: 0,
                top: 0,
                width: "10px",
                height: "10px",
                marginLeft: "-5px",
                marginTop: "-5px",
                borderRadius: "9999px",
                background: "rgba(6, 8, 12, 0.98)",
                border: "1.2px solid rgba(214, 226, 242, 0.68)",
                boxShadow: "0 0 8px rgba(220, 180, 255, 0.30)",
                pointerEvents: "none",
                zIndex: 4,
                willChange: "transform",
                backfaceVisibility: "hidden"
              }
            }),
            o && u.jsx(Nce, { width: r, height: a, controller: i, active: !0, interactive: !0 })
          ]
        })
      })
    ]
  });
}
new Date().toISOString();
const Vd = new Map(),
  O4 = new Map(),
  E1 = [];
let _4 = 1;
function Dw() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function _ce(e) {
  if (e.id?.trim()) return e.id.trim();
  const t = _4;
  return ((_4 += 1), `${e.subsystem}:${e.kind}:${e.label}:${t}`);
}
function zce(e) {
  if (e) return { ...e };
}
function Xy(e, t = 220) {
  (E1.push({ ...e, meta: e.meta ? { ...e.meta } : void 0 }),
    E1.length > t && E1.splice(0, E1.length - t));
}
function jce(e) {
  const t = O4.get(e);
  if (t) return t;
  const n = {
    registered: 0,
    active: 0,
    released: 0,
    replaced: 0,
    unknown: 0,
    failed: 0,
    lastPerfNowMs: 0
  };
  return (O4.set(e, n), n);
}
function Yy(e, t, n) {
  const r = jce(e);
  ((t === "registered" || t === "active") && (r.registered += 1),
    t === "released" && (r.released += 1),
    t === "replaced" && (r.replaced += 1),
    t === "unknown" && (r.unknown += 1),
    t === "failed" && (r.failed += 1),
    (r.lastPerfNowMs = n));
}
function Gce(e) {
  return {
    id: e.id,
    kind: e.kind,
    subsystem: e.subsystem,
    label: e.label,
    markReleased: (t) => si(e.id, t),
    markUnknown: (t) => Hce(e.id, t),
    isActive: () => Vd.has(e.id)
  };
}
function Ya(e) {
  const t = Dw(),
    n = _ce(e),
    r = e.owner?.trim() || "unknown",
    a = Vd.get(n);
  if (a) {
    const i = {
      ...a,
      status: "replaced",
      lastPerfNowMs: t,
      releasedAtPerfNowMs: t,
      releaseReason: "replaced-by-new-registration"
    };
    (Vd.delete(n), Yy(a.label, "replaced", t), Xy(i));
  }
  const o = {
    id: n,
    kind: e.kind,
    subsystem: e.subsystem,
    label: e.label,
    owner: r,
    status: "active",
    createdAtPerfNowMs: t,
    lastPerfNowMs: t,
    releasedAtPerfNowMs: null,
    meta: zce(e.meta)
  };
  return (Vd.set(n, o), Yy(e.label, "registered", t), Xy(o), Gce(o));
}
function si(e, t = "caller-released") {
  if (!e) return !1;
  const n = Vd.get(e);
  if (!n) return !1;
  const r = Dw();
  Vd.delete(e);
  const a = {
    ...n,
    status: "released",
    lastPerfNowMs: r,
    releasedAtPerfNowMs: r,
    releaseReason: t
  };
  return (Yy(n.label, "released", r), Xy(a), !0);
}
function Hce(e, t = "unknown-native-or-external-release") {
  if (!e) return !1;
  const n = Vd.get(e);
  if (!n) return !1;
  const r = Dw();
  Vd.delete(e);
  const a = { ...n, status: "unknown", lastPerfNowMs: r, releasedAtPerfNowMs: r, releaseReason: t };
  return (Yy(n.label, "unknown", r), Xy(a), !0);
}
function tH(e) {
  const t = Dw(),
    n = {
      id: e.id ?? `${e.subsystem}:${e.kind}:${e.label}:failed:${t}`,
      kind: e.kind,
      subsystem: e.subsystem,
      label: e.label,
      owner: e.owner ?? "unknown",
      status: "failed",
      createdAtPerfNowMs: t,
      lastPerfNowMs: t,
      releasedAtPerfNowMs: t,
      releaseReason: e.reason ?? "registration-or-runtime-failed"
    };
  (Yy(n.label, "failed", t), Xy(n));
}
const nH = "quantized-traffic:particle-loop-raf",
  rH = "quantized-traffic:flush-loop-interval",
  Vce = "quantized-traffic.particle-loop.raf",
  Wce = "quantized-traffic.flush-loop.interval";
let xI = !1,
  MI = !1;
function aH(e, t, n = {}) {
  Fn(e.trafficRef?.current, {
    kind: "stop-cleanup",
    subsystem: "quantized-traffic",
    audioNowSec: null,
    detail: { stage: t, queueLength: e.waveCollisionQueueRef?.current?.length ?? null, ...n }
  });
}
function qce(e, t = {}) {
  xI ||
    ((xI = !0),
    Ya({
      id: nH,
      kind: "animation-frame",
      subsystem: "quantized-traffic",
      label: Vce,
      owner:
        "audioTraffic/quantizedTrafficTimerRegistry.ensureQuantizedTrafficParticleLoopRegistered",
      meta: { queueLength: e.waveCollisionQueueRef?.current?.length ?? null, ...t }
    }));
}
function Qce(e, t, n = {}) {
  MI ||
    ((MI = !0),
    Ya({
      id: rH,
      kind: "interval",
      subsystem: "quantized-traffic",
      label: Wce,
      owner:
        "audioTraffic/quantizedTrafficTimerRegistry.ensureQuantizedTrafficFlushIntervalRegistered",
      meta: { intervalMs: t, queueLength: e.waveCollisionQueueRef?.current?.length ?? null, ...n }
    }));
}
function E2(e, t, n = {}) {
  qce(e, n);
  const r = requestAnimationFrame(t);
  return ((e.particleQuantizeRafRef.current = r), r);
}
function Uce(e, t = "quantized-traffic-raf-cancelled") {
  const n = e.particleQuantizeRafRef.current;
  if (n === null) return !1;
  (cancelAnimationFrame(n), (e.particleQuantizeRafRef.current = null), (xI = !1));
  const r = si(nH, t);
  return (aH(e, t, { rafId: n }), r);
}
function Kce(e, t, n = 20, r = {}) {
  Qce(e, n, r);
  const a = window.setInterval(t, n);
  return ((e.particleQuantizeTimerRef.current = a), a);
}
function rM(e, t = "quantized-traffic-interval-cleared") {
  const n = e.particleQuantizeTimerRef.current;
  if (n === null) return !1;
  (window.clearInterval(n), (e.particleQuantizeTimerRef.current = null), (MI = !1));
  const r = si(rH, t);
  return (aH(e, t, { intervalId: n }), r);
}
function $ce(e) {
  return {
    isRecording:
      e.isRecording || (typeof __XenSoundTrace !== "undefined" && __XenSoundTrace.enabled),
    recordingActive: e.isRecording,
    sideMarkerPulses: e.sideMarkerPulses,
    scrollbarInsetPx: e.scrollbarInsetPx,
    onAddLeftMarker: () => {
      e.addSideMarker("left") && e.triggerSideMarkerPulse("left");
    },
    onAddRightMarker: () => {
      e.addSideMarker("right") && e.triggerSideMarkerPulse("right");
    }
  };
}
function Xce(e) {
  return e === "RESONANCE" || e === "MAIN" || e === "NEXUS";
}
function Yce(e) {
  const t = () => {
    e.quantizeAnchorRef.current = null;
  };
  return {
    nParamsUI: e.nParamsUI,
    droneVolume: e.droneVolume,
    transientDriveUi: e.transientDriveUi,
    quantizeGrid: e.quantizeGrid,
    particleQuantizeReferenceBars: e.particleQuantizeReferenceBars,
    gridTempoBpm: e.gridTempoBpm,
    quantizeStepMs: e.quantizeStepMs,
    myzelEnabled: e.myzelEnabled,
    myzelStep16ths: e.myzelStep16ths,
    updateNParams: e.updateNParams,
    setParticleSystem: e.setParticleSystem,
    setChurchMode: e.setChurchMode,
    changeGridTuning: e.changeGridTuning,
    setGridMode: e.setGridMode,
    onResetGrid: () => {
      const n = e.getTuningSteps(e.nParamsUI.gridTuning);
      (e.updateNParams({
        manualGridMutedSteps: [],
        manualGridStepOffsets: Array.from({ length: n }, () => 0)
      }),
        e.nParamsUI.lockCursorToGrid &&
          e.commitResonanceCursorY(e.nexusRefs.current.cursorY, { syncHud: !1 }));
    },
    onCursorSnapModeChange: (n) => {
      (e.updateNParams({ lockCursorToGrid: n !== "free", cursorSnapAll: n === "grid" }),
        n !== "free" && e.commitResonanceCursorY(e.nexusRefs.current.cursorY, { syncHud: !1 }));
    },
    onLockCursorToGridChange: (n) => {
      (e.updateNParams({ lockCursorToGrid: n }),
        n && e.commitResonanceCursorY(e.nexusRefs.current.cursorY, { syncHud: !1 }));
    },
    onQuantizeToggle: (n) => {
      (t(), e.updateNParams({ quantizeOn: n }));
    },
    onQuantizeBpmChange: (n) => e.setGridTempoBpm(n),
    setDroneVolume: e.setDroneVolume,
    onDroneTimbreChange: (n) => {
      (e.updateNParams({ droneTimbre: n }), e.applyRealtimeDroneOvertones(void 0, n));
    },
    updateTransientDriveSource: e.updateTransientDriveSource,
    onQuantizeGridChange: (n) => {
      (t(),
        (e.nexusRefs.current.nextAbsoluteStep = null),
        (e.waveCollisionQueueRef.current = []),
        (e.particleQuantizeSeenRef.current = []),
        e.setQuantizeGrid(n));
    },
    onQuantizeReferenceBarsChange: (n) => {
      (t(),
        (e.nexusRefs.current.nextAbsoluteStep = null),
        (e.waveCollisionQueueRef.current = []),
        (e.particleQuantizeSeenRef.current = []),
        e.setParticleQuantizeReferenceBars(n));
    },
    onGridTempoBpmChange: (n) => e.setGridTempoBpm(n),
    toggleMyzelEnabled: e.toggleMyzelEnabled,
    setMyzelStep16ths: e.setMyzelStep16ths,
    residentEnabled: e.installationFieldConfig.residentsEnabled,
    residentVolume: e.installationFieldConfig.residentVolume,
    residentSystem: e.installationFieldConfig.residentSystem,
    residentMode: e.installationFieldConfig.residentMode,
    onToggleResidentEnabled: e.toggleInstallResidents,
    onResidentVolumeChange: e.setInstallResidentVolumeLevel,
    onResidentSystemChange: e.setInstallResidentSystemValue,
    onResidentModeChange: e.setInstallResidentModeValue,
    onOpenInstallationRoom: e.openInstallationTopologyRoom
  };
}
function Jce(e) {
  const wave = {
    preset: e.waveSoundPreset,
    enabled: e.waveSoundEnabled,
    volume: e.waveSoundVolume
  };
  const changeWave = (field, setter, value) => {
    wave[field] = value;
    setter(value);
    __XenMetaSessions.scheduleWorkingCopy();
  };
  return {
    nParamsUI: e.nParamsUI,
    updateNParams: e.updateNParams,
    setParticleSystem: e.setParticleSystem,
    setChurchMode: e.setChurchMode,
    getSongParams: () => e.nexusParamsRef.current,
    getSongWave: () => ({ ...wave }),
    getSongDroneVolume: () => e.droneVolume,
    setSongDroneVolume: e.setDroneVolume,
    setWaveSoundPreset: (value) => changeWave("preset", e.setWaveSoundPreset, value),
    dronePresets: e.dronePresets,
    particlePresets: e.particlePresets,
    waveSoundPresets: e.waveSoundPresets,
    waveTimbreGradientPresets: e.waveTimbreGradientPresets,
    waveVolumeGradientPresets: e.waveVolumeGradientPresets,
    particleGradientPresets: e.particleGradientPresets,
    waveOvertoneModes: [...e.waveOvertoneModes],
    waveOvertoneArpRates: [...e.waveOvertoneArpRates],
    waveOvertoneArpPatterns: [...e.waveOvertoneArpPatterns],
    droneJiOvertones: e.droneJiOvertones,
    waveOvertoneMixPresets: [...e.waveOvertoneMixPresets],
    waveDecayPresets: e.waveDecayPresets,
    activeParticleNodes: e.activeParticleNodes,
    agentKeys: [...e.agentKeys],
    particleVolumeMax: e.particleVolumeMax,
    waveSoundPreset: e.waveSoundPreset,
    waveSoundEnabled: e.waveSoundEnabled,
    setWaveSoundEnabled: (value) => changeWave("enabled", e.setWaveSoundEnabled, value),
    waveSoundVolume: e.waveSoundVolume,
    setWaveSoundVolume: (value) => changeWave("volume", e.setWaveSoundVolume, value),
    holdTunePreviewRuntime: e.holdTunePreviewRuntime || {
      getContext: () => __XenHPM03LivePreviewBridge.current?.getContext?.(),
      ensureReady: () => __XenHPM03LivePreviewBridge.current?.ensureReady?.(),
      getDestination: (ctx, lane) =>
        __XenHPM03LivePreviewBridge.current?.getDestination?.(ctx, lane),
      sourceForLane: (lane) => __XenHPM03LivePreviewBridge.current?.sourceForLane?.(lane)
    },
    activeOvertoneMixer: e.activeOvertoneMixer ?? "waves",
    setActiveOvertoneMixer: (t) => e.setActiveOvertoneMixer(t),
    selectedWaveOvertonePreset: e.selectedWaveOvertonePreset,
    setSelectedWaveOvertonePreset: e.setSelectedWaveOvertonePreset,
    onDronePresetChange: (t) => {
      (e.setDronePreset(t),
        requestAnimationFrame(() => {
          const n = e.nexusParamsRef.current,
            r = n.droneJIOvertonesByPreset?.[t] ?? n.droneJIOvertones;
          e.applyRealtimeDroneOvertones(r, n.droneTimbre);
        }));
    },
    particleSampleProfileMode: e.nParamsUI.particleSampleProfileMode ?? "current_db_v2",
    onParticleSampleProfileModeChange: (t) => {
      e.updateNParams({ particleSampleProfileMode: t });
    },
    previewParticleSound: e.previewParticlePresetSelection,
    previewWaveSound: e.previewWavePresetSelection,
    onParticlePresetChange: (t) => {
      if (typeof __xenChooseParticleSource === "function")
        __xenChooseParticleSource(t, {
          setNParams: e.updateNParams,
          preview: e.previewParticlePresetSelection
        });
      else {
        (e.updateNParams({ particlePreset: t }), e.previewParticlePresetSelection(t));
      }
    },
    onWaveSoundPresetChange: (t) => {
      (changeWave("preset", e.setWaveSoundPreset, t), e.previewWavePresetSelection(t));
    },
    onApplyWaveOvertonePreset: (t) => e.applyWaveOvertonePreset(t),
    onSetWaveOvertone: e.setWaveOvertone,
    onSetDroneOvertone: (t, n) => {
      (e.setDroneOvertone(t, n),
        e.applyRealtimeDroneOvertones({ ...e.nexusParamsRef.current.droneJIOvertones, [t]: n }));
    },
    onToggleNexusAgent: e.toggleNexusAgent,
    onSetAllNexusAgents: e.setAllNexusAgents,
    onHotkeyModeChange: (t) => e.updateNParams({ resonanceHotkeyMode: t }),
    onSetNexusAgentVolume: e.setNexusAgentVolume,
    hexToRgba: e.hexToRgba
  };
}
function Zce(e) {
  return {
    nParamsUI: e.nParamsUI,
    updateNParams: e.updateNParams,
    metronomePulse: e.metronomePulse,
    onOpenTempWorkspace: () => e.enterArenaWorkspace(3),
    exportedDrumConfigs: e.exportedDrumConfigs,
    selectedExportedDrumConfig: e.selectedExportedDrumConfig,
    renameSelectedDrumConfig: () => {
      e.renameSelectedDrumConfig();
    },
    removeSelectedDrumConfig: () => {
      e.removeSelectedDrumConfig();
    },
    drumPatterns: e.drumPatterns,
    drumKits: e.drumKits,
    bassPatterns: e.bassPatterns,
    bassPreviewContext: e.bassPreviewContext,
    materialLoopPanelProps: e.materialLoopPanelProps
  };
}
const eue = null,
  tue = null,
  z4 = P.lazy(() =>
    new Promise((__r) => window.requestAnimationFrame(() => window.setTimeout(__r, 80)))
      .then(() => yy(() => Promise.resolve().then(() => qWe), void 0, import.meta.url))
      .then((e) => ({ default: e.Level3LabRoom }))
  );
function nue(e) {
  const __xenForgeWasOpened = P.useRef(e.room === "L3LAB");
  const [__xenPendingForgeIntent, __xenSetPendingForgeIntent] = P.useState(null);
  if (e.room === "L3LAB") __xenForgeWasOpened.current = true;
  P.useEffect(() => {
    const jump = (event) => {
      const room = event.detail?.room;
      if (room !== "L3LAB" && room !== "MULTITRACK" && room !== "RESONANCE") return;
      e.setRoom(room);
      if (room === "L3LAB")
        window.dispatchEvent(new Event("xensonar:open-carrier-integral-editor"));
    };
    window.addEventListener("xensonar:multitrack:roundtrip-navigate", jump);
    return () => window.removeEventListener("xensonar:multitrack:roundtrip-navigate", jump);
  }, [e.setRoom]);
  P.useEffect(() => {
    const intents = [
      ["xensonar:open-canonical-melodic-loop", "canonical", "melodic"],
      ["xensonar:open-synthetic-forge-drum-machine", "canonical", "drums"],
      ["xensonar:nodal-open-melodic", "canonical", "melodic"],
      ["xensonar:open-carrier-integral-editor", "experimental", null]
    ];
    const handlers = intents.map(([event, mode, view]) => {
      const handler = (event) => {
        // Only Wheel discovery asks the main-room host to navigate to Forge.
        // Other callers of this established event retain their prior behavior.
        if (
          [
            "wheel-melodic-discovery",
            "meta-melodic-project",
            "meta-melodic-derived",
            "meta-edit-field"
          ].includes(event.detail?.source)
        ) {
          if (typeof e.setRoom !== "function") {
            console.error("[xensonar][wheel] Missing room navigator");
            return;
          }
          e.setRoom("L3LAB");
        }
        if (window.__XenForgeBridgeReady) return;
        __xenForgeWasOpened.current = true;
        __xenSetPendingForgeIntent({ mode, view, token: performance.now() });
      };
      window.addEventListener(event, handler);
      return [event, handler];
    });
    return () => {
      for (const [event, handler] of handlers) window.removeEventListener(event, handler);
    };
  }, [e.setRoom]);
  return u.jsxs("main", {
    className: "flex-1 p-6 relative",
    children: [
      u.jsx(Poe, {
        room: e.room,
        mainRoomProps: e.mainRoomProps,
        topologyPanelProps: e.topologyPanelProps,
        xenpolarRoomProps: e.xenpolarRoomProps,
        irrlichtArenaPanelProps: e.irrlichtArenaPanelProps
      }),
      e.room === "RESONANCE" && u.jsx(Noe, { ...e.resonanceStatusStripProps }),
      u.jsxs("div", {
        "data-xensonar-global-manager-window-host": "true",
        children: [
          u.jsx(Bce, { ...e.resonanceGrooveBassPanelProps }),
          u.jsx(__XenGridWorkbenchHost, { ...e.resonanceControlCorePanelProps })
        ]
      }),
      Xce(e.room) &&
        u.jsxs(u.Fragment, {
          children: [
            u.jsxs("div", {
              className: "xen-mainroom-shell max-w-6xl mx-auto space-y-4",
              children: [
                u.jsx(Ioe, {
                  ...e.recordingMarkerSideRailsProps,
                  soundPaletteProps: e.resonanceSoundPalettePanelProps
                }),
                /* UI-LIQUID-01: play surface + Mixing Desk share one split container (same tree in both docks, no canvas remount) */ u.jsx(
                  __XenStageSplit,
                  {
                    stage: u.jsx(Oce, { ...e.resonanceStagePanelProps }),
                    desk:
                      typeof window !== "undefined" && window.__XenDjStage
                        ? u.jsx(window.__XenDjStage.Stage, {
                            params: e.resonanceControlCorePanelProps.nParamsUI,
                            update: e.resonanceControlCorePanelProps.updateNParams,
                            bpm: e.resonanceControlCorePanelProps.gridTempoBpm
                          })
                        : null
                  }
                ),
                u.jsx(Rie, {
                  ...e.resonanceControlCorePanelProps,
                  onDronePresetChange: e.resonanceSoundPalettePanelProps.onDronePresetChange
                }),
                u.jsx(fse, { ...e.resonanceSoundPalettePanelProps }),
                u.jsx(Lie, { ...e.resonanceParallelEffectsPanelProps }),
                u.jsx(Iie, { ...e.recordingTakePanelProps }),
                u.jsx(Foe, {}),
                eue,
                tue
              ]
            })
          ]
        }),
      e.room === "COMMONS" && u.jsx(Wae, { ...e.auxiliaryRoomProps.commonsRoomProps }),
      z4 &&
        __xenForgeWasOpened.current &&
        u.jsx("div", {
          className: e.room === "L3LAB" ? void 0 : "sr-only pointer-events-none",
          "aria-hidden": e.room === "L3LAB" ? void 0 : !0,
          "data-package-station-keepalive": e.room === "L3LAB" ? void 0 : "true",
          inert:
            e.room === "L3LAB"
              ? void 0
              : !0 /* FORGE-SLEEP-01: parked = not focusable, not clickable */,
          "data-xen-forge-room": "true",
          children: u.jsx(P.Suspense, {
            fallback:
              e.room === "L3LAB"
                ? u.jsx("div", {
                    className: "p-6 text-sm text-neutral-500",
                    children: "Loading Material Forge …"
                  })
                : null,
            children: u.jsx(z4, {
              ...e.auxiliaryRoomProps.level3LabRoomProps,
              __xenFirstForgeIntent: __xenPendingForgeIntent
            })
          })
        })
    ]
  });
}
