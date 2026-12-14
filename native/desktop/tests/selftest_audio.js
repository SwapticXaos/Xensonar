// Audio path probe (needs an audio device, e.g. `jackd -d dummy`, and one LV2 / VST3 effect installed):
// scan ► add the first effect as a master insert ► route the web instrument into the rack ► play a tone ►
// the stream arrives without underruns and the output meter shows the tone.
const D = window.__XenDesktop, wait = ms => new Promise(r => setTimeout(r, ms));
const r = { format: window.__xenSelfTestFormat || 'LV2' };
const stage = name => {
  window.__xenSelfTestStage = name;
  if (typeof window.__xenSelfTestStageLog === 'function') window.__xenSelfTestStageLog(name);
};
let ctx = null, osc = null;
try {
  stage('wait-for-app');
  const mountDeadline = performance.now() + 30000;
  while (!document.querySelector('#root')?.children.length) {
    if (performance.now() >= mountDeadline) throw new Error('app did not mount before the WebAudio probe');
    await wait(100);
  }
  const rackCall = async (name, request, ms = 5000) => {
    stage(name);
    let deadline;
    try {
      return await Promise.race([request(), new Promise((_, reject) => {
        deadline = setTimeout(() => reject(new Error('rack call timed out: ' + name)), ms);
      })]);
    } finally {
      clearTimeout(deadline);
    }
  };
  r.found = await rackCall('scan-' + r.format, () => D.rack.scan(r.format), 25000);
  const plugins = await rackCall('list-plugins', () => D.rack.plugins());
  r.known = plugins.length;
  const fx = plugins.find(p => !p.instrument && /gain|compressor|eq|filter|delay|limiter/i.test(p.name)) || plugins.find(p => !p.instrument);
  r.effect = fx && fx.name;
  r.addError = fx ? await rackCall('add-insert', () => D.rack.add('insert', fx.id), 10000) : 'no effect plug-in found';
  if (r.addError) {
    r.pass = false;
    r.error = r.addError;
  } else {
    stage('start-web-audio');
    D.setRouteToNative(true);
    ctx = new AudioContext();
    osc = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0.3; osc.frequency.value = 330; osc.connect(g); g.connect(ctx.destination); osc.start();
    // The adaptive cushion grows by 5 ms per underrun until the bridge's jitter fits; wait until it has been quiet for 4 s
    // (at most 35 s), then require a clean 2 s window. On a busy shared CI runner a single hypervisor preemption spike can
    // occur right inside the first 2 s window before the cushion bumps up by one more 5 ms step, so allow up to 3 attempts
    // to observe a strictly clean 2 s window (0 underruns + tone peak > 0.05).
    const settle = async (quietMs, maxMs) => {
      const start = Date.now(); let quietSince = Date.now(), lastU = -1;
      while (Date.now() - start < maxMs) {
        await wait(500);
        const st = await rackCall('observe-stream', () => D.rack.state()), u = st.streams[0] ? st.streams[0].underruns : -1;
        if (u !== lastU) { lastU = u; quietSince = Date.now(); }
        if (u >= 0 && Date.now() - quietSince >= quietMs) break;
      }
      return Date.now() - start;
    };
    r.settleMs = await settle(4000, 35000);
    let s1 = null, s2 = null, underrunsDuring2s = null, outputPeak = 0;
    r.attempts = [];
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt > 1) await settle(3000, 15000);
      s1 = await rackCall('before-clean-window', () => D.rack.state());
      await wait(2000);
      s2 = await rackCall('after-clean-window', () => D.rack.state());
      underrunsDuring2s = s2.streams[0] && s1.streams[0] ? s2.streams[0].underruns - s1.streams[0].underruns : null;
      outputPeak = Math.max(s1.outputPeak || 0, s2.outputPeak || 0);
      r.attempts.push({ attempt, underrunsDuring2s, outputPeak, cushionMs: s2.streams[0] ? s2.streams[0].cushionMs : null });
      if (underrunsDuring2s === 0 && outputPeak > 0.05) break;
    }
    try { osc.stop(); } catch (_) {}
    osc = null;
    D.setRouteToNative(false);
    r.device = s2.device; r.sampleRate = s2.sampleRate; r.bufferSize = s2.bufferSize;
    r.rack = s2.rack.map(x => x.name);
    r.stream = s2.streams[0] || null;
    for (const slot of (s2.rack || [])) {
      if (slot && slot.uid != null) await rackCall('remove-insert', () => D.rack.remove(slot.uid));
    }
    r.underrunsDuring2s = underrunsDuring2s;
    r.outputPeak = outputPeak;
    r.pass = !!r.device && !r.addError && r.rack.length === 1 && !!r.stream && r.underrunsDuring2s === 0 && r.outputPeak > 0.05;
  }
} catch (e) {
  r.fatal = String(e && e.message || e);
  r.pass = false;
} finally {
  if (osc) { try { osc.stop(); } catch (_) {} }
  try { D.setRouteToNative(false); } catch (_) {}
  if (ctx) { try { Promise.resolve(ctx.close()).catch(() => {}); } catch (_) {} }
}
stage('report');
__xenSelfTestReport(r);
