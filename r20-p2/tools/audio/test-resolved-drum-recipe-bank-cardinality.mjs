import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repo = process.cwd();
const out = mkdtempSync(join(tmpdir(), 'xensonar-resolved-drum-'));
const tscJs = resolve(repo, 'node_modules/typescript/lib/tsc.js');
const compileArgs = [
  'src/features/xensonar/groove/resolvedDrumProgram.ts',
  'src/features/xensonar/groove/groovePlaybackHelpers.ts',
  'src/features/resonance/drumRenderRecipe.ts',
  'src/features/xensonar/groove/resolvedDrumRenderRecipe.ts',
  '--module', 'commonjs', '--target', 'es2020', '--moduleResolution', 'node',
  '--outDir', out, '--rootDir', 'src', '--skipLibCheck', '--esModuleInterop',
  '--noEmitOnError', 'false', '--lib', 'ES2020,DOM',
];
try {
  if (existsSync(tscJs)) execFileSync(process.execPath, [tscJs, ...compileArgs], { cwd: repo, stdio: 'pipe' });
  else execFileSync('tsc', compileArgs, { cwd: repo, stdio: 'pipe' });
  writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}\n');

  const require = createRequire(import.meta.url);
  const resolved = require(join(out, 'features/xensonar/groove/resolvedDrumProgram.js'));
  const groove = require(join(out, 'features/xensonar/groove/groovePlaybackHelpers.js'));
  const patternMachine = require(join(out, 'features/xensonar/drumPatternMachine.js'));
  const drumGrid = require(join(out, 'features/xensonar/drumGrid.js'));
  const rhythmforge = require(join(out, 'features/resonance/rhythmforge/patterns.js'));
  const drumMachine = require(join(out, 'features/resonance/drumMachine.js'));
  const recipeApi = require(join(out, 'features/resonance/drumRenderRecipe.js'));
  const recipeAdapter = require(join(out, 'features/xensonar/groove/resolvedDrumRenderRecipe.js'));
  const pcmBodies = new Map();
  let resolvedEventCount = 0;
  const collectPcmBodies = (program) => {
    for (const event of program.events) {
      const recipe = recipeAdapter.resolveDrumEventRenderRecipe(event);
      resolvedEventCount += 1;
      if (!pcmBodies.has(recipe.pcmBodyKey)) pcmBodies.set(recipe.pcmBodyKey, recipe);
    }
  };

  const EPS = 1e-9;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const style = (s = {}) => ({
    edge: clamp(s.edge ?? drumMachine.DEFAULT_DRUM_STYLE.edge, 0, 1),
    softness: clamp(s.softness ?? drumMachine.DEFAULT_DRUM_STYLE.softness, 0, 1),
    air: clamp(s.air ?? drumMachine.DEFAULT_DRUM_STYLE.air, 0, 1),
    snap: clamp(s.snap ?? drumMachine.DEFAULT_DRUM_STYLE.snap, 0, 1),
    swing: clamp(s.swing ?? drumMachine.DEFAULT_DRUM_STYLE.swing, 0, 1),
    pan: clamp(s.pan ?? drumMachine.DEFAULT_DRUM_STYLE.pan, -1, 1),
    decayScale: clamp(s.decayScale ?? drumMachine.DEFAULT_DRUM_STYLE.decayScale, 0.25, 2),
    chokeGroup: s.chokeGroup === 'hat' ? 'hat' : 'none',
  });
  const laneFromVoice = (voice) => voice === 'hat_closed' ? 'hatClosed' : voice === 'hat_open' ? 'hatOpen' : voice;
  const kitFor = (lane, globalKit, overrides) => overrides?.[lane] ?? globalKit;

  const canonical = (events) => events
    .map((e) => ({
      voice: e.voice,
      offsetSec: e.offsetSec ?? e.time,
      level: clamp(e.level, 0, 1.5),
      kit: e.kit,
      style: style(e.style),
    }))
    .filter((e) => e.level > 0.0001)
    .sort((a, b) => a.offsetSec - b.offsetSec || a.voice.localeCompare(b.voice) || a.kit.localeCompare(b.kit) || a.level - b.level);

  const assertNear = (a, b, label) => {
    assert.equal(a.length, b.length, `${label}: event count`);
    for (let i = 0; i < a.length; i += 1) {
      const x = a[i]; const y = b[i];
      assert.equal(x.voice, y.voice, `${label}[${i}] voice`);
      assert.equal(x.kit, y.kit, `${label}[${i}] kit`);
      assert.ok(Math.abs(x.offsetSec - y.offsetSec) <= EPS, `${label}[${i}] time ${x.offsetSec} != ${y.offsetSec}`);
      assert.ok(Math.abs(x.level - y.level) <= EPS, `${label}[${i}] level ${x.level} != ${y.level}`);
      for (const key of ['edge','softness','air','snap','swing','pan','decayScale']) {
        assert.ok(Math.abs(x.style[key] - y.style[key]) <= EPS, `${label}[${i}] style.${key}`);
      }
      assert.equal(x.style.chokeGroup, y.style.chokeGroup, `${label}[${i}] chokeGroup`);
    }
  };

  const styles = [
    { ...drumMachine.DEFAULT_DRUM_STYLE },
    { edge: 0.91, softness: 0.17, air: 0.82, snap: 0.73, swing: 0.66, pan: -0.21, decayScale: 1.34, chokeGroup: 'hat' },
  ];
  const laneOverrides = { kick: 'glass_metal', hatOpen: 'neon_arc', clap: 'velvet_breaks' };
  const classicPatterns = ['trip_hop','four_on_floor','breakbeat','idm','minimal_techno','duststep','broken_lilt'];
  let classicPrograms = 0;
  let classicEvents = 0;
  for (const pattern of classicPatterns) {
    for (const drumStyle of styles) {
      const stepDurationSec = 0.117;
      const drumLevel = 1.37;
      const globalKit = 'dusty_tape';
      const expected = [];
      const rs = style(drumStyle);
      const softSwing = 0.004 + rs.swing * 0.018;
      for (let step = 0; step < 16; step += 1) {
        const stepTime = step * stepDurationSec;
        for (const t of patternMachine.getStaticDrumStepTriggers(pattern, step)) {
          const when = t.timing === 'late' ? stepTime + softSwing : t.timing === 'early' ? Math.max(0, stepTime - softSwing * 0.45) : stepTime;
          const voice = t.laneId === 'hatClosed' ? 'hat_closed' : t.laneId === 'hatOpen' ? 'hat_open' : t.laneId;
          expected.push({ voice, time: when, level: drumLevel * (t.levelMultiplier ?? 1), kit: kitFor(t.laneId, globalKit, laneOverrides), style: rs });
        }
      }
      const gotProgram = resolved.resolveClassicDrumProgram({ pattern, stepDurationSec, drumLevel, kit: globalKit, drumStyle, laneKitOverrides: laneOverrides });
      assertNear(canonical(gotProgram.events), canonical(expected), `classic:${pattern}`);
      collectPcmBodies(gotProgram);
      classicPrograms += 1; classicEvents += gotProgram.events.length;
    }
  }

  const descriptorsA = { pressure:0.54,turbulence:0.44,fracture:0.34,crystallization:0.5,orbitality:0.46,cohesion:0.52,recurrence:0.5 };
  const descriptorsB = { pressure:0.92,turbulence:0.71,fracture:0.66,crystallization:0.18,orbitality:0.77,cohesion:0.31,recurrence:0.84 };
  const flavors = ['rooted','braided','fractured'];
  let forgePrograms = 0;
  let forgeEvents = 0;
  for (const flavor of flavors) {
    for (const [seed, descriptors] of [[74123, descriptorsA], [912771, descriptorsB]]) {
      const generated = rhythmforge.generateRhythmForgePattern({ barIndex: 3, seed, rootHz: 55, baseSwing: 0.41, descriptors, flavor });
      const stepDurationSec = 0.103;
      const drumLevel = 1.22;
      const globalKit = 'bronze_static';
      const drumStyle = styles[1];
      const legacy = [];
      const fake = { trigger: (voice, time, level, kit, triggerStyle) => legacy.push({ voice, time, level, kit, style: triggerStyle }), schedulePattern: () => { throw new Error('unexpected schedulePattern'); } };
      const steps = Math.max(generated.kick.length, generated.snare.length, generated.hat.length, 16);
      for (let step = 0; step < steps; step += 1) {
        groove.scheduleRhythmForgeDrumStep({ drumMachine: fake, pattern: generated, step, time: step * stepDurationSec, drumLevel, kit: globalKit, drumStyle, laneKitOverrides: laneOverrides });
      }
      const gotProgram = resolved.resolveRhythmForgeDrumProgram({ pattern: generated, stepDurationSec, drumLevel, kit: globalKit, drumStyle, laneKitOverrides: laneOverrides });
      assertNear(canonical(gotProgram.events), canonical(legacy), `rhythmforge:${flavor}:${seed}`);
      collectPcmBodies(gotProgram);
      forgePrograms += 1; forgeEvents += gotProgram.events.length;
    }
  }

  const makeLaneSteps = (stepCount) => ({
    kick: Array.from({length:stepCount}, (_,i)=> i % 5 === 0 ? (i % 10 === 0 ? 1 : 0.83) : 0),
    snare: Array.from({length:stepCount}, (_,i)=> i % 8 === 4 ? 0.96 : 0),
    hatClosed: Array.from({length:stepCount}, (_,i)=> i % 2 === 1 ? 0.72 : 0),
    hatOpen: Array.from({length:stepCount}, (_,i)=> i % 12 === 11 ? 0.88 : 0),
    clap: Array.from({length:stepCount}, (_,i)=> i % 16 === 12 ? 0.81 : 0),
    perc: Array.from({length:stepCount}, (_,i)=> i % 7 === 3 ? 0.67 : 0),
  });
  const laneSettings = {
    kick:{level:1.1,decay:0.8,pan:-0.05,chokeGroup:'none'},
    snare:{level:0.9,decay:1.2,pan:0.08,chokeGroup:'none'},
    hatClosed:{level:0.72,decay:0.7,pan:-0.3,chokeGroup:'hat'},
    hatOpen:{level:0.68,decay:1.45,pan:0.25,chokeGroup:'hat'},
    clap:{level:0.82,decay:1.1,pan:0.2,chokeGroup:'none'},
    perc:{level:0.76,decay:0.9,pan:0.36,chokeGroup:'none'},
  };
  let exportedPrograms = 0;
  let exportedEvents = 0;
  for (const segmentsPerBar of [12,16,24]) {
    const bars = segmentsPerBar === 16 ? 2 : 1;
    const stepCount = bars * segmentsPerBar;
    const laneSteps = makeLaneSteps(stepCount);
    const stepPrograms = {
      kick: { 0: { laneId:'kick',stepIndex:0,value:1,microOffsetRatio:-0.08,layers:[
        {id:'primary',active:true,kit:'paper_spark',levelScale:1,decayScale:1,panOffset:0,gradient:0},
        {id:'shadow',active:true,kit:'neon_arc',levelScale:0.31,decayScale:1.5,panOffset:0.18,gradient:0.7},
      ]}},
      hatOpen: { [Math.min(stepCount-1,11)]: { laneId:'hatOpen',stepIndex:Math.min(stepCount-1,11),value:0.88,microOffsetRatio:0.13,layers:[
        {id:'air',active:true,kit:'glass_metal',levelScale:0.8,decayScale:1.3,panOffset:-0.22,gradient:-0.6},
      ]}},
    };
    const entry = {
      id:`fixture-${segmentsPerBar}`, name:'fixture', presetSource:'test', drumKit:'resin_tom', bars, segmentsPerBar,
      segmentMarkers: drumGrid.buildDefaultDrumSegmentMarkers(segmentsPerBar), stepCount,
      laneOrder:['kick','snare','hatClosed','hatOpen','clap','perc'], laneSteps,
      laneKitOverrides:{ kick:'paper_spark', hatOpen:'glass_metal' }, laneSettings, stepPrograms,
      createdAt:1, updatedAt:1,
    };
    const stepDurationSec = 0.097;
    const drumLevel = 1.18;
    const runtimeGlobalKit = 'asphalt_punch';
    const runtimeOverrides = { kick:'bronze_static', clap:'velvet_breaks', perc:'neon_arc' };
    const drumStyle = styles[1];
    const legacy = [];
    const fake = { trigger: (voice, time, level, kit, triggerStyle) => legacy.push({ voice, time, level, kit, style: triggerStyle }), schedulePattern: () => { throw new Error('unexpected schedulePattern'); } };
    const hostSteps = bars * 16;
    for (let abs = 0; abs < hostSteps; abs += 1) {
      groove.scheduleExportedDrumConfigStep({ drumMachine: fake, entry, stepIndex: abs, time: abs * stepDurationSec, stepDurationSec, drumLevel, drumStyle, runtimeGlobalKit, laneKitOverrides: runtimeOverrides });
    }
    const gotProgram = resolved.resolveExportedDrumProgram({ entry, stepDurationSec, drumLevel, drumStyle, runtimeGlobalKit, laneKitOverrides: runtimeOverrides });
    assertNear(canonical(gotProgram.events), canonical(legacy), `exported:${segmentsPerBar}`);
    collectPcmBodies(gotProgram);
    // Current audible semantics intentionally ignore entry/layer kit in favor of runtime routing.
    assert.ok(gotProgram.events.some((e) => e.laneId === 'kick' && e.kit === 'bronze_static'), 'runtime kick override must remain audible');
    assert.ok(!gotProgram.events.some((e) => e.kit === 'paper_spark' && e.laneId === 'kick'), 'entry/layer kit must not be silently promoted');
    exportedPrograms += 1; exportedEvents += gotProgram.events.length;
  }

  const source = readFileSync(resolve(repo, 'src/features/xensonar/groove/resolvedDrumProgram.ts'), 'utf8');
  assert.match(source, /clockOwnedHere: false/);
  assert.match(source, /audioOwnedHere: false/);
  assert.match(source, /rendererOwnedHere: false/);

  const sampleRate = 48000;
  const bodyBytes = [...pcmBodies.values()].reduce((sum, recipe) => sum + recipeApi.estimateExactDrumPcmBodyBytes(recipe, sampleRate), 0);
  const noisyBodies = [...pcmBodies.values()].filter((recipe) => recipe.exactPcmCacheRequiresNoiseTableIdentity).length;
  const byVoice = {};
  for (const recipe of pcmBodies.values()) byVoice[recipe.voice] = (byVoice[recipe.voice] ?? 0) + 1;
  console.log(JSON.stringify({
    ok: true,
    contract: 'ResolvedDrumProgram/v1 + DrumRenderRecipe/v1',
    classic: { programs: classicPrograms, events: classicEvents },
    rhythmforge: { programs: forgePrograms, events: forgeEvents },
    exported: { programs: exportedPrograms, events: exportedEvents },
    pcmBankProbe: {
      resolvedEventCount,
      uniqueMonoBodyCount: pcmBodies.size,
      reuseRatio: Number((resolvedEventCount / Math.max(1, pcmBodies.size)).toFixed(3)),
      sampleRate,
      estimatedExactMonoBodyBytes: bodyBytes,
      estimatedExactMonoBodyMiB: Number((bodyBytes / 1048576).toFixed(3)),
      sharedNoiseTableBytes: sampleRate * Float32Array.BYTES_PER_ELEMENT,
      noisyBodies,
      uniqueBodiesByVoice: byVoice,
    },
    ownershipChanged: false,
    audioGraphChanged: false,
  }, null, 2));
} finally {
  rmSync(out, { recursive: true, force: true });
}
