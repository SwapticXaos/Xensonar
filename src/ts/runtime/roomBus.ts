/* TS-MOD-08: Cross-room handoff bus.
   Rooms are lazily compiled and mounted, so a fire-and-forget window CustomEvent sent
   to a room that is still loading is simply lost. Senders therefore polled (e.g. 180 x 80 ms
   re-dispatch loops) until a mounted receiver claimed the request.
   This bus gives such handoffs one explicit contract:
     publish/subscribe  — synchronous fan-out to currently mounted listeners (no memory);
     deliver/consume    — single-delivery mailbox: a handoff waits (bounded, with TTL) until
                          exactly one consumer accepts it, also across a lazy room mount.
   Built by tools/ts_module.cjs into __XenTs_roomBus. Zone: KALT (UI routing only). */

export type RoomBusHandler<T = unknown> = (detail: T) => void;
/** Return `false` to decline a delivery (it stays queued for another consumer). */
export type RoomBusConsumer<T = unknown> = (detail: T) => boolean | void;

export interface RoomBusDeliverOptions {
  /** Maximum time a handoff waits for a consumer. Default 15000 ms. */
  readonly ttlMs?: number;
  /** Withdraws a still-queued handoff (resolves false). Has no effect once consumed. */
  readonly signal?: AbortSignal;
}

export type RoomBusEventKind = 'publish' | 'deliver' | 'consume' | 'expire' | 'drop' | 'error';

export interface RoomBusEvent {
  readonly kind: RoomBusEventKind;
  readonly topic: string;
  readonly atMs: number;
  readonly receivers: number;
}

export interface RoomBus {
  publish<T>(topic: string, detail: T): number;
  subscribe<T>(topic: string, handler: RoomBusHandler<T>): () => void;
  deliver<T>(topic: string, detail: T, options?: RoomBusDeliverOptions): Promise<boolean>;
  consume<T>(topic: string, consumer: RoomBusConsumer<T>): () => void;
  pending(topic?: string): number;
  history(): readonly RoomBusEvent[];
}

export interface RoomBusOptions {
  readonly now?: () => number;
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
  readonly clearTimer?: (handle: unknown) => void;
  readonly historySize?: number;
  readonly maxPendingPerTopic?: number;
  readonly onError?: (error: unknown, topic: string) => void;
}

type HandoffState = 'queued' | 'offering' | 'settled';
type TerminalEventKind = 'consume' | 'drop' | 'expire';

interface PendingHandoff {
  readonly detail: unknown;
  state: HandoffState;
  readonly finish: (kind: TerminalEventKind, accepted: boolean) => boolean;
  timer: unknown;
}

const TOPIC = /^[a-z0-9][a-z0-9:._-]{0,95}$/;
export const DEFAULT_TTL_MS = 15000;
export const MAX_TTL_MS = 120000;

export function isValidTopic(topic: unknown): topic is string {
  return typeof topic === 'string' && TOPIC.test(topic);
}

export function clampTtl(ttlMs: unknown): number {
  const n = typeof ttlMs === 'number' && Number.isFinite(ttlMs) ? ttlMs : DEFAULT_TTL_MS;
  return Math.min(MAX_TTL_MS, Math.max(0, Math.round(n)));
}

export function createRoomBus(options: RoomBusOptions = {}): RoomBus {
  const now = options.now ?? (() => Date.now());
  const setTimer = options.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = options.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  const historySize = Math.max(1, Math.min(512, options.historySize ?? 64));
  const maxPending = Math.max(1, Math.min(64, options.maxPendingPerTopic ?? 8));
  const onError = options.onError ?? (() => undefined);

  const subscribers = new Map<string, Set<RoomBusHandler>>();
  const consumers = new Map<string, Set<RoomBusConsumer>>();
  const mailbox = new Map<string, PendingHandoff[]>();
  const ring: RoomBusEvent[] = [];

  const assertTopic = (topic: unknown): string => {
    if (!isValidTopic(topic)) throw new TypeError('Invalid room-bus topic: ' + String(topic));
    return topic;
  };
  const record = (kind: RoomBusEventKind, topic: string, receivers: number): void => {
    ring.push(Object.freeze({ kind, topic, atMs: now(), receivers }));
    if (ring.length > historySize) ring.splice(0, ring.length - historySize);
  };
  const register = <F>(map: Map<string, Set<F>>, topic: string, fn: F): (() => void) => {
    let set = map.get(topic);
    if (!set) { set = new Set(); map.set(topic, set); }
    set.add(fn);
    return () => {
      const current = map.get(topic);
      if (!current) return;
      current.delete(fn);
      if (!current.size) map.delete(topic);
    };
  };
  const offer = (
    topic: string,
    detail: unknown,
    list: readonly RoomBusConsumer[],
    stop: () => boolean
  ): boolean => {
    for (const fn of list) {
      if (stop()) return false;
      if (!consumers.get(topic)?.has(fn)) continue;
      let ok = false;
      try { ok = fn(detail) !== false; }
      catch (error) { record('error', topic, consumers.get(topic)?.size ?? 0); onError(error, topic); }
      if (stop()) return false;
      if (ok) return true;
    }
    return false;
  };
  const drop = (topic: string, e: PendingHandoff): void => {
    const q = mailbox.get(topic);
    if (!q) return;
    const i = q.indexOf(e);
    if (i >= 0) q.splice(i, 1);
    if (!q.length) mailbox.delete(topic);
  };
  const done = (e: PendingHandoff): boolean => e.state === 'settled';
  const requeue = (topic: string, list: PendingHandoff[]): void => {
    const valid = list.filter(e => e.state === 'queued');
    if (!valid.length) return;
    const q = mailbox.get(topic);
    if (q) q.unshift(...valid);
    else mailbox.set(topic, valid);
  };

  function publish<T>(topic: string, detail: T): number {
    assertTopic(topic);
    const set = subscribers.get(topic);
    const handlers = set ? [...set] : [];
    for (const h of handlers) {
      try { h(detail); } catch (error) { record('error', topic, handlers.length); onError(error, topic); }
    }
    record('publish', topic, handlers.length);
    return handlers.length;
  }

  function subscribe<T>(topic: string, handler: RoomBusHandler<T>): () => void {
    assertTopic(topic);
    if (typeof handler !== 'function') throw new TypeError('Room-bus handler must be a function');
    return register(subscribers, topic, handler as RoomBusHandler);
  }

  function deliver<T>(topic: string, detail: T, opts: RoomBusDeliverOptions = {}): Promise<boolean> {
    assertTopic(topic);
    const sig = opts.signal;
    if (sig?.aborted) { record('drop', topic, 0); return Promise.resolve(false); }
    const set = consumers.get(topic);
    if (set && offer(topic, detail, [...set], () => !!sig?.aborted)) {
      record('consume', topic, 1); return Promise.resolve(true);
    }
    if (sig?.aborted) { record('drop', topic, 0); return Promise.resolve(false); }
    const ttl = clampTtl(opts.ttlMs);
    if (ttl === 0) { record('expire', topic, 0); return Promise.resolve(false); }
    return new Promise<boolean>(resolve => {
      let q = mailbox.get(topic);
      if (!q) { q = []; mailbox.set(topic, q); }
      while (q.length >= maxPending) q.shift()?.finish('drop', false);
      const onAbort = (): void => { e.finish('drop', false); };
      const e: PendingHandoff = {
        detail,
        state: 'queued',
        finish(kind, ok) {
          if (e.state === 'settled') return false;
          e.state = 'settled';
          if (e.timer !== null) { const h = e.timer; e.timer = null; clearTimer(h); }
          sig?.removeEventListener('abort', onAbort);
          drop(topic, e);
          record(kind, topic, ok ? 1 : 0);
          resolve(ok);
          return true;
        },
        timer: null
      };
      sig?.addEventListener('abort', onAbort, { once: true });
      e.timer = setTimer(() => { e.finish('expire', false); }, ttl);
      q.push(e);
      record('deliver', topic, 0);
    });
  }

  function consume<T>(topic: string, consumer: RoomBusConsumer<T>): () => void {
    assertTopic(topic);
    if (typeof consumer !== 'function') throw new TypeError('Room-bus consumer must be a function');
    const fn = consumer as RoomBusConsumer;
    const off = register(consumers, topic, fn);
    const q = mailbox.get(topic);
    if (q?.length) {
      const kept: Array<{ e: PendingHandoff; added: RoomBusConsumer[] }> = [];
      for (const e of q.slice()) {
        if (!consumers.get(topic)?.has(fn)) break;
        if (e.state !== 'queued') continue;
        drop(topic, e);
        e.state = 'offering';
        const before = new Set(consumers.get(topic));
        const ok = offer(topic, e.detail, [fn], () => done(e));
        if (done(e)) continue;
        if (ok) e.finish('consume', true);
        else {
          e.state = 'queued';
          const cur = consumers.get(topic);
          kept.push({ e, added: cur ? [...cur].filter(c => !before.has(c)) : [] });
        }
      }
      const rest: PendingHandoff[] = [];
      for (const { e, added } of kept) {
        if (e.state !== 'queued') continue;
        if (!added.length) { rest.push(e); continue; }
        e.state = 'offering';
        const ok = offer(topic, e.detail, added, () => done(e));
        if (done(e)) continue;
        if (ok) e.finish('consume', true);
        else { e.state = 'queued'; rest.push(e); }
      }
      requeue(topic, rest);
    }
    return off;
  }

  function pending(topic?: string): number {
    if (topic !== undefined) return mailbox.get(assertTopic(topic))?.length ?? 0;
    let total = 0;
    for (const queue of mailbox.values()) total += queue.length;
    return total;
  }

  function history(): readonly RoomBusEvent[] {
    return Object.freeze(ring.slice());
  }

  return Object.freeze({ publish, subscribe, deliver, consume, pending, history });
}
