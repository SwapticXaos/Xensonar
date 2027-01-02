/* Extracted from src/rooms/canonical.js: Nodal & Entrophon Instrument Library Managers & Editor */
function NodalInstrumentEditButton({composer}) {
  const note = composer.notes.find(n => n.id === composer.selectedNoteId), track = composer.tracks.find(t => t.id === (note?.trackId ?? composer.selectedTrackId));
  const instrument = track ? nodalFindInstrument(yW(track, note), composer) : null;
  return instrument && note ? P.createElement('button', {type: 'button', className: 'rounded border border-emerald-700/70 bg-emerald-950/20 px-2 py-1 text-[11px] text-emerald-100',
    title: 'Edit this note block’s Nodal instrument. The note block and melody remain unchanged.',
    onClick: () => window.dispatchEvent(new CustomEvent('xensonar:nodal-open-designer', {detail: {
      instrument, target: {noteId: note.id, trackId: track.id, sourcePreset: yW(track, note)}
    }}))}, 'Edit Nodal Instrument ↗') : null;
}
function nodalEditLibraryEntry(/** @type {import('../ts/nodal/library').LibraryEntry<Xen.NodalInstrument>} */ entry, eventTarget = window) {
  // The library identity belongs to the editor; it is NOT a selected-note edit.
  const detail = {instrument: __XenNodalModel.normalize(entry.instrument),
    libraryEntry: {id: entry.id, revision: entry.revision}};
  eventTarget.dispatchEvent(new CustomEvent('xensonar:nodal-open-designer', {detail}));
  return detail;
}
function NodalLibraryManager(/** @type {Xen.Props<'onMutateLoopComposer'>} */ {composer, onMutateLoopComposer, compact = false}) {
  const h = P.createElement;
  const [open, setOpen] = P.useState(false);
  const [entries, setEntries] = P.useState(() => { try { return __XenNodalLibrary.list(); } catch { return []; } });
  P.useEffect(() => { try { __xenSeedBuiltinSounds(); } catch {} }, []); /* BUILTIN-SEED-01 */
  const [drafts, setDrafts] = P.useState({});
  const [message, setMessage] = P.useState('');
  const [previewId, setPreviewId] = P.useState(/** @type {string | null} */ (null));
  const previewSeq = P.useRef(0), activePreview = P.useRef(/** @type {string | null} */ (null)), previewTimer = P.useRef(/** @type {number | null} */ (null));
  // Both Import Sounds managers form a single exclusive disclosure group.
  P.useEffect(() => {
    const onOtherOpen = event => {
      if (event.detail?.manager !== 'nodal') {
        stopLibraryPreview();
        setOpen(false);
      }
    };
    window.addEventListener('xensonar:import-manager-open', onOtherOpen);
    return () => window.removeEventListener('xensonar:import-manager-open', onOtherOpen);
  }, []);
  function stopLibraryPreview() {
    previewSeq.current++;
    if (previewTimer.current !== null) clearTimeout(previewTimer.current);
    previewTimer.current = null;
    if (activePreview.current) __XenNodalInstallation.current?.stopPreview?.();
    activePreview.current = null;
    setPreviewId(null);
  }
  P.useEffect(() => () => {
    previewSeq.current++;
    if (previewTimer.current !== null) clearTimeout(previewTimer.current);
    if (activePreview.current) __XenNodalInstallation.current?.stopPreview?.();
  }, []);
  async function previewEntry(/** @type {import('../ts/nodal/library').LibraryEntry<Xen.NodalInstrument>} */ entry) {
    if (activePreview.current === entry.id) { stopLibraryPreview(); setMessage('Preview stopped.'); return; }
    stopLibraryPreview();
    const seq = previewSeq.current;
    activePreview.current = entry.id;
    setPreviewId(entry.id);
    setMessage('Preparing preview: ' + entry.instrument.name);
    try {
      const handle = await nodalPreviewLibraryEntry(entry);
      if (seq !== previewSeq.current) { handle.noteOff?.(); return; }
      setMessage('Previewing: ' + entry.instrument.name);
      const lengthMs = (Math.min(2, entry.instrument.articulation.durationSec) + entry.instrument.articulation.releaseSec + .2) * 1000;
      previewTimer.current = setTimeout(() => {
        if (seq !== previewSeq.current) return;
        activePreview.current = null; setPreviewId(null); previewTimer.current = null;
      }, lengthMs);
    } catch (error) {
      if (seq === previewSeq.current) { activePreview.current = null; setPreviewId(null); setMessage('Preview: ' + error.message); }
    }
  }
  function editEntry(/** @type {import('../ts/nodal/library').LibraryEntry<Xen.NodalInstrument>} */ entry) {
    stopLibraryPreview();
    nodalEditLibraryEntry(entry);
  }
  function refresh() {
    const items = __XenNodalLibrary.list();
    setEntries(items);
    setDrafts(Object.fromEntries(items.map(e => [e.id, e.instrument.name])));
  }
  P.useEffect(() => {
    const changed = () => { try { refresh(); } catch (error) { setMessage(error.message); } };
    window.addEventListener('xensonar:nodal-library-changed', changed);
    return () => window.removeEventListener('xensonar:nodal-library-changed', changed);
  }, []);
  function renameEntry(/** @type {import('../ts/nodal/library').LibraryEntry<Xen.NodalInstrument>} */ entry) {
    try {
      const oldName = entry.instrument.name;
      const next = __XenNodalLibrary.rename(entry.id, entry.revision, drafts[entry.id]);
      const preset = 'nodal:' + entry.id + '@' + entry.revision;
      if (composer?.nodalInstruments?.[preset] && oldName !== next.instrument.name) {
        onMutateLoopComposer((/** @type {Xen.LoopComposer} */ c) => {
          if (c.nodalInstruments?.[preset]) c.nodalInstruments[preset] = {...c.nodalInstruments[preset], name: next.instrument.name};
          for (const track of c.tracks) if (track.instrumentPreset === preset && track.label === oldName) track.label = next.instrument.name;
        });
      }
      setMessage('Renamed: ' + next.instrument.name + ' · sound and notes unchanged.');
    } catch (error) { setMessage('Rename: ' + error.message); }
  }
  function removeEntry(/** @type {import('../ts/nodal/library').LibraryEntry<Xen.NodalInstrument>} */ entry) {
    if (!window.confirm('Remove “' + entry.instrument.name + '” from Nodal Library? Notes and instrument copies in existing projects will remain available.')) return;
    try {
      __XenNodalLibrary.remove(entry.id, entry.revision);
      setMessage('Removed from library. Existing compositions remain available.');
    } catch (error) { setMessage('Remove: ' + error.message); }
  }
  return h('section', {className: 'nd-library-manager', 'aria-label': 'Nodal instrument library'},
    compact ? null : h('span', {className: 'nd-library-manager-label'}, 'Import Sounds'),
    h('button', {type: 'button', 'aria-expanded': open, onClick: () => {
      if (!open) {
        try { refresh(); } catch (error) { setMessage(error.message); }
        window.dispatchEvent(new CustomEvent('xensonar:import-manager-open', {detail: {manager: 'nodal'}}));
      } else stopLibraryPreview();
      setOpen(!open);
    }}, (compact ? 'Nodal · Manage (' : 'Manage (') + entries.length + ')' + (open ? ' ▴' : ' ▾')),
    open ? h('div', {className: 'nd-library-manager-content'},
      h('div', {className: 'nd-library-manager-help'}, 'Preview, edit, rename or remove instruments. Editing opens the selected instrument in Nodal Sound Design.'),
      entries.length ? entries.map(entry => h('div', {key: entry.id, className: 'nd-library-manager-row'},
        h('label', {className: 'nd-library-manager-name'},
          h('span', null, nodalLibraryEntryLabel(entry, entries)),
          h('input', {'aria-label': 'Name for ' + nodalLibraryEntryLabel(entry, entries), value: drafts[entry.id] ?? entry.instrument.name, maxLength: 100,
            onChange: e => setDrafts(v => ({...v, [entry.id]: e.target.value}))})),
        h('button', {type: 'button', onClick: () => previewEntry(entry),
          'aria-label': (previewId === entry.id ? 'Stop preview for ' : 'Preview ') + nodalLibraryEntryLabel(entry, entries)},
          previewId === entry.id ? 'Stop' : 'Preview'),
        h('button', {type: 'button', onClick: () => editEntry(entry),
          'aria-label': 'Edit ' + nodalLibraryEntryLabel(entry, entries)}, 'Edit'),
        h('button', {type: 'button', disabled: (drafts[entry.id] ?? entry.instrument.name).trim() === entry.instrument.name,
          onClick: () => renameEntry(entry)}, 'Rename'),
        h('button', {type: 'button', onClick: () => {stopLibraryPreview();removeEntry(entry);}, 'aria-label': nodalLibraryEntryLabel(entry, entries) + ' remove'}, 'Remove')
      )) : h('div', {className: 'nd-library-manager-help'}, 'No saved Nodal instruments.'),
      h('div', {className: 'nd-library-manager-help'}, 'Instruments removed from the library remain playable in existing Melodic projects and are labeled “in project”.'),
      message ? h('div', {className: 'nd-library-manager-message', role: 'status'}, message) : null
    ) : null);
}
async function Aee(/** @type {File[]} */ e){const t=[];for(const n of e)t.push(await Ij(n,{name:n.name,sizeBytes:n.size}));return t}
function Vte(e){if(!x0.length)return;const t=x0.splice(0,x0.length);for(const n of t)n(e)}
function qte(e){const t=HP;t&&(HP=null,window.setTimeout(()=>{V0()===e&&e.importWorkspacePackageFile(t.file,t.mode)},40))}
function Qte(e){const t=Bd.indexOf(e);return t>=0&&Bd.splice(t,1),Bd.push(e),Vte(e),qte(e),()=>{const n=Bd.indexOf(e);n>=0&&Bd.splice(n,1)}}
function entrophonLibraryEntryLabel(entry, entries = []) {
  const name = entry.instrument.name;
  if (entries.filter(item => item.instrument.name === name).length < 2) return name;
  return name + ' · ' + entry.instrument.surface + ' · ' + (entries.filter(item => item.instrument.name === name).findIndex(item => item.id === entry.id) + 1);
}
function EntrophonLibraryManager(/** @type {Xen.Props<'onMutateLoopComposer'>} */ {composer, onMutateLoopComposer, compact = false}) {
  const h = P.createElement;
  const [open, setOpen] = P.useState(false);
  const [entries, setEntries] = P.useState(() => { try { return __XenEntrophonLibrary.list(); } catch { return []; } });
  P.useEffect(() => { try { __xenSeedBuiltinSounds(); } catch {} }, []); /* BUILTIN-SEED-01 */
  const [drafts, setDrafts] = P.useState({}), [message, setMessage] = P.useState('');
  const [previewId, setPreviewId] = P.useState(null);
  const sequence = P.useRef(0), active = P.useRef(null), timer = P.useRef(/** @type {number | null} */ (null)), preparation = P.useRef(/** @type {AbortController | null} */ (null));
  P.useEffect(() => {
    const onOtherOpen = event => {
      if (event.detail?.manager !== 'entrophon') {
        stopPreview();
        setOpen(false);
      }
    };
    window.addEventListener('xensonar:import-manager-open', onOtherOpen);
    return () => window.removeEventListener('xensonar:import-manager-open', onOtherOpen);
  }, []);
  function stopPreview(update = true) {
    sequence.current++;
    preparation.current?.abort(); preparation.current = null;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    active.current?.noteOff?.(); active.current = null;
    if (update) setPreviewId(null);
  }
  P.useEffect(() => () => stopPreview(false), []);
  function refresh() {
    const items = __XenEntrophonLibrary.list(); setEntries(items);
    setDrafts(Object.fromEntries(items.map(entry => [entry.id, entry.instrument.name])));
  }
  P.useEffect(() => {
    const changed = () => { try { refresh(); } catch (error) { setMessage(error.message); } };
    window.addEventListener('xensonar:entrophon-library-changed', changed);
    return () => window.removeEventListener('xensonar:entrophon-library-changed', changed);
  }, []);
  async function preview(entry) {
    const stopping = previewId === entry.id;
    stopPreview(); if (stopping) { setMessage('Preview stopped.'); return; }
    const token = sequence.current;
    preparation.current = new AbortController();
    const signal = preparation.current.signal;
    setPreviewId(entry.id); setMessage('Preparing preview: ' + entry.instrument.name);
    try {
      const handle = await previewEntrophonSavedSound(entry, {signal});
      if (token !== sequence.current) { handle.noteOff?.(); return; }
      active.current = handle;
      await handle.started;
      if (token !== sequence.current) { handle.noteOff?.(); return; }
      setMessage('Previewing: ' + entry.instrument.name);
      timer.current = setTimeout(() => { if (token === sequence.current) stopPreview(); }, 2500);
    } catch (error) { if (token === sequence.current) { stopPreview(); setMessage('Preview: ' + error.message); } }
  }
  function rename(entry) {
    try {
      const next = __XenEntrophonLibrary.rename(entry.id, entry.revision, drafts[entry.id] ?? entry.instrument.name);
      if (__XenEntrophonEditState.id === next.id) entrophonSetLibraryEditEntry(next, __XenEntrophonEditState.editing);
      setMessage('Renamed: ' + next.instrument.name + '. Existing project sounds and notes are unchanged.');
    } catch (error) { setMessage('Rename: ' + error.message); }
  }
  function remove(entry) {
    if (!window.confirm('Remove “' + entry.instrument.name + '” from Entrophon Library? Notes and instrument copies in existing projects will remain available.')) return;
    try {
      __XenEntrophonLibrary.remove(entry.id, entry.revision);
      if (__XenEntrophonEditState.id === entry.id) entrophonSetLibraryEditEntry(null);
      setMessage('Removed from library. Existing compositions remain available.');
    } catch (error) { setMessage('Remove: ' + error.message); }
  }
  return h('section', {className: 'nd-library-manager entrophon-library-manager', 'aria-label': 'Entrophon instrument library'},
    h(EntrophonSoundEditor, null),
    compact ? null : h('span', {className: 'nd-library-manager-label'}, 'Entrophon Sounds'),
    h('button', {type: 'button', style: {background: '#4c316c', borderColor: '#a78bfa', color: '#ede9fe'}, 'aria-expanded': open, onClick: () => {
      if (!open) {
        try { refresh(); } catch (error) { setMessage(error.message); }
        window.dispatchEvent(new CustomEvent('xensonar:import-manager-open', {detail: {manager: 'entrophon'}}));
      } else stopPreview();
      setOpen(!open);
    }}, (compact ? 'Entrophon · Manage (' : 'Manage (') + entries.length + ')' + (open ? ' ▴' : ' ▾')),
    open ? h('div', {className: 'nd-library-manager-content', style: {borderColor: '#a78bfa'}},
      h('div', {className: 'nd-library-manager-help'}, 'Preview, edit, rename or remove saved Entrophon sounds. Editing opens the original sound surface.'),
      entries.length ? entries.map(entry => h('div', {key: entry.id, className: 'nd-library-manager-row'},
        h('label', {className: 'nd-library-manager-name'}, h('span', null, entrophonLibraryEntryLabel(entry, entries)),
          h('input', {'aria-label': 'Name for ' + entrophonLibraryEntryLabel(entry, entries), value: drafts[entry.id] ?? entry.instrument.name, maxLength: 100,
            onChange: event => setDrafts(value => ({...value, [entry.id]: event.target.value}))})),
        h('button', {type: 'button', 'aria-label': (previewId === entry.id ? 'Stop preview for ' : 'Preview ') + entrophonLibraryEntryLabel(entry, entries), onClick: () => preview(entry)}, previewId === entry.id ? 'Stop' : 'Preview'),
        h('button', {type: 'button', 'aria-label': 'Edit ' + entrophonLibraryEntryLabel(entry, entries), onClick: () => {
          stopPreview(); try { entrophonEditSavedSound(entry); } catch (error) { setMessage('Edit: ' + error.message); }
        }}, 'Edit'),
        h('button', {type: 'button', disabled: (drafts[entry.id] ?? entry.instrument.name).trim() === entry.instrument.name, onClick: () => rename(entry)}, 'Rename'),
        h('button', {type: 'button', 'aria-label': entrophonLibraryEntryLabel(entry, entries) + ' remove', onClick: () => { stopPreview(); remove(entry); }}, 'Remove')
      )) : h('div', {className: 'nd-library-manager-help'}, 'No saved Entrophon sounds. Use Save Sound on a sound surface.'),
      h('div', {className: 'nd-library-manager-help'}, 'Removing a library sound preserves its immutable copies in existing Melodic projects.'),
      message ? h('div', {className: 'nd-library-manager-message', role: 'status'}, message) : null
    ) : null);
}
function entrophonInstrumentMenu(/** @type {Xen.LoopComposer | null | undefined} */ composer){
  const choices=new Map();let entries=[];try{entries=__XenEntrophonLibrary.list();}catch{}
  for(const entry of entries)choices.set('entrophon:'+entry.id+'@'+entry.revision,{instrument:entry.instrument,project:false});
  for(const [key,value] of Object.entries(composer?.entrophonInstruments??{}))choices.set(key,{instrument:choices.get(key)?.instrument??value,project:!choices.has(key)});
  return choices.size?[{id:'entrophon',label:'Entrophon · Synthetic Instruments',options:[...choices].map(([id,item])=>({id,label:item.instrument.name+(item.project?' · in project':''),originLabel:'Entrophon',hint:'Direct synthetic sound',baseHz:220}))}]:[];
}
function entrophonEditSavedSound(entry){
  const instrument=normalizeEntrophonInstrument(entry.instrument);
  dG(instrument.surface,{...instrument.config});entrophonSetLibraryEditEntry(entry);
  window.dispatchEvent(new CustomEvent('xensonar:entrophon-open-editor',{detail:entry}));
}
function EntrophonSoundEditor(){
  const h=P.createElement,[entry,setEntry]=P.useState(null);
  P.useEffect(()=>{const open=e=>setEntry(e.detail);window.addEventListener('xensonar:entrophon-open-editor',open);return()=>window.removeEventListener('xensonar:entrophon-open-editor',open);},[]);
  if(!entry)return null;
  return h('div',{role:'dialog','aria-modal':true,'aria-label':'Edit Entrophon sound',style:{position:'fixed',inset:0,zIndex:100000,background:'rgba(0,0,0,.8)',display:'flex',alignItems:'center',justifyContent:'center',padding:16},onClick:e=>{if(e.target===e.currentTarget)setEntry(null);}},h('div',{style:{width:'min(760px,96vw)',maxHeight:'90vh',overflowY:'auto',background:'#140b1d',border:'1px solid #a855f7',padding:14}},h('div',{style:{display:'flex',justifyContent:'space-between',marginBottom:8}},h('strong',null,entry.instrument.name),h('button',{type:'button',onClick:()=>setEntry(null)},'Close')),h(lse,{surface:entry.instrument.surface,gridBase:220,gridTuning:'Instrument'})));
}
