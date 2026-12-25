import type { RootFollowSynthRenderArgs } from './rootFollowRendererTypes';

export type RootFollowAudioNodeRegistrarArgs = {
  node: AudioNode;
  cleanupDelayMs?: number;
};

export type RootFollowAudioNodeRegistrar = (
  args: RootFollowAudioNodeRegistrarArgs,
) => void;

export type RootFollowGrainRegistrar = (args: {
  source: AudioScheduledSourceNode;
  auxiliaries: readonly AudioNode[];
  cleanupDelayMs?: number;
}) => void;

export type RootFollowAudioNodeRegistryRefs = Pick<
  RootFollowSynthRenderArgs['refs'],
  'activeNodesRef'
>;

function cleanupRegisteredRootFollowAudioNode(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  node: AudioNode;
  fallbackCleanupRef?: { current: number | null };
}) {
  const { refs, node, fallbackCleanupRef } = args;
  refs.activeNodesRef.current.delete(node);
  try {
    node.disconnect();
  } catch {}
  if (fallbackCleanupRef && fallbackCleanupRef.current !== null) {
    window.clearTimeout(fallbackCleanupRef.current);
    fallbackCleanupRef.current = null;
  }
}

export function registerRootFollowScheduledSourceNode(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  node: AudioScheduledSourceNode;
}) {
  const { refs, node } = args;
  refs.activeNodesRef.current.add(node);
  node.onended = () => {
    cleanupRegisteredRootFollowAudioNode({ refs, node });
  };
}

export function registerRootFollowTimedAudioNode(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  node: AudioNode;
  cleanupDelayMs?: number;
  defaultCleanupDelayMs?: number;
  minCleanupDelayMs?: number;
}) {
  const { refs, node } = args;
  refs.activeNodesRef.current.add(node);
  const cleanupDelayMs = Math.max(
    Number.isFinite(args.minCleanupDelayMs ?? NaN)
      ? Number(args.minCleanupDelayMs)
      : 250,
    Number.isFinite(args.cleanupDelayMs ?? NaN)
      ? Number(args.cleanupDelayMs)
      : Number.isFinite(args.defaultCleanupDelayMs ?? NaN)
        ? Number(args.defaultCleanupDelayMs)
        : 2000,
  );
  window.setTimeout(() => {
    cleanupRegisteredRootFollowAudioNode({ refs, node });
  }, cleanupDelayMs);
}

export function registerRootFollowScheduledSourceNodeWithFallback(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  node: AudioScheduledSourceNode;
  cleanupDelayMs: number;
}) {
  const { refs, node, cleanupDelayMs } = args;
  refs.activeNodesRef.current.add(node);
  const fallbackCleanupRef: { current: number | null } = { current: null };
  const cleanupNode = () => {
    cleanupRegisteredRootFollowAudioNode({ refs, node, fallbackCleanupRef });
  };
  fallbackCleanupRef.current = window.setTimeout(cleanupNode, cleanupDelayMs);
  node.onended = cleanupNode;
}

type RootFollowGrainCleanupRecord = {
  refs: RootFollowAudioNodeRegistryRefs;
  source: AudioScheduledSourceNode;
  nodes: AudioNode[];
  deadlineMs: number;
  cleaned: boolean;
};

type RootFollowGrainReaperState = {
  records: Map<AudioScheduledSourceNode, RootFollowGrainCleanupRecord>;
  timer: number | null;
};

const rootFollowGrainReapers = new WeakMap<object, RootFollowGrainReaperState>();

function rootFollowGrainClockMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function cleanupRootFollowGrainRecord(
  state: RootFollowGrainReaperState,
  record: RootFollowGrainCleanupRecord,
) {
  if (record.cleaned) return;
  record.cleaned = true;
  state.records.delete(record.source);
  for (const node of record.nodes) {
    record.refs.activeNodesRef.current.delete(node);
    try { node.disconnect(); } catch {}
  }
}

function armRootFollowGrainReaper(state: RootFollowGrainReaperState) {
  if (state.timer !== null || state.records.size === 0) return;
  // One low-rate fallback watcher replaces one timeout per grain. Normal cleanup
  // still happens immediately through AudioScheduledSourceNode.onended.
  state.timer = window.setTimeout(() => {
    state.timer = null;
    const now = rootFollowGrainClockMs();
    for (const record of state.records.values()) {
      if (record.deadlineMs <= now) cleanupRootFollowGrainRecord(state, record);
    }
    if (state.records.size > 0) armRootFollowGrainReaper(state);
  }, 220);
}

export function registerRootFollowScheduledGrain(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  source: AudioScheduledSourceNode;
  auxiliaries: readonly AudioNode[];
  cleanupDelayMs: number;
}) {
  const { refs, source, auxiliaries, cleanupDelayMs } = args;
  const nodes: AudioNode[] = [source, ...auxiliaries];
  for (const node of nodes) refs.activeNodesRef.current.add(node);

  const reaperKey = refs.activeNodesRef.current as unknown as object;
  let state = rootFollowGrainReapers.get(reaperKey);
  if (!state) {
    state = { records: new Map(), timer: null };
    rootFollowGrainReapers.set(reaperKey, state);
  }
  const record: RootFollowGrainCleanupRecord = {
    refs,
    source,
    nodes,
    deadlineMs: rootFollowGrainClockMs() + Math.max(0, cleanupDelayMs),
    cleaned: false,
  };
  state.records.set(source, record);
  source.onended = () => cleanupRootFollowGrainRecord(state!, record);
  armRootFollowGrainReaper(state);
}

export function registerRootFollowDirectAudioNode(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  node: AudioNode;
  cleanupDelayMs?: number;
}) {
  const { refs, node } = args;
  if (node instanceof AudioScheduledSourceNode) {
    registerRootFollowScheduledSourceNode({ refs, node });
    return;
  }
  if (
    node instanceof GainNode ||
    node instanceof StereoPannerNode ||
    node instanceof BiquadFilterNode
  ) {
    registerRootFollowTimedAudioNode({
      refs,
      node,
      cleanupDelayMs: args.cleanupDelayMs,
      defaultCleanupDelayMs: 2000,
      minCleanupDelayMs: 250,
    });
    return;
  }
  refs.activeNodesRef.current.add(node);
}

export function registerRootFollowFormantAudioNode(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  node: AudioNode;
  cleanupDelayMs?: number;
}) {
  const { refs, node } = args;
  if (node instanceof AudioScheduledSourceNode) {
    registerRootFollowScheduledSourceNode({ refs, node });
    return;
  }
  registerRootFollowTimedAudioNode({
    refs,
    node,
    cleanupDelayMs: args.cleanupDelayMs,
    defaultCleanupDelayMs: 2000,
    minCleanupDelayMs: 250,
  });
}

export function makeRootFollowMaterialAudioNodeRegistrar(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  getCleanupDelayMs: () => number;
}): (node: AudioNode) => void {
  const { refs, getCleanupDelayMs } = args;
  return (node: AudioNode) => {
    const cleanupDelayMs = getCleanupDelayMs();
    if (node instanceof AudioScheduledSourceNode) {
      registerRootFollowScheduledSourceNodeWithFallback({
        refs,
        node,
        cleanupDelayMs,
      });
      return;
    }
    registerRootFollowTimedAudioNode({
      refs,
      node,
      cleanupDelayMs,
      defaultCleanupDelayMs: cleanupDelayMs,
      minCleanupDelayMs: 0,
    });
  };
}

export function makeRootFollowMaterialGrainRegistrar(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  getCleanupDelayMs: () => number;
}): RootFollowGrainRegistrar {
  const { refs, getCleanupDelayMs } = args;
  return ({ source, auxiliaries, cleanupDelayMs }) => {
    registerRootFollowScheduledGrain({
      refs,
      source,
      auxiliaries,
      cleanupDelayMs: Number.isFinite(cleanupDelayMs ?? NaN)
        ? Number(cleanupDelayMs)
        : getCleanupDelayMs(),
    });
  };
}

export function registerRootFollowAudioNode(args: {
  refs: RootFollowAudioNodeRegistryRefs;
  node: AudioNode;
  cleanupDelayMs?: number;
}) {
  registerRootFollowDirectAudioNode(args);
}

export function makeRootFollowAudioNodeRegistrar(
  refs: RootFollowAudioNodeRegistryRefs,
): RootFollowAudioNodeRegistrar {
  return (nodeArgs) => registerRootFollowDirectAudioNode({ refs, ...nodeArgs });
}
