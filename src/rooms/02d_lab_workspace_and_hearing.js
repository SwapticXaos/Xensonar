/**
 * Material Forge — Hydrated Workspace, Base Hearing View & Donor Selector
 *
 * Part of the js-019-xen-room-lab IIFE. Owns:
 *   - __CGeHydrated (hydrated Material Forge transport, archive & material workspace)
 *   - __F341BaseHearing & YGe (carrier hearing controls, pitch/meter & donor routing)
 *   - __DonorSelectorF315, ZHe & tVe (inline donor audition, merged Synth Lab picker & sidebar)
 */
/**
 * The workspace of Import Audio (`lGe` owns the state, `RGe` the waveforms). In the Forge it also answers requests from other
 * parts of the page: apply a donor, resolve the last donor, open a file in the Wave Editor.
 * @param {object} props
 * @param {import('../ts/forge/materialIntake').SourceAdapter[]} props.sourceAdapters
 * @param {import('../ts/forge/materialIntake').IntakeTarget} props.targetAdapter
 * @param {import('../ts/forge/materialIntake').IntakeTarget | null} [props.rawTargetAdapter]
 * @param {import('../ts/forge/materialIntake').IntakeTarget | null} [props.rawRootFollowTargetAdapter]
 * @param {import('../ts/forge/materialIntake').IntakeTarget | null} [props.rawMelodicPinkLaneTargetAdapter]
 * @param {import('../ts/forge/materialIntake').IntakeTarget | null} [props.rawMelodicSampleTargetAdapter]
 * @param {(patch: Partial<Xen.MaterialExport>) => void} [props.onMetaPatch]
 * @param {Xen.MaterialExport | null} [props.exportMeta]
 * @param {Xen.MaterialExport | null} [props.meter]
 * @param {string} props.persistenceKey 'spectral-forge3' = the Forge itself
 * @param {File | null} [props.externalLoadFile]
 * @param {(...args: any[]) => void} [props.onExternalLoadConsumed]
 * @param {string | null} [props.externalLoadOrigin]
 * @param {import('../ts/forge/labState').EntryScrollIntent | null} [props.entryScrollIntent]
 * @param {(token: string) => void} [props.onEntryScrollIntentConsumed]
 * @param {string} [props.loadButtonLabel]
 * @param {(shipment: import('../ts/forge/materialIntake').IntakeShipment) => any} [props.onExtractTimbre]
 * @param {(shipment: import('../ts/forge/materialIntake').IntakeShipment) => any} [props.onApplyTimbre]
 * @param {(asset: Xen.SourceAsset | null, startSec: number, durationSec: number) => void} [props.onDonorInputChange]
 * @param {(shipment: import('../ts/forge/materialIntake').IntakeShipment) => any} [props.onEmbodyTimbre] makes the mask the donor of the painted figure
 * @param {string} [props.timbreStatusLabel]
 * @param {string} [props.embodimentStatusLabel]
 * @param {Element | null} [props.controlsPortalTarget]
 * @param {Element | null} [props.donorLibraryPortalTarget]
 * @param {boolean} [props.waveFirst]
 */
function __CGeHydrated({
  sourceAdapters: e,
  targetAdapter: t,
  rawTargetAdapter: n,
  rawRootFollowTargetAdapter: r,
  rawMelodicPinkLaneTargetAdapter: a,
  rawMelodicSampleTargetAdapter: o,
  onMetaPatch: i,
  exportMeta: s,
  meter: l,
  persistenceKey: c,
  externalLoadFile: d,
  onExternalLoadConsumed: p,
  externalLoadOrigin: f = null,
  entryScrollIntent: b = null,
  onEntryScrollIntentConsumed: g,
  loadButtonLabel: y = "Load Source",
  onExtractTimbre: x,
  onApplyTimbre: A,
  onDonorInputChange: M,
  onEmbodyTimbre: v,
  timbreStatusLabel: w,
  embodimentStatusLabel: R,
  controlsPortalTarget = null,
  donorLibraryPortalTarget = null,
  waveFirst = false
}) {
  const k = P.useRef(/** @type {HTMLInputElement | null} */ (null)),
    I = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    {
      source: E,
      selection: F,
      repairResult: L,
      hasRepairUndo: B,
      status: O,
      busy: T,
      previewPlaying: _,
      readMode: G,
      sourceAdapterId: j,
      activeSourceAdapter: N,
      setSourceAdapterId: W,
      setReadMode: V,
      loadSourceFromFile: U,
      setDetailViewport: H,
      setFineLoopRange: q,
      clearRepairUndo: K,
      fitViewportToFineLoop: Y,
      repairLoop: J,
      applyMeterRange: __applyMeterRange,
      selectSongPart: __selectSongPart,
      pushMaskUndo: __pushMaskUndoH,
      undoRepairLoop: Z,
      applyRepairCandidate: te,
      togglePreview: X,
      playOverviewFrom: __playOverviewFrom,
      scrubPreviewAt: Q,
      updateActivePreviewRange: ne,
      commitToTarget: ee,
      sendRawToAdapter: ie,
      sendRawToTarget: de,
      loadLibraryEntry: __loadLibraryEntry,
      commitWaveDocument: __commitWaveDocument,
      setWaveSelection: __setWaveSelection,
      stopWaveSourcePreview: __stopWaveSourcePreview
    } = lGe({
      sourceAdapters: e,
      targetAdapter: t,
      rawTargetAdapter: n,
      onMetaPatch: i,
      meter: l,
      persistenceKey: c,
      onUseDonorFromLibrary: v
    }),
    [oe, ue] = P.useState(() => fA(E)),
    [__libraryOpen, __setLibraryOpen] = P.useState(false),
    [__libraryRevision, __setLibraryRevision] = P.useState(0),
    [__micBusy, __setMicBusy] = P.useState(false),
    [__carrierBusy, __setCarrierBusy] = P.useState(false);
  // P29: keep the original Additional Sound Paths & Diagnostics as the single
  // accessible home for status, raw metadata, and optional tempo hypotheses.
  const [__diagTargetP29, __setDiagTargetP29] = P.useState(null);
  const __donorRuntimeP29 = P.useSyncExternalStore(Vt.subscribe, Vt.getSnapshot, Vt.getSnapshot);
  const __donorRouteP29 = P.useSyncExternalStore(
    __ForgeDonorRoutingF317.subscribe,
    __ForgeDonorRoutingF317.getSnapshot,
    __ForgeDonorRoutingF317.getSnapshot
  );
  P.useEffect(() => {
    if (c !== "spectral-forge3") return;
    // Parent owns the disclosure and may mount it AFTER Material Intake.
    // Keep one canonical diagnostics home; never expose a fallback beside NAME.
    const selector = '[data-forge-material-diagnostics-slot="true"]';
    const locate = () => {
      const node = document.querySelector(selector);
      if (node) {
        __setDiagTargetP29((previous) => (previous === node ? previous : node));
        return true;
      }
      return false;
    };
    if (locate()) return;
    const observer = new MutationObserver(() => {
      if (locate()) observer.disconnect();
    });
    observer.observe(document.body || document.documentElement, { subtree: true, childList: true });
    return () => observer.disconnect();
  }, [c]);
  P.useEffect(() => {
    if (c !== "spectral-forge3") return;
    const onApply = (/** @type {any} */ event) => {
      const /** @type {import('../ts/forge/labState').RoomRequest & { id: string }} */ req = event.detail;
      if (!req?.id || req.handled) return;
      req.handled = true;
      if (__ForgeDonorRoutingF317.activeId() === req.id && Vt.getSnapshot().model) {
        Vt.selectDonor();
        pe.getState().setSourcePreviewMode("forge");
        req.resolve?.();
        return;
      }
      const ticket = __ForgeDonorRoutingF317.begin(req.id);
      Promise.resolve()
        .then(async () => {
          const donor = await __DonorLibraryF36.donorLibrary.load(req.id);
          if (!__ForgeDonorRoutingF317.current(ticket))
            throw new DOMException("Donor selection superseded.", "AbortError");
          await __loadLibraryEntry(donor, true, ticket);
        })
        .then(
          () => req.resolve?.(),
          (error) => {
            __ForgeDonorRoutingF317.failed(ticket, error);
            req.reject?.(error);
          }
        );
    };
    const onPrepared = (/** @type {any} */ event) => {
      const /** @type {import('../ts/forge/labState').RoomRequest & { entry: import('../ts/forge/materialIntake').IntakeLibraryEntry }} */ req = event.detail;
      if (!req?.entry || req.handled) return;
      req.handled = true;
      Promise.resolve()
        .then(() => __loadLibraryEntry({ ...req.entry, __keepPreparedHybrid: true }, false))
        .then(
          () => req.resolve?.(),
          (error) => req.reject?.(error)
        );
    };
    window.addEventListener("xensonar:forge:apply-library-donor", onApply);
    window.addEventListener("xensonar:forge:accept-prepared-donor", onPrepared);
    return () => {
      window.removeEventListener("xensonar:forge:apply-library-donor", onApply);
      window.removeEventListener("xensonar:forge:accept-prepared-donor", onPrepared);
    };
  }, [c, __loadLibraryEntry]);
  P.useEffect(() => {
    if (c !== "spectral-forge3") return;
    const resolve = (/** @type {any} */ event) => {
      const /** @type {import('../ts/forge/labState').RoomRequest} */ request = event.detail;
      if (!request || request.handled) return;
      request.handled = true;
      Promise.resolve()
        .then(async () => {
          const asset = E?.sourceAsset;
          let mask = F?.fineLoopRange;
          /* DONOR-MASK-01: whatever lies in the purple mask is the donor, no matter where the audio came from (import, Send to Editor, edited, pasted).
       A mask without a usable length (0, NaN) is not "no donor": take the beginning of the source, at most the 8 s the donor analysis reads. */
          if (
            asset &&
            !(
              mask &&
              Number.isFinite(mask.startSec) &&
              Number.isFinite(mask.durationSec) &&
              mask.durationSec > 0
            )
          ) {
            const total = Number(asset.originalDuration) || Number(E?.durationSec) || 0;
            if (total > 0) mask = { startSec: 0, durationSec: Math.min(8, total) };
          }
          // A completed extraction is an active musical choice, not a draft. Repainting
          // the purple mask must not replace it until the user explicitly Extracts again
          // or chooses Use as Donor in the library. Only bootstrap from the mask when
          // no completed source/model exists (the one-click, no-click-street path).
          const committed = Vt.getSnapshot();
          if (committed.model?.hybrid && committed.source) {
            if (!Vt.selectDonor()) throw Error("The committed donor could not be selected.");
            return { source: "committed-runtime" };
          }
          if (
            asset &&
            mask &&
            Number.isFinite(mask.startSec) &&
            Number.isFinite(mask.durationSec) &&
            mask.durationSec > 0
          ) {
            if (mask.durationSec < 0.025 || mask.durationSec > 8)
              throw Error("The lower donor mask must be between 25 ms and 8 seconds long.");
            const target = sg(asset, { startSec: mask.startSec, durationSec: mask.durationSec });
            const current = Vt.getSnapshot();
            if (current.model?.hybrid && __f3562SameMask(current.source, target)) {
              if (!Vt.selectDonor()) throw Error("The prepared donor mask could not be activated.");
              pe.getState().setCarrierDonorV2DonorUseMode("timbre_projection");
              return { source: "mask-reused" };
            }
            const ticket = __ForgeDonorRoutingF317.beginRead("analyzing");
            try {
              const success = await /** @type {NonNullable<typeof v>} */ (v)({
                source: E,
                selection:
                  mask === F?.fineLoopRange
                    ? F
                    : {
                        ...F,
                        fineLoopRange: mask,
                        detailViewport: F?.detailViewport ?? {
                          startSec: 0,
                          durationSec: Math.min(4, mask.durationSec)
                        }
                      },
                readMode: G,
                repairResult: L
              });
              if (!__ForgeDonorRoutingF317.current(ticket)) return { source: "superseded" };
              if (
                !success ||
                !__f3562SameMask(Vt.getSnapshot().source, target) ||
                !Vt.selectDonor()
              )
                throw Error("The last donor mask could not be applied.");
              pe.getState().setCarrierDonorV2DonorUseMode("timbre_projection");
              return { source: "mask-analyzed" };
            } finally {
              __ForgeDonorRoutingF317.finishRead(ticket);
            }
          }
          // Only when there is no lower mask: return to the last applied library donor.
          const id = __ForgeDonorRoutingF317.lastId();
          if (id) {
            if (__ForgeDonorRoutingF317.activeId() === id && Vt.getSnapshot().model?.hybrid) {
              Vt.selectDonor();
              return { source: "library-reused", id };
            }
            const item = await __DonorLibraryF36.donorLibrary.load(id);
            await __loadLibraryEntry(item, true);
            return { source: "library-loaded", id };
          }
          const current = Vt.getSnapshot();
          if (current.model?.hybrid && current.source) {
            Vt.selectDonor();
            return { source: "prepared-runtime" };
          }
          throw Error(
            "Please select a donor mask below or load an entry from the Donor Library. (source: " +
              (asset ? "present" : "none") +
              ", mask: " +
              (mask && Number.isFinite(mask.durationSec)
                ? mask.durationSec.toFixed(2) + " s"
                : "none") +
              ")"
          );
        })
        .then(request.resolve, request.reject);
    };
    window.addEventListener("xensonar:forge:resolve-last-donor", resolve);
    return () => window.removeEventListener("xensonar:forge:resolve-last-donor", resolve);
  }, [c, E, F, G, L, v, __loadLibraryEntry]);
  // The visible Donor dock must control this real intake panel, not a shadow copy.
  P.useEffect(() => {
    const toggle = () => __setLibraryOpen((previous) => !previous);
    window.addEventListener("xensonar:forge:donor-library-toggle", toggle);
    return () => window.removeEventListener("xensonar:forge:donor-library-toggle", toggle);
  }, []);
  P.useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("xensonar:forge:donor-library-state", { detail: { open: __libraryOpen } })
    );
  }, [__libraryOpen]);
  P.useEffect(() => {
    if (c !== "spectral-forge3" || typeof __ForgePassageImplant === "undefined") return;
    if (E?.sourceAsset) {
      __ForgePassageImplant.setActivePassage({
        sourceAsset: E.sourceAsset,
        label: E.label || E.sourceAsset.fileName || "Active Purple Mask",
        startSec: F?.fineLoopRange?.startSec ?? 0,
        durationSec:
          F?.fineLoopRange?.durationSec ?? E.durationSec ?? E.sourceAsset.originalDuration ?? 0
      });
    } else {
      __ForgePassageImplant.setActivePassage(null);
    }
  }, [c, E, F?.fineLoopRange?.startSec, F?.fineLoopRange?.durationSec]);
  P.useEffect(() => {
    ue(fA(E));
  }, [E?.id]);
  /* SONG-PART-TAGS-01: a mask on a song part / section sends its designation along ("Song · A1b") and remembers its colours */ const __partHit =
      __xenSongPartForRange(E?.sourceAsset, F?.fineLoopRange),
    fe = __XenSongPartTint.withTag(oe.trim() || fA(E), __partHit?.tag);
  P.useEffect(() => {
    if (__partHit) __XenSongPartTint.remember(fe, __partHit);
  }, [fe, __partHit?.main, __partHit?.sub]);
  const { pendingMap: he, successMap: re, runActionWithFeedback: le } = uGe();
  xGe({
    sourceReady: !!E,
    intakeGatewayRef: I,
    externalLoadFile: d,
    externalLoadOrigin: f,
    entryScrollIntent: b,
    onExternalLoadConsumed: p,
    onEntryScrollIntentConsumed: g,
    loadSourceFromFile: U,
    runActionWithFeedback: le
  }); /* W06 — file handoff is handled only by the mounted Material Intake owner.
   Use its canonical file decoder and its already attached Wave Editor instance. */
  P.useEffect(() => {
    if (c !== "spectral-forge3") return;
    const handleRequest = (/** @type {import('../ts/forge/labState').EditorFileRequest} */ request) => {
      if (!request?.file || request.claimed) return false;
      request.claimed = true;
      (async () => {
        const wave = globalThis.__XenWaveUIW01;
        if (!wave?.getEditor) throw Error("Stereo Wave Editor is unavailable.");
        /** @type {() => any[]} import('../ts/wave/editorAndPaint').RoomWaveEditor of every canvas of this room */
        const editors = () =>
          [...(I.current?.querySelectorAll("canvas") || [])]
            .map((node) => wave.getEditor(node))
            .filter(Boolean);
        const previousIds = new Set(editors().map((instance) => instance.doc?.id));
        /* ROOM4-03d: never silently replace unsaved Wave Editor work with a Multitrack clip. */
        if (
          request.confirmUnsaved &&
          !request.roundTripToken &&
          editors().some((instance) => instance.hasUnsavedWork?.()) &&
          !globalThis.confirm(
            "The Wave Editor holds unsaved edits. Sending this recording replaces them.\n\nOK = replace them and open the recording\nCancel = keep your work"
          )
        )
          throw Error("Send cancelled: your unsaved Wave Editor edits were kept.");
        if (
          request.roundTripToken &&
          editors().some((instance) => instance.hasUnsavedWork?.()) &&
          !globalThis.confirm(
            "The Wave Editor holds unsaved edits. Opening this Multitrack clip replaces them.\n\nOK = replace them and open the clip\nCancel = keep your work"
          )
        )
          throw Error("Clip edit cancelled: your unsaved Wave Editor work was kept.");
        const success = await U(request.file, { fromEditor: true });
        if (!success)
          throw Error(
            "Material Intake could not decode the editor audio. The previous source was preserved."
          );
        await /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
          let frames = 0;
          const find = () => {
            const editor = editors().find(
              (instance) => instance.doc && !previousIds.has(instance.doc.id)
            );
            if (editor) {
              editor.open();
              if (editor.overlay) {
                if (
                  request.roundTripToken &&
                  !globalThis.__XenMultitrackRoundTrip?.bind(editor, request.roundTripToken)
                ) {
                  reject(
                    Error("The Wave Editor source did not match the requested Multitrack clip.")
                  );
                  return;
                }
                if (request.materialRecipeJson) {
                  try {
                    const parsed =
                      typeof request.materialRecipeJson === "string"
                        ? JSON.parse(request.materialRecipeJson)
                        : request.materialRecipeJson;
                    const layerCnt = Array.isArray(parsed?.layers?.items)
                      ? parsed.layers.items.length
                      : 0;
                    const fxCnt = Array.isArray(parsed?.fxChain)
                      ? parsed.fxChain.length
                      : Array.isArray(parsed?.fxChain?.stages)
                        ? parsed.fxChain.stages.length
                        : 0;
                    if (layerCnt > 0) editor.setViewMode?.("spectral");
                    const parts = [];
                    if (layerCnt > 0)
                      parts.push(`${layerCnt} Spectral Layer${layerCnt === 1 ? "" : "s"}`);
                    if (fxCnt > 0) parts.push(`${fxCnt} Post-FX`);
                    const msg = `Restored linked non-destructive Material Graph (${parts.join(" + ") || "recipe"}) from Multitrack clip.`;
                    if (editor.paint?.importRecipeJson) {
                      editor.paint.importRecipeJson(request.materialRecipeJson, {
                        silentUndo: true,
                        openDock: layerCnt > 0,
                        skipAutoSave: true,
                        statusText: msg
                      });
                    } else if (fxCnt > 0) {
                      editor.restoreFxChainFromRecipe?.(parsed.fxChain, { silent: true });
                      editor.setStatus?.(msg);
                    }
                  } catch (err) {
                    console.warn("[Wave Editor] linked material recipe restore failed:", err);
                  }
                }
                if (request.roundTripToken && !request.materialRecipeJson)
                  void editor.paint?.tryAutoRestoreClipDraft?.();
                // ROOM4-03c: arrive with the blue mask bar at the top edge (the 'Wave Editor / Source options' row scrolls out).
                if (request.roundTripToken || request.scrollToEditor) {
                  const top = () => {
                    const /** @type {HTMLElement} */ c = editor.options?.overviewCanvas || editor.options?.detailCanvas;
                    if (!c?.isConnected) return;
                    window.scrollBy({ top: c.getBoundingClientRect().top - 2, behavior: "auto" });
                  };
                  requestAnimationFrame(() => requestAnimationFrame(top));
                  setTimeout(top, 350);
                }
                resolve();
                return;
              }
              reject(Error("Stereo Wave Editor could not be opened."));
              return;
            }
            if (++frames >= 180) {
              reject(Error("Wave Editor did not attach to the newly loaded audio."));
              return;
            }
            requestAnimationFrame(find);
          };
          requestAnimationFrame(find);
        }));
        request.resolve?.();
      })().catch((error) => request.reject?.(error));
      return true;
    };
    const receive = (/** @type {any} */ event) => {
      handleRequest(event.detail);
    };
    window.addEventListener("xensonar:forge:send-to-editor-file", receive);
    const offBus = globalThis.__XenRoomBus?.consume?.("forge:send-to-editor-file", handleRequest);
    return () => {
      window.removeEventListener("xensonar:forge:send-to-editor-file", receive);
      offBus?.();
    };
  }, [c, U]);
  const __forgeInputSeenF323 = P.useRef(/** @type {{ source: Xen.SourceAsset | null; start: number; duration: number } | null} */ (null));
  P.useEffect(() => {
    const next = {
      source: E?.sourceAsset ?? null,
      start: F?.fineLoopRange.startSec ?? 0,
      duration: F?.fineLoopRange.durationSec ?? 0
    };
    const previous = __forgeInputSeenF323.current;
    __forgeInputSeenF323.current = next;
    // On entering Forge this panel is re-created; its initial state is NOT a new donor input.
    // In particular a library donor is independent of the Raw Audio selection (possibly null).
    if (!previous || __ForgeDonorRoutingF317.getSnapshot().phase === "applying") return;
    if (
      previous.source === next.source &&
      previous.start === next.start &&
      previous.duration === next.duration
    )
      return;
    M?.(next.source, next.start, next.duration);
  }, [E?.sourceAsset, F?.fineLoopRange.startSec, F?.fineLoopRange.durationSec, M]);
  const [__rackMicTarget, __setRackMicTarget] = P.useState(null);
  P.useEffect(() => {
    let live = true;
    const find = () => {
      if (!live) return;
      const target = document.querySelector("[data-forge-rack-microphone-slot]");
      __setRackMicTarget((old) => (old === target ? old : target));
    };
    find();
    const timer = setTimeout(find, 80);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, []);
  const [__waveOpen, __setWaveOpen] = P.useState(() => !!globalThis.__XenWaveUIW01?.anyOpen?.());
  P.useEffect(() => {
    const onVis = (/** @type {any} */ e) =>
      __setWaveOpen(
        typeof e?.detail?.open === "boolean"
          ? e.detail.open
          : !!globalThis.__XenWaveUIW01?.anyOpen?.()
      );
    window.addEventListener("xensonar:wave-editor-visibility", onVis);
    return () => window.removeEventListener("xensonar:wave-editor-visibility", onVis);
  }, []);
  P.useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("xensonar:forge:mic-busy", { detail: { busy: __micBusy } })
    );
  }, [__micBusy]);
  const __carrierCtrl = __useAudioToCarrierController({
    source: E?.sourceAsset,
    range: F?.fineLoopRange,
    disabled: !E || T || __micBusy,
    onBusyChange: __setCarrierBusy
  });
  const __sendBridgeStateRef = P.useRef(/** @type {Omit<import('../ts/wave/editorAndPaint').SendBridge, 'subscribe'> | null} */ (null)),
    __sendBridgeSubsRef = P.useRef(/** @type {Set<() => void>} */ (/** @type {unknown} */ (null)));
  if (!__sendBridgeSubsRef.current) __sendBridgeSubsRef.current = new Set();
  const Ve = F?.fineLoopRange.durationSec ?? 0,
    tt = Ve > 0 && Ve <= 5,
    /* SEND-MT-01: the Send menu sends either the purple mask (default) or the Full Track — one scope for every target */
    __fullSec = Math.max(0, Number(E?.durationSec) || 0),
    __scopeSel = (/** @type {import('../ts/wave/editorAndPaint').SendScope} */ scope) =>
      scope === "full" && E && __fullSec > 0
        ? {
            detailViewport: { startSec: 0, durationSec: __fullSec },
            fineLoopRange: { startSec: 0, durationSec: __fullSec }
          }
        : null,
    __scopeMeter = (/** @type {import('../ts/wave/editorAndPaint').SendScope} */ scope) => (__scopeSel(scope) && Ve > 0 ? __fullSec / Ve : void 0),
    dt = async (/** @type {import('../ts/wave/editorAndPaint').SendScope} */ scope) =>
      !r || !E || !F
        ? !1
        : ie(
            r,
            {
              success: "The loop was prepared as a Root Follow loop.",
              failure: "Sending the Root Follow loop failed."
            },
            fe,
            { selection: __scopeSel(scope), meterScale: __scopeMeter(scope) }
          ),
    gt = async (fromUser = false, /** @type {import('../ts/wave/editorAndPaint').SendScope} */ scope) =>
      !a || !E || !F
        ? !1
        : ie(
            a,
            {
              success: "Raw Audio was sent directly to Melodic Loop as a pink track.",
              failure: "Direct Raw Audio import to Melodic Loop failed."
            },
            fe,
            {
              fromUser,
              sourceId: E.id,
              selection: __scopeSel(scope),
              meterScale: __scopeMeter(scope)
            }
          ),
    Ge = async (/** @type {import('../ts/wave/editorAndPaint').SendScope} */ scope) => {
      const sel = __scopeSel(scope),
        len = sel ? __fullSec : Ve;
      return !o || !E || !F || !(len > 0 && len <= 5)
        ? !1
        : ie(
            o,
            {
              success: "The raw sample was sent to Melodic Loop.",
              failure: "Sending the raw sample to Melodic Loop failed."
            },
            fe,
            { selection: sel, meterScale: __scopeMeter(scope) }
          );
    };
  __sendBridgeStateRef.current = {
    getState: () => ({
      hasSource: !!E,
      hasMask: !!(F?.fineLoopRange && F.fineLoopRange.durationSec > 0),
      maskStartSec: F?.fineLoopRange?.startSec ?? 0,
      maskSec: Ve,
      busy: !!T,
      micBusy: !!__micBusy,
      carrierBusy: !!__carrierCtrl.busy,
      carrierStatus: __carrierCtrl.status,
      carrierSettings: __carrierCtrl.settings,
      title: oe,
      sourceSec: __fullSec,
      maskBars: Number(pe.getState().materialExport?.bars) || 0,
      maxPinkBars: typeof __xenMaxPatternBars === "number" ? __xenMaxPatternBars : 64,
      placeholder: E ? fA(E) : "Import audio to name a loop",
      capabilities: {
        stableLoop: !!n,
        pinkTrack: !!a,
        rootFollow: !!r,
        saveSample: !!o,
        donorLibrary: true,
        carrier: true
      }
    }),
    getTitle: () => oe,
    setTitle: (val) => ue(String(val ?? "")),
    sendStableLoop: (scope) =>
      le("raw", () => de(fe, { selection: __scopeSel(scope), meterScale: __scopeMeter(scope) })),
    sendPinkTrack: (scope) => le("raw-melodic-pink", () => gt(true, scope)),
    sendRootFollow: (scope) => le("raw-root-follow", () => dt(scope)),
    saveAsSample: (scope) => le("raw-sample", () => Ge(scope)),
    addToDonorLibrary: (scope) =>
      le("donor-library-save", async () => {
        await __DonorLibraryF36.donorLibrary.save(fe, "", {
          source: E,
          selection: __scopeSel(scope) || F,
          readMode: G,
          sourceAdapterId: j
        });
        __setLibraryOpen(true);
        __setLibraryRevision((cnt) => cnt + 1);
        window.dispatchEvent(new Event("xensonar:donor-library-changed"));
        return true;
      }),
    transformToCarrier: (scope) =>
      __carrierCtrl.transform(__scopeSel(scope)?.fineLoopRange || null),
    cancelCarrier: () => __carrierCtrl.cancel(),
    updateCarrierSettings: (patch) => __carrierCtrl.updateSettings(patch)
  };
  const __sendBridge = P.useMemo(
    /** @type {() => import('../ts/wave/editorAndPaint').SendBridge} */ () => ({
      getState: () => __sendBridgeStateRef.current?.getState?.() || null,
      getTitle: () => __sendBridgeStateRef.current?.getTitle?.() ?? "",
      setTitle: (val) => __sendBridgeStateRef.current?.setTitle?.(val),
      sendStableLoop: (scope) => __sendBridgeStateRef.current?.sendStableLoop?.(scope),
      sendPinkTrack: (scope) => __sendBridgeStateRef.current?.sendPinkTrack?.(scope),
      sendRootFollow: (scope) => __sendBridgeStateRef.current?.sendRootFollow?.(scope),
      saveAsSample: (scope) => __sendBridgeStateRef.current?.saveAsSample?.(scope),
      addToDonorLibrary: (scope) => __sendBridgeStateRef.current?.addToDonorLibrary?.(scope),
      transformToCarrier: (scope) => __sendBridgeStateRef.current?.transformToCarrier?.(scope),
      cancelCarrier: () => __sendBridgeStateRef.current?.cancelCarrier?.(),
      updateCarrierSettings: (patch) =>
        __sendBridgeStateRef.current?.updateCarrierSettings?.(patch),
      subscribe: (fn) => {
        __sendBridgeSubsRef.current.add(fn);
        return () => {
          __sendBridgeSubsRef.current.delete(fn);
        };
      }
    }),
    []
  );
  P.useEffect(() => {
    for (const fn of __sendBridgeSubsRef.current) {
      try {
        fn();
      } catch {}
    }
  }, [
    E,
    F?.fineLoopRange?.startSec,
    F?.fineLoopRange?.durationSec,
    T,
    __micBusy,
    oe,
    __carrierCtrl.busy,
    __carrierCtrl.status,
    __carrierCtrl.settings,
    n,
    a,
    r,
    o
  ]);
  const Ae = RGe({
      pushMaskUndo: __pushMaskUndoH,
      onMetaPatch: i,
      exportMeta: s,
      onLoopPlay: (range) => X(range),
      playOverviewFrom: __playOverviewFrom,
      commitWaveDocument: __commitWaveDocument,
      setWaveSelection: __setWaveSelection,
      stopWaveSourcePreview: __stopWaveSourcePreview,
      sendBridge: __sendBridge,
      source: E,
      selection: F,
      previewPlaying: _,
      meter: l,
      setDetailViewport: H,
      setFineLoopRange: q,
      clearRepairUndo: K,
      scrubPreviewAt: Q,
      updateActivePreviewRange: ne
    }),
    {
      overviewRef: ce,
      detailRef: ge,
      playstripRef: Ce,
      overviewCursor: Re,
      detailCursor: se,
      updateOverviewCursor: xe,
      updateDetailCursor: Be,
      resetOverviewCursor: Ie,
      resetDetailCursor: Qe,
      beginOverviewDrag: Ne,
      beginDetailDrag: Ue
    } = Ae,
    __togglePlayOrCaret = () => {
      const ed = ge.current ? globalThis.__XenWaveUIW01?.getEditor?.(ge.current) : null;
      if (ed?.audioNode) ed.stopAudio();
      let rangeOverride = null;
      if (
        !Id.isPlaying() &&
        ed?.overlay &&
        ed.doc &&
        ed.activeWorkspace !== "scratch" &&
        ed.doc.selection.start === ed.doc.selection.end &&
        ed.doc.frames > 0
      ) {
        const sr = ed.doc.sampleRate || 44100,
          total = ed.doc.frames / sr,
          caret = Math.max(0, Math.min(total, ed.doc.selection.start / sr)),
          startSec = caret >= total - 0.05 ? 0 : caret;
        rangeOverride = { startSec, durationSec: Math.max(0.05, total - startSec) };
      }
      return X(rangeOverride);
    },
    Ye = () =>
      !E || !F ? null : { source: E, selection: F, readMode: G, repairResult: L, exportTitle: fe },
    Te = P.useMemo(() => {
      if (!F) return { text: "No fine selection yet." };
      const qe = k6e(F.fineLoopRange, F.detailViewport),
        mt = Ty(F.fineLoopRange, F.detailViewport);
      return qe
        ? { text: "The lower mask is fully inside the current view window." }
        : mt
          ? {
              text: "The lower mask is preserved and extends partly beyond the current view window."
            }
          : {
              text: "The lower mask is saved but currently lies completely outside the visible detail window."
            };
    }, [F]),
    rt = () => {
      N?.canImportFile && k.current?.click();
    },
    lt = L?.candidates ?? [],
    ut = F
      ? `${F.detailViewport.startSec.toFixed(2)} s → ${pc(F.detailViewport).toFixed(2)}s`
      : "–",
    at = F ? `${F.fineLoopRange.startSec.toFixed(2)} s → ${pc(F.fineLoopRange).toFixed(2)}s` : "–";
  const __micController = u.jsx(__ForgeMicrophoneIntake, {
    compact: !!__rackMicTarget,
    disabled: T || __carrierBusy || !N?.canImportFile,
    onBusyChange: __setMicBusy,
    onFile: (/** @type {File} */ file) => le("load", () => U(file))
  });
  const __micNode = __rackMicTarget
    ? ao.createPortal(__micController, __rackMicTarget)
    : __micController;
  const __sourceOptions = u.jsxs("details", {
    className: "xen-raw-source-options",
    children: [
      u.jsx("summary", { children: "Source options" }),
      u.jsxs("div", {
        className: "xen-raw-source-options-controls",
        children: [
          u.jsx("select", {
            value: j,
            disabled: __micBusy || __carrierBusy,
            onChange: (/** @type {Xen.FieldInput} */ qe) => W(qe.target.value),
            className:
              "rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs text-neutral-100",
            children: e.map((qe) => u.jsx("option", { value: qe.id, children: qe.label }, qe.id))
          }),
          u.jsx(xi, {
            tone: "cyan",
            type: "button",
            onClick: () => __setLibraryOpen((v) => !v),
            active: __libraryOpen,
            className: "py-1.5 whitespace-nowrap",
            children: "Donor Library"
          }),
          u.jsxs("select", {
            value: G,
            onChange: (/** @type {Xen.FieldInput} */ qe) => V(qe.target.value),
            className:
              "rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs text-neutral-100",
            title: "Defines how the committed loop is projected into the spectral workbench.",
            children: [
              u.jsx("option", { value: "legacy", children: "Forge Interpretation: Legacy" }),
              u.jsx("option", { value: "transient", children: "Forge Interpretation: Transient" }),
              u.jsx("option", { value: "hybrid", children: "Forge Interpretation: Hybrid" })
            ]
          })
        ]
      })
    ]
  });
  const __diagnosticsP29 = u.jsxs(u.Fragment, {
    children: [
      u.jsxs("div", {
        className:
          "rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-400",
        children: [
          u.jsx("div", { children: O }),
          u.jsx("div", {
            "data-forge-diagnostic-timbre-source": "true",
            className: "mt-1 text-cyan-200",
            children: [
              "Timbre: ",
              __xenForgeTimbreProvenanceP29({
                runtime: __donorRuntimeP29,
                activeLibraryId: __ForgeDonorRoutingF317.activeId(),
                rawAsset: E?.sourceAsset,
                mask: F?.fineLoopRange
              })
            ]
          }),
          w && String(w).trim().toLowerCase() !== "missing"
            ? u.jsxs("div", { className: "mt-1 text-cyan-300", children: ["Material: ", w] })
            : null,
          R
            ? u.jsxs("div", { className: "mt-1 text-violet-300", children: ["Embodiment:", R] })
            : null,
          o && F
            ? u.jsx("div", {
                className: "mt-2 text-neutral-500",
                children:
                  "Samples can be composed in Melodic Loop or improvised live as Wave Starter or particle sounds."
              })
            : null
        ]
      }),
      s && i ? u.jsx(__ForgeMaterialMetadata, { meta: s, onPatch: i, selection: F }) : null,
      lt.length > 0 &&
        u.jsxs("div", {
          className:
            "flex flex-wrap items-center gap-2 rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-400",
          children: [
            u.jsx("span", {
              className: "uppercase tracking-[0.2em] text-neutral-500",
              children: "Alternative Taktdeutungen"
            }),
            lt.map((qe, mt) =>
              u.jsxs(
                xi,
                {
                  tone: "neutral",
                  onClick: () => {
                    le(`candidate-${mt}`, () => te(qe));
                  },
                  pending: !!he[`candidate-${mt}`],
                  success: !!re[`candidate-${mt}`],
                  className: "px-2 py-1",
                  children: [
                    qe.bars,
                    " bars · ",
                    qe.durationSec.toFixed(2),
                    "s",
                    qe.fitScore != null ? ` · ${(qe.fitScore * 100).toFixed(0)}%` : ""
                  ]
                },
                `${qe.bars}-${mt}`
              )
            )
          ]
        })
    ]
  });
  const __forgeSharedControls = u.jsxs("div", {
    className: "space-y-2",
    children: [
      u.jsx(__ForgeRackRows, {
        primary: __ForgeRackOrder("primary", {
          load: u.jsx(xi, {
            tone: "neutral",
            onClick: () => {
              le("fit", () => Y());
            },
            disabled: !E || !F || T,
            pending: !!he.fit,
            success: !!re.fit,
            className: __ForgeRackClass(
              "load",
              "min-h-[5rem] min-w-[9.25rem] justify-center text-center"
            ),
            children: __ForgeRackCaption("load")
          }),
          repair: u.jsx(xi, {
            tone: "cyan",
            onClick: () => {
              le("repair", () => (B ? Z() : J()));
            },
            disabled: !E || !F || T,
            pending: !!he.repair,
            success: !!re.repair,
            active: B,
            className: __ForgeRackClass(
              "repair",
              "min-h-[5rem] min-w-[10.5rem] justify-center text-center"
            ),
            children: __ForgeRackCaption(
              "repair",
              B ? "Undo Fix Loop" : undefined,
              B ? "back to the mask before" : undefined
            )
          }),
          apply: u.jsx(xi, {
            tone: "violet",
            onClick: () => {
              le("commit", () => ee());
            },
            disabled: !E || !F || T,
            pending: !!he.commit,
            success: !!re.commit,
            className: __ForgeRackClass(
              "apply",
              "min-h-[5rem] min-w-[6.25rem] justify-center text-center"
            ),
            children: __ForgeRackCaption("apply")
          }),
          extract: v
            ? u.jsx(xi, {
                tone: "violet",
                onClick: () => {
                  __f435OnExtractTimbre();
                  le("embody-timbre", async () => {
                    const qe = Ye();
                    return !qe || !v ? !1 : await v(qe);
                  });
                },
                disabled: !E || !F || T || !v,
                pending: !!he["embody-timbre"],
                success: !!re["embody-timbre"],
                className: __ForgeRackClass(
                  "extract",
                  "min-h-[5rem] min-w-[11rem] justify-center text-center"
                ),
                title:
                  "Analyze the selected audio region and prepare its timbre as a donor in the Donor Workshop.",
                children: __ForgeRackCaption("extract")
              })
            : u.jsxs(u.Fragment, {
                children: [
                  u.jsx(xi, {
                    tone: "cyan",
                    onClick: () => {
                      __f435OnExtractTimbre();
                      le("extract-timbre", async () => {
                        const qe = Ye();
                        return !qe || !x ? !1 : await x(qe);
                      });
                    },
                    disabled: !E || !F || T || !x,
                    pending: !!he["extract-timbre"],
                    success: !!re["extract-timbre"],
                    className: __ForgeRackClass(
                      "extract",
                      "min-h-[5rem] min-w-[9rem] justify-center text-center"
                    ),
                    title:
                      "Analyze the selected audio region and prepare its timbre as a donor in the Donor Workshop.",
                    children: __ForgeRackCaption("extract")
                  }),
                  u.jsx(xi, {
                    tone: "violet",
                    onClick: () => {
                      le("apply-timbre", async () => {
                        const qe = Ye();
                        return !qe || !A ? !1 : await A(qe);
                      });
                    },
                    disabled: !E || !F || T || !A,
                    pending: !!he["apply-timbre"],
                    success: !!re["apply-timbre"],
                    className: "min-h-[5rem] min-w-[9rem] justify-center text-center",
                    children: "Apply Timbre"
                  })
                ]
              }),
          play: u.jsx(xi, {
            tone: "emerald",
            onClick: () => {
              le("preview", () => __togglePlayOrCaret());
            },
            disabled: !E || !F || T,
            active: _,
            pending: !!he.preview,
            success: !!re.preview && !_,
            className: __ForgeRackClass(
              "play",
              "min-h-[5rem] min-w-[6.5rem] justify-center text-center xen-forge-giant-play"
            ),
            children: _
              ? "Stop"
              : u.jsxs("span", {
                  className: "xen-forge-giant-play-wrap",
                  children: [
                    u.jsx("span", {
                      className: "xen-forge-giant-play-ghost",
                      children: "Preview Loop"
                    }),
                    u.jsx("span", { className: "xen-forge-giant-play-legend", children: "PLAY" })
                  ]
                })
          }),
          material:
            n &&
            u.jsxs("div", {
              className: "xen-forge-raw-volume-dock",
              children: [
                u.jsx(xi, {
                  tone: "amber",
                  onClick: () => {
                    le("raw", () => de(fe));
                  },
                  disabled: !E || !F || T,
                  pending: !!he.raw,
                  success: !!re.raw,
                  className: __ForgeRackClass(
                    "material",
                    "min-h-[5rem] min-w-[11.25rem] justify-center text-center"
                  ),
                  children: __ForgeRackCaption("material")
                }),
                u.jsx(__XenForgeRawVolumeTriangle, { source: E, disabled: !E || !F || T })
              ]
            })
        }),
        secondary: __ForgeRackOrder("secondary", {
          pink:
            a &&
            u.jsx(xi, {
              tone: "pink",
              onClick: (event) => {
                const fromUser = event.nativeEvent?.isTrusted === true;
                le("raw-melodic-pink", () => gt(fromUser));
              },
              disabled: !E || !F || T,
              pending: !!he["raw-melodic-pink"],
              success: !!re["raw-melodic-pink"],
              className: __ForgeRackClass(
                "pink",
                "min-h-[5rem] min-w-[9.5rem] justify-center text-center"
              ),
              children: __ForgeRackCaption("pink")
            }),
          saveGroup: u.jsxs("div", {
            "data-forge-source-save-actions": "true",
            className: "xen-forge-source-save-row flex items-stretch gap-2",
            children: [
              r &&
                u.jsx(xi, {
                  tone: "violet",
                  onClick: () => {
                    le("raw-root-follow", () => dt());
                  },
                  disabled: !E || !F || T,
                  pending: !!he["raw-root-follow"],
                  success: !!re["raw-root-follow"],
                  className: __ForgeRackClass(
                    "root",
                    "min-h-[3.5rem] min-w-[9.5rem] justify-center text-center"
                  ),
                  children: __ForgeRackCaption("root")
                }),
              o &&
                u.jsx(xi, {
                  tone: "violet",
                  onClick: () => {
                    le("raw-sample", () => Ge());
                  },
                  disabled: !E || !F || T || !tt,
                  pending: !!he["raw-sample"],
                  success: !!re["raw-sample"],
                  className: __ForgeRackClass(
                    "sample",
                    `min-h-[3.5rem] min-w-[9.5rem] justify-center text-center ${tt ? "" : "opacity-60"}`
                  ),
                  title: "Save as Sample for Melodic Loop, Wave Starter and Particles",
                  children: __ForgeRackCaption("sample")
                }),
              u.jsx(xi, {
                tone: "cyan",
                onClick: () => {
                  le("donor-library-save", async () => {
                    await __DonorLibraryF36.donorLibrary.save(fe, "", {
                      source: E,
                      selection: F,
                      readMode: G,
                      sourceAdapterId: j
                    });
                    __setLibraryOpen(true);
                    __setLibraryRevision((n) => n + 1);
                    window.dispatchEvent(new Event("xensonar:donor-library-changed"));
                    return true;
                  });
                },
                disabled: !E || !E?.sourceAsset || !F?.fineLoopRange || T,
                pending: !!he["donor-library-save"],
                success: !!re["donor-library-save"],
                className: __ForgeRackClass(
                  "donor",
                  "min-h-[3.5rem] min-w-[13rem] justify-center text-center px-2"
                ),
                children: __ForgeRackCaption("donor")
              }),
              u.jsx(__AudioToCarrierControls, {
                source: E?.sourceAsset,
                range: F?.fineLoopRange,
                disabled: !E || T || __micBusy,
                onBusyChange: __setCarrierBusy,
                sharedController: __carrierCtrl
              })
            ]
          })
        }),
        extras: [
          u.jsxs("button", {
            type: "button",
            className: "xen-forge-upper-triangle",
            title: "Upper · Scroll to top of XenSonar",
            "aria-label": "Scroll to very top",
            onClick: (e) => __forgeScrollCompletelyUp(e.currentTarget),
            children: [
              u.jsx("span", {
                className: "xen-forge-upper-double-chevron",
                "aria-hidden": true,
                children: "⌃\n⌃"
              }),
              u.jsx("span", { className: "xen-forge-upper-label", children: "UPPER" })
            ]
          }),
          u.jsxs("button", {
            type: "button",
            className: "xen-forge-up-triangle",
            title: __waveOpen ? "Up · Snap & Song Parts" : "Up · Synth Lab / Carrier drawing",
            "aria-label": __waveOpen ? "Scroll to Snap row" : "Scroll to Synth Lab",
            onClick: (e) => __forgeScrollUp(e.currentTarget),
            children: [
              u.jsx("span", {
                className: "xen-forge-up-chevron",
                "aria-hidden": true,
                children: "⌃"
              }),
              u.jsx("span", { className: "xen-forge-up-label", children: "UP" })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className: "xen-forge-name-section flex flex-col gap-2",
        children: [
          u.jsxs("div", {
            className:
              "xen-forge-name-rack rounded border border-violet-900/50 bg-violet-950/15 text-[11px] text-violet-100/85",
            children: [
              u.jsx("span", {
                className: "xen-forge-name-word",
                "aria-hidden": "true",
                children: "NAME"
              }),
              u.jsx("span", {
                className: "xen-forge-name-colon",
                "aria-hidden": "true",
                children: ":"
              }),
              u.jsx("span", {
                className: "xen-forge-name-heading uppercase tracking-[0.18em] text-violet-300/80",
                children: __ForgeRackCopy.titleHeading
              }),
              u.jsx("input", {
                value: oe,
                onChange: (qe) => ue(qe.target.value),
                disabled: !E,
                readOnly: !E,
                tabIndex: E ? undefined : -1,
                placeholder: E ? fA(E) : "Import audio to name a loop",
                "aria-label": "Name Loop / Sample",
                className:
                  "xen-forge-name-input w-full rounded border border-violet-800/70 bg-neutral-950 px-2 py-2 text-sm text-violet-50 outline-none focus:border-violet-500"
              }),
              u.jsx("span", {
                className: "xen-forge-name-help text-[10px] leading-relaxed text-violet-100/60",
                children: __ForgeRackCopy.titleHelp
              }),
              s && i
                ? u.jsx(__ForgeMaterialQuickFields, { meta: s, onPatch: i, disabled: !E })
                : null
            ]
          }),
          c === "spectral-forge3" && __diagTargetP29
            ? ao.createPortal(__diagnosticsP29, __diagTargetP29)
            : null
        ]
      })
    ]
  });
  /** @type {(request: import('../ts/wave/songParts').ReorderRequest) => import('../ts/wave/songParts').PartAudioAnswer} parts AND audio change places; Undo brings back both */
  const __songPartsReorder = ({ draggedIndex, targetIndex, operation, order, parts, result }) => {
    const core = globalThis.__XenWaveCoreW01,
      ed = globalThis.__XenWaveUIW01?.getEditor?.(ge.current),
      Edit = __xenSongPartsEdit;
    if (!E?.sourceAsset || !core || !Array.isArray(parts) || parts.length < 2) return false;
    const useEd = !!(ed && ed.activeWorkspace !== "scratch");
    if (useEd && ed.nodes?.length) {
      ed.warnUnappliedFx?.("Rearrange Song Parts");
      return "Apply or clear unapplied Wave Editor effects first before rearranging song parts.";
    }
    const assetFrames = E.sourceAsset.monoSamples?.length || E.sourceAsset.leftSamples?.length || 0;
    const doc = useEd && ed.doc && ed.doc.frames === assetFrames ? ed.doc : core.create(E);
    if (!doc?.channels?.length) return false;
    const totalSec = doc.frames / doc.sampleRate;
    const plan = Edit.rearrangePlan(
      parts,
      order,
      result?.grid ?? null,
      totalSec,
      result?.keyChroma ?? null
    );
    if (!plan) return false;
    const rearranged = Edit.rearrangeAudio(doc.channels, doc.sampleRate, plan.slices);
    if (!rearranged) return false;
    const oldAsset = E.sourceAsset,
      oldKinds = Edit.kinds(oldAsset),
      oldDepth = doc.history?.past?.length ?? 0;
    const movedNewIdx = order.indexOf(draggedIndex),
      movedSlice = rearranged.slices[movedNewIdx] || rearranged.slices[0];
    const selStart = movedSlice ? movedSlice.dstStart : 0,
      selEnd = movedSlice
        ? Math.min(rearranged.frames, movedSlice.dstStart + Math.max(1, movedSlice.length))
        : rearranged.frames;
    const srcName = Edit.displayName(parts[draggedIndex]),
      tgtName = Edit.displayName(parts[targetIndex]);
    const label = operation === "swap" ? `swap ${srcName} ↔ ${tgtName}` : `move ${srcName}`;
    let /** @type {import('../ts/wave/wave').WaveDocument} */ nextDoc;
    try {
      nextDoc = core.commitRender(
        doc,
        {
          documentId: doc.id,
          revision: doc.revision,
          channels: rearranged.channels,
          sampleRate: doc.sampleRate,
          selection: { start: selStart, end: selEnd }
        },
        { label, rearrangeSlices: rearranged.slices }
      );
    } catch (error) {
      const errMsg = String(error?.message || error || "Rearranging song parts failed.");
      if (useEd && ed.setStatus) ed.setStatus(errMsg);
      return { error: errMsg };
    }
    __xenSongPartsSaveRevSnap(doc.id, oldDepth, { result, parts, kinds: oldKinds }, doc.revision);
    const /** @type {any} import('../ts/wave/songParts').SongAnalysis of the changed song */ newResult = {
      ...(result || { ok: true, rhythmic: true }),
      durationSec: totalSec,
      grid: plan.grid ?? result?.grid ?? null,
      keyChroma: plan.keyChroma ?? result?.keyChroma ?? null,
      parts: plan.parts
    };
    const samePcm = nextDoc === doc || nextDoc.revision === doc.revision;
    const msg =
      operation === "swap"
        ? `Swapped ${srcName} ↔ ${tgtName}${samePcm ? " (parts rearranged)." : " (audio rearranged · Undo available)."}`
        : `Moved ${srcName}${samePcm ? " (parts rearranged)." : " (audio rearranged · Undo available)."}`;
    if (samePcm) {
      Edit.saveResult(oldAsset, newResult);
      Edit.save(oldAsset, plan.parts);
      __xenSongPartsSaveRevSnap(
        doc.id,
        oldDepth,
        { result: newResult, parts: plan.parts, kinds: oldKinds },
        doc.revision
      );
      const movedPart = plan.parts[movedNewIdx];
      if (movedPart && i) {
        __pushMaskUndoH();
        i(
          __xenMeterAnalysis.metaPatch(
            movedPart.segments,
            movedPart.segmentsPerBar,
            Math.max(0.05, movedPart.loopEndSec - movedPart.loopStartSec)
          )
        );
      }
      return { samePcm: true, result: newResult, parts: plan.parts, msg };
    }
    const nextDepth = nextDoc.history?.past?.length ?? oldDepth + 1;
    __xenSongPartsSaveRevSnap(
      nextDoc.id,
      nextDepth,
      { result: newResult, parts: plan.parts, kinds: oldKinds },
      nextDoc.revision
    );
    if (useEd && ed.publish && ed.doc === doc) {
      void ed.publish(nextDoc, msg);
    } else {
      const mat = core.materialize(nextDoc, E);
      __commitWaveDocument(mat);
    }
    const movedPart = plan.parts[movedNewIdx];
    if (movedPart && i) {
      __pushMaskUndoH();
      i(
        __xenMeterAnalysis.metaPatch(
          movedPart.segments,
          movedPart.segmentsPerBar,
          Math.max(0.05, movedPart.loopEndSec - movedPart.loopStartSec)
        )
      );
    }
    return msg;
  };
  /** @type {(request: import('../ts/wave/songParts').PartAudioRequest) => import('../ts/wave/songParts').PartAudioAnswer} */
  const __songPartsDuplicate = ({ index, parts, result }) => {
    const core = globalThis.__XenWaveCoreW01,
      ed = globalThis.__XenWaveUIW01?.getEditor?.(ge.current),
      Edit = __xenSongPartsEdit;
    if (
      !E?.sourceAsset ||
      !core ||
      !Array.isArray(parts) ||
      !parts.length ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= parts.length
    )
      return false;
    const useEd = !!(ed && ed.activeWorkspace !== "scratch");
    if (useEd && ed.nodes?.length) {
      ed.warnUnappliedFx?.("Duplicate Song Part");
      return "Apply or clear unapplied Wave Editor effects first before duplicating a song part.";
    }
    const assetFrames = E.sourceAsset.monoSamples?.length || E.sourceAsset.leftSamples?.length || 0;
    const doc = useEd && ed.doc && ed.doc.frames === assetFrames ? ed.doc : core.create(E);
    if (!doc?.channels?.length) return false;
    const totalSec = doc.frames / doc.sampleRate;
    const plan = Edit.duplicatePartPlan(
      parts,
      index,
      result?.grid ?? null,
      totalSec,
      result?.keyChroma ?? null
    );
    if (!plan) return false;
    const dupAudio = Edit.duplicatePartAudio(doc.channels, doc.sampleRate, plan, totalSec);
    if (!dupAudio) return false;
    const nextTotalSec = dupAudio.frames / doc.sampleRate;
    const planParts =
      Math.abs(nextTotalSec - plan.durationSec) > 1e-6
        ? Edit.normalize(plan.parts, plan.grid, nextTotalSec)
        : plan.parts;
    const oldAsset = E.sourceAsset,
      oldKinds = Edit.kinds(oldAsset),
      oldDepth = doc.history?.past?.length ?? 0;
    const srcName = Edit.displayName(parts[index]);
    const dupPart = planParts[plan.insertedIndex] || planParts[index];
    const dupName = Edit.displayName(dupPart);
    let /** @type {import('../ts/wave/wave').WaveDocument} */ nextDoc;
    try {
      nextDoc = core.commitRender(
        doc,
        {
          documentId: doc.id,
          revision: doc.revision,
          channels: dupAudio.channels,
          sampleRate: doc.sampleRate,
          selection: { start: dupAudio.insertedStart, end: dupAudio.insertedEnd }
        },
        { label: `duplicate ${srcName}` }
      );
    } catch (error) {
      const errMsg = String(error?.message || error || "Duplicating song part failed.");
      if (useEd && ed.setStatus) ed.setStatus(errMsg);
      return { error: errMsg };
    }
    __xenSongPartsSaveRevSnap(doc.id, oldDepth, { result, parts, kinds: oldKinds }, doc.revision);
    const /** @type {any} import('../ts/wave/songParts').SongAnalysis of the changed song */ newResult = {
      ...(result || { ok: true, rhythmic: true }),
      durationSec: nextTotalSec,
      grid: plan.grid ?? result?.grid ?? null,
      keyChroma: plan.keyChroma ?? result?.keyChroma ?? null,
      parts: planParts
    };
    const nextDepth = nextDoc.history?.past?.length ?? oldDepth + 1;
    __xenSongPartsSaveRevSnap(
      nextDoc.id,
      nextDepth,
      { result: newResult, parts: planParts, kinds: oldKinds },
      nextDoc.revision
    );
    const msg = `Duplicated ${srcName} → ${dupName} (audio inserted · Undo available).`;
    if (useEd && ed.publish && ed.doc === doc) {
      void ed.publish(nextDoc, msg);
    } else {
      const mat = core.materialize(nextDoc, E);
      __commitWaveDocument(mat);
    }
    if (dupPart && i) {
      __pushMaskUndoH();
      i(
        __xenMeterAnalysis.metaPatch(
          dupPart.segments,
          dupPart.segmentsPerBar,
          Math.max(0.05, dupPart.loopEndSec - dupPart.loopStartSec)
        )
      );
    }
    return msg;
  };
  /** @type {(request: import('../ts/wave/songParts').PartAudioRequest) => import('../ts/wave/songParts').PartAudioAnswer} */
  const __songPartsDelete = ({ index, parts, result }) => {
    const core = globalThis.__XenWaveCoreW01,
      ed = globalThis.__XenWaveUIW01?.getEditor?.(ge.current),
      Edit = __xenSongPartsEdit;
    if (
      !E?.sourceAsset ||
      !core ||
      !Array.isArray(parts) ||
      parts.length < 2 ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= parts.length
    )
      return false;
    const useEd = !!(ed && ed.activeWorkspace !== "scratch");
    if (useEd && ed.nodes?.length) {
      ed.warnUnappliedFx?.("Delete Song Part");
      return "Apply or clear unapplied Wave Editor effects first before deleting a song part.";
    }
    const assetFrames = E.sourceAsset.monoSamples?.length || E.sourceAsset.leftSamples?.length || 0;
    const doc = useEd && ed.doc && ed.doc.frames === assetFrames ? ed.doc : core.create(E);
    if (!doc?.channels?.length) return false;
    const totalSec = doc.frames / doc.sampleRate;
    const plan = Edit.deletePartPlan(
      parts,
      index,
      result?.grid ?? null,
      totalSec,
      result?.keyChroma ?? null
    );
    if (!plan) return false;
    const delAudio = Edit.deletePartAudio(doc.channels, doc.sampleRate, plan, totalSec);
    if (!delAudio) return false;
    const nextTotalSec = delAudio.frames / doc.sampleRate;
    const planParts =
      Math.abs(nextTotalSec - plan.durationSec) > 1e-6
        ? Edit.normalize(plan.parts, plan.grid, nextTotalSec)
        : plan.parts;
    const oldAsset = E.sourceAsset,
      oldKinds = Edit.kinds(oldAsset),
      oldDepth = doc.history?.past?.length ?? 0;
    const srcName = Edit.displayName(parts[index]);
    const focusPart = planParts[plan.focusIndex] || planParts[0];
    const selStart = focusPart
      ? Math.max(0, Math.min(delAudio.frames - 1, Math.round(focusPart.startSec * doc.sampleRate)))
      : 0;
    const selEnd = focusPart
      ? Math.max(
          selStart + 1,
          Math.min(delAudio.frames, Math.round(focusPart.endSec * doc.sampleRate))
        )
      : delAudio.frames;
    let /** @type {import('../ts/wave/wave').WaveDocument} */ nextDoc;
    try {
      nextDoc = core.commitRender(
        doc,
        {
          documentId: doc.id,
          revision: doc.revision,
          channels: delAudio.channels,
          sampleRate: doc.sampleRate,
          selection: { start: selStart, end: selEnd }
        },
        { label: `delete ${srcName}` }
      );
    } catch (error) {
      const errMsg = String(error?.message || error || "Deleting song part failed.");
      if (useEd && ed.setStatus) ed.setStatus(errMsg);
      return { error: errMsg };
    }
    __xenSongPartsSaveRevSnap(doc.id, oldDepth, { result, parts, kinds: oldKinds }, doc.revision);
    const /** @type {any} import('../ts/wave/songParts').SongAnalysis of the changed song */ newResult = {
      ...(result || { ok: true, rhythmic: true }),
      durationSec: nextTotalSec,
      grid: plan.grid ?? result?.grid ?? null,
      keyChroma: plan.keyChroma ?? result?.keyChroma ?? null,
      parts: planParts
    };
    const nextDepth = nextDoc.history?.past?.length ?? oldDepth + 1;
    __xenSongPartsSaveRevSnap(
      nextDoc.id,
      nextDepth,
      { result: newResult, parts: planParts, kinds: oldKinds },
      nextDoc.revision
    );
    const msg = `Deleted ${srcName} (audio removed · Undo available).`;
    if (useEd && ed.publish && ed.doc === doc) {
      void ed.publish(nextDoc, msg);
    } else {
      const mat = core.materialize(nextDoc, E);
      __commitWaveDocument(mat);
    }
    if (focusPart && i) {
      __pushMaskUndoH();
      i(
        __xenMeterAnalysis.metaPatch(
          focusPart.segments,
          focusPart.segmentsPerBar,
          Math.max(0.05, focusPart.loopEndSec - focusPart.loopStartSec)
        )
      );
    }
    return msg;
  };
  const __songPartsUndo = () => {
    const core = globalThis.__XenWaveCoreW01,
      ed = globalThis.__XenWaveUIW01?.getEditor?.(ge.current);
    if (!core) return false;
    if (ed?.activeWorkspace !== "scratch" && ed?.doc?.history?.past?.length && ed.publish) {
      void ed.publish(core.undo(ed.doc), "Song part arrangement undone");
      return "Song part arrangement undone.";
    }
    const meta = E?.sourceAsset?.__waveEditorW01;
    if (meta?.history?.past?.length) {
      const curDoc = core.create(/** @type {import('../ts/forge/materialIntake').IntakeSource} */ (E));
      if (curDoc?.history?.past?.length) {
        const prevDoc = core.undo(curDoc);
        const mat = core.materialize(prevDoc, E);
        __commitWaveDocument(mat);
        return "Song part arrangement undone.";
      }
    }
    return false;
  };
  const __songPartsEdCur = globalThis.__XenWaveUIW01?.getEditor?.(ge.current);
  const __songPartsHistMeta =
    (__songPartsEdCur?.activeWorkspace !== "scratch" ? __songPartsEdCur?.doc : null) ||
    E?.sourceAsset?.__waveEditorW01 ||
    null;
  const __songPartsCanUndo = __xenSongPartsHasUndoSnap(__songPartsHistMeta);
  return u.jsxs("div", {
    ref: I,
    "data-material-intake-gateway": "true",
    "data-cut-upload-entry-target": "true",
    className:
      "xen-raw-intake-compact scroll-mt-3 border-t border-neutral-800 bg-neutral-950/80 text-xs text-neutral-300",
    children: [
      /* STAB-01: a failed load (e.g. a file beyond the memory budget) is shown where the import happens, not only in the diagnostics status */ typeof O ===
        "string" && /^Source could not be loaded/.test(O)
        ? u.jsx("div", {
            role: "alert",
            "data-xen-import-error": "true",
            className:
              "m-2 rounded border border-amber-700/70 bg-amber-950/40 px-3 py-2 text-[12px] text-amber-100",
            children: O
          })
        : null,
      u.jsx("input", {
        ref: k,
        type: "file",
        accept: "audio/*,audio/mpeg,.wav,.mp3,.ogg,.m4a,.aac,.flac",
        disabled: T || __micBusy || __carrierBusy || !N?.canImportFile,
        className: "hidden",
        onChange: (/** @type {Xen.FieldInput} */ qe) => {
          const mt = qe.target.files?.[0];
          (mt && le("load", () => U(mt)), (qe.currentTarget.value = ""));
        }
      }),
      __micNode,
      (() => {
        const __donorLibraryNode =
          __libraryOpen &&
          u.jsx(__DonorLibraryF36.DonorLibraryPanel, {
            React: P,
            jsx: u,
            source: E,
            selection: F,
            readMode: G,
            sourceAdapterId: j,
            disabled: T,
            externalOpen: true,
            refreshToken: __libraryRevision,
            onClose: () => __setLibraryOpen(false),
            onLoad: __loadLibraryEntry,
            onActivate:
              c === "spectral-forge3"
                ? (/** @type {string} */ id) =>
                    new Promise((resolve, reject) => {
                      const req = { id, resolve, reject, handled: false };
                      window.dispatchEvent(
                        new CustomEvent("xensonar:forge:apply-library-donor", { detail: req })
                      );
                      if (!req.handled) reject(Error("Material Intake is unavailable."));
                    })
                : undefined,
            onPreviewSelection:
              c === "spectral-forge3"
                ? async (/** @type {string} */ id) => {
                    const ticket = __ForgeDonorRoutingF317.beginRead("preview-loading");
                    try {
                      const value = await __DonorLibraryF36.donorLibrary.load(id);
                      if (!__ForgeDonorRoutingF317.current(ticket))
                        throw new DOMException("Preview superseded.", "AbortError");
                      const played = await __ForgeDonorRoutingF317.invoke(ticket, () =>
                        Id.playLoop(value.source.sourceAsset, value.selection.fineLoopRange)
                      );
                      if (!__ForgeDonorRoutingF317.current(ticket) || !Id.isPlaying())
                        throw new DOMException("Preview cancelled.", "AbortError");
                      __ForgeDonorRoutingF317.finishRead(ticket);
                      return true;
                    } catch (error) {
                      __ForgeDonorRoutingF317.failed(ticket, error);
                      throw error;
                    }
                  }
                : undefined,
            onLoadSelection:
              c === "spectral-forge3"
                ? async (/** @type {string} */ id) => {
                    const ticket = __ForgeDonorRoutingF317.beginRead("source-loading");
                    try {
                      const value = await __DonorLibraryF36.donorLibrary.load(id);
                      if (!__ForgeDonorRoutingF317.current(ticket))
                        throw new DOMException("Source superseded.", "AbortError");
                      await __loadLibraryEntry(value, false, ticket);
                      __ForgeDonorRoutingF317.finishRead(ticket);
                      return true;
                    } catch (error) {
                      __ForgeDonorRoutingF317.failed(ticket, error);
                      throw error;
                    }
                  }
                : undefined,
            onPreview: async (/** @type {import('../ts/forge/materialIntake').IntakeLibraryEntry} */ J) => {
              if (!J?.source?.sourceAsset || !J?.selection?.fineLoopRange)
                throw Error("Fehlende Donor-Maske");
              Id.stop();
              await Id.playLoop(J.source.sourceAsset, J.selection.fineLoopRange);
            },
            onStopPreview: () => __ForgeDonorRoutingF317.cancel()
          });
        return donorLibraryPortalTarget && __donorLibraryNode
          ? ao.createPortal(__donorLibraryNode, donorLibraryPortalTarget)
          : __donorLibraryNode;
      })(),
      !E && __sourceOptions,
      !E &&
        N?.unavailableReason &&
        u.jsx("div", {
          className:
            "mb-3 rounded border border-amber-900/40 bg-amber-950/15 px-3 py-2 text-[11px] text-amber-100/85",
          children: N.unavailableReason
        }),
      E
        ? u.jsxs("div", {
            className: "space-y-3",
            children: [
              u.jsxs("div", {
                className: "flex items-center justify-between text-[11px] text-neutral-500",
                children: [
                  u.jsx("span", {
                    title:
                      "Full WAV · overall source view. Drag its range to choose which part is magnified below. The lower loop mask remains independent.",
                    children: "Entire File"
                  }),
                  u.jsxs("span", {
                    style: { marginLeft: 10 },
                    children: ["· ", E.label, " · ", E.durationSec.toFixed(2), "s"]
                  }),
                  u.jsx("span", { "data-xwe-launch-slot": "true", className: "xwe-launch-slot" }),
                  __sourceOptions
                ]
              }),
              u.jsx(__XenSongPartsStrip, {
                source: E,
                selection: F,
                onSelectPart: __selectSongPart,
                onPatch: (__p) => {
                  __pushMaskUndoH();
                  /** @type {NonNullable<typeof i>} */ (i)(__p);
                },
                onReorderParts: __songPartsReorder,
                onDuplicatePart: __songPartsDuplicate,
                onDeletePart: __songPartsDelete,
                onUndoReorder: __songPartsUndo,
                canUndoReorder: __songPartsCanUndo,
                onCue: (sec) => {
                  const fr = F?.fineLoopRange;
                  if (!fr || !__xenPreviewCue.inside(sec, fr)) return false;
                  __xenPreviewCue.set(sec);
                  if (_) Q(sec);
                  return true;
                }
              }),
              u.jsx("canvas", {
                ref: ce,
                width: 1200,
                height: 102,
                title:
                  "Full WAV / source overview: click anywhere to play immediately from that position; drag the blue mask to zoom or pan the lower view without changing the loop selection.",
                className: "w-full border border-neutral-800 bg-black",
                style: { cursor: Re },
                onPointerMove: xe,
                onPointerLeave: Ie,
                onPointerDown: Ne
              }),
              u.jsxs("div", {
                className: "grid gap-3 md:grid-cols-[11rem_11rem_minmax(0,1fr)]",
                children: [
                  u.jsxs("div", {
                    children: [
                      u.jsx("div", {
                        className: "uppercase tracking-[0.2em] text-neutral-500",
                        children: "Viewport"
                      }),
                      u.jsx("div", {
                        className:
                          "mt-1 rounded border border-neutral-800 bg-neutral-900/60 px-2 py-1 text-neutral-100",
                        children: ut
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    children: [
                      u.jsx("div", {
                        className: "uppercase tracking-[0.2em] text-neutral-500",
                        children: "Fine Selection"
                      }),
                      u.jsx("div", {
                        className:
                          "mt-1 rounded border border-neutral-800 bg-neutral-900/60 px-2 py-1 text-neutral-100",
                        children: at
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className:
                      "rounded border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-[11px] text-neutral-400",
                    children:
                      "The upper mask only determines what is magnified below. The lower mask is the actual loop used for preview, repair, raw sending, and transfer into the spectral Forge-3 workspace."
                  })
                ]
              }),
              u.jsxs("div", {
                className: "flex items-center justify-between text-[11px] text-neutral-500",
                title:
                  "Independent Loop Mask: selects the actual loop for preview, repair, Raw Audio export and Forge transfer. The upper range only changes its visible context. " +
                  Te.text,
                children: [
                  u.jsx("span", { children: "Loop Mask" }),
                  u.jsxs("span", {
                    className: "xsp-loopmask-right",
                    children: [
                      u.jsx("span", {
                        "data-xwe-spectral-tools-slot": "true",
                        className: "xsp-tools-slot"
                      }),
                      u.jsx("span", {
                        title: Te.text,
                        children: Te.text.startsWith("No fine") ? Te.text : "ⓘ"
                      })
                    ]
                  })
                ]
              }),
              u.jsx("canvas", {
                ref: ge,
                width: 1200,
                height: 124,
                "aria-label": "Loop Mask (working area)",
                className: "w-full border border-neutral-800 bg-black",
                style: { cursor: se },
                onPointerMove: Be,
                onPointerLeave: Qe,
                onPointerDown: Ue
              }),
              u.jsx(__XenWaveTaktometer, {
                visible: Ae.hasActiveMask,
                onListen: () => {
                  if (!_) X();
                  return true;
                },
                canvasRef: Ce,
                meta: s,
                onPatch: (__p) => {
                  __pushMaskUndoH();
                  /** @type {NonNullable<typeof i>} */ (i)(__p);
                },
                disabled: !E,
                source: E,
                selection: F,
                onApplyRange: __applyMeterRange,
                onSeek: (/** @type {number} */ fraction) => {
                  const vp = F?.detailViewport;
                  if (!vp) return false;
                  const sec = vp.startSec + fraction * vp.durationSec,
                    ed = globalThis.__XenWaveUIW01?.getEditor(ge.current);
                  if (ed?.goldenMoveArmed) return false;
                  const projDoc = ed?.overlay
                    ? ed.activeWorkspace === "scratch"
                      ? ed.projectContext?.doc
                      : ed.doc
                    : null;
                  const edOpen = !!projDoc;
                  const activeMask = edOpen
                    ? projDoc.selection.end > projDoc.selection.start
                      ? {
                          startSec: projDoc.selection.start / projDoc.sampleRate,
                          durationSec:
                            (projDoc.selection.end - projDoc.selection.start) / projDoc.sampleRate
                        }
                      : null
                    : F?.fineLoopRange && F.fineLoopRange.durationSec > 0
                      ? F.fineLoopRange
                      : null;
                  const inMask = !!(activeMask && __xenPreviewCue.inside(sec, activeMask));
                  if (ed?.audioNode && ed.seekToSec) {
                    if (ed.activeWorkspace === "scratch") ed.changeWorkspace?.("project");
                    return ed.seekToSec(sec);
                  }
                  if (_) {
                    if (inMask) {
                      Q(sec, activeMask);
                      return true;
                    }
                    if (edOpen && /** @type {import('../ts/wave/editorAndPaint').RoomWaveEditor} */ (ed).playFromSec) return /** @type {import('../ts/wave/editorAndPaint').RoomWaveEditor} */ (ed).playFromSec(sec);
                    __playOverviewFrom(sec);
                    return true;
                  }
                  /* TAKT-PLAY-01: clean left-click (mouse-up without drag) starts playback immediately from the clicked point */ if (
                    edOpen
                  ) {
                    if (/** @type {import('../ts/wave/editorAndPaint').RoomWaveEditor} */ (ed).activeWorkspace === "scratch") /** @type {import('../ts/wave/editorAndPaint').RoomWaveEditor} */ (ed).changeWorkspace?.("project");
                    if (inMask) {
                      void /** @type {import('../ts/wave/editorAndPaint').RoomWaveEditor} */ (ed).preview("document", {
                        from: Math.round(sec * projDoc.sampleRate),
                        to: projDoc.selection.end
                      });
                      return true;
                    }
                    return !!/** @type {import('../ts/wave/editorAndPaint').RoomWaveEditor} */ (ed).playFromSec?.(sec);
                  }
                  if (inMask) {
                    Q(sec, activeMask);
                    return true;
                  }
                  __playOverviewFrom(sec);
                  return true;
                }
              }),
              u.jsx("div", { "data-xwe-inline-slot": "true", className: "xwe-inline-mount" }),
              u.jsx(__XenWaveNativeMorph, { detailRef: ge }),
              u.jsx(__XenWaveOfflineEQPortal, { detailRef: ge }),
              controlsPortalTarget
                ? ao.createPortal(__forgeSharedControls, controlsPortalTarget)
                : __forgeSharedControls
            ]
          })
        : u.jsx(__XenForgeNoAudioP32, {
            onImport: rt,
            disabled: T || __micBusy || __carrierBusy || !N?.canImportFile,
            controls: __forgeSharedControls,
            controlsPortalTarget,
            waveFirst
          })
    ]
  });
}
/**
 * The button "listen to the donor in the painted figure".
 * @param {{ ready: boolean, selected?: boolean, phase: string, error: string | null | undefined, progress?: number, prepared?: boolean, onPreview?: () => void }} props
 */
function kGe({
  ready: e,
  selected: t = !1,
  phase: n,
  error: r,
  progress: a = 0,
  prepared: o = !1,
  onPreview: i
}) {
  const s = P.useId(),
    l = n === "playing" || n === "rendering",
    c = !!i && (e || l),
    d =
      n === "rendering"
        ? "Cancel"
        : n === "playing"
          ? "Stop"
          : e
            ? n === "error"
              ? "Listen Again"
              : "Listen"
            : "locked",
    p =
      n === "rendering"
        ? `Rendering sound body … ${Math.round(Math.max(0, Math.min(1, a)) * 100)}%`
        : n === "playing"
          ? "Donor timbre in your figure"
          : e
            ? o
              ? "Calculated · ready to play"
              : "Timbre Model · Ready"
            : "Select audio and choose “Extract Timbre”.";
  return u.jsxs("div", {
    className: "space-y-1",
    children: [
      u.jsx("button", {
        type: "button",
        disabled: !c,
        onClick: () => {
          c && i?.();
        },
        className: `min-h-11 w-full rounded-lg border px-2 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 disabled:opacity-50 disabled:cursor-not-allowed ${l || t ? "border-violet-400 bg-violet-950 text-violet-100" : e ? "border-violet-700 bg-violet-950/30 text-violet-100 hover:bg-violet-950/60" : "border-neutral-700 bg-gray-900/80 text-gray-300"}`,
        title: r || (!e && !l ? "Extract timbre first" : p),
        "aria-pressed": l || t,
        "aria-describedby": s,
        "aria-label": `Donor: ${d}`,
        "data-spectral-forge-donor-hearing": "true",
        children: u.jsxs("span", {
          className: "flex items-center justify-between gap-2",
          children: [
            u.jsxs("span", {
              className: "flex items-center gap-2",
              children: [
                u.jsx("span", {
                  "aria-hidden": "true",
                  className: "rounded border border-violet-700 px-1.5 py-0.5 text-[10px]",
                  children: "D"
                }),
                u.jsx("span", { className: "text-[11px] font-semibold", children: "Donor" })
              ]
            }),
            u.jsx("span", { className: "text-[10px]", children: d })
          ]
        })
      }),
      u.jsx("p", {
        id: s,
        role: "status",
        className: "px-1 text-[10px] leading-relaxed text-neutral-400",
        children: p
      }),
      r &&
        u.jsx("div", {
          role: "alert",
          className:
            "rounded border border-amber-800 bg-amber-950/30 px-2 py-1 text-[11px] text-amber-100",
          children: r
        })
    ]
  });
}
function __F33BaseProof({
  ready: e,
  active: t,
  similarity: n,
  eventCount: r,
  onSelect: a,
  registerPolicy: o = "resonance",
  registerAvailable: i = !1,
  onRegisterPolicy: s,
  renderMethod: l = "spectral",
  hybridAvailable: c = !1,
  onRenderMethod: d
}) {
  const p = [
    [
      "original",
      "Original Body",
      "Analyzed sound body from the donor mask; listen to the entire mask using Listen to Donor Sample"
    ],
    ["reconstruction", "Model", "Reconstruction without Carrier"],
    ["transposed", "+7", "Reconstruction seven semitones higher"],
    ["carrier", "Figure", "Donor body in the painted figure"]
  ];
  return u.jsxs("div", {
    className: "mt-2 rounded border border-violet-900/60 bg-black/25 p-2",
    "aria-label": "Donor-Vergleichsstrecke",
    children: [
      u.jsxs("div", {
        className: "flex items-center justify-between gap-2 text-[10px] text-neutral-400",
        children: [
          u.jsx("span", { children: "Original Body → Model → +7 → Figure" }),
          l === "spectral" && Number.isFinite(n)
            ? u.jsxs("span", {
                title:
                  "Spectral similarity between original and model; not an assessment of recognizability",
                children: ["Spectral: ", Math.round((n ?? 0) * 100), "%"]
              })
            : null
        ]
      }),
      u.jsx("div", {
        className: "mt-1 grid grid-cols-4 gap-1",
        children: p.map(([f, b, g]) =>
          u.jsx(
            "button",
            {
              type: "button",
              disabled: !e || !a,
              "aria-pressed": t === f,
              title: g,
              onClick: () => a?.(f),
              className: `min-h-8 rounded border px-1 text-[10px] ${t === f ? "border-violet-300 bg-violet-800 text-white" : "border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-violet-600"} disabled:cursor-not-allowed disabled:opacity-40`,
              children: b
            },
            f
          )
        )
      }),
      (r ?? 0) > 1
        ? u.jsxs("div", {
            className: "mt-1 text-[10px] text-amber-200",
            children: ["Strongest of ", r, " sound bodies used"]
          })
        : null,
      !c
        ? u.jsx("span", {
            className: "mt-1 block text-amber-200",
            children:
              "When selecting a listening mode, the donor is prepared from the lower mask or the most recent library selection."
          })
        : null,
      i && s
        ? u.jsxs("label", {
            className: "mt-2 block text-[10px] text-neutral-400",
            children: [
              "Register",
              u.jsxs("select", {
                "aria-label": "Donor-Register",
                value: o,
                disabled: !e,
                onChange: (f) => s(f.target.value),
                className:
                  "mt-1 w-full min-w-0 rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-neutral-200",
                children: [
                  u.jsx("option", { value: "resonance", children: "Hold resonances" }),
                  u.jsx("option", { value: "partials", children: "Include overtones" })
                ]
              })
            ]
          })
        : null
    ]
  });
}
