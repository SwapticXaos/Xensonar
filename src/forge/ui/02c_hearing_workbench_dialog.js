function nz(e) {
  return Math.round(e * 100)
    .toString()
    .padStart(2, "0");
}
function SHe(e) {
  if (!e.selectedProject || !e.gestureStrip) return null;
  const t = e.normalizeSelection(e.gestureSelection),
    n = nz(t.start),
    r = nz(t.end);
  return {
    projectId: e.selectedProject.id,
    projectName: e.selectedProject.name,
    spectralSelection: e.createSpectralSelection(e.gestureStrip, e.gestureSelection),
    normalizedSelection: t,
    startLabel: n,
    endLabel: r,
    sampleName: `${e.selectedProject.name} ${n}-${r}.wav`
  };
}
function vHe(e) {
  const t = e.dbVerified ? "DB confirmed" : "DB unconfirmed";
  return `Sample saved · ${e.renderMachineLabel} · ${e.sampleName} · ${t} · ${e.durationSec.toFixed(2)}s`;
}
function AHe(e) {
  return e instanceof Error ? e.message : "Could not save sample";
}
async function xHe(e) {
  const { sampleRequest: t, snapshot: n } = e;
  return {
    buffer: await xt.renderToBuffer(t.spectralSelection, n.synthMode, n.waveformMix),
    renderMachineId: "spectral-raw-fallback",
    renderMachineLabel: "Spectral Forge Rohbuffer",
    renderPath: "spectral-raw-fallback",
    sampleName: t.sampleName
  };
}
function MHe(e, t, n) {
  const r = [...e];
  switch (t) {
    case "manual": {
      const a = new Map(n.map((o, i) => [o, i]));
      r.sort((o, i) => {
        const s = a.get(o.id),
          l = a.get(i.id);
        return s !== void 0 && l !== void 0
          ? s - l
          : s !== void 0
            ? -1
            : l !== void 0
              ? 1
              : i.updatedAt - o.updatedAt;
      });
      break;
    }
    case "name-asc":
      r.sort((a, o) => a.name.localeCompare(o.name, "de", { sensitivity: "base" }));
      break;
    case "created-desc":
      r.sort((a, o) => o.createdAt - a.createdAt);
      break;
    case "updated-desc":
    default:
      r.sort((a, o) => o.updatedAt - a.updatedAt);
      break;
  }
  return r;
}
function wHe(e) {
  return e.map((t) => t.id);
}
function RHe(e) {
  const { entries: t, manualOrder: n, dragId: r, targetId: a, operation: o } = e;
  if (!r || r === a) return null;
  const i = new Set(t.map((f) => f.id)),
    s = (n.length ? n : t.map((f) => f.id)).filter((f) => i.has(f));
  (s.includes(r) || s.push(r), s.includes(a) || s.push(a));
  const l = s.filter((f) => f !== r),
    c = l.indexOf(a);
  if (c < 0) return null;
  if (o === "swap") {
    const f = s.indexOf(r),
      b = s.indexOf(a);
    if (f < 0 || b < 0) return null;
    const g = [...s];
    return ((g[f] = a), (g[b] = r), g);
  }
  const d = o === "insert-after" ? c + 1 : c,
    p = [...l];
  return (p.splice(d, 0, r), p);
}
function CHe(e) {
  return e instanceof Error ? e.message : "Bibliotheksaktion fehlgeschlagen";
}
function kHe(e) {
  return { selectedProjectId: e.id, projectName: e.name, libraryMessage: `gesichert · ${e.name}` };
}
function PHe(e, t) {
  return e.filter((n) => n !== t);
}
function IHe(e) {
  const t = e.selectedProjectName ?? e.projectName;
  return { selectedProjectId: null, deletedName: t, libraryMessage: `deleted · ${t}` };
}
function EHe(e) {
  return {
    selectedProjectId: e.id,
    projectName: e.name,
    auditionValueSource: "stored-entry",
    auditionError: null,
    libraryMessage: `loaded onto workbench · values active · ${e.name}`
  };
}
function FHe(e) {
  return { selectedProjectId: e.id, projectName: e.name, libraryMessage: `loaded · ${e.name}` };
}
function THe(e) {
  const t = cB((T) => T.entries),
    [n, r] = P.useState(e.materialExportName || "spectral-forge-project"),
    [a, o] = P.useState(null),
    [i, s] = P.useState("updated-desc"),
    [l, c] = P.useState(!1),
    [d, p] = P.useState(null),
    [f, b] = P.useState(null),
    [g, y] = P.useState([]),
    [x, A] = P.useState(null);
  P.useEffect(() => {
    !a && e.materialExportName && r(e.materialExportName);
  }, [e.materialExportName, a]);
  const M = P.useMemo(() => MHe(t, i, g), [t, i, g]),
    v = P.useMemo(() => M.find((T) => T.id === a) ?? null, [a, M]),
    w = (T, /** @type {Xen.DragInput} */ _) => {
      ((_.dataTransfer.effectAllowed = "move"),
        _.dataTransfer.setData("text/plain", T),
        g.length === 0 && y(wHe(M)),
        s("manual"),
        A({ dragId: T, overId: null, operation: null }));
    },
    R = (T, /** @type {Xen.DragInput} */ _) => {
      if (!x) return;
      _.preventDefault();
      const G = tz(_);
      ((_.dataTransfer.dropEffect = "move"),
        A((j) =>
          j ? { ...j, overId: T, operation: G } : { dragId: x.dragId, overId: T, operation: G }
        ));
    },
    k = (T, /** @type {Xen.DragInput} */ _) => {
      _.preventDefault();
      const G = x?.dragId ?? _.dataTransfer.getData("text/plain");
      if (!G || G === T) {
        A(null);
        return;
      }
      const j = x?.operation ?? tz(_),
        N = RHe({ entries: M, manualOrder: g, dragId: G, targetId: T, operation: j });
      (N && y(N), s("manual"), A(null));
    },
    I = async (T) => {
      (c(!0), b(null), p(null));
      try {
        return (await T(), !0);
      } catch (_) {
        return (b(CHe(_)), !1);
      } finally {
        c(!1);
      }
    },
    E = (T) => {
      const _ = dHe({
        storedSelection: T.carrierIntegralSelection,
        storedSynthLab: T.carrierIntegralSynthLab,
        storedHarmonicXplore: T.carrierIntegralHarmonicXplore
      });
      (_.selectionPatch && e.setCarrierIntegralSelection(_.selectionPatch),
        _.synthLabPatch && e.setCarrierIntegralSynthLab(_.synthLabPatch),
        _.harmonicXplorePatch && e.setCarrierIntegralHarmonicXplore(_.harmonicXplorePatch));
    };
  return {
    projectName: n,
    setProjectName: r,
    selectedProjectId: a,
    setSelectedProjectId: o,
    librarySortMode: i,
    setLibrarySortMode: s,
    libraryBusy: l,
    setLibraryBusy: c,
    libraryMessage: d,
    setLibraryMessage: p,
    libraryError: f,
    setLibraryError: b,
    manualLibraryOrder: g,
    libraryDrag: x,
    setLibraryDrag: A,
    sortedLibraryEntries: M,
    selectedProject: v,
    beginLibraryDrag: w,
    updateLibraryDragOver: R,
    finishLibraryDrop: k,
    runLibraryAction: I,
    applyStoredDeviceValuesFromSnapshot: E,
    saveAsNewProject: () =>
      I(async () => {
        const T = await X7({ name: n, snapshot: e.createProjectSnapshot() }),
          _ = kHe(T);
        (o(_.selectedProjectId), r(_.projectName), p(_.libraryMessage));
      }),
    deleteSelectedProject: () =>
      I(async () => {
        if (!a) return;
        const T = IHe({ selectedProjectId: a, selectedProjectName: v?.name, projectName: n });
        (await pFe(a), y((_) => PHe(_, a)), o(T.selectedProjectId), p(T.libraryMessage));
      }),
    selectLibraryEntry: (T) =>
      void I(async () => {
        const _ = await jd(T.id);
        E(_);
        const G = EHe(T);
        (o(G.selectedProjectId),
          r(G.projectName),
          e.setAuditionValueSource(G.auditionValueSource),
          e.setAuditionError(G.auditionError),
          p(G.libraryMessage));
      }),
    loadLibraryEntry: async (T) => {
      (await I(async () => {
        const G = await jd(T.id);
        (e.loadProjectSnapshot(G), E(G));
        const j = FHe(T);
        (o(j.selectedProjectId),
          r(j.projectName),
          e.setAuditionValueSource("stored-entry"),
          p(`opened in SpectralForge · ${T.name}`));
      })) && (e.onClose(), e.onOpenInSpectralForge?.());
    }
  };
}
function LHe(/** @type {Xen.Props<'harmonicXplore'> & { synthLab: import('../../ts/runtime/carrierBodyProfiles').SynthLabState }} */ e) {
  const [t, n] = P.useState(null),
    [r, a] = P.useState(null),
    [o, i] = P.useState(0),
    [s, l] = P.useState(0.82),
    [c, d] = P.useState(108),
    [p, f] = P.useState(null),
    b = r ?? e.selectedMachine,
    g = async (v, w) => {
      (n(v), e.setAuditionError(null));
      try {
        await w();
      } catch (R) {
        e.setAuditionError(R instanceof Error ? R.message : "Preview could not be started");
      } finally {
        n(null);
      }
    },
    y = (v, w, R = "right-override") =>
      void g(v_e({ entryId: v.id, machineId: w, valueSource: R }), async () => {
        const k = await jd(v.id),
          I = await IK(
            OB({
              projectName: v.name,
              snapshot: k,
              machineId: w,
              valueSource: R,
              selection: e.selection,
              synthLab: e.synthLab,
              harmonicXplore: e.harmonicXplore,
              previewPitchSemitones: o,
              previewGain: TGe(w, s),
              previewBpm: c,
              onAudioPosition: (E) => f(Math.max(0, Math.min(1, E))),
              onAudioEnd: () => f(null)
            })
          );
        (e.setSelectedProjectId(v.id),
          e.setProjectName(v.name),
          e.setAuditionValueSource(R),
          I.played || e.setAuditionError(I.reason));
      }),
    x = (v, w) => {
      const R = x_e({ machineId: w });
      (e.setCarrierIntegralSelection(R.selectionPatch),
        a(R.lastPreviewMachineId),
        e.setAuditionValueSource(R.auditionValueSource),
        f(null),
        y(v, w, R.auditionValueSource));
    },
    A = P.useRef(t);
  A.current = t;
  const M = P.useRef(y);
  return (
    (M.current = y),
    P.useEffect(() => {
      const v = e.selectedProject;
      if (!v || !r) return;
      let w;
      const R = () => {
        if (A.current) {
          w = window.setTimeout(R, 40);
          return;
        }
        M_e({ lastPreviewMachineId: r, auditionBusyKey: null }) &&
          M.current(v, r, "right-override");
      };
      return ((w = window.setTimeout(R, S_e)), () => window.clearTimeout(w));
    }, [
      o,
      s,
      c,
      e.synthLab.presetId,
      e.synthLab.paramsPatch,
      e.synthLab.readerSettings,
      e.harmonicXplore.profileId,
      e.harmonicXplore.count,
      e.harmonicXplore.rolloff,
      e.harmonicXplore.registerFold,
      e.harmonicXplore.phase,
      e.harmonicXplore.detailDensity,
      e.harmonicXplore.detailMode
    ]),
    {
      auditionBusyKey: t,
      lastPreviewMachineId: r,
      activeSignalMachine: b,
      previewPitchSemitones: o,
      setPreviewPitchSemitones: i,
      previewVolume: s,
      setPreviewVolume: l,
      previewBpm: c,
      setPreviewBpm: d,
      gesturePlayheadRatio: p,
      setGesturePlayheadRatio: f,
      auditionLibraryEntry: y,
      previewThroughMachine: x
    }
  );
}
const BHe = [
  "raw-darkpsy-oscillator",
  "harmonic-xplore-direct-carrier",
  "spektral-synthese-body",
  "branch-a-line-traffic",
  "branch-b573-synth-window",
  "branch-c-interval-body"
];
function DHe({
  onClose: e,
  onOpenInSpectralForge: t,
  initialFocusIntent: n = /** @type {any} */ (null),
  onInitialFocusConsumed: r
}) {
  const a = P.useMemo(() => TK(), []),
    o = pe((Se) => Se.carrierIntegralSelection),
    i = pe((Se) => Se.carrierIntegralSynthLab),
    s = pe((Se) => Se.carrierIntegralHarmonicXplore),
    l = pe((Se) => Se.setCarrierIntegralSelection),
    c = pe((Se) => Se.setCarrierIntegralSynthLab),
    d = pe((Se) => Se.setCarrierIntegralHarmonicXplore),
    p = ZS(o),
    f = MR(i),
    b = mc(s.profileId),
    g = eU(s.profileId),
    y = RR({ synthLab: i, harmonicXplore: s }),
    x = rU(s),
    A = a.machineItems.find((Se) => Se.id === o.machineId) ?? a.machineItems[0],
    M = a.presetsByMachine[A.id] ?? [],
    v = A.id,
    w = c$(v, A.bodySourceModes),
    R = P.useMemo(() => lHe(a.machineItems.map((Se) => Se.id)), [a.machineItems]),
    k = pe((Se) => Se.createProjectSnapshot),
    I = pe((Se) => Se.loadProjectSnapshot),
    E = pe((Se) => Se.materialExport.name),
    [F, L] = P.useState(null),
    [B, O] = P.useState("right-override"),
    [T, _] = P.useState(!1),
    [G, j] = P.useState(!1),
    [N, W] = P.useState("synth"),
    [V, U] = P.useState(null),
    [H, q] = P.useState({ start: 0.12, end: 0.38 }),
    [K, Y] = P.useState(!1),
    J = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    Z = P.useRef(null),
    te = P.useRef(null);
  P.useEffect(() => {
    Qje();
  }, []);
  const {
      projectName: X,
      setProjectName: Q,
      selectedProjectId: ne,
      setSelectedProjectId: ee,
      librarySortMode: ie,
      setLibrarySortMode: de,
      libraryBusy: oe,
      setLibraryBusy: ue,
      libraryMessage: fe,
      setLibraryMessage: he,
      libraryError: re,
      setLibraryError: le,
      libraryDrag: Ae,
      setLibraryDrag: ce,
      sortedLibraryEntries: ge,
      selectedProject: Ce,
      beginLibraryDrag: Re,
      updateLibraryDragOver: se,
      finishLibraryDrop: xe,
      runLibraryAction: Be,
      saveAsNewProject: Ie,
      deleteSelectedProject: Qe,
      selectLibraryEntry: Ne,
      loadLibraryEntry: Ue
    } = THe({
      materialExportName: E,
      createProjectSnapshot: k,
      loadProjectSnapshot: I,
      setCarrierIntegralSelection: l,
      setCarrierIntegralSynthLab: c,
      setCarrierIntegralHarmonicXplore: d,
      setAuditionValueSource: O,
      setAuditionError: L,
      onClose: e,
      onOpenInSpectralForge: t
    }),
    {
      auditionBusyKey: Ye,
      lastPreviewMachineId: Ve,
      activeSignalMachine: tt,
      previewPitchSemitones: dt,
      setPreviewPitchSemitones: gt,
      previewVolume: Ge,
      setPreviewVolume: Te,
      previewBpm: rt,
      setPreviewBpm: lt,
      gesturePlayheadRatio: ut,
      setGesturePlayheadRatio: at,
      previewThroughMachine: qe
    } = LHe({
      selectedProject: Ce,
      selectedMachine: v,
      selection: o,
      synthLab: i,
      harmonicXplore: s,
      auditionValueSource: B,
      setAuditionValueSource: O,
      setAuditionError: L,
      setSelectedProjectId: ee,
      setProjectName: Q,
      setCarrierIntegralSelection: l
    }),
    mt = a.targetItemsByMachine[tt] ?? [];
  (P.useEffect(() => {
    if (!n || te.current === n.token || !ge.length) return;
    te.current = n.token;
    const Se = iHe(ge, n);
    if (!Se) {
      (le("No matching figure found in the Lab Library. Please select one manually on the left."),
        r?.(n.token));
      return;
    }
    (ue(!0),
      le(null),
      he(null),
      jd(Se.id)
        .then((be) => {
          (I(be), ee(Se.id), Q(Se.name));
          const ve = cHe({ entry: Se, snapshot: be, intent: n, resolveMachine: R });
          (ve.selectionPatch && l(ve.selectionPatch),
            ve.synthLabPatch && c(ve.synthLabPatch),
            ve.harmonicXplorePatch && d(ve.harmonicXplorePatch),
            O(ve.auditionValueSource),
            W(ve.activeDeviceLayer),
            _(ve.showLesartLab),
            j(ve.showSynthLab),
            he(`Edit opened · ${Se.name}${ve.machineId ? ` · ${X_(ve.machineId)}` : ""}`),
            window.setTimeout(() => {
              Z.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 160));
        })
        .catch((be) => {
          le(`Figure could not be loaded: ${be instanceof Error ? be.message : String(be)}`);
        })
        .finally(() => {
          (ue(!1), r?.(n.token));
        }));
  }, [n, I, r, R, l, c, d, ge]),
    P.useEffect(() => {
      if (!Ce) {
        (U(null), at(null));
        return;
      }
      let Se = !1;
      return (
        jd(Ce.id)
          .then((be) => {
            Se || U({ projectId: Ce.id, spectralSnapshot: new Float32Array(be.spectralSnapshot) });
          })
          .catch(() => {
            Se || U(null);
          }),
        () => {
          Se = !0;
        }
      );
    }, [Ce?.id]));
  const It = () => {
      const Se = SHe({
        selectedProject: Ce,
        gestureStrip: V,
        gestureSelection: H,
        createSpectralSelection: nHe,
        normalizeSelection: UM
      });
      Se &&
        (Y(!0),
        le(null),
        he(null),
        (async () => {
          const be = await jd(Se.projectId),
            ve = await xHe({ sampleRequest: Se, snapshot: be }),
            Je = lg(ve.buffer),
            Oe = await u$({ blob: Je, name: ve.sampleName }),
            Xe = await gs(),
            it = Xe.some((Ze) => Ze.id === Oe.id);
          if (
            (qje({
              source: "carrier-integral-verwalten-panel",
              projectId: Se.projectId,
              projectName: Se.projectName,
              sampleId: Oe.id,
              sampleName: Oe.name,
              sampleDurationSec: Oe.durationSec,
              sampleSizeBytes: Oe.sizeBytes,
              renderMachineId: ve.renderMachineId,
              renderMachineLabel: ve.renderMachineLabel,
              renderPath: ve.renderPath,
              dbVerified: it,
              libraryEntryCount: Xe.length
            }),
            !it)
          )
            throw new Error(
              "Sample was written but is not yet visible in the sample database list."
            );
          he(
            vHe({
              sampleName: Oe.name,
              renderMachineLabel: ve.renderMachineLabel,
              durationSec: Oe.durationSec,
              dbVerified: it
            })
          );
        })()
          .catch((be) => {
            le(AHe(be));
          })
          .finally(() => {
            Y(!1);
          }));
    },
    Ct = (Se) =>
      Be(async () => {
        const be = await jd(Se.entry.id),
          ve = be.carrierIntegralSelection,
          Je = be.carrierIntegralSynthLab,
          Oe = be.carrierIntegralHarmonicXplore,
          Xe = mHe({
            targetId: Se.targetId,
            valueSource: B,
            currentMachine: v,
            lastPreviewMachine: Ve,
            currentSelection: o,
            currentSynthLab: i,
            currentHarmonicXplore: s,
            storedSelection: ve,
            storedSynthLab: Je,
            storedHarmonicXplore: Oe,
            entryMeta: Se.entry.carrierIntegral,
            resolveMachine: R,
            previewBpm: rt,
            previewVolume: Ge,
            previewPitchSemitones: dt
          }),
          it = await Wje({
            entry: Se.entry,
            snapshot: be,
            machineId: Xe.effectiveMachine,
            targetId: Se.targetId,
            targetLabel: Se.label,
            valueSource: Xe.effectiveValueSource,
            selectionOverride: Xe.selectionOverride,
            synthLabOverride: Xe.synthLabOverride,
            storedSynthLab: Xe.storedSynthLab,
            harmonicXploreOverride: Xe.harmonicXploreOverride,
            storedHarmonicXplore: Xe.storedHarmonicXplore,
            currentSynthLab: Xe.currentSynthLab,
            currentHarmonicXplore: Xe.currentHarmonicXplore,
            previewBpm: Xe.previewBpm,
            previewVolume: Xe.previewVolume,
            previewPitchSemitones: Xe.previewPitchSemitones
          });
        he(it.uiMessage);
      }),
    St = (Se, be) => l({ paramsPatch: { ...o.paramsPatch, [Se]: be }, source: "user" }),
    At = (Se, be) => c({ paramsPatch: { ...i.paramsPatch, [Se]: be }, source: "user" }),
    Et = (Se) => d({ ...Se, source: "user" });
  return u.jsx("div", {
    "data-hotkey-scope": "carrier-integral-manager",
    "data-xensonar-carrier-integral-verwalten": "true",
    className:
      "fixed inset-0 z-[150] flex items-start justify-center overflow-hidden bg-black/65 px-4 pb-4 pt-4",
    onKeyDownCapture: (Se) => {
      (Se.stopPropagation(), Se.key === "Escape" && Se.preventDefault());
    },
    children: u.jsxs("div", {
      className:
        "flex max-h-[calc(100vh-2rem)] w-full max-w-[96rem] flex-col overflow-hidden rounded-2xl border border-violet-800/70 bg-neutral-950 text-[11px] text-neutral-300 shadow-2xl shadow-black/60",
      onMouseDown: (Se) => Se.stopPropagation(),
      children: [
        u.jsxs("div", {
          className:
            "flex items-start justify-between gap-3 border-b border-neutral-800 bg-neutral-900/40 px-4 py-3",
          children: [
            u.jsxs("div", {
              children: [
                u.jsxs("div", {
                  className:
                    "flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-violet-300/80",
                  children: [
                    u.jsx("span", {
                      className: "text-base leading-none",
                      "aria-hidden": "true",
                      children: "🌈"
                    }),
                    u.jsx("span", { children: "Carrier Integral Workbench" })
                  ]
                }),
                u.jsx("div", {
                  className: "mt-1 text-base font-semibold text-violet-50",
                  children: "Sound Prism for Carrier Figures"
                }),
                u.jsxs("div", {
                  className: "mt-1 flex flex-wrap gap-2 text-[10px] text-violet-100/70",
                  children: [
                    u.jsx("span", { children: "◇ Choose Figure" }),
                    u.jsx("span", { children: "∿ Listen to Prism" }),
                    u.jsx("span", { children: "⌁ Shape Body" }),
                    u.jsx("span", { children: "⇢ Apply" })
                  ]
                })
              ]
            }),
            u.jsx("button", {
              type: "button",
              onClick: e,
              "aria-label": "Close Window",
              className:
                "rounded-full border border-violet-800/70 px-3 py-1 text-base font-bold leading-none text-violet-100 hover:bg-violet-950/40",
              children: "×"
            })
          ]
        }),
        u.jsxs("div", {
          className:
            "grid min-h-0 flex-1 gap-0 overflow-hidden lg:grid-cols-[20rem_minmax(28rem,1fr)]",
          children: [
            u.jsx(sHe, {
              projectName: X,
              onProjectNameChange: Q,
              libraryBusy: oe,
              selectedProjectId: ne,
              librarySortMode: ie,
              onLibrarySortModeChange: de,
              libraryMessage: fe,
              libraryError: re,
              sortedLibraryEntries: ge,
              libraryDrag: Ae,
              onSaveAsNewProject: Ie,
              onDeleteSelectedProject: Qe,
              onSelectLibraryEntry: Ne,
              onBeginLibraryDrag: Re,
              onUpdateLibraryDragOver: se,
              onFinishLibraryDrop: xe,
              onClearLibraryDrag: () => ce(null)
            }),
            u.jsx("div", {
              ref: J,
              className: "min-h-0 overflow-y-auto bg-[#08080b] p-5",
              children: Ce
                ? u.jsxs("div", {
                    className: "mx-auto max-w-6xl space-y-5",
                    children: [
                      u.jsxs("div", {
                        className:
                          "relative overflow-hidden rounded-2xl border border-fuchsia-600/45 bg-fuchsia-950/10 p-5 shadow-lg",
                        "data-xensonar-carrier-integral-focus-deck": "true",
                        children: [
                          u.jsx("div", {
                            className: "absolute left-0 top-0 h-full w-1 bg-fuchsia-500"
                          }),
                          u.jsxs("div", {
                            className: "flex flex-wrap items-start justify-between gap-3",
                            children: [
                              u.jsxs("div", {
                                children: [
                                  u.jsx("div", {
                                    className:
                                      "text-[10px] uppercase tracking-[0.25em] text-fuchsia-300/80",
                                    children: "2 · ∿ Preview Deck"
                                  }),
                                  u.jsx("div", {
                                    className: "mt-1 text-xl font-bold text-white",
                                    children: Ce.name
                                  }),
                                  u.jsx("div", {
                                    className: "mt-1 text-xs text-neutral-400",
                                    children: "◇ Figure · ∿ Lens · ⌁ Sound Body"
                                  })
                                ]
                              }),
                              u.jsx("div", {
                                className: "flex flex-wrap gap-2",
                                children: u.jsx("button", {
                                  type: "button",
                                  disabled: oe || Ye !== null,
                                  onClick: () => void Ue(Ce),
                                  className:
                                    "rounded-xl border border-cyan-600/80 bg-cyan-950/35 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-50 shadow-[0_0_18px_rgba(6,182,212,0.12)] hover:bg-cyan-900/35 disabled:opacity-50",
                                  title: "Open Project in SpectralForge",
                                  children: "Open in SpectralForge"
                                })
                              })
                            ]
                          }),
                          u.jsx("div", {
                            className: "mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5",
                            children: BHe.map((Se) => {
                              const be = mo(Se),
                                ve = l$(Se),
                                Je = v === Se,
                                Oe = Ye === `${Ce.id}:${Se}:right-override`;
                              return u.jsxs(
                                "button",
                                {
                                  type: "button",
                                  disabled: Ye !== null,
                                  onClick: () => qe(Ce, Se),
                                  className: `rounded-xl border p-3 text-left transition ${Oe ? "border-emerald-400 bg-emerald-900/30 text-emerald-100" : Je ? ve.active : "border-neutral-700 bg-neutral-900/80 text-neutral-200 hover:border-fuchsia-400 hover:bg-fuchsia-900/20"}`,
                                  title: be.summary,
                                  children: [
                                    u.jsxs("div", {
                                      className: "flex items-center justify-between gap-2",
                                      children: [
                                        u.jsxs("span", {
                                          className: "flex items-center gap-2 font-semibold",
                                          children: [
                                            u.jsx("span", {
                                              className: `rounded border px-1.5 py-0.5 text-[11px] ${ve.chip}`,
                                              children: ve.glyph
                                            }),
                                            X_(Se)
                                          ]
                                        }),
                                        u.jsx("span", {
                                          className: Oe ? "text-emerald-300" : "text-neutral-500",
                                          children: Oe ? "■" : "▶"
                                        })
                                      ]
                                    }),
                                    u.jsx("div", {
                                      className:
                                        "mt-1 text-[10px] leading-relaxed text-neutral-500",
                                      children: ve.label
                                    })
                                  ]
                                },
                                Se
                              );
                            })
                          }),
                          u.jsxs("div", {
                            className:
                              "mt-4 rounded-xl border border-violet-900/55 bg-black/35 p-3",
                            "data-xensonar-carrier-integral-gesture-strip": "true",
                            children: [
                              u.jsxs("div", {
                                className:
                                  "flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.18em] text-violet-200/80",
                                children: [
                                  u.jsx("span", { children: "◇ Shape Extract" }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !V || K,
                                    onClick: It,
                                    className:
                                      "rounded border border-violet-700/80 bg-violet-950/30 px-2 py-1 text-violet-100 hover:bg-violet-900/35 disabled:opacity-45",
                                    children: K ? "Saving …" : "Save Selection as Sample"
                                  })
                                ]
                              }),
                              u.jsx(rHe, {
                                snapshot: V,
                                selection: H,
                                playheadRatio: ut,
                                onSelectionChange: q
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className:
                              "mt-4 grid gap-2 border-t border-fuchsia-900/35 pt-3 sm:grid-cols-3",
                            "data-xensonar-carrier-integral-preview-controls": "true",
                            children: [
                              Hn({
                                label: "Pitch",
                                value: dt,
                                min: -24,
                                max: 24,
                                step: 1,
                                format: (Se) => `${Se > 0 ? "+" : ""}${Math.round(Se)} st`,
                                onChange: gt
                              }),
                              Hn({
                                label: "Volume",
                                value: Ge,
                                min: 0.1,
                                max: 1,
                                step: 0.01,
                                format: la,
                                onChange: Te
                              }),
                              Hn({
                                label: "BPM",
                                value: rt,
                                min: 45,
                                max: 180,
                                step: 1,
                                format: (Se) => `${Math.round(Se)}`,
                                onChange: lt
                              })
                            ]
                          }),
                          F
                            ? u.jsx("div", {
                                className:
                                  "mt-3 rounded border border-amber-900/70 bg-amber-950/30 px-3 py-2 text-[10px] text-amber-100",
                                children: F
                              })
                            : null
                        ]
                      }),
                      u.jsx(d$, {
                        auditionValueSource: B,
                        activeDeviceLayer: N,
                        setActiveDeviceLayer: W,
                        selectedMachine: v,
                        selectedProjectAvailable: !!Ce,
                        auditionBusyKey: Ye,
                        selection: o,
                        setCarrierIntegralSelection: l,
                        params: p,
                        updateMachineParam: St,
                        shownBodySourceModes: w,
                        selectedPresets: M,
                        showLesartLab: T,
                        setShowLesartLab: _,
                        synthLab: i,
                        synthParams: f,
                        setCarrierIntegralSynthLab: c,
                        updateSynthParam: At,
                        showSynthLab: G,
                        setShowSynthLab: j,
                        harmonicXplore: s,
                        harmonicXploreSummary: x,
                        harmonicXploreDescriptor: g,
                        harmonicXploreProfileSummary: b?.summary,
                        harmonicXploreConfig: y,
                        updateHarmonicXplore: Et,
                        onPreviewSelectedMachine: () => {
                          Ce && qe(Ce, v);
                        }
                      }),
                      u.jsx("div", {
                        className: "sr-only",
                        "data-xensonar-carrier-integral-signal-path": "true",
                        children: "Figure · Lens · Sound Body"
                      }),
                      u.jsx(bHe, {
                        ref: Z,
                        selectedMachine: tt,
                        selectedTargets: mt,
                        selectedProjectAvailable: !!Ce,
                        libraryBusy: oe,
                        onSend: ({ targetId: Se, label: be }) => {
                          Ce && Ct({ entry: Ce, targetId: Se, label: be });
                        }
                      })
                    ]
                  })
                : u.jsx("div", {
                    className:
                      "flex min-h-[24rem] items-center justify-center rounded-2xl border-2 border-dashed border-neutral-800 bg-neutral-950/45 p-6 text-center text-neutral-500",
                    children: u.jsxs("div", {
                      children: [
                        u.jsx("div", {
                          className: "text-sm text-neutral-300",
                          children: "No figure loaded yet."
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-[11px]",
                          children: "choose on the left · then listen"
                        })
                      ]
                    })
                  })
            })
          ]
        })
      ]
    })
  });
}
const uS = "xensonar:open-carrier-integral-editor",
  KM = "xensonar:carrier-integral-editor-intent";
function bp(e) {
  return typeof e == "string" && e.trim().length > 0 ? e.trim() : void 0;
}
function XB(e) {
  if (!e || typeof e != "object") return null;
  const t = e,
    n = bp(t.token) ?? `carrier-editor:${Date.now().toString(36)}`,
    r = typeof t.createdAt == "number" && Number.isFinite(t.createdAt) ? t.createdAt : Date.now(),
    a =
      t.reason === "missing-pink-plan" || t.reason === "edit-audio-paint-entry"
        ? t.reason
        : "edit-audio-paint-entry",
    o = t.focusTarget === "library" ? "library" : "melodic-pink-send";
  return {
    token: n,
    createdAt: r,
    reason: a,
    materialEntryId: bp(t.materialEntryId),
    materialName: bp(t.materialName),
    carrierProjectId: bp(t.carrierProjectId),
    carrierProjectName: bp(t.carrierProjectName),
    machineId: bp(t.machineId),
    prism: bp(t.prism),
    focusTarget: o
  };
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */
function QE() {
  if (typeof window > "u") return null;
  try {
    const e = window.sessionStorage.getItem(KM);
    return e ? XB(JSON.parse(e)) : null;
  } catch {
    return null;
  }
}
function _He(e) {
  if (!(typeof window > "u"))
    try {
      if (!e) {
        window.sessionStorage.removeItem(KM);
        return;
      }
      const t = QE();
      (!t || t.token === e) && window.sessionStorage.removeItem(KM);
    } catch {}
}
/* xen-lazy:canonical */
/* F3.4: The rack library is selection + miniature view, not a second synthesis workbench.
   Keep DHe only for legacy external requests that explicitly need its advanced workflows. */
function __F34LibrarySmallView({ snapshot }) {
  const ref = P.useRef(null);
  P.useEffect(() => {
    if (ref.current && snapshot?.spectralSnapshot) tHe(ref.current, snapshot.spectralSnapshot);
  }, [snapshot]);
  return u.jsx("div", {
    className: "f34-library-mini-view",
    children: snapshot?.spectralSnapshot
      ? u.jsxs(P.Fragment, {
          children: [
            u.jsx("canvas", {
              ref,
              role: "img",
              "aria-label": "Small View of saved carrier drawing"
            }),
            u.jsx("span", {
              className: "f34-library-mini-upload-arrow",
              "aria-hidden": true,
              children: u.jsx("svg", {
                viewBox: "0 0 36 36",
                focusable: "false",
                children: u.jsx("path", { d: "M18 3L34 18H25V33H11V18H2Z" })
              })
            })
          ]
        })
      : u.jsx("div", { className: "f34-library-mini-empty", children: "No drawing available" })
  });
}
/* ML-FIGURE-SEND-P1 */
const __xenSavedFigureInFlight = new Map();
/* The saved Figure library is the source of truth. This adapter does not
   select or load the figure into the live Spectral Forge painting canvas. */
async function __xenSendSavedFigureProject(projectId, expectedUpdatedAt) {
  if (__xenSavedFigureInFlight.has(projectId)) return __xenSavedFigureInFlight.get(projectId);
  const operation = (async () => {
    const saved = await Y7(projectId);
    if (expectedUpdatedAt != null && saved.updatedAt !== expectedUpdatedAt)
      throw new Error("Saved figure was modified since selection. Re-select it before sending.");
    if (!saved.snapshot?.spectralSnapshot)
      throw new Error("Selected project has no stored Carrier geometry.");
    const snapshot = saved.snapshot,
      exportInfo = snapshot.materialExport;
    if (!exportInfo) throw new Error("Saved figure lacks its timing and material settings.");
    const state = {
      ...pe.getState(),
      ...snapshot,
      selectedProjectId: saved.id,
      renderVersion: saved.updatedAt,
      materialExport: exportInfo,
      createProjectSnapshot: () => snapshot,
      carrierIntegralSelection: snapshot.carrierIntegralSelection,
      carrierIntegralSynthLab: snapshot.carrierIntegralSynthLab,
      carrierIntegralHarmonicXplore: snapshot.carrierIntegralHarmonicXplore
    };
    const plan = __xenForgePinkPlan(state, null, { pitchSemis: 0, sourceName: saved.name });
    if (!plan.detail) throw new Error(plan.reason || "Stored Carrier could not be compiled.");
    const bpm = Math.max(1, Number(exportInfo.bpm) || 108),
      bars = Math.max(1, Number(exportInfo.bars) || 4),
      beatsPerBar = Math.max(1, Number(exportInfo.beatsPerBar) || 4),
      durationSec = (bars * beatsPerBar * 60) / bpm,
      entryId = "carrier-integral-saved-pink-" + crypto.randomUUID(),
      sourceName = saved.name;
    const detail = {
      ...plan.detail,
      entryId,
      materialName: sourceName,
      durationSec,
      carrierProjectId: saved.id,
      carrierRevision: saved.updatedAt,
      sourceFigureProjectId: saved.id,
      sourceFigureName: sourceName,
      projectionMode: "scattered",
      sourcePrism: sourceName,
      prism: sourceName
    };
    const metadata = {
      name: sourceName,
      role: "loop",
      stableId: entryId,
      bpm,
      bars,
      beatsPerBar,
      guideSegments: exportInfo.guideSegments,
      guideMarkers: exportInfo.guideMarkers,
      loopStartSec: 0,
      loopEndSec: durationSec,
      durationSec,
      intendedLoopDurationSec: durationSec,
      rootHz: detail.rootHz,
      sourceVersion: "xensonar-saved-figure-structured-v1",
      workspaceOrigin: "spectralforge-carrier-integral",
      renderMode: "carrier-integral-melodic-pink-export",
      audioPaintImportDetailJson: Aje(detail),
      rawAudioUnavailable: true,
      rawAudioReason:
        "Saved Figure Projects are sent as structured Carrier geometry, not Raw Audio.",
      routeSummary:
        "Structured saved Carrier figure · select Scattered, Fretless Field or Monotone in Melodic Loop"
    };
    const ticket = __XenSFMLP8.make(entryId, detail, state);
    __XenSFMLP8.store(ticket);
    let entry;
    try {
      entry = await __registerDurableMaterial(Yd(metadata, __xenSfmlNoRawPlaceholder()));
    } catch (error) {
      __XenSFMLP8.clear(ticket);
      throw new Error(
        "Material persistence failed: " + (error instanceof Error ? error.message : String(error))
      );
    }
    if (entry.id !== entryId) {
      __XenSFMLP8.clear(ticket);
      throw new Error("Saved figure Material ID differs from transfer pointer; aborting handoff.");
    }
    let current;
    try {
      current = await Y7(projectId);
    } catch {
      current = null;
    }
    if (!current || current.updatedAt !== saved.updatedAt || current.name !== saved.name) {
      __XenSFMLP8.clear(ticket);
      throw new Error(
        "Figure project changed during saving; no Pink import initiated. Material " +
          entryId +
          " remains archived."
      );
    }
    let ready;
    try {
      ready = __XenSFMLP8.finalize(ticket);
    } catch (error) {
      __XenSFMLP8.clear(ticket);
      throw new Error(
        "Transfer handoff could not be finalized: " +
          (error instanceof Error ? error.message : String(error))
      );
    }
    try {
      window.sessionStorage.removeItem(yx);
      window.sessionStorage.removeItem(KB);
    } catch {}
    if (!ri("carrierIntegralMelodicPinkExport", ready))
      throw new Error(
        "Melodic receiver could not accept pending figure; Material " +
          entryId +
          " remains archived."
      );
    if (
      !ri("openCanonicalMelodicLoop", {
        reason: "saved-figure-pink-interpretation",
        entryId,
        transferId: ready.transferId
      })
    )
      throw new Error("Melodic Loop could not open; pending figure " + entryId + " remains saved.");
    return { entryId, transferId: ready.transferId, name: sourceName };
  })();
  __xenSavedFigureInFlight.set(projectId, operation);
  try {
    return await operation;
  } finally {
    __xenSavedFigureInFlight.delete(projectId);
  }
}
/* END ML-FIGURE-SEND-P1 */
/* BEGIN SFPNG01 */
/* Spectral Forge PNG roundtrip: an ordinary viewable PNG with one ancillary
 * private, unsafe-to-copy xsNP chunk containing a validated, compressed Forge
 * project snapshot. The selected saved Figure is the source; never mutate it.
 */
const __XenSFPNG01 = (() => {
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    type = Uint8Array.of(120, 115, 78, 80); // xsNP
  const magic = Uint8Array.of(88, 83, 70, 80, 78, 71, 48, 49); // XSFPNG01
  const maxPNG = 128 * 1024 * 1024,
    maxJSON = 384 * 1024 * 1024;
  const table = Uint32Array.from({ length: 256 }, (_, i) => {
    let x = i;
    for (let k = 0; k < 8; k++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1;
    return x >>> 0;
  });
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const u32 = (/** @type {Uint8Array} */ b, o) => (b[o] * 16777216 + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]) >>> 0;
  const put32 = (/** @type {Uint8Array} */ b, o, n) => {
    b[o] = (n >>> 24) & 255;
    b[o + 1] = (n >>> 16) & 255;
    b[o + 2] = (n >>> 8) & 255;
    b[o + 3] = n & 255;
  };
  const crc = (/** @type {Uint8Array} */ bytes) => {
    let x = 0xffffffff;
    for (const b of bytes) x = table[(x ^ b) & 255] ^ (x >>> 8);
    return (x ^ 0xffffffff) >>> 0;
  };
  function chunk(/** @type {Uint8Array} */ kind, /** @type {Uint8Array} */ data) {
    const bytes = new Uint8Array(12 + data.length);
    put32(bytes, 0, data.length);
    bytes.set(kind, 4);
    bytes.set(data, 8);
    put32(bytes, bytes.length - 4, crc(bytes.subarray(4, bytes.length - 4)));
    return bytes;
  }
  function findEnd(/** @type {Uint8Array} */ bytes) {
    if (bytes.length < 20 || !same([...bytes.subarray(0, 8)], [...signature]))
      throw Error("Not a PNG file.");
    let cursor = 8,
      found = null,
      last = null;
    while (cursor + 12 <= bytes.length) {
      const length = u32(bytes, cursor),
        end = cursor + 12 + length;
      if (length > maxPNG || end > bytes.length) throw Error("Invalid PNG chunk boundaries.");
      const name = bytes.subarray(cursor + 4, cursor + 8);
      if (same([...name], [...type])) {
        if (found) throw Error("Duplicate XenSonar PNG project chunk.");
        found = {
          data: bytes.subarray(cursor + 8, cursor + 8 + length),
          crcExpected: u32(bytes, end - 4),
          crcInput: bytes.subarray(cursor + 4, end - 4)
        };
      }
      if (name[0] === 73 && name[1] === 69 && name[2] === 78 && name[3] === 68) {
        last = cursor;
        break;
      }
      cursor = end;
    }
    if (last === null) throw Error("PNG has no IEND chunk.");
    return { last, found };
  }
  async function gzip(/** @type {Uint8Array} */ bytes) {
    if (typeof CompressionStream !== "function")
      throw Error("This browser does not support lossless PNG project compression.");
    return new Uint8Array(
      await new Response(
        new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))
      ).arrayBuffer()
    );
  }
  async function gunzip(/** @type {Uint8Array} */ bytes, expected) {
    if (typeof DecompressionStream !== "function")
      throw Error("This browser does not support lossless PNG project decompression.");
    const reader = new Blob([bytes])
        .stream()
        .pipeThrough(new DecompressionStream("gzip"))
        .getReader(),
      pieces = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > maxJSON || total > expected) {
          await reader.cancel();
          throw Error("XenSonar PNG project payload exceeds declared size.");
        }
        pieces.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (total !== expected) throw Error("XenSonar PNG project payload size mismatch.");
    const out = new Uint8Array(total);
    let at = 0;
    for (const piece of pieces) {
      out.set(piece, at);
      at += piece.length;
    }
    return out;
  }
  async function embedPNG(pngBlob, snapshot) {
    const raw = new TextEncoder().encode(
      JSON.stringify({
        format: "xensonar-spectral-png-v1",
        snapshot: __ForgeProjectSnapshot.encode(snapshot)
      })
    );
    if (raw.length > maxJSON) throw Error("Figure snapshot is too large for Spectral PNG.");
    const compressed = await gzip(raw),
      payload = new Uint8Array(13 + compressed.length);
    payload.set(magic);
    payload[8] = 1;
    put32(payload, 9, raw.length);
    payload.set(compressed, 13);
    const original = new Uint8Array(await pngBlob.arrayBuffer()),
      { last } = findEnd(original);
    const out = new Blob(
      [original.subarray(0, last), chunk(type, payload), original.subarray(last)],
      { type: "image/png" }
    );
    if (out.size > maxPNG) throw Error("Spectral PNG exceeds the 128 MiB export limit.");
    return out;
  }
  async function read(file) {
    if (!file || (!/\.png$/i.test(file.name || "") && file.type !== "image/png")) return null;
    if (file.size > maxPNG) throw Error("PNG exceeds the 128 MiB import limit.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!same([...bytes.subarray(0, 8)], [...signature])) return null;
    const { found } = findEnd(bytes);
    if (!found) return null;
    if (crc(found.crcInput) !== found.crcExpected)
      throw Error("XenSonar PNG project CRC invalid: file is corrupt.");
    const payload = found.data;
    if (payload.length < 14 || !same([...payload.subarray(0, 8)], [...magic]) || payload[8] !== 1)
      throw Error("Unsupported XenSonar PNG project format.");
    const expected = u32(payload, 9);
    if (expected < 1 || expected > maxJSON)
      throw Error("Invalid XenSonar PNG project payload length.");
    const decoded = await gunzip(payload.subarray(13), expected);
    let info;
    try {
      info = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(decoded));
    } catch {
      throw Error("XenSonar PNG project metadata is corrupt.");
    }
    if (info?.format !== "xensonar-spectral-png-v1" || !info.snapshot)
      throw Error("Unsupported XenSonar PNG project version.");
    // Decode original float arrays, then perform existing all-or-nothing snapshot
    // validation before exposing the state to the importer.
    const snapshot = __ForgeProjectSnapshot.decode(info.snapshot);
    __ForgeProjectSnapshot.prepare(snapshot, pe.getState());
    return snapshot;
  }
  async function exportFigure(snapshot, name) {
    // Exactly the saved project's native 2048 x 512 raster, not a screenshot of
    // the mini preview. Its two spectral float planes remain in the PNG payload.
    __ForgeProjectSnapshot.prepare(snapshot, pe.getState());
    const width = 2048,
      height = 512,
      cells = width * height,
      values = snapshot?.spectralSnapshot;
    if (!values || ![cells, 2 * cells].includes(values.length))
      throw Error("Saved Figure does not contain a full-size raster.");
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("PNG canvas could not be created.");
    const pixels = ctx.createImageData(width, height);
    for (let i = 0; i < cells; i++) {
      const level = Math.sqrt(Math.max(0, Math.min(1, Number(values[i]) || 0))),
        j = i * 4;
      pixels.data[j] = Math.round(18 + level * 150);
      pixels.data[j + 1] = Math.round(10 + level * 62);
      pixels.data[j + 2] = Math.round(32 + level * 210);
      pixels.data[j + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const image = await new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("PNG encoding failed."))),
        "image/png"
      )
    );
    const output = await embedPNG(image, snapshot);
    const safe =
      String(name || "Figure")
        .trim()
        .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
        .slice(0, 120) || "Figure";
    const url = URL.createObjectURL(output),
      a = document.createElement("a");
    a.href = url;
    a.download = safe + "-SpectralForge.png";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 30000);
    return { name: a.download, size: output.size };
  }
  return Object.freeze({ embedPNG, read, export: exportFigure });
})();
/* END SFPNG01 */

function __F34CompactLibrary({ onClose }) {
  const entries = cB((s) => s.entries),
    loadProjectSnapshot = pe((s) => s.loadProjectSnapshot);
  const [selectedId, setSelectedId] = P.useState(null),
    [previewRecord, setPreviewRecord] = P.useState(null),
    [busy, setBusy] = P.useState(false),
    [message, setMessage] = P.useState("");
  const sorted = P.useMemo(
    () => [...entries].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [entries]
  );
  const selected = sorted.find((e) => e.id === selectedId) || null;
  const modified = (entry) => {
    if (!entry?.updatedAt) return "Date unavailable";
    const date = new Date(entry.updatedAt);
    return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
  };
  P.useEffect(() => {
    if (!selectedId && sorted.length) setSelectedId(sorted[0].id);
    else if (selectedId && !sorted.some((e) => e.id === selectedId))
      setSelectedId(sorted[0]?.id ?? null);
  }, [sorted, selectedId]);
  P.useEffect(() => {
    let active = true;
    setMessage("");
    setPreviewRecord(null);
    if (!selectedId) return;
    jd(selectedId)
      .then((s) => {
        if (active) setPreviewRecord({ id: selectedId, snapshot: s });
      })
      .catch((e) => {
        if (active) setMessage(e instanceof Error ? e.message : String(e));
      });
    return () => {
      active = false;
    };
  }, [selectedId]);
  const load = async (entry = selected) => {
    if (!entry || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const saved = await jd(entry.id);
      loadProjectSnapshot(saved);
      const patch = dHe({
        storedSelection: saved.carrierIntegralSelection,
        storedSynthLab: saved.carrierIntegralSynthLab,
        storedHarmonicXplore: saved.carrierIntegralHarmonicXplore
      });
      const state = pe.getState();
      if (patch.selectionPatch) state.setCarrierIntegralSelection(patch.selectionPatch);
      if (patch.synthLabPatch) state.setCarrierIntegralSynthLab(patch.synthLabPatch);
      if (patch.harmonicXplorePatch)
        state.setCarrierIntegralHarmonicXplore(patch.harmonicXplorePatch);
      onClose();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const [exportStatus, setExportStatus] = P.useState("");
  const exportPNG = async () => {
    if (!selected || busy) return;
    setBusy(true);
    setMessage("");
    setExportStatus("");
    try {
      const saved = await Y7(selected.id);
      if (saved.updatedAt !== selected.updatedAt)
        throw Error("Saved Figure changed since selection. Select it again before exporting.");
      if (!saved.snapshot?.spectralSnapshot) throw Error("Selected Figure has no saved raster.");
      const result = await __XenSFPNG01.export(saved.snapshot, saved.name);
      setExportStatus("Exported " + result.name);
    } catch (error) {
      setMessage("PNG export failed: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!selected || busy) return;
    if (!window.confirm('Delete saved carrier "' + selected.name + '"? This cannot be undone.'))
      return;
    setBusy(true);
    setMessage("");
    try {
      await pFe(selected.id); // Authoritative IndexedDB delete + reactive library entry update.
      setPreviewRecord(null);
      setSelectedId(sorted.find((e) => e.id !== selected.id)?.id ?? null);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return u.jsxs("div", {
    "data-f34-library-popup": "true",
    role: "dialog",
    "aria-modal": "false",
    "aria-label": "Saved carrier figures",
    className: "f34-library-popover",
    onKeyDown: (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    },
    children: [
      u.jsxs("div", {
        className: "f34-library-head",
        children: [
          u.jsx("strong", { children: "Saved Carriers" }),
          u.jsx("button", {
            type: "button",
            onClick: onClose,
            "aria-label": "Close Lab Library",
            children: "×"
          })
        ]
      }),
      sorted.length
        ? u.jsxs("div", {
            className: "f34-library-grid",
            children: [
              u.jsx("div", {
                className: "f34-library-list",
                role: "listbox",
                "aria-label": "Saved Carrier Projects",
                children: sorted.map((entry) =>
                  u.jsxs(
                    "button",
                    {
                      type: "button",
                      role: "option",
                      "aria-selected": entry.id === selectedId,
                      "data-f34-library-entry": entry.id,
                      className:
                        entry.id === selectedId
                          ? "f34-library-entry selected"
                          : "f34-library-entry",
                      onClick: () => setSelectedId(entry.id),
                      onDoubleClick: () => void load(entry),
                      children: [
                        u.jsx("span", {
                          className: "f37-library-entry-name",
                          children: entry.name
                        }),
                        u.jsx("span", {
                          className: "f37-library-entry-modified",
                          children: "Modified " + modified(entry)
                        })
                      ]
                    },
                    entry.id
                  )
                )
              }),
              u.jsxs("div", {
                className: "f34-library-preview",
                children: [
                  u.jsx("div", {
                    className: "f34-library-current-name",
                    title: selected?.name || "",
                    children: selected?.name || ""
                  }),
                  u.jsx(__F34LibrarySmallView, {
                    snapshot: previewRecord?.id === selectedId ? previewRecord.snapshot : null
                  }),
                  u.jsx("div", {
                    className: "f37-library-modified",
                    children: selected ? "Modified: " + modified(selected) : ""
                  }),
                  u.jsxs("div", {
                    className: "f37-library-actions",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        className: "f34-library-load",
                        onClick: () => void load(),
                        disabled: busy || !selected,
                        "aria-label": busy ? "Loading carrier" : "Load Carrier",
                        children: u.jsxs(P.Fragment, {
                          children: [
                            u.jsx("span", {
                              "aria-hidden": true,
                              className: "f34-library-load-arrow",
                              children: u.jsx("svg", {
                                viewBox: "0 0 24 24",
                                focusable: "false",
                                children: u.jsx("path", { d: "M12 2L23 13H17V23H7V13H1Z" })
                              })
                            }),
                            u.jsx("span", {
                              className: "f34-library-load-label",
                              children: busy ? "Working…" : "Load Carrier"
                            }),
                            u.jsx("span", {
                              "aria-hidden": true,
                              className: "f34-library-load-arrow",
                              children: u.jsx("svg", {
                                viewBox: "0 0 24 24",
                                focusable: "false",
                                children: u.jsx("path", { d: "M12 2L23 13H17V23H7V13H1Z" })
                              })
                            })
                          ]
                        })
                      }),
                      u.jsx("button", {
                        type: "button",
                        "aria-label": "Delete selected carrier",
                        title: "Delete selected carrier",
                        className: "f37-library-delete",
                        onClick: () => void remove(),
                        disabled: busy || !selected,
                        children: "×"
                      })
                    ]
                  }),
                  u.jsx("button", {
                    type: "button",
                    "data-f34-export-png": "true",
                    "aria-label": "Export PNG",
                    title:
                      "Export selected saved Figure as a portable, lossless Spectral Forge PNG",
                    className: "f34-library-load f34-library-export-png",
                    disabled: busy || !selected,
                    onClick: () => void exportPNG(),
                    children: u.jsxs(P.Fragment, {
                      children: [
                        u.jsx("span", {
                          "aria-hidden": true,
                          className: "f34-library-load-arrow",
                          children: u.jsx("svg", {
                            viewBox: "0 0 24 24",
                            focusable: "false",
                            children: u.jsx("path", { d: "M12 22L1 11H7V1H17V11H23Z" })
                          })
                        }),
                        u.jsx("span", {
                          className: "f34-library-load-label",
                          children: busy ? "Working…" : "Export PNG"
                        }),
                        u.jsx("span", {
                          "aria-hidden": true,
                          className: "f34-library-load-arrow",
                          children: u.jsx("svg", {
                            viewBox: "0 0 24 24",
                            focusable: "false",
                            children: u.jsx("path", { d: "M12 22L1 11H7V1H17V11H23Z" })
                          })
                        })
                      ]
                    })
                  }),
                  u.jsx("button", {
                    type: "button",
                    "data-f34-send-to-melodic": "true",
                    disabled: busy || !selected,
                    "aria-label": "Send to Melodic Loop",
                    title: "Send selected saved Figure Project to Melodic Loop",
                    className: "f34-library-load f34-library-send-to-melodic",
                    style: {
                      marginTop: 8,
                      width: "100%",
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: 5,
                      padding: "8px 6px",
                      fontSize: 11,
                      lineHeight: 1.35,
                      whiteSpace: "normal",
                      textAlign: "center"
                    },
                    onClick: () => {
                      if (!selected || busy) return;
                      setBusy(true);
                      setMessage("Preparing structured Figure Project transfer…");
                      void __xenSendSavedFigureProject(selected.id, selected.updatedAt)
                        .then(() => onClose())
                        .catch((error) =>
                          setMessage(
                            "Send to Melodic Loop failed: " +
                              (error instanceof Error ? error.message : String(error))
                          )
                        )
                        .finally(() => setBusy(false));
                    },
                    children: u.jsx("span", {
                      children: busy ? "Sending…" : "Send to Melodic Loop"
                    })
                  })
                ]
              })
            ]
          })
        : u.jsx("div", {
            className: "f34-library-empty",
            children: "No saved carriers yet. Enter a project name and use Save."
          }),
      exportStatus
        ? u.jsx("div", {
            role: "status",
            className: "f34-library-export-status",
            children: exportStatus
          })
        : null,
      message
        ? u.jsx("div", { role: "alert", className: "f34-library-error", children: message })
        : null
    ]
  });
}
function jHe({ onOpenInSpectralForge: e, compact = false }) {
  const [open, setOpen] = P.useState(false),
    [intent, setIntent] = P.useState(null),
    [externalEditor, setExternalEditor] = P.useState(false),
    wrapper = P.useRef(/** @type {HTMLDivElement | null} */ (null));
  P.useEffect(() => {
    const receive = (event) => {
      const request = XB(event) ?? QE();
      if (request) {
        setIntent(request);
        setExternalEditor(true);
        setOpen(true);
      }
    };
    const initial = QE();
    if (initial) {
      setIntent(initial);
      setExternalEditor(true);
      setOpen(true);
    }
    const listener = (event) => receive(event.detail);
    window.addEventListener(uS, listener);
    return () => window.removeEventListener(uS, listener);
  }, []);
  P.useEffect(() => {
    if (!open || !compact || externalEditor) return;
    const outside = (event) => {
      if (wrapper.current && !wrapper.current.contains(event.target)) setOpen(false);
    };
    const esc = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [open, compact, externalEditor]);
  const close = () => {
    setOpen(false);
    setIntent(null);
    setExternalEditor(false);
  };
  return u.jsxs("div", {
    ref: wrapper,
    className: compact ? "f34-library-anchor" : "",
    children: [
      u.jsxs("button", {
        type: "button",
        onClick: () => {
          if (open) close();
          else {
            setIntent(null);
            setExternalEditor(false);
            setOpen(true);
          }
        },
        className: compact
          ? "f33-figure-projects group flex items-center gap-2 rounded border border-fuchsia-700/70 bg-fuchsia-950/20 px-2 py-1 text-left transition hover:border-fuchsia-400 hover:bg-fuchsia-900/25"
          : "group flex w-full items-center gap-3 rounded border border-fuchsia-700/70 bg-fuchsia-950/20 px-3 py-2 text-left transition hover:border-fuchsia-400 hover:bg-fuchsia-900/25",
        title: "Figure Projects · saved carrier drawings without specific timbre (Lab Library)",
        "data-xensonar-gesture-projects-button": "true",
        "data-xensonar-carrier-integral-panel": "true",
        "data-xensonar-gesture-projects-single-rainbow": "true",
        "aria-expanded": open,
        "aria-haspopup": "dialog",
        children: [
          /* SAVE-UNIT-01: the Spectral Forge symbol (carrier line with its overtones, as next to Undo in the Forge) instead of the rainbow emoji */ u.jsx(
            "svg",
            {
              width: 36,
              height: 25,
              viewBox: "0 0 32 22",
              "aria-hidden": "true",
              fill: "none",
              strokeLinecap: "round",
              className: "xen-figure-projects-mark",
              style: {
                display: "block",
                flex: "0 0 auto",
                filter: "drop-shadow(0 0 6px rgba(217,70,239,0.45))"
              },
              children: globalThis.__xenSymForgeLines(3)
            }
          ),
          u.jsxs("span", {
            className: "min-w-0",
            children: [
              u.jsx("span", {
                className:
                  "block text-[12px] font-black uppercase tracking-[0.16em] text-fuchsia-100 group-hover:text-white",
                children: "FIGURE PROJECTS"
              }),
              u.jsx("span", {
                className:
                  "mt-0.5 block text-[10px] uppercase tracking-[0.18em] text-fuchsia-300/70",
                children: "Lab Library"
              })
            ]
          })
        ]
      }),
      open
        ? compact && !externalEditor
          ? u.jsx(__F34CompactLibrary, { onClose: close })
          : u.jsx(DHe, {
              onClose: close,
              onOpenInSpectralForge: e,
              initialFocusIntent: intent,
              onInitialFocusConsumed: (token) => {
                _He(token);
                setIntent(null);
              }
            })
        : null
    ]
  });
}

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const WHe =
  "No custom stamps saved yet. Use the stamp tool to capture an area or load a preset and save it here.";
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
/* __F35611DonorIntent declared in src/forge/00_forge_hearing_lazy_proxy.js */
