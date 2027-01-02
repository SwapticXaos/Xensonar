"module-source/src/features/l3lab/spectralForge/donorV2/carrierSupportField.ts":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.supportBinHz = void 0;
exports.buildCarrierSupportPlan = buildCarrierSupportPlan;
exports.supportColumn = supportColumn;
exports.supportRegionAt = supportRegionAt;
exports.supportAmplitude = supportAmplitude;
const carrierContinuity_1 = require("./carrierContinuity");
const supportBinHz = (bin, height) => 20 * 1000 ** (1 - bin / height);
exports.supportBinHz = supportBinHz;
const finiteAmplitude = (/** @type {number} */ v) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
function buildCarrierSupportPlan(/** @type {Xen.SpectralGrid} */ grid, durationSec) {
const { width, height } = grid;
if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 2 || !(durationSec > 0))
throw new Error("Invalid carrier canvas.");
const values = new Float32Array(width * height), regions = [];
const amplitudes = new Float32Array(height), suffixMax = new Float32Array(height);
const frequencies = Float64Array.from({ length: height }, (_, bin) => (0, exports.supportBinHz)(bin, height));
const logFrequencies = frequencies.map(hz => Math.log(hz));
for (let x = 0; x < width; x++) {
const column = grid.getColumn(x, amplitudes);
for (let y = 0; y < height; y++) {
const value = finiteAmplitude(column[y] ?? 0);
amplitudes[y] = value;
values[y * width + x] = value;
}
const spans = [];
for (let y = 0; y < height;) {
if (!(amplitudes[y] > 0)) {
y++;
continue;
}
const first = y;
while (y + 1 < height && amplitudes[y + 1] > 0)
y++;
spans.push([first, y++]);
}
const separated = [];
for (const [first, last] of spans) {
if (last - first < 4) {
separated.push([first, last]);
continue;
}
suffixMax[last] = amplitudes[last];
for (let y = last - 1; y > first; y--)
suffixMax[y] = Math.max(amplitudes[y], suffixMax[y + 1]);
let from = first;
let left = amplitudes[first];
for (let y = first + 2; y <= last - 2; y++) {
const v = amplitudes[y], previous = amplitudes[y - 1];
if (y > from) left = Math.max(left, previous);
if (v > previous || v >= amplitudes[y + 1])
continue;
if (v < Math.min(left, suffixMax[y + 1]) * .55) {
separated.push([from, y]);
from = y + 1;
left = 0;
}
}
separated.push([from, last]);
}
regions[x] = separated.map(([firstBin, lastBin]) => {
let sum = 0, logSum = 0, peak = 0;
for (let y = firstBin; y <= lastBin; y++) {
const a = amplitudes[y], e = a * a;
sum += e;
logSum += e * logFrequencies[y];
peak = Math.max(peak, a);
}
const centerHz = Math.exp(logSum / Math.max(1e-30, sum));
let variance = 0;
for (let y = firstBin; y <= lastBin; y++)
variance += amplitudes[y] ** 2 * Math.log(frequencies[y] / centerHz) ** 2;
const logSigma = Math.sqrt(variance / Math.max(1e-30, sum));
return { firstBin, lastBin, centerHz, lowHz: (0, exports.supportBinHz)(lastBin + .5, height),
highHz: (0, exports.supportBinHz)(firstBin - .5, height), logSigma, peak,
regime: logSigma <= .075 ? 'tonal' : 'cluster' };
});
}
return (0, carrierContinuity_1.buildContinuousCarrierPlan)({ version: 'carrier-support-field-f3.5', width, height, durationSec, values, regions });
}
function supportColumn(field, fraction) {
return Math.max(0, Math.min(field.width - 1, Math.round(fraction * (field.width - 1))));
}
function supportRegionAt(plan, voice, fraction) {
const field = plan.supportField;
if (!field)
return undefined;
const x = supportColumn(field, fraction), index = plan.bands[voice]?.supportRegionCurve?.[x] ?? -1;
return field.regions[x]?.[index];
}
function supportAmplitude(field, x, hz, region) {
if (!(hz > 0))
return 0;
const y = field.height * (1 - Math.log(hz / 20) / Math.log(1000));
const a = Math.floor(y), f = y - a;
const at = (/** @type {number} */ bin) => bin < 0 || bin >= field.height || region && (bin < region.firstBin || bin > region.lastBin) ? 0 : field.values[bin * field.width + x];
return at(a) * (1 - f) + at(a + 1) * f;
}
},
