// Native sound engine probe (NATIVE-GRAPH-01; run with XEN_DESKTOP_NATIVE_ENGINE=1 and an audio device, e.g. `jackd -d dummy`):
// a page AudioContext renders in the shell: tone to the output meter, clock follows the wall clock, a buffer source
// ends with an `ended` event, an analyser sees the signal, instanceof still holds.
const D = window.__XenDesktop, wait = ms => new Promise(r => setTimeout(r, ms));
const stage = name => {
  window.__xenSelfTestStage = name;
  if (typeof window.__xenSelfTestStageLog === 'function') window.__xenSelfTestStageLog(name);
};
const round3 = v => +(Number(v) || 0).toFixed(3);
const round4 = v => +(Number(v) || 0).toFixed(4);
const findCtxEntry = (st, cid) => (Array.isArray(st?.nativeContexts) ? st.nativeContexts : []).find(c => c && c.ctx === cid) || null;
const readCtxPeak = (st, cid) => Math.max(0, ...(Array.isArray(st?.nativeContexts) ? st.nativeContexts : []).filter(c => c && c.ctx === cid).map(c => Number(c.peak) || 0));
const readCtxSeconds = (st, cid) => {
  const entry = findCtxEntry(st, cid);
  return entry && typeof entry.seconds === 'number' && Number.isFinite(entry.seconds) ? entry.seconds : null;
};

const r = { active: D.nativeEngineActive() };
stage('context');
const ctx = new AudioContext();
r.isNative = !!ctx._cid; r.instanceofAudioContext = ctx instanceof AudioContext; r.sampleRate = ctx.sampleRate;
const clockDeadline = performance.now() + 5000;
while (!(ctx._clockRunning && ctx._clockFrames > 0) && performance.now() < clockDeadline) await wait(25);
r.clockReady = !!(ctx._clockRunning && ctx._clockFrames > 0);
r.state = ctx.state;

const osc = ctx.createOscillator(), g = ctx.createGain(), an = ctx.createAnalyser();
r.instanceofAudioNode = osc instanceof AudioNode && g.gain instanceof AudioParam && osc instanceof AudioScheduledSourceNode;
g.gain.value = 0.5; osc.frequency.value = 330; osc.connect(g); g.connect(an); an.connect(ctx.destination); osc.start();

stage('clock');
const t0 = ctx.currentTime, w0 = performance.now();
await wait(1500);
const t1 = ctx.currentTime, w1 = performance.now();
r.clockRatio = +((t1 - t0) / ((w1 - w0) / 1000)).toFixed(3);

// Continuity-aware multi-sample signal observation:
// D.rack.state() calls AudioEngine::describe(), which destructively clears both context peak and master meter peak
// via exchange(0.0f). Competing callers (such as RackWindow's 4 Hz timer) can clear a single read between audio
// callbacks. Sample across a bounded window out-of-phase with 250 ms polling, require native render progress on
// every interval, and confirm an empty-while-rendering read once after 45 ms (>2..4 JACK blocks) so competing
// clears are separated from real dropouts or silent/stalled render paths.
// Amplitude thresholds remain unchanged: contextPeak > 0.4, outputPeak > 0.005, analyserPeak > 0.3.
stage('signal');
const CTX_PEAK_MIN = 0.4;
const OUT_PEAK_MIN = 0.005;
const ANALYSER_PEAK_MIN = 0.3;
const SAMPLE_COUNT = 10;
const SAMPLE_INTERVAL_MS = 55;
const CONFIRM_DELAY_MS = 35;
const MIN_TOTAL_RENDERED_SEC = 0.25;

const st0 = await D.rack.state();
r.peakFirst = round3(st0?.outputPeak);
r.contextPeakFirst = round3(readCtxPeak(st0, ctx._cid));
const winStartMs = performance.now();
const baseSeconds = readCtxSeconds(st0, ctx._cid);
const baseFrames = Number(ctx._clockFrames) || 0;
let prevSeconds = baseSeconds;
let prevFrames = baseFrames;
let lastState = st0;
const samples = [];

for (let i = 0; i < SAMPLE_COUNT; i++) {
  await wait(SAMPLE_INTERVAL_MS);
  const st = await D.rack.state();
  const atMs = Math.round(performance.now() - winStartMs);
  const contextPeak = round3(readCtxPeak(st, ctx._cid));
  const outputPeak = round3(st?.outputPeak);
  const ctxSeconds = readCtxSeconds(st, ctx._cid);
  const clockFrames = Number(ctx._clockFrames) || 0;
  const deltaSeconds = ctxSeconds !== null && prevSeconds !== null ? round4(ctxSeconds - prevSeconds) : null;
  const deltaFrames = clockFrames - prevFrames;
  const rendered = deltaSeconds !== null ? deltaSeconds > 0 : deltaFrames > 0;
  prevSeconds = ctxSeconds;
  prevFrames = clockFrames;
  lastState = st;

  const entry = {
    i,
    atMs,
    contextPeak,
    outputPeak,
    ctxSeconds: ctxSeconds !== null ? round4(ctxSeconds) : null,
    deltaSeconds,
    clockFrames,
    deltaFrames,
    rendered,
    status: 'ok',
    effectiveContextPeak: contextPeak,
    effectiveOutputPeak: outputPeak,
  };

  const aboveThreshold = contextPeak > CTX_PEAK_MIN && outputPeak > OUT_PEAK_MIN;
  const emptyWhileRendering = rendered && (
    (contextPeak === 0 && (outputPeak === 0 || outputPeak > OUT_PEAK_MIN)) ||
    (outputPeak === 0 && contextPeak > CTX_PEAK_MIN)
  );

  if (aboveThreshold && rendered) {
    entry.status = 'ok';
  } else if (!rendered) {
    entry.status = 'stalled';
  } else if (emptyWhileRendering) {
    await wait(CONFIRM_DELAY_MS);
    const stC = await D.rack.state();
    const cAtMs = Math.round(performance.now() - winStartMs);
    const cCtxPeak = round3(readCtxPeak(stC, ctx._cid));
    const cOutPeak = round3(stC?.outputPeak);
    const cSeconds = readCtxSeconds(stC, ctx._cid);
    const cFrames = Number(ctx._clockFrames) || 0;
    const cDeltaSeconds = cSeconds !== null && prevSeconds !== null ? round4(cSeconds - prevSeconds) : null;
    const cDeltaFrames = cFrames - prevFrames;
    const cRendered = cDeltaSeconds !== null ? cDeltaSeconds > 0 : cDeltaFrames > 0;
    prevSeconds = cSeconds;
    prevFrames = cFrames;
    lastState = stC;
    entry.confirm = {
      atMs: cAtMs,
      afterMs: CONFIRM_DELAY_MS,
      contextPeak: cCtxPeak,
      outputPeak: cOutPeak,
      deltaSeconds: cDeltaSeconds,
      deltaFrames: cDeltaFrames,
      rendered: cRendered,
    };
    if (!cRendered) {
      entry.status = 'stalled';
      entry.effectiveContextPeak = cCtxPeak;
      entry.effectiveOutputPeak = cOutPeak;
    } else if (cCtxPeak > CTX_PEAK_MIN && cOutPeak > OUT_PEAK_MIN) {
      entry.status = 'competing-read-recovered';
      entry.effectiveContextPeak = cCtxPeak;
      entry.effectiveOutputPeak = cOutPeak;
    } else {
      entry.status = 'dropout';
      entry.effectiveContextPeak = cCtxPeak;
      entry.effectiveOutputPeak = cOutPeak;
    }
  } else {
    entry.status = 'low-level';
  }

  samples.push(entry);
}

const winDurationMs = Math.round(performance.now() - winStartMs);
const totalDeltaSeconds = prevSeconds !== null && baseSeconds !== null ? round4(prevSeconds - baseSeconds) : null;
const totalDeltaFrames = prevFrames - baseFrames;
const directPassCount = samples.filter(s => s.status === 'ok').length;
const competingReadCount = samples.filter(s => s.status === 'competing-read-recovered').length;
const dropoutCount = samples.filter(s => s.status === 'dropout').length;
const stalledCount = samples.filter(s => s.status === 'stalled').length;
const lowLevelCount = samples.filter(s => s.status === 'low-level').length;
let maxConsecutiveCompetingReads = 0;
let curConsecutiveCompeting = 0;
for (const s of samples) {
  if (s.status === 'competing-read-recovered') {
    curConsecutiveCompeting++;
    if (curConsecutiveCompeting > maxConsecutiveCompetingReads) maxConsecutiveCompetingReads = curConsecutiveCompeting;
  } else {
    curConsecutiveCompeting = 0;
  }
}
const maxObservedContextPeak = Math.max(0, ...samples.map(s => Math.max(s.contextPeak, s.confirm ? s.confirm.contextPeak : 0)));
const maxObservedOutputPeak = Math.max(0, ...samples.map(s => Math.max(s.outputPeak, s.confirm ? s.confirm.outputPeak : 0)));

// Report the minimum verified level across the observation window so an early peak never hides a later dropout.
r.contextPeak = round3(Math.min(...samples.map(s => s.effectiveContextPeak)));
r.outputPeak = round3(Math.min(...samples.map(s => s.effectiveOutputPeak)));
r.nativeContexts = lastState?.nativeContexts || [];

// Post-window fresh AnalyserNode snapshot polling (never accepts a stale pre-window buffer).
stage('analyser');
const ANALYSER_POLL_MS = 50;
const ANALYSER_TIMEOUT_MS = 1000;
const td = new Float32Array(an.fftSize);
const hasSnapCounter = typeof an._snapshot === 'number';
const snapBefore = hasSnapCounter ? an._snapshot : null;
const targetSnap = hasSnapCounter ? snapBefore + (an._reqPending ? 2 : 1) : null;
const anStartMs = performance.now();
let analyserFresh = false;
let analyserPolls = 0;

an.getFloatTimeDomainData(td);
analyserPolls++;
while (performance.now() - anStartMs < ANALYSER_TIMEOUT_MS) {
  if (hasSnapCounter && an._snapshot >= targetSnap) {
    an.getFloatTimeDomainData(td);
    analyserFresh = true;
    break;
  }
  await wait(ANALYSER_POLL_MS);
  an.getFloatTimeDomainData(td);
  analyserPolls++;
  if (!hasSnapCounter) {
    analyserFresh = true;
    break;
  }
}
if (hasSnapCounter && !analyserFresh && an._snapshot >= targetSnap) {
  an.getFloatTimeDomainData(td);
  analyserFresh = true;
}
const analyserWaitMs = Math.round(performance.now() - anStartMs);
const analyserSnapshotDelta = hasSnapCounter ? (an._snapshot - snapBefore) : null;
r.analyserPeak = analyserFresh ? round3(Math.max(...td.map(Math.abs))) : 0;

const renderProgressed = stalledCount === 0 &&
  totalDeltaFrames > 0 &&
  (totalDeltaSeconds === null || totalDeltaSeconds >= MIN_TOTAL_RENDERED_SEC);
const continuityOk = stalledCount === 0 &&
  dropoutCount === 0 &&
  lowLevelCount === 0 &&
  directPassCount >= 7 &&
  competingReadCount <= 3 &&
  maxConsecutiveCompetingReads <= 1 &&
  (directPassCount + competingReadCount) === SAMPLE_COUNT;

let classification = 'ok';
if (!renderProgressed) classification = 'stalled';
else if (directPassCount === 0 && competingReadCount === 0 && maxObservedContextPeak === 0 && maxObservedOutputPeak === 0 && r.analyserPeak === 0) classification = 'silent';
else if (dropoutCount > 0) classification = 'dropout';
else if (lowLevelCount > 0 || r.contextPeak <= CTX_PEAK_MIN || r.outputPeak <= OUT_PEAK_MIN) classification = 'low-level';
else if (!analyserFresh) classification = 'analyser-stale';
else if (r.analyserPeak <= ANALYSER_PEAK_MIN) classification = 'analyser-low';
else if (!continuityOk) classification = 'competing-reader-excessive';
else if (competingReadCount > 0) classification = 'ok-with-competing-reader';

r.signalWindow = {
  classification,
  sampleCount: SAMPLE_COUNT,
  intervalMs: SAMPLE_INTERVAL_MS,
  confirmDelayMs: CONFIRM_DELAY_MS,
  durationMs: winDurationMs,
  totalDeltaSeconds,
  totalDeltaFrames,
  directPassCount,
  competingReadCount,
  maxConsecutiveCompetingReads,
  dropoutCount,
  stalledCount,
  lowLevelCount,
  renderProgressed,
  continuityOk,
  analyserFresh,
  analyserWaitMs,
  analyserPolls,
  analyserSnapshotDelta,
  samples,
};

osc.stop();
stage('buffer');
const buf = ctx.createBuffer(1, 4800, ctx.sampleRate); buf.getChannelData(0).fill(0.25);
const bs = ctx.createBufferSource(); bs.buffer = buf; bs.connect(ctx.destination);
const ended = new Promise(res => { bs.onended = () => res(performance.now()); });
const startedAt = performance.now(); bs.start();
const endAt = await Promise.race([ended, wait(3000).then(() => -1)]);
r.bufferEndedAfterMs = endAt < 0 ? null : Math.round(endAt - startedAt);

// AudioWorklet in the native scope: a processor with a parameter, processorOptions, both port directions
stage('worklet');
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
  const wBaseFrames = Number(ctx._clockFrames) || 0;
  await wait(400);
  const st2 = await D.rack.state();
  let workletPeak = round3(readCtxPeak(st2, ctx._cid));
  const wSec = readCtxSeconds(st2, ctx._cid);
  const wFrames = Number(ctx._clockFrames) || 0;
  if (workletPeak === 0 && wFrames > wBaseFrames) {
    await wait(CONFIRM_DELAY_MS);
    const st2C = await D.rack.state();
    const wSecC = readCtxSeconds(st2C, ctx._cid);
    const wFramesC = Number(ctx._clockFrames) || 0;
    const wRenderedC = (wSecC !== null && wSec !== null) ? wSecC > wSec : wFramesC > wFrames;
    if (wRenderedC) {
      workletPeak = round3(readCtxPeak(st2C, ctx._cid));
      r.workletCompetingReadRecovered = workletPeak > CTX_PEAK_MIN;
    }
  }
  r.workletPeak = workletPeak;
  w.port.postMessage('stop');
  w.disconnect();
} catch (e) { r.workletError = String(e && e.stack || e); }

// media streams: native tone -> MediaStreamDestination -> real MediaStream -> native MediaStreamSource -> analyser
stage('stream');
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
  signal: r.signalWindow.renderProgressed &&
    r.signalWindow.continuityOk &&
    r.signalWindow.analyserFresh &&
    r.contextPeak > CTX_PEAK_MIN &&
    r.outputPeak > OUT_PEAK_MIN &&
    r.analyserPeak > ANALYSER_PEAK_MIN,
  bufferEnded: r.bufferEndedAfterMs !== null && r.bufferEndedAfterMs >= 80,
  worklet: !!(r.workletInstanceof && r.workletReply?.echo?.hello === 'wörld' && r.workletReply.buf?.[1] === -2 && r.workletPeak > CTX_PEAK_MIN),
  stream: r.streamTracks === 1 && r.streamRoundTripPeak > 0.5,
};
r.pass = Object.values(r.checks).every(Boolean);
stage('report');
__xenSelfTestReport(r);

