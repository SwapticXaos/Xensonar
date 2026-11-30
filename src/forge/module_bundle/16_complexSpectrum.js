"module-source/src/features/l3lab/spectralForge/audio/complexSpectrum.ts":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rootHann = exports.principalPhase = void 0;
exports.complexFFT = complexFFT;
function complexFFT(real, imag, inverse = false) {
return globalThis.__XenFFT.fft(real, imag, inverse);
}
const principalPhase = (p) => p - 2 * Math.PI * Math.round(p / (2 * Math.PI));
exports.principalPhase = principalPhase;
// Float64 windows retain the exact Math.sin values. Cache only supported FFT
// sizes (at most 127.75 KiB); callers obtain a window outside the sample loop.
const rootHannTables = new Map();
function rootHannWindow(n) {
if (!Number.isInteger(n) || n < 32 || n > 8192 || (n & (n - 1)))
throw new Error("Unsupported spectral window size.");
let table = rootHannTables.get(n);
if (!table) {
table = new Float64Array(n);
for (let j = 0; j < n; j++)
table[j] = Math.sin(Math.PI * (j + .5) / n);
rootHannTables.set(n, table);
}
return table;
}
exports.rootHannWindow = rootHannWindow;
const rootHann = (i, n) => Math.sin(Math.PI * (i + .5) / n);
exports.rootHann = rootHann;
},
