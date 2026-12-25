#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync('src/App.tsx', 'utf8');
const selection = fs.readFileSync('src/features/xensonar/bluefield/waveStarterDirectExecutorSelection.ts', 'utf8');
const fullOwner = fs.readFileSync('src/features/xensonar/implant/xnc/useNativeFullOwnerAudition.ts', 'utf8');
const xrgHook = fs.readFileSync('src/features/xensonar/implant/xrg/useXrgGovernor.ts', 'utf8');
const browserHook = fs.readFileSync('src/features/xensonar/browserImplant/useBrowserWaveStarterImplant.ts', 'utf8');

assert(selection.includes("return 'browser-c11';"), 'normal Direct product default stays C11');
assert(app.includes("enabled: waveStarterNormalDirectExecutorPreference === 'xrg' && nativePlayerOwner.state !== 'open'"), 'XRG role ingress must be explicit-lab-only');
assert(app.includes("selectedForNormalDirect: waveStarterNormalDirectExecutorPreference === 'browser-c11'"), 'non-selected Browser C11 Direct renderer must stay asleep');
assert(browserHook.includes('locationEnabled && args.selectedForNormalDirect !== false'), 'Browser C11 lifecycle must honor Direct executor selection');
assert(!app.includes("useXrgGovernor({ audioCtx, liveMasteringRef, enabled: nativePlayerOwner.state !== 'open' })"), 'old automatic XRG fallback must stay removed');
assert(fullOwner.includes("get('xncFullOwner') === '1'"), 'Native Full Owner remains explicit opt-in only');
assert(fullOwner.includes('It is not a hidden production switch'), 'Full Owner intent remains explicit');
assert(xrgHook.includes("(['main', 'drone', 'rhythm', 'space'] as const)"), 'four-role XRG lab topology is preserved for explicit experiments');

console.log(JSON.stringify({
  pass: true,
  productDefaultDirect: 'browser-c11',
  xrgRoleIngress: 'explicit-lab-only',
  fullOwner: 'explicit-opt-in',
  normalFourStemTakeover: false,
}));
