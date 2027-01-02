/* SOUND-PANEL-01 · the "Edit" button next to a sound, for every family of instruments.
   __xenSoundStore   saved sounds of one family: factory sounds, own sounds, and changes that are not saved yet
   __XenSoundPanel   the small window over the Live Room; the window itself is the lazy chunk "sound-panel" (src/soundpanel) */

/** @param {import('../ts/live/soundPanel').SoundStoreSpec} spec @returns {import('../ts/live/soundPanel').SoundStore} */
function __xenSoundStore(spec) {
  /** @typedef {import('../ts/live/soundPanel').PanelSound} PanelSound */
  const MAX = 500, prefix = spec.prefix, listeners = new Set();
  let ready = false, /** @type {PanelSound[]} */ own = [], /** @type {Map<string, any>} */ edits = new Map();
  const bare = (/** @type {any} */ id) => (typeof id !== 'string' ? '' : id.startsWith(prefix) ? id.slice(prefix.length) : id);
  const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
  const text = (/** @type {any} */ name, /** @type {string} */ fallback) => (typeof name === 'string' ? name : '').replace(/\s+/g, ' ').trim().slice(0, 60) || fallback;
  const fresh = () => 'user:' + (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 9));
  const isOwnId = (/** @type {any} */ id) => typeof id === 'string' && /^user:[\w-]{1,80}$/.test(id);
  const read = (/** @type {any} */ q) => ({ id: isOwnId(q?.id) ? q.id : fresh(), name: text(q?.name, 'Own sound'), params: spec.clean(q?.params) });
  function load() {
    if (ready) return;
    ready = true; own = []; edits = new Map();
    try {
      const data = JSON.parse(localStorage.getItem(spec.storage) ?? 'null');
      if (data?.format !== spec.format) return;
      const seen = new Set();
      for (const q of Array.isArray(data.user) ? data.user.slice(0, MAX) : []) {
        const s = read(q);
        if (seen.has(s.id)) s.id = fresh();
        seen.add(s.id); own.push(s);
      }
      for (const [id, params] of Object.entries(data.edits ?? {})) if (find(id)) edits.set(id, spec.clean(params));
    } catch {}
  }
  const file = (/** @type {PanelSound[]} */ list) => ({ format: spec.format, version: 1, user: list });
  /** False = the browser refused; then nothing has changed. */
  function write(/** @type {PanelSound[]} */ nextOwn, /** @type {Map<string, any>} */ nextEdits) {
    try { localStorage.setItem(spec.storage, JSON.stringify({ ...file(nextOwn), edits: Object.fromEntries(nextEdits) })); } catch { return false; }
    const listed = nextOwn !== own;
    own = nextOwn; edits = nextEdits; stored = true;
    if (timer) { clearTimeout(timer); timer = 0; }
    tell(listed);
    return true;
  }
  const tell = (/** @type {boolean} */ listed) => { for (const fn of listeners) { try { fn(listed); } catch {} } };
  /* A regulator that is being dragged is heard at once; it is stored when it has been still for a moment. */
  let timer = 0, stored = true;
  function flush() { timer = 0; try { localStorage.setItem(spec.storage, JSON.stringify({ ...file(own), edits: Object.fromEntries(edits) })); stored = true; } catch { stored = false; } }
  function change(/** @type {Map<string, any>} */ next) { edits = next; tell(false); if (!timer) timer = window.setTimeout(flush, 300); return stored; }
  function find(/** @type {any} */ id) { load(); const key = bare(id); return spec.factory().find((s) => s.id === key) ?? own.find((s) => s.id === key) ?? null; }
  const list = () => { load(); return spec.factory().concat(own); };
  const without = (/** @type {string} */ key) => { const next = new Map(edits); next.delete(key); return next; };
  function freeName(/** @type {string} */ wanted) {
    const name = text(wanted, 'Own sound'), taken = new Set(list().map((s) => s.name)), stem = name.replace(/ \d+$/, '').slice(0, 55);
    if (!taken.has(name)) return name;
    let n = 2;
    while (taken.has(stem + ' ' + n)) n++;
    return stem + ' ' + n;
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => { if (event.key === spec.storage || event.key === null) { ready = false; tell(true); } });
    window.addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); flush(); } });
  }
  /** @type {import('../ts/live/soundPanel').SoundStore} */
  const store = {
    prefix, list, find, bare,
    own: () => { load(); return own; },
    isOwn: (id) => { load(); return own.some((s) => s.id === bare(id)); },
    isEdited: (id) => { load(); return edits.has(bare(id)); },
    /** What is heard: the saved values, or the changed ones. */
    params(id) { const s = find(id); return s ? edits.get(s.id) ?? s.params : null; },
    edit(id, params) {
      const s = find(id);
      if (!s) return false;
      const next = params ? spec.clean(params) : null;
      if (!next || same(next, s.params)) return edits.has(s.id) ? change(without(s.id)) : true;
      return change(new Map(edits).set(s.id, next));
    },
    commit(id) {
      const key = bare(id), params = (load(), edits.get(key));
      return !!params && store.isOwn(key) && write(own.map((s) => (s.id === key ? { ...s, params } : s)), without(key));
    },
    saveAs(id, name) {
      const s = find(id);
      if (!s || own.length >= MAX) return null;
      const made = { id: fresh(), name: freeName(name), params: edits.get(s.id) ?? s.params };
      return write(own.concat(made), without(s.id)) ? prefix + made.id : null;
    },
    remove(id) { const key = bare(id); return store.isOwn(key) && write(own.filter((s) => s.id !== key), without(key)); },
    exportText: (id) => { const s = find(id); return s ? JSON.stringify(file([{ id: isOwnId(s.id) ? s.id : fresh(), name: s.name, params: store.params(id) }]), null, 1) : ''; },
    importText(json) {
      const data = JSON.parse(json);
      if (data?.format !== spec.format || !Array.isArray(data.user)) throw new Error('This file holds no ' + spec.label + ' sound.');
      load();
      const next = own.slice(), /** @type {string[]} */ ids = [];
      for (const q of data.user) {
        const s = read(q), twin = next.find((m) => m.name === s.name && same(m.params, s.params));
        if (twin) { ids.push(prefix + twin.id); continue; }
        if (next.length >= MAX) throw new Error('The library is full (' + MAX + ' sounds).');
        if (next.some((m) => m.id === s.id)) s.id = fresh();
        s.name = freeName(s.name); next.push(s); ids.push(prefix + s.id);
      }
      if (next.length !== own.length && !write(next, edits)) throw new Error('The browser did not store the sound.');
      return ids;
    },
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
    close() { chunk?.close(); },
    isOpen: () => chunk?.isOpen() === true
  });
})();
