import { CECILIA_REFERENCE_AMPLITUDES as reference, CECILIA_REFERENCE_HZ } from './carrierIntegralCeciliaReference';
import type { CarrierIntegralReaderParams } from './carrierIntegralReaderSettings';
const SIZE = 1024;
const TAU = Math.PI * 2;
// Absolute-Hz tract landmarks. Pitch changes the excitation, not these resonances.
const vowels = [[650, 1400, 2600], [450, 1900, 2800], [300, 2300, 3000], [450, 900, 2500], [300, 700, 2400]];
function sampleReference(hz: number): number {
    const position = Math.max(0, hz / CECILIA_REFERENCE_HZ - 1);
    const lo = Math.floor(position), mix = position - lo;
    return (reference[lo] ?? .00005) * (1 - mix) + (reference[lo + 1] ?? .00005) * mix;
}
function tractMap(hz: number, params: CarrierIntegralReaderParams): number {
    const v = Math.min(3, Math.floor(params.vowel)), f = params.vowel - v;
    const size = Math.pow(2, params.formantShift / 12);
    const target = [0, ...vowels[v]!.map((x, i) => (x * (1 - f) + vowels[v + 1]![i]! * f) * size), 7200 * size];
    const original = [0, ...vowels[0]!, 7200];
    let band = 0;
    while (band < target.length - 2 && hz > target[band + 1]!)
        band++;
    const t = (hz - target[band]!) / (target[band + 1]! - target[band]!);
    return original[band]! + t * (original[band + 1]! - original[band]!);
}
/** Band-limited harmonic source/tract model. Tables share phases across pitch bands,
 * so interpolation changes timbre smoothly without randomizing phase or notes. */
export function createCeciliaVoice(params: CarrierIntegralReaderParams, sampleRate: number, voices: number) {
    const tables = new Map<number, Float32Array>();
    const phases = new Float64Array(voices);
    const noise = new Uint32Array(voices);
    const airLow = new Float64Array(voices), airHigh = new Float64Array(voices);
    for (let v = 0; v < voices; v++) {
        phases[v] = ((v * .61803398875) % 1) * SIZE;
        noise[v] = 0x9e3779b9 ^ ((v + 1) * 1234567);
    }
    function table(note: number): Float32Array {
        const cached = tables.get(note);
        if (cached)
            return cached;
        const hz = 440 * Math.pow(2, (note - 69) / 12);
        const result = new Float32Array(SIZE);
        // Upper table bound protects both ends of the semitone interpolation interval.
        const limit = Math.min(128, Math.floor(sampleRate * .45 / (hz * Math.pow(2, 1 / 12))));
        for (let h = 1; h <= limit; h++) {
            const harmonicHz = h * hz;
            const amp = sampleReference(tractMap(harmonicHz, params))
                * Math.pow(Math.max(.25, harmonicHz / 700), (params.presence - .5) * 1.4);
            // Coherent pulse-like excitation; one phase clock for all harmonics.
            const offset = -h * .37 + Math.sin(h * .81) * .18;
            for (let i = 0; i < SIZE; i++)
                result[i] += amp * Math.cos(TAU * h * i / SIZE + offset);
        }
        // Fixed gain calibration: vowel/presence controls retain meaningful level changes.
        for (let i = 0; i < SIZE; i++)
            result[i] *= .72;
        tables.set(note, result);
        return result;
    }
    function read(data: Float32Array, phase: number) { const i = Math.floor(phase), f = phase - i; return data[i]! * (1 - f) + data[(i + 1) % SIZE]! * f; }
    return (voice: number, baseHz: number, time: number): number => {
        const drift = params.humanize * (4 * Math.sin(TAU * .71 * time + voice * 1.7) + 2 * Math.sin(TAU * 1.13 * time + voice * .9));
        const onset = 1 - Math.exp(-time / .12);
        const vibrato = params.vibratoCents * onset * Math.sin(TAU * params.vibratoHz * time + voice * .43);
        const hz = Math.max(16, Math.min(sampleRate * .4, baseHz * Math.pow(2, (vibrato + drift) / 1200)));
        const note = 69 + 12 * Math.log2(hz / 440), lo = Math.floor(note), f = note - lo;
        phases[voice] = (phases[voice]! + hz * SIZE / sampleRate) % SIZE;
        const phase = phases[voice]!;
        const periodic = read(table(lo), phase) * (1 - f) + read(table(lo + 1), phase) * f;
        let n = noise[voice]!;
        n ^= n << 13;
        n ^= n >>> 17;
        n ^= n << 5;
        noise[voice] = n >>> 0;
        const white = (noise[voice]! / 4294967295) * 2 - 1;
        airLow[voice] += (white - airLow[voice]!) * (1 - Math.exp(-TAU * 3000 / sampleRate));
        airHigh[voice] += (airLow[voice]! - airHigh[voice]!) * (1 - Math.exp(-TAU * 650 / sampleRate));
        // Breath follows the glottal opening and note envelope, not a continuous noise bed.
        const opening = .2 + .8 * Math.pow(Math.max(0, Math.sin(TAU * phase / SIZE)), 2);
        const air = (airLow[voice]! - airHigh[voice]!) * opening * params.breath * .55;
        const shimmer = 1 + params.humanize * .025 * Math.sin(TAU * 2.37 * time + voice);
        return periodic * shimmer + air;
    };
}
