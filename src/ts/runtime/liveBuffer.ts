/* LIVE-BUFFER-01: how much sound the browser keeps ready for the Live Room. More of it bridges blocks that are finished late (no
   crackle) but every key is heard later. A browser fixes this when it creates the AudioContext, which the app does while the
   page loads, so a new choice waits for the next load. The desktop app has its own output buffer setting and ignores this one. */
import { createVersionedStore, type StorageLike, type VersionedStore } from './versionedStore';

/** Milliseconds; 0 = the shortest the browser offers. */
export const LIVE_BUFFERS = [0, 20, 40] as const;
export type LiveBuffer = (typeof LIVE_BUFFERS)[number];

const isLiveBuffer = (ms: unknown): ms is LiveBuffer => LIVE_BUFFERS.includes(ms as LiveBuffer);

export function createLiveBufferStore(storage?: StorageLike | null): VersionedStore<LiveBuffer> {
  return createVersionedStore<LiveBuffer>({
    owner: 'live-room:audio-buffer',
    key: 'xensonar.live-audio-buffer.v1',
    version: 1,
    fallback: () => 0,
    validate: (raw) => {
      const ms = (raw as { ms?: unknown } | null)?.ms;
      return isLiveBuffer(ms) ? ms : null;
    },
    serialize: (ms) => ({ version: 1, ms }),
    ...(storage === undefined ? {} : { storage }),
  });
}

/** The latencyHint for a new Live Room AudioContext. */
export const latencyHint = (ms: LiveBuffer): number | 'interactive' => (ms ? ms / 1000 : 'interactive');
