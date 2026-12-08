// Native sound engine probe (NATIVE-GRAPH-01; run with XEN_DESKTOP_NATIVE_ENGINE=1 and an audio device, e.g. `jackd -d dummy`):
// a page AudioContext renders in the shell: tone to the output meter, clock follows the wall clock, a buffer source
// ends with an `ended` event, an analyser sees the signal, instanceof still holds.
const D = window.__XenDesktop, wait = ms => new Promise(r => setTimeout(r, ms));
const r = { active: D.nativeEngineActive() };
const ctx = new AudioContext();
r.isNative = !!ctx._cid; r.instanceofAudioContext = ctx instanceof AudioContext; r.sampleRate = ctx.sampleRate;
await wait(300);
r.state = ctx.state;
const osc = ctx.createOscillator(), g = ctx.createGain(), an = ctx.createAnalyser();
r.instanceofAudioNode = osc instanceof AudioNode && g.gain instanceof AudioParam && osc instanceof AudioScheduledSourceNode;
g.gain.value = 0.5; osc.frequency.value = 330; osc.connect(g); g.connect(an); an.connect(ctx.destination); osc.start();
const t0 = ctx.currentTime, w0 = performance.now();
await wait(1500);
const t1 = ctx.currentTime, w1 = performance.now();
r.clockRatio = +((t1 - t0) / ((w1 - w0) / 1000)).toFixed(3);
const st0 = await D.rack.state(); await wait(300); const st = await D.rack.state(); r.peakFirst = st0.outputPeak;
r.outputPeak = st.outputPeak; r.nativeContexts = st.nativeContexts;
// the tone's own level (the master meter sits after the rack's inserts, which may change it)
r.contextPeak = Math.max(0, ...st.nativeContexts.filter(c => c.ctx === ctx._cid).map(c => c.peak));
const td = new Float32Array(an.fftSize); an.getFloatTimeDomainData(td); await wait(100); an.getFloatTimeDomainData(td);
r.analyserPeak = +Math.max(...td.map(Math.abs)).toFixed(3);
osc.stop();
const buf = ctx.createBuffer(1, 4800, ctx.sampleRate); buf.getChannelData(0).fill(0.25);
const bs = ctx.createBufferSource(); bs.buffer = buf; bs.connect(ctx.destination);
const ended = new Promise(res => { bs.onended = () => res(performance.now()); });
const startedAt = performance.now(); bs.start();
const endAt = await Promise.race([ended, wait(3000).then(() => -1)]);
r.bufferEndedAfterMs = endAt < 0 ? null : Math.round(endAt - startedAt);
await ctx.close();
r.errors = window.__xenDesktopErrors.slice(0, 5);
r.pass = r.active && r.isNative && r.instanceofAudioContext && r.instanceofAudioNode && r.state === 'running'
  && r.clockRatio > 0.9 && r.clockRatio < 1.1 && r.contextPeak > 0.4 && r.outputPeak > 0.005 && r.analyserPeak > 0.3
  && r.bufferEndedAfterMs !== null && r.bufferEndedAfterMs >= 80;
__xenSelfTestReport(r);
