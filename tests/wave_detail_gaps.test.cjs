'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/post-oct/015c-xen-wave-repair-w01.js');
const sr=48000;
const fix=(channels,gaps=1)=>globalThis.__XenWaveRepairDSP.restoreDetail(channels,null,sr,{gaps,attack:0,clarity:0});
const tone=(f,phase=0)=>Float32Array.from({length:sr/5},(_,i)=>.3*Math.sin(2*Math.PI*f*i/sr+phase));
const gap=(x,a=3000,b=3255)=>x.slice().fill(0,a,b);
function noise(){
 let s=1;
 return Float32Array.from({length:sr/5},()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296-.5});
}

test('Dropouts: use intact opposite-polarity stereo for non-periodic material, one count per event',()=>{
 const l=noise(),r=l.map(x=>-.25*x);
 const left=gap(l),right=gap(r,6000,6199);
 const result=fix([left,right]);
 assert.equal(result.stats.gaps,2);
 assert.deepEqual(result.channels,[l,r]);
 assert.equal(left[3010],0);assert.equal(right[6030],0);
 assert.equal(fix([left,r],.5).channels[0][3010],.5*l[3010]);
});
test('Dropouts: fractional shared period keeps detuned stereo phase and harmonics',()=>{
 const signal=phase=>tone(433.7,phase).map((v,i)=>v+.1*Math.sin(2*Math.PI*433.7*5*i/sr));
 const stereo=[signal(.1),signal(1.7)];
 const result=fix(stereo.map(x=>gap(x)));
 assert.equal(result.stats.gaps,1);
 for(const [c,x] of stereo.entries()){
  let peak=0;
  for(let j=3000;j<3255;j++)peak=Math.max(peak,Math.abs(result.channels[c][j]-x[j]));
  assert.ok(peak<.0005,'peak error '+peak);
 }
});
test('Dropouts: a single periodic lane recovers without borrowing an unrelated channel',()=>{
 const left=tone(440),right=noise();
 const result=fix([gap(left),right]);
 assert.equal(result.stats.gaps,1);assert.deepEqual(result.channels[1],right);
 assert.ok(result.channels[0].every((v,i)=>Math.abs(v-left[i])<.0001));
});
test('Dropouts: reject unrelated noise, an unmatched attack, long silence and a hard cut',()=>{
 const x=noise(),y=x.slice();y[3050]=1;
 const cut=tone(500);cut.set(tone(500,Math.PI).subarray(3255),3255);
 for(const channels of [[gap(x),tone(250)],[gap(x),y],[gap(tone(440),3000,3500)],[gap(cut)]]){
  const result=fix(channels);
  assert.equal(result.stats.gaps,0);assert.deepEqual(result.channels,channels);
 }
});
