/**
 * Cold/control-plane handoff of the CURRENT browser RFL material to the local Xensonar AudioHost.
 * This is intentionally NOT a realtime PCM transport: the selected UI loop is uploaded once when it
 * becomes the resident asset; live playback thereafter crosses only as compact latest-wins state.
 */
export type NativeRflAssetProgram = {
  loopStartSec: number;
  loopEndSec: number;
  desiredLoopDurationSec: number;
};

const uploadedProgramKey = new WeakMap<AudioBuffer, string>();
const inFlight = new WeakMap<AudioBuffer, { key: string; promise: Promise<boolean> }>();

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function describeNativeRflAssetProgramKey(buffer: AudioBuffer, program: NativeRflAssetProgram): string {
  const start = clamp(Number(program.loopStartSec) || 0, 0, Math.max(0, buffer.duration - 0.01));
  const end = clamp(Number(program.loopEndSec) || buffer.duration, start + 0.01, buffer.duration);
  const desired = Math.max(0.001, Number(program.desiredLoopDurationSec) || (end - start));
  return `${start.toFixed(6)}:${end.toFixed(6)}:${desired.toFixed(6)}`;
}

function normalizeProgram(buffer: AudioBuffer, program: NativeRflAssetProgram) {
  const loopStartSec = clamp(Number(program.loopStartSec) || 0, 0, Math.max(0, buffer.duration - 0.01));
  const loopEndSec = clamp(Number(program.loopEndSec) || buffer.duration, loopStartSec + 0.01, buffer.duration);
  const sourceDurationSec = Math.max(0.01, loopEndSec - loopStartSec);
  const desiredLoopDurationSec = Math.max(0.001, Number(program.desiredLoopDurationSec) || sourceDurationSec);
  // Musical transport and pitch are independent. This scalar tells the resident lane how many
  // source frames the material timeline advances per output frame before pitch traversal is applied.
  const transportRate = clamp(sourceDurationSec / desiredLoopDurationSec, 1 / 32, 32);
  return { loopStartSec, loopEndSec, sourceDurationSec, desiredLoopDurationSec, transportRate };
}

async function renderLoopWindow48k(buffer: AudioBuffer, program: NativeRflAssetProgram): Promise<AudioBuffer> {
  const normalized = normalizeProgram(buffer, program);
  const frames = Math.max(1, Math.round(normalized.sourceDurationSec * 48000));
  const ctx = new OfflineAudioContext(Math.min(2, Math.max(1, buffer.numberOfChannels)), frames, 48000);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.start(0, normalized.loopStartSec, normalized.sourceDurationSec);
  return ctx.startRendering();
}

function encodeFloat32StereoWav(buffer: AudioBuffer): ArrayBuffer {
  const n = buffer.length;
  const out = new ArrayBuffer(44 + n * 2 * 4);
  const v = new DataView(out);
  const text = (o: number, s: string) => { for (let i=0;i<s.length;i++) v.setUint8(o+i,s.charCodeAt(i)); };
  text(0,'RIFF'); v.setUint32(4, 36 + n * 8, true); text(8,'WAVE'); text(12,'fmt ');
  v.setUint32(16,16,true); v.setUint16(20,3,true); v.setUint16(22,2,true); // IEEE float stereo
  v.setUint32(24,48000,true); v.setUint32(28,48000*8,true); v.setUint16(32,8,true); v.setUint16(34,32,true);
  text(36,'data'); v.setUint32(40,n*8,true);
  const l=buffer.getChannelData(0), r=buffer.numberOfChannels>1?buffer.getChannelData(1):l;
  let o=44; for(let i=0;i<n;i++){v.setFloat32(o,l[i]||0,true);v.setFloat32(o+4,r[i]||0,true);o+=8;}
  return out;
}

export async function ensureNativeRflAsset(buffer: AudioBuffer, program: NativeRflAssetProgram): Promise<boolean> {
  const key = describeNativeRflAssetProgramKey(buffer, program);
  if (uploadedProgramKey.get(buffer) === key) return true;
  const old = inFlight.get(buffer);
  if (old?.key === key) return old.promise;
  const work = (async()=>{
    try {
      const normalized = normalizeProgram(buffer, program);
      const rendered = await renderLoopWindow48k(buffer, normalized);
      const wav = encodeFloat32StereoWav(rendered);
      const res = await fetch('/xnc/rfl-asset', {
        method:'POST',
        headers:{
          'Content-Type':'audio/wav',
          'X-Xensonar-Original-Rate':String(buffer.sampleRate),
          'X-Xensonar-Original-Duration':String(buffer.duration),
          'X-Xensonar-Rfl-Loop-Start-Sec':String(normalized.loopStartSec),
          'X-Xensonar-Rfl-Loop-End-Sec':String(normalized.loopEndSec),
          'X-Xensonar-Rfl-Source-Duration-Sec':String(normalized.sourceDurationSec),
          'X-Xensonar-Rfl-Desired-Duration-Sec':String(normalized.desiredLoopDurationSec),
          'X-Xensonar-Rfl-Transport-Rate':String(normalized.transportRate),
        },
        body:wav,
      });
      if(!res.ok) return false;
      const body = await res.json().catch(()=>null) as {ok?:boolean}|null;
      if(body?.ok){uploadedProgramKey.set(buffer,key);return true;}
      return false;
    } catch { return false; }
    finally {
      const current = inFlight.get(buffer);
      if (current?.key === key) inFlight.delete(buffer);
    }
  })();
  inFlight.set(buffer,{key,promise:work});
  return work;
}
