/**
 * XRG ABI — Xensonar Realtime Governor
 * ---------------------------------------------------------------------------
 * Single source of truth for the shared-memory layout, the fixed command record,
 * the telemetry words and every bounded policy constant of the implant.
 *
 * The worklet never imports this file. Instead the control shim prepends
 * `const XRG = Object.freeze({...})` (see buildXrgWorkletSource) to the raw
 * processor source before it is loaded as a Blob module. Main thread, render
 * thread and harness therefore cannot drift apart.
 */

export const XRG_ROLES = ['main', 'drone', 'rhythm', 'space'] as const;
export type XrgRole = (typeof XRG_ROLES)[number];

export const XRG = {
  ABI: 1,
  PROCESSOR_NAME: 'xrg-governor-v1',
  ROLES: 4,

  // ---- command ring: single producer (main thread) -> single consumer (render thread)
  RING_CAPACITY: 128, // records, power of two. 128 * 32 B = 4 KiB
  RECORD_WORDS: 8,
  R_META: 0, // op:8 | reserved:8 | preset:16
  R_TOKEN: 1,
  R_EPOCH: 2,
  R_WALL: 3, // Date.now() & 0x7fffffff of the *input event* (not of the enqueue)
  R_FREQ: 4, // f32
  R_PEAK: 5, // f32
  R_PAN: 6, // f32 -1..1
  R_FLAGS: 7, // gesture:8 | maxTones:8 | hold:1
  OP_PLAYER: 1, // class B
  OP_SECONDARY: 2, // class C
  OP_RELEASE: 3, // key-up for held (sustain) tones of a token

  // ---- control + telemetry words (Int32)
  CTRL_WORDS: 64,
  C_WRITE: 0, // producer cursor (main)
  C_READ: 1, // consumer cursor (render)
  C_PANIC_EPOCH: 2, // panic mailbox (main writes, render applies) — never blocked by a full ring
  C_ABI: 3,
  C_READY: 4,
  T_QUANTA: 5,
  T_QUANTUM_FRAMES: 6,
  T_SOUNDING: 7,
  T_SOUNDING_PLAYER: 8,
  T_SOUNDING_SECONDARY: 9,
  T_FADING: 10,
  T_FIRST_COUNTER: 11,
  T_ADMITTED: 11,
  T_REJ_POOL: 12,
  T_REJ_STALE: 13,
  T_REJ_EPOCH: 14,
  T_REJ_BAD: 15,
  T_REJ_INACTIVE: 16,
  T_SEC_ADMITTED: 17,
  T_SEC_REJ: 18,
  T_TONES_ADMITTED: 19,
  T_TONES_DETAIL_DROPPED: 20,
  T_STEAL_SECONDARY: 21,
  T_STEAL_TAIL: 22,
  T_STEAL_PARTIAL: 23,
  T_SPREAD_DEFERRALS: 24,
  T_AGE_MAX_MS: 25,
  T_AGE_SUM_MS: 26,
  T_AGE_COUNT: 27,
  T_BED_SANITIZED: 28,
  T_PLAYER_SANITIZED: 29,
  T_CTX_GAPS: 30,
  T_WALL_GAP_MAX_MS: 31,
  T_WALL_STALLS: 32,
  T_RING_HIGH_WATER: 33,
  T_RELEASES: 34,
  T_PANICS: 35,
  T_VOICES_FREED: 36,
  T_PORT_REJECTS: 37,
  T_SOUNDING_MAX: 38,
  T_FADING_MAX: 39,
  T_REJ_SHED: 40, // overload: stale backlog shed so that the freshest gestures win
  T_LAST_COUNTER: 40,
  T_BED_PEAK_Q: 48, // * 1e5
  T_PLAYER_PEAK_Q: 49, // * 1e5
  T_HEADROOM_Q: 50, // * 1e4
  T_ENGAGE_Q: 51, // * 1e4
  T_EPOCH: 52,
  T_FAULTED: 53,
  T_LAST_AGE_MS: 54,

  // ---- voice pool + overload policy (all fixed, allocated once)
  CAP_SOUNDING: 64, // audible/logical voices — hard CPU bound of the player lane
  FADE_RESERVE: 24, // click-free steal ghosts (fade out while the slot's successor starts)
  POOL_SIZE: 88, // CAP_SOUNDING + FADE_RESERVE
  MAX_ACTIONS_PER_QUANTUM: 8,
  MAX_TONES_PER_QUANTUM: 48,
  MAX_DRAIN_PER_QUANTUM: 64,
  MAX_ACTION_AGE_MS: 40, // event timestamp -> render start. Older = dropped, never replayed
  SHED_AGE_MS: 8, // under backlog (more pending than admissible this quantum) older records are shed
  SECONDARY_ADMIT_SOUNDING: 40, // class C is only admitted while sounding < 40
  TAIL_STEAL_ENV: 0.25, // -12 dB below the voice's own peak = "quiet tail"
  STEAL_FADE_MS: 4,
  PANIC_FADE_MS: 12,
  HOLD_MAX_S: 8,
  SUSTAIN_TAU_S: 0.08,
  HEADROOM_W0: 2.0, // summed player amplitude before density compensation starts
  HEADROOM_ATTACK_S: 0.008,
  HEADROOM_RELEASE_S: 0.2,
  BED_SANITY_LIMIT: 16, // |x| > 16 (+24 dBFS) or NaN/Inf on a bed stem = corrupt sample -> 0
  PLAYER_SANITY_LIMIT: 8,
  WALL_STALL_MS: 20,
  SCRATCH_FRAMES: 1024, // blocks larger than this are rendered in chunks (no allocation)

  // ---- resident preset table (compiled once on the main thread, cloned at construction)
  MAX_PRESETS: 64,
  MAX_TONES: 8,
  TONE_STRIDE: 12,
  P_FREQ_MUL: 0,
  P_GAIN_MUL: 1,
  P_CUTOFF: 2,
  P_Q: 3,
  P_DELAY: 4,
  P_DUR: 5,
  P_WAVE: 6, // 0 sine, 1 triangle, 2 sawtooth, 3 square
  P_ATTACK: 7,
  P_SUSTAIN: 8, // 0 = percussive decay, >0 = held level (key-up releases)
  P_RELEASE: 9,
  P_RANK: 10, // importance order, 0 = most important partial
  P_PAN_SPREAD: 11,
} as const;

/** Control-plane timing of the sample-accurate ownership hand-off (cold path). */
export const XRG_HANDOFF_LEAD_S = 0.06;
export const XRG_XFADE_S = 0.012;
/** Upper bound for pull-based telemetry in MessagePort mode (runs outside process()). */
export const XRG_SNAPSHOT_MIN_INTERVAL_MS = 250;

/** Ingress (main thread) results. Positive values are tokens. */
export const XRG_REJECT = {
  STATE: -1,
  STALE: -2,
  FULL: -3,
  BAD: -4,
} as const;

export const XRG_GESTURE = { DIRECT: 1, GLISS: 2, CHORD: 3, SCRIPTED: 4 } as const;

export function buildAbiPrelude(): string {
  return `const XRG = Object.freeze(${JSON.stringify(XRG)});\n`;
}

/** Full module text for AudioWorklet.addModule (or for the in-thread harness). */
export function buildXrgWorkletSource(rawProcessorSource: string): string {
  return `${buildAbiPrelude()}\n${rawProcessorSource}`;
}
