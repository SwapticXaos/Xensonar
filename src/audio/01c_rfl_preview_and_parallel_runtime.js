const mge = 32,
  pge = 18,
  k0 = [];
let MV = 0,
  wV = null,
  RV = null,
  CV = null,
  kV = !1;
function hge() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function fge(e) {
  return e?.name ?? null;
}
function gge(e) {
  return e.audioCtx
    ? e.nexusActive
      ? e.rootFollowLoopActive
        ? e.effectivePlaybackGate
          ? e.selectedEntryExists
            ? "unknown"
            : "missing-selected-entry"
          : "playback-gate-closed"
        : "root-follow-inactive"
      : "nexus-inactive"
    : "no-audio-context";
}
const __XenRFLPreviewEvents = new Set();
function Ys(e) {
  const t =
      typeof e.coldStartLeadMs == "number" && Number.isFinite(e.coldStartLeadMs)
        ? e.coldStartLeadMs
        : null,
    n = t !== null && t < pge,
    r = {
      stage: e.stage,
      perfNowMs: hge(),
      generatedAtIso: new Date().toISOString(),
      audioNowSec: e.audioNowSec ?? null,
      token: e.token ?? null,
      loopId: e.entry?.id ?? null,
      loopName: fge(e.entry),
      sourceKind: e.entryConfig?.sourceKind ?? null,
      renderMode: e.entryConfig?.renderMode ?? null,
      rootFollowLoopActive: e.rootFollowLoopActive ?? null,
      rootFollowPreviewActive: e.rootFollowPreviewActive ?? null,
      rootFollowPlayfieldInside: e.rootFollowPlayfieldInside ?? null,
      effectivePlaybackGate: e.effectivePlaybackGate ?? null,
      selectedEntryExists: e.selectedEntryExists ?? null,
      timerActive: e.timerActive ?? null,
      gainConnected: e.gainConnected ?? null,
      activeNodes: e.activeNodes ?? null,
      activeSynthVoices: e.activeSynthVoices ?? null,
      cacheSize: e.cacheSize ?? null,
      stopReason: e.stopReason ?? null,
      coldStartLeadMs: t,
      coldStartRisk: n,
      ...(e.detail ? { detail: e.detail } : null)
    };
  MV += 1;
  for (const listener of __XenRFLPreviewEvents)
    try {
      listener(r);
    } catch (error) {
      console.warn("[root-follow-preview]", error);
    }
  (k0.push(r),
    k0.length > mge && k0.shift(),
    r.stage === "gate-open" && (wV = r),
    r.stage === "gate-close" && (RV = r),
    r.stopReason && (CV = r.stopReason),
    r.coldStartRisk && (kV = !0));
  const a = JT();
  return (
    typeof window < "u" && ((window.__xensonarRootFollowPlaybackTruthProbeReport = a), PV()),
    r
  );
}
function JT() {
  return {
    version: 1,
    reportKind: "xensonar-root-follow-playback-truth-probe",
    generatedAtIso: new Date().toISOString(),
    latest: k0[k0.length - 1] ?? null,
    recent: [...k0],
    eventCount: MV,
    latestGateOpen: wV,
    latestGateClose: RV,
    latestStopReason: CV,
    latestColdStartRisk: kV,
    note: "Low-overhead probe: records Root-Follow lifecycle/gate/restart edges only, not per-grain or per-window continuous telemetry."
  };
}
function PV() {
  typeof window > "u" || (window.__xensonarReadRootFollowPlaybackTruthProbe = JT);
}
function bge({
  nParamsUI: e,
  getCurrentMaterialLoopId: t,
  getCurrentMaterialLoopActive: n,
  updateNParams: r,
  clampIndex: a,
  hotkeyCount: o,
  validGroups: i,
  myzelFollowForgeHandoff: s,
  setMyzelPostFxGroup: l,
  hotkeyLabels: c,
  getCurrentRootFollowAnchorHz: d,
  getDefaultRootFollowAnchorHz: p,
  setRootFollowAuditionPitchHz: f,
  ensurePreviewAudioReady: __ensurePreviewAudioReady
}) {
  const b = K0e({
      materialLoopId: e.materialLoopId,
      materialLoopActive: e.materialLoopActive,
      getCurrentMaterialLoopId: t,
      getCurrentMaterialLoopActive: n,
      updateNParams: r,
      clampIndex: a,
      hotkeyCount: o,
      validGroups: i
    }),
    g = cge({
      exportedLoopMaterials: b.allLoopMaterials,
      rootFollowLoopId: e.rootFollowLoopId,
      updateNParams: r,
      hotkeyCount: o,
      getCurrentRootFollowAnchorHz: d,
      getDefaultRootFollowAnchorHz: p
    }),
    [y, x] = P.useState(!1),
    A = P.useRef(null),
    M = P.useRef(e),
    v = P.useRef(!1);
  M.current = e;
  const w = P.useCallback(
    (expectedOwner = null) => {
      const L = A.current;
      if (expectedOwner && typeof expectedOwner === "object" && L?.owner !== expectedOwner) return;
      __xenStarterNativeCancel("rootFollow");
      if (!L) return;
      A.current = null;
      x(!1);
      const now = M.current,
        ownedSelection =
          now.rootFollowLoopId === L.previewId ||
          (!L.seenTarget && now.rootFollowLoopId === L.rootFollowLoopId);
      const restore = {};
      if (ownedSelection && !L.pending) {
        if (L.previewId !== L.rootFollowLoopId) restore.rootFollowLoopId = L.rootFollowLoopId;
        if (now.rootFollowLoopActive === true)
          restore.rootFollowLoopActive = L.rootFollowLoopActive;
        if (now.resonanceHotkeyMode === "root-follow")
          restore.resonanceHotkeyMode = L.resonanceHotkeyMode;
      }
      if (Object.keys(restore).length) {
        M.current = { ...now, ...restore };
        r(restore);
      }
      Ys({
        stage: "preview-gate-change",
        rootFollowPreviewActive: !1,
        effectivePlaybackGate: !1,
        detail: { source: "stopRootFollowPreview" }
      });
      L.onStop?.();
    },
    [r]
  );
  const R = P.useCallback(
    async (entryId = null, options = null) => {
      const requested = typeof entryId === "string" ? entryId : null,
        inherited = A.current;
      if (inherited) {
        w();
        if (!requested) return false;
      }
      const L = inherited
        ? {
            ...M.current,
            rootFollowLoopId: inherited.rootFollowLoopId,
            rootFollowLoopActive: inherited.rootFollowLoopActive,
            resonanceHotkeyMode: inherited.resonanceHotkeyMode
          }
        : M.current;
      const snapshot = {
        rootFollowLoopId: L.rootFollowLoopId,
        rootFollowLoopActive: L.rootFollowLoopActive,
        resonanceHotkeyMode: L.resonanceHotkeyMode,
        previewId: requested ?? L.rootFollowLoopId,
        owner: options?.owner ?? null,
        onStop: options?.onStop,
        pending: true
      };
      A.current = snapshot;
      const request = requested ?? "rootFollow";
      try {
        await __ensureMaterialLibraryHydrated();
        if (__xenStarterNativePending(request)) await __XenStarterMaterial.ensure(request);
      } catch (error) {
        if (A.current === snapshot) {
          A.current = null;
          Ys({ stage: "preview-error", detail: { reason: String(error?.message ?? error) } });
        }
        return false;
      }
      if (A.current !== snapshot) return false;
      if (options?.signal?.aborted) {
        w(options?.owner ?? null);
        return false;
      }
      const entries = __xenStarterNativeEntries("rootFollow"),
        entry =
          entries.find((item) => item.id === (requested ?? M.current.rootFollowLoopId)) ??
          (!requested ? entries[0] : null);
      if (!entry) {
        A.current = null;
        Ys({ stage: "preview-error", detail: { reason: "no-selected-root-follow-loop" } });
        return false;
      }
      snapshot.previewId = entry.id;
      try {
        if (__ensurePreviewAudioReady) {
          const context = await __ensurePreviewAudioReady();
          options?.onReady?.(context);
        }
      } catch (error) {
        if (A.current === snapshot) {
          A.current = null;
          Ys({ stage: "preview-error", detail: { reason: String(error?.message ?? error) } });
        }
        return false;
      }
      if (A.current !== snapshot) return false;
      if (options?.signal?.aborted) {
        w(options?.owner ?? null);
        return false;
      }
      // Both native and Sessions Play use this one preview gate and the existing RFL
      // render owner. The requested entry is temporary; no Quick/session data changes.
      const previewPatch = {
        rootFollowLoopId: entry.id,
        rootFollowLoopActive: !0,
        resonanceHotkeyMode: "root-follow"
      };
      snapshot.pending = false;
      M.current = { ...M.current, ...previewPatch };
      x(!0);
      r(previewPatch);
      Ys({
        stage: "preview-gate-change",
        rootFollowPreviewActive: !0,
        effectivePlaybackGate: !0,
        rootFollowLoopActive: !0,
        selectedEntryExists: !0,
        detail: { source: "toggleRootFollowPreview", loopId: entry.id }
      });
      return true;
    },
    [w, r, __ensurePreviewAudioReady, g.selectedRootFollowLoop, g.rootFollowLoopEntries]
  );
  __useSessionRFLAudition({ entries: g.rootFollowLoopEntries, toggle: R, stop: w });
  __xenStarterNativeWatch("rootFollow", [
    e.rootFollowLoopId,
    e.rootFollowLoopActive,
    e.resonanceHotkeyMode
  ]);
  __xenStarterNativeWatch("material", [e.resonanceHotkeyMode]);
  P.useEffect(() => {
    const pending = A.current;
    if (!pending) return;
    if (
      pending.pending &&
      (e.rootFollowLoopId !== pending.rootFollowLoopId ||
        e.rootFollowLoopActive !== pending.rootFollowLoopActive ||
        e.resonanceHotkeyMode !== pending.resonanceHotkeyMode)
    ) {
      w();
      return;
    }
    if (!pending.owner) return;
    if (e.rootFollowLoopId === pending.previewId) pending.seenTarget = true;
    else if (pending.seenTarget || e.rootFollowLoopId !== pending.rootFollowLoopId)
      w(pending.owner);
  }, [e.rootFollowLoopId, e.rootFollowLoopActive, e.resonanceHotkeyMode, w]);
  (P.useEffect(
    () => () => {
      w();
    },
    [w]
  ),
    P.useEffect(() => {
      l(
        (L) =>
          V0e({
            followForgeHandoff: s,
            materialLoopActive: e.materialLoopActive,
            effectiveLoopMyzelGroup: b.effectiveLoopMyzelGroup,
            currentGroup: L
          }) ?? L
      );
    }, [b.effectiveLoopMyzelGroup, s, e.materialLoopActive, l]));
  const k = (L) => {
      if (__xenStarterNativePending(L)) {
        __xenStarterNativeRun(
          "rootFollow",
          (entries) => {
            const row = entries.find((entry) => entry.id === L);
            if (row) {
              v.current = false;
              r({ rootFollowLoopId: row.id, rootFollowLoopActive: true });
            }
          },
          null,
          L
        );
        return;
      }
      __xenStarterNativeCancel("rootFollow");
      const B = g.rootFollowLoopEntries.find((O) => O.id === L);
      B && ((v.current = !1), r({ rootFollowLoopId: B.id, rootFollowLoopActive: !0 }));
    },
    I = () => {
      if (A.current?.pending) {
        w();
        r({ rootFollowLoopActive: false });
        return;
      }
      if (__xenStarterNativeWaiting.rootFollow) {
        __xenStarterNativeCancel("rootFollow");
        w();
        r({ rootFollowLoopActive: false });
        return;
      }
      if (!M.current.rootFollowLoopActive && __xenStarterNativePending()) {
        __xenStarterNativeRun("rootFollow", (entries) => {
          const row =
            entries.find((entry) => entry.id === M.current.rootFollowLoopId) ?? entries[0];
          if (row) {
            v.current = false;
            r({ rootFollowLoopId: row.id, rootFollowLoopActive: !M.current.rootFollowLoopActive });
          }
        });
        return;
      }
      __xenStarterNativeCancel("rootFollow");
      ((v.current = !1), r({ rootFollowLoopActive: !e.rootFollowLoopActive }));
    },
    E = (L) => {
      if (__xenStarterNativePending()) {
        __xenStarterNativeRun(
          "rootFollow",
          (entries) => {
            const index = pV({
                entries,
                currentId: M.current.rootFollowLoopId,
                browseArmed: v.current,
                key: L,
                directCount: o
              }),
              row = entries[index];
            if (row) {
              v.current = true;
              r({ rootFollowLoopId: row.id, rootFollowLoopActive: true });
            }
          },
          null,
          L
        );
        return;
      }
      __xenStarterNativeCancel("rootFollow");
      const B = g.rootFollowLoopEntries;
      if (!B.length) return;
      const O = pV({
        entries: B,
        currentId: e.rootFollowLoopId,
        browseArmed: v.current,
        key: L,
        directCount: o
      });
      if (O < 0) return;
      const T = B[O];
      T && ((v.current = !0), r({ rootFollowLoopId: T.id, rootFollowLoopActive: !0 }));
    },
    F = dge({
      nParamsUI: e,
      controller: {
        exportedLoopMaterials: b.exportedLoopMaterials,
        recentLoopHotkeyEntries: b.recentLoopHotkeyEntries,
        rootFollowLoopEntries: g.rootFollowLoopEntries,
        recentRootFollowHotkeyEntries: g.recentRootFollowHotkeyEntries,
        selectedLoopMaterial: b.selectedLoopMaterial,
        selectedRootFollowLoop: g.selectedRootFollowLoop,
        managedLoopMaterial: b.managedLoopMaterial,
        managedLoopIndex: b.managedLoopIndex,
        managedRootFollowLoopMaterial: g.managedRootFollowLoopMaterial,
        managedRootFollowLoopIndex: g.managedRootFollowLoopIndex,
        managedLoopInRootFollowBank: b.managedLoopMaterial
          ? g.isEntryInRootFollowLoopBank(b.managedLoopMaterial.id)
          : !1,
        selectedLoopHandoffProfile: b.selectedLoopHandoffProfile,
        effectiveLoopMyzelGroup: b.effectiveLoopMyzelGroup,
        materialLoopUiStatus: b.materialLoopUiStatus,
        rootFollowLoopUiStatus: g.rootFollowLoopUiStatus,
        rootFollowPreviewActive: y,
        toggleRootFollowPreview: R,
        stopRootFollowPreview: w,
        setRootFollowAuditionPitchHz: f,
        materialLoopRenameDraft: b.materialLoopRenameDraft,
        materialLoopDragId: b.materialLoopDragId,
        materialLoopDropId: b.materialLoopDropId,
        rootFollowLoopRenameDraft: g.rootFollowLoopRenameDraft,
        rootFollowLoopDragId: g.rootFollowLoopDragId,
        rootFollowLoopDropId: g.rootFollowLoopDropId,
        setMaterialLoopRenameDraft: b.setMaterialLoopRenameDraft,
        setRootFollowLoopRenameDraft: g.setRootFollowLoopRenameDraft,
        selectMaterialLoopDirect: b.selectMaterialLoopDirect,
        closeMaterialLoopManager: b.closeMaterialLoopManager,
        openMaterialLoopManager: b.openMaterialLoopManager,
        activateManagedMaterialLoop: b.activateManagedMaterialLoop,
        saveMaterialLoopRename: () => {
          b.saveMaterialLoopRename();
        },
        browseManagedMaterialLoop: b.browseManagedMaterialLoop,
        shiftMaterialLoopOrder: (L) => {
          b.shiftMaterialLoopOrder(L);
        },
        deleteMaterialLoopDirect: (L) => {
          b.deleteMaterialLoopDirect(L);
        },
        handleMaterialLoopDragStart: b.handleMaterialLoopDragStart,
        handleMaterialLoopDragOver: b.handleMaterialLoopDragOver,
        handleMaterialLoopDrop: (L, B, O, T, _) => {
          b.handleMaterialLoopDrop(L, B, O, T, _);
        },
        handleMaterialLoopDragEnd: b.handleMaterialLoopDragEnd,
        uploadMaterialLoopFile: b.uploadMaterialLoopFile,
        uploadRootFollowLoopFile: g.uploadRootFollowLoopFile,
        setRootFollowLoopAnchor: g.setRootFollowLoopAnchor,
        stampCurrentRootFollowLoopAnchor: g.stampCurrentRootFollowLoopAnchor,
        closeRootFollowLoopManager: g.closeRootFollowLoopManager,
        openRootFollowLoopManager: g.openRootFollowLoopManager,
        activateManagedRootFollowLoop: g.activateManagedRootFollowLoop,
        saveRootFollowLoopRename: g.saveRootFollowLoopRename,
        browseManagedRootFollowLoop: g.browseManagedRootFollowLoop,
        shiftRootFollowLoopOrder: g.shiftRootFollowLoopOrder,
        deleteManagedRootFollowLoop: g.deleteManagedRootFollowLoop,
        handleRootFollowLoopDragStart: g.handleRootFollowLoopDragStart,
        handleRootFollowLoopDragOver: g.handleRootFollowLoopDragOver,
        handleRootFollowLoopDrop: g.handleRootFollowLoopDrop,
        handleRootFollowLoopDragEnd: g.handleRootFollowLoopDragEnd,
        sendManagedMaterialLoopToRootFollow: (L) => g.addToRootFollowLoopBank(L)
      },
      myzelGroups: i,
      updateNParams: r,
      hotkeyLabels: c,
      referenceBpm: Bfe(),
      formatMaterialLoopBars: Dfe,
      getEffectiveMaterialLoopBars: Hw
    });
  return {
    recentLoopHotkeyEntries: b.recentLoopHotkeyEntries,
    recentRootFollowHotkeyEntries: g.recentRootFollowHotkeyEntries,
    selectedLoopMaterial: b.selectedLoopMaterial,
    selectedRootFollowLoop: g.selectedRootFollowLoop,
    selectedRootFollowLoopConfig: g.selectedRootFollowLoopConfig,
    managedLoopMaterial: b.managedLoopMaterial,
    selectedLoopHandoffProfile: b.selectedLoopHandoffProfile,
    rootFollowPreviewActive: y,
    materialLoopPanelProps: F,
    selectMaterialLoopDirect: b.selectMaterialLoopDirect,
    toggleMaterialLoopDirect: b.toggleMaterialLoopDirect,
    browseMaterialLoopWithUmlaut: b.browseMaterialLoopWithUmlaut,
    selectRootFollowLoopDirect: k,
    toggleRootFollowLoopDirect: I,
    browseRootFollowLoopWithUmlaut: E
  };
}
function yge(e) {
  return bge(e);
} /* Material Track polyphony: independent sources, independent interpretedBars.
   Reconcile by material ID: adding/removing one layer never restarts other layers.
   The existing primary lane retains its original owner and timing. */
function __xenParallelMaterialRuntime(
  {
    audioCtx,
    active,
    masterEnabled,
    primaryEntry,
    bpm,
    timeMode,
    volume,
    syncToBeat,
    getRhythmBus,
    ensureMyzelPostFxRouter,
    getForgeSend,
    voiceMix,
    editRevision,
    pitchRevision
  },
  secondaryIds
) {
  const voices = P.useRef(new Map());
  const list = secondaryIds.length
    ? __xenMaterialPolyPlan(bs().entries, primaryEntry?.id, secondaryIds)
    : [];
  const keyed = list.map((row) => row.id).join("\0");
  const headroom = 1 / Math.sqrt(Math.max(1, 1 + list.length));
  const preservedTimelines = new Map();
  const teardown = () => {
    for (const record of voices.current.values()) {
      record.refs.tokenRef.current++;
      qA(record.refs);
    }
    voices.current.clear();
  };
  P.useEffect(() => () => teardown(), [audioCtx]);
  P.useEffect(() => {
    const ctx = audioCtx;
    if (!ctx || ctx.state === "closed" || !active || !masterEnabled) {
      teardown();
      return;
    }
    const wanted = new Map(
      secondaryIds.length
        ? __xenMaterialPolyPlan(bs().entries, primaryEntry?.id, secondaryIds).map((row) => [
            row.id,
            row
          ])
        : []
    );
    for (const [id, record] of voices.current) {
      const revision = __XenRackLiveBarEdits.version(id);
      // Keep the current graph alive while the revised PCM is admitted.
      if (
        wanted.has(id) &&
        record.ctx === ctx &&
        record.bpm === bpm &&
        record.timeMode === timeMode &&
        record.syncToBeat === syncToBeat &&
        record.att === __XenMaterialVoiceMix.get(id, voiceMix).attApplied &&
        record.editRevision !== revision
      ) {
        record.editRevision = revision;
        record.refs.tokenRef.current++;
        __xenLRF5MaterialCancelPending(record.refs);
        $fe({
          ctx,
          entry: wanted.get(id).entry,
          quantizeBpm: bpm,
          timeMode,
          volume: headroom * __XenMaterialVoiceMix.get(id, voiceMix).volume,
          syncToBeat,
          refs: record.refs,
          liveBarEdit: true,
          getRhythmBus,
          ensureMyzelPostFxRouter,
          getForgeSend
        }).catch((err) =>
          console.warn("[xensonar][parallel-material] live edit deferred", id, err)
        );
      }
      // PITCH-HQ-01: a newly rendered (or released) pitch variant swaps in with phase preserved.
      const pitchVersion = __XenMaterialPitchVariants.version(id);
      if (
        wanted.has(id) &&
        record.ctx === ctx &&
        record.bpm === bpm &&
        record.timeMode === timeMode &&
        record.syncToBeat === syncToBeat &&
        record.att === __XenMaterialVoiceMix.get(id, voiceMix).attApplied &&
        record.editRevision === revision &&
        record.pitchVersion !== pitchVersion
      ) {
        record.pitchVersion = pitchVersion;
        record.refs.tokenRef.current++;
        __xenLRF5MaterialCancelPending(record.refs);
        $fe({
          ctx,
          entry: wanted.get(id).entry,
          quantizeBpm: bpm,
          timeMode,
          volume: headroom * __XenMaterialVoiceMix.get(id, voiceMix).volume,
          syncToBeat,
          refs: record.refs,
          getRhythmBus,
          ensureMyzelPostFxRouter,
          getForgeSend
        }).catch((err) =>
          console.warn("[xensonar][parallel-material] pitch variant deferred", id, err)
        );
      }
      if (
        !wanted.has(id) ||
        record.ctx !== ctx ||
        record.bpm !== bpm ||
        record.timeMode !== timeMode ||
        record.syncToBeat !== syncToBeat ||
        record.att !== __XenMaterialVoiceMix.get(id, voiceMix).attApplied
      ) {
        if (
          record.att !== __XenMaterialVoiceMix.get(id, voiceMix).attApplied &&
          record.ctx === ctx &&
          record.bpm === bpm &&
          record.timeMode === timeMode &&
          record.syncToBeat === syncToBeat
        ) {
          preservedTimelines.set(id, record.refs.__xenMaterialTimeline);
        }
        record.refs.tokenRef.current++;
        qA(record.refs);
        voices.current.delete(id);
      }
    }
    for (const [id, row] of wanted) {
      if (voices.current.has(id)) continue;
      const refs = {
        cacheRef: { current: new Map() },
        sourceRef: { current: null },
        gainRef: { current: null },
        panRef: { current: null },
        pitchRef: { current: null },
        tokenRef: { current: 1 },
        __xenMaterialVoiceId: id,
        __xenMaterialTimeline: preservedTimelines.get(id) ?? null
      };
      preservedTimelines.delete(id);
      refs.__f35639MaterialVolume = headroom * __XenMaterialVoiceMix.get(id, voiceMix).volume;
      const record = {
        ctx,
        bpm,
        timeMode,
        syncToBeat,
        att: __XenMaterialVoiceMix.get(id, voiceMix).attApplied,
        editRevision: __XenRackLiveBarEdits.version(id),
        pitchVersion: __XenMaterialPitchVariants.version(id),
        refs
      };
      voices.current.set(id, record);
      $fe({
        ctx,
        entry: row.entry,
        quantizeBpm: bpm,
        timeMode,
        volume: headroom * __XenMaterialVoiceMix.get(id, voiceMix).volume,
        syncToBeat,
        refs,
        getRhythmBus,
        ensureMyzelPostFxRouter,
        getForgeSend
      }).catch((err) => {
        if (voices.current.get(id) !== record) return;
        console.warn("[xensonar][parallel-material] dropped", id, err);
        refs.tokenRef.current++;
        qA(refs);
        voices.current.delete(id);
      });
    }
    // Equal-power shared headroom. Each source retains its separate sample loop length.
    for (const record of voices.current.values()) {
      const voice = __XenMaterialVoiceMix.get(record.refs.__xenMaterialVoiceId, voiceMix);
      record.refs.__f35639MaterialVolume = headroom * voice.volume;
      if (record.refs.gainRef.current)
        __f49MaterialLevel(record.refs.gainRef.current, ctx, record.refs.__f35639MaterialVolume);
      __xenMaterialSetVoicePan(record.refs, ctx, voice.pan);
      __xenMaterialSetVoicePitch(record.refs, voice.pitch);
    }
  }, [
    audioCtx,
    active,
    masterEnabled,
    primaryEntry?.id,
    bpm,
    timeMode,
    syncToBeat,
    keyed,
    volume,
    voiceMix,
    editRevision,
    pitchRevision
  ]);
}
function Sge(e) {
  const editRevision = P.useSyncExternalStore(
    __XenRackLiveBarEdits.subscribe,
    __XenRackLiveBarEdits.revision,
    __XenRackLiveBarEdits.revision
  );
  const pitchRevision = P.useSyncExternalStore(
    __XenMaterialPitchVariants.subscribe,
    __XenMaterialPitchVariants.revision,
    __XenMaterialPitchVariants.revision
  );
  const voiceMix = P.useSyncExternalStore(
    __XenMaterialVoiceMix.subscribe,
    __XenMaterialVoiceMix.snapshot,
    __XenMaterialVoiceMix.snapshot
  );
  const primaryOff = P.useSyncExternalStore(
    __XenMaterialPrimarySwitch.subscribe,
    __XenMaterialPrimarySwitch.snapshot,
    __XenMaterialPrimarySwitch.snapshot
  );
  const extras = P.useSyncExternalStore(
    __XenMaterialLayers.subscribe,
    __XenMaterialLayers.snapshot,
    __XenMaterialLayers.snapshot
  );
  const valid = extras.length
    ? __xenMaterialPolyPlan(bs().entries, e.selectedLoopMaterial?.id, extras)
    : [];
  const headroom = 1 / Math.sqrt(1 + valid.length);
  __XenMaterialLivePhase.setHeadroom(headroom);
  Jfe({ ...e, parallelHeadroom: headroom, primaryMuted: primaryOff, voiceMix });
  __xenParallelMaterialRuntime(
    {
      audioCtx: e.audioCtx,
      active: e.nexusActive,
      masterEnabled: e.materialLoopActive,
      primaryEntry: e.selectedLoopMaterial,
      bpm: __XenLiveTempo.followKey(e.quantizeBpm),
      timeMode: e.materialLoopTimeMode,
      volume: e.materialLoopVolume,
      syncToBeat: e.materialLoopSyncToBeat,
      getRhythmBus: e.getRhythmBus,
      ensureMyzelPostFxRouter: e.ensureMyzelPostFxRouter,
      getForgeSend: e.getForgeSend,
      voiceMix,
      editRevision,
      pitchRevision
    },
    extras
  );
}
/* TS-MOD-12: recordingDisposalRegistry -> src/ts/runtime/lifecycleRegistries.ts */
const {
  RECORDING_MEDIA_RECORDER_RESOURCE_ID: ZT,
  RECORDING_MAX_DURATION_TIMEOUT_RESOURCE_ID: IV,
  RECORDING_DURATION_DISPLAY_TICK_RESOURCE_ID: vge,
  RECORDING_PREVIEW_PLAYHEAD_RAF_RESOURCE_ID: Age,
  RECORDING_MARKER_HOTKEY_LISTENER_RESOURCE_ID: xge,
  recordingPreviewObjectUrlResourceId: EV,
  recordingDownloadObjectUrlResourceId: FV,
  registerRecordingPreviewObjectUrl: Mge,
  markRecordingPreviewObjectUrlReleased: wge,
  registerRecordingDownloadObjectUrl: Rge,
  markRecordingDownloadObjectUrlReleased: Cge,
  registerRecordingDurationDisplaySecondTick: kge,
  registerRecordingPreviewPlayheadRaf: Pge,
  registerRecordingMarkerHotkeyListener: Ige,
  registerRecordingMediaRecorder: Ege,
  markRecordingMediaRecorderReleased: eL,
  markRecordingMediaRecorderFailed: f3,
  registerRecordingMaxDurationTimeout: Fge,
  markRecordingMaxDurationTimeoutReleased: TV
} = __XenTs_lifecycleRegistries;
const Tge = 8,
  Lge = 0.35,
  Bge = 0.0015;
function Dge() {
  return {
    active: !1,
    continuity: "idle",
    currentSessionId: null,
    currentToken: null,
    currentLoopId: null,
    currentLoopName: null,
    sessionStarts: 0,
    sessionStops: 0,
    schedulerTicks: 0,
    retuneSamples: 0,
    retuneSamplesWithoutRestart: 0,
    rootHzChangesWithinSession: 0,
    sameLoopRestartSuspicions: 0,
    tokenMismatchWarnings: 0,
    transportAnchorWarnings: 0,
    lastRootHz: null,
    lastRootDeltaCents: null,
    lastTransportAnchorSec: null,
    lastNextSliceStartSec: null,
    lastStage: null,
    warnings: [],
    currentSession: null,
    sequence: 0
  };
}
const Zt = Dge();
function vy(e) {
  ((Zt.warnings = [e, ...Zt.warnings.filter((t) => t !== e)].slice(0, Tge)),
    (Zt.continuity = "suspect"));
}
function Nge(e, t) {
  return !Number.isFinite(e ?? NaN) || !Number.isFinite(t ?? NaN) || !e || !t || e <= 0 || t <= 0
    ? null
    : 1200 * Math.log2(t / e);
}
function Oge(e, t) {
  return ((Zt.sequence += 1), `root-follow:${t ?? "unknown"}:${e}:${Zt.sequence}`);
}
function tL(e) {
  ((Zt.active = !!e && e.closedAtAudioSec === null),
    (Zt.currentSessionId = e?.id ?? null),
    (Zt.currentToken = e?.token ?? null),
    (Zt.currentLoopId = e?.loopId ?? null),
    (Zt.currentLoopName = e?.loopName ?? null),
    (Zt.lastRootHz = e?.lastRootHz ?? Zt.lastRootHz),
    (Zt.lastTransportAnchorSec = e?.lastTransportAnchorSec ?? Zt.lastTransportAnchorSec),
    (Zt.lastNextSliceStartSec = e?.lastNextSliceStartSec ?? Zt.lastNextSliceStartSec),
    Zt.continuity !== "suspect" && (Zt.continuity = Zt.active ? "open" : "idle"));
}
function _ge(e) {
  Zt.currentSession &&
    Zt.currentSession.closedAtAudioSec === null &&
    Zt.currentSession.loopId === e.loopId &&
    Zt.currentSession.token !== e.token &&
    ((Zt.sameLoopRestartSuspicions += 1),
    vy(
      "Root Follow session was reopened for the same loop before the previous session was visibly closed."
    ));
  const t = {
    id: Oge(e.token, e.loopId),
    token: e.token,
    loopId: e.loopId,
    loopName: e.loopName,
    sourceKind: e.sourceKind,
    renderMode: e.renderMode,
    openedAtAudioSec: e.audioNowSec,
    closedAtAudioSec: null,
    lastAudioSec: e.audioNowSec,
    lastRootHz: e.rootHz,
    lastTransportAnchorSec: null,
    lastNextSliceStartSec: null,
    retuneSamples: 0,
    rootHzChanges: 0,
    schedulerTicks: 0
  };
  ((Zt.sessionStarts += 1),
    (Zt.currentSession = t),
    (Zt.lastStage = "gate-open"),
    Zt.continuity !== "suspect" && (Zt.continuity = "open"),
    tL(t));
}
function j2(e) {
  const t = Zt.currentSession;
  (t &&
    t.closedAtAudioSec === null &&
    (e.token !== null &&
      t.token !== e.token &&
      ((Zt.tokenMismatchWarnings += 1),
      vy("Root Follow cleanup reported a token different from the active session.")),
    (t.closedAtAudioSec = e.audioNowSec),
    (t.lastAudioSec = e.audioNowSec),
    (Zt.sessionStops += 1)),
    (Zt.lastStage = e.stage),
    Zt.continuity !== "suspect" && (Zt.continuity = "idle"),
    tL(t ?? null));
}
function zge(e) {
  Zt.schedulerTicks += 1;
  const t = Zt.currentSession;
  if (!t || t.closedAtAudioSec !== null) {
    ((Zt.tokenMismatchWarnings += 1),
      vy("Root Follow scheduler ticked without an open lifecycle session."),
      (Zt.lastStage = e.stage));
    return;
  }
  (t.token !== e.token &&
    ((Zt.tokenMismatchWarnings += 1),
    vy("Root Follow scheduler ticked with a token different from the active session.")),
    (t.schedulerTicks += 1),
    (t.lastAudioSec = e.audioNowSec));
  const n = Nge(t.lastRootHz, e.rootHz);
  ((Zt.lastRootDeltaCents = n),
    n !== null &&
      Math.abs(n) > Lge &&
      ((t.rootHzChanges += 1),
      (Zt.rootHzChangesWithinSession += 1),
      (Zt.retuneSamples += 1),
      (Zt.retuneSamplesWithoutRestart += 1),
      (t.retuneSamples += 1),
      Zt.continuity !== "suspect" && (Zt.continuity = "intact")),
    Number.isFinite(e.rootHz ?? NaN) && e.rootHz !== null && (t.lastRootHz = e.rootHz),
    Number.isFinite(e.transportAnchorSec ?? NaN) &&
      e.transportAnchorSec !== null &&
      (t.lastTransportAnchorSec !== null &&
        Math.abs(
          t.lastTransportAnchorSec -
            e.transportAnchorSec +
            (e.attackAppliedSec ?? 0) -
            (t.lastAttackAppliedSec ?? 0)
        ) > Bge &&
        ((Zt.transportAnchorWarnings += 1),
        vy("Root-Follow-Transportanker driftete innerhalb derselben Session.")),
      (t.lastTransportAnchorSec = e.transportAnchorSec),
      (t.lastAttackAppliedSec = e.attackAppliedSec ?? 0)),
    Number.isFinite(e.nextSliceStartSec ?? NaN) &&
      e.nextSliceStartSec !== null &&
      (t.lastNextSliceStartSec = e.nextSliceStartSec),
    (Zt.lastStage = e.stage),
    tL(t));
}
function Bb() {
  const { currentSession: e, sequence: t, ...n } = Zt;
  return { ...n, warnings: [...n.warnings] };
}
/* TS-MOD-12: spectralForgePreviewLifecycleRegistry -> src/ts/runtime/lifecycleRegistries.ts */
/* xen-lazy:lab */
const {
  SPECTRAL_FORGE_MAIN_SOURCE_ASSET_RESOURCE_ID: jge,
  SPECTRAL_FORGE_EMBODIMENT_SOURCE_ASSET_RESOURCE_ID: Gge,
  SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_RESOURCE_ID: LV,
  SPECTRAL_FORGE_PREVIEW_RAF_RESOURCE_ID: BV,
  SPECTRAL_FORGE_SOURCE_ASSET_LABEL: Hge,
  SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_LABEL: Vge,
  SPECTRAL_FORGE_PREVIEW_RAF_LABEL: Wge,
  SPECTRAL_FORGE_DOWNLOAD_OBJECT_URL_LABEL: qge,
  SPECTRAL_FORGE_IMAGE_OBJECT_URL_LABEL: Qge,
  roundSafeLifecycleNumber: Ay,
  registerSpectralForgePreviewAudioSource: b3,
  markSpectralForgePreviewAudioSourceReleased: G2,
  registerSpectralForgePreviewAnimationFrame: y3,
  markSpectralForgePreviewAnimationFrameReleased: S3,
  registerSpectralForgeDownloadObjectUrl: DV,
  markSpectralForgeDownloadObjectUrlReleased: NV,
  registerSpectralForgeImageObjectUrl: OV,
  markSpectralForgeImageObjectUrlReleased: _V
} = __XenTs_lifecycleRegistries;
function $ge(e) {
  e.current = BF();
}
function Xge(e) {
  (e.stopRootFollowRuntimeOnly(),
    e.stopMaterialLoopRuntimeOnly(),
    e.resetResonanceTransientState(),
    $ge(e.trafficRef),
    e.updateNParams({ rootFollowLoopActive: !1, materialLoopActive: !1 }),
    e.setStatus(
      "Runtime cleaned: Root Follow, Material Track, transients, and traffic counters were stopped/cleared. Package data and samples are preserved."
    ),
    e
      .ensureAudioReady()
      .then((t) => e.prewarmAudioRuntime(t))
      .catch((t) =>
        e.setStatus(
          t instanceof Error
            ? "Audio Reset: AudioContext could not be reactivated:" + t.message
            : "Audio Reset: AudioContext could not be reactivated."
        )
      ));
}
const DI = "xensonar-last-workspace-package-import-ledger-v1",
  Yge = "xensonar:workspace-package-import-ledger";
function Xi(e = !1) {
  return { present: e, incoming: 0, imported: 0, reused: 0, replaced: 0, skipped: 0, deduped: 0 };
}
function Yi(e) {
  return Math.max(0, Math.floor(Number.isFinite(Number(e)) ? Number(e) : 0));
}
function Jge(e) {
  return Array.from(new Set(e.map((t) => (t ?? "").trim()).filter(Boolean)));
}
function zV(e) {
  return {
    schemaVersion: 1,
    mode: e.mode,
    packageId: e.packageId,
    packageLabel: e.packageLabel,
    importedAt: Date.now(),
    samples: { ...Xi(!1), remapped: 0 },
    projects: Xi(!1),
    grid: { ...Xi(!1), rackSlots: 0 },
    material: { ...Xi(!1), remapped: 0, touched: 0 },
    bassClips: Xi(!1),
    drumConfigs: { ...Xi(!1), playlistImported: !1 },
    spectralForgeProjects: Xi(!1),
    spectralForgeCustomStamps: Xi(!1),
    syntheticForgeSavedWorkspaces: Xi(!1),
    syntheticForgeCurrentWorkspace: Xi(!1),
    residentConstellations: Xi(!1),
    rootFollow: {
      ...Xi(!1),
      importedBankEntries: 0,
      reconstructedLegacyEntries: 0,
      activatedEntryId: null,
      unresolvedMaterialRefs: []
    },
    warnings: Jge(e.warnings ?? [])
  };
}
function jV(e) {
  if (!vt(e)) return null;
  const t = e.mode === "replace" || e.mode === "differential" ? e.mode : "merge",
    n = zV({
      mode: t,
      packageId: typeof e.packageId == "string" ? e.packageId : "unknown-package",
      packageLabel: typeof e.packageLabel == "string" ? e.packageLabel : "Workspace Package",
      warnings: Array.isArray(e.warnings) ? e.warnings.filter((a) => typeof a == "string") : []
    });
  n.importedAt = typeof e.importedAt == "number" ? e.importedAt : Date.now();
  const r = (a, o) => {
    vt(o) &&
      ((a.present = o.present === !0),
      (a.incoming = Yi(o.incoming)),
      (a.imported = Yi(o.imported)),
      (a.reused = Yi(o.reused)),
      (a.replaced = Yi(o.replaced)),
      (a.skipped = Yi(o.skipped)),
      (a.deduped = Yi(o.deduped)));
  };
  return (
    r(n.samples, e.samples),
    r(n.projects, e.projects),
    r(n.grid, e.grid),
    r(n.material, e.material),
    r(n.bassClips, e.bassClips),
    r(n.drumConfigs, e.drumConfigs),
    r(n.spectralForgeProjects, e.spectralForgeProjects),
    r(n.spectralForgeCustomStamps, e.spectralForgeCustomStamps),
    r(
      n.syntheticForgeSavedWorkspaces,
      e.syntheticForgeSavedWorkspaces ?? e.spectralForgeSavedWorkspaces
    ),
    r(
      n.syntheticForgeCurrentWorkspace,
      e.syntheticForgeCurrentWorkspace ?? e.spectralForgeCurrentWorkspace
    ),
    r(n.residentConstellations, e.residentConstellations),
    r(n.rootFollow, e.rootFollow),
    vt(e.samples) && (n.samples.remapped = Yi(e.samples.remapped)),
    vt(e.grid) && (n.grid.rackSlots = Yi(e.grid.rackSlots)),
    vt(e.material) &&
      ((n.material.remapped = Yi(e.material.remapped)),
      (n.material.touched = Yi(e.material.touched))),
    vt(e.drumConfigs) && (n.drumConfigs.playlistImported = e.drumConfigs.playlistImported === !0),
    vt(e.rootFollow) &&
      ((n.rootFollow.importedBankEntries = Yi(e.rootFollow.importedBankEntries)),
      (n.rootFollow.reconstructedLegacyEntries = Yi(e.rootFollow.reconstructedLegacyEntries)),
      (n.rootFollow.activatedEntryId =
        typeof e.rootFollow.activatedEntryId == "string" ? e.rootFollow.activatedEntryId : null),
      (n.rootFollow.unresolvedMaterialRefs = Array.isArray(e.rootFollow.unresolvedMaterialRefs)
        ? e.rootFollow.unresolvedMaterialRefs.filter((a) => typeof a == "string")
        : [])),
    n
  );
}
function Zge(e) {
  const t = jV(e) ?? e;
  try {
    window.localStorage.setItem(DI, JSON.stringify(t));
  } catch {}
  try {
    window.sessionStorage.setItem(DI, JSON.stringify(t));
  } catch {}
  try {
    window.dispatchEvent(new CustomEvent(Yge, { detail: t }));
  } catch {}
}
function ebe() {
  const e = (t) => {
    try {
      return jV(JSON.parse(t.getItem(DI) || "null"));
    } catch {
      return null;
    }
  };
  return typeof window > "u" ? null : (e(window.localStorage) ?? e(window.sessionStorage));
}
function Hs(e, t) {
  if (!t.present) return `${e}: —`;
  const n = [`${e}: ${t.imported}/${t.incoming}`];
  return (
    t.reused && n.push(`${t.reused} wiederverwendet`),
    t.replaced && n.push(`${t.replaced} ersetzt`),
    t.skipped && n.push(`${t.skipped} skipped`),
    t.deduped && n.push(`${t.deduped} duplicates removed`),
    n.join(" · ")
  );
}
function GV(e) {
  const t = [
    `Root Follow: ${e.rootFollow.importedBankEntries + e.rootFollow.reconstructedLegacyEntries}`
  ];
  (e.rootFollow.reconstructedLegacyEntries &&
    t.push(`${e.rootFollow.reconstructedLegacyEntries} Legacy rekonstruiert`),
    e.rootFollow.unresolvedMaterialRefs.length &&
      t.push(`${e.rootFollow.unresolvedMaterialRefs.length} unresolved material references`));
  const n = [
    Hs("Samples", e.samples),
    Hs("Projects", e.projects),
    Hs("Raster", e.grid),
    Hs("Material Track", e.material),
    Hs("Bass Patterns / Bass Lines", e.bassClips),
    Hs("Drum-Patterns", e.drumConfigs),
    Hs("SpectralForge Projects", e.spectralForgeProjects),
    Hs("SpectralForge-Stempel", e.spectralForgeCustomStamps),
    Hs("saved SyntheticForge workspaces", e.syntheticForgeSavedWorkspaces),
    Hs("open SyntheticForge workspace", e.syntheticForgeCurrentWorkspace),
    Hs("Room III constellations", e.residentConstellations),
    t.join(" · ")
  ];
  return `Import-Ledger (${e.mode}): ${n.join(" | ")}`;
}
function tbe(e) {
  return Array.from(new Set(e.map((t) => (t ?? "").trim()).filter(Boolean)));
}
function nbe(e) {
  return e === "replace"
    ? "ersetzend"
    : e === "differential"
      ? "differenzial"
      : e === "merge"
        ? "additiv"
        : "—";
}
function rbe(e) {
  return e === "no-ledger"
    ? "kein Ledger"
    : e === "import-only"
      ? "nur Import"
      : e === "imported-available"
        ? "available"
        : e === "active-from-package"
          ? "aktiviert"
          : e === "active-mismatch"
            ? "Selection unresolved"
            : "Material refs unresolved";
}
function abe(e) {
  if (!e.hasLedger) return "No package-import ledger has been loaded yet.";
  const t = [
      `${e.importedRootFollowEntries} Root-Follow-Bank`,
      e.reconstructedLegacyEntries ? `${e.reconstructedLegacyEntries} Legacy rekonstruiert` : null,
      e.unresolvedMaterialRefs.length
        ? `${e.unresolvedMaterialRefs.length} unresolved material references`
        : null
    ]
      .filter(Boolean)
      .join(" · "),
    n =
      e.state === "active-from-package"
        ? "aktiviert"
        : e.state === "imported-available"
          ? "imported, not yet active"
          : e.state === "active-mismatch"
            ? "active selection does not match the loaded Material Track"
            : e.state === "unresolved-material-refs"
              ? "Import with unresolved material refs"
              : "Import contains no activatable Root Follow bank";
  return `Last package: ${e.packageLabel ?? "Workspace Package"} · ${nbe(e.mode)} · ${t || "0 Root Follow bank"} · ${n}.`;
}
function obe(e) {
  const t = e.ledger === void 0 ? ebe() : e.ledger,
    n = Yp(),
    r = new Set(e.materialEntries.map((b) => b.id)),
    a = n.memberIds.filter((b) => r.has(b)),
    o = e.selectedRootFollowLoop?.id ?? e.fallbackSelectedLoopId ?? null,
    i = t?.rootFollow.activatedEntryId ?? null,
    s = (t?.rootFollow.importedBankEntries ?? 0) + (t?.rootFollow.reconstructedLegacyEntries ?? 0),
    l = t?.rootFollow.reconstructedLegacyEntries ?? 0,
    c = t?.rootFollow.unresolvedMaterialRefs ?? [];
  let d = "no-ledger";
  t &&
    (c.length
      ? (d = "unresolved-material-refs")
      : e.rootFollowLoopActive && o && !r.has(o)
        ? (d = "active-mismatch")
        : e.rootFollowLoopActive && o && (a.includes(o) || i === o)
          ? (d = "active-from-package")
          : s || a.length || e.packagePreferredEntries
            ? (d = "imported-available")
            : (d = "import-only"));
  const p = tbe([
      ...(t?.warnings ?? []),
      c.length ? `${c.length} Root Follow material references remain unresolved.` : null,
      d === "active-mismatch"
        ? "The active Root Follow selection does not reference a currently loaded Material Track entry."
        : null,
      t && s && !a.length
        ? "Root Follow bank imported, but no matching valid Material Track is currently available."
        : null
    ]),
    f = {
      state: d,
      hasLedger: !!t,
      stateLabel: rbe(d),
      packageLabel: t?.packageLabel ?? null,
      mode: t?.mode ?? null,
      importedAt: t?.importedAt ?? null,
      ledgerSummary: t ? GV(t) : null,
      selectedLoopId: o,
      activatedEntryId: i,
      materialEntries: e.materialEntries.length,
      rootFollowBankEntries: n.memberIds.length,
      validRootFollowBankEntries: a.length,
      packagePreferredEntries: e.packagePreferredEntries,
      importedRootFollowEntries: s,
      reconstructedLegacyEntries: l,
      unresolvedMaterialRefs: c,
      warnings: p
    };
  return { ...f, activationSummary: abe(f) };
}
function ibe(e) {
  const t = Math.max(0.024, e.buffer.duration || 0.024),
    n = Me(e.loopStartSec, 0, Math.max(0, t - 0.024)),
    r = Math.max(n + 0.024, Math.min(e.loopEndSec, t)),
    a = Me(e.sourceOffsetSec, n, Math.max(n, r - 0.002));
  if (e.mode === "flowing")
    return {
      loopStartSec: n,
      loopEndSec: r,
      sourceOffsetSec: a,
      recenterThresholdSec: Math.max(0.12, (r - n) * 0.18)
    };
  const o = Me(e.sourceWindowSec, 0.038, Math.max(0.04, Math.min(0.34, r - n))),
    i = o * 0.5,
    s = Me(a - i, n, Math.max(n, r - o)),
    l = Math.max(s + 0.024, Math.min(r, s + o));
  return {
    loopStartSec: s,
    loopEndSec: l,
    sourceOffsetSec: Me(a, s, Math.max(s, l - 0.002)),
    recenterThresholdSec: Math.max(0.022, Math.min(0.12, o * 0.42))
  };
}
function sbe(e, t) {
  return !e.source ||
    e.currentBufferId !== t.bufferId ||
    e.currentMode !== t.mode ||
    e.currentSourceOffsetSec === null ||
    e.currentLoopStartSec === null ||
    e.currentLoopEndSec === null ||
    Math.abs(e.currentLoopStartSec - t.loopStartSec) > t.recenterThresholdSec ||
    Math.abs(e.currentLoopEndSec - t.loopEndSec) > t.recenterThresholdSec
    ? !0
    : t.mode === "flowing"
      ? !1
      : Math.abs(e.currentSourceOffsetSec - t.sourceOffsetSec) > t.recenterThresholdSec;
}
class HV {
  ctx;
  outputBus;
  elasticInput;
  compressor;
  cylinders = [];
  lastElasticGainTarget = null;
  lastElasticGainTimeConstant = null;
  disposed = !1;
  constructor(t, n) {
    ((this.ctx = t),
      (this.outputBus = t.createGain()),
      (this.outputBus.gain.value = 0.72),
      (this.elasticInput = t.createGain()),
      (this.elasticInput.gain.value = 1e-4),
      this.elasticInput.connect(this.outputBus),
      (this.compressor = t.createDynamicsCompressor()),
      (this.compressor.threshold.value = -14),
      (this.compressor.knee.value = 6),
      (this.compressor.ratio.value = 6),
      (this.compressor.attack.value = 0.004),
      (this.compressor.release.value = 0.09),
      this.outputBus.connect(this.compressor),
      this.compressor.connect(n));
  }
  ensureWalzeBed() {
    if (this.cylinders.length > 0) return;
    const t = this.ctx;
    for (let n = 0; n < 4; n += 1) {
      const r = t.createGain(),
        a = t.createStereoPanner(),
        o = t.createOscillator(),
        i = t.createGain();
      ((r.gain.value = 1e-4),
        (a.pan.value = (n % 2 === 0 ? -0.12 : 0.12) * (1 + n * 0.15)),
        (o.type = "sine"),
        (o.frequency.value = 16),
        (i.gain.value = 0),
        o.connect(i),
        i.connect(r.gain),
        r.connect(a),
        a.connect(this.outputBus),
        o.start(),
        this.cylinders.push({
          source: null,
          vca: r,
          panner: a,
          lfo: o,
          lfoGain: i,
          inUse: !1,
          currentBufferId: null,
          currentLoopStartSec: null,
          currentLoopEndSec: null,
          currentSourceOffsetSec: null,
          currentMode: null,
          lastUsedAtSec: 0
        }));
    }
  }
  feuern(t) {
    if (this.disposed) return;
    this.ensureWalzeBed();
    const n = this.ctx.currentTime,
      r = Me(t.targetGain, 0, 0.22),
      a = Me(t.transportRate, 0.125, 8),
      o = Me(t.pitchRate, 0.125, 8),
      i = t.mode,
      s = ibe({
        buffer: t.buffer,
        loopStartSec: t.loopStartSec,
        loopEndSec: t.loopEndSec,
        sourceOffsetSec: t.sourceOffsetSec,
        sourceWindowSec: t.sourceWindowSec,
        mode: i
      }),
      l = i === "grainy" ? o : a;
    let c = this.cylinders.find((f) => f.currentBufferId === t.bufferId && f.currentMode === i);
    (c ||
      (c =
        this.cylinders.find((f) => !f.inUse) ??
        this.cylinders.reduce((f, b) => (b.lastUsedAtSec < f.lastUsedAtSec ? b : f))),
      sbe(c, {
        bufferId: t.bufferId,
        mode: i,
        sourceOffsetSec: s.sourceOffsetSec,
        loopStartSec: s.loopStartSec,
        loopEndSec: s.loopEndSec,
        recenterThresholdSec: s.recenterThresholdSec
      })
        ? this.replaceBand(c, {
            buffer: t.buffer,
            bufferId: t.bufferId,
            loopStartSec: s.loopStartSec,
            loopEndSec: s.loopEndSec,
            sourceOffsetSec: s.sourceOffsetSec,
            playbackRate: l,
            mode: i,
            startAtSec: t.startAtSec
          })
        : c.source &&
          ((c.source.loopStart = s.loopStartSec),
          (c.source.loopEnd = s.loopEndSec),
          (c.currentLoopStartSec = s.loopStartSec),
          (c.currentLoopEndSec = s.loopEndSec),
          (c.currentSourceOffsetSec = s.sourceOffsetSec)),
      (c.inUse = !0),
      (c.lastUsedAtSec = n),
      c.source &&
        (c.source.playbackRate.cancelScheduledValues(n),
        c.source.playbackRate.setTargetAtTime(l, n, i === "grainy" ? 0.018 : 0.045)));
    const d = i === "grainy" && !!t.grainFrequencyHz && t.grainFrequencyHz > 0,
      p = Me(t.lfoModulationDepth ?? 0.85, 0, 1);
    if (
      (c.vca.gain.cancelScheduledValues(n),
      c.lfoGain.gain.cancelScheduledValues(n),
      c.lfo.frequency.cancelScheduledValues(n),
      d)
    ) {
      const f = Math.max(1e-4, r * (1 - p * 0.5)),
        b = r * p * 0.5;
      (c.vca.gain.setTargetAtTime(f, n, 0.022),
        c.lfo.frequency.setTargetAtTime(Me(t.grainFrequencyHz ?? 18, 0.5, 80), n, 0.02),
        c.lfoGain.gain.setTargetAtTime(b, n, 0.02));
    } else
      (c.vca.gain.setTargetAtTime(Math.max(1e-4, r), n, 0.055),
        c.lfoGain.gain.setTargetAtTime(0, n, 0.055));
  }
  drosselnWalzeBedOnly() {
    if (this.disposed) return;
    let t = -1;
    for (const n of this.cylinders) {
      if (!n.inUse) continue;
      if (t < 0) t = this.ctx.currentTime;
      (n.vca.gain.cancelScheduledValues(t),
        n.lfoGain.gain.cancelScheduledValues(t),
        n.vca.gain.setTargetAtTime(1e-4, t, 0.06),
        n.lfoGain.gain.setTargetAtTime(0, t, 0.06),
        (n.inUse = !1),
        (n.lastUsedAtSec = t));
    }
  }
  getElasticDestination() {
    return this.elasticInput;
  }
  setElasticGain(t, n = 0.035) {
    if (this.disposed) return;
    const r = Me(t, 0, 0.22),
      a = Math.max(0.008, n);
    if (this.lastElasticGainTarget === r && this.lastElasticGainTimeConstant === a) return;
    const o = this.ctx.currentTime;
    (this.elasticInput.gain.cancelScheduledValues(o),
      this.elasticInput.gain.setTargetAtTime(r, o, a),
      (this.lastElasticGainTarget = r),
      (this.lastElasticGainTimeConstant = a));
  }
  drosseln() {
    if (this.disposed) return;
    const t = this.ctx.currentTime;
    (this.elasticInput.gain.cancelScheduledValues(t),
      this.elasticInput.gain.setTargetAtTime(1e-4, t, 0.08),
      (this.lastElasticGainTarget = null),
      (this.lastElasticGainTimeConstant = null));
    for (const n of this.cylinders)
      (n.vca.gain.cancelScheduledValues(t),
        n.lfoGain.gain.cancelScheduledValues(t),
        n.vca.gain.setTargetAtTime(1e-4, t, 0.08),
        n.lfoGain.gain.setTargetAtTime(0, t, 0.08),
        (n.inUse = !1),
        (n.lastUsedAtSec = t));
  }
  dispose() {
    if (!this.disposed) {
      (this.drosseln(), (this.disposed = !0));
      for (const t of this.cylinders) {
        try {
          t.source?.stop(this.ctx.currentTime + 0.03);
        } catch {}
        try {
          t.source?.disconnect();
        } catch {}
        try {
          t.lfo.stop(this.ctx.currentTime + 0.03);
        } catch {}
        try {
          t.lfo.disconnect();
        } catch {}
        try {
          t.lfoGain.disconnect();
        } catch {}
        try {
          t.vca.disconnect();
        } catch {}
        try {
          t.panner.disconnect();
        } catch {}
        ((t.source = null),
          (t.currentBufferId = null),
          (t.currentLoopStartSec = null),
          (t.currentLoopEndSec = null),
          (t.currentSourceOffsetSec = null),
          (t.currentMode = null),
          (t.inUse = !1));
      }
      try {
        this.elasticInput.disconnect();
      } catch {}
      try {
        this.outputBus.disconnect();
      } catch {}
      try {
        this.compressor.disconnect();
      } catch {}
    }
  }
  replaceBand(t, n) {
    const r = this.ctx.currentTime;
    if (t.source) {
      const i = t.source;
      try {
        i.stop(r + 0.055);
      } catch {}
      i.onended = () => {
        try {
          i.disconnect();
        } catch {}
      };
    }
    const a = this.ctx.createBufferSource();
    ((a.buffer = n.buffer),
      (a.loop = !0),
      (a.loopStart = n.loopStartSec),
      (a.loopEnd = n.loopEndSec),
      (a.playbackRate.value = n.playbackRate),
      a.connect(t.vca));
    const o = Math.max(r + 0.008, n.startAtSec);
    (a.start(o, n.sourceOffsetSec),
      (t.source = a),
      (t.currentBufferId = n.bufferId),
      (t.currentLoopStartSec = n.loopStartSec),
      (t.currentLoopEndSec = n.loopEndSec),
      (t.currentSourceOffsetSec = n.sourceOffsetSec),
      (t.currentMode = n.mode));
  }
}
const xy = new Map(),
  lM = new Set();
function v3(e, t) {
  const n = xy.get(e);
  if (n && !n.disposed) return n;
  n?.disposed && (xy.delete(e), lM.delete(n));
  const r = new HV(e, t);
  return (xy.set(e, r), lM.add(r), r);
}
function lbe(e) {
  return xy.get(e) ?? null;
}
let cM = null,
  uM = null,
  VV = null,
  dM = null,
  WV = null;
function qV() {
  return cM !== null || uM !== null;
}
function ube() {
  return dM !== null;
}
function x3(e, t = null) {
  ((dM = e), (WV = t));
}
async function dbe(e) {
  return dM ? dM(e) : { owned: !1, reason: "native-resident-state-disabled" };
}
async function M3(e) {
  if (e.length === 0) return [];
  if (uM) return uM(e);
  if (!cM) return e.map(() => ({ owned: !1, reason: "native-material-disabled" }));
  const t = [];
  for (const n of e) t.push(await cM(n));
  return t;
}
function mbe() {
  (WV?.(), VV?.());
}
function rs(e) {
  const t = Math.max(0.001, Number.isFinite(e.stepSec) ? e.stepSec : 0.024),
    n = Number.isFinite(e.transportAnchor) ? e.transportAnchor : 0,
    r = Number.isFinite(e.earliestStart) ? e.earliestStart : n;
  if (r <= n) return n;
  const a = Math.ceil((r - n) / t - 1e-9);
  return n + Math.max(0, a) * t;
}
function QV(e) {
  const t = Me(Number.isFinite(e.rawHz) ? e.rawHz : 110, 27.5, 3520),
    n = Number.isFinite(e.previousHz ?? NaN) ? Me(Number(e.previousHz), 27.5, 3520) : null;
  if (n === null) return t;
  const r = Math.max(0.001, Number.isFinite(e.stepSec) ? e.stepSec : 0.024),
    a = Math.max(
      0.006,
      Number.isFinite(e.timeConstantSec ?? NaN) ? Number(e.timeConstantSec) : 0.032
    ),
    o = Me(1 - Math.exp(-r / a), 0.08, 0.82);
  return Me(n + (t - n) * o, 27.5, 3520);
}
const pbe = 1;
function w3(e, t) {
  if (!Number.isFinite(e) || !Number.isFinite(t) || t <= 0) return 0;
  const n = e % t;
  return n < 0 ? n + t : n;
}
function R3(e) {
  const t = Math.max(0.01, e.loopEndSec - e.loopStartSec),
    n = Math.max(0.001, e.desiredLoopDurationSec),
    r = Math.max(0, Math.min(e.windowDurationSec, n > 0 ? Math.max(e.windowDurationSec, 0) : 0));
  if (r <= 0.006 || t <= 0.008) return null;
  const a = Me(Number.isFinite(e.rawTargetHz) ? e.rawTargetHz : 110, 27.5, 3520),
    o = QV({ previousHz: e.previousSmoothedRootHz, rawHz: a, stepSec: e.stepSec }),
    i = Number.isFinite(e.entryRootHz ?? NaN)
      ? Math.max(1, Number(e.entryRootHz))
      : Number.isFinite(e.sessionAnchorHz ?? NaN)
        ? Math.max(1, Number(e.sessionAnchorHz))
        : Math.max(1, o),
    s = UF({ targetHz: o, anchorHz: i }),
    l = e.mode === "fragment" ? "fragment" : "base",
    c = [];
  if (e.mode === "flowing") {
    const d = w3(
        __XenLiveTempo.warpElapsed(e.windowStartSec, e.transportAnchorSec, e.liveTempoBpm),
        n
      ),
      p = Me(d / n, 0, 1),
      f = e.loopStartSec + t * p,
      b = Math.max(0.018, t * (r / n) + 0.012),
      g = Math.max(e.loopStartSec, Math.min(e.loopEndSec - 0.02, f)),
      y = Math.min(t, b),
      x = XP({
        buffer: e.buffer,
        sourceEndSec: e.loopEndSec,
        currentTime: e.currentTimeSec,
        noteStart: e.windowStartSec,
        noteEnd: e.windowStartSec + r,
        nominalDur: r,
        safeOffsetSec: g,
        sliceDurationSec: y,
        playbackRate: s.elasticRate,
        quality: l,
        tuning: e.tuning,
        minimumScheduleLeadSec: e.minimumScheduleLeadSec
      });
    c.push({
      noteStartSec: e.windowStartSec,
      noteEndSec: e.windowStartSec + r,
      sourceOffsetSec: g,
      sourceDurationSec: y,
      elastic: x
    });
  } else {
    let d = r,
      p = e.windowStartSec,
      f = w3(__XenLiveTempo.warpElapsed(e.windowStartSec, e.transportAnchorSec, e.liveTempoBpm), n),
      b = 0;
    for (; d > 0.006 && b < 32;) {
      b += 1;
      const g = Me(f, 0, n),
        y = Math.max(0.006, n - g),
        x = Math.min(d, y),
        A = Me(g / n, 0, 1),
        M = e.loopStartSec + t * A,
        v = Math.max(0.008, t - t * A),
        w = Math.max(0.008, Math.min(v, t * (x / n))),
        R = XP({
          buffer: e.buffer,
          sourceEndSec: e.loopEndSec,
          currentTime: e.currentTimeSec,
          noteStart: p,
          noteEnd: p + x,
          nominalDur: x,
          safeOffsetSec: M,
          sliceDurationSec: w,
          playbackRate: s.elasticRate,
          quality: l,
          tuning: e.tuning,
          minimumScheduleLeadSec: 0.006
        });
      (c.push({
        noteStartSec: p,
        noteEndSec: p + x,
        sourceOffsetSec: M,
        sourceDurationSec: w,
        elastic: R
      }),
        (d -= x),
        (p += x),
        (f = 0));
    }
    if (d > 0.006) return null;
  }
  return {
    version: pbe,
    mode: e.mode,
    quality: l,
    windowStartSec: e.windowStartSec,
    windowDurationSec: r,
    transportAnchorSec: e.transportAnchorSec,
    desiredLoopDurationSec: n,
    loopStartSec: e.loopStartSec,
    loopEndSec: e.loopEndSec,
    targetHz: o,
    rawTargetHz: a,
    anchorHz: i,
    playbackRate: s.elasticRate,
    nextSmoothedRootHz: o,
    nextSessionAnchorHz: i,
    stepSec: e.stepSec,
    minimumScheduleLeadSec: e.minimumScheduleLeadSec,
    crisis: e.crisis,
    impulse: e.impulse,
    routing: { masterRole: "rhythm", auxDomains: ["forge"] },
    slices: c
  };
}
function oy(e) {
  for (const t of e.plan.slices)
    c6({
      ctx: e.ctx,
      destination: e.destination,
      buffer: e.buffer,
      plan: t.elastic,
      noteEnd: t.noteEndSec,
      registerNode: e.registerNode,
      registerGrain: e.registerGrain,
      pressureSource: "root-follow-material-grain"
    });
}
const C3 = new WeakMap(),
  mM = new Set();
function hbe(e, t, n) {
  let r = C3.get(e);
  if (!r || r.forgeSend !== t || r.walze.disposed) {
    if (r) {
      r.walze.dispose();
      try {
        r.gain.disconnect();
      } catch {}
      mM.delete(r);
    }
    const a = e.createGain();
    ((a.gain.value = Math.max(1e-4, n)), a.connect(t));
    const o = new HV(e, a);
    ((r = { ctx: e, forgeSend: t, gain: a, walze: o }), C3.set(e, r), mM.add(r));
  }
  return (
    r.gain.gain.cancelScheduledValues(e.currentTime),
    r.gain.gain.setTargetAtTime(Math.max(1e-4, n), e.currentTime, 0.018),
    r.walze.drosselnWalzeBedOnly(),
    r.walze.setElasticGain(Math.max(1e-4, Math.min(0.32, n * 0.92)), 0.038),
    r
  );
}
function k3(e) {
  if (!e.forgeSend) return;
  const t = hbe(e.ctx, e.forgeSend, e.volume);
  oy({
    ctx: e.ctx,
    destination: t.walze.getElasticDestination(),
    buffer: e.buffer,
    plan: e.plan,
    registerNode: e.registerNode
  });
}
function gbe(e, t, n) {
  return Math.max(t, Math.min(n, e));
}
function vg(e) {
  const t =
      e.loaded.baseHz && e.loaded.baseHz > 24
        ? e.loaded.baseHz
        : e.openMusicalPitch
          ? 220
          : (e.fallbackHz ?? null),
    n = t
      ? e.openMusicalPitch
        ? e.targetHz / t
        : gbe(e.targetHz / t, e.minRate ?? 0.125, e.maxRate ?? 8)
      : 1,
    r = e.loaded.tempoPitchLinked !== !1,
    a =
      !r && (e.loaded.playbackDurationSec ?? null) != null
        ? Math.max(0.02, e.loaded.playbackDurationSec)
        : (e.requestedDurationSec ?? e.loaded.buffer.duration / n),
    o = r ? e.loaded.buffer.duration / n : Math.max(0.02, a);
  return {
    playbackRate: n,
    naturalDurationSec: o,
    targetDurationSec: Math.max(0.02, a),
    shouldLoop: !r
  };
}
function bbe(e) {
  const {
      buffer: t,
      noteStart: n,
      noteDuration: r,
      segmentStart: a,
      segmentEnd: o,
      safeOffsetSec: i,
      sliceDurationSec: s,
      basePlaybackRate: l,
      localField: c,
      quality: d,
      mode: p,
      tuning: f = null
    } = e,
    b = Math.max(0, o - a);
  if (b <= 1e-4 || r <= 0.006 || s <= 0.006) return null;
  const g = e.pitchCurves ?? [c, e.pitchEnvelope].map((B) => XF(B)).filter((B) => B !== null),
    y = i6({
      bufferDuration: t.duration,
      noteStart: n,
      noteDuration: r,
      safeOffsetSec: i,
      sliceDurationSec: s,
      basePlaybackRate: l,
      pitchCurves: g,
      quality: d,
      mode: p,
      tuning: f
    }),
    {
      grainDurOut: x,
      grainSpacing: A,
      jitterRatio: M,
      maxGrains: v,
      scheduleSpacing: w,
      sourceStart: R,
      sourceEnd: k
    } = y,
    I = k - R,
    E = Math.max(0, e.nextGrainIndex ?? 0, Math.ceil((a - n - 1e-7) / w)),
    F = (B, O, T, _) =>
      KF({ buffer: t, requestedSec: B, minSec: O, maxSec: T, searchRadiusSec: _ }),
    L = [];
  for (let B = E; L.length < v + 1; B++) {
    const O = n + B * w;
    if (O >= o - 1e-7 || O >= n + r - 0.003) break;
    const T = {
      index: 0,
      when: 0,
      elasticRate: 0,
      srcStart: 0,
      actualGrainOut: 0,
      bufferDurationArg: 0
    };
    if (!_ne(y, B, T, F)) break;
    L.push(T);
  }
  return {
    segmentDuration: b,
    grainDurOut: x,
    grainSpacing: A,
    jitterRatio: M,
    rawGrainCount: Math.ceil(b / w),
    maxGrains: v,
    grainCount: L.length,
    scheduleSpacing: w,
    sourceStart: R,
    sourceEnd: k,
    usableSlice: I,
    grains: L
  };
}
const NI = new WeakMap();
function Sbe(e) {
  const {
      ctx: t,
      destination: n,
      registerNode: r,
      buffer: a,
      noteStart: o,
      noteDuration: i,
      segmentStart: s,
      segmentEnd: l,
      safeOffsetSec: c,
      sliceDurationSec: d,
      basePlaybackRate: p,
      localField: f,
      trackPan: b,
      quality: g,
      mode: y,
      tuning: x = null
    } = e,
    A = e.sampleOwner?.tokenRef ?? n,
    M = e.sampleOwner?.tokenRef.current ?? null;
  let v = NI.get(A);
  (!v || v.ctx !== t || v.destination !== n || v.token !== M) &&
    ((v = { ctx: t, destination: n, token: M, sessions: new Map() }), NI.set(A, v));
  const w = v.sessions;
  for (const [T, _] of w) _.end < t.currentTime && w.delete(T);
  const R = `${e.noteId ?? "sample"}@${o}`;
  let k = w.get(R);
  const I = k?.noteDuration ?? i;
  if (!k) {
    const T = Yne([e.volumeEnvelope, f]);
    ((k = {
      output: null,
      end: o + i + 0.05,
      tuning: x,
      quality: g,
      mode: y,
      pitchCurves: [f, e.pitchEnvelope].map((_) => XF(_)).filter((_) => _ !== null),
      gainFields: T,
      gainAt: (_) => Jne(T, _),
      gainCurve: new Float32Array($P.length),
      nextGrainIndex: 0,
      noteDuration: i,
      buffer: a,
      pan: Me(b, -1, 1)
    }),
      w.set(R, k));
  }
  const E = i6({
      noteStart: o,
      noteDuration: I,
      safeOffsetSec: c,
      sliceDurationSec: d,
      bufferDuration: a.duration,
      basePlaybackRate: p,
      pitchCurves: k.pitchCurves,
      quality: k.quality,
      mode: k.mode,
      tuning: k.tuning
    }),
    F = bbe({
      buffer: a,
      noteStart: o,
      noteDuration: I,
      segmentStart: s,
      segmentEnd: l,
      safeOffsetSec: c,
      sliceDurationSec: d,
      basePlaybackRate: p,
      localField: f,
      pitchEnvelope: e.pitchEnvelope,
      pitchCurves: k.pitchCurves,
      nextGrainIndex: k.nextGrainIndex,
      quality: k.quality,
      mode: k.mode,
      tuning: k.tuning
    });
  if (!F || F.grains.length === 0) return;
  if (!k.output) {
    const T = t.createStereoPanner();
    (T.pan.setValueAtTime(k.pan, s),
      T.connect(n),
      (k.output = T),
      r({ node: T, cleanupDelayMs: Math.max(300, (k.end - t.currentTime + 0.1) * 1e3) }));
  }
  const L = k.gainAt,
    B = k.gainCurve;
  let O = 0;
  for (const T of F.grains) {
    if (T.index < k.nextGrainIndex) continue;
    k.nextGrainIndex = T.index + 1;
    if (T.when < t.currentTime + 0.006) {
      fr("rfl-sample-late-grain-dropped", 1);
      continue;
    }
    const _ = t.createBufferSource();
    ((_.buffer = a), _.playbackRate.setValueAtTime(T.elasticRate, T.when));
    const G = t.createGain();
    (zne(B, T, E, e.peak, e.fadeInSec, e.fadeOutSec, L),
      G.gain.setValueCurveAtTime(B, T.when, T.actualGrainOut),
      _.connect(G),
      G.connect(k.output),
      _.start(T.when, T.srcStart, T.bufferDurationArg),
      _.stop(T.when + T.actualGrainOut + 0.002));
    const j = Math.max(300, (T.when + T.actualGrainOut - t.currentTime + 0.1) * 1e3);
    (e.registerGrain
      ? e.registerGrain({ source: _, auxiliaries: [G], cleanupDelayMs: j })
      : (r({ node: _ }), r({ node: G, cleanupDelayMs: j })),
      (O += 1));
  }
  O > 0 &&
    (ea("root-follow-sample-grain", "buffer-source-start", O),
    ea("root-follow-sample-grain", "gain-node-create", O));
}
function vbe(e) {
  const {
      ctx: t,
      destination: n,
      registerNode: r,
      resolved: a,
      noteStart: o,
      noteDuration: i,
      baseFrequency: s,
      targetFrequency: l,
      trackPan: c,
      noteClass: d,
      materialAnchorHz: p = null,
      sampleOffsetSec: f = null,
      samplePlaybackDurationSec: b = null,
      localField: g = null,
      renderStart: y = null,
      renderEnd: x = null,
      granulationMode: A,
      granularQualityMode: M,
      granularTuning: v = null
    } = e,
    w = Math.max(o, t.currentTime, Number.isFinite(y ?? NaN) ? Number(y) : o),
    R = Math.min(o + i, Number.isFinite(x ?? NaN) ? Number(x) : o + i);
  if (R <= w + 0.004) return;
  const k = Math.max(1, p ?? a.baseHz ?? s),
    I = Number.isFinite(f ?? NaN) ? Math.max(0, Number(f)) : 0,
    E = Me(I, 0, Math.max(0, a.buffer.duration - 0.012)),
    F = Math.max(0.006, a.buffer.duration - E),
    L = Number.isFinite(b ?? NaN) ? Math.max(0.006, Number(b)) : null,
    B = Math.max(0.006, Math.min(F, L ?? a.playbackDurationSec ?? F)),
    O = vg({
      loaded: a,
      targetHz: l,
      minRate: 0.125,
      maxRate: 8,
      fallbackHz: k,
      requestedDurationSec: i
    }),
    T = Me(l / k, 0.125, 8) || O.playbackRate,
    _ = d === "material-fragment" ? "fragment" : M;
  Sbe({
    ctx: t,
    destination: n,
    registerNode: r,
    registerGrain: e.registerGrain,
    sampleOwner: e.sampleOwner,
    buffer: a.buffer,
    noteId: e.noteId,
    noteStart: o,
    noteDuration: i,
    segmentStart: w,
    segmentEnd: R,
    safeOffsetSec: E,
    sliceDurationSec: B,
    basePlaybackRate: e.materialPitchMode === "source-fixed" ? 1 : T,
    peak: Math.max(0, e.peak ?? 1),
    fadeInSec: e.fadeInSec ?? 0,
    fadeOutSec: e.fadeOutSec ?? 0,
    volumeEnvelope: a.volumeEnvelope,
    pitchEnvelope: a.pitchEnvelope,
    localField: g,
    trackPan: c,
    quality: _,
    mode: A,
    tuning: v
  });
}
function Abe() {
  const e = P.useRef(new Map()),
    t = P.useRef(null),
    n = P.useRef(0),
    r = P.useRef(null),
    a = P.useRef(new Set()),
    o = P.useRef(new Map());
  return {
    cacheRef: e,
    gainRef: t,
    tokenRef: n,
    timerRef: r,
    activeNodesRef: a,
    activeSynthVoicesRef: o
  };
} // F3.56.49 WORK: RFL owns its retiring graph; a new gate never reuses the old bus.
function __f49HoldParam(param, time) {
  /* RFL-SOFT: cancelAndHoldAtTime(ctx.currentTime) used to be called here. currentTime is BEHIND the audio thread's render position, so a running ramp was rewound by that difference: an audible
    gain step, measured as the click that appears exactly when the Root-Follow gate closes (8-10 clicks in 16 exits; none with this value-based hold; PCM measurement in docs/RFL_MESSUNG_2026-11-13.md).
    Reading the current value and holding it from `time` has no rewind (and is what Firefox, without cancelAndHoldAtTime, always did). */
  const value = param.value;
  param.cancelScheduledValues(time);
  param.setValueAtTime(value, time);
}
function __f49SetRFLVolume(refs, ctx, value) {
  const bus = refs.gainRef.current;
  if (!bus || bus.context !== ctx || ctx.state === "closed") return;
  const target = Number.isFinite(value) ? Math.max(0, value) : 0,
    at = ctx.currentTime;
  if (bus.__f49VolumeTarget === target) return;
  bus.__f49VolumeTarget = target;
  // Until the first audible window is planned, retain only the requested level.
  // An eager fade would already be partway open when the first sample/voice starts.
  if (bus.__f49BoundaryPending) return;
  __f49HoldParam(bus.gain, at);
  bus.gain.setTargetAtTime(target, at, 0.018);
}
// Root Follow: start the gate attack at the FIRST scheduled sound, not at graph construction.
// All subsequent slice/window scheduling and the independently retiring graph stay unchanged.
function __f49ArmRFLBoundaryAttack(refs, ctx, firstWindowStartSec) {
  const bus = refs.gainRef.current;
  if (!bus || !bus.__f49BoundaryPending || bus.context !== ctx || ctx.state === "closed")
    return false;
  bus.__f49BoundaryPending = false;
  const now = ctx.currentTime;
  const start = Math.max(now, Number.isFinite(firstWindowStartSec) ? firstWindowStartSec : now);
  const target = Math.max(0, Number(bus.__f49VolumeTarget) || 0);
  bus.gain.cancelScheduledValues(now);
  bus.gain.setValueAtTime(0, now);
  if (start > now) bus.gain.setValueAtTime(0, start);
  bus.gain.linearRampToValueAtTime(target, start + 0.045);
  return true;
}
function __f49AllowRFLProbe(refs, ctx, kind) {
  const now = ctx.currentTime,
    slots = refs.__f49ProbeTimes ?? (refs.__f49ProbeTimes = Object.create(null));
  const last = slots[kind];
  if (last !== undefined && now >= last && now - last < 0.25) return false;
  slots[kind] = now;
  return true;
}
/* RFL-SOFT: tunables of the soft stop (functions, so that probe builds can override them): grace before the gate closes, fade length, and whether the parallel paths (beds, Forge send) fade with the bus */
function __xenRflLeaveGraceMs() {
  return 150;
}
function __xenRflStopFadeSec() {
  return 0.06;
}
function __xenRflFadeParallel() {
  return true;
}
function __f49FadeAndRelease(bus, seconds, release, lead = 0) {
  const ctx = bus?.context;
  if (!bus || ctx.state !== "running") {
    release();
    return;
  }
  /* ML-DRAG-CLICK-01 (lead): ctx.currentTime is BEHIND the audio thread's render position; a ramp that starts "now" has already run for that difference when it is rendered = a gain step (click).
    Callers that fade a bus that is sounding loudly pass a lead so that the ramp starts in the future. Default 0 = unchanged for every other caller. */
  const at = ctx.currentTime + lead;
  try {
    __f49HoldParam(bus.gain, at);
    bus.gain.linearRampToValueAtTime(0, at + seconds);
  } catch {
    release();
    return;
  }
  const wallDeadline = Date.now() + 300;
  const afterFade = () => {
    if (ctx.state === "running" && ctx.currentTime < at + seconds && Date.now() < wallDeadline) {
      setTimeout(afterFade, 12);
      return;
    }
    release();
  };
  setTimeout(afterFade, Math.ceil((seconds + lead + 0.012) * 1000));
}
function __f49MaterialLevel(gain, ctx, value) {
  if (gain.context !== ctx || ctx.state === "closed") return;
  const target = Number.isFinite(value) ? Math.max(0, value) : 0,
    now = ctx.currentTime;
  if (gain.__f49StartAt > now) {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.setValueAtTime(0, gain.__f49StartAt);
    gain.gain.linearRampToValueAtTime(target, gain.__f49StartAt + 0.006);
    return;
  }
  __xenSmoothMixParam(gain.gain, target, ctx);
}
function __f49StopRFL(refs) {
  // Invalidate async renders before detaching anything. Stop the clock now, fade audio next.
  refs.tokenRef.current += 1;
  if (refs.timerRef.current !== null) {
    window.clearTimeout(refs.timerRef.current);
    refs.timerRef.current = null;
  }
  const bus = refs.gainRef.current,
    ctx = bus?.context;
  const nodes = refs.activeNodesRef.current,
    voices = refs.activeSynthVoicesRef.current;
  refs.gainRef.current = null;
  refs.activeNodesRef.current = new Set();
  refs.activeSynthVoicesRef.current = new Map();
  delete refs.__f49ProbeTimes;
  const janitor = I3.get(nodes);
  if (janitor) {
    __xenRFLJanitorCancel(janitor);
    for (const record of janitor.records.values()) record.cleaned = true;
    janitor.records.clear();
    I3.delete(nodes);
  }
  NI.delete(refs.tokenRef);
  const banks = s4.get(refs.tokenRef);
  s4.delete(refs.tokenRef);
  const residents = [];
  for (const job of WP)
    if (job.refs === refs) {
      if (su.get(refs) === job) su.delete(refs);
      residents.push(job);
    }
  const beds = [];
  if (ctx)
    for (const bed of lM)
      if (bed.ctx === ctx) {
        beds.push(bed);
        lM.delete(bed);
        if (xy.get(ctx) === bed) xy.delete(ctx);
      }
  const sends = [];
  if (ctx)
    for (const send of mM)
      if (send.ctx === ctx) {
        sends.push(send);
        mM.delete(send);
        if (C3.get(ctx) === send) C3.delete(ctx);
      }
  // Native owners have their own generation protocol and must receive stop immediately.
  mbe();
  const retire = () => {
    for (const node of nodes) {
      try {
        if (typeof node.stop === "function") node.stop();
      } catch {}
      try {
        node.disconnect();
      } catch {}
    }
    nodes.clear();
    voices.clear();
    for (const job of residents) job.dispose();
    if (banks) for (const bank of banks.banks.values()) bank.dispose();
    for (const bed of beds) bed.dispose();
    for (const send of sends) {
      send.walze.dispose();
      try {
        send.gain.disconnect();
      } catch {}
    }
    try {
      bus?.__f49DCGuard?.disconnect();
    } catch {}
    try {
      bus?.disconnect();
    } catch {}
  };
  // A timer delay is a resource-release deadline, not an audio fade. Web Audio owns the ramp.
  const fadeSec = __xenRflStopFadeSec();
  /* RFL-SOFT: beds and the Forge send are parallel to the bus; they used to be cut by disconnect() when the 22 ms bus fade had ended. They now fade over the same time. */
  if (ctx && bus && __xenRflFadeParallel()) {
    const at = ctx.currentTime,
      gains = [];
    for (const bed of beds) gains.push(bed.outputBus.gain);
    for (const send of sends) {
      gains.push(send.gain.gain);
      gains.push(send.walze.outputBus.gain);
    }
    for (const g of gains) {
      try {
        __f49HoldParam(g, at);
        g.linearRampToValueAtTime(0, at + fadeSec);
      } catch {}
    }
  }
  __f49FadeAndRelease(bus, fadeSec, retire);
}
function __f49RegisterRFLNode({ refs, node, cleanupDelayMs = 2000 }) {
  const owner = refs.activeNodesRef.current;
  owner.add(node);
  let janitor = I3.get(owner);
  if (!janitor) {
    janitor = { records: new Map(), timer: null };
    I3.set(owner, janitor);
  }
  const ctx = node.context,
    delay = Number.isFinite(cleanupDelayMs) ? Math.max(0, cleanupDelayMs) : 2000;
  const record = {
    refs,
    owner,
    source: node,
    nodes: [node],
    context: ctx,
    deadlineAudioSec: ctx.currentTime + delay / 1000,
    cleaned: false
  };
  janitor.records.set(node, record);
  if (typeof node.start === "function") node.onended = () => JV(janitor, record);
  ZV(janitor);
}
function __f49ReleaseJanitorRecord(janitor, record) {
  if (record.cleaned) return;
  record.cleaned = true;
  janitor.records.delete(record.source);
  const owner = record.owner ?? record.refs.activeNodesRef.current;
  for (const node of record.nodes) {
    owner.delete(node);
    try {
      node.disconnect();
    } catch {}
  }
}
