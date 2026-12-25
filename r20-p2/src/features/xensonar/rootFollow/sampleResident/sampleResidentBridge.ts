import { loadInlineWorkletModule } from '@/core/audio/inlineWorkletLoader';
import { SAMPLE_RESIDENT_PROCESSOR_SOURCE } from './sampleResidentProcessorSource';
import { RAW_FRAGMENT_PREPARATION_WORKER_SOURCE } from '../rawResident/rawFragmentPreparationWorkerSource';
import { RAW_FRAGMENT_MAX_FRAMES, rawFragmentBankBytes, validRawFragmentMap, exactRawBankArray } from '../rawResident/rawFragmentPrepared';
import { reserveResidentPcmBank, readResidentPcmBankBudget } from '../residentPcmBankBudget';
import { validSampleProgram, sampleResidentLattice, sampleResidentReservation, SAMPLE_RESIDENT_GRAIN_CAPACITY,
  SAMPLE_RESIDENT_NOTE_CAPACITY, SAMPLE_RESIDENT_POOL_BUDGET_BYTES, type SampleResidentProgram, type SampleResidentControl } from './sampleResidentCore';

export type SampleResidentOwner = { tokenRef: { current: number } };
type NoteClaim = { program: SampleResidentProgram; state: 'arming'|'owned'|'draining'|'legacy'|'done';
  armSequence: number; sequence: number; deadline: number; nextIndex: number; reserve: number; held: boolean;
  lastControl: SampleResidentControl | null };
const modules = new WeakMap<AudioContext, Promise<void>>();
const owners = new WeakMap<object, {ctx: AudioContext; token: number; banks: Map<AudioBuffer, SampleResidentBridge>}>();
const live = new Set<SampleResidentBridge>();
let preparing: SampleResidentBridge | null = null;
let sessionSequence = 0;
export const sampleResidentPilotEnabled = () => import.meta.env?.VITE_XENSONAR_SAMPLE_RESIDENT_PILOT === '1';
export const readSampleResidentSnapshot = () => ({ enabled: sampleResidentPilotEnabled(), bankBudget: readResidentPcmBankBudget(),
  preparing: preparing !== null, banks: [...live].map(b => ({ session: b.session, state: b.state, reason: b.reason,
    notes: b.claims.size, reserved: b.reserved, connected: b.state === 'ready' && b.destination !== null })) });
const clock = () => Date.now();
function loadModule(ctx: AudioContext) {
  let p = modules.get(ctx);
  if (!p) {
    p = loadInlineWorkletModule(ctx, SAMPLE_RESIDENT_PROCESSOR_SOURCE, 'Sample Resident'); modules.set(ctx, p);
    p.catch(() => modules.delete(ctx));
  }
  return p;
}
class SampleResidentBridge {
  readonly session = ++sessionSequence;
  readonly sourceId = this.session;
  readonly asset = `sample:${this.session}`;
  readonly token: number;
  state: 'preparing'|'ready'|'fault'|'stopped' = 'preparing';
  reason: string | null = null;
  destination: AudioNode | null = null;
  node: AudioWorkletNode | null = null;
  readonly claims = new Map<string, NoteClaim>();
  reserved = 0;
  private sequence = 0;
  private worker: Worker | null = null;
  private copying = false;
  private submitted = false;
  private releasing = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(readonly ctx: AudioContext, readonly owner: SampleResidentOwner, readonly buffer: AudioBuffer,
    private readonly credit: NonNullable<ReturnType<typeof reserveResidentPcmBank>>) {
    this.token = owner.tokenRef.current; live.add(this); preparing = this;
    void this.prepare();
  }
  private current() { return this.token === this.owner.tokenRef.current && this.state !== 'stopped' && this.state !== 'fault'; }
  private clearTimer() { if (this.timer !== null) clearTimeout(this.timer); this.timer = null; }
  private watchdog(reason: string, ms = 10000) { this.clearTimer(); this.timer = setTimeout(() => this.fail(reason), ms); }
  private send(message: object, transfer?: Transferable[]) {
    this.node!.port.postMessage({...message, session:this.session, token:this.token, sourceId:this.sourceId, asset:this.asset}, transfer ?? []);
  }
  private receipt(m: any) {
    if (!m || m.session !== this.session || m.token !== this.token || m.asset !== this.asset || m.sourceId !== this.sourceId) return;
    if (m.type === 'released' && this.releasing) { this.submitted = false; this.finishRelease(); return; }
    if (!this.current()) return;
    if (m.type === 'ready' && this.state === 'preparing') {
      if (m.frameCount !== this.buffer.length || m.channelCount !== this.buffer.numberOfChannels || m.sampleRate !== this.buffer.sampleRate) {
        this.fail('pcm-receipt-mismatch'); return;
      }
      this.clearTimer(); this.state = 'ready';
      return;
    }
    const claim = this.claims.get(m.id);
    if (m.type === 'fault') { this.fail(String(m.reason)); return; }
    if (!claim) return;
    if (m.type === 'owned' && claim.state === 'arming' && m.sequence === claim.armSequence) {
      if (m.firstIndex !== claim.program.firstIndex) { this.fail('arm-boundary-mismatch'); return; }
      claim.state = 'owned'; this.watchClaims();
    } else if (m.type === 'refused' && claim.state === 'arming' && m.sequence === claim.armSequence) {
      // Refusal proves no note was admitted. Reserved past positions are still
      // dropped by the R16 Audio-clock gate when Legacy next executes.
      claim.state = 'legacy'; this.releaseClaim(claim); this.watchClaims();
    } else if (m.type === 'drained' && claim.state === 'draining' && m.sequence === claim.sequence) {
      if (!Number.isSafeInteger(m.nextIndex) || m.nextIndex < claim.program.firstIndex) { this.fail('drain-boundary-mismatch'); return; }
      claim.nextIndex = m.nextIndex; claim.state = 'legacy'; this.watchClaims();
    } else if (m.type === 'note-ended') {
      if (!Number.isSafeInteger(m.nextIndex) || m.nextIndex < claim.program.firstIndex) { this.fail('end-boundary-mismatch'); return; }
      claim.nextIndex = Math.max(claim.nextIndex, m.nextIndex);
      if (claim.state !== 'legacy') claim.state = 'done';
      this.releaseClaim(claim); this.watchClaims();
    } else if (m.type === 'control-refused' && m.sequence === claim.sequence && (claim.state === 'owned' || claim.state === 'arming')) {
      this.drain(claim);
    }
  }
  private async prepare() {
    try {
      this.watchdog('sample-module-timeout');
      await loadModule(this.ctx);
      if (!this.current()) { this.dispose(); return; }
      this.node = new AudioWorkletNode(this.ctx, 'xensonar-sample-resident-v1', {numberOfInputs:0, numberOfOutputs:1,
        outputChannelCount:[2], processorOptions:{session:this.session,token:this.token,sourceId:this.sourceId,asset:this.asset}});
      this.node.onprocessorerror = () => this.fail('processorerror');
      this.node.port.onmessage = event => this.receipt(event.data);
      const channels: Float32Array[] = [];
      this.copying = true;
      try {
        for (let c = 0; c < this.buffer.numberOfChannels; c++) {
          const source = this.buffer.getChannelData(c), copy = new Float32Array(source.length); channels.push(copy);
          for (let start = 0; start < source.length; start += 65536) {
            if (!this.current()) { this.dispose(); return; }
            copy.set(source.subarray(start, Math.min(source.length, start + 65536)), start);
            if (source.length > 262144 && start + 65536 < source.length) await new Promise<void>(resolve => setTimeout(resolve, 0));
          }
        }
      } finally { this.copying = false; if (!this.current() && !this.submitted) this.finishRelease(); }
      if (!this.current()) { this.dispose(); return; }
      const url = URL.createObjectURL(new Blob([RAW_FRAGMENT_PREPARATION_WORKER_SOURCE], {type:'text/javascript'}));
      let worker: Worker;
      try { worker = new Worker(url, {type:'module'}); } finally { URL.revokeObjectURL(url); }
      this.worker = worker; this.watchdog('sample-worker-timeout');
      worker.onerror = () => this.fail('sample-worker-error');
      worker.onmessage = event => {
        if (worker !== this.worker) return;
        if (!this.current()) { this.dispose(); return; }
        const m = event.data;
        if (!m || m.session !== this.session || m.token !== this.token || m.sourceId !== this.sourceId || m.asset !== this.asset) return;
        if (m.type === 'fault') { this.fail(String(m.reason)); return; }
        if (m.type !== 'prepared' || m.sampleRate !== this.buffer.sampleRate || !Array.isArray(m.channels) ||
          m.channels.length !== this.buffer.numberOfChannels || m.channels.some((c: Float32Array) => !(c instanceof Float32Array) ||
            c.length !== this.buffer.length || !exactRawBankArray(c)) ||
          !validRawFragmentMap(m.map, this.buffer.sampleRate, this.buffer.length, this.sourceId)) { this.fail('worker-receipt-mismatch'); return; }
        this.stopWorker(); this.watchdog('missing-pcm-receipt', 1500);
        const map = m.map;
        const transfer = [...m.channels.map((c: Float32Array) => c.buffer as ArrayBuffer), map.amp.buffer, map.slope.buffer,
          map.energy.buffer, map.peak.buffer, map.base.buffer, map.cross.buffer];
        this.submitted = true;
        try { this.send({type:'load', channels:m.channels, map, sampleRate:m.sampleRate}, transfer); }
        catch { this.submitted = false; this.fail('bank-transfer-failed'); }
      };
      worker.postMessage({type:'prepare',session:this.session,token:this.token,sourceId:this.sourceId,asset:this.asset,
        sampleRate:this.buffer.sampleRate,channels}, channels.map(c => c.buffer));
    } catch (error) { if (this.current()) this.fail(error instanceof Error ? error.message : 'sample-prepare-error'); else this.dispose(); }
  }
  private stopWorker() {
    if (this.worker) { this.worker.onmessage = null; this.worker.onerror = null; this.worker.terminate(); this.worker = null; }
    if (preparing === this) preparing = null;
  }
  private releaseClaim(c: NoteClaim) { if (c.held) { c.held = false; this.reserved -= c.reserve; } }
  private watchClaims() {
    this.clearTimer();
    let deadline = Infinity;
    for (const c of this.claims.values()) if (c.state === 'arming' || c.state === 'draining') deadline = Math.min(deadline, c.deadline);
    if (deadline < Infinity) this.watchdog('missing-note-receipt', Math.max(0, deadline - clock()));
  }
  private drain(c: NoteClaim) {
    if (c.state !== 'arming' && c.state !== 'owned') return;
    c.state = 'draining'; c.sequence = ++this.sequence; c.deadline = clock() + 1500;
    try { this.send({type:'drain', id:c.program.id, sequence:c.sequence}); this.watchClaims(); }
    catch { this.fail('drain-send-error'); }
  }
  route(program: SampleResidentProgram, destination: AudioNode, eligible: boolean) {
    let c = this.claims.get(program.id);
    const structuralMatch = !c || (program.noteStart === c.program.noteStart && program.noteDuration === c.program.noteDuration &&
      program.safeOffsetSec === c.program.safeOffsetSec && program.sliceDurationSec === c.program.sliceDurationSec &&
      program.trackPan === c.program.trackPan && program.mode === c.program.mode && program.quality === c.program.quality);
    if (c && (c.state === 'arming' || c.state === 'owned' || c.state === 'draining')) {
      if (!this.current() || this.ctx.state === 'closed') this.dispose();
      else if (!eligible || !structuralMatch || destination !== this.destination || !validSampleProgram(program, this.buffer.duration)) this.drain(c);
      else if (c.state !== 'draining') {
        const control: SampleResidentControl = {effectiveSec:program.effectiveSec,basePlaybackRate:program.basePlaybackRate,
          peak:program.peak,fadeInSec:program.fadeInSec,fadeOutSec:program.fadeOutSec};
        // Timestamped latest-state updates: changes never alter an already owned grain.
        if (!c.lastControl || ['basePlaybackRate','peak','fadeInSec','fadeOutSec'].some(k => (c!.lastControl as any)[k] !== (control as any)[k])) {
          c.sequence = ++this.sequence; c.lastControl = control;
          try { this.send({type:'control', id:program.id, sequence:c.sequence, control}); }
          catch { this.fail('control-send-error'); }
        }
      }
      return {handled:c.state === 'arming' || c.state === 'owned' || c.state === 'draining', nextIndex:c.nextIndex};
    }
    if (c) return {handled:c.state === 'done', nextIndex:c.nextIndex};
    if (!eligible || this.state !== 'ready' || !this.current() || (this.destination && this.destination !== destination) ||
      !validSampleProgram(program, this.buffer.duration)) return {handled:false, nextIndex:program.firstIndex};
    for (const [id, old] of this.claims) if (!old.held && old.program.noteStart + old.program.noteDuration + .2 < this.ctx.currentTime) this.claims.delete(id);
    const reserve = sampleResidentReservation(sampleResidentLattice(program, this.buffer.duration), this.ctx.sampleRate);
    if (this.claims.size >= 128 || [...this.claims.values()].filter(n => n.held).length >= SAMPLE_RESIDENT_NOTE_CAPACITY ||
      this.reserved + reserve > SAMPLE_RESIDENT_GRAIN_CAPACITY) return {handled:false, nextIndex:program.firstIndex};
    if (!this.destination) { this.node!.connect(destination); this.destination = destination; }
    const sequence = ++this.sequence;
    c = {program, state:'arming', sequence, armSequence:sequence, deadline:clock()+1500,
      nextIndex:program.firstIndex, reserve, held:true, lastControl:program};
    this.claims.set(program.id,c); this.reserved += reserve;
    // Reserve immediately, before posting Arm; do not run Legacy while awaiting Owned.
    try { this.send({type:'arm', program, sequence}); this.watchClaims(); }
    catch { this.fail('arm-send-error'); }
    return {handled:c.state === 'arming', nextIndex:c.nextIndex};
  }
  fail(reason: string) { if (this.state === 'fault' || this.state === 'stopped') return; this.dispose(); this.state = 'fault'; this.reason = reason; }
  dispose() {
    this.clearTimer(); this.stopWorker(); this.state = 'stopped';
    // Disconnect establishes an audible stop even when the DSP release receipt
    // is delayed. Credit stays held until references are actually released.
    if (this.node) { this.node.onprocessorerror = null; try { this.node.disconnect(); } catch {} }
    for (const c of this.claims.values()) {
      if (c.state !== 'done') {
        const lattice = sampleResidentLattice(c.program, this.buffer.duration);
        c.nextIndex = Math.max(c.nextIndex, Math.ceil((this.ctx.currentTime - c.program.noteStart) / lattice.scheduleSpacing - 1e-9));
        c.state = 'legacy';
      }
    }
    if (this.submitted) {
      if (!this.releasing) { this.releasing = true; try { this.send({type:'stop'}); } catch {} }
      if (this.ctx.state === 'closed') { this.submitted = false; this.finishRelease(); }
    } else {
      try { if (this.node) this.send({type:'stop'}); } catch {}
      this.finishRelease();
    }
  }
  private finishRelease() {
    if (this.copying || this.submitted) return;
    this.credit.release(); live.delete(this);
    if (this.node) { this.node.port.onmessage = null; this.node.port.close(); this.node = null; }
  }
}
function bankSet(ctx: AudioContext, owner: SampleResidentOwner) {
  let set = owners.get(owner.tokenRef);
  if (set && (set.ctx !== ctx || set.token !== owner.tokenRef.current)) { for (const b of set.banks.values()) b.dispose(); set = undefined; }
  if (!set) { set = {ctx, token:owner.tokenRef.current, banks:new Map()}; owners.set(owner.tokenRef,set); }
  return set;
}
export function prepareSampleResidentBank(ctx: AudioContext, owner: SampleResidentOwner, buffer: AudioBuffer) {
  if (!sampleResidentPilotEnabled()) return false;
  const set = bankSet(ctx, owner);
  if (set.banks.has(buffer)) return true;
  if (set.banks.size >= 16 || ctx.state === 'closed' || preparing || !ctx.audioWorklet || typeof AudioWorkletNode !== 'function' || typeof Worker !== 'function' ||
    ctx.sampleRate < 32000 || ctx.sampleRate > 192000 || buffer.sampleRate < 8000 || buffer.sampleRate > 192000 ||
    buffer.numberOfChannels < 1 || buffer.numberOfChannels > 2 || buffer.length < 2 || buffer.length > RAW_FRAGMENT_MAX_FRAMES) return false;
  const credit = reserveResidentPcmBank(rawFragmentBankBytes(buffer.length,buffer.numberOfChannels,buffer.sampleRate) + SAMPLE_RESIDENT_POOL_BUDGET_BYTES);
  if (!credit) return false;
  set.banks.set(buffer, new SampleResidentBridge(ctx,owner,buffer,credit));
  return true;
}
export function routeSampleResident(args: {ctx: AudioContext; owner: SampleResidentOwner; buffer: AudioBuffer;
  destination: AudioNode; program: SampleResidentProgram; eligible: boolean}) {
  if (!sampleResidentPilotEnabled()) return {handled:false,nextIndex:args.program.firstIndex};
  // A cold candidate is a bank preparation, never an awaited note/attack.
  prepareSampleResidentBank(args.ctx,args.owner,args.buffer);
  return bankSet(args.ctx,args.owner).banks.get(args.buffer)?.route(args.program,args.destination,args.eligible)
    ?? {handled:false,nextIndex:args.program.firstIndex};
}
export function stopSampleResidents(owner: SampleResidentOwner) {
  const set = owners.get(owner.tokenRef); owners.delete(owner.tokenRef);
  if (set) for (const b of set.banks.values()) b.dispose();
}
export function stopAllSampleResidents() {
  for (const b of live) { owners.delete(b.owner.tokenRef); b.dispose(); }
}
