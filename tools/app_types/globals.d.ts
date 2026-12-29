/* Browser and worklet names used by the whole-app check only (tools/typecheck_app.cjs). Zero runtime bytes. */
declare var sampleRate: number;
declare const currentFrame: number;
declare const currentTime: number;
declare class AudioWorkletProcessor {
  constructor(options?: any);
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: unknown): void;
declare const navigation: any;
declare var scheduler: any;
/** Published on globalThis by the classic script js-013c-xen-idle-wave-core. */
declare const __XenIdleWaveDonorP33: any;
interface AudioContext {
  readonly sinkId?: any;
  /** Kept out of the desktop recorder's tap (Forge previews). */
  __xenSkipDesktopTap?: boolean;
  __xenPitchReady?: any;
}
/** Fades that belong to one playing source; whoever stops the source lets them finish. */
interface AudioBufferSourceNode {
  __fade?: GainNode;
  __stopFade?: GainNode;
  /** Plays the repaired copy of a loop instead of the recording. */
  __seamRegion?: boolean;
  __seamCachedClean?: boolean;
}
interface GainNode {
  __fadingOut?: boolean;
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
  __xenPitchBaseCents?: number;
  __xenMaterialPitchOff?: any;
}
/** All pages of the app are HTML: a selector finds an HTMLElement unless the selector names another tag. */
interface ParentNode {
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
declare var __audioCarrierAnalysisFactory: any;
interface MediaStreamAudioDestinationNode {
  /** Where the PCM recorder taps the same signal. */
  __xenPcmTap?: any;
}
