import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

async function loadPolicy() {
  const result = await build({
    stdin: {
      contents: `export { rootFollowVoiceEngineLeavesMaterialOwnershipAvailable } from './src/features/xensonar/rootFollow/rootFollowLaneOwnershipPolicy';`,
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const policy = await loadPolicy();
assert.equal(typeof policy.rootFollowVoiceEngineLeavesMaterialOwnershipAvailable, 'function', 'R13 material ownership policy helper must exist');

for (const mode of [undefined, 'legacy', 'shadow-plan', 'main-thread-pool', 'worklet-shadow', 'worklet-direct-pilot']) {
  assert.equal(
    policy.rootFollowVoiceEngineLeavesMaterialOwnershipAvailable(mode),
    true,
    `${String(mode)} is a voice/synth choice and must not disable Raw Resident material ownership`,
  );
}

for (const mode of [
  'worklet-granular-shadow',
  'worklet-buffer-shadow',
  'worklet-granular-pilot',
  'worklet-stable-lane-pilot',
  'worklet-stable-lane-primary-audition',
  'worklet-granular-primary-candidate',
]) {
  assert.equal(
    policy.rootFollowVoiceEngineLeavesMaterialOwnershipAvailable(mode),
    false,
    `${mode} explicitly exercises a material-renderer path and must keep Raw Resident out of the way`,
  );
}

const renderer = fs.readFileSync('src/features/xensonar/rootFollow/rootFollowMaterialRenderer.ts', 'utf8');
assert.match(renderer, /rootFollowVoiceEngineLeavesMaterialOwnershipAvailable\(/, 'material renderer must use the ownership-axis policy');
assert.doesNotMatch(
  renderer,
  /voiceEngineMode\s*===\s*['"]shadow-plan['"]/,
  'Raw Resident eligibility must not be tied to the historical shadow-plan experiment flag',
);

console.log(JSON.stringify({
  pass: true,
  scope: 'R13 material ownership axis: voice-engine choice no longer accidentally disables Raw Resident',
}, null, 2));
