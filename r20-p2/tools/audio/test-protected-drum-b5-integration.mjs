#!/usr/bin/env node
import fs from 'node:fs';
import crypto from 'node:crypto';

const read = (p) => fs.readFileSync(p, 'utf8');
const app = read('src/App.tsx');
const hook = read('src/features/xensonar/groove/useProtectedDrumB5Diagnostic.ts');
const generated = read('src/features/xensonar/groove/protectedDrumB5WorkletProcessorSource.generated.ts');
const core = read('src/features/xensonar/groove/protectedDrumCore.ts');
const failures = [];
const expect = (ok, message) => { if (!ok) failures.push(message); };

expect(app.includes('useProtectedDrumB5Diagnostic'), 'App must mount B5 diagnostic hook');
expect(app.includes('() => protectedDrumB5.ownsBeatRef.current'), 'Legacy drum suppression must read B5 ownership ref');
expect(!hook.includes('ctx.destination'), 'B5 hook must not create a second direct destination owner');
expect(hook.includes("mode === 'master'\n        ? ensureDrumMixBusRuntime"), 'B5-B must route through rhythm LiveMaster input');
expect(hook.includes('liveMasterBusRuntimeRefs.finalOutputTrimRef.current'), 'B5-A must bypass LiveMaster into existing output trim');
expect(hook.includes("if (event.data.kind === 'started')"), 'B5 ownership must arm only after Worklet started acknowledgement');
expect(hook.includes('ownsBeatRef.current = true'), 'B5 must explicitly claim beat only after start');
expect(hook.includes('unsupported-rhythmforge'), 'B5 first physical gate must explicitly reject unsupported RhythmForge instead of silently changing music');
expect(hook.includes("path.includes('b5_direct')"), 'B5-A filename activation missing');
expect(hook.includes("path.includes('b5_master')"), 'B5-B filename activation missing');
expect(hook.includes('Math.ceil(minStartSec / cycleSec) * cycleSec'), 'B5 must align start to a full drum cycle boundary');
expect(generated.includes("registerProcessor('xensonar-protected-drum-b5'"), 'Generated B5 Worklet processor missing');
expect(generated.includes('startAtFrame'), 'Generated B5 Worklet must own frame-aligned start');
expect(!generated.includes('setTimeout('), 'B5 Worklet processor must not use JS timers');

const hash = crypto.createHash('sha256').update(core).digest('hex');
expect(generated.includes(hash), 'Generated B5 Worklet core hash is stale relative to protectedDrumCore.ts');

const out = {
  ok: failures.length === 0,
  contract: 'B-DRUM/B5 integration',
  directRoute: 'ProtectedDrum -> finalOutputTrim -> destination (LiveMaster/clipper/limiter bypass)',
  masterRoute: 'ProtectedDrum -> rhythm LiveMaster input -> normal master chain -> finalOutputTrim -> destination',
  legacySuppression: 'only after worklet started acknowledgement',
  normalProductDefaultChanged: false,
  rhythmForgeFirstGate: 'explicitly unsupported; legacy remains owner',
  failures,
};
console.log(JSON.stringify(out, null, 2));
if (!out.ok) process.exit(1);
