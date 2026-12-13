'use strict';
// Run against a tree containing WavePreview.patch and P01.patch.
const fs = require('node:fs'), vm = require('node:vm'), os = require('node:os');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const read = f => fs.readFileSync(f, 'utf8');
const env = { performance, Float32Array, EventTarget, Event, DOMException, queueMicrotask, setTimeout, clearTimeout };
vm.runInNewContext(read('native/desktop/Resources/native_audio_shim.js'), env);
const shim = env.__xenNativeAudioShim;
const ui = read('src/post-oct/015d-xen-wave-ui-w01.js');
const preview = vm.runInNewContext(ui.slice(ui.indexOf('function releaseWavePreview('),
  ui.indexOf('const instances=new WeakMap')) + '\nwavePreviewSource', env);
const sr = 48000, MiB = 1024 ** 2;
function context(tr) { return new shim.NativeAudioContext({sampleRate:sr}, tr); }
function bench(mib, count, native) {
  // Run the real transport including planar packing, stopping at the socket boundary.
  let bytes = 0;
  const io = { __xenNativeAudioInfo:{force:true}, __xenDesktopToken:'probe',
    __JUCE__:{backend:{addEventListener(){},emitEvent(_,msg){assert.notEqual(msg.t,'upload');}}},
    XMLHttpRequest: class {
      open() {}
      setRequestHeader() {}
      send(data) { bytes += data.byteLength; this.status = 200; }
    }
  };
  io.window=io;
  vm.runInNewContext(read('native/desktop/Resources/native_audio_transport.js'),io);
  const tr = io.__xenNativeAudioTransport;
  const open = tr.open;
  tr.open = (...args) => ({...open(...args),autoStart:false});
  const ctx = context(tr), doc = {revision:1}, editor = {audioContext:ctx,doc};
  const pcm = Array.from({length:count}, () => new Float32Array(mib * MiB / (count * 4)).fill(.25));
  const b = {numberOfChannels:count,length:pcm[0].length,sampleRate:sr,getChannelData:i=>pcm[i]};
  const durations = [];
  for (let i=0;i<8;i++) {
    const start = performance.now();
    const node = native ? preview(editor,pcm,sr,0,'document').node : ctx.createBufferSource();
    if (!native) node.buffer = b;
    node.start();
    ctx._flush();
    durations.push(performance.now()-start);
  }
  const warm = durations.slice(1).sort((a,b)=>a-b);
  console.log(JSON.stringify({mib,count,native,uploadMiB:bytes/MiB,
    snapshotMiB:ctx._comparisonBytes/MiB, firstMs:+durations[0].toFixed(3),warmMedianMs:+warm[3].toFixed(4)}));
  assert.equal(bytes,mib*MiB*(native || mib <= 32 ? 1 : 8));
}
for (const size of [4,36,96]) for (const native of [false,true]) bench(size,2,native);

// Render submissions made before and after a revision change, including a retained view.
const transport = shim.createRecordTransport(), ctx = context(transport);
const editor = {audioContext:ctx, doc:{audioStateId:1,revision:1}};
const channels = [new Float32Array(4096),new Float32Array(4096)];
function play(frame, rev, expected) {
  channels[1][1] = expected;
  const {node,buffer} = preview(editor,channels,sr,rev,'document');
  assert.equal(buffer.duration,4096/sr);
  node.connect(ctx.destination);
  node.start(frame/sr,0,128/sr);
  return buffer;
}
const old = play(0,0,.25);
assert.equal(play(128,0,.25),old);
editor.doc.revision++;
play(256,0,.5);
assert.throws(()=>old.createSource(),/expired/);
const last = play(384,1,.75);
last.dispose();
last.dispose();
ctx._flush();
assert.equal(transport.log.filter(c=>c[0]==='buffer').length,3);
assert.equal(transport.log.filter(c=>c[0]==='release').length,3);
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'xen-wave-'));
try {
  const src=path.join(dir,'in.json'),dst=path.join(dir,'out.f32');
  fs.writeFileSync(src,JSON.stringify({sampleRate:sr,length:512,channels:2,commands:transport.log}));
  execFileSync(process.argv[2],[src,dst],{timeout:10000});
  const data = fs.readFileSync(dst);
  const samples = [1,129,257,385].map(i=>data.readFloatLE(i*8+4));
  assert.deepEqual(samples,[.25,.25,.5,.75]);
  console.log(JSON.stringify({right:samples,uploads:3,releases:3}));
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
