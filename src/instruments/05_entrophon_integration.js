/* Entrophon integration: live definitions, Melodic scheduling, sound menu options,
   and song-owned instrument definitions for saved Nodal & Entrophon sounds. */
const __EntrophonLiveDefinitions = new Map();
/* SOUND-PANEL-01: sounds that are being changed in the "Edit" window and are not saved yet. They are heard in the Live Room only. */
const __EntrophonDrafts = new Map();
function entrophonDraft(/** @type {string} */ preset, /** @type {any} */ instrument) {
  if (instrument) __EntrophonDrafts.set(preset, normalizeEntrophonInstrument(instrument)); else __EntrophonDrafts.delete(preset);
}

function isSavedEntrophonSound(/** @type {string} */ preset) {
  return typeof preset === 'string' && preset.startsWith('entrophon:');
}

function entrophonLiveDefinition(/** @type {string} */ preset) {
  if (!isSavedEntrophonSound(preset)) return null;
  const cached = __EntrophonDrafts.get(preset) ?? __EntrophonLiveDefinitions.get(preset);
  if (cached) return cached;
  const found = entrophonFindInstrument(preset, null);
  if (found) __EntrophonLiveDefinitions.set(preset, found);
  return found;
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('xensonar:entrophon-library-changed', () => {
    __EntrophonLiveDefinitions.clear();
  });
}

function entrophonComposerSourceFields(/** @type {Xen.LoopComposer} */ composer) {
  const bank = Object.create(null);
  let count = 0;
  const put = (k, v) => {
    if (!k.startsWith('entrophon:') || k.length > 220) throw new Error('Invalid Entrophon source ID');
    if (++count > 48) throw new Error('Too many Entrophon instrument sources');
    bank[k] = normalizeEntrophonInstrument(v);
  };
  if (composer?.entrophonInstruments) for (const [k, v] of Object.entries(composer.entrophonInstruments)) put(k, v);
  if (composer && typeof __XenSongInstrumentDefinitions !== 'undefined') {
    const keep = id => {
      if (typeof id === 'string' && id.startsWith('entrophon:') && !id.startsWith('entrophon:factory:') && !bank[id]) {
        const owned = __XenSongInstrumentDefinitions.find(id);
        if (owned) put(id, owned);
      }
    };
    for (const t of composer.tracks ?? []) keep(t?.instrumentPreset);
    for (const n of composer.notes ?? []) keep(n?.instrumentPresetOverride);
  }
  return count || composer?.entrophonInstruments ? {entrophonInstruments: bank} : {};
}

function hasEntrophonMelodicNotes(request) {
  if (request.drumPreviewOnly) return false;
  return request.composer.notes.some(note => {
    const track = request.composer.tracks.find(t => t.id === note.trackId);
    return track && (request.noteId ? note.id === request.noteId : request.trackIds.includes(track.id)) && isSavedEntrophonSound(yW(track, note));
  });
}

let /** @type {AbortController | null} */ __entrophonMelodicPrepAbort = null;
function cancelEntrophonMelodicPreparation() {
  if (__entrophonMelodicPrepAbort) {
    const prev = __entrophonMelodicPrepAbort;
    __entrophonMelodicPrepAbort = null;
    try { prev.abort(); } catch {}
  }
}
function beginEntrophonMelodicPreparation() {
  cancelEntrophonMelodicPreparation();
  __entrophonMelodicPrepAbort = new AbortController();
  return __entrophonMelodicPrepAbort.signal;
}

function entrophonScheduleMelodic(/** @type {AudioContext} */ ctx, /** @type {GainNode} */ destination, /** @type {Xen.LoopComposer} */ composer, /** @type {Xen.ComposerNote} */ note, /** @type {Xen.ComposerTrack} */ track, /** @type {number} */ start, /** @type {number} */ stepSec, source, /** @type {import('../ts/melodic/melodicRender').RegisterNode | null} */ register) {
  const prepared = source?.noteBuffers?.get(note.id);
  if (!prepared?.buffer) throw new Error('Entrophon note not prepared: ' + note.id);
  const player = ctx.createBufferSource();
  const gain = ctx.createGain();
  const pan = ctx.__mlMonoRender ? null : ctx.createStereoPanner();
  player.buffer = prepared.buffer;
  gain.gain.value = Math.max(0, Math.min(1, track.volume ?? 0.8));
  if (pan) {
    pan.pan.value = Math.max(-1, Math.min(1, (track.pan ?? 0) + (note.carrierVoicePan ?? 0)));
    player.connect(pan);
    pan.connect(gain);
  } else {
    player.connect(gain);
  }
  gain.connect(destination);
  player.start(start + Ax(composer, note) * stepSec);
  register?.(player);
  register?.(gain);
  if (pan) register?.(pan);
}

const __XenSongInstrumentDefinitions=(()=>{
  let active = {nodal: new Map(), entrophon: new Map()};
  const nodalPattern = /^nodal:(.+)@([1-9][0-9]*)$/;
  const entrophonPattern = /^entrophon:(.+)@([1-9][0-9]*)$/;

  function findNodal(/** @type {string} */ id) {
    if (active.nodal.has(id)) return active.nodal.get(id);
    const match = nodalPattern.exec(id);
    if (!match) return null;
    try {
      const entry = __XenNodalLibrary.list().find(item => item.id === match[1] && item.revision === Number(match[2]));
      return entry?.instrument ?? null;
    } catch { return null; }
  }

  function findEntrophon(/** @type {string} */ id) {
    if (active.entrophon.has(id)) return active.entrophon.get(id);
    return entrophonFindInstrument(id, null);
  }

  /** @param {string[]} ids @returns {NonNullable<Xen.SongSources['definitions']>} */
  function capture(ids) {
    /** @type {Record<string, Xen.NodalInstrument>} */
    const nodal = {};
    /** @type {Record<string, any>} */
    const entrophon = {};
    const seen = new Set();
    for (const id of Array.isArray(ids) ? ids : []) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      seen.add(id);
      if (id.startsWith('nodal:')) {
        if (id.startsWith('nodal:factory:')) continue;
        if (!nodalPattern.test(id) || id.length > 220) throw new Error('Invalid song instrument source: ' + id);
        const instrument = findNodal(id);
        if (!instrument) throw new Error('Missing song instrument: ' + id);
        nodal[id] = __XenNodalModel.normalize(instrument);
      } else if (id.startsWith('entrophon:')) {
        if (id.startsWith('entrophon:factory:')) continue;
        if (!entrophonPattern.test(id) || id.length > 220) throw new Error('Invalid song instrument source: ' + id);
        const instrument = findEntrophon(id);
        if (!instrument) throw new Error('Missing song instrument: ' + id);
        entrophon[id] = normalizeEntrophonInstrument(instrument);
      }
    }
    return {version: 1, nodal, entrophon};
  }

  function normalize(value) {
    if (!value) return {version: 1, nodal: {}, entrophon: {}};
    if (typeof value !== 'object' || Array.isArray(value) || value.version !== 1) {
      throw new Error('Invalid song instrument definitions');
    }
    const nodal = {};
    for (const [id, raw] of Object.entries(value.nodal ?? {})) {
      if (!nodalPattern.test(id) || id.length > 220) throw new Error('Invalid song instrument source: ' + id);
      nodal[id] = __XenNodalModel.normalize(raw);
    }
    const entrophon = {};
    for (const [id, raw] of Object.entries(value.entrophon ?? {})) {
      if (!entrophonPattern.test(id) || id.length > 220) throw new Error('Invalid song instrument source: ' + id);
      entrophon[id] = normalizeEntrophonInstrument(raw);
    }
    return {version: 1, nodal, entrophon};
  }

  function restore(value) {
    const next = normalize(value);
    active = {
      nodal: new Map(Object.entries(next.nodal)),
      entrophon: new Map(Object.entries(next.entrophon))
    };
    __EntrophonLiveDefinitions.clear();
    if (typeof window !== 'undefined' && typeof Event === 'function') {
      window.dispatchEvent(new Event('xensonar:nodal-library-changed'));
      window.dispatchEvent(new Event('xensonar:entrophon-library-changed'));
    }
    return true;
  }

  /** @param {string} id */ function find(id) {
    if (typeof id !== 'string') return null;
    if (active.nodal.has(id)) return active.nodal.get(id);
    if (active.entrophon.has(id)) return active.entrophon.get(id);
    return null;
  }

  function options(/** @type {string} */ kind) {
    if (kind === 'nodal') {
      return [...active.nodal.entries()].map(([value, instrument]) => ({
        value,
        label: instrument.name + ' · Nodal (Song)',
        hint: 'Song-owned Nodal sound · ' + (instrument.nodes?.length ?? 0) + ' Nodes',
        originLabel: 'Nodal Sounddesign'
      }));
    }
    if (kind === 'entrophon') {
      return [...active.entrophon.entries()].map(([value, instrument]) => ({
        value,
        label: instrument.name + ' · Entrophon (Song)',
        hint: 'Song-owned Entrophon sound',
        originLabel: 'Entrophon'
      }));
    }
    return [];
  }

  return Object.freeze({capture, normalize, restore, find, options});
})();

function entrophonSoundOptions(existing = []) {
  let entries = [];
  try { entries = __XenEntrophonLibrary.list(); } catch {}
  const owned = typeof __XenSongInstrumentDefinitions !== 'undefined' ? __XenSongInstrumentDefinitions.options('entrophon') : [];
  const factorySignatures = new Set();
  const factoryChoices = [];
  if (typeof Yx !== 'undefined' && Array.isArray(Yx)) {
    for (const profile of Yx) {
      const value = 'entrophon:factory:' + profile.id + '@1';
      factoryChoices.push({
        value,
        label: profile.label + ' · Entrophon',
        hint: profile.hint || 'Entrophon factory profile',
        originLabel: 'Entrophon'
      });
      try {
        const def = typeof __xenEntrophonFactoryDefinition === 'function' ? __xenEntrophonFactoryDefinition(value) : null;
        if (def) factorySignatures.add(serializeEntrophonInstrument(def));
      } catch {}
    }
  }
  const savedChoices = entries
    .filter(entry => {
      const id = 'entrophon:' + entry.id + '@' + entry.revision;
      if (owned.some(option => option.value === id)) return false;
      try {
        if (factorySignatures.has(serializeEntrophonInstrument(entry.instrument))) return false;
      } catch {}
      return true;
    })
    .map(entry => ({
      value: 'entrophon:' + entry.id + '@' + entry.revision,
      label: entry.instrument.name + ' · Entrophon',
      hint: 'Entrophon · ' + (entry.instrument.surface || 'wave'),
      originLabel: 'Entrophon'
    }));
  return [...existing, ...owned, ...factoryChoices, ...savedChoices];
}
