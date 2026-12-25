import { loadInlineWorkletModule } from '@/core/audio/inlineWorkletLoader';
import { RAW_FRAGMENT_PREPARATION_WORKER_SOURCE } from './rawFragmentPreparationWorkerSource';
import { RAW_FRAGMENT_BANK_BUDGET_BYTES, RAW_FRAGMENT_MAX_FRAMES, rawFragmentBankBytes, validRawFragmentMap, exactRawBankArray, type RawFragmentMap } from './rawFragmentPrepared';
import { RAW_RESIDENT_PROCESSOR_SOURCE } from './rawResidentProcessorSource';
import { validRawResidentProgram, type RawResidentProgram } from './rawResidentCore';
import { readResidentPcmBankBudget, reserveResidentPcmBank } from '../residentPcmBankBudget';

const PROCESSOR_NAME = 'xensonar-raw-resident-v1';
const MAX_PCM_FRAMES = 4_194_304;
type Refs = { tokenRef: { current: number } };
type Resume = { nextSliceStart: number; materialSmoothedRootHz: number | null; sessionAnchorHz: number | null };
export type RawResidentStatus = 'preparing' | 'ready' | 'arming' | 'owned' | 'draining' | 'fault' | 'stopped';
const modules = new WeakMap<AudioContext, Promise<void>>();
const owners = new WeakMap<Refs, RawResidentBridge>();
const live = new Set<RawResidentBridge>();
const programKeys = ['mode','transportAnchorSec','desiredLoopDurationSec','loopStartSec','loopEndSec','stepSec','windowSec','rawTargetHz','entryRootHz','sessionAnchorHz','smoothedRootHz'] as const;
const tuningKeys = ['grainWindowScale','grainSpacingScale','jitterScale','sourceDurationScale','maxGrains','microCutSafety','microCutSearchRadiusMs','sourceStartGuardMs','grainTimeDitherMs','grainSourceDitherMs'] as const;
let sessionSequence = 0;
let sourceSequence = 0;
const sourceIds = new WeakMap<AudioBuffer, number>();
let preparingFragment: RawResidentBridge | null = null;
export const readRawResidentBankBudget = () => ({...readResidentPcmBankBudget(),preparing:preparingFragment !== null});
function bankCost(buffer: AudioBuffer, fragment: boolean) {
  return fragment ? rawFragmentBankBytes(buffer.length,buffer.numberOfChannels,buffer.sampleRate) : buffer.length * buffer.numberOfChannels * 4;
}
let lastStatus: { state: RawResidentStatus; reason: string | null; session: number; asset: string | null; token: number | null } =
  {state:'stopped',reason:null,session:0,asset:null,token:null};
export const readRawResidentStatus = () => ({...lastStatus});
export const rawResidentCandidateEnabled = () => import.meta.env?.VITE_XENSONAR_RAW_RESIDENT_DEFAULT === '1';

export type RawResidentAttemptReason =
  | 'supported'
  | 'not-eligible'
  | 'candidate-disabled'
  | 'audio-worklet-unavailable'
  | 'audio-worklet-node-unavailable'
  | 'context-sample-rate-unsupported'
  | 'channel-count-unsupported'
  | 'buffer-frame-count-unsupported'
  | 'buffer-sample-rate-unsupported'
  | 'fragment-worker-unavailable'
  | 'invalid-program'
  | 'fragment-preparation-busy'
  | 'bank-budget-exceeded'
  | 'identity-replacement-drain';

type RawResidentDiagnosticEvent = {
  seq: number;
  perfMs: number;
  kind: 'attempt' | 'state';
  reason: string | null;
  state: RawResidentStatus | null;
  session: number;
  token: number | null;
  asset: string | null;
  entryId: string | null;
  mode: RawResidentProgram['mode'] | null;
};

const RAW_RESIDENT_DIAGNOSTIC_EVENT_LIMIT = 64;
const rawResidentDiagnosticEvents: RawResidentDiagnosticEvent[] = [];
let rawResidentDiagnosticSeq = 0;
let lastAttemptReason: RawResidentAttemptReason | null = null;
let lastAttemptEntryId: string | null = null;
let lastAttemptMode: RawResidentProgram['mode'] | null = null;
let lastAttemptToken: number | null = null;
let lastAttemptBufferFrames = 0;
let lastAttemptChannels = 0;
let lastAttemptBufferSampleRate = 0;
let lastAttemptContextSampleRate = 0;
function rawResidentDiagnosticPerfMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}
function pushRawResidentDiagnosticEvent(event: Omit<RawResidentDiagnosticEvent, 'seq' | 'perfMs'>) {
  rawResidentDiagnosticEvents.push({seq:++rawResidentDiagnosticSeq,perfMs:rawResidentDiagnosticPerfMs(),...event});
  if (rawResidentDiagnosticEvents.length > RAW_RESIDENT_DIAGNOSTIC_EVENT_LIMIT) rawResidentDiagnosticEvents.shift();
}
function recordRawResidentAttempt(args: { refs: Refs; buffer: AudioBuffer; entryId: string; ctx: AudioContext; mode: RawResidentProgram['mode'] }, reason: RawResidentAttemptReason) {
  const token = args.refs.tokenRef.current;
  const changed = reason !== lastAttemptReason || args.entryId !== lastAttemptEntryId || args.mode !== lastAttemptMode || token !== lastAttemptToken;
  lastAttemptReason = reason;
  lastAttemptEntryId = args.entryId;
  lastAttemptMode = args.mode;
  lastAttemptToken = token;
  lastAttemptBufferFrames = args.buffer.length;
  lastAttemptChannels = args.buffer.numberOfChannels;
  lastAttemptBufferSampleRate = args.buffer.sampleRate;
  lastAttemptContextSampleRate = args.ctx.sampleRate;
  if (!changed) return;
  pushRawResidentDiagnosticEvent({kind:'attempt',reason,state:lastStatus.state,session:lastStatus.session,token,asset:lastStatus.asset,entryId:args.entryId,mode:args.mode});
}
export const readRawResidentDiagnosticSnapshot = () => ({
  candidateEnabled: rawResidentCandidateEnabled(),
  status: {...lastStatus},
  lastAttemptReason,
  lastAttempt: {
    entryId:lastAttemptEntryId,mode:lastAttemptMode,token:lastAttemptToken,bufferFrames:lastAttemptBufferFrames,
    channels:lastAttemptChannels,bufferSampleRate:lastAttemptBufferSampleRate,contextSampleRate:lastAttemptContextSampleRate,
  },
  limits: {baseMaxFrames:MAX_PCM_FRAMES,fragmentMaxFrames:RAW_FRAGMENT_MAX_FRAMES,bankBytesLimit:RAW_FRAGMENT_BANK_BUDGET_BYTES},
  bankBudget: readRawResidentBankBudget(),
  events: rawResidentDiagnosticEvents.map(event => ({...event})),
});

function loadModule(ctx: AudioContext) {
  let promise = modules.get(ctx);
  if (!promise) {
    promise = loadInlineWorkletModule(ctx, RAW_RESIDENT_PROCESSOR_SOURCE, 'Raw Resident');
    modules.set(ctx,promise);
    promise.catch(() => modules.delete(ctx));
  }
  return promise;
}

class RawResidentBridge {
  readonly session = ++sessionSequence;
  readonly token: number;
  readonly asset: string;
  state: RawResidentStatus = 'preparing';
  node: AudioWorkletNode | null = null;
  readonly sourceId: number;
  private worker: Worker | null = null;
  private reservation: ReturnType<typeof reserveResidentPcmBank> = null;
  private copying = false;
  private bankSubmitted = false;
  private releasing = false;
  private sequence = 0;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private drainResolve: ((value: Resume | null) => void) | null = null;
  private lastProgram: RawResidentProgram | null = null;
  private firstWindowSec = 0;
  private reason: string | null = null;
  destination: AudioNode | null = null;
  constructor(readonly ctx: AudioContext, readonly refs: Refs, readonly buffer: AudioBuffer,
    readonly entryId: string, readonly fragment = false) {
    this.token = refs.tokenRef.current;
    this.asset = `${entryId}:${this.session}`;
    this.sourceId = sourceIds.get(buffer) ?? ++sourceSequence;
    sourceIds.set(buffer,this.sourceId);
    this.reservation = reserveResidentPcmBank(bankCost(buffer,fragment));
    if (!this.reservation) throw new Error('bank-budget-exceeded');
    if (fragment) preparingFragment = this;
    live.add(this); this.status('preparing');
    void this.prepare();
  }
  private status(state: RawResidentStatus, reason: string | null = null) {
    this.state = state; this.reason = reason;
    // Draining tails belong to their original session. Their eventual disposal
    // cannot overwrite readiness/ownership of a newer replacement.
    if (this.session >= lastStatus.session) lastStatus = {state,reason,session:this.session,asset:this.asset,token:this.token};
    pushRawResidentDiagnosticEvent({kind:'state',reason,state,session:this.session,token:this.token,asset:this.asset,entryId:this.entryId,mode:this.lastProgram?.mode ?? null});
  }
  private current() { return this.refs.tokenRef.current === this.token && this.state !== 'stopped' && this.state !== 'fault'; }
  private clearTimeout() { if (this.timeout !== null) clearTimeout(this.timeout); this.timeout = null; }
  private watchdog(reason: string, ms = 1500) { this.clearTimeout(); this.timeout = setTimeout(() => this.fail(reason), ms); }
  private send(message: object) { this.node?.port.postMessage({...message,session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId}); }
  private async prepare() {
    try {
      this.watchdog('worklet-preparation-timeout',10000);
      await loadModule(this.ctx);
      if (!this.current()) { this.dispose(); return; }
      const node = new AudioWorkletNode(this.ctx,PROCESSOR_NAME,{numberOfInputs:0,numberOfOutputs:1,
        outputChannelCount:[2],processorOptions:{session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId}});
      this.node = node;
      node.onprocessorerror = () => this.fail('processorerror');
      node.port.onmessage = event => {
        const m = event.data;
        if (!m || m.session !== this.session || m.asset !== this.asset || m.token !== this.token || m.sourceId !== this.sourceId) return;
        // Only a receipt after DSP references are cleared can return the bank credit.
        // A retired token may release its own bank, never ready/arm a new owner.
        if (m.type === 'released' && this.releasing) { this.finishRelease(); return; }
        if (m.type === 'tail-ended' && this.state === 'draining') { this.bankSubmitted = false; this.dispose(); return; }
        if (!this.current()) return;
        if (m.type === 'ready' && this.state === 'preparing') {
          if (m.frameCount !== this.buffer.length || m.sampleRate !== this.buffer.sampleRate || m.channelCount !== this.buffer.numberOfChannels) {
            this.fail('pcm-receipt-mismatch'); return;
          }
          this.clearTimeout(); this.status('ready');
        } else if (m.type === 'owned' && this.state === 'arming') {
          if (m.firstWindowSec !== this.firstWindowSec) { this.fail('arm-boundary-mismatch'); return; }
          this.clearTimeout(); this.status('owned');
        } else if (m.type === 'drained' && this.state === 'draining') {
          this.clearTimeout();
          const resolve = this.drainResolve; this.drainResolve = null;
          if (!Number.isFinite(m.nextWindowSec) || (m.smoothedRootHz !== null && !Number.isFinite(m.smoothedRootHz)) || (m.sessionAnchorHz !== null && !Number.isFinite(m.sessionAnchorHz))) {
            this.fail('drain-receipt-mismatch'); resolve?.(null); return;
          }
          resolve?.({nextSliceStart:m.nextWindowSec, materialSmoothedRootHz:m.smoothedRootHz, sessionAnchorHz:m.sessionAnchorHz});
        } else if (m.type === 'fault') this.fail(String(m.reason));
      };
      // Reserve before copying; one cold Fragment job, no queue or bank prewarm.
      // Cached AudioBuffer storage is never detached. Large cold copies yield and
      // check the session fence between chunks, then transfer their sole owner.
      this.copying = true;
      let channels: Float32Array[];
      try {
        channels = [];
        for (let c = 0; c < this.buffer.numberOfChannels; c++) {
          const source = this.buffer.getChannelData(c), copy = new Float32Array(source.length);
          channels.push(copy);
          for (let start = 0; start < source.length; start += 65536) {
            if (!this.current()) { this.dispose(); return; }
            copy.set(source.subarray(start,Math.min(source.length,start+65536)),start);
            if (source.length > 262144 && start + 65536 < source.length) await new Promise<void>(resolve => setTimeout(resolve,0));
          }
        }
      } finally {
        this.copying = false;
        if (!this.current() && !this.bankSubmitted) this.finishRelease();
      }
      if (!this.current()) { this.dispose(); return; }
      if (this.fragment) {
        const url = URL.createObjectURL(new Blob([RAW_FRAGMENT_PREPARATION_WORKER_SOURCE],{type:'text/javascript'}));
        let worker: Worker;
        try { worker = new Worker(url,{type:'module'}); } finally { URL.revokeObjectURL(url); }
        this.worker = worker; this.watchdog('fragment-preparation-timeout',10000);
        worker.onerror = () => this.fail('fragment-worker-error');
        worker.onmessage = event => {
          const m = event.data;
          if (this.worker !== worker) return;
          if (!this.current()) { this.dispose(); return; }
          if (!m || m.session !== this.session || m.token !== this.token || m.asset !== this.asset || m.sourceId !== this.sourceId) return;
          if (m.type === 'fault') { this.fail(String(m.reason)); return; }
          if (m.type !== 'prepared' || m.sampleRate !== this.buffer.sampleRate || !this.validChannels(m.channels) ||
            !validRawFragmentMap(m.map,this.buffer.sampleRate,this.buffer.length,this.sourceId)) { this.fail('fragment-receipt-mismatch'); return; }
          this.stopWorker();
          try { this.submitBank(m.channels,m.map); } catch { this.fail('fragment-bank-transfer-failed'); }
        };
        worker.postMessage({type:'prepare',session:this.session,token:this.token,asset:this.asset,sourceId:this.sourceId,sampleRate:this.buffer.sampleRate,channels},channels.map(c=>c.buffer));
      } else this.submitBank(channels,null);
    } catch (error) { if (this.current()) this.fail(error instanceof Error ? error.message : 'worklet-prepare-failed'); else this.dispose(); }
  }
  private validChannels(channels: Float32Array[]) {
    return Array.isArray(channels) && channels.length === this.buffer.numberOfChannels && channels.every(c => c instanceof Float32Array && c.length === this.buffer.length && exactRawBankArray(c));
  }
  private submitBank(channels: Float32Array[], map: RawFragmentMap | null) {
    const transfer: Transferable[] = channels.map(c=>c.buffer as ArrayBuffer);
    if (map) transfer.push(map.amp.buffer as ArrayBuffer,map.slope.buffer as ArrayBuffer,map.energy.buffer as ArrayBuffer,map.peak.buffer as ArrayBuffer,map.base.buffer as ArrayBuffer,map.cross.buffer as ArrayBuffer);
    this.watchdog('missing-pcm-receipt');
    this.bankSubmitted = true;
    try {
      this.node!.port.postMessage({type:'load',session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId,sampleRate:this.buffer.sampleRate,channels,map},transfer);
    } catch (error) { this.bankSubmitted = false; throw error; }
  }
  private stopWorker() {
    if (this.worker) { this.worker.onmessage = null; this.worker.onerror = null; this.worker.terminate(); this.worker = null; }
    if (preparingFragment === this) preparingFragment = null;
  }
  private finishRelease() {
    if (this.copying) return;
    this.reservation?.release(); this.reservation = null;
    if (this.node) { this.node.port.onmessage = null; this.node.port.close(); this.node = null; }
    live.delete(this);
  }
  arm(program: RawResidentProgram, firstWindowSec: number, destination: AudioNode) {
    if (this.state !== 'ready' || !this.current()) return false;
    this.lastProgram = program; this.firstWindowSec = firstWindowSec; this.destination = destination;
    this.node!.connect(destination); this.status('arming'); this.watchdog('missing-arm-receipt');
    // Reserve the exact next unscheduled window immediately. Waiting for ACK while
    // legacy admits it would produce duplicate audio. Late arm faults, never replays.
    this.send({type:'arm',program,firstWindowSec,sequence:++this.sequence});
    return true;
  }
  update(program: RawResidentProgram) {
    if ((this.state !== 'owned' && this.state !== 'arming') || !this.current()) return;
    const old = this.lastProgram;
    // Latest-state control only; a stationary Root does not create a message stream.
    if (old && programKeys.every(key => old[key] === program[key]) && tuningKeys.every(key => old.tuning[key] === program.tuning[key])) return;
    this.lastProgram = program; this.send({type:'state',program,sequence:++this.sequence});
  }
  drain(): Promise<Resume | null> {
    if (this.state !== 'owned' && this.state !== 'arming') { this.dispose(); return Promise.resolve(null); }
    this.status('draining');
    return new Promise(resolve => { this.drainResolve = resolve; this.watchdog('missing-drain-receipt'); this.send({type:'drain'}); });
  }
  fail(reason: string) {
    if (this.state === 'stopped' || this.state === 'fault') return;
    this.dispose(); this.status('fault',reason);
  }
  dispose() {
    this.clearTimeout(); this.stopWorker();
    if (this.state !== 'fault') this.status('stopped',this.reason);
    const resolve = this.drainResolve; this.drainResolve = null; resolve?.(null);
    if (this.node) {
      this.node.onprocessorerror = null;
      try { this.node.disconnect(); } catch {}
      if (this.bankSubmitted) {
        if (!this.releasing) { this.releasing = true; try { this.send({type:'stop'}); } catch {} }
        // Missing release receipt retains credit rather than admitting an unbounded
        // succession of potentially still-live banks. A closed Context is terminal.
        if (this.ctx.state === 'closed') this.finishRelease();
        return;
      }
      try { this.send({type:'stop'}); } catch {}
    }
    this.finishRelease();
  }
}

function resolveRawResidentPreparationReason(args: {
  ctx: AudioContext; buffer: AudioBuffer; eligible: boolean; mode: RawResidentProgram['mode'];
}): RawResidentAttemptReason {
  const fragment = args.mode === 'fragment';
  if (!args.eligible) return 'not-eligible';
  if (!rawResidentCandidateEnabled()) return 'candidate-disabled';
  if (!args.ctx.audioWorklet) return 'audio-worklet-unavailable';
  if (typeof AudioWorkletNode !== 'function') return 'audio-worklet-node-unavailable';
  if (args.ctx.sampleRate < 32000 || args.ctx.sampleRate > 192000) return 'context-sample-rate-unsupported';
  if (args.buffer.numberOfChannels < 1 || args.buffer.numberOfChannels > 2) return 'channel-count-unsupported';
  if (args.buffer.length < 2 || args.buffer.length > (fragment ? RAW_FRAGMENT_MAX_FRAMES : MAX_PCM_FRAMES)) return 'buffer-frame-count-unsupported';
  if (args.buffer.sampleRate < 8000 || args.buffer.sampleRate > 192000) return 'buffer-sample-rate-unsupported';
  if (fragment && typeof Worker !== 'function') return 'fragment-worker-unavailable';
  return 'supported';
}

export function prepareRawResident(args: {
  ctx: AudioContext; refs: Refs; buffer: AudioBuffer; entryId: string; eligible: boolean; mode: RawResidentProgram['mode'];
}) {
  let bridge = owners.get(args.refs);
  if (bridge && bridge.token !== args.refs.tokenRef.current) {
    owners.delete(args.refs); bridge.dispose(); bridge = undefined;
  }
  const fragment = args.mode === 'fragment';
  const reason = resolveRawResidentPreparationReason(args);
  recordRawResidentAttempt({...args, mode:args.mode}, reason);
  if (reason !== 'supported') return false;
  const identityMatches = bridge && bridge.token === args.refs.tokenRef.current && bridge.buffer === args.buffer &&
    bridge.ctx === args.ctx && bridge.entryId === args.entryId && (!fragment || bridge.fragment);
  if (bridge) return !!identityMatches;
  if (fragment && preparingFragment) { recordRawResidentAttempt({...args, mode:args.mode}, 'fragment-preparation-busy'); return false; }
  if (readResidentPcmBankBudget().bytes + bankCost(args.buffer,fragment) > RAW_FRAGMENT_BANK_BUDGET_BYTES) {
    recordRawResidentAttempt({...args, mode:args.mode}, 'bank-budget-exceeded'); return false;
  }
  bridge = new RawResidentBridge(args.ctx,args.refs,args.buffer,args.entryId,fragment);
  owners.set(args.refs,bridge);
  return true;
}

export function stopAllRawResidents() {
  for (const bridge of live) { if (owners.get(bridge.refs) === bridge) owners.delete(bridge.refs); bridge.dispose(); }
}

export async function tryRawResident(args: {
  ctx: AudioContext; refs: Refs; buffer: AudioBuffer; entryId: string; destination: AudioNode;
  eligible: boolean; program: RawResidentProgram; firstWindowSec: number;
}): Promise<{handled: boolean; resume: Resume | null}> {
  let bridge = owners.get(args.refs);
  if (bridge && bridge.token !== args.refs.tokenRef.current) {
    // Session replacement is a hard stop, not a drain requiring an acknowledgement
    // that the old token fence would intentionally reject.
    owners.delete(args.refs); bridge.dispose(); bridge = undefined;
  }
  const fragment = args.program.mode === 'fragment';
  let attemptReason = resolveRawResidentPreparationReason({ctx:args.ctx,buffer:args.buffer,eligible:args.eligible,mode:args.program.mode});
  if (attemptReason === 'supported' && !validRawResidentProgram(args.program)) attemptReason = 'invalid-program';
  const supported = attemptReason === 'supported';
  recordRawResidentAttempt({...args,mode:args.program.mode},attemptReason);
  const destinationCompatible = !bridge || bridge.destination === null || bridge.destination === args.destination;
  const identityMatches = bridge && bridge.token === args.refs.tokenRef.current && bridge.buffer === args.buffer &&
    bridge.ctx === args.ctx && bridge.entryId === args.entryId && (!fragment || bridge.fragment) && destinationCompatible;
  if (bridge && (!supported || !identityMatches)) {
    if (supported && !identityMatches) recordRawResidentAttempt({...args,mode:args.program.mode},'identity-replacement-drain');
    owners.delete(args.refs);
    const resume = await bridge.drain();
    // This call resumes the new owner at the old owner's exact unscheduled boundary.
    // Warm a replacement on a later call, after this legacy window has been admitted.
    return {handled:false,resume};
  }
  if (!supported) return {handled:false,resume:null};
  if (!bridge) {
    if (fragment && preparingFragment) { recordRawResidentAttempt({...args,mode:args.program.mode},'fragment-preparation-busy'); return {handled:false,resume:null}; }
    if (readResidentPcmBankBudget().bytes + bankCost(args.buffer,fragment) > RAW_FRAGMENT_BANK_BUDGET_BYTES) { recordRawResidentAttempt({...args,mode:args.program.mode},'bank-budget-exceeded'); return {handled:false,resume:null}; }
    bridge = new RawResidentBridge(args.ctx,args.refs,args.buffer,args.entryId,fragment); owners.set(args.refs,bridge);
  }
  if (bridge.state === 'ready') bridge.arm(args.program,args.firstWindowSec,args.destination);
  else bridge.update(args.program);
  return {handled:bridge.state === 'arming' || bridge.state === 'owned',resume:null};
}
