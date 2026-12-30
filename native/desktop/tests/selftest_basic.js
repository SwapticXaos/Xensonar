// Basic probe (XEN_DESKTOP_SELFTEST=1): what the page can do inside the shell.
// Waits for the app to mount (up to 120 s: CI machines render in software and are slow), then probes.
const t0 = performance.now();
const stage = name => {
  window.__xenSelfTestStage = name;
  if (typeof window.__xenSelfTestStageLog === 'function') window.__xenSelfTestStageLog(name);
};
// every awaited step has a time limit, so a hang is reported with its step instead of no report at all
const step = async (name, run, ms = 20000) => {
  stage(name);
  let deadline;
  try {
    return await Promise.race([run(), new Promise((_, no) => {
      deadline = setTimeout(() => no(new Error('step timed out: ' + name)), ms);
    })]);
  } finally { clearTimeout(deadline); }
};
stage('wait-for-app');
for (let i = 0; i < 240 && !(document.querySelector('#root')?.children.length > 0); i++) await new Promise(res => setTimeout(res, 500));
const r = { title: document.title, secure: window.isSecureContext, isolated: window.crossOriginIsolated,
  worklet: typeof AudioWorkletNode, sab: typeof SharedArrayBuffer, desktop: !!window.__XenDesktop,
  midi: typeof navigator.requestMIDIAccess, handle: !!document.querySelector('[data-xen-desktop-menu]'), windowControls: !!document.querySelector('[data-xen-window-controls]'),
  appMounted: !!document.querySelector('#root') && document.querySelector('#root').children.length > 0,
  downloadHidden: !document.querySelector('[data-xen-desktop-download-btn]'),
  waitedMs: Math.round(performance.now() - t0), ua: navigator.userAgent, errors: window.__xenDesktopErrors || [],
  rootHtml: (document.querySelector('#root')?.outerHTML || 'no #root').slice(0, 300),
  doc: { readyState: document.readyState, bodyChildren: document.body ? document.body.children.length : -1,
    scripts: document.scripts.length, url: location.href, nav: JSON.stringify(performance.getEntriesByType('navigation')[0] || {}).slice(0, 400) } };
try {
  r.info = await step('desktop-info', () => window.__XenDesktop.info());
  const access = await step('midi-access', () => navigator.requestMIDIAccess());
  r.midiOutputs = [...access.outputs.values()].map(o => o.name);
  const c = new AudioContext();
  const worklet = URL.createObjectURL(new Blob(['registerProcessor("x",class extends AudioWorkletProcessor{process(){return true}})'], { type: 'text/javascript' }));
  try { await step('worklet-module', () => c.audioWorklet.addModule(worklet)); }
  finally { URL.revokeObjectURL(worklet); }
  r.workletModule = 'ok';
  try {
    await step('audio-context-close', () => c.close(), 5000);
  } catch (closeErr) {
    // Headless macOS runners without CoreAudio hardware can stall AudioContext.close() after addModule succeeded.
    r.audioContextCloseWarning = String(closeErr && closeErr.message || closeErr);
  }
  // The packaged page carries the current Live Room synth: load its chunk and play a factory sound through its worklet.
  // The pause lets the messages reach the audio thread, an offline context would otherwise render past them.
  const playSchwebwerk = async (name) => {
    const { sounds, host } = window.__XenLazyLoader.loadChunk('schwebwerk');
    const sound = sounds.FACTORY.find((s) => s.name === name);
    const ctx = new OfflineAudioContext(2, 24000, 48000);
    const url = URL.createObjectURL(new Blob([host.workletCode()], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    const node = new AudioWorkletNode(ctx, 'xen-schwebwerk-v1', { numberOfInputs: 2, channelCount: 1, channelCountMode: 'explicit', numberOfOutputs: 3, outputChannelCount: [2, 2, 2] });
    node.connect(ctx.destination, 1);
    const paused = ctx.suspend(4800 / 48000).then(async () => {
      node.port.postMessage({ t: 'set', hand: 1, params: sounds.toEngine(sound.params, 440) });
      node.port.postMessage({ t: 'on', id: 1, hz: 220, vel: 0.8, hand: 1, gate: 0 });
      await new Promise((done) => setTimeout(done, 250));
      await ctx.resume();
    });
    const pcm = (await ctx.startRendering()).getChannelData(0);
    await paused;
    return Number(pcm.reduce((m, x) => Math.max(m, Math.abs(x)), 0).toFixed(4));
  };
  // Reported, not required: offline worklets depend on the system's own web view here.
  try { r.schwebwerkPeak = await step('schwebwerk', () => playSchwebwerk('Afterimage')); }
  catch (e) { r.schwebwerkWarning = String(e && e.message || e); }
  // Fullscreen -> resizable window round-trip (DESKTOP-WIN-03)
  const st0 = await step('window-state', () => window.__XenDesktop.window('state'));
  const stFs = await step('enter-fullscreen', () => window.__XenDesktop.window('enterFullscreen'));
  await new Promise(res => setTimeout(res, 200));
  const stRestored = await step('leave-fullscreen', () => window.__XenDesktop.window('leaveFullscreen'));
  await new Promise(res => setTimeout(res, 420));
  const stAfter = await step('window-state-restored', () => window.__XenDesktop.window('state'));
  r.windowRoundTrip = { initial: st0, fullscreen: stFs, immediate: stRestored, settled: stAfter };
  const fsRoundTripOk = !!(stFs && stFs.fullscreen === true && stAfter && stAfter.fullscreen === false && stAfter.resizable === true && stAfter.width >= 640 && stAfter.height >= 480);
  // Native export endpoint + showSaveFilePicker parity
  r.savePicker = typeof window.showSaveFilePicker === 'function';
  const payload = new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4]);
  r.nativeSave = await step('native-save', () => window.__XenDesktop.saveFile('selftest.wav', payload, { 'X-Xen-Selftest': '1' }));
  const saveOk = !!(r.savePicker && r.nativeSave && r.nativeSave.ok === true && r.nativeSave.bytes === payload.byteLength);
  // Native clipboard round-trip (headless Xvfb without clipboard manager may return empty on read, so require no throw)
  let clipboardOk = false;
  try {
    await step('clipboard-write', () => navigator.clipboard.writeText('xensonar-selftest'), 5000);
    const clip = await step('clipboard-read', () => navigator.clipboard.readText(), 5000);
    r.clipboard = { ok: true, value: clip };
    clipboardOk = typeof clip === 'string';
  } catch (e) {
    r.clipboard = { ok: false, error: String(e && e.message || e) };
  }
  r.nativeEngineActive = !!(window.__XenDesktop && window.__XenDesktop.nativeEngineActive && window.__XenDesktop.nativeEngineActive());
  r.buildBadge = (document.querySelector('[data-xen-desktop-build-badge]')?.textContent || '').trim();
  r.pass = r.secure && (r.isolated || r.nativeEngineActive) && r.worklet === 'function' && r.desktop && r.handle && r.windowControls && r.downloadHidden && r.appMounted
    && r.midiOutputs.includes('XenSonar Native Rack') && fsRoundTripOk && saveOk && clipboardOk && r.buildBadge.length > 0;
} catch (e) {
  r.fatal = String(e && e.message || e);
  r.pass = false;
}
stage('report');
__xenSelfTestReport(r);
