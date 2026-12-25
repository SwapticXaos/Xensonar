// Run against a dedicated Chromium CDP instance on the physical Linux machine.
// The folder must contain freshly built A.html/B.html and fixture_220Hz_4sec.wav.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
const folder = path.resolve(process.argv[2]);
const origin = process.env.XENSONAR_TEST_CDP || 'http://127.0.0.1:9233';
const info = await (await fetch(origin + '/json/version')).json();
const ws = new WebSocket(info.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text); });
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, m => m.error ? reject(m.error) : resolve(m.result)); ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })); });
const delay = ms => new Promise(r => setTimeout(r, ms));
const audioEnv = { ...process.env, XDG_RUNTIME_DIR: '/run/user/1000' };
const pulseInputs = () => JSON.parse(execFileSync('pactl', ['-f', 'json', 'list', 'sink-inputs'], { env: audioEnv, encoding: 'utf8' }));
const dump = () => JSON.parse(execFileSync('pw-dump', { env: audioEnv, encoding: 'utf8' }));
const reports = [];
const waveStress = process.env.XENSONAR_STRESS_WAVES === '1';
// Only clean our earlier probes in the dedicated test instance.
for (const t of (await send('Target.getTargets')).targetInfos) if (t.url.startsWith('file://' + folder + '/')) await send('Target.closeTarget', { targetId: t.targetId });
for (const preset of ['tape_halo', 'dust_pulse']) for (const label of ['A', 'B']) {
 const context = await send('Target.createBrowserContext');
 const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId: context.browserContextId });
 const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
 const call = (method, params = {}) => send(method, params, sessionId);
 const ev = async expression => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
 let recorders = [];
 try {
  await call('Page.enable'); await call('Runtime.enable');
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const Original=window.AudioContext;window.__testContexts=[];window.AudioContext=class extends Original{constructor(...a){super(...a);window.__testContexts.push(this)}}})()` });
  await call('Page.navigate', { url: 'file://' + path.join(folder, label + '.html') });
  await delay(1300);
  await ev(`[...document.querySelectorAll('button')].find(b=>b.innerText==='Power').click()`);
  await delay(1200);
  await ev(`(()=>{for(const s of document.querySelectorAll('select'))if([...s.options].some(o=>o.value==='tape_halo')){s.value=${JSON.stringify(preset)};s.dispatchEvent(new Event('change',{bubbles:true}))}})()`);
  await ev(`[...document.querySelectorAll('button')].find(b=>b.title.startsWith('Materialspur verwalten:')).click()`);
  await delay(100);
  const doc = await call('DOM.getDocument');
  const file = await call('DOM.querySelector', { nodeId: doc.root.nodeId, selector: 'input[accept="audio/*"]' });
  await call('DOM.setFileInputFiles', { nodeId: file.nodeId, files: [path.join(folder, 'fixture_220Hz_4sec.wav')] });
  await delay(1000);
  await ev(`[...document.querySelectorAll('button')].find(b=>b.innerText==='an Root Follow Loop senden').click()`);
  await delay(300);
  await ev(`[...document.querySelectorAll('button')].find(b=>b.title.startsWith('Root Follow Loop verwalten:')).click()`);
  await delay(100);
  const config = await ev(`({header:document.body.innerText.slice(0,410),checks:[...document.querySelectorAll('label')].filter(l=>l.innerText==='Materialspur Aktiv'||l.innerText==='Root Follow Loop Aktiv').map(l=>({label:l.innerText,checked:l.querySelector('input').checked})),wavePresets:[...document.querySelectorAll('select')].filter(s=>[...s.options].some(o=>o.value==='tape_halo')).map(s=>s.value),contexts:window.__testContexts.map(c=>({state:c.state,sampleRate:c.sampleRate})),c11:document.body.innerText.slice(-750)})`);
  if (config.checks.length !== 2 || config.checks.some(c => !c.checked) || config.wavePresets.some(p => p !== preset)) throw new Error('invalid setup ' + JSON.stringify(config));
  await ev(`(()=>{for(const b of document.querySelectorAll('[data-hotkey-scope="material-loop-manager"] button[aria-label="Fenster schließen"]'))b.click();document.activeElement?.blur();document.body.tabIndex=-1;document.body.focus()})()`);
  await delay(200);
  const routeBefore = await ev(`window.__XENSONAR_ENTROPHON_ROUTE__`);
  const processIds = new Set((await send('SystemInfo.getProcessInfo')).processInfo.map(p => String(p.id)));
  const nodes = dump().filter(x => x.type === 'PipeWire:Interface:Node' && x.info?.props?.['application.name'] === 'Chromium' && x.info?.props?.['media.class'] === 'Stream/Output/Audio' && processIds.has(String(x.info.props['application.process.id'])));
  if (nodes.length < 1 || nodes.length > 2) throw new Error('unexpected new Chromium audio nodes: ' + nodes.length);
  let recorderError = '';
  const streams = nodes.map((node, index) => {
   const wav = path.join(folder, `${label}_${preset}_external_${index}.wav`);
   const raw = wav + '.raw';
   const pulse = pulseInputs().find(p => Number(p.properties['object.serial']) === node.info.props['object.serial']);
   if (!pulse) throw new Error('missing Pulse sink-input for tested Chromium stream');
   const fd = fs.openSync(raw, 'w');
   const recorder = spawn('parec', ['--monitor-stream=' + pulse.index, '--device=@DEFAULT_MONITOR@', '--rate=48000', '--channels=2', '--format=s16le', '--raw', '--latency-msec=20'], { env: audioEnv, stdio: ['ignore', fd, 'pipe'] });
   fs.closeSync(fd);
   recorder.stderr.on('data', b => recorderError += b.toString()); recorders.push(recorder);
   return { wav, raw, pulseIndex: pulse.index, audioNode: { id: node.id, serial: node.info.props['object.serial'], latency: node.info.props['node.latency'] } };
  });
  const captureStart = performance.now();
  await delay(400);
  const links = dump().filter(x => x.type === 'PipeWire:Interface:Link').map(x => x.info).filter(x => nodes.some(n => x['output-node-id'] === n.id || x['input-node-id'] === n.id));
  await delay(1500); // foundation alone, outside the internal recorder
  const gestureStart = performance.now(); let keyEvents = 0;
  for (let chord = 0; chord < 55; chord++) {
   for (const k of ['1', '3', '5']) { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: 'Digit' + k, windowsVirtualKeyCode: k.charCodeAt(0) }); keyEvents++; }
   if (waveStress) { await call('Input.dispatchKeyEvent', {type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});keyEvents++; }
   await delay(12);
   for (const k of ['1', '3', '5']) { await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: 'Digit' + k, windowsVirtualKeyCode: k.charCodeAt(0) }); keyEvents++; }
   if (waveStress) { await call('Input.dispatchKeyEvent', {type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});keyEvents++; }
   await delay(48);
  }
  const gestureMs = performance.now() - gestureStart;
  await delay(1600);
  await Promise.all(recorders.map(recorder => new Promise(r => { recorder.once('exit', r); recorder.kill('SIGINT'); }))); recorders = [];
  const captureMs = performance.now() - captureStart;
  for (const stream of streams) {
   const pcm = fs.readFileSync(stream.raw); const header = Buffer.alloc(44);
   header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);header.writeUInt32LE(48000,24);header.writeUInt32LE(192000,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
   fs.writeFileSync(stream.wav, Buffer.concat([header,pcm]));fs.unlinkSync(stream.raw);stream.seconds=pcm.length/192000;
   stream.timebaseValid = Math.abs(stream.seconds-captureMs/1000) <= 0.35;
  }
  const primary = streams.filter(s => s.timebaseValid);
  const after = await ev(`({route:window.__XENSONAR_ENTROPHON_ROUTE__,keyboard:window.__XENSONAR_WAVE_STARTER_KEYBOARD_EVENT_ADMISSION__,contexts:window.__testContexts.map(c=>({state:c.state,now:c.currentTime})),c11:document.body.innerText.slice(-1100),status:document.body.innerText.match(/Transienten[^\\n]*/g)})`);
  if (!(after.route?.submitted > (routeBefore?.submitted || 0))) throw new Error('keyboard did not submit Entrophon attacks '+JSON.stringify(after));
  reports.push({ label, preset, config, routeBefore, captureMs, captureQualified: primary.length === 1, primaryWav: primary[0]?.wav, discardedDecodeStreams: streams.filter(s => !s.timebaseValid).map(s=>s.wav), streams: streams.map(s => ({...s, bytes: fs.statSync(s.wav).size})), links, keyEvents, gestureMs, recorderError, after });
  console.log(label, preset, reports.at(-1).streams.map(s => s.bytes), 'bytes', Math.round(gestureMs), 'ms');
 } finally { for (const recorder of recorders) recorder.kill('SIGINT'); await send('Target.disposeBrowserContext', { browserContextId: context.browserContextId }); }
 fs.writeFileSync(path.join(folder, 'physical-ab-runtime.json'), JSON.stringify({ browser: info.Browser, pipeWireExternalCapture: true, physicalSpeakerLoopback: false, waveStress, captureMethod: 'parec monitor-stream at existing physical output sink', errors, reports }, null, 2));
 await delay(2500);
}
ws.close();
