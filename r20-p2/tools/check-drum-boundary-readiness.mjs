#!/usr/bin/env node
// Static readiness gates for the proposed boundary  ResolvedDrumProgram -> isolated ProtectedDrumEngine.
//
//   node check-drum-boundary-readiness.mjs <src dir> [--strict]
//
// Gate kinds
//   REQUIRED      must be PASS for the resolve-once step (exit 1 otherwise)
//   INVARIANT     existing behaviour any later step must keep (exit 1 if it regresses)
//   PRECONDITION  must become PASS BEFORE an isolated engine is introduced. Reported OPEN; with --strict they fail.
//   SHARED-DOMAIN informational: a failure domain / semantic the engine boundary would have to define.
//
// Heuristic, text-based, intentionally dumb: every gate prints WHAT it looked at, so a reviewer can disagree with the
// rule instead of with prose.
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(process.argv[2] || 'src');
const STRICT = process.argv.includes('--strict');
const rd = (rel) => { try { return fs.readFileSync(path.join(SRC, rel), 'utf8'); } catch { return null; } };
const X = 'features/xensonar/';

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p, out); }
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
};

const results = [];
const gate = (kind, id, status, evidence) => results.push({ kind, id, status, evidence });

// ---------------- REQUIRED (resolve-once step) ----------------
{
  const helpers = rd(X + 'groove/groovePlaybackHelpers.ts');
  const n = helpers ? (helpers.match(/\bcreateDrumProgram\(/g) || []).length : -1;
  gate('REQUIRED', 'no-per-step-program-rebuild', n === 0 ? 'PASS' : 'FAIL',
    helpers ? `groovePlaybackHelpers.ts contains ${n} direct createDrumProgram( call(s); the exported-config step must go through the resolver` : 'groovePlaybackHelpers.ts missing');

  const cache = rd(X + 'groove/drumProgramResolveCache.ts');
  const keyed = !!cache && /new WeakMap<DrumConfigEntry/.test(cache) && /immutable/i.test(cache);
  gate('REQUIRED', 'resolver-keyed-by-entry-identity-with-stated-contract', keyed ? 'PASS' : 'FAIL',
    cache ? 'WeakMap<DrumConfigEntry,...> present and immutability contract documented in-file' : 'drumProgramResolveCache.ts missing');

  // heuristic scan for in-place mutation of config entries
  const hits = [];
  const re = /\b(entry|config|drumConfig|selectedExportedDrumConfig|exportedEntry)\.(laneSteps|laneSettings|stepPrograms|laneOrder|segmentMarkers|bars|stepCount|drumKit)\b(\[[^\]]*\])?\s*=(?!=)/;
  for (const f of walk(SRC)) {
    const rel = path.relative(SRC, f).replace(/\\/g, '/');
    if (/__tests__|drumConfigLibrary\.ts$/.test(rel)) continue;     // normalizeEntry/clone build NEW objects there
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (re.test(line) && !/^\s*(\/\/|\*)/.test(line)) hits.push(`${rel}:${i + 1}`); });
  }
  gate('REQUIRED', 'no-in-place-mutation-of-drum-config-entries', hits.length === 0 ? 'PASS' : 'FAIL',
    hits.length ? `possible in-place mutation: ${hits.slice(0, 5).join(', ')}` : 'no assignment to entry.laneSteps/laneSettings/stepPrograms/... found outside drumConfigLibrary normalize/clone');
}

// ---------------- INVARIANTS ----------------
{
  const lane = rd(X + 'audio/stableRhythmLane.ts') || '';
  const m = lane.match(/export function executeStableRhythmLaneStepPlan[\s\S]*?\n}\n/);
  const body = m ? m[0] : '';
  const iso = /for \(const action of actions\)\s*{\s*try\s*{/.test(body) && /scheduleDrumStep/.test(body) && /scheduleBassStep/.test(body) && /applyMyzelStep/.test(body);
  gate('INVARIANT', 'per-action-fault-isolation-in-step-plan', iso ? 'PASS' : 'FAIL',
    'executeStableRhythmLaneStepPlan wraps metronome/drum/bass/myzel actions individually in try/catch (a drum fault cannot stop bass/myzel in the same tick)');

  const loop = rd(X + 'input/appStableRhythmLaneSchedulerLoopProbe.ts') || '';
  const stale = /if \(stationaryPlan\.stale\)\s*{[\s\S]*?continue;/.test(loop);
  gate('INVARIANT', 'stale-step-is-local-loss-no-catchup', stale ? 'PASS' : 'FAIL',
    'scheduler loop skips stale steps without scheduling them (no replay / no catch-up)');

  const eff = rd(X + 'input/useAppStableRhythmLaneSchedulerEffectProbe.ts') || '';
  const bus = rd(X + 'audio/liveMasterBusRuntimeBoundary.ts') || '';
  const onRhythm = /createDrumMachine\(audioCtx,\s*args\.ensureDrumMixBus\(audioCtx\)\)/.test(eff) && /drumMixBusRef\.current\s*=\s*liveMaster\.inputs\.rhythm/.test(bus);
  gate('INVARIANT', 'drum-output-stays-on-rhythm-role-bus', onRhythm ? 'PASS' : 'FAIL',
    'DrumMachine output = ensureDrumMixBus = liveMaster.inputs.rhythm (recording taxonomy and role routing depend on it)');

  const runner = rd(X + 'input/appStableRhythmLaneStepExecutionRunnerProbe.ts') || '';
  const seam = /scheduleDrumStep:\s*\(\)\s*=>\s*{\s*if \(args\.suppressLegacyDrumWhenStableMusicLaneBeatRunning === true\) return;/.test(runner);
  gate('INVARIANT', 'legacy-drum-suppression-seam-present', seam ? 'PASS' : 'FAIL',
    'step runner can already suppress the legacy drum step when an alternative beat engine runs');
}

// ---------------- PRECONDITIONS (engine boundary) ----------------
{
  const eff = rd(X + 'input/useAppStableRhythmLaneSchedulerEffectProbe.ts') || '';
  const at = eff.indexOf('createDrumMachine(');
  let coupled = false, dep = '';
  if (at >= 0) {
    const start = eff.lastIndexOf('useEffect(', at);
    const depsAt = eff.indexOf('}, [', at);
    const depsEnd = eff.indexOf(']);', depsAt);
    dep = depsAt >= 0 ? eff.slice(depsAt, depsEnd) : '';
    coupled = start >= 0 && /myzel/i.test(dep);
  }
  gate('PRECONDITION', 'engine-lifecycle-independent-of-scheduler-effect', coupled ? 'OPEN' : 'PASS',
    coupled ? `createDrumMachine() is constructed INSIDE the scheduler effect whose deps include ${[...new Set(dep.match(/myzel[A-Za-z0-9.]*/gi) || [])].length} Myzel values + selectedExportedDrumConfig: any such change rebuilds scheduler AND drum engine (hat choke state + noise buffer reset)`
      : 'DrumMachine lifecycle is not tied to Myzel/config deps');

  const app = rd('App.tsx') || '';
  const stub = /readStableMusicLaneBeatWorkletOnly\s*=\s*useCallback\(\s*\(\)\s*=>\s*false/.test(app);
  gate('PRECONDITION', 'beat-engine-seam-is-wired-not-a-constant-false-stub', stub ? 'OPEN' : 'PASS',
    stub ? 'App.tsx: readStableMusicLaneBeatWorkletOnly is `() => false` (seam exists, no engine behind it)' : 'seam resolves from lifecycle state');

  const hasExec = walk(SRC).some((f) => /\bDrumExecutor\b/.test(fs.readFileSync(f, 'utf8')));
  gate('PRECONDITION', 'drum-executor-resolved-by-lifecycle-before-the-step (P3 analogue)', hasExec ? 'PASS' : 'OPEN',
    hasExec ? 'DrumExecutor type found' : 'no DrumExecutor selection; WaveStarter has WaveStarterNormalDirectExecutor (single executor, local loss, no replay)');

  const runner = rd(X + 'input/appStableRhythmLaneDrumStepRunnerProbe.ts') || '';
  const kinds = ['exported', 'rhythmforge', 'classic'].filter((k) => new RegExp(`case '${k}'`).test(runner));
  const resolverUsers = walk(SRC).filter((f) => /exportedDrumProgramResolver/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(SRC, f).replace(/\\/g, '/'));
  gate('PRECONDITION', 'program-union-covers-all-drum-sources', kinds.length === 3 && resolverUsers.length <= 2 ? 'OPEN' : 'PASS',
    `step runner has ${kinds.length} program sources (${kinds.join(', ')}); the resolved value covers only 'exported'. 'rhythmforge' is generated per bar from Myzel groove state + a seed shared with bass; 'classic' goes through drumMachine.schedulePattern`);
}

// ---------------- SHARED-DOMAIN (information the boundary must define) ----------------
{
  const dm = rd('features/resonance/drumMachine.ts') || '';
  gate('SHARED-DOMAIN', 'hat-choke-state-is-per-engine-instance', /let activeHatOpenGain/.test(dm) ? 'INFO' : 'PASS',
    'activeHatOpenGain lives in the createDrumMachine closure: an engine split by program source or an engine rebuild breaks hat_open <- hat_closed choking');

  const unmetered = !/canAdmit|transientRuntime|recordAudioPressure|beginTransientEvent/.test(dm);
  gate('SHARED-DOMAIN', 'drum-voices-are-unmetered', unmetered ? 'INFO' : 'PASS',
    'DrumMachine has no transient admission / pressure accounting: "protected" needs an explicit overload policy (against what? who yields?)');

  const rfl = rd(X + 'rootFollow/rootFollowMaterialRenderPlan.ts') || '';
  const contract = rd(X + 'audio/liveMasterBusContract.ts') || '';
  const shared = /masterRole:\s*'rhythm'/.test(rfl) && /role !== ["']rhythm["']/.test(contract);
  gate('SHARED-DOMAIN', 'rhythm-role-shared-with-root-follow-and-defines-no-drum-recording', shared ? 'INFO' : 'PASS',
    "RFL material routes to masterRole 'rhythm'; isNoDrumRecordingRole(role) is `role !== 'rhythm'` => a private drum bus changes either the 'without drums' take or RFL's membership in it");

  const loop = rd(X + 'input/appStableRhythmLaneSchedulerLoopProbe.ts') || '';
  gate('SHARED-DOMAIN', 'one-tick-one-step-grid-drives-drums-bass-myzel-metronome', /nextAbsoluteStep \* stepMs|nextStep \* stepMs/.test(loop) ? 'INFO' : 'PASS',
    'time = absoluteStep * stepDurationSec from one stationary grid (App-owned nextAbsoluteStep); an isolated engine needs an explicit tempo/swing/epoch contract');
}

// ---------------- report ----------------
const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
console.log(`src: ${SRC}\n`);
for (const r of results) console.log(`${pad(r.status, 5)} ${pad(r.kind, 13)} ${r.id}\n      ${r.evidence}`);
const failedRequired = results.filter((r) => (r.kind === 'REQUIRED' || r.kind === 'INVARIANT') && r.status === 'FAIL');
const open = results.filter((r) => r.kind === 'PRECONDITION' && r.status === 'OPEN');
console.log(`\nREQUIRED/INVARIANT failures: ${failedRequired.length}   open preconditions: ${open.length}   shared domains: ${results.filter((r) => r.kind === 'SHARED-DOMAIN' && r.status === 'INFO').length}`);
process.exit(failedRequired.length || (STRICT && open.length) ? 1 : 0);
