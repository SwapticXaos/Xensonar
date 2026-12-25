import type { RootFollowGranularRenderTuning } from './rootFollowGranularSettings';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const ROOT_FOLLOW_SAMPLE_WINDOW_CURVE = new Float32Array(Array.from({ length: 160 }, (_, index) => {
    const phase = index / 159;
    return phase <= 0 || phase >= 1 ? 0 : Math.max(0, 0.5 - 0.5 * Math.cos(Math.PI * 2 * phase));
}));
export type SampleGrain = { index: number; when: number; elasticRate: number; srcStart: number; actualGrainOut: number; bufferDurationArg: number };
export type SampleLattice = {
    noteStart: number; noteDuration: number; safeOffsetSec: number; sliceDurationSec: number;
    sourceStart: number; sourceEnd: number; grainDurOut: number; grainSpacing: number;
    scheduleSpacing: number; jitterRatio: number; maxGrains: number;
    basePlaybackRate: number; pitchCurves: readonly Float32Array[];
    mode: 'flowing' | 'grainy'; tuning: RootFollowGranularRenderTuning | null;
};
export function buildRootFollowSampleElasticSettings(args: {
    playbackRate: number; nominalDur: number; quality: 'base' | 'fragment'; mode: 'flowing' | 'grainy';
    tuning?: RootFollowGranularRenderTuning | null;
}) {
    const safeRate = clamp(args.playbackRate, .16, 9.5);
    const pitchStretch = Math.abs(Math.log2(Math.max(0.0001, safeRate)));
    const isFragment = args.quality === 'fragment' || args.mode === 'grainy';
    const baseWindow = args.mode === 'grainy' ? 0.052 : (isFragment ? 0.078 : 0.104);
    const dynamicShrink = args.mode === 'grainy' ? 0.0105 : (isFragment ? 0.009 : 0.007);
    const dynamicGrow = pitchStretch > 1.25 ? (pitchStretch - 1.25) * (isFragment ? 0.006 : 0.004) : 0;
    const grainWindowScale = clamp(args.tuning?.grainWindowScale ?? 1, 0.48, 1.8);
    const grainSpacingScale = clamp(args.tuning?.grainSpacingScale ?? 1, 0.25, 2.4);
    const jitterScale = clamp(args.tuning?.jitterScale ?? 1, 0, 3.5);
    const grainDurOut = clamp((baseWindow - pitchStretch * dynamicShrink + dynamicGrow + args.nominalDur * (args.mode === 'grainy' ? 0.052 : (isFragment ? 0.092 : 0.104))) * grainWindowScale, (args.mode === 'grainy' ? 0.032 : (isFragment ? 0.05 : 0.07)) * Math.min(1, grainWindowScale), (args.mode === 'grainy' ? 0.118 : (isFragment ? 0.165 : 0.19)) * Math.max(1, grainWindowScale));
    const overlapRatio = args.mode === 'grainy' ? 0.76 : 0.5;
    const requestedSpacing = Math.max(args.mode === 'grainy' ? 0.008 : 0.004, grainDurOut * (1 - overlapRatio) * grainSpacingScale);
    const grainSpacing = args.mode === 'grainy' ? requestedSpacing : grainDurOut / Math.max(2, Math.ceil(grainDurOut / requestedSpacing));
    const jitterRatio = (args.mode === 'grainy' ? 0.018 : (isFragment ? 0.008 : 0.003)) * jitterScale;
    return { safeRate, grainDurOut, grainSpacing, jitterRatio };
}
export function createSampleLattice(args: {
    noteStart: number; noteDuration: number; safeOffsetSec: number; sliceDurationSec: number; bufferDuration: number;
    basePlaybackRate: number; pitchCurves: readonly Float32Array[]; quality: 'base' | 'fragment'; mode: 'flowing' | 'grainy';
    tuning?: RootFollowGranularRenderTuning | null;
}): SampleLattice {
    const { grainDurOut, grainSpacing, jitterRatio } = buildRootFollowSampleElasticSettings({
        playbackRate: 1, nominalDur: args.noteDuration, quality: args.quality, mode: args.mode, tuning: args.tuning,
    });
    const maxGrains = Math.max(1, Math.round(args.tuning?.maxGrains ?? 64));
    return { noteStart: args.noteStart, noteDuration: args.noteDuration, safeOffsetSec: args.safeOffsetSec,
        sliceDurationSec: args.sliceDurationSec, sourceStart: args.safeOffsetSec,
        sourceEnd: Math.min(args.bufferDuration, args.safeOffsetSec + args.sliceDurationSec),
        grainDurOut, grainSpacing, jitterRatio, maxGrains, scheduleSpacing: Math.max(grainSpacing, .12 / maxGrains),
        basePlaybackRate: args.basePlaybackRate, pitchCurves: args.pitchCurves, mode: args.mode, tuning: args.tuning ?? null };
}
/** The same arithmetic writes Main plans and DSP slots; no allocation here. */
export function writeSampleGrain(p: SampleLattice, index: number, out: SampleGrain,
    snap?: (requested: number, min: number, max: number, radius: number) => number) {
    const when = p.noteStart + index * p.scheduleSpacing;
    if (when >= p.noteStart + p.noteDuration - .003) return false;
    const progress = clamp((when - p.noteStart) / p.noteDuration, 0, 1);
    let semitones = 0;
    for (const curve of p.pitchCurves) {
        const position = progress * (curve.length - 1), left = Math.floor(position);
        semitones += curve[left] + (curve[Math.min(left + 1, curve.length - 1)] - curve[left]) * (position - left);
    }
    const elasticRate = clamp(p.basePlaybackRate * Math.pow(2, semitones / 12), .16, 9.5);
    const actualGrainOut = Math.min(p.grainDurOut, p.noteStart + p.noteDuration - when);
    const sourceRead = actualGrainOut * elasticRate;
    const maxSrcStart = Math.max(p.sourceStart, p.sourceEnd - sourceRead);
    const jitter = p.mode === 'grainy' ? Math.sin(index * 1.618) * p.grainDurOut * p.jitterRatio : 0;
    const requestedSec = clamp(p.safeOffsetSec + p.sliceDurationSec * progress + jitter, p.sourceStart, maxSrcStart);
    const srcStart = p.tuning?.microCutSafety && p.mode === 'grainy' && snap
        ? snap(requestedSec, p.sourceStart, maxSrcStart, (p.tuning.microCutSearchRadiusMs ?? 4) / 1000) : requestedSec;
    out.index = index; out.when = when; out.elasticRate = elasticRate; out.srcStart = srcStart;
    out.actualGrainOut = actualGrainOut; out.bufferDurationArg = Math.min(p.sourceEnd - srcStart, sourceRead);
    return true;
}
/** Preserve the original 160-point Float32 gain automation, including operation order. */
export function writeSampleGainCurve(curve: Float32Array, grain: SampleGrain, p: SampleLattice,
    peak: number, fadeInSec: number, fadeOutSec: number, gainAt: (progress: number) => number) {
    const last = ROOT_FOLLOW_SAMPLE_WINDOW_CURVE.length - 1;
    const overlapGain = Math.min(1, 2 * p.scheduleSpacing / p.grainDurOut);
    const fadeInDenominator = Math.max(.003, fadeInSec), fadeOutDenominator = Math.max(.006, fadeOutSec);
    const grainTimeOffset = grain.when - p.noteStart;
    for (let i = 0; i <= last; i++) {
        const time = grainTimeOffset + i / last * grain.actualGrainOut;
        const fade = Math.min(1, time / fadeInDenominator, (p.noteDuration - time) / fadeOutDenominator);
        curve[i] = ROOT_FOLLOW_SAMPLE_WINDOW_CURVE[i] * overlapGain * peak * Math.max(0, fade) * gainAt(time / p.noteDuration);
    }
}
