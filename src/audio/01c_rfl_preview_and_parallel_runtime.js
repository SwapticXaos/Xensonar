function bge(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ {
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
      L.onStop?.();
    },
    [r]
  );
  const R = P.useCallback(
    async (entryId = null, /** @type {Record<string, any> | null} */ options = null) => {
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
        if (A.current === snapshot) A.current = null;
        console.warn("[root-follow-preview]", error);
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
        return false;
      }
      snapshot.previewId = entry.id;
      try {
        if (__ensurePreviewAudioReady) {
          const context = await __ensurePreviewAudioReady();
          options?.onReady?.(context);
        }
      } catch (error) {
        if (A.current === snapshot) A.current = null;
        console.warn("[root-follow-preview]", error);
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
  const voices = P.useRef(/** @type {Map<string, import('../ts/live/materialPlayer').MaterialLayer>} */ (new Map()));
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
          entry: /** @type {{ entry: any }} */ (wanted.get(id)).entry,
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
          entry: /** @type {{ entry: any }} */ (wanted.get(id)).entry,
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
      const /** @type {import('../ts/live/materialPlayer').MaterialLayer} */ record = {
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
function Sge(/** @type {Xen.Props<'audioCtx'>} */ e) {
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
  Jfe(/** @type {any} */ ({ ...e, parallelHeadroom: headroom, primaryMuted: primaryOff, voiceMix }));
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
/* TS-MOD-12: spectralForgePreviewLifecycleRegistry -> src/ts/runtime/lifecycleRegistries.ts */
/* xen-lazy:lab */
const {
  registerSpectralForgePreviewAudioSource: b3,
  markSpectralForgePreviewAudioSourceReleased: G2,
  registerSpectralForgePreviewAnimationFrame: y3,
  markSpectralForgePreviewAnimationFrameReleased: S3,
  registerSpectralForgeDownloadObjectUrl: DV,
  markSpectralForgeDownloadObjectUrlReleased: NV,
  registerSpectralForgeImageObjectUrl: OV,
  markSpectralForgeImageObjectUrlReleased: _V
} = __XenTs_lifecycleRegistries;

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
/** @returns {import('../ts/live/importReport').ImportReport} */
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
function jV(/** @type {import('../ts/live/importReport').ImportReport} */ e) {
  if (!vt(e)) return null;
  const t = e.mode === "replace" || e.mode === "differential" ? e.mode : "merge",
    n = /** @type {any} */ (zV({
      mode: t,
      packageId: typeof e.packageId == "string" ? e.packageId : "unknown-package",
      packageLabel: typeof e.packageLabel == "string" ? e.packageLabel : "Workspace Package",
      warnings: Array.isArray(e.warnings) ? e.warnings.filter((a) => typeof a == "string") : []
    }));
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
function Zge(/** @type {import('../ts/live/importReport').ImportReport} */ e) {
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

function Hs(/** @type {string} */ e, /** @type {import('../ts/live/importReport').ImportCount} */ t) {
  if (!t.present) return `${e}: —`;
  const n = [`${e}: ${t.imported}/${t.incoming}`];
  return (
    t.reused && n.push(`${t.reused} reused`),
    t.replaced && n.push(`${t.replaced} replaced`),
    t.skipped && n.push(`${t.skipped} skipped`),
    t.deduped && n.push(`${t.deduped} duplicates removed`),
    n.join(" · ")
  );
}
function GV(/** @type {import('../ts/live/importReport').ImportReport} */ e) {
  const t = [
    `Root Follow: ${e.rootFollow.importedBankEntries + e.rootFollow.reconstructedLegacyEntries}`
  ];
  (e.rootFollow.reconstructedLegacyEntries &&
    t.push(`${e.rootFollow.reconstructedLegacyEntries} legacy reconstructed`),
    e.rootFollow.unresolvedMaterialRefs.length &&
      t.push(`${e.rootFollow.unresolvedMaterialRefs.length} unresolved material references`));
  const n = [
    Hs("Samples", e.samples),
    Hs("Projects", e.projects),
    Hs("Grid", e.grid),
    Hs("Material Track", e.material),
    Hs("Bass Patterns / Bass Lines", e.bassClips),
    Hs("Drum-Patterns", e.drumConfigs),
    Hs("SpectralForge Projects", e.spectralForgeProjects),
    Hs("Spectral Forge Stamps", e.spectralForgeCustomStamps),
    Hs("saved SyntheticForge workspaces", e.syntheticForgeSavedWorkspaces),
    Hs("open SyntheticForge workspace", e.syntheticForgeCurrentWorkspace),
    Hs("Room III constellations", e.residentConstellations),
    t.join(" · ")
  ];
  return `Import-Ledger (${e.mode}): ${n.join(" | ")}`;
}

/** The quiet compressor chain under the RFL bus that all main-thread and worklet material goes through. One per AudioContext. */
class RflBed {
  constructor(/** @type {BaseAudioContext} */ ctx, /** @type {import('../ts/live/rootFollowLoop').RootFollowBus} */ bus) {
    this.ctx = ctx;
    this.level = null;
    this.input = ctx.createGain();
    this.input.gain.value = 1e-4;
    this.outputBus = ctx.createGain();
    this.outputBus.gain.value = 0.72;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 6;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.09;
    this.input.connect(this.outputBus);
    this.outputBus.connect(this.compressor);
    this.compressor.connect(bus);
  }
  setLevel(volume) {
    const level = clampNum(volume * 0.92, 1e-4, 0.22);
    if (this.level === level) return;
    this.level = level;
    const now = this.ctx.currentTime;
    this.input.gain.cancelScheduledValues(now);
    this.input.gain.setTargetAtTime(level, now, 0.038);
  }
  dispose() {
    for (const node of [this.input, this.outputBus, this.compressor]) {
      try {
        node.disconnect();
      } catch {}
    }
  }
}
/** Beds that are in use. __f49StopRFL takes them out and releases them after the fade. */
const rflBeds = new Map();
function rflBedFor(/** @type {AudioContext} */ ctx, /** @type {import('../ts/live/rootFollowLoop').RootFollowBus} */ bus) {
  let bed = rflBeds.get(ctx);
  if (!bed) rflBeds.set(ctx, (bed = new RflBed(ctx, bus)));
  return bed;
}
function vg(/** @type {{ loaded: import('../ts/live/particleVoice').LoadedSample; [own: string]: any }} */ e) {
  const t =
      e.loaded.baseHz && e.loaded.baseHz > 24
        ? e.loaded.baseHz
        : e.openMusicalPitch
          ? 220
          : (e.fallbackHz ?? null),
    n = t
      ? e.openMusicalPitch
        ? e.targetHz / t
        : clampNumLo(e.targetHz / t, e.minRate ?? 0.125, e.maxRate ?? 8)
      : 1,
    r = e.loaded.tempoPitchLinked !== !1,
    a =
      !r && (e.loaded.playbackDurationSec ?? null) != null
        ? Math.max(0.02, /** @type {number} */ (e.loaded.playbackDurationSec))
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
    F = (/** @type {number} */ B, /** @type {number} */ O, /** @type {number} */ T, /** @type {number} */ _) =>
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
function Sbe(/** @type {Xen.SoundRequest} */ e) {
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
      pan: clampNum(b, -1, 1)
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
function vbe(/** @type {Xen.SoundRequest} */ e) {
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
    E = clampNum(I, 0, Math.max(0, a.buffer.duration - 0.012)),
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
    T = clampNum(l / k, 0.125, 8) || O.playbackRate,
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
    o = P.useRef(new Map()),
    reconnectRef = P.useRef(null);
  return {
    reconnectRef,
    cacheRef: e,
    gainRef: t,
    tokenRef: n,
    timerRef: r,
    activeNodesRef: a,
    activeSynthVoicesRef: o
  };
} // F3.56.49 WORK: RFL owns its retiring graph; a new gate never reuses the old bus.
function __f49HoldParam(/** @type {AudioParam} */ param, /** @type {number} */ time) {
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
function __f49ArmRFLBoundaryAttack(/** @type {import('../ts/live/rootFollowLoop').RootFollowRefs} */ refs, ctx, /** @type {number} */ firstWindowStartSec) {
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
function __f49FadeAndRelease(/** @type {AudioNode & { gain: AudioParam } | null} */ bus, /** @type {number} */ seconds, release, lead = 0) {
  const ctx = /** @type {BaseAudioContext} */ (bus?.context);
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
function __f49MaterialLevel(gain, ctx, /** @type {number} */ value) {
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
function __f49StopRFL(/** @type {import('../ts/live/rootFollowLoop').RootFollowRefs} */ refs) {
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
  const bed = ctx ? rflBeds.get(ctx) : null;
  rflBeds.delete(ctx);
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
    bed?.dispose();
    try {
      bus?.__f49DCGuard?.disconnect();
    } catch {}
    try {
      bus?.disconnect();
    } catch {}
  };
  // A timer delay is a resource-release deadline, not an audio fade. Web Audio owns the ramp.
  const fadeSec = __xenRflStopFadeSec();
  /* RFL-SOFT: the bed fades with the bus instead of being cut when the fade ends. */
  if (bed && __xenRflFadeParallel()) {
    try {
      __f49HoldParam(bed.outputBus.gain, /** @type {BaseAudioContext} */ (ctx).currentTime);
      bed.outputBus.gain.linearRampToValueAtTime(0, /** @type {BaseAudioContext} */ (ctx).currentTime + fadeSec);
    } catch {}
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
