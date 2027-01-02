/** Sounds of Schwebwerk: what the editor changes, what is saved, and how it becomes engine parameters. */
import { TONES, type Listen, type Params } from './engine';

export const PREFIX = 'schwebwerk:';
export const STORE_KEY = 'xensonar.schwebwerk.sounds.v1';
const FORMAT = 'xensonar.schwebwerk';

export type Series = 'string' | 'odd' | 'bar';
export type Hears = Exclude<Listen, 'outside'>;
export type Stays = Params['stays'];
export interface SoundParams {
  series: Series; output: 'audio' | 'bow'; stays: Stays; imprint: number; trace: number; displace: number; ripple: number; after: number; keys: number; particles: number;
  /** Frequency ratio at which this sound's own octave rests: 2 = ordinary harmonic partials. */
  stretch: number;
  bright: number; attack: number; decay: number; release: number; width: number;
  beat: number; sync: number; pull: number; reach: number; glow: number; hears: Hears; motion: number;
  company: number; companyLevel: number; follow: number; level: number;
  terrain: number; orbit: number; past: number; folds: number; lean: number; drift: number; ground: number; memory: number;
}
export type NumberKey = Exclude<keyof SoundParams, 'series' | 'hears' | 'output' | 'stays'>;
export interface Control { key: NumberKey; label: string; min: number; max: number; curve?: 'exp' | 'square'; show: (x: number) => string; hint: string }
export interface Section { title: string; controls: (Control | 'series' | 'hears' | 'stays')[] }

const seconds = (x: number) => (x < 0.095 ? `${Math.round(x * 1000)} ms` : `${x.toFixed(x < 1 ? 2 : 1)} s`);
const percent = (x: number) => `${Math.round(x * 100)} %`;
const hertz = (x: number) => (x < 0.05 ? 'still' : `${x.toFixed(1)} / s`);
export const cents = (ratio: number) => 1200 * Math.log2(ratio);

export const SECTIONS: Section[] = [
  { title: 'Chromaflux', controls: [
    'hears',
    { key: 'imprint', label: 'Imprint', min: -1, max: 1, show: (x) => Math.abs(x) < 0.001 ? 'off' : (x > 0 ? 'Bloom ' : 'Carve ') + percent(Math.abs(x)), hint: 'Move right to bring out shared partials, left to leave gaps where another note sounds. Centre disables the effect.' },
    { key: 'trace', label: 'Trace', min: 0.025, max: 3, curve: 'exp', show: seconds, hint: 'Time for the imprint on a held note to fall to 37 % after contact ends. Repeated contact gives a softer accent.' },
    { key: 'displace', label: 'Displace', min: 0, max: 1, show: (x) => (x < 0.005 ? 'off' : percent(x)), hint: 'What Imprint takes from a partial moves on to its open neighbours instead of vanishing. The note keeps its heard strength. Works mostly on carving.' },
    { key: 'ripple', label: 'Ripple', min: 0, max: 1, show: (x) => (x < 0.005 ? 'off' : percent(x)), hint: 'Every new contact sends a wave up and down the overtones, 26 partials per second with a subtle pitch shimmer.' },
    { key: 'after', label: 'Afterimage', min: 0, max: 1, show: (x) => (x < 0.005 ? 'off' : percent(x)), hint: 'When a contact that lasted ends, its opposite rings for about a second: a carved gap sings, a raised partial sinks. A short touch leaves none.' }] },
  { title: 'Wave Starter · Live Room', controls: [
    { key: 'keys', label: 'Keyboard', min: 0, max: 1, show: percent, hint: 'Hear the Keyboard audio of other synths after instrument EQ. No added voices.' },
    { key: 'particles', label: 'Particles', min: 0, max: 1, show: percent, hint: 'Hear other particle synths and shape the imprint with the positions of active particles. Height selects partials, horizontal position narrows the band.' }] },
  { title: 'Material', controls: ['series',
    { key: 'stretch', label: 'Stretch', min: 1.7, max: 2.5, show: (x) => `${x.toFixed(3)} : 1`, hint: 'Spreads or squeezes the overtones. 2 : 1 is an ordinary string; anything else moves the place where an octave sounds calm.' },
    { key: 'bright', label: 'Brightness', min: 0, max: 1, show: percent, hint: 'Level of the upper overtones. Bright sounds give the voices more to hear.' }] },
  { title: 'Terrain', controls: [
    { key: 'terrain', label: 'Terrain', min: 0, max: 1, show: (x) => (x < 0.005 ? 'off' : percent(x)), hint: 'How much of the colour comes from the surroundings. Everything you play leaves a trace; each voice circles its own place among these traces, and what it crosses becomes its waveform.' },
    { key: 'orbit', label: 'Orbit', min: 0.25, max: 24, curve: 'square', show: (x) => `${x.toFixed(x < 10 ? 1 : 0)} semitones`, hint: 'How far up and down the orbit goes. Wide orbits cross more traces and sound richer.' },
    { key: 'past', label: 'Looks back', min: 0.01, max: 3, curve: 'exp', show: (x) => seconds(2 * x), hint: 'How far the orbit reaches into what was just played. Long: melodies keep colouring the notes that follow.' },
    { key: 'folds', label: 'Folds', min: 1, max: 7, show: (x) => `${Math.round(x)}`, hint: 'How often the orbit swings up and down in one revolution. More folds favour higher overtones.' },
    { key: 'lean', label: 'Leans', min: -1.5, max: 1.5, show: (x) => (Math.abs(x) < 0.05 ? 'centred' : `${percent(Math.abs(x))} ${x > 0 ? 'down' : 'up'}`), hint: 'Whether the voice looks at what lies below or above it.' },
    { key: 'drift', label: 'Drift', min: 0, max: 1, show: percent, hint: 'Slow turning of the orbit. The colour of a held note keeps moving.' },
    { key: 'ground', label: 'Tuning relief', min: 0, max: 1, show: percent, hint: 'How strongly the open lines of the grid stand in the landscape. Another tuning gives another colour.' },
    { key: 'memory', label: 'Memory', min: 0, max: 1, show: (x) => (x < 0.005 ? 'off' : percent(x)), hint: 'Pitches you keep returning to wear a path into the landscape and colour every note for minutes. Stray notes hardly leave a mark.' }] },
  { title: 'Hearing', controls: ['stays',
    { key: 'beat', label: 'Beating', min: 0, max: 12, curve: 'square', show: hertz, hint: 'How often per second the voices should beat against each other. Still = they search for complete rest.' },
    { key: 'sync', label: 'Phase lock', min: 0, max: 1, show: (x) => (x < 0.005 ? 'off' : percent(x)), hint: 'Locks the phase of the beats to a shared pulse when Beating is above 0.3 / s.' },
    { key: 'motion', label: 'Mouse X adds', min: 0, max: 12, curve: 'square', show: (x) => (x < 0.05 ? 'nothing' : `up to ${x.toFixed(1)} / s`), hint: 'Extra beating for notes played with the mouse, more towards one side of the playfield. Works while the Timbre Gradient of the Live Room is on.' },
    { key: 'pull', label: 'Speed', min: 0, max: 1, show: percent, hint: 'How fast a voice follows its ear. 0 % keeps the played pitch. Imprint and Glow can still change its colour.' },
    { key: 'reach', label: 'Reach', min: 0, max: 150, show: (x) => `${Math.round(x)} ct`, hint: 'How far from the played pitch a voice searches. Notes closer together than this may fall into unison.' },
    { key: 'glow', label: 'Glow', min: 0, max: 1, show: percent, hint: 'Raises exactly the overtones that are beating at the moment.' }] },
  { title: 'Company', controls: [
    { key: 'companyLevel', label: 'Second voice', min: 0, max: 1, show: (x) => (x < 0.005 ? 'off' : percent(x)), hint: 'Every note of Wave Starter and Keyboard brings a second voice that looks for its own place. Particles play without it.' },
    { key: 'company', label: 'Starts at', min: -2400, max: 2400, show: (x) => `${x > 0 ? '+' : ''}${Math.round(x)} ct`, hint: 'Where the second voice starts, seen from the played note. From there it finds its place by ear.' },
    { key: 'follow', label: 'Grid follows', min: 0, max: 1, show: percent, hint: 'Stretches the distances of the grid along with the overtones. The reference pitch stays, everything else sounds higher or lower than its line.' }] },
  { title: 'Shape', controls: [
    { key: 'attack', label: 'Attack', min: 0.002, max: 3, curve: 'exp', show: seconds, hint: 'Time until the note is fully there.' },
    { key: 'decay', label: 'Ring', min: 0, max: 14, curve: 'square', show: (x) => (x < 0.1 ? 'held' : seconds(x)), hint: 'How long a struck note rings while it is held. Held = it does not fade.' },
    { key: 'release', label: 'Release', min: 0.03, max: 8, curve: 'exp', show: seconds, hint: 'Fade after letting go. The voices keep searching while they fade.' },
    { key: 'width', label: 'Width', min: 0, max: 1, show: percent, hint: 'Stereo width of all voices except the lowest.' },
    { key: 'level', label: 'Level', min: 0, max: 1.5, show: (x) => (x === 0 ? 'Exciter only' : x < 0.005 ? '<1 %' : percent(x)), hint: 'Output level of this sound. At 0 % — or when the lane Volume slider is at 0 % — the voice stays silent at the speakers while still driving Chromaflux on other hands.' }] },
];
export const CONTROLS = SECTIONS.flatMap((s) => s.controls).filter((c): c is Control => typeof c !== 'string');
export const SERIES: [Series, string][] = [['string', 'String'], ['odd', 'Hollow'], ['bar', 'Bar']];
export const STAYS: [Stays, string][] = [['lowest', 'Lowest note'], ['eldest', 'Longest held']];
export const HEARS: [Hears, string][] = [['all', 'All'], ['own', 'Own'], ['other', 'Others'], ['lowest', 'Lowest']];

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
  output: 'audio', stays: 'lowest', keys: 0, particles: 0, imprint: 0, trace: 0.32, displace: 0, ripple: 0, after: 0, series: 'string', stretch: 2, bright: 0.55, attack: 0.02, decay: 0, release: 1, width: 0.6,
  beat: 0, sync: 0, pull: 0.6, reach: 35, glow: 0.3, hears: 'all', motion: 0, company: 0, companyLevel: 0, follow: 0, level: 1,
  terrain: 0, orbit: 5, past: 0.3, folds: 1, lean: 0.8, drift: 0.25, ground: 0.3, memory: 0,
};
export interface Sound { id: string; name: string; params: SoundParams }
const factory = (name: string, p: Partial<SoundParams>): Sound => ({ id: `factory:${name}`, name, params: { ...PLAIN, ...p } });
export const FACTORY: readonly Sound[] = [
  factory('Stretched World', { stretch: 2.1, bright: 0.56, decay: 6, release: 2.4, reach: 90, company: 1235, companyLevel: 0.6, motion: 5 }),
  factory('Gahjer World', { stretch: 2.1, bright: 0.6, attack: 0.03, decay: 9, release: 2.4, reach: 90, company: 1235, companyLevel: 0.5, motion: 5, terrain: 0.85, orbit: 7, past: 0.6, lean: 0.8, drift: 0.35, ground: 0.35, width: 0.8 }),
  factory('Gahjer Canyon', { stretch: 2.1, bright: 0.65, attack: 0.06, release: 2.8, reach: 60, beat: 0.6, company: 1235, companyLevel: 0.6, motion: 5, terrain: 1, orbit: 12, past: 1.4, folds: 2, lean: 0.35, drift: 0.5, ground: 0.5, width: 0.9, level: 0.75 }),
  factory('Gahjer Needle', { bright: 0.8, attack: 0.004, decay: 2.5, release: 0.7, reach: 35, motion: 4, terrain: 0.9, orbit: 5, past: 0.15, folds: 3, lean: 1, drift: 0.15, ground: 0.4, width: 0.6, level: 1.4 }),
  factory('Gahjer Fold', { stretch: 1.96, bright: 0.85, attack: 0.012, decay: 6, release: 1.4, reach: 50, glow: 0.5, company: -1180, companyLevel: 0.5, motion: 6, terrain: 1, orbit: 19, past: 0.5, folds: 5, lean: -0.6, drift: 0.6, ground: 0.8, width: 0.8 }),
  factory('Stretched Grid', { stretch: 2.1, bright: 0.56, decay: 6, release: 2.4, reach: 35, follow: 1, company: 1200, companyLevel: 0.45, motion: 5 }),
  factory('Stretched Tide', { stretch: 2.1, bright: 0.7, attack: 0.25, release: 3, reach: 60, beat: 1.5, sync: 0.65, motion: 6, glow: 0.7, company: 1235, companyLevel: 0.8, width: 1, level: 0.75 }),
  factory('Narrow World', { stretch: 1.9, bright: 0.6, decay: 5, release: 2.2, reach: 60, company: 1160, companyLevel: 0.6, motion: 5 }),
  factory('Breathing Bars', { series: 'bar', bright: 0.7, attack: 0.004, decay: 5, release: 3, beat: 5, pull: 0.65, reach: 35, glow: 0.2, company: 8, companyLevel: 0.9, motion: 5, level: 0.8 }),
  factory('Hollow Drift', { series: 'odd', stretch: 2.1, bright: 0.5, attack: 0.12, release: 2.6, pull: 0.45, reach: 60, glow: 0.5, company: 1990, companyLevel: 0.6, motion: 4 }),
  factory('Still Water', { bright: 0.72, attack: 0.08, release: 1.6, motion: 4 }),
  factory('Chromaflux', { keys: 0.9, particles: 0.85, bright: 0.73, attack: 0.055, release: 0.85, pull: 0, glow: 0, reach: 105, imprint: 0.94, trace: 0.31, width: 0.85, level: 0.78 }),
  factory('Resonant Bloom', { stretch: 2.06, bright: 0.72, attack: 0.04, release: 1.8, beat: 0, pull: 0.55, reach: 75, glow: 0.45, imprint: 0.82, trace: 0.45, displace: 0.4, ripple: 0.45, after: 0.55, keys: 0.85, particles: 0.75, company: 702, companyLevel: 0.45, width: 0.85, level: 0.8 }),
  factory('Afterimage', { keys: 0.9, particles: 0.85, bright: 0.73, attack: 0.055, release: 1.1, pull: 0, glow: 0, reach: 105, imprint: -0.92, trace: 0.12, displace: 1, ripple: 0.25, after: 0.9, width: 0.85, level: 0.78 }),
  factory('Overtone Ripple', { keys: 0.9, particles: 0.85, bright: 0.8, attack: 0.03, release: 1.4, pull: 0, glow: 0, reach: 105, imprint: 0.5, trace: 0.08, displace: 0.6, ripple: 1, width: 0.85, level: 0.78 }),
  factory('Gahjer Memory', { stretch: 2.1, bright: 0.6, attack: 0.03, decay: 9, release: 2.4, reach: 90, stays: 'eldest', company: 1235, companyLevel: 0.5, motion: 5, terrain: 0.95, orbit: 9, past: 0.4, lean: 0.8, drift: 0.2, ground: 0.12, memory: 0.9, width: 0.8 }),
  factory('Silent Bow', { output: 'bow', level: 0, bright: 0.43, attack: 0.008, release: 0.06, pull: 0, glow: 0 }),
  factory('Harmonic Bow', { bright: 0.64, attack: 0.032, release: 0.28, width: 0.72, pull: 0.18, reach: 65, glow: 0.35, imprint: 0.38, trace: 0.22, displace: 0.25, ripple: 0.4, after: 0.3, keys: 0.75, particles: 0.65, level: 0.52 }),
];

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export function clean(raw: unknown): SoundParams {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, out = { ...PLAIN };
  for (const c of CONTROLS) { const x = r[c.key]; if (typeof x === 'number' && Number.isFinite(x)) out[c.key] = clamp(x, c.min, c.max); }
  if (typeof r.audible === 'number' && Number.isFinite(r.audible)) {
    // The transitional format derived its output flag from Level.
    out.level *= clamp(r.audible, 0, 1);
  } else if (r.output === 'bow') {
    out.output = 'bow';
    out.level = 0;
  }
  if (SERIES.some(([k]) => k === r.series)) out.series = r.series as Series;
  if (STAYS.some(([k]) => k === r.stays)) out.stays = r.stays as Stays;
  if (HEARS.some(([k]) => k === r.hears)) out.hears = r.hears as Hears;
  return out;
}

const RATIOS: Record<Series, readonly number[]> = {
  string: Array.from({ length: TONES }, (_, i) => i + 1),
  odd: Array.from({ length: TONES }, (_, i) => 2 * i + 1),
  // Transverse modes of a uniform free bar.
  bar: [1, 2.7565, 5.4039, 8.933, 13.344, 18.638],
};
/** `anchor`: the pitch of the grid that stays where it is when the grid follows the sound. */
export function toEngine(p: SoundParams, anchor: number): Partial<Params> {
  const s = Math.log2(p.stretch);
  return {
    keys: p.keys, particles: p.particles, bow: p.output === 'bow', imprint: p.imprint, trace: p.trace, displace: p.displace, ripple: p.ripple, after: p.after, stays: p.stays,
    spectrum: RATIOS[p.series].map((r) => r ** s), tilt: 2 - 1.6 * p.bright,
    attack: p.attack, decay: p.decay < 0.1 ? 0 : p.decay, release: p.release, width: p.width, level: p.level,
    beat: p.beat, sync: p.sync, motion: p.motion, pull: p.pull, reach: p.reach, leash: p.reach + 10, focus: p.glow, listen: p.hears,
    company: p.company, companyLevel: p.companyLevel, spacing: 1 + p.follow * (s - 1), anchor,
    even: 1, terrain: p.terrain, orbit: p.orbit, past: p.past, folds: p.folds, lean: p.lean, drift: p.drift, ground: p.ground, memory: p.memory,
  };
}

/* ---------- storage ---------- */
/** `edits` holds unsaved changes per sound, so a changed sound keeps sounding changed after a reload and can still be reset. */
interface Store { user: Sound[]; edits: Record<string, SoundParams> }
let store: Store | null = null;
function read(): Store {
  if (store) return store;
  store = { user: [], edits: Object.create(null) };
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (d?.format === FORMAT) {
      if (Array.isArray(d.user)) for (const s of d.user.slice(0, 500)) if (typeof s?.id === 'string' && s.id && typeof s.name === 'string') store.user.push({ id: s.id, name: s.name.slice(0, 60), params: clean(s.params) });
      if (d.edits && typeof d.edits === 'object') {
        for (const id of Object.keys(d.edits)) {
          const key = bare(id);
          // Prefer an edit already made under the current ID.
          if (id === key || !Object.hasOwn(store.edits, key)) store.edits[key] = clean(d.edits[id]);
        }
      }
    }
  } catch { /* unreadable: start empty, nothing is overwritten until the next change */ }
  return store;
}
function write() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ format: FORMAT, version: 1, ...read() })); return true; } catch { return false; }
}
/** What the open song brought along (src/ts/live/songSounds.ts); the page has one bank, so it is not imported here. */
declare const __XenTs_songSounds: typeof import('../live/songSounds');
const bare = (id: string) => {
  const raw = id.startsWith(PREFIX) ? id.slice(PREFIX.length) : id;
  return raw === 'factory:Wechsellicht' ? 'factory:Chromaflux' : raw;
};
export const canonicalId = (id: string) => PREFIX + bare(id);
export const isFactory = (id: string) => bare(id).startsWith('factory:');
export const isOwn = (id: string) => read().user.some((s) => s.id === bare(id));
export const all = (): Sound[] => [...FACTORY, ...read().user];
const inLibrary = (id: string) => all().find((s) => s.id === bare(id)) ?? null;
/** The song's version of a sound, if it differs from the library. */
function fromSong(id: string): Sound | null {
  const key = canonicalId(id), bank = __XenTs_songSounds.songSounds, sound = bank.get(key);
  if (!sound) return null;
  const mine = inLibrary(id), params = clean(sound.params);
  if (!mine || JSON.stringify(read().edits[mine.id] ?? mine.params) !== JSON.stringify(params)) return { id: bare(id), name: sound.name, params };
  bank.release(key);
  return null;
}
export const isFromSong = (id: string) => !!fromSong(id);
/** The sound as it was saved. */
export const saved = (id: string) => inLibrary(id) ?? fromSong(id);
/** The sound as it plays now: the version of the open song, or the library with changes that are not saved yet. */
export function current(id: string): Sound | null {
  const s = saved(id);
  return s && (fromSong(id) ?? { ...s, params: read().edits[s.id] ?? s.params });
}
export const isEdited = (id: string) => bare(id) in read().edits || (!!inLibrary(id) && isFromSong(id));
export function edit(id: string, params: SoundParams) {
  if (isFromSong(id)) { __XenTs_songSounds.songSounds.set(canonicalId(id), params); return true; }
  read().edits[bare(id)] = params;
  return write();
}
/** Back to the library. */
export function reset(id: string) {
  if (isFromSong(id) && inLibrary(id)) { __XenTs_songSounds.songSounds.release(canonicalId(id)); return true; }
  delete read().edits[bare(id)];
  return write();
}
/** Takes the changes over into an own sound. Factory sounds never change: use `saveAs`. */
export function commit(id: string) {
  const s = read().user.find((x) => x.id === bare(id)), e = fromSong(id)?.params ?? read().edits[bare(id)];
  if (!s || !e) return false;
  __XenTs_songSounds.songSounds.release(canonicalId(id));
  s.params = e;
  return reset(id);
}
export function saveAs(id: string, name: string): string | null {
  const s = current(id);
  if (!s || read().user.length >= 500) return null;
  const own: Sound = { id: `user:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, name: name.trim().slice(0, 60) || 'My sound', params: s.params };
  read().user.push(own);
  if (!isFromSong(id)) delete read().edits[bare(id)];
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
