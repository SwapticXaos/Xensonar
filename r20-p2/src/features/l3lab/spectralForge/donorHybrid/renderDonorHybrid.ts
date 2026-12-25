import type { ProjectionCarrierPlan } from '../donorV2/projectionCarrierPlan';
import type { DonorRegisterPolicy } from '../donorV3/donorBodyModel';
import { hybridLevelAt, type DonorHybridModel } from './donorHybridModel';

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, Number.isFinite(x) ? x : 0));
const interpolate = (curve: number[], p: number) => {
  const x = p * Math.max(0, curve.length - 1), i = Math.floor(x), a = curve[i] ?? 0, b = curve[Math.min(i + 1, curve.length - 1)] ?? a;
  return a + (b - a) * (x - i);
};
function nearestMark(marks: Float64Array, p: number) {
  let a = 0, b = marks.length - 1;
  while (a + 1 < b) { const c = (a + b) >>> 1; if (marks[c] < p) a = c; else b = c; }
  return Math.abs(marks[a] - p) <= Math.abs(marks[b] - p) ? a : b;
}
function readSample(samples: Float32Array, p: number, cutoff: number) {
  // Native-rate grains use exact linear interpolation. When samples are
  // compressed, an 8-lobe windowed-sinc suppresses resampling aliases.
  if (cutoff >= .999) {
    const i = Math.floor(p), f = p - i;
    return (samples[i] ?? 0) * (1 - f) + (samples[i + 1] ?? 0) * f;
  }
  const center = Math.floor(p), radius = Math.min(48, Math.ceil(8 / cutoff));
  let sum = 0, weight = 0;
  for (let i = center - radius + 1; i <= center + radius; i++) {
    const x = (p - i) * cutoff;
    if (Math.abs(x) >= 8) continue;
    const sinc = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    const window = .5 + .5 * Math.cos(Math.PI * x / 8), w = sinc * window * cutoff;
    sum += (samples[i] ?? 0) * w; weight += w;
  }
  return sum / Math.max(1e-9, weight);
}

/** Pitch-synchronous micro-sampling with carrier-owned synthesis instants.
 * Original harmonic phases, breath and fine structure travel together. The
 * spectral engine remains an explicit alternative; it is never layered here. */
export async function renderDonorHybrid(
  plan: ProjectionCarrierPlan, model: DonorHybridModel, sampleRate: number, durationSec: number,
  options: { registerPolicy?: DonorRegisterPolicy; sourceTimeline?: boolean; referenceTranspose?: number; isCancelled?: () => boolean } = {},
): Promise<Float32Array> {
  const length = Math.max(1, Math.round(sampleRate * durationSec)), output = new Float32Array(length);
  const lookahead = Math.ceil(sampleRate * .065);
  const ringSize = 2 ** Math.ceil(Math.log2(lookahead * 4 + 8192)), mask = ringSize - 1;
  const voices = plan.bands.map(() => ({ signal: new Float64Array(ringSize), weight: new Float64Array(ringSize), phase: 0, age: -1, gain: 0, mark: 0 }));
  const activeRuns = plan.bands.map(band => {
    const spans = new Array<[number, number] | undefined>(band.gainCurve.length);
    for (let i = 0; i < spans.length;) {
      if (!(band.gainCurve[i] > 0)) { i++; continue; }
      const first = i; while (i < spans.length && band.gainCurve[i] > 0) i++;
      const denominator = Math.max(1, spans.length - 1);
      const start = Math.max(0, Math.ceil((first - .5) / denominator * (length - 1)));
      const end = i === spans.length ? length : Math.min(length, Math.ceil((i - .5) / denominator * (length - 1)));
      for (let cell = first; cell < i; cell++) spans[cell] = [start, end];
    }
    return spans;
  });
  let generated = 0, peak = 0;
  const smoothing = 1 - Math.exp(-1 / (sampleRate * .0025));
  const bodySpan = Math.max(1, model.bodyEnd - model.bodyStart);
  const sourcePosition = (age: number, time: number, voice: number) => {
    if (options.sourceTimeline) return clamp(time * model.sampleRate, 0, model.samples.length - 1);
    const onset = Math.min(model.attackEnd, model.bodyStart), travel = age * model.sampleRate;
    if (travel < onset) return travel;
    return model.bodyStart + ((travel - onset + voice * .019 * model.sampleRate) % bodySpan);
  };
  const controlAt = (band: ProjectionCarrierPlan['bands'][number], sample: number) => {
    const p = clamp(sample / Math.max(1, length - 1), 0, 1), x = p * Math.max(0, band.gainCurve.length - 1), cell = Math.round(x);
    if (!(band.gainCurve[cell] > 0)) return { active: false, hz: 0, p, x, cell };
    const xp = p * Math.max(0, band.centerRatioCurve.length - 1), a = Math.floor(xp), b = Math.min(a + 1, band.centerRatioCurve.length - 1);
    const connected = band.gainCurve[a] > 0 && band.gainCurve[b] > 0;
    const from = Math.max(1e-9, band.centerRatioCurve[connected ? a : cell]), to = Math.max(1e-9, band.centerRatioCurve[connected ? b : cell]);
    const hz = from * (to / from) ** (xp - a) * plan.rootReferenceHz;
    return { active: Number.isFinite(hz) && hz >= 18 && hz < sampleRate * .46, hz, p, x, cell };
  };
  function addGrain(voiceIndex: number, center: number, frequency: number, age: number, blockStart: number) {
    const voice = voices[voiceIndex], time = center / sampleRate;
    const cell = Math.round(clamp(center / Math.max(1, length - 1), 0, 1) * Math.max(0, plan.bands[voiceIndex].gainCurve.length - 1));
    const run = activeRuns[voiceIndex][cell];
    if (!run) return;
    let sourceCenter = sourcePosition(age, time, voiceIndex), period = model.sampleRate / model.referenceHz;
    if (model.kind === 'periodic' && model.marks.length >= 4) {
      const index = nearestMark(model.marks, sourceCenter);
      sourceCenter = model.marks[index];
      const a = Math.max(0, index - 1), b = Math.min(model.marks.length - 1, index + 1);
      period = (model.marks[b] - model.marks[a]) / Math.max(1, b - a);
    }
    const localHz = model.sampleRate / Math.max(1, period);
    const pitched = model.kind !== 'texture';
    const followsPartials = options.registerPolicy === 'partials' || model.kind === 'modal';
    const ratio = pitched && followsPartials ? clamp(frequency / localHz, .125, 8) : 1;
    const step = model.sampleRate / sampleRate * ratio;
    const cutoff = step > 1.02 ? .96 / step : 1;
    const half = model.kind === 'periodic'
      ? Math.max(2, !followsPartials && model.richHarmonics ? sampleRate / localHz : Math.min(sampleRate / frequency, sampleRate / localHz / ratio))
      : sampleRate * .04;
    const localLevel = Math.max(1e-7, hybridLevelAt(model, sourceCenter));
    const gain = 1 / localLevel;
    for (let destination = Math.floor(center - half) + 1; destination < center + half; destination++) {
      const delta = destination - center;
      // A grain belongs to one drawn note: its response must not reappear on
      // the far side of even a very short painted pause.
      if (destination < blockStart || destination < run[0] || destination >= run[1]) continue;
      const window = .5 + .5 * Math.cos(Math.PI * delta / half);
      const value = readSample(model.samples, sourceCenter + delta * step, cutoff);
      const slot = destination & mask;
      voice.signal[slot] += value * window * gain;
      voice.weight[slot] += window;
    }
  }
  for (let block = 0; block < length; block += 4096) {
    if (options.isCancelled?.()) throw new DOMException('Donor-Vorschau abgebrochen.', 'AbortError');
    const end = Math.min(length, block + 4096), until = Math.min(length, end + lookahead);
    for (; generated < until; generated++) {
      for (let v = 0; v < voices.length; v++) {
        const voice = voices[v], control = controlAt(plan.bands[v], generated);
        if (!control.active) { voice.age = -1; voice.phase = 0; continue; }
        const onset = voice.age < 0;
        voice.age = onset ? 0 : voice.age + 1;
        // Native reference grains use the measured synthesis centres. This is
        // overlap/add identity, not a separately played original audio track.
        const nativeReference = options.sourceTimeline && options.referenceTranspose === 1 && model.kind === 'periodic';
        let emit = onset, grainCenter = generated;
        if (nativeReference) {
          emit = false;
          while (voice.mark < model.marks.length && model.marks[voice.mark] / model.sampleRate * sampleRate < generated - .5) voice.mark++;
          if (voice.mark < model.marks.length && Math.abs(model.marks[voice.mark] / model.sampleRate * sampleRate - generated) <= .5) {
            emit = true; grainCenter = model.marks[voice.mark] / model.sampleRate * sampleRate; voice.mark++;
          }
        } else {
          const clockHz = model.kind === 'periodic' ? control.hz : 50;
          voice.phase += clockHz / sampleRate;
          if (voice.phase >= 1) { voice.phase -= 1; emit = true; grainCenter -= voice.phase / (clockHz / sampleRate); }
        }
        if (emit) addGrain(v, grainCenter, control.hz, (voice.age + grainCenter - generated) / sampleRate, block);
      }
    }
    for (let i = block; i < end; i++) {
      let sum = 0;
      for (let v = 0; v < voices.length; v++) {
        const voice = voices[v], band = plan.bands[v], control = controlAt(band, i), slot = i & mask;
        const value = voice.signal[slot] / Math.max(1, voice.weight[slot]);
        voice.signal[slot] = voice.weight[slot] = 0;
        if (!control.active) { voice.gain = 0; continue; }
        let gain = clamp(interpolate(band.gainCurve, control.p), 0, 1);
        if (options.sourceTimeline) gain *= hybridLevelAt(model, i * model.sampleRate / sampleRate);
        voice.gain += (gain - voice.gain) * smoothing;
        const edgeWidth = Math.min(.5, .004 * (band.gainCurve.length - 1) / durationSec);
        const leftEdge = control.cell === 0 || !(band.gainCurve[control.cell - 1] > 0)
          ? clamp((control.x - control.cell + .5) / Math.max(1e-6, edgeWidth), 0, 1) : 1;
        const rightEdge = control.cell === band.gainCurve.length - 1 || !(band.gainCurve[control.cell + 1] > 0)
          ? clamp((control.cell + .5 - control.x) / Math.max(1e-6, edgeWidth), 0, 1) : 1;
        sum += value * voice.gain * Math.min(leftEdge, rightEdge);
      }
      const edge = Math.min(1, i / Math.max(1, sampleRate * .004), (length - 1 - i) / Math.max(1, sampleRate * .004));
      output[i] = sum * .34 * edge; peak = Math.max(peak, Math.abs(output[i]));
    }
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  if (peak > .9) for (let i = 0; i < length; i++) output[i] *= .9 / peak;
  return output;
}
