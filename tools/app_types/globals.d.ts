/* Browser and worklet names used by the whole-app check only (tools/typecheck_app.cjs). Zero runtime bytes. */
declare var sampleRate: number;
declare const currentFrame: number;
declare const currentTime: number;
declare class AudioWorkletProcessor {
  constructor(options?: any);
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: unknown): void;
/** `clearTimeout(null)` does nothing: timers that are not running are null in the app. */
declare function clearTimeout(id: number | null | undefined): void;
declare function clearInterval(id: number | null | undefined): void;
declare function cancelAnimationFrame(handle: number | null | undefined): void;
declare const navigation: any;
declare var scheduler: any;
/** Published on globalThis by the classic script js-013c-xen-idle-wave-core. */
declare var __XenIdleWaveDonorP33: any;
interface Performance {
  readonly memory?: any;
}
interface AudioContext {
  /** Only the native engine of the desktop app has it. */
  _prepareWavePreview?: any;
  readonly sinkId?: any;
  /** Kept out of the desktop recorder's tap (Forge previews). */
  __xenSkipDesktopTap?: boolean;
  __xenPitchReady?: any;
  /** Number of the context in the native engine of the desktop app (native_audio_shim.js); missing in the browser. */
  _cid?: any;
}
/** Fades that belong to one playing source; whoever stops the source lets them finish. */
interface AudioBufferSourceNode {
  __fade?: GainNode;
  __stopFade?: GainNode;
  /** Plays the repaired copy of a loop instead of the recording. */
  __seamRegion?: boolean;
  __seamCachedClean?: boolean;
  /** Original / result comparison of a Spectral Paint preview: both play, only one is heard. */
  compareGrid?(original: boolean): void;
  originalActive?: boolean;
  __gridDry?: AudioBufferSourceNode;
  __ctx?: AudioContext;
}
interface HTMLCanvasElement {
  /** Plot area of the last drawing, so that a pointer or the playhead finds it without measuring. */
  __f341Geometry?: any;
  __xenPlayheadGeo?: any;
  /** Hands the ball of the playing field to the GPU layer; missing without one. */
  __xenSyncGpuBall?: any;
}
interface GainNode {
  /** On the drum bus: the drum mix behind it (volume, echo and hall sends per voice). */
  __xenDrumMix?: any;
  __fadingOut?: boolean;
  /** On a material voice: when it starts, its crop and the timeline it plays by. */
  __f49StartAt?: number;
  __xenMaterialCrop?: any;
  __xenMaterialTimeline?: any;
  /** Of a balance panner: this gain is its input. */
  __xenPanOutput?: AudioNode;
  __xenBalancePan?: any;
  /** Bus of a root-follow run (openRflBus). */
  __f49BoundaryPending?: boolean;
  __f49VolumeTarget?: number;
  __f49DCGuard?: BiquadFilterNode;
  __f49PreviewMaster?: any;
  /** Equalizer of the lane this gain belongs to. */
  __xenEQDevice?: any;
}
interface AudioBuffer {
  /** Start of a repaired loop copy inside the recording, in seconds. */
  __seamStartSec?: number;
  __xenDeclicked?: boolean;
}
interface AudioWorkletNode {
  /** Voice hosts that behave like a source node. */
  stop?(when?: number): void;
  /** Pitch of the lane's material and what the node plays now, both in cents. */
  __xenPitchBaseCents?: number;
  __xenPitchCents?: number;
  __xenMaterialPitchOff?: any;
}
/** All pages of the app are HTML: a selector finds an HTMLElement unless the selector names another tag. */
interface ParentNode {
  querySelector<Tag extends keyof HTMLElementTagNameMap>(selectors: Tag): HTMLElementTagNameMap[Tag] | null;
  querySelectorAll<Tag extends keyof HTMLElementTagNameMap>(selectors: Tag): NodeListOf<HTMLElementTagNameMap[Tag]>;
  querySelector(selectors: string): HTMLElement | null;
  querySelectorAll(selectors: string): NodeListOf<HTMLElement>;
}
interface Element {
  closest(selectors: string): HTMLElement | null;
}
/** An event can also come from the window or the document: those have no `closest`. */
interface EventTarget {
  closest?(selectors: string): HTMLElement | null;
}
interface Window {
  /** Worker code is part of the same files: there the second argument is the transfer list. */
  postMessage(message: any, transfer: Transferable[]): void;
}
/** Set on errors that carry more than a message. */
interface Error {
  code?: any;
  reason?: any;
  stage?: string;
  materialId?: string;
}
interface MediaRecorder {
  __xenInputChannelCount?: number | null;
}
interface KeyboardEvent {
  /** Key position of a hardware keyboard that plays through this event. */
  __xenHwPos?: number;
}
interface Navigator {
  readonly deviceMemory?: number;
  readonly userAgentData?: any;
  readonly scheduling?: any;
}
interface Window {
  /** Published `window.__Xen…` hooks and prefixed browser names are looked up by name at run time. */
  [hook: string]: any;
}
/** UMD footers test for it; the browser has none. */
declare const module: any;
declare const require: any;
declare const exports: any;
declare const process: any;

/** Chunks publish these on the global object; other chunks read them by their bare name. */
declare var __XenForgeRawGain: any;
declare var __XenWaveUIW01: import('../../src/ts/wave/editorAndPaint').WaveUiApi;
declare var __audioCarrierAnalysisFactory: any;
declare var __XenMaterialBarsInput: any;
interface MediaStreamAudioDestinationNode {
  /** Where the PCM recorder taps the same signal. */
  __xenPcmTap?: any;
}

interface AudioParam {
  /** What the drawing loop last wrote (LIVE-GF-02): skips repeats that would only restart the same glide. */
  __xenPT?: any;
  /** A pan made of several gains (01_pan.js) moves all of them itself. */
  __xenApplySmooth?(value: number, ctx: BaseAudioContext): void;
}

interface BaseAudioContext {
  /** The native live engine of the desktop app instead of the browser's audio context. */
  __xenNative?: boolean;
  _transport?: any;
  /** This offline render has one channel: no pan nodes. */
  __mlMonoRender?: boolean;
}
