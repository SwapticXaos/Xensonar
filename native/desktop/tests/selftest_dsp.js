// Confirm that the desktop app routes a real stretch through the native HTTP endpoint.
window.__XenLazyLoader.loadChunk("wave-editor-dsp");
const sampleRate = 48000;
const length = 8192;
const input = Float32Array.from({ length }, (_, i) =>
  0.3 * Math.sin(2 * Math.PI * 330 * i / sampleRate));
const options = { time: 1.5, pitch: 1, stn: false };
const { channels, engine } = await window.__XenStretchAsync([input], sampleRate, options);
const output = channels[0];
let peak = 0;
for (const sample of output) peak = Math.max(peak, Math.abs(sample));
__xenSelfTestReport({
  pass: engine === 'native-cpp' && output.length === length * options.time &&
    Number.isFinite(peak) && peak > 0.05 && peak < 1,
  engine, frames: output.length, peak
});
