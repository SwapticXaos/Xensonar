// Headless CI only. The runner routes this low-level tone to a virtual PulseAudio sink.
let audio;
const report = { pass: false };
try {
  audio = new AudioContext();
  await audio.resume();
  const oscillator = audio.createOscillator();
  oscillator.frequency.value = 440;
  const level = audio.createGain();
  level.gain.value = 0.08;
  oscillator.connect(level).connect(audio.destination);
  await new Promise(resolve => {
    oscillator.onended = resolve;
    oscillator.start();
    oscillator.stop(audio.currentTime + 1.5);
  });
  report.audioSeconds = audio.currentTime;
  // Keep the original host-sink tone check and separately exercise the
  // installed preview adapter with the same direct route as the three editors.
  const clock = window.__XenVisualClock;
  if (!clock?.__xenDesktopPreviewClock) throw Error('Desktop preview clock missing');
  const preview = new AudioContext({ latencyHint: .15 });
  try {
    preview.__xenSkipDesktopTap = true;
    await preview.resume();
    const source = preview.createBufferSource();
    source.buffer = preview.createBuffer(1, preview.sampleRate * 2, preview.sampleRate);
    source.connect(preview.destination);
    const start = preview.currentTime + .055;
    const state = clock.create(preview, start);
    source.start(start);
    let last = 0, count = 0, previous = preview.currentTime, maxStep = 0, maxGap = 0;
    let maxVisualStep = 0;
    let frame = performance.now();
    const deadline = frame + 5000;
    while (performance.now() < deadline && last < 1.25) {
      const ms = await new Promise(resolve => requestAnimationFrame(resolve));
      const position = clock.step(state, preview, start, ms);
      if (!Number.isFinite(position) || position < last - 1e-6) throw Error('Invalid preview position');
      maxStep = Math.max(maxStep, preview.currentTime - previous);
      maxGap = Math.max(maxGap, ms - frame);
      maxVisualStep = Math.max(maxVisualStep, position - last);
      previous = preview.currentTime;
      frame = ms;
      last = position;
      count++;
    }
    report.preview = { count, last, maxStep, maxGap, maxVisualStep, baseLatency: preview.baseLatency,
      outputLatency: preview.outputLatency };
    if (count < 2 || last < 1.25) throw Error('Preview did not advance');
  } finally {
    await preview.close();
  }
  report.pass = report.audioSeconds >= 1.5;
} catch (error) {
  report.error = String(error);
} finally {
  if (audio) await audio.close();
  __xenSelfTestReport(report);
}
