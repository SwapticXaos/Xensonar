import { bell, DEFAULTS, type Listen, type Params } from './engine';
import { Host, type Message, type View, type VoiceView } from './host';
import { BASE, SCENES, SPECTRA, TUNINGS, type Scene } from './scenes';
declare const __WORKLET__: string;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
let params: Params = { ...DEFAULTS };
let tuning = TUNINGS[0], ears = true, hold = true, scene: Scene | null = null, spectrumName = 'Harmonic', bellOn = false;

/* ---------- audio ---------- */
let ctx: AudioContext | null = null, post: (m: Message) => void = () => {}, starting: Promise<void> | null = null;
let master: GainNode | null = null;
async function boot() {
  const c = (ctx = new AudioContext({ latencyHint: 'interactive' }));
  void c.resume();
  master = c.createGain(); master.connect(c.destination);
  try {
    const url = URL.createObjectURL(new Blob([__WORKLET__], { type: 'text/javascript' }));
    await c.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(c, 'schwebwerk', { numberOfInputs: 0, outputChannelCount: [2] });
    node.port.onmessage = (e: MessageEvent<View>) => see(e.data);
    node.connect(master);
    post = (m) => node.port.postMessage(m);
  } catch {
    // Some embedded pages may not load worklets. Same engine, larger buffer, main thread.
    const host = new Host(c.sampleRate, see), node = c.createScriptProcessor(1024, 0, 2);
    node.onaudioprocess = (e) => host.render(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1));
    node.connect(master);
    (window as unknown as { keep: unknown }).keep = node;
    post = (m) => host.receive(m);
  }
  post({ do: 'set', params: live() });
}
const ready = () => (starting ??= boot()).then(() => { if (ctx!.state === 'suspended') return ctx!.resume(); });
const live = (): Params => ({ ...params, ears });
function set(p: Partial<Params>) { params = { ...params, ...p }; post({ do: 'set', params: { ...p, ears } }); show(); }

/* ---------- controls ---------- */
const PATTERNS: [string, number[]][] = [['Same', [1]], ['2 : 3', [2, 3]], ['3 : 4 : 5', [3, 4, 5]], ['1 : 2 : 4', [1, 2, 4]], ['1 : 1.618', [1, 1.618, 2.618]]];
const LISTENS: [string, Listen][] = [['Everyone', 'all'], ['Lowest note', 'lowest'], ['The recording', 'outside']];
const chips = <T,>(box: string, list: [string, T][], pick: (v: T) => void) => list.map(([name, v]) => {
  const b = document.createElement('button'); b.textContent = name; b.onclick = () => pick(v); $(box).append(b); return [b, v] as const;
});
const patternChips = chips('patterns', PATTERNS, (pattern) => set({ pattern }));
const listenChips = chips('listens', LISTENS, (listen) => { set({ listen }); if (listen === 'outside' && !outsideName) void useBell(true); });
const sceneChips = chips('scenes', SCENES.map((s) => [s.name, s] as [string, Scene]), (s) => void playScene(s));
const fmt: Record<string, (x: number) => string> = {
  decay: (x) => (x ? `${x.toFixed(1)} s` : 'sustained'), tilt: (x) => `${Math.round((2 - x) / 1.6 * 100)} %`, leash: (x) => `${x} cents`, reach: (x) => `${x} cents`,
};
const RANGES = ['decay', 'tilt', 'focus', 'width', 'pull', 'leash', 'reach', 'outside'] as const;
for (const id of [...RANGES, 'beat'] as const) $<HTMLInputElement>(id).oninput = (e) => {
  const x = +(e.target as HTMLInputElement).value;
  set({ [id]: id === 'tilt' ? +(2.4 - x).toFixed(2) : x });
};
function option(id: string, names: string[], pick: (i: number) => void) {
  const s = $<HTMLSelectElement>(id); s.append(...names.map((n, i) => new Option(n, String(i)))); s.onchange = () => pick(+s.value); return s;
}
const tuningBox = option('tuning', TUNINGS.map((t) => t.name), (i) => { tuning = TUNINGS[i]; drawStrip(); });
const spectrumBox = option('spectrum', Object.keys(SPECTRA), (i) => { spectrumName = Object.keys(SPECTRA)[i]; set({ spectrum: SPECTRA[spectrumName] }); });
$('ears').onclick = () => { ears = !ears; post({ do: 'set', params: { ears } }); show(); };
$('hold').onclick = () => { hold = !hold; if (!hold) release(); show(); };
$('stop').onclick = () => { stopAll(); $('hint').textContent = 'Stopped. Choose an example, or play on the strip.'; };
$('sync').onclick = () => set({ sync: params.sync ? 0 : 1 });
$('attend').onclick = () => set({ attend: params.attend === 'every' ? 'strongest' : 'every' });
$('bell').onclick = () => void useBell(!bellOn);
let outsideName = '';
async function useBell(on: boolean) {
  await ready(); bellOn = on; outsideName = on ? 'Bell' : '';
  post({ do: 'outside', audio: on ? bell(ctx!.sampleRate).audio : null }); show();
}
$<HTMLInputElement>('file').onchange = async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
  await ready();
  try {
    const b = await ctx!.decodeAudioData(await f.arrayBuffer()), n = Math.min(b.length, ctx!.sampleRate * 60), x = new Float32Array(n);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / b.numberOfChannels; }
    let peak = 1e-6; for (const v of x) peak = Math.max(peak, Math.abs(v)); for (let i = 0; i < n; i++) x[i] *= 1.5 / peak;
    bellOn = false; outsideName = f.name; post({ do: 'outside', audio: x }); set({ listen: 'outside' });
    $('say').textContent = b.duration > 60 ? 'Loaded. The first 60 seconds loop.' : 'Loaded and looping. Now play near its pitches.';
  } catch { $('say').textContent = 'This file could not be decoded as audio.'; }
};
function stopAll() { scene = null; release(); post({ do: 'stop' }); if (outsideName) void useBell(false); show(); }
async function playScene(s: Scene) {
  await ready(); release(); ears = true;
  tuning = TUNINGS[s.tuning]; spectrumName = s.spectrum;
  set({ ...DEFAULTS, ...s.params, spectrum: SPECTRA[s.spectrum] });
  if (s.bell || outsideName) await useBell(!!s.bell);
  tracks.clear(); scene = s; $('hint').textContent = s.hint; post({ do: 'score', events: s.events, length: s.length }); drawStrip(); show();
}
function show() {
  for (const id of RANGES) {
    const el = $<HTMLInputElement>(id), v = params[id] as number, shown = id === 'tilt' ? 2.4 - v : v;
    el.value = String(shown); const o = el.previousElementSibling?.querySelector('output'); if (o) o.textContent = (fmt[id] ?? ((x: number) => `${Math.round(x * 100)} %`))(id === 'tilt' ? v : shown);
  }
  $<HTMLInputElement>('beat').value = String(params.beat);
  $('beatOut').textContent = params.beat < 0.3 ? 'still' : `${params.beat.toFixed(1)} per second`;
  patternChips.forEach(([b, v]) => press(b, String(v) === String(params.pattern)));
  listenChips.forEach(([b, v]) => press(b, v === params.listen));
  sceneChips.forEach(([b, v]) => press(b, v === scene));
  tuningBox.value = String(TUNINGS.indexOf(tuning)); spectrumBox.value = String(Object.keys(SPECTRA).indexOf(spectrumName));
  press($('ears'), ears); $('ears').textContent = ears ? 'Ears open' : 'Ears closed';
  press($('hold'), hold); press($('sync'), params.sync > 0); press($('attend'), params.attend === 'every'); press($('bell'), bellOn);
}

/* ---------- playing ---------- */
const LOW = 82, HIGH = 1050, held = new Map<number, number>(); // id -> Hz
let ids = 1;
const snap = (hz: number) => tuning.steps ? BASE * tuning.period ** (Math.round(tuning.steps * Math.log(hz / BASE) / Math.log(tuning.period)) / tuning.steps) : hz;
async function on(id: number, hz: number) { held.set(id, hz); await ready(); if (held.has(id)) post({ do: 'on', id, hz, velocity: 0.75 }); drawStrip(); }
function off(id: number) { if (held.delete(id)) post({ do: 'off', id }); drawStrip(); }
function release() { for (const id of [...held.keys()]) off(id); }
const own = () => { if (scene) { scene = null; post({ do: 'stop' }); show(); } };
const strip = $<HTMLCanvasElement>('strip'), touches = new Map<number, number>();
const hzAt = (e: PointerEvent) => { const r = strip.getBoundingClientRect(); return LOW * (HIGH / LOW) ** Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
strip.onpointerdown = (e) => {
  e.preventDefault(); strip.focus(); own();
  const raw = hzAt(e), hz = snap(raw), near = [...held].find(([, h]) => Math.abs(1200 * Math.log2(h / raw)) < (tuning.steps ? Math.min(60, 600 / tuning.steps) : 25));
  if (hold && near) return off(near[0]);
  if (held.size >= 8) off(held.keys().next().value!);
  const id = ids++; touches.set(e.pointerId, id); strip.setPointerCapture(e.pointerId); void on(id, hz);
};
strip.onpointermove = (e) => {
  const id = touches.get(e.pointerId); if (id === undefined || !held.has(id)) return;
  const hz = snap(hzAt(e)); if (hz === held.get(id)) return;
  held.set(id, hz); post({ do: 'bend', id, hz }); drawStrip();
};
strip.onpointerup = strip.onpointercancel = (e) => { const id = touches.get(e.pointerId); touches.delete(e.pointerId); if (id !== undefined && !hold) off(id); };
// Isomorphic keyboard: one key right is a whole tone, one row up a major third, in whatever tuning is chosen.
const ROWS = [['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period'], ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'], ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'], ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0']];
const keyDown = new Map<string, number>();
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = (e.target as HTMLElement).tagName;
  if (e.code === 'Space' && !/BUTTON|SELECT|SUMMARY/.test(tag)) { e.preventDefault(); $('ears').click(); return; }
  if (tag === 'SELECT') return;
  const row = ROWS.findIndex((r) => r.includes(e.code)); if (row < 0) return;
  const n = tuning.steps || 12, p = tuning.steps ? tuning.period : 2, step = (r: number) => Math.max(1, Math.round((n * Math.log(r)) / Math.log(p)));
  const hz = BASE * p ** ((ROWS[row].indexOf(e.code) * step(9 / 8) + row * step(5 / 4)) / n);
  own();
  const same = hold && [...held].find(([, h]) => Math.abs(h - hz) < 0.01);
  if (same) return off(same[0]);
  if (held.size >= 8) off(held.keys().next().value!);
  const id = ids++; keyDown.set(e.code, id); void on(id, hz);
});
addEventListener('keyup', (e) => { const id = keyDown.get(e.code); keyDown.delete(e.code); if (id !== undefined && !hold) off(id); });
addEventListener('blur', () => { if (!hold) release(); });

/* ---------- drawing ---------- */
const INK = '#fbe8f0', DIM = 'rgba(251,232,240,.38)', FAINT = 'rgba(251,232,240,.15)', HOT = '#ff6d8a', FONT = '"Instrument Sans",system-ui,sans-serif';
function fit(c: HTMLCanvasElement) {
  const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const g = c.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
}
function drawStrip() {
  const { g, w, h } = fit(strip), x = (hz: number) => (w * Math.log(hz / LOW)) / Math.log(HIGH / LOW);
  g.font = `14px ${FONT}`; g.textBaseline = 'alphabetic';
  if (tuning.steps) for (let s = -40; s < 140; s++) {
    const hz = BASE * tuning.period ** (s / tuning.steps); if (hz < LOW || hz > HIGH) continue;
    const root = ((s % tuning.steps) + tuning.steps) % tuning.steps === 0;
    g.fillStyle = root ? INK : DIM; g.fillRect(x(hz) - (root ? 1 : 0.5), root ? 0 : 30, root ? 2 : 1, h);
    if (root) g.fillText(`${Math.round(hz)} Hz`, x(hz) + 7, 19);
  } else { g.fillStyle = DIM; g.fillText('Free pitch: drag to glide', 12, 19); }
  g.fillStyle = HOT; for (const hz of held.values()) { g.beginPath(); g.arc(x(hz), h - 26, 11, 0, 7); g.fill(); }
}
interface Track { slot: number; id: number; home: number; now: VoiceView; line: [number, number][]; swells: [number, number, number][]; last: number; gone: number; lane: number }
const tracks = new Map<string, Track>();
let clock = 0, stamp = 0, lastPulse: { t: number; pulse: number } | null = null;
const SPAN = 8;
function see(v: View) {
  clock = v.t; stamp = performance.now(); lastPulse = v;
  for (const x of v.voices) {
    const key = `${x.slot}:${x.id}`; let t = tracks.get(key);
    if (!t) tracks.set(key, (t = { slot: x.slot, id: x.id, home: x.home, now: x, line: [], swells: [], last: x.angle, gone: 0, lane: -1 }));
    if (x.attending >= 0 && x.attending === t.now.attending && Math.abs(x.heard) > 0.25 && Math.abs(t.last) < 0.3 && Math.abs(x.angle) < 0.3 && t.last * x.angle <= 0 && t.last !== x.angle) t.swells.push([v.t, x.cents, x.depth * x.level]);
    t.last = x.angle; t.now = x; t.home = x.home; t.line.push([v.t, x.cents]); t.gone = v.t;
  }
  for (const [k, t] of tracks) {
    while (t.line.length && t.line[0][0] < v.t - SPAN) t.line.shift();
    while (t.swells.length && t.swells[0][0] < v.t - SPAN) t.swells.shift();
    if (!t.line.length) tracks.delete(k);
  }
}
const score = $<HTMLCanvasElement>('score');
function draw() {
  const { g, w, h } = fit(score), small = w < 620, right = small ? 118 : 250, plot = w - right - 12;
  const t = clock + (ctx && ctx.state === 'running' && stamp ? Math.min(0.1, (performance.now() - stamp) / 1000) : 0);
  const X = (s: number) => 12 + plot * (1 - (t - s) / SPAN);
  // Lanes belong to what sounds now; ended notes finish their line in the lane of the same rank.
  const sounding = [...tracks.values()].filter((k) => clock - k.gone < 0.08 && k.now.level > 0.05).sort((a, b) => b.home - a.home);
  g.textBaseline = 'middle';
  if (!sounding.length && !tracks.size) {
    const n = 4; for (let i = 0; i < n; i++) { // resting picture: two gratings, the origin of every beat
      const y = 40 + ((h - 40) * (i + 0.5)) / n; g.strokeStyle = FAINT; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      for (let x = 0; x < w; x += 2) { const a = Math.cos(x * 0.21) + Math.cos(x * (0.21 + 0.008 * (i + 1))); g.fillStyle = `rgba(251,232,240,${0.12 + 0.2 * Math.abs(a) / 2})`; g.fillRect(x, y - a * h * 0.045, 1.4, a * h * 0.09); }
    }
    g.fillStyle = INK; g.font = `500 ${small ? 17 : 22}px ${FONT}`; g.fillText('Two pitches close together: they swell and fade.', 16, 24); return;
  }
  const lanes = Math.max(3, sounding.length), H = h / lanes, reach = Math.max(25, params.leash), Y = (i: number, c: number) => H * (i + 0.5) - (c / reach) * H * 0.4;
  const pulse = params.sync > 0 && params.beat > 0.3;
  if (pulse && lastPulse) { g.fillStyle = FAINT; const p = lastPulse.pulse + (t - lastPulse.t) * params.beat; for (let k = Math.floor(p); k > p - SPAN * params.beat; k--) { const x = X(t - (p - k) / params.beat); if (x > 12) g.fillRect(x, 0, 1.5, h); } }
  const low = sounding[sounding.length - 1];
  sounding.forEach((k, i) => (k.lane = i));
  const place = (k: Track) => Math.min(k.lane, lanes - 1);
  for (const k of tracks.values()) {
    const i = place(k), alive = sounding.includes(k); if (i < 0) continue;
    if (alive) { g.strokeStyle = DIM; g.setLineDash([3, 5]); g.lineWidth = 1; g.beginPath(); g.moveTo(12, Y(i, 0)); g.lineTo(12 + plot, Y(i, 0)); g.stroke(); g.setLineDash([]); }
    g.strokeStyle = alive ? INK : DIM; g.lineWidth = 2; g.beginPath(); k.line.forEach(([s, c], j) => (j ? g.lineTo(X(s), Y(i, c)) : g.moveTo(X(s), Y(i, c)))); g.stroke();
    g.fillStyle = HOT; for (const [s, c, d] of k.swells) { const x = X(s); if (x < 6) continue; g.globalAlpha = alive ? 1 : 0.4; g.beginPath(); g.arc(x, Y(i, c), alive ? Math.min(2.5 + Math.min(H * 0.2, 11) * Math.sqrt(Math.min(1, d)), Math.max(3, (0.42 * plot) / SPAN / Math.max(0.5, Math.abs(k.now.heard)))) : 2.5, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (!alive) continue;
    const x = 12 + plot + 12, v = k.now, hz = v.home * 2 ** (v.cents / 1200), sign = v.cents < -0.05 ? '−' : '+';
    g.fillStyle = INK; g.font = `600 ${small ? 15 : 18}px ${FONT}`; g.fillText(`${hz.toFixed(small ? 1 : 2)} Hz`, x, H * (i + 0.5) - (H > 46 ? 11 : 0));
    if (H <= 46) continue;
    g.fillStyle = 'rgba(251,232,240,.78)'; g.font = `14px ${FONT}`;
    const what = v.fixed ? 'fixed' : `${sign}${Math.abs(v.cents).toFixed(1)} cents`;
    g.fillText(small ? what : v.fixed ? 'lowest note, stays put' : v.attending < 0 ? `${what}, hears nothing close` : Math.abs(v.heard) < 0.15 ? `${what}, partial ${v.attending + 1} is still` : `${what}, partial ${v.attending + 1} beats ${Math.abs(v.heard).toFixed(1)} / s`, x, H * (i + 0.5) + 10);
    if (!small && low && k !== low && H > 74) { const lowHz = low.home * 2 ** (low.now.cents / 1200); g.fillStyle = DIM; g.fillText(`${(1200 * Math.log2(hz / lowHz)).toFixed(1)} cents above the lowest`, x, H * (i + 0.5) + 29); }
  }
}
function loop() { draw(); requestAnimationFrame(loop); }
new ResizeObserver(drawStrip).observe(strip);
document.fonts?.ready.then(drawStrip);
document.addEventListener('visibilitychange', () => { if (ctx && ctx.state === 'suspended' && !document.hidden) void ctx.resume(); });
show(); drawStrip(); loop();
Object.assign(window, { schwebwerk: { tracks, state: () => ({ params, ears, scene: scene?.name, audio: ctx?.state, clock }) } });
