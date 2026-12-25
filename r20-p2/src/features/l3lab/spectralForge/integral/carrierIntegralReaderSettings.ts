export type PolytraceReader = 'fm' | 'acid' | 'vocal';
export type CarrierIntegralReaderParams = {
    maxVoices: number;
    attackMs: number;
    releaseMs: number;
    glideMs: number;
    outputGain: number;
    vowel: number;
    formantShift: number;
    breath: number;
    presence: number;
    vibratoCents: number;
    vibratoHz: number;
    humanize: number;
    fmDepth: number;
    acidColor: number;
};
export type CarrierIntegralReaderSettings = Partial<Record<PolytraceReader, Partial<CarrierIntegralReaderParams>>>;
const ranges: Record<keyof CarrierIntegralReaderParams, [
    number,
    number
]> = {
    maxVoices: [1, 20], attackMs: [2, 240], releaseMs: [8, 300], glideMs: [0, 180], outputGain: [0, 1.5],
    vowel: [0, 4], formantShift: [-10, 10], breath: [0, 1], presence: [0, 1],
    vibratoCents: [0, 120], vibratoHz: [2, 8], humanize: [0, 1], fmDepth: [0, 4], acidColor: [0, 2],
};
export function readerForMachine(machine: string): PolytraceReader | null {
    return machine === 'branch-a-line-traffic' ? 'fm' : machine === 'branch-b573-synth-window' ? 'acid' : machine === 'branch-c-interval-body' ? 'vocal' : null;
}
export function resolveReaderParams(reader: PolytraceReader, settings?: CarrierIntegralReaderSettings): CarrierIntegralReaderParams {
    const result: CarrierIntegralReaderParams = { maxVoices: reader === 'fm' ? 12 : reader === 'acid' ? 14 : 16,
        attackMs: 14, releaseMs: 72, glideMs: 14, outputGain: 1,
        vowel: 0, formantShift: 0, breath: .06, presence: .5, vibratoCents: 45, vibratoHz: 5, humanize: .22,
        fmDepth: 1, acidColor: 1 };
    for (const key of Object.keys(ranges) as (keyof CarrierIntegralReaderParams)[]) {
        const value = settings?.[reader]?.[key];
        if (typeof value === 'number' && Number.isFinite(value))
            result[key] = Math.min(ranges[key][1], Math.max(ranges[key][0], value));
    }
    result.maxVoices = Math.round(result.maxVoices);
    return result;
}
export function normalizeReaderSettings(input?: CarrierIntegralReaderSettings): CarrierIntegralReaderSettings {
    const result: CarrierIntegralReaderSettings = {};
    for (const reader of ['fm', 'acid', 'vocal'] as const) {
        if (!input?.[reader] || typeof input[reader] !== 'object')
            continue;
        const resolved = resolveReaderParams(reader, input);
        const patch: Partial<CarrierIntegralReaderParams> = {};
        for (const key of Object.keys(ranges) as (keyof CarrierIntegralReaderParams)[]) {
            if (typeof input[reader]?.[key] === 'number' && Number.isFinite(input[reader]?.[key]))
                patch[key] = resolved[key];
        }
        result[reader] = patch;
    }
    return result;
}
export const CECILIA_VOICE_PRESETS: {
    label: string;
    params: Partial<CarrierIntegralReaderParams>;
}[] = [
    { label: 'Vokal · P1.2', params: {} },
    { label: 'Sanftes U', params: { vowel: 4, formantShift: -2, breath: .15, vibratoCents: 24, presence: .25 } },
    { label: 'Helles E', params: { vowel: 1, formantShift: 2, breath: .04, vibratoCents: 36, presence: .7 } },
    { label: 'Hauchstimme', params: { vowel: .3, breath: .18, vibratoCents: 20, humanize: .5, presence: .35 } },
];
