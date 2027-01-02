/* SCALE-ARCHIVE-01 · the tab "Scale Archive" of the Grid Workbench: search, listen, import. */
const ARCHIVE_CSS = `
.xsa{display:grid;grid-template-columns:minmax(20rem,1.15fr) minmax(18rem,1fr);gap:16px;margin-top:16px;min-height:0;flex:1;overflow:hidden;color:#f5d0fe}
.xsa-side{display:flex;flex-direction:column;min-height:0;gap:8px;overflow:auto;padding:2px}
.xsa-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.xsa input[type=text],.xsa select{background:#0a0a0a;border:1px solid #701a75;border-radius:6px;color:#fdf4ff;padding:6px 8px;font-size:12px;min-width:0}
.xsa .xsa-search{flex:1;font-size:13px}
.xsa .xsa-num{width:4.2em}
.xsa button,.xsa a.xsa-button{border:1px solid #86198f;border-radius:6px;padding:5px 10px;color:#fae8ff;background:transparent;font-size:11px;cursor:pointer;text-decoration:none}
.xsa button:hover,.xsa a.xsa-button:hover{background:#4a044e66}
.xsa button:disabled{opacity:.45;cursor:default}
.xsa .xsa-main{background:#86198f;border-color:#d946ef;font-weight:600}
.xsa :focus-visible{outline:2px solid #e879f9;outline-offset:1px}
.xsa-list{position:relative;flex:1;min-height:200px;overflow-y:auto;border:1px solid #4a044e;border-radius:8px}
.xsa .xsa-item{position:absolute;left:0;right:0;height:44px;border:0;border-bottom:1px solid #262626;border-radius:0;text-align:left;padding:5px 10px;overflow:hidden}
.xsa .xsa-item[aria-pressed=true]{background:#4a044ea0}
.xsa-item b,.xsa-item span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xsa-item b{font-size:12px;color:#fdf4ff}.xsa-item span{font-size:11px;color:#a3a3a3}
.xsa-item i{float:right;font-style:normal;font-size:11px;color:#f0abfc;margin-left:8px}
.xsa-box{border:1px solid #4a044e;border-radius:8px;padding:10px;background:#2e06341f;font-size:12px;line-height:1.5}
.xsa-box.over{border-color:#e879f9;background:#4a044e66}
.xsa-box h4{font-size:15px;font-weight:600;color:#fdf4ff;overflow-wrap:anywhere}
.xsa-note{color:#d4d4d4;font-size:11px}
.xsa-ruler{position:relative;height:38px;border-bottom:1px solid #86198f;margin:12px 4px 10px}
.xsa-ruler u{position:absolute;bottom:0;width:1px;height:22px;background:#e879f9}
.xsa-ruler u.root{height:34px;background:#67e8f9}
.xsa-ruler u.on{width:3px;margin-left:-1px;height:36px;background:#fde047}
.xsa-tones{display:flex;flex-wrap:wrap;gap:4px;max-height:210px;overflow-y:auto}
.xsa .xsa-tones button{padding:3px 7px;font-variant-numeric:tabular-nums}
.xsa .xsa-tones button.on{background:#fde047;color:#1c1917}
@media(max-width:800px){.xsa{grid-template-columns:1fr;overflow-y:auto}.xsa-side{overflow:visible}.xsa-list{min-height:300px;max-height:300px}}`;
const ROW_HEIGHT = 44;

/** Plays a scale with a plain tone of its own; the grid of the Live Room stays as it is. */
const scalePlayer = (() => {
  /** @type {{ out: GainNode; voices: OscillatorNode[]; timer: any } | null} */
  let playing = null, turn = 0;
  function stop() {
    turn++;
    if (!playing) return;
    const { out, voices, timer } = playing, now = out.context.currentTime;
    playing = null; clearInterval(timer);
    out.gain.cancelScheduledValues(now); out.gain.setTargetAtTime(0, now, 0.015);
    for (const v of voices) try { v.stop(now + 0.12); } catch {}
    setTimeout(() => out.disconnect(), 250);
  }
  /** `cents` one after the other, `each` seconds long. `hold`: 1/1 sounds below them. */
  async function play(/** @type {number[]} */ cents, /** @type {number} */ each, /** @type {boolean} */ hold, /** @type {(i: number) => void} */ at) {
    stop();
    const mine = turn, bridge = __xenMultitrackBridge.current;
    if (!bridge) throw Error('Audio is not ready yet.');
    const /** @type {AudioContext} */ ctx = await bridge.ensureAudioReady();
    if (mine !== turn) return;
    const out = ctx.createGain(), /** @type {OscillatorNode[]} */ voices = [], start = ctx.currentTime + 0.05;
    out.gain.value = 0.22; out.connect(bridge.getMasterInput(ctx));
    let root = Number(__NodalBallGrid.params()?.gridBase) || 220;
    while (root > 330) root /= 2;
    while (root < 165) root *= 2;
    // a scale over many octaves starts lower, so that its top can still be heard
    const top = 2 ** (Math.max(...cents) / 1200);
    while (root * top > 5000 && root > 50) root /= 2;
    const voice = (/** @type {number} */ hz, /** @type {number} */ from, /** @type {number} */ length, /** @type {number} */ level, /** @type {number} */ fall) => {
      if (!(hz < ctx.sampleRate / 2.2)) return;
      const osc = ctx.createOscillator(), env = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = hz;
      env.gain.setValueAtTime(0, from); env.gain.linearRampToValueAtTime(level, from + 0.012); env.gain.setTargetAtTime(0, from + length * 0.55, fall);
      osc.connect(env).connect(out); osc.start(from); osc.stop(from + length + fall * 6); osc.onended = () => env.disconnect(); voices.push(osc);
    };
    cents.forEach((c, i) => voice(root * 2 ** (c / 1200), start + i * each, each, 1, Math.min(0.12, each * 0.6)));
    if (hold) voice(root, start, each * cents.length, 0.6, 0.15);
    let shown = -1;
    const timer = setInterval(() => {
      const i = Math.floor((ctx.currentTime - start) / each);
      if (i >= cents.length) { clearInterval(timer); playing = null; setTimeout(() => out.disconnect(), 1200); at(-1); } else if (i !== shown && i >= 0) { shown = i; at(i); }
    }, 30);
    playing = { out, voices, timer };
  }
  return { play, stop };
})();

/** Names of the grids in the library that came from a Scala file → their ids. */
function importedScales() {
  const map = new Map();
  for (const t of FJ()) map.set(t.label + '\n' + t.description, t.id);
  return map;
}
const importedKey = (/** @type {import('../ts/live/scaleArchive').ArchiveRow} */ s) => s.name.slice(0, 60).trim() + '\nScala · ' + (s.description || s.name) + ' · ' + pitchCents(s.pitches.split(' ').pop() ?? '').toFixed(1) + 'c';
const isImported = (/** @type {Map<string, string>} */ library, /** @type {import('../ts/live/scaleArchive').ArchiveScale} */ s) => [s.written, s.folded].some((row) => row && library.has(importedKey(row)));
const starterScales = starterRows().map((r) => describeScale(r, 'starter'));
/** Kept while the page is open: opening the tab again costs nothing. @type {import('../ts/live/scaleArchive').ArchiveScale[] | null} */
let archiveScales = null;
/** Loading goes on when the window is closed; a window opened meanwhile waits for it. @type {Promise<void> | null} */
let archiveWork = null;
/** Where the list was when the window closed: "Use now" closes it, and the next scale is often a neighbour. */
const left = { filter: /** @type {import('../ts/live/scaleArchive').ScaleFilter} */ ({ text: '', source: '', period: '', just: false, from: '', to: '', sort: 'name' }), selected: '', form: /** @type {'' | 'folded' | 'written'} */ (''), top: 0 };

function ScaleArchivePanel(/** @type {import('../ts/live/scaleArchive').ScaleArchivePanelProps} */ { onImported, onUse, onClose, live }) {
  const [archive, setArchive] = P.useState(archiveScales), [message, setMessage] = P.useState(''), [busy, setBusy] = P.useState(false), [over, setOver] = P.useState(false);
  const [filter, setFilter] = P.useState(left.filter);
  const [selected, setSelected] = P.useState(left.selected), [top, setTop] = P.useState(left.top), [view, setView] = P.useState(500), [active, setActive] = P.useState(-1), [hold, setHold] = P.useState(true);
  const [form, setForm] = P.useState(left.form), [library, setLibrary] = P.useState(importedScales);
  const listRef = P.useRef(/** @type {HTMLDivElement | null} */ (null)), fileRef = P.useRef(/** @type {HTMLInputElement | null} */ (null));
  const fail = (/** @type {unknown} */ error) => setMessage(error instanceof Error ? error.message : String(error));
  const keep = (/** @type {import('../ts/live/scaleArchive').ArchiveRow[]} */ rows) => { archiveScales = rows.map((r) => describeScale(r, 'archive')); setArchive(archiveScales); };
  P.useEffect(() => {
    let open = true;
    const show = async () => {
      if (archiveWork) { setBusy(true); setMessage('Loading the archive…'); await archiveWork; if (open) { setBusy(false); setMessage(''); } }
      if (!open) return;
      if (archiveScales) { setArchive(archiveScales); return; }
      const saved = await readArchive();
      if (open && !archiveScales) keep(saved ? archiveRows(saved.text) : []);
    };
    show().catch((error) => { if (open) { setArchive([]); fail(error); } });
    return () => { open = false; scalePlayer.stop(); };
  }, []);
  P.useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const watch = __xenObserveResize(list, () => setView(list.clientHeight));
    return () => watch.disconnect();
  }, []);
  const all = P.useMemo(() => [...starterScales, ...(archive ?? [])], [archive]), found = P.useMemo(() => findScales(all, filter), [all, filter]);
  const change = (/** @type {Partial<import('../ts/live/scaleArchive').ScaleFilter>} */ next) => { setFilter({ ...filter, ...next }); setTop(0); if (listRef.current) listRef.current.scrollTop = 0; };
  const scale = all.find((s) => s.key === selected) ?? null;
  const choose = (/** @type {string} */ key) => { scalePlayer.stop(); setActive(-1); setForm(''); setSelected(key); };
  /** @param {() => Promise<void>} job */
  const work = (job) => {
    const mine = job().finally(() => { if (archiveWork === mine) archiveWork = null; });
    archiveWork = mine;
    return mine;
  };
  const load = async (/** @type {File[]} */ files) => {
    if (files.length && !busy) await work(() => add(files));
  };
  const add = async (/** @type {File[]} */ files) => {
    setBusy(true); setMessage('Reading…');
    try {
      const { added, skipped, rows } = await addToArchive(files);
      keep(rows);
      setMessage(added + (added === 1 ? ' scale' : ' scales') + ' loaded. They stay in this browser.' + (skipped.length ? ' Not readable: ' + skipped.slice(0, 5).join(', ') + (skipped.length > 5 ? ' and ' + (skipped.length - 5) + ' more' : '') + '.' : ''));
    } catch (error) { fail(error); }
    setBusy(false);
  };
  const fetchAll = () => work(async () => {
    setBusy(true); setMessage('Loading the archive…');
    let /** @type {File | null} */ file = null;
    try { file = await fetchArchive(); } catch (error) { fail(error); }
    setBusy(false);
    if (file) await add([file]);
  });
  const remove = async () => {
    if (!window.confirm('Remove the loaded archive from this browser? Grids you have imported stay in your library.')) return;
    try { await clearArchive(); keep([]); setMessage('Archive removed.'); } catch (error) { fail(error); }
  };
  P.useEffect(() => { if (archive) Object.assign(left, { filter, selected, form, top }); }, [archive, filter, selected, form, top]);
  // the list has its full height only when the archive is there
  P.useEffect(() => { if (archive && listRef.current) listRef.current.scrollTop = left.top; }, [!archive]);
  const importScale = (/** @type {import('../ts/live/scaleArchive').ArchiveRow} */ s) => {
    try {
      const { id } = __xenScalaImport(scaleFile(s), s.name);
      onImported(id); setLibrary(importedScales()); setMessage(s.name + ' is in your Tuning Library now.');
      return id;
    } catch (error) { fail(error); return null; }
  };
  const useScale = (/** @type {import('../ts/live/scaleArchive').ArchiveRow} */ row) => {
    const id = library.get(importedKey(row)) ?? importScale(row);
    if (!id) return; // the reason is in the message line
    onUse(id);
    if (live) __NodalBallGrid.changeMode('chromatic');
    onClose();
  };
  const listen = (/** @type {number[]} */ cents, /** @type {number} */ each, /** @type {boolean} */ root, /** @type {(i: number) => number} */ mark) =>
    scalePlayer.play(cents, each, root, (i) => setActive(i < 0 ? -1 : mark(i))).catch(fail);

  const shownForm = (/** @type {import('../ts/live/scaleArchive').ArchiveScale} */ s) => (form ? s[form] : null) ?? (s.foldFirst ? s.folded : s.written) ?? s.folded;
  const eachTone = (/** @type {number} */ count) => (count <= 24 ? 0.3 : count <= 60 ? 0.18 : 0.09);
  // Arrow keys walk through the list from anywhere in the tab, Enter plays. The workbench stops keys before they get here, so this listens first.
  const keys = P.useRef(/** @type {(e: KeyboardEvent) => void} */ (() => {}));
  keys.current = (e) => {
    const target = /** @type {HTMLElement | null} */ (e.target), tag = target?.tagName, box = listRef.current;
    if (e.ctrlKey || e.metaKey || e.altKey || tag === 'SELECT' || !box) return;
    const typing = tag === 'INPUT', now = found.findIndex((s) => s.key === selected), page = Math.max(1, Math.floor(box.clientHeight / ROW_HEIGHT) - 1);
    const to = e.key === 'ArrowDown' ? now + 1 : e.key === 'ArrowUp' ? (now < 0 ? 0 : now - 1) : e.key === 'PageDown' ? now + page : e.key === 'PageUp' ? now - page : typing ? NaN : e.key === 'Home' ? 0 : e.key === 'End' ? found.length - 1 : NaN;
    if (Number.isNaN(to)) {
      if (e.key !== 'Enter' || !scale || scale.problem || (tag === 'BUTTON' && !target?.classList.contains('xsa-item')) || tag === 'A') return;
      e.preventDefault(); e.stopPropagation();
      const row = shownForm(scale);
      if (!row || e.repeat) return;
      const q = __xenScalaParse(scaleFile(row), row.name), tones = [...q.stepCents, q.periodCents];
      void listen(tones, eachTone(tones.length), hold, (i) => i);
      return;
    }
    e.preventDefault(); e.stopPropagation();
    const i = Math.max(0, Math.min(found.length - 1, to));
    if (!found[i]) return;
    if (!typing) box.focus({ preventScroll: true });
    if (i !== now) choose(found[i].key);
    if (i * ROW_HEIGHT < box.scrollTop) box.scrollTop = i * ROW_HEIGHT;
    else if ((i + 1) * ROW_HEIGHT > box.scrollTop + box.clientHeight) box.scrollTop = (i + 1) * ROW_HEIGHT - box.clientHeight;
  };
  P.useEffect(() => {
    const listener = (/** @type {KeyboardEvent} */ e) => keys.current(e);
    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  }, []);

  const field = (/** @type {'text' | 'from' | 'to'} */ key, /** @type {string} */ label, /** @type {string} */ className) =>
    u.jsx('input', { type: 'text', className, 'aria-label': label, placeholder: label, inputMode: key === 'text' ? undefined : 'numeric', value: filter[key], onChange: (/** @type {any} */ e) => change({ [key]: e.target.value }) });
  const select = (/** @type {'source' | 'period' | 'sort'} */ key, /** @type {string} */ label, /** @type {[string, string][]} */ options) =>
    u.jsx('select', { 'aria-label': label, value: filter[key], onChange: (/** @type {any} */ e) => change({ [key]: e.target.value }), children: options.map(([value, text]) => u.jsx('option', { value, children: text }, value)) });

  const first = Math.max(0, Math.floor(top / ROW_HEIGHT) - 4), shown = found.slice(first, first + Math.ceil(view / ROW_HEIGHT) + 8);
  const list = u.jsxs('div', {
    className: 'xsa-side',
    children: [
      u.jsxs('div', { className: 'xsa-row', children: [field('text', 'Search name or description', 'xsa-search'), select('source', 'Collection', [['', 'All'], ['starter', 'Starter set'], ['archive', 'Loaded archive']])] }),
      u.jsxs('div', {
        className: 'xsa-row',
        children: [
          u.jsx('span', { children: 'Tones' }), field('from', 'from', 'xsa-num'), field('to', 'to', 'xsa-num'),
          select('period', 'Period', [['', 'Any period'], ['octave', 'Octave'], ['tritave', 'Tritave'], ['other', 'Other period']]),
          u.jsx('button', { type: 'button', 'aria-pressed': filter.just, className: filter.just ? 'xsa-main' : '', title: 'Only scales whose pitches are all ratios', onClick: () => change({ just: !filter.just }), children: 'Ratios only' }),
          select('sort', 'Order', [['name', 'By name'], ['tones', 'By tones']])
        ]
      }),
      u.jsx('div', { className: 'xsa-note', role: 'status', children: found.length.toLocaleString('en') + ' of ' + all.length.toLocaleString('en') + ' scales · ' + (archive ? '↑ ↓ choose, Enter plays' : 'reading the loaded archive…') }),
      u.jsx('div', {
        ref: listRef, className: 'xsa-list', tabIndex: -1, 'aria-label': 'Scales', onScroll: (/** @type {any} */ e) => setTop(e.currentTarget.scrollTop), onWheelCapture: (/** @type {any} */ e) => e.stopPropagation(),
        children: u.jsx('div', {
          style: { height: found.length * ROW_HEIGHT },
          children: shown.map((s, i) => u.jsxs('button', {
            type: 'button', className: 'xsa-item', style: { top: (first + i) * ROW_HEIGHT }, 'aria-pressed': s.key === selected, title: s.description, onClick: () => choose(s.key),
            children: [u.jsx('i', { children: (isImported(library, s) ? '✓ ' : '') + s.tones + ' tones' }), u.jsx('b', { children: s.name }), u.jsx('span', { children: s.description || '—' })]
          }, s.key))
        })
      })
    ]
  });

  const dropBox = u.jsxs('div', {
    className: 'xsa-box' + (over ? ' over' : ''),
    children: [
      archive?.length
        ? u.jsxs('div', { className: 'xsa-row', children: [
          u.jsx('span', { style: { flex: 1 }, children: archive.length.toLocaleString('en') + ' scales loaded' }),
          u.jsx('button', { type: 'button', disabled: busy, onClick: () => fileRef.current?.click(), children: 'Add files…' }),
          u.jsx('button', { type: 'button', disabled: busy, onClick: remove, children: 'Remove' })] })
        : !archive ? u.jsx('div', { className: 'xsa-row', children: busy ? 'Loading the archive…' : 'Looking for your loaded archive…' })
        : u.jsxs(u.Fragment, { children: [
          u.jsx('b', { children: 'More than 5,000 scales: the Scala archive' }),
          u.jsx('p', { children: 'Collected by Manuel Op de Coul, published by the Huygens-Fokker Foundation. Loaded once (1.7 MB), it stays in this browser and works offline. Scala files of your own can be dropped here too.' }),
          u.jsxs('div', { className: 'xsa-row', style: { marginTop: 8 }, children: [
            u.jsx('button', { type: 'button', className: 'xsa-main', disabled: busy, onClick: fetchAll, children: 'Load archive' }),
            u.jsx('button', { type: 'button', disabled: busy, onClick: () => fileRef.current?.click(), children: 'Choose file…' }),
            u.jsx('a', { className: 'xsa-button', href: ARCHIVE_PAGE, target: '_blank', rel: 'noopener noreferrer', children: 'Its page' })] })] }),
      u.jsx('input', { ref: fileRef, type: 'file', multiple: true, accept: '.zip,.scl', 'aria-label': 'Scale files', style: { display: 'none' }, onChange: (/** @type {any} */ e) => { const files = [...e.target.files]; e.target.value = ''; void load(files); } })
    ]
  });

  const detail = () => {
    if (!scale) return u.jsx('div', { className: 'xsa-box xsa-note', children: 'Choose a scale to see and hear it.' });
    if (scale.problem) return u.jsxs('div', { className: 'xsa-box', children: [u.jsx('h4', { children: scale.name }), u.jsx('p', { children: scale.description }), u.jsx('p', { className: 'xsa-note', children: 'It cannot become a grid: ' + scale.problem })] });
    const row = /** @type {import('../ts/live/scaleArchive').ArchiveRow} */ (shownForm(scale)), isFolded = row === scale.folded;
    const q = __xenScalaParse(scaleFile(row), row.name), tones = [...q.stepCents, q.periodCents], last = row.pitches.split(' ').pop() ?? '', owned = library.get(importedKey(row));
    const ratioOf = (/** @type {number} */ c, /** @type {number} */ i) => (i === 0 ? '1/1' : i === tones.length - 1 ? (last.includes('.') ? '' : last) : q.stepRatios[(Math.round(c * 10) / 10).toFixed(1)] ?? '');
    const each = eachTone(tones.length), formButton = (/** @type {'folded' | 'written'} */ value, /** @type {string} */ label, /** @type {string} */ title) =>
      u.jsx('button', { type: 'button', title, 'aria-pressed': isFolded === (value === 'folded'), className: isFolded === (value === 'folded') ? 'xsa-main' : '', onClick: () => { scalePlayer.stop(); setActive(-1); setForm(value); }, children: label });
    return u.jsxs('div', {
      className: 'xsa-box',
      children: [
        u.jsx('h4', { children: scale.name }), u.jsx('p', { children: scale.description }),
        u.jsx('p', { className: 'xsa-note', children: q.stepCents.length + ' tones · period ' + q.periodCents.toFixed(1) + ' cents' + (scale.just ? ' · ratios' : '') + (q.ignored > 0 ? ' · ' + q.ignored + (q.ignored === 1 ? ' pitch' : ' pitches') + ' outside the period or doubled, left out' : '') }),
        scale.folded && scale.written ? u.jsxs('div', { className: 'xsa-row', style: { marginTop: 6 }, children: [
          formButton('folded', row.name.endsWith('period') || scale.folded.name.endsWith('period') ? 'In one period' : 'In one octave', 'Every tone is moved into the same octave: all of them are on the grid'),
          formButton('written', 'As written', 'The pitches of the file, in their own octaves')] }) : null,
        scale.folded && !isFolded && q.periodCents > GRID_SPAN_CENTS + 60 ? u.jsx('p', { className: 'xsa-note', children: 'Spans ' + (q.periodCents / 1200).toFixed(1) + ' octaves. The Live Room shows three at a time, so only a part of it will be on the grid.' }) : null,
        u.jsx('div', { className: 'xsa-ruler', 'aria-hidden': true, children: tones.map((c, i) => u.jsx('u', { className: i === active ? 'on' : i % (tones.length - 1) === 0 ? 'root' : '', style: { left: 100 * c / q.periodCents + '%' } }, i)) }),
        u.jsxs('div', {
          className: 'xsa-row',
          children: [
            active >= 0
              ? u.jsx('button', { type: 'button', onClick: () => { scalePlayer.stop(); setActive(-1); }, children: '■ Stop' })
              : u.jsx('button', { type: 'button', onClick: () => listen(tones, each, hold, (i) => i), children: '▶ Listen' }),
            u.jsx('button', { type: 'button', 'aria-pressed': hold, className: hold ? 'xsa-main' : '', title: 'The root sounds below every tone', onClick: () => setHold(!hold), children: 'With root' }),
            u.jsx('span', { style: { flex: 1 } }),
            u.jsx('button', { type: 'button', disabled: !!owned, title: owned ? 'Already in your Tuning Library' : 'Only save it in your Tuning Library; the grid stays as it is', onClick: () => importScale(row), children: owned ? '✓ Imported' : 'Import' }),
            u.jsx('button', { type: 'button', className: 'xsa-main', title: 'Import it, make it the grid and close this window', onClick: () => useScale(row), children: 'Use now' })
          ]
        }),
        u.jsx('div', {
          className: 'xsa-tones', style: { marginTop: 10 }, onWheelCapture: (/** @type {any} */ e) => e.stopPropagation(),
          children: tones.map((c, i) => u.jsx('button', { type: 'button', className: i === active ? 'on' : '', title: c.toFixed(3) + ' cents. Click to hear it.', onClick: () => listen([c], 0.8, hold && i > 0, () => i), children: [ratioOf(c, i), c.toFixed(1)].filter(Boolean).join(' · ') }, i))
        }),
        u.jsx('p', { className: 'xsa-note', style: { marginTop: 8 }, children: owned ? 'In your Tuning Library.' : 'As a grid, tones are kept to 0.1 cent.' })
      ]
    });
  };
  return u.jsxs('div', {
    className: 'xsa', 'data-xen-scale-archive': true,
    onDragOver: (/** @type {any} */ e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.stopPropagation(); setOver(true); } },
    onDragLeave: () => setOver(false),
    onDrop: (/** @type {any} */ e) => { setOver(false); if (e.dataTransfer.files.length) { e.preventDefault(); e.stopPropagation(); void load([...e.dataTransfer.files]); } },
    children: [
      u.jsx('style', { children: ARCHIVE_CSS }), list,
      u.jsxs('div', { className: 'xsa-side', children: [message ? u.jsx('div', { className: 'xsa-box', role: 'status', children: message }) : null, detail(), dropBox] })
    ]
  });
}
