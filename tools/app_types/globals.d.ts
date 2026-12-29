/* Browser and worklet names used by the whole-app check only (tools/typecheck_app.cjs). Zero runtime bytes. */
declare const sampleRate: number;
declare const currentFrame: number;
declare const currentTime: number;
declare class AudioWorkletProcessor {
  constructor(options?: any);
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: unknown): void;
declare const navigation: any;
declare const scheduler: any;
/** Published on globalThis by the classic script js-013c-xen-idle-wave-core. */
declare const __XenIdleWaveDonorP33: any;
interface AudioContext {
  readonly sinkId?: any;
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
