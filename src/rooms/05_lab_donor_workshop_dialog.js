/**
 * Material Forge — Unified 4-Mode Donor Workshop Dialog, Launcher & Lab Exports
 *
 * Extracted from `src/rooms/lab.js` (final file in the `js-019-xen-room-lab` IIFE).
 * Hosts all four Donor transfer modes in one workshop dialog:
 *   1. Timbre & Material (Analysis & Recipes)
 *   2. Rich Transfer · Phrase (Retune Recording)
 *   3. Rich Transfer · Spectral (Stereo Passage Implant)
 *   4. Dual Donor (Combine A + B)
 *
 * Zone: COLD (studio dialog UI & chunk module export).
 */

// ============================================================================
// 1. Unified 4-Mode Donor Workshop Dialog
// ============================================================================
/**
 * The Donor Workshop with its four ways to use a donor. Works directly on the recipe of the Forge; "Apply" makes the donor sound in the figure.
 * @param {{ onClose: () => void, initialMode?: string | null }} props
 */
function __F341WorkbenchDialog({ onClose, initialMode = null }) {
  const hybridState = P.useSyncExternalStore(__F352Runtime.subscribe, __F352Runtime.getSnapshot, __F352Runtime.getSnapshot);
  const session = P.useSyncExternalStore(__F352Session.subscribe, __F352Session.getSnapshot, __F352Session.getSnapshot);
  const runtime = cU();
  const wb = P.useSyncExternalStore(__F341Workbench.subscribe, __F341Workbench.getSnapshot, __F341Workbench.getSnapshot);
  const listeningMode = __useForgeListeningMode();
  const /** @type {import('../ts/forge/dualDonor').WorkshopRecipe} */ config = wb.config;
  const model = runtime.model;
  const materialMode = config.params.materialPilot;
  const hybrid = materialMode ? model?.hybrid?.sourceGrains ?? model?.hybrid : model?.hybrid;
  const source = runtime.source;
  const body = materialMode ? hybrid?.workbenchAnalysis ?? model?.bodyV3 : model?.bodyV3;

  /** @returns {"timbre" | "phrase" | "spectral" | "dual"} */
  const resolveInitialMode = () => {
    if (initialMode && ["timbre", "phrase", "spectral", "dual"].includes(initialMode)) return /** @type {"timbre" | "phrase" | "spectral" | "dual"} */ (initialMode);
    if (listeningMode.value === "rich-transfer") return "spectral";
    if (__forgeRichActive(config.params)) return "phrase";
    return "timbre";
  };

  const [workshopMode, setWorkshopMode] = P.useState(resolveInitialMode);
  const [dualSeen, setDualSeen] = P.useState(() => resolveInitialMode() === "dual");
  const lastTimbrePreset = P.useRef(
    __forgeRichActive(config.params)
      ? "material-flow-original"
      : config.preset && config.preset !== "custom"
        ? config.preset
        : "material-flow-original"
  );
  const [layer, setLayer] = P.useState(/** @type {import('../ts/forge/dualDonor').AnalysisLayer} */ ("dynamics"));
  const [range, setRange] = P.useState(/** @type {[number, number] | null} */ (null));
  const [point, setPoint] = P.useState(/** @type {number | null} */ (null));
  const [viewport, setViewport] = P.useState([0, 1]);
  const [heat, setHeat] = P.useState(/** @type {import('../ts/forge/dualDonor').SpectrumHeat | null} */ (null));
  const [busy, setBusy] = P.useState(false);
  const [error, setError] = P.useState("");
  const [showOutput, setShowOutput] = P.useState(false);
  const [presetName, setPresetName] = P.useState("");
  const [previewPending, setPreviewPending] = P.useState(false);
  const [showLibrary, setShowLibrary] = P.useState(
    () => typeof window === "undefined" || typeof window.matchMedia !== "function" || window.matchMedia("(min-width:1280px)").matches
  );
  const [showRack, setShowRack] = P.useState(false);
  const canvas = P.useRef(/** @type {HTMLCanvasElement | null} */ (null));
  const outputCanvas = P.useRef(/** @type {HTMLCanvasElement | null} */ (null));
  const drag = P.useRef(/** @type {{ start: number, x: number } | null} */ (null));
  const dialog = P.useRef(/** @type {HTMLElement | null} */ (null));
  const [selectedRun, setSelectedRun] = P.useState(/** @type {number | null} */ (null));
  const [linkMode, setLinkMode] = P.useState("carrier");
  const operation = P.useRef(0);
  const keyboardAnchor = P.useRef(/** @type {number | null} */ (null));
  const activity = P.useRef(/** @type {import('../ts/forge/dualDonor').WorkshopActivity | null} */ (null));
  const activityDisposed = P.useRef(false);

  const dualMode = workshopMode === "dual";
  const spectralMode = workshopMode === "spectral";
  const phraseMode = workshopMode === "phrase";
  const timbreMode = workshopMode === "timbre";

  P.useEffect(() => {
    if (workshopMode === "phrase" && !__forgeRichActive(__F341Workbench.getSnapshot().config.params)) {
      __F341Workbench.preset("gestalt-phrase");
    } else if (workshopMode === "timbre" && __forgeRichActive(__F341Workbench.getSnapshot().config.params)) {
      __F341Workbench.preset(lastTimbrePreset.current || "material-flow-original");
    }
  }, []);

  P.useEffect(() => {
    if (!__forgeRichActive(config.params) && config.preset && config.preset !== "custom") {
      lastTimbrePreset.current = config.preset;
    }
  }, [config.preset, config.params]);

  P.useEffect(() => {
    const node = dialog.current;
    const header = node?.querySelector(".f341-header");
    if (!node || !header) return;
    const measure = () => node.style.setProperty("--f351-header-height", Math.ceil(header.getBoundingClientRect().height) + "px");
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    if (observer && header instanceof Element) observer.observe(header);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const carrierState = P.useSyncExternalStore(pe.subscribe, pe.getState, pe.getState);
  const selection = P.useMemo(() => (source && hybrid ? __f341Selection(/** @type {any} */ (source), /** @type {any} */ (model)) : null), [source, model, false, materialMode]);
  const analysed = selection && point != null ? point * selection.duration - selection.eventStart : null;
  const frame = analysed != null && analysed >= 0 && analysed <= /** @type {NonNullable<typeof selection>} */ (selection).eventDuration
    ? body.frames[Math.max(0, Math.min(body.frames.length - 1, Math.round(analysed / Math.max(1e-9, body.frameHopSec))))]
    : null;
  const metrics = __F341Workbench.metrics(frame);
  const hybridActive = materialMode;
  const artifact = hybridState.result;
  const output = hybridActive
    ? (artifact ? { ...artifact, mantle: artifact.spectrum } : null)
    : __F341Workbench.getOutput();
  const currentKey = hybridActive
    ? __F352Runtime.identity()
    : (typeof __F33CurrentKey === "function" ? __F33CurrentKey() : null);
  const outputCurrent = !!output && output.key === currentKey && (hybridActive || output.configKey === __F341Workbench.fingerprint());
  const materialSignature = JSON.stringify([
    config.params.materialPilot,
    config.params.planning,
    config.params.referenceStart,
    config.params.referenceEnd,
    config.params.engine,
    config.params.windowMode,
    config.params.windowId,
    config.params.materialPolicy,
    config.params.selectionTolerance,
    config.regions,
  ]);
  const validation = P.useMemo(() => {
    try {
      return { model: hybrid ? __F341Workbench.materialModel(hybrid, config) : null, error: "" };
    } catch (e) {
      return { model: null, error: e.message };
    }
  }, [hybrid, materialSignature]);
  const effectiveModel = validation.model;
  const duration = Zp(carrierState.materialExport.bars, carrierState.materialExport.bpm, carrierState.materialExport.beatsPerBar);
  const planRate = outputCurrent ? output.buffer.sampleRate : 48000;
  const planned = __F341UseMaterialPlan({ effectiveModel, carrierState, duration, planRate, config });
  const materialError = validation.error || planned.error;
  const runs = outputCurrent && output.material?.runs ? output.material.runs : planned.runs;
  const rawIndex = hybrid?.sourceIndex;
  const choiceIndex = effectiveModel?.sourceIndex ?? rawIndex;
  const frameIndex = frame ? body.frames.indexOf(frame) : -1;
  P.useEffect(() => {
    const prior = /** @type {HTMLElement | null} */ (document.activeElement), overflow = document.body.style.overflow;
    return document.body.style.overflow = "hidden", dialog.current?.focus(), () => {
      document.body.style.overflow = overflow, prior?.focus?.();
    };
  }, []);
  P.useEffect(() => {
    setRange(null), setPoint(null), setSelectedRun(null), setViewport([0, 1]);
  }, [source, false, materialMode]);
  P.useEffect(() => {
    setError("");
  }, [config, workshopMode]);
  const workbenchActivity = __f35624WorkbenchActivity({ operation, activity, disposed: activityDisposed, setBusy, setPreviewPending, setError });
  P.useEffect(() => (activityDisposed.current = false, () => workbenchActivity.dispose()), []);
  __F341UseWorkshopVisuals({ selection, source, setHeat, setError, body, canvas, effectiveModel, hybrid, heat, config, layer, range, point, viewport, materialError, linkMode, runs, selectedRun, showOutput, outputCanvas, output, workshopMode });
  const { down, move, up } = __f35623WorkbenchCanvasInteractions({ drag, keyboardAnchor, setLayer, setLinkMode, setPoint, setRange, selection: /** @type {import('../ts/forge/dualDonor').WorkshopSelection} */ (selection), hybrid, runs, setSelectedRun });
  const activate = () => {
    if (materialError) throw Error(materialError);
    if (!hybrid) throw Error("Please extract donor material first.");
    if (Vt.stop(), xt.stop(), !Vt.selectDonor()) throw Error("Could not activate donor.");
    pe.getState().setCarrierDonorV2DonorUseMode("timbre_projection");
  };
  const close = () => {
    workbenchActivity.cancel(!!activity.current || ["analyzing", "rendering", "playing"].includes(Vt.getSnapshot().phase)), __ForgeTransportAccess.stop(), onClose();
  };
  const stopPreview = () => {
    workbenchActivity.cancel(true);
    __ForgeTransportAccess.stop();
  };
  const preview = async () => {
    const id = workbenchActivity.begin("preview");
    if (null !== id) try {
      if (await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0))), !workbenchActivity.isCurrent(id)) return;
      if (listeningMode.value === "rich-transfer") __ForgeListeningMode.choose("donor", { prepare: false });
      if (activate(), !workbenchActivity.isCurrent(id)) return;
      const s = pe.getState();
      await LU(s.spectralData, Zp(s.materialExport.bars, s.materialExport.bpm, s.materialExport.beatsPerBar), { loopPreview: s.materialExport.loopPreview });
    } catch (e) {
      workbenchActivity.error(id, e);
    } finally {
      workbenchActivity.finish(id);
    }
  };
  const switchMode = (/** @type {string} */ next) => {
    stopPreview();
    setError("");
    if (next === "dual") {
      setDualSeen(true);
      setWorkshopMode("dual");
      return;
    }
    if (next === "spectral") {
      setWorkshopMode("spectral");
      return;
    }
    if (next === "phrase") {
      if (listeningMode.value === "rich-transfer") __ForgeListeningMode.choose("donor", { prepare: false });
      if (!__forgeRichActive(__F341Workbench.getSnapshot().config.params)) __F341Workbench.preset("gestalt-phrase");
      setWorkshopMode("phrase");
      return;
    }
    if (listeningMode.value === "rich-transfer") __ForgeListeningMode.choose("donor", { prepare: false });
    if (__forgeRichActive(__F341Workbench.getSnapshot().config.params)) {
      __F341Workbench.preset(lastTimbrePreset.current || "material-flow-original");
    }
    setWorkshopMode("timbre");
  };
  const applyAndReturn = () => {
    try {
      if (spectralMode) {
        __ForgeListeningMode.choose("rich-transfer");
        workbenchActivity.cancel(false);
        onClose();
        return;
      }
      if (dualMode) {
        workbenchActivity.cancel(false);
        onClose();
        return;
      }
      if (phraseMode && !__forgeRichActive(__F341Workbench.getSnapshot().config.params)) {
        __F341Workbench.preset("gestalt-phrase");
      }
      __ForgeListeningMode.choose("donor", { prepare: false });
      activate();
      workbenchActivity.cancel(false);
      onClose();
    } catch (e) {
      setError(e.message);
    }
  };
  const action = /** @type {import('../ts/forge/dualDonor').WorkshopButton} */ (text, click, disabled = false, extra = {}) => u.jsx("button", { type: "button", onClick: click, disabled, ...extra, children: text }), roleNames = { include: "Include", exclude: "Exclude", texture: "Emphasize Noise", tonal: "Emphasize tonal" }, availableRoles = materialMode || phraseMode ? { include: roleNames.include, exclude: roleNames.exclude } : roleNames, keydown = __f35623WorkbenchKeyboard({ canvas, selection, point, viewport, setPoint, setLinkMode, keyboardAnchor, setRange, close, dialog, runtime, preview, stopPreview, previewPending }), controls = __f35631WorkbenchControlDescriptors({ hybrid, sourceMode: false }), analysisText = { material: "Turquoise shows allowed source windows. Green: similar within the chosen tolerance. Blue: allowed in varying motion. Pink: similarity criterion not met. Manual Include regions replace window selection.", noise: "Pink shows analyzed aperiodicity for each time window. Markings are your interpretation.", pitch: "Green shows pitch-estimation confidence. The line in the spectrogram is the measured fundamental frequency.", resonance: "Yellow shows measured spectral peaks.", dynamics: "Blue shows relative analysis level. Level compensation controls local balancing during transfer.", attack: "Violet: brief observed level increase, possible attack. Gold: gradual onset. " + __F347OnsetText(body) };
  const reanalyse = async () => {
    if (!range || !source || !selection) return;
    const id = workbenchActivity.begin("reanalyse");
    if (null === id) return;
    let /** @type {number | null} */ ticket = null, committed = false;
    try {
      Vt.stop(), xt.stop();
      const start = range[0] * selection.duration, dur = (range[1] - range[0]) * selection.duration;
      if (dur < 0.025 || dur > 8) throw Error("Please mark a region between 25 ms and 8 seconds.");
      const next = { ...source, importStartSec: /** @type {number} */ (source.importStartSec) + start, importDurationSec: dur };
      ticket = Vt.beginReplacement(next);
      const prepared = await kE(next, () => !workbenchActivity.isCurrent(id) || Vt.getSnapshot().generation !== ticket);
      if (!workbenchActivity.isCurrent(id) || Vt.getSnapshot().generation !== ticket) return;
      Vt.commitExtraction(ticket, next, prepared) ? (committed = true, pe.getState().setSpectralEmbodimentSourceAsset(/** @type {any} */ (next))) : workbenchActivity.error(id, new Error("Reanalysis discarded. The previous donor is preserved."));
    } catch (e) {
      !committed && workbenchActivity.isCurrent(id) && null != ticket && Vt.getSnapshot().generation === ticket && Vt.failExtraction(ticket, e);
      workbenchActivity.error(id, e);
    } finally {
      workbenchActivity.finish(id);
    }
  };
  const markRegion = (/** @type {string} */ role) => {
    if (range) try {
      __F341Workbench.addRegion(...range, role), setError("");
    } catch (e) {
      setError(e.message);
    }
  };
  const MODE_TABS = [
    { id: "timbre", label: "Timbre & Material", sub: "Analysis & Recipes", controls: "f35634-single-panel" },
    { id: "phrase", label: "Rich Transfer \xB7 Phrase", sub: "Retune Recording", controls: "f35634-single-panel", dataAttr: "data-forge-rich-enable" },
    { id: "spectral", label: "Rich Transfer \xB7 Spectral", sub: "Stereo Passage Implant", controls: "dw-spectral-panel", dataAttr: "data-forge-spectral-enable" },
    { id: "dual", label: "Dual Donor", sub: "Combine A + B", controls: "f35634-dual-panel", dataAttr: "data-f35634-open" }
  ];
  const roomTitle = dualMode ? "Dual Donor Assembly" : spectralMode ? "Rich Transfer \xB7 Spectral Implant" : phraseMode ? "Rich Transfer \xB7 Phrase Transfer" : materialMode ? "Timbre & Sound Material" : "Timbre & Sound Form";
  const sourceSubtitle = dualMode ? "Blend and cross-link two donor recordings into a single hybrid source" : spectralMode ? "Shapes painted Carrier voices from stereo audio passage harmonics & accents" : source ? source.fileName + " \xB7 " + /** @type {number} */ (source.importStartSec).toFixed(2) + "\u2013" + (/** @type {number} */ (source.importStartSec) + /** @type {number} */ (source.importDurationSec)).toFixed(2) + " s" : "Load audio in Sound Material or pick a saved donor from the Library";
  const applyDisabled = spectralMode ? false : dualMode ? false : !hybrid || busy || !!materialError;
  const applyLabel = spectralMode ? "Activate Spectral & Return" : phraseMode ? "Activate Phrase & Return" : dualMode ? "Return to Forge" : "Apply & Return to Forge";
  const transportBar = u.jsxs("div", { className: "dw-transport-bar", children: [
    u.jsxs("div", { className: "dw-transport-left", children: [
      action("rendering" === runtime.phase ? "Cancel Rendering" : "playing" === runtime.phase ? "\u25A0 Stop" : previewPending ? "Cancel\u2026" : hybridActive && session.recipe.enabled && session.recipe.amount > 0 ? "\u25B6 Listen to Combination" : "\u25B6 Listen to Figure", () => previewPending || "rendering" === runtime.phase || "playing" === runtime.phase ? stopPreview() : void preview(), busy && !previewPending && "rendering" !== runtime.phase, { "data-f341-preview": "true", className: "dw-btn-primary" + ("playing" === runtime.phase ? " is-playing" : "") }),
      action("Listen to Original", () => {
        (async () => {
          const id = workbenchActivity.begin("original");
          if (null !== id) try {
            await S5e("original", () => {
            });
          } catch (e) {
            workbenchActivity.error(id, e);
          } finally {
            workbenchActivity.finish(id);
          }
        })();
      }, busy, { className: "dw-btn-secondary" }),
      timbreMode && u.jsxs("label", { className: "dw-recipe-picker", children: [
        u.jsx("span", { className: "dw-field-label", children: "Recipe" }),
        u.jsx("select", { "aria-label": "Donor Workshop Preset", className: "dw-select", value: config.preset, onChange: (/** @type {Xen.FieldInput} */ e) => {
          const v = e.currentTarget.value;
          if ("__save_recipe__" === v) {
            document.querySelector("[aria-label='Name your custom recipe']")?.focus();
            return;
          }
          __F341Workbench.preset(v);
          if (v === "gestalt-phrase") setWorkshopMode("phrase");
        }, children: [...["Listening modes \xB7 interpretations", "Spectral Listening Modes", "Custom Recipes"].map((label, group) => u.jsx("optgroup", { label, children: __f35645PresetItems(__F341Workbench.getPresets(), group).map((item) => u.jsx("option", { value: item.id, children: item.name }, item.id)).concat(2 !== group || __F341Workbench.getPresets().some((item) => item.id.startsWith("user-")) ? [] : [u.jsx("option", { value: "__save_recipe__", children: "Save custom recipe below \u2026" })]) }, label)), "custom" === config.preset ? u.jsx("option", { value: "custom", children: "Custom" }) : null] })
      ] })
    ] }),
    u.jsxs("div", { className: "dw-transport-right", children: [
      output?.mantle && action(showOutput ? "Hide Spectrum" : "Result Spectrum", () => setShowOutput(!showOutput), false, { className: "dw-btn-ghost" + (showOutput ? " is-active" : "") }),
      action("\u21B6", () => __F341Workbench.undo(), !wb.canUndo || busy, { title: "Undo last change", "aria-label": "Undo", className: "dw-btn-icon" }),
      action("\u21B7", () => __F341Workbench.redo(), !wb.canRedo || busy, { title: "Redo change", "aria-label": "Redo", className: "dw-btn-icon" }),
      action("Reset", () => {
        __F341Workbench.reset();
        if (phraseMode) __F341Workbench.preset("gestalt-phrase");
        setError("");
      }, busy, { title: "Reset recipe and clear donor markings", className: "dw-btn-ghost" })
    ] })
  ] });
  // Without a selection (the mask was moved) there is nothing to show, even while markings remain.
  const analysisSection = selection ? u.jsxs(u.Fragment, { children: [
    __f35623WorkbenchAnalysisView({ action, analysisText, availableRoles, body, busy, canvas, choiceIndex, config, down, drag, frame, frameIndex, hybrid, layer, mark: markRegion, materialMode: materialMode || phraseMode, metrics, move, point, range, reanalyse, selection, setLayer, setViewport, source, sourceMode: false, up }),
    config.regions.length ? u.jsxs("div", { className: "f341-regions", children: [u.jsx("strong", { children: "Active Markings" }), ...config.regions.map((r) => u.jsxs("span", { className: "f341-region", children: [roleNames[r.role] + " \xB7 " + (r.start * selection.duration).toFixed(2) + "\u2013" + (r.end * selection.duration).toFixed(2) + " s", action("\xD7", () => __F341Workbench.removeRegion(r.id), false, { "aria-label": "Remove marking" })] }, r.id))] }) : null
  ] }) : null;
  return u.jsx("div", { className: "f341-backdrop", onPointerDown: (e) => e.stopPropagation(), children: u.jsxs("section", { ref: dialog, tabIndex: -1, role: "dialog", "aria-modal": "true", "aria-label": "Donor Workshop", className: "f341-dialog f349-dialog f350-dialog f351-dialog dw-dialog " + (showLibrary || showRack ? "f349-docked" : "f349-expanded") + (dualMode ? " f35634-dual-mode" : ""), onKeyDown: keydown, onKeyUp: (e) => {
    "Shift" === e.key && (keyboardAnchor.current = null);
  }, children: [
    u.jsxs("header", { className: "f341-header dw-header", children: [
      u.jsxs("div", { className: "dw-header-top", children: [
        u.jsxs("div", { className: "dw-header-brand", children: [
          u.jsx("div", { className: "f341-eyebrow", children: "SPECTRAL FORGE \xB7 DONOR WORKSHOP" }),
          u.jsx("h2", { children: roomTitle }),
          u.jsx("p", { className: "dw-header-sub", children: sourceSubtitle })
        ] }),
        u.jsxs("div", { className: "dw-header-actions", children: [
          !dualMode && u.jsxs("div", { className: "dw-dock-toggles", children: [
            action(showLibrary ? "Library \u2713" : "Library", () => setShowLibrary((v) => !v), false, { "data-f349-toggle-library": "true", "aria-pressed": showLibrary, "aria-expanded": showLibrary, "aria-controls": showLibrary ? "f351-library-panel" : void 0, className: "dw-btn-toggle" + (showLibrary ? " is-active" : "") }),
            timbreMode ? action(showRack ? "Cecilia \u2713" : "Cecilia", () => setShowRack((v) => !v), false, { "data-f351-toggle-rack": "true", "aria-label": showRack ? "Close Cecilia combination" : "Open Cecilia combination", "aria-pressed": showRack, "aria-expanded": showRack, "aria-controls": showRack ? "f351-combination-panel" : void 0, className: "dw-btn-toggle" + (showRack ? " is-active" : "") }) : null
          ] }),
          action(applyLabel, applyAndReturn, applyDisabled, { "data-f342-apply": "true", className: "dw-btn-primary" }),
          action("Close", close, false, { "aria-label": "Close Donor Workshop", className: "dw-btn-secondary" })
        ] })
      ] }),
      u.jsx("nav", { className: "dw-mode-rail", role: "tablist", "aria-label": "Donor Transfer Methods", children: MODE_TABS.map((tab) => {
        const selected = workshopMode === tab.id;
        const extra = tab.dataAttr ? { [tab.dataAttr]: "true" } : {};
        return u.jsxs("button", { type: "button", role: "tab", "aria-selected": selected, "aria-controls": tab.controls, className: "dw-mode-tab" + (selected ? " is-active" : ""), onClick: () => switchMode(tab.id), ...extra, children: [
          u.jsxs("span", { className: "dw-mode-tab-title", children: [
            u.jsx("span", { className: "dw-mode-dot", "aria-hidden": "true", children: selected ? "\u25CF" : "\u25CB" }),
            u.jsx("span", { children: tab.label })
          ] }),
          u.jsx("span", { className: "dw-mode-tab-sub", children: tab.sub })
        ] }, tab.id);
      }) })
    ] }),
    __f35622WorkbenchDock({ showLibrary, showRack: timbreMode && showRack, setShowLibrary, setShowRack, action }),
    spectralMode ? u.jsx("div", { id: "dw-spectral-panel", role: "tabpanel", "aria-label": "Rich Transfer \xB7 Spectral", className: "f349-workspace dw-workspace", children: u.jsx(RichTransferForgeLab, {}) }) : null,
    !dualMode && !spectralMode ? u.jsxs("div", { id: "f35634-single-panel", role: "tabpanel", "aria-label": phraseMode ? "Rich Transfer \xB7 Phrase" : "Timbre & Material", className: "f349-workspace dw-workspace", children: [
      timbreMode && showRack ? u.jsx("p", { className: "f351-main-hint", role: "status", children: hybridActive ? "Carrier leads time & pitch \xB7 Donor lends material \xB7 Cecilia adds vocal timbre." : "Cecilia is docked on the left as a second sound source." }) : null,
      error || materialError || runtime.error ? u.jsx("p", { role: "alert", className: "f341-error", children: materialError || error || runtime.error }) : null,
      wb.notice ? u.jsx("p", { role: "status", className: "f342-notice", children: wb.notice }) : null,
      "analyzing" === runtime.phase ? u.jsxs("p", { role: "status", className: "f342-notice", children: ["Analyzing new region \xB7 previous donor stays safe. ", action("Cancel", stopPreview)] }) : null,
      selection ? u.jsxs(u.Fragment, { children: [
        transportBar,
        (() => {
          const progress = __f344PreviewProgress(runtime, previewPending, planned, effectiveModel, body);
          return progress ? u.jsxs("div", { className: "f344-inline-progress", role: "status", "aria-live": "polite", children: [null !== progress.progress ? u.jsx("progress", { max: 1, value: progress.progress, "aria-label": "Donor render progress" }) : null, u.jsx("span", { children: progress.text })] }) : null;
        })(),
        phraseMode ? u.jsx(__F356GestaltPanel, { range, selection, material: outputCurrent ? output.material : planned }) : config.params.gestaltPilot ? u.jsx(__F356GestaltPanel, { range, selection, material: outputCurrent ? output.material : planned }) : materialMode && u.jsx(__F356MaterialPanel, { range, selection, material: outputCurrent ? output.material : null }),
        timbreMode && config.params.signaturePilot && u.jsxs("div", { className: "f347-control-group", children: [u.jsx("h4", { children: "Donor signature \xB7 experiment" }), u.jsx("div", { className: "f341-controls", children: [u.jsx(__F341Control, controls.find((c) => "sourceSpectrum" === c.name)), u.jsx(__F341Control, controls.find((c) => "sourceMotion" === c.name)), u.jsx(__F341Control, controls.find((c) => "spectralCohesion" === c.name))] })] }),
        showOutput && output?.mantle ? u.jsxs("div", { className: "f341-output", children: [u.jsx("h3", { children: outputCurrent ? hybridActive && "SOURCE_PLUS_SYNTH" === artifact?.manifest.audioOrigin ? "Donor + Cecilia \xB7 Rendered Spectrum" : "Donor \xB7 Rendered Spectrum" : "Previous Result \xB7 Press Listen to Refresh" }), u.jsx("canvas", { ref: outputCanvas, "data-output": "true", "aria-label": "Spectrum of the rendered carrier-donor result" })] }) : null,
        phraseMode ? u.jsxs("details", { className: "dw-drawer", children: [
          u.jsx("summary", { children: "Source Regions & Include / Exclude Markings" }),
          u.jsx("div", { className: "dw-drawer-body", children: analysisSection })
        ] }) : u.jsxs("section", { className: "dw-stage-section", children: [
          u.jsxs("div", { className: "dw-section-head", children: [u.jsx("span", { className: "dw-card-kicker", children: "Donor Analysis & Regions" }), u.jsx("span", { className: "dw-card-note", children: "Drag on the spectrogram to mark Include or Exclude regions" })] }),
          analysisSection
        ] }),
        u.jsxs("div", { className: "dw-drawers-stack", children: [
          timbreMode ? __f35631WorkbenchExpertControls({ materialMode, sourceMode: false, config, controls, runs, outputCurrent, output, planned }) : null,
          __f35631WorkbenchABCompare({ action, wb, busy }),
          u.jsxs("details", { className: "dw-drawer", children: [
            u.jsx("summary", { children: "Save Custom Recipe or Donor Variant" }),
            u.jsx("div", { className: "dw-drawer-body", children: __f35631WorkbenchPresetSave({ presetName, setPresetName, setError, config, materialError, action }) })
          ] })
        ] })
      ] }) : u.jsxs("div", { className: "dw-empty-stage", children: [
        u.jsx("h3", { children: "No Donor Extracted Yet" }),
        u.jsx("p", { children: "Select a saved sound from the Library on the left, or mark an excerpt in Sound Material and click Extract Timbre. You can also switch directly to Rich Transfer \xB7 Spectral to work straight from your active audio mask." }),
        u.jsxs("div", { className: "dw-empty-actions", children: [
          action("Open Rich Transfer \xB7 Spectral", () => switchMode("spectral"), false, { className: "dw-btn-primary" }),
          !showLibrary && action("Show Donor Library", () => setShowLibrary(true), false, { className: "dw-btn-secondary" })
        ] })
      ] }),
      u.jsx(__F347Memory, {})
    ] }) : null,
    dualMode || dualSeen ? u.jsx(__F35634DualWorkbench, { activeSource: source, visible: dualMode }) : null
  ] }) });
}
// ============================================================================
// 2. Synth Lab Donor Workshop Launcher Card
// ============================================================================
function __F341WorkbenchEntry() {
  const state = cU(), [openMode, setOpenMode] = P.useState(/** @type {string | null} */ (null)), wb = P.useSyncExternalStore(__F341Workbench.subscribe, __F341Workbench.getSnapshot, __F341Workbench.getSnapshot), mode = __useForgeListeningMode(), spectralRecipe = P.useSyncExternalStore(__ForgePassageImplant.subscribe, __ForgePassageImplant.snapshot, __ForgePassageImplant.snapshot), session = P.useSyncExternalStore(__F352Session.subscribe, __F352Session.getSnapshot, __F352Session.getSnapshot);
  pe((s) => s.renderVersion);
  const isSpectral = mode.value === "rich-transfer";
  const isPhrase = !isSpectral && __forgeRichActive(wb.config.params);
  const activeMethodId = isSpectral ? "spectral" : isPhrase ? "phrase" : "timbre";
  const item = __F341Workbench.getPresets().find((p) => p.id === wb.config.preset);
  const spectralPresetName = __ForgePassageImplant.presets.find((p) => p.id === spectralRecipe.preset)?.name ?? "Custom";
  const activeMethodLabel = isSpectral ? "Rich Transfer \xB7 Spectral" : isPhrase ? "Rich Transfer \xB7 Phrase" : session.recipe.enabled && wb.config.params.materialPilot ? "Donor + Cecilia" : "Timbre & Material";
  const activeDetail = isSpectral ? spectralPresetName : isPhrase ? { flow: "Flow", lock: "Lock", reply: "Reply" }[wb.config.params.phrasePath] || "Lock" : item?.name ?? "Custom";
  const openAt = (/** @type {string} */ target) => {
    const resolved = target || activeMethodId;
    if (resolved !== "spectral" && mode.value !== "donor" && mode.value !== "rich-transfer") {
      __ForgeListeningMode.choose("donor", { prepare: false });
    }
    setOpenMode(resolved);
  };
  const quickModes = [
    ["timbre", "Timbre"],
    ["phrase", "Phrase"],
    ["spectral", "Spectral"],
    ["dual", "Dual A+B"]
  ];
  return u.jsxs("div", { className: "dw-launcher", "data-f347-donor-area": "true", children: [
    u.jsxs("div", { className: "dw-launcher-status", role: "status", children: [
      u.jsx("span", { className: "dw-launcher-dot", "aria-hidden": "true", children: "\u25CF" }),
      u.jsx("span", { className: "dw-launcher-method", children: activeMethodLabel }),
      u.jsx("span", { className: "dw-meta-sep", "aria-hidden": "true", children: "\xB7" }),
      u.jsx("span", { className: "dw-launcher-detail", children: activeDetail })
    ] }),
    u.jsxs("button", { type: "button", className: "dw-launcher-cta", onClick: () => openAt(activeMethodId), "data-f341-workbench-open": "true", children: [
      u.jsxs("span", { className: "dw-launcher-cta-main", children: [
        u.jsx("strong", { children: "Open Donor Workshop" }),
        u.jsx("span", { children: "Transfer Modes \xB7 Rich Transfer \xB7 Analysis \xB7 Custom Recipes" })
      ] }),
      u.jsx("span", { className: "dw-launcher-arrow", "aria-hidden": "true", children: "\u2192" })
    ] }),
    u.jsx("div", { className: "dw-launcher-quick", role: "group", "aria-label": "Open Workshop directly in mode", children: quickModes.map(([id, label]) => {
      const on = activeMethodId === id;
      return u.jsx("button", { type: "button", className: "dw-launcher-chip" + (on ? " is-active" : ""), "aria-pressed": on, onClick: () => openAt(id), children: on ? "\u25CF " + label : label }, id);
    }) }),
    openMode ? u.jsx(__F341WorkbenchDialog, { initialMode: openMode, onClose: () => setOpenMode(null) }) : null
  ] });
}
// ============================================================================
// 3. Hearing-Mode Wrapper (QGe) & Lab Chunk Exports
// ============================================================================
function QGe(props) {
  return props.layout === "picker" ? u.jsx(__F341BaseHearing, props) : u.jsxs(u.Fragment, { children: [u.jsx(__F341BaseHearing, props), props.donorSelected ? u.jsx(__F341WorkbenchEntry, {}) : null] });
}

return Object.freeze({"OWe":OWe,"jWe":jWe,"WWe":WWe,"meterAnalysis":__xenMeterAnalysis,"songParts":__xenSongParts,"analyzeSongParts":__xenAnalyzeSongParts});
})()
