/* TS-MOD-10: Shared Sound Catalog, surface compatibility filters, and option builders,
   brought back from src/runtime/instrument/04_performance_and_output_profiles.js into strict TypeScript
   (reference: origin/reference/ts-400.2:src/features/soundLibrary/sharedSoundCatalog.ts).
   Built by tools/ts_module.cjs into __XenTs_sharedSoundCatalog.
   Zone: WARM (catalog metadata & UI option builders). No audio-thread DSP work. */

export type SoundGroupId =
  | 'bass_body'
  | 'lead_voice'
  | 'plucks_hits'
  | 'pads_halo'
  | 'texture_experiment'
  | 'samples';

export type SoundSurfaceName = 'melodic_loop' | 'wave_starter' | 'particle' | 'drone';
export type SurfaceSupportLevel = 'full' | 'experimental' | 'hidden';
export type SoundFamily = 'bass' | 'lead' | 'plucks' | 'pads' | 'texture' | 'sample';
export type SoundSourceKind = 'synthetic' | 'wave' | 'particle' | 'drone' | 'resident' | 'sample';

export type SurfaceSupportMap = Record<SoundSurfaceName, SurfaceSupportLevel>;

export interface SoundCatalogGroup {
  readonly id: SoundGroupId;
  readonly label: string;
  readonly description: string;
}

export interface SharedSoundEntry {
  readonly id: string;
  readonly label: string;
  readonly groupId: SoundGroupId;
  readonly family: SoundFamily;
  readonly originLabel: string;
  readonly hint: string;
  readonly adapterPresetId: string | null;
  readonly waveStarterPresetId: string | null;
  readonly particlePresetId?: string | null;
  readonly sourceKind: SoundSourceKind;
  readonly surfaceSupport: SurfaceSupportMap;
}

export interface PresetCatalogMeta {
  readonly groupId: SoundGroupId;
  readonly family: SoundFamily;
  readonly hint: string;
}

export interface PresetDescriptor {
  readonly value: string;
  readonly label: string;
}

export interface ResidentTimbreDescriptor {
  readonly value: string;
  readonly label: string;
  readonly collision: { readonly preset: string };
}

export interface SampleDescriptor {
  readonly id: string;
  readonly name: string;
}

export interface CatalogSelectOption {
  readonly value: string;
  readonly label: string;
  readonly groupId?: SoundGroupId;
  readonly hint: string;
  readonly originLabel: string;
}

export interface SharedSoundCatalogDeps {
  readonly wavePresets: readonly PresetDescriptor[];
  readonly particlePresets: readonly PresetDescriptor[];
  readonly dronePresets: readonly PresetDescriptor[];
  readonly residentOptions: readonly ResidentTimbreDescriptor[];
  /** Reads further fields of the stored sample that the catalog itself does not know. */
  readonly formatSampleMeta: (sample: any) => string;
}

export interface SharedSoundCatalog {
  readonly groups: readonly SoundCatalogGroup[];
  readonly syntheticSounds: readonly SharedSoundEntry[];
  readonly waveEntries: readonly SharedSoundEntry[];
  readonly particleEntries: readonly SharedSoundEntry[];
  readonly droneEntries: readonly SharedSoundEntry[];
  readonly residentEntries: readonly SharedSoundEntry[];
  readonly allSounds: readonly SharedSoundEntry[];
  readonly byId: Readonly<Record<string, SharedSoundEntry>>;
  readonly melodicMenuIds: ReadonlySet<string>;
  readonly waveStarterMenuIds: ReadonlySet<string>;
  readonly lookupSoundById: (id: string | null | undefined) => SharedSoundEntry | null;
  readonly supportsSurface: (
    entry: SharedSoundEntry,
    surface: SoundSurfaceName,
    minimum?: SurfaceSupportLevel,
  ) => boolean;
  readonly filterSoundsForSurface: (
    surface: SoundSurfaceName,
    minimum?: SurfaceSupportLevel,
  ) => SharedSoundEntry[];
  readonly listFullSoundsForSurface: (surface: SoundSurfaceName) => SharedSoundEntry[];
  readonly appendOriginLabel: (label: string, originLabel: string) => string;
  readonly buildWaveStarterOptions: (samples?: readonly SampleDescriptor[]) => CatalogSelectOption[];
  readonly buildParticleOptions: (samples?: readonly SampleDescriptor[]) => CatalogSelectOption[];
}

export const SOUND_CATALOG_GROUPS: readonly SoundCatalogGroup[] = [
  { id: 'bass_body', label: 'Bass & Fundamental Body', description: 'low voices, supporting bodies, walking bass, and root work' },
  { id: 'lead_voice', label: 'Lead & Melodiestimmen', description: 'singing lead voices, reeds, bows, call and response' },
  { id: 'plucks_hits', label: 'Impulse & Attack', description: 'plucks, bells, wood, metal, and percussive peaks' },
  { id: 'pads_halo', label: 'Surface & Halo', description: 'pads, sustains, strings, choir, and broad floating textures' },
  { id: 'texture_experiment', label: 'Texture & Experiment', description: 'dusty, spectral, or inharmonic special colors' },
  { id: 'samples', label: 'Samples', description: 'uploaded one-shot sounds with an estimated pitch base or assigned pitch anchor' },
];

export const DEFAULT_SURFACE_SUPPORT: SurfaceSupportMap = {
  melodic_loop: 'full',
  wave_starter: 'experimental',
  particle: 'experimental',
  drone: 'experimental',
};

const SUPPORT_RANKING: Readonly<Record<SurfaceSupportLevel, number>> = {
  hidden: 0,
  experimental: 1,
  full: 2,
};

export function buildSurfaceSupport(
  sourceKind: SoundSourceKind,
  overrides?: Partial<SurfaceSupportMap>,
): SurfaceSupportMap {
  return {
    melodic_loop: sourceKind === 'sample' ? 'full' : 'experimental',
    wave_starter: sourceKind === 'wave' ? 'full' : 'hidden',
    particle: sourceKind === 'particle' ? 'full' : 'experimental',
    drone: sourceKind === 'drone' ? 'full' : 'experimental',
    ...overrides,
  };
}

export function buildSyntheticSurfaceSupport(groupId: SoundGroupId): SurfaceSupportMap {
  return {
    ...DEFAULT_SURFACE_SUPPORT,
    wave_starter: groupId === 'texture_experiment' ? 'experimental' : 'hidden',
  };
}

export const SYNTHETIC_FORGE_SOUNDS: readonly SharedSoundEntry[] = [
  { id: 'subPulse', label: 'Sub Pulse', groupId: 'bass_body', family: 'bass', originLabel: 'SyntheticForge', hint: 'round, stable fundamental body', adapterPresetId: 'subPulse', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('bass_body') },
  { id: 'acidSquare', label: 'Acid Square', groupId: 'bass_body', family: 'bass', originLabel: 'SyntheticForge', hint: 'angular driver with an acid edge', adapterPresetId: 'acidSquare', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('bass_body') },
  { id: 'reedTone', label: 'Reed Tone', groupId: 'lead_voice', family: 'lead', originLabel: 'SyntheticForge', hint: 'nasale Rohrblatt-Melodiestimme', adapterPresetId: 'reedTone', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('lead_voice') },
  { id: 'glassPad', label: 'Glass Pad', groupId: 'pads_halo', family: 'pads', originLabel: 'SyntheticForge', hint: 'glassy, softly sustained surface', adapterPresetId: 'glassPad', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('pads_halo') },
  { id: 'airPluck', label: 'Air Pluck', groupId: 'plucks_hits', family: 'plucks', originLabel: 'SyntheticForge', hint: 'airy short pluck', adapterPresetId: 'airPluck', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('plucks_hits') },
  { id: 'metalBloom', label: 'Metal Bloom', groupId: 'texture_experiment', family: 'texture', originLabel: 'SyntheticForge', hint: 'inharmonischer Metallschimmer', adapterPresetId: 'metalBloom', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('texture_experiment') },
  { id: 'fmBell', label: 'FM Bell', groupId: 'plucks_hits', family: 'plucks', originLabel: 'SyntheticForge', hint: 'glassy FM bell', adapterPresetId: 'fmBell', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('plucks_hits') },
  { id: 'bowGlass', label: 'Bow Glass', groupId: 'lead_voice', family: 'lead', originLabel: 'SyntheticForge', hint: 'bowed glass', adapterPresetId: 'bowGlass', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('lead_voice') },
  { id: 'amberPad', label: 'Amber Pad', groupId: 'pads_halo', family: 'pads', originLabel: 'SyntheticForge', hint: 'warm surface with a soft body', adapterPresetId: 'amberPad', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('pads_halo') },
  { id: 'celloVoice', label: 'Cello Voice', groupId: 'bass_body', family: 'bass', originLabel: 'SyntheticForge', hint: 'bowed low body', adapterPresetId: 'celloVoice', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('bass_body') },
  { id: 'saxLead', label: 'Sax Lead', groupId: 'lead_voice', family: 'lead', originLabel: 'SyntheticForge', hint: 'breathy lead with reed character', adapterPresetId: 'saxLead', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('lead_voice') },
  { id: 'gongWashVoice', label: 'Gong Wash', groupId: 'texture_experiment', family: 'texture', originLabel: 'SyntheticForge', hint: 'broad metallic fan', adapterPresetId: 'gongWashVoice', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('texture_experiment') },
  { id: 'dustTexture', label: 'Dust Texture', groupId: 'texture_experiment', family: 'texture', originLabel: 'SyntheticForge', hint: 'dusty granulation with float', adapterPresetId: 'dustTexture', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('texture_experiment') },
  { id: 'woodPulse', label: 'Wood Pulse', groupId: 'plucks_hits', family: 'plucks', originLabel: 'SyntheticForge', hint: 'woody short impulse', adapterPresetId: 'woodPulse', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('plucks_hits') },
  { id: 'haloStrings', label: 'Halo Strings', groupId: 'pads_halo', family: 'pads', originLabel: 'SyntheticForge', hint: 'soft string pad', adapterPresetId: 'haloStrings', waveStarterPresetId: null, sourceKind: 'synthetic', surfaceSupport: buildSyntheticSurfaceSupport('pads_halo') },
];

export const WAVE_STARTER_CATALOG_META: Readonly<Record<string, PresetCatalogMeta>> = {
  glass_ping: { groupId: 'plucks_hits', family: 'plucks', hint: 'clear glassy attack from Room I' },
  soft_pluck: { groupId: 'plucks_hits', family: 'plucks', hint: 'soft plucked wave start' },
  bell_tone: { groupId: 'plucks_hits', family: 'plucks', hint: 'bright bell-like onset' },
  clean_pluck: { groupId: 'plucks_hits', family: 'plucks', hint: 'clean short attack' },
  deep_sub: { groupId: 'bass_body', family: 'bass', hint: 'deep sub impulse' },
  vibrato_glass: { groupId: 'lead_voice', family: 'lead', hint: 'shimmering glass with vibrato' },
  tape_halo: { groupId: 'pads_halo', family: 'pads', hint: 'bandwarmer Halo' },
  membrane_thump: { groupId: 'bass_body', family: 'bass', hint: 'membrane-like impact' },
  reed_sigh: { groupId: 'lead_voice', family: 'lead', hint: 'breathy reed draw' },
  spark_chime: { groupId: 'texture_experiment', family: 'texture', hint: 'funkender Chime-Abriss' },
  bowed_glass: { groupId: 'lead_voice', family: 'lead', hint: 'bowed glass with sustain' },
  kalimba_tine: { groupId: 'plucks_hits', family: 'plucks', hint: 'lamella attack with kalimba color' },
  gong_wash: { groupId: 'texture_experiment', family: 'texture', hint: 'broad metallic gong arc' },
  chime_spray: { groupId: 'pads_halo', family: 'pads', hint: 'spraying chime surface' },
  dust_pulse: { groupId: 'texture_experiment', family: 'texture', hint: 'dusty pulse with granulation' },
};

export const PARTICLE_CATALOG_META: Readonly<Record<string, PresetCatalogMeta>> = {
  glass_ping: { groupId: 'plucks_hits', family: 'plucks', hint: 'glassy ping from the variant path' },
  marimba: { groupId: 'plucks_hits', family: 'plucks', hint: 'woody marimba framework' },
  soft_pluck: { groupId: 'plucks_hits', family: 'plucks', hint: 'soft particle pluck' },
  fm_bell: { groupId: 'plucks_hits', family: 'plucks', hint: 'FM bell with overtones' },
  pizzicato: { groupId: 'plucks_hits', family: 'plucks', hint: 'gezupfte Streicherkante' },
  steel_pan: { groupId: 'lead_voice', family: 'lead', hint: 'metallic singing pan tone' },
  crystal_bowl: { groupId: 'pads_halo', family: 'pads', hint: 'kristalline Schalenresonanz' },
  woodblock: { groupId: 'plucks_hits', family: 'plucks', hint: 'trockenes Hohlholz' },
  velvet_bloom: { groupId: 'pads_halo', family: 'pads', hint: 'samtige Schwebestimme' },
  shimmer_pad: { groupId: 'pads_halo', family: 'pads', hint: 'shimmering pad cloud' },
  dust_chime: { groupId: 'texture_experiment', family: 'texture', hint: 'dusty bell remnants' },
  rubber_click: { groupId: 'plucks_hits', family: 'plucks', hint: 'gummierter Click' },
  reed_pop: { groupId: 'lead_voice', family: 'lead', hint: 'short reed rip' },
  granular_spark: { groupId: 'texture_experiment', family: 'texture', hint: 'granular sparks' },
  kalimba: { groupId: 'plucks_hits', family: 'plucks', hint: 'lamellar attack' },
  gong: { groupId: 'texture_experiment', family: 'texture', hint: 'gongartige Metallresonanz' },
  chime: { groupId: 'plucks_hits', family: 'plucks', hint: 'clear chime color' },
  tine: { groupId: 'plucks_hits', family: 'plucks', hint: 'tine attack with bite' },
  reed_tap: { groupId: 'lead_voice', family: 'lead', hint: 'tap-artige Rohrblattfarbe' },
  blip: { groupId: 'texture_experiment', family: 'texture', hint: 'small electronic blip' },
  shimmer: { groupId: 'pads_halo', family: 'pads', hint: 'floating shimmer surface' },
  dust: { groupId: 'texture_experiment', family: 'texture', hint: 'dusty granulation' },
};

export const DRONE_CATALOG_META: Readonly<Record<string, PresetCatalogMeta>> = {
  xenpolar_drone: { groupId: 'pads_halo', family: 'pads', hint: 'sustained triangle and sine fifth, slow motion' },
  warm_pad: { groupId: 'pads_halo', family: 'pads', hint: 'warm chord surface' },
  string_swell: { groupId: 'pads_halo', family: 'pads', hint: 'bowed swelling surface' },
  dark_sub: { groupId: 'bass_body', family: 'bass', hint: 'dark low fundamental' },
  metallic: { groupId: 'texture_experiment', family: 'texture', hint: 'metallic overtones' },
  vocal_choir: { groupId: 'pads_halo', family: 'pads', hint: 'chorische Schwebestimme' },
  ethereal_halo: { groupId: 'pads_halo', family: 'pads', hint: 'ethereal halo surface' },
  reed_drone: { groupId: 'lead_voice', family: 'lead', hint: 'reed-like accompaniment surface' },
  pulse_matrix: { groupId: 'bass_body', family: 'bass', hint: 'pulsierender Motorboden' },
  fjord_tape: { groupId: 'pads_halo', family: 'pads', hint: 'bandwarme Weite' },
  resonant_fifths: { groupId: 'pads_halo', family: 'pads', hint: 'resonant fifths surface' },
  cello: { groupId: 'bass_body', family: 'bass', hint: 'bowed cello body' },
  saxophon: { groupId: 'lead_voice', family: 'lead', hint: 'saxophonartige Begleitstimme' },
  glass_pipe: { groupId: 'lead_voice', family: 'lead', hint: 'glassy resonance tube' },
  membrane_bloom: { groupId: 'bass_body', family: 'bass', hint: 'membrane-like bloom body' },
  bronze_reed: { groupId: 'lead_voice', family: 'lead', hint: 'bronzenes Rohrblatt' },
  dust_bow: { groupId: 'texture_experiment', family: 'texture', hint: 'dusty bowed sound' },
};

export function supportsSurface(
  entry: SharedSoundEntry,
  surface: SoundSurfaceName,
  minimum: SurfaceSupportLevel = 'experimental',
): boolean {
  const current = entry.surfaceSupport[surface];
  return SUPPORT_RANKING[current] >= SUPPORT_RANKING[minimum];
}

export function appendOriginLabel(label: string, originLabel: string): string {
  return label.includes(`· ${originLabel}`) ? label : `${label} · ${originLabel}`;
}

export function stripWaveStarterPrefix(entry: SharedSoundEntry): string {
  return entry.sourceKind === 'wave' && entry.id.startsWith('wave:') ? entry.id.slice(5) : entry.id;
}

export function createSharedSoundCatalog(deps: SharedSoundCatalogDeps): SharedSoundCatalog {
  const waveEntries: SharedSoundEntry[] = deps.wavePresets.map((entry) => ({
    id: `wave:${entry.value}`,
    label: entry.label,
    groupId: WAVE_STARTER_CATALOG_META[entry.value].groupId,
    family: WAVE_STARTER_CATALOG_META[entry.value].family,
    originLabel: 'Room I · Wave Starter',
    hint: WAVE_STARTER_CATALOG_META[entry.value].hint,
    adapterPresetId: null,
    waveStarterPresetId: entry.value,
    sourceKind: 'wave',
    surfaceSupport: buildSurfaceSupport('wave', {
      melodic_loop: 'full',
      wave_starter: 'full',
      particle: 'experimental',
      drone: 'experimental',
    }),
  }));

  const particleEntries: SharedSoundEntry[] = deps.particlePresets.map((entry) => ({
    id: `particle:${entry.value}`,
    label: entry.label,
    groupId: PARTICLE_CATALOG_META[entry.value].groupId,
    family: PARTICLE_CATALOG_META[entry.value].family,
    originLabel: 'Room II · Particles',
    hint: PARTICLE_CATALOG_META[entry.value].hint,
    adapterPresetId: null,
    waveStarterPresetId: null,
    particlePresetId: entry.value,
    sourceKind: 'particle',
    surfaceSupport: buildSurfaceSupport('particle', {
      melodic_loop: 'full',
      particle: 'full',
      drone: 'experimental',
    }),
  }));

  const droneEntries: SharedSoundEntry[] = deps.dronePresets.map((entry) => ({
    id: `drone:${entry.value}`,
    label: entry.label,
    groupId: DRONE_CATALOG_META[entry.value].groupId,
    family: DRONE_CATALOG_META[entry.value].family,
    originLabel: 'Room II · Drone',
    hint: DRONE_CATALOG_META[entry.value].hint,
    adapterPresetId: null,
    waveStarterPresetId: null,
    sourceKind: 'drone',
    surfaceSupport: buildSurfaceSupport('drone', {
      melodic_loop: 'full',
      drone: 'full',
      particle: 'experimental',
    }),
  }));

  const residentEntries: SharedSoundEntry[] = deps.residentOptions.map((entry) => ({
    id: `resident:${entry.value}`,
    label: entry.label,
    groupId: entry.value === 'resonance_pipe'
      ? 'lead_voice'
      : entry.value === 'glass_needle' || entry.value === 'hollow_wood'
        ? 'plucks_hits'
        : 'texture_experiment',
    family: entry.value === 'resonance_pipe'
      ? 'lead'
      : entry.value === 'glass_needle' || entry.value === 'hollow_wood'
        ? 'plucks'
        : 'texture',
    originLabel: 'Room IV · Resident',
    hint: `Collision carrier: ${entry.collision.preset}`,
    adapterPresetId: null,
    waveStarterPresetId: null,
    particlePresetId: String(entry.collision.preset).includes(':') ? null : entry.collision.preset,
    sourceKind: 'resident',
    surfaceSupport: buildSurfaceSupport('resident', {
      melodic_loop: 'full',
      particle: 'experimental',
      drone: 'experimental',
    }),
  }));

  const allSounds: SharedSoundEntry[] = [
    ...SYNTHETIC_FORGE_SOUNDS,
    ...waveEntries,
    ...particleEntries,
    ...droneEntries,
    ...residentEntries,
  ];

  const byId: Record<string, SharedSoundEntry> = Object.fromEntries(
    allSounds.map((entry) => [entry.id, entry]),
  );

  const melodicMenuIds = new Set<string>([
    ...SYNTHETIC_FORGE_SOUNDS.map((entry) => entry.id),
    ...deps.wavePresets.map((entry) => `wave:${entry.value}`),
    ...deps.particlePresets.map((entry) => `particle:${entry.value}`),
    ...deps.dronePresets.map((entry) => `drone:${entry.value}`),
    ...deps.residentOptions.map((entry) => `resident:${entry.value}`),
  ]);

  const waveStarterMenuIds = new Set<string>(deps.wavePresets.map((entry) => `wave:${entry.value}`));

  const lookupSoundById = (id: string | null | undefined): SharedSoundEntry | null =>
    id ? byId[id] ?? null : null;

  const filterSoundsForSurface = (
    surface: SoundSurfaceName,
    minimum: SurfaceSupportLevel = 'experimental',
  ): SharedSoundEntry[] => allSounds.filter((entry) => supportsSurface(entry, surface, minimum));

  const listFullSoundsForSurface = (surface: SoundSurfaceName): SharedSoundEntry[] => {
    const ids = surface === 'wave_starter' ? waveStarterMenuIds : melodicMenuIds;
    return filterSoundsForSurface(surface, 'full').filter((entry) => ids.has(entry.id));
  };

  const baseWaveStarterOptions: CatalogSelectOption[] = listFullSoundsForSurface('wave_starter')
    .filter((entry) => entry.waveStarterPresetId)
    .map((entry) => ({
      value: stripWaveStarterPrefix(entry),
      label: entry.sourceKind === 'wave'
        ? appendOriginLabel(entry.label.replace(/ · Wellenstarter$/, ''), entry.originLabel)
        : appendOriginLabel(entry.label, entry.originLabel),
      groupId: entry.groupId,
      hint: entry.hint,
      originLabel: entry.originLabel,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const baseParticleOptions: CatalogSelectOption[] = deps.particlePresets
    .map((entry) => ({
      value: entry.value,
      label: appendOriginLabel(entry.label, 'Particles'),
      hint: 'Built-in Particle Preset',
      originLabel: 'Particles',
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const buildWaveStarterOptions = (samples: readonly SampleDescriptor[] = []): CatalogSelectOption[] => {
    const builtIn = [...baseWaveStarterOptions].sort((a, b) => a.label.localeCompare(b.label));
    const sampleOpts = samples
      .map((sample): CatalogSelectOption => ({
        value: `sample:${sample.id}`,
        label: sample.name,
        groupId: 'samples',
        hint: `Samplespeicher · ${deps.formatSampleMeta(sample)}`,
        originLabel: 'Samples',
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return [...builtIn, ...sampleOpts];
  };

  const buildParticleOptions = (samples: readonly SampleDescriptor[] = []): CatalogSelectOption[] => [
    ...baseParticleOptions,
    ...samples.map((sample): CatalogSelectOption => ({
      value: `sample:${sample.id}`,
      label: appendOriginLabel(sample.name, 'Samples'),
      hint: `Samplespeicher · ${deps.formatSampleMeta(sample)}`,
      originLabel: 'Samples',
    })),
  ].sort((a, b) => a.label.localeCompare(b.label));

  return {
    groups: SOUND_CATALOG_GROUPS,
    syntheticSounds: SYNTHETIC_FORGE_SOUNDS,
    waveEntries,
    particleEntries,
    droneEntries,
    residentEntries,
    allSounds,
    byId,
    melodicMenuIds,
    waveStarterMenuIds,
    lookupSoundById,
    supportsSurface,
    filterSoundsForSurface,
    listFullSoundsForSurface,
    appendOriginLabel,
    buildWaveStarterOptions,
    buildParticleOptions,
  };
}
