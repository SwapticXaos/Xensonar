import { snapMaterialElasticSourceStartToMicroCut } from '../../l3lab/canonicalForge/canonicalPreviewMaterialElastic';
import type { RootFollowGranularRenderTuning } from './rootFollowGranularSettings';
import { buildRootFollowLocalPitchSemitoneCurve, type RootFollowLocalField, } from './rootFollowLocalFieldAutomation';
export type RootFollowSampleElasticQuality = 'base' | 'fragment';
export type RootFollowSampleElasticMode = 'flowing' | 'grainy';
import { createSampleLattice, writeSampleGrain } from './rootFollowSampleGrainMath';
export { ROOT_FOLLOW_SAMPLE_WINDOW_CURVE, buildRootFollowSampleElasticSettings } from './rootFollowSampleGrainMath';
export const ROOT_FOLLOW_SAMPLE_ELASTIC_MIN_RATE = 0.16;
export const ROOT_FOLLOW_SAMPLE_ELASTIC_MAX_RATE = 9.5;
export type RootFollowSampleElasticGrainPlan = {
    index: number;
    when: number;
    elasticRate: number;
    srcStart: number;
    actualGrainOut: number;
    bufferDurationArg: number;
};
export type RootFollowSampleElasticSegmentPlan = {
    segmentDuration: number;
    grainDurOut: number;
    grainSpacing: number;
    jitterRatio: number;
    rawGrainCount: number;
    maxGrains: number;
    grainCount: number;
    scheduleSpacing: number;
    sourceStart: number;
    sourceEnd: number;
    usableSlice: number;
    grains: RootFollowSampleElasticGrainPlan[];
};
export function buildRootFollowSampleElasticSegmentPlan(args: {
    buffer: AudioBuffer;
    noteStart: number;
    noteDuration: number;
    segmentStart: number;
    segmentEnd: number;
    safeOffsetSec: number;
    sliceDurationSec: number;
    basePlaybackRate: number;
    localField: RootFollowLocalField;
    pitchEnvelope?: RootFollowLocalField;
    pitchCurves?: readonly Float32Array[];
    /** First unclaimed lattice index; scheduler retries cannot replay older grains. */
    nextGrainIndex?: number;
    quality: RootFollowSampleElasticQuality;
    mode: RootFollowSampleElasticMode;
    tuning?: RootFollowGranularRenderTuning | null;
}): RootFollowSampleElasticSegmentPlan | null {
    const { buffer, noteStart, noteDuration, segmentStart, segmentEnd, safeOffsetSec, sliceDurationSec, basePlaybackRate, localField, quality, mode, tuning = null, } = args;
    const segmentDuration = Math.max(0, segmentEnd - segmentStart);
    if (segmentDuration <= 0.0001 || noteDuration <= 0.006 || sliceDurationSec <= 0.006)
        return null;
    const pitchCurves = args.pitchCurves ?? [localField, args.pitchEnvelope].map(field => buildRootFollowLocalPitchSemitoneCurve(field)).filter(c => c !== null);
    const lattice = createSampleLattice({ bufferDuration: buffer.duration, noteStart, noteDuration,
        safeOffsetSec, sliceDurationSec, basePlaybackRate, pitchCurves, quality, mode, tuning });
    const { grainDurOut, grainSpacing, jitterRatio, maxGrains, scheduleSpacing, sourceStart, sourceEnd } = lattice;
    const usableSlice = sourceEnd - sourceStart;
    const firstIndex = Math.max(0, args.nextGrainIndex ?? 0, Math.ceil((segmentStart - noteStart - 1e-7) / scheduleSpacing));
    const snap = (requestedSec: number, minSec: number, maxSec: number, searchRadiusSec: number) =>
        snapMaterialElasticSourceStartToMicroCut({ buffer, requestedSec, minSec, maxSec, searchRadiusSec });
    const grains: RootFollowSampleElasticGrainPlan[] = [];
    for (let index = firstIndex; grains.length < maxGrains + 1; index++) {
        const when = noteStart + index * scheduleSpacing;
        if (when >= segmentEnd - 1e-7 || when >= noteStart + noteDuration - 0.003)
            break;
        const grain = { index: 0, when: 0, elasticRate: 0, srcStart: 0, actualGrainOut: 0, bufferDurationArg: 0 };
        if (!writeSampleGrain(lattice, index, grain, snap)) break;
        grains.push(grain);
    }
    return { segmentDuration, grainDurOut, grainSpacing, jitterRatio,
        rawGrainCount: Math.ceil(segmentDuration / scheduleSpacing), maxGrains,
        grainCount: grains.length, scheduleSpacing, sourceStart, sourceEnd, usableSlice, grains };
}
