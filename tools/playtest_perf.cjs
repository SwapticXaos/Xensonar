'use strict';
/**
 * Autonomous XenSonar Playtest & Performance Telemetry Agent (Kapitel 6).
 *
 * Drives real interactive XenSonar musical sessions in Chromium via CDP (with COOP/COEP
 * headers matching the Desktop Chromium + C++20 Studio Engine shell) and measures objective
 * "feel" metrics:
 *  - rAF frame-time distribution (p50, p95, p99, max ms, counts >20ms / >33ms / >50ms / >100ms)
 *  - 5ms heartbeat main-thread stall detector (catches 25-49ms hitches below longtask)
 *  - PerformanceObserver('longtask') count & max ms
 *  - Input-to-paint (pointermove -> next rAF) latency (p50, p95, max ms)
 *  - AudioContext.currentTime monotonicity, clock ratio, and freeze detector
 *  - React Fiber commit count/sec (__REACT_DEVTOOLS_GLOBAL_HOOK__) & DOM mutations/sec
 *  - CDP Performance.getMetrics deltas: ScriptDuration, LayoutDuration, RecalcStyleDuration, TaskDuration
 *  - JS Heap usage (MB)
 *
 * Usage:
 *   node tools/playtest_perf.cjs [dist/XenSonar_PROBE.html|index.html] [--json out.json] [--baseline prev.json]
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
let targetArg = '';
let jsonOut = '';
let baselinePath = '';
let scenariosArg = 'all';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--json' && args[i + 1]) { jsonOut = args[++i]; continue; }
  if (args[i] === '--baseline' && args[i + 1]) { baselinePath = args[++i]; continue; }
  if (args[i] === '--scenarios' && args[i + 1]) { scenariosArg = args[++i]; continue; }
  if (!args[i].startsWith('--') && !targetArg) targetArg = args[i];
}

const targetHtml = path.resolve(targetArg || path.join(root, 'dist', 'XenSonar_PROBE.html'));
const chromeBin = process.env.CHROME_BIN
  || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome'
    : '/opt/ms-playwright/chromium-1255/chrome-linux64/chrome');

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json'
};

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const INIT_TELEMETRY_SCRIPT = `(() => {
  if (window.__playtest) return;
  const contexts = new Set();
  const OrigAC = window.AudioContext || window.webkitAudioContext;
  if (OrigAC) {
    const WrappedAC = function(...a) {
      const ctx = new OrigAC(...a);
      contexts.add(ctx);
      return ctx;
    };
    WrappedAC.prototype = OrigAC.prototype;
    Object.setPrototypeOf(WrappedAC, OrigAC);
    window.AudioContext = WrappedAC;
    if (window.webkitAudioContext) window.webkitAudioContext = WrappedAC;
  }
  const origConnect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(...a) {
    if (this && this.context && !(this.context instanceof OfflineAudioContext)) contexts.add(this.context);
    return origConnect.apply(this, a);
  };

  let reactCommits = 0;
  let active = null;
  function recordCommit(root) {
    reactCommits++;
    if (!active || !root || !root.current) return;
    const stack = [root.current];
    let guard = 0;
    while (stack.length && guard++ < 5000) {
      const f = stack.pop();
      if (!f) continue;
      const propsChanged = !f.alternate || f.memoizedProps !== f.alternate.memoizedProps;
      let hookChanged = false;
      if (f.alternate && f.memoizedState && f.alternate.memoizedState) {
        let a = f.memoizedState, b = f.alternate.memoizedState, lim = 64;
        while (a && b && lim-- > 0) {
          if (a.memoizedState !== b.memoizedState) { hookChanged = true; break; }
          a = a.next; b = b.next;
        }
      }
      if (typeof f.type === 'function' && (propsChanged || hookChanged)) {
        const nm = f.type.displayName || f.type.name || 'anon';
        active.commitByName[nm] = (active.commitByName[nm] || 0) + 1;
        if (!propsChanged && hookChanged) {
          active.stateOwnerByName[nm] = (active.stateOwnerByName[nm] || 0) + 1;
        }
      }
      if (f.child) stack.push(f.child);
      if (f.sibling) stack.push(f.sibling);
    }
  }
  if (!window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      renderers: new Map(),
      inject(renderer) { const id = this.renderers.size + 1; this.renderers.set(id, renderer); return id; },
      onCommitFiberRoot(_id, root) { recordCommit(root); },
      onCommitFiberUnmount() {}
    };
  } else if (typeof window.__REACT_DEVTOOLS_GLOBAL_HOOK__.onCommitFiberRoot === 'function') {
    const prev = window.__REACT_DEVTOOLS_GLOBAL_HOOK__.onCommitFiberRoot;
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__.onCommitFiberRoot = function(id, root, ...rest) { recordCommit(root); return prev.call(this, id, root, ...rest); };
  }
  let lastRafTs = 0;
  let pendingInputTs = null;
  let lastHeartbeat = performance.now();

  const onMove = () => { if (active) pendingInputTs = performance.now(); };
  window.addEventListener('pointermove', onMove, { capture: true, passive: true });
  window.addEventListener('mousemove', onMove, { capture: true, passive: true });

  const rafTick = (ts) => {
    if (active) {
      if (lastRafTs > 0) {
        const dt = ts - lastRafTs;
        if (dt >= 0 && dt < 10000) active.rafDts.push(dt);
      }
      if (pendingInputTs !== null) {
        const lat = performance.now() - pendingInputTs;
        if (lat >= 0 && lat < 5000) active.inputLats.push(lat);
        pendingInputTs = null;
      }
      const running = [...contexts].find(c => c.state === 'running');
      if (running) {
        const nowWall = performance.now();
        const ct = running.currentTime;
        if (active.audioLastWall > 0) {
          const dWall = nowWall - active.audioLastWall;
          const dAudio = ct - active.audioLastTime;
          if (dAudio < -0.001) active.audioBackwards++;
          if (dAudio > 0.0001) {
            active.audioLastAdvanceWall = nowWall;
          } else if (active.audioLastAdvanceWall > 0) {
            const freeze = nowWall - active.audioLastAdvanceWall;
            if (freeze > active.audioMaxFreezeMs) active.audioMaxFreezeMs = freeze;
            if (freeze > 250 && !active.audioFreezeCounted) {
              active.audioStalls++;
              active.audioFreezeCounted = true;
            }
          }
          if (dAudio > 0.0001) active.audioFreezeCounted = false;
        } else {
          active.audioStartWall = nowWall;
          active.audioStartTime = ct;
          active.audioLastAdvanceWall = nowWall;
        }
        active.audioLastWall = nowWall;
        active.audioLastTime = ct;
      }
    }
    lastRafTs = ts;
    requestAnimationFrame(rafTick);
  };
  requestAnimationFrame(rafTick);

  setInterval(() => {
    const now = performance.now();
    const gap = now - lastHeartbeat;
    lastHeartbeat = now;
    if (active && gap > 25) {
      active.heartbeatStalls.push(gap);
    }
  }, 5);

  try {
    const po = new PerformanceObserver((list) => {
      if (!active) return;
      for (const e of list.getEntries()) {
        active.longTasks.push(e.duration);
      }
    });
    po.observe({ type: 'longtask', buffered: false });
  } catch (_) {}

  let domMutCount = 0;
  let domObserver = null;
  const ensureDomObserver = () => {
    if (domObserver || !document.body) return;
    domObserver = new MutationObserver((records) => {
      if (active) domMutCount += records.length;
    });
    domObserver.observe(document.body, { childList: true, subtree: true, attributes: true });
  };

  function pct(arr, p) {
    if (!arr.length) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    const idx = Math.min(s.length - 1, Math.floor((p / 100) * s.length));
    return Number(s[idx].toFixed(2));
  }

  window.__playtest = {
    start(name) {
      ensureDomObserver();
      lastRafTs = 0;
      pendingInputTs = null;
      lastHeartbeat = performance.now();
      domMutCount = 0;
      active = {
        name,
        startWall: performance.now(),
        startCommits: reactCommits,
        commitByName: Object.create(null),
        stateOwnerByName: Object.create(null),
        rafDts: [],
        inputLats: [],
        heartbeatStalls: [],
        longTasks: [],
        audioStartWall: 0,
        audioStartTime: 0,
        audioLastWall: 0,
        audioLastTime: 0,
        audioLastAdvanceWall: 0,
        audioMaxFreezeMs: 0,
        audioStalls: 0,
        audioBackwards: 0,
        audioFreezeCounted: false
      };
    },
    stop() {
      if (!active) return null;
      const a = active;
      active = null;
      const durMs = Math.max(1, performance.now() - a.startWall);
      const durSec = durMs / 1000;
      const dts = a.rafDts;
      const lats = a.inputLats;
      const lts = a.longTasks;
      const hb = a.heartbeatStalls;
      const audioWallSec = (a.audioLastWall - a.audioStartWall) / 1000;
      const audioDelta = a.audioLastTime - a.audioStartTime;
      const topCommitters = Object.entries(a.commitByName)
        .sort((x, y) => y[1] - x[1])
        .slice(0, 6)
        .map(([k, v]) => k + ':' + v);
      const topStateOwners = Object.entries(a.stateOwnerByName)
        .sort((x, y) => y[1] - x[1])
        .slice(0, 8)
        .map(([k, v]) => k + ':' + v);
      return {
        name: a.name,
        durationMs: Math.round(durMs),
        frames: dts.length,
        fps: Number((dts.length / durSec).toFixed(1)),
        rafP50: pct(dts, 50),
        rafP95: pct(dts, 95),
        rafP99: pct(dts, 99),
        rafMax: dts.length ? Number(Math.max(...dts).toFixed(2)) : 0,
        over20ms: dts.filter(d => d > 20).length,
        over33ms: dts.filter(d => d > 33).length,
        over50ms: dts.filter(d => d > 50).length,
        over100ms: dts.filter(d => d > 100).length,
        heartbeatStallsOver25ms: hb.length,
        heartbeatMaxMs: hb.length ? Number(Math.max(...hb).toFixed(1)) : 0,
        longTaskCount: lts.length,
        longTaskTotalMs: Number(lts.reduce((s, v) => s + v, 0).toFixed(1)),
        longTaskMaxMs: lts.length ? Number(Math.max(...lts).toFixed(1)) : 0,
        inputSamples: lats.length,
        inputP50: pct(lats, 50),
        inputP95: pct(lats, 95),
        inputMax: lats.length ? Number(Math.max(...lats).toFixed(2)) : 0,
        reactCommits: reactCommits - a.startCommits,
        reactCommitsPerSec: Number(((reactCommits - a.startCommits) / durSec).toFixed(1)),
        topCommitters,
        topStateOwners,
        domMutationsPerSec: Number((domMutCount / durSec).toFixed(1)),
        audioClockRatio: audioWallSec > 0.2 ? Number((audioDelta / audioWallSec).toFixed(3)) : null,
        audioMaxFreezeMs: Number(a.audioMaxFreezeMs.toFixed(1)),
        audioStalls: a.audioStalls,
        audioBackwards: a.audioBackwards,
        crossOriginIsolated: Boolean(window.crossOriginIsolated),
        sharedArrayBuffer: typeof SharedArrayBuffer === 'function'
      };
    }
  };
})();`;

async function run() {
  if (!fs.existsSync(targetHtml)) {
    throw new Error(`Target HTML not found: ${targetHtml}. Run: node tools/build.cjs --probe`);
  }
  if (!fs.existsSync(chromeBin)) {
    throw new Error(`Chrome binary not found: ${chromeBin}`);
  }

  const srv = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    const fp = urlPath === '/' ? targetHtml : path.join(root, urlPath);
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
      const headers = {
        'Content-Type': mime[path.extname(fp)] || 'application/octet-stream',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp'
      };
      res.writeHead(200, headers);
      fs.createReadStream(fp).pipe(res);
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const cdpPort = 9400 + Math.floor(Math.random() * 400);
  const chrome = spawn(chromeBin, [
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    `--remote-debugging-port=${cdpPort}`,
    '--window-size=1440,960',
    'about:blank'
  ], { stdio: 'ignore' });

  const errors = [];
  let ws = null;
  try {
    let wsUrl = null;
    for (let i = 0; i < 120; i++) {
      await sleep(150);
      try {
        const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
        const page = list.find(t => t.type === 'page');
        if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
      } catch (_) {}
    }
    if (!wsUrl) throw new Error('Failed to connect to Chrome DevTools Protocol');

    ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
      }
      if (m.method === 'Runtime.exceptionThrown') {
        errors.push('EXCEPTION: ' + (m.params?.exceptionDetails?.text || '') + ' ' + (m.params?.exceptionDetails?.exception?.description || ''));
      }
      if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
        const msg = (m.params.args || []).map(a => a.value || a.description || '').join(' ');
        if (!/ResizeObserver loop/i.test(msg)) errors.push('CONSOLE: ' + msg);
      }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const cid = ++id;
      pending.set(cid, { res, rej });
      ws.send(JSON.stringify({ id: cid, method, params }));
    });
    const evalJS = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) {
        throw new Error((r.exceptionDetails.text || 'eval error') + ': ' + (r.exceptionDetails.exception?.description || ''));
      }
      return r.result?.value;
    };
    const getMetricsMap = async () => {
      const r = await send('Performance.getMetrics');
      const m = {};
      for (const item of (r.metrics || [])) m[item.name] = item.value;
      return m;
    };
    const mouse = (type, x, y, opts = {}) => send('Input.dispatchMouseEvent', Object.assign({
      type, x: Math.round(x), y: Math.round(y), button: opts.button || 'left', buttons: opts.buttons ?? (type === 'mousePressed' ? 1 : 0), clickCount: opts.clickCount || 1
    }, opts));
    const key = (type, code, keyChar) => send('Input.dispatchKeyEvent', {
      type, code, key: keyChar, text: type === 'keyDown' && keyChar.length === 1 ? keyChar : undefined
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Performance.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: INIT_TELEMETRY_SCRIPT });

    const navT0 = Date.now();
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/?xenMonitor=1` });

    // Wait for header & probe bridge
    for (let i = 0; i < 80; i++) {
      const ready = await evalJS(`Boolean([...document.querySelectorAll('header button')].some(b => /MATERIAL FORGE/i.test(b.innerText)))`).catch(() => false);
      if (ready) break;
      await sleep(200);
    }
    const bootMs = Date.now() - navT0;
    await sleep(600);

    // Power on audio
    const powered = await evalJS(`(() => {
      const btn = document.querySelector('button[aria-label="Power"]')
        || [...document.querySelectorAll('button')].find(b => /^Power$/i.test((b.getAttribute('aria-label') || b.innerText || '').trim()));
      if (!btn) return false;
      if (btn.getAttribute('aria-pressed') !== 'true') btn.click();
      return true;
    })()`);
    if (!powered) throw new Error('Power button not found');
    await sleep(2200);

    const enabledSet = scenariosArg === 'all'
      ? new Set(['live_gliss_avalanche', 'rhythm_bass_rfl', 'room_tour', 'forge_paint_play'])
      : new Set(scenariosArg.split(',').map(s => s.trim()).filter(Boolean));

    const results = [];

    async function measureScenario(name, fn) {
      const m0 = await getMetricsMap();
      const errStart = errors.length;
      await evalJS(`window.__playtest.start(${JSON.stringify(name)})`);
      await fn();
      const stats = await evalJS(`window.__playtest.stop()`);
      const m1 = await getMetricsMap();
      const durSec = Math.max(0.001, (stats.durationMs || 1000) / 1000);
      const dMs = (k) => Number((((m1[k] || 0) - (m0[k] || 0)) * 1000 / durSec).toFixed(1));
      const row = Object.assign(stats, {
        scriptMsPerSec: dMs('ScriptDuration'),
        layoutMsPerSec: dMs('LayoutDuration'),
        recalcStyleMsPerSec: dMs('RecalcStyleDuration'),
        taskMsPerSec: dMs('TaskDuration'),
        heapMB: Number(((m1.JSHeapUsedSize || 0) / (1024 * 1024)).toFixed(1)),
        newErrors: errors.length - errStart
      });
      results.push(row);
      return row;
    }

    async function getPlayAreaRect() {
      return evalJS(`(() => {
        const c = document.querySelector('canvas[data-xen-play-area]')
          || [...document.querySelectorAll('canvas')].sort((a,b) => (b.clientWidth*b.clientHeight)-(a.clientWidth*a.clientHeight))[0];
        if (!c) return null;
        const r = c.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      })()`);
    }

    async function clickRoom(regexSrc) {
      return evalJS(`(() => {
        const re = new RegExp(${JSON.stringify(regexSrc)}, 'i');
        const b = [...document.querySelectorAll('header button')].find(x => re.test(x.innerText));
        if (b) { b.click(); return true; }
        return false;
      })()`);
    }

    // 1. Live Room: fast glissandi + held keyboard Avalanche morph
    if (enabledSet.has('live_gliss_avalanche')) {
      const rect = await getPlayAreaRect();
      if (rect && rect.w > 100) {
        await measureScenario('live_gliss_avalanche', async () => {
          await key('keyDown', 'KeyA', 'a');
          const cx = rect.x + rect.w * 0.5;
          const cy = rect.y + rect.h * 0.5;
          await mouse('mousePressed', cx, cy, { buttons: 1 });
          const steps = 180; // ~3s at 60Hz mouse input
          for (let i = 0; i < steps; i++) {
            const t = i / steps;
            const px = rect.x + rect.w * (0.5 + 0.38 * Math.sin(t * Math.PI * 10));
            const py = rect.y + rect.h * (0.5 + 0.34 * Math.cos(t * Math.PI * 14));
            await mouse('mouseMoved', px, py, { buttons: 1 });
            await sleep(16);
          }
          await mouse('mouseReleased', cx, cy, { buttons: 0 });
          await key('keyUp', 'KeyA', 'a');
          await sleep(150);
        });
      }
    }

    // 2. Drum Machine + Bass + Root Follow Loop simultaneous playback & live sweep
    if (enabledSet.has('rhythm_bass_rfl')) {
      await evalJS(`(async () => {
        if (window.__xenProbe?.draw?.evalInBundle) {
          await window.__xenProbe.draw.evalInBundle(\`(async () => {
            if (typeof __NodalBallGrid !== 'undefined') {
              __NodalBallGrid.update({ drumActive: true, drumVolume: 0.7, bassActive: true, bassVolume: 0.6 });
            }
            if (typeof __XenMultitrackInbox !== 'undefined' && typeof ri === 'function') {
              const sr = 48000, n = sr * 2, L = new Float32Array(n);
              for (let i = 0; i < n; i++) {
                const t = i / sr;
                L[i] = 0.35 * (Math.sin(2 * Math.PI * 220 * t) + 0.45 * Math.sin(2 * Math.PI * 330 * t));
              }
              const d = await __XenMultitrackInbox.send({ channels: [L, L], sampleRate: sr, name: 'playtest-rfl', origin: 'probe', bpm: 120, bars: 1, enqueue: false });
              if (d?.entry?.id) {
                ri('rootFollowBankMembership', { entryId: d.entry.id, enabled: true, activate: true });
                __NodalBallGrid.update({ rootFollowLoopActive: true, rootFollowLoopId: d.entry.id });
              }
            }
          })()\`);
        }
      })()`);
      await sleep(300);
      const rect = await getPlayAreaRect();
      await measureScenario('rhythm_bass_rfl', async () => {
        const steps = 160;
        for (let i = 0; i < steps; i++) {
          if (rect && rect.w > 100) {
            const t = i / steps;
            const px = rect.x + rect.w * (0.2 + 0.6 * ((t * 3) % 1));
            const py = rect.y + rect.h * (0.25 + 0.5 * Math.sin(t * Math.PI * 6) * 0.5 + 0.25);
            await mouse('mouseMoved', px, py, { buttons: 0 });
          }
          if (i === 40) { await key('keyDown', 'Digit2', '2'); await key('keyUp', 'Digit2', '2'); }
          if (i === 90) { await key('keyDown', 'Digit5', '5'); await key('keyUp', 'Digit5', '5'); }
          if (i === 130) { await key('keyDown', 'KeyY', 'y'); await key('keyUp', 'KeyY', 'y'); }
          await sleep(18);
        }
      });
    }

    // 3. Room Tour: switch across all 5 rooms and back while audio is running
    if (enabledSet.has('room_tour')) {
      await measureScenario('room_tour', async () => {
        for (const roomRe of ['MATERIAL FORGE', 'NODAL CENTER', 'PSY LAB', 'MULTITRACK', 'LIVE ROOM']) {
          await clickRoom(roomRe);
          await sleep(550);
          const isolated = await evalJS(`document.body.innerText.includes('Room error isolated')`);
          if (isolated) errors.push(`Room error isolated in ${roomRe}`);
        }
      });
    }

    // 4. Spectral Forge Painting, Morph Dragging & Live Preview Playback
    if (enabledSet.has('forge_paint_play')) {
      await clickRoom('MATERIAL FORGE');
      await sleep(900);
      const hitRect = await evalJS(`(async () => {
        for (let i = 0; i < 40; i++) {
          const carrier = document.querySelector('canvas[data-forge-carrier-canvas="true"]');
          if (carrier) {
            const hit = carrier.parentElement?.querySelector('div.absolute.inset-0') || carrier;
            const r = hit.getBoundingClientRect();
            if (r.width > 100 && r.height > 80) return { x: r.left, y: r.top, w: r.width, h: r.height };
          }
          const sfBtn = [...document.querySelectorAll('button')].find(b => /Spectral\\s*Forge/i.test(b.innerText) && b.offsetParent !== null);
          if (sfBtn) sfBtn.click();
          await new Promise(r => setTimeout(r, 150));
        }
        return null;
      })()`);
      if (hitRect && hitRect.w > 100) {
        await measureScenario('forge_paint_play', async () => {
          // 3 rapid freehand strokes across the Spectral Forge carrier canvas
          for (let stroke = 0; stroke < 3; stroke++) {
            const yBase = 0.25 + stroke * 0.22;
            const sx = hitRect.x + hitRect.w * 0.12;
            const sy = hitRect.y + hitRect.h * yBase;
            await mouse('mousePressed', sx, sy, { buttons: 1 });
            for (let k = 1; k <= 45; k++) {
              const f = k / 45;
              const px = hitRect.x + hitRect.w * (0.12 + 0.76 * f);
              const py = hitRect.y + hitRect.h * (yBase + 0.12 * Math.sin(f * Math.PI * 4 + stroke));
              await mouse('mouseMoved', px, py, { buttons: 1 });
              await sleep(16);
            }
            await mouse('mouseReleased', hitRect.x + hitRect.w * 0.88, sy, { buttons: 0 });
            await sleep(80);
          }
          // Start preview playback and sweep pointer (hover + cursor tracking under playback)
          await evalJS(`(() => {
            const btn = document.querySelector('button[data-xensonar-spectralforge-render-fill-button="true"]');
            if (btn) btn.click();
          })()`);
          for (let k = 0; k < 70; k++) {
            const f = k / 70;
            const px = hitRect.x + hitRect.w * (0.15 + 0.7 * f);
            const py = hitRect.y + hitRect.h * (0.5 + 0.25 * Math.cos(f * Math.PI * 6));
            await mouse('mouseMoved', px, py, { buttons: 0 });
            await sleep(16);
          }
        });
      }
    }

    const summary = {
      target: path.relative(root, targetHtml),
      timestamp: new Date().toISOString(),
      bootMs,
      totalErrors: errors.length,
      errors: errors.slice(0, 20),
      scenarios: results
    };

    if (jsonOut) {
      fs.mkdirSync(path.dirname(path.resolve(jsonOut)), { recursive: true });
      fs.writeFileSync(jsonOut, JSON.stringify(summary, null, 2));
    }

    // Compact human-readable table
    console.log(`\n=== XenSonar Autonomous Playtest Benchmark (${summary.target}, boot=${bootMs}ms, errors=${errors.length}) ===`);
    console.log(
      'Scenario'.padEnd(22),
      'FPS'.padStart(6),
      'p50'.padStart(6),
      'p95'.padStart(6),
      'p99'.padStart(6),
      'max'.padStart(7),
      '>33m'.padStart(5),
      '>50m'.padStart(5),
      'LT#'.padStart(4),
      'inP95'.padStart(6),
      'React/s'.padStart(8),
      'Lay/s'.padStart(6),
      'Sty/s'.padStart(6),
      'Scr/s'.padStart(6),
      'AudClk'.padStart(7),
      'HeapMB'.padStart(7)
    );
    for (const s of results) {
      console.log(
        s.name.padEnd(22),
        String(s.fps).padStart(6),
        String(s.rafP50).padStart(6),
        String(s.rafP95).padStart(6),
        String(s.rafP99).padStart(6),
        String(s.rafMax).padStart(7),
        String(s.over33ms).padStart(5),
        String(s.over50ms).padStart(5),
        String(s.longTaskCount).padStart(4),
        String(s.inputP95).padStart(6),
        String(s.reactCommitsPerSec).padStart(8),
        String(s.layoutMsPerSec).padStart(6),
        String(s.recalcStyleMsPerSec).padStart(6),
        String(s.scriptMsPerSec).padStart(6),
        String(s.audioClockRatio ?? 'n/a').padStart(7),
        String(s.heapMB).padStart(7)
      );
    }

    if (baselinePath && fs.existsSync(baselinePath)) {
      const base = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
      const baseMap = new Map((base.scenarios || []).map(x => [x.name, x]));
      console.log('\n=== Differential vs Baseline ===');
      for (const s of results) {
        const b = baseMap.get(s.name);
        if (!b) continue;
        const pctDiff = (cur, old) => old > 0 ? `${(((cur - old) / old) * 100).toFixed(1)}%` : 'n/a';
        console.log(
          `${s.name.padEnd(22)} p95:${b.rafP95}->${s.rafP95}ms (${pctDiff(s.rafP95, b.rafP95)})  max:${b.rafMax}->${s.rafMax}ms  `
          + `Script:${b.scriptMsPerSec}->${s.scriptMsPerSec}ms/s (${pctDiff(s.scriptMsPerSec, b.scriptMsPerSec)})  `
          + `Layout:${b.layoutMsPerSec}->${s.layoutMsPerSec}ms/s  React:${b.reactCommitsPerSec}->${s.reactCommitsPerSec}/s`
        );
      }
    }

    if (errors.length) {
      console.log('\nErrors:', errors.slice(0, 10));
    }
  } finally {
    try { ws?.close(); } catch (_) {}
    try { chrome.kill('SIGKILL'); } catch (_) {}
    try { srv.close(); } catch (_) {}
  }
}

run().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
