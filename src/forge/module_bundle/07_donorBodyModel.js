"module-source/src/features/l3lab/spectralForge/donorV3/donorBodyModel.ts":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.donorProjectionFingerprint = donorProjectionFingerprint;
exports.analyzeDonorBodyV3 = analyzeDonorBodyV3;
const realSpectrum_1 = require("../audio/realSpectrum");
const donorPitch_1 = require("../donorV2/donorPitch");
const donorSpectralEvidence_1 = require("./donorSpectralEvidence");
const PARTIAL_COUNT = 128;
const NOISE_BANDS = 8;
const FORMANT_BANDS = 96;
const FORMANT_MIN_HZ = 70;
const isDesktopHiRes = () => !!(typeof globalThis !== 'undefined' && globalThis.__XenDesktop?.isDesktop);
/** @param {number} value */ const finite = value => Number.isFinite(value) ? value : 0;
const clamp = (/** @type {number} */ value, /** @type {number} */ low, /** @type {number} */ high) => Math.max(low, Math.min(high, finite(value)));
const yieldTask = () => new Promise(resolve => setTimeout(resolve, 0));
function donorProjectionFingerprint(model) {
const sample = (values) => (values ?? []).map(value => finite(value).toFixed(6)).join(',');
return `${sample(model.partials)}|${sample(model.attackPartials)}|${sample(model.spectralEnvelope)}|${finite(model.noiseAmount).toFixed(6)}|${finite(model.modalAmount ?? 0).toFixed(6)}`;
}
// Cache an unavailable desktop endpoint in this module, without mutating shared window state.
let nativeTimbreUnavailable = false;
async function tryAnalyzeDonorBodyNative(channels, sampleRate, start, length, /** @type {boolean} */ hiRes) {
if (!hiRes || typeof globalThis === 'undefined' || !globalThis.__XenDesktop?.isDesktop || typeof globalThis.fetch !== 'function')
return null;
if (nativeTimbreUnavailable)
return null;
const C = Math.min(2, channels.length);
if (!C || length < 128)
return null;
const headerBytes = 32;
const pcmBytes = C * length * 4;
const buf = new ArrayBuffer(headerBytes + pcmBytes);
const dv = new DataView(buf), u8 = new Uint8Array(buf);
u8[0] = 0x58; u8[1] = 0x54; u8[2] = 0x4D; u8[3] = 0x42; // "XTMB"
dv.setUint32(4, 1, true);
dv.setUint32(8, hiRes ? 1 : 0, true);
dv.setUint32(12, C, true);
dv.setFloat64(16, sampleRate, true);
dv.setInt32(24, 0, true);
dv.setInt32(28, length, true);
let off = headerBytes;
for (let c = 0; c < C; c++) {
const ch = channels[c];
const dst = new Float32Array(buf, off, length);
const end = Math.min(ch.length, start + length);
if (end > start)
dst.set(ch.subarray(start, end));
off += length * 4;
}
const tok = String(globalThis.__XenDesktop?.token || globalThis.__xenDesktopToken || '');
try {
const resp = await globalThis.fetch('/__xen_dsp_timbre', {
method: 'POST',
headers: { 'Content-Type': 'application/octet-stream', 'x-xen-token': tok },
body: buf,
});
if (!resp.ok) {
if (resp.status === 404)
nativeTimbreUnavailable = true;
return null;
}
const model = await resp.json();
if (!model || model.version !== 'donor-body-v3' || !Array.isArray(model.frames) || !model.frames.length)
return null;
const srcIdx = Math.max(0, Math.min(channels.length - 1, model.sourceChannelIndex || 0));
const source = channels[srcIdx];
const selStart = start + Math.max(0, model.selectedStartSample || 0);
const selLen = Math.max(128, Math.min(source.length - selStart, model.selectedLengthSamples || length));
const onsetEvidence = __F347OnsetEvidence(source, sampleRate, selStart, selLen);
const attackEndSec = onsetEvidence.kind === 'transient' ? onsetEvidence.endSec : 0;
const attackEndIndex = Math.min(model.frames.length - 1, Math.max(0, Math.ceil(attackEndSec / Math.max(1e-4, model.frameHopSec || 0.006))));
const stableCandidates = model.frames.map((frame, index) => ({ frame, index })).filter(({ frame, index }) => index >= attackEndIndex && frame.f0Hz > 0 && frame.relativeLevel >= 0.55);
const sustainStartIndex = stableCandidates[0]?.index ?? attackEndIndex;
const sustainEndIndex = stableCandidates[stableCandidates.length - 1]?.index ?? model.frames.length - 1;
model.onsetEvidence = onsetEvidence;
model.attackEndSec = attackEndSec;
model.sustainStartSec = model.frames[sustainStartIndex]?.timeSec ?? 0;
model.sustainEndSec = model.frames[sustainEndIndex]?.timeSec ?? selLen / sampleRate;
return model;
} catch {
return null;
}
}
function selectEvent(samples, sampleRate, start, length) {
const block = Math.max(32, Math.round(sampleRate * 0.01));
const blocks = Math.max(1, Math.ceil(length / block));
const rms = new Float64Array(blocks);
let maximum = 0;
for (let b = 0; b < blocks; b++) {
let power = 0, count = 0;
const from = start + b * block, to = Math.min(start + length, from + block);
for (let i = from; i < to; i++) {
const value = finite(samples[i]);
power += value * value;
count++;
}
rms[b] = Math.sqrt(power / Math.max(1, count));
maximum = Math.max(maximum, rms[b]);
}
if (maximum < 1e-7)
throw new Error("The donor selection contains no usable audio signal.");
const active = Array.from(rms, value => value >= maximum * 0.035);
for (let b = 1; b < blocks - 1; b++) {
if (active[b])
continue;
let left = b - 1, right = b + 1;
while (left >= 0 && !active[left] && b - left <= 4)
left--;
while (right < blocks && !active[right] && right - b <= 4)
right++;
if (left >= 0 && right < blocks && active[left] && active[right] && right - left <= 5)
active[b] = true;
}
const events = [];
for (let b = 0; b < blocks;) {
if (!active[b]) {
b++;
continue;
}
const first = b;
let energy = 0;
while (b < blocks && active[b]) {
energy += rms[b] * rms[b] * Math.min(block, length - b * block);
b++;
}
events.push({ start: first * block, end: Math.min(length, b * block), energy });
}
const chosen = events.reduce((/** @type {any} */ best, event) => !best || event.energy > best.energy ? event : best, null);
if (!chosen)
throw new Error("The donor selection contains no continuous sound body.");
return { start: start + chosen.start, length: chosen.end - chosen.start, count: events.length };
}
function buildPitchDecoupledFormantEnvelope(/** @type {number[]} */ harmonicAmplitudes, f0Hz, /** @type {number} */ maxHz, bandCount = FORMANT_BANDS) {
const output = new Array(bandCount).fill(0);
if (!(f0Hz > 0) || !(maxHz > FORMANT_MIN_HZ))
return output;
const floor = Math.max(1e-9, Math.max(...harmonicAmplitudes) * 0.012);
const envelopeAt = (/** @type {number} */ hz) => {
const position = clamp(hz / f0Hz - 1, 0, harmonicAmplitudes.length - 1);
const index = Math.floor(position), mix = position - index;
const a = Math.max(floor, harmonicAmplitudes[index] ?? 0);
const b = Math.max(floor, harmonicAmplitudes[Math.min(harmonicAmplitudes.length - 1, index + 1)] ?? 0);
return Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * mix);
};
let maximum = 0;
for (let band = 0; band < bandCount; band++) {
const centerHz = FORMANT_MIN_HZ * (maxHz / FORMANT_MIN_HZ) ** ((band + 0.5) / bandCount);
const value = envelopeAt(centerHz) * 0.6 + envelopeAt(centerHz - f0Hz * 0.2) * 0.2 + envelopeAt(centerHz + f0Hz * 0.2) * 0.2;
output[band] = value;
maximum = Math.max(maximum, value);
}
if (maximum > 1e-9) {
for (let i = 0; i < output.length; i++)
output[i] = Math.max(maximum * 0.012, output[i]) / maximum;
}
return output;
}
function spectralFlatness(spectrum) {
let sum = 0, log = 0, count = 0;
for (let i = 1; i < spectrum.length; i++) {
const power = spectrum[i] * spectrum[i];
sum += power;
log += Math.log(power + 1e-20);
count++;
}
return count && sum > 1e-20 ? Math.exp(log / count) / (sum / count) : 1;
}
async function analyzeDonorBodyV3(channels, sampleRate, start, length) {
const hiRes = isDesktopHiRes();
const nativeModel = await tryAnalyzeDonorBodyNative(channels, sampleRate, start, length, hiRes);
if (nativeModel)
return nativeModel;
const partialCount = hiRes ? 256 : PARTIAL_COUNT;
const noiseBandCount = hiRes ? 16 : NOISE_BANDS;
const formantBandCount = hiRes ? 192 : FORMANT_BANDS;
const residualBandCount = hiRes ? 192 : 96;
const pulseBinCount = hiRes ? 32 : 16;
let sourceChannelIndex = 0, sourceEnergy = -1;
for (let channelIndex = 0; channelIndex < Math.min(2, channels.length); channelIndex++) {
let energy = 0;
const channel = channels[channelIndex];
for (let i = start; i < Math.min(channel.length, start + length); i++)
energy += finite(channel[i]) ** 2;
if (energy > sourceEnergy) {
sourceEnergy = energy;
sourceChannelIndex = channelIndex;
}
}
const source = channels[sourceChannelIndex];
if (!source || sampleRate < 8000 || length < 128)
throw new Error("Donor selection is too short.");
const selected = selectEvent(source, sampleRate, start, length);
let selectedPower = 0;
for (let i = selected.start; i < selected.start + selected.length; i++)
selectedPower += finite(source[i]) ** 2;
const sourceRms = Math.sqrt(selectedPower / Math.max(1, selected.length));
const pitchWindowSize = Math.min(selected.length, Math.max(256, Math.round(sampleRate * 0.05)));
const desiredHop = Math.max(1, Math.round(sampleRate * (hiRes ? 0.008 : 0.0125)));
const frameCount = Math.max(1, Math.min(hiRes ? 320 : 160, Math.ceil(selected.length / desiredHop) + 1));
const hop = frameCount > 1 ? (selected.length - 1) / (frameCount - 1) : 0;
const frames = [];
const formantMaxHz = Math.max(FORMANT_MIN_HZ * 2, Math.min(hiRes ? 16000 : 10000, sampleRate * (hiRes ? 0.46 : 0.45)));
let maximumLevel = 0, unexplained = 0, totalPower = 0, alignedPower = 0;
let cachedHannSize = 0, /** @type {Float64Array | null} */ cachedHannValues = null, cachedHannSum = 0;
const pulsePower = new Float64Array(pulseBinCount), pulseCount = new Float64Array(pulseBinCount);
for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
const center = selected.start + Math.round(frameIndex * hop);
const pitchOffset = clamp(center - Math.floor(pitchWindowSize / 2), selected.start, selected.start + selected.length - pitchWindowSize);
const pitchWindow = source.subarray(pitchOffset, pitchOffset + pitchWindowSize);
let coarsePitch = (0, donorPitch_1.estimateDonorFundamental)(pitchWindow, sampleRate);
let coarseFromFiltered = false;
if (!(coarsePitch.hz > 0)) {
coarseFromFiltered = true;
const filtered = new Float32Array(pitchWindow.length);
const pole = 1 - Math.exp(-2 * Math.PI * 1500 / sampleRate);
let a = 0, b = 0;
for (let i = 0; i < filtered.length; i++) {
a += pole * (pitchWindow[i] - a);
b += pole * (a - b);
filtered[i] = b;
}
coarsePitch = (0, donorPitch_1.estimateDonorFundamental)(filtered, sampleRate);
}
const windowSize = Math.min(selected.length, Math.max(128, Math.round(sampleRate *
(coarsePitch.hz > 0 ? clamp(5 / coarsePitch.hz, 0.018, 0.09) : 0.035))));
const offset = clamp(center - Math.floor(windowSize / 2), selected.start, selected.start + selected.length - windowSize);
const window = new Float32Array(windowSize);
if (windowSize !== cachedHannSize) {
cachedHannValues = new Float64Array(windowSize);
let sum = 0;
const invDenom = 1 / Math.max(1, windowSize - 1);
for (let i = 0; i < windowSize; i++) {
const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i * invDenom);
cachedHannValues[i] = w;
sum += w;
}
cachedHannSize = windowSize;
cachedHannSum = sum;
}
const windowValues = /** @type {Float64Array} */ (cachedHannValues);
const windowSum = cachedHannSum;
let mean = 0;
for (let i = 0; i < windowSize; i++)
mean += finite(source[offset + i]);
mean /= windowSize;
let power = 0;
const weighted64 = new Float64Array(windowSize);
for (let i = 0; i < windowSize; i++) {
const value = finite(source[offset + i]) - mean;
window[i] = value;
power += value * value;
weighted64[i] = window[i] * windowValues[i];
}
const level = Math.sqrt(power / windowSize);
maximumLevel = Math.max(maximumLevel, level);
totalPower += power;
const samePitchWin = !coarseFromFiltered && coarsePitch.hz > 0 && windowSize === pitchWindowSize && offset === pitchOffset;
const refinedPitch = samePitchWin ? coarsePitch : (0, donorPitch_1.estimateDonorFundamental)(window, sampleRate);
const pitch = refinedPitch.hz > 0 ? refinedPitch : coarsePitch;
const windowed = new Float32Array(windowSize);
for (let i = 0; i < windowSize; i++)
windowed[i] = weighted64[i];
const spectralPeaks = (0, donorSpectralEvidence_1.measureDonorSpectralPeaks)(windowed, sampleRate);
const f0 = (0, donorSpectralEvidence_1.refineDonorFundamental)(pitch.hz > 0 ? pitch.hz : 0, spectralPeaks, sampleRate / windowSize);
const amplitudes = new Array(partialCount).fill(0);
const phases = new Array(partialCount).fill(0);
const residual = window.slice();
let explainedPower = 0, fundamentalPhase = 0;
if (f0 > 0) {
for (let harmonic = 1; harmonic <= partialCount && harmonic * f0 < sampleRate * 0.47; harmonic++) {
let sine = 0, cosine = 0;
const omega = 2 * Math.PI * f0 * harmonic / sampleRate;
const stepCosine = Math.cos(omega), stepSine = Math.sin(omega);
let oscillatorCosine = 1, oscillatorSine = 0;
for (let i = 0; i < windowSize; i++) {
const weighted = weighted64[i];
sine += weighted * oscillatorSine;
cosine += weighted * oscillatorCosine;
const nextCosine = oscillatorCosine * stepCosine - oscillatorSine * stepSine;
oscillatorSine = oscillatorSine * stepCosine + oscillatorCosine * stepSine;
oscillatorCosine = nextCosine;
}
const amplitude = 2 * Math.hypot(sine, cosine) / Math.max(1e-12, windowSum);
const phase = Math.atan2(cosine, sine);
if (harmonic === 1)
fundamentalPhase = phase;
amplitudes[harmonic - 1] = amplitude;
phases[harmonic - 1] = phase - harmonic * fundamentalPhase;
explainedPower += 0.5 * amplitude * amplitude * windowSize;
let c = Math.cos(phase), s = Math.sin(phase);
for (let i = 0; i < windowSize; i++) {
residual[i] -= amplitude * s;
const nextC = c * stepCosine - s * stepSine;
s = s * stepCosine + c * stepSine;
c = nextC;
}
}
}
const spectrum = (0, realSpectrum_1.fftMagnitudesReal)(windowed);
const residualSpectrum = (0, realSpectrum_1.fftMagnitudesReal)(Float32Array.from(residual, (value, i) => value * windowValues[i]));
const binHz = sampleRate / ((spectrum.length - 1) * 2);
let harmonicPower = 0, agreeingPower = 0;
const amplitudeFloor = Math.max(...amplitudes) * 0.08;
for (let h = 1; h <= amplitudes.length; h++) {
const amplitude = amplitudes[h - 1];
if (!(amplitude > amplitudeFloor))
continue;
harmonicPower += amplitude * amplitude;
const expectedHz = h * f0;
const bin = Math.round(expectedHz / binHz);
const search = Math.max(2, Math.ceil(sampleRate / windowSize / binHz));
let peakBin = Math.max(1, bin - search);
for (let k = peakBin + 1; k <= Math.min(spectrum.length - 2, bin + search); k++) {
if (spectrum[k] > spectrum[peakBin])
peakBin = k;
}
if (peakBin < 1 || peakBin >= spectrum.length - 1)
continue;
const a = Math.log(spectrum[peakBin - 1] + 1e-20), b = Math.log(spectrum[peakBin] + 1e-20), c = Math.log(spectrum[peakBin + 1] + 1e-20);
const delta = clamp(0.5 * (a - c) / (a - 2 * b + c || 1), -0.5, 0.5);
if (Math.abs((peakBin + delta) * binHz - expectedHz) < Math.max(f0 * 0.025, sampleRate / windowSize * 0.15))
agreeingPower += amplitude * amplitude;
}
alignedPower += power * (harmonicPower > 1e-12 ? agreeingPower / harmonicPower : 0);
const flatness = spectralFlatness(spectrum);
const residualRatio = clamp(1 - explainedPower / Math.max(1e-12, power), 0, 1);
const aperiodicity = f0 > 0
? Math.min(residualRatio, clamp((1 - pitch.confidence) * 0.7 + Math.sqrt(flatness) * 0.7, 0, 1))
: 1;
unexplained += residualRatio * power;
const noiseBands = new Array(noiseBandCount).fill(0);
for (let bin = 1; bin < residualSpectrum.length; bin++) {
const hz = bin * sampleRate / ((residualSpectrum.length - 1) * 2);
const band = Math.max(0, Math.min(noiseBandCount - 1, Math.floor(Math.log(Math.max(40, hz) / 40) / Math.log(sampleRate / 80) * noiseBandCount)));
noiseBands[band] += residualSpectrum[bin] * residualSpectrum[bin];
}
if (f0 > 0 && pitch.confidence >= .8 && aperiodicity > .015)
for (let i = 0; i < windowSize; i++) {
const phase = ((f0 * i / sampleRate + fundamentalPhase / (2 * Math.PI)) % 1 + 1) % 1;
const bin = Math.min(pulseBinCount - 1, Math.floor(phase * pulseBinCount));
const weight = windowValues[i];
pulsePower[bin] += residual[i] ** 2 * weight;
pulseCount[bin] += weight;
}
const harmonicNorm = Math.sqrt(amplitudes.reduce((sum, value) => sum + value * value, 0)) || 1;
const normalizedHarmonics = amplitudes.map(value => value / harmonicNorm);
const noiseNorm = Math.sqrt(noiseBands.reduce((sum, value) => sum + value, 0)) || 1;
frames.push({
timeSec: (center - selected.start) / sampleRate,
f0Hz: f0,
pitchConfidence: pitch.confidence,
relativeLevel: level,
harmonicAmplitudes: normalizedHarmonics,
harmonicPhases: phases,
aperiodicity,
noiseBands: noiseBands.map(value => Math.sqrt(value) / noiseNorm),
formantEnvelope: buildPitchDecoupledFormantEnvelope(normalizedHarmonics, f0, formantMaxHz, formantBandCount),
residualSpectrum: (0, donorSpectralEvidence_1.donorResidualSpectrum)(residualSpectrum, sampleRate, residualBandCount),
spectralPeaks,
});
if (frameIndex % 4 === 3)
await yieldTask();
}
for (const frame of frames)
frame.relativeLevel /= Math.max(1e-9, maximumLevel);
const voiced = frames.filter(frame => frame.f0Hz > 0 && frame.pitchConfidence >= 0.72);
const referenceHz = voiced.length
? Math.exp(voiced.reduce((sum, frame) => sum + Math.log(frame.f0Hz), 0) / voiced.length)
: 0;
const meanPitchConfidence = voiced.length
? voiced.reduce((sum, frame) => sum + frame.pitchConfidence, 0) / voiced.length
: 0;
const unexplainedEnergyRatio = unexplained / Math.max(1e-12, totalPower);
const harmonicity = clamp(1 - unexplainedEnergyRatio, 0, 1);
const voiceIdentityConfidence = clamp((voiced.length / Math.max(1, frames.length)) * 0.5 + meanPitchConfidence * 0.35 + harmonicity * 0.15, 0, 1);
const onsetEvidence = __F347OnsetEvidence(source,sampleRate,selected.start,selected.length);
const attackEndSec = onsetEvidence.kind==='transient'?onsetEvidence.endSec:0;
const attackEndIndex = Math.min(frames.length - 1, Math.max(0,Math.ceil(attackEndSec / Math.max(1e-4, hop / sampleRate))));
const stableCandidates = frames.map((frame, index) => ({ frame, index })).filter(({ frame, index }) => index >= attackEndIndex && frame.f0Hz > 0 && frame.relativeLevel >= 0.55);
const sustainStartIndex = stableCandidates[0]?.index ?? attackEndIndex;
const sustainEndIndex = stableCandidates[stableCandidates.length - 1]?.index ?? frames.length - 1;
const pulse = Array.from(pulsePower, (v, i) => Math.sqrt(v / Math.max(1e-12, pulseCount[i])));
const pulseRms = Math.sqrt(pulse.reduce((s, v) => s + v * v, 0) / pulse.length) || 1;
const residualPulse = pulse.map(v => clamp(v / pulseRms, .45, 1.8));
const normalizedPulseRms = Math.sqrt(residualPulse.reduce((s, v) => s + v * v, 0) / residualPulse.length) || 1;
for (let i = 0; i < residualPulse.length; i++)
residualPulse[i] /= normalizedPulseRms;
return {
version: 'donor-body-v3', eventStartSec: (selected.start - start) / sampleRate,
eventDurationSec: selected.length / sampleRate, frameHopSec: hop / sampleRate,
referenceHz, attackEndSec, onsetEvidence,
sustainStartSec: frames[sustainStartIndex]?.timeSec ?? 0,
sustainEndSec: frames[sustainEndIndex]?.timeSec ?? selected.length / sampleRate,
voicedFrameRatio: voiced.length / frames.length, detectedEventCount: selected.count, sourceChannelIndex, sourceRms,
unexplainedEnergyRatio, formantMinHz: FORMANT_MIN_HZ, formantMaxHz, formantBandCount,
meanPitchConfidence, voiceIdentityConfidence, meanHarmonicAlignment: alignedPower / Math.max(1e-12, totalPower), frames,
analysisRevision: hiRes ? 'donor-f347-observed-entry-hires' : 'donor-f347-observed-entry', partialCapacity: partialCount, residualPulse, registerPolicy: 'resonance',
hiResDesktop: hiRes,
};
}
},
