/**
 * What makes B′ a return of B, and what changed?
 *
 * Reads the finished parts: which part a return refers to, what the analysis measured, what the user decided and what
 * stays unknown. It detects nothing itself: parts and letters come from songStructure.ts, the kind of change from
 * partRelations.ts (part.relation), keys from tonalMap.ts. Runs on the page only, never in the song worker.
 */
import type { Verdict } from './partRelations';
import { createTonalMap } from './tonalMap';

const { range, distance: keyDistance } = createTonalMap();
const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** Bar-to-bar distance below which two parts count as alike (scale free). */
const SAME_LABEL_THRESHOLD = 0.7;

export type KeyClarity = 'clear' | 'likely' | 'unclear';

export interface KeyAlternative {
  readonly name: string;
  readonly score: number;
}

export interface KeyEstimate {
  readonly pc: number;
  readonly root: string;
  /** null = the third is not clear, neither major nor minor. */
  readonly minor: boolean | null;
  readonly centerKnown?: boolean;
  readonly name: string;
  readonly score: number;
  readonly clarity: KeyClarity;
  readonly alternatives: readonly KeyAlternative[];
}

export interface KeyChromaTimeline {
  readonly hopSec: number;
  readonly v: ArrayLike<number>;
}

export interface PartTonalRoot {
  readonly hz: number;
  readonly name: string;
  readonly approx?: boolean;
  readonly cents?: number;
  readonly confidence?: number;
}

export interface PartTonalTuning {
  readonly id: string;
  readonly label: string;
  readonly confidence?: number;
}

export interface PartTonalScale {
  readonly name: string;
  readonly confidence?: number;
  readonly alternatives?: readonly string[];
}

export interface PartTonalSummary {
  readonly startSec?: number;
  readonly endSec?: number;
  readonly fromSec?: number;
  readonly toSec?: number;
  readonly analyzedAt?: number;
  readonly ok: boolean;
  readonly note?: string | null;
  readonly root?: PartTonalRoot | null;
  readonly tuning?: PartTonalTuning | null;
  readonly concertA?: number | null;
  readonly scale?: PartTonalScale | null;
  readonly degrees?: readonly number[] | null;
  readonly degreeCount?: number | null;
  readonly bpm?: number | null;
}

export type TonalAgreement = 'same root' | 'root inside the key' | 'differs' | null;

export interface SongSubPart {
  readonly startSec: number;
  readonly endSec: number;
  readonly loopStartSec?: number;
  readonly loopEndSec?: number;
  readonly bars?: number;
  readonly segments?: number;
  readonly segmentsPerBar?: number;
  readonly bpm?: number | null;
  readonly tag?: string;
  readonly shade?: string;
}

export interface SongPartRecord {
  /** Number from the analysis, kept through every edit. A copy has none. */
  readonly id?: string | number;
  readonly relation?: (Verdict & { to: string | number; byUser?: boolean }) | null;
  readonly index?: number;
  readonly label: string;
  readonly tag?: string;
  readonly name?: string;
  readonly occurrence?: number;
  readonly repeats?: number;
  readonly colorIndex?: number;
  readonly color?: string;
  readonly occColor?: string | null;
  readonly startSec: number;
  readonly endSec: number;
  readonly loopStartSec?: number;
  readonly loopEndSec?: number;
  readonly bars?: number;
  readonly segments?: number;
  readonly segmentsPerBar?: number;
  readonly groups?: readonly number[] | null;
  readonly bpm?: number | null;
  readonly ownMeter?: boolean;
  readonly edited?: boolean;
  readonly dupGroup?: number | string;
  readonly cuts?: readonly number[] | null;
  readonly subParts?: readonly SongSubPart[] | null;
}

/** Chroma key and pitch-line root side by side. Unknown center, open mode or another tuning than 12-EDO stay unknown. */
export function tonalAgreement(
  key: KeyEstimate | null | undefined,
  tonal: PartTonalSummary | null | undefined
): TonalAgreement {
  if (!key || key.centerKnown === false || !tonal?.ok || tonal.tuning?.id !== '12-EDO' || !tonal.root) return null;
  const pc = NOTES.indexOf(String(tonal.root.name).replace(/-?\d+$/, ''));
  if (pc < 0) return null;
  if (pc === key.pc) return 'same root';
  if (key.minor == null) return null;
  const steps = key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  return steps.some((d) => (d + key.pc) % 12 === pc) ? 'root inside the key' : 'differs';
}

export type PartChangeKind =
  | 'transposed'
  | 'sound'
  | 'chords'
  | 'bar-count'
  | 'meter'
  | 'own-meter'
  | 'key-shift'
  | 'tonal-shift'
  | 'subdivisions'
  | 'duration'
  | 'exact-duplicate'
  | 'user-relabelled';

export type PartIdentitySource = 'analysis' | 'analysis-with-user-edits' | 'user-override';

export type PartRelationKind =
  | 'initial-statement'
  | 'exact-duplicate'
  | 'exact-return'
  | 'returning-variant'
  | 'user-relabelled-return';

export type PartRelationAmbiguity =
  | 'unclear-key'
  | 'missing-chroma'
  | 'missing-tonal'
  | 'borderline-similarity'
  | 'ambiguous-transposition'
  | 'indirect-grouping'
  | 'non-12-edo-tonal-unmapped';

export interface PartKeyComparison {
  readonly targetKey: KeyEstimate | null;
  readonly referenceKey: KeyEstimate | null;
  readonly distance: number | null;
  readonly shifted: boolean;
}

export interface PartTonalComparison {
  readonly targetTonal: PartTonalSummary | null;
  readonly referenceTonal: PartTonalSummary | null;
  readonly targetAgreement: TonalAgreement;
  readonly referenceAgreement: TonalAgreement;
  readonly shifted: boolean;
}

export interface PartMeterComparison {
  readonly targetBars: number | null;
  readonly referenceBars: number | null;
  readonly barDelta: number | null;
  readonly targetSegmentsPerBar: number | null;
  readonly referenceSegmentsPerBar: number | null;
  readonly targetOwnMeter: boolean;
  readonly referenceOwnMeter: boolean;
  readonly targetDurationSec: number;
  readonly referenceDurationSec: number;
  readonly durationDeltaSec: number;
}

export interface SongPartReturnAnalysisEvidence {
  readonly sameFamilyLetter: boolean;
  readonly relativeDistance: number | null;
  readonly similarityThreshold: number;
  readonly withinSimilarityThreshold: boolean | null;
  readonly keyComparison: PartKeyComparison | null;
  readonly tonalComparison: PartTonalComparison | null;
  readonly meterComparison: PartMeterComparison | null;
}

export interface SongPartUserOverride {
  readonly edited: boolean;
  readonly labelOverridden: boolean;
  readonly analysisLabel: string | null;
  readonly customName: string | null;
  readonly customColor: boolean;
  readonly manualCutsCount: number | null;
}

export interface SongPartReturnRelation {
  readonly partId: string;
  readonly partIndex: number;
  readonly label: string;
  readonly tag: string;
  readonly occurrence: number;
  readonly relationKind: PartRelationKind;
  readonly identitySource: PartIdentitySource;
  readonly isReturn: boolean;
  readonly isExactDuplicate: boolean;
  readonly dupGroup: number | string | null;
  readonly returnsFromId: string | null;
  readonly returnsFromIndex: number | null;
  readonly returnsFromTag: string | null;
  readonly analysisEvidence: SongPartReturnAnalysisEvidence;
  readonly userOverride: SongPartUserOverride;
  readonly changes: readonly PartChangeKind[];
  readonly ambiguities: readonly PartRelationAmbiguity[];
  readonly unknowns: readonly string[];
}

export interface DescribePartReturnOptions {
  /** Optional explicit reference part ID (defaults to earliest prior part in the same family/dupGroup). */
  readonly referencePartId?: string;
  /** Optional chroma timeline from song-parts analysis for key comparison. */
  readonly keyChroma?: KeyChromaTimeline | null;
  /** Optional pre-computed relative energy distance between target and reference. */
  readonly relativeDistance?: number | null;
  /** Optional original analysis-assigned letter before a user override. */
  readonly analysisLabel?: string | null;
  /** Whether the user customized the kind color. */
  readonly customColor?: boolean;
  /** Optional map of pitch-line tonal summaries keyed by stablePartId(part, index). */
  readonly tonalByPartId?: Readonly<Record<string, PartTonalSummary | null | undefined>>;
}

export function stablePartId(part: SongPartRecord, fallbackIndex = 0): string {
  if (typeof part.id === 'number') return String(part.id);
  if (typeof part.id === 'string' && part.id.trim().length > 0) return part.id.trim();
  const idx = Number.isInteger(part.index) ? (part.index as number) : fallbackIndex;
  const sMs = Math.round((Number(part.startSec) || 0) * 1000);
  const eMs = Math.round((Number(part.endSec) || 0) * 1000);
  return `part:${idx}:${part.label || 'A'}:${sMs}-${eMs}`;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function subdivisionCount(part: SongPartRecord): number {
  if (Array.isArray(part.cuts)) return part.cuts.length + 1;
  if (Array.isArray(part.subParts) && part.subParts.length > 0) return part.subParts.length;
  return 1;
}

function resolvePartIndex(
  parts: readonly SongPartRecord[],
  partOrId: string | number | SongPartRecord
): number {
  if (typeof partOrId === 'number') {
    return partOrId >= 0 && partOrId < parts.length ? partOrId : -1;
  }
  if (typeof partOrId === 'string') {
    const byId = parts.findIndex((p, i) => stablePartId(p, i) === partOrId || p.id === partOrId);
    if (byId >= 0) return byId;
    return parts.findIndex((p) => p.tag === partOrId);
  }
  const byRef = parts.indexOf(partOrId);
  if (byRef >= 0) return byRef;
  const targetId = stablePartId(partOrId, partOrId.index ?? 0);
  return parts.findIndex((p, i) => stablePartId(p, i) === targetId);
}

/**
 * Explains whether a song part is an initial statement, an exact duplicate, an exact return,
 * a returning variant (e.g. B' returning from B), or a user-relabelled return — and enumerates
 * what changed, what came from analysis vs. user override, and what remains ambiguous or unknown.
 */
export function describePartReturn(
  parts: readonly SongPartRecord[],
  targetPartOrId: string | number | SongPartRecord,
  options: DescribePartReturnOptions = {}
): SongPartReturnRelation | null {
  const targetIndex = resolvePartIndex(parts, targetPartOrId);
  if (targetIndex < 0) return null;

  const target = parts[targetIndex];
  const targetId = stablePartId(target, targetIndex);
  const targetTag = target.tag || target.label;

  let occurrence = 0;
  for (let i = 0; i <= targetIndex; i++) {
    if (parts[i].label === target.label) occurrence++;
  }
  if (Number.isInteger(target.occurrence) && (target.occurrence as number) > 0) {
    occurrence = target.occurrence as number;
  }

  let referenceIndex = -1;
  if (options.referencePartId) {
    referenceIndex = resolvePartIndex(parts, options.referencePartId);
    if (referenceIndex === targetIndex) referenceIndex = -1;
  }
  // The analysis (or the user) already linked this return. After a reorder the reference may stand later in the song.
  const link = target.relation;
  if (referenceIndex < 0 && link) {
    referenceIndex = parts.findIndex((p, i) => i !== targetIndex && p.id === link.to && p.label === target.label);
  }
  if (referenceIndex < 0 && target.dupGroup != null) {
    referenceIndex = parts.findIndex(
      (p, i) => i < targetIndex && p.dupGroup != null && p.dupGroup === target.dupGroup
    );
  }
  if (referenceIndex < 0) {
    referenceIndex = parts.findIndex((p, i) => i < targetIndex && p.label === target.label);
  }

  const reference = referenceIndex >= 0 ? parts[referenceIndex] : null;
  const referenceId = reference ? stablePartId(reference, referenceIndex) : null;
  const referenceTag = reference ? reference.tag || reference.label : null;

  const analysisLabel = options.analysisLabel ?? null;
  const labelOverridden = Boolean(analysisLabel && analysisLabel !== target.label);
  const userEdited = Boolean(target.edited);
  const identitySource: PartIdentitySource = labelOverridden
    ? 'user-override'
    : userEdited
      ? 'analysis-with-user-edits'
      : 'analysis';

  const relDist =
    typeof options.relativeDistance === 'number' && Number.isFinite(options.relativeDistance)
      ? round3(options.relativeDistance)
      : null;

  const ambiguities: PartRelationAmbiguity[] = [];
  const changes: PartChangeKind[] = [];
  const unknowns: string[] = [
    'performance-tuning-not-established-by-recording',
    'authorial-intent-not-observable',
  ];

  if (relDist !== null && relDist >= 0.55 && relDist < 0.85) {
    ambiguities.push('borderline-similarity');
  }

  if (link && reference && reference.id === link.to) {
    if (link.ambiguousTranspose) ambiguities.push('ambiguous-transposition');
    else if (link.confidence === 'open') ambiguities.push('indirect-grouping');
    if (link.kind === 'variant') {
      if (link.transpose) changes.push('transposed');
      else if (link.changed.includes('timbre')) changes.push('sound');
      else if (link.changed.includes('harmony')) changes.push('chords');
    }
  }

  const hasChroma = Boolean(options.keyChroma && options.keyChroma.v && options.keyChroma.v.length > 0);
  const targetKey = options.keyChroma && hasChroma ? range(options.keyChroma, target.startSec, target.endSec) : null;
  const referenceKey =
    options.keyChroma && hasChroma && reference
      ? range(options.keyChroma, reference.startSec, reference.endSec)
      : null;

  let keyComparison: PartKeyComparison | null = null;
  if (!hasChroma) {
    ambiguities.push('missing-chroma');
  } else if (reference) {
    const distance = targetKey && referenceKey ? keyDistance(targetKey, referenceKey) : null;
    const targetClear = Boolean(targetKey && targetKey.clarity !== 'unclear');
    const referenceClear = Boolean(referenceKey && referenceKey.clarity !== 'unclear');
    if (!targetClear || !referenceClear) {
      ambiguities.push('unclear-key');
    }
    const shifted = Boolean(
      targetClear &&
        referenceClear &&
        targetKey &&
        referenceKey &&
        targetKey.pc !== referenceKey.pc &&
        distance !== null &&
        distance >= 2
    );
    keyComparison = { targetKey, referenceKey, distance, shifted };
    if (shifted) changes.push('key-shift');
  }

  const targetTonal = options.tonalByPartId?.[targetId] ?? null;
  const referenceTonal = referenceId ? (options.tonalByPartId?.[referenceId] ?? null) : null;
  let tonalComparison: PartTonalComparison | null = null;

  if (!targetTonal || (reference && !referenceTonal)) {
    ambiguities.push('missing-tonal');
    unknowns.push('pitch-line-tonal-not-analyzed');
  } else {
    const targetAgreement = tonalAgreement(targetKey, targetTonal);
    const referenceAgreement = tonalAgreement(referenceKey, referenceTonal);
    const non12 =
      (targetTonal.ok && targetTonal.tuning && targetTonal.tuning.id !== '12-EDO') ||
      (referenceTonal &&
        referenceTonal.ok &&
        referenceTonal.tuning &&
        referenceTonal.tuning.id !== '12-EDO');
    if (non12) {
      ambiguities.push('non-12-edo-tonal-unmapped');
    }
    const shifted = Boolean(
      referenceTonal &&
        targetTonal.ok &&
        referenceTonal.ok &&
        targetTonal.root &&
        referenceTonal.root &&
        targetTonal.root.name !== referenceTonal.root.name
    );
    tonalComparison = {
      targetTonal,
      referenceTonal,
      targetAgreement,
      referenceAgreement,
      shifted,
    };
    if (shifted) changes.push('tonal-shift');
  }

  let meterComparison: PartMeterComparison | null = null;
  const targetDur = round3(Math.max(0, target.endSec - target.startSec));
  if (reference) {
    const referenceDur = round3(Math.max(0, reference.endSec - reference.startSec));
    const targetBars = Number.isFinite(target.bars) ? (target.bars as number) : null;
    const referenceBars = Number.isFinite(reference.bars) ? (reference.bars as number) : null;
    const targetSpb = Number.isFinite(target.segmentsPerBar)
      ? (target.segmentsPerBar as number)
      : null;
    const referenceSpb = Number.isFinite(reference.segmentsPerBar)
      ? (reference.segmentsPerBar as number)
      : null;
    const barDelta =
      targetBars !== null && referenceBars !== null ? targetBars - referenceBars : null;
    const durationDeltaSec = round3(targetDur - referenceDur);

    meterComparison = {
      targetBars,
      referenceBars,
      barDelta,
      targetSegmentsPerBar: targetSpb,
      referenceSegmentsPerBar: referenceSpb,
      targetOwnMeter: Boolean(target.ownMeter),
      referenceOwnMeter: Boolean(reference.ownMeter),
      targetDurationSec: targetDur,
      referenceDurationSec: referenceDur,
      durationDeltaSec,
    };

    if (barDelta !== null && barDelta !== 0) changes.push('bar-count');
    if (targetSpb !== null && referenceSpb !== null && targetSpb !== referenceSpb) {
      changes.push('meter');
    }
    if (Boolean(target.ownMeter) !== Boolean(reference.ownMeter)) {
      changes.push('own-meter');
    }
    if (subdivisionCount(target) !== subdivisionCount(reference)) {
      changes.push('subdivisions');
    }
    if (Math.abs(durationDeltaSec) > 0.25 && !changes.includes('bar-count')) {
      changes.push('duration');
    }
  }

  const isExactDuplicate = Boolean(
    reference && target.dupGroup != null && reference.dupGroup === target.dupGroup
  );
  if (isExactDuplicate) changes.push('exact-duplicate');
  if (labelOverridden) changes.push('user-relabelled');

  const structuralChanges = changes.filter(
    (c) => c !== 'exact-duplicate' && c !== 'user-relabelled'
  );
  let relationKind: PartRelationKind;
  if (!reference) {
    relationKind = 'initial-statement';
  } else if (labelOverridden) {
    relationKind = 'user-relabelled-return';
  } else if (isExactDuplicate && structuralChanges.length === 0) {
    relationKind = 'exact-duplicate';
  } else if (structuralChanges.length > 0 || link?.kind === 'variant') {
    relationKind = 'returning-variant';
  } else {
    relationKind = 'exact-return';
  }

  return {
    partId: targetId,
    partIndex: targetIndex,
    label: target.label,
    tag: targetTag,
    occurrence,
    relationKind,
    identitySource,
    isReturn: Boolean(reference),
    isExactDuplicate,
    dupGroup: target.dupGroup ?? null,
    returnsFromId: referenceId,
    returnsFromIndex: referenceIndex >= 0 ? referenceIndex : null,
    returnsFromTag: referenceTag,
    analysisEvidence: {
      sameFamilyLetter: Boolean(reference && reference.label === target.label),
      relativeDistance: relDist,
      similarityThreshold: SAME_LABEL_THRESHOLD,
      withinSimilarityThreshold: relDist !== null ? relDist < SAME_LABEL_THRESHOLD : null,
      keyComparison,
      tonalComparison,
      meterComparison,
    },
    userOverride: {
      edited: userEdited,
      labelOverridden,
      analysisLabel,
      customName: target.name ?? null,
      customColor: Boolean(options.customColor),
      manualCutsCount: Array.isArray(target.cuts) ? target.cuts.length : null,
    },
    changes,
    ambiguities,
    unknowns,
  };
}

/** The measured differences the relation text does not name yet: length and meter. Empty if there are none. */
export function returnDifferences(relation: SongPartReturnRelation | null, referenceName = relation?.returnsFromTag): string {
  const m = relation?.analysisEvidence.meterComparison;
  if (!relation || !m) return '';
  if (relation.changes.includes('meter')) return `${m.targetSegmentsPerBar} instead of ${m.referenceSegmentsPerBar} counts per bar`;
  if (!m.barDelta) return '';
  const n = Math.abs(m.barDelta);
  return `${n} bar${n > 1 ? 's' : ''} ${m.barDelta > 0 ? 'longer' : 'shorter'} than ${referenceName}`;
}
