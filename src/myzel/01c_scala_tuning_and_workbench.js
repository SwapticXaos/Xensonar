function __xenScalaCents(/** @type {string} */ token) {
  const t = String(token || "").trim();
  if (!t) throw Error("empty pitch");
  if (t.includes(".")) {
    const c = Number(t);
    if (!Number.isFinite(c)) throw Error('bad cents value "' + t + '"');
    return c;
  }
  const m = /^(\d+)(?:\/(\d+))?$/.exec(t);
  if (!m) throw Error('bad pitch "' + t + '"');
  const a = Number(m[1]),
    b = Number(m[2] || 1);
  if (!(a > 0 && b > 0)) throw Error('bad ratio "' + t + '"');
  return 1200 * Math.log2(a / b);
}
function __xenScalaParse(/** @type {string} */ text, /** @type {string} */ fileName) {
  const lines = String(text || "")
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((l) => !/^\s*!/.test(l));
  if (lines.length < 2) throw Error("Not a Scala file: description and note count are missing.");
  const description = lines[0].trim(),
    count = parseInt(lines[1].trim(), 10);
  if (!(count >= 1)) throw Error("Not a Scala file: the note count is missing.");
  const pitches = [],
    toks = [];
  for (let i = 2; i < lines.length && pitches.length < count; i++) {
    const tok = lines[i].trim().split(/\s+/)[0];
    if (!tok) continue;
    pitches.push(__xenScalaCents(tok));
    toks.push(tok);
  }
  if (pitches.length < count)
    throw Error("The file lists " + count + " notes but contains " + pitches.length + ".");
  const period = pitches[pitches.length - 1];
  if (!(period > 0)) throw Error("The last pitch (the period) must be above 1/1.");
  const steps = [0, ...pitches.slice(0, -1).filter((c) => c > 0 && c < period)].sort(
    (a, b) => a - b
  );
  const base = String(fileName || "")
    .replace(/\.scl$/i, "")
    .trim();
  const stepRatios = {};
  toks.forEach((tok, i) => {
    const m = /^(\d+)(?:\/(\d+))?$/.exec(tok);
    if (!m || i === toks.length - 1) return;
    const c = pitches[i];
    if (!(c > 0 && c < period)) return;
    let a = Number(m[1]),
      b = Number(m[2] || 1);
    const g = (/** @type {number} */ x, /** @type {number} */ y) => (y ? g(y, x % y) : x),
      d = g(a, b);
    a /= d;
    b /= d;
    if (a <= 9e15 && b <= 9e15) stepRatios[(Math.round(c * 10) / 10).toFixed(1)] = a + "/" + b;
  });
  return {
    label: (base || description || "Scala tuning").slice(0, 60),
    description,
    periodCents: period,
    stepCents: steps,
    stepRatios,
    ignored: count - 1 - (steps.length - 1)
  };
}
function __xenScalaImport(/** @type {string} */ text, /** @type {string} */ fileName) {
  const q = __xenScalaParse(text, fileName),
    tritave = Math.abs(q.periodCents - 1200 * Math.log2(3)) < 0.5;
  const allRatio =
    q.stepCents.length > 1 &&
    q.stepCents.slice(1).every((c) => q.stepRatios[(Math.round(c * 10) / 10).toFixed(1)]);
  const id = LJ({
    id: Voe(),
    label: q.label,
    family: allRatio ? "cji" : tritave ? "cdt" : "cdo",
    periodFamily: tritave ? "tritave" : "octave",
    divisionKind: allRatio ? "ratio" : "custom",
    steps: q.stepCents.length,
    defaultModePolicy: "church_projection",
    hotkeyCycleEligible: !0,
    description: "Scala · " + (q.description || q.label) + " · " + q.periodCents.toFixed(1) + "c",
    periodCents: q.periodCents,
    stepCents: q.stepCents,
    stepRatios: q.stepRatios,
    updatedAt: Date.now()
  });
  if (!id) throw Error("The Grid library refused this tuning.");
  return { id, ...q };
}
function __xenScalaWrite(id) {
  const def = hc(id);
  if (!def) throw Error("Unknown grid " + id);
  const period = vF(id),
    eps = 1e-4;
  const steps = Kp(id)
    .map(Number)
    .filter((c) => Number.isFinite(c) && c > eps && c < period - eps)
    .sort((a, b) => a - b);
  const ratio = (/** @type {number} */ c) => {
    if (id !== "ji")
      return def.stepRatios ? def.stepRatios[(Math.round(c * 10) / 10).toFixed(1)] || null : null;
    const r = fc.find((x) => Math.abs(x.cents - c) < 0.05);
    return r && /^\d+\/\d+$/.test(r.label) ? r.label : null;
  };
  const per =
    Math.abs(period - 1200) < 1e-6
      ? "2/1"
      : Math.abs(period - 1200 * Math.log2(3)) < 0.05
        ? "3/1"
        : period.toFixed(5);
  const name =
    String(def.label || id)
      .replace(/[^\w.\- ]+/g, "_")
      .trim() || "grid";
  return {
    fileName: name + ".scl",
    text: [
      "! " + name + ".scl",
      "!",
      (def.label || id) + " · exported from XenSonar",
      " " + (steps.length + 1),
      "!",
      ...steps.map((c) => " " + (ratio(c) || c.toFixed(5))),
      " " + per,
      ""
    ].join("\n")
  };
}
function __xenScalaDownload(id) {
  const o = __xenScalaWrite(id),
    url = URL.createObjectURL(new Blob([o.text], { type: "text/plain" })),
    a = document.createElement("a");
  a.href = url;
  a.download = o.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return o.fileName;
}
async function Zoe(e) {
  if (/\.scl$/i.test(e.file?.name || "")) {
    const q = __xenScalaImport(await e.file.text(), e.file.name);
    return {
      mode: "append",
      nextSelectedTuning: q.id,
      statusMessage:
        q.label +
        " imported from Scala: " +
        q.stepCents.length +
        " steps, period " +
        q.periodCents.toFixed(1) +
        " c" +
        (q.ignored > 0 ? " (" + q.ignored + " pitch(es) outside the period ignored)" : "") +
        ". It is in the library; drag it into the active rack to play it."
    };
  }
  const t = Uoe(await e.file.text()),
    n = Q6({
      payload: {
        selectedTuning: t.selectedTuning,
        activeRack: t.activeRack,
        customTunings: t.customTunings
      },
      mode: e.mode,
      fallbackCurrentTuning: e.fallbackCurrentTuning
    });
  __XenBassGrid.importExtensions(t.bassGridExtensions, n.idRemap, e.mode);
  return { archive: t, ...n };
}
function Cw(e = {}) {
  const t = P.useRef(new Map()),
    n = P.useRef(null),
    r = P.useCallback((/** @type {string} */ p, f) => {
      f ? t.current.set(p, f) : t.current.delete(p);
    }, []),
    a = P.useCallback((p) => {
      n.current = {
        draggedId: p.draggedId,
        originVisibleIds: p.originVisibleIds.filter((f, b, g) => f && g.indexOf(f) === b),
        previewTarget: null,
        payload: p.payload
      };
    }, []),
    o = P.useCallback(() => {
      n.current = null;
    }, []),
    i = P.useCallback(() => n.current, []),
    s = P.useCallback(
      (p) => {
        const f = n.current;
        return !p ||
          !f ||
          !f.originVisibleIds.includes(p.entryId) ||
          (e.isSelfSwapTarget
            ? e.isSelfSwapTarget(p, f)
            : p.operation === "swap" && p.entryId === f.draggedId)
          ? null
          : p;
      },
      [e]
    ),
    l = P.useCallback(
      (/** @type {Xen.ClientPoint | Xen.MouseInput} */ p) => {
        const g = (n.current?.originVisibleIds ?? Array.from(t.current.keys()))
          .map((y) => {
            const /** @type {HTMLElement} */ x = t.current.get(y);
            if (!x) return null;
            const A = x.getBoundingClientRect();
            return { id: y, top: A.top, bottom: A.bottom };
          })
          .filter((y) => !!y);
        return s(zoe({ pointerY: p.clientY, rows: g }));
      },
      [s]
    ),
    c = P.useCallback(
      (/** @type {Xen.MouseInput | Xen.ClientPoint} */ p) => {
        const f = n.current;
        if (!f) return null;
        const b = l(p);
        return (b && (f.previewTarget = b), b);
      },
      [l]
    ),
    d = P.useCallback(() => {
      const p = n.current;
      return s(p?.previewTarget ?? null);
    }, [s]);
  return {
    beginDrag: a,
    clearDrag: o,
    getDropTarget: d,
    getSession: i,
    registerRow: r,
    updatePreviewFromDragEvent: c
  };
}
function eie(e) {
  const {
      open: t,
      currentTuning: n,
      activeRack: r,
      editor: a,
      draftClassification: o,
      onRackChange: i,
      onActivateTuning: s,
      onMessage: l,
      loadTuning: c,
      markSaved: d
    } = e,
    [p, f] = P.useState(n),
    [b, g] = P.useState(null),
    [y, x] = P.useState(""),
    [A, M] = P.useState(null),
    [v, w] = P.useState(0),
    R = P.useRef(null),
    k = P.useRef(null),
    I = P.useRef("merge"),
    E = Cw();
  P.useEffect(() => {
    t && (f(n), g(null), x(""));
  }, [t, n]);
  P.useEffect(() => {
    const onNativeOrder = () => w((v) => v + 1);
    window.addEventListener("xensonar:grid-tuning-library-updated", onNativeOrder);
    return () => window.removeEventListener("xensonar:grid-tuning-library-updated", onNativeOrder);
  }, []);
  const F = P.useMemo(() => cj(), [v]);
  P.useEffect(() => {
    t && R.current?.scrollIntoView({ block: "nearest" });
  }, [t, p, v]);
  const L = P.useMemo(() => Array.from({ length: wA }, (Q, ne) => r[ne] ?? null), [r]),
    B = Mw(
      y,
      L.map((Q, ne) => ({ id: String(ne), title: Q ? ti(F, Q) : `Slot ${ne + 1} empty` })),
      b?.source === "rack" ? String(b.fromIndex) : void 0
    ),
    O = new Set(B && B.operation !== "swap" ? B.highlightedEntryIds : []),
    T = (Q) => {
      i(Q.filter((ne) => !!ne));
    },
    _ = (/** @type {number} */ Q, ne, ee = b) => {
      if (!ee) return;
      const ie = [...L],
        de = ie.findIndex((oe) => oe === ee.tuning);
      if (ee.source === "rack") {
        const oe = ie[ee.fromIndex] ?? null;
        if (!oe) return;
        if (ne === "swap") {
          const ue = ie[Q] ?? null;
          ((ie[ee.fromIndex] = ue), (ie[Q] = oe));
        } else {
          ie.splice(ee.fromIndex, 1);
          const ue = ne === "insert-before" ? Q : Q + 1,
            fe = ue > ee.fromIndex ? Math.max(0, ue - 1) : ue;
          ie.splice(Math.max(0, Math.min(ie.length, fe)), 0, oe);
        }
        (T(ie), l(`Active rack reordered: ${ti(F, oe)}.`));
        return;
      }
      if (de >= 0) {
        l(`${ti(F, ee.tuning)} is already in the active rack.`);
        return;
      }
      if (ne === "insert-before" || ne === "insert-after") {
        const oe = ne === "insert-before" ? Q : Q + 1;
        (ie.splice(Math.max(0, Math.min(ie.length, oe)), 0, ee.tuning), ie.splice(wA));
      } else ie[Q] = ee.tuning;
      (T(ie), l(`${ti(F, ee.tuning)} loaded into slot ${Q + 1}.`));
    },
    G = (/** @type {Xen.MouseInput} */ Q, showHud = true) => {
      const ne = E.updatePreviewFromDragEvent(Q);
      ne &&
        (Q.preventDefault(),
        showHud && M({ x: Q.clientX, y: Q.clientY }),
        x(Hy(ne.operation, ne.entryId)));
    },
    j = (/** @type {Xen.FieldInput} */ Q) => {
      const ne = E.getSession();
      if (!ne) return;
      const ee = E.getDropTarget();
      (Q.preventDefault(),
        ee && _(Number(ee.entryId), ee.operation, ne.payload),
        E.clearDrag(),
        g(null),
        x(""),
        M(null));
    },
    N = () => {
      (E.clearDrag(), g(null), x(""), M(null));
    },
    W = (/** @type {Xen.DragInput} */ Q, ne, /** @type {number} */ ee) => {
      Q0(Q.dataTransfer);
      const ie = { source: "rack", tuning: ne, fromIndex: ee };
      (E.beginDrag({
        draggedId: String(ee),
        originVisibleIds: L.map((de, oe) => String(oe)),
        payload: ie
      }),
        g(ie));
    },
    V = (/** @type {Xen.DragInput} */ Q, /** @type {string} */ ne) => {
      Q0(Q.dataTransfer);
      const ee = { source: "library", tuning: ne };
      (E.beginDrag({
        draggedId: `library:${ne}`,
        originVisibleIds: L.map((ie, de) => String(de)),
        payload: ee
      }),
        g(ee));
    },
    U = (/** @type {number} */ Q) => {
      const ne = L[Q];
      if (!ne) return;
      const ee = [...L];
      (ee.splice(Q, 1),
        ee.push(null),
        T(ee),
        l(`${ti(F, ne)} removed from the active rack. It remains available in the library.`));
    },
    H = (/** @type {number} */ Q, /** @type {number} */ ne) => {
      const ee = Q + ne;
      if (ee < 0 || ee >= wA) return;
      const ie = [...L],
        de = ie[Q];
      ((ie[Q] = ie[ee] ?? null), (ie[ee] = de ?? null), T(ie));
    },
    q = (Q) => {
      (w((v) => v + 1), f(Q), c(Q), s(Q));
    },
    K = (/** @type {string} */ Q) => {
      (w((v) => v + 1), f(Q), c(Q));
    },
    Y = () => {
      const Q = a.editingCustomId ?? Voe(),
        ne = a.name.trim() || qx(a.periodFamily, a.periodCents, a.stepCents, a.jiTrackedCents),
        ee = LJ({
          id: Q,
          label: ne,
          family: o.family,
          periodFamily: a.periodFamily,
          divisionKind: o.divisionKind,
          steps: a.stepCents.length,
          defaultModePolicy: "church_projection",
          hotkeyCycleEligible: !0,
          description: `${o.label} · ${a.periodFamily === "tritave" ? "Tritave" : "Octave"} · ${a.periodCents.toFixed(1)}c`,
          periodCents: a.periodCents,
          stepCents: a.stepCents,
          stepRatios: __xenStepRatios(a.stepCents, a.jiTrackedCents),
          updatedAt: Date.now()
        });
      if (!ee) {
        l("Grid could not be saved.");
        return;
      }
      (w((ie) => ie + 1),
        f(ee),
        d(ee, ne),
        l(
          `${ne} saved. The grid is now in the library and is added to the active rack only via drag and drop.`
        ));
    },
    J = async (/** @type {string} */ Q) => {
      if (!oT(Q)) return;
      try {
        if (!(await __xenDeleteLibraryEntry({ kind: "grid", id: Q, name: ti(F, Q) }, () => BJ(Q))))
          return;
      } catch (error) {
        l(error.message);
        return;
      }
      const ne = L.map((de) => (de === Q ? null : de)),
        ee = ne.find((de) => !!de) ?? "12edo";
      (r.includes(Q) && T(ne), w((de) => de + 1));
      const ie = n === Q ? ee : (r[0] ?? n);
      (f(ie), c(ie), n === Q && s(ie), l("Custom grid deleted from the library."));
    },
    Z = (/** @type {string} */ Q) => {
      ((I.current = Q), k.current?.click());
    },
    te = async (/** @type {import('../ts/runtime/react').UiFieldEvent<HTMLInputElement>} */ Q) => {
      const ne = Q.target.files?.[0];
      if (((Q.target.value = ""), !!ne))
        try {
          const ee = /** @type {any} */ (await Zoe({ file: ne, mode: I.current, fallbackCurrentTuning: n }));
          (w((ie) => ie + 1),
            ee.mode === "replace"
              ? (i(ee.nextRack),
                f(ee.nextSelectedTuning),
                c(ee.nextSelectedTuning),
                s(ee.nextSelectedTuning))
              : ee.nextSelectedTuning && (f(ee.nextSelectedTuning), c(ee.nextSelectedTuning)),
            l(ee.statusMessage));
        } catch (ee) {
          (console.error("[xensonar][grid-library][import]", ee),
            l(
              (/\.scl$/i.test(ne.name || "") ? "Scala file" : "Grid package") +
                " could not be loaded" +
                (ee instanceof Error ? ": " + ee.message : ".")
            ));
        }
    },
    X = async () => {
      const { statusMessage: Q } = await Joe({
        currentTuning: p,
        activeRack: r,
        label: "Grid Library"
      });
      l(Q);
    };
  return {
    selectedTuning: p,
    setSelectedTuning: f,
    dragPayload: b,
    rackDropTarget: y,
    dragHud: A,
    libraryOptions: F,
    activeRackSlots: L,
    selectedLibraryEntryRef: R,
    gridLibraryImportInputRef: k,
    rackDropPreview: B,
    rackInsertNeighborIds: O,
    registerRackRow: E.registerRow,
    handleRackDragOver: G,
    handleRackDrop: j,
    beginRackDrag: W,
    beginLibraryDrag: V,
    endDrag: N,
    handleRemoveFromRack: U,
    handleMoveRackEntry: H,
    selectRackTuning: q,
    selectLibraryTuning: K,
    handleSaveDraft: Y,
    handleDeleteCustom: J,
    requestGridLibraryImport: Z,
    handleGridLibraryImportInput: te,
    handleExportGridLibraryArchive: X
  };
}
/** A field one types into: space, arrows, Home and End belong to it. */
const __xenTypesText = (/** @type {any} */ target) =>
  target?.tagName === "SELECT" || (target?.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(target.type));
function U6({
  open: e,
  currentTuning: t,
  currentMode: _cm,
  currentRootHz: _cr,
  activeRack: n,
  onClose: r,
  onRackChange: a,
  onActivateTuning: o,
  onResetRack: i,
  onUseInMelodicLoop: s
}) {
  /* GRID-MODES-01: tabs Tunings | Modes */ const [__wbTab, __setWbTab] = P.useState("tunings"),
    [__wbRev, __setWbRev] = P.useState(0);
  P.useEffect(() => {
    if (!e) return;
    const bump = () => __setWbRev((v) => v + 1),
      off =
        typeof __NodalBallGrid !== "undefined" && __NodalBallGrid.subscribe
          ? __NodalBallGrid.subscribe(bump)
          : null;
    if (typeof window !== "undefined") window.addEventListener("xensonar:grid-modes-changed", bump);
    return () => {
      off?.();
      if (typeof window !== "undefined")
        window.removeEventListener("xensonar:grid-modes-changed", bump);
    };
  }, [e]);
  const [l, c] = P.useState(""),
    d = Woe({ open: e, currentTuning: t, onMessage: c }),
    {
      editor: p,
      setEditor: f,
      selectedMarkerIndex: b,
      setSelectedMarkerIndex: g,
      centInput: y,
      setCentInput: x,
      jiMenuOpen: A,
      setJiMenuOpen: M,
      workbenchRef: v,
      draftClassification: w,
      workbenchMarkers: R,
      jiMenuStates: k,
      trackedJiCount: I,
      rebuildEqualDraft: E,
      updateSelectedMarker: F,
      toggleJiInterval: L,
      ratioText: __rt,
      setRatioText: __srt,
      addRatioInterval: __ar,
      beginMarkerDrag: B,
      markSaved: O,
      loadTuning: T
    } = d;
  (P.useEffect(() => {
    e && c("");
  }, [e, t]),
    P.useEffect(() => {
      if (!e) return;
      const se = document.body.style.overflow,
        xe = (/** @type {Xen.KeyInput} */ Be) => {
          Be.key !== "Escape" &&
            !__xenTypesText(Be.target) &&
            [
              "ArrowUp",
              "ArrowDown",
              "ArrowLeft",
              "ArrowRight",
              "PageUp",
              "PageDown",
              "Home",
              "End",
              " "
            ].includes(Be.key) &&
            Be.preventDefault();
        };
      return (
        (document.body.style.overflow = "hidden"),
        window.addEventListener("keydown", xe, !0),
        () => {
          ((document.body.style.overflow = se), window.removeEventListener("keydown", xe, !0));
        }
      );
    }, [e]));
  const _ = eie({
      open: e,
      currentTuning: t,
      activeRack: n,
      editor: p,
      draftClassification: w,
      onRackChange: a,
      onActivateTuning: o,
      onMessage: c,
      loadTuning: T,
      markSaved: O
    }),
    {
      selectedTuning: G,
      setSelectedTuning: j,
      dragPayload: N,
      rackDropTarget: W,
      dragHud: V,
      libraryOptions: U,
      activeRackSlots: H,
      selectedLibraryEntryRef: q,
      gridLibraryImportInputRef: K,
      rackDropPreview: Y,
      rackInsertNeighborIds: J,
      registerRackRow: Z,
      handleRackDragOver: te,
      handleRackDrop: X,
      beginRackDrag: Q,
      beginLibraryDrag: ne,
      endDrag: ee,
      handleRemoveFromRack: ie,
      handleMoveRackEntry: de,
      selectRackTuning: oe,
      selectLibraryTuning: ue,
      handleSaveDraft: fe,
      handleDeleteCustom: he,
      requestGridLibraryImport: re,
      handleGridLibraryImportInput: le,
      handleExportGridLibraryArchive: Ae
    } = _;
  __useQuickActive("grid", t, ti(U, t), e, r);
  if (!e) return null;
  const ce = Y?.label ?? "",
    ge = Y?.targetLine ?? "",
    Ce = N ? ti(U, N.tuning) : "",
    Re = N?.source === "rack" ? `Slot ${N.fromIndex + 1}` : N ? "from Library" : "";
  const __liveSnap =
      typeof globalThis !== "undefined" && globalThis.__XenLiveGrid?.snapshot
        ? globalThis.__XenLiveGrid.snapshot()
        : null,
    __actTuningLabel = __liveSnap?.tuningLabel || ti(U, t) || String(t || ""),
    __actModeLabel =
      __liveSnap?.modeLabel ||
      (() => {
        try {
          return ti(Ka(t), _cm || "chromatic");
        } catch {
          return String(_cm || "Chromatic");
        }
      })(),
    __actStepsTxt =
      __liveSnap && __liveSnap.steps?.length
        ? ` (${__liveSnap.allowed.length}/${__liveSnap.steps.length})`
        : "",
    __actRootHz =
      Number.isFinite(__liveSnap?.rootHz) && /** @type {NonNullable<typeof __liveSnap>} */ (__liveSnap).rootHz > 0
        ? /** @type {NonNullable<typeof __liveSnap>} */ (__liveSnap).rootHz
        : Number.isFinite(_cr) && _cr > 0
          ? _cr
          : null,
    __actRootTxt = __actRootHz
      ? `${(Math.round(__actRootHz * 10) / 10).toFixed(1).replace(/\.0$/, "")} Hz`
      : "—";
  const __wbDialog = u.jsxs("div", {
    "data-xen-header-menu": "grid",
    tabIndex: -1,
    className:
      "fixed inset-0 z-[160] flex items-start justify-center overflow-hidden bg-black/70 px-4 pb-4 pt-4 sm:pt-6",
    style: { zIndex: 2000 },
    onClick: r,
    onKeyDownCapture: (/** @type {Xen.KeyInput} */ se) => {
      if ((se.stopPropagation(), se.key === "Escape")) {
        (se.preventDefault(), r());
        return;
      }
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "PageUp",
        "PageDown",
        "Home",
        "End",
        " "
      ].includes(se.key) && !__xenTypesText(se.target) && se.preventDefault();
    },
    children: [
      u.jsx(Rw, {
        state: V,
        label: ce,
        title: ge,
        sourceTitle: Ce,
        sourceSubtitle: Re,
        tone: "fuchsia"
      }),
      u.jsxs("div", {
        className:
          "flex max-h-[calc(100vh-2rem)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-fuchsia-800/70 bg-neutral-950 p-4 text-[11px] shadow-2xl shadow-black/60",
        onClick: (se) => se.stopPropagation(),
        children: [
          u.jsxs("div", {
            className: "flex items-start justify-between gap-3",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsxs("div", {
                    className: "flex flex-wrap items-center gap-2",
                    children: [
                      u.jsx("div", {
                        className: "text-[10px] uppercase tracking-[0.3em] text-fuchsia-300/80",
                        children: "🪜 Grid Workbench"
                      }),
                      u.jsxs("div", {
                        "data-xen-wb-active-summary": "true",
                        className:
                          "inline-flex flex-wrap items-center gap-2 rounded border border-fuchsia-500 bg-fuchsia-950/40 px-2.5 py-1 text-xs font-semibold text-fuchsia-50",
                        title: "Currently active Grid combination: Tuning · Mode · Root",
                        children: [
                          u.jsx("span", {
                            className: "text-[10px] uppercase tracking-[0.2em] text-fuchsia-300/80",
                            children: "Active"
                          }),
                          u.jsx("span", {
                            "data-xen-wb-active-tuning": "true",
                            className: "text-fuchsia-50",
                            children: __actTuningLabel
                          }),
                          u.jsx("span", { className: "text-fuchsia-300/60", children: "·" }),
                          u.jsx("span", {
                            "data-xen-wb-active-mode": "true",
                            className: "text-violet-200",
                            children: __actModeLabel + __actStepsTxt
                          }),
                          u.jsx("span", { className: "text-fuchsia-300/60", children: "·" }),
                          u.jsx("span", {
                            "data-xen-wb-active-root": "true",
                            className: "text-cyan-200",
                            children: "Root " + __actRootTxt
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-base font-semibold text-fuchsia-50",
                    children: "Active Cycling Rack, Tuning Library, and Period Workbench"
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-fuchsia-100/75",
                    children:
                      "Compact management window. The library scrolls internally; rack and workbench remain fixed in the window."
                  })
                ]
              }),
              u.jsxs("div", {
                className: "relative flex flex-col items-end gap-1 flex-shrink-0",
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: r,
                    className:
                      "rounded-full border border-fuchsia-800/70 px-3 py-1 text-base font-bold leading-none text-fuchsia-100 hover:bg-fuchsia-950/40",
                    children: "×"
                  }),
                  u.jsx(__XenBassGridEditor, { tuningId: G })
                ]
              })
            ]
          }),
          u.jsx("input", {
            ref: K,
            type: "file",
            accept: "application/json,.json,.scl",
            className: "hidden",
            onChange: (se) => {
              le(se);
            }
          }),
          u.jsx("div", {
            className: "mt-3 flex gap-2",
            role: "tablist",
            "aria-label": "Grid Workbench sections",
            children: [
              ["tunings", "Tunings"],
              ["modes", "Modes"],
              ["archive", "Scale Archive"]
            ].map(([k, l]) =>
              u.jsx(
                "button",
                {
                  type: "button",
                  role: "tab",
                  "aria-selected": __wbTab === k,
                  "data-xen-wb-tab": k,
                  onClick: () => __setWbTab(k),
                  className:
                    "rounded border px-3 py-1 text-[11px] uppercase tracking-[0.2em] " +
                    (__wbTab === k
                      ? "border-fuchsia-400/80 bg-fuchsia-900/40 text-fuchsia-50"
                      : "border-fuchsia-900/60 text-fuchsia-200/70 hover:bg-fuchsia-950/40"),
                  children: l
                },
                k
              )
            )
          }),
          __wbTab === "modes"
            ? u.jsx(XenModeWorkbench, { currentTuning: t })
            : __wbTab === "archive"
            ? u.jsx(__xenLoadChunk("scale-archive").Panel, { onImported: ue, onUse: oe, onClose: r, live: !s })
            : u.jsxs("div", {
                className:
                  "mt-4 grid min-h-0 flex-1 gap-4 overflow-hidden lg:grid-cols-[minmax(17rem,0.9fr)_minmax(18rem,1fr)_minmax(23rem,1.05fr)]",
                children: [
                  u.jsx("div", {
                    className: "min-h-0 space-y-3 overflow-y-auto pr-1",
                    onWheelCapture: (/** @type {Xen.FieldInput} */ se) => se.stopPropagation(),
                    children: u.jsxs("div", {
                      className: "rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                      children: [
                        u.jsxs("div", {
                          className: "mb-2 flex items-center justify-between gap-2",
                          children: [
                            u.jsxs("div", {
                              children: [
                                u.jsx("div", {
                                  className:
                                    "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                                  children: "Active Selection"
                                }),
                                u.jsx("div", {
                                  className: "text-[10px] leading-relaxed text-fuchsia-100/75",
                                  children:
                                    "Up to 11 slots. Nine are filled by default. Only this list is cycled."
                                })
                              ]
                            }),
                            u.jsxs("div", {
                              className: "flex items-center gap-2",
                              children: [
                                s
                                  ? u.jsx("button", {
                                      type: "button",
                                      onClick: () => {
                                        (s(G), c(`${ti(U, G)} is now used in Melodic Loop.`));
                                      },
                                      className:
                                        "rounded border border-violet-700/70 bg-violet-950/25 px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-violet-100 hover:bg-violet-900/30",
                                      children: "Use in Melodic Loop"
                                    })
                                  : null,
                                u.jsx("button", {
                                  type: "button",
                                  onClick: i,
                                  className:
                                    "rounded border border-fuchsia-800/70 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                  children: "Defaults"
                                })
                              ]
                            })
                          ]
                        }),
                        u.jsx("div", {
                          className: "grid grid-cols-1 gap-2",
                          "data-xen-sort-zone": "grid",
                          onDragOver: te,
                          onDrop: X,
                          children: H.map((se, xe) => {
                            const Be = se === t,
                              Ie = se === G,
                              Qe = PS(W),
                              Ne =
                                Qe?.operation === "swap" && Qe.entryId === String(xe) && N !== null,
                              Ue = J.has(String(xe)) && N !== null;
                            return u.jsx(
                              "div",
                              {
                                ref: (Ye) => {
                                  Z(String(xe), Ye);
                                },
                                className: "relative",
                                children: u.jsx("div", {
                                  className: `rounded-xl border px-3 py-2 ${se ? "bg-black/25" : "bg-black/10"} ${Ne ? "border-amber-400/80" : Ue ? "border-cyan-400/80" : N ? "border-fuchsia-700/70" : "border-neutral-800"}`,
                                  children: u.jsxs("div", {
                                    className: "flex items-start justify-between gap-3",
                                    children: [
                                      u.jsxs("button", {
                                        type: "button",
                                        ...__quickProps("grid", se ?? "", ti(U, se ?? ""), {
                                          zone: "grid",
                                          start: (Ye) => {
                                            if (se) Q(Ye, se, xe);
                                          },
                                          over: (Ye) => te(Ye, false),
                                          drop: X,
                                          end: ee,
                                          preview: () => (Y ? Y.label + " · " + Y.targetLine : "")
                                        }),
                                        onClick: () => {
                                          se && oe(se);
                                        },
                                        draggable: !!se,
                                        onDragStart: (Ye) => {
                                          se && Q(Ye, se, xe);
                                        },
                                        onDragEnd: ee,
                                        className: `min-w-0 flex-1 rounded-lg px-2 py-1 text-left ${se ? (Ie ? "bg-fuchsia-950/40 text-fuchsia-50" : "text-neutral-200 hover:bg-neutral-900/80") : "text-neutral-600"}`,
                                        children: [
                                          u.jsxs("div", {
                                            className:
                                              "text-[10px] uppercase tracking-[0.2em] text-neutral-500",
                                            children: ["Slot ", xe + 1]
                                          }),
                                          u.jsx("div", {
                                            className: `truncate font-semibold ${Be ? "text-cyan-200" : ""}`,
                                            children: se ? ti(U, se) : "empty"
                                          })
                                        ]
                                      }),
                                      se
                                        ? u.jsxs("div", {
                                            className: "flex shrink-0 items-center gap-1",
                                            children: [
                                              u.jsx("button", {
                                                type: "button",
                                                onClick: () => de(xe, -1),
                                                className:
                                                  "rounded border border-fuchsia-900/70 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                                children: "↑"
                                              }),
                                              u.jsx("button", {
                                                type: "button",
                                                onClick: () => de(xe, 1),
                                                className:
                                                  "rounded border border-fuchsia-900/70 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                                children: "↓"
                                              }),
                                              u.jsx("button", {
                                                type: "button",
                                                onClick: () => ie(xe),
                                                className:
                                                  "rounded border border-fuchsia-900/70 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                                children: "−"
                                              })
                                            ]
                                          })
                                        : u.jsx("div", {
                                            className:
                                              "shrink-0 rounded border border-dashed border-fuchsia-900/40 px-2 py-1 text-[10px] text-fuchsia-100/55",
                                            children: "Drop"
                                          })
                                    ]
                                  })
                                })
                              },
                              `slot-${xe}`
                            );
                          })
                        })
                      ]
                    })
                  }),
                  u.jsx("div", {
                    className: "flex min-h-0 flex-col",
                    children: u.jsxs("div", {
                      className:
                        "flex min-h-0 flex-1 flex-col rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                      children: [
                        u.jsxs("div", {
                          className: "mb-2 flex flex-wrap items-start justify-between gap-2",
                          children: [
                            u.jsxs("div", {
                              children: [
                                u.jsx("div", {
                                  className:
                                    "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                                  children: "Tuning Library"
                                }),
                                u.jsx("div", {
                                  className: "text-[10px] leading-relaxed text-fuchsia-100/75",
                                  children:
                                    "Custom grids are preserved here. Drag and drop them from here into the active rack."
                                })
                              ]
                            }),
                            u.jsx(Vj, {
                              compact: !0,
                              exportLabel: "Export Library Package",
                              replaceLabel: "Load Working Copy",
                              onExport: () => {
                                Ae();
                              },
                              onImport: re
                            }),
                            u.jsxs("div", {
                              className: "mt-1.5 flex flex-wrap justify-end gap-1.5",
                              "data-xen-scala": !0,
                              children: [
                                u.jsx("button", {
                                  type: "button",
                                  "data-xen-scala-import": !0,
                                  title:
                                    "Import a Scala .scl file as a custom grid (it lands in the library)",
                                  onClick: () => re("scala"),
                                  className:
                                    "rounded border border-fuchsia-700/70 px-2 py-1 text-[9px] uppercase tracking-[0.14em] text-fuchsia-100 hover:bg-fuchsia-950/30",
                                  children: "Import .scl"
                                }),
                                u.jsx("button", {
                                  type: "button",
                                  "data-xen-scala-export": !0,
                                  title: "Export the selected grid as a Scala .scl file",
                                  onClick: () => {
                                    try {
                                      c("Exported " + __xenScalaDownload(G) + ".");
                                    } catch (se) {
                                      c("Scala export failed: " + (se?.message || se));
                                    }
                                  },
                                  className:
                                    "rounded border border-fuchsia-700/70 px-2 py-1 text-[9px] uppercase tracking-[0.14em] text-fuchsia-100 hover:bg-fuchsia-950/30",
                                  children: "Export .scl"
                                })
                              ]
                            })
                          ]
                        }),
                        u.jsx("div", {
                          className: "min-h-0 flex-1 space-y-2 overflow-y-auto pr-1",
                          onWheelCapture: (/** @type {Xen.FieldInput} */ se) => se.stopPropagation(),
                          children: U.map((se) => {
                            const xe = hc(se.value),
                              Be = G === se.value,
                              Ie = oT(se.value);
                            return u.jsx(
                              "div",
                              {
                                ref: Be ? q : null,
                                draggable: !0,
                                onDragStart: (Qe) => {
                                  ne(Qe, se.value);
                                },
                                onDragEnd: ee,
                                className: `rounded-xl border px-3 py-2 ${Be ? "border-fuchsia-500 bg-fuchsia-950/40 text-fuchsia-50" : "border-neutral-800 bg-black/20 text-neutral-200 hover:bg-neutral-900/80"}`,
                                children: u.jsxs("div", {
                                  className: "flex items-start justify-between gap-3",
                                  children: [
                                    u.jsxs("button", {
                                      type: "button",
                                      ...__quickProps("grid", se.value, se.label, {
                                        zone: "grid",
                                        start: (Qe) => ne(Qe, se.value),
                                        over: (Ye) => te(Ye, false),
                                        drop: X,
                                        end: ee,
                                        preview: () => (Y ? Y.label + " · " + Y.targetLine : "")
                                      }),
                                      onClick: () => {
                                        ue(se.value);
                                      },
                                      className: "min-w-0 flex-1 text-left",
                                      children: [
                                        u.jsx("div", {
                                          className: "truncate font-semibold",
                                          children: [
                                            se.label,
                                            u.jsx(__QuickBadge, { kind: "grid", id: se.value })
                                          ]
                                        }),
                                        u.jsx("div", {
                                          className: "text-[10px] text-neutral-500",
                                          children: xe
                                            ? `${xe.family.toUpperCase()} · ${xe.periodFamily === "tritave" ? "Tritave" : "Octave"} · ${xe.steps} steps`
                                            : "Grid"
                                        })
                                      ]
                                    }),
                                    u.jsx("div", {
                                      className: "flex shrink-0 items-center gap-1",
                                      children: Ie
                                        ? u.jsx("button", {
                                            type: "button",
                                            onClick: () => he(se.value),
                                            className:
                                              "rounded border border-rose-900/70 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-rose-100 hover:bg-rose-950/40",
                                            children: "delete"
                                          })
                                        : null
                                    })
                                  ]
                                })
                              },
                              se.value
                            );
                          })
                        })
                      ]
                    })
                  }),
                  u.jsxs("div", {
                    className: "min-h-0 space-y-3 overflow-y-auto pr-1",
                    onWheelCapture: (/** @type {Xen.FieldInput} */ se) => se.stopPropagation(),
                    children: [
                      u.jsxs("div", {
                        className: "rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                        children: [
                          u.jsxs("div", {
                            className: "flex items-start justify-between gap-3",
                            children: [
                              u.jsxs("div", {
                                children: [
                                  u.jsx("div", {
                                    className:
                                      "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                                    children: "Period Workbench"
                                  }),
                                  u.jsx("div", {
                                    className:
                                      "mt-1 text-[10px] leading-relaxed text-fuchsia-100/75",
                                    children:
                                      "Edit a period, drag markers, fine-tune in cents, then save it to the library."
                                  })
                                ]
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => {
                                  (T("12edo"), j("12edo"));
                                },
                                className:
                                  "rounded border border-fuchsia-800/70 px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                children: "New"
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "mt-3 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
                            children: [
                              u.jsx("div", {
                                className: "space-y-3",
                                children: u.jsxs("div", {
                                  className: "grid grid-cols-2 gap-3",
                                  children: [
                                    u.jsxs("label", {
                                      className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                      children: [
                                        u.jsx("span", {
                                          className:
                                            "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                          children: "Period"
                                        }),
                                        u.jsx("button", {
                                          type: "button",
                                          onClick: () => E("octave", p.steps, dI.octave),
                                          className: `w-full rounded border px-3 py-2 ${p.periodFamily === "octave" ? "border-fuchsia-500 bg-fuchsia-950/40 text-fuchsia-50" : "border-fuchsia-900/50 text-fuchsia-100 hover:bg-fuchsia-950/30"}`,
                                          children: "Octave"
                                        })
                                      ]
                                    }),
                                    u.jsxs("label", {
                                      className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                      children: [
                                        u.jsx("span", {
                                          className:
                                            "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                          children: " "
                                        }),
                                        u.jsx("button", {
                                          type: "button",
                                          onClick: () => E("tritave", p.steps, dI.tritave),
                                          className: `w-full rounded border px-3 py-2 ${p.periodFamily === "tritave" ? "border-fuchsia-500 bg-fuchsia-950/40 text-fuchsia-50" : "border-fuchsia-900/50 text-fuchsia-100 hover:bg-fuchsia-950/30"}`,
                                          children: "Tritave"
                                        })
                                      ]
                                    }),
                                    u.jsxs("label", {
                                      className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                      children: [
                                        u.jsx("span", {
                                          className:
                                            "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                          children: "Total Cents"
                                        }),
                                        u.jsx("input", {
                                          type: "number",
                                          min: 400,
                                          max: 4e3,
                                          step: 0.1,
                                          value: p.periodCents,
                                          onChange: (se) =>
                                            f((xe) => ({
                                              ...xe,
                                              periodCents: Pi(
                                                clampNum(
                                                  Number(se.target.value) || xe.periodCents,
                                                  400,
                                                  4e3
                                                )
                                              )
                                            })),
                                          onBlur: () =>
                                            f((se) => ({
                                              ...se,
                                              periodCents: Pi(clampNum(se.periodCents, 400, 4e3))
                                            })),
                                          className:
                                            "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-1.5 text-sm text-fuchsia-50"
                                        })
                                      ]
                                    }),
                                    u.jsxs("div", {
                                      className:
                                        "relative space-y-1 text-[10px] text-fuchsia-100/80",
                                      children: [
                                        u.jsx("span", {
                                          className:
                                            "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                          children: " "
                                        }),
                                        u.jsx("button", {
                                          type: "button",
                                          onClick: () => M((se) => !se),
                                          className: `w-full rounded border px-3 py-1.5 ${A || I > 0 ? "border-emerald-500/60 bg-fuchsia-950/40 text-fuchsia-50" : "border-fuchsia-900/50 text-fuchsia-100 hover:bg-fuchsia-950/30"}`,
                                          children: "JI"
                                        }),
                                        A
                                          ? u.jsx("div", {
                                              className:
                                                "absolute left-0 top-full z-10 mt-1 w-[9.5rem] rounded border border-fuchsia-800/70 bg-[#12061f] p-2 shadow-xl shadow-black/50",
                                              children: u.jsx("div", {
                                                className:
                                                  "max-h-52 space-y-1 overflow-y-auto pr-1",
                                                children: aT.map((se) => {
                                                  const xe = k[se.label] ?? "idle";
                                                  return u.jsxs(
                                                    "button",
                                                    {
                                                      type: "button",
                                                      onClick: () => L(se.label, se.cents),
                                                      className: `block w-full rounded border px-2 py-1 text-left text-[10px] hover:bg-fuchsia-950/30 ${xe === "exact" ? "border-emerald-500/50 text-emerald-300" : xe === "shifted" ? "border-amber-500/50 text-amber-300" : "border-fuchsia-900/50 text-fuchsia-100"}`,
                                                      children: [
                                                        u.jsx("div", {
                                                          className: "font-medium",
                                                          children: [
                                                            se.label,
                                                            u.jsx(__QuickBadge, {
                                                              kind: "grid",
                                                              id: se.value
                                                            })
                                                          ]
                                                        }),
                                                        u.jsxs("div", {
                                                          className: "text-[9px] opacity-75",
                                                          children: [se.cents.toFixed(1), "c"]
                                                        })
                                                      ]
                                                    },
                                                    se.label
                                                  );
                                                })
                                              })
                                            })
                                          : null
                                      ]
                                    })
                                  ]
                                })
                              }),
                              u.jsxs("div", {
                                className: "space-y-3",
                                children: [
                                  u.jsxs("label", {
                                    className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                    children: [
                                      u.jsx("span", {
                                        className:
                                          "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                        children: "Pitch Steps"
                                      }),
                                      u.jsx("input", {
                                        type: "number",
                                        min: 2,
                                        max: __xenGridStepLimit,
                                        step: 1,
                                        value: p.steps,
                                        onChange: (se) =>
                                          E(
                                            p.periodFamily,
                                            Number(se.target.value) || 12,
                                            p.periodCents
                                          ),
                                        className:
                                          "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-2 text-sm text-fuchsia-50"
                                      })
                                    ]
                                  }),
                                  u.jsxs("div", {
                                    className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                    children: [
                                      u.jsx("span", {
                                        className:
                                          "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                        children: "Basis"
                                      }),
                                      u.jsx("button", {
                                        type: "button",
                                        onClick: () =>
                                          E(p.periodFamily, p.steps, p.periodCents, !0),
                                        className:
                                          "w-full rounded border border-fuchsia-700/70 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-950/40",
                                        children: "Reset as Equal Tuning"
                                      })
                                    ]
                                  })
                                ]
                              })
                            ]
                          }),
                          u.jsx(__XenNativePeriodMarkerRack, {
                            editor: p,
                            markers: R,
                            selectedIndex: b,
                            onSelect: g,
                            onDrag: B,
                            containerRef: v,
                            classification: w
                          }),
                          u.jsxs("div", {
                            className: "mt-3 grid gap-3 md:grid-cols-[1fr_auto_auto]",
                            children: [
                              u.jsxs("label", {
                                className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                children: [
                                  u.jsxs("span", {
                                    className: "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                    children: ["Set Cents for Marker ", b]
                                  }),
                                  u.jsx("input", {
                                    type: "number",
                                    step: 0.1,
                                    value: y,
                                    onChange: (se) => x(se.target.value),
                                    onBlur: () => F(Number(y.replace(",", ".")) || 0),
                                    className:
                                      "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-2 text-sm text-fuchsia-50"
                                  })
                                ]
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => F((p.stepCents[b] ?? 0) - 1),
                                className:
                                  "self-end rounded border border-fuchsia-700/70 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-950/40",
                                children: "− 1c"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => F((p.stepCents[b] ?? 0) + 1),
                                className:
                                  "self-end rounded border border-fuchsia-700/70 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-950/40",
                                children: "+ 1c"
                              })
                            ]
                          }),
                          u.jsxs("form", {
                            className: "mt-3 grid gap-3 md:grid-cols-[1fr_auto]",
                            "data-xen-ratio-row": !0,
                            onSubmit: (se) => {
                              (se.preventDefault(), __ar(__rt));
                            },
                            children: [
                              u.jsxs("label", {
                                className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                children: [
                                  u.jsx("span", {
                                    className: "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                    children: "Add JI Ratio"
                                  }),
                                  u.jsx("input", {
                                    type: "text",
                                    "data-xen-ratio-input": !0,
                                    inputMode: "text",
                                    autoComplete: "off",
                                    spellCheck: !1,
                                    placeholder: "e.g. 81/64 or 11/8",
                                    value: __rt,
                                    onChange: (se) => __srt(se.target.value),
                                    className:
                                      "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-2 text-sm text-fuchsia-50"
                                  })
                                ]
                              }),
                              u.jsx("button", {
                                type: "submit",
                                "data-xen-ratio-add": !0,
                                title:
                                  "Add the typed ratio as a new step: converted to cents above the root and inserted in order",
                                className:
                                  "self-end rounded border border-fuchsia-700/70 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-950/40",
                                children: "Add"
                              })
                            ]
                          }),
                          u.jsx("div", {
                            className: "mt-1 text-[10px] leading-relaxed text-fuchsia-100/70",
                            "data-xen-ratio-preview": !0,
                            children: (() => {
                              try {
                                const q = __xenRatioStep(__rt, p.periodCents);
                                return (
                                  `${q.folded ? q.input + " → " : ""}${q.label} = ${Hoe(q.cents)} above the root` +
                                  (q.folded ? " (folded into the period)" : "")
                                );
                              } catch (q) {
                                return __rt.trim()
                                  ? q.message
                                  : "Any ratio a/b becomes cents above the root and joins this grid.";
                              }
                            })()
                          }),
                          u.jsxs("div", {
                            className: "mt-3 grid gap-3 md:grid-cols-[1fr_auto]",
                            children: [
                              u.jsxs("label", {
                                className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                children: [
                                  u.jsx("span", {
                                    className: "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                    children: "Title for Saving"
                                  }),
                                  u.jsx("input", {
                                    type: "text",
                                    value: p.name,
                                    onChange: (se) =>
                                      f((xe) => ({
                                        ...xe,
                                        name: se.target.value,
                                        nameTouched: !0
                                      })),
                                    className:
                                      "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-2 text-sm text-fuchsia-50"
                                  })
                                ]
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: fe,
                                className:
                                  "self-end rounded border border-fuchsia-500 bg-fuchsia-950/35 px-4 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-900/40",
                                children: "Save"
                              })
                            ]
                          }),
                          u.jsx("div", {
                            className:
                              "mt-2 rounded border border-fuchsia-900/40 bg-black/20 px-3 py-2 text-[10px] leading-relaxed text-fuchsia-100/75",
                            children: p.editingCustomId
                              ? "You are editing a saved custom grid. Saving updates only the library entry."
                              : "New grids start here from an EDO/EDT base and become available as library entries only after saving."
                          })
                        ]
                      }),
                      u.jsx("div", {
                        className: "min-h-[2.75rem]",
                        children: l
                          ? u.jsx("div", {
                              className:
                                "rounded border border-fuchsia-900/40 bg-black/20 px-3 py-2 text-[10px] text-fuchsia-100/80",
                              children: l
                            })
                          : null
                      })
                    ]
                  })
                ]
              })
        ]
      })
    ]
  });
  return typeof document !== "undefined" && typeof ao?.createPortal === "function"
    ? ao.createPortal(__wbDialog, document.body)
    : __wbDialog;
}
