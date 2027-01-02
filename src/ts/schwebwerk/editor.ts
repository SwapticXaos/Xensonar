/** The sound editor: a small window over the Live Room, so the sound changes while it is played. */
import { LOW, ROW, type VoiceView } from './engine';
import * as sounds from './sounds';
import * as host from './host';

const CSS = `
.xsw{position:fixed;z-index:90;right:12px;top:196px;width:318px;max-height:calc(100vh - 272px);display:flex;flex-direction:column;box-sizing:border-box;background:#0e0a18f7;color:#ddd3f0;border:1px solid #6d4f9e;border-radius:8px;box-shadow:0 12px 40px #000c;font:11px/1.35 var(--font-sans,system-ui,sans-serif)}
.xsw *{box-sizing:border-box}
.xsw header{display:flex;align-items:center;gap:8px;padding:9px 8px 7px 12px;cursor:grab;touch-action:none;user-select:none}
.xsw header:active{cursor:grabbing}
.xsw header strong{font-weight:600;font-size:13px;color:#f0e8ff}
.xsw header span{flex:1;color:#a895c6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xsw button,.xsw select,.xsw input[type=text]{font:inherit;color:#ebe2fb;background:#1d1530;border:1px solid #57417f;border-radius:4px;min-height:24px;padding:2px 8px}
.xsw button{cursor:pointer}.xsw button:hover:not(:disabled){background:#2c2048;border-color:#8d6cc7}
.xsw button:disabled{opacity:.4;cursor:default}
.xsw :focus-visible{outline:2px solid #d3b2ff;outline-offset:1px}
.xsw header button{min-width:24px;padding:0;font-size:15px;line-height:1}
.xsw-pick{display:grid;grid-template-columns:1fr auto auto auto;align-items:center;gap:5px;padding:0 12px 8px}
.xsw-pick select{grid-column:1/-1}.xsw-pick input{grid-column:1/-3;min-width:0;width:100%}
.xsw-pick p{margin:0;color:#a895c6}.xsw-pick .wide{grid-column:1/-1}
.xsw canvas{display:block;width:100%;height:118px;background:#08060f;border-block:1px solid #382a55}
.xsw canvas+canvas{height:104px;border-top:0}.xsw canvas[hidden]{display:none}
.xsw-body{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#57417f transparent;padding:2px 12px 12px}
.xsw h3{margin:11px 0 4px;font-size:11px;font-weight:600;color:#c9a6ff}
.xsw-row{display:grid;grid-template-columns:78px 1fr 74px;align-items:center;gap:8px;min-height:24px}
.xsw-row[hidden]{display:none}.xsw-row output{text-align:right;font-variant-numeric:tabular-nums;color:#f0e8ff;white-space:nowrap}
.xsw-row input[type=range]{width:100%;margin:0;accent-color:#b78cff}
.xsw-row [role=group]{grid-column:2/-1;display:flex}
.xsw-row [role=group] button{flex:1;padding:2px 4px;border-radius:0;margin-left:-1px;white-space:nowrap}
.xsw-row [role=group] button:first-child{border-radius:4px 0 0 4px;margin:0}.xsw-row [role=group] button:last-child{border-radius:0 4px 4px 0}
.xsw-row button[aria-pressed=true]{background:#5b3f94;border-color:#b78cff;color:#fff;z-index:1}
.xsw-note{margin:2px 0 4px;color:#a895c6}.xsw-note.warn{color:#ffc98a}
`;
const COLORS = ['#ffb86b', '#7fe3d0', '#c9a6ff'];
const NAMES: Record<host.Lane, string> = { wave: 'Wave Starter', keyboard: 'Keyboard', particle: 'Particles' };

interface Opened { lane: host.Lane; id: string; choose: (id: string) => void }
export interface Hooks { listChanged(): void }
let hooks: Hooks = { listChanged() {} };
export const connect = (h: Hooks) => { hooks = h; };

/** What sounded in the last seconds: the landscape the voices circle in. */
const trail: { t: number; f: number; level: number; hand: number }[] = [];
let root: HTMLElement | null = null, open: Opened | null = null, frame = 0, delTimer = 0, views: VoiceView[] = [], asking = false, place: { x: number; y: number } | null = null;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { aria?: Record<string, string> } = {}, ...kids: (Node | string)[]) {
  const { aria, ...rest } = props, e = document.createElement(tag);
  Object.assign(e, rest);
  if (aria) for (const k of Object.keys(aria)) e.setAttribute(k, aria[k]);
  e.append(...kids);
  return e;
}

export function toggle(lane: host.Lane, id: string, choose: (id: string) => void) {
  if (root && open?.lane === lane && open.id === id) { close(); return; }
  open = { lane, id, choose };
  if (!root) {
    if (!document.getElementById('xen-schwebwerk-style')) document.head.append(el('style', { id: 'xen-schwebwerk-style', textContent: CSS }));
    root = el('section', { className: 'xsw', aria: { 'aria-label': 'Aetherloom sound editor' } });
    // Escape and typing stay in here; note keys go through to the Live Room.
    root.addEventListener('keydown', (e) => {
      const typing = e.target instanceof HTMLInputElement && e.target.type === 'text';
      if (e.key === 'Escape') { e.stopPropagation(); if (typing) { asking = false; build(); } else close(); }
      else if (typing) e.stopPropagation();
    });
    document.body.append(root);
    if (place) moveTo(place.x, place.y);
    host.watch((v) => { views = v; remember(v); frame ||= requestAnimationFrame(draw); });
  }
  asking = false;
  build();
}
export function close() {
  if (frame) { cancelAnimationFrame(frame); frame = 0; }
  if (delTimer) { clearTimeout(delTimer); delTimer = 0; }
  host.watch(null);
  host.onVolume(null);
  root?.remove(); root = null; open = null; views = []; trail.length = 0;
}
/** A lane chose another sound: an open editor of that lane goes along, or closes when the lane left this synth. */
export function laneChanged(lane: host.Lane, id: string | null) {
  if (!open || open.lane !== lane || open.id === id) return;
  if (!id) { close(); return; }
  open.id = id; asking = false; build();
}
function moveTo(x: number, y: number) {
  if (!root) return;
  place = { x: Math.max(0, Math.min(innerWidth - root.offsetWidth, x)), y: Math.max(0, Math.min(innerHeight - 60, y)) };
  Object.assign(root.style, { left: `${place.x}px`, top: `${place.y}px`, right: 'auto', maxHeight: `calc(100vh - ${place.y + 12}px)` });
}

function build() {
  if (delTimer) { clearTimeout(delTimer); delTimer = 0; }
  const r = root, o = open, sound = o && sounds.current(o.id);
  if (!r || !o || !sound) { close(); return; }
  const scroll = r.querySelector('.xsw-body')?.scrollTop ?? 0;
  const params = { ...sound.params };
  const reset = el('button', { type: 'button', textContent: 'Reset', title: 'Back to the saved sound', onclick: () => { sounds.reset(o.id); host.refresh(); build(); } });
  const save = el('button', { type: 'button', textContent: 'Save', title: 'Save the changes in this sound', onclick: () => { sounds.commit(o.id); build(); } });
  const state = el('p', { aria: { role: 'status' } });
  const notes: (() => void)[] = [];
  const update = () => {
    const edited = sounds.isEdited(o.id), song = sounds.isFromSong(o.id), fixed = !sounds.isOwn(o.id);
    reset.disabled = !edited; save.disabled = !edited || fixed;
    state.textContent = song ? 'From the song' : edited ? 'Changed' : fixed ? 'Factory sound' : 'Saved';
    for (const f of notes) f();
  };
  const changed = () => { if (!sounds.edit(o.id, { ...params })) state.textContent = 'The browser refused to store this change.'; host.refresh(); update(); };

  /* header */
  const head = el('header', { title: 'Drag to move' }, el('strong', { textContent: 'Aetherloom' }), el('span', { textContent: host.lanesOf(o.id).map((l) => NAMES[l]).join(' · ') || NAMES[o.lane] }),
    el('button', { type: 'button', textContent: '×', title: 'Close', aria: { 'aria-label': 'Close the sound editor' }, onclick: close }));
  head.onpointerdown = (e) => {
    if (e.target instanceof HTMLButtonElement) return;
    const b = r.getBoundingClientRect(), dx = e.clientX - b.left, dy = e.clientY - b.top;
    head.setPointerCapture(e.pointerId);
    head.onpointermove = (m) => moveTo(m.clientX - dx, m.clientY - dy);
    head.onpointerup = head.onpointercancel = () => { head.onpointermove = null; };
  };

  /* sound choice */
  const pick = el('div', { className: 'xsw-pick' });
  if (asking) {
    const name = el('input', { type: 'text', maxLength: 60, value: sounds.isFactory(o.id) ? `My ${sound.name}` : `${sound.name} 2`, aria: { 'aria-label': 'Name of the new sound' } });
    const done = () => {
      const id = sounds.saveAs(o.id, name.value);
      if (!id) {
        state.textContent = sounds.all().length - sounds.FACTORY.length >= 500
          ? 'Maximum of 500 saved sounds reached.'
          : 'The browser refused to store this sound.';
        return;
      }
      asking = false; hooks.listChanged(); o.choose(id); o.id = id; host.refresh(); build();
    };
    name.onkeydown = (e) => { if (e.key === 'Enter') done(); };
    pick.append(name, el('button', { type: 'button', textContent: 'Save', onclick: done }), el('button', { type: 'button', textContent: 'Cancel', onclick: () => { asking = false; build(); } }), state);
    state.className = 'wide';
    queueMicrotask(() => { name.focus({ preventScroll: true }); name.select(); });
  } else {
    const list = el('select', { aria: { 'aria-label': 'Sound' } });
    for (const s of sounds.all()) list.append(el('option', { value: sounds.PREFIX + s.id, textContent: s.name, selected: s.id === sound.id }));
    list.onchange = () => { const id = list.value; o.id = id; o.choose(id); build(); list.blur(); };
    pick.append(list, state, reset, save, el('button', { type: 'button', textContent: 'Save as…', onclick: () => { asking = true; build(); } }));
    if (!sounds.isFactory(o.id)) {
      const del = el('button', { type: 'button', textContent: 'Delete', title: 'Delete this sound. Press twice.' });
      del.onclick = () => {
        if (!del.dataset.sure) {
          del.dataset.sure = '1'; del.textContent = 'Sure?';
          if (delTimer) clearTimeout(delTimer);
          delTimer = window.setTimeout(() => { delTimer = 0; delete del.dataset.sure; del.textContent = 'Delete'; }, 3000);
          return;
        }
        if (delTimer) { clearTimeout(delTimer); delTimer = 0; }
        const next = sounds.PREFIX + sounds.FACTORY[0].id, using = host.lanesOf(o.id).filter((l) => l !== o.lane);
        if (using.length) { state.textContent = `Still used by ${using.map((l) => NAMES[l]).join(' and ')}.`; return; }
        sounds.remove(o.id); hooks.listChanged(); o.choose(next); o.id = next; build();
      };
      pick.style.gridTemplateColumns = '1fr auto auto auto auto'; pick.append(del);
    }
  }

  /* controls */
  const body = el('div', { className: 'xsw-body' });
  const choice = <T extends string>(label: string, title: string, options: [T, string][], get: () => T, set: (x: T) => void) => {
    const group = el('div', { aria: { role: 'group', 'aria-label': label } });
    const paint = () => { Array.from(group.children).forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === get()))); };
    for (const [value, text] of options) group.append(el('button', { type: 'button', textContent: text, onclick: () => { set(value); paint(); changed(); } }));
    paint();
    return el('div', { className: 'xsw-row', title }, el('span', { textContent: label }), group);
  };
  const guide = el('p', { className: 'xsw-note' });
  const laneMuted = () => host.laneVolume(o.lane) === 0;
  const exciterOnly = () => laneMuted() || params.level === 0;
  notes.push(() => {
    const silent = exciterOnly();
    guide.classList.toggle('warn', silent);
    guide.textContent = silent
      ? (laneMuted()
          ? `Exciter only (${NAMES[o.lane]} Volume 0 %): silent at the speakers while shaping Chromaflux on other hands. Raise Volume to blend its voice back in.`
          : 'Exciter only (Level 0 %): silent at the speakers while shaping Chromaflux on other hands. Raise Shape → Level to blend its voice back in.')
      : !params.imprint ? 'Imprint off. Move left to carve gaps or right to bring out shared partials.'
      : params.hears === 'own' ? 'Play a chord on this hand. Only its own notes interact.'
      : params.hears === 'lowest' ? 'Higher voices follow the lowest sounding note.'
      : o.lane === 'wave' ? 'X brightens the wave and reverses Imprint with Timbre Gradient on. Lower Volume to 0 % for silent Chromaflux excitation.'
      : 'Hold a note. Play another hand to shape its harmonics, or lower Volume to 0 % for silent Chromaflux excitation. ' + (params.imprint > 0 ? 'Shared partials bloom.' : 'Shared partials recede.');
  });
  host.onVolume(update);
  const hideRoom = () => o.lane !== 'wave' || params.output === 'bow' || !['all', 'other'].includes(params.hears);
  for (const section of sounds.SECTIONS) {
    const room = section.title === 'Wave Starter · Live Room';
    const title = el('h3', { textContent: section.title });
    if (room) notes.push(() => { title.hidden = hideRoom(); });
    body.append(title);
    if (section.title === 'Chromaflux') body.append(guide);
    for (const c of section.controls) {
      if (c === 'series') body.append(choice('Overtones', 'String = all overtones, Hollow = only the odd ones, Bar = those of a struck metal bar.', sounds.SERIES, () => params.series, (x) => { params.series = x; }));
      else if (c === 'hears') body.append(choice('Listens to', 'All hands, this hand only, other hands only, or the lowest sounding note.', sounds.HEARS, () => params.hears, (x) => { params.hears = x; }));
      else if (c === 'stays') body.append(choice('Stays put', 'The note that keeps its pitch while the others move. Longest held: a drone stays, a bass played under it gives way.', sounds.STAYS, () => params.stays, (x) => { params.stays = x; }));
      else {
        const out = el('output', { textContent: c.show(params[c.key]) }), id = `xsw-${c.key}`;
        const input = el('input', { type: 'range', id, min: '0', max: '1000', step: '1', value: String(Math.round(sounds.toUnit(c, params[c.key]) * 1000)) });
        const set = (x: number) => {
          params[c.key] = x;
          if (c.key === 'level') params.output = x === 0 ? sounds.saved(o.id)?.params.output ?? 'audio' : 'audio';
          out.textContent = c.show(x); input.setAttribute('aria-valuetext', c.show(x)); changed();
        };
        input.setAttribute('aria-valuetext', c.show(params[c.key]));
        input.oninput = () => set(sounds.fromUnit(c, Number(input.value) / 1000));
        input.ondblclick = () => { const x = sounds.saved(o.id)?.params[c.key]; if (x !== undefined) { input.value = String(Math.round(sounds.toUnit(c, x) * 1000)); set(x); } };
        const row = el('div', { className: 'xsw-row', title: `${c.hint} Double-click: saved value.` }, el('label', { htmlFor: id, textContent: c.label }), input, out);
        if (room) notes.push(() => { row.hidden = hideRoom(); });
        body.append(row);
        if (c.key === 'stretch') {
          const note = el('p', { className: 'xsw-note' });
          notes.push(() => { note.textContent = params.series === 'odd' ? `Resting twelfth: ${Math.round(sounds.cents(3 ** Math.log2(params.stretch)))} ct (ordinary: 1902)` : params.series === 'bar' ? 'A bar has no resting octave of its own.' : `Resting octave: ${Math.round(sounds.cents(params.stretch))} ct (ordinary: 1200)`; });
          body.append(note);
        }
        if (c.key === 'reach') {
          const note = el('p', { className: 'xsw-note' });
          notes.push(() => {
            const step = host.smallestStep() * (1 + params.follow * (Math.log2(params.stretch) - 1)), close = step < params.reach && params.pull > 0;
            note.hidden = !Number.isFinite(step); note.classList.toggle('warn', close);
            note.textContent = `Smallest open step of the grid: ${step.toFixed(0)} ct.${close ? ' Neighbouring notes may merge.' : ''}`;
          });
          body.append(note);
        }
      }
    }
    if (room) {
      const meter = el('p', { className: 'xsw-note xsw-meter', textContent: 'Play Wave Starter to monitor inputs.' });
      notes.push(() => { meter.hidden = hideRoom(); });
      body.append(meter);
    }
  }
  const land = r.querySelector<HTMLCanvasElement>('canvas.land') ?? el('canvas', { className: 'land', title: 'The landscape: what was played, and the lines of the tuning. Each voice circles its own place in it; what it crosses becomes its colour.', aria: { role: 'img', 'aria-label': 'Landscape of what was played, with the orbits of the sounding voices' } });
  notes.push(() => { land.hidden = params.terrain < 0.005; });
  const canvas = r.querySelector<HTMLCanvasElement>('canvas:not(.land)') ?? el('canvas', { aria: { role: 'img', 'aria-label': 'Where each voice was played and where it settled' } });
  r.replaceChildren(head, pick, canvas, land, body);
  body.scrollTop = scroll;
  update(); draw();
}

function paper(which: string) {
  const canvas = root?.querySelector<HTMLCanvasElement>(which), g = canvas?.getContext('2d');
  if (!canvas || !g || canvas.hidden) return null;
  const ratio = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}
const sounding = (v: VoiceView) => v.home * 2 ** (v.cents / 1200);
function remember(list: VoiceView[]) {
  const t = performance.now() / 1000;
  for (const v of list) if (!v.bow && v.level > 0.02) trail.push({ t, f: sounding(v), level: v.level, hand: v.hand });
  let old = 0;
  while (old < trail.length && trail[old].t < t - 7) old++;
  if (old) trail.splice(0, old);
}
/** Now is on the right. Traces fade in brightness with their level; the curves are the paths the loudest voices read. */
function drawLand() {
  const p = paper('canvas.land'), q = open && sounds.current(open.id)?.params;
  if (!p || !q) return;
  const { g, w, h } = p, now = performance.now() / 1000, seconds = Math.max(1.5, 2.2 * q.past), octave = Math.log2;
  const voices = views.filter((v) => v.level > 0.05).sort((a, b) => Number(a.company) - Number(b.company) || b.level - a.level).slice(0, 4);
  let low = octave(82), high = octave(660);
  for (const v of voices) { const c = octave(sounding(v)) - (q.lean * q.orbit) / 12; low = Math.min(low, c - q.orbit / 12); high = Math.max(high, c + q.orbit / 12); }
  low = Math.max(low, octave(20)); high = Math.min(high, octave(5000));
  const X = (age: number) => w - 6 - (age / seconds) * (w - 12), Y = (o: number) => h - 5 - ((o - low) / (high - low)) * (h - 10);
  g.fillStyle = `rgba(150,125,205,${0.1 + 0.45 * q.ground})`;
  for (const f of host.lines()) g.fillRect(6, Y(octave(f)), w - 12, 0.75);
  if (q.memory > 0 && host.worn) {
    g.fillStyle = '#ff9ec7';
    for (let y = 0; y < host.worn.length; y++) if (host.worn[y] > 0.02) { g.globalAlpha = 0.75 * q.memory * Math.min(1, host.worn[y]); g.fillRect(6, Y(y / ROW + octave(LOW)) - 1, w - 12, Math.max(1, (h - 10) / (high - low) / ROW)); }
  }
  for (const s of trail) {
    const age = now - s.t;
    if (age > seconds) continue;
    g.globalAlpha = 0.15 + 0.75 * Math.min(1, s.level); g.fillStyle = COLORS[s.hand];
    const x = X(age);
    g.fillRect(x, Y(octave(s.f)) - 1.25, Math.min(w - 6 - x, (0.034 / seconds) * w), 2.5);
  }
  g.globalAlpha = 0.85; g.lineWidth = 1.2; g.strokeStyle = '#f0e8ff';
  for (const v of voices) {
    const c = octave(sounding(v)) - (q.lean * q.orbit) / 12, turn = 2 * Math.PI * q.drift * 0.35 * v.age;
    g.beginPath();
    for (let i = 0; i <= 160; i++) { const a = (2 * Math.PI * i) / 160; g.lineTo(X(q.past * (1 - Math.cos(a))), Y(c + (q.orbit / 12) * Math.sin(Math.round(q.folds) * a + turn))); }
    g.stroke(); g.globalAlpha = 0.4;
  }
  g.globalAlpha = 1;
}

/** One line per voice: the centre is the pitch that was played, the dot is where the voice went. The dot swells with the beat it hears. */
function draw() {
  frame = 0;
  drawLand();
  const p = paper('canvas:not(.land)');
  if (!p || !open) return;
  const { g, w, h } = p;
  g.font = '10px system-ui, sans-serif'; g.textBaseline = 'middle';
  const meter = root?.querySelector('.xsw-meter');
  if (meter && !meter.hasAttribute('hidden')) {
    const mix = views.find(v => v.room)?.room;
    const db = (x: number) => x < 0.0001 ? '–' : Math.round(20 * Math.log10(x)) + ' dB';
    const value = mix ? `Keys ${db(mix.keys)} · Particles ${db(mix.particles)} · ${mix.imprint < 0 ? 'Carve' : 'Bloom'} ${Math.round(100 * Math.abs(mix.imprint))}%` : 'Play Wave Starter to monitor inputs.';
    if (meter.textContent !== value) meter.textContent = value;
  }
  const list = views.filter((v) => v.level > 0.01).sort((a, b) => b.home - a.home).slice(0, 8);
  if (!list.length) {
    g.fillStyle = '#a895c6'; g.textAlign = 'center';
    g.fillText('Play a note. You see where each voice was played', w / 2, h / 2 - 8);
    g.fillText('and where it settles.', w / 2, h / 2 + 8);
    return;
  }
  const span = Math.max(30, ...list.map((v) => Math.abs(v.cents) + 8), ...[(sounds.current(open.id)?.params.reach ?? 0)]);
  const left = 62, right = 104, mid = left + (w - left - right) / 2, scale = (w - left - right) / 2 / span, row = Math.min(18, (h - 8) / list.length), top = (h - row * list.length) / 2;
  g.fillStyle = '#382a55'; g.fillRect(mid - 0.5, 4, 1, h - 8);
  list.forEach((v, i) => {
    const y = top + row * (i + 0.5), x = mid + v.cents * scale, c = COLORS[v.hand], near = v.attending >= 0 ? v.depth * (0.5 + 0.5 * Math.cos(2 * Math.PI * v.angle)) : 0;
    g.globalAlpha = 0.35 + 0.65 * Math.min(1, v.level);
    g.strokeStyle = '#2a2042'; g.lineWidth = 1; g.beginPath(); g.moveTo(left, y); g.lineTo(w - right, y); g.stroke();
    g.strokeStyle = g.fillStyle = c;
    g.lineWidth = 2; g.beginPath(); g.moveTo(mid, y); g.lineTo(x, y); g.stroke();
    g.beginPath(); g.arc(x, y, 2.8 + 3.2 * near, 0, 2 * Math.PI); if (v.company) { g.lineWidth = 1.5; g.fillStyle = '#08060f'; g.fill(); g.stroke(); g.fillStyle = c; } else g.fill();
    g.textAlign = 'right'; g.fillText(`${(v.home).toFixed(v.home < 100 ? 1 : 0)} Hz`, left - 8, y);
    g.textAlign = 'left'; g.fillStyle = '#ddd3f0';
    const beat = Math.abs(v.heard);
    g.fillText(v.fixed ? 'stays' : `${v.cents >= 0 ? '+' : '−'}${Math.abs(v.cents).toFixed(0)} ct`, w - right + 8, y);
    if (v.bow) g.fillText('bow', w - right + 52, y);
    else if (v.contacts && v.levels) {
      // Same order as the material, including stretched and non-harmonic sounds.
      // Up = raised, down = lowered, full height at 12 dB.
      for (let k = 0; k < v.contacts.length; k++) {
        const size = Math.max(-1, Math.min(1, Math.log2(v.levels[k] + 1e-3) / 2)) * (row / 2 - 1);
        g.fillStyle = v.contacts[k] > 0.02 ? c : '#57417f';
        g.fillRect(w - right + 50 + k * 4, y - Math.max(0, size) - 0.5, 3, Math.abs(size) + 1);
      }
    }
    else if (!v.fixed) g.fillText(v.attending < 0 ? 'alone' : beat < 0.15 ? 'at rest' : `${beat.toFixed(1)} / s`, w - right + 52, y);
  });
  g.globalAlpha = 1;
}
