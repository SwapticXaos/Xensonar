/**
 * DestinationGuard — Socket A ownership invariant without a new transport.
 *
 * "Exactly one audible owner": every connect() into a guarded AudioContext.destination
 * is intercepted. Only the registered audible owner (finalOutputTrim) and explicitly
 * registered *silent* nodes (GainNode with gain 0, e.g. the 399 keep-alive) may connect.
 *   mode 'audit'   -> unauthorised edges are allowed but recorded
 *   mode 'enforce' -> unauthorised edges are refused (connect becomes a no-op)
 * Install once per context before the master is built. Cold path only.
 */

export type GuardMode = 'audit' | 'enforce';
type EdgeKind = 'owner' | 'silent' | 'unauthorized';

export interface GuardEvent {
  t: number;
  label: string;
  kind: EdgeKind;
  action: 'connect' | 'blocked' | 'disconnect';
}

export interface GuardReport {
  mode: GuardMode;
  owner: string | null;
  audibleEdges: number;
  silentEdges: number;
  unauthorizedLive: number;
  attempts: number;
  blocked: number;
  log: GuardEvent[];
}

const guards = new WeakMap<AudioNode, DestinationGuard>();
const edgeHolder = new WeakMap<AudioNode, DestinationGuard>();
let origConnect: ((...args: unknown[]) => unknown) | null = null;
let origDisconnect: ((...args: unknown[]) => unknown) | null = null;

function patchOnce(): void {
  if (origConnect || typeof AudioNode === 'undefined') return;
  const proto = AudioNode.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
  origConnect = proto.connect;
  origDisconnect = proto.disconnect;
  proto.connect = function (this: AudioNode, ...args: unknown[]) {
    const dest = args[0] as AudioNode | undefined;
    const guard = dest ? guards.get(dest) : undefined;
    if (guard && !guard.admit(this)) return dest;
    return origConnect!.apply(this, args);
  };
  proto.disconnect = function (this: AudioNode, ...args: unknown[]) {
    const result = origDisconnect!.apply(this, args);
    const holder = edgeHolder.get(this);
    if (holder) {
      const dest = args[0];
      if (args.length === 0 || typeof dest === 'number' || dest === holder.destination) holder.dropEdge(this);
    }
    return result;
  };
}

export class DestinationGuard {
  static for(ctx: BaseAudioContext, mode?: GuardMode): DestinationGuard {
    const existing = guards.get(ctx.destination);
    if (existing) {
      // Reading the guard must not silently change the policy selected when the
      // context was installed. Only an explicit mode argument may reconfigure it.
      if (mode !== undefined) existing.mode = mode;
      return existing;
    }
    patchOnce();
    const g = new DestinationGuard(ctx.destination, mode ?? 'enforce');
    guards.set(ctx.destination, g);
    return g;
  }

  static existing(ctx: BaseAudioContext): DestinationGuard | null {
    return guards.get(ctx.destination) ?? null;
  }

  readonly destination: AudioDestinationNode;
  mode: GuardMode;
  attempts = 0;
  blocked = 0;
  private owner: AudioNode | null = null;
  private ownerLabel: string | null = null;
  private readonly silent = new Map<AudioNode, string>();
  private readonly live = new Map<AudioNode, { label: string; kind: EdgeKind }>();
  private readonly events: GuardEvent[] = [];

  private constructor(destination: AudioDestinationNode, mode: GuardMode) {
    this.destination = destination;
    this.mode = mode;
  }

  /** Fail-closed: a second, different audible owner is a programming error. */
  authorizeAudible(node: AudioNode, label: string): void {
    if (this.owner && this.owner !== node) throw new Error(`xrg-guard: second audible owner "${label}" (owner: ${this.ownerLabel})`);
    this.owner = node;
    this.ownerLabel = label;
  }

  authorizeSilent(node: GainNode, label: string): void {
    this.silent.set(node, label);
  }

  admit(node: AudioNode): boolean {
    this.attempts++;
    let kind: EdgeKind = 'unauthorized';
    let label = node.constructor?.name ?? 'AudioNode';
    if (node === this.owner) {
      kind = 'owner';
      label = this.ownerLabel ?? label;
    } else if (this.silent.has(node) && node instanceof GainNode && node.gain.value === 0) {
      kind = 'silent';
      label = this.silent.get(node) ?? label;
    }
    if (kind === 'unauthorized' && this.mode === 'enforce') {
      this.blocked++;
      this.record({ t: performance.now(), label, kind, action: 'blocked' });
      return false;
    }
    this.live.set(node, { label, kind });
    edgeHolder.set(node, this);
    this.record({ t: performance.now(), label, kind, action: 'connect' });
    return true;
  }

  dropEdge(node: AudioNode): void {
    const e = this.live.get(node);
    if (!e) return;
    this.live.delete(node);
    edgeHolder.delete(node);
    this.record({ t: performance.now(), label: e.label, kind: e.kind, action: 'disconnect' });
  }

  private record(e: GuardEvent): void {
    this.events.push(e);
    if (this.events.length > 24) this.events.shift();
  }

  report(): GuardReport {
    let audible = 0;
    let silent = 0;
    let unauthorized = 0;
    for (const e of this.live.values()) {
      if (e.kind === 'owner') audible++;
      else if (e.kind === 'silent') silent++;
      else unauthorized++;
    }
    return {
      mode: this.mode,
      owner: this.ownerLabel,
      audibleEdges: audible + unauthorized,
      silentEdges: silent,
      unauthorizedLive: unauthorized,
      attempts: this.attempts,
      blocked: this.blocked,
      log: [...this.events],
    };
  }
}

export function getDestinationGuard(ctx: BaseAudioContext): DestinationGuard {
  return DestinationGuard.for(ctx);
}
