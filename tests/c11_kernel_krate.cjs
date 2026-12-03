'use strict';
// KERNEL-KRATE-01: the embedded C11 kernel updates sweeping biquad coefficients every 4th frame instead of every frame.
// Oracle = the original kernel binary (git history, sha be354e3e…). Real legacy Wave Starter programs captured from the app.
// Gates: >= 58 dB SNR against the original for every legacy sound, Entrophon bit-identical, time invariance (a note sounds
// the same whatever frame it starts on), and the patched asset is exactly what tools/wasm/c11_krate_patch.py produces.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),crypto=require('crypto'),{execFileSync}=require('child_process');
const root=path.resolve(__dirname,'..');
const b64=s=>Buffer.from(s.match(/const jMe="([A-Za-z0-9+/=]+)"/)[1],'base64');
const patched=b64(fs.readFileSync(path.join(root,'src/audio/entrophon/01_wasm_asset.js'),'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
assert.equal(sha(patched),'b5e8f6d731071b0eb2cf4250f863a381ba1fe9bb0066fd8e4c8edcea600cfebf','embedded kernel is the k-rate build');
let original=null;
for(const rev of ['be354e3e-original','HEAD~0','HEAD~1','HEAD~2','HEAD~3','main','origin/main']){
 if(rev.endsWith('-original'))continue;
 try{const b=b64(execFileSync('git',['show',rev+':src/audio/entrophon/01_wasm_asset.js'],{cwd:root,encoding:'utf8',maxBuffer:1<<26,stdio:['ignore','pipe','ignore']}));
  if(sha(b)==='be354e3eaaa519c3aad2fecd80bd772a0f5e8fd40d539c653e2eb10af8b73a68'){original=b;break}}catch{}
}
if(!original){console.log('SKIP original kernel not reachable in git history (shallow clone)');process.exit(0)}
// Wave bank and tanh table exactly as the app builds them (wave-bank worker and Entrophon host).
function bank(){let o=new Float32Array(782718),s=[new Float64Array(2048),new Float64Array(2048),new Float64Array(2048)];for(let e=0;e<2048;e++)o[e]=Math.sin(e/2048*2*Math.PI);o[2048]=0;
 for(let e=1;e<=127;e++){let n=[e%2?4/(e*Math.PI):0,(e%2?1:-1)*2/(e*Math.PI),e%2?8*(e%4===1?1:-1)/(Math.PI*e)**2:0];for(let a=0;a<2048;a++){let r=Math.sin(2*Math.PI*e*a/2048);for(let t=0;t<3;t++)s[t][a]+=r*n[t],o[(1+t*127+e-1)*2049+a]=s[t][a]}}
 for(let e=0;e<3;e++){let n=0;for(let t=0;t<2048;t++)n=Math.max(n,Math.abs(s[e][t]));let a=(1+e*127)*2049,r=a+127*2049;for(let t=a;t<r;t++)o[t]/=n}return o}
const BANK=bank(),TANH=Float64Array.from({length:65537},(_,i)=>Math.tanh((i/65536)*8));
const mods={orig:new WebAssembly.Module(original),krate:new WebAssembly.Module(patched)};
function kernel(m){const e=new WebAssembly.Instance(m,{env:{exp:Math.exp,cos:Math.cos,sin:Math.sin,pow:Math.pow}}).exports;assert.equal(e.xen_wasm_init_profile(48000,1),0);
 new Float64Array(e.memory.buffer,e.xen_wasm_wave_tanh_ptr()>>>0,65537).set(TANH);new Float32Array(e.memory.buffer,e.xen_wasm_wave_bank_ptr()>>>0,782718).set(BANK);
 assert.equal(e.xen_wasm_wave_set_tanh(65537),0);assert.equal(e.xen_wasm_wave_set_bank(782718),0);return e}
function render(m,program,start=256,notes=3){const e=kernel(m);let tok=1,total=0;
 for(let n=0;n<notes;n++)for(const x of program){const r=Uint32Array.from(x.record);r[1]=tok++;r[2]=e.xen_wasm_epoch();const at=start+x.offset+n*3000;r[3]=at;r[4]=0;
  new Uint32Array(e.memory.buffer,e.xen_wasm_record_scratch_ptr()>>>0,64).set(r);assert.equal(e.xen_wasm_submit_record(e.xen_wasm_record_scratch_ptr()>>>0,64),0);total=Math.max(total,at+r[26]+256)}
 const Q=Math.ceil(total/128),out=Array.from({length:10},()=>new Float32Array(Q*128));
 for(let q=0;q<Q;q++){assert.equal(e.xen_wasm_render(128),0);const ptr=[e.xen_wasm_output_l_ptr(),e.xen_wasm_output_r_ptr(),...Array.from({length:8},(_,i)=>e.xen_wasm_output_aux_ptr(i))];ptr.forEach((p,c)=>out[c].set(new Float32Array(e.memory.buffer,p>>>0,128),q*128))}
 return out.map(c=>c.subarray(start))}
const programs=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/c11_krate/legacy_programs.json'),'utf8'));
const rows=[];
for(const [name,program] of Object.entries(programs)){
 const a=render(mods.orig,program),b=render(mods.krate,program);let sig=0,err=0;
 for(let c=0;c<10;c++)for(let i=0;i<a[c].length;i++){sig+=a[c][i]**2;err+=(a[c][i]-b[c][i])**2}
 assert(sig>0,name+' renders sound');
 const snr=err?10*Math.log10(sig/err):Infinity;rows.push([name,snr]);
 if(name==='entrophon')assert.equal(err,0,'Entrophon is bit-identical');else assert(snr>=58,name+' SNR '+snr.toFixed(1)+' dB');
 // time invariance: the coefficient phase follows the note, not the kernel clock
 const s=render(mods.krate,program,256+3,1),t=render(mods.krate,program,256,1);for(let c=0;c<10;c++)for(let i=0;i<Math.min(s[c].length,t[c].length)-8;i++)if(s[c][i]!==t[c][i])assert.fail(name+': start frame changes the PCM');
}
console.log('PASS C11 k-rate kernel vs original',rows.map(([n,s])=>n+' '+(Number.isFinite(s)?s.toFixed(1)+'dB':'exact')).join(', '));
