/* Checks the shim's AnalyserNode frequency data against Chromium: same time-domain block in, compare dB. Usage: node analyser_check.js */
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); await p.goto('about:blank');
  await p.addScriptTag({ content: fs.readFileSync(require('path').join(__dirname, '../../native/desktop/Resources/native_audio_shim.js'), 'utf8') });
  const r = await p.evaluate(async () => {
    const ctx = new OfflineAudioContext(1, 48000, 48000);
    const o = ctx.createOscillator(); o.frequency.value = 1234.5; const g = ctx.createGain(); g.gain.value = 0.3;
    const n = ctx.createOscillator(); n.type = 'sawtooth'; n.frequency.value = 77;
    const a = ctx.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = 0.5;
    o.connect(g); n.connect(g); g.connect(a); a.connect(ctx.destination); o.start(); n.start();
    const out = {};
    const shim = window.__xenNativeAudioShim, tr = shim.createRecordTransport(); const sc = new shim.NativeAudioContext({ sampleRate: 48000 }, tr);
    const sa = sc.createAnalyser(); sa.fftSize = 1024; sa.smoothingTimeConstant = 0.5;
    let maxd = 0;
    for (const t of [0.2, 0.3]) {
      ctx.suspend(t).then(() => {
        const td = new Float32Array(1024), fd = new Float32Array(512); a.getFloatTimeDomainData(td); a.getFloatFrequencyData(fd);
        sa._onSnapshot(td); const sf = new Float32Array(512); sa.getFloatFrequencyData(sf);
        for (let i = 0; i < 512; i++) if (fd[i] > -150) maxd = Math.max(maxd, Math.abs(fd[i] - sf[i]));
        out[t] = [fd.slice(0, 5).join(','), sf.slice(0, 5).join(',')];
        ctx.resume();
      });
    }
    await ctx.startRendering(); out.maxd = maxd; return out;
  });
  console.log(r); await b.close(); process.exit(r.maxd < 0.5 ? 0 : 1);
})();
