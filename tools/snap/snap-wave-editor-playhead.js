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
  // Exercise the real Wave Editor with live DOM geometry and a real audio buffer.
  // This is a controlled editor fixture, not a full-room user interaction.
  // Match the room's declared dependency; this is the real production lazy loader.
  if (!window.__XenWaveUIW01?.attach) {
    if (typeof window.__XenLazyLoader?.loadChunk !== 'function') throw Error('Production lazy loader unavailable');
    await window.__XenLazyLoader.loadChunk('wave-editor-ui');
  }
  const wave = window.__XenWaveUIW01;
  if (!wave?.attach) throw Error('Wave Editor API unavailable after loading wave-editor-ui');
  report.waveEditorLoaded = true;
  const host = document.createElement('section');
  host.setAttribute('data-material-intake-gateway', 'true');
  Object.assign(host.style, { position:'fixed', inset:'12px', zIndex:'2147483647', background:'#141414', overflow:'auto' });
  const canvas = () => {
    const parent = document.createElement('div');
    parent.style.position = 'relative';
    const c = document.createElement('canvas');
    c.width = 1200; c.height = 140;
    Object.assign(c.style, {display:'block', width:'1200px', height:'140px'});
    parent.append(c); host.append(parent); return c;
  };
  const overviewCanvas = canvas(), detailCanvas = canvas();
  for (const name of ['launch','inline']) {
    const slot = document.createElement('div');
    slot.setAttribute('data-xwe-' + name + '-slot','true');
    host.append(slot);
  }
  document.body.append(host);
  const sr = 48000, duration = 4;
  const samples = Float32Array.from({length:sr*duration}, (_,i)=>.035*Math.sin(2*Math.PI*440*i/sr));
  const asset = {id:'ci-wave-editor', name:'CI fixture', sampleRate:sr, durationSec:duration, channelCount:1, leftSamples:samples, monoSamples:samples};
  const detach = wave.attach({detailCanvas, overviewCanvas,
    source:{id:asset.id,label:asset.name,durationSec:duration,sourceAsset:asset},
    selection:{fineLoopRange:{startSec:0,durationSec:duration},detailViewport:{startSec:0,durationSec:duration}},
    onCommit(){},onSelection(){},onViewChange(){}});
  const editor = wave.getEditor(detailCanvas);
  try {
    if (!editor) throw Error('Wave Editor fixture did not attach');
    editor.open({persist:false,silent:true});
    if (!editor.overlay) throw Error('Wave Editor did not open');
    await editor.preview('document');
    if (!editor.audioNode || !editor.transport) throw Error('Actual preview did not start: '+editor.status);
    const ctx = editor.audioContext, t = editor.transport;
    const element = editor.playheadElements.find(e=>e.canvas===detailCanvas)?.el;
    if (!element) throw Error('Detail playhead DOM element absent');
    const trace = [];
    const deadline = performance.now()+7000;
    while (performance.now()<deadline && editor.audioNode) {
      await new Promise(resolve=>requestAnimationFrame(resolve));
      // Read the browser's actual CSS transform, not the clock's returned position.
      const ms = performance.now(), ts = ctx.getOutputTimestamp();
      const bounds = detailCanvas.getBoundingClientRect();
      const p = detailCanvas.parentElement.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (style.display==='none' || style.transform==='none' || !bounds.width) continue;
      const x = new DOMMatrixReadOnly(style.transform).m41 - (bounds.left-p.left+detailCanvas.parentElement.scrollLeft);
      const sec = (editor.doc.viewport.start + x/bounds.width*(editor.doc.viewport.end-editor.doc.viewport.start)-t.startFrame)/t.sampleRate;
      if (!(ts.performanceTime>0 && Number.isFinite(ts.contextTime))) continue;
      const audible = ts.contextTime+(ms-ts.performanceTime)/1000-t.startAudioTime;
      if (audible>=.3 && audible<=2.5) trace.push({ms,sec,audible});
      if (audible>2.5) break;
    }
    const percentile = (a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
    if (trace.length<60) throw Error('Insufficient actual editor frames: '+trace.length);
    const errors = trace.map(f=>Math.abs(f.sec-f.audible));
    const gaps=[], increments=[], speedErrors=[];
    let stalled=0,maxStall=0;
    for(let i=1;i<trace.length;i++){
      const dt=(trace[i].ms-trace[i-1].ms)/1000,dx=trace[i].sec-trace[i-1].sec;
      gaps.push(dt);increments.push(dx);speedErrors.push(Math.abs(dx-dt));
      stalled=dx<=.00001?stalled+dt:0;maxStall=Math.max(maxStall,stalled);
    }
    report.waveEditor={frames:trace.length,span:trace.at(-1).audible-trace[0].audible,
      phaseP95:percentile(errors,.95),phaseMax:Math.max(...errors),
      frameGapP95:percentile(gaps,.95),frameGapMax:Math.max(...gaps),
      speedErrorP95:percentile(speedErrors,.95),maxStep:Math.max(...increments),
      minStep:Math.min(...increments),maxStall,outputLatency:ctx.outputLatency};
    console.log('WAVE_EDITOR_TRACE '+JSON.stringify(trace));
    // Provisional, explicit thresholds: do not call motion smooth merely because it advances.
    const m=report.waveEditor;
    if(m.span<1.8 || m.phaseP95>.05 || m.frameGapP95>.035 || m.speedErrorP95>.025 || m.maxStall>.065 || m.minStep<-.004)
      throw Error('Actual Wave Editor motion failed provisional acceptance: '+JSON.stringify(m));
  } finally {
    try { editor?.stopAudio(); await editor?.audioContext?.close(); } finally { detach(); host.remove(); }
  }
  report.pass = report.audioSeconds >= 1.5;
} catch (error) {
  report.error = String(error);
} finally {
  if (audio) await audio.close();
  __xenSelfTestReport(report);
}
