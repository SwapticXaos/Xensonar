'use strict';
/* NATIVE-GRAPH-01 room probe: the real app in Chromium with the native audio shim installed, as in the desktop shell
   with the sound engine "Native". The transport records each context's command batches with the frame they were sent
   at (the clock is simulated from performance.now) instead of sending them to the shell. It visits every room, switches
   Power on and plays a few keys, then reports
     - page errors and console errors (a gap in the shim's API shows up here),
     - what the shim refused (NotSupportedError: worklets, media streams, ScriptProcessor),
     - per context: commands, node types used,
   and renders each recorded session with xg_render (native/graph) to check it parses without warnings and sounds.
   Usage: node room_probe.cjs <xg_render> [dist/XenSonar_PROBE.html] [workdir]  (build the probe first:
          python3 tools/build.py --probe) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const XG = process.argv[2], HTML = path.resolve(process.argv[3] || path.join(__dirname, '../../dist/XenSonar_PROBE.html'));
const WORK = process.argv[4] || fs.mkdtempSync('/tmp/xg-rooms-');
const SHIM = fs.readFileSync(path.join(__dirname, '../../native/desktop/Resources/native_audio_shim.js'), 'utf8');
const ROOMS = ['LIVE ROOM', 'MATERIAL FORGE', 'NODAL CENTER', 'PSY LAB', 'MULTITRACK'];

const TRANSPORT = `(() => {
  const t0 = performance.now(), ctxs = new Map();
  const frames = (c) => c.running ? c.base + Math.floor((performance.now() - c.since) * c.sr / 1000 / 128) * 128 : c.base;
  window.__xenProbeNative = { ctxs, refused: [] };
  window.__xenNativeAudioTransport = {
    open(cid, o) { const sr = o.sampleRate || 48000; ctxs.set(cid, { sr, running: false, base: 0, since: 0, batches: [], types: {} }); return { sampleRate: sr, worklets: true }; },
    post(cid, text) { const c = ctxs.get(cid); if (!c) return; const cmds = JSON.parse(text);
      for (const x of cmds) if (x[0] === 'create') c.types[x[2]] = (c.types[x[2]] || 0) + 1;
      c.batches.push([frames(c), cmds]); },
    upload(cid, id, sr, len, chans) { const c = ctxs.get(cid); if (!c) return;
      // sample data is not kept (size); the renderer gets a buffer of the right shape filled with a quiet tone
      c.batches.push([frames(c), [['buffer', id, sr, len, []]]]); c.types.__buffers = (c.types.__buffers || 0) + 1; },
    resume(cid) { const c = ctxs.get(cid); if (c && !c.running) { c.running = true; c.since = performance.now(); } },
    suspend(cid) { const c = ctxs.get(cid); if (c && c.running) { c.base = frames(c); c.running = false; } },
    close(cid) { const c = ctxs.get(cid); if (c) { c.base = frames(c); c.running = false; c.closed = true; } },
  };
  setInterval(() => {
    const ev = [];
    for (const [cid, c] of ctxs) ev.push({ ctx: cid, type: 'clock', frames: frames(c), running: c.running });
    window.__xenNativeAudioShim?.dispatch(ev);
  }, 10);
})();`;

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  const errors = [], consoleErrors = [], refused = new Map();
  page.on('pageerror', (e) => {
    const m = String(e.message);
    if (/not available in the native engine/.test(m)) refused.set(m, (refused.get(m) || 0) + 1); else errors.push(m.slice(0, 300));
  });
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const t = m.text();
    if (/not available in the native engine/.test(t)) { const k = t.match(/(\w+) is not available/)?.[1] || t.slice(0, 80); refused.set(k, (refused.get(k) || 0) + 1); }
    else if (m.type() === 'error') consoleErrors.push(t.slice(0, 300));
  });
  await page.addInitScript(TRANSPORT);
  await page.addInitScript(SHIM);
  await page.goto('file://' + HTML);
  await page.waitForTimeout(4000);
  const installed = await page.evaluate(() => typeof AudioContext === 'function' && new AudioContext() instanceof window.__xenNativeAudioShim.NativeAudioContext);
  const go = async (name) => page.evaluate((n) => { const x = [...document.querySelectorAll('header button')].find((e) => e.innerText.replace(/\s+/g, ' ').includes(n) && e.offsetParent); if (x) x.click(); return !!x; }, name);
  const visited = {};
  for (const room of ROOMS) {
    const before = errors.length;
    visited[room] = await go(room);
    await page.waitForTimeout(2000);
    const power = page.getByRole('button', { name: /^(Power|Have you tried turning it off and on again\?)$/ }).first();
    if (await power.count() && await power.isVisible().catch(() => false)) { await power.click().catch(() => {}); await page.waitForTimeout(1500); }
    await page.mouse.click(720, 520).catch(() => {});
    for (const k of ['a', 's', 'd', 'f', 'g', 'h', 'j']) { await page.keyboard.down(k); await page.waitForTimeout(120); await page.keyboard.up(k); }
    await page.waitForTimeout(1500);
    visited[room] = { found: visited[room], newErrors: errors.length - before };
  }
  const data = await page.evaluate(() => [...window.__xenProbeNative.ctxs].map(([cid, c]) => ({ cid, sr: c.sr, frames: c.running ? 0 : c.base, batches: c.batches, types: c.types, running: c.running })));
  await b.close();

  const report = { installed, visited, errors: [...new Set(errors)].slice(0, 30), consoleErrors: [...new Set(consoleErrors)].slice(0, 15), refused: Object.fromEntries(refused), contexts: [] };
  for (const c of data) {
    const n = c.batches.reduce((s, x) => s + x[1].length, 0);
    const entry = { cid: c.cid, sampleRate: c.sr, commands: n, types: c.types };
    if (n && XG) {
      const last = c.batches.length ? c.batches[c.batches.length - 1][0] : 0;
      const length = Math.min(Math.max(last + c.sr * 2, c.sr), c.sr * 120);
      const json = path.join(WORK, `ctx${c.cid}.json`), out = path.join(WORK, `ctx${c.cid}.f32`);
      fs.writeFileSync(json, JSON.stringify({ sampleRate: c.sr, channels: 2, length, batches: c.batches }));
      const r = spawnSync(XG, [json, out], { encoding: 'utf8' });
      entry.render = (r.status === 0 ? [] : ['FAILED exit ' + r.status + ' ' + (r.signal || '')]).concat((r.stderr || '').trim().split('\n').slice(-6));
      if (fs.existsSync(out)) {
        const f = new Float32Array(fs.readFileSync(out).buffer.slice(0));
        let peak = 0, nan = 0; for (const x of f) { if (!Number.isFinite(x)) nan++; else peak = Math.max(peak, Math.abs(x)); }
        entry.peak = +peak.toFixed(4); entry.nonFinite = nan; entry.seconds = +(f.length / 2 / c.sr).toFixed(1);
      }
    }
    report.contexts.push(entry);
  }
  console.log(JSON.stringify(report, null, 1));
  fs.writeFileSync(path.join(WORK, 'report.json'), JSON.stringify(report, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
