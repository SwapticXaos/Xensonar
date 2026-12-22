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
  report.pass = audio.currentTime >= 1.5;
} catch (error) {
  report.error = String(error);
} finally {
  if (audio) await audio.close();
  __xenSelfTestReport(report);
}
