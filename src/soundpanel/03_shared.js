/* SOUND-PANEL-01 · what several families need: numbers as text, typed intervals, the sounds of a lane, and sounds that live in a
   library with revisions (Entrophon, Nodal). */
const panelText = (() => {
  const percent = (/** @type {number} */ v) => Math.round(v * 100) + ' %';
  const time = (/** @type {number} */ v) => (v < 0.01 ? (v * 1000).toFixed(1) + ' ms' : v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(2) + ' s');
  const hz = (/** @type {number} */ v) => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(2) + ' kHz' : Math.abs(v) >= 100 ? v.toFixed(0) + ' Hz' : v.toFixed(2) + ' Hz');
  const signed = (/** @type {number} */ v) => (v > 0 ? '+' : '') + Math.round(v * 100) + ' %';
  const cents = (/** @type {number} */ v) => v.toFixed(1) + ' ct';
  const plain = (/** @type {number} */ v) => v.toFixed(2);
  /** Ratio with its size in cents; just intervals up to 32 by their fraction. */
  function ratio(/** @type {number} */ v) {
    for (let d = 1; d <= 32; d++) { const n = Math.round(v * d); if (n > 0 && Math.abs(v * d - n) < 2e-5 * d) return d === 1 ? '×' + n : n + '/' + d; }
    return '×' + v.toFixed(4);
  }
  /** "3/2", "1.5", "702 ct" or "7\12" (steps of an equal division of the octave). */
  function readRatio(/** @type {string} */ text) {
    const t = text.trim().replace(/^×/, '').replace(',', '.'), number = '(\\d+(?:\\.\\d+)?)';
    let m = new RegExp('^' + number + '\\s*[/:]\\s*' + number + '$').exec(t);
    if (m) return Number(m[1]) / Number(m[2]);
    m = /^(-?\d+(?:\.\d+)?)\s*\\\s*(\d+(?:\.\d+)?)$/.exec(t);
    if (m) return 2 ** (Number(m[1]) / Number(m[2]));
    m = /^([+-]?\d+(?:\.\d+)?)\s*(?:ct|c|cents?)$/i.exec(t);
    if (m) return 2 ** (Number(m[1]) / 1200);
    return new RegExp('^' + number + '$').test(t) ? Number(t) : NaN;
  }
  return Object.freeze({ percent, time, hz, signed, cents, plain, ratio, readRatio, ratioHint: '3/2, 1.5, 702 ct or 7\\12' });
})();
/** @type {(key: string, label: string, min: number, max: number, curve: 'lin' | 'exp' | 'cube', show: (v: number) => string, hint: string, step?: number) => PanelRange} */
const panelRange = (key, label, min, max, curve, show, hint, step) => ({ key, label, min, max, curve, show, hint, step });
/** @type {(key: string, label: string, min: number, max: number, hint: string) => PanelRange} */
const panelRatio = (key, label, min, max, hint) => ({ key, label, min, max, curve: 'exp', hint, show: panelText.ratio, read: panelText.readRatio, readHint: panelText.ratioHint });
/** All sounds of one family that the lane offers now, by name. */
function panelSounds(/** @type {string} */ lane, /** @type {string} */ provider) {
  const seen = new Map();
  for (const s of __XenSessionInstrumentView.options(lane)) if (__XenSynthRegistry.resolve(s.id)?.id === provider) seen.set(s.id, s.name);
  return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}
/** Attack, decay, sustain, release as a line; `held` seconds of sustain. */
function panelEnvelope(/** @type {CanvasRenderingContext2D} */ g, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ colour, /** @type {{ attack: number; decay: number; sustain: number; release: number }} */ e) {
  const held = Math.max(0.15, (e.attack + e.decay + e.release) * 0.3), all = e.attack + e.decay + held + e.release, X = (/** @type {number} */ t) => 10 + (w - 20) * t / all, Y = (/** @type {number} */ v) => h - 16 - (h - 28) * v;
  g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(e.attack), Y(1)); g.lineTo(X(e.attack + e.decay), Y(e.sustain)); g.lineTo(X(e.attack + e.decay + held), Y(e.sustain)); g.lineTo(X(all), Y(0));
  g.strokeStyle = colour; g.lineWidth = 1.6; g.stroke(); g.globalAlpha = 0.14; g.fillStyle = colour; g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#a59fb3'; g.font = '10px system-ui,sans-serif';
  g.textAlign = 'left'; g.fillText('0', X(0), h - 4); g.textAlign = 'right'; g.fillText(panelText.time(e.attack + e.decay) + ' + held + ' + panelText.time(e.release), X(all), h - 4);
}

/**
 * Sounds with an id and a revision: a saved change makes a new revision, and with it a new sound id. Changes that are not
 * saved are heard, and are gone after a reload.
 * @param {{ prefix: string; label: string; library: any; find(id: string): any; apply(id: string, instrument: any): void; kept: Map<string, any> }} spec
 */
function panelLibrary({ prefix, label, library, find, apply, kept }) {
  const copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
  const entry = (/** @type {string} */ id) => library.list().find((/** @type {any} */ e) => prefix + e.id + '@' + e.revision === id) ?? null;
  const now = (/** @type {string} */ id) => kept.get(id) ?? find(id);
  const isEdited = (/** @type {string} */ id) => kept.has(id);
  const drop = (/** @type {string} */ id) => { if (kept.delete(id)) apply(id, null); };
  return {
    entry, now, isEdited, isOwn: (/** @type {string} */ id) => !!entry(id),
    status: (/** @type {string} */ id) => (isEdited(id) ? 'Changed, not saved' : entry(id) ? 'Saved' : id.includes(':factory:') ? 'Factory sound' : label + ' sound'),
    change(/** @type {string} */ id, /** @type {any} */ instrument) {
      const saved = find(id);
      if (!instrument || JSON.stringify(instrument) === JSON.stringify(saved)) { drop(id); return true; }
      kept.set(id, instrument); apply(id, instrument);
      return true;
    },
    commit(/** @type {string} */ id) {
      const e = entry(id);
      if (!e || !kept.has(id)) return false;
      const next = library.save(copy(kept.get(id)), { id: e.id, expectedRevision: e.revision });
      drop(id);
      return prefix + next.id + '@' + next.revision;
    },
    saveAs(/** @type {string} */ id, /** @type {string} */ name) {
      const made = library.save({ ...copy(now(id)), name: name.trim() || 'Own sound' }, { asVariant: true });
      drop(id);
      return prefix + made.id + '@' + made.revision;
    },
    remove(/** @type {string} */ id) { const e = entry(id); drop(id); return !!e && library.remove(e.id, e.revision); }
  };
}
