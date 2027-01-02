/**
 * Entrophon AudioWorklet Source & Resident Voice Backend
 *
 * Part 1 of the Entrophon backend (split with 02b_particle_fx_and_async_samples.js).
 * Contains the Entrophon worklet processor source, voice pooling, and resident node orchestration.
 */
/* @xen-minify-worklet */
const T8 = 'const __waveU=new Uint32Array(64),__waveF=new Float32Array(__waveU.buffer);\nfunction __waveValid(record){if(record.length!==64||(record[0]&255)!==3||(record[0]>>>8&255)!==1||record[5]>2||(record[7]&~0x100ff)!==0||(record[7]&255)>4||(record[44]&~255)!==0||record[26]<2||record[26]>sampleRate*120)return false;__waveU.set(record);for(let i=8;i<58;i++)if(i!==26&&i!==44&&!Number.isFinite(__waveF[i]))return false;return true}\nvar se=Object.defineProperty;\nvar ae=(o,t,e)=>t in o?se(o,t,{\nenumerable:!0,configurable:!0,writable:!0,value:e}\n):o[t]=e;\nvar s=(o,t,e)=>ae(o,typeof t!="symbol"?t+"":t,e);\nvar y={\nMETA:0,TOKEN:1,EPOCH:2,FRAME_LO:3,FRAME_HI:4,TONE_COUNT:5,EVENT_ID:6,RESERVED:7,TONES:8}\n,k=7,L={\nFREQ_HZ:0,GAIN:1,CUTOFF_HZ:2,RESONANCE:3,DELAY_FRAMES:4,DURATION_FRAMES:5,WAVEFORM:6}\n;\nfunction B(o){\nif(o.length!==64)return!1;\nlet t=o[y.META]>>>0;\nif((t&255)!==1||(t>>>8&255)!==1)return!1;\nlet e=o[y.TONE_COUNT]>>>0;\nreturn e>=1&&e<=8}\nvar oe=1,P=2,he=64;\nvar ce=6,le=3,b=8,ue=16384,u={\nMETA:0,TOKEN:1,EPOCH:2,FRAME_LO:3,FRAME_HI:4,BASE_COUNT:5,COLOR_COUNT:6,FLAGS:7,BASE_FREQS:8,COLOR_FREQS:14,COLOR_GAINS:17,PEAK_GAIN:20,SUSTAIN_GAIN:21,ATTACK_FRAMES:22,DECAY_FRAMES:23,RELEASE_START_FRAMES:24,RELEASE_FRAMES:25,STOP_AFTER_FRAMES:26,PITCH_BEND_MUL:27,PITCH_BEND_FRAMES:28,FILTER_START_HZ:29,FILTER_PEAK_HZ:30,FILTER_END_HZ:31,FILTER_ATTACK_FRAMES:32,FILTER_DECAY_FRAMES:33,FILTER_Q:34,PRE_DRIVE_GAIN:35,DRIVE_AMOUNT:36,BODY_FREQ_HZ:37,BODY_Q:38,BODY_GAIN:39,DELAY_FRAMES:40,DELAY_WET_GAIN:41,DELAY_FEEDBACK:42,NORMALIZATION_GAIN:43,AUX_ROUTE_MASK:44,EVENT_ID:45}\n;\nconst __entFiniteFields=[20,21,27,29,30,31,34,35,36,37,38,39,41,42,43];\nfunction H(o){\nif(o.length!==he)return!1;\nlet t=o[u.META]>>>0;\nif((t&255)!==P||(t>>>8&255)!==oe)return!1;\nlet e=o[u.BASE_COUNT]>>>0,r=o[u.COLOR_COUNT]>>>0;\nif(e<1||e>ce||r>le)return!1;\nlet n=o[u.FLAGS]>>>0;\nif((n&~0x10303)!==0||(n&255)>3||(n>>>8&255)>3||(o[u.AUX_ROUTE_MASK]&-64)!==0)return!1;\n__waveU.set(o);let a=__waveF;\nfor(let c=0;\nc<e;\nc++)if(!Number.isFinite(a[u.BASE_FREQS+c])||a[u.BASE_FREQS+c]<=0)return!1;\nfor(let c=0;\nc<r;\nc++)if(!Number.isFinite(a[u.COLOR_FREQS+c])||a[u.COLOR_FREQS+c]<=0||!Number.isFinite(a[u.COLOR_GAINS+c]))return!1;\nfor(let i=0;i<__entFiniteFields.length;i++)if(!Number.isFinite(a[__entFiniteFields[i]]))return!1;\nreturn!(a[u.PEAK_GAIN]<=0||a[u.PITCH_BEND_MUL]<=0||a[u.FILTER_START_HZ]<=0||a[u.FILTER_Q]<=0||a[u.BODY_FREQ_HZ]<=0||a[u.BODY_Q]<=0||a[u.NORMALIZATION_GAIN]<=0||o[u.ATTACK_FRAMES]>>>0<1||o[u.RELEASE_FRAMES]>>>0<1||o[u.STOP_AFTER_FRAMES]>>>0<2||o[u.RELEASE_START_FRAMES]>>>0>=o[u.STOP_AFTER_FRAMES]>>>0||o[u.DELAY_FRAMES]>>>0>=ue)}\nvar v=64,W=256;\nfunction Q(o){\nif(o.length!==v)return!1;\nlet t=o[0]&255;\nreturn t===1?B(o):t===P?H(o):t===3?__waveValid(o):!1}\nvar S=class{\nconstructor(t,e){\ns(this,"_type");\ns(this,"_capacity");\ns(this,"buf");\ns(this,"write_ptr");\ns(this,"read_ptr");\ns(this,"storage");\nif(e.BYTES_PER_ELEMENT===void 0)throw TypeError("Pass a concrete typed array class as second argument");\nthis._type=e,this._capacity=(t.byteLength-8)/e.BYTES_PER_ELEMENT,this.buf=t,this.write_ptr=new Uint32Array(this.buf,0,1),this.read_ptr=new Uint32Array(this.buf,4,1),this.storage=new e(this.buf,8,this._capacity)}\nstatic getStorageForCapacity(t,e){\nif(!e.BYTES_PER_ELEMENT)throw TypeError("Pass in an ArrayBuffer subclass");\nlet r=8+(t+1)*e.BYTES_PER_ELEMENT;\nreturn new SharedArrayBuffer(r)}\ntype(){\nreturn this._type.name}\npush(t,e,r=0){\nlet n=Atomics.load(this.read_ptr,0),a=Atomics.load(this.write_ptr,0);\nif((a+1)%this._storage_capacity()===n)return 0;\nlet i=e!==void 0?e:t.length,c=Math.min(this._available_write(n,a),i),l=Math.min(this._storage_capacity()-a,c),p=c-l;\nreturn this._copy(t,r,this.storage,a,l),this._copy(t,r+l,this.storage,0,p),Atomics.store(this.write_ptr,0,(a+c)%this._storage_capacity()),c}\nwriteCallback(t,e){\nlet r=Atomics.load(this.read_ptr,0),n=Atomics.load(this.write_ptr,0);\nif((n+1)%this._storage_capacity()===r)return 0;\nlet a=Math.min(this._available_write(r,n),t),i=Math.min(this._storage_capacity()-n,a),c=a-i,l=new this._type(this.storage.buffer,8+n*this.storage.BYTES_PER_ELEMENT,i),p=new this._type(this.storage.buffer,8,c),h=e(l,p)||a;\nreturn Atomics.store(this.write_ptr,0,(n+h)%this._storage_capacity()),h}\nwriteCallbackWithOffset(t,e){\nlet r=Atomics.load(this.read_ptr,0),n=Atomics.load(this.write_ptr,0);\nif((n+1)%this._storage_capacity()===r)return 0;\nlet a=Math.min(this._available_write(r,n),t),i=Math.min(this._storage_capacity()-n,a),c=a-i,l=e(this.storage,n,i,0,c)||a;\nreturn Atomics.store(this.write_ptr,0,(n+l)%this._storage_capacity()),l}\npop(t,e,r=0){\nlet n=Atomics.load(this.read_ptr,0),a=Atomics.load(this.write_ptr,0);\nif(a===n)return 0;\nlet i=e!==void 0?e:t.length,c=Math.min(this._available_read(n,a),i),l=Math.min(this._storage_capacity()-n,c),p=c-l;\nreturn this._copy(this.storage,n,t,r,l),this._copy(this.storage,0,t,r+l,p),Atomics.store(this.read_ptr,0,(n+c)%this._storage_capacity()),c}\nempty(){\nlet t=Atomics.load(this.read_ptr,0);\nreturn Atomics.load(this.write_ptr,0)===t}\nfull(){\nlet t=Atomics.load(this.read_ptr,0);\nreturn(Atomics.load(this.write_ptr,0)+1)%this._storage_capacity()===t}\ncapacity(){\nreturn this._capacity-1}\navailableRead(){\nlet t=Atomics.load(this.read_ptr,0),e=Atomics.load(this.write_ptr,0);\nreturn this._available_read(t,e)}\navailable_read(){\nreturn this.availableRead()}\navailableWrite(){\nlet t=Atomics.load(this.read_ptr,0),e=Atomics.load(this.write_ptr,0);\nreturn this._available_write(t,e)}\navailable_write(){\nreturn this.availableWrite()}\n_available_read(t,e){\nreturn(e+this._storage_capacity()-t)%this._storage_capacity()}\n_available_write(t,e){\nreturn this.capacity()-this._available_read(t,e)}\n_storage_capacity(){\nreturn this._capacity}\n_copy(t,e,r,n,a){\nif(!a)return;\nif(e===0&&n+t.length<=this._storage_capacity()&&t.length===a){\nr.set(t,n);\nreturn}\nlet i=0,c=16;\nfor(;\ni<=a-c;\ni+=c)r[n+i]=t[e+i],r[n+i+1]=t[e+i+1],r[n+i+2]=t[e+i+2],r[n+i+3]=t[e+i+3],r[n+i+4]=t[e+i+4],r[n+i+5]=t[e+i+5],r[n+i+6]=t[e+i+6],r[n+i+7]=t[e+i+7],r[n+i+8]=t[e+i+8],r[n+i+9]=t[e+i+9],r[n+i+10]=t[e+i+10],r[n+i+11]=t[e+i+11],r[n+i+12]=t[e+i+12],r[n+i+13]=t[e+i+13],r[n+i+14]=t[e+i+14],r[n+i+15]=t[e+i+15];\nfor(;\ni<a;\ni++)r[n+i]=t[e+i]}\n}\n;\nvar C=class{\nconstructor(t,e){\nthis.ring=t;\nthis.wordsPerRecord=e;\nif(t.type()!=="Uint32Array")throw new TypeError("Uint32Array ring required")}\ntryPop(t){\nif(t.length<this.wordsPerRecord)throw new RangeError("target too small");\nreturn this.ring.availableRead()<this.wordsPerRecord?!1:this.ring.pop(t,this.wordsPerRecord)===this.wordsPerRecord}\nget availableRecords(){\nreturn Math.floor(this.ring.availableRead()/this.wordsPerRecord)}\n}\n;\nvar M=class{\nconstructor(t){\ns(this,"reader");\ns(this,"scratch",new Uint32Array(64));\nthis.reader=new C(new S(t,Uint32Array),64)}\ntryPop(){\nreturn this.reader.tryPop(this.scratch)?this.scratch:null}\nget availableRecords(){\nreturn this.reader.availableRecords}\n}\n;\nfunction K(){\nreturn{\nenv:{\nexp:Math.exp,cos:Math.cos,sin:Math.sin,pow:Math.pow}\n}\n}\n// HOLD-STEM-01: one compiled module per wasmBytes buffer; tap producers instantiate it, they never recompile it.\nconst __c11Modules=new WeakMap();\nasync function pe(o){\nlet t;\nif(o.compiledModule instanceof WebAssembly.Module)t=new WebAssembly.Instance(o.compiledModule,K());\nelse if(o.wasmBytes instanceof ArrayBuffer){let m=__c11Modules.get(o.wasmBytes);if(!m){m=await WebAssembly.compile(o.wasmBytes);__c11Modules.set(o.wasmBytes,m)}t=new WebAssembly.Instance(m,K())}\nelse throw new Error("INIT requires compiledModule or wasmBytes");\nreturn t.exports}\n// PCM copies own no musical state. Prepared views are recreated only when\n// the bridge\'s WebAssembly memory buffer changes, never on an ordinary block.\nclass __C11OutputWriter {\n  constructor(left, right, aux, maxFrames) {\n    this.sources = [left, right, ...aux];\n    this.prefixes = Array(maxFrames + 1).fill(null);\n    for (const frames of [32, 64, 128, 256, 512, 1024]) {\n      if (frames > maxFrames) continue;\n      this.prefixes[frames] = this.sources.map(source => source.subarray(0, frames));\n    }\n  }\n  writeChannel(target, sourceIndex, offset, frames, prefixes) {\n    if (prefixes && prefixes[sourceIndex].length === frames &&\n        target.length >= offset + frames && typeof target.set === \'function\') {\n      target.set(prefixes[sourceIndex], offset);\n    } else {\n      // Unusual chunk lengths and short destinations retain the old indexed\n      // write semantics, including ignored writes outside a typed array.\n      const source = this.sources[sourceIndex];\n      for (let i = 0; i < frames; i++) target[offset + i] = source[i];\n    }\n  }\n  write(outputs, offset, frames, profile) {\n    const prefixes = this.prefixes[frames];\n    const main = outputs[0], left = main[0], right = main[1] ?? left;\n    if (left !== right && left.buffer && left.buffer === right.buffer &&\n        left.byteOffset < right.byteOffset + right.byteLength &&\n        right.byteOffset < left.byteOffset + left.byteLength) {\n      // Web Audio channels are disjoint. Preserve the old interleaving even\n      // for artificial overlapping test views rather than broadening it.\n      for (let i = 0; i < frames; i++) {\n        left[offset + i] = this.sources[0][i];\n        right[offset + i] = this.sources[1][i];\n      }\n    } else {\n      this.writeChannel(left, 0, offset, frames, prefixes);\n      // Mono main historically keeps the right sample; preserve that policy.\n      this.writeChannel(right, 1, offset, frames, prefixes);\n    }\n    if (profile !== 1) return;\n    for (let route = 0; route < 8; route++) {\n      const channels = outputs[route + 1];\n      if (!channels?.[0]) continue;\n      const first = channels[0], second = channels[1] ?? first;\n      this.writeChannel(first, route + 2, offset, frames, prefixes);\n      if (second !== first) this.writeChannel(second, route + 2, offset, frames, prefixes);\n    }\n  }\n}\n\nasync function Y(o,t){\nlet e=await pe(o),r=Number(o.profile)>>>0,n=typeof e.xen_wasm_init_profile=="function"?e.xen_wasm_init_profile(Math.round(t),r):r===0?e.xen_wasm_init(Math.round(t)):-1;\nif(n!==0)throw new Error(`xen_wasm_init_profile failed: ${n}\n`);\nlet a=e.xen_wasm_max_render_frames()>>>0,i=e.xen_wasm_record_scratch_ptr()>>>0,c=e.xen_wasm_output_l_ptr()>>>0,l=e.xen_wasm_output_r_ptr()>>>0,p=Array.from({\nlength:b}\n,(f,O)=>e.xen_wasm_output_aux_ptr(O)>>>0);\nif(!a||p.some(f=>!f))throw new Error("invalid C11 output buffers");\nlet h=e.memory.buffer,m=new Uint32Array(h,i,v),A=new Float32Array(h,c,a),d=new Float32Array(h,l,a),_=p.map(f=>new Float32Array(h,f,a)),writer=new __C11OutputWriter(A,d,_,a),R=()=>{\ne.memory.buffer!==h&&(h=e.memory.buffer,m=new Uint32Array(h,i,v),A=new Float32Array(h,c,a),d=new Float32Array(h,l,a),_=p.map(f=>new Float32Array(h,f,a)),writer=new __C11OutputWriter(A,d,_,a))}\n,g=f=>f.length!==v?-1:(R(),m.set(f),e.xen_wasm_submit_record(i,v)|0),F=0;\nlet waveReady=false,waveNoiseReady=false;\nconst loadNoise=samples=>{if(!(samples instanceof Float32Array)||!samples.length||samples.length>192000)return false;new Float32Array(e.memory.buffer,e.xen_wasm_wave_noise_ptr()>>>0,samples.length).set(samples);return waveNoiseReady=e.xen_wasm_wave_set_noise(samples.length)===0};\nif(r===1&&o.waveBank instanceof Float32Array&&o.waveBank.length===782718&&o.waveTanh instanceof Float64Array&&o.waveTanh.length===65537){new Float64Array(e.memory.buffer,e.xen_wasm_wave_tanh_ptr()>>>0,65537).set(o.waveTanh);new Float32Array(e.memory.buffer,e.xen_wasm_wave_bank_ptr()>>>0,782718).set(o.waveBank);waveReady=e.xen_wasm_wave_set_tanh(65537)===0&&e.xen_wasm_wave_set_bank(782718)===0;if(waveReady&&o.waveNoise)loadNoise(o.waveNoise);}\nreturn{\nget waveReady(){return waveReady},get waveNoiseReady(){return waveNoiseReady},loadWaveNoise:loadNoise,memory:e.memory,maxRenderFrames:a,get epoch(){\nreturn e.xen_wasm_epoch()>>>0}\n,get renderedFrames(){\nreturn F}\n,submitRecord:g,submitTonePlan:g,panic(){\nreturn e.xen_wasm_panic()>>>0}\n,rebasePendingEntrophon(f){\nreturn!Number.isInteger(f)||f<-2147483647||f>2147483647||typeof e.xen_wasm_rebase_entrophon_pending!="function"?-1:e.xen_wasm_rebase_entrophon_pending(f|0)|0}\n,controlEntrophon(token,epoch,op,pitch,gain,ramp,releaseFrames){\nreturn e.xen_wasm_control_entrophon(token,epoch,op,pitch,gain,ramp,releaseFrames)|0}\n,render(f){\nif(f<1||f>a)throw new RangeError("render frames");\nlet O=e.xen_wasm_render(f)|0;\nif(O!==0)throw new Error(`xen_wasm_render failed: ${O}\n`);\nF+=f,R()}\n,writeOutputs(outputs,offset,frames){R();writer.write(outputs,offset,frames,r)},outputLeft(){\nreturn R(),A}\n,outputRight(){\nreturn R(),d}\n,outputAux(f){\nif(R(),!Number.isInteger(f)||f<0||f>=_.length)throw new RangeError("aux route");\nreturn _[f]}\n,destroy(){\ne.xen_wasm_destroy()}\n}\n}\nvar me=256,de=384;\nvar E=64,V=32;\nfunction q(o,t){\nreturn Math.max(1,Math.floor((o===1?de:me)*48e3/t))}\nfunction X(o){\nif((o[0]&255)===3)return o[5]===1?4:2;return(o[0]&255)===1?o[y.TONE_COUNT]*2:6+2*(o[u.BASE_COUNT]+o[u.COLOR_COUNT])+(o[u.DELAY_FRAMES]?4:0)}\nfunction z(o){\nreturn(o[0]&255)===1?o[y.TONE_COUNT]:1}\nfunction Z(o){\nif((o[0]&255)===2||(o[0]&255)===3)return o[u.STOP_AFTER_FRAMES];\nlet t=0;\nfor(let e=0;\ne<o[y.TONE_COUNT];\ne++){\nlet r=y.TONES+e*k;\nt=Math.max(t,o[r+L.DELAY_FRAMES]+o[r+L.DURATION_FRAMES])}\nreturn t}\n// Shared by host and processor; 64 fixed slots, two occupancy words.\n// Physical slot IDs and lowest-free-slot allocation remain unchanged.\nvar w = class {\n  constructor(unitLimit, voiceLimit) {\n    this.unitLimit = unitLimit;\n    this.voiceLimit = voiceLimit;\n    this.tokens = new Uint32Array(64);\n    this.units = new Uint32Array(64);\n    this.voices = new Uint32Array(64);\n    this.frames = new Float64Array(64);\n    this.ends = new Float64Array(64);\n    this.states = new Uint8Array(64);\n    this.usedUnits = 0;\n    this.usedVoices = 0;\n    this.count = 0;\n    this.activeLo = 0;\n    this.activeHi = 0;\n    this.nextTransition = 0;\n  }\n  find(token) {\n    for (let word = 0; word < 2; word++) {\n      let mask = word === 0 ? this.activeLo : this.activeHi;\n      while (mask) {\n        const slot = word * 32 + 31 - Math.clz32(mask & -mask);\n        if (this.tokens[slot] === token) return slot;\n        mask = (mask & (mask - 1)) >>> 0;\n      }\n    }\n    return -1;\n  }\n  fits(units, voices) {\n    return Number.isInteger(units) && units > 0 &&\n      Number.isInteger(voices) && voices > 0 && this.count < 64 &&\n      this.usedUnits + units <= this.unitLimit &&\n      this.usedVoices + voices <= this.voiceLimit;\n  }\n  reserve(token, units, voices, frame, end = Infinity) {\n    if (!token || this.find(token) >= 0 || !this.fits(units, voices)) return -1;\n    const freeLo = (~this.activeLo) >>> 0;\n    const free = freeLo || ((~this.activeHi) >>> 0);\n    if (!free) return -1;\n    const slot = (freeLo ? 0 : 32) + 31 - Math.clz32(free & -free);\n    this.nextTransition = 0;\n    this.states[slot] = 1;\n    this.tokens[slot] = token;\n    this.units[slot] = units;\n    this.voices[slot] = voices;\n    this.frames[slot] = frame;\n    this.ends[slot] = end;\n    if (slot < 32) this.activeLo = (this.activeLo | (1 << slot)) >>> 0;\n    else this.activeHi = (this.activeHi | (1 << (slot - 32))) >>> 0;\n    this.usedUnits += units;\n    this.usedVoices += voices;\n    this.count++;\n    return slot;\n  }\n  reduce(slot, units, voices) {\n    if (!this.states[slot] || units > this.units[slot] || voices > this.voices[slot]) return false;\n    this.usedUnits -= this.units[slot] - units;\n    this.usedVoices -= this.voices[slot] - voices;\n    this.units[slot] = units;\n    this.voices[slot] = voices;\n    return true;\n  }\n  release(slot) {\n    if (slot < 0 || !this.states[slot]) return;\n    this.usedUnits -= this.units[slot];\n    this.usedVoices -= this.voices[slot];\n    this.count--;\n    this.nextTransition = 0;\n    this.states[slot] = 0;\n    if (slot < 32) this.activeLo = (this.activeLo & ~(1 << slot)) >>> 0;\n    else this.activeHi = (this.activeHi & ~(1 << (slot - 32))) >>> 0;\n  }\n  clear() {\n    this.nextTransition = 0;\n    this.states.fill(0);\n    this.usedUnits = 0;\n    this.usedVoices = 0;\n    this.count = 0;\n    this.activeLo = 0;\n    this.activeHi = 0;\n  }\n}\n\n;\nfunction $(o){\nreturn(o[0]&65536)!==0}\nvar x=class{\nconstructor(t){\nthis.names=t;\ns(this,"values");\nthis.values=new Float64Array(t.length)}\nadd(t,e=1){\nthis.values[t]+=e}\nsnapshot(){\nreturn Object.fromEntries(this.names.map((t,e)=>[t,this.values[e]]))}\n}\n,N=class{\nconstructor(t){\nthis.upperInclusive=t;\ns(this,"values");\ns(this,"count",0);\ns(this,"min",1/0);\ns(this,"max",-1/0);\ns(this,"invalid",0);\nthis.values=new Float64Array(t.length+1)}\nobserve(t){\nif(!Number.isFinite(t)){\nthis.invalid++;\nreturn}\nthis.count++,this.min=Math.min(this.min,t),this.max=Math.max(this.max,t);\nlet e=0;\nfor(;\ne<this.upperInclusive.length&&t>this.upperInclusive[e];\n)e++;\nthis.values[e]++}\nsnapshot(){\nreturn{\nupperInclusive:[...this.upperInclusive],counts:Array.from(this.values),count:this.count,min:this.count?this.min:null,max:this.count?this.max:null,invalid:this.invalid}\n}\n}\n;\nvar J=[-1024,-256,-128,-1,0,128,256,512,1024];\nvar j=["inactive","stale","badRecordOrProfile","oldEpoch","reservationCapacity","portQueueFull","kernelNonzero","badBuffer"];\nvar ee=["contextDiscontinuity","explicitMute","explicitPanic","stop"];\nvar Ee=V,I=128,te=-10,re=-3,D=-1,ne=-4,ie=-2,U=class extends AudioWorkletProcessor{\nconstructor(e){\nsuper(e);\ns(this,"bridge",null);\ns(this,"ring",null);\ns(this,"ready",!1);\ns(this,"muted",!0);\ns(this,"initializing",!1);\ns(this,"stopped",!1);\ns(this,"profile",0);\ns(this,"reservations",null);\ns(this,"lastContextEnd",null);\ns(this,"liveReservations",new Uint8Array(E));\nthis.heldReservations=new Uint8Array(E);this.heldReleases=new Uint8Array(E);\nthis.controlDirty=false;this.controlActiveLo=0;this.controlActiveHi=0;this.controlTokens=new Uint32Array(64);this.controlOps=new Uint8Array(64);\nthis.controlPitch=new Float32Array(64);this.controlGain=new Float32Array(64);\nthis.controlRamp=new Uint32Array(64);this.controlRelease=new Uint32Array(64);this.controlSteal=new Uint8Array(64);\ns(this,"preservedLiveContextGaps",0);\ns(this,"preservedExactQuantumRepeats",0);\ns(this,"preservedEntrophonContextGaps",0);\ns(this,"preservedEntrophonExactQuantumRepeats",0);\ns(this,"entrophonContextRebases",0);\ns(this,"entrophonContextStaleCancelled",0);\ns(this,"entrophonContextRebaseFallbacks",0);\ns(this,"entrophonContextDeclicks",0);\ns(this,"entrophonContextDeclickRemaining",0);\ns(this,"entrophonContextDeclickTotal",0);\ns(this,"entrophonContextDeclickMainL",0);\ns(this,"entrophonContextDeclickMainR",0);\ns(this,"entrophonContextDeclickAux",new Float32Array(b));\ns(this,"lastMainL",0);\ns(this,"lastMainR",0);this.lastMain=new Float64Array(2);\ns(this,"lastAux",new Float32Array(b));\ns(this,"liveImmediateAccepted",0);\ns(this,"portQueue",Array(I).fill(null));\ns(this,"portRead",0);\ns(this,"portWrite",0);\ns(this,"portCount",0);\ns(this,"portQueueHighWater",0);\ns(this,"fenceReasons",new x(ee));\ns(this,"rejectReasons",new x(j));\ns(this,"kernelReturns",new x(["arg","capacity","stale","epoch","state","other"]));\ns(this,"contextGaps",new N([-1024,-128,-1,0,1,127,128,256,512,1024,4096]));\ns(this,"targetSlack",new N(J));\ns(this,"quantumFrames",new N([0,64,128,256,512,1024]));\ns(this,"callbacks",0);\ns(this,"lastContextGapFrames",0);\ns(this,"maxAbsContextGapFrames",0);\ns(this,"lastQuantumFrames",0);\ns(this,"fencedReservations",0);\ns(this,"fencedStartedReservations",0);\ns(this,"fencedQueuedRecords",0);\ns(this,"consumed",0);\ns(this,"submittedToKernel",0);\ns(this,"kernelAccepted",0);\ns(this,"normalEnds",0);\nthis.completionBatchVersion=0;\nthis.completionRecords=new Float64Array(192);\nthis.completionViews=Array(65).fill(null);\nfor(let count=2;count<=64;count++)this.completionViews[count]=new Float64Array(count*3);\ns(this,"started",0);\nlet r=e.processorOptions?.tonePlanSAB;\ntypeof SharedArrayBuffer<"u"&&r instanceof SharedArrayBuffer&&(this.ring=new M(r)),this.port.onmessage=n=>{\nthis.onMessage(n.data)}\n;\ntry{\nthis.port.start()}\ncatch{\n}\n}\ndiagnosticSnapshot(){\nreturn{\nholdResidentStarts:this.holdResidentStarts??0,holdResidentDrops:this.holdResidentDrops??0,holdCompleteSteps:this.holdCompleteSteps??0,holdPartialSteps:this.holdPartialSteps??0,holdSilentSteps:this.holdSilentSteps??0,holdLeadRejected:this.holdLeadRejected??0,holdGroupDrops:this.holdGroupDrops??0,holdTapStarts:this.holdTapStarts??0,holdPrefixStartedSteps:this.holdPrefixStartedSteps??0,holdPrefixUnderruns:this.holdPrefixUnderruns??0,holdPrefixFailedSteps:this.holdPrefixFailedSteps??0,holdTapOverflow:this.holdTapOverflow??0,holdPlanModes:this.holdPlanModes??null,holdStemCacheHits:this.holdStemCacheHits??0,holdStemCacheMisses:this.holdStemCacheMisses??0,holdStemCacheEntries:this.holdStemCache?.size??0,holdStemCacheBytes:this.holdStemCacheBytes??0,holdProducersCreated:this.holdProducersCreated??0,holdPrepDeferredStarts:this.holdPrepDeferredStarts??0,holdProducersResident:this.holdProducers?.length??0,holdTapReadersMax:this.holdTapReadersMax??0,holdLateAfterStop:this.holdLateAfterStop??0,holdMissedSteps:this.holdMissedSteps??0,holdDropReasons:this.holdDropReasons??null,profile:this.profile,epoch:this.bridge?.epoch??0,active:this.ready&&!this.muted,contextFrame:currentFrame,renderedFrames:this.bridge?.renderedFrames??0,callbacks:this.callbacks,fenceReasons:this.fenceReasons.snapshot(),contextGaps:this.contextGaps.snapshot(),lastContextGapFrames:this.lastContextGapFrames,maxAbsContextGapFrames:this.maxAbsContextGapFrames,lastQuantumFrames:this.lastQuantumFrames,quantumFrames:this.quantumFrames.snapshot(),preservedLiveContextGaps:this.preservedLiveContextGaps,preservedExactQuantumRepeats:this.preservedExactQuantumRepeats,preservedEntrophonContextGaps:this.preservedEntrophonContextGaps,preservedEntrophonExactQuantumRepeats:this.preservedEntrophonExactQuantumRepeats,entrophonContextRebases:this.entrophonContextRebases,entrophonContextStaleCancelled:this.entrophonContextStaleCancelled,entrophonContextRebaseFallbacks:this.entrophonContextRebaseFallbacks,entrophonContextDeclicks:this.entrophonContextDeclicks,entrophonContextDeclickRemaining:this.entrophonContextDeclickRemaining,liveImmediateAccepted:this.liveImmediateAccepted,fencedReservations:this.fencedReservations,fencedStartedReservations:this.fencedStartedReservations,fencedQueuedRecords:this.fencedQueuedRecords,consumed:this.consumed,rejectReasons:this.rejectReasons.snapshot(),kernelReturns:this.kernelReturns.snapshot(),submittedToKernel:this.submittedToKernel,kernelAccepted:this.kernelAccepted,normalEnds:this.normalEnds,started:this.started,targetSlackFrames:this.targetSlack.snapshot(),pendingPortRecords:this.portCount,portQueueHighWater:this.portQueueHighWater,reservations:this.reservations?.count??0}\n}\nreject(e,r){\nreturn this.rejectReasons.add(e),r}\nsessionState(){\nthis.port.postMessage({\ntype:"SESSION_STATE",epoch:this.bridge?.epoch??0,active:this.ready&&!this.muted}\n)}\nfinishRecord(e,r,n){\nlet a=e[1],i=e[2];\nif(r!==0&&this.profile===1)this.forgetEntrophonControl(a);\nn?this.port.postMessage({\ntype:"HOT_BUFFER_RETURN",buffer:e.buffer,token:a,epoch:i,result:r,kernelAcceptedTotal:this.kernelAccepted,startedTotal:this.started,normalEndsTotal:this.normalEnds}\n,[e.buffer]):r!==0&&this.port.postMessage({\ntype:"RECORD_RESULT",token:a,epoch:i,result:r,kernelAcceptedTotal:this.kernelAccepted,startedTotal:this.started,normalEndsTotal:this.normalEnds}\n)}\ndrainPort(e){\nfor(;\nthis.portCount;\n){\nlet r=this.popPort();\nthis.rejectReasons.add(3),this.finishRecord(r,e,!0)}\n}\npopPort(){\nif(!this.portCount)return null;\nlet e=this.portQueue[this.portRead];\nreturn this.portQueue[this.portRead]=null,this.portRead=(this.portRead+1)%I,this.portCount--,e}\nfence(e){this.holdPlans?.fill(null);if(this.holdStemReaders)this.holdStemReaders.length=0;\nthis.fenceReasons.add(e),this.fencedQueuedRecords+=this.portCount;\nlet r=!1;\nthis.controlTokens.fill(0);this.controlActiveLo=0;this.controlActiveHi=0;this.controlDirty=false;this.heldReservations.fill(0);this.heldReleases.fill(0);\nif(this.reservations)for(let n of this.reservations.states)n&&this.fencedReservations++,n===2&&(this.fencedStartedReservations++,r=this.profile===1);\ne===0&&r&&this.armEntrophonContextDeclick(),this.bridge?.panic(),this.reservations?.clear(),this.drainPort(ne)}\narmEntrophonContextDeclick(){\nlet e=Math.max(32,Math.round(sampleRate*.003));\nthis.entrophonContextDeclickTotal=e,this.entrophonContextDeclickRemaining=e,this.entrophonContextDeclickMainL=this.lastMain[0],this.entrophonContextDeclickMainR=this.lastMain[1];\nfor(let r=0;\nr<b;\nr++)this.entrophonContextDeclickAux[r]=this.lastAux[r];\nthis.entrophonContextDeclicks++}\napplyEntrophonContextDeclick(e){\nif(this.entrophonContextDeclickRemaining<=0||this.entrophonContextDeclickTotal<=0)return;\nlet r=e[0],n=r?.[0],a=r?.[1]??r?.[0];\nif(!n||!a)return;\nlet i=this.entrophonContextDeclickTotal,c=this.entrophonContextDeclickRemaining;\nfor(let l=0;\nl<n.length&&c>0;\nl++,c--){\nlet p=c/i;\nn[l]+=this.entrophonContextDeclickMainL*p;if(a!==n)a[l]+=this.entrophonContextDeclickMainR*p;\nfor(let h=0;\nh<b;\nh++){\nlet m=e[h+1],A=m?.[0],d=m?.[1]??m?.[0];\nif(!A||!d)continue;\nlet _=this.entrophonContextDeclickAux[h]*p;\nA[l]+=_;if(d!==A)d[l]+=_}\n}\nthis.entrophonContextDeclickRemaining=c}\ncaptureLastOutputSamples(e){\nlet r=e[0],n=r?.[0],a=r?.[1]??r?.[0];\nn?.length&&(this.lastMain[0]=n[n.length-1]),a?.length&&(this.lastMain[1]=a[a.length-1]);\nfor(let i=0;\ni<b;\ni++){\nlet l=e[i+1]?.[0];\nl?.length&&(this.lastAux[i]=l[l.length-1])}\n}\nclearUnwrittenOutputs(outputs, frames) {\n  for (let output = 0; output < outputs.length; output++) {\n    const channels = outputs[output];\n    if (!channels) continue;\n    const written = output === 0 || (this.profile === 1 && output <= 8);\n    for (let channel = 0; channel < channels.length; channel++) {\n      const target = channels[channel];\n      if (!target) continue;\n      // Without channel 0, the original Aux copy loop skips this output.\n      const start = written && channel < 2 && channels[0] ? frames : 0;\n      if (target.length > start) target.fill(0, start);\n    }\n  }\n}\nclearOutputRemainder(outputs, completedFrames) {\n  // Render failure before a chunk leaves that chunk and the remaining block\n  // silent, while earlier successfully copied chunks retain their samples.\n  for (const channels of outputs) {\n    if (!channels) continue;\n    for (const target of channels) {\n      if (target && target.length > completedFrames) target.fill(0, completedFrames);\n    }\n  }\n}\n\nclearOutputs(e){\nfor(let r of e)for(let n of r??[])n?.fill(0)}\ncanPreserveLiveTimeline(){\nif(this.profile!==0||!this.reservations)return!1;\nfor(let e=0;\ne<this.reservations.states.length;\ne++){\nlet r=this.reservations.states[e];\nif(r&&(r!==2||!this.liveReservations[e]))return!1}\nreturn!0}\ncanPreserveStartedEntrophonTimeline(){\nif(this.profile!==1||!this.reservations)return!1;\nlet e=!1;\nfor(let r=0;\nr<this.reservations.states.length;\nr++){\nlet n=this.reservations.states[r];\nif(n){\nif(n!==2)return!1;\ne=!0}\n}\nreturn e}\ntryRebaseEntrophonContext(e){\nlet r=this.bridge,n=this.reservations;\nif(this.profile!==1||!r||!n||!Number.isInteger(e))return!1;\nlet a=Math.ceil(sampleRate*.05);\nif(e < -a || e > 2147483647)return!1;\nn.nextTransition=0;\nlet i=0,c=0,l=-e;\nfor(let h=0;\nh<n.states.length;\nh++)n.states[h]===1&&(i++,n.frames[h]+l<r.renderedFrames&&c++);\nif(!i)return!0;\nif(r.rebasePendingEntrophon(l)!==c)return this.entrophonContextRebaseFallbacks++,!1;\nfor(let h=0;\nh<n.states.length;\nh++){\nif(n.states[h]!==1)continue;\nlet m=n.frames[h]+l;\nif(m<r.renderedFrames){\nlet A=n.tokens[h];\nthis.rejectReasons.add(1),this.entrophonContextStaleCancelled++,this.port.postMessage({\ntype:"RECORD_RESULT",token:A,epoch:r.epoch,result:re,kernelAcceptedTotal:this.kernelAccepted,startedTotal:this.started,normalEndsTotal:this.normalEnds}\n),n.release(h);\ncontinue}\nn.frames[h]=m,n.ends[h]+=l}\nreturn this.entrophonContextRebases++,!0}\ncanPreserveExactQuantumRepeat(){\nif(this.profile!==0||!this.reservations||this.portCount!==0||this.ring)return!1;\nlet e=!1;\nfor(let r=0;\nr<this.reservations.states.length;\nr++){\nlet n=this.reservations.states[r];\nif(n){\nif(n!==2||!this.liveReservations[r])return!1;\ne=!0}\n}\nreturn e}\nasync onMessage(e){\nif(e.type===\'HOLD_STOP\'){const __t=this.holdStopped??=[];if(!__t.includes(e.id)){__t.push(e.id);if(__t.length>256)__t.shift();}if(this.holdPlans)for(let k=0;k<16;k++)if(this.holdPlans[k]?.id===e.id)this.holdPlans[k]=null;return}\nif((e.type===\'HOLD_PLAN\'||e.type===\'HOLD_COMMIT\')&&this.holdStopped?.includes(e.id)){\n if(e.type!==\'HOLD_PLAN\')this.port.postMessage({type:\'HOLD_REJECT\',id:e.id,epoch:e.epoch,reason:\'gesture-stopped\'});\n this.holdLateAfterStop=(this.holdLateAfterStop??0)+1;return;\n}\nif(e.type===\'HOLD_COMMIT\'){\n const epoch=this.bridge?.epoch;\n const h=this.holdPlans?.find(h=>h?.id===e.id);\n const valid=this.profile===1&&this.ready&&!this.muted&&e.epoch===epoch&&h&&!h.committed&&\n  Number.isInteger(e.count)&&e.count>=1&&e.count<=24&&h.templates.filter(Boolean).length===e.count;\n if(valid){\n  // THUNDER-ONE: the commit is the ownership (as in Nodal, the clock travels with the first note; no READY/GO/FIRE round trips).\n  // Steps play live in the kernel until this worklet\'s own PCM of the note is ready (a few render quanta), then from that PCM.\n  h.nrec=e.count;const mode=(e.mode===\'native\'||e.mode===\'tap\')?e.mode:this.holdChooseMode(h);\n  const pm=this.holdPlanModes??={tap:0,native:0};\n  // Without a kernel for the PCM (pitch steps, slot volumes) the main loop keeps the key, as before.\n  if(mode===\'tap\'&&!this.kernelInit){this.port.postMessage({type:\'HOLD_REJECT\',id:e.id,epoch,reason:\'tap-kernel-unavailable\'});return;}\n  if(mode===\'tap\'){h.mode=\'tap\';pm.tap++;\n   // HOLD-STEM-01: a cached program plays at once; otherwise the producer starts only shortly before the first worklet step\n   // is due (tickHoldPlans). A short press that ends before that step no longer renders the whole voice a second time.\n   const hit=this.holdStemCacheGet(this.holdStemKey(h),h);\n   if(hit)h.tap=hit;else h.prepDeferred={id:e.id,epoch,count:e.count};}\n  else{h.mode=\'native\';pm.native++;}\n  h.prepared=true;h.committed=true;\n  this.port.postMessage({type:\'HOLD_ACTIVE\',id:e.id,epoch,index:h.index});\n }\n else this.port.postMessage({type:\'HOLD_REJECT\',id:e.id,epoch:e.epoch,reason:\'commit-not-ready\'});\n return;\n}\nif(e.type===\'HOLD_X_POSITION\'){\n const h=this.holdPlans?.find(h=>h?.id===e.id);\n if(h?.committed&&h.mode===\'tap\'&&e.livePair===true&&e.epoch===this.bridge?.epoch&&Number.isFinite(e.position)){\n  h.xLivePairEnabled=true;\n  const nextX=Math.max(0,Math.min(1,e.position));\n  if(!Number.isFinite(h.xPosition)||Math.abs(nextX-h.xPosition)>.003)h.xLastMoveFrame=currentFrame;\n  h.xPosition=nextX;\n }\n return;\n}\nif(e.type===\'HOLD_TIMBRE\'){\n const h=this.holdPlans?.find(h=>h?.id===e.id),t=e.tap;\n if(!h?.committed||h.mode!==\'tap\'||e.epoch!==this.bridge?.epoch||!Number.isSafeInteger(e.revision)||e.revision<=(h.modRevision??0))return;\n if(!t||!t.complete||!Number.isInteger(t.len)||t.len<1||t.len>sampleRate*12+2048||t.BASE!==128||!Array.isArray(t.ch)||t.ch.length>10||t.ch.some(c=>!Number.isInteger(c.idx)||c.idx<0||c.idx>9||!(c.buf instanceof Float32Array)||c.buf.length!==t.len)||new Set(t.ch.map(c=>c.idx)).size!==t.ch.length)return;\n const taps=new Set(),handoffBytes=new Set();for(const r of this.holdStemReaders??[]){if(r.tap)taps.add(r.tap);if(r.morphOld)taps.add(r.morphOld);\n if(r.pairHandoff){for(const p of r.pairHandoff.pairs)for(const b of [p.oldBuf,p.newBuf,p.targetBuf])if(b&&b.byteLength)handoffBytes.add(b);}}for(const p of this.holdPlans??[]){if(p?.tap)taps.add(p.tap);if(p?.xPair?.oldTap)taps.add(p.xPair.oldTap);if(p?.xPair?.newTap)taps.add(p.xPair.newTap);if(p?.nextTap)taps.add(p.nextTap);}\n const buffers=new Set(handoffBytes);for(const tap of [...taps,t])for(const c of tap.ch)buffers.add(c.buf);\n let bytes=0;for(const buf of buffers)bytes+=buf.byteLength;\n if(bytes>32*1024*1024){this.port.postMessage({type:\'HOLD_MOD_REJECT\',id:e.id,epoch:e.epoch,reason:\'memory-bound\'});return;}\n h.modRevision=e.revision;\n const xNorm=Number.isFinite(e.xNorm)&&e.xNorm>=0&&e.xNorm<=1?e.xNorm:null;\n // A newer completed tap replaces queued revisions, never stacks a render backlog.\n if((h.morphBusyUntil??0)>currentFrame||\n    (h.xPair&&h.xMix>0.006&&h.xMix<0.994)){\n  h.nextTap=t;h.nextRevision=e.revision;h.nextXNorm=xNorm;return;\n }\n h.nextTap=null;h.nextRevision=null;h.nextXNorm=null;\n this.holdApplyTimbre(h,t,e.revision,xNorm);return;\n}\nif(e.type===\'HOLD_WARP\'){const h=this.holdPlans?.find(x=>x?.id===e.id);if(h)h.warp=e.warp||null;return}\n/* LIVE-TEMPO-01: a glide that starts while a key is held reaches the running hold plan here */\nif(e.type===\'HOLD_PLAN\'){\n const valid=__xenHoldClock.check(e.clock);\n if(!valid||this.profile!==1||!this.ready||this.muted||e.epoch!==this.bridge?.epoch||!Number.isInteger(e.id)||!Number.isInteger(e.index)||e.index<0||!Number.isFinite(e.offset)||e.offset<0||!(e.record instanceof Uint32Array)||e.record.length!==64||!Number.isInteger(e.slot)||e.slot<0||e.slot>=24)return;\n this.holdPlans??=Array(16).fill(null);let slot=this.holdPlans.findIndex(h=>h?.id===e.id);if(slot<0)slot=this.holdPlans.indexOf(null);if(slot<0)return;\n let h=this.holdPlans[slot];if(!h){const c=__xenHoldClock.time(null,e.clock,sampleRate,currentFrame,0);h={id:e.id,start:c.start,interval:c.interval,index:e.index,warp:e.clock.warp||null,pattern:e.clock.pattern,pitchRatios:e.clock.pitchRatios??null,gains:valid.gains,slotMicrotiming:valid.micros,templates:Array(24).fill(null),offsets:new Float64Array(24)};this.holdPlans[slot]=h}\n if(!Number.isFinite(h.appliedX)&&Number.isFinite(e.xInitial)&&e.xInitial>=0&&e.xInitial<=1)h.appliedX=e.xInitial;\n h.templates[e.slot]=e.record;h.offsets[e.slot]=Math.max(0,e.offset);return;\n}\n\nif(!(!e||typeof e!="object")){\nif(e.type==="DIAGNOSTIC_REQUEST"){\nthis.port.postMessage({\ntype:"DIAGNOSTIC_SNAPSHOT",requestId:e.requestId,snapshot:this.diagnosticSnapshot()}\n);\nreturn}\nif(e.type==="STOP"){\nthis.stopped=!0,this.muted=!0,this.ready=!1,this.fence(3),this.bridge?.destroy(),this.bridge=null;this.holdProducersDispose();\nreturn}\nif(!this.stopped){\nif(e.type==="INIT"){\nlet r=Number(e.attemptId)||0;\nif(this.port.postMessage({\ntype:"INIT_ACK",attemptId:r,state:this.ready?"ready":this.initializing?"initializing":"idle"}\n),this.ready||this.initializing)return;\nthis.initializing=!0;\ntry{\nthis.profile=Number(e.profile)>>>0;this.completionBatchVersion=e.completionBatchVersion===1?1:0;if(this.profile===1)this.kernelInit=e;\nlet n=await Y({\n...e,profile:this.profile}\n,sampleRate);\nif(this.stopped){\nn.destroy();\nreturn}\nthis.bridge=n,this.reservations=new w(q(this.profile,sampleRate),this.profile===1?64:512),this.ready=!0,this.muted=!0,this.port.postMessage({\ntype:"READY",sampleRate,epoch:n.epoch,transport:this.ring?"ringbuf-sab":"message-port-pool",profile:this.profile,waveReady:n.waveReady,waveNoiseReady:n.waveNoiseReady}\n)}\ncatch(n){\nthis.port.postMessage({\ntype:"FAULT",reason:n instanceof Error?n.message:String(n),stage:"kernel-bridge-create"}\n)}\nfinally{\nthis.initializing=!1}\nreturn}\nif(this.bridge){\nif(e.type==="WAVE_NOISE"){this.port.postMessage({type:"WAVE_NOISE_ACK",ready:this.bridge.loadWaveNoise(e.samples)});return}\nif(e.type==="ENTROPHON_CONTROL"){this.queueEntrophonControl(e);return}\nif(e.type==="HOT_TONE_PLAN"){\nlet r=e.buffer;\nif(r?.byteLength!==W){\nthis.rejectReasons.add(7);\nreturn}\nlet n=new Uint32Array(r);\nif(!this.ready||this.muted){\nthis.finishRecord(n,this.reject(0,te),!0);\nreturn}\nif(this.portCount===I){\nthis.finishRecord(n,this.reject(5,ie),!0);\nreturn}\nthis.portQueue[this.portWrite]=n,this.portWrite=(this.portWrite+1)%I,this.portCount++,this.portQueueHighWater=Math.max(this.portQueueHighWater,this.portCount)}\nelse if(e.type==="LIVE_LENGTH_CUT"){\nif(this.profile===0&&this.ready&&!this.muted&&e.epoch===this.bridge.epoch){\nthis.armEntrophonContextDeclick();this.fence(2);this.sessionState();}\n}\nelse if(e.type==="PANIC")this.fence(2),this.port.postMessage({\ntype:"PANIC_DONE",epoch:this.bridge.epoch,active:!this.muted}\n);\nelse if(e.type==="SET_MUTED"){\nlet r=!!e.muted;\nr&&!this.muted&&this.fence(1),this.muted=r,this.sessionState()}\n}\n}\n}\n}\nconsume(e){\nthis.consumed++;\nlet r=this.bridge;\nif(!r||!this.ready||this.muted)return this.reject(0,te);\nif(!Q(e))return this.reject(2,D);\nif(this.profile===1?((e[0]&255)!==2&&(e[0]&255)!==3):(e[0]&255)!==1)return this.reject(2,D);\nif(e[2]!==r.epoch)return this.reject(3,ne);\nif(this.profile===1&&this.heldReleaseQueued(e))return this.reject(1,re);\nlet n=e[3]+e[4]*4294967296,a=$(e),isWave=this.profile===1&&(e[0]&255)===3;\nif(this.targetSlack.observe(n-currentFrame),!Number.isSafeInteger(n)||(n<currentFrame&&!(a&&this.profile===0&&currentFrame-n<=Math.round(sampleRate*.35))&&!(a&&isWave&&currentFrame-n<=Math.round(sampleRate*.25))&&!(!a&&isWave&&currentFrame-n<=Math.round(sampleRate*.12))))return this.reject(1,re);\nif(a&&((this.profile!==0&&!isWave)||n-currentFrame>Math.ceil(sampleRate*25/1e3)))return this.reject(2,D);\nlet i=r.renderedFrames+(a?0:Math.max(0,n-currentFrame)),c=this.reservations,ru=X(e),rv=z(e),l=c.reserve(e[1],ru,rv,i,i+Z(e));\nif(l<0&&this.profile===1){\nfor(let st=0;st<6&&l<0;st++){\nlet vs=-1,vf=Infinity,vsAny=-1,vfAny=Infinity;\nfor(let wd=0;wd<2;wd++){\nlet mk=wd===0?c.activeLo:c.activeHi;\nwhile(mk){\nconst sl=wd*32+31-Math.clz32(mk&-mk);\nif(!this.heldReleases[sl]){\nif(c.frames[sl]<=r.renderedFrames&&c.frames[sl]<vf){vf=c.frames[sl];vs=sl}\nif(c.frames[sl]<vfAny){vfAny=c.frames[sl];vsAny=sl}\n}\nmk=(mk&(mk-1))>>>0}\n}\nif(vs<0)vs=vsAny;\nif(vs<0)break;\nconst vt=c.tokens[vs],rf=Math.max(32,Math.round(sampleRate*.008));\nconst cr=r.controlEntrophon(vt,r.epoch,2,1,1,0,rf);\nif(cr<0&&cr!==-8)break;\nthis.heldReleases[vs]=1;this.normalEnds++;\nthis.port.postMessage({type:"RECORD_ENDED",token:vt,epoch:r.epoch,kernelAcceptedTotal:this.kernelAccepted,startedTotal:this.started,normalEndsTotal:this.normalEnds});\nc.release(vs);\nl=c.reserve(e[1],ru,rv,i,i+Z(e))}\n}\nif(l<0)return this.reject(4,ie);\nthis.liveReservations[l]=a?1:0;this.heldReservations[l]=this.profile===1&&(e[7]&65536)?1:0;this.heldReleases[l]=0;\nlet p=e[3],h=e[4];\ne[3]=i>>>0,e[4]=Math.floor(i/4294967296),this.submittedToKernel++;\nlet m=r.submitRecord(e);\nreturn e[3]=p,e[4]=h,m!==0?(c.release(l),this.rejectReasons.add(6),this.kernelReturns.add(m<=-1&&m>=-5?-m-1:5)):(this.kernelAccepted++,a&&this.liveImmediateAccepted++),m}\n// Fixed control slots, same coalescing and release precedence as before.\n// The occupancy index prevents a single held voice from scanning 64 slots.\nfindEntrophonControl(token) {\n  for (let word = 0; word < 2; word++) {\n    let mask = word === 0 ? this.controlActiveLo : this.controlActiveHi;\n    while (mask) {\n      const slot = word * 32 + 31 - Math.clz32(mask & -mask);\n      if (this.controlTokens[slot] === token) return slot;\n      mask = (mask & (mask - 1)) >>> 0;\n    }\n  }\n  return -1;\n}\nclearEntrophonControl(slot) {\n  this.controlTokens[slot] = 0;\n  if (slot < 32) this.controlActiveLo = (this.controlActiveLo & ~(1 << slot)) >>> 0;\n  else this.controlActiveHi = (this.controlActiveHi & ~(1 << (slot - 32))) >>> 0;\n}\nqueueEntrophonControl(e) {\n  if (this.profile !== 1 || !this.ready || this.muted || !this.bridge || e.epoch !== this.bridge.epoch ||\n      !Number.isInteger(e.token) || e.token <= 0 || e.token > 4294967295 ||\n      (e.op !== 1 && e.op !== 2) || !Number.isFinite(e.pitch) || e.pitch < .125 || e.pitch > 8 ||\n      !Number.isFinite(e.gain) || e.gain < 0 || e.gain > 4 || !Number.isInteger(e.ramp) || e.ramp < 0 || e.ramp > sampleRate ||\n      !Number.isInteger(e.releaseFrames) || e.releaseFrames < 1 || e.releaseFrames > Math.round(sampleRate * 2.5)) return;\n  let slot = this.findEntrophonControl(e.token);\n  if (slot < 0) {\n    const freeLo = (~this.controlActiveLo) >>> 0;\n    const free = freeLo || ((~this.controlActiveHi) >>> 0);\n    if (!free) return;\n    slot = (freeLo ? 0 : 32) + 31 - Math.clz32(free & -free);\n  }\n  if (this.controlTokens[slot] === e.token && this.controlOps[slot] === 2) return;\n  this.controlDirty = true;\n  this.controlTokens[slot] = e.token;\n  if (slot < 32) this.controlActiveLo = (this.controlActiveLo | (1 << slot)) >>> 0;\n  else this.controlActiveHi = (this.controlActiveHi | (1 << (slot - 32))) >>> 0;\n  this.controlOps[slot] = e.op;\n  this.controlPitch[slot] = e.pitch;\n  this.controlGain[slot] = e.gain;\n  this.controlRamp[slot] = e.ramp;\n  this.controlRelease[slot] = e.releaseFrames;\n  this.controlSteal[slot] = e.stealImmediate === true ? 1 : 0;\n}\nforgetEntrophonControl(token) {\n  const slot = this.findEntrophonControl(token);\n  if (slot >= 0) this.clearEntrophonControl(slot);\n}\nheldReleaseQueued(record) {\n  // Explicit release also cancels a finite note that has not reached onset.\n  const slot = this.findEntrophonControl(record[1]);\n  if (slot >= 0 && this.controlOps[slot] === 2) {\n    this.clearEntrophonControl(slot);\n    return true;\n  }\n  return false;\n}\napplyEntrophonControls() {\n  if (this.profile !== 1 || !this.controlDirty) return;\n  let pending = false;\n  const res = this.reservations;\n  for (let word = 0; word < 2; word++) {\n    let mask = word === 0 ? this.controlActiveLo : this.controlActiveHi;\n    while (mask) {\n      const i = word * 32 + 31 - Math.clz32(mask & -mask);\n      mask = (mask & (mask - 1)) >>> 0;\n      const token = this.controlTokens[i];\n      const slot = res.find(token);\n      if (slot < 0) {\n        if (!this.portCount && (!this.ring || !this.ring.availableRecords)) this.clearEntrophonControl(i);\n        else pending = true;\n        continue;\n      }\n      this.clearEntrophonControl(i);\n      const op = this.controlOps[i], frames = this.controlRelease[i];\n      if ((op !== 2 && !this.heldReservations[slot]) || this.heldReleases[slot]) continue;\n      let result = this.bridge.controlEntrophon(token, this.bridge.epoch, op,\n        this.controlPitch[i], this.controlGain[i], this.controlRamp[i], frames);\n      // A finite native voice may finish before its reservation tail does.\n      // Releasing that completed token is success, never a shared-bus panic.\n      if (op === 2 && result === -8) result = 1;\n      if (result < 0) { this.fence(2); this.sessionState(); return; }\n      if (op === 2) {\n        this.heldReleases[slot] = 1;\n        if (result === 1 || this.controlSteal[i] === 1) {\n          this.normalEnds++;\n          this.port.postMessage({type: \'RECORD_ENDED\', token, epoch: this.bridge.epoch,\n            kernelAcceptedTotal: this.kernelAccepted, startedTotal: this.started, normalEndsTotal: this.normalEnds});\n          res.release(slot);\n        } else {res.ends[slot] = this.bridge.renderedFrames + frames + Math.floor(sampleRate * .04);res.nextTransition=0;}\n      }\n    }\n  }\n  this.controlDirty = pending;\n}\n\n// Called once after the existing render and declick paths. Ascending fixed\n// slot order preserves the old ordering and per-event cumulative totals.\naccountRenderedReservations() {\n  const pool = this.reservations,now=this.bridge.renderedFrames;\n  // Known start/end boundaries suffice between mutations. This is an exact\n  // scalar summary, not a timer, queue, new scheduling policy or audio probe.\n  if (!pool.count || now < pool.nextTransition) return;\n  let endedCount = 0,nextTransition=Infinity;\n  for (let word = 0; word < 2; word++) {\n    let mask = word === 0 ? pool.activeLo : pool.activeHi;\n    while (mask) {\n      const slot = word * 32 + 31 - Math.clz32(mask & -mask);\n      mask = (mask & (mask - 1)) >>> 0;\n      if (pool.states[slot] === 1 && this.bridge.renderedFrames > pool.frames[slot]) {\n        pool.states[slot] = 2;\n        this.started++;\n      }\n      if (this.bridge.renderedFrames >= pool.ends[slot]) {\n        this.normalEnds++;\n        if (this.completionBatchVersion === 1) {\n          const offset = endedCount * 3;\n          this.completionRecords[offset] = pool.tokens[slot];\n          this.completionRecords[offset + 1] = this.started;\n          this.completionRecords[offset + 2] = this.normalEnds;\n          endedCount++;\n        } else {\n          this.port.postMessage({type: \'RECORD_ENDED\', token: pool.tokens[slot],\n            epoch: this.bridge.epoch, kernelAcceptedTotal: this.kernelAccepted,\n            startedTotal: this.started, normalEndsTotal: this.normalEnds});\n        }\n        pool.release(slot);\n      } else {\n        if(pool.states[slot]===1)nextTransition=Math.min(nextTransition,pool.frames[slot]+1);\n        nextTransition=Math.min(nextTransition,pool.ends[slot]);\n      }\n    }\n  }\n  pool.nextTransition=nextTransition;\n  // Structured clone snapshots the reusable storage; it is never transferred.\n  // No timer, additional quantum, queue, or asynchronous flush is introduced.\n  if (endedCount === 1) {\n    this.port.postMessage({type: \'RECORD_ENDED\', token: this.completionRecords[0],\n      epoch: this.bridge.epoch, kernelAcceptedTotal: this.kernelAccepted,\n      startedTotal: this.completionRecords[1], normalEndsTotal: this.completionRecords[2]});\n  } else if (endedCount > 1) {\n    const records = this.completionViews[endedCount];\n    for (let i = 0; i < endedCount * 3; i++) records[i] = this.completionRecords[i];\n    this.port.postMessage({type: \'RECORDS_ENDED\', version: 1,\n      epoch: this.bridge.epoch, kernelAcceptedTotal: this.kernelAccepted,\n      records});\n  }\n}\n\n\n// ---- Prepared Tap: Moduswahl, Vorbereitung, Start, Mischen ----\nholdChooseMode(h){\n const rv=this.reservations;if(!rv||!this.kernelInit)return \'native\';\n let on=0;for(const v of h.pattern)on+=v;const per=(on/h.pattern.length)/h.interval;\n let u=0,vo=0;\n for(let j=0;j<24;j++){const rec=h.templates[j];if(!rec)continue;\n  const t=rec[0]&255;if(t!==2&&t!==3)return \'native\';\n  u+=X(rec)*Z(rec);vo+=Z(rec);}\n const r=this.holdTapRatio??0.7;\n return (u*per>r*rv.unitLimit||vo*per>r*rv.voiceLimit)?\'tap\':\'native\';\n}\nasync holdPrepareStems(h,id,epoch,count){\n let ok=false,pb=null;\n try{\n  // HOLD-STEM-01: a tap is a pure function of the program (records without token/epoch/frame, plus offsets).\n  // The same program again (the same key, sound and level) plays the PCM rendered last time: no producer, no render.\n  const key=this.holdStemKey(h),hit=this.holdStemCacheGet(key,h);\n  if(hit){h.tap=hit;h.prepared=true;return;}\n  this.holdStemCacheMisses=(this.holdStemCacheMisses??0)+1;\n  pb=this.holdProducerTake();\n  if(!pb){pb=await Y({...this.kernelInit,profile:1},sampleRate);this.holdProducersCreated=(this.holdProducersCreated??0)+1;this.holdProducerAdopt(pb);}\n  // A stopped gesture or a new AudioContext epoch never owns a late worker result.\n  if(!this.holdPlans?.includes(h)||epoch!==this.bridge?.epoch||!this.ready||this.muted){this.holdProducerRelease(pb);return;}\n  // The producer\'s own timeline: everything is scheduled from its current frame (bit-identical to a fresh kernel after panic()).\n  const BASE=128,origin=pb.renderedFrames;let total=0;\n  for(let j=0;j<24;j++){const t=h.templates[j];if(!t)continue;const rec=Uint32Array.from(t);const f=BASE+Math.round(h.offsets[j]),at=origin+f;\n   rec[1]=(0xd0000000+j+1)>>>0;rec[2]=pb.epoch;rec[3]=at>>>0;rec[4]=Math.floor(at/4294967296);\n   if(!Q(rec)||pb.submitRecord(rec)!==0)throw new Error(\'stem-submit\');\n   total=Math.max(total,f+Z(rec));}\n  total+=8;\n  // Channels are allocated when they first carry signal (a legacy sound uses 1-2 of the 10 buses, not all 10).\n  const p={pb,BASE,total,pos:0,ch:Array(10).fill(null),id,epoch,count,activeMask:0,key};\n  // Publish the same original-kernel buffers progressively. Keep late AUX buses.\n  p.tap={id,epoch,len:total,BASE,ch:[],preparedUntil:0,complete:false};\n  this.holdPrepCopySources(p);\n  (this.holdPreps??=[]).push(p);h.prep=p;ok=true;\n }catch(err){this.holdTapPrepError=String(err&&err.message||err);}\n if(!ok){\n  // A failed tap producer is NOT a successful native resident takeover.\n  // The existing Main fallback remains the only repetition owner after HOLD_REJECT.\n  if(pb)this.holdProducerRelease(pb,true);\n  this.port.postMessage({type:\'HOLD_REJECT\',id,epoch,reason:\'tap-prep-failed\'});\n }\n}\n// Prepared views belong to this producer\'s WASM memory generation. A growing\n// memory replaces all views together; ordinary prefix blocks allocate no views.\nholdPrepCopySources(p,left=p.pb.outputLeft()){\n const src=[left,p.pb.outputRight()];\n for(let i=0;i<8;i++)src.push(p.pb.outputAux(i));\n const frames=Math.min(p.pb.maxRenderFrames,128);\n p.copySources=src;p.copyFrames=frames;\n p.copyPrefixes=src.map(channel=>channel.subarray(0,frames));\n}\nadvanceHoldStemPrep(){\n const P=this.holdPreps;if(!P||!P.length)return;\n for(let k=P.length-1;k>=0;k--){const p=P[k];const h=this.holdPlans?.find(x=>x?.prep===p);\n  // Releasing a key cancels future attacks; audible tails keep their producer.\n  const tailOwns=(this.holdStemReaders??[]).some(r=>r.tap===p.tap);\n  if((!h&&!tailOwns)||p.epoch!==this.bridge.epoch){this.holdProducerRelease(p.pb);P.splice(k,1);continue}\n  for(let budget=3;budget>0&&p.pos<p.total;budget--){\n  if(budget<3&&p.pos>=this.holdTapNeed(p.tap))break;\n  const n=Math.min(p.pb.maxRenderFrames,128,p.total-p.pos);\n  p.pb.render(n);\n  const left=p.pb.outputLeft();\n  if(!p.copySources||p.copySources[0].buffer!==left.buffer)this.holdPrepCopySources(p,left);\n  const src=p.copySources;\n  for(let c=0;c<10;c++){\n   let buf=p.ch[c];\n   if(!buf){\n    // Bounded activity detection: a bus gets its buffer with its first non-zero block (all earlier frames are zero).\n    const s=src[c];let any=false;for(let i=0;i<n;i++)if(s[i]!==0){any=true;break;}\n    if(!any)continue;\n    buf=p.ch[c]=new Float32Array(p.total);p.activeMask|=1<<c;p.tap.ch.push({idx:c,buf});\n   }\n   if(n===p.copyFrames)buf.set(p.copyPrefixes[c],p.pos);\n   else{const s=src[c];for(let i=0;i<n;i++)buf[p.pos+i]=s[i];}\n  }\n  p.pos+=n;p.tap.preparedUntil=p.pos;\n  }\n  if(h&&!h.tap&&p.pos>=Math.min(p.total,p.BASE+512)){\n   h.tap??=p.tap;h.prepared=true;\n  }\n  if(p.pos>=p.total){\n   const ch=[];for(let c=0;c<10;c++)if(p.activeMask&(1<<c))ch.push({idx:c,buf:p.ch[c]});\n   p.tap.ch=ch;p.tap.complete=true;\n   if(h)h.prep=null;P.splice(k,1);this.holdProducerRelease(p.pb);this.holdStemCachePut(p.key,h,p.tap);\n  }\n }\n}\n// HOLD-STEM-01: resident tap producers. A producer is a full C11 kernel (32 MB WASM memory, wave bank and tanh tables);\n// building one cost ~10 ms of the realtime thread and was thrown away after every gesture. panic() returns a producer to a\n// state that renders bit-identically to a fresh kernel, so up to three are kept and reused; more concurrent preparations\n// get a temporary producer (the previous behaviour).\nholdProducerTake(){\n const pool=this.holdProducers;if(!pool)return null;\n for(const e of pool)if(!e.busy){e.busy=true;try{e.pb.panic()}catch{e.dead=true;continue}return e.pb}\n return null;\n}\nholdProducerAdopt(pb){\n const pool=this.holdProducers??=[];\n if(pool.length<3)pool.push({pb,busy:true});\n}\nholdProducerRelease(pb,broken=false){\n const pool=this.holdProducers??[],i=pool.findIndex(e=>e.pb===pb);\n if(i>=0&&!broken&&!pool[i].dead){pool[i].busy=false;return}\n if(i>=0)pool.splice(i,1);\n try{pb.destroy()}catch{}\n}\nholdProducersDispose(){for(const e of this.holdProducers??[])try{e.pb.destroy()}catch{}this.holdProducers=[];this.holdStemCache?.clear();this.holdStemCacheBytes=0}\n// FNV-1a over everything that shapes the PCM: slot, rounded offset and the record words except token, epoch and frame (1..4).\nholdStemKey(h){\n let x=0x811c9dc5;\n for(let j=0;j<24;j++){const t=h.templates[j];if(!t)continue;\n  x=Math.imul(x^j,16777619);x=Math.imul(x^(Math.round(h.offsets[j])>>>0),16777619);\n  for(let w=0;w<64;w++){if(w>=1&&w<=4)continue;x=Math.imul(x^t[w],16777619)}}\n return x>>>0;\n}\nholdStemSame(sig,h){\n let k=0;\n for(let j=0;j<24;j++){const t=h.templates[j];if(!t)continue;\n  if(sig[k++]!==j||sig[k++]!==(Math.round(h.offsets[j])>>>0))return false;\n  for(let w=0;w<64;w++){if(w>=1&&w<=4)continue;if(sig[k++]!==t[w])return false}}\n return k===sig.length;\n}\nholdStemCacheGet(key,h){\n const c=this.holdStemCache,e=c?.get(key);\n if(!e||!this.holdStemSame(e.sig,h))return null;\n c.delete(key);c.set(key,e);this.holdStemCacheHits=(this.holdStemCacheHits??0)+1;\n return e.tap;\n}\nholdStemCachePut(key,h,tap){\n if(!h||key===undefined||!tap?.complete)return;\n let n=0;for(let j=0;j<24;j++)if(h.templates[j])n++;\n const sig=new Uint32Array(n*62);let k=0;\n for(let j=0;j<24;j++){const t=h.templates[j];if(!t)continue;sig[k++]=j;sig[k++]=Math.round(h.offsets[j])>>>0;for(let w=0;w<64;w++){if(w>=1&&w<=4)continue;sig[k++]=t[w]}}\n let bytes=0;for(const c of tap.ch)bytes+=c.buf.byteLength;\n const c=this.holdStemCache??=new Map();\n const old=c.get(key);if(old){this.holdStemCacheBytes-=old.bytes;c.delete(key)}\n c.set(key,{sig,tap,bytes});this.holdStemCacheBytes=(this.holdStemCacheBytes??0)+bytes;\n // Bounded: 24 MB of PCM or 256 programs, least recently used first.\n for(const [k2,e] of c){if(this.holdStemCacheBytes<=24*1048576&&c.size<=256)break;c.delete(k2);this.holdStemCacheBytes-=e.bytes}\n}\nholdReaderSourceLength(d,frame=currentFrame){\n let last=d.tap?.len??0;\n if(d.morphOld&&(d.morphDynamic||frame<d.morphUntil))last=Math.max(last,d.morphOld.len);\n if(d.pairHandoff&&frame<d.pairHandoff.until)for(const p of d.pairHandoff.pairs)last=Math.max(last,p.oldBuf?.length??0,p.newBuf?.length??0);\n return last;\n}\nholdReaderAlive(d,frame){\n if(!d.tap||d.start>frame)return false;\n const pos=frame-d.start;\n // Preserve the original integer reader decision and arithmetic at neutral.\n if(!d.pitchRatio)return pos<d.tap.len;\n return d.tap.BASE+(pos-d.tap.BASE)*d.pitchRatio<this.holdReaderSourceLength(d,frame);\n}\nholdApplyTimbre(h,t,revision,xNorm=null){\n // TG-01: audio-time controlled PCM morph, independent from the Hold step clock.\n // Every reader keeps its original musical start frame. Only its tap changes.\n const R=this.holdStemReaders??[],now=currentFrame,fade=Math.max(128,Math.round(sampleRate*.04));\n // Hard realtime guard: a pathological stack of 64 multi-bus Hold readers must\n // not double its mix cost. In this case upcoming steps change timbre, while\n // already playing tails retain their old tap (the legacy safe behavior).\n let work=0,activeReaders=0;for(const d of R)if(d.planId===h.id&&d.planEpoch===this.bridge.epoch&&d.tap&&this.holdReaderAlive(d,now)){work+=Math.max(d.tap.ch.length,t.ch.length);activeReaders++;}\n // A pair is always derived from two *completed* PCM taps. No third reader,\n // extra audio thread or slot-aligned PCM event is created.\n let oldTap=h.tap,oldX=h.appliedX;\n if(h.xPair){\n  // Switch anchors only when the actually heard mix has reached an endpoint.\n  // Deferring interior transitions above prevents a jump from a blended signal.\n  const left=h.xMix<=0.006;\n  oldTap=left?h.xPair.oldTap:h.xPair.newTap;\n  oldX=left?h.xPair.oldX:h.xPair.newX;\n  for(const d of R)if(d.planId===h.id&&d.planEpoch===this.bridge.epoch&&d.morphDynamic){d.tap=oldTap;d.morphOld=null;d.morphPairs=null;d.morphDynamic=false;d.morphOwner=null;}\n  h.tap=oldTap;h.xPair=null;\n }\n const pairStats=h.xLivePairEnabled&&oldTap?.complete&&t.complete?this.holdPairPower(oldTap,t):null;\n const pairOk=!!pairStats&&Number.isFinite(xNorm)&&Number.isFinite(oldX)&&\n  Math.abs(xNorm-oldX)>0.012&&work<=48&&activeReaders<=4;\n if(work>160){h.tap=t;h.morphBusyUntil=0;h.appliedModRevision=revision;h.appliedX=xNorm;\n  this.port.postMessage({type:\'HOLD_TIMBRE_APPLIED\',id:h.id,epoch:this.bridge.epoch,revision,index:h.index,continuous:false,reason:\'morph-work-budget\'});return;}\n let active=0;let sharedOldTap=null,sharedPairs=null;\n for(const d of R){\n  if(d.planId!==h.id||d.planEpoch!==this.bridge.epoch||!d.tap)continue;\n  const old=d.tap; if(old===t)continue;\n  if(!this.holdReaderAlive(d,now)){d.tap=t;d.morphOld=null;d.morphPairs=null;continue;}\n  let pairs=old===sharedOldTap?sharedPairs:null;\n  if(!pairs){pairs=this.holdPairChannels(old,t);sharedOldTap=old;sharedPairs=pairs;}\n  d.morphOld=old;d.tap=t;d.morphStart=now;d.morphFrames=fade;d.morphUntil=now+fade;d.morphPairs=pairs;\n  d.morphDynamic=pairOk;d.morphOwner=pairOk?h:null;active++;\n }\n h.tap=t;h.appliedX=xNorm;\n if(pairOk&&active){\n  h.xPair={oldTap,oldX,newTap:t,newX:xNorm,stats:pairStats};\n  h.xMix=0;h.morphBusyUntil=0;\n }else{h.xPair=null;h.morphBusyUntil=active?now+fade:0;}\n h.appliedModRevision=revision;\n this.port.postMessage({type:\'HOLD_TIMBRE_APPLIED\',id:h.id,epoch:this.bridge.epoch,revision,index:h.index,continuous:true,livePair:!!h.xPair});\n}\nholdPairPower(old,t){\n // Compare at most 1024 PCM samples per main bus: bounded O(1) control work,\n // performed only after a completed PCM render, never in each render quantum.\n let aa=0,bb=0,ab=0,count=0;\n for(let c=0;c<2;c++){\n  const a=old.ch.find(v=>v.idx===c)?.buf,b=t.ch.find(v=>v.idx===c)?.buf;\n  if(!a||!b)continue;\n  const end=Math.min(a.length,b.length,old.BASE+4096);\n  for(let i=old.BASE+512;i<end;i+=4){const x=a[i],y=b[i];aa+=x*x;bb+=y*y;ab+=x*y;count++;}\n }\n if(count<32||aa<1e-12||bb<1e-12||ab/Math.sqrt(aa*bb)<-.05)return null;\n return {a:Math.sqrt(aa/count),b:Math.sqrt(bb/count),cross:ab/count};\n}\nholdPairGain(stats,w){\n if(!stats)return 1;\n const q=1-w,desired=q*stats.a+w*stats.b;\n const power=q*q*stats.a*stats.a+w*w*stats.b*stats.b+2*q*w*stats.cross;\n return Math.max(.88,Math.min(1.32,desired/Math.sqrt(Math.max(1e-12,power))));\n}\nholdPairChannels(old,t){\n const byOld=new Array(10),byNew=new Array(10);\n for(const c of old.ch)byOld[c.idx]=c.buf;\n for(const c of t.ch)byNew[c.idx]=c.buf;\n const pairs=[];for(let i=0;i<10;i++)if(byOld[i]||byNew[i])pairs.push({idx:i,oldBuf:byOld[i],newBuf:byNew[i]});\n return pairs;\n}\nholdTripleChannels(a,b,c){\n const byA=new Array(10),byB=new Array(10),byC=new Array(10);\n for(const v of a.ch)byA[v.idx]=v.buf;\n for(const v of b.ch)byB[v.idx]=v.buf;\n for(const v of c.ch)byC[v.idx]=v.buf;\n const pairs=[];for(let i=0;i<10;i++)if(byA[i]||byB[i]||byC[i])pairs.push({idx:i,oldBuf:byA[i],newBuf:byB[i],targetBuf:byC[i]});\n return pairs;\n}\nholdCommitQueuedInterior(h){\n const pair=h.xPair,t=h.nextTap,rev=h.nextRevision,nx=h.nextXNorm;\n if(!pair||!t||!t.complete||!Number.isFinite(nx)||Math.abs(h.xPosition-nx)>.025)return false;\n if((h.morphBusyUntil??0)>currentFrame)return false;\n // A true musical pause, not a slot boundary: do not promote a stale render while dragging.\n if(currentFrame-(h.xLastMoveFrame??0)<Math.round(sampleRate*.10))return false;\n const R=this.holdStemReaders??[],active=R.filter(d=>d.planId===h.id&&d.planEpoch===this.bridge.epoch&&d.tap&&this.holdReaderAlive(d,currentFrame));\n if(active.length>4)return false;\n let work=0;for(const d of active)work+=Math.max(pair.oldTap.ch.length,pair.newTap.ch.length,t.ch.length);\n if(work>48)return false;\n const fade=Math.max(128,Math.round(sampleRate*.04)),w=Math.max(0,Math.min(1,h.xMix)),g=this.holdPairGain(pair.stats,w);\n const defaultTriples=this.holdTripleChannels(pair.oldTap,pair.newTap,t);\n for(const d of R){\n  if(d.planId!==h.id||d.planEpoch!==this.bridge.epoch||!d.tap)continue;\n  if(!this.holdReaderAlive(d,currentFrame)){d.tap=t;d.morphOld=null;d.morphPairs=null;d.morphDynamic=false;d.morphOwner=null;continue;}\n  // Preserve the two actually sounding PCM sources for each individual reader.\n  const oldSource=d.morphOld??pair.oldTap,newSource=d.tap??pair.newTap;\n  const triples=oldSource===pair.oldTap&&newSource===pair.newTap?defaultTriples:this.holdTripleChannels(oldSource,newSource,t);\n  d.pairHandoff={pairs:triples,mix:w,gain:g,start:currentFrame,frames:fade,until:currentFrame+fade};\n  d.tap=t;d.morphOld=null;d.morphPairs=null;d.morphDynamic=false;d.morphOwner=null;\n }\n h.tap=t;h.appliedX=nx;h.appliedModRevision=rev;h.xPair=null;\n h.morphBusyUntil=active.length?currentFrame+fade:0;\n h.nextTap=null;h.nextRevision=null;h.nextXNorm=null;\n this.port.postMessage({type:\'HOLD_TIMBRE_APPLIED\',id:h.id,epoch:this.bridge.epoch,revision:rev,index:h.index,continuous:true,livePair:false,reason:\'stationary-interior-commit\'});\n return true;\n}\nholdTapNeed(t){\n let need=0;for(const d of this.holdStemReaders??[])if(d.tap===t){const ratio=d.pitchRatio??1,pos=currentFrame+256-d.start;need=Math.max(need,ratio===1?pos:t.BASE+(pos-t.BASE)*ratio);}\n return need;\n}\nholdStartStems(h,frame,index){\n const t=h.tap,R=this.holdStemReaders??=[];\n if(!t||R.length>=64){this.holdTapOverflow=(this.holdTapOverflow??0)+1;this.holdSilentSteps=(this.holdSilentSteps??0)+1;return false}\n const d={tap:t,start:frame-t.BASE,planId:h.id,planEpoch:this.bridge.epoch};\n const pitchRatio=h.pitchRatios?.[index%h.pitchRatios.length]??1;\n if(pitchRatio!==1)d.pitchRatio=pitchRatio;\n const gain=h.gains?.[index%h.gains.length]??1;if(gain!==1)d.gain=gain;\n if(h.xPair&&R.filter(r=>r.planId===h.id&&r.morphDynamic).length<4){\n  d.morphOld=h.xPair.oldTap;d.morphPairs=this.holdPairChannels(h.xPair.oldTap,h.xPair.newTap);\n  d.morphDynamic=true;d.morphOwner=h;d.morphUntil=Infinity;\n }\n R.push(d);\n if(R.length>(this.holdTapReadersMax??0))this.holdTapReadersMax=R.length;\n this.holdTapStarts=(this.holdTapStarts??0)+1;this.holdPrefixStartedSteps=(this.holdPrefixStartedSteps??0)+1;this.holdResidentStarts=(this.holdResidentStarts??0)+(h.nrec||0);\n return true;\n}\nmixHoldStems(outputs,off,n){\n const R=this.holdStemReaders;if(!R||!R.length)return;const cf=currentFrame+off;\n for(const h of this.holdPlans??[])if(h?.xPair){\n  const span=h.xPair.newX-h.xPair.oldX;\n  const target=Math.max(0,Math.min(1,(h.xPosition-h.xPair.oldX)/span));\n  const start=Number.isFinite(h.xMix)?h.xMix:0;\n  // Low-cost first-order smoothing, shared by all readers in this plan.\n  const alpha=1-Math.exp(-n/(Math.max(1,sampleRate)*.014));\n  h.xMixStart=start;h.xMixEnd=start+(target-start)*alpha;h.xMix=h.xMixEnd;\n  h.xGainStart=this.holdPairGain(h.xPair.stats,start);h.xGainEnd=this.holdPairGain(h.xPair.stats,h.xMixEnd);\n }\n // Validate every reader before adding any sample from an unfinished program.\n for(let k=R.length-1;k>=0;k--){const d=R[k],t=d.tap,pos=cf-d.start;\n  const ratio=d.pitchRatio??1;\n  const outputLen=ratio===1?t.len:t.BASE+(t.len-t.BASE)/ratio;\n  const end=Math.min(n,outputLen-pos);\n  const requested=ratio===1?pos+end:t.BASE+(pos+end-t.BASE)*ratio;\n  if(!t.complete&&end>0&&requested>t.preparedUntil){\n   this.holdPrefixUnderruns=(this.holdPrefixUnderruns??0)+1;\n   for(const h of this.holdPlans??[])if(h?.tap===t)h.committed=false;\n   let failed=0;for(let j=R.length-1;j>=0;j--)if(R[j].tap===t){R.splice(j,1);failed++;}\n   this.holdPrefixFailedSteps=(this.holdPrefixFailedSteps??0)+failed;\n   this.port.postMessage({type:\'HOLD_PREFIX_UNDERRUN\',id:t.id,epoch:t.epoch,preparedUntil:t.preparedUntil,requestedUntil:requested});\n   k=Math.min(k,R.length);\n  }\n }\n for(let k=R.length-1;k>=0;k--){const d=R[k],t=d.tap,pos=cf-d.start,g=d.gain??1;\n  // The neutral reader above/below remains identical. Interpolation only for shifted slots.\n  if(d.pitchRatio){\n   if(d.pairHandoff&&cf>=d.pairHandoff.until)d.pairHandoff=null;\n   if(d.morphOld&&!d.morphDynamic&&cf>=d.morphUntil){d.morphOld=null;d.morphPairs=null;}\n   const ratio=d.pitchRatio,base=t.BASE,stop=base+(this.holdReaderSourceLength(d,cf)-base)/ratio;\n   if(pos>=stop){this.holdCompleteSteps=(this.holdCompleteSteps??0)+1;R.splice(k,1);continue;}\n   const begin=pos<0?-pos:0,end=Math.min(n,Math.ceil(stop-pos));if(begin>=end)continue;\n   const sample=(buf,j,f)=>buf&&j>=0&&j<buf.length?(buf[j]*(1-f)+(j+1<buf.length?buf[j+1]:0)*f):0;\n   const pairs=d.pairHandoff?.pairs??d.morphPairs;\n   if(pairs){\n    const hand=d.pairHandoff,owner=d.morphDynamic?d.morphOwner:null;\n    const fadeEnd=d.morphFrames??1;\n    for(const pair of pairs){\n     const idx=pair.idx;let left,right;\n     if(idx<2){const main=outputs[0];if(!main?.[0])continue;right=main[1]??main[0];if(idx===0){if(right===main[0])continue;left=main[0];}else left=right;right=null;}\n     else{const aux=outputs[idx-1];if(!aux?.[0])continue;left=aux[0];right=aux[1]??left;}\n     for(let i=begin;i<end;i++){\n      const x=base+(pos+i-base)*ratio,j=Math.floor(x),f=x-j;\n      let v;\n      if(hand){const a=Math.max(0,Math.min(1,(cf+i-hand.start)/hand.frames));\n       v=((sample(pair.oldBuf,j,f)+(sample(pair.newBuf,j,f)-sample(pair.oldBuf,j,f))*hand.mix)*hand.gain)*(1-a)+sample(pair.targetBuf,j,f)*a;\n      }else{const w=owner?Math.max(0,Math.min(1,owner.xMixStart+i*(owner.xMixEnd-owner.xMixStart)/Math.max(1,n))):Math.max(0,Math.min(1,(cf+i-d.morphStart)/fadeEnd));\n       const gain=owner?owner.xGainStart+i*(owner.xGainEnd-owner.xGainStart)/Math.max(1,n):1;\n       v=(sample(pair.oldBuf,j,f)+(sample(pair.newBuf,j,f)-sample(pair.oldBuf,j,f))*w)*gain;\n      }\n      left[off+i]+=v*g;if(right&&right!==left)right[off+i]+=v*g;\n     }\n    }\n   }else{\n    for(const ch of t.ch){\n     const idx=ch.idx,buf=ch.buf;let left,right;\n     if(idx<2){const main=outputs[0];if(!main?.[0])continue;right=main[1]??main[0];if(idx===0){if(right===main[0])continue;left=main[0];}else left=right;right=null;}\n     else{const aux=outputs[idx-1];if(!aux?.[0])continue;left=aux[0];right=aux[1]??left;}\n     for(let i=begin;i<end;i++){const x=base+(pos+i-base)*ratio,j=Math.floor(x),f=x-j;\n      const v=sample(buf,j,f);left[off+i]+=v*g;if(right&&right!==left)right[off+i]+=v*g;}\n    }\n   }\n   continue;\n  }\n  if(d.pairHandoff){\n   const hand=d.pairHandoff;\n   if(cf>=hand.until){d.pairHandoff=null;}\n   else{\n    const last=Math.max(t.len,hand.pairs.reduce((m,p)=>Math.max(m,p.oldBuf?.length??0,p.newBuf?.length??0),0));\n    if(pos>=last){this.holdCompleteSteps=(this.holdCompleteSteps??0)+1;R.splice(k,1);continue;}\n    const s0=pos<0?-pos:0,e0=Math.min(n,last-pos);\n    if(s0<e0)for(const p of hand.pairs){\n     const idx=p.idx;let left,right;\n     if(idx<2){const main=outputs[0];if(!main?.[0])continue;right=main[1]??main[0];if(idx===0){if(right===main[0])continue;left=main[0];}else left=right;right=null;}\n     else{const aux=outputs[idx-1];if(!aux?.[0])continue;left=aux[0];right=aux[1]??left;}\n     for(let i=s0;i<e0;i++){\n      const j=pos+i,alpha=Math.max(0,Math.min(1,(cf+i-hand.start)/hand.frames));\n      const a=p.oldBuf&&j<p.oldBuf.length?p.oldBuf[j]:0,b=p.newBuf&&j<p.newBuf.length?p.newBuf[j]:0,c=p.targetBuf&&j<p.targetBuf.length?p.targetBuf[j]:0;\n      const v=((a+(b-a)*hand.mix)*hand.gain)*(1-alpha)+c*alpha;\n      left[off+i]+=v*g;if(right&&right!==left)right[off+i]+=v*g;\n     }\n    }\n    continue;\n   }\n  }\n  if(d.morphOld&&!d.morphDynamic&&cf>=d.morphUntil){d.morphOld=null;d.morphPairs=null;}\n  if(d.morphOld){\n   const last=Math.max(t.len,d.morphOld.len);\n   if(pos>=last){this.holdCompleteSteps=(this.holdCompleteSteps??0)+1;R.splice(k,1);continue;}\n   const s0=pos<0?-pos:0,e0=Math.min(n,last-pos);if(s0>=e0)continue;\n   const owner=d.morphDynamic?d.morphOwner:null;\n   const w0=owner?owner.xMixStart:(cf-d.morphStart)/d.morphFrames;\n   const ws=owner?(owner.xMixEnd-owner.xMixStart)/Math.max(1,n):1/d.morphFrames;\n   const g0=owner?owner.xGainStart:1;\n   const gs=owner?(owner.xGainEnd-owner.xGainStart)/Math.max(1,n):0;\n   for(const pair of d.morphPairs){\n    const idx=pair.idx,oldBuf=pair.oldBuf,newBuf=pair.newBuf;let left,right;\n    if(idx<2){const main=outputs[0];if(!main?.[0])continue;right=main[1]??main[0];\n     if(idx===0){if(right===main[0])continue;left=main[0];}else left=right;right=null;\n    }else{const aux=outputs[idx-1];if(!aux?.[0])continue;left=aux[0];right=aux[1]??left;}\n    for(let i=s0;i<e0;i++){\n     const j=pos+i,w=Math.max(0,Math.min(1,w0+i*ws));\n     const a=oldBuf&&j<oldBuf.length?oldBuf[j]:0,b=newBuf&&j<newBuf.length?newBuf[j]:0;\n     const v=(a+(b-a)*w)*(g0+i*gs);left[off+i]+=v*g;if(right&&right!==left)right[off+i]+=v*g;\n    }\n   }\n   continue;\n  }\n  if(pos>=t.len){this.holdCompleteSteps=(this.holdCompleteSteps??0)+1;R.splice(k,1);continue}\n  const s0=pos<0?-pos:0,e0=Math.min(n,t.len-pos);if(s0>=e0)continue;\n  for(let q=0;q<t.ch.length;q++){\n   const c=t.ch[q],idx=c.idx,b=c.buf;\n   let left,right;\n   if(idx<2){\n    const main=outputs[0];if(!main?.[0])continue;\n    right=main[1]??main[0];\n    // Native mono main output retains the right channel (including aliases).\n    if(idx===0){if(right===main[0])continue;left=main[0];}\n    else left=right;\n    right=null;\n   }else{\n    const aux=outputs[idx-1];if(!aux?.[0])continue;\n    left=aux[0];right=aux[1]??left;\n   }\n   if(g===1){for(let i=s0;i<e0;i++)left[off+i]+=b[pos+i];\n   if(right&&right!==left)for(let i=s0;i<e0;i++)right[off+i]+=b[pos+i];}\n   else{for(let i=s0;i<e0;i++)left[off+i]+=b[pos+i]*g;\n   if(right&&right!==left)for(let i=s0;i<e0;i++)right[off+i]+=b[pos+i]*g;}\n  }\n }\n}\ntickHoldPlans(frames){\n if(!this.ready||this.muted||!this.bridge)return;\n if(!this.holdPlans)return;\n for(let k=0;k<16;k++){const h=this.holdPlans[k];if(!h||!h.committed)continue;\n  // Deferred tap preparation: start 4096 frames (~85 ms) ahead of the next due step. The PCM gate needs 640 prepared\n  // frames; until then a due step is admitted natively (as during any preparation), so nothing is ever late or silent.\n  if(h.prepDeferred&&!h.tap&&!h.prep&&__xenHoldClock.step(h,h.index)-currentFrame<=4096+frames){\n   const q=h.prepDeferred;h.prepDeferred=null;this.holdPrepDeferredStarts=(this.holdPrepDeferredStarts??0)+1;this.holdPrepareStems(h,q.id,q.epoch,q.count);\n  }\n  // Pending timbre commits are driven by AUDIO time, not active/muted pattern slots.\n  if(h.nextTap&&h.xPair&&h.xMix>0.006&&h.xMix<0.994)this.holdCommitQueuedInterior(h);\n  if(h.nextTap&&(h.morphBusyUntil??0)<=currentFrame&&(!h.xPair||h.xMix<=0.006||h.xMix>=0.994)){\n   const next=h.nextTap,rev=h.nextRevision,nx=h.nextXNorm;\n   h.nextTap=null;h.nextRevision=null;h.nextXNorm=null;this.holdApplyTimbre(h,next,rev,nx);\n  }\n  // The same step function as Nodal\'s worklet (microtiming included); every step due in this quantum plays.\n  for(;;){\n   let frame=__xenHoldClock.step(h,h.index);\n   if(frame<currentFrame){const from=h.index;if(!h.warp)h.index=Math.max(h.index,Math.floor((currentFrame-h.start)/h.interval)-1);frame=__xenHoldClock.step(h,h.index);while(frame<currentFrame)frame=__xenHoldClock.step(h,++h.index);this.holdMissedSteps=(this.holdMissedSteps??0)+(h.index-from);}\n   if(frame>=currentFrame+frames)break;\n   const index=h.index++;\n   if(h.pattern[index%h.pattern.length]===0)continue;\n   if(h.mode===\'tap\'&&h.tap)this.holdStartStems(h,frame,index);else this.holdAdmitGroup(h,frame);\n  }\n }\n}\n// Atomare Zulassung eines kompletten Klangverbunds: alles vorpruefen, alles reservieren (Rollback bei Mangel), erst dann submitten.\n// Ein Step ist entweder KOMPLETT oder wird als GANZES verworfen (mit Grund); kein Teilklang aus Zulassungsmangel.\nholdAdmitGroup(h,frame){\n const r=this.bridge,c=this.reservations,res=this.holdResv??=new Int32Array(24),drops=this.holdDropReasons??={capacity:0,late:0,epoch:0,invalid:0,notReady:0,kernel:0};\n let n=0,code=-1,tag=null,why=null;\n for(let j=0;j<24&&code<0;j++){const rec=h.templates[j];if(!rec)continue;n++;\n  this.holdToken=(this.holdToken??0xe0000000)+1>>>0;if(!this.holdToken)this.holdToken=0xe0000000;\n  const at=frame+h.offsets[j];rec[1]=this.holdToken;rec[2]=r.epoch;rec[3]=at>>>0;rec[4]=Math.floor(at/4294967296);\n  this.consumed++;\n  if(!Q(rec)||$(rec)||((rec[0]&255)!==2&&(rec[0]&255)!==3)){code=2;tag=D;why=\'invalid\'}\n  else if(rec[2]!==r.epoch){code=3;tag=ne;why=\'epoch\'}\n  else if(this.heldReleaseQueued(rec)){code=1;tag=re;why=\'late\'}\n  else{this.targetSlack.observe(at-currentFrame);if(!Number.isSafeInteger(at)||at<currentFrame){code=1;tag=re;why=\'late\'}}\n }\n let got=0;\n if(code<0){\n  for(let j=0;j<24;j++){const rec=h.templates[j];if(!rec)continue;\n   const i=r.renderedFrames+((rec[3]+rec[4]*4294967296)-currentFrame);\n   const l=c.reserve(rec[1],X(rec),z(rec),i,i+Z(rec));\n   if(l<0){code=4;tag=ie;why=\'capacity\';for(let q=0;q<got;q++)c.release(res[q]);break}\n   res[got++]=l;\n  }\n }\n if(code>=0){\n  this.reject(code,tag);drops[why]++;\n  this.holdResidentDrops=(this.holdResidentDrops??0)+n;this.holdGroupDrops=(this.holdGroupDrops??0)+1;\n  this.holdSilentSteps=(this.holdSilentSteps??0)+1;return false;\n }\n let ok=0,slot=0;\n for(let j=0;j<24;j++){const rec=h.templates[j];if(!rec)continue;\n  const l=res[slot++],i=r.renderedFrames+((rec[3]+rec[4]*4294967296)-currentFrame);\n  this.liveReservations[l]=0;this.heldReservations[l]=this.profile===1&&(rec[7]&65536)?1:0;this.heldReleases[l]=0;\n  const p3=rec[3],p4=rec[4];rec[3]=i>>>0;rec[4]=Math.floor(i/4294967296);this.submittedToKernel++;\n  const m=r.submitRecord(rec);rec[3]=p3;rec[4]=p4;\n  if(m!==0){c.release(l);this.rejectReasons.add(6);this.kernelReturns.add(m<=-1&&m>=-5?-m-1:5);drops.kernel++;\n   for(let q=slot;q<got;q++)c.release(res[q]);break}\n  this.kernelAccepted++;ok++;\n }\n this.holdResidentStarts=(this.holdResidentStarts??0)+ok;\n if(ok===n){this.holdCompleteSteps=(this.holdCompleteSteps??0)+1;return true}\n this.holdResidentDrops=(this.holdResidentDrops??0)+(n-ok);\n if(ok)this.holdPartialSteps=(this.holdPartialSteps??0)+1;else this.holdSilentSteps=(this.holdSilentSteps??0)+1;\n return false;\n}\nprocess(e,r){\n\nlet n=r[0];\nif(!n?.[0])return!this.stopped;\nlet a=n[0],i=n[1]??n[0],c=this.lastQuantumFrames;\nif(this.callbacks++,this.lastQuantumFrames=a.length,this.quantumFrames.observe(a.length),!this.ready||!this.bridge){this.clearOutputs(r);return!this.stopped;}\nconst fastOutputs=typeof this.bridge.writeOutputs==="function";\nif(!fastOutputs)this.clearOutputs(r);\nlet completedFrames=0;\ntry{\nif(this.lastContextEnd!==null&&currentFrame!==this.lastContextEnd){\nlet h=currentFrame-this.lastContextEnd;\nthis.lastContextGapFrames=h,this.maxAbsContextGapFrames=Math.max(this.maxAbsContextGapFrames,Math.abs(h)),this.contextGaps.observe(h);\nlet m=c>0&&a.length===c&&h===-c;\nh>0&&this.canPreserveLiveTimeline()?this.preservedLiveContextGaps++:this.profile===1&&this.tryRebaseEntrophonContext(h)?h>0&&this.canPreserveStartedEntrophonTimeline()?this.preservedEntrophonContextGaps++:m&&this.canPreserveStartedEntrophonTimeline()&&this.preservedEntrophonExactQuantumRepeats++:m&&this.canPreserveExactQuantumRepeat()?this.preservedExactQuantumRepeats++:(this.fence(0),this.sessionState())}\nthis.lastContextEnd=currentFrame+a.length;\nfor(let h=0;\nh<Ee;\nh++){\nlet m=this.ring?this.ring.tryPop():this.popPort();\nif(!m)break;\nthis.finishRecord(m,this.consume(m),!this.ring)}\nif(this.profile===1){this.applyEntrophonControls();this.advanceHoldStemPrep();this.tickHoldPlans(a.length);}\nif(this.muted){if(fastOutputs)this.clearOutputs(r);return!0;}\nif(fastOutputs)this.clearUnwrittenOutputs(r,a.length);\nlet l=0;\nfor(;\nl<a.length;\n){\nlet h=Math.min(a.length-l,this.bridge.maxRenderFrames);\nthis.bridge.render(h);\nif(fastOutputs){this.bridge.writeOutputs(r,l,h);}else{\nlet m=this.bridge.outputLeft(),A=this.bridge.outputRight();\nfor(let d=0;\nd<h;\nd++)a[l+d]=m[d],i[l+d]=A[d];\nif(this.profile===1)for(let d=0;\nd<b;\nd++){\nlet _=r[d+1];\nif(!_?.[0])continue;\nlet R=this.bridge.outputAux(d),g=_[0],F=_[1]??_[0];\nfor(let f=0;\nf<h;\nf++)g[l+f]=R[f];\nif(F!==g)for(let f=0;\nf<h;\nf++)F[l+f]=R[f]}\n}\nif(this.profile===1)this.mixHoldStems(r,l,h);\nl+=h;completedFrames=l;}\nif(this.profile===1){this.applyEntrophonContextDeclick(r);this.captureLastOutputSamples(r)}\nelse{this.applyEntrophonContextDeclick(r);this.lastMain[0]=a[a.length-1];this.lastMain[1]=i[i.length-1];}\nthis.accountRenderedReservations();\nreturn!0;\n}catch(error){if(fastOutputs)this.clearOutputRemainder(r,completedFrames);throw error;}\n}\n}\n;\nregisterProcessor("xensonar-c11-host",U);\n\n';
const i9 = new WeakSet();
/** @type {WeakMap<BaseAudioContext, Promise<void>>} */
const rk = new WeakMap();
let ak = null;
const HMe = 900;
function VMe() {
  if (typeof window > "u") return !1;
  try {
    const e = new URLSearchParams(window.location.search).get("browserWaveStarter");
    if (e === "1") return !0;
    if (e === "0" || new URLSearchParams(window.location.search).get("nativeWaveStarter") === "1")
      return !1;
  } catch {}
  return !0;
}
async function s9(/** @type {AudioContext} */ e) {
  if (i9.has(e)) {
    bn("worklet-loader", "already-registered", { state: e.state, sampleRate: e.sampleRate });
    return;
  }
  const t = rk.get(e);
  if (t)
    return (
      bn("worklet-loader", "registration-join", { state: e.state, sampleRate: e.sampleRate }),
      t
    );
  const n = qMe(e);
  rk.set(e, n);
  try {
    await n;
  } catch (r) {
    throw (rk.delete(e), r);
  }
}
async function qMe(/** @type {AudioContext} */ e) {
  (bn("worklet-loader", "register-start", {
    contextState: e.state,
    sampleRate: e.sampleRate,
    sourceChars: T8.length,
    environment: xw(e)
  }),
    await jF(e, "const __xenHoldClock=" + xenHoldClockSource() + ";\n" + T8, "C11", (t, n) =>
      bn("worklet-loader", t, n)
    ),
    i9.add(e));
}
async function l9() {
  return (
    ak
      ? bn("wasm-main", "compile-cache-hit", {})
      : (ak = (async () => {
          const e = GMe();
          bn("wasm-main", "decode-done", { bytes: e.byteLength });
          try {
            const t = await WebAssembly.compile(e);
            return (
              bn("wasm-main", "compile-done", {
                bytes: e.byteLength,
                imports: WebAssembly.Module.imports(t),
                exports: WebAssembly.Module.exports(t)
              }),
              { module: t, bytes: e }
            );
          } catch (t) {
            throw (bn("wasm-main", "compile-failed", { error: t, bytes: e.byteLength }), t);
          }
        })()),
    ak
  );
}
function QMe(/** @type {Xen.Props<'audioCtx'>} */ e) {
  const n = P.useRef(VMe()).current && e.selectedForNormalDirect !== !1;
  n && kre();
  const r = P.useRef(/** @type {Xen.CoreHost | null} */ (null)),
    a = P.useRef(/** @type {t9 | null} */ (null)),
    o = P.useRef(!1),
    i = P.useRef(!1),
    s = P.useRef(!1),
    l = P.useRef(1),
    /** Counters of the audio path; the display reads them at its own pace. */
    c = P.useRef(/** @type {import('../../ts/live/entrophonLane').EntrophonAttackCounters} */ ({
      submittedAttacks: 0,
      submittedSinceFlush: 0,
      failedSubmissions: 0,
      failedSinceFlush: 0,
      legacyBypasses: 0,
      bypassesSinceFlush: 0,
      lastBypassReason: null,
      lastSoundId: null,
      lastSubmissionOutcome: null,
      dirty: !1
    })),
    [d, p] = P.useState(/** @type {import('../../ts/live/entrophonLane').EntrophonLaneStatus} */ ({
      enabled: n,
      state: n ? "waiting-audio-context" : "disabled",
      ownsLane: !1,
      sampleRate: 0,
      transport: null,
      submittedAttacks: 0,
      failedSubmissions: 0,
      legacyBypasses: 0,
      lastBypassReason: null,
      lastSoundId: null,
      lastError: null
    })),
    f = P.useCallback((w) => {
      if ("lastError" in w) c.current.uiPendingOutcome = null;
      p((R) => ({ ...R, ...w }));
    }, []);
  P.useEffect(() => {
    if (!n) return;
    // Only the expanded Runtime HUD consumes attack counters. Keep telemetry
    // aggregation on its existing clock; publish fresh UI counters on demand.
    let expanded = !!document.querySelector('[data-runtime-diagnostic-expanded="true"]');
    const visible = () => expanded && !document.hidden;
    const publish = () => {
      if (!visible()) return;
      const R = c.current,
        F = R.lastSubmissionOutcome ?? R.uiPendingOutcome;
      R.uiPendingOutcome = null;
      p((L) => ({
        ...L,
        submittedAttacks: R.submittedAttacks,
        failedSubmissions: R.failedSubmissions,
        legacyBypasses: R.legacyBypasses,
        lastBypassReason: R.lastBypassReason ?? L.lastBypassReason,
        lastSoundId: R.lastSoundId ?? L.lastSoundId,
        ...(F === "submitted" ? { lastError: null } : {}),
        ...(F === "ingress-full" ? { lastError: "browser implant ingress full" } : {})
      }));
    };
    const onHud = (event) => {
      expanded = event.detail === true;
      if (visible()) publish();
    };
    const onVisibility = () => {
      if (visible()) publish();
    };
    window.addEventListener("xensonar-runtime-hud-open", onHud);
    document.addEventListener("visibilitychange", onVisibility);
    const w = window.setInterval(() => {
      const R = c.current;
      if (!R.dirty) return;
      const k = R.submittedSinceFlush,
        I = R.failedSinceFlush,
        E = R.bypassesSinceFlush,
        F = R.lastSubmissionOutcome;
      ((R.submittedSinceFlush = 0),
        (R.failedSinceFlush = 0),
        (R.bypassesSinceFlush = 0),
        (R.lastSubmissionOutcome = null),
        (R.dirty = !1),
        (R.uiPendingOutcome = F ?? R.uiPendingOutcome),
        publish(),
        bn("implant", "attack-telemetry-flush", {
          submittedAttacks: R.submittedAttacks,
          submittedSinceFlush: k,
          failedSubmissions: R.failedSubmissions,
          failedSinceFlush: I,
          legacyBypasses: R.legacyBypasses,
          bypassesSinceFlush: E,
          lastBypassReason: R.lastBypassReason,
          lastSoundId: R.lastSoundId,
          lastSubmissionOutcome: F
        }));
    }, HMe);
    return () => {
      window.clearInterval(w);
      window.removeEventListener("xensonar-runtime-hud-open", onHud);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [n]);
  const b = P.useCallback(
    (/** @type {Error} */ w) => {
      ((o.current = !1),
        (i.current = !0),
        f({
          state: "owned-failed",
          ownsLane: !0,
          failedSubmissions: c.current.failedSubmissions,
          lastSoundId: c.current.lastSoundId,
          lastError: w instanceof Error ? w.message : String(w)
        }));
    },
    [f]
  );
  P.useEffect(() => {
    if (!n) return;
    const w = e.audioCtx;
    if (!w) {
      ((i.current = !1), f({ state: "waiting-audio-context", ownsLane: !1 }));
      return;
    }
    let R = !1;
    return (
      (i.current = !1),
      f({ state: "initializing", ownsLane: !1, lastError: null }),
      bn("implant", "initialization-effect-start", { enabled: n, environment: xw(w) }),
      (async () => {
        let /** @type {undefined | Xen.CoreHost | null} */ k = null;
        try {
          if (
            (bn("implant", "ensure-worklet-begin", {}),
            await s9(w),
            bn("implant", "ensure-worklet-done", {}),
            R)
          )
            return;
          const { bytes: I } = await l9();
          if (R) return;
          bn("implant", "kernel-module-ready-main", { bytes: I.byteLength });
          const E = dw(w, e.liveMasterBusRuntimeRefs, "space");
          (bn("implant", "master-destination-resolved", {
            destination: E.constructor?.name ?? "AudioNode"
          }),
            (k = /** @type {Xen.CoreHost} */ ((__XenManualCoreHosts.set(w, new r9(w, E)), __XenManualCoreHosts.get(w)))),
            (k.onFault = (L) => {
              R || b(new Error(L));
            }),
            bn("implant", "host-create-node-begin", k.diagnosticSnapshot()));
          const F = await k.createNode({ wasmBytes: I });
          if (
            (bn("implant", "host-create-node-result", { ready: F, host: k.diagnosticSnapshot() }),
            R)
          ) {
            k.destroy();
            return;
          }
          if (!F) throw new Error("C11/WASM AudioWorklet did not become READY");
          ((r.current = k),
            (a.current = new t9()),
            (o.current = !0),
            (i.current = !0),
            (s.current = !1),
            k.unmute(),
            bn("implant", "ownership-cutover-ready", k.diagnosticSnapshot()),
            f({
              state: "ready",
              ownsLane: !0,
              sampleRate: w.sampleRate,
              transport: k.transportKind,
              lastError: null
            }));
        } catch (I) {
          if (
            (bn("implant", "initialization-failed", {
              error: I,
              host: k?.diagnosticSnapshot() ?? null
            }),
            k?.destroy(),
            R)
          )
            return;
          ((r.current = null),
            (a.current = null),
            (o.current = !1),
            (i.current = !1),
            f({
              state: "unavailable",
              ownsLane: !1,
              lastError: I instanceof Error ? I.message : String(I)
            }));
        }
      })(),
      () => {
        R = !0;
        const k = r.current;
        (k && k.destroy(), (r.current = null), (a.current = null), (o.current = !1));
      }
    );
  }, [e.audioCtx, e.liveMasterBusRuntimeRefs, n, b, f]);
  const g = P.useCallback(
      (w) => {
        if (!n) return !1;
        if (s.current || (i.current && !o.current)) return i.current;
        const R = r.current,
          k = a.current,
          I = e.audioCtx;
        if (!o.current || !R || !I) return !1;
        if (!k)
          return (b(new Error("browser implant tone-plan encoder missing after ownership")), !0);
        if (!w.soundId) return !1;
        if (!(w.volume > 0)) return !0;
        const F =
          w.corePlan?.tones.length ??
          (Number.isFinite(w.coreToneCount)
            ? Math.max(0, Math.floor(Number(w.coreToneCount)))
            : (JW(w.soundId)?.voices ?? 0));
        if (F < 1) return !1;
        const L = performance.now(),
          B = Number.isFinite(w.requestedAtMs) ? Number(w.requestedAtMs) : L;
        R.observeInputAge(L - B);
        const directLeadMs = __c11LeadForDemand(w.keyboardDirect, F, L - B),
          cFrame = R.currentContextFrame(),
          rawO = m1e(cFrame, I.sampleRate, L - B, directLeadMs),
          O =
            !__xenIsLaterHoldPulse(w) && L - B <= __xenKeyAttackStaleMs
              ? Math.max(cFrame + Math.ceil(I.sampleRate * 0.008), rawO)
              : rawO,
          T = l.current++ >>> 0 || (l.current = 1);
        if (!R.tryReserveAttack(T, O, F * 2, F)) {
          const _ = c.current;
          return (
            (_.failedSubmissions += 1),
            (_.failedSinceFlush += 1),
            (_.lastSoundId = w.soundId),
            (_.lastSubmissionOutcome = "ingress-full"),
            (_.dirty = !0),
            !0
          );
        }
        let lease = null;
        try {
          lease = w.acquireVoice?.(F);
          if (w.acquireVoice && !lease) {
            R.cancelUnsubmitted(T);
            return !0;
          }
          const rawPlan =
            w.corePlan ??
            (() => {
              if (w.corePlanInput) {
                const q = OMe(w.corePlanInput);
                return q.ok ? q.plan : null;
              }
              return a9({
                presetId: w.soundId,
                playbackFreqHz: w.frequencyHz,
                peak: w.volume,
                isSector: w.isSector
              });
            })();
          if (!rawPlan) return (R.cancelUnsubmitted(T), (lease?.cancel || lease?.release)?.(), !1);
          const _ =
            lease &&
            Number.isInteger(lease.admitted) &&
            lease.admitted > 0 &&
            lease.admitted < rawPlan.tones.length
              ? {
                  ...rawPlan,
                  tones: rawPlan.tones
                    .map((tone, idx) => ({ tone, idx }))
                    .sort(
                      (aa, bb) =>
                        (bb.tone.prominence ?? 1) - (aa.tone.prominence ?? 1) || aa.idx - bb.idx
                    )
                    .slice(0, lease.admitted)
                    .sort((aa, bb) => aa.idx - bb.idx)
                    .map((item) => item.tone)
                }
              : rawPlan;
          const G = w.prepareAuxTargets ? w.prepareAuxTargets() : w.auxTargets;
          G && R.syncDirectMirrorTargets(G);
          const j = clampFinite(w.volume * 0.35, 0, 0.12),
            N = w.volume > 0 ? j / w.volume : 0,
            W = zMe({
              plan: _,
              sampleRate: I.sampleRate,
              epoch: R.epoch,
              frame: O,
              token: T,
              encoder: k,
              gainScale: N
            });
          if (lease) R.onFinished(T, lease.release);
          if (((W[0] |= d1e), !R.trySubmitTonePlan(W))) {
            const H = c.current;
            return (
              (H.failedSubmissions += 1),
              (H.failedSinceFlush += 1),
              (H.lastSoundId = w.soundId),
              (H.lastSubmissionOutcome = "ingress-full"),
              (H.dirty = !0),
              !0
            );
          }
          const U = c.current;
          return (
            (U.submittedAttacks += 1),
            (U.submittedSinceFlush += 1),
            (U.lastSoundId = w.soundId),
            (U.lastSubmissionOutcome = "submitted"),
            (U.dirty = !0),
            !0
          );
        } catch (_) {
          (R.cancelUnsubmitted(T),
            (lease?.cancel || lease?.release)?.(),
            bn("implant", "attack-submit-exception", { error: _, soundId: w.soundId }));
          const G = c.current;
          return (
            (G.failedSubmissions += 1),
            (G.lastSoundId = w.soundId),
            (G.lastSubmissionOutcome = null),
            b(_),
            !0
          );
        }
      },
      [e.audioCtx, n, b]
    ),
    y = P.useCallback(
      (w, R) => {
        if (!n) return;
        const k = c.current;
        ((k.legacyBypasses += 1),
          (k.bypassesSinceFlush += 1),
          (k.lastBypassReason = w),
          R && (k.lastSoundId = R),
          (k.dirty = !0));
      },
      [n]
    ),
    x = P.useCallback(
      () => (
        bn("implant", "test-tone-clicked", {
          ready: o.current,
          laneOwned: i.current,
          state: d.state
        }),
        g({
          frequencyHz: 440,
          volume: 0.8,
          isSector: !1,
          requestedAtMs: performance.now(),
          soundId: "glass_ping"
        })
      ),
      [d.state, g]
    ),
    A = P.useCallback(() => {
      if (!n || s.current) return;
      const w = r.current;
      w &&
        (bn("implant", "panic-requested", w.diagnosticSnapshot()),
        w.panic(),
        (s.current = !0),
        (o.current = !1),
        (i.current = !0),
        f({ state: "panicked", ownsLane: !0 }));
    }, [n, f]),
    M = P.useCallback(() => n && i.current, [n]),
    v = P.useCallback(() => {
      const w = r.current,
        R = c.current;
      return Bre({
        snapshot: {
          ...d,
          submittedAttacks: R.submittedAttacks,
          failedSubmissions: R.failedSubmissions,
          legacyBypasses: R.legacyBypasses,
          lastBypassReason: R.lastBypassReason ?? d.lastBypassReason,
          lastSoundId: R.lastSoundId ?? d.lastSoundId
        },
        audioCtx: e.audioCtx,
        host: w?.diagnosticSnapshot() ?? null,
        extra: {
          enabled: n,
          ready: o.current,
          laneOwned: i.current,
          terminal: s.current,
          liveAttackTelemetry: { ...R }
        }
      });
    }, [e.audioCtx, n, d]);
  return {
    enabled: n,
    snapshot: d,
    tryAttack: g,
    noteLegacyBypass: y,
    testTone: x,
    blocksLegacy: M,
    panic: A,
    downloadRuntimeDiagnostic: v
  };
}
/** The sound core of each audio context. @type {WeakMap<BaseAudioContext, Xen.CoreRoute>} */
const rg = new WeakMap(),
  UMe = 900;
function KMe() {
  if (typeof window > "u") return !1;
  try {
    const t = new URLSearchParams(window.location.search).get("browserEntrophon");
    if (t === "1") return !0;
    if (t === "0") return !1;
  } catch {}
  return !0;
}
function c9(/** @type {AudioContext} */ e, /** @type {Xen.CoreRoute} */ t) {
  typeof window > "u" ||
    (window.__XENSONAR_ENTROPHON_ROUTE__ = {
      architecture: t.owned ? "browser-c11-wasm" : "legacy-webaudio",
      ready: t.ready,
      owned: t.owned,
      failedAfterOwnership: t.failedAfterOwnership,
      submitted: t.submitted,
      failed: t.failed,
      legacyFallbacks: t.legacyFallbacks,
      lastLegacyFallbackReason: t.lastLegacyFallbackReason,
      sampleRate: e.sampleRate,
      host: t.host?.diagnosticSnapshot() ?? null
    });
}
function u9(/** @type {Xen.CoreRoute} */ e) {
  e.routeSnapshotTimer === null ||
    typeof window > "u" ||
    (window.clearTimeout(e.routeSnapshotTimer), (e.routeSnapshotTimer = null));
}
function nx(/** @type {AudioContext} */ e, /** @type {Xen.CoreRoute} */ t) {
  (u9(t), (t.routeSnapshotDirty = !1), c9(e, t));
}
function I0(/** @type {AudioContext} */ e, /** @type {Xen.CoreRoute} */ t) {
  ((t.routeSnapshotDirty = !0),
    !(t.routeSnapshotTimer !== null || typeof window > "u") &&
      (t.routeSnapshotTimer = window.setTimeout(() => {
        ((t.routeSnapshotTimer = null),
          t.routeSnapshotDirty && ((t.routeSnapshotDirty = !1), c9(e, t)));
      }, UMe)));
}
function YI(/** @type {AudioContext} */ e, /** @type {Xen.CoreRoute} */ t, n, /** @type {string} */ r) {
  if (t.failedAfterOwnership) {
    I0(e, t);
    return;
  }
  ((t.failedAfterOwnership = !0), (t.ready = !1), (t.owned = !0));
  __XenHoldResident.clear();
  __XenAvalanche.disposeHosts(e);
  nx(e, t);
  const a = n instanceof Error ? n.message : String(n);
  (t.updateUi?.({
    state: "owned-failed",
    ownsRenderClass: !0,
    transport: t.host?.transportKind ?? null,
    lastError: a
  }),
    bn("entrophon-route", r, { error: a }));
}
function $Me(/** @type {AudioContext} */ e, t = "pre-ready") {
  const n = rg.get(e);
  n && (n.legacyFallbacks++, (n.lastLegacyFallbackReason = t), I0(e, n));
}
function d9(/** @type {AudioContext} */ e, /** @type {number} */ t, n = nk, /** @type {Xen.HoldSession | null | undefined} */ holdSession) {
  const r = __XenAvalanche.hostState(e, holdSession);
  if (!r?.owned) return 0;
  const a = r.token++ >>> 0 || (r.token = 1);
  r.host?.observeInputAge((e.currentTime - t) * 1e3);
  const o = __entTargetFrame(e, t),
    i = Number.isInteger(n) && n > 0 ? Math.min(nk, n) : nk;
  return !r.ready || !r.host?.tryReserveAttack(a, o, i, 1) ? (r.failed++, I0(e, r), -1) : a;
}
function XMe(/** @type {AudioContext} */ e, /** @type {number} */ t, /** @type {Xen.HoldSession | null | undefined} */ holdSession) {
  t > 0 && __XenAvalanche.hostState(e, holdSession)?.host?.cancelUnsubmitted(t);
} // Native C11 Hold X rebuild, selective port from P35×REV12 original.
// Preserve attack/release/frame/voice identity; rebuild the full timbre record.
function __xenEnt29HoldRebuild(/** @type {import('../../ts/live/scheduledTone').EntrophonSound} */ base, /** @type {number} */ x, mode, /** @type {number} */ pressure, /** @type {Uint32Array} */ original) {
  const cfg = __ent29Gradient(
    {
      ...base,
      oscillatorFreqs: base.oscillatorFreqs.slice(),
      colorFreqs: base.colorFreqs.slice(),
      colorGains: base.colorGains.slice()
    },
    oZ(x, true, mode)
  );
  const wave = cMe(cfg, pressure),
    colors = wave.colorFreqs
      .map((freq, i) => ({ freq, gain: cfg.colorGains[i] ?? 0.12 }))
      .filter((c) => c.gain !== 0);
  const copy = new Uint32Array(original),
    f = new Float32Array(copy.buffer),
    n = wave.baseFreqs.length + colors.length,
    delay = cfg.delayAmount * wave.delayScale;
  if (
    wave.baseFreqs.length < 1 ||
    wave.baseFreqs.length > 6 ||
    colors.length > 3 ||
    !Number.isFinite(n)
  )
    throw new Error("Invalid native hold gradient recipe");
  copy[gn.BASE_COUNT] = wave.baseFreqs.length;
  copy[gn.COLOR_COUNT] = colors.length;
  for (let i = 0; i < 6; i++) f[gn.BASE_FREQS + i] = wave.baseFreqs[i] ?? 0;
  for (let i = 0; i < 3; i++) {
    f[gn.COLOR_FREQS + i] = colors[i]?.freq ?? 0;
    f[gn.COLOR_GAINS + i] = colors[i]?.gain ?? 0;
  }
  f[gn.FILTER_START_HZ] = cfg.filterFreq;
  f[gn.FILTER_PEAK_HZ] = Math.max(
    80,
    Math.min(19000, cfg.filterFreq * (1 + cfg.filterEnvAmount * 1.45))
  );
  f[gn.FILTER_END_HZ] = Math.max(70, cfg.filterFreq * 0.62);
  f[gn.FILTER_Q] = cfg.filterQ;
  f[gn.PRE_DRIVE_GAIN] = 0.62 + cfg.distortion * 0.28;
  f[gn.DRIVE_AMOUNT] = cfg.drive;
  f[gn.BODY_FREQ_HZ] = cfg.gradientBodyFreq ?? Math.max(80, cfg.tunedFreq * 1.5);
  f[gn.BODY_Q] = cfg.gradientBodyQ ?? 3.2;
  f[gn.BODY_GAIN] = cfg.gradientBodyGain ?? 0.08 + cfg.reverbAmount * 0.14 + cfg.colorAmount * 0.04;
  f[gn.DELAY_WET_GAIN] = delay > 0.002 ? delay * 0.16 : 0;
  f[gn.DELAY_FEEDBACK] = delay > 0.002 ? Math.min(0.42, delay * 0.38) : 0;
  f[gn.NORMALIZATION_GAIN] = 1 / Math.max(1, n * 0.7);
  for (let i = 0; i < copy.length; i++)
    if (
      i !== gn.FRAME_LO &&
      i !== gn.FRAME_HI &&
      ![
        gn.META,
        gn.TOKEN,
        gn.EPOCH,
        gn.BASE_COUNT,
        gn.COLOR_COUNT,
        gn.FLAGS,
        gn.ATTACK_FRAMES,
        gn.DECAY_FRAMES,
        gn.RELEASE_START_FRAMES,
        gn.RELEASE_FRAMES,
        gn.STOP_AFTER_FRAMES,
        gn.PITCH_BEND_FRAMES,
        gn.FILTER_ATTACK_FRAMES,
        gn.FILTER_DECAY_FRAMES,
        gn.DELAY_FRAMES,
        gn.AUX_ROUTE_MASK,
        gn.EVENT_ID
      ].includes(i) &&
      !Number.isFinite(f[i])
    )
      throw new Error("Non-finite native hold gradient field " + i);
  return copy;
}
function __xenEnt29HoldCapture(/** @type {import('../../ts/live/scheduledTone').EntrophonNote} */ t, /** @type {Xen.CoreHost} */ host, /** @type {Uint32Array} */ encoded) {
  const rebuild = t.__xenHoldRebuild;
  const fixed = typeof rebuild === "function" ? new Uint32Array(encoded) : null;
  __XenHoldResident.capture(
    t.holdSession,
    host,
    encoded,
    fixed ? (x) => /** @type {NonNullable<typeof rebuild>} */ (rebuild)(x, fixed) : undefined
  );
}
/** @returns {import('../../ts/live/scheduledTone').EntrophonReceipt} */
function YMe(/** @type {AudioContext} */ e, /** @type {import('../../ts/live/scheduledTone').EntrophonNote} */ t) {
  const n = __XenAvalanche.hostState(e, t.holdSession);
  if (!n || !n.ready || !n.host)
    return n?.owned
      ? (n.failed++,
        YI(e, n, "Entrophon C11 host lost readiness after ownership", "owned-readiness-lost"),
        { owned: !0, submitted: !1, token: null, reason: "owned-failed" })
      : { owned: !1, submitted: !1, token: null, reason: "not-ready" };
  const r = n.host,
    a = r.resolveAuxRouteMask(__XenAvalanche.targets(e, __XenAvalanche.lane(t), t.auxTargets));
  if (a < 0)
    return (
      n.failed++,
      I0(e, n),
      { owned: !0, submitted: !1, token: null, reason: "aux-route-capacity" }
    );
  const o = t.reservationToken ?? d9(e, t.intendedStartTimeSec, nk, t.holdSession);
  if (o <= 0) return { owned: !0, submitted: !1, token: null, reason: "ingress-full" };
  const i = r.reservedFrame(o);
  t.onEnded && r.onFinished(o, t.onEnded);
  try {
    const s = n.encoder.encode({ ...t, token: o, epoch: r.epoch, frame: i, auxRouteMask: a });
    return r.trySubmitRecord(s)
      ? (__xenEnt29HoldCapture(t, r, s),
        n.submitted++,
        I0(e, n),
        { owned: !0, submitted: !0, token: o, reason: "submitted" })
      : (n.failed++, I0(e, n), { owned: !0, submitted: !1, token: o, reason: "ingress-full" });
  } catch (s) {
    return (
      r.cancelUnsubmitted(o),
      n.failed++,
      YI(e, n, s, "owned-submit-failed"),
      { owned: !0, submitted: !1, token: o, reason: "owned-failed" }
    );
  }
}
function JMe(/** @type {Xen.Props<'audioCtx'>} */ e) {
  const t = P.useRef(KMe()).current,
    [n, r] = P.useState({
      enabled: t,
      state: t ? "waiting-audio-context" : "disabled",
      ownsRenderClass: !1,
      sampleRate: 0,
      transport: null,
      lastError: null
    }),
    a = P.useCallback((o) => {
      r((i) => ({ ...i, ...o }));
    }, []);
  return (
    P.useEffect(() => {
      if (!t) return;
      if (!e.audioCtx) {
        a({ state: "waiting-audio-context", ownsRenderClass: !1, sampleRate: 0, transport: null });
        return;
      }
      const o = e.audioCtx;
      let i = !1;
      a({
        state: "initializing",
        ownsRenderClass: !1,
        sampleRate: o.sampleRate,
        transport: null,
        lastError: null
      });
      const s = /** @type {Xen.CoreRoute} */ ({
        host: null,
        ready: !1,
        owned: !1,
        failedAfterOwnership: !1,
        token: 1,
        encoder: new xMe(),
        waveEncoder: new __wave39Encoder(),
        waveEnabled: !0,
        submitted: 0,
        failed: 0,
        legacyFallbacks: 0,
        lastLegacyFallbackReason: null,
        routeSnapshotTimer: null,
        routeSnapshotDirty: !1,
        updateUi: a
      });
      return (
        rg.set(o, s),
        nx(o, s),
        (async () => {
          /** @type {Xen.CoreHost | null} */
          let l = null;
          try {
            if ((await s9(o), i)) return;
            const { bytes: c } = await l9();
            if (i) return;
            const d = __XenLoopRec.route(o, "wave", dw(o, e.liveMasterBusRuntimeRefs, "main"));
            const cold = await __wave39Bank(o).catch(() => null);
            if (i) return;
            const /** @type {AudioBuffer} */ noise = e.getNoiseBuffer?.();
            if (
              ((l = new r9(o, d, 1)),
              (/** @type {Xen.CoreHost} */ (l).onFault = (p) => {
                i || (s.failed++, YI(o, s, p, "owned-worklet-fault"));
              }),
              !(await l.createNode({
                wasmBytes: c,
                waveBank: cold?.bank,
                waveTanh: cold?.tanh,
                waveNoise: noise?.getChannelData(0)
              })))
            )
              throw new Error("Entrophon C11/WASM host did not become READY");
            if (i) {
              l.destroy();
              return;
            }
            ((l.waveNoiseBuffer = noise),
              (l.waveMainDestination = __XenLoopRec.route(
                o,
                "wave",
                dw(o, e.liveMasterBusRuntimeRefs, "space")
              )),
              l.node.connect(/** @type {AudioNode} */ (l.waveMainDestination), 8, 0),
              (s.host = l));
            await __XenAvalanche.prepareHosts(
              o,
              s,
              {
                wasmBytes: c,
                waveBank: cold?.bank,
                waveTanh: cold?.tanh,
                waveNoise: noise?.getChannelData(0)
              },
              d,
              l.waveMainDestination,
              () => i,
              {
                main: dw(o, e.liveMasterBusRuntimeRefs, "main"),
                space: dw(o, e.liveMasterBusRuntimeRefs, "space")
              }
            );
            if (i) {
              __XenAvalanche.disposeHosts(o);
              l.destroy();
              return;
            }
            ((s.ready = !0),
              (s.owned = !0),
              l.unmute(),
              nx(o, s),
              a({
                state: "ready",
                ownsRenderClass: !0,
                sampleRate: o.sampleRate,
                transport: l.transportKind,
                lastError: null
              }),
              bn("entrophon-route", "ownership-cutover-ready", l.diagnosticSnapshot()));
          } catch (c) {
            __XenAvalanche.disposeHosts(o);
            if ((l?.destroy(), i)) return;
            ((s.host = null),
              (s.ready = !1),
              (s.owned = !1),
              nx(o, s),
              a({
                state: "unavailable",
                ownsRenderClass: !1,
                transport: null,
                lastError: c instanceof Error ? c.message : String(c)
              }),
              bn("entrophon-route", "bootstrap-unavailable-legacy-owner", { error: c }));
          }
        })(),
        () => {
          ((i = !0),
            u9(s),
            __XenAvalanche.disposeHosts(o),
            s.host?.destroy(),
            (s.host = null),
            (s.ready = !1),
            rg.delete(o));
        }
      );
    }, [e.audioCtx, e.liveMasterBusRuntimeRefs, t, a]),
    { enabled: t, snapshot: n }
  );
}
const m9 = () => {},
  p9 = () => {},
  h9 = 0.02;
function f9(/** @type {string | undefined} */ e, /** @type {boolean} */ t, /** @type {number} */ n) {
  return t && (e === "wave" || e === "particle") ? Math.min(n, h9) : n;
}
function ok(/** @type {import('../../ts/runtime/voiceAdmission').VoiceAdmissionController} */ e, /** @type {import('../../ts/runtime/voiceAdmission').VoiceAdmissionHandle | null} */ t) {
  if (e.retainRejectedAdmission) {
    e.retainRejectedAdmission(t);
    return;
  }
  e.releaseVoice(t);
}
function ZMe(/** @type {AudioNode | (AudioNode | null)[] | null | undefined} */ e) {
  return Array.isArray(e) ? e : e ? [e] : [];
}
function g9(/** @type {Xen.ToneRuntime} */ e, /** @type {Xen.ToneRequest} */ t, n) {
  const r = e.activeScheduledTonesRef.current.length,
    a = e.ctx.currentTime + t.offset;
  let /** @type {import('../../ts/runtime/voiceAdmission').VoiceAdmissionHandle | null} */ o = null,
    i = 1,
    s = 1,
    l = ZMe(t.targetDestinations);
  if (t.options?.plan && t.options?.source && !t.options?.holdSession) {
    if (((o = e.transientRuntime.admitVoice(t.options.plan, t.options.prominence ?? 1)), !o))
      return (n("scheduled-tone-oscillator", "voice-rejected", 1), null);
    ((i = o.plan.envelopeScale), (s = o.plan.gainScale));
    try {
      l = e.transientRuntime.pickTargets(l, o);
    } catch (c) {
      throw (e.transientRuntime.releaseVoice(o), c);
    }
  } else {
    if (((i = r >= 72 ? 1.35 : 1), r >= 120))
      return (n("scheduled-tone-oscillator", "voice-rejected", 1), null);
    r >= 92 ? (l = l.slice(0, 1)) : r >= 72 && (l = l.slice(0, 2));
  }
  return { now: a, ticket: o, overloadSoftening: i, gainScale: s, auxTargets: l };
}
function ewe(/** @type {Xen.ToneRuntime} */ e, /** @type {Xen.ToneRequest} */ t) {
  const __lrSource = t.options?.source;
  if (__lrSource === "wave" || __lrSource === "particle") {
    const output = e.getMainOutput,
      __lrLane = __lrSource === "wave" && /** @type {any} */ (t.options).lane === "keyboard" ? "keyboard" : __lrSource;
    /* LANE-EQ-01: the Keyboard's classic/Entrophon voices enter their OWN lane (EQ + Loop-Rec tap), not the Wave Starter's */ e =
      { ...e, getMainOutput: (ctx) => __XenLoopRec.route(ctx, __lrLane, output(ctx)) };
  }
  const entrophonActive = t.options?.entrophonWaveActive === true;
  if (
    (t.options?.source === "wave" || t.options?.c11Arp === true) &&
    !entrophonActive &&
    __wave39Owned(e.ctx)
  )
    return __wave39Scheduled(e, t);
  /* ARP-HOLD-01: a held key's overtone arpeggio as C11 voices (capturable by the hold clock) */ const n =
      t.options?.source === "wave" && entrophonActive,
    r = t.options?.source ? e.silentHotPathSources?.[t.options.source] === !0 && !n : !1,
    a = r ? m9 : (e.recordCount ?? ea),
    o = r ? p9 : (e.recordAdaptiveAction ?? fr),
    i = t.options?.source === "particle" ? g6(e.ctx, t.type, t.freq, 1) : void 0;
  if (i === null) return (a("scheduled-tone-oscillator", "voice-rejected", 1), !1);
  let s = !1;
  try {
    const l = g9(e, t, a);
    if (!l) return !1;
    const { now: c, ticket: d, overloadSoftening: p, gainScale: f, auxTargets: b } = l,
      g = t.options?.source === "wave" && (t.options?.heldLong === !0 || e.heldLong === !0),
      heldParticle = t.options?.source === "particle" && t.options?.heldLong === !0,
      y = g ? t.dur * 6 : t.dur,
      x = Math.min(0.032, Math.max(0.005, y * 0.18 * p)),
      A = Math.min(0.14, Math.max(0.03, y * 0.42 * p)),
      M = Math.max(0.018, Math.min(0.09, y * 0.4 + x)),
      v = t.options?.intendedStartTimeSec,
      w = v !== void 0,
      R = v ?? c,
      k = f9(t.options?.source, w, M);
    if (!Jp(e.ctx, R, k))
      return (
        e.transientRuntime.releaseVoice(d),
        a("scheduled-tone-oscillator", "voice-rejected", 1),
        o("safe-envelope-stale-dropped", 1),
        !1
      );
    if (i) {
      let L = null;
      try {
        const B = fW({ audioCtx: e.ctx, intendedStartTime: R }).safeStartTime,
          O = R + Math.max(0.001, x),
          T = B >= O,
          _ = T ? B + 0.0035 : O;
        T && o("safe-envelope-catchup-ramped", 1);
        const G = Math.max(_ + 0.006, B + Math.max(x + 0.006, y - A)),
          j = e.getMainOutput(e.ctx),
          N = Xx({
            activeScheduledTonesRef: e.activeScheduledTonesRef,
            transientRuntime: e.transientRuntime,
            activeTone: {
              backend: "particle-resident",
              ticket: d,
              holdOwner: heldParticle ? "particle-sustain" : void 0,
              release: () => i.bridge.cut(i.id)
            },
            disconnect: () => {}
          });
        return (
          (L = N),
          (s = i.bridge.submit(
            i,
            {
              frequency: t.freq,
              type: t.type,
              filters: [{ type: "lowpass", frequency: t.cutoff ?? 2400, q: t.q ?? 1 }],
              envelope: {
                start: B,
                peakAt: _,
                releaseAt: G,
                stop: G + A + 0.08,
                floor: 1e-4,
                peak: Math.max(2e-4, t.volume * f),
                mode: "target",
                timeConstant: Math.max(0.01, A * 0.34),
                floorAt: G + A + 0.08
              }
            },
            [j, .../** @type {AudioNode[]} */ (b.filter((W) => !!W && W !== j))],
            N
          )),
          s && a("scheduled-tone-oscillator", "voice-admitted", 1),
          s
        );
      } catch (B) {
        throw (L ? L() : e.transientRuntime.releaseVoice(d), B);
      }
    }
    const I = mT(),
      { own: E } = I;
    let F = null;
    try {
      a("scheduled-tone-oscillator", "voice-admitted", 1);
      const L = __XenAvalanche.route(e.ctx, __XenAvalanche.lane(t.options), e.getMainOutput(e.ctx)),
        B = E(e.ctx.createOscillator()),
        O = E(e.ctx.createGain()),
        T = E(e.ctx.createBiquadFilter());
      ((B.type = t.type), (B.frequency.value = t.freq));
      const _ = sL({
        param: O.gain,
        audioCtx: e.ctx,
        intendedStartTime: R,
        attackDurationSec: x,
        peakValue: Math.max(2e-4, t.volume * f)
      });
      _.usedCatchUpRamp && o("safe-envelope-catchup-ramped", 1);
      const G = _.safeStartTime,
        j = _.actualPeakTime,
        W = t.options?.source === "wave",
        V = W ? j : Math.max(j + 0.006, G + Math.max(x + 0.006, y - A));
      ((T.type = "lowpass"),
        T.frequency.setValueAtTime(t.cutoff ?? 2400, G),
        T.Q.setValueAtTime(t.q ?? 1, G));
      const U = W
        ? lL({
            param: O.gain,
            audioCtx: e.ctx,
            releaseStartTime: G + y,
            releaseDurationSec: Math.max(0.01, A * 0.45),
            startValue: Math.max(2e-4, t.volume * f)
          })
        : (O.gain.setTargetAtTime(1e-4, V, Math.max(0.01, A * 0.34)), V + A);
      (B.connect(T),
        T.connect(O),
        O.connect(L),
        b.forEach((K) => {
          K && K !== L && O.connect(K);
        }));
      const H = {
          osc: B,
          gain: O,
          filter: T,
          ticket: d,
          holdOwner: g ? "wave-sustain" : heldParticle ? "particle-sustain" : void 0,
          liveLengthOwner: W ? "wave" : undefined
        },
        q = U + 0.08;
      return (
        (F = Xx({
          activeScheduledTonesRef: e.activeScheduledTonesRef,
          transientRuntime: e.transientRuntime,
          activeTone: H,
          disconnect: I.dispose
        })),
        (B.onended = F),
        a("scheduled-tone-oscillator", "oscillator-start", 1),
        a("scheduled-tone-oscillator", "gain-node-create", 1),
        a("scheduled-tone-oscillator", "filter-node-create", 1),
        B.start(G),
        B.stop(q),
        !0
      );
    } catch (L) {
      if (F) F();
      else
        try {
          e.transientRuntime.releaseVoice(d);
        } finally {
          I.dispose();
        }
      throw L;
    }
  } finally {
    i && !s && i.bridge.cancel(i);
  }
}
function twe(/** @type {Xen.ToneRuntime} */ e, /** @type {Xen.ToneRequest} */ t) {
  const entrophonActive =
    !!t.options?.entrophonDefinition || t.options?.entrophonWaveActive === true;
  if (
    e.ctx.state === "closed" ||
    !Number.isFinite(t.freq) ||
    t.freq <= 0 ||
    !Number.isFinite(t.dur) ||
    t.dur <= 0 ||
    !Number.isFinite(t.offset) ||
    !Number.isFinite(t.volume) ||
    t.volume <= 0 ||
    (t.q !== void 0 && !Number.isFinite(t.q)) ||
    (t.cutoff !== void 0 && !Number.isFinite(t.cutoff)) ||
    (t.options?.intendedStartTimeSec !== void 0 && !Number.isFinite(t.options.intendedStartTimeSec))
  )
    return __entResult(t, "invalid");
  const n = t.options?.source,
    r = t.options?.intendedStartTimeSec;
  if (r !== void 0 && (n === "wave" || n === "particle") && !Jp(e.ctx, r, h9))
    return (
      (e.silentHotPathSources?.[n] === !0 && !(n === "wave" && entrophonActive)) ||
        ((e.recordCount ?? ea)("scheduled-tone-oscillator", "voice-rejected", 1),
        (e.recordAdaptiveAction ?? fr)("safe-envelope-stale-dropped", 1)),
      __entResult(t, "stale")
    );
  if ((t.options?.source !== "wave" && !t.options?.entrophonDefinition) || !entrophonActive)
    return ewe(e, t);
  const a = t.options?.source === "wave" && (t.options?.heldLong === !0 || e.heldLong === !0),
    o = $ie(entrophonActive, t.options?.entrophonDefinition?.config),
    i = !e.submitEntrophonC11
      ? d9(
          e.ctx,
          t.options?.intendedStartTimeSec ?? e.ctx.currentTime + t.offset,
          o,
          t.options?.holdSession
        )
      : 0;
  if (i < 0) return __entResult(t, "ingress", true);
  try {
    const s = i === 0 && t.options?.source === "wave" && entrophonActive,
      l = t.options?.source ? e.silentHotPathSources?.[t.options.source] === !0 && !s : !1,
      c = l ? m9 : (e.recordCount ?? ea),
      d = l ? p9 : (e.recordAdaptiveAction ?? fr),
      p = g9(e, t, c);
    if (!p) return __entResult(t, "pressure");
    const { now: f, ticket: b, overloadSoftening: g, gainScale: y, auxTargets: x } = p,
      A = a ? t.dur * 6 : t.dur,
      M = Zxe(e.ctx),
      v = clockMs(),
      w = t.options?.prominence ?? 1,
      R = i > 0 ? 0 : Math.max(oMe(M, v), b?.plan.load ?? 0);
    if (
      sMe({
        state: M,
        pressure: R,
        prominence: w,
        offsetSec: Math.max(0, t.offset),
        nowMs: v
      })
    )
      return (
        ok(e.transientRuntime, b),
        c("scheduled-tone-oscillator", "voice-rejected", 1),
        d("transient-dropped-voice", 1),
        __entResult(t, "pressure")
      );
    const __xenEntHoldUncolored = t.options?.holdSession
      ? t.options?.entrophonDefinition
        ? resolveEntrophonInstrument(t.options.entrophonDefinition, {
            freq: t.freq,
            filterFreq: t.cutoff,
            filterQ: t.q
          })
        : dT({
            surface: "wave",
            freq: t.freq,
            waveform: t.type,
            velocity: t.volume,
            filterFreq: t.cutoff,
            filterQ: t.q,
            forceEnabled: entrophonActive
          })
      : null;
    const k = __ent29Gradient(
        __xenEntHoldUncolored
          ? {
              ...__xenEntHoldUncolored,
              colorFreqs: __xenEntHoldUncolored.colorFreqs.slice(),
              colorGains: __xenEntHoldUncolored.colorGains.slice()
            }
          : t.options?.entrophonDefinition
            ? resolveEntrophonInstrument(t.options.entrophonDefinition, {
                freq: t.freq,
                filterFreq: t.cutoff,
                filterQ: t.q
              })
            : dT({
                surface: "wave",
                freq: t.freq,
                waveform: t.type,
                velocity: t.volume,
                filterFreq: t.cutoff,
                filterQ: t.q,
                forceEnabled: entrophonActive
              }),
        t.options?.waveGradient
      ),
      I = R,
      E = cMe(k, I),
      F = lMe(I);
    E.pressure >= 0.46 && d("transient-reduced-event", 1);
    const L = Math.min(Math.max(8e-4, k.attack * g), Math.max(0.004, A * 0.42)),
      B = Math.min(2.5, Math.max(0.006, k.release * g)),
      O = Math.max(0.018, Math.min(0.09, A * 0.4 + L)),
      T = t.options?.intendedStartTimeSec,
      _ = T !== void 0,
      G = T ?? f,
      j = f9(t.options?.source, _, O);
    if (!Jp(e.ctx, G, j))
      return (
        ok(e.transientRuntime, b),
        c("scheduled-tone-oscillator", "voice-rejected", 1),
        d("safe-envelope-stale-dropped", 1),
        __entResult(t, "stale")
      );
    const N = E.baseFreqs.length + E.colorFreqs.length,
      W = E.colorFreqs
        .map((X, Q) => ({
          freq: X,
          level: k.colorGains[Q] ?? 0.12
        }))
        .filter(({ level: X }) => X !== 0),
      V = k.delayAmount * E.delayScale,
      U = uMe({
        oscillatorCount: E.baseFreqs.length + W.length,
        delayActive: V > 0.002
      });
    if (i === 0 && M.activeEntrophonWaveVoiceCost > 0 && M.activeEntrophonWaveVoiceCost + U > 68)
      return (
        ok(e.transientRuntime, b),
        c("scheduled-tone-oscillator", "voice-rejected", Math.max(1, Math.ceil(U))),
        d("transient-dropped-voice", 1),
        __entResult(t, "pressure")
      );
    const H = e.submitEntrophonC11 ?? YMe,
      q = e.noteEntrophonLegacyFallback ?? $Me,
      K = {
        sine: 0,
        triangle: 1,
        sawtooth: 2,
        square: 3
      }[k.waveform],
      Y = {
        lowpass: 0,
        highpass: 1,
        bandpass: 2,
        notch: 3
      }[k.filterType];
    if (K !== void 0 && Y !== void 0) {
      const X = Math.pow(2, k.pitchBend / 12),
        Q = Math.max(80, Math.min(19e3, k.filterFreq * (1 + k.filterEnvAmount * 1.45))),
        ne = e.ctx.sampleRate,
        ee = Math.max(L + 0.004, Math.max(L + 0.006, A - Math.min(A * 0.42, B * 0.35))),
        ie = Math.max(0.008, B),
        de = ee + ie + 0.08 + V * 0.4,
        oe = Math.max(0.003, L),
        ue = Math.max(oe + 1 / ne, Math.max(0.012, k.filterDecay));
      let fe = !1,
        heldCleanup = null,
        /** @type {any} */ heldHandle = null;
      const he = () => {
          fe ||
            ((fe = !0),
            heldHandle?.end(),
            heldCleanup ? heldCleanup() : e.transientRuntime.releaseVoice(b));
        },
        re = H(e.ctx, {
          holdSession: t.options?.holdSession,
          reservationToken: i > 0 ? i : void 0,
          onEnded: he,
          held: a,
          intendedStartTimeSec: G,
          auxTargets: x,
          waveform: K,
          filterType: Y,
          baseFreqs: E.baseFreqs,
          colorFreqs: W.map((le) => le.freq),
          colorGains: W.map((le) => le.level),
          peakGain: Math.max(2e-4, t.volume * y * k.gainScale * F),
          sustainGain: Math.max(1e-4, t.volume * y * k.gainScale * F * k.sustain),
          attackFrames: Math.max(1, Math.round(L * ne)),
          decayFrames: Math.max(0, Math.round(Math.max(0.005, k.decay) * ne)),
          releaseStartFrames: Math.max(1, Math.round(ee * ne)),
          releaseFrames: Math.max(1, Math.round(ie * ne)),
          stopAfterFrames: Math.max(2, Math.round(de * ne)),
          pitchBendMul: Math.abs(k.pitchBend) > 1e-4 ? X : 1,
          pitchBendFrames:
            Math.abs(k.pitchBend) > 1e-4
              ? Math.max(1, Math.round(Math.max(0.002, k.pitchBendTime) * ne))
              : 0,
          filterStartHz: k.filterFreq,
          filterPeakHz: Q,
          filterEndHz: Math.max(70, k.filterFreq * 0.62),
          filterAttackFrames: Math.max(1, Math.round(oe * ne)),
          filterDecayFrames: Math.max(2, Math.round(ue * ne)),
          filterQ: k.filterQ,
          preDriveGain: 0.62 + k.distortion * 0.28,
          driveAmount: k.drive,
          bodyFreqHz: k.gradientBodyFreq ?? Math.max(80, k.tunedFreq * 1.5),
          bodyQ: k.gradientBodyQ ?? 3.2,
          bodyGain: k.gradientBodyGain ?? 0.08 + k.reverbAmount * 0.14 + k.colorAmount * 0.04,
          delayFrames: V > 0.002 ? Math.max(1, Math.round((0.08 + k.reverbAmount * 0.08) * ne)) : 0,
          delayWetGain: V > 0.002 ? V * 0.16 : 0,
          delayFeedback: V > 0.002 ? Math.min(0.42, V * 0.38) : 0,
          normalizationGain: 1 / Math.max(1, N * 0.7),
          __xenHoldRebuild:
            __xenEntHoldUncolored && t.options?.holdSession?.gradientEnabled
              ? (x, original) =>
                  __xenEnt29HoldRebuild(
                    __xenEntHoldUncolored,
                    x,
                    /** @type {any} */ (t.options).holdSession.gradientMode,
                    I,
                    original
                  )
              : undefined
        });
      if (re.owned && re.submitted && t.options?.source === "wave" && !fe) {
        heldHandle = __ent29HeldHandle(
          e.ctx,
          re.token,
          __XenAvalanche.hostState(e.ctx, t.options?.holdSession)?.host?.epoch,
          __XenAvalanche.hostState(e.ctx, t.options?.holdSession)?.host
        );
        heldHandle.holdOwner = a ? "wave-sustain" : undefined;
        heldHandle.liveLengthOwner = "wave";
        heldHandle.ticket = b;
        heldCleanup = Xx({
          activeScheduledTonesRef: e.activeScheduledTonesRef,
          transientRuntime: e.transientRuntime,
          activeTone: heldHandle,
          disconnect: () => heldHandle.end()
        });
      }
      if (re.owned)
        return re.submitted
          ? (c("scheduled-tone-oscillator", "voice-admitted", 1), __entResult(t, "admitted"))
          : (he(),
            c("scheduled-tone-oscillator", "voice-rejected", 1),
            __entResult(t, "failed", true));
      q(e.ctx, "pre-ready");
    }
    const J = mT(),
      { own: Z } = J;
    let te = null;
    try {
      c("scheduled-tone-oscillator", "voice-admitted", 1);
      const X = __XenAvalanche.route(e.ctx, __XenAvalanche.lane(t.options), e.getMainOutput(e.ctx)),
        Q = Math.pow(2, k.pitchBend / 12),
        ne = (/** @type {OscillatorNode} */ Te, /** @type {number} */ rt, /** @type {number} */ lt) => {
          (Te.frequency.setValueAtTime(rt, lt),
            Math.abs(k.pitchBend) > 1e-4 &&
              Te.frequency.exponentialRampToValueAtTime(
                Math.max(10, rt * Q),
                lt + Math.max(0.002, k.pitchBendTime)
              ));
        },
        ee = E.baseFreqs.map((Te) => {
          const rt = Z(e.ctx.createOscillator());
          return (
            (rt.type = k.waveform),
            {
              osc: rt,
              freq: Te,
              level: 1,
              role: "base"
            }
          );
        }),
        ie = W.map(({ freq: Te, level: rt }) => {
          const lt = Z(e.ctx.createOscillator());
          return (
            (lt.type = "square"),
            {
              osc: lt,
              freq: Te,
              level: rt,
              role: "color"
            }
          );
        }),
        de = [...ee, ...ie],
        oe = de[0]?.osc;
      if (!oe) throw new Error("Entrophon voice has no base oscillator");
      const ue = Z(e.ctx.createGain()),
        fe = Z(e.ctx.createGain()),
        he = Z(e.ctx.createWaveShaper()),
        re = Z(e.ctx.createBiquadFilter()),
        le = Z(e.ctx.createBiquadFilter()),
        Ae = Z(e.ctx.createGain()),
        ce = sL({
          param: ue.gain,
          audioCtx: e.ctx,
          intendedStartTime: G,
          attackDurationSec: L,
          peakValue: Math.max(2e-4, t.volume * y * k.gainScale * F)
        });
      ce.usedCatchUpRamp && d("safe-envelope-catchup-ramped", 1);
      const ge = ce.safeStartTime,
        Ce = ce.actualPeakTime,
        se = t.options?.source === "wave" || k.decay > 0.005,
        xe = Math.max(1e-4, t.volume * y * k.gainScale * F * k.sustain);
      se && ue.gain.linearRampToValueAtTime(xe, Ce + Math.max(0.005, k.decay));
      const Be = Math.max(Ce + 0.004, ge + Math.max(L + 0.006, A - Math.min(A * 0.42, B * 0.35)));
      ((he.curve = mG(k.drive)),
        (he.oversample = "2x"),
        fe.gain.setValueAtTime(0.62 + k.distortion * 0.28, ge),
        (re.type = k.filterType),
        re.frequency.setValueAtTime(k.filterFreq, ge));
      const Ie = Math.max(80, Math.min(19e3, k.filterFreq * (1 + k.filterEnvAmount * 1.45)));
      (re.frequency.exponentialRampToValueAtTime(Ie, ge + Math.max(0.003, L)),
        re.frequency.exponentialRampToValueAtTime(
          Math.max(70, k.filterFreq * 0.62),
          ge + Math.max(0.012, k.filterDecay)
        ),
        re.Q.setValueAtTime(k.filterQ, ge),
        (le.type = "bandpass"),
        le.frequency.setValueAtTime(k.gradientBodyFreq ?? Math.max(80, k.tunedFreq * 1.5), ge),
        le.Q.setValueAtTime(k.gradientBodyQ ?? 3.2, ge),
        Ae.gain.setValueAtTime(
          k.gradientBodyGain ?? 0.08 + k.reverbAmount * 0.14 + k.colorAmount * 0.04,
          ge
        ));
      const Qe = lL({
          param: ue.gain,
          audioCtx: e.ctx,
          releaseStartTime: Be,
          releaseDurationSec: Math.max(0.008, B),
          startValue: Math.max(2e-4, se ? xe : t.volume * y * F)
        }),
        Ne = Z(e.ctx.createGain());
      (Ne.gain.setValueAtTime(1 / Math.max(1, N * 0.7), ge), Ne.connect(fe), Ne.connect(le));
      for (const { osc: Te } of ee) Te.connect(Ne);
      for (const { osc: Te, level: rt } of ie) {
        const lt = Z(e.ctx.createGain());
        (lt.gain.setValueAtTime(rt / Math.max(1, N * 0.7), ge),
          Te.connect(lt),
          lt.connect(fe),
          lt.connect(le));
      }
      (fe.connect(he),
        he.connect(re),
        le.connect(Ae),
        Ae.connect(ue),
        re.connect(ue),
        ue.connect(X));
      let /** @type {DelayNode | null} */ Ue = null,
        /** @type {GainNode | null} */ Ye = null,
        /** @type {GainNode | null} */ Ve = null;
      (V > 0.002 &&
        ((Ue = Z(e.ctx.createDelay(1.6))),
        (Ye = Z(e.ctx.createGain())),
        (Ve = Z(e.ctx.createGain())),
        Ue.delayTime.setValueAtTime(0.08 + k.reverbAmount * 0.08, ge),
        Ye.gain.setValueAtTime(V * 0.16, ge),
        Ve.gain.setValueAtTime(Math.min(0.42, V * 0.38), ge),
        ue.connect(Ue),
        Ue.connect(Ve),
        Ve.connect(Ue),
        Ue.connect(Ye),
        Ye.connect(X)),
        x.forEach((Te) => {
          Te && Te !== X && ue.connect(Te);
        }));
      const tt = {
          osc: oe,
          gain: ue,
          filter: re,
          ticket: b,
          holdOwner: a ? "wave-sustain" : void 0,
          liveLengthOwner: "wave"
        },
        dt = Qe + 0.08 + V * 0.4;
      M.activeEntrophonWaveVoiceCost += U;
      let gt = !1;
      const Ge = () => {
        gt ||
          ((gt = !0),
          (M.activeEntrophonWaveVoiceCost = Math.max(0, M.activeEntrophonWaveVoiceCost - U)));
      };
      return (
        (te = Xx({
          activeScheduledTonesRef: e.activeScheduledTonesRef,
          transientRuntime: e.transientRuntime,
          activeTone: tt,
          disconnect: () => {
            (Ge(), J.dispose());
          }
        })),
        (oe.onended = te),
        c("scheduled-tone-oscillator", "oscillator-start", de.length),
        c("scheduled-tone-oscillator", "gain-node-create", 1 + ie.length + (V > 0.002 ? 2 : 0) + 3),
        c("scheduled-tone-oscillator", "filter-node-create", 2),
        de.forEach(({ osc: Te, freq: rt }) => {
          (ne(Te, rt, ge), Te.start(ge), Te.stop(dt));
        }),
        iMe({
          state: M,
          cost: U,
          nowMs: v
        }),
        __entResult(t, "legacy")
      );
    } catch (X) {
      if (te) te();
      else
        try {
          e.transientRuntime.releaseVoice(b);
        } finally {
          J.dispose();
        }
      throw X;
    }
  } finally {
    XMe(e.ctx, i, t.options?.holdSession);
  }
}
