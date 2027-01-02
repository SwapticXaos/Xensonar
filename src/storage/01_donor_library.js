// @ts-check
const __DonorLibraryF36=(()=>{const module={exports:/** @type {import('../ts/runtime/recordStore').DonorLibraryModule} */ ({})};const exports=module.exports;
"use strict";
/** Donor presets use the existing Material Intake IndexedDB asset namespace.
 * Metadata and selections are small records; raw PCM is stored only once per
 * asset fingerprint. Derived donor analysis / render output is never frozen. */
/**
 * @typedef {import('../ts/runtime/recordStore').DonorPreset} DonorPreset
 * @typedef {import('../ts/runtime/recordStore').LoadedDonor} LoadedDonor
 * @typedef {import('../ts/runtime/recordStore').DonorLibrary} DonorLibrary
 * @typedef {import('../ts/runtime/recordStore').DonorSelection} DonorSelection
 * @typedef {import('../ts/runtime/recordStore').StoredAsset} StoredAsset
 * @typedef {import('../ts/runtime/recordStore').StoredRow} StoredRow
 * @typedef {import('../ts/runtime/recordStore').SampleInfo} SampleInfo
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.donorLibrary = /** @type {any} */ (void 0);
exports.materialAssetId = materialAssetId;
exports.createDonorLibrary = createDonorLibrary;
exports.DonorLibraryPanel = DonorLibraryPanel;
const DB = 'xensonar-spectral-forge-material-intake-v1';
const PREFIX = 'donor-library:preset:', ASSET = 'asset:';
const finite = __f35612Finite;
/** MUST equal materialIntakePersistence.assetFingerprint; asset namespace is shared. @param {StoredAsset} asset */
function materialAssetId(asset) { return ASSET + __f35612MaterialFingerprint(asset); }
/** @template T @param {T} value @returns {T} */
function smallClone(value) {
    // Mask, viewport and labels only. Typed PCM belongs in the asset record, never in metadata.
    return value == null ? /** @type {any} */ (null) : JSON.parse(JSON.stringify(value));
}
/** @param {unknown} text */
function safeTags(text) {
    return [...new Set(String(text ?? '').split(/[,;\n]/g).map(x => x.trim().slice(0, 35)).filter(Boolean))].slice(0, 12);
}
/** @param {unknown} text */
function safeName(text) {
    const name = String(text ?? '').trim().slice(0, 100);
    if (!name)
        throw new Error("Please enter a name for the donor.");
    return name;
}
function newId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
/** Keeps the simple fields of the source; the sound becomes a reference. @param {Record<string, any> | null | undefined} source @param {string} assetId @returns {DonorPreset['source']} */
function cleanSource(source, assetId) {
    const clean = /** @type {DonorPreset['source']} */ ({});
    for (const [key, val] of Object.entries(source ?? {})) {
        if (key === 'sourceAsset' || key === 'analysisCache')
            continue;
        if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean' || val === null)
            clean[key] = val;
    }
    clean.sourceAsset = __F35614AudioRef.marker(assetId);
    return clean;
}
/** @type {import('../ts/runtime/recordStore').DonorLibraryModule['createDonorLibrary']} */
function createDonorLibrary(storage, ports) {
    if (typeof ports?.loadLinkedSample !== 'function')
      throw new TypeError('Donor Library: linked sample read port is required.');
    // Both repositories remain authoritative. The donor model depends only on a
    // sample-provider port, not on the Sample/Donor bridge implementation.
    // Creating the resolver performs no reads or decoding.
    const audioRefs = __XenAssetResolutionV1.createResolver([
      {namespace:'asset',producer:'donor-library',
        load:async (/** @type {string} */ _key, /** @type {string} */ id)=>{const raw=(await storage.get(id))?.value ?? null;return raw&&typeof __XenCompactPcmV1!=='undefined'?__XenCompactPcmV1.hydrateFromStorage(raw):raw;}},
      {namespace:'melodic-sample',producer:'melodic-sample',
        load:async (/** @type {string} */ _key, /** @type {string} */ id)=>ports.loadLinkedSample?.(id)},
    ]);
    const notifyChanged = () => {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof Event === 'function')
            window.dispatchEvent(new Event('xensonar:donor-library-changed'));
    };
    return {
        /** @type {DonorLibrary['save']} */
        async save(name, tags, state) {
            if (!state?.source?.sourceAsset || !state?.selection?.fineLoopRange)
                throw new Error("First select an audio source and a donor mask.");
            const validName = safeName(name);
            const /** @type {StoredAsset} */ asset = state.source.sourceAsset;
            const now = Date.now();
            const compactApi = typeof __XenCompactPcmV1 !== 'undefined' ? __XenCompactPcmV1 : null;
            let /** @type {string} */ assetId, savedSource = state.source, savedSelection = /** @type {DonorSelection} */ (smallClone(state.selection));
            let durationSec = finite(state.source.durationSec ?? asset.durationSec ?? asset.originalDuration);
            let selectionStartSec = finite(state.selection.fineLoopRange.startSec);
            let selectionDurationSec = finite(state.selection.fineLoopRange.durationSec);
            if (asset.__melodicSampleId) {
                assetId = __F35614AudioRef.sampleId(asset.__melodicSampleId);
            } else {
                const trimmed = compactApi?.trimDonorAssetForSelection?.(asset, state.selection.fineLoopRange) ?? null;
                if (trimmed) {
                    assetId = trimmed.assetId;
                    if (!await storage.has(assetId)) {
                        await (storage.putLarge ?? storage.put)({ id: assetId, value: trimmed.asset, updatedAt: now });
                    }
                    durationSec = trimmed.durationSec;
                    selectionStartSec = 0;
                    selectionDurationSec = trimmed.durationSec;
                    savedSource = { ...state.source, durationSec: trimmed.durationSec };
                    savedSelection = {
                        ...(savedSelection ?? {}),
                        detailViewport: { startSec: 0, durationSec: trimmed.durationSec },
                        fineLoopRange: { startSec: 0, durationSec: trimmed.durationSec },
                    };
                } else {
                    const { analysisCache: _derived, __waveEditorW01: _waveMeta, ...raw } = asset;
                    const compacted = compactApi ? compactApi.compactForStorage(raw, { stripWaveMeta: true }) : raw;
                    assetId = materialAssetId(compacted);
                    if (!await storage.has(assetId)) {
                        // One structured clone by IndexedDB for a genuinely new raw asset (losslessly compacted).
                        await (storage.putLarge ?? storage.put)({ id: assetId, value: compacted, updatedAt: now });
                    }
                }
            }
            const /** @type {DonorPreset} */ preset = {
                version: 'donor-library-v1', id: newId(), assetId,
                name: validName, tags: safeTags(tags), favorite: false,
                createdAt: now, updatedAt: now,
                source: cleanSource(savedSource, assetId),
                selection: savedSelection, readMode: state.readMode ?? 'hybrid',
                sourceAdapterId: state.sourceAdapterId ?? 'local-file',
                sourceLabel: String(state.source.label ?? asset.fileName ?? 'Audio'),
                durationSec,
                selectionStartSec,
                selectionDurationSec,
            };
            await storage.put({ id: PREFIX + preset.id, value: preset, updatedAt: now });
            notifyChanged();
            return preset;
        },
        async list() {
            const rows = await storage.list(PREFIX);
            return rows.map((row) => row.value).filter((/** @type {any} */ x) => x?.version === 'donor-library-v1')
                .sort((/** @type {DonorPreset} */ a, /** @type {DonorPreset} */ b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt - a.updatedAt);
        },
        /** @param {string} id */
        async load(id) {
            const /** @type {DonorPreset | undefined} */ preset = (await storage.get(PREFIX + id))?.value;
            if (!preset || preset.version !== 'donor-library-v1')
                throw new Error("This donor was not found.");
            const {asset} = await audioRefs.resolve(preset.assetId);
            // Contract + PCM shape were validated at the boundary. The original
            // backing TypedArray and persisted reference remain untouched.
            return { id: preset.id, source: /** @type {LoadedDonor['source']} */ ({ ...preset.source, sourceAsset: asset, waveformPreview: asset.waveformPreview ?? preset.source.waveformPreview ?? null }), selection: /** @type {LoadedDonor['selection']} */ (smallClone(preset.selection)),
                readMode: preset.readMode, sourceAdapterId: preset.sourceAdapterId, name: preset.name };
        },
        /** @param {string} id @param {boolean} value */
        async favorite(id, value) {
            const row = await storage.get(PREFIX + id);
            if (!row?.value || row.value.version !== 'donor-library-v1')
                throw new Error("Donor not found.");
            await storage.put({ ...row, updatedAt: Date.now(), value: { ...row.value, favorite: !!value, updatedAt: Date.now() } });
            notifyChanged();
        },
        /** @param {string} id */
        async remove(id) {
            // Deliberately retain shared assets; potentially referenced by workspace,
            // session and other presets. No speculative garbage collection.
            await storage.del(PREFIX + id);
            notifyChanged();
        },
    };
}
const records = __f35612RecordStore(DB, {
  unavailable: 'IndexedDB unavailable.', open: 'Cannot open the donor database.',
  readAbort: 'Transaction cancelled.', putAbort: 'Transaction cancelled.',
  deleteAbort: 'Transaction cancelled.',
});
const storage = { ...records, del: records.delete, list: records.listPrefix };
exports.donorLibrary = createDonorLibrary(storage, {
  // Composition root: the only concrete dependency on the sample/donor bridge.
  loadLinkedSample:async (/** @type {string} */ id)=>(await __F3569SampleDonor.loadLinkedPreset({assetId:id})).source.sourceAsset,
});
if (typeof globalThis !== 'undefined') globalThis.__XenDonorLibrary = exports.donorLibrary;
/** Mounted only within Material Intake, so no extra browser scroll region.
 * @param {Pick<import('../ts/runtime/recordStore').DonorLibraryPanelProps, 'React' | 'source' | 'externalOpen' | 'disabled' | 'refreshToken'>} props */
function __F36UsePanelController({ React: P, source, externalOpen, disabled, refreshToken }) {
    const open = !!externalOpen, [items, setItems] = P.useState(/** @type {DonorPreset[]} */ ([]));
    const [name, setName] = P.useState(''), [tags, setTags] = P.useState(''), [filter, setFilter] = P.useState('');
    const [working, setWorking] = P.useState(false), [message, setMessage] = P.useState('');
    P.useEffect(() => { setName(String(source?.label ?? source?.sourceAsset?.fileName ?? '').replace(/\.[^.]+$/, '')); }, [source?.sourceAsset]);
    const [sampleMode, setSampleMode] = P.useState(false), [sampleRows,setSampleRows] = P.useState(/** @type {SampleInfo[]} */ ([]));
    P.useEffect(() => { if (!open) return;
      let live=true;
      const update = () => {
        __F3569SampleDonor.listSamples().then((rows) => {if(live) setSampleRows(rows);}).catch((/** @type {any} */ e)=>{if(live)setMessage(String(e.message??e));});
        exports.donorLibrary.list().then((rows)=>{if(live)setItems(rows);}).catch((/** @type {any} */ e)=>{if(live)setMessage(String(e.message??e));}); };
      update();
      window.addEventListener('xensonar:donor-library-changed',update);
      window.addEventListener('xensonar:melodic-sample-library-updated',update);
      return ()=>{live=false;window.removeEventListener('xensonar:donor-library-changed',update);window.removeEventListener('xensonar:melodic-sample-library-updated',update);};
    },[open,sampleMode,refreshToken]);
    async function reload() { setItems(await exports.donorLibrary.list()); }
    /** @param {() => Promise<any>} action */
    async function run(action) { if (working || disabled)
        return; setWorking(true); setMessage(''); try {
        await action();
        await reload();
    }
    catch (e) {
        setMessage(/** @type {any} */ (e)?.name === 'QuotaExceededError' ? "Browser storage full: donor could not be saved." : String(/** @type {any} */ (e)?.message ?? e));
    }
    finally {
        setWorking(false);
    } }
    return {open,items,name,setName,tags,setTags,filter,setFilter,working,message,setMessage,sampleMode,setSampleMode,sampleRows,run};
}

/* SAMPLE-BROWSE-03: derived read-only view. Does not mutate the Sample Database. */
const __xenSampleLetters=['All',...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ','#'];
/** @param {unknown} name */
function __xenSampleBucket(name) {
 const first=String(name??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').charAt(0).toUpperCase();
 return /^[A-Z0-9]$/.test(first)?first:'#';
}
/** `donor`: finds the text anywhere in name or id; otherwise only at the start of the name.
 * @template {{ id: string, name: string }} Row @param {Row[]} rows @param {unknown} query @param {string} letter @param {string} mode @returns {Row[]} */
function __xenSampleLibraryBrowse(rows,query,letter,mode) {
 const q=String(query??'').trim().toLocaleLowerCase('de');
 const collator=new Intl.Collator('de',{sensitivity:'base',numeric:true});
 return [...rows].filter(row=>{
  const name=String(row.name??'');
  const alpha=letter==='All'||__xenSampleBucket(name)===letter;
  const hay=mode==='donor'?`${name} ${row.id??''}`:name;
  const term=!q||(mode==='donor'?hay.toLocaleLowerCase('de').includes(q):name.toLocaleLowerCase('de').startsWith(q));
  return alpha&&term;
 }).sort((a,b)=>collator.compare(String(a.name??''),String(b.name??''))||String(a.id??'').localeCompare(String(b.id??'')));
}
exports.sampleBrowse=Object.freeze({letters:__xenSampleLetters,bucket:__xenSampleBucket,browse:__xenSampleLibraryBrowse});
/** @param {import('../ts/runtime/recordStore').DonorLibraryPanelProps} props */
function DonorLibraryPanel({ React: P, jsx, source, selection, readMode, sourceAdapterId, disabled, onLoad, onActivate, onLoadSelection, onPreview, onPreviewSelection, onStopPreview, externalOpen, onClose, refreshToken }) {
    const {open,items,name,setName,tags,setTags,filter,setFilter,working,message,setMessage,sampleMode,setSampleMode,sampleRows,run}=__F36UsePanelController({React:P,source,externalOpen,disabled,refreshToken});
    const [playingId, setPlayingId] = P.useState(/** @type {string | null} */ (null));
    const stopPreviewNow = () => { setPlayingId(null); onStopPreview?.(); };
    /** @param {string} label @param {() => any} action @param {boolean} [off] @param {string} [title] */
    const button = (label, action, off = false, title) => jsx.jsx('button', { type: 'button', onClick: action, disabled: off || ((working || disabled) && label !== 'Stop preview'), title, style: { background: '#113336', color: '#b6f4eb', border: '1px solid #346966', padding: '4px 8px', borderRadius: 5, opacity: off ? .5 : 1, cursor: off ? 'default' : 'pointer' }, children: label });
    /** @param {string} id @param {string} itemName @param {() => Promise<any>} onPlay */
    const rowPlayBtn = (id, itemName, onPlay) => {
        const active = playingId === id;
        return jsx.jsx('button', {
            type: 'button',
            'data-donor-row-play': id,
            'aria-pressed': String(active),
            'aria-label': active ? `Stop preview of ${itemName}` : `Preview ${itemName}`,
            title: active ? `Stop preview of “${itemName}”` : `Play preview of “${itemName}” before selecting`,
            disabled: !active && (working || disabled),
            onClick: () => {
                if (active) { stopPreviewNow(); setMessage('Preview stopped.'); return; }
                void run(async () => {
                    setPlayingId(id);
                    try { await onPlay(); }
                    catch (err) { setPlayingId(null); throw err; }
                });
            },
            style: {
                width: 28, height: 28, minWidth: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                background: active ? '#155e75' : '#0f2d32', color: active ? '#ecfeff' : '#67e8f9',
                border: '1px solid ' + (active ? '#67e8f9' : '#2f6a70'), borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer', flexShrink: 0
            },
            children: active ? '■' : '▶'
        });
    };
    const [donorSampleLetter,setDonorSampleLetter]=P.useState('All');
    const donorSampleRows=__xenSampleLibraryBrowse(sampleRows,filter,donorSampleLetter,'donor');
    const matches = items.filter((x) => `${x.name} ${x.sourceLabel} ${x.tags.join(' ')}`.toLowerCase().includes(filter.trim().toLowerCase()));
    const donorAssetIds = new Set(items.map((p) => p.assetId));
    return jsx.jsxs('section', { 'data-donor-library': 'v1', style: { margin: '6px 0 12px', border: '1px solid #275955', borderRadius: 7, padding: '8px 10px', background: '#0b1b20', fontSize: 11 }, children: [
            jsx.jsxs('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, children: [
                    jsx.jsx('strong', { style: { color: '#b6f4eb' }, children: sampleMode ? "Sample Library" : "Donor Library" }),
                    button(sampleMode ? "Switch to Donor Library" : "Switch to Sample Library", () => { stopPreviewNow(); setMessage(''); setSampleMode((v)=>!v); }),
                    button("Close", () => { stopPreviewNow(); onClose?.(); }),
                    jsx.jsx('span', { style: { color: '#78bbb5' }, children: sampleMode ? `${sampleRows.length} saved samples · shared audio references` : `${items.length} saved donor selections · PCM is shared` }),
                ] }),
            open && sampleMode && jsx.jsxs('div',{style:{marginTop:8},children:[
                jsx.jsx('div',{style:{fontSize:10,color:'#83a9a3',marginBottom:7},children:"Use a short Sample directly as Donor, or add it permanently to the Donor Library. Audio remains in the Sample Database; no duplicate PCM is stored."}),
                jsx.jsx('input',{'aria-label':'Search Sample Library',placeholder:'Search samples …',value:filter,onChange:(e)=>setFilter(e.target.value),style:{width:'100%',marginBottom:7,background:'#06161a',border:'1px solid #2b4b49',color:'#d9f4ef',borderRadius:4,padding:5}}),

                jsx.jsxs('div',{style:{display:'flex',gap:4,alignItems:'center',flexWrap:'wrap',marginBottom:7},children:[
                  jsx.jsx('div',{role:'group','aria-label':"Browse samples by first character",style:{display:'flex',gap:3,flexWrap:'wrap'},children:__xenSampleLetters.map(letter=>jsx.jsx('button',{type:'button',onClick:()=>{setDonorSampleLetter(letter);setFilter('')},'aria-pressed':donorSampleLetter===letter,disabled:letter!=='All'&&!sampleRows.some((row)=>__xenSampleBucket(row.name)===letter),style:{padding:'3px 5px',fontSize:10,borderRadius:3,cursor:'pointer',background:donorSampleLetter===letter?'#175a58':'#0c2529',border:'1px solid '+(donorSampleLetter===letter?'#73d2c7':'#316363'),color:'#d0efea'},children:letter},letter))}),
                  jsx.jsx('span',{style:{fontSize:10,color:'#85a9a4'},children:`${donorSampleRows.length} / ${sampleRows.length} samples`})
                ]}),

                jsx.jsx('div',{style:{maxHeight:350,overflowY:'auto',overscrollBehavior:'contain'},children:donorSampleRows.map((row)=>
                    jsx.jsxs('div',{style:{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap',padding:'7px 0',borderTop:'1px solid #234340'},children:[
                        rowPlayBtn('sample:'+row.id, row.name, async()=>{const value=await __F3569SampleDonor.loadSample(row.id);await onPreview(value);setMessage(`Preview playing: “${row.name}”.`);}),
                        jsx.jsxs('div',{style:{flex:'1 1 190px',minWidth:140},children:[
                            jsx.jsx('strong',{style:{color:'#d9f6ef'},children:row.name}),
                            jsx.jsx('div',{style:{fontSize:10,color:'#83a9a3'},children:`${Number(row.durationSec||0).toFixed(2)} s · ${donorAssetIds.has(__F35614AudioRef.sampleId(row.id))?'Sample + Donor':'Sample'}`})
                        ]}),
                        button('Use as Donor',()=>run(async()=>{stopPreviewNow();await onLoad(await __F3569SampleDonor.loadSample(row.id),true);setMessage('Sample timbre activated as Donor · audio still stored once.');})),
                        button('Load / Edit Mask',()=>run(async()=>{stopPreviewNow();await onLoad(await __F3569SampleDonor.loadSample(row.id),false);setMessage('Sample loaded; choose a mask and save it as a Donor selection if desired.');})),
                        button(donorAssetIds.has(__F35614AudioRef.sampleId(row.id))?'✓ In Donor Library':'Add to Donor Library',()=>run(async()=>{await __F3569SampleDonor.addToDonors(row);setMessage('Sample linked as Donor without audio duplication.');}),donorAssetIds.has(__F35614AudioRef.sampleId(row.id)))
                    ]},row.id))}),
                sampleRows.length===0&&jsx.jsx('div',{style:{color:'#83a9a3',padding:7},children:'No samples saved in the Melodic Loop Sample Database.'}),
                message&&jsx.jsx('div',{role:'status',style:{marginTop:7,color:'#e1c17e'},children:message})
            ]}),
            open && !sampleMode && jsx.jsxs('div', { style: { marginTop: 8 }, children: [
                    jsx.jsxs('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }, children: [
                            jsx.jsx('input', { 'aria-label': 'Donor name', placeholder: 'Donor name', value: name, onChange: (e) => setName(e.target.value), maxLength: 100, style: { minWidth: 175, flex: 1, background: '#06161a', border: '1px solid #3b6663', borderRadius: 4, color: '#e1f7f4', padding: '5px' } }),
                            jsx.jsx('input', { 'aria-label': 'Donor tags', placeholder: 'Tags (comma-separated)', value: tags, onChange: (e) => setTags(e.target.value), style: { minWidth: 140, flex: 1, background: '#06161a', border: '1px solid #3b6663', borderRadius: 4, color: '#e1f7f4', padding: '5px' } }),
                            button("Save Current Selection", () => run(async () => { await exports.donorLibrary.save(name, tags, /** @type {import('../ts/runtime/recordStore').DonorDraft} */ ({ source, selection, readMode, sourceAdapterId })); setMessage('Donor selection saved.'); }), !source?.sourceAsset || !selection),
                            button("Stop preview", () => { stopPreviewNow(); setMessage('Preview stopped.'); }),
                        ] }),
                    jsx.jsx('input', { 'aria-label': "Search Donor Library", placeholder: "Search library …", value: filter, onChange: (e) => setFilter(e.target.value), style: { width: '100%', marginBottom: 6, background: '#06161a', border: '1px solid #2b4b49', color: '#d9f4ef', borderRadius: 4, padding: '5px' } }),
                    matches.length === 0 ? jsx.jsx('div', { style: { color: '#7c9d9b', padding: 6 }, children: items.length ? "No matching donors." : "No donors saved yet." }) :
                        jsx.jsx('div', { style: { display: 'grid', gap: 5 }, children: matches.map((item) => jsx.jsxs('div', { style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5, borderTop: '1px solid #234340', paddingTop: 6 }, children: [
                                    rowPlayBtn('donor:'+item.id, item.name, async () => { if(onPreviewSelection)await onPreviewSelection(item.id);else{const value = await exports.donorLibrary.load(item.id); await onPreview(value);} setMessage(`Preview playing: “${item.name}” · click ■ to stop.`); }),
                                    jsx.jsxs('div', { style: { flex: '1 1 190px', minWidth: 150 }, children: [
                                            jsx.jsx('strong', { style: { color: '#d9f6ef' }, children: item.name }),
                                            jsx.jsx('div', { style: { fontSize: 10, color: '#83a9a3' }, children: `${item.sourceLabel} · ${Number(item.selectionStartSec).toFixed(2)}–${Number(item.selectionStartSec + item.selectionDurationSec).toFixed(2)} s · ${item.tags.join(', ')}` }),
                                        ] }),
                                    button(item.favorite ? '★' : '☆', () => run(async () => exports.donorLibrary.favorite(item.id, !item.favorite)), false, 'Favorite'),
                                    button("Load", () => run(async () => { stopPreviewNow(); if(onLoadSelection)await onLoadSelection(item.id);else{const value = await exports.donorLibrary.load(item.id); await onLoad(value, false);} setMessage("Donor loaded as source. “Use as Donor” transfers the timbre onto your painted figure; “Send to Workbench” projects the raw sample instead."); })),
                                    button("Use as Donor", () => run(async () => { stopPreviewNow(); if(onActivate)await onActivate(item.id);else{const value = await exports.donorLibrary.load(item.id); await onLoad(value, true);} setMessage("Donor timbre activated for the painted figure."); })),
                                    button("Delete", () => { if (window.confirm(`Remove donor selection “${item.name}”? The audio file will remain available for other selections.`))
                                        void run(async () => exports.donorLibrary.remove(item.id)); }),
                                ] }, item.id)) }),
                    message && jsx.jsx('div', { role: 'status', style: { marginTop: 7, color: '#e1c17e' }, children: message }),
                    jsx.jsx('div', { style: { marginTop: 7, color: '#789b98' }, children: "Audio is read from IndexedDB only when you select “Load”, “Preview” or “Use as Donor”. Carrier and bar position are preserved. Browser storage is tied to the origin of the opened HTML file." }),
                ] }),
        ] });
}

return module.exports;})();