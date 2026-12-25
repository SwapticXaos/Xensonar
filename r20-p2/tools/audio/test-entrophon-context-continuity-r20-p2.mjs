import assert from 'node:assert/strict';
import {createClock, load} from './c11-test-harness.mjs';

const {EntrophonPlanRecordEncoder}=await load('src/features/xensonar/browserImplant/protocol/entrophonVoiceRecord.ts');

function voiceRecord(clock, token, frame=clock.frame+256) {
  return new EntrophonPlanRecordEncoder().encode({
    token, epoch: clock.epoch, frame,
    baseFreqs:[220,220.7,219.4], colorFreqs:[330], colorGains:[0.018],
    waveform:2, filterType:0, peakGain:0.08, sustainGain:0.04,
    attackFrames:64, decayFrames:320, releaseStartFrames:12000, releaseFrames:4000, stopAfterFrames:17000,
    pitchBendMul:1, pitchBendFrames:0,
    filterStartHz:2200, filterPeakHz:4200, filterEndHz:1500,
    filterAttackFrames:96, filterDecayFrames:2200, filterQ:1.0,
    preDriveGain:0.7, driveAmount:0.35, bodyFreqHz:330, bodyQ:3.2, bodyGain:0.08,
    delayFrames:1200, delayWetGain:0.025, delayFeedback:0.06,
    normalizationGain:1/3, auxRouteMask:1,
  });
}

function nonZero(block) { return block.some(v => Math.abs(v) > 1e-8); }

const cases=[];
for (const sab of [false,true]) {
  // A started Entrophon body is already audible state, not a deferred attack.
  // A one-quantum forward Context gap must not amputate it.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    c.send(voiceRecord(c,1));
    for(let i=0;i<4;i++) c.render();
    const before=c.processor.diagnosticSnapshot();
    assert.equal(before.started,1);assert.equal(before.reservations,1);assert(nonZero(c.outputs[0][0]));
    const epoch=before.epoch;
    c.context.currentFrame += 128;
    const out=c.render();
    const after=c.processor.diagnosticSnapshot();
    assert.equal(after.epoch,epoch,'started Entrophon tail must survive a small forward Context gap');
    assert.equal(after.fenceReasons.contextDiscontinuity,0);
    assert.equal(after.fencedStartedReservations,0);
    assert.equal(after.reservations,1);
    assert(nonZero(out),'started Entrophon tail must continue instead of becoming an all-zero hard cut');
    cases.push({transport:sab?'SAB':'MessagePort',forwardGapPreserved:true});
    await c.stop();
  }

  // Chromium/Opera can repeat one currentFrame quantum. Treat the already-started
  // Entrophon body like continuous rendered audio rather than a reason to panic.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    c.send(voiceRecord(c,2));
    for(let i=0;i<4;i++) c.render();
    const epoch=c.epoch;
    c.context.currentFrame -= 128;
    const out=c.render();
    const d=c.processor.diagnosticSnapshot();
    assert.equal(d.epoch,epoch,'one exact repeated quantum must not kill a started Entrophon body');
    assert.equal(d.fenceReasons.contextDiscontinuity,0);
    assert(nonZero(out));
    cases.push({transport:sab?'SAB':'MessagePort',exactRepeatPreserved:true});
    await c.stop();
  }


  // Small context-label gaps with sounding + future Entrophon work are now
  // rebased in place. No epoch panic and therefore no de-click should be needed.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    c.send(voiceRecord(c,4));
    for(let i=0;i<4;i++) c.render();
    c.send(voiceRecord(c,5,c.frame+4096));
    c.render();
    const before=c.processor.diagnosticSnapshot();
    assert.equal(before.started,1);assert.equal(before.reservations,2);
    const epoch=before.epoch;
    c.context.currentFrame += 128;
    const out=Array.from(c.render());
    const after=c.processor.diagnosticSnapshot();
    assert.equal(after.epoch,epoch);
    assert.equal(after.fenceReasons.contextDiscontinuity,0);
    assert.equal(after.entrophonContextDeclicks,0);
    assert.equal(after.entrophonContextRebases>=1,true);
    assert.equal(after.reservations,2);
    assert(nonZero(out),'sounding Entrophon body must remain continuous through small-gap rebase');
    cases.push({transport:sab?'SAB':'MessagePort',mixedFutureRebased:true});
    await c.stop();
  }

  // Safety control: a future voice that remains in the future is rebased, not
  // replayed late and not session-fenced.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    c.send(voiceRecord(c,3,c.frame+4096));
    c.render();
    const before=c.processor.diagnosticSnapshot();
    assert.equal(before.started,0);assert.equal(before.reservations,1);
    const epoch=before.epoch;
    c.context.currentFrame += 128;
    c.render();
    const d=c.processor.diagnosticSnapshot();
    assert.equal(d.epoch,epoch,'future Entrophon work should preserve its context-time target through a small rebase');
    assert.equal(d.fenceReasons.contextDiscontinuity,0);
    assert.equal(d.entrophonContextDeclicks,0);
    assert.equal(d.entrophonContextRebases>=1,true);
    assert.equal(d.reservations,1);
    cases.push({transport:sab?'SAB':'MessagePort',futureWorkRebased:true});
    await c.stop();
  }

  // Large discontinuities still fail closed. This keeps the 3-ms de-click as a
  // last-resort safety net for a likely lifecycle/session loss rather than using
  // it for ordinary one-quantum clock-label corrections.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    c.send(voiceRecord(c,6));
    for(let i=0;i<4;i++) c.render();
    c.send(voiceRecord(c,7,c.frame+8192));
    const beforeBlock=Array.from(c.render());
    const before=c.processor.diagnosticSnapshot();
    assert.equal(before.started,1);assert.equal(before.reservations,2);
    const last=beforeBlock.at(-1);
    assert(Math.abs(last)>1e-5,'test voice must be audibly nonzero before the forced large fence');
    const epoch=before.epoch;
    c.context.currentFrame += Math.ceil(c.sr*0.06);
    const cutBlock=Array.from(c.render());
    const after=c.processor.diagnosticSnapshot();
    assert.equal(after.epoch,epoch+1);
    assert.equal(after.fenceReasons.contextDiscontinuity,1);
    assert.equal(after.entrophonContextDeclicks,1);
    assert(Math.abs(cutBlock[0]-last)<1e-6,'fallback de-click ramp must continue from the previous rendered sample');
    assert(Math.abs(cutBlock[0])>Math.abs(cutBlock.at(-1)),'fallback de-click ramp must move toward zero');
    cases.push({transport:sab?'SAB':'MessagePort',largeGapStillDeclickFenced:true});
    await c.stop();
  }

}

console.log(JSON.stringify({pass:true,physicalAudio:false,proof:'actual processor + shipped C11/WASM; controlled AudioContext discontinuities',cases},null,2));
