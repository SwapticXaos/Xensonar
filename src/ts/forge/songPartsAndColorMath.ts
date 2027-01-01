/**
 * Forge / Lab — Song Parts Export Serialization, Multitrack Round-Trip Grid
 * Hydration, Meter/Bars Parsing, Tonal Analysis Normalization & HSV/Hex Color Math.
 *
 * Strictly typed, zero-DOM, zero-WebAudio mathematical core extracted from
 * `src/rooms/02_lab_meter_and_parts.js`.
 * Compiled into `js-019-xen-room-lab` as `__XenTs_songPartsAndColorMath`.
 */

// ---------------------------------------------------------------------------
// 1. Song Parts Travelling Export & Range-to-Title Resolution
// ---------------------------------------------------------------------------

export interface SongSubPartLike {
  readonly startSec: number;
  readonly endSec: number;
  readonly tag?: string;
  readonly shade?: string;
}

export interface SongPartLike {
  readonly startSec: number;
  readonly endSec: number;
  readonly label: string;
  readonly tag?: string;
  readonly name?: string;
  readonly color?: string;
  readonly occColor?: string;
  readonly subParts?: readonly SongSubPartLike[];
}

export interface SongPartsEditHelpersLike<P extends SongPartLike = SongPartLike> {
  readonly markedTag: (part: P) => string;
  readonly displayName: (part: P) => string;
  readonly plainName: (part: P) => string;
  readonly sectionName: (part: P, sub: SongSubPartLike) => string;
  readonly colorOf: (label: string) => string;
  readonly shade: (color: string, index: number) => string;
  readonly unitForRange: (
    parts: readonly P[],
    startSec: number,
    endSec: number
  ) => { readonly part: P; readonly sub?: SongSubPartLike | null } | null;
}

export interface TravellingSubPart {
  readonly s: number;
  readonly e: number;
  readonly l: string;
  readonly n?: string;
  readonly c: string;
}

export interface TravellingPart {
  readonly s: number;
  readonly e: number;
  readonly l: string;
  readonly n?: string;
  readonly c: string;
  readonly o?: string;
  readonly subs: TravellingSubPart[];
}

export interface TravellingPartsPayload {
  readonly v: 1;
  readonly durationSec: number;
  readonly parts: TravellingPart[];
}

const round3 = (t: number): number => Math.round(t * 1000) / 1000;

export function buildSongPartsExportPayload<P extends SongPartLike>(
  parts: readonly P[],
  resultDurationSec: number,
  expectedDurationSec: number | undefined,
  helpers: Pick<
    SongPartsEditHelpersLike<P>,
    'markedTag' | 'displayName' | 'sectionName' | 'colorOf' | 'shade'
  >
): TravellingPartsPayload | null {
  if (!parts.length) return null;
  if (
    expectedDurationSec !== undefined &&
    Number.isFinite(expectedDurationSec) &&
    Math.abs(expectedDurationSec - resultDurationSec) > 0.05
  ) {
    return null;
  }
  if (parts.length < 2 && !((parts[0]?.subParts?.length ?? 0) > 1)) return null;

  return {
    v: 1,
    durationSec: round3(resultDurationSec),
    parts: parts.slice(0, 256).map((p) => {
      const baseColor = p.color || helpers.colorOf(p.label);
      const rawSubs = (p.subParts?.length ?? 0) > 1 ? p.subParts! : [];
      return {
        s: round3(p.startSec),
        e: round3(p.endSec),
        l: helpers.markedTag(p).slice(0, 6),
        ...(p.name ? { n: helpers.displayName(p) } : {}),
        c: baseColor,
        ...(p.occColor ? { o: p.occColor } : {}),
        subs: rawSubs.slice(0, 64).map((q, k) => ({
          s: round3(q.startSec),
          e: round3(q.endSec),
          l: String(q.tag || p.label + (k + 1)).slice(0, 6),
          ...(p.name ? { n: helpers.sectionName(p, q) } : {}),
          c: q.shade ?? helpers.shade(baseColor, k)
        }))
      };
    })
  };
}

export interface ResolvedPartTitle {
  readonly tag: string;
  readonly main: string;
  readonly sub: string;
  readonly name: string;
}

export function resolveSongPartTitleForRange<P extends SongPartLike>(
  parts: readonly P[],
  startSec: number,
  durationSec: number,
  helpers: Pick<
    SongPartsEditHelpersLike<P>,
    'unitForRange' | 'colorOf' | 'sectionName' | 'plainName'
  >
): ResolvedPartTitle | null {
  if (!(durationSec > 0) || !parts.length) return null;
  if (parts.length < 2 && !((parts[0]?.subParts?.length ?? 0) > 1)) return null;
  const hit = helpers.unitForRange(parts, startSec, startSec + durationSec);
  if (!hit) return null;
  const p = hit.part;
  const q = hit.sub;
  const main = p.color || helpers.colorOf(p.label);
  return q
    ? {
        tag: q.tag ?? '',
        main,
        sub: q.shade || main,
        name: helpers.sectionName(p, q)
      }
    : {
        tag: p.tag || p.label,
        main,
        sub: p.occColor || main,
        name: helpers.plainName(p)
      };
}

// ---------------------------------------------------------------------------
// 2. Multitrack Round-Trip Song Parts & Bar Grid Hydration
// ---------------------------------------------------------------------------

export interface IncomingRoundTripPart {
  readonly s: number;
  readonly e: number;
  readonly l: string;
  readonly n?: string;
  readonly c?: string;
  readonly subs?: ReadonlyArray<{ readonly s: number }>;
}

export interface IncomingRoundTripPayload {
  readonly bpm: number;
  readonly beatsPerBar?: number;
  readonly startBeat?: number;
  readonly durationSec: number;
  readonly parts: readonly IncomingRoundTripPart[];
}

export interface RoundTripSongGrid {
  readonly bars: number[];
  readonly segments: number[];
  readonly barSec: number;
  readonly segmentsPerBar: number;
}

export interface RoundTripPartSeed {
  readonly id: number;
  readonly startSec: number;
  readonly endSec: number;
  readonly label: string;
  readonly segmentsPerBar: number;
  readonly cuts: number[];
  readonly relation?: {
    readonly to: number;
    readonly kind: 'variant';
    readonly transpose: 0;
    readonly changed: never[];
    readonly confidence: 'open' | 'likely';
  };
}

export interface RoundTripKindPatch {
  readonly kind: string;
  readonly name?: string;
  readonly color?: string;
}

export interface RoundTripHydrationPlan {
  readonly durationSec: number;
  readonly bpm: number;
  readonly segmentsPerBar: number;
  readonly grid: RoundTripSongGrid;
  readonly rawParts: RoundTripPartSeed[];
  readonly kindPatches: RoundTripKindPatch[];
}

export function buildMultitrackRoundTripPlan(
  inc: IncomingRoundTripPayload | null | undefined,
  assetDurationSec: number,
  defaultColorOf: (kind: string) => string
): RoundTripHydrationPlan | null {
  if (!inc || !(inc.bpm > 0) || !(assetDurationSec > 0)) return null;
  if (Math.abs(assetDurationSec - inc.durationSec) > 0.05) return null;

  const spb = 60 / inc.bpm;
  const bpb = Math.max(0.5, Number(inc.beatsPerBar) || 4);
  const S = Math.max(1, Math.round(bpb));
  const sb = Number(inc.startBeat) || 0;

  const lines = (first: number, step: number): number[] => {
    const out: number[] = [];
    for (let t = first; t <= assetDurationSec + 1e-6; t += step) out.push(round3(t));
    return out;
  };
  const grid: RoundTripSongGrid = {
    bars: lines(((bpb - (sb % bpb)) % bpb) * spb, bpb * spb),
    segments: lines(((1 - (sb % 1)) % 1) * spb, spb),
    barSec: bpb * spb,
    segmentsPerBar: S
  };

  const kindOf = (l: string): string => (String(l || '').match(/^[A-Z]/) || ['A'])[0];
  const kindName = (q: IncomingRoundTripPart): string | undefined =>
    q.n && /\d/.test(String(q.l))
      ? String(q.n).replace(/\s\d{1,2}′?\*?$/, '')
      : q.n;
  const plainIndex = (l: string): number =>
    inc.parts.findIndex((q) => kindOf(q.l) === kindOf(l) && !String(q.l).includes('′'));

  const rawParts: RoundTripPartSeed[] = inc.parts.map((q, id) => ({
    id,
    ...(String(q.l).includes('′')
      ? {
          relation: {
            to: plainIndex(q.l),
            kind: 'variant' as const,
            transpose: 0 as const,
            changed: [],
            confidence: (String(q.l).includes('?') ? 'open' : 'likely') as 'open' | 'likely'
          }
        }
      : {}),
    startSec: q.s,
    endSec: q.e,
    label: kindOf(q.l),
    segmentsPerBar: S,
    cuts: (q.subs || []).slice(1).map((r) => r.s)
  }));

  const seen = new Set<string>();
  const kindPatches: RoundTripKindPatch[] = [];
  for (const q of inc.parts) {
    const k = kindOf(q.l);
    if (seen.has(k)) continue;
    seen.add(k);
    const nm = kindName(q);
    const hasCustomColor = Boolean(q.c && q.c !== defaultColorOf(k));
    if (nm || hasCustomColor) {
      kindPatches.push({
        kind: k,
        ...(nm ? { name: nm } : {}),
        ...(hasCustomColor ? { color: q.c } : {})
      });
    }
  }

  return {
    durationSec: assetDurationSec,
    bpm: inc.bpm,
    segmentsPerBar: S,
    grid,
    rawParts,
    kindPatches
  };
}

// ---------------------------------------------------------------------------
// 3. Bars Input Parsing & Tonal Pitch-Line Summary Formatting
// ---------------------------------------------------------------------------

export function parseBarsFractionOrNumber(v: string | number | null | undefined): number {
  const t = String(v ?? '').trim().replace(',', '.');
  const f = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(t);
  const n = f ? Number(f[1]) / Number(f[2]) : /^\d*\.?\d+$/.test(t) ? Number(t) : NaN;
  return Number.isFinite(n) && n > 0 ? n : NaN;
}

export interface TonalSliceBounds {
  readonly fromSec: number;
  readonly toSec: number;
  readonly tooShort: boolean;
}

export function computeTonalSliceBounds(
  startSec: number,
  endSec: number,
  maxSec = 120,
  minSec = 4
): TonalSliceBounds {
  const span = endSec - startSec;
  const fromSec = startSec + Math.max(0, (span - maxSec) / 2);
  const toSec = Math.min(endSec, fromSec + maxSec);
  return { fromSec, toSec, tooShort: toSec - fromSec < minSec };
}

export interface PitchLinesSummaryLike {
  readonly ok: boolean;
  readonly note?: string | null;
  readonly root?: {
    readonly hz: number;
    readonly name: string;
    readonly approx?: boolean;
    readonly confidence?: number;
  } | null;
  readonly scale?: {
    readonly name?: string;
    readonly confidence?: number;
  } | null;
  readonly tuning?: {
    readonly label: string;
  } | null;
}

export function formatTonalAnalysisSummary(t: PitchLinesSummaryLike | null | undefined): string {
  if (!t) return '';
  if (!t.ok || !t.root || !t.tuning) return 'pitch lines: ' + (t.note || 'not determined');
  const pct = (v: number | undefined): string => `${Math.round((v || 0) * 100)} %`;
  const hzStr = t.root.hz >= 100 ? t.root.hz.toFixed(1) : t.root.hz.toFixed(2);
  return (
    `pitch lines: ${hzStr} Hz ${t.root.approx ? '≈ ' : '= '}${t.root.name} · ` +
    `${t.scale?.name || 'no single scale'} · ${t.tuning.label} (${pct(t.scale?.confidence ?? t.root.confidence)})`
  );
}

// ---------------------------------------------------------------------------
// 4. Pinktrack Song-Part HSV <-> Hex Color Math
// ---------------------------------------------------------------------------

export interface PartHsvColor {
  readonly h: number;
  readonly s: number;
  readonly v: number;
}

export function clampUnit(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function hsvToHexColor({ h, s, v }: PartHsvColor): string {
  const H = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((H / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (H < 60) {
    r = c;
    g = x;
  } else if (H < 120) {
    r = x;
    g = c;
  } else if (H < 180) {
    g = c;
    b = x;
  } else if (H < 240) {
    g = x;
    b = c;
  } else if (H < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const hexByte = (n: number): string => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return '#' + hexByte(r) + hexByte(g) + hexByte(b);
}

export function hexColorToHsv(hex: string): PartHsvColor {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return { h: 198, s: 0.8, v: 0.9 };
  const n = m[1];
  const r = parseInt(n.slice(0, 2), 16) / 255;
  const g = parseInt(n.slice(2, 4), 16) / 255;
  const b = parseInt(n.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d > 1e-4) {
    if (mx === r) h = 60 * (((g - b) / d) % 6);
    else if (mx === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
  }
  return { h, s: mx <= 0 ? 0 : d / mx, v: mx };
}
