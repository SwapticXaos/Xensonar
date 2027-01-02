/* SOUND-PANEL-01 · the sound window over the Live Room: the same for every family. The field and the keys stay playable,
   every change is heard at once. A family describes itself as a PanelModel (src/ts/live/soundPanel.d.ts). */
/** @typedef {import('../ts/live/soundPanel').PanelModel} PanelModel */
/** @typedef {import('../ts/live/soundPanel').PanelRange} PanelRange */
/** @typedef {import('../ts/live/soundPanel').PanelChoice} PanelChoice */
/** Families that describe themselves, by the id of their synth provider. @type {Record<string, (lane: string) => PanelModel>} */
const panelModels = {};
const PANEL_CSS = `
.xsp{--a:#b78cff;position:fixed;z-index:90;right:12px;top:196px;width:326px;max-height:calc(100vh - 272px);display:flex;flex-direction:column;box-sizing:border-box;background:#0e0c14f7;color:#dcd7e6;border:1px solid color-mix(in srgb,var(--a) 55%,#222);border-radius:8px;box-shadow:0 12px 40px #000c;font:11px/1.35 var(--font-sans,system-ui,sans-serif)}
.xsp *{box-sizing:border-box}
.xsp header{display:flex;align-items:center;gap:8px;padding:9px 8px 7px 12px;cursor:grab;touch-action:none;user-select:none}
.xsp header:active{cursor:grabbing}
.xsp header strong{font-weight:600;font-size:13px;color:#fff}
.xsp header span{flex:1;color:#a59fb3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xsp button,.xsp select,.xsp input[type=text]{font:inherit;color:#ece8f4;background:#1b1824;border:1px solid #4a4459;border-radius:4px;min-height:24px;padding:2px 8px}
.xsp button{cursor:pointer}.xsp button:hover:not(:disabled){background:#2a2537;border-color:var(--a)}
.xsp button:disabled{opacity:.4;cursor:default}
.xsp :focus-visible{outline:2px solid var(--a);outline-offset:1px}
.xsp header button{min-width:24px;padding:0;font-size:15px;line-height:1}
.xsp-pick{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:0 12px 8px}
.xsp-pick select,.xsp-pick .wide{flex:1 0 100%;min-width:0}.xsp-pick input{flex:1 1 120px;min-width:0}
.xsp-pick p{margin:0;flex:1 1 60px;color:#a59fb3}
.xsp-about{margin:0;padding:0 12px 8px;color:#a59fb3}
.xsp canvas{display:block;width:100%;background:#07060a;border-block:1px solid #2c2838}
.xsp-body{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#4a4459 transparent;padding:2px 12px 12px}
.xsp summary{margin:9px 0 3px;font-size:11px;font-weight:600;color:var(--a);cursor:pointer;user-select:none}
.xsp-row{display:grid;grid-template-columns:82px 1fr 74px;align-items:center;gap:8px;min-height:24px}
.xsp-row .xsp-value{text-align:right;font-variant-numeric:tabular-nums;color:#fff;white-space:nowrap}
.xsp-row input[type=range]{width:100%;margin:0;accent-color:var(--a)}
.xsp-row .xsp-type{min-height:20px;width:100%;padding:1px 4px;text-align:right;background:transparent;border-color:transparent;color:#fff;font-variant-numeric:tabular-nums}.xsp-row .xsp-type:hover,.xsp-row .xsp-type:focus{background:#1b1824;border-color:#4a4459}
.xsp-row [role=group]{grid-column:2/-1;display:flex}.xsp-row select{grid-column:2/-1;min-width:0}
.xsp-row [role=group] button{flex:1;padding:2px 3px;border-radius:0;margin-left:-1px;white-space:nowrap}
.xsp-row [role=group] button:first-child{border-radius:4px 0 0 4px;margin:0}.xsp-row [role=group] button:last-child{border-radius:0 4px 4px 0}
.xsp button[aria-pressed=true]{background:color-mix(in srgb,var(--a) 42%,#14121b);border-color:var(--a);color:#fff;z-index:1}
.xsp-note{margin:2px 0 4px;color:#a59fb3}
.xsp-tools{display:flex;flex-wrap:wrap;gap:5px;padding:7px 12px;border-bottom:1px solid #2c2838}
.xsp-conflict{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:0 12px 8px;padding:6px 8px;background:#261a14;border:1px solid #d48c46;border-radius:4px;color:#f5d7b5}
.xsp-conflict span{flex:1 0 100%}
`;
const __xenSoundWindow = (() => {
  const LANE_NAMES = /** @type {Record<string, string>} */ ({ wave: 'Wave Starter', keyboard: 'Keyboard', particle: 'Particles' });
  let /** @type {HTMLElement | null} */ root = null, /** @type {{ lane: string; id: string; choose(id: string): void } | null} */ open = null;
  let asking = false, frame = 0, sureTimer = 0, failure = '', /** @type {{ x: number; y: number } | null} */ place = null;
  /** Values before the last actions, newest last. @type {{ id: string; params: any }[]} */
  let past = [], /** @type {(() => void) | null} */ redraw = null;
  const why = (/** @type {any} */ error) => String(error?.message ?? error);
  const /** @type {Set<string>} */ opened = new Set(), /** @type {Set<string>} */ closedByHand = new Set();

  /** @type {<K extends keyof HTMLElementTagNameMap>(tag: K, props?: any, ...kids: (Node | string)[]) => HTMLElementTagNameMap[K]} */
  function el(tag, props = {}, ...kids) {
    const { aria, ...rest } = props, e = document.createElement(tag);
    Object.assign(e, rest);
    if (aria) for (const k of Object.keys(aria)) e.setAttribute(k, aria[k]);
    e.append(...kids);
    return e;
  }
  const copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
  const get = (/** @type {any} */ o, /** @type {string} */ path) => path.split('.').reduce((v, k) => v?.[k], o);
  function put(/** @type {any} */ o, /** @type {string} */ path, /** @type {any} */ value) {
    const keys = path.split('.'), last = /** @type {string} */ (keys.pop());
    const at = keys.reduce((v, k) => v[k], o);
    at[last] = value;
  }
  function toUnit(/** @type {PanelRange} */ c, /** @type {number} */ value) {
    const v = Math.max(c.min, Math.min(c.max, value)), x = (v - c.min) / (c.max - c.min);
    if (c.curve === 'cube' && c.min < 0) return 0.5 + 0.5 * Math.cbrt(v / Math.max(-c.min, c.max)); // fine around zero
    return c.curve === 'exp' ? Math.log(v / c.min) / Math.log(c.max / c.min) : c.curve === 'cube' ? Math.cbrt(x) : x;
  }
  function fromUnit(/** @type {PanelRange} */ c, /** @type {number} */ unit) {
    const wide = Math.max(-c.min, c.max), v = c.curve === 'cube' && c.min < 0 ? Math.max(c.min, Math.min(c.max, wide * (2 * unit - 1) ** 3)) : c.curve === 'exp' ? c.min * Math.pow(c.max / c.min, unit) : c.min + (c.max - c.min) * (c.curve === 'cube' ? unit ** 3 : unit);
    return c.step ? Math.round(v / c.step) * c.step : v;
  }
  function modelOf(/** @type {string} */ lane, /** @type {any} */ id) {
    const m = panelModels[__XenSynthRegistry.resolve(id)?.id ?? '']?.(lane);
    return m && m.params(id) ? m : null;
  }

  function close() {
    if (frame) cancelAnimationFrame(frame);
    if (sureTimer) clearTimeout(sureTimer);
    frame = sureTimer = 0; past = []; redraw = null;
    root?.remove(); root = null; open = null;
  }
  function moveTo(/** @type {number} */ x, /** @type {number} */ y) {
    if (!root) return;
    place = { x: Math.max(0, Math.min(innerWidth - root.offsetWidth, x)), y: Math.max(0, Math.min(innerHeight - 60, y)) };
    Object.assign(root.style, { left: place.x + 'px', top: place.y + 'px', right: 'auto', maxHeight: 'calc(100vh - ' + (place.y + 12) + 'px)' });
  }
  function toggle(/** @type {string} */ lane, /** @type {string} */ id, /** @type {(id: string) => void} */ choose) {
    if (root && open?.lane === lane && open.id === id) { close(); return; }
    open = { lane, id, choose };
    if (!root) {
      if (!document.getElementById('xen-sound-panel-style')) document.head.append(el('style', { id: 'xen-sound-panel-style', textContent: PANEL_CSS }));
      root = el('section', { className: 'xsp', aria: { 'aria-label': 'Sound editor' } });
      // Escape and typing stay in here; note keys go through to the Live Room.
      root.addEventListener('keydown', (e) => {
        const typing = e.target instanceof HTMLInputElement && e.target.type === 'text';
        if (e.key === 'Escape') { e.stopPropagation(); if (typing) { asking = false; build(); } else close(); }
        else if (typing) e.stopPropagation();
      });
      document.body.append(root);
      if (place) moveTo(place.x, place.y);
    }
    asking = false; failure = ''; past = [];
    build();
  }
  function laneChanged(/** @type {string} */ lane, /** @type {any} */ id, /** @type {(id: string) => void} */ choose) {
    if (!open || open.lane !== lane || open.id === id) return;
    if (!modelOf(lane, id)) { close(); return; }
    open = { lane, id, choose }; asking = false; failure = ''; past = [];
    build();
  }

  function build() {
    if (sureTimer) { clearTimeout(sureTimer); sureTimer = 0; }
    const r = root, o = open, model = o && modelOf(o.lane, o.id);
    if (!r || !o || !model) { close(); return; }
    const scroll = r.querySelector('.xsp-body')?.scrollTop ?? 0, params = copy(model.params(o.id));
    r.style.setProperty('--a', model.accent);
    const state = el('p', { aria: { role: 'status' } });
    const reset = el('button', { type: 'button', textContent: 'Reset', title: 'Back to the saved sound', onclick: () => { remember(); model.edit(o.id, null); build(); } });
    const save = el('button', { type: 'button', textContent: 'Save', title: 'Save the changes in this sound', onclick: () => {
      try {
        const id = model.commit?.(o.id);
        failure = id === false ? 'The sound could not be saved.' : '';
        if (typeof id === 'string' && id !== o.id) { const old = o.id; o.id = id; past = []; o.choose(id); __XenSoundPanel.follow(old, id); }
      } catch (error) { failure = why(error); }
      build();
    } });
    const undo = el('button', { type: 'button', textContent: 'Undo', title: 'Back to the values before the last change', onclick: () => { const was = past.pop(); if (was && was.id === o.id) model.edit(o.id, was.params); build(); } });
    const notes = /** @type {(() => void)[]} */ ([]);
    const remember = () => { past.push({ id: o.id, params: copy(model.params(o.id)) }); if (past.length > 40) past.shift(); };
    const activeConflict = model.conflict?.(o.id) ?? null;
    const shownConflictKey = activeConflict ? activeConflict.id + ':' + activeConflict.reason : '';
    const update = () => {
      const nextConflict = model.conflict?.(o.id) ?? null;
      const nextKey = nextConflict ? nextConflict.id + ':' + nextConflict.reason : '';
      if (nextKey !== shownConflictKey) { build(); return; }
      const edited = model.isEdited(o.id), own = model.isOwn(o.id);
      reset.disabled = !edited; save.disabled = !edited || !own; undo.disabled = !past.length;
      state.textContent = failure || (activeConflict && model.saveConflictAsCopy ? 'Conflict' : model.problem?.(o.id)) || model.status?.(o.id) || (edited ? 'Changed' : own ? 'Saved' : 'Factory sound');
      for (const f of notes) f();
      paint();
    };
    const changed = () => {
      try { failure = model.edit(o.id, copy(params)) ? '' : 'The browser refused to store this change.'; } catch (error) { failure = why(error); }
      update();
    };
    redraw = update;

    const head = el('header', { title: 'Drag to move' }, el('strong', { textContent: model.title }), el('span', { textContent: LANE_NAMES[o.lane] ?? '' }),
      el('button', { type: 'button', textContent: '×', title: 'Close', aria: { 'aria-label': 'Close the sound editor' }, onclick: close }));
    head.onpointerdown = (e) => {
      if (e.target instanceof HTMLButtonElement) return;
      const b = r.getBoundingClientRect(), dx = e.clientX - b.left, dy = e.clientY - b.top;
      head.setPointerCapture(e.pointerId);
      head.onpointermove = (m) => moveTo(m.clientX - dx, m.clientY - dy);
      head.onpointerup = head.onpointercancel = () => { head.onpointermove = null; };
    };
    const body = el('div', { className: 'xsp-body' });
    for (const section of model.sections(params, o.id)) body.append(sectionOf(section));
    const picture = model.picture ? (r.querySelector('canvas') ?? el('canvas')) : null;
    if (picture && model.picture) { picture.style.height = model.picture.height + 'px'; picture.setAttribute('role', 'img'); picture.setAttribute('aria-label', model.picture.label); picture.title = model.picture.label; }
    const tools = el('div', { className: 'xsp-tools' });
    for (const a of model.actions ?? []) tools.append(el('button', { type: 'button', textContent: a.label, title: a.hint, onclick: () => { const next = a.run(copy(params)); if (!next) return; remember(); try { model.edit(o.id, next); failure = ''; } catch (error) { failure = why(error); } build(); } }));
    if (model.workshop) { const w = model.workshop; tools.append(el('button', { type: 'button', textContent: w.label, title: w.hint, onclick: () => w.open(o.id) })); }
    const conflictBar = activeConflict && model.saveConflictAsCopy ? el('div', { className: 'xsp-conflict', aria: { role: 'alert' } },
      el('span', { textContent: (activeConflict.reason === 'deleted' ? 'Deleted in another tab: ' : 'Changed in another tab: ') + activeConflict.name }),
      el('button', { type: 'button', textContent: 'Save as copy', title: 'Save your local draft as a new own sound', onclick: () => {
        const copyId = model.saveConflictAsCopy?.(activeConflict.fullId);
        if (!copyId) { failure = 'The browser refused to store this copy.'; build(); return; }
        failure = ''; past = []; o.id = copyId; o.choose(copyId); build();
      } }),
      el('button', { type: 'button', textContent: 'Dismiss', title: 'Keep the remote version and discard your local draft', onclick: () => {
        model.discardConflict?.(activeConflict.fullId); failure = ''; build();
      } })
    ) : null;
    r.replaceChildren(head, pick(), ...(conflictBar ? [conflictBar] : []), el('p', { className: 'xsp-about', textContent: model.about }), ...(picture ? [picture] : []), ...(tools.childElementCount ? [tools] : []), body);
    body.scrollTop = scroll;
    update();

    function pick() {
      const row = el('div', { className: 'xsp-pick' });
      if (!model || !o) return row;
      if (asking) {
        const name = el('input', { type: 'text', maxLength: 60, value: model.isOwn(o.id) ? model.name(o.id) + ' 2' : 'My ' + model.name(o.id), aria: { 'aria-label': 'Name of the new sound' } });
        const done = () => {
          let /** @type {string | null | undefined} */ id = null;
          asking = false; failure = '';
          try { id = model.saveAs?.(o.id, name.value); if (!id) failure = 'The browser refused to store this sound.'; } catch (error) { failure = why(error); }
          if (id) past = [];
          if (id) { o.id = id; o.choose(id); }
          build();
        };
        name.onkeydown = (e) => { if (e.key === 'Enter') done(); };
        queueMicrotask(() => { name.focus({ preventScroll: true }); name.select(); });
        row.append(name, el('button', { type: 'button', textContent: 'Save', onclick: done }), el('button', { type: 'button', textContent: 'Cancel', onclick: () => { asking = false; build(); } }));
        return row;
      }
      const list = el('select', { aria: { 'aria-label': 'Sound' } });
      for (const s of model.sounds(o.lane)) list.append(el('option', { value: s.id, textContent: s.name, selected: s.id === o.id }));
      list.onchange = () => { o.id = list.value; past = []; failure = ''; o.choose(list.value); build(); list.blur(); };
      row.append(list, state, undo, reset);
      if (model.commit) row.append(save);
      if (model.saveAs) row.append(el('button', { type: 'button', textContent: 'Save as…', title: 'Keep what you hear as a new sound', onclick: () => { asking = true; build(); } }));
      if (model.exportText) row.append(el('button', { type: 'button', textContent: 'Export', title: 'Save this sound as a file', onclick: () => {
        const a = el('a', { href: URL.createObjectURL(new Blob([/** @type {any} */ (model).exportText(o.id)], { type: 'application/json' })), download: (model.name(o.id) ?? 'sound').replace(/[^\w -]+/g, '') + '.xensound.json' });
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      } }));
      if (model.importText) row.append(el('button', { type: 'button', textContent: 'Import', title: 'Open a sound file', onclick: () => {
        const input = el('input', { type: 'file', accept: '.json,application/json' });
        const selected = o.id;
        const current = () => open === o && o.id === selected && row.isConnected;
        input.onchange = async () => {
          const file = input.files?.[0];
          if (!file) return;
          try {
            const json = await file.text();
            if (!current()) return;
            const ids = model.importText?.(json);
            failure = '';
            if (ids?.length) { past = []; o.id = ids[0]; o.choose(ids[0]); }
          } catch (error) {
            if (!current()) return;
            failure = error instanceof SyntaxError ? 'This is not a sound file.' : why(error);
          }
          build();
        };
        input.click();
      } }));
      if (model.remove && model.isOwn(o.id)) {
        const del = el('button', { type: 'button', textContent: 'Delete', title: 'Delete this sound. Press twice.' });
        del.onclick = () => {
          if (!sureTimer) { del.textContent = 'Sure?'; sureTimer = window.setTimeout(() => { sureTimer = 0; del.textContent = 'Delete'; }, 3000); return; }
          const gone = o.id;
          try { if (!model.remove?.(gone)) { failure = 'The sound could not be deleted.'; build(); return; } failure = ''; } catch (error) { failure = why(error); build(); return; }
          o.id = model.fallback; o.choose(model.fallback); __XenSoundPanel.follow(gone, model.fallback); past = []; build();
        };
        row.append(del);
      }
      return row;
    }
    function sectionOf(/** @type {import('../ts/live/soundPanel').PanelSection} */ s) {
      const key = model?.title + '/' + s.title, box = el('details', { open: s.closed ? opened.has(key) : !closedByHand.has(key) }, el('summary', { textContent: s.title }));
      box.ontoggle = () => { const set = s.closed ? opened : closedByHand; if (box.open === !!s.closed) set.add(key); else set.delete(key); };
      if (s.note) box.append(el('p', { className: 'xsp-note', textContent: s.note }));
      for (const c of s.controls) box.append(c.options ? choiceOf(c) : rangeOf(c));
      if (s.live) { const live = s.live, line = el('p', { className: 'xsp-note' }); notes.push(() => { line.textContent = live(params); line.hidden = !line.textContent; }); box.append(line); }
      return box;
    }
    function choiceOf(/** @type {PanelChoice} */ c) {
      const set = (/** @type {any} */ value) => { remember(); put(params, c.key, value); changed(); if (c.rebuild) build(); };
      if (c.options.length > 4 || c.options.reduce((n, x) => n + x[1].length, 0) > 32) {
        const list = el('select', { aria: { 'aria-label': c.label } }, ...c.options.map(([value, text], i) => el('option', { value: String(i), textContent: text, selected: value === get(params, c.key) })));
        list.onchange = () => { set(c.options[Number(list.value)][0]); list.blur(); };
        return el('div', { className: 'xsp-row', title: c.hint }, el('span', { textContent: c.label }), list);
      }
      const group = el('div', { aria: { role: 'group', 'aria-label': c.label } });
      const show = () => Array.from(group.children).forEach((b, i) => b.setAttribute('aria-pressed', String(c.options[i][0] === get(params, c.key))));
      for (const [value, text] of c.options) group.append(el('button', { type: 'button', textContent: text, onclick: () => { set(value); show(); } }));
      show();
      return el('div', { className: 'xsp-row', title: c.hint }, el('span', { textContent: c.label }), group);
    }
    function rangeOf(/** @type {PanelRange} */ c) {
      const id = 'xsp-' + c.key.replace(/\W/g, '-'), now = () => Number(get(params, c.key)), read = c.read, out = read ? el('input', { type: 'text', className: 'xsp-type', value: c.show(now()), aria: { 'aria-label': c.label + ', typed' } }) : el('span', { className: 'xsp-value', aria: { 'aria-hidden': 'true' } });
      const show = (/** @type {number} */ v) => { if (out instanceof HTMLInputElement) out.value = c.show(v); else out.textContent = c.show(v); };
      show(now());
      const input = el('input', { type: 'range', id, min: '0', max: '1000', step: '1', value: String(Math.round(toUnit(c, now()) * 1000)), aria: { 'aria-valuetext': c.show(now()) } });
      let held = false;
      const set = (/** @type {number} */ v) => { if (!held) { remember(); held = true; } put(params, c.key, v); show(v); input.setAttribute('aria-valuetext', c.show(v)); changed(); };
      input.oninput = () => set(fromUnit(c, Number(input.value) / 1000));
      input.onchange = () => { held = false; };
      if (read && out instanceof HTMLInputElement) {
        out.onfocus = () => out.select();
        out.onkeydown = (e) => { if (e.key === 'Enter') out.blur(); else if (e.key === 'Escape') { e.stopPropagation(); show(now()); out.blur(); } };
        out.onblur = () => {
          const v = out.value === c.show(now()) ? NaN : read(out.value);
          if (!Number.isFinite(v) || v < c.min || v > c.max) { show(now()); return; }
          input.value = String(Math.round(toUnit(c, v) * 1000)); set(v); held = false;
        };
      }
      input.ondblclick = () => { const v = get(model?.saved(/** @type {any} */ (o).id), c.key); if (Number.isFinite(v)) { input.value = String(Math.round(toUnit(c, v) * 1000)); set(v); held = false; } };
      return el('div', { className: 'xsp-row', title: (c.hint ? c.hint + ' ' : '') + (c.read ? 'You can type the value: ' + c.readHint + '. ' : '') + 'Double-click: saved value.' }, el('label', { htmlFor: id, textContent: c.label }), input, out);
    }
  }
  function paint() { if (!frame) frame = requestAnimationFrame(draw); }
  function draw(/** @type {number} */ time) {
    frame = 0;
    const canvas = root?.querySelector('canvas'), model = open && modelOf(open.lane, open.id), picture = model?.picture;
    if (!canvas || !open || !model || !picture || document.hidden) return;
    const g = canvas.getContext('2d'), ratio = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!g || !w) return;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    picture.draw(g, w, h, model.params(open.id), time / 1000);
    if (picture.moving) paint();
  }
  document.addEventListener('visibilitychange', () => { if (root && !document.hidden) paint(); });
  return Object.freeze({ toggle, laneChanged, close, isOpen: () => !!root, refresh: () => redraw?.() });
})();
