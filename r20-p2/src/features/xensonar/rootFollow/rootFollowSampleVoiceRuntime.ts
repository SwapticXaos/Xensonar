import type { SamplePlaybackDef } from '../../l3lab/canonicalForge/canonicalPreviewContracts';
import { resolveSamplePlaybackProfile } from '../../soundLibrary/samplePlaybackProfile';
import { recordAudioPressureCount } from '../../../core/audio/audioPressureMap';
import { clamp } from '../rooms/resonanceRuntimeMath';
import type { RootFollowSynthNoteClass } from './rootFollowTypes';
import type { RootFollowGranularRenderTuning } from './rootFollowGranularSettings';
import { samplePreparedRootFollowGain, prepareRootFollowGainFields, buildRootFollowLocalPitchSemitoneCurve, type RootFollowLocalField, type PreparedRootFollowGainField } from './rootFollowLocalFieldAutomation';
import { buildRootFollowSampleElasticSegmentPlan, ROOT_FOLLOW_SAMPLE_WINDOW_CURVE } from './rootFollowSampleElasticPlan';
import type { RootFollowAudioNodeRegistrar, RootFollowGrainRegistrar } from './rootFollowAudioNodeRegistry';
import { createSampleLattice, writeSampleGainCurve } from './rootFollowSampleGrainMath';
import { routeSampleResident, stopSampleResidents, sampleResidentPilotEnabled } from './sampleResident/sampleResidentBridge';
type SampleOwner = { tokenRef: { current: number } };
type SampleSession = {
    output: StereoPannerNode | null;
    end: number;
    tuning: RootFollowGranularRenderTuning | null;
    quality: 'base' | 'fragment';
    mode: 'flowing' | 'grainy';
    pitchCurves: Float32Array[];
    gainAt: (progress: number) => number;
    gainCurve: Float32Array;
    nextGrainIndex: number;
    noteDuration: number;
    gainFields: PreparedRootFollowGainField[];
    buffer: AudioBuffer;
    pan: number;
};
type SampleSessionBank = {
    ctx: AudioContext;
    destination: GainNode;
    token: number | null;
    sessions: Map<string, SampleSession>;
};
const sampleSessions = new WeakMap<object, SampleSessionBank>();
/** Node disposal remains with the existing registry; this retires note metadata. */
export function forgetRootFollowSampleSessions(owner: SampleOwner) {
    sampleSessions.delete(owner.tokenRef);
    stopSampleResidents(owner);
}
export type RootFollowSampleDirectBodyArgs = {
    noteId?: string;
    ctx: AudioContext;
    destination: GainNode;
    registerNode: RootFollowAudioNodeRegistrar;
    registerGrain?: RootFollowGrainRegistrar;
    sampleOwner?: SampleOwner;
    resolved: SamplePlaybackDef;
    peak?: number;
    fadeInSec?: number;
    fadeOutSec?: number;
    materialPitchMode?: string | null;
    noteStart: number;
    noteDuration: number;
    baseFrequency: number;
    targetFrequency: number;
    trackPan: number;
    noteClass: RootFollowSynthNoteClass;
    materialAnchorHz?: number | null;
    sampleOffsetSec?: number | null;
    samplePlaybackDurationSec?: number | null;
    localField?: RootFollowLocalField;
    renderStart?: number | null;
    renderEnd?: number | null;
    granulationMode: 'flowing' | 'grainy';
    granularQualityMode: 'base' | 'fragment';
    granularTuning?: RootFollowGranularRenderTuning | null;
};
function scheduleRootFollowSampleElasticSegment(args: {
    ctx: AudioContext;
    destination: GainNode;
    registerNode: RootFollowAudioNodeRegistrar;
    registerGrain?: RootFollowGrainRegistrar;
    sampleOwner?: SampleOwner;
    buffer: AudioBuffer;
    noteId?: string;
    peak: number;
    fadeInSec: number;
    fadeOutSec: number;
    volumeEnvelope: RootFollowLocalField;
    pitchEnvelope: RootFollowLocalField;
    noteStart: number;
    noteDuration: number;
    segmentStart: number;
    segmentEnd: number;
    safeOffsetSec: number;
    sliceDurationSec: number;
    basePlaybackRate: number;
    localField: RootFollowLocalField;
    trackPan: number;
    quality: 'base' | 'fragment';
    mode: 'flowing' | 'grainy';
    tuning?: RootFollowGranularRenderTuning | null;
}) {
    const { ctx, destination, registerNode, buffer, noteStart, noteDuration, segmentStart, segmentEnd, safeOffsetSec, sliceDurationSec, basePlaybackRate, localField, trackPan, quality, mode, tuning = null, } = args;
    // React may wrap these refs in a fresh object. The token ref is the stable
    // playback owner shared by scheduling and the stop boundary.
    const owner = args.sampleOwner?.tokenRef ?? destination;
    const token = args.sampleOwner?.tokenRef.current ?? null;
    let bank = sampleSessions.get(owner);
    if (!bank || bank.ctx !== ctx || bank.destination !== destination || bank.token !== token) {
        bank = { ctx, destination, token, sessions: new Map() };
        sampleSessions.set(owner, bank);
    }
    const sessions = bank.sessions;
    for (const [key, session] of sessions)
        if (session.end < ctx.currentTime)
            sessions.delete(key);
    const key = `${args.noteId ?? 'sample'}@${noteStart}`;
    let session = sessions.get(key);
    const ownedNoteDuration = session?.noteDuration ?? noteDuration;
    if (!session) {
        const gainFields = prepareRootFollowGainFields([args.volumeEnvelope, localField]);
        session = {
            output: null, end: noteStart + noteDuration + 0.05, tuning, quality, mode,
            pitchCurves: [localField, args.pitchEnvelope].map(field => buildRootFollowLocalPitchSemitoneCurve(field)).filter(c => c !== null),
            gainFields, gainAt: progress => samplePreparedRootFollowGain(gainFields, progress),
            gainCurve: new Float32Array(ROOT_FOLLOW_SAMPLE_WINDOW_CURVE.length),
            nextGrainIndex: 0, noteDuration, buffer, pan: clamp(trackPan, -1, 1),
        };
        sessions.set(key, session);
    }
    const lattice = createSampleLattice({ noteStart, noteDuration: ownedNoteDuration, safeOffsetSec, sliceDurationSec,
        bufferDuration: buffer.duration, basePlaybackRate, pitchCurves: session.pitchCurves,
        quality: session.quality, mode: session.mode, tuning: session.tuning });
    if (sampleResidentPilotEnabled() && args.sampleOwner) {
        const firstIndex = Math.max(session.nextGrainIndex, Math.ceil((segmentStart - noteStart - 1e-7) / lattice.scheduleSpacing), 0);
        const result = routeSampleResident({ ctx, owner: args.sampleOwner, buffer: session.buffer, destination,
            eligible: session.buffer === buffer,
            program: { id: key, noteStart, noteDuration: ownedNoteDuration, firstIndex, effectiveSec: segmentStart,
                safeOffsetSec, sliceDurationSec, basePlaybackRate, trackPan: session.pan, peak: args.peak,
                fadeInSec: args.fadeInSec, fadeOutSec: args.fadeOutSec, pitchCurves: session.pitchCurves,
                gainFields: session.gainFields, quality: session.quality, mode: session.mode, tuning: session.tuning },
        });
        session.nextGrainIndex = Math.max(session.nextGrainIndex, result.nextIndex);
        if (result.handled) return;
    }
    const plan = buildRootFollowSampleElasticSegmentPlan({ buffer, noteStart, noteDuration: ownedNoteDuration,
        segmentStart, segmentEnd, safeOffsetSec, sliceDurationSec, basePlaybackRate, localField,
        pitchEnvelope: args.pitchEnvelope, pitchCurves: session.pitchCurves, nextGrainIndex: session.nextGrainIndex,
        quality: session.quality, mode: session.mode, tuning: session.tuning });
    if (!plan || plan.grains.length === 0) return;
    if (!session.output) {
        const output = ctx.createStereoPanner();
        output.pan.setValueAtTime(session.pan, segmentStart); output.connect(destination); session.output = output;
        registerNode({ node: output, cleanupDelayMs: Math.max(300, (session.end - ctx.currentTime + 0.1) * 1000) });
    }
    const sampleGain = session.gainAt, gainCurve = session.gainCurve;
    let actualStartedGrains = 0;
    for (const grain of plan.grains) {
        // Claim before materialization. Late work is discarded at its original
        // lattice position, never shifted into a catch-up burst. The clock may
        // have advanced since this window's plan was compiled.
        if (grain.index < session.nextGrainIndex) continue;
        session.nextGrainIndex = grain.index + 1;
        if (grain.when < ctx.currentTime) continue;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.setValueAtTime(grain.elasticRate, grain.when);
        const grainGain = ctx.createGain();
        writeSampleGainCurve(gainCurve, grain, lattice, args.peak, args.fadeInSec, args.fadeOutSec, sampleGain);
        // AudioParam.setValueCurveAtTime copies the values at call time. Reusing this
        // bounded JS scratch buffer therefore preserves each grain's native automation
        // while avoiding a fresh 160-point Float32Array allocation per grain.
        grainGain.gain.setValueCurveAtTime(gainCurve, grain.when, grain.actualGrainOut);
        source.connect(grainGain);
        grainGain.connect(session.output);
        source.start(grain.when, grain.srcStart, grain.bufferDurationArg);
        source.stop(grain.when + grain.actualGrainOut + 0.002);
        const cleanupDelayMs = Math.max(300, (grain.when + grain.actualGrainOut - ctx.currentTime + 0.1) * 1000);
        if (args.registerGrain) {
            args.registerGrain({ source, auxiliaries: [grainGain], cleanupDelayMs });
        } else {
            registerNode({ node: source });
            registerNode({ node: grainGain, cleanupDelayMs });
        }
        actualStartedGrains += 1;
    }
    if (actualStartedGrains > 0) {
        recordAudioPressureCount('root-follow-sample-grain', 'buffer-source-start', actualStartedGrains);
        recordAudioPressureCount('root-follow-sample-grain', 'gain-node-create', actualStartedGrains);
    }
}
export function scheduleRootFollowSampleDirectBody(args: RootFollowSampleDirectBodyArgs) {
    const { ctx, destination, registerNode, resolved, noteStart, noteDuration, baseFrequency, targetFrequency, trackPan, noteClass, materialAnchorHz = null, sampleOffsetSec = null, samplePlaybackDurationSec = null, localField = null, renderStart = null, renderEnd = null, granulationMode, granularQualityMode, granularTuning = null, } = args;
    const segmentStart = Math.max(noteStart, ctx.currentTime,
        Number.isFinite(renderStart ?? NaN) ? Number(renderStart) : noteStart);
    const segmentEnd = Math.min(noteStart + noteDuration, Number.isFinite(renderEnd ?? NaN)
        ? Number(renderEnd)
        : noteStart + noteDuration);
    if (segmentEnd <= segmentStart + 0.004)
        return;
    const sourceBaseHz = Math.max(1, materialAnchorHz ?? resolved.baseHz ?? baseFrequency);
    const requestedOffsetSec = Number.isFinite(sampleOffsetSec ?? NaN)
        ? Math.max(0, Number(sampleOffsetSec))
        : 0;
    const safeOffsetSec = clamp(requestedOffsetSec, 0, Math.max(0, resolved.buffer.duration - 0.012));
    const bufferRemainingSec = Math.max(0.006, resolved.buffer.duration - safeOffsetSec);
    const requestedSliceDurationSec = Number.isFinite(samplePlaybackDurationSec ?? NaN)
        ? Math.max(0.006, Number(samplePlaybackDurationSec))
        : null;
    const naturalSliceDurationSec = Math.max(0.006, Math.min(bufferRemainingSec, requestedSliceDurationSec ??
        resolved.playbackDurationSec ??
        bufferRemainingSec));
    const playbackProfile = resolveSamplePlaybackProfile({
        loaded: resolved,
        targetHz: targetFrequency,
        minRate: 0.125,
        maxRate: 8,
        fallbackHz: sourceBaseHz,
        requestedDurationSec: noteDuration,
    });
    const basePlaybackRate = clamp(targetFrequency / sourceBaseHz, 0.125, 8) ||
        playbackProfile.playbackRate;
    const quality = noteClass === 'material-fragment' ? 'fragment' : granularQualityMode;
    scheduleRootFollowSampleElasticSegment({
        ctx,
        destination,
        registerNode,
        registerGrain: args.registerGrain,
        sampleOwner: args.sampleOwner,
        buffer: resolved.buffer,
        noteId: args.noteId,
        noteStart,
        noteDuration,
        segmentStart,
        segmentEnd,
        safeOffsetSec,
        sliceDurationSec: naturalSliceDurationSec,
        basePlaybackRate: args.materialPitchMode === 'source-fixed' ? 1 : basePlaybackRate,
        peak: Math.max(0, args.peak ?? 1),
        fadeInSec: args.fadeInSec ?? 0,
        fadeOutSec: args.fadeOutSec ?? 0,
        volumeEnvelope: resolved.volumeEnvelope,
        pitchEnvelope: resolved.pitchEnvelope,
        localField,
        trackPan,
        quality,
        mode: granulationMode,
        tuning: granularTuning,
    });
}
