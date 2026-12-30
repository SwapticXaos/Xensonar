const test=require('node:test');
const assert=require('node:assert/strict');
const {rate,score,blank,split,mixdown,preset,rms,trim}=require('./dialogue/node.cjs');
const {sdr,combine}=require('./dialogue/bench.cjs');
const {oracle}=require('./dialogue/oracle.cjs');
const {Residual,materials,teach,observe}=require('./lab.cjs');
test('the historical two-command result needs only two attenuated samples',()=>{
 const m=new Residual(rate),bank=materials(rate);
 teach(m,bank);
 for(const id of ['a','b']){
  const actual=observe(m,bank,id).adaptive;
  const simpler=bank[id].map(x=>x*(1-m.rate)**6);
  assert.deepEqual(actual,simpler);
 }
});
const tone=blank(rate);
for(let i=0;i<rate;i++)tone[0][i]=0.22*Math.cos(i*.052),tone[1][i]=-tone[0][i];
test('identical material cancels after global gain change, including antiphase stereo',()=>{
 const matched=split(tone,tone.map(ch=>ch.map(v=>v*.5)));
 assert.ok(rms(matched.left)<1e-8 && rms(matched.right)<1e-8);
 assert.deepEqual(oracle(tone,tone).map(c=>c.length),[rate,rate]);
 assert.ok(rms(combine(oracle(tone,tone),tone,-1))<1e-7);
});
test('a silent peer cannot create a missing attack or change the stereo image',()=>{
 const {left,right}=split(tone,blank(rate));
 assert.equal(rms(right),0);
 assert.ok(rms(combine(left,tone,-1))<1e-7);
 assert.throws(()=>split(tone,blank(5300)));
});
test('playback score is complementary and swapping the two takes preserves the result within tolerance',()=>{
 const data=score(73);
 const [a,b]=[data.a,data.b].map(x=>x.map(ch=>ch.slice(0,rate*3.25)));
 const s={a,b,...split(a,b)};
 const automation=preset('duet');
 automation.a.fill(0);automation.b.fill(1);automation.floor.fill(1);
 assert.ok(rms(combine(mixdown(s,'score',automation),b,-1))<1e-7);
 assert.ok(rms(combine(mixdown(s,'baseA',automation),s.left,1).map((ch,c)=>ch.map((x,i)=>x-a[c][i])))<1e-7);
 const {result}=trim(mixdown(s,'score',automation),true);
 assert.ok(result.every(c=>c.every(v=>Number.isFinite(v)&&Math.abs(v)<.891)));
 const reverse=split(b,a);
 assert.ok(rms(combine(reverse.left,s.right,-1))<.002);
});
test('time tracking beats the same fixed mask for this held-out expressive timing variant',()=>{
 const {a,b,left,right}=score(611,1.43);
 const plain=split(a,b,false),adaptive=split(a,b,true);
 assert.ok(sdr(adaptive.left,left)>sdr(plain.left,left)+1);
 assert.ok(sdr(adaptive.right,right)>sdr(plain.right,right)+1);
 for(let i=1;i<adaptive.offsets.length;i++){
   assert.ok(Math.abs(adaptive.offsets[i])<.373);
   assert.ok(adaptive.offsets[i]-adaptive.offsets[i-1]>=-512/rate-1e-6);
 }
});
