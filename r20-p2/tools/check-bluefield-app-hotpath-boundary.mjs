#!/usr/bin/env node
import fs from 'node:fs';
const app = fs.readFileSync('src/App.tsx','utf8');
const owner = fs.readFileSync('src/features/xensonar/bluefield/waveStarterImmediateOwnerBoundary.ts','utf8');
const rfl = fs.readFileSync('src/features/xensonar/bluefield/useAppRootFollowPerformanceBoundary.ts','utf8');
const failures=[];
const need=(ok,msg)=>{if(!ok) failures.push(msg)};
need(app.includes('routeWaveStarterImmediateOwner'), 'App must call extracted immediate-owner boundary');
need(!app.includes("const selection = resolveWaveStarterPlaybackSelection("), 'App must not own direct preset routing');
need(!app.includes('const xncResult = xnc.playerAction(action)'), 'App must not own native player admission');
need(!app.includes('useRootFollowPlaybackRuntimeBoundary({'), 'App must not own RFL playback hook call');
need(!app.includes('primeRootFollowWorkletLiveness({'), 'App must not own RFL worklet prime');
need(app.includes('resolveWaveStarterNormalDirectExecutor'), 'App must resolve one normal Direct executor at lifecycle/control-plane time');
need(owner.includes("const executor = args.executor") && owner.includes("if (executor === 'legacy') return 'fallthrough'"), 'immediate-owner boundary must consume the lifecycle-selected executor');
need(owner.includes('selected executor\'s local rejection is a local loss') && owner.includes("return 'owned';"), 'local-loss no-replay semantics must remain explicit');
need(rfl.includes('useRootFollowPlaybackRuntimeBoundary({'), 'RFL boundary must retain real runtime hook');
need(rfl.includes('primeRootFollowWorkletLiveness({'), 'RFL boundary must retain liveness prime');
need(app.includes('!XENSONAR_BLUEFIELD_CONTROL_PLANE_MODE'), 'Bluefield mode must suppress App HUD setState without suppressing audio/root refs');
if(failures.length){console.error('[bluefield-app-hotpath-boundary] FAILED'); failures.forEach(x=>console.error('- '+x)); process.exit(1)}
console.log('[bluefield-app-hotpath-boundary] PASS');
