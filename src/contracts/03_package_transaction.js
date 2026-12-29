// @ts-check
/* XenSonar P2.1 — cold-path package transaction contracts.
 * Decode and validate before opening IDB's synchronous transaction lifetime.
 * Never call from the realtime audio path; this layer owns no PCM buffers.
 */
const __XenPackageTransactionsV1 = (() => {
  const format='xensonar.package-import', schemaVersion=1;
  const bands=/** @type {('monoSamples' | 'leftSamples' | 'rightSamples')[]} */ (['monoSamples','leftSamples','rightSamples']);
  /** Decodes and checks every sound before the database is touched.
   * @param {import('../ts/runtime/recordStore').PackedRow[]} rows @param {(value: any) => any} unpack @param {(value: any, id: string) => void} assertAsset Throws when the sound is not usable. @returns {import('../ts/runtime/recordStore').AssetRow[]} */
  function prepareAssets(rows,unpack,assertAsset) {
    if (!Array.isArray(rows) || typeof unpack!=='function' || typeof assertAsset!=='function')
      throw new TypeError('Invalid package preflight arguments');
    // The decoded PCM is retained only until the IDB write commits or aborts.
    return rows.map(row=>{
      const value=unpack(row.value);
      assertAsset(value,row.id);
      return {id:row.id,value,updatedAt:Date.now()};
    });
  }
  /** Same sound, bit by bit, whether stored compactly or not. @param {any} left @param {any} right */
  function samePCM(left,right) {
    if (!left || !right) return false;
    const aNorm = typeof __XenCompactPcmV1 !== 'undefined' && left.__xenCompactPcm ? __XenCompactPcmV1.hydrateFromStorage(left) : left;
    const bNorm = typeof __XenCompactPcmV1 !== 'undefined' && right.__xenCompactPcm ? __XenCompactPcmV1.hydrateFromStorage(right) : right;
    for (const field of /** @type {('sampleRate' | 'channelCount')[]} */ (['sampleRate','channelCount'])) {
      if (Number.isFinite(aNorm[field]) && Number.isFinite(bNorm[field]) && aNorm[field]!==bNorm[field]) return false;
    }
    for (const name of bands) {
      const a=aNorm[name],b=bNorm[name];
      if (a == null && b == null) continue;
      if (!a || !b || typeof a.length!=='number' || a.length!==b.length) return false;
      for (let i=0;i<a.length;i++) if (!Object.is(a[i],b[i])) return false;
    }
    return true;
  }
  return Object.freeze({format,schemaVersion,prepareAssets,samePCM});
})();
