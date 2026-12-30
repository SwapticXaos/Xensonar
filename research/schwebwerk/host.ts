/** Sequencing and telemetry around the engine. Runs in the worklet or, where a page may not load one, on the main thread. */
import { BLOCK, Engine, type Event, type Params } from './engine';
export type Message =
  | { do: 'set'; params: Partial<Params> }
  | { do: 'on'; id: number; hz: number; velocity?: number }
  | { do: 'off'; id: number }
  | { do: 'bend'; id: number; hz: number }
  | { do: 'score'; events: Event[]; length: number }
  | { do: 'stop' }
  | { do: 'outside'; audio: Float32Array | null };
export interface VoiceView { slot: number; id: number; home: number; cents: number; level: number; fixed: boolean; attending: number; heard: number; angle: number; depth: number }
export interface View { t: number; pulse: number; voices: VoiceView[] }

export class Host {
  readonly engine: Engine;
  private score: Event[] = [];
  private length = 0;
  private at = 0;
  private next = 0;
  private samples = 0;
  private due = 0;
  constructor(readonly sr: number, private readonly report: (v: View) => void) { this.engine = new Engine(sr); }
  receive(m: Message) {
    const e = this.engine;
    if (m.do === 'set') e.set(m.params);
    else if (m.do === 'on') e.noteOn(m.id, m.hz, m.velocity);
    else if (m.do === 'off') e.noteOff(m.id);
    else if (m.do === 'bend') e.bend(m.id, m.hz);
    else if (m.do === 'outside') e.setOutside(m.audio);
    else if (m.do === 'score') { e.allOff(); this.score = [...m.events].sort((a, b) => a.at - b.at); this.length = m.length; this.at = 0; this.next = 0; }
    else { this.score = []; e.allOff(); }
  }
  render(L: Float32Array, R: Float32Array) {
    for (let i = 0; i < L.length; i += BLOCK) {
      const to = Math.min(L.length, i + BLOCK);
      if (this.score.length) {
        while (this.next < this.score.length && this.score[this.next].at <= this.at) {
          const v = this.score[this.next++];
          if (v.set) this.engine.set(v.set); else if (v.hz) this.engine.noteOn(v.id, v.hz, v.velocity); else this.engine.noteOff(v.id);
        }
        this.at += (to - i) / this.sr;
        if (this.at >= this.length) { this.at = 0; this.next = 0; }
      }
      this.engine.render(L, R, i, to);
    }
    this.samples += L.length;
    if (this.samples >= this.due) {
      this.due = this.samples + 900;
      this.report({
        t: this.samples / this.sr, pulse: this.engine.pulse,
        voices: this.engine.voices.flatMap((v, slot) => {
          if (v.quiet) return [];
          const p = v.attending, a = p < 0 ? 0 : v.amp[p], b = p < 0 ? 0 : v.other[p];
          return [{ slot, id: v.id, home: v.home, cents: v.cents, level: v.level, fixed: v.heldLowest, attending: p, heard: v.heard, angle: v.angle, depth: a && b ? Math.min(a, b) / Math.max(a, b) : 0 }];
        }),
      });
    }
  }
}
