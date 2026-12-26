/* TS-MOD-44: Room registry, harmonic worlds catalog/journeys/recommendations,
 *            world export/notes/favorites codecs, and Commons room keymap & field simulation.
 *
 * Historical donors (origin/reference/ts-400.2):
 *   - src/external/microto/app/roomRegistry.ts
 *   - src/external/microto/domain/harmonicWorld.ts
 *   - src/external/microto/domain/worldNotes.ts
 *   - src/external/microto/domain/worldGallery.ts
 *   - src/external/microto/domain/worldFavorites.ts
 *   - src/external/microto/features/harmonicWorldRecommendations.ts
 *   - src/external/microto/features/commons/commonsKeymap.ts
 *   - src/external/microto/features/commons/harmonicAdapter.ts
 *   - src/external/microto/features/commons/commonsField.ts
 * Production carrier: src/runtime/instrument/06_rooms_and_lifecycle.js
 *   (preserves internationalized English room labels, all 13 room configs, 14 curated worlds,
 *    10 journeys, exact scoring weights & Commons simulation step semantics).
 * Zone: PURE runtime/domain module (zero DOM, zero React, zero window.* writes). */

import { clampNum } from '../core/numeric';

/* ============================================================================
 * 1. Room Registry & First-Run Discoverability (legacy `x6`, `Vx`, `Jre`, `Zre`)
 * ========================================================================== */

export type RoomId =
  | 'MAIN'
  | 'NEXUS'
  | 'TOPOLOGY'
  | 'GAME'
  | 'RESONANCE'
  | 'COMMONS'
  | 'L3LAB'
  | 'PLATFORMER'
  | 'HEXEVO'
  | 'SANDBOX'
  | 'TUNINGLAB'
  | 'WORLDLAB'
  | 'WORLDGALLERY';

export interface TopNavRoom {
  id: RoomId;
  label: string;
  activeClass: string;
  intentLabel?: string;
  pointerHint?: string;
  firstRunHint?: string;
  firstRunStorageKey?: string;
}

export interface RoomFirstRunConfig {
  hint: string;
  storageKey: string;
}

/** Legacy `x6` */
export const TOP_NAV_ROOMS: readonly TopNavRoom[] = [
  {
    id: 'MAIN',
    label: 'I. THE INSTRUMENT',
    activeClass: 'bg-white text-black',
    intentLabel: 'Welcome \xB7 Enable audio',
  },
  {
    id: 'NEXUS',
    label: 'II. THE NEXUS',
    activeClass: 'bg-white text-black',
    intentLabel: 'Welcome \xB7 Enable audio',
  },
  {
    id: 'TOPOLOGY',
    label: 'III. TOPOLOGICAL MANIFOLD',
    activeClass: 'bg-white text-black',
    intentLabel: 'Explore topology field',
    pointerHint:
      'Wander the cursor to hear the pitch landscape; activate Mycelium to start motion and follow how the field responds.',
    firstRunHint:
      'Move cursor to drive pitch \xB7 Activate Mycelium to start \xB7 See legend (?) for keys',
    firstRunStorageKey: 'xensonar_topology_hint_seen',
  },
  {
    id: 'GAME',
    label: 'IV. IRRLICHT ARENA',
    activeClass: 'bg-amber-200 text-black',
    intentLabel: 'Projectile game loop',
    pointerHint:
      'Move the cursor to read the battlefield and HUD first; then add keyboard movement and shots when you want the full arena loop.',
    firstRunHint: 'A/D or arrows to move, Space to shoot \xB7 See legend (?) for keys',
    firstRunStorageKey: 'xensonar_arena_hint_seen',
  },
  {
    id: 'RESONANCE',
    label: 'V. XENSONAR SYNTH',
    activeClass: 'bg-purple-300 text-black',
    intentLabel: 'Synth + agents + groove',
    pointerHint:
      'Move the cursor over the synth canvas to hear the microtonal grid; right-click sets the grid root note (snaps like left-click, or right-click any left-edge triangle incl. muted); click the Echo icon in the status bar to toggle echo; Wave and Groove panels for texture.',
    firstRunHint:
      'Move mouse to change pitch \xB7 Right-click sets grid root \xB7 Click Echo icon in status bar to toggle echo \xB7 Shell bar shows Interval (when grid on) + Root pills \xB7 See legend (?) for keys',
    firstRunStorageKey: 'xensonar_resonance_hint_seen',
  },
  {
    id: 'COMMONS',
    label: 'VI. RESONANCE COMMONS',
    activeClass: 'bg-emerald-300 text-black',
    intentLabel: 'JI/EDO practice space',
    pointerHint:
      'Glide the cursor through the shared field to stir agents; watch pulses and wisps react; no keyboard needed to explore the mood.',
    firstRunHint:
      '\u2190 \u2192 \u2191 \u2193 move, Space/Click fire pulse \xB7 A\u2013L toggle agents \xB7 See legend (?)',
    firstRunStorageKey: 'xensonar_commons_hint_seen',
  },
  {
    id: 'L3LAB',
    label: 'VII. L3 WORKSPACE',
    activeClass: 'bg-blue-300 text-black',
    intentLabel: 'L3 combat practice',
    pointerHint:
      'Aim with the mouse and fire sector waves; experiment with different angles and timings to feel the spatial rhythm.',
    firstRunHint: 'Y/X/C/V sector waves, mouse or arrows to aim \xB7 See legend (?) for keys',
    firstRunStorageKey: 'xensonar_l3_hint_seen',
  },
  {
    id: 'PLATFORMER',
    label: 'VIII. JUMP RUN JAM',
    activeClass: 'bg-cyan-300 text-black',
    intentLabel: 'Jump + Run soundtrack',
    pointerHint:
      'Start the route, then watch and listen: treat it as a living soundtrack and HUD even if you only poke with the mouse.',
    firstRunHint: 'Left/Right or A/D to move, Space to jump \xB7 See legend (?) for keys',
    firstRunStorageKey: 'xensonar_platformer_hint_seen',
  },
  {
    id: 'HEXEVO',
    label: 'IX. HEX EVO',
    activeClass: 'bg-fuchsia-300 text-black',
    intentLabel: 'Pantoffeltier \u2192 Melodic Loop',
    pointerHint:
      'Play Hex Evo until a paramecium becomes controllable. Then send it to Melodic Loop with the in-game button: mPRG projects DNA, movement, and action ecology as note blocks.',
    firstRunHint:
      'Hex Evo in the mPRG host \xB7 create a creature first, then \u2018Send paramecium to Melodic Loop\u2019',
    firstRunStorageKey: 'xensonar_hex_evo_hint_seen',
  },
  {
    id: 'SANDBOX',
    label: 'X. SANDBOX',
    activeClass: 'bg-neutral-400 text-black',
    intentLabel: 'Minimal click-to-play',
    pointerHint:
      'Click anywhere on the canvas to hear single tones; drag slowly to trace how pitch flows across the space.',
    firstRunHint: 'Click canvas to play tone \xB7 See legend (?) for keys',
    firstRunStorageKey: 'xensonar_sandbox_hint_seen',
  },
  {
    id: 'TUNINGLAB',
    label: 'XI. TUNING LAB',
    activeClass: 'bg-teal-300 text-black',
    intentLabel: 'Cursor-driven pitch',
    pointerHint:
      'Move the cursor vertically to sweep pitch; click or Space to play. Toggle JI grid (G or button) to snap to just-intonation ratios.',
    firstRunHint:
      'Move cursor for pitch, click or Space to play; G toggles JI grid \xB7 See legend (?) for keys',
    firstRunStorageKey: 'xensonar_tuninglab_hint_seen',
  },
  {
    id: 'WORLDLAB',
    label: 'XII. WORLD LAB',
    activeClass: 'bg-indigo-300 text-black',
    intentLabel: 'Inspect harmonic worlds',
    pointerHint:
      'Inspect the active harmonic world: see tuning, groove, tags, and raw export JSON for sharing or future editing.',
    firstRunHint:
      'Use World Lab to understand the current harmonic world\u2019s structure and export JSON you can save or tweak.',
    firstRunStorageKey: 'xensonar_worldlab_hint_seen',
  },
  {
    id: 'WORLDGALLERY',
    label: 'XIII. WORLD GALLERY',
    activeClass: 'bg-fuchsia-300 text-black',
    intentLabel: 'Browse harmonic worlds',
    pointerHint:
      'Browse named harmonic worlds; click a world to load it into the synth, then follow the World Journey strip into other rooms.',
    firstRunHint:
      'Scroll the gallery, pick a world, then jump into Resonance or other rooms via the journey strip. See legend (?) for keys.',
    firstRunStorageKey: 'xensonar_worldgallery_hint_seen',
  },
];

/** Legacy `Vx` */
export function getRoomMeta(roomId: string): TopNavRoom {
  const entry = TOP_NAV_ROOMS.find((room) => room.id === roomId);
  if (!entry) {
    throw new Error(`[XENSONAR] Missing roomRegistry entry for "${roomId}".`);
  }
  return entry;
}

/** Legacy `Jre` */
export function getRoomFirstRunConfig(roomId: string): RoomFirstRunConfig | null {
  const room = getRoomMeta(roomId);
  if (!room.firstRunHint || !room.firstRunStorageKey) {
    return null;
  }
  return { hint: room.firstRunHint, storageKey: room.firstRunStorageKey };
}

/** Legacy `Zre` */
export function requireRoomFirstRunConfig(roomId: string): RoomFirstRunConfig {
  const config = getRoomFirstRunConfig(roomId);
  if (!config) {
    throw new Error(`[XENSONAR] Missing first-run room discoverability config for "${roomId}".`);
  }
  return config;
}

/* ============================================================================
 * 2. Harmonic World Serialization, Equality, Notes & Favorites
 *    (legacy `rae`, `aae`, `JF`, `M6`, `w6`, `oae`, `iae`, `R6`, `ZF`, `yae`, `Sae`, `g4`, `vae`, `Aae`, `wae`, `Bae`, `Dae`, `Nae`)
 * ========================================================================== */

export type HarmonicWorldIntensity = 'light' | 'balanced' | 'dense';

export interface HarmonicWorldProfile {
  intensity: HarmonicWorldIntensity;
}

export interface HarmonicWorld {
  id: string | null;
  label: string | null;
  description: string | null;
  baseFreq: number;
  gridTuning: string;
  quantizeOn: boolean;
  quantizeBpm: number;
  quantizeSubdivision: string;
  tags: string[];
  profile: HarmonicWorldProfile;
  mood?: string | null;
}

export interface HarmonicWorldExport extends HarmonicWorld {
  version: number;
  exportedAt: string;
}

export const HARMONIC_WORLD_EXPORT_VERSION = 1;
export const WORLD_NOTES_STORAGE_KEY = 'xensonar.worldNotes.v1';
export const WORLD_FAVORITES_STORAGE_KEY = 'xensonar.worldFavorites.v1';

/** Legacy `rae` */
export function formatHarmonicWorldMeta(world: HarmonicWorld): string {
  const parts: string[] = [];
  if (Number.isFinite(world.baseFreq)) {
    parts.push(`${world.baseFreq.toFixed(2)} Hz`);
  }
  if (world.gridTuning) {
    parts.push(world.gridTuning.toUpperCase());
  }
  if (world.quantizeOn) {
    parts.push(`1/${world.quantizeSubdivision} groove`);
  } else {
    parts.push('Free time');
  }
  if (world.profile?.intensity) {
    parts.push(`Intensity: ${world.profile.intensity}`);
  }
  return parts.join(' \xB7 ');
}

/** Legacy `JF` */
export function exportHarmonicWorld(
  world: HarmonicWorld,
  exportedAt: string = new Date().toISOString()
): HarmonicWorldExport {
  return {
    version: HARMONIC_WORLD_EXPORT_VERSION,
    id: world.id,
    label: world.label,
    description: world.description,
    baseFreq: world.baseFreq,
    gridTuning: world.gridTuning,
    quantizeOn: world.quantizeOn,
    quantizeBpm: world.quantizeBpm,
    quantizeSubdivision: world.quantizeSubdivision,
    tags: [...world.tags],
    profile: { ...world.profile },
    mood: world.mood ?? undefined,
    exportedAt,
  };
}

/** Legacy `M6` */
export function areHarmonicWorldsEqual(a: HarmonicWorld, b: HarmonicWorld): boolean {
  if (a.id != null && a.id !== '' && b.id != null && b.id !== '') {
    return a.id === b.id;
  }
  return !(
    a.gridTuning !== b.gridTuning ||
    Math.abs(a.baseFreq - b.baseFreq) > 0.01 ||
    a.quantizeOn !== b.quantizeOn ||
    a.quantizeSubdivision !== b.quantizeSubdivision ||
    Math.abs(a.quantizeBpm - b.quantizeBpm) > 0.5
  );
}

/** Legacy `oae` */
export function parseWorldNotesMap(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return !parsed || typeof parsed !== 'object' ? {} : (parsed as Record<string, string>);
  } catch {
    return {};
  }
}

/** Legacy `iae` */
export function stringifyWorldNotesMap(notes: Record<string, string>): string {
  try {
    return JSON.stringify(notes);
  } catch {
    return '{}';
  }
}

/** Legacy `R6` */
export function resolveWorldNoteKey(
  world: Pick<HarmonicWorld, 'id' | 'label' | 'gridTuning' | 'baseFreq'>
): string {
  if (world.id) return `id:${world.id}`;
  if (world.label) return `label:${world.label}`;
  return `grid:${world.gridTuning}:${world.baseFreq.toFixed(4)}`;
}

/** Legacy `yae` */
export function parseWorldFavoritesList(raw: string | null | undefined): HarmonicWorldExport[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HarmonicWorldExport[]) : [];
  } catch {
    return [];
  }
}

/** Legacy `Sae` */
export function stringifyWorldFavoritesList(favorites: readonly HarmonicWorldExport[]): string {
  try {
    return JSON.stringify(favorites);
  } catch {
    return '[]';
  }
}

/** Legacy `g4` */
export function isWorldFavorited(
  favorites: readonly HarmonicWorld[],
  world: HarmonicWorld
): boolean {
  return favorites.some((entry) => areHarmonicWorldsEqual(entry, world));
}

/** Legacy `vae` */
export function addWorldFavorite(
  favorites: readonly HarmonicWorldExport[],
  world: HarmonicWorld,
  exportedAt?: string
): HarmonicWorldExport[] {
  const exported = exportHarmonicWorld(world, exportedAt);
  const exists = favorites.some((entry) =>
    entry.id && exported.id && entry.id === exported.id
      ? true
      : entry.gridTuning === exported.gridTuning &&
        Math.abs(entry.baseFreq - exported.baseFreq) < 1e-4 &&
        entry.quantizeOn === exported.quantizeOn &&
        entry.quantizeSubdivision === exported.quantizeSubdivision &&
        Math.abs(entry.quantizeBpm - exported.quantizeBpm) < 1e-4
  );
  if (exists) {
    return favorites as HarmonicWorldExport[];
  }
  return [exported, ...favorites].slice(0, 24);
}

/** Legacy `Aae` */
export function removeWorldFavorite(
  favorites: readonly HarmonicWorldExport[],
  target: Pick<HarmonicWorldExport, 'exportedAt'>
): HarmonicWorldExport[] {
  return target.exportedAt
    ? favorites.filter((entry) => entry.exportedAt !== target.exportedAt)
    : (favorites as HarmonicWorldExport[]);
}

/** Legacy `wae` */
export function formatQuantizationSummary(slice: {
  quantizeOn: boolean;
  quantizeBpm: number;
  quantizeSubdivision: string;
}): string {
  return slice.quantizeOn
    ? `Quantisierung: ${Math.round(slice.quantizeBpm)} BPM \xB7 1/${slice.quantizeSubdivision}`
    : 'Quantisierung: frei';
}

/** Legacy `Bae` */
export const GRID_TUNING_LABELS: Readonly<Record<string, string>> = {
  ji: 'Just Intonation',
  bp: 'Bohlen\u2013Pierce',
  '12edo': '12-EDO',
  '17edo': '17-EDO',
  '19edo': '19-EDO',
  '22edo': '22-EDO',
  '31edo': '31-EDO',
};

/** Legacy `Dae` */
export function formatGridTuningLabel(gridTuning: string | null | undefined): string | undefined {
  if (!gridTuning) return undefined;
  return GRID_TUNING_LABELS[gridTuning] ?? gridTuning.toUpperCase();
}

/** Legacy `Nae` */
export function resolveCommonsHarmonicLabels(
  world: Pick<HarmonicWorld, 'label' | 'gridTuning'> | null | undefined,
  fallbackSystem?: string | null
): { modeLabel?: string; tuningLabel?: string } {
  if (!world) {
    return fallbackSystem
      ? { modeLabel: fallbackSystem === 'ji' ? 'Just Intonation' : '12 EDO', tuningLabel: undefined }
      : {};
  }
  const tuningLabel = formatGridTuningLabel(world.gridTuning);
  return { modeLabel: world.label ?? tuningLabel, tuningLabel };
}

/* ============================================================================
 * 3. Curated Harmonic Worlds Catalog, Journeys & Room Recommendations
 *    (legacy `cae`, `p4`, `uae`, `dae`, `mae`, `k6`, `pae`, `hae`)
 * ========================================================================== */

export interface HarmonicWorldJourney {
  id: string;
  label: string;
  description: string;
  worldIds: readonly string[];
  kind?: 'training';
}

/** Legacy `cae` */
export const CURATED_HARMONIC_WORLD_DEFS: readonly HarmonicWorld[] = [
  {
    id: 'ji-commons-practice-space',
    label: 'JI \xB7 Commons Practice Space',
    description:
      'Just Intonation practice orbit tuned for Commons and Arena: warm pad grid with gentle chimes on a steady 1/16 groove.',
    baseFreq: 220,
    gridTuning: 'ji',
    quantizeOn: true,
    quantizeBpm: 92,
    quantizeSubdivision: '16',
    tags: ['Just Intonation', 'Commons', 'Practice', 'Groove'],
    profile: { intensity: 'balanced' },
    mood: 'Practice',
  },
  {
    id: 'ji-commons-wash-orbit',
    label: 'JI \xB7 Commons Wash Orbit',
    description:
      'Just Intonation wash orbit for Commons: warm pad chords and slow chimes on a 1/16 wash grid for shared-field listening.',
    baseFreq: 220,
    gridTuning: 'ji',
    quantizeOn: true,
    quantizeBpm: 76,
    quantizeSubdivision: '16',
    tags: ['Just Intonation', 'Commons', 'Wash', 'Practice'],
    profile: { intensity: 'balanced' },
    mood: 'Warm',
  },
  {
    id: 'ji-warm-constellation',
    label: 'JI \xB7 Warm Constellation',
    description: 'Just Intonation drone with balanced groove and constellation-friendly density.',
    baseFreq: 220,
    gridTuning: 'ji',
    quantizeOn: true,
    quantizeBpm: 96,
    quantizeSubdivision: '16',
    tags: ['Just Intonation', 'Groove', 'Constellation'],
    profile: { intensity: 'balanced' },
    mood: 'Warm',
  },
  {
    id: 'bp-wash-orbit',
    label: 'BP \xB7 Wash Orbit',
    description: 'Non-octave Bohlen\u2013Pierce wash with dense rhythmic texture.',
    baseFreq: 330,
    gridTuning: 'bp',
    quantizeOn: true,
    quantizeBpm: 120,
    quantizeSubdivision: '64',
    tags: ['Bohlen\u2013Pierce', 'Non-octave', 'Wash'],
    profile: { intensity: 'dense' },
    mood: 'Ethereal',
  },
  {
    id: 'bp-glass-halo',
    label: 'BP \xB7 Glass Halo',
    description:
      'Introductory Bohlen\u2013Pierce glass halo world: a clear 1/32 grid with gentle motion for hearing the non-octave colours before stepping into denser motion worlds.',
    baseFreq: 330,
    gridTuning: 'bp',
    quantizeOn: true,
    quantizeBpm: 84,
    quantizeSubdivision: '32',
    tags: ['Bohlen\u2013Pierce', 'Intro', 'Glass', 'Practice'],
    profile: { intensity: 'light' },
    mood: 'Ethereal',
  },
  {
    id: 'bp-lantern-run',
    label: 'BP \xB7 Lantern Run',
    description:
      'Non-octave Bohlen\u2013Pierce lantern pulses tuned for motion: a clear 1/16 grid that pairs naturally with Arena and Jump Run rooms.',
    baseFreq: 330,
    gridTuning: 'bp',
    quantizeOn: true,
    quantizeBpm: 102,
    quantizeSubdivision: '16',
    tags: ['Bohlen\u2013Pierce', 'Arena', 'Platformer', 'Practice'],
    profile: { intensity: 'balanced' },
    mood: 'Rhythmic',
  },
  {
    id: '19edo-light-lattice',
    label: '19-EDO \xB7 Light Lattice',
    description: 'Light-touch 19-EDO lattice with free-time feel for exploratory play.',
    baseFreq: 261.63,
    gridTuning: '19edo',
    quantizeOn: false,
    quantizeBpm: 110,
    quantizeSubdivision: '32',
    tags: ['19-EDO', 'Microtonal', 'Free-time'],
    profile: { intensity: 'light' },
    mood: 'Exploratory',
  },
  {
    id: '19edo-training-orbit',
    label: '19-EDO \xB7 Training Orbit',
    description:
      '19-EDO motion-training world at mid register: a clear 1/32 human grid tuned for precise, repeatable ladder practice that bridges the 12-EDO reference and 19-EDO drift orbits.',
    baseFreq: 220,
    gridTuning: '19edo',
    quantizeOn: true,
    quantizeBpm: 100,
    quantizeSubdivision: '32',
    tags: ['19-EDO', 'Ladder', 'Training', 'Arena', 'Platformer'],
    profile: { intensity: 'balanced' },
    mood: 'Training',
  },
  {
    id: '22edo-arena-pulsefield',
    label: '22-EDO \xB7 Arena Pulsefield',
    description:
      '22-EDO copper pulses on a steady 1/16 grid; tuned as a clear rhythmic practice orbit that still reveals quarter-tone colour.',
    baseFreq: 220,
    gridTuning: '22edo',
    quantizeOn: true,
    quantizeBpm: 104,
    quantizeSubdivision: '16',
    tags: ['22-EDO', 'Arena', 'Practice', 'Pulse'],
    profile: { intensity: 'balanced' },
    mood: 'Rhythmic',
  },
  {
    id: '22edo-training-bridge',
    label: '22-EDO \xB7 Training Bridge',
    description:
      '22-EDO training bridge at mid register: a clear 1/32 human grid that makes it easy to hear and repeat quarter-tone steps when coming from the 12-EDO reference orbit.',
    baseFreq: 220,
    gridTuning: '22edo',
    quantizeOn: true,
    quantizeBpm: 96,
    quantizeSubdivision: '32',
    tags: ['22-EDO', 'Ladder', 'Training'],
    profile: { intensity: 'balanced' },
    mood: 'Training',
  },
  {
    id: '22edo-commons-wash-ladder',
    label: '22-EDO \xB7 Commons Wash Ladder',
    description:
      '22-EDO commons wash world: copper bell chords and shimmer particles over a 1/16 wash grid tuned for shared-field quarter-tone practice and gentle motion.',
    baseFreq: 220,
    gridTuning: '22edo',
    quantizeOn: true,
    quantizeBpm: 84,
    quantizeSubdivision: '16',
    tags: ['22-EDO', 'Commons', 'Wash', 'Practice'],
    profile: { intensity: 'balanced' },
    mood: 'Warm',
  },
  {
    id: '31edo-training-orbit',
    label: '31-EDO \xB7 Training Orbit',
    description:
      '31-EDO motion-training world: a clear 1/32 human grid at mid register tuned for precise, repeatable ladder practice in Arena and Platformer.',
    baseFreq: 220,
    gridTuning: '31edo',
    quantizeOn: true,
    quantizeBpm: 104,
    quantizeSubdivision: '32',
    tags: ['31-EDO', 'Arena', 'Platformer', 'Practice'],
    profile: { intensity: 'balanced' },
    mood: 'Training',
  },
  {
    id: '17edo-training-ladder',
    label: '17-EDO \xB7 Training Ladder',
    description:
      '17-EDO ladder-training world at mid register: a clear 1/32 human grid tuned for precise, repeatable microtonal step practice that bridges familiar 12-EDO and Just Intonation colours.',
    baseFreq: 220,
    gridTuning: '17edo',
    quantizeOn: true,
    quantizeBpm: 96,
    quantizeSubdivision: '32',
    tags: ['17-EDO', 'Ladder', 'Training'],
    profile: { intensity: 'balanced' },
    mood: 'Training',
  },
  {
    id: 'tuninglab-reference-orbit',
    label: 'Tuning Lab \xB7 Reference Orbit',
    description:
      'Neutral reference world for tuning experiments: steady 12-EDO grid at concert A with gentle wash for comparing JI, EDOs, and BP scenes.',
    baseFreq: 440,
    gridTuning: '12edo',
    quantizeOn: true,
    quantizeBpm: 96,
    quantizeSubdivision: '16',
    tags: ['Tuning Lab', 'Reference', '12-EDO'],
    profile: { intensity: 'balanced' },
    mood: 'Neutral',
  },
  {
    id: 'ji-interval-ear-orbit',
    label: 'JI \xB7 Interval Ear Orbit',
    description:
      'Ear-training Just Intonation world: calm wash grid with minimal motion so pure intervals and small tuning bends stay in focus.',
    baseFreq: 220,
    gridTuning: 'ji',
    quantizeOn: true,
    quantizeBpm: 72,
    quantizeSubdivision: '16',
    tags: ['Just Intonation', 'Ear training', 'Intervals', 'Practice'],
    profile: { intensity: 'light' },
    mood: 'Training',
  },
];

/** Legacy `p4` */
export const CURATED_HARMONIC_WORLDS: readonly HarmonicWorldExport[] =
  CURATED_HARMONIC_WORLD_DEFS.map((world) => exportHarmonicWorld(world));

/** Legacy `uae` */
export const HARMONIC_WORLD_JOURNEYS: readonly HarmonicWorldJourney[] = [
  {
    id: 'reference-ji-19edo',
    label: 'Reference \u2192 JI \u2192 19-EDO',
    description:
      'Start from a neutral 12-EDO reference orbit, then step into a warm JI constellation and a light 19-EDO lattice to hear how tuning bends the same grid.',
    worldIds: ['tuninglab-reference-orbit', 'ji-warm-constellation', '19edo-light-lattice'],
  },
  {
    id: 'ji-practice-motion',
    label: 'JI Practice \u2192 Motion Rooms',
    description:
      'Start in a steady Just Intonation practice space, then carry that same harmonic world into motion rooms for Arena/Platformer practice and shared-field play.',
    worldIds: ['ji-commons-practice-space', '22edo-arena-pulsefield', 'bp-lantern-run'],
  },
  {
    id: 'reference-to-bp',
    label: 'Reference \u2192 BP',
    description:
      'Begin in the 12-EDO reference orbit, then jump into a dense Bohlen\u2013Pierce wash orbit to compare octave-based and non-octave harmonic worlds.',
    worldIds: ['tuninglab-reference-orbit', 'bp-wash-orbit'],
  },
  {
    id: 'arena-commons-platformer',
    label: 'Arena \u2192 Commons \u2192 Platformer',
    description:
      'Walk a rhythmic path: start in a 22-EDO arena pulsefield, cool down in a shared JI commons wash, then listen to the same world drive the Jump Run soundtrack.',
    worldIds: ['22edo-arena-pulsefield', 'ji-warm-constellation', 'tuninglab-reference-orbit'],
  },
  {
    id: 'reference-bp-intro',
    label: 'Reference \u2192 BP Intro',
    description:
      'Start in the neutral 12-EDO reference orbit, then move into a gentle Bohlen\u2013Pierce glass halo before stepping into the BP lantern run motion world.',
    worldIds: ['tuninglab-reference-orbit', 'bp-glass-halo', 'bp-lantern-run'],
    kind: 'training',
  },
  {
    id: 'bp-motion-training',
    label: 'BP Motion Training',
    description:
      'Train motion in the non-octave Bohlen\u2013Pierce world: start with a clear 1/16 BP Lantern Run orbit, then move into a denser BP Wash Orbit for flowing, high-density practice.',
    worldIds: ['bp-lantern-run', 'bp-wash-orbit'],
    kind: 'training',
  },
  {
    id: 'reference-31edo-training',
    label: 'Reference \u2192 31-EDO Training',
    description:
      'Start in the neutral 12-EDO reference orbit, then step into a 31-EDO training world tuned for precise ladder practice that carries into Arena and Platformer.',
    worldIds: ['tuninglab-reference-orbit', '31edo-training-orbit'],
    kind: 'training',
  },
  {
    id: 'reference-22edo-bridge',
    label: 'Reference \u2192 22-EDO Bridge',
    description:
      'Begin in the neutral 12-EDO reference orbit, then move into a 22-EDO training bridge world before stepping into the 22-EDO arena pulsefield for motion practice.',
    worldIds: [
      'tuninglab-reference-orbit',
      '22edo-training-bridge',
      '22edo-commons-wash-ladder',
      '22edo-arena-pulsefield',
    ],
    kind: 'training',
  },
  {
    id: 'reference-17edo-ladder',
    label: 'Reference \u2192 17-EDO Ladder',
    description:
      'Start in the neutral 12-EDO reference orbit, then move into a 17-EDO training ladder world to feel microtonal steps between familiar semitones before carrying the same shapes into motion rooms.',
    worldIds: ['tuninglab-reference-orbit', '17edo-training-ladder'],
    kind: 'training',
  },
  {
    id: 'reference-19edo-training',
    label: 'Reference \u2192 19-EDO Training',
    description:
      'Start in the neutral 12-EDO reference orbit, then move into a 19-EDO training orbit tuned for microtonal ladder practice before exploring freer 19-EDO drift worlds.',
    worldIds: ['tuninglab-reference-orbit', '19edo-training-orbit', '19edo-light-lattice'],
    kind: 'training',
  },
];

/** Legacy `dae` / `fae` */
export function recommendRoomsForWorld(world: HarmonicWorld): RoomId[] {
  const tags = new Set(world.tags.map((tag) => tag.toLowerCase()));
  const candidates: RoomId[] = ['RESONANCE'];

  if (
    tags.has('commons') ||
    tags.has('practice') ||
    tags.has('training') ||
    tags.has('just intonation') ||
    world.gridTuning === 'ji'
  ) {
    candidates.push('COMMONS');
  }
  if (tags.has('combat') || tags.has('l3') || world.profile?.intensity === 'dense') {
    candidates.push('L3LAB');
  }
  if (tags.has('arena') || tags.has('game') || tags.has('groove')) {
    candidates.push('GAME');
  }
  if (tags.has('platformer') || tags.has('jump run')) {
    candidates.push('PLATFORMER');
  }
  if (world.gridTuning !== '12edo') {
    candidates.push('TOPOLOGY');
  }

  const seen = new Set<RoomId>();
  const unique: RoomId[] = [];
  for (const room of candidates) {
    if (!seen.has(room)) {
      seen.add(room);
      unique.push(room);
    }
  }
  return unique;
}

/** Legacy `mae` / `gae` */
export function recommendWorldsForRoom(
  roomId: string,
  options?: { limit?: number }
): HarmonicWorldExport[] {
  const limit = options?.limit ?? 4;
  const ranked = CURATED_HARMONIC_WORLDS.map((world) => {
    const tags = new Set(world.tags.map((tag) => tag.toLowerCase()));
    const mood = (world.mood ?? '').toLowerCase();
    let score = 0;

    if (roomId === 'RESONANCE') {
      score += 1;
      if (tags.has('groove') || tags.has('wash') || tags.has('tight')) score += 1;
    }
    if (roomId === 'COMMONS') {
      if (
        tags.has('commons') ||
        tags.has('practice') ||
        tags.has('training') ||
        tags.has('just intonation')
      ) {
        score += 3;
      }
      if (world.gridTuning === 'ji') score += 1;
    }
    if (roomId === 'GAME') {
      if (tags.has('arena') || tags.has('pulse') || tags.has('groove')) score += 3;
      if (tags.has('platformer') || tags.has('practice')) score += 1;
    }
    if (roomId === 'PLATFORMER') {
      if (tags.has('platformer') || tags.has('jump run')) score += 3;
      if (tags.has('arena') || tags.has('practice')) score += 1;
    }
    if (roomId === 'TOPOLOGY') {
      if (world.gridTuning !== '12edo') score += 2;
      if (tags.has('microtonal') || tags.has('starscape')) score += 1;
    }
    if (roomId === 'TUNINGLAB') {
      if (tags.has('tuning lab') || mood.includes('neutral')) score += 3;
      if (tags.has('ladder') || tags.has('training')) score += 2;
      if (tags.has('reference')) score += 2;
    }
    if (roomId === 'L3LAB') {
      if (tags.has('l3') || tags.has('combat')) score += 3;
      if (world.profile.intensity === 'dense') score += 1;
    }
    if (roomId === 'SANDBOX') {
      if (mood.includes('neutral') || tags.has('reference')) score += 2;
      if (world.profile.intensity === 'light' || world.profile.intensity === 'balanced') score += 1;
    }
    if (roomId === 'WORLDLAB' || roomId === 'WORLDGALLERY') {
      if (world.label && world.description) score += 2;
      if (world.tags.length > 0) score += 1;
    }
    return { world, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.world);

  return ranked.length > 0 ? ranked : CURATED_HARMONIC_WORLDS.slice(0, limit);
}

/** Legacy `k6` */
export function expandWorldIdAliases(worldId: string): string[] {
  const aliases = new Set<string>();
  aliases.add(worldId);
  if (worldId.includes('_')) {
    aliases.add(worldId.replace(/_/g, '-'));
  }
  const edoMatch = /^edo(\d+)_(.+)$/.exec(worldId);
  if (edoMatch) {
    const [, divisions, suffix] = edoMatch;
    aliases.add(`${divisions}edo-${suffix.replace(/_/g, '-')}`);
  }
  return Array.from(aliases);
}

/** Legacy `pae` */
export function findJourneyStepForWorld(
  journey: Pick<HarmonicWorldJourney, 'worldIds'>,
  worldId: string | null | undefined
): { index: number; total: number } | null {
  if (!worldId) return null;
  const ids = journey.worldIds;
  if (ids.length === 0) return null;
  const aliases = expandWorldIdAliases(worldId);
  let foundIndex = -1;
  for (let i = 0; i < ids.length; i += 1) {
    if (aliases.includes(ids[i])) {
      foundIndex = i;
      break;
    }
  }
  return foundIndex === -1 ? null : { index: foundIndex, total: ids.length };
}

/** Legacy `hae` */
export function findJourneysContainingWorld(
  worldId: string | null | undefined
): HarmonicWorldJourney[] {
  if (!worldId) return [];
  const aliases = expandWorldIdAliases(worldId);
  return HARMONIC_WORLD_JOURNEYS.filter((journey) =>
    journey.worldIds.some((id) => aliases.includes(id))
  );
}

/* ============================================================================
 * 4. Commons Room Keymap, Pointer Projection & Resonance Field Simulation
 *    (legacy `P6`, `kae`, `b4`, `Pae`, `Iae`, `Fae`, `Tae`, `Oae`, `C1`, `_ae`, `zae`, `jae`, `Hae`)
 * ========================================================================== */

export type CommonsKeyDownAction =
  | { type: 'cursor'; dir: 'left' | 'right' | 'up' | 'down' }
  | { type: 'action' }
  | { type: 'agentToggle'; index: number };

/** Legacy `P6` */
export const COMMONS_AGENT_KEYS: readonly string[] = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];

/** Legacy `kae` */
export function buildCommonsKeyDownMap(): Record<string, CommonsKeyDownAction> {
  const map: Record<string, CommonsKeyDownAction> = {
    ArrowLeft: { type: 'cursor', dir: 'left' },
    ArrowRight: { type: 'cursor', dir: 'right' },
    ArrowUp: { type: 'cursor', dir: 'up' },
    ArrowDown: { type: 'cursor', dir: 'down' },
    ' ': { type: 'action' },
  };
  COMMONS_AGENT_KEYS.forEach((key, index) => {
    map[key] = { type: 'agentToggle', index };
  });
  return map;
}

/** Legacy `b4` */
export const COMMONS_KEYDOWN_MAP: Readonly<Record<string, CommonsKeyDownAction>> =
  buildCommonsKeyDownMap();

/** Legacy `Pae` */
export function lookupCommonsKeyAction(key: string): CommonsKeyDownAction | undefined {
  return COMMONS_KEYDOWN_MAP[key] ?? COMMONS_KEYDOWN_MAP[key.toLowerCase()];
}

export interface CanvasPointerProjectionArgs {
  clientX: number;
  clientY: number;
  rectLeft: number;
  rectTop: number;
  rectWidth: number;
  rectHeight: number;
  canvasWidth: number;
  canvasHeight: number;
}

/** Legacy `Iae` */
export function projectClientPointerToCanvas({
  clientX,
  clientY,
  rectLeft,
  rectTop,
  rectWidth,
  rectHeight,
  canvasWidth,
  canvasHeight,
}: CanvasPointerProjectionArgs): { x: number; y: number } {
  const safeRectW = Math.max(1, rectWidth);
  const safeRectH = Math.max(1, rectHeight);
  const safeCanvasW = Math.max(1, canvasWidth);
  const safeCanvasH = Math.max(1, canvasHeight);
  const x = ((clientX - rectLeft) / safeRectW) * safeCanvasW;
  const y = ((clientY - rectTop) / safeRectH) * safeCanvasH;
  return { x: clampNum(x, 0, safeCanvasW), y: clampNum(y, 0, safeCanvasH) };
}

export const COMMONS_CANVAS_WIDTH = 1100;
export const COMMONS_CANVAS_HEIGHT = 560;
export const COMMONS_JI_RATIOS: readonly number[] = [
  1,
  9 / 8,
  6 / 5,
  5 / 4,
  4 / 3,
  3 / 2,
  8 / 5,
  5 / 3,
  15 / 8,
];

/** Legacy `C1` */
export function distance2D(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x1 - x2, y1 - y2);
}

export interface CommonsRatioEntry {
  ratio: number;
  label: string;
}

export interface CommonsAgent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ratio: number;
  label: string;
  glow: number;
  enabled: boolean;
}

export interface CommonsPulse {
  x: number;
  y: number;
  r: number;
  life: number;
}

export interface CommonsBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export interface CommonsFieldState {
  cursorX: number;
  cursorY: number;
  wispX: number;
  wispY: number;
  wispVx: number;
  wispVy: number;
  t: number;
  score: number;
  integrity: number;
  pulses: CommonsPulse[];
  bolts: CommonsBolt[];
  agents: CommonsAgent[];
  pulseAt: number;
  boltAt: number;
  clockAt: number;
  queuedHits: number[];
}

export interface CommonsStepConfig {
  bpm: number;
  grooveOn: boolean;
  pulsePower: number;
  width: number;
  height: number;
}

export interface CommonsHudSnapshot {
  score: number;
  integrity: number;
  queued: number;
  state: 'Verdichtete Resonanz' | 'Resonance Open' | 'Feld unter Druck';
}

/** Legacy `_ae` */
export function buildCommonsRatioPalette(harmonicSystem: string): CommonsRatioEntry[] {
  if (harmonicSystem === 'edo12') {
    return Array.from({ length: 9 }, (_, index) => ({
      ratio: Math.pow(2, index / 12),
      label: index === 0 ? 'Root' : `${index}`,
    }));
  }
  return COMMONS_JI_RATIOS.map((ratio, index) => ({
    ratio,
    label: index === 0 ? 'Root' : `${ratio.toFixed(3).replace('.', '/')}`,
  }));
}

/** Legacy `zae` */
export function createCommonsAgents(
  harmonicSystem: string,
  width: number,
  height: number,
  random: () => number = Math.random
): CommonsAgent[] {
  const palette = buildCommonsRatioPalette(harmonicSystem);
  return palette.map((entry, index) => {
    const angle = (Math.PI * 2 * index) / palette.length;
    const radius = 120 + (index % 3) * 42;
    return {
      x: width * 0.5 + Math.cos(angle) * radius,
      y: height * 0.46 + Math.sin(angle) * radius * 0.82,
      vx: (random() - 0.5) * 24,
      vy: (random() - 0.5) * 24,
      ratio: entry.ratio,
      label: entry.label,
      glow: 0,
      enabled: true,
    };
  });
}

/** Legacy `Hae` */
export function createInitialCommonsFieldState(
  width: number = COMMONS_CANVAS_WIDTH,
  height: number = COMMONS_CANVAS_HEIGHT
): CommonsFieldState {
  return {
    cursorX: width * 0.5,
    cursorY: height * 0.76,
    wispX: width * 0.5,
    wispY: height * 0.24,
    wispVx: 90,
    wispVy: 20,
    t: 0,
    score: 0,
    integrity: 100,
    pulses: [],
    bolts: [],
    agents: [],
    pulseAt: 0,
    boltAt: 0,
    clockAt: 0,
    queuedHits: [],
  };
}

/** Legacy `jae` */
export function stepCommonsFieldSimulation(
  state: CommonsFieldState,
  dtSec: number,
  nowMs: number,
  config: CommonsStepConfig,
  playTone?: ((freq: number, volume: number, durationSec: number) => void) | null,
  random: () => number = Math.random
): CommonsHudSnapshot {
  const { bpm, grooveOn, pulsePower, width, height } = config;
  state.t += dtSec;

  const sixteenthSec = 60 / bpm / 4;
  if (grooveOn && nowMs - state.clockAt > sixteenthSec * 1000) {
    state.clockAt = nowMs;
    const flushed = state.queuedHits.splice(0, 4);
    if (flushed.length && playTone) {
      const baseHz = 90 + (1 - state.cursorY / height) * 190;
      flushed.forEach((ratio, index) => playTone(baseHz * ratio, 0.09, 0.12 + index * 0.02));
    }
  }

  const attractorA = {
    x: width * (0.5 + Math.sin(state.t * 0.37) * 0.22),
    y: height * (0.42 + Math.cos(state.t * 0.51) * 0.16),
  };
  const attractorB = {
    x: width * (0.5 + Math.cos(state.t * 0.21 + 1.1) * 0.2),
    y: height * (0.44 + Math.sin(state.t * 0.48) * 0.14),
  };
  const deltaA = { x: attractorA.x - state.wispX, y: attractorA.y - state.wispY };
  const deltaB = { x: attractorB.x - state.wispX, y: attractorB.y - state.wispY };

  state.wispVx += (deltaA.x * 0.3 + deltaB.x * 0.22) * dtSec;
  state.wispVy += (deltaA.y * 0.3 + deltaB.y * 0.22) * dtSec;
  state.wispVx += Math.sin(state.t * 3.1) * dtSec * 68;
  state.wispVy += Math.cos(state.t * 2.7) * dtSec * 61;
  state.wispVx *= 0.985;
  state.wispVy *= 0.985;
  state.wispX = clampNum(state.wispX + state.wispVx * dtSec, 30, width - 30);
  state.wispY = clampNum(state.wispY + state.wispVy * dtSec, 30, height - 30);

  state.agents.forEach((agent, index) => {
    const orbitAngle = (Math.PI * 2 * index) / Math.max(1, state.agents.length) + state.t * 0.12;
    const targetX = width * 0.5 + Math.cos(orbitAngle) * (180 + (index % 2) * 40);
    const targetY = height * 0.46 + Math.sin(orbitAngle) * (110 + (index % 3) * 16);
    agent.vx += (targetX - agent.x) * dtSec * 0.52;
    agent.vy += (targetY - agent.y) * dtSec * 0.52;

    const wispDist = distance2D(agent.x, agent.y, state.wispX, state.wispY) + 1e-3;
    agent.vx += ((state.wispX - agent.x) / wispDist) * dtSec * 9;
    agent.vy += ((state.wispY - agent.y) / wispDist) * dtSec * 9;
    agent.vx += (random() - 0.5) * dtSec * 7;
    agent.vy += (random() - 0.5) * dtSec * 7;
    agent.vx *= 0.984;
    agent.vy *= 0.984;
    agent.x = clampNum(agent.x + agent.vx, 14, width - 14);
    agent.y = clampNum(agent.y + agent.vy, 14, height - 14);
    agent.glow = Math.max(0, agent.glow - dtSec * 1.4);
  });

  if (nowMs - state.boltAt > clampNum(1100 - state.score * 8, 440, 1200)) {
    state.boltAt = nowMs;
    const dx = state.cursorX - state.wispX;
    const dy = state.cursorY - state.wispY;
    const dist = Math.hypot(dx, dy) + 1e-3;
    state.bolts.push({
      x: state.wispX,
      y: state.wispY,
      vx: (dx / dist) * 205,
      vy: (dy / dist) * 205,
      life: 1.9,
    });
    if (playTone) {
      playTone(160 + random() * 40, 0.05, 0.07);
    }
  }

  state.bolts = state.bolts.filter((bolt) => {
    bolt.x += bolt.vx * dtSec;
    bolt.y += bolt.vy * dtSec;
    bolt.life -= dtSec;
    if (distance2D(bolt.x, bolt.y, state.cursorX, state.cursorY) < 18) {
      state.integrity = Math.max(0, state.integrity - 7);
      if (playTone) {
        playTone(84 + random() * 18, 0.09, 0.14);
      }
      return false;
    }
    return bolt.life > 0;
  });

  state.pulses.forEach((pulse) => {
    pulse.r += dtSec * 250 * pulsePower;
    pulse.life -= dtSec * 0.78;
  });
  state.pulses = state.pulses.filter((pulse) => pulse.life > 0);

  state.pulses.forEach((pulse) => {
    if (Math.abs(distance2D(pulse.x, pulse.y, state.wispX, state.wispY) - pulse.r) < 12) {
      state.score += 1;
      state.wispVx += (random() - 0.5) * 150;
      state.wispVy += (random() - 0.5) * 150;
      if (!grooveOn && playTone) {
        playTone(220 * (3 / 2), 0.12, 0.15);
      }
    }
    state.agents.forEach((agent) => {
      if (!(Math.abs(distance2D(agent.x, agent.y, pulse.x, pulse.y) - pulse.r) < 8) || !agent.enabled) {
        return;
      }
      agent.glow = 1;
      const angle = Math.atan2(agent.y - pulse.y, agent.x - pulse.x);
      agent.vx += Math.cos(angle) * 0.8;
      agent.vy += Math.sin(angle) * 0.8;
      if (grooveOn) {
        state.queuedHits.push(agent.ratio);
        if (state.queuedHits.length > 20) {
          state.queuedHits.splice(0, state.queuedHits.length - 20);
        }
      } else if (playTone) {
        const baseHz = 100 + (1 - state.cursorY / height) * 180;
        playTone(baseHz * agent.ratio, 0.09, 0.12);
      }
    });
  });

  return {
    score: state.score,
    integrity: Math.round(state.integrity),
    queued: state.queuedHits.length,
    state:
      state.integrity > 50
        ? state.queuedHits.length > 8
          ? 'Verdichtete Resonanz'
          : 'Resonance Open'
        : 'Feld unter Druck',
  };
}
