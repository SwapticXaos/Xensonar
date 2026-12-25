import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

async function load(relative) {
  const file = path.resolve(relative);
  const out = await build({entryPoints:[file], bundle:true, write:false, format:'cjs', platform:'node'});
  const module={exports:{}};
  new Function('module','exports','require',out.outputFiles[0].text)(module,module.exports,require);
  return module.exports;
}

const policies = await load('src/features/xensonar/performanceCrisis/performanceCrisisRuntimePolicies.ts');
const pool = await load('src/features/xensonar/rootFollow/rootFollowVoicePoolShadowRuntime.ts');
const ownership = await load('src/features/xensonar/rootFollow/rootFollowLaneOwnershipPolicy.ts');

const balanced = policies.resolvePerformanceCrisisRuntimePolicy({stylePresetId:'balanced'});
assert.equal(balanced.rootFollow.voiceEngineMode,'legacy','normal balanced runtime must not run a diagnostic shadow engine by default');
const explicitShadow = policies.resolvePerformanceCrisisRuntimePolicy({stylePresetId:'balanced',rootFollowVoiceEngineMode:'shadow-plan'});
assert.equal(explicitShadow.rootFollow.voiceEngineMode,'shadow-plan','explicit shadow-plan remains available as an opt-in diagnostic mode');

assert.equal(pool.rootFollowVoiceEngineNeedsShadowEvents('legacy'),false,'legacy audible path must not build shadow event arrays');
assert.equal(pool.rootFollowVoiceEngineNeedsShadowEvents('shadow-plan'),true,'explicit shadow-plan still builds its comparison plan');
assert.equal(ownership.rootFollowVoiceEngineNeedsWorkletHealth('legacy'),false,'legacy path must not inspect worklet health');
assert.equal(ownership.rootFollowVoiceEngineNeedsWorkletHealth('shadow-plan'),false,'shadow-plan has no active worklet and must not inspect worklet health');
assert.equal(ownership.rootFollowVoiceEngineNeedsWorkletHealth('worklet-stable-lane-pilot'),true,'active stable lane still needs health/ownership evidence');

const events=[{id:'a'},{id:'b'}];
const activeSynthVoices={
  size: 7,
  forEach(){ throw new Error('legacy fast path must not scan active synth voices'); },
};
const shadowEvents=new Proxy([],{
  get(target,prop,receiver){
    if(prop === Symbol.iterator || prop === 'length') throw new Error('legacy fast path must not inspect shadow events');
    return Reflect.get(target,prop,receiver);
  }
});
const legacy = pool.applyRootFollowMainThreadVoicePoolAdmission({
  mode:'legacy',now:1,activeSynthVoices,events,shadowEvents,
  crisisEnvelope:{densityScale:1,staleWindowMs:96,sourcePresetId:'balanced'},maxPoolSize:48,
});
assert.equal(legacy.eventsToSchedule,events,'legacy pass-through must preserve the exact event list identity');
assert.equal(legacy.summary.mode,'legacy');
assert.equal(legacy.summary.scheduledVoiceCount,2);
assert.equal(legacy.summary.existingVoiceCount,7);

console.log(JSON.stringify({pass:true,defaultMode:balanced.rootFollow.voiceEngineMode,legacyEventIdentity:true,explicitShadowPreserved:true},null,2));
