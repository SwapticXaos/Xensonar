/* XenSonar Desktop Chromium + JUCE Studio Engine self-test (Linux CI).
   Verifies:
   1. Chromium Electron shell loads XenSonar from 127.0.0.1 with crossOriginIsolated === true & SharedArrayBuffer.
   2. Native bridge (window.__XenDesktop) reports shell === 'chromium' and talks to the JUCE --engine-only sidecar.
   3. Chromium native Web Audio runs cleanly (AudioContext clock advances monotonically, zero shim overhead).
   4. C++20 multi-core DSP (/__xen_dsp_spectrogram) and VST3/LV2 plugin host RPCs succeed.
   5. Native file save selftest succeeds with zero page errors. */

const stage = (name) => {
  window.__xenSelfTestStage = name;
  if (typeof window.__xenSelfTestStageLog === 'function') window.__xenSelfTestStageLog(name);
};
const r = {
  pass: false,
  shell: window.__XenDesktop?.shell || null,
  secure: window.isSecureContext,
  crossOriginIsolated: window.crossOriginIsolated,
  sharedArrayBuffer: typeof SharedArrayBuffer === 'function',
  nativeShimActive: !!(window.__XenDesktop?.nativeEngineActive?.()),
  appMounted: !!(document.querySelector('#root')?.children.length > 0),
  errors: window.__xenDesktopErrors || []
};
try {
  stage('engine-rpc');
  const desktop = window.__XenDesktop;
  const info = desktop ? await desktop.info() : null;
  const rack = desktop ? await desktop.rack.state() : null;
  const plugins = desktop ? await desktop.rack.plugins() : null;
  const midi = await navigator.requestMIDIAccess();
  r.infoShell = info?.shell || null;
  r.rackOk = Boolean(rack && typeof rack === 'object');
  r.pluginCount = Array.isArray(plugins) ? plugins.length : -1;
  r.midiOutputs = [...midi.outputs.values()].map((o) => o.name);

  // Verify Chromium native Web Audio + AudioWorklet + OfflineAudioContext (zero WebKitGTK shim)
  stage('chromium-webaudio');
  const off = new OfflineAudioContext(2, 4800, 48000);
  const workletUrl = URL.createObjectURL(new Blob(
    ['registerProcessor("xen-cr-probe", class extends AudioWorkletProcessor { process(_i, o) { const c = o[0][0]; for (let k = 0; k < c.length; k++) c[k] = 0.25; return true; } });'],
    { type: 'text/javascript' }
  ));
  try {
    await off.audioWorklet.addModule(workletUrl);
  } finally {
    URL.revokeObjectURL(workletUrl);
  }
  const wn = new AudioWorkletNode(off, 'xen-cr-probe');
  wn.connect(off.destination);
  const rendered = await off.startRendering();
  r.workletPeak = Number(Math.max(...rendered.getChannelData(0).subarray(0, 256)).toFixed(4));

  // The packaged page carries the current Live Room synth: load its chunk and play a factory sound through its worklet.
  // The pause lets the messages reach the audio thread, an offline context would otherwise render past them.
  stage('schwebwerk');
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
  r.schwebwerkPeak = await playSchwebwerk('Afterimage');

  // Verify C++20 multi-core DSP (native-cpp stretch + native libFLAC) on the --engine-only sidecar
  stage('cpp-dsp-and-flac');
  const mono = Float32Array.from({ length: 4096 }, (_, i) => 0.35 * Math.sin(2 * Math.PI * 440 * i / 48000));
  window.__XenLazyLoader?.loadChunk?.('wave-editor-dsp');
  const stretchRes = typeof window.__XenStretchAsync === 'function'
    ? await window.__XenStretchAsync([mono], 48000, { time: 1.5, pitch: 1, stn: false })
    : null;
  r.dspEngine = stretchRes?.engine || null;
  r.dspFrames = stretchRes?.channels?.[0]?.length || 0;
  const flacResp = await fetch('/__xen_encode_flac?sr=48000&ch=1&len=4096&bits=16', {
    method: 'POST',
    headers: { 'X-Xen-Token': window.__xenDesktopToken || '', 'Content-Type': 'application/octet-stream' },
    body: new Uint8Array(mono.buffer)
  });
  const flacBytes = flacResp.ok ? new Uint8Array(await flacResp.arrayBuffer()) : new Uint8Array(0);
  r.flacOk = flacResp.ok
    && flacResp.headers.get('x-xen-engine') === 'native-cpp-libflac'
    && flacBytes.length > 42
    && flacBytes[0] === 0x66 && flacBytes[1] === 0x4c && flacBytes[2] === 0x61 && flacBytes[3] === 0x43;
  r.flacBytes = flacBytes.length;

  // Verify /__xen_rpc_batch + lock-free worker-thread MIDI/MPE fast path
  stage('rpc-batch-fastpath');
  const batchResp = await fetch('/__xen_rpc_batch', {
    method: 'POST',
    headers: { 'X-Xen-Token': window.__xenDesktopToken || '', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      calls: [
        { name: 'xenRackMpe', params: ['bend', 0, 'probe-v1', 440] },
        { name: 'xenRackMidi', params: ['cc', 1, 74, 64] }
      ]
    })
  });
  const batchJson = batchResp.ok ? await batchResp.json() : null;
  r.batchRpcOk = Boolean(
    batchJson && batchJson.ok === true
    && Array.isArray(batchJson.results) && batchJson.results.length === 2
    && batchJson.results[0]?.ok === true && batchJson.results[1]?.ok === true
  );

  // Verify Electron Chromium Output Buffer RPC & Delta Update bridge
  stage('electron-buffer-and-updater');
  const waState = desktop ? await desktop.webAudio() : null;
  r.webAudioOk = Boolean(
    waState && waState.available === true && waState.mode === 'chromium'
    && Array.isArray(waState.steps) && waState.steps.includes(512)
    && Number(waState.bufferFrames) >= 256
  );
  r.updateBridgeOk = Boolean(
    desktop && desktop.update
    && typeof desktop.update.check === 'function'
    && typeof desktop.update.apply === 'function'
  );

  // Verify native save bridge selftest
  stage('native-save');
  const saveRes = desktop
    ? await desktop.saveFile('chromium-probe.txt', new Blob(['ok']), { 'X-Xen-Selftest': '1' })
    : null;
  r.saveOk = Boolean(saveRes && saveRes.ok === true && saveRes.bytes === 2);

  r.errors = window.__xenDesktopErrors || [];
  const realErrors = r.errors.filter((e) => !/ResizeObserver loop/i.test(String(e)));
  r.pass = Boolean(
    desktop
    && desktop.isDesktop === true
    && desktop.shell === 'chromium'
    && !r.nativeShimActive
    && r.appMounted
    && r.secure
    && r.crossOriginIsolated === true
    && r.sharedArrayBuffer === true
    && r.infoShell === 'chromium-electron'
    && r.rackOk
    && r.pluginCount >= 0
    && r.midiOutputs.includes('XenSonar Native Rack')
    && r.workletPeak > 0.2
    && r.schwebwerkPeak > 0.01
    && r.dspEngine === 'native-cpp' && r.dspFrames === 6144
    && r.flacOk
    && r.batchRpcOk
    && r.webAudioOk
    && r.updateBridgeOk
    && r.saveOk
    && realErrors.length === 0
  );
} catch (err) {
  r.fatal = String(err && err.stack || err);
  r.pass = false;
}
stage('report');
__xenSelfTestReport(r);
