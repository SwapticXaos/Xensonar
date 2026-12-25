import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createClock,toneRecord,load,TonePlanRecordEncoder} from './c11-test-harness.mjs';
import {createHostedClock} from './c11-host-test-harness.mjs';
const {LIVE_ATTACK_FLAG,liveAttackDeadline}=await load('src/features/xensonar/browserImplant/protocol/liveAttack.ts');
const hash=blocks=>crypto.createHash('sha256').update(Buffer.concat(blocks)).digest('hex');
const bytes=c=>Buffer.from(c.outputs[0][0].buffer).slice();
const live=(c,token,age=0,duration=4800)=>{
  const w=toneRecord(c,token,liveAttackDeadline(c.frame,c.sr,age),undefined,duration);
  w[0]|=LIVE_ATTACK_FLAG;return w;
};
const cases=[];
for(const sab of [false,true]) for(const sr of [44100,48000,96000]) {
  // Same 20 ms total freshness bound at both ends. Expiry never means wait-until.
  for(const [age,delay] of [[0,0],[6,0],[10,0],[19,0],[10,2],[0,9],[19,1]]) {
    const c=await createClock({sab,sr,initialFrame:12800});
    await c.message({type:'SET_MUTED',muted:false});
    const rec=live(c,1,age);c.context.currentFrame+=delay*128;c.send(rec);
    const expected=age+delay*128/sr*1000<=20;
    const onset=c.render().findIndex(v=>Math.abs(v)>1e-9);
    assert.equal(c.result(1).result,expected?0:-3);
    assert.equal(onset,expected?1:-1);
    assert.equal(c.epoch,1);
    cases.push({transport:sab?'SAB':'MessagePort',sr,ageMs:age,transportFrames:delay*128,accepted:expected,onsetFrames:onset});
    await c.stop();
  }
}
for(const sab of [false,true]) {
  // Sounding compound timbre is continuous across gaps. Its delayed partial is
  // part of this already-admitted sound, not a deferred input attack.
  const pcm=[];
  for(const gaps of [false,true]) {
    const c=await createClock({sab});await c.message({type:'SET_MUTED',muted:false});
    const w=new TonePlanRecordEncoder().encode({token:1,epoch:c.epoch,frame:960,tones:[
      {frequencyHz:220,gain:.1,cutoffHz:5000,resonance:.7,delayFrames:0,durationFrames:12000,waveform:0},
      {frequencyHz:660,gain:.03,cutoffHz:5000,resonance:.7,delayFrames:2000,durationFrames:8000,waveform:0}]});
    w[0]|=LIVE_ATTACK_FLAG;c.send(w);const blocks=[];
    for(let q=0;q<100;q++){
      if(gaps && q>0 && q%7===0)c.context.currentFrame+=128;
      c.render();blocks.push(bytes(c));assert.equal(c.epoch,1);
    }
    const d=c.processor.diagnosticSnapshot();
    assert.equal(d.preservedLiveContextGaps,gaps?14:0);
    assert.equal(d.fencedStartedReservations,0);assert.equal(d.started,1);assert.equal(d.normalEnds,1);
    assert.equal(d.reservations,0);assert.equal(d.renderedFrames,12800,'no catch-up render');
    pcm.push(hash(blocks));await c.stop();
  }
  assert.equal(pcm[0],pcm[1],'forward gaps must not amputate a live compound tail');
  cases.push({transport:sab?'SAB':'MessagePort',liveGapTailPcmParity:pcm[0],missedBlocks:14,epoch:1});

  // An old in-flight input expires across a gap, fresh input starts immediately,
  // and the already-sounding voice remains owned. No automatic epoch roundtrip.
  const c=await createClock({sab});await c.message({type:'SET_MUTED',muted:false});
  c.send(live(c,1,0,48000));c.render();const old=live(c,2);
  c.context.currentFrame+=48000;c.send(old);c.send(live(c,3));c.render();
  assert.equal(c.result(2).result,-3);assert.equal(c.result(3).result,0);
  assert.equal(c.epoch,1);assert.equal(c.processor.reservations.count,2);
  // Clock rewind is not a forward dropout; explicit mute/panic still fence.
  c.context.currentFrame-=256;c.render();assert.equal(c.epoch,2);
  assert(c.outputs[0][0].every(v=>v===0));
  c.send(live(c,4));c.render();await c.message({type:'SET_MUTED',muted:true});
  assert.equal(c.epoch,3);c.render();assert(c.outputs[0][0].every(v=>v===0));
  await c.message({type:'SET_MUTED',muted:false});c.render();assert(c.outputs[0][0].every(v=>v===0));
  c.send(live(c,5));c.render();await c.message({type:'PANIC'});c.render();
  assert.equal(c.epoch,4);assert(c.outputs[0][0].every(v=>v===0));await c.stop();

  // Full Direct capacity: a 10k input storm cannot change one sample of voices
  // already promised. This is actual host admission + consumer + shipped C11.
  const renders=[];
  for(const storm of [false,true]) {
    const h=await createHostedClock({sab});const blocks=[];
    for(let token=1;token<=8;token++) {
      const f=liveAttackDeadline(h.host.currentContextFrame(),48000,0);
      assert(h.host.tryReserveAttack(token,f,16,8));
      const w=new TonePlanRecordEncoder().encode({token,epoch:h.host.epoch,frame:f,tones:Array.from({length:8},(_,i)=>({
        frequencyHz:180+token*10+i,gain:.006,cutoffHz:6000,resonance:.7,delayFrames:0,durationFrames:12000,waveform:0}))});
      w[0]|=LIVE_ATTACK_FLAG;assert(h.host.trySubmitTonePlan(w));
    }
    await h.pump();await h.render();blocks.push(bytes(h));
    for(let q=0;q<100;q++) {
      if(storm && q<90)for(let i=0;i<128;i++)assert(!h.host.tryReserveAttack(1000+q*128+i,liveAttackDeadline(h.host.currentContextFrame(),48000,0),2,1));
      await h.render();blocks.push(bytes(h));
    }
    const d=h.host.diagnosticSnapshot();assert.equal(d.reservations,0);
    const cold=await h.host.requestDiagnosticSnapshot();
    assert.equal(d.submitted,8);assert.equal(cold.consumer.kernelAccepted,8);assert.equal(d.ended,8);
    renders.push(hash(blocks));await h.stop();
  }
  assert.equal(renders[0],renders[1]);
  cases.push({transport:sab?'SAB':'MessagePort',overloadProtectedPcmParity:renders[0],existingPartials:64,rejectedNewInputs:11520});
}
console.log(JSON.stringify({pass:true,physicalAudio:false,proof:'actual host/processor/shipped WASM; controlled Context clock',cases},null,2));
