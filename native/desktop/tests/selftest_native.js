// Native sound engine probe (NATIVE-GRAPH-01; run with XEN_DESKTOP_NATIVE_ENGINE=1 and an audio device, e.g. `jackd -d dummy`):
// a page AudioContext renders in the shell: tone to the output meter, clock follows the wall clock, a buffer source
// ends with an `ended` event, an analyser sees the signal, instanceof still holds.
const D = window.__XenDesktop, wait = ms => new Promise(r => setTimeout(r, ms));
const r = { active: D.nativeEngineActive() };
const ctx = new AudioContext();
r.isNative = !!ctx._cid; r.instanceofAudioContext = ctx instanceof AudioContext; r.sampleRate = ctx.sampleRate;
const clockDeadline = performance.now() + 5000;
while (!(ctx._clockRunning && ctx._clockFrames > 0) && performance.now() < clockDeadline) await wait(25);
r.clockReady = !!(ctx._clockRunning && ctx._clockFrames > 0);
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
// AudioWorklet in the native scope: a processor with a parameter, processorOptions, both port directions
const code = `class T extends AudioWorkletProcessor{static get parameterDescriptors(){return [{name:'level',defaultValue:0.25}]}
  constructor(o){super();this.k=o.processorOptions.k;this.n=0;this.alive=true;this.port.onmessage=e=>{if(e.data==='stop'){this.alive=false;return}this.port.postMessage({echo:e.data,frame:currentFrame,sr:sampleRate,buf:new Float32Array([1.5,-2])})}}
  process(i,o,p){if(!this.alive)return false;const y=o[0];for(let c=0;c<y.length;c++)for(let k=0;k<128;k++)y[c][k]=p.level[0]*this.k*Math.sin(++this.n*0.05);return true}}
  registerProcessor('selftest-tone',T)`;
try {
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  const w = new AudioWorkletNode(ctx, 'selftest-tone', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { k: 2 } });
  r.workletInstanceof = w instanceof AudioWorkletNode && w.parameters.get('level') instanceof AudioParam;
  w.connect(ctx.destination);
  const reply = new Promise(res => { w.port.onmessage = e => res(e.data); });
  w.port.postMessage({ hello: 'wörld', n: [1, 2, 3] });
  const got = await Promise.race([reply, wait(3000).then(() => null)]);
  r.workletReply = got && { echo: got.echo, frame: got.frame > 0, sr: got.sr, buf: got.buf instanceof Float32Array ? Array.from(got.buf) : null };
  await wait(400);
  const st2 = await D.rack.state();
  r.workletPeak = Math.max(0, ...st2.nativeContexts.filter(c => c.ctx === ctx._cid).map(c => c.peak));
  w.port.postMessage('stop');
  w.disconnect();
} catch (e) { r.workletError = String(e && e.stack || e); }
// media streams: native tone -> MediaStreamDestination -> real MediaStream -> native MediaStreamSource -> analyser
try {
  const o2 = ctx.createOscillator(), dest = ctx.createMediaStreamDestination();
  o2.frequency.value = 440; o2.connect(dest); o2.start();
  const stream = dest.stream;
  r.streamTracks = stream.getAudioTracks().length;
  const back = ctx.createMediaStreamSource(stream), an2 = ctx.createAnalyser();
  back.connect(an2);
  let t = 0;
  r.streamRoundTripPeak = 0;
  while (t < 15000 && r.streamRoundTripPeak < 0.5) {
    if (ctx._bridge && ctx._bridge.rc && ctx._bridge.rc.state !== 'running') ctx._bridge.wake(true);
    await wait(250); t += 250;
    const d0 = new Float32Array(an2.fftSize); an2.getFloatTimeDomainData(d0);
    r.streamRoundTripPeak = +Math.max(...d0.map(Math.abs)).toFixed(3);
  }
  r.streamRoundTripMs = t;
  r.streamBridge = {
    rcState: ctx._bridge && ctx._bridge.rc ? ctx._bridge.rc.state : null,
    rcTime: ctx._bridge && ctx._bridge.rc ? +ctx._bridge.rc.currentTime.toFixed(3) : null,
    outChunks: dest._pcmOutChunks || 0,
    inChunks: back._pcmInChunks || 0,
    destErr: dest._bridgeError || null,
    srcErr: back._bridgeError || null
  };
  o2.stop();
} catch (e) { r.streamError = String(e && e.stack || e); }
await ctx.close();
r.errors = window.__xenDesktopErrors.slice(0, 5);
r.checks = {
  nativeContext: r.active && r.isNative && r.instanceofAudioContext && r.instanceofAudioNode && r.state === 'running',
  clock: r.clockReady && r.clockRatio > 0.9 && r.clockRatio < 1.1,
  signal: r.contextPeak > 0.4 && r.outputPeak > 0.005 && r.analyserPeak > 0.3,
  bufferEnded: r.bufferEndedAfterMs !== null && r.bufferEndedAfterMs >= 80,
  worklet: !!(r.workletInstanceof && r.workletReply?.echo?.hello === 'wörld' && r.workletReply.buf?.[1] === -2 && r.workletPeak > 0.4),
  stream: r.streamTracks === 1 && r.streamRoundTripPeak > 0.5,
};
r.pass = Object.values(r.checks).every(Boolean);
__xenSelfTestReport(r);
