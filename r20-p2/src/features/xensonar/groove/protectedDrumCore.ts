import type { DrumSoftTransientRecipe } from '../../resonance/drumRenderRecipe';

/**
 * B-DRUM B3: headless realtime core for an already prepared drum program.
 *
 * This core owns only an engine-frame clock and bounded PCM playback slots.
 * It has no AudioContext, no React/App dependency, no JS timer, no MessagePort,
 * no LiveMaster and no knowledge of WaveStarter/RFL/particles.
 *
 * All expensive work (musical resolution, DrumRenderRecipe resolution and PCM
 * compilation) must happen before a program is admitted here.
 */

export const PROTECTED_DRUM_CORE_VERSION = 1 as const;
export const DEFAULT_PROTECTED_DRUM_MAX_VOICES = 64;

export type ProtectedDrumRuntimeInteraction = 'none' | 'register-open-hat' | 'choke-current-open-hat';

export interface ProtectedDrumBody {
  readonly cacheKey: string;
  readonly samples: Float32Array;
  readonly sampleRate: number;
}

export interface ProtectedDrumEvent {
  readonly eventId: string;
  /** Integer engine frames from cycle start. */
  readonly offsetFrame: number;
  readonly bodyIndex: number;
  readonly pan: number;
  readonly interaction: ProtectedDrumRuntimeInteraction;
  /** Present only for open-hat bodies whose legacy choke operates on this envelope. */
  readonly openHatEnvelope?: DrumSoftTransientRecipe;
}

export interface ProtectedDrumProgram {
  readonly contractVersion: 1;
  readonly revision: number;
  readonly sampleRate: number;
  readonly cycleFrames: number;
  readonly events: readonly ProtectedDrumEvent[];
  readonly bodies: readonly ProtectedDrumBody[];
  readonly requiredVoiceCapacity: number;
}

export interface ProtectedDrumCoreOptions {
  readonly sampleRate: number;
  readonly maxVoices?: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const TARGET_FLOOR = 0.0001;
const CHOKE_TIME_CONSTANT_SEC = 0.01;

const chokedEnvelopeValue = (startValue: number, elapsedAfterChokeSec: number) =>
  TARGET_FLOOR + (startValue - TARGET_FLOOR)
    * Math.exp(-Math.max(0, elapsedAfterChokeSec) / CHOKE_TIME_CONSTANT_SEC);

export class ProtectedDrumCore {
  readonly version = PROTECTED_DRUM_CORE_VERSION;
  readonly sampleRate: number;
  readonly maxVoices: number;

  private engineFrame = 0;
  private program: ProtectedDrumProgram | null = null;
  private pendingProgram: ProtectedDrumProgram | null = null;
  private appliedRevision: number | null = null;
  private highestSeenRevision = -1;
  private cycleStartFrame = 0;
  private cycleIndex = 0;
  private nextEventIndex = 0;
  private playing = false;
  private startedEventCount = 0;
  private droppedEventCount = 0;
  private latestOpenHatSlot = -1;

  private readonly active = new Uint8Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly activeBody: (ProtectedDrumBody | null)[] = new Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES).fill(null);
  private readonly bodyFrame = new Int32Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly gainL = new Float64Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly gainR = new Float64Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly openHat = new Uint8Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly envelopePeak = new Float64Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly envelopeAttackSec = new Float64Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly envelopeReleaseSec = new Float64Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly chokeBodyFrame = new Int32Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);
  private readonly chokeStartEnvelope = new Float64Array(DEFAULT_PROTECTED_DRUM_MAX_VOICES);

  constructor(options: ProtectedDrumCoreOptions) {
    this.sampleRate = Math.max(8000, Math.round(options.sampleRate));
    this.maxVoices = Math.max(1, Math.min(DEFAULT_PROTECTED_DRUM_MAX_VOICES, Math.round(options.maxVoices ?? DEFAULT_PROTECTED_DRUM_MAX_VOICES)));
    this.chokeBodyFrame.fill(-1);
  }

  get currentFrame() { return this.engineFrame; }
  get currentRevision() { return this.appliedRevision; }
  get currentCycleIndex() { return this.cycleIndex; }
  get isPlaying() { return this.playing; }
  get totalStartedEvents() { return this.startedEventCount; }
  get totalDroppedEvents() { return this.droppedEventCount; }

  /** Starts immediately at the current engine frame. Intended for cold/lab admission. */
  start(program: ProtectedDrumProgram): boolean {
    if (!this.validateProgram(program) || !this.acceptRevision(program.revision)) return false;
    this.applyProgram(program, this.engineFrame);
    this.playing = true;
    return true;
  }

  /** Queue a newer immutable program; it is atomically adopted at the next cycle boundary. */
  queueReplaceAtBoundary(program: ProtectedDrumProgram): boolean {
    if (!this.validateProgram(program) || !this.acceptRevision(program.revision)) return false;
    if (this.program && this.program.requiredVoiceCapacity + program.requiredVoiceCapacity > this.maxVoices) return false;
    this.pendingProgram = program;
    return true;
  }

  /** Stop future program events. Already sounding finite bodies are allowed to finish naturally. */
  stopProgram(): void {
    this.playing = false;
    this.pendingProgram = null;
  }

  /** Lab/panic primitive: stop program and retire all active bodies now. */
  panic(): void {
    this.stopProgram();
    for (let i = 0; i < this.maxVoices; i += 1) this.active[i] = 0;
    this.latestOpenHatSlot = -1;
  }

  renderBlock(left: Float32Array, right: Float32Array): void {
    if (left.length !== right.length) throw new Error('ProtectedDrumCore requires equal stereo block lengths');
    left.fill(0); right.fill(0);

    for (let out = 0; out < left.length; out += 1) {
      if (this.playing && this.program) {
        this.advanceCycleBoundaryIfNeeded();
        while (this.program && this.nextEventIndex < this.program.events.length) {
          const event = this.program.events[this.nextEventIndex];
          const eventFrame = this.cycleStartFrame + event.offsetFrame;
          if (eventFrame > this.engineFrame) break;
          this.nextEventIndex += 1;
          if (eventFrame < this.engineFrame) {
            // A program is never caught up historically. This can only occur after an invalid
            // control/lifecycle transition, so stale events are dropped locally.
            this.droppedEventCount += 1;
            continue;
          }
          if (this.startEvent(event)) this.startedEventCount += 1;
          else this.droppedEventCount += 1;
        }
      }

      let l = 0; let r = 0;
      for (let slot = 0; slot < this.maxVoices; slot += 1) {
        if (!this.active[slot] || !this.program) continue;
        const body = this.activeBody[slot];
        const pos = this.bodyFrame[slot];
        if (!body || pos >= body.samples.length) {
          this.active[slot] = 0;
          if (this.latestOpenHatSlot === slot) this.latestOpenHatSlot = -1;
          continue;
        }
        let sample = body.samples[pos];
        const chokeAt = this.chokeBodyFrame[slot];
        if (chokeAt >= 0 && pos >= chokeAt && this.openHat[slot]) {
          const ageSec = pos / this.sampleRate;
          const chokeSec = chokeAt / this.sampleRate;
          const original = this.openHatOriginalEnvelope(slot, ageSec);
          const choked = chokedEnvelopeValue(this.chokeStartEnvelope[slot], ageSec - chokeSec);
          sample *= original > 1e-12 ? choked / original : 0;
        }
        l += sample * this.gainL[slot];
        r += sample * this.gainR[slot];
        this.bodyFrame[slot] = pos + 1;
      }
      left[out] = l;
      right[out] = r;
      this.engineFrame += 1;
    }

  }

  private validateProgram(program: ProtectedDrumProgram): boolean {
    if (program.contractVersion !== 1 || program.sampleRate !== this.sampleRate) return false;
    if (!Number.isInteger(program.cycleFrames) || program.cycleFrames <= 0) return false;
    if (program.requiredVoiceCapacity > this.maxVoices) return false;
    let previous = -1;
    for (const event of program.events) {
      if (!Number.isInteger(event.offsetFrame) || event.offsetFrame < 0 || event.offsetFrame >= program.cycleFrames) return false;
      if (!Number.isInteger(event.bodyIndex) || event.bodyIndex < 0 || event.bodyIndex >= program.bodies.length) return false;
      if (event.offsetFrame < previous) return false;
      previous = event.offsetFrame;
    }
    return program.bodies.every((body) => body.sampleRate === this.sampleRate && body.samples instanceof Float32Array);
  }

  private acceptRevision(revision: number): boolean {
    if (!Number.isInteger(revision) || revision <= this.highestSeenRevision) return false;
    this.highestSeenRevision = revision;
    return true;
  }

  private applyProgram(program: ProtectedDrumProgram, cycleStartFrame: number): void {
    this.program = program;
    this.appliedRevision = program.revision;
    this.cycleStartFrame = cycleStartFrame;
    this.cycleIndex = 0;
    this.nextEventIndex = 0;
  }

  private advanceCycleBoundaryIfNeeded(): void {
    if (!this.program) return;
    while (this.engineFrame >= this.cycleStartFrame + this.program.cycleFrames) {
      const boundary = this.cycleStartFrame + this.program.cycleFrames;
      if (this.pendingProgram) {
        const next = this.pendingProgram;
        this.pendingProgram = null;
        this.program = next;
        this.appliedRevision = next.revision;
        this.cycleStartFrame = boundary;
        this.cycleIndex += 1;
        this.nextEventIndex = 0;
        return;
      }
      this.cycleStartFrame = boundary;
      this.cycleIndex += 1;
      this.nextEventIndex = 0;
    }
  }

  private startEvent(event: ProtectedDrumEvent): boolean {
    if (!this.program) return false;
    if (event.interaction === 'choke-current-open-hat') this.chokeLatestOpenHat();
    let slot = -1;
    for (let i = 0; i < this.maxVoices; i += 1) {
      if (!this.active[i]) { slot = i; break; }
    }
    if (slot < 0) return false;
    const panX = (clamp(event.pan, -1, 1) + 1) * 0.5;
    const left = Math.cos(panX * Math.PI * 0.5);
    const right = Math.sin(panX * Math.PI * 0.5);
    if (this.latestOpenHatSlot === slot) this.latestOpenHatSlot = -1;
    this.active[slot] = 1;
    this.activeBody[slot] = this.program.bodies[event.bodyIndex];
    this.bodyFrame[slot] = 0;
    this.gainL[slot] = left;
    this.gainR[slot] = right;
    this.chokeBodyFrame[slot] = -1;
    this.openHat[slot] = event.interaction === 'register-open-hat' ? 1 : 0;
    if (this.openHat[slot]) this.latestOpenHatSlot = slot;
    if (event.openHatEnvelope) {
      this.envelopePeak[slot] = event.openHatEnvelope.peakGain;
      this.envelopeAttackSec[slot] = event.openHatEnvelope.attackSec;
      this.envelopeReleaseSec[slot] = event.openHatEnvelope.targetTimeConstantSec;
    } else {
      this.envelopePeak[slot] = 0;
      this.envelopeAttackSec[slot] = 0;
      this.envelopeReleaseSec[slot] = 0;
    }
    return true;
  }

  private chokeLatestOpenHat(): void {
    const slot = this.latestOpenHatSlot;
    if (slot < 0 || !this.active[slot] || !this.openHat[slot] || this.chokeBodyFrame[slot] >= 0) return;
    const pos = this.bodyFrame[slot];
    this.chokeBodyFrame[slot] = pos;
    this.chokeStartEnvelope[slot] = this.openHatOriginalEnvelope(slot, pos / this.sampleRate);
  }

  private openHatOriginalEnvelope(slot: number, ageSec: number): number {
    const peak = this.envelopePeak[slot];
    const attack = this.envelopeAttackSec[slot];
    if (ageSec <= 0) return TARGET_FLOOR;
    if (ageSec < attack) {
      const ratio = ageSec / Math.max(1e-12, attack);
      return TARGET_FLOOR + (peak - TARGET_FLOOR) * ratio;
    }
    return TARGET_FLOOR + (peak - TARGET_FLOOR)
      * Math.exp(-(ageSec - attack) / Math.max(1e-12, this.envelopeReleaseSec[slot]));
  }
}
