import assert from 'node:assert/strict';
import {createClock, load} from './c11-test-harness.mjs';

const {EntrophonPlanRecordEncoder}=await load('src/features/xensonar/browserImplant/protocol/entrophonVoiceRecord.ts');

function voiceRecord(clock, token, frame=clock.frame+256, stopAfterFrames=17000) {
  return new EntrophonPlanRecordEncoder().encode({
    token, epoch: clock.epoch, frame,
    baseFreqs:[220,220.7,219.4], colorFreqs:[330], colorGains:[0.018],
    waveform:2, filterType:0, peakGain:0.08, sustainGain:0.04,
    attackFrames:64, decayFrames:320, releaseStartFrames:Math.max(512, stopAfterFrames-5000), releaseFrames:4000, stopAfterFrames,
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
  // Mixed sounding + future work: a one-quantum forward gap should rebase the
  // future plan onto the new context clock without resetting the sounding body.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    c.send(voiceRecord(c,11));
    for(let i=0;i<4;i++) c.render();
    const intendedContextFrame=c.frame+4096;
    c.send(voiceRecord(c,12,intendedContextFrame));
    c.render(); // admit future plan into the kernel scheduler
    const before=c.processor.diagnosticSnapshot();
    assert.equal(before.started,1); assert.equal(before.reservations,2);
    const epoch=before.epoch;
    c.context.currentFrame += 128;
    const out=c.render();
    const after=c.processor.diagnosticSnapshot();
    assert.equal(after.epoch,epoch,'context rebase must not epoch-fence mixed Entrophon work');
    assert.equal(after.fenceReasons.contextDiscontinuity,0);
    assert.equal(after.reservations,2,'sounding + still-future reservations should both survive rebase');
    assert.equal(after.entrophonContextDeclicks,0,'no de-click is needed when no sounding body is amputated');
    assert(nonZero(out),'already-started body must keep rendering through rebase');
    assert(after.entrophonContextRebases>=1,'diagnostics must count the rebase');
    cases.push({transport:sab?'SAB':'MessagePort',mixedForwardGapRebased:true});
    await c.stop();
  }

  // Future work that remains in the future is shifted by the context delta,
  // preserving its original AudioContext-time target instead of playing late.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    const intendedContextFrame=c.frame+4096;
    c.send(voiceRecord(c,21,intendedContextFrame,4000));
    c.render();
    const before=c.processor.diagnosticSnapshot();
    assert.equal(before.started,0); assert.equal(before.reservations,1);
    const epoch=before.epoch;
    c.context.currentFrame += 128;
    c.render();
    const rebased=c.processor.diagnosticSnapshot();
    assert.equal(rebased.epoch,epoch);
    assert.equal(rebased.reservations,1);
    assert.equal(rebased.entrophonContextRebases>=1,true);
    while(c.frame <= intendedContextFrame) c.render();
    // Within one quantum after the original target the body must have started;
    // without rebase it would be delayed by the 128-frame context gap.
    const d=c.processor.diagnosticSnapshot();
    assert.equal(d.started,1,'rebased future voice should retain its original context-time onset');
    cases.push({transport:sab?'SAB':'MessagePort',futureTargetPreserved:true});
    await c.stop();
  }

  // A forward gap can make a near-future attack genuinely stale. Cancel just
  // that reservation; do not panic the Entrophon kernel or disturb other bodies.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    c.send(voiceRecord(c,31,c.frame+192,3000));
    c.render();
    const before=c.processor.diagnosticSnapshot();
    assert.equal(before.started,0); assert.equal(before.reservations,1);
    const epoch=before.epoch;
    c.context.currentFrame += 128;
    c.render();
    const d=c.processor.diagnosticSnapshot();
    assert.equal(d.epoch,epoch,'stale future Entrophon plan should be cancelled without epoch panic');
    assert.equal(d.reservations,0);
    assert.equal(d.fenceReasons.contextDiscontinuity,0);
    assert.equal(d.entrophonContextStaleCancelled>=1,true);
    const result=c.messages.findLast(m=>m?.type==='RECORD_RESULT'&&m.token===31);
    assert.equal(result?.result,-3,'producer must be told that the rebased future plan became stale');
    cases.push({transport:sab?'SAB':'MessagePort',newlyStaleFutureCancelled:true});
    await c.stop();
  }

  // Exact one-quantum currentFrame repetition moves future work later in kernel
  // coordinates while keeping the same intended AudioContext timestamp.
  {
    const c=await createClock({sab,profile:1});
    await c.message({type:'SET_MUTED',muted:false});
    const intendedContextFrame=c.frame+2048;
    c.send(voiceRecord(c,41,intendedContextFrame,3000));
    c.render();
    const epoch=c.epoch;
    c.context.currentFrame -= 128;
    c.render();
    const d=c.processor.diagnosticSnapshot();
    assert.equal(d.epoch,epoch);
    assert.equal(d.fenceReasons.contextDiscontinuity,0);
    assert.equal(d.entrophonContextRebases>=1,true);
    assert.equal(d.reservations,1);
    cases.push({transport:sab?'SAB':'MessagePort',exactRepeatFutureRebased:true});
    await c.stop();
  }
}

console.log(JSON.stringify({pass:true,physicalAudio:false,proof:'actual processor + shipped C11/WASM; selective Entrophon context rebase',cases},null,2));
