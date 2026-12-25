import { TonePlanRecordEncoder } from "./protocol/tonePlanRecord";

type WaveformName = OscillatorType;
export type ResolvedWaveStarterCorePlanLike = {
  tones: readonly {
    frequencyHz: number;
    gain: number;
    delaySec: number;
    durationSec: number;
    waveform: WaveformName;
    resonance: number;
    cutoffHz: number;
  }[];
};

const WAVEFORM: Partial<Record<WaveformName, number>> = { sine: 0, triangle: 1, sawtooth: 2, square: 3 };

/** Pure membrane: existing Xensonar resolved plan -> browser transport record. */
export function encodeResolvedWaveStarterCoreForKernel(args: {
  plan: ResolvedWaveStarterCorePlanLike;
  sampleRate: number;
  epoch: number;
  frame: bigint | number;
  token: number;
  eventId?: number;
  encoder?: TonePlanRecordEncoder;
  gainScale?: number;
}): Uint32Array {
  const sr = args.sampleRate;
  if (!Number.isFinite(sr) || sr < 8000 || sr > 384000) throw new RangeError("sampleRate");
  const gainScale = args.gainScale ?? 1;
  if (!Number.isFinite(gainScale)) throw new RangeError("gainScale");

  const tones = args.plan.tones;
  const encoder = args.encoder ?? new TonePlanRecordEncoder();
  encoder.beginRecord(args.token, args.epoch, args.frame, tones.length, args.eventId ?? args.token);
  for (let i = 0; i < tones.length; i++) {
    const t = tones[i];
    const waveform = WAVEFORM[t.waveform];
    if (waveform === undefined) throw new RangeError(`unsupported core waveform: ${t.waveform}`);
    encoder.writeTone(
      i,
      t.frequencyHz,
      t.gain * gainScale,
      t.cutoffHz,
      t.resonance,
      Math.max(0, Math.round(t.delaySec * sr)),
      Math.max(2, Math.round(t.durationSec * sr)),
      waveform,
    );
  }
  return encoder.finishRecord();
}
