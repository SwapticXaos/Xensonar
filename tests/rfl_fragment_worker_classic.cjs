'use strict';
// RFL-FRAG-FILE-01: the Root-Follow fragment preparation worker must run as a CLASSIC worker.
// Chromium refuses module workers from Blob URLs on file:// (opaque origin). With `type:"module"` and an `export` in the source the
// preparation failed ('fragment-worker-error') and the Root Follow Loop silently fell back to main-thread grains (~470 AudioBufferSourceNodes/s)
// whenever XenSonar was opened as a local file; since GRAN-01 (fragment profile = default) that was every local start.
// This test executes the real worker source as a classic script (vm.Script, like a classic Worker) and prepares a real cut map.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'src/audio/rfl/02_fragment_preparation.js'),'utf8');
const dne=new Function(src+'\n;return dne;')();
assert.doesNotThrow(()=>new vm.Script(dne,{filename:'rfl-fragment-worker.js'}),'worker source parses as a classic script (no import/export)');
assert.match(dne,/^"use strict";/,'strict mode kept explicitly (a module was strict implicitly)');
const host=fs.readFileSync(path.join(root,'src/runtime/instrument/05_timing_and_admission.js'),'utf8');
assert.ok(!/new Worker\([^)]*type:\s*["']module["']/.test(host),'no module Worker is created from a Blob URL (fails on file://)');
// Run it: one 0.5 s stereo 48 kHz buffer, the prepare message as the host sends it.
const posts=[];let closed=false;
// In a worker globalThis IS the worker scope: postMessage/close/onmessage live on the global object.
const box={postMessage:(m,t)=>posts.push({m,t}),close:()=>{closed=true}};
vm.createContext(box);
vm.runInContext(dne,box);
assert.equal(typeof box.onmessage,'function','the worker installs its message handler');
const sr=48000,n=sr/2,ch=vm.runInContext('[new Float32Array('+n+'),new Float32Array('+n+')]',box); // typed arrays of the worker's own realm (instanceof checks)
for(let i=0;i<n;i++){const s=.4*Math.sin(2*Math.PI*220*i/sr)*(i%12000<600?1:.5);ch[0][i]=s;ch[1][i]=s*.9;}
box.onmessage({data:{type:'prepare',session:3,token:7,asset:'a:3',sourceId:1,sampleRate:sr,channels:ch}});
assert.equal(posts.length,1,'exactly one reply');
const r=posts[0].m;
assert.equal(r.type,'prepared','cut map prepared, not '+(r.reason||r.type));
assert.equal(r.map.n,n);assert.equal(r.map.sr,sr);assert.equal(r.map.base.constructor.name,'Float64Array');assert.equal(r.map.base.length,n);
assert.ok(Array.isArray(posts[0].t)&&posts[0].t.length===8,'channels and map are transferred, not copied');
assert.ok(closed,'the one-shot worker closes itself');
console.log('PASS RFL fragment worker runs as a classic worker and prepares a cut map ('+r.map.amp.length+' frames of '+r.map.hop+' samples)');
