import type { RootFollowMaterialWindowRenderPlan } from './rootFollowMaterialRenderPlan';

export type NativeRootFollowMaterialWindowRequest = {
  entryId: string;
  buffer: AudioBuffer;
  plan: RootFollowMaterialWindowRenderPlan;
  audioNowSec: number;
  requestedAtMs: number;
  volume: number;
};
export type NativeRootFollowMaterialWindowResult = { owned: boolean; reason?: string };

export type NativeRootFollowResidentStateRequest = {
  entryId: string;
  buffer: AudioBuffer;
  loopStartSec: number;
  loopEndSec: number;
  desiredLoopDurationSec: number;
  sourceOffsetSec: number;
  playbackRate: number;
  volume: number;
  leadSec: number;
  requestedAtMs: number;
};
type WindowHandler = (request: NativeRootFollowMaterialWindowRequest) => Promise<NativeRootFollowMaterialWindowResult>;
type ResidentStateHandler = (request: NativeRootFollowResidentStateRequest) => Promise<NativeRootFollowMaterialWindowResult>;
type BatchHandler = (requests: NativeRootFollowMaterialWindowRequest[]) => Promise<NativeRootFollowMaterialWindowResult[]>;
type StopHandler = () => void;
let windowHandler: WindowHandler | null = null;
let batchHandler: BatchHandler | null = null;
let stopHandler: StopHandler | null = null;
let residentStateHandler: ResidentStateHandler | null = null;
let residentStopHandler: StopHandler | null = null;

export function hasNativeRootFollowMaterialBridge(): boolean {
  return windowHandler !== null || batchHandler !== null;
}

export function hasNativeRootFollowResidentStateBridge(): boolean {
  return residentStateHandler !== null;
}

export function registerNativeRootFollowMaterialBridge(handler: WindowHandler | null, stop: StopHandler | null = null, batch: BatchHandler | null = null) {
  windowHandler = handler;
  batchHandler = batch;
  stopHandler = stop;
}
export function registerNativeRootFollowResidentStateBridge(handler: ResidentStateHandler | null, stop: StopHandler | null = null) {
  residentStateHandler = handler;
  residentStopHandler = stop;
}

export async function tryNativeRootFollowResidentState(request: NativeRootFollowResidentStateRequest): Promise<NativeRootFollowMaterialWindowResult> {
  if (!residentStateHandler) return { owned: false, reason: 'native-resident-state-disabled' };
  return residentStateHandler(request);
}

export async function tryNativeRootFollowMaterialWindow(request: NativeRootFollowMaterialWindowRequest): Promise<NativeRootFollowMaterialWindowResult> {
  if (!windowHandler) return { owned: false, reason: 'native-material-disabled' };
  return windowHandler(request);
}
export async function tryNativeRootFollowMaterialWindows(requests: NativeRootFollowMaterialWindowRequest[]): Promise<NativeRootFollowMaterialWindowResult[]> {
  if (requests.length === 0) return [];
  if (batchHandler) return batchHandler(requests);
  if (!windowHandler) return requests.map(() => ({ owned: false, reason: 'native-material-disabled' }));
  const out: NativeRootFollowMaterialWindowResult[] = [];
  for (const request of requests) out.push(await windowHandler(request));
  return out;
}
export function stopNativeRootFollowMaterialBridge(): void {
  residentStopHandler?.();
  stopHandler?.();
}
