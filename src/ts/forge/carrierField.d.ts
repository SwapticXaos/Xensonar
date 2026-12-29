/* A figure of continuous lines, in the two forms in which it travels. Zero runtime bytes.

   CarrierIntegralField   stored with a material: positions relative to the length, pitches relative to `sourceBaseHz`
                          (written by src/forge/editor/07_composition_and_preview_ui.js)
   CarrierDocument        drawn into the grid of the Spectral Forge: positions in beats, pitches in Hz
                          (written by src/forge_and_melodic/10_audition_and_persistence.js and by the Edit route) */

export interface CarrierFieldVoice {
  id: string;
  voiceId?: string;
  trackId: string;
  /** 0…1 of `totalBeats`. */
  startRatio: number;
  durationRatio: number;
  relativeSemitones: number;
  velocity: number;
  gate?: number;
  pan?: number;
  trackVolume: number;
  sourceLineHz?: number | null;
  localField?: any;
  spectralWindowMeta?: any;
  instrumentPresetOverride?: string | null;
  geometryVersion?: 1 | null;
  sourceMaterialId?: string | null;
  sampleOffsetSec?: number | null;
}

export interface CarrierIntegralField {
  schemaVersion: 'carrier-integral-field-v1' | string;
  variant?: string;
  label?: string;
  sourceMachineId?: string | null;
  sourcePrism?: string | null;
  sourceBaseHz: number;
  sourceBars: number;
  sourceBeatsPerBar: number;
  totalBeats: number;
  voices: CarrierFieldVoice[];
}

/** One line. Both curves are spread evenly over its duration. */
export interface CarrierLine {
  id: string;
  voiceId: string;
  trackId: string;
  startBeat: number;
  durationBeats: number;
  pitchHz: number[];
  /** 0…1 */
  gainCurve: number[];
  fadeInBeats: number;
  fadeOutBeats: number;
  /** What the line was computed from, when it was not drawn. */
  derivedSource?: any;
}

export interface CarrierDocument {
  version: 'melodic-carrier-v1';
  durationBeats: number;
  tracks: { id: string; label: string; enabled: boolean; [detail: string]: any }[];
  notes: CarrierLine[];
  origin: 'melodic-loop' | 'derived-root-follow-field' | 'derived-material-field' | string;
  /** Fits only the grid with this signature. */
  rasterSignature?: string;
}

/** A figure on its way into the Forge, with the meter it is drawn in. */
export interface CarrierTransfer {
  name: string;
  bars: number;
  beatsPerBar: number;
  bpm: number;
  guideSegments: number;
  /** Fractions 0…1 of the loop. */
  guideMarkers: number[];
  carrier: CarrierDocument;
}
