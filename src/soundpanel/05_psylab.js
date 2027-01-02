/* SOUND-PANEL-01 · a Psy Lab patch in the "Edit" window: all values of Room IV, without its stage. */
/** Patches that are being changed and are not saved yet, by sound id. @type {Map<string, number[]>} */
const psyKept = new Map();
panelModels.psylab = () => {
  const host = __xenLoadDeferred('psylab').LiveHost, T = panelText;
  /** @type {any[][]} */
  const rows = host.PARAMS.filter((/** @type {any[]} */ p) => p[8] !== 'hidden');
  const named = (/** @type {number[]} */ list) => Object.fromEntries(host.PARAMS.map((/** @type {any[]} */ p) => [p[1], list[p[0]]]));
  const listed = (/** @type {any} */ o) => host.PARAMS.map((/** @type {any[]} */ p) => o[p[1]]);
  const show = (/** @type {any[]} */ p) => (/** @type {number} */ v) => {
    const unit = p[7];
    return unit === '×' ? T.ratio(v) : unit === 'Hz' ? T.hz(v) : unit === 's' ? T.time(v) : unit === 'ct' ? T.cents(v) : unit === 'st' ? v.toFixed(1) + ' st' : p[3] < 0 ? T.signed(v) : p[4] === 1 ? T.percent(v) : T.plain(v) + (unit ? ' ' + unit : '');
  };
  const control = (/** @type {any[]} */ p) => ({ key: p[1], label: p[2], hint: '', min: p[3], max: p[4], curve: p[6], show: show(p), ...(p[7] === '×' ? { read: T.readRatio, readHint: T.ratioHint } : {}) });
  return {
    title: 'Psy Lab', accent: '#f0abfc', fallback: host.entries()[0].value,
    about: 'Three operators bend each other in a ring. A folder, a filter, an endless staircase, tuned crystals, a spiral echo and a chaos walk shape what comes out.',
    sounds: () => host.entries().map((/** @type {any} */ e) => ({ id: e.value, name: e.label })),
    name: (id) => host.saved(id)?.name ?? null, isOwn: (id) => host.isOwn(id), isEdited: (id) => psyKept.has(id),
    status: (id) => (psyKept.has(id) ? 'Changed, not saved' : host.isFromSong(id) ? 'From the song' : host.isOwn(id) ? 'Saved' : 'Factory sound'),
    params(id) { const list = psyKept.get(id) ?? host.saved(id)?.params; return list ? named(list) : null; },
    saved: (id) => named(host.saved(id).params),
    sections: () => host.GROUPS.map((/** @type {string[]} */ [id, title, note], /** @type {number} */ i) => ({
      title: title.split(' · ')[0].charAt(0) + title.split(' · ')[0].slice(1).toLowerCase(), note, closed: i > 0 && id !== 'shape' && id !== 'env', controls: rows.filter((p) => p[8] === id).map(control)
    })),
    edit(id, params) {
      const next = params ? listed(params) : null, same = next && JSON.stringify(next) === JSON.stringify(host.saved(id)?.params);
      if (next && !same) psyKept.set(id, next); else psyKept.delete(id);
      host.draft(id, same ? null : next);
      return true;
    },
    commit(id) { const ok = !!host.savePatch(id, '', psyKept.get(id)); if (ok) psyKept.delete(id); return ok; },
    saveAs(id, name) {
      const made = host.savePatch(id, name.trim() || 'Own patch', psyKept.get(id) ?? host.saved(id).params);
      if (made) { psyKept.delete(id); host.draft(id, null); __XenSynthRegistry.changed(); }
      return made;
    },
    remove(id) { psyKept.delete(id); const ok = host.removePatch(id); if (ok) __XenSynthRegistry.changed(); return ok; }
  };
};
