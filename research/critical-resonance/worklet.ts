/**
 * Real-time AudioWorklet Processor ('critical-resonance-v1')
 *
 * Runs Pillar 1 (Hopf-Sethares Modal Field) + Pillar 2 (Jitter-Robust Spectral Efference Bank)
 * + Pillar 3 (Continuous Log-Interval Gesture Field) at full AudioRate with zero allocations
 * in process() and lightweight 30 Hz telemetry back to the tactile Playfield Canvas.
 */

import { ContinuousGestureField, SpectralEfferenceBank, type GesturePrediction, type GesturePrototype } from './dsp/efferenceField';
import { HopfModalField, type HopfFieldParams } from './dsp/hopfField';

declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
  abstract process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>
  ): boolean;
}
declare function registerProcessor(name: string, processorCtor: new () => AudioWorkletProcessor): void;
declare const sampleRate: number;

type WorkletMessage =
  | { type: 'params'; patch: Partial<HopfFieldParams>; residualBalance?: number }
  | { type: 'excite'; hz: number; force: number; brightness: number; pan: number; bowed?: boolean }
  | { type: 'glide'; voice: number; hz: number }
  | { type: 'withhold'; targetHz?: number }
  | { type: 'freeze'; frozen: boolean }
  | { type: 'clear' }
  | { type: 'resetMemory' }
  | { type: 'exportImprint' }
  | { type: 'importImprint'; imprint: GesturePrototype[] };

class CriticalResonanceProcessor extends AudioWorkletProcessor {
  private readonly hopf: HopfModalField;
  private readonly efference: SpectralEfferenceBank;
  private readonly gestures: ContinuousGestureField;

  private clockSec = 0;
  private telemetryAccum = 0;
  private lastPrediction: GesturePrediction | null = null;
  private predictionDueSec = -1;
  private lastGhostHz = 0;
  private lastGhostEnergy = 0;
  private lastNovelty = 0;

  constructor() {
    super();
    this.hopf = new HopfModalField(sampleRate);
    this.efference = new SpectralEfferenceBank(sampleRate);
    this.gestures = new ContinuousGestureField();

    this.port.onmessage = (ev: MessageEvent<WorkletMessage>) => {
      const m = ev.data;
      if (!m) return;
      switch (m.type) {
        case 'params':
          if (m.patch) this.hopf.setParams(m.patch);
          if (typeof m.residualBalance === 'number') {
            this.efference.residualBalance = Math.max(0, Math.min(1, m.residualBalance));
          }
          break;
        case 'excite': {
          const voiceIdx = this.hopf.excite(m.hz, m.force, m.brightness, m.pan, Boolean(m.bowed));
          if (!m.bowed) {
            this.efference.notifyOnset();
            const pred = this.gestures.observe({
              timeSec: this.clockSec,
              hz: m.hz,
              velocity: m.force,
              brightness: m.brightness,
            });
            this.lastPrediction = pred;
            if (pred && pred.confidence > 0.22) {
              this.predictionDueSec = this.clockSec + pred.expectedDelaySec;
              // Gently prime the Hopf threshold at the predicted target pitch (subcritical/critical resonance!)
              this.hopf.applyGhostBias(pred.targetHz, pred.confidence * 0.82, 0);
            } else {
              this.predictionDueSec = -1;
            }
          }
          this.port.postMessage({ type: 'voiceAssigned', voice: voiceIdx });
          break;
        }
        case 'glide':
          this.hopf.glideVoice(m.voice, m.hz);
          break;
        case 'withhold': {
          // Explicit pause / withheld note: trigger efference expectation window & let Ghost Afterimage bloom!
          this.efference.notifyOnset();
          const targetHz = m.targetHz ?? this.lastPrediction?.targetHz ?? 0;
          if (targetHz > 30) {
            this.hopf.applyGhostBias(targetHz, 0.95, 0.48);
          }
          break;
        }
        case 'freeze':
          this.gestures.frozen = m.frozen;
          this.efference.frozen = m.frozen;
          break;
        case 'clear':
          this.hopf.clearAll();
          break;
        case 'resetMemory':
          this.gestures.reset();
          this.efference.clearMemory();
          this.lastPrediction = null;
          this.predictionDueSec = -1;
          break;
        case 'exportImprint':
          this.port.postMessage({ type: 'imprint', imprint: this.gestures.exportImprint() });
          break;
        case 'importImprint':
          if (Array.isArray(m.imprint)) this.gestures.importImprint(m.imprint);
          break;
      }
    };
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0];
    if (!out || !out.length) return true;
    const outL = out[0];
    const outR = out[1] ?? out[0];
    const frames = outL.length;
    const blockSec = frames / sampleRate;
    this.clockSec += blockSec;

    // If a predicted gesture arrives without human input (withheld note!), wake the Ghost Afterimage!
    if (this.predictionDueSec > 0 && this.clockSec >= this.predictionDueSec) {
      this.predictionDueSec = -1;
      if (this.lastPrediction && this.efference.residualBalance > 0.25) {
        this.efference.notifyOnset();
        const ghostStrength =
          this.lastPrediction.confidence * Math.min(1, (this.efference.residualBalance - 0.15) * 1.25);
        this.hopf.applyGhostBias(
          this.lastPrediction.targetHz,
          Math.min(1, ghostStrength + 0.25),
          ghostStrength * 0.42
        );
      }
    }

    // 1. Render continuous Hopf-Sethares nonlinear modal field
    this.hopf.render(outL, outR, 0, frames);

    // 2. Run jitter-robust spectral-envelope efference predictor & extract Ghost Afterimage excess
    const eff = this.efference.processBlock(outL, outR, 0, frames);
    this.lastNovelty = eff.noveltyRatio;
    if (eff.ghostEnergy > 0.015 && eff.ghostHz > 40) {
      this.lastGhostHz = eff.ghostHz;
      this.lastGhostEnergy = eff.ghostEnergy;
      // Feed missing spectral energy softly back into the Hopf field as an acoustic shadow!
      this.hopf.applyGhostBias(eff.ghostHz, Math.min(1, eff.ghostEnergy * 1.5), eff.ghostEnergy * 0.08);
    } else {
      this.lastGhostEnergy *= 0.92;
    }

    // 3. Stream lightweight 30 Hz physics telemetry to the tactile UI
    this.telemetryAccum += blockSec;
    if (this.telemetryAccum >= 1 / 30) {
      this.telemetryAccum = 0;
      const snap = this.hopf.getTelemetry();
      this.port.postMessage({
        type: 'telemetry',
        ...snap,
        prediction: this.lastPrediction,
        ghostHz: this.lastGhostHz,
        ghostEnergy: this.lastGhostEnergy,
        noveltyRatio: this.lastNovelty,
        prototypes: this.gestures.prototypeCount,
        memoryStrength: this.efference.learnedStrength,
      });
    }

    return true;
  }
}

registerProcessor('critical-resonance-v1', CriticalResonanceProcessor);
