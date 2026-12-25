import type { ProjectionCarrierPlan } from '../donorV2/projectionCarrierPlan';
import type { DonorBodyFrame, DonorBodyV3Model } from './donorBodyModel';
import { createDonorNoiseBank } from './donorNoiseBank';
import { createDonorResidualTexture } from './donorResidualTexture';

const TABLE_SIZE = 2048;
// Prepared lazily in the cold donor render, not on instrument/app startup.
// Immutable thereafter; table creation contains no trigonometry per bin.
let preparedBasis: { sine: Float32Array[]; cosine: Float32Array[] } | undefined;
function harmonicBasis() {
  return preparedBasis ??= {
    sine: Array.from({ length: 128 }, (_, h) => Float32Array.from({ length: TABLE_SIZE }, (_, i) => Math.sin(2 * Math.PI * (h + 1) * i / TABLE_SIZE))),
    cosine: Array.from({ length: 128 }, (_, h) => Float32Array.from({ length: TABLE_SIZE }, (_, i) => Math.cos(2 * Math.PI * (h + 1) * i / TABLE_SIZE))),
  };
}
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, Number.isFinite(value) ? value : 0));
const readCurve = (values: number[], p: number) => {
  const x = p * Math.max(0, values.length - 1), i = Math.floor(x), a = values[i] ?? 0, b = values[Math.min(values.length - 1, i + 1)] ?? a;
  return a + (b - a) * (x - i);
};
const readTable = (table: Float32Array, phase: number) => {
  const p = phase * TABLE_SIZE, i = Math.floor(p), mix = p - i;
  return table[i] + (table[i + 1] - table[i]) * mix;
};
const yieldTask = () => new Promise<void>(resolve => setTimeout(resolve, 0));

function formantEnvelopeAt(frame: DonorBodyFrame, model: DonorBodyV3Model, hz: number) {
  const values = frame.formantEnvelope;
  if (!values?.length || !(model.formantMaxHz > model.formantMinHz)) return 1;
  const position = clamp(
    Math.log(Math.max(model.formantMinHz, hz) / model.formantMinHz) /
      Math.log(model.formantMaxHz / model.formantMinHz) * values.length - 0.5,
    0,
    values.length - 1,
  );
  const index = Math.floor(position), mix = position - index;
  const a = values[index] ?? 1, b = values[Math.min(values.length - 1, index + 1)] ?? a;
  return Math.max(0.008, a + (b - a) * mix);
}

function buildTable(frame: DonorBodyFrame, model: DonorBodyV3Model, sampleRate: number, targetFrequency: number) {
  const table = new Float32Array(TABLE_SIZE + 1);
  const sourceFrequency = frame.f0Hz > 0 ? frame.f0Hz : model.referenceHz;
  // A single periodic donor does not identify the right register physics.
  // Keep the vocal-compatible default, with an explicit alternative in UI.
  const formantLock = model.registerPolicy === 'partials' ? 0 : clamp(0.72 + model.voiceIdentityConfidence * 0.24, 0.72, 0.96);
  const basis = harmonicBasis();
  for (let harmonic = 1; harmonic <= Math.min(128, frame.harmonicAmplitudes.length); harmonic++) {
    const baseAmplitude = frame.harmonicAmplitudes[harmonic - 1] ?? 0;
    if (baseAmplitude < 1e-7) continue;
    const sourceHz = Math.max(1, sourceFrequency * harmonic);
    const targetHz = Math.max(1, targetFrequency * harmonic);
    const sourceEnvelope = formantEnvelopeAt(frame, model, sourceHz);
    const targetEnvelope = formantEnvelopeAt(frame, model, targetHz);
    const rawRatio = clamp(targetEnvelope / Math.max(0.008, sourceEnvelope), 1 / 16, 16);
    // Blend in log space: 0 = old harmonic-index timbre, 1 = strict
    // absolute-frequency formant lock. Strong voiced donors approach 0.96.
    // Smoothly remove only the partials approaching Nyquist. A 64/32/16 ladder
    // unnecessarily discarded many audible harmonics and jumped during glissandi.
    const taper = clamp((sampleRate * 0.46 - targetHz) / (sampleRate * 0.025), 0, 1);
    const amplitude = baseAmplitude * Math.exp(Math.log(rawRatio) * formantLock) * taper;
    const phase = frame.harmonicPhases[harmonic - 1] ?? 0;
    const c = Math.cos(phase) * amplitude, s = Math.sin(phase) * amplitude;
    const sin = basis.sine[harmonic - 1], cos = basis.cosine[harmonic - 1];
    for (let i = 0; i < TABLE_SIZE; i++) table[i] += c * sin[i] + s * cos[i];
  }
  let power = 0;
  for (let i = 0; i < TABLE_SIZE; i++) power += table[i] * table[i];
  const scale = Math.sqrt(power / TABLE_SIZE) || 1;
  for (let i = 0; i < TABLE_SIZE; i++) table[i] /= scale;
  table[TABLE_SIZE] = table[0];
  return table;
}

function framePositionAt(model: DonorBodyV3Model, age: number, sourceTimeline: boolean) {
  let time = age;
  if (!sourceTimeline && time > model.attackEndSec) {
    const span = Math.max(model.frameHopSec, model.sustainEndSec - model.sustainStartSec);
    // Reflect through sustain states rather than jumping from the final table
    // back to the first. This is timbre-state motion, never donor pitch replay.
    const travel = ((time - model.attackEndSec) % (2 * span) + 2 * span) % (2 * span);
    time = model.sustainStartSec + span - Math.abs(travel - span);
  }
  const index = model.frameHopSec > 0 ? time / model.frameHopSec : 0;
  return Math.max(0, Math.min(model.frames.length - 1, index));
}

export function donorBodyV3CanRender(model: DonorBodyV3Model | undefined): model is DonorBodyV3Model {
  return !!model && model.frames.length > 0 && model.referenceHz >= 35 && model.voicedFrameRatio >= 0.3;
}

export async function renderDonorBodyV3(
  plan: ProjectionCarrierPlan, model: DonorBodyV3Model, sampleRate: number, durationSec: number,
  options: { sourceTimeline?: boolean; isCancelled?: () => boolean } = {},
) {
  const totalSamples = Math.max(1, Math.round(sampleRate * durationSec));
  const output = new Float32Array(totalSamples);
  const phases = plan.bands.map((_, index) => index * 0.173 % 1);
  const ages = plan.bands.map(() => -1);
  const smoothedGain = plan.bands.map(() => 0);
  const noiseBank = createDonorNoiseBank(sampleRate, 8);
  const noiseCoefficients = model.frames.map(frame => noiseBank.coefficientsFor(frame.noiseBands));
  const noiseStates = plan.bands.map(() => new Float64Array(noiseBank.poles.length));
  const residualVoices = plan.bands.map((_, voice) => createDonorResidualTexture(sampleRate, voice));
  const measuredResidual = model.analysisRevision === 'donor-f2-spectrum-residual-1';
  const tables = new Map<string, Float32Array>();
  const tableFor = (frameIndex: number, midiKey: number) => {
    const key = `${frameIndex}:${midiKey}`;
    let table = tables.get(key);
    if (!table) {
      const targetFrequency = 440 * 2 ** ((midiKey / 4 - 69) / 12);
      table = buildTable(model.frames[frameIndex], model, sampleRate, targetFrequency);
      tables.set(key, table);
      // Render jobs are short, but long glissando drawings can otherwise retain
      // thousands of transient wavetable variants. Keep a bounded local cache.
      if (tables.size > 384) tables.delete(tables.keys().next().value!);
    }
    return table;
  };
  // Patch 132: a voice retains its current table pair until a dependency changes.
  // Frequency/phase/interpolation still advance per sample. The shared bounded
  // cache remains the owner of table creation; these references survive eviction.
  const voiceTables = plan.bands.map(() => ({
    frameIndex: -1, nextFrameIndex: -1, key: NaN,
    a: null as Float32Array | null, b: null as Float32Array | null,
    c: null as Float32Array | null, d: null as Float32Array | null,
  }));
  const smoothing = 1 - Math.exp(-1 / (sampleRate * 0.0025));
  let seed = 0x71b3ac9, peak = 0;
  for (let block = 0; block < totalSamples; block += 4096) {
    if (options.isCancelled?.()) throw new DOMException('Donor-Vorschau abgebrochen.', 'AbortError');
    const end = Math.min(totalSamples, block + 4096);
    for (let i = block; i < end; i++) {
      const p = i / Math.max(1, totalSamples - 1), time = i / sampleRate;
      let mixed = 0;
      for (let voice = 0; voice < plan.bands.length; voice++) {
        const band = plan.bands[voice];
        const cell = Math.min(band.gainCurve.length - 1, Math.round(p * Math.max(0, band.gainCurve.length - 1)));
        const active = (band.gainCurve[cell] ?? 0) > 0;
        if (!active) { ages[voice] = -1; smoothedGain[voice] = 0; noiseStates[voice].fill(0); residualVoices[voice].reset(); continue; }
        if (ages[voice] < 0) { ages[voice] = 0; phases[voice] = voice * 0.173 % 1; } else ages[voice]++;
        const age = options.sourceTimeline ? time : ages[voice] / sampleRate;
        const framePosition = framePositionAt(model, age, !!options.sourceTimeline);
        const frameIndex = Math.floor(framePosition);
        const nextFrameIndex = Math.min(model.frames.length - 1, frameIndex + 1);
        const frameMix = framePosition - frameIndex;
        const frame = model.frames[frameIndex];
        const nextFrame = model.frames[nextFrameIndex];
        // Pitch moves in log-Hz and is interpolated only through painted cells.
        const position = p * Math.max(0, band.centerRatioCurve.length - 1);
        const left = Math.floor(position), right = Math.min(band.centerRatioCurve.length - 1, left + 1);
        const connected = band.gainCurve[left] > 0 && band.gainCurve[right] > 0;
        const from = Math.max(1e-9, band.centerRatioCurve[connected ? left : cell]);
        const to = Math.max(1e-9, band.centerRatioCurve[connected ? right : cell]);
        const frequency = from * (to / from) ** (position - left) * plan.rootReferenceHz;
        if (!Number.isFinite(frequency) || frequency < 18 || frequency >= sampleRate * 0.46) continue;
        phases[voice] = (phases[voice] + frequency / sampleRate) % 1;
        const localLevel = frame.relativeLevel + (nextFrame.relativeLevel - frame.relativeLevel) * frameMix;
        const targetGain = clamp(readCurve(band.gainCurve, p), 0, 1) * (options.sourceTimeline ? localLevel : 1);
        smoothedGain[voice] += (targetGain - smoothedGain[voice]) * smoothing;
        // Quarter-semitone tables reduce formant-correction interpolation error
        // even when carrier and donor have exactly the same frequency.
        const note = (12 * Math.log2(frequency / 440) + 69) * 4;
        const key = Math.floor(note), keyMix = note - key;
        const pair = voiceTables[voice];
        if (pair.frameIndex !== frameIndex || pair.nextFrameIndex !== nextFrameIndex || pair.key !== key) {
          pair.a = tableFor(frameIndex, key);
          pair.b = tableFor(frameIndex, key + 1);
          pair.c = tableFor(nextFrameIndex, key);
          pair.d = tableFor(nextFrameIndex, key + 1);
          pair.frameIndex = frameIndex; pair.nextFrameIndex = nextFrameIndex; pair.key = key;
        }
        const toneA = readTable(pair.a!, phases[voice]);
        const toneB = readTable(pair.b!, phases[voice]);
        const toneC = readTable(pair.c!, phases[voice]);
        const toneD = readTable(pair.d!, phases[voice]);
        const currentTone = toneA + (toneB - toneA) * keyMix;
        const nextTone = toneC + (toneD - toneC) * keyMix;
        const tone = currentTone + (nextTone - currentTone) * frameMix;
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        const white = (seed >>> 0) / 2147483648 - 1;
        let noise = 0;
        if (measuredResidual && frame.residualSpectrum?.length && nextFrame.residualSpectrum?.length) {
          noise = residualVoices[voice].read(frame.residualSpectrum, nextFrame.residualSpectrum, frameMix);
          if (model.residualPulse?.length) {
            const position = phases[voice] * model.residualPulse.length;
            const bin = Math.floor(position), mix = position - bin;
            noise *= model.residualPulse[bin] * (1 - mix) + model.residualPulse[(bin + 1) % model.residualPulse.length] * mix;
          }
        } else for (let n = 0; n < noiseBank.poles.length; n++) {
          noiseStates[voice][n] += noiseBank.poles[n] * (white - noiseStates[voice][n]);
          const coefficient = noiseCoefficients[frameIndex][n] +
            (noiseCoefficients[nextFrameIndex][n] - noiseCoefficients[frameIndex][n]) * frameMix;
          noise += noiseStates[voice][n] * coefficient;
        }
        const aperiodicity = clamp(frame.aperiodicity + (nextFrame.aperiodicity - frame.aperiodicity) * frameMix, 0, 1);
        // Taper on the painted side of a pause. Smoothing alone still leaves a
        // nonzero sample at the hard silent-cell boundary and produces a click.
        const cellPosition = p * Math.max(0, band.gainCurve.length - 1);
        const edgeWidth = Math.min(0.5, 0.004 * (band.gainCurve.length - 1) / durationSec);
        const leftEdge = cell === 0 || !(band.gainCurve[cell - 1] > 0)
          ? clamp((cellPosition - cell + 0.5) / Math.max(1e-6, edgeWidth), 0, 1) : 1;
        const rightEdge = cell === band.gainCurve.length - 1 || !(band.gainCurve[cell + 1] > 0)
          ? clamp((cell + 0.5 - cellPosition) / Math.max(1e-6, edgeWidth), 0, 1) : 1;
        mixed += (tone * Math.sqrt(1 - aperiodicity) + noise * Math.sqrt(aperiodicity)) * smoothedGain[voice] * Math.min(leftEdge, rightEdge);
      }
      const edge = Math.min(1, i / Math.max(1, sampleRate * 0.004), (totalSamples - 1 - i) / Math.max(1, sampleRate * 0.004));
      output[i] = mixed * 0.42 * edge;
      peak = Math.max(peak, Math.abs(output[i]));
    }
    await yieldTask();
  }
  if (peak > 0.9) { const scale = 0.9 / peak; for (let i = 0; i < output.length; i++) output[i] *= scale; }
  return output;
}

export function buildDonorReferencePlan(model: DonorBodyV3Model, transposeRatio = 1): ProjectionCarrierPlan {
  const frames = model.frames;
  return { rootReferenceHz: 1, bands: [{
    centerRatioCurve: frames.map(frame => (frame.f0Hz || model.referenceHz) * transposeRatio),
    gainCurve: frames.map(frame => frame.f0Hz > 0 ? 0.72 : 0),
  }] };
}

export async function renderDonorBodyV3Reference(
  model: DonorBodyV3Model, sampleRate: number, transposeRatio = 1,
  isCancelled: () => boolean = () => false,
) {
  const output = await renderDonorBodyV3(buildDonorReferencePlan(model, transposeRatio), model, sampleRate, model.eventDurationSec, { sourceTimeline: true, isCancelled });
  // The A/B lane must compare timbre, not loudness. Match the selected event's
  // RMS after synthesis while retaining peak headroom and a bounded correction.
  let power = 0, peak = 0;
  for (const sample of output) { power += sample * sample; peak = Math.max(peak, Math.abs(sample)); }
  const outputRms = Math.sqrt(power / Math.max(1, output.length));
  const targetRms = clamp(model.sourceRms, 0, 0.45);
  const rmsScale = clamp(targetRms / Math.max(1e-9, outputRms), 0.25, 4);
  const scale = Math.min(rmsScale, peak > 0 ? 0.9 / peak : 1);
  if (Math.abs(scale - 1) > 1e-6) for (let i = 0; i < output.length; i++) output[i] *= scale;
  return output;
}
