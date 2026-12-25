import assert from 'node:assert/strict';
import fs from 'node:fs';
import {load,root} from './c11-test-harness.mjs';

const engine=await load('src/core/audio/xensonarMicrotonalSoundEngine.ts');
const presets=await load('src/core/audio/entrophonSoundPresets.ts');
const admission=await load('src/features/xensonar/browserImplant/protocol/renderAdmission.ts');

const rows=[];
for (const entry of presets.ENTROPHON_WAVE_SOUND_PRESETS) {
  engine.setEntrophonSurfaceSoundConfig('wave',{...entry.patch});
  const units=engine.estimateEntrophonWaveRenderUnits();
  assert(Number.isInteger(units) && units>0 && units<=admission.ENTROPHON_MAX_UNITS_PER_BODY, `${entry.id} bounded units`);
  const cfg=engine.getEntrophonSurfaceSoundConfig('wave');
  const expected=6 + 2*(cfg.unison + (cfg.colorAmount*cfg.engineAmount!==0?3:0)) + (cfg.delayAmount>0.002?4:0);
  assert.equal(units,expected,`${entry.id} exact preflight units`);
  rows.push({id:entry.id,units});
}

engine.setEntrophonSurfaceSoundConfig('wave',{...presets.getEntrophonWavePreset('reiner-sinus').patch});
assert.equal(engine.estimateEntrophonWaveRenderUnits(),8,'simple sine voice reserves only its actual upper bound');
engine.setEntrophonSurfaceSoundConfig('wave',{...presets.getEntrophonWavePreset('standard').patch});
assert.equal(engine.estimateEntrophonWaveRenderUnits(),24,'standard voice keeps its full actual cost');

// At 96 kHz the global budget remains exactly the same; precise reservations
// merely stop charging every cheap body as if it were the 28-unit worst case.
const limit=admission.renderUnitLimit(1,96000);
assert.equal(limit,128);
assert.equal(Math.floor(limit/8),16);
assert.equal(Math.floor((limit-admission.ENTROPHON_MAX_UNITS_PER_BODY)/8)+1,13);

const boundary=fs.readFileSync(root+'/src/features/xensonar/audio/scheduledTonePlaybackBoundary.ts','utf8');
assert.match(boundary,/estimateEntrophonWaveRenderUnits/);
assert.match(boundary,/reserveBrowserEntrophonVoice\([^\n]+entrophonReservationUnits/);

console.log(JSON.stringify({pass:true,physicalAudio:false,globalBudgetUnchanged:true,rows,simpleVoiceCapacityAt96k:{precise:16,worstCasePreReservation:13}},null,2));
