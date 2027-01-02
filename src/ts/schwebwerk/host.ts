/** One audio node for the three hands of the Live Room. Nothing exists before the first Schwebwerk sound is chosen. */
import { engineModule, PARTIALS, type Params, type VoiceView } from './engine';
import { LOOPS } from './simd';
import { wasmFromText } from '../core/wasmModule';
import { particleField, type Particles } from './particleField';
import * as sounds from './sounds';

export type Lane = 'wave' | 'keyboard' | 'particle';
export const LANES: readonly Lane[] = ['wave', 'keyboard', 'particle'];
type WorkletCommand =
  | { t: 'set'; hand: number; params: Partial<Params> }
  | { t: 'on'; id: number; hz: number; vel: number; hand: number; gate: number }
  | { t: 'off'; id: number; fast: boolean }
  | { t: 'bend'; id: number; hz: number }
  | { t: 'motion'; hand: number; x: number }
  | { t: 'tint'; hand: number; wire: number; shine: number }
  | { t: 'alloff'; hand: number; fast: boolean }
  | { t: 'watch'; on: boolean }
  | { t: 'ground'; lines: number[] }
  | { t: 'field'; weights: Float32Array }
  | { t: 'dispose' };
type WorkletReport = VoiceView[] | Float32Array | 'track' | 'rest';

interface Cursor {
  particles?(): Particles;
  hz(): number; focusHz?(): number; snap?(): boolean; octave?(): boolean; laneOct?(lane: Lane): number; laneVolume?(lane: Lane): number; expression?(): number;
  arrows?(): { up?: boolean; down?: boolean } | null;
  grad?(): { x: number; width: number; tOn: boolean; tMode: string };
  tint?(): Tint;
}
/** The two poles of the Live Room's Timbre Gradient at one X position, each 0..1. Both 0 = off. */
interface Tint { wire: number; shine: number }
interface Request {
  lane?: Lane; keyId?: string; id: string; hz: number; velocity?: number; rawVelocity?: number; macro?: number | null; tint?: Tint | null;
  pointer?: boolean; isPreview?: boolean; isHoldPulse?: boolean; holdIntervalMs?: number; gateMs?: number;
}
declare const __xenMultitrackBridge: { current: { ensureAudioReady(): Promise<AudioContext>; getMasterInput(c: AudioContext): AudioNode } | null };
interface LaneTap { kind: string; family?: string; node: AudioNode }
declare const __XenLoopRec: {
  kindTaps(c: AudioContext): LaneTap[];
  watchKindTaps(c: AudioContext, fn: (tap: LaneTap) => void): () => void;
};
declare const __XenLiveLane: { input(c: AudioContext, lane: Lane, to: AudioNode, family: string): AudioNode };
declare const __XenPsyLab: { law(on: boolean, mode: string, x: number): number };
declare const __NodalBallGrid: { params(): { gridBase?: number } | undefined; lines(): readonly { freq: number }[] };
declare function __xenAddWorkletModule(c: BaseAudioContext, code: string): Promise<unknown>;
declare function __xenHoldF(): number;

/** Source of the audio thread: the engine's own text plus this shell. */
function shell(M: ReturnType<typeof engineModule>) {
  const W = globalThis as unknown as { sampleRate: number; AudioWorkletProcessor: new () => { port: MessagePort }; registerProcessor(n: string, c: unknown): void };
  W.registerProcessor('xen-schwebwerk-v1', class extends W.AudioWorkletProcessor {
    engine = new M.Engine(W.sampleRate);
    outs: Float32Array[] = new Array(M.HANDS * 2);
    wornOut = new Float32Array(this.engine.worn.length);
    /** Built a little after the engine, so that no block has to pay for both. */
    rehearsal: InstanceType<typeof M.Rehearsal> | null = null;
    turn = 0;
    tracking = false;
    alive = true; watch = false; wait = 0; map = 0; sentIdle = false;
    constructor() { super(); this.port.onmessage = (e: MessageEvent<WorkletCommand | null | undefined>) => this.receive(e.data); }
    post(report: WorkletReport) { this.port.postMessage(report); }
    receive(m: WorkletCommand | null | undefined) {
      if (m == null) return;
      const e = this.engine;
      if (m.t === 'on') e.noteOn(m.id, m.hz, m.vel, m.hand, m.gate);
      else if (m.t === 'off') e.noteOff(m.id, m.fast);
      else if (m.t === 'bend') e.bend(m.id, m.hz);
      else if (m.t === 'motion') e.hands[m.hand].motion = m.x;
      else if (m.t === 'tint') { e.hands[m.hand].wire = m.wire; e.hands[m.hand].shine = m.shine; }
      else if (m.t === 'set') e.set(m.params, m.hand);
      else if (m.t === 'alloff') e.allOff(m.hand, m.fast);
      else if (m.t === 'field') e.setField(m.weights);
      else if (m.t === 'ground') e.setGround(m.lines);
      else if (m.t === 'watch') { this.watch = m.on; this.wait = this.map = 0; this.sentIdle = false; }
      else if (m.t === 'dispose') this.alive = false;
      else m satisfies never;
    }
    /** One block of the rehearsal per call until all is fast (about four seconds). Beside sounding voices (particles may never pause)
        only every fourth call. Afterwards one now and then in silence: the browser also forgets what was not used for a while. */
    rehearse(sounding: boolean) {
      if (++this.turn < 8) return;
      if (!this.rehearsal) this.rehearsal = new M.Rehearsal(W.sampleRate);
      else if (this.rehearsal.done ? !sounding && this.turn % 128 === 0 : !sounding || this.turn % 4 === 0) this.rehearsal.step();
    }
    process(inputs: Float32Array[][], out: Float32Array[][]) {
      if (this.alive && !this.engine.idle) {
        for (let h = 0; h < M.HANDS; h++) { this.outs[h * 2] = out[h][0]; this.outs[h * 2 + 1] = out[h][1]; }
        this.engine.renderHands(this.outs, 0, out[0][0].length, inputs);
        if (!this.rehearsal?.done) this.rehearse(true);
      }
      else if (this.alive) { this.engine.advanceSilence(out[0][0].length); this.rehearse(false); }
      const wave = this.engine.hands[0].params;
      let active = false;
      if (!this.engine.idle && !wave.bow && wave.imprint && wave.particles && (wave.listen === 'all' || wave.listen === 'other')) {
        for (let i = 0; i < M.VOICES; i++) {
          const v = this.engine.voices[i];
          if (!v.quiet && v.hand === 0) { active = true; break; }
        }
      }
      if (this.tracking !== active) { this.tracking = active; this.post(active ? 'track' : 'rest'); }
      if (this.watch) {
        const idle = this.engine.idle;
        if (idle ? !this.sentIdle : (this.wait -= out[0][0].length) <= 0) {
          this.wait = idle ? 0 : W.sampleRate / 20;
          this.post(this.engine.view());
        }
        if (!idle && (this.map -= out[0][0].length) <= 0) {
          this.map = W.sampleRate / 2;
          this.wornOut.set(this.engine.worn);
          this.post(this.wornOut);
        }
        this.sentIdle = idle;
      }
      return this.alive;
    }
  });
}
export const workletCode = () => `(${shell.toString()})((${engineModule.toString()})((${wasmFromText.toString()})(${JSON.stringify(LOOPS)})));`;

const loaded = new WeakMap<BaseAudioContext, Promise<unknown>>();
function loadModule(ctx: BaseAudioContext) {
  let job = loaded.get(ctx);
  if (!job) { job = __xenAddWorkletModule(ctx, workletCode()); loaded.set(ctx, job); job.catch(() => loaded.delete(ctx)); }
  return job;
}

/* ---------- node ---------- */
let node: AudioWorkletNode | null = null, gains: GainNode[] = [], ctx: AudioContext | null = null, starting: Promise<void> | null = null;
let epoch = 0, queue: Extract<WorkletCommand, { t: 'on' }>[] = [], watcher: ((v: VoiceView[]) => void) | null = null;
/** Long memory of the landscape as the audio thread last reported it, while the editor is open. */
export let worn: Float32Array | null = null;
const chosen: (string | null)[] = [null, null, null], motion = [0, 0, 0], tints: Tint[] = LANES.map(() => ({ wire: 0, shine: 0 })), gain = [1, 1, 1];
const NOMINAL_VOL: readonly number[] = [0.3, 0.3, 0.165];
const laneScale = [1, 1, 1];
let volumeListener: (() => void) | null = null;
export function onVolume(fn: (() => void) | null) { volumeListener = fn; }
function volumeScale(hand: number): number {
  if (!cursor?.laneVolume) return 1;
  const v = cursor.laneVolume(LANES[hand]);
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1;
  return Math.max(0, Math.min(1, v)) / NOMINAL_VOL[hand];
}
export function laneVolume(lane: Lane): number {
  const h = LANES.indexOf(lane);
  return h < 0 ? 1 : volumeScale(h);
}
export function syncVolumes() {
  let changed = false;
  for (let h = 0; h < 3; h++) {
    const next = volumeScale(h);
    if (next !== laneScale[h]) {
      laneScale[h] = next;
      changed = true;
      if (node && chosen[h]) { const m = setMessage(h); if (m) send(m); }
    }
  }
  if (changed) volumeListener?.();
}

const anchor = () => { try { const x = Number(__NodalBallGrid.params()?.gridBase); return x > 0 ? x : 440; } catch { return 440; } };
function setMessage(hand: number): Extract<WorkletCommand, { t: 'set' }> | null {
  const id = chosen[hand], s = id && sounds.current(id);
  if (!s) return null;
  const params = sounds.toEngine(s.params, anchor());
  const scale = volumeScale(hand);
  laneScale[hand] = scale;
  params.audible = scale;
  return { t: 'set', hand, params };
}
/** The lines of the grid are the relief every voice finds, even before anything was played. The grid hands out the same array until it changes. */
let sentLines: unknown = null;
function sendGround() {
  try {
    const lines = __NodalBallGrid.lines();
    if (!node || lines === sentLines) return;
    sentLines = lines;
    send({ t: 'ground', lines: lines.map((l) => l.freq) });
  } catch { /* no grid yet */ }
}
// Read the actual lane taps, including ones created after the worklet. Never
// route the output of this worklet back into either of its own inputs.
let disconnectPeers: (() => void) | null = null;
function listenToRoom(n: AudioWorkletNode, c: AudioContext) {
  if (typeof __XenLoopRec === 'undefined') return () => {};
  const used = new Set<AudioNode>();
  const attach = ({ kind, family, node: source }: LaneTap) => {
    if (family === 'schwebwerk' || used.has(source) || (kind !== 'keyboard' && kind !== 'particle')) return;
    source.connect(n, 0, kind === 'keyboard' ? 0 : 1);
    used.add(source);
  };
  const stop = __XenLoopRec.watchKindTaps(c, attach);
  for (const tap of __XenLoopRec.kindTaps(c)) attach(tap);
  return () => {
    stop();
    for (const source of used) try { source.disconnect(n); } catch { /* context already closed */ }
    used.clear();
  };
}

const weights = new Float32Array(PARTIALS);
let fieldFrame = 0, fieldAt = -Infinity;
function trackField(now: number) {
  if (!node) return;
  if (now - fieldAt >= 1000 / 30 - 1) {
    fieldAt = now;
    particleField(weights, cursor?.particles?.(), now);
    post(node, { t: 'field', weights });
  }
  fieldFrame = requestAnimationFrame(trackField);
}
function stopField() {
  cancelAnimationFrame(fieldFrame);
  fieldFrame = 0; fieldAt = -Infinity;
}
function post(n: AudioWorkletNode, m: WorkletCommand) { n.port.postMessage(m); }
function send(m: WorkletCommand) {
  if (node) {
    if (m.t === 'set' && m.hand === 0 && ctx) {
      const q = m.params;
      const active = !q.bow && (q.listen === 'all' || q.listen === 'other') && (q.keys || q.particles);
      if (active) disconnectPeers ??= listenToRoom(node, ctx);
      else { disconnectPeers?.(); disconnectPeers = null; }
    }
    post(node, m);
  }
  else if (m.t === 'on') {
    queue.push(m);
    if (queue.length > 64) queue.shift();
    void ensure().catch(() => {});
  } else if (m.t === 'off') queue = queue.filter(n => n.id !== m.id);
  else if (m.t === 'bend') { for (const n of queue) if (n.id === m.id) n.hz = m.hz; }
}
async function ensure() {
  if (node) return;
  if (starting) return starting;
  const mine = epoch;
  const job = starting = (async () => {
    const bridge = __xenMultitrackBridge.current;
    if (!bridge) throw Error('The audio bridge is not ready: open the Live Room once.');
    const c = await bridge.ensureAudioReady();
    await loadModule(c);
    if (mine !== epoch) return;
    const n = new AudioWorkletNode(c, 'xen-schwebwerk-v1', { numberOfInputs: 2, channelCount: 1, channelCountMode: 'explicit', numberOfOutputs: 3, outputChannelCount: [2, 2, 2] });
    // Each hand enters its own lane of the Live Room: instrument EQ, Loop-Rec and stems keep working per hand.
    gains = LANES.map((lane, h) => {
      const g = c.createGain(); g.gain.value = gain[h];
      n.connect(g, h);
      g.connect(__XenLiveLane.input(c, lane, bridge.getMasterInput(c), 'schwebwerk'));
      return g;
    });
    n.port.onmessage = (e: MessageEvent<WorkletReport>) => {
      if (node !== n) return;
      if (e.data === 'track') { if (!fieldFrame) trackField(performance.now()); }
      else if (e.data === 'rest') stopField();
      else if (e.data instanceof Float32Array) worn = e.data;
      else if (Array.isArray(e.data)) watcher?.(e.data);
      else e.data satisfies never;
    };
    node = n; ctx = c;
    for (let h = 0; h < 3; h++) { const m = setMessage(h); if (m) send(m); if (motion[h]) post(n, { t: 'motion', hand: h, x: motion[h] }); post(n, { t: 'tint', hand: h, ...tints[h] }); }
    sentLines = null; sendGround();
    if (watcher) post(n, { t: 'watch', on: true });
    for (const m of queue) post(n, m);
    queue = [];
  })();
  try { await job; }
  catch (error) {
    if (typeof console !== 'undefined' && console.warn) console.warn('[Aetherloom] worklet start failed:', error);
    if (mine === epoch) panic();
    throw error;
  }
  finally { if (starting === job) starting = null; }
}
function dispose() {
  epoch++; queue = []; starting = null;
  stopField(); disconnectPeers?.(); disconnectPeers = null;
  const n = node, gs = gains, c = ctx;
  node = null; gains = []; ctx = null; worn = null;
  if (!n || !c) return;
  for (const g of gs) g.gain.setTargetAtTime(0, c.currentTime, 0.012);
  setTimeout(() => { post(n, { t: 'dispose' }); n.disconnect(); for (const g of gs) g.disconnect(); }, 150);
}
/** Slider moves reach the engine at most once per frame. */
let pushing = 0;
export function refresh() {
  pushing ||= requestAnimationFrame(() => { pushing = 0; for (let h = 0; h < 3; h++) { const m = node && setMessage(h); if (m) send(m); } });
}
export function watch(fn: ((v: VoiceView[]) => void) | null) { watcher = fn; if (node) post(node, { t: 'watch', on: !!fn }); }

/* ---------- notes ---------- */
/** follow: 'cursor' = the held pointer, 'wheel' = a key moved by the arrow keys, '' = fixed. */
interface Note { n: number; hand: number; follow: '' | 'cursor' | 'wheel'; base: number; oct0: number; last: number; at: number; detach?: () => void }
const notes = new Map<string, Note>(), repeated = new Map<string, number>(), latched = new Set<string>();
let serial = 0, cursor: Cursor | null = null, sustaining = false, raf = 0, wheel = 1, before = 0, arrowAt = -1e9, tickAt = 0, octave = 0;
const key = (lane: Lane, id: string) => `${lane}:${id}`;
const inLane = (k: string, lane?: Lane | null) => !lane || k.startsWith(`${lane}:`);
const octaveWanted = () => (cursor?.octave?.() === true ? Math.log2(__xenHoldF()) : 0);
const expression = () => { const e = cursor?.expression?.(); return typeof e === 'number' && Number.isFinite(e) ? Math.max(0.12, Math.min(2, 1 + e * 2.35)) : 1; };
function setGain(h: number, x: number) {
  if (Math.abs(gain[h] - x) < 0.003) return;
  gain[h] = x;
  if (ctx && gains[h]) gains[h].gain.setTargetAtTime(x, ctx.currentTime, 0.02);
}
/** The X position belongs to the pointer: held keys must be able to come to rest wherever the pointer was left. */
function setMotion(h: number, x: number) { if (h === 0 && Math.abs(motion[h] - x) > 0.004) { motion[h] = x; if (node) send({ t: 'motion', hand: h, x }); } }
/** The colour under the pointer belongs to Wave Starter and Keyboard alike, as in every other synth of the Live Room. */
function setTint(h: number, x: Tint | null | undefined) {
  const now = tints[h];
  if (!x || h > 1 || Math.max(Math.abs(now.wire - x.wire), Math.abs(now.shine - x.shine)) < (x.wire + x.shine ? 0.004 : 1e-9)) return;
  tints[h] = { wire: x.wire, shine: x.shine };
  if (node) send({ t: 'tint', hand: h, ...tints[h] });
}

window.addEventListener('blur', () => sustain(false));
/** While a note is held it follows the pointer or the arrow keys, Backspace (octave hold) and the X position. No loop runs otherwise. */
function tick() {
  raf = 0;
  const held = [...notes.values()].filter((v) => v.follow);
  if (!held.length || !cursor) { before = 0; wheel = 1; return; }
  const now = performance.now(), dt = Math.min(0.1, Math.max(0.001, (now - tickAt) / 1000));
  tickAt = now;
  const hz = cursor.hz(), arrows = cursor.arrows?.();
  if (hz > 0 && before > 0 && (arrows?.up || arrows?.down || now - arrowAt < 900)) wheel = Math.max(0.25, Math.min(4, (wheel * hz) / before));
  if (hz > 0) before = hz;
  const goal = octaveWanted();
  octave += (goal - octave) * (1 - Math.exp(-dt / 0.04));
  if (Math.abs(goal - octave) < 0.002) octave = goal;
  setGain(1, expression());
  syncVolumes();
  const g = cursor.grad?.(), x = g ? __XenPsyLab.law(g.tOn, g.tMode, g.x / Math.max(1, g.width)) : 0, focus = cursor.focusHz?.() || 0, colour = cursor.tint?.();
  for (const v of held) {
    setMotion(v.hand, x);
    setTint(v.hand, colour);
    let to: number;
    if (v.follow === 'cursor') {
      if (!(focus > 0)) continue;
      v.at = cursor.snap?.() ? Math.log2(focus) : v.at + (Math.log2(focus) - v.at) * (1 - 0.65 ** (dt * 60));
      to = 2 ** v.at;
    } else to = v.base * wheel * ((cursor.laneOct?.(LANES[v.hand]) ?? 1) / (v.oct0 || 1));
    to *= 2 ** octave;
    if (Math.abs(sounds.cents(to / v.last)) > 0.4) { v.last = to; send({ t: 'bend', id: v.n, hz: to }); }
  }
  raf = requestAnimationFrame(tick);
}
function end(k: string, fast: boolean) {
  const v = notes.get(k);
  if (!v) return;
  v.detach?.(); notes.delete(k); latched.delete(k);
  send({ t: 'off', id: v.n, fast });
}

/** Takes over the sound of a lane before its first note, so that note does not wait. */
export function prepare(lane: Lane, id: string) {
  if (!sounds.saved(id)) return false;
  id = sounds.canonicalId(id);
  const h = LANES.indexOf(lane), changed = chosen[h] !== id;
  chosen[h] = id;
  if (node && changed) { const m = setMessage(h); if (m) send(m); }
  void ensure().catch(() => {});
  return true;
}
export function trigger(q: Request) {
  const rawLane = q.lane ?? 'wave';
  const lane = (rawLane === ('klaviatur' as string) ? 'keyboard' : rawLane === ('wellenstart' as string) ? 'wave' : rawLane) as Lane;
  const h = LANES.indexOf(lane), hz = Number(q.hz);
  if (h < 0 || !(hz > 0) || !Number.isFinite(hz)) return false;
  if (chosen[h] !== sounds.canonicalId(q.id) && !prepare(lane, q.id)) return false;
  syncVolumes();
  const preview = q.isPreview === true, keyId = q.keyId ?? (preview ? 'prev' : `n${serial}`), k = key(lane, keyId);
  end(k, true);
  // The reference pitch of the grid can move at any time; only sounds that follow the grid care.
  const at = anchor();
  if (at !== sentAnchor) { sentAnchor = at; for (let i = 0; i < 3; i++) { const m = setMessage(i); if (m && node) send(m); } }
  sendGround();
  const ms = typeof q.gateMs === 'number' && Number.isFinite(q.gateMs) && q.gateMs > 0 ? q.gateMs : NaN;
  const gate = preview ? (ms || 520) / 1000 : lane === 'particle' ? (ms || 220) / 1000
    : q.isHoldPulse || Number.isFinite(ms) ? (ms || Math.max(40, Math.min((q.holdIntervalMs || 240) * 0.72, 420))) / 1000
    : lane === 'wave' && !q.pointer ? 0.6 : 0;
  const played = !preview && lane !== 'particle';
  if (played && lane === 'keyboard') setGain(1, expression());
  if (played && !raf) { octave = octaveWanted(); wheel = 1; before = cursor?.hz() ?? 0; arrowAt = -1e9; }
  if (typeof q.macro === 'number') setMotion(h, Math.max(0, Math.min(1, q.macro)));
  setTint(h, q.tint);
  // A repeated gated note (Hold pattern, a particle, a preview) strikes its own voice again.
  // A Hold pattern plays several pitches on one key: each is its own voice and rings out.
  const first = played ? hz * 2 ** octave : hz;
  const reuseKey = gate && q.keyId
    ? `${k}@${Math.round(48 * Math.log2(first))}`
    : !preview && lane === 'wave' && gate && !q.keyId
      ? `wave:sector@${Math.round(24 * Math.log2(first))}`
      : '';
  const n = reuseKey ? repeated.get(reuseKey) ?? ++serial : ++serial;
  const hasLaneGain = !!cursor?.laneVolume;
  const baseVel = hasLaneGain && typeof q.rawVelocity === 'number' && Number.isFinite(q.rawVelocity)
    ? q.rawVelocity
    : typeof q.velocity === 'number' && Number.isFinite(q.velocity)
      ? q.velocity
      : typeof q.rawVelocity === 'number' && Number.isFinite(q.rawVelocity)
        ? q.rawVelocity
        : 0.8;
  if (!hasLaneGain && baseVel <= 0) return false;
  // The notes of a Hold pattern ring into each other: a little less of each.
  send({ t: 'on', id: n, hz: first, vel: Math.max(0.03, Math.min(1.2, baseVel)) * (q.isHoldPulse ? 0.75 : 1), hand: h, gate });
  if (reuseKey) { if (repeated.size > 400) repeated.clear(); repeated.set(reuseKey, n); }
  if (gate) return true; // closes by itself on the audio clock
  const v: Note = { n, hand: h, follow: q.pointer ? 'cursor' : 'wheel', base: hz, oct0: cursor?.laneOct?.(lane) ?? 1, last: first, at: Math.log2(hz) };
  notes.set(k, v);
  if (q.pointer) {
    const up = () => stop(lane, keyId);
    v.detach = () => {
      window.removeEventListener('mouseup', up, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      window.removeEventListener('touchend', up, true);
      window.removeEventListener('blur', up);
    };
    window.addEventListener('mouseup', up, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    window.addEventListener('touchend', up, true);
    window.addEventListener('blur', up);
  }
  if (!raf) { tickAt = performance.now(); raf = requestAnimationFrame(tick); }
  return true;
}
export function stop(lane: Lane, id: string, fast = false) {
  const k = key(lane, id), v = notes.get(k);
  if (!v) return;
  if (sustaining && !fast) { v.detach?.(); v.detach = undefined; v.follow = ''; latched.add(k); return; }
  end(k, fast);
}
export function sustain(on: boolean) {
  if (on === sustaining) return;
  sustaining = on;
  if (!on) for (const k of [...latched]) end(k, false);
}
export function allOff(lane?: Lane | null) {
  for (const k of [...notes.keys()]) if (inLane(k, lane)) { if (sustaining) stop(k.slice(0, k.indexOf(':')) as Lane, k.slice(k.indexOf(':') + 1)); else end(k, false); }
}
/** The lane plays another synth now. The last lane that leaves takes the audio node with it. */
export function drop(lane?: Lane | null) {
  if (!lane || lane === 'wave') {
    disconnectPeers?.(); disconnectPeers = null; stopField();
    if (node) send({ t: 'set', hand: 0, params: { keys: 0, particles: 0 } });
  }
  for (const k of [...notes.keys()]) if (inLane(k, lane)) end(k, false);
  queue = queue.filter(n => lane && LANES[n.hand] !== lane);
  LANES.forEach((l, h) => { if (!lane || l === lane) { if (chosen[h] && node) send({ t: 'alloff', hand: h, fast: false }); chosen[h] = null; } });
  if (chosen.every((x) => !x)) { sustaining = false; dispose(); }
}
/** Power off: everything silent at once. The chosen sounds stay chosen. */
export function panic() {
  for (const v of notes.values()) v.detach?.();
  notes.clear(); latched.clear(); sustaining = false; wheel = 1;
  dispose();
}
let sentAnchor = 0;
export const bend = (lane: Lane, id: string, hz: number) => { const v = notes.get(key(lane, id)); if (v && hz > 0) { v.last = hz; send({ t: 'bend', id: v.n, hz }); } };
export const macro = (lane: Lane, x: number) => { if (Number.isFinite(x)) setMotion(LANES.indexOf(lane), Math.max(0, Math.min(1, x))); };
export const bindCursor = (c: Cursor | null) => { cursor = c; syncVolumes(); };
export const arrowKey = () => { arrowAt = performance.now(); };
export const status = () => ({ node: !!node, chosen: [...chosen], held: [...notes.keys()], latched: latched.size, motion: [...motion], tints: tints.map((x) => ({ ...x })), gain: [...gain] });
/** Which lanes play this sound now. */
export const lanesOf = (id: string) => LANES.filter((_, h) => chosen[h] === sounds.canonicalId(id));
/** The open lines of the grid in Hz. */
export const lines = (): number[] => { try { return __NodalBallGrid.lines().map((l) => l.freq); } catch { return []; } };
/** Smallest distance between two open lines of the grid, in cents. */
export function smallestStep() {
  try {
    const f = __NodalBallGrid.lines().map((l) => l.freq).sort((a, b) => a - b);
    let best = Infinity;
    for (let i = 1; i < f.length; i++) { const c = sounds.cents(f[i] / f[i - 1]); if (c > 1) best = Math.min(best, c); }
    return best;
  } catch { return Infinity; }
}
