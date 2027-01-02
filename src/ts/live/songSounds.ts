/* Synth sounds that travel with a song, so that it sounds the same in another library.

     save   every sound the lanes of the song use → SongSounds (songSources.definitions.synths)
     open   SongSounds → the bank; the sound stores of the families ask the bank before their own library

   The library is never written to. As soon as the library holds the same values, the bank lets go of a sound: from then on edits
   go to the library as always. While they differ, edits stay with the song. */

/** A sound as a song keeps it. What `params` means is known to its family only. */
export interface SongSound {
  name: string;
  params: unknown;
}
/** `version` counts the meaning of this envelope. An older app ignores the whole field and plays its library. */
export interface SongSounds {
  version: 1;
  /** Key = whole id, e.g. "holomorph:user:…". */
  sounds: Record<string, SongSound>;
}
export interface SongSoundBank {
  /** Replaces everything. `value` must come from `normalizeSongSounds`. */
  install(value: SongSounds): void;
  get(id: string): SongSound | null;
  /** An edit that belongs to the song. */
  set(id: string, params: unknown): void;
  /** The library takes over. */
  release(id: string): void;
  entries(prefix?: string): [id: string, sound: SongSound][];
  /** `replaced`: another song was opened. Otherwise a single sound was edited or released, by a store that knows already. */
  subscribe(fn: (replaced: boolean) => void): () => void;
}

const MAX_SOUNDS = 64, MAX_CHARS = 64_000;
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** Checked copy, or an error before anything was changed. Missing = a song from before, without sounds. */
export function normalizeSongSounds(value: unknown): SongSounds {
  if (value == null) return { version: 1, sounds: {} };
  if (!record(value) || !record(value.sounds)) throw new Error('The synth sounds of this song are damaged.');
  if (value.version !== 1) throw new Error('This song holds synth sounds from a newer version of XenSonar.');
  const rows = Object.entries(value.sounds);
  if (rows.length > MAX_SOUNDS) throw new Error('This song holds more than ' + MAX_SOUNDS + ' synth sounds.');
  const sounds: Record<string, SongSound> = {};
  for (const [id, sound] of rows) {
    if (!/^[a-z][a-z0-9-]*:[^\u0000-\u001f]{1,200}$/.test(id) || !record(sound) || typeof sound.name !== 'string'
      || !sound.params || typeof sound.params !== 'object' || JSON.stringify(sound.params).length > MAX_CHARS)
      throw new Error('A synth sound of this song is damaged: ' + id.slice(0, 80));
    sounds[id] = { name: sound.name.slice(0, 60) || 'Song sound', params: copy(sound.params) };
  }
  return { version: 1, sounds };
}

/** Every text in the settings of a lane; the ids of its sounds are among them, wherever a lane keeps them. */
export function textsIn(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === 'string') out.add(value);
  else if (value && typeof value === 'object') for (const inner of Object.values(value)) textsIn(inner, out);
  return out;
}

export function createSongSoundBank(): SongSoundBank {
  let bank = new Map<string, SongSound>();
  const listeners = new Set<(replaced: boolean) => void>();
  const tell = (replaced: boolean) => {
    for (const fn of [...listeners]) { try { fn(replaced); } catch { /* one family must not keep the others from hearing it */ } }
  };
  return {
    install(value) {
      const next = new Map(Object.entries(value.sounds));
      if (!bank.size && !next.size) return;
      bank = next;
      tell(true);
    },
    get: (id) => bank.get(id) ?? null,
    set(id, params) {
      const sound = bank.get(id);
      if (!sound) return;
      bank.set(id, { ...sound, params: copy(params) });
      tell(false);
    },
    release(id) { if (bank.delete(id)) tell(false); },
    entries: (prefix = '') => [...bank].filter(([id]) => id.startsWith(prefix)),
    subscribe(fn) { listeners.add(fn); return () => void listeners.delete(fn); },
  };
}

/** The one bank of the page. Lazy chunks reach it as `__XenTs_songSounds.songSounds`; importing this file there would make a second one. */
export const songSounds = createSongSoundBank();
