/** Sounds of Schwebwerk: what the editor changes, what is saved, and how it becomes engine parameters. */
import { PARTIALS, type Listen, type Params } from './engine';

export const PREFIX = 'schwebwerk:';
export const STORE_KEY = 'xensonar.schwebwerk.sounds.v1';
const FORMAT = 'xensonar.schwebwerk';

export type Series = 'string' | 'odd' | 'bar';
export type Hears = Exclude<Listen, 'outside'>;
export interface SoundParams {
  series: Series;
  /** Frequency ratio at which this sound's own octave rests: 2 = ordinary harmonic partials. */
  stretch: number;
  bright: number; attack: number; decay: number; release: number; width: number;
  beat: number; pull: number; reach: number; glow: number; hears: Hears; motion: number;
  company: number; companyLevel: number; follow: number; level: number;
}
export type NumberKey = Exclude<keyof SoundParams, 'series' | 'hears'>;
export interface Control { key: NumberKey; label: string; min: number; max: number; curve?: 'exp' | 'square'; show: (x: number) => string; hint: string }
export interface Section { title: string; controls: (Control | 'series' | 'hears')[] }

const seconds = (x: number) => (x < 0.095 ? `${Math.round(x * 1000)} ms` : `${x.toFixed(x < 1 ? 2 : 1)} s`);
const percent = (x: number) => `${Math.round(x * 100)} %`;
const hertz = (x: number) => (x < 0.05 ? 'still' : `${x.toFixed(1)} / s`);
export const cents = (ratio: number) => 1200 * Math.log2(ratio);

export const SECTIONS: Section[] = [
  { title: 'Material', controls: ['series',
    { key: 'stretch', label: 'Stretch', min: 1.7, max: 2.5, show: (x) => `${x.toFixed(3)} : 1`, hint: 'Spreads or squeezes the overtones. 2 : 1 is an ordinary string; anything else moves the place where an octave sounds calm.' },
    { key: 'bright', label: 'Brightness', min: 0, max: 1, show: percent, hint: 'Level of the upper overtones. Bright sounds give the voices more to hear.' }] },
  { title: 'Hearing', controls: [
    { key: 'beat', label: 'Beating', min: 0, max: 12, curve: 'square', show: hertz, hint: 'How often per second the voices should beat against each other. Still = they search for complete rest.' },
    { key: 'motion', label: 'Mouse X adds', min: 0, max: 12, curve: 'square', show: (x) => (x < 0.05 ? 'nothing' : `up to ${x.toFixed(1)} / s`), hint: 'Extra beating for notes played with the mouse, more towards one side of the playfield. Works while the Timbre Gradient of the Live Room is on.' },
    { key: 'pull', label: 'Speed', min: 0, max: 1, show: percent, hint: 'How fast a voice follows its ear. 0 % = ears closed, plain played pitches.' },
    { key: 'reach', label: 'Reach', min: 0, max: 150, show: (x) => `${Math.round(x)} ct`, hint: 'How far from the played pitch a voice searches. Notes closer together than this may fall into unison.' },
    { key: 'glow', label: 'Glow', min: 0, max: 1, show: percent, hint: 'Raises exactly the overtones that are beating at the moment.' }, 'hears'] },
  { title: 'Company', controls: [
    { key: 'companyLevel', label: 'Second voice', min: 0, max: 1, show: (x) => (x < 0.005 ? 'off' : percent(x)), hint: 'Every note of Wave Starter and Keyboard brings a second voice that looks for its own place. Particles play without it.' },
    { key: 'company', label: 'Starts at', min: -2400, max: 2400, show: (x) => `${x > 0 ? '+' : ''}${Math.round(x)} ct`, hint: 'Where the second voice starts, seen from the played note. From there it finds its place by ear.' },
    { key: 'follow', label: 'Grid follows', min: 0, max: 1, show: percent, hint: 'Stretches the distances of the grid along with the overtones. The reference pitch stays, everything else sounds higher or lower than its line.' }] },
  { title: 'Shape', controls: [
    { key: 'attack', label: 'Attack', min: 0.002, max: 3, curve: 'exp', show: seconds, hint: 'Time until the note is fully there.' },
    { key: 'decay', label: 'Ring', min: 0, max: 14, curve: 'square', show: (x) => (x < 0.1 ? 'held' : seconds(x)), hint: 'How long a struck note rings while it is held. Held = it does not fade.' },
    { key: 'release', label: 'Release', min: 0.03, max: 8, curve: 'exp', show: seconds, hint: 'Fade after letting go. The voices keep searching while they fade.' },
    { key: 'width', label: 'Width', min: 0, max: 1, show: percent, hint: 'Stereo width of all voices except the lowest.' },
    { key: 'level', label: 'Level', min: 0, max: 1.5, show: percent, hint: 'Output level of this sound.' }] },
];
export const CONTROLS = SECTIONS.flatMap((s) => s.controls).filter((c): c is Control => typeof c !== 'string');
export const SERIES: [Series, string][] = [['string', 'String'], ['odd', 'Hollow'], ['bar', 'Bar']];
export const HEARS: [Hears, string][] = [['all', 'All hands'], ['own', 'Own hand'], ['lowest', 'Lowest note']];

export function toUnit(c: Control, x: number) {
  if (c.curve === 'exp') return Math.log(x / c.min) / Math.log(c.max / c.min);
  const u = (x - c.min) / (c.max - c.min);
  return c.curve === 'square' ? Math.sqrt(Math.max(0, u)) : u;
}
export function fromUnit(c: Control, u: number) {
  if (c.curve === 'exp') return c.min * (c.max / c.min) ** u;
  return c.min + (c.max - c.min) * (c.curve === 'square' ? u * u : u);
}

const PLAIN: SoundParams = {
  series: 'string', stretch: 2, bright: 0.55, attack: 0.02, decay: 0, release: 1, width: 0.6,
  beat: 0, pull: 0.6, reach: 35, glow: 0.3, hears: 'all', motion: 0, company: 0, companyLevel: 0, follow: 0, level: 1,
};
export interface Sound { id: string; name: string; params: SoundParams }
const factory = (name: string, p: Partial<SoundParams>): Sound => ({ id: `factory:${name}`, name, params: { ...PLAIN, ...p } });
export const FACTORY: readonly Sound[] = [
  factory('Stretched World', { stretch: 2.1, bright: 0.56, decay: 6, release: 2.4, reach: 90, company: 1235, companyLevel: 0.6, motion: 5 }),
  factory('Stretched Grid', { stretch: 2.1, bright: 0.56, decay: 6, release: 2.4, reach: 35, follow: 1, company: 1200, companyLevel: 0.45, motion: 5 }),
  factory('Stretched Tide', { stretch: 2.1, bright: 0.7, attack: 0.25, release: 3, reach: 60, beat: 1.5, motion: 6, glow: 0.7, company: 1235, companyLevel: 0.8, width: 1, level: 0.75 }),
  factory('Narrow World', { stretch: 1.9, bright: 0.6, decay: 5, release: 2.2, reach: 60, company: 1160, companyLevel: 0.6, motion: 5 }),
  factory('Breathing Bars', { series: 'bar', bright: 0.7, attack: 0.004, decay: 5, release: 3, beat: 5, pull: 0.65, reach: 35, glow: 0.2, company: 8, companyLevel: 0.9, motion: 5, level: 0.8 }),
  factory('Hollow Drift', { series: 'odd', stretch: 2.1, bright: 0.5, attack: 0.12, release: 2.6, pull: 0.45, reach: 60, glow: 0.5, company: 1990, companyLevel: 0.6, motion: 4 }),
  factory('Still Water', { bright: 0.72, attack: 0.08, release: 1.6, motion: 4 }),
];

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export function clean(raw: unknown): SoundParams {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, out = { ...PLAIN };
  for (const c of CONTROLS) { const x = r[c.key]; if (typeof x === 'number' && Number.isFinite(x)) out[c.key] = clamp(x, c.min, c.max); }
  if (SERIES.some(([k]) => k === r.series)) out.series = r.series as Series;
  if (HEARS.some(([k]) => k === r.hears)) out.hears = r.hears as Hears;
  return out;
}

const RATIOS: Record<Series, readonly number[]> = {
  string: Array.from({ length: PARTIALS }, (_, i) => i + 1),
  odd: Array.from({ length: PARTIALS }, (_, i) => 2 * i + 1),
  // Transverse modes of a uniform free bar.
  bar: [1, 2.7565, 5.4039, 8.933, 13.344, 18.638],
};
/** `anchor`: the pitch of the grid that stays where it is when the grid follows the sound. */
export function toEngine(p: SoundParams, anchor: number): Partial<Params> {
  const s = Math.log2(p.stretch);
  return {
    spectrum: RATIOS[p.series].map((r) => r ** s), tilt: 2 - 1.6 * p.bright,
    attack: p.attack, decay: p.decay < 0.1 ? 0 : p.decay, release: p.release, width: p.width, level: p.level,
    beat: p.beat, motion: p.motion, pull: p.pull, reach: p.reach, leash: p.reach + 10, focus: p.glow, listen: p.hears,
    company: p.company, companyLevel: p.companyLevel, spacing: 1 + p.follow * (s - 1), anchor,
  };
}

/* ---------- storage ---------- */
/** `edits` holds unsaved changes per sound, so a changed sound keeps sounding changed after a reload and can still be reset. */
interface Store { user: Sound[]; edits: Record<string, SoundParams> }
let store: Store | null = null;
function read(): Store {
  if (store) return store;
  store = { user: [], edits: {} };
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (d?.format === FORMAT) {
      if (Array.isArray(d.user)) for (const s of d.user.slice(0, 500)) if (typeof s?.id === 'string' && s.id && typeof s.name === 'string') store.user.push({ id: s.id, name: s.name.slice(0, 60), params: clean(s.params) });
      if (d.edits && typeof d.edits === 'object') for (const id of Object.keys(d.edits)) store.edits[id] = clean(d.edits[id]);
    }
  } catch { /* unreadable: start empty, nothing is overwritten until the next change */ }
  return store;
}
function write() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ format: FORMAT, version: 1, ...read() })); return true; } catch { return false; }
}
const bare = (id: string) => (id.startsWith(PREFIX) ? id.slice(PREFIX.length) : id);
export const isFactory = (id: string) => bare(id).startsWith('factory:');
export const all = (): Sound[] => [...FACTORY, ...read().user];
/** The sound as it was saved. */
export const saved = (id: string) => all().find((s) => s.id === bare(id)) ?? null;
/** The sound as it plays now, with changes that are not saved yet. */
export function current(id: string): Sound | null {
  const s = saved(id);
  return s && { ...s, params: read().edits[s.id] ?? s.params };
}
export const isEdited = (id: string) => bare(id) in read().edits;
export function edit(id: string, params: SoundParams) { read().edits[bare(id)] = params; return write(); }
export function reset(id: string) { delete read().edits[bare(id)]; return write(); }
/** Takes the changes over into an own sound. Factory sounds never change: use `saveAs`. */
export function commit(id: string) {
  const s = read().user.find((x) => x.id === bare(id)), e = read().edits[bare(id)];
  if (!s || !e) return false;
  s.params = e;
  return reset(id);
}
export function saveAs(id: string, name: string): string | null {
  const s = current(id);
  if (!s) return null;
  const own: Sound = { id: `user:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, name: name.trim().slice(0, 60) || 'My sound', params: s.params };
  read().user.push(own);
  delete read().edits[bare(id)];
  if (write()) return PREFIX + own.id;
  read().user.pop();
  return null;
}
export function remove(id: string) {
  const s = read(), k = s.user.findIndex((x) => x.id === bare(id));
  if (k < 0) return false;
  s.user.splice(k, 1);
  return reset(id);
}
/** Another tab saved: read again next time. */
export const forget = () => { store = null; };
