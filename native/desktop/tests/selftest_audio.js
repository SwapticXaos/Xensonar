// Audio path probe (needs an audio device, e.g. `jackd -d dummy`, and one LV2 / VST3 effect installed):
// scan ► add the first effect as a master insert ► route the web instrument into the rack ► play a tone ►
// the stream arrives without underruns and the output meter shows the tone.
const D = window.__XenDesktop, wait = ms => new Promise(r => setTimeout(r, ms));
const r = { format: window.__xenSelfTestFormat || 'LV2' };
r.found = await D.rack.scan(r.format);
const plugins = await D.rack.plugins();
r.known = plugins.length;
const fx = plugins.find(p => !p.instrument && /gain|compressor|eq|filter|delay|limiter/i.test(p.name)) || plugins.find(p => !p.instrument);
r.effect = fx && fx.name;
r.addError = fx ? await D.rack.add('insert', fx.id) : 'no effect plug-in found';
D.setRouteToNative(true);
const ctx = new AudioContext(), osc = ctx.createOscillator(), g = ctx.createGain();
g.gain.value = 0.3; osc.frequency.value = 330; osc.connect(g); g.connect(ctx.destination); osc.start();
// The adaptive cushion grows by 5 ms per underrun until the bridge's jitter fits; wait until it has been quiet for 4 s
// (at most 30 s), then require a clean 2 s window. On a busy shared CI runner this took 6 s or a little more.
const t0 = Date.now(); let quietSince = Date.now(), lastU = -1;
while (Date.now() - t0 < 30000) {
  await wait(500);
  const st = await D.rack.state(), u = st.streams[0] ? st.streams[0].underruns : -1;
  if (u !== lastU) { lastU = u; quietSince = Date.now(); }
  if (u >= 0 && Date.now() - quietSince >= 4000) break;
}
r.settleMs = Date.now() - t0;
const s1 = await D.rack.state();
await wait(2000);
const s2 = await D.rack.state();
osc.stop(); D.setRouteToNative(false);
r.device = s2.device; r.sampleRate = s2.sampleRate; r.bufferSize = s2.bufferSize;
r.rack = s2.rack.map(x => x.name);
r.stream = s2.streams[0] || null;
r.underrunsDuring2s = s2.streams[0] && s1.streams[0] ? s2.streams[0].underruns - s1.streams[0].underruns : null;
r.outputPeak = s2.outputPeak;
r.pass = !!r.device && !r.addError && r.rack.length === 1 && !!r.stream && r.underrunsDuring2s === 0 && r.outputPeak > 0.05;
__xenSelfTestReport(r);
