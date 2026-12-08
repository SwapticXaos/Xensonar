#!/usr/bin/env node
/* Renders every scene in Chromium's OfflineAudioContext and in the native graph (shim record transport ->
   xg_render) and compares them sample by sample. Usage: node run_ab.js <xg_render> [workdir] [filter] */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const XG = process.argv[2], WORK = process.argv[3] || fs.mkdtempSync('/tmp/xg-ab-'), FILTER = process.argv[4] || '';
const HERE = __dirname, SHIM = path.join(HERE, '../../native/desktop/Resources/native_audio_shim.js');
const SR = 48000, CH = 2, SECONDS = 1, GATE_DB = -90, SCENE_TIMEOUT_MS = 60000;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.error('page:', m.text()); });
  // a secure context (AudioWorklet needs one): a blank page from a loopback server
  const server = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><title>ab</title>'); });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.addScriptTag({ content: fs.readFileSync(SHIM, 'utf8') });
  await page.addScriptTag({ content: fs.readFileSync(path.join(HERE, 'scenes.js'), 'utf8') });
  // scenes use the plain API: AudioWorkletNode picks the shim's node for a shim context (install() does this in the app)
  await page.evaluate(() => {
    const RealW = window.AudioWorkletNode, shim = window.__xenNativeAudioShim;
    shim.trackWebAssembly();
    window.AudioWorkletNode = function AudioWorkletNode(ctx, name, o) {
      return ctx instanceof shim.NativeAudioContext ? ctx._track(new shim.NativeAudioWorkletNode(ctx, name, o || {})) : new RealW(ctx, name, o);
    };
  });
  const scenes = await page.evaluate(() => window.__abScenes.map((s) => [s[0], s[2] ?? null]));
  let failed = 0;
  const rows = [];
  for (const [name, sceneGate] of scenes) {
    const gate = sceneGate ?? GATE_DB;
    if (FILTER && !name.includes(FILTER)) continue;
    console.log(`…  ${name}`);
    // a scene that never resolves (a worklet module that does not load, a render that does not end) fails, not hangs
    let timer;
    const res = await Promise.race([new Promise((ok) => { timer = setTimeout(() => ok(null), SCENE_TIMEOUT_MS); }), page.evaluate(async ({ name, SR, CH, SECONDS }) => {
      const build = window.__abScenes.find((s) => s[0] === name)[1];
      const len = SR * SECONDS;
      const off = new OfflineAudioContext(CH, len, SR);
      await build(off);
      const buf = await off.startRendering();
      const ref = new Float32Array(len * CH);
      for (let c = 0; c < CH; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) ref[i * CH + c] = d[i]; }
      const shim = window.__xenNativeAudioShim, tr = shim.createRecordTransport();
      const ctx = new shim.NativeAudioContext({ sampleRate: SR }, tr);
      await build(ctx);
      ctx._flush();
      const bytes = new Uint8Array(ref.buffer); let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return { ref: btoa(bin), log: JSON.stringify({ sampleRate: SR, channels: CH, length: len, commands: tr.log }) };
    }, { name, SR, CH, SECONDS })]);
    clearTimeout(timer);
    if (!res) { console.error(name, `Chromium did not finish within ${SCENE_TIMEOUT_MS / 1000} s`); failed++; rows.push(`FAIL  ${name.padEnd(28)} timeout`); continue; }
    const refPath = path.join(WORK, name + '.ref.f32'), logPath = path.join(WORK, name + '.json'), outPath = path.join(WORK, name + '.xg.f32');
    fs.writeFileSync(refPath, Buffer.from(res.ref, 'base64'));
    fs.writeFileSync(logPath, res.log);
    try { execFileSync(XG, [logPath, outPath], { stdio: ['ignore', 'ignore', 'pipe'], timeout: SCENE_TIMEOUT_MS }); } catch (e) { console.error(name, 'xg_render failed', e.stderr?.toString()); failed++; continue; }
    const a = new Float32Array(fs.readFileSync(refPath).buffer.slice(0)), b = new Float32Array(fs.readFileSync(outPath).buffer.slice(0));
    let max = 0, at = -1, peak = 0;
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - (b[i] ?? 0)); if (d > max) { max = d; at = i; } peak = Math.max(peak, Math.abs(a[i])); }
    const db = max > 0 ? 20 * Math.log10(max) : -Infinity;
    const ok = db < gate && b.length === a.length;
    if (!ok) failed++;
    rows.push(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(28)} diff ${db.toFixed(1).padStart(7)} dBFS  peak ${peak.toFixed(3)}  ${gate !== GATE_DB ? `(gate ${gate}) ` : ''}${ok ? '' : `at frame ${Math.floor(at / CH)} ch ${at % CH}: ref ${a[at]} xg ${b[at]}`}`);
    console.log(rows[rows.length - 1]);
  }
  await browser.close();
  server.close();
  console.log(`\n${rows.length - failed} passed, ${failed} failed (gate ${GATE_DB} dBFS) · files in ${WORK}`);
  process.exit(failed ? 1 : 0);
})();
