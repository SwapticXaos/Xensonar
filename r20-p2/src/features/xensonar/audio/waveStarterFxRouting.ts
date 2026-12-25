import { usableFxRoute } from './fxRouteActivity';
export type EnsureWaveStarterFxRoutesArgs = {
  ctx: AudioContext;
  essentialWaveOnly: boolean;
  enterHoldPsyFxEnabled: boolean;
  enterHoldActive: boolean;
  ensureCollectiveMemoryFx: (ctx: AudioContext) => void;
  ensurePsychedelicSpiralDevice: (ctx: AudioContext) => void;
  ensureTransientDriveDevice: (ctx: AudioContext) => void;
  ensureEnterHoldPsyFxDevice: (ctx: AudioContext) => void;
  ensureSchwarmdeuterDevice: (ctx: AudioContext) => void;
  ensureMyzelPostFxRouter: (ctx: AudioContext) => void;
};

export function ensureWaveStarterFxRoutes(args: EnsureWaveStarterFxRoutesArgs): void {
  if (args.essentialWaveOnly) return;
  args.ensureCollectiveMemoryFx(args.ctx);
  args.ensurePsychedelicSpiralDevice(args.ctx);
  args.ensureTransientDriveDevice(args.ctx);
  if (args.enterHoldPsyFxEnabled && args.enterHoldActive) args.ensureEnterHoldPsyFxDevice(args.ctx);
  args.ensureSchwarmdeuterDevice(args.ctx);
  args.ensureMyzelPostFxRouter(args.ctx);
}

export type BuildWaveStarterAuxTargetsArgs = {
  ctx: AudioContext;
  essentialWaveOnly: boolean;
  transientDriveWaves: AudioNode | null | undefined;
  psychedelicSpiralWaves: AudioNode | null | undefined;
  collectiveMemoryWaves: AudioNode | null | undefined;
  enterHoldPsyFxWaves: AudioNode | null | undefined;
  enterHoldPsyFxEnabled: boolean;
  enterHoldActive: boolean;
  schwarmdeuterWaves: AudioNode | null | undefined;
  myzelPostFxWaves: AudioNode | null | undefined;
};

export type WaveStarterAuxRouteCatalog = {
  /** Compact, ordered targets matching the legacy Boolean-filtered route order. */
  targets: AudioNode[];
  /** prefixes[n] is the exact first-n target route and is stable until topology changes. */
  prefixes: AudioNode[][];
};

type WaveStarterAuxRouteCatalogEntry = {
  essentialWaveOnly: boolean;
  enterHoldPsyFxEnabled: boolean;
  enterHoldActive: boolean;
  transientDriveWaves: AudioNode | null | undefined;
  psychedelicSpiralWaves: AudioNode | null | undefined;
  collectiveMemoryWaves: AudioNode | null | undefined;
  enterHoldPsyFxWaves: AudioNode | null | undefined;
  schwarmdeuterWaves: AudioNode | null | undefined;
  myzelPostFxWaves: AudioNode | null | undefined;
  catalog: WaveStarterAuxRouteCatalog;
};

const activeRoute = (node: AudioNode | null | undefined) => usableFxRoute(node) ? node : null;

const waveStarterAuxRouteCatalogByContext = new WeakMap<AudioContext, WaveStarterAuxRouteCatalogEntry>();

function matchesWaveStarterAuxRouteCatalogEntry(
  entry: WaveStarterAuxRouteCatalogEntry,
  args: BuildWaveStarterAuxTargetsArgs,
): boolean {
  return entry.essentialWaveOnly === args.essentialWaveOnly
    && entry.enterHoldPsyFxEnabled === args.enterHoldPsyFxEnabled
    && entry.enterHoldActive === args.enterHoldActive
    && entry.transientDriveWaves === activeRoute(args.transientDriveWaves)
    && entry.psychedelicSpiralWaves === activeRoute(args.psychedelicSpiralWaves)
    && entry.collectiveMemoryWaves === activeRoute(args.collectiveMemoryWaves)
    && entry.enterHoldPsyFxWaves === activeRoute(args.enterHoldPsyFxWaves)
    && entry.schwarmdeuterWaves === activeRoute(args.schwarmdeuterWaves)
    && entry.myzelPostFxWaves === activeRoute(args.myzelPostFxWaves);
}

export function buildWaveStarterAuxRouteCatalog(args: BuildWaveStarterAuxTargetsArgs): WaveStarterAuxRouteCatalog {
  const cached = waveStarterAuxRouteCatalogByContext.get(args.ctx);
  if (cached && matchesWaveStarterAuxRouteCatalogEntry(cached, args)) return cached.catalog;

  const targets = args.essentialWaveOnly
    ? []
    : [
        args.transientDriveWaves,
        args.psychedelicSpiralWaves,
        args.collectiveMemoryWaves,
        args.enterHoldPsyFxEnabled && args.enterHoldActive ? args.enterHoldPsyFxWaves : null,
        args.schwarmdeuterWaves,
        args.myzelPostFxWaves,
      ].filter(usableFxRoute) as AudioNode[];
  const prefixes: AudioNode[][] = new Array(targets.length + 1);
  prefixes[0] = [];
  for (let length = 1; length <= targets.length; length += 1) {
    prefixes[length] = targets.slice(0, length);
  }
  const catalog = { targets, prefixes };
  waveStarterAuxRouteCatalogByContext.set(args.ctx, {
    essentialWaveOnly: args.essentialWaveOnly,
    enterHoldPsyFxEnabled: args.enterHoldPsyFxEnabled,
    enterHoldActive: args.enterHoldActive,
    transientDriveWaves: activeRoute(args.transientDriveWaves),
    psychedelicSpiralWaves: activeRoute(args.psychedelicSpiralWaves),
    collectiveMemoryWaves: activeRoute(args.collectiveMemoryWaves),
    enterHoldPsyFxWaves: activeRoute(args.enterHoldPsyFxWaves),
    schwarmdeuterWaves: activeRoute(args.schwarmdeuterWaves),
    myzelPostFxWaves: activeRoute(args.myzelPostFxWaves),
    catalog,
  });
  return catalog;
}

export function buildWaveStarterAuxTargets(args: BuildWaveStarterAuxTargetsArgs): AudioNode[] {
  return buildWaveStarterAuxRouteCatalog(args).targets;
}
