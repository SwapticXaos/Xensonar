#!/usr/bin/env node
import fs from 'node:fs';

const read = (p) => fs.readFileSync(p, 'utf8');
const asset = read('src/features/xensonar/implant/xnc/nativeRflAssetHandoff.ts');
const bridge = read('src/features/xensonar/rootFollow/useNativeResidentRootFollowOwnerBridge.ts');
const renderer = read('src/features/xensonar/rootFollow/rootFollowMaterialRenderer.ts');
const supervisor = read('native/r3b/audiohost-supervisor.mjs');
const core = read('native/r3b/xnc_core.c');
const rfl = read('native/r3b/xnc_rfl.c');

const checks = {
  programKeyCarriesLoopAndDuration:
    asset.includes('loopStartSec: number') &&
    asset.includes('loopEndSec: number') &&
    asset.includes('desiredLoopDurationSec: number') &&
    asset.includes('`${start.toFixed(6)}:${end.toFixed(6)}:${desired.toFixed(6)}`'),
  assetIsSelectedUiLoop:
    asset.includes('src.start(0, normalized.loopStartSec, normalized.sourceDurationSec)'),
  transportRateDerivedFromMusicalDuration:
    asset.includes('sourceDurationSec / desiredLoopDurationSec') &&
    asset.includes("'X-Xensonar-Rfl-Transport-Rate':String(normalized.transportRate)"),
  exactProgramHandoffBeforeOwnership:
    bridge.includes('handoffReadyProgramKeyRef.current !== programKey') &&
    bridge.includes('if (!owner.lastDiagnostic?.rflOwned)') &&
    bridge.indexOf('handoffReadyProgramKeyRef.current !== programKey') < bridge.indexOf('if (!owner.lastDiagnostic?.rflOwned)'),
  residentPathParityGate:
    renderer.includes("granularSettings.qualityMode === 'base'") && renderer.includes('!impulseRasterWindow'),
  residentStateBeforeBrowserPlan:
    renderer.indexOf('const residentResult = await tryNativeRootFollowResidentState({') >= 0 &&
    renderer.indexOf('const residentResult = await tryNativeRootFollowResidentState({') < renderer.indexOf('const windowPlan = buildRootFollowMaterialWindowRenderPlan({'),
  browserPlannerBypassedOnOwned:
    renderer.includes('if (residentResult.owned) {') &&
    renderer.indexOf('if (residentResult.owned) {') < renderer.indexOf('const windowPlan = buildRootFollowMaterialWindowRenderPlan({'),
  supervisorPassesTransportRate:
    supervisor.includes("'--rfl-transport-rate',String(program?.transportRate??1)") &&
    supervisor.includes("req.headers['x-xensonar-rfl-transport-rate']"),
  nativeConfigCarriesTransportRate:
    core.includes('.transport_rate = cfg->rfl_transport_rate > 0 ? cfg->rfl_transport_rate : 1.0f'),
  transportAndPitchSeparated:
    rfl.includes('transport_at_onset = r->anchor_source_frame + ((double)onset_frame - r->anchor_out_frame) * transport_rate') &&
    rfl.includes('const double rate = r->smooth_rate;') &&
    rfl.includes('half * transport_rate - half * rate'),
};

const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
console.log(JSON.stringify({ pass: failed.length === 0, checks, failed }, null, 2));
if (failed.length) process.exit(1);
