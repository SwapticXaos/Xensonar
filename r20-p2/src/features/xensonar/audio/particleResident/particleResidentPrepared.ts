/** Cold bank and fixed hot record. Ingress time marks use the AudioContext clock; the resident core maps them once to its monotone render clock. */
export const PARTICLE_PHASE_SIZE = 2048;
export const PARTICLE_TABLE_STRIDE = PARTICLE_PHASE_SIZE + 1;
export const PARTICLE_MAX_HARMONIC = 127;
export const PARTICLE_BANK_LENGTH = PARTICLE_TABLE_STRIDE * (1 + 3 * PARTICLE_MAX_HARMONIC);
export const PARTICLE_BANK_BYTES = PARTICLE_BANK_LENGTH * 4;
export const PARTICLE_RECORD_WORDS = 40;
export const PARTICLE_RECORD_BYTES = PARTICLE_RECORD_WORDS * 8;
export const PARTICLE_VOICE_CAPACITY = 64;
export const PARTICLE_FILTER_CAPACITY = 96;
export const PARTICLE_ROUTE_CAPACITY = 16;
export const PARTICLE_PORT_CAPACITY = 32;
export const PARTICLE_POOL_BUDGET_BYTES = 64 * 1024;
export const P = { version:0, id:1, routes:2, start:3, peakAt:4, releaseAt:5, stop:6,
  floor:7, peak:8, attackSlope:9, mode:10, decayFactor:11, floorAt:12, decaySeed:13,
  phaseStep:14, table:15, filters:16, cost:17, sentFrame:18, coefficients:20 } as const;

export type ParticleFilter = { type:'lowpass'|'highpass'|'bandpass'; frequency:number; q:number };
export type ParticleEnvelope = { start:number; peakAt:number; releaseAt:number; stop:number;
  floor:number; peak:number; mode:'target'|'exponential'; timeConstant?:number; floorAt:number };
export type ParticleOscillatorProgram = { frequency:number; type:OscillatorType; envelope:ParticleEnvelope; filters:ParticleFilter[] };

/** Web Audio uses dB Q for low/highpass, linear Q for bandpass. Compile once, outside DSP. */
export function writeParticleBiquad(out:Float64Array, offset:number, filter:ParticleFilter, rate:number) {
  const frequency = Math.min(rate * .5, Math.max(0, filter.frequency));
  if (frequency === 0 || frequency === rate * .5) {
    const pass = filter.type === 'lowpass' ? frequency > 0 : filter.type === 'highpass' ? frequency === 0 : false;
    out[offset] = pass ? 1 : 0;
    for (let i=1;i<5;i++) out[offset+i]=0;
    return;
  }
  const omega = 2 * Math.PI * frequency / rate, c = Math.cos(omega);
  const alpha = Math.sin(omega) / (2 * (filter.type === 'bandpass' ? Math.max(.00001, filter.q) : 10 ** (filter.q / 20)));
  const a0 = 1 + alpha;
  const b0 = filter.type === 'bandpass' ? alpha : filter.type === 'lowpass' ? (1-c)*.5 : (1+c)*.5;
  out[offset] = b0/a0;
  out[offset+1] = (filter.type === 'bandpass' ? 0 : filter.type === 'lowpass' ? 1-c : -(1+c))/a0;
  out[offset+2] = (filter.type === 'bandpass' ? -b0 : b0)/a0;
  out[offset+3] = -2*c/a0;
  out[offset+4] = (1-alpha)/a0;
}

export function particleWaveTableOffset(type:OscillatorType, frequency:number, rate:number):number {
  if (type === 'sine') return 0;
  const wave = type === 'square' ? 0 : type === 'sawtooth' ? 1 : type === 'triangle' ? 2 : -1;
  if (wave < 0) return -1;
  const harmonics = Math.min(PARTICLE_MAX_HARMONIC, Math.max(1, Math.floor(rate * .5 / frequency)));
  return PARTICLE_TABLE_STRIDE * (1 + wave * PARTICLE_MAX_HARMONIC + harmonics - 1);
}

export function encodeParticleOscillator(out:Float64Array, id:number, routes:number, program:ParticleOscillatorProgram, rate:number, sentSec:number) {
  out.fill(0);
  const e=program.envelope;
  out[P.version]=1;out[P.id]=id;out[P.routes]=routes;
  out[P.start]=e.start*rate;out[P.peakAt]=e.peakAt*rate;out[P.releaseAt]=e.releaseAt*rate;out[P.stop]=e.stop*rate;
  out[P.floor]=e.floor;out[P.peak]=e.peak;out[P.attackSlope]=(e.peak-e.floor)/((e.peakAt-e.start)*rate);
  out[P.mode]=e.mode==='target'?1:2;
  const factor=e.mode==='target'?Math.exp(-1/((e.timeConstant??.01)*rate)):
    Math.exp(Math.log(e.floor/e.peak)/((e.floorAt-e.releaseAt)*rate));
  out[P.decayFactor]=factor;out[P.floorAt]=e.floorAt*rate;
  const fraction=Math.ceil(out[P.releaseAt])-out[P.releaseAt];
  out[P.decaySeed]=e.mode==='target'?e.floor+(e.peak-e.floor)*factor**fraction:e.peak*factor**fraction;
  out[P.phaseStep]=program.frequency/rate;
  out[P.table]=particleWaveTableOffset(program.type,program.frequency,rate);
  out[P.filters]=program.filters.length;out[P.cost]=program.filters.length;out[P.sentFrame]=sentSec*rate;
  program.filters.forEach((filter,i)=>writeParticleBiquad(out,P.coefficients+i*5,filter,rate));
}

/** Pure cold generation. Exact harmonic-index tables avoid octaved partial jumps. */
export function prepareParticleWaveBank():Float32Array {
  const bank=new Float32Array(PARTICLE_BANK_LENGTH);
  const sums=[new Float64Array(PARTICLE_PHASE_SIZE),new Float64Array(PARTICLE_PHASE_SIZE),new Float64Array(PARTICLE_PHASE_SIZE)];
  for(let i=0;i<PARTICLE_PHASE_SIZE;i++)bank[i]=Math.sin(i/PARTICLE_PHASE_SIZE*2*Math.PI);
  bank[PARTICLE_PHASE_SIZE]=0;
  for(let n=1;n<=PARTICLE_MAX_HARMONIC;n++) {
    const weights=[n%2?4/(n*Math.PI):0, (n%2?1:-1)*2/(n*Math.PI),n%2?8*(n%4===1?1:-1)/(Math.PI*n)**2:0];
    for(let i=0;i<PARTICLE_PHASE_SIZE;i++) {
      const s=Math.sin(2*Math.PI*n*i/PARTICLE_PHASE_SIZE);
      for(let w=0;w<3;w++) {
        sums[w][i]+=s*weights[w];
        bank[(1+w*PARTICLE_MAX_HARMONIC+n-1)*PARTICLE_TABLE_STRIDE+i]=sums[w][i];
      }
    }
  }
  // One fixed normalization per waveform, not a frequency-dependent loudness correction.
  for(let w=0;w<3;w++) {
    let peak=0;for(let i=0;i<PARTICLE_PHASE_SIZE;i++)peak=Math.max(peak,Math.abs(sums[w][i]));
    const begin=(1+w*PARTICLE_MAX_HARMONIC)*PARTICLE_TABLE_STRIDE,end=begin+PARTICLE_MAX_HARMONIC*PARTICLE_TABLE_STRIDE;
    for(let i=begin;i<end;i++)bank[i]/=peak;
  }
  return bank;
}

export function validParticleBank(bank:unknown):bank is Float32Array {
  return bank instanceof Float32Array && bank.length===PARTICLE_BANK_LENGTH && bank.byteOffset===0 && bank.buffer.byteLength===PARTICLE_BANK_BYTES;
}

export function validParticleRecord(r:Float64Array):boolean {
  if(r.length!==PARTICLE_RECORD_WORDS || r[P.version]!==1) return false;
  for(let i=0;i<r.length;i++)if(!Number.isFinite(r[i]))return false;
  return Number.isSafeInteger(r[P.id]) && r[P.id]>0 && Number.isInteger(r[P.routes]) && r[P.routes]>0 && r[P.routes]<2**PARTICLE_ROUTE_CAPACITY &&
    r[P.start]>=0 && r[P.peakAt]>r[P.start] && r[P.releaseAt]>=r[P.peakAt] && r[P.stop]>r[P.releaseAt] &&
    r[P.stop]-r[P.start]<=192000*5 && r[P.floor]>0 && r[P.floor]<=r[P.peak] && r[P.peak]<=4 &&
    (r[P.mode]===1 || r[P.mode]===2) && r[P.decayFactor]>0 && r[P.decayFactor]<=1 &&
    r[P.floorAt]>=r[P.releaseAt] && r[P.floorAt]<=r[P.stop] && r[P.phaseStep]>0 && r[P.phaseStep]<.5 &&
    Number.isInteger(r[P.table]) && r[P.table]>=0 && r[P.table]%PARTICLE_TABLE_STRIDE===0 && r[P.table]+PARTICLE_TABLE_STRIDE<=PARTICLE_BANK_LENGTH &&
    Number.isInteger(r[P.filters]) && r[P.filters]>=1 && r[P.filters]<=3 && r[P.cost]===r[P.filters];
}
