import assert from 'node:assert/strict';
import {TonePlanRecordEncoder} from './c11-test-harness.mjs';
import {createHostedClock} from './c11-host-test-harness.mjs';

const hotTypes = new Set(['HOT_BUFFER_RETURN','RECORD_RESULT','RENDER_STARTED','RECORD_ENDED']);
const cases=[];

function messagesForTokens(messages, minToken) {
  return messages.filter(m => hotTypes.has(m?.type) && Number(m?.token) >= minToken);
}
function countByType(messages) {
  const counts={HOT_BUFFER_RETURN:0,RECORD_RESULT:0,RENDER_STARTED:0,RECORD_ENDED:0};
  for(const m of messages) if(m?.type in counts) counts[m.type]++;
  return counts;
}

for(const sab of [false,true]) {
  const c=await createHostedClock({sab});
  const encoder=new TonePlanRecordEncoder();
  const startToken=sab?200:100;
  for(let i=0;i<4;i++) {
    const token=startToken+i;
    const target=c.host.currentContextFrame()+256;
    assert(c.host.tryReserveAttack(token,target,2,1));
    assert(c.host.trySubmitTonePlan(encoder.encode({token,epoch:c.host.epoch,frame:target,tones:[{
      frequencyHz:220+i*30,gain:0.03,cutoffHz:5000,resonance:0.7,delayFrames:0,durationFrames:384,waveform:0,
    }]})));
  }
  await c.pump();
  for(let q=0;q<10;q++)await c.render();
  const messages=messagesForTokens(c.messages,startToken);
  const counts=countByType(messages);
  assert.equal(counts.RENDER_STARTED,0,'successful render must not emit start telemetry on the hot control plane');
  assert.equal(counts.RECORD_RESULT,0,'successful admission must not emit a dedicated result message');
  assert.equal(counts.RECORD_ENDED,4,'end remains semantic: producer reservations release only at true end');
  assert.equal(counts.HOT_BUFFER_RETURN,sab?0:4,'MessagePort returns exactly one transferable buffer per record');
  const hostSnapshot=c.host.diagnosticSnapshot();
  assert.equal(hostSnapshot.reservations,0);
  assert.equal(hostSnapshot.transportPeakInFlightRecords,4);
  const cold=await c.host.requestDiagnosticSnapshot();
  assert.equal(cold.consumer.kernelAccepted,4);assert.equal(cold.consumer.started,4);assert.equal(cold.consumer.normalEnds,4);
  assert.equal(cold.consumer.portQueueHighWater,sab?0:4);
  cases.push({transport:sab?'SAB':'MessagePort',successMessages:counts,totalSuccessControlMessages:Object.values(counts).reduce((a,b)=>a+b,0),
    transportPeakInFlightRecords:hostSnapshot.transportPeakInFlightRecords,consumerPortQueueHighWater:cold.consumer.portQueueHighWater});
  await c.stop();
}

// Kernel refusal is still reported immediately: MessagePort piggybacks it on
// the mandatory buffer return; SAB emits one dedicated rejection result.
for(const sab of [false,true]) {
  const c=await createHostedClock({sab});
  const encoder=new TonePlanRecordEncoder();const token=sab?400:300;
  const target=c.host.currentContextFrame()+256;
  assert(c.host.tryReserveAttack(token,target,2,1));
  assert(c.host.trySubmitTonePlan(encoder.encode({token,epoch:c.host.epoch,frame:target,tones:[{
    frequencyHz:440,gain:0.03,cutoffHz:5000,resonance:0.7,delayFrames:0,durationFrames:1,waveform:0,
  }]})));
  await c.pump();await c.render();await c.pump();
  const messages=messagesForTokens(c.messages,token);
  const reject=messages.find(m=>Number.isFinite(m.result)&&m.result!==0);
  assert(reject,'kernel rejection must still cross the boundary immediately');
  assert.equal(reject.type,sab?'RECORD_RESULT':'HOT_BUFFER_RETURN');
  assert.equal(c.host.diagnosticSnapshot().reservations,0,'rejection releases producer reservation');
  cases.push({transport:sab?'SAB':'MessagePort',rejectionMessage:reject.type,rejectionCode:reject.result});
  await c.stop();
}

console.log(JSON.stringify({pass:true,contract:'hot control plane carries only required transport/lifecycle/rejection messages; exact counters remain cold diagnostics',cases},null,2));
