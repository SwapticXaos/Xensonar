// @ts-check
/* P3.4 – Root-Follow / Material Track restoration is prepared before applying.
 * This cold-path module has no IndexedDB, localStorage, DOM or Audio dependencies.
 * Legacy bank codecs remain injected at the existing composition root. No write
 * happens until the workspace orchestrator explicitly calls UA(nextBank).
 */
const __XenRootFollowImportP34=(()=>{
  const modes=new Set(['merge','replace','differential']);
  /** @typedef {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowBankState} RootFollowBankState */
  /** @param {string} mode */
  const requireMode=mode=>{if(!modes.has(mode))throw new TypeError('P3.4 invalid mode')};
  /**
   * @param {{
   *   rootFollowBank?: import('../ts/runtime/workspaceImport').WorkspaceArchive['rootFollowBank'],
   *   archiveMaterialLibrary?: import('../ts/runtime/workspaceImport').WorkspaceArchive['materialLibrary'],
   *   materialIdMap: Map<string, string>,
   *   validMaterialIds: Set<string>,
   *   mode: import('../ts/runtime/packageStation').ImportMode,
   *   normalizeBank: (request: { payload: any, idMap: Map<string, string>, validIds?: Set<string> }) => RootFollowBankState,
   *   reconstructLegacy: (request: { archiveMaterialLibrary: any, materialIdMap: Map<string, string>, validMaterialIds: Set<string> }) => RootFollowBankState | null
   * }} opts
   *   `materialIdMap`: material tracks of the package → their ids here. `reconstructLegacy`: for packages older than the bank.
   * @returns {Readonly<import('../ts/runtime/workspaceImport').PreparedRootFollow>}
   */
  const prepare=({rootFollowBank,archiveMaterialLibrary,materialIdMap,validMaterialIds,mode,normalizeBank,reconstructLegacy}=/** @type {any} */ ({}))=>{
    requireMode(mode);
    if(!(materialIdMap instanceof Map)||!(validMaterialIds instanceof Set))throw new TypeError('P3.4 material references required');
    if(rootFollowBank){
      if(typeof normalizeBank!=='function')throw new TypeError('P3.4 bank decoder required');
      // Historical semantics: if there are no known material IDs, the old
      // normalizer is deliberately given no validity filter.
      const imported=normalizeBank({payload:rootFollowBank,idMap:materialIdMap,
        validIds:validMaterialIds.size?validMaterialIds:undefined});
      const unresolvedMaterialRefs=rootFollowBank.memberIds.filter(
        (id)=>!imported.memberIds.includes(materialIdMap.get(id)??id));
      return Object.freeze({kind:'bank',imported,
        originalCount:rootFollowBank.memberIds.length,unresolvedMaterialRefs});
    }
    if(typeof reconstructLegacy!=='function')throw new TypeError('P3.4 legacy bank decoder required');
    const imported=reconstructLegacy({archiveMaterialLibrary,materialIdMap,validMaterialIds});
    if(imported)return Object.freeze({kind:'legacy',imported});
    return Object.freeze({kind:mode==='replace'?'cleared':'none'});
  };
  /**
   * @param {{
   *   prepared: import('../ts/runtime/workspaceImport').PreparedRootFollow,
   *   mode: import('../ts/runtime/packageStation').ImportMode,
   *   currentBank?: RootFollowBankState,
   *   mergeBank: (request: { current: RootFollowBankState | undefined, imported: RootFollowBankState, mode: import('../ts/runtime/packageStation').ImportMode }) => RootFollowBankState,
   *   emptyBank: () => RootFollowBankState
   * }} opts
   * @returns {Readonly<import('../ts/runtime/workspaceImport').ResolvedRootFollow>}
   */
  const resolve=({prepared,mode,currentBank,mergeBank,emptyBank}=/** @type {any} */ ({}))=>{
    requireMode(mode);
    if(!prepared||!['bank','legacy','cleared','none'].includes(prepared.kind))
      throw new TypeError('P3.4 invalid prepared Root-Follow plan');
    if(prepared.kind==='none')return Object.freeze({kind:'none'});
    if(prepared.kind==='cleared'){
      if(typeof emptyBank!=='function')throw new TypeError('P3.4 empty bank adapter required');
      return Object.freeze({kind:'cleared',bank:emptyBank(),ledger:{present:true},report:{kind:/** @type {const} */ ('cleared')}});
    }
    if(typeof mergeBank!=='function')throw new TypeError('P3.4 merge bank adapter required');
    const bank=mergeBank({current:currentBank,imported:prepared.imported,mode});
    const activatedEntryId=bank.orderedIds[0]??bank.memberIds[0]??null;
    if(prepared.kind==='bank')return Object.freeze({kind:'bank',bank,ledger:{
      imported:prepared.imported.memberIds.length,
      importedBankEntries:prepared.imported.memberIds.length,
      unresolvedMaterialRefs:prepared.unresolvedMaterialRefs,
      activatedEntryId
    },report:{kind:/** @type {const} */ ('bank'),restored:prepared.imported.memberIds.length,original:prepared.originalCount}});
    return Object.freeze({kind:'legacy',bank,ledger:{present:true,
      imported:prepared.imported.memberIds.length,
      reconstructedLegacyEntries:prepared.imported.memberIds.length,activatedEntryId},
      report:{kind:/** @type {const} */ ('legacy'),restored:prepared.imported.memberIds.length}});
  };
  return Object.freeze({prepare,resolve});
})();
