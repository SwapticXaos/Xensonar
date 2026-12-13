// Linux shell probe for the prepared Wave buffer and the real binary upload.
const ctx = new AudioContext({ sampleRate: 48000 });
const left = new Float32Array(2 ** 21), right = new Float32Array(left.length);
left[1] = 0.25;
let bytes = 0, requests = 0, status = 0, previewDuration;
const originalSend = XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.send = function (body) {
  if (body?.byteLength === left.byteLength + right.byteLength) { bytes += body.byteLength; ++requests; }
  const result = originalSend.call(this, body);
  if (body?.byteLength === left.byteLength + right.byteLength) status = this.status;
  return result;
};
try {
  const snapshot = ctx._prepareWavePreview([left, right], 48000);
  for (let i = 0; i < 8; ++i) {
    const source = snapshot.createSource();
    source.connect(ctx.destination);
    source.start(ctx.currentTime + 0.025 + i * 0.025, 0, 0.02);
  }
  ctx._flush();
  snapshot.dispose();
  previewDuration = snapshot.duration;
} finally {
  XMLHttpRequest.prototype.send = originalSend;
  await ctx.close();
}

__xenSelfTestReport({ pass: requests === 1 && bytes === 16777216 && status === 200, requests, bytes, status,
    native: ctx.__xenNative, duration: previewDuration });
