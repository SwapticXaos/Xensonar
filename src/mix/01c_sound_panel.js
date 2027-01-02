/* SOUND-PANEL-01 · the "Edit" button next to a sound, for every family of instruments.
   __xenSoundStore   saved sounds of one family: factory sounds, own sounds, and changes that are not saved yet
   __XenSoundPanel   the small window over the Live Room; the window itself is the lazy chunk "sound-panel" (src/soundpanel) */

/** @param {import('../ts/live/soundPanel').SoundStoreSpec} spec @returns {import('../ts/live/soundPanel').SoundStore} */
function __xenSoundStore(spec) {
  /** @typedef {import('../ts/live/soundPanel').PanelSound} PanelSound */
  /** @typedef {import('../ts/live/soundPanel').SoundConflict} SoundConflict */
  /** @typedef {{ kind: 'set' | 'clear'; params: any; baseSaved: any; baseEdit: any; baseName: string }} PendingOp */
  const MAX = 500, prefix = spec.prefix, listeners = new Set();
  let ready = false, timer = 0, stored = true, storageError = '', notifying = false;
  let /** @type {PanelSound[]} */ persistedOwn = [];
  let /** @type {Map<string, any>} */ persistedEdits = new Map();
  const /** @type {Map<string, PendingOp>} */ pending = new Map();
  const /** @type {Map<string, SoundConflict>} */ conflicts = new Map();

  const bare = (/** @type {any} */ id) => (typeof id !== 'string' ? '' : id.startsWith(prefix) ? id.slice(prefix.length) : id);
  const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
  const text = (/** @type {any} */ name, /** @type {string} */ fallback) =>
    (typeof name === 'string' ? name : '').replace(/\s+/g, ' ').trim().slice(0, 60) || fallback;
  const fresh = () => 'user:' + (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 9));
  const isOwnId = (/** @type {any} */ id) => typeof id === 'string' && /^user:[\w-]{1,80}$/.test(id);
  const read = (/** @type {any} */ q) => ({
    id: isOwnId(q?.id) ? q.id : fresh(),
    name: text(q?.name, 'Own sound'),
    params: spec.clean(q?.params)
  });
  const file = (/** @type {PanelSound[]} */ list) => ({ format: spec.format, version: 1, user: list });
  const rawFind = (/** @type {PanelSound[]} */ list, /** @type {string} */ key) =>
    spec.factory().find((s) => s.id === key) ?? list.find((s) => s.id === key) ?? null;

  /** What the open song brought along under this id, if it differs from the library (src/ts/live/songSounds.ts). */
  function fromSong(/** @type {string} */ key) {
    const sound = __XenTs_songSounds.songSounds.get(prefix + key);
    if (!sound) return null;
    const mine = rawFind(persistedOwn, key), params = spec.clean(sound.params);
    if (!mine || !same(effectiveEdit(key) ?? mine.params, params)) return { id: key, name: sound.name, params };
    __XenTs_songSounds.songSounds.release(prefix + key);
    return null;
  }
  const songOnly = () => __XenTs_songSounds.songSounds.entries(prefix)
    .filter(([id]) => !rawFind(persistedOwn, bare(id)))
    .map(([id, sound]) => ({ id: bare(id), name: sound.name + ' · Song', hint: 'from the open song', params: spec.clean(sound.params) }));

  function effectiveEdit(/** @type {string} */ key) {
    const op = pending.get(key);
    if (op) return op.kind === 'set' ? op.params : undefined;
    return persistedEdits.get(key);
  }

  function readDisk() {
    let /** @type {string | null} */ raw = null;
    try { raw = localStorage.getItem(spec.storage); } catch {
      return { ok: false, own: /** @type {PanelSound[]} */ ([]), edits: /** @type {Map<string, any>} */ (new Map()) };
    }
    const /** @type {PanelSound[]} */ diskOwn = [], /** @type {Map<string, any>} */ diskEdits = new Map();
    try {
      if (raw === null) return {ok:true, own:diskOwn, edits:diskEdits};
      const data = JSON.parse(raw);
      // An unreadable or newer library must never be treated as an empty one.
      if (data?.format !== spec.format || (data.version != null && data.version !== 1) ||
          !Array.isArray(data.user) || data.user.length > MAX)
        return {ok:false, own:diskOwn, edits:diskEdits};
      const seen = new Set();
      for (const q of Array.isArray(data.user) ? data.user.slice(0, MAX) : []) {
        const s = read(q);
        if (seen.has(s.id)) s.id = fresh();
        seen.add(s.id);
        diskOwn.push(s);
      }
      for (const [id, params] of Object.entries(data.edits ?? {})) {
        if (rawFind(diskOwn, id)) diskEdits.set(id, spec.clean(params));
      }
    } catch { return {ok:false, own:[], edits:new Map()}; }
    return { ok: true, own: diskOwn, edits: diskEdits };
  }

  function tell(/** @type {boolean} */ listed) {
    if (notifying) return;
    notifying = true;
    try {
      for (const fn of [...listeners]) { try { fn(listed); } catch {} }
      if (typeof __XenSoundPanel !== 'undefined') { try { __XenSoundPanel.refresh(); } catch {} }
    } finally {
      notifying = false;
    }
  }

  function syncFromStorage(/** @type {boolean} */ notify) {
    const disk = readDisk();
    if (!disk.ok) return { ok: false, listed: false, changed: false };
    const wasReady = ready;
    const prevOwn = persistedOwn;
    const prevEdits = persistedEdits;
    const prevEffective = new Map();
    if (wasReady) {
      for (const s of spec.factory().concat(prevOwn)) {
        const eff = effectiveEdit(s.id);
        if (eff !== undefined) prevEffective.set(s.id, eff);
      }
    }
    const prevConflictCount = conflicts.size;
    let conflictAdded = false;

    for (const [key, op] of [...pending.entries()]) {
      const remoteSound = rawFind(disk.own, key);
      if (!remoteSound) {
        pending.delete(key);
        if (op.kind === 'set') {
          conflicts.set(key, {
            id: key, fullId: prefix + key, name: op.baseName || 'Own sound',
            draft: spec.clean(op.params), remote: null, reason: 'deleted'
          });
          conflictAdded = true;
        }
        continue;
      }
      const remoteEdit = disk.edits.has(key) ? disk.edits.get(key) : null;
      const remoteEffective = remoteEdit ?? remoteSound.params;
      const localTarget = op.kind === 'set' ? op.params : op.baseSaved;
      const savedChanged = !same(remoteSound.params, op.baseSaved);
      const editChanged = !same(remoteEdit, op.baseEdit);
      if (savedChanged || editChanged) {
        pending.delete(key);
        if (!same(remoteEffective, localTarget)) {
          conflicts.set(key, {
            id: key, fullId: prefix + key, name: remoteSound.name,
            draft: spec.clean(localTarget), remote: spec.clean(remoteEffective), reason: 'modified'
          });
          conflictAdded = true;
        }
      }
    }

    const listed = wasReady ? !same(prevOwn, disk.own) : disk.own.length > 0;
    persistedOwn = disk.own;
    persistedEdits = disk.edits;
    ready = true;

    let editsChanged = false;
    if (!wasReady) {
      editsChanged = persistedEdits.size > 0;
    } else if (!listed) {
      const keys = new Set([...prevEdits.keys(), ...persistedEdits.keys(), ...prevEffective.keys()]);
      for (const k of keys) {
        if (!same(prevEffective.get(k) ?? null, effectiveEdit(k) ?? null)) { editsChanged = true; break; }
      }
    }
    const changed = listed || editsChanged || conflictAdded || conflicts.size !== prevConflictCount;
    if (notify && changed) tell(listed);
    return { ok: true, listed, changed };
  }

  function load() {
    if (!ready) syncFromStorage(false);
  }

  function buildMergedEdits(/** @type {PanelSound[]} */ baseOwn, /** @type {Map<string, any>} */ baseEdits) {
    const nextEdits = new Map();
    for (const [k, v] of baseEdits.entries()) {
      if (rawFind(baseOwn, k)) nextEdits.set(k, v);
    }
    for (const [k, op] of pending.entries()) {
      if (!rawFind(baseOwn, k)) continue;
      if (op.kind === 'clear') nextEdits.delete(k);
      else nextEdits.set(k, op.params);
    }
    return nextEdits;
  }

  /** False = the browser refused; then persisted state and pending drafts stay intact. */
  function persist(
    /** @type {PanelSound[]} */ nextOwn,
    /** @type {Map<string, any>} */ nextEdits,
    /** @type {boolean} */ clearPending,
    /** @type {boolean} */ listedHint,
    /** @type {(() => void)=} */ onWritten
  ) {
    try {
      localStorage.setItem(spec.storage, JSON.stringify({ ...file(nextOwn), edits: Object.fromEntries(nextEdits) }));
    } catch {
      const hadError = !stored;
      stored = false;
      storageError = 'The browser refused to store changes.';
      if (!hadError) tell(false);
      return false;
    }
    const listed = listedHint || !same(persistedOwn, nextOwn);
    const clearedError = !stored || !!storageError;
    persistedOwn = nextOwn;
    persistedEdits = nextEdits;
    if (clearPending) pending.clear();
    stored = true;
    storageError = '';
    if (onWritten) onWritten();
    if (timer && pending.size === 0) { clearTimeout(timer); timer = 0; }
    if (listed || clearedError || onWritten) tell(listed);
    return true;
  }

  function flush() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (!ready && pending.size === 0) return stored;
    const synced = syncFromStorage(false);
    if (!synced.ok) {
      const hadError = !stored;
      stored = false;
      storageError = 'The browser refused to read stored sounds.';
      if (!hadError) tell(false);
      return false;
    }
    if (pending.size === 0) {
      if (synced.changed) tell(synced.listed);
      return stored;
    }
    const nextEdits = buildMergedEdits(persistedOwn, persistedEdits);
    const ok = persist(persistedOwn, nextEdits, true, synced.listed);
    if (ok && synced.changed && !synced.listed) tell(false);
    return ok;
  }

  function schedule() {
    if (!timer) timer = window.setTimeout(flush, 300);
  }

  function find(/** @type {any} */ id) {
    load();
    return rawFind(persistedOwn, bare(id)) ?? fromSong(bare(id));
  }
  const list = () => { load(); return spec.factory().concat(persistedOwn, songOnly()); };

  function freeNameIn(/** @type {PanelSound[]} */ ownList, /** @type {string} */ wanted) {
    const name = text(wanted, 'Own sound');
    const taken = new Set(spec.factory().concat(ownList).map((s) => s.name));
    const stem = name.replace(/ \d+$/, '').slice(0, 55);
    if (!taken.has(name)) return name;
    let n = 2;
    while (taken.has(stem + ' ' + n)) n++;
    return stem + ' ' + n;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key === spec.storage || event.key === null) syncFromStorage(true);
    });
    window.addEventListener('pagehide', () => {
      if (timer || pending.size > 0) flush();
    });
  }

  __XenTs_songSounds.songSounds.subscribe((replaced) => { if (replaced) tell(true); });

  /** @type {import('../ts/live/soundPanel').SoundStore} */
  const store = {
    prefix, list, find, bare,
    own: () => { load(); return persistedOwn; },
    isOwn: (id) => { load(); return persistedOwn.some((s) => s.id === bare(id)); },
    isEdited: (id) => { const s = find(id); return !!s && (effectiveEdit(s.id) !== undefined || (!!rawFind(persistedOwn, s.id) && !!fromSong(s.id))); },
    isFromSong: (id) => { load(); return !!fromSong(bare(id)); },
    /** What is heard: the version of the open song, pending local change, persisted change, or saved values. */
    params(id) { const s = find(id); return s ? fromSong(s.id)?.params ?? effectiveEdit(s.id) ?? s.params : null; },
    edit(id, params) {
      const s = find(id);
      if (!s) return false;
      const key = s.id;
      const next = params ? spec.clean(params) : null;
      if (fromSong(key)) {
        // The song's version is changed, not the library; "Reset" returns to the library where there is one.
        if (next) __XenTs_songSounds.songSounds.set(prefix + key, next);
        else if (rawFind(persistedOwn, key)) __XenTs_songSounds.songSounds.release(prefix + key);
        tell(false);
        return true;
      }
      const existing = pending.get(key);
      const baseSaved = existing ? existing.baseSaved : spec.clean(s.params);
      const baseEdit = existing ? existing.baseEdit : (persistedEdits.has(key) ? spec.clean(persistedEdits.get(key)) : null);
      const baseName = existing ? existing.baseName : s.name;
      if (!next || same(next, s.params)) {
        if (effectiveEdit(key) === undefined) return stored;
        if (persistedEdits.has(key)) {
          pending.set(key, { kind: 'clear', params: null, baseSaved, baseEdit, baseName });
          tell(false);
          schedule();
        } else {
          pending.delete(key);
          if (pending.size === 0 && timer) { clearTimeout(timer); timer = 0; }
          tell(false);
        }
        return stored;
      }
      if (persistedEdits.has(key) && same(next, persistedEdits.get(key))) {
        const hadPending = pending.delete(key);
        if (pending.size === 0 && timer) { clearTimeout(timer); timer = 0; }
        if (hadPending) tell(false);
        return stored;
      }
      pending.set(key, { kind: 'set', params: next, baseSaved, baseEdit, baseName });
      tell(false);
      schedule();
      return stored;
    },
    commit(id) {
      load();
      const key = bare(id), song = fromSong(key);
      if (song && persistedOwn.some((s) => s.id === key)) {
        // Saving takes the song's version over into the library.
        __XenTs_songSounds.songSounds.release(prefix + key);
        store.edit(id, song.params);
      }
      const before = persistedOwn.find((s) => s.id === key);
      const wanted = before ? effectiveEdit(key) : undefined;
      if (!before || wanted === undefined) return false;
      const baseSaved = pending.get(key)?.baseSaved ?? spec.clean(before.params);
      const baseEdit = pending.has(key) ? pending.get(key)?.baseEdit : (persistedEdits.has(key) ? spec.clean(persistedEdits.get(key)) : null);
      const synced = syncFromStorage(false);
      if (!synced.ok) return false;
      const remote = persistedOwn.find((s) => s.id === key);
      if (!remote) {
        if (!conflicts.has(key)) {
          conflicts.set(key, { id: key, fullId: prefix + key, name: before.name, draft: spec.clean(wanted), remote: null, reason: 'deleted' });
        }
        tell(true);
        return false;
      }
      const remoteEdit = persistedEdits.has(key) ? persistedEdits.get(key) : null;
      if (conflicts.has(key) && !pending.has(key) && !same(remoteEdit ?? remote.params, wanted)) {
        tell(synced.listed);
        return false;
      }
      if (!pending.has(key) && (!same(remote.params, baseSaved) || !same(remoteEdit, baseEdit))) {
        const remoteEff = remoteEdit ?? remote.params;
        if (!same(remoteEff, wanted)) {
          conflicts.set(key, { id: key, fullId: prefix + key, name: remote.name, draft: spec.clean(wanted), remote: spec.clean(remoteEff), reason: 'modified' });
          tell(synced.listed);
          return false;
        }
      }
      const nextOwn = persistedOwn.map((s) => (s.id === key ? { ...s, params: spec.clean(wanted) } : s));
      const nextEdits = buildMergedEdits(nextOwn, persistedEdits);
      nextEdits.delete(key);
      return persist(nextOwn, nextEdits, true, true);
    },
    saveAs(id, name) {
      const s = find(id);
      if (!s) return null;
      const key = s.id;
      const song = fromSong(key);
      const wanted = song?.params ?? effectiveEdit(key) ?? s.params;
      const hadLocalEdit = !song && (pending.has(key) || persistedEdits.has(key));
      const hadConflictBefore = conflicts.has(key);
      const synced = syncFromStorage(false);
      if (!synced.ok) return null;
      if (persistedOwn.length >= MAX) { if (synced.changed) tell(synced.listed); return null; }
      const conflictedNow = !hadConflictBefore && conflicts.has(key);
      const made = { id: fresh(), name: freeNameIn(persistedOwn, name), params: spec.clean(wanted) };
      const nextOwn = persistedOwn.concat(made);
      const nextEdits = buildMergedEdits(nextOwn, persistedEdits);
      if (hadLocalEdit && !conflictedNow && same(nextEdits.get(key), wanted)) nextEdits.delete(key);
      const ok = persist(nextOwn, nextEdits, true, true, conflictedNow ? () => conflicts.delete(key) : undefined);
      return ok ? prefix + made.id : null;
    },
    remove(id) {
      load();
      const key = bare(id);
      const synced = syncFromStorage(false);
      if (!synced.ok) return false;
      if (!persistedOwn.some((s) => s.id === key)) { if (synced.changed) tell(synced.listed); return false; }
      const nextOwn = persistedOwn.filter((s) => s.id !== key);
      const nextEdits = buildMergedEdits(nextOwn, persistedEdits);
      nextEdits.delete(key);
      return persist(nextOwn, nextEdits, true, true, () => conflicts.delete(key));
    },
    exportText: (id) => {
      const s = find(id);
      return s ? JSON.stringify(file([{ id: isOwnId(s.id) ? s.id : fresh(), name: s.name, params: store.params(id) }]), null, 1) : '';
    },
    importText(json) {
      const data = JSON.parse(json);
      if (data?.format !== spec.format || !Array.isArray(data.user)) throw new Error('This file holds no ' + spec.label + ' sound.');
      const synced = syncFromStorage(false);
      if (!synced.ok) throw new Error('The browser did not store the sound.');
      const next = persistedOwn.slice(), /** @type {string[]} */ ids = [];
      for (const q of data.user) {
        const s = read(q), twin = next.find((m) => m.name === s.name && same(m.params, s.params));
        if (twin) { ids.push(prefix + twin.id); continue; }
        if (next.length >= MAX) throw new Error('The library is full (' + MAX + ' sounds).');
        if (next.some((m) => m.id === s.id)) s.id = fresh();
        s.name = freeNameIn(next, s.name);
        next.push(s);
        ids.push(prefix + s.id);
      }
      if (next.length !== persistedOwn.length) {
        const nextEdits = buildMergedEdits(next, persistedEdits);
        if (!persist(next, nextEdits, true, true)) throw new Error('The browser did not store the sound.');
      } else if (synced.changed) {
        tell(synced.listed);
      }
      return ids;
    },
    conflict: (id) => { load(); return conflicts.get(bare(id)) ?? null; },
    conflicts: () => { load(); return [...conflicts.values()]; },
    saveConflictAsCopy(id, name) {
      load();
      const key = bare(id);
      const c = conflicts.get(key);
      if (!c) return null;
      const synced = syncFromStorage(false);
      if (!synced.ok) return null;
      if (persistedOwn.length >= MAX) { if (synced.changed) tell(synced.listed); return null; }
      const made = { id: fresh(), name: freeNameIn(persistedOwn, name || c.name + ' copy'), params: spec.clean(c.draft) };
      const nextOwn = persistedOwn.concat(made);
      const nextEdits = buildMergedEdits(nextOwn, persistedEdits);
      const ok = persist(nextOwn, nextEdits, true, true, () => conflicts.delete(key));
      return ok ? prefix + made.id : null;
    },
    discardConflict(id) {
      load();
      const key = bare(id);
      if (!conflicts.delete(key)) return false;
      tell(false);
      return true;
    },
    problem(id) {
      load();
      const c = id !== undefined ? conflicts.get(bare(id)) : conflicts.values().next().value;
      if (c) {
        return c.reason === 'deleted'
          ? 'Deleted in another tab — save your draft as a copy or dismiss.'
          : 'Changed in another tab — save your draft as a copy or dismiss.';
      }
      return storageError;
    },
    hasPending: (id) => (id !== undefined ? pending.has(bare(id)) : pending.size > 0),
    flush,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
  return Object.freeze(store);
}

const __XenSoundPanel = (() => {
  let /** @type {import('../ts/live/soundPanel').SoundPanelChunk | null} */ chunk = null;
  /** What each lane plays, to let several lanes follow one sound. @type {Map<string, { id: any; choose: (soundId: string) => void }>} */
  const lanes = new Map();
  const load = () => (chunk ??= /** @type {import('../ts/live/soundPanel').SoundPanelChunk} */ (__xenLoadChunk('sound-panel')));
  return Object.freeze({
    toggle(/** @type {string} */ lane, /** @type {string} */ id, /** @type {(soundId: string) => void} */ choose) {
      if (typeof __XenSchwebwerk !== 'undefined') __XenSchwebwerk.loaded()?.editor.close(); // one sound window at a time
      load().toggle(lane, id, choose);
    },
    /** The lane plays another sound now: an open window of that lane goes along. */
    laneChanged(/** @type {string} */ lane, /** @type {any} */ id, /** @type {(soundId: string) => void} */ choose) { lanes.set(lane, { id, choose }); chunk?.laneChanged(lane, id, choose); },
    /** A sound got a new id (a saved revision), or is gone: every other lane that plays it goes along. */
    follow(/** @type {string} */ from, /** @type {string} */ to) { for (const l of [...lanes.values()]) if (l.id === from) { l.id = to; l.choose(to); } },
    refresh() { chunk?.refresh(); },
    close() { chunk?.close(); },
    isOpen: () => chunk?.isOpen() === true
  });
})();
