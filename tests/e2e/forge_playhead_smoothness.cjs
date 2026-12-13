'use strict';
// FORGE-PLAYHEAD-01 (real app, Spectral Forge): verifies in headless Chrome that BOTH the upper
// Spectral Forge overlay playhead AND the lower Navigator playhead advance smoothly frame-by-frame
// during playback with zero ResizeObserver churn, and that paused Navigator seek updates both immediately.
// Usage: node tests/e2e/forge_playhead_smoothness.cjs [index.html]
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..', '..');
const targetHtml = path.resolve(process.argv[2] || path.join(root, 'index.html'));
const chromeBin = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

const srv = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const fp = urlPath === '/' ? targetHtml : path.join(root, urlPath);
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  } else {
    res.writeHead(404);
    res.end();
  }
});

async function main() {
  if (!fs.existsSync(chromeBin)) {
    console.log('SKIP: Chrome binary not found at', chromeBin);
    return;
  }
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const cdpPort = 9300 + Math.floor(Math.random() * 200);
  const chrome = spawn(chromeBin, [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    '--autoplay-policy=no-user-gesture-required',
    `--remote-debugging-port=${cdpPort}`,
    '--window-size=1440,960',
    'about:blank'
  ], { stdio: 'ignore' });
  try {
    let wsUrl = null;
    for (let i = 0; i < 160; i++) { // up to 24 s: Chrome starts slowly on a loaded CI runner
      await new Promise(r => setTimeout(r, 150));
      try {
        const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
        const page = list.find(t => t.type === 'page');
        if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
      } catch {}
    }
    assert.ok(wsUrl, 'Connected to Chrome DevTools Protocol');
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    const errors = [];
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
      }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params?.exceptionDetails?.text || 'exception');
      if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
        errors.push('CONSOLE: ' + (m.params.args || []).map(a => a.value || a.description || '').join(' '));
      }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const cid = ++id;
      pending.set(cid, { res, rej });
      ws.send(JSON.stringify({ id: cid, method, params }));
    });
    const evalJS = async expr => {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
      return r.result?.value;
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__roCount = 0;
        const _RO = window.ResizeObserver;
        window.ResizeObserver = function(...a) { window.__roCount++; return new _RO(...a); };
        window.ResizeObserver.prototype = _RO.prototype;
      `
    });
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
    await new Promise(r => setTimeout(r, 1800));
    // CI machines boot slower: wait for the header instead of trusting the fixed delay
    for (let i = 0; i < 40; i++) {
      const ok = await evalJS(`[...document.querySelectorAll('header button')].some(x => /MATERIAL FORGE/i.test(x.innerText))`).catch(() => false);
      if (ok === true || ok?.result?.value === true) break;
      await new Promise(r => setTimeout(r, 250));
    }

    await evalJS(`(() => {
      const b = [...document.querySelectorAll('header button')].find(x => /MATERIAL FORGE/i.test(x.innerText));
      if (!b) throw new Error('MATERIAL FORGE button not found');
      b.click();
    })()`);

    await new Promise(r => setTimeout(r, 1200));

    const result = await evalJS(`(async () => {
      let carrier = null, hitDiv = null, rect = null;
      for (let i = 0; i < 80; i++) {
        carrier = document.querySelector('canvas[data-forge-carrier-canvas="true"]');
        if (carrier) {
          hitDiv = carrier.parentElement?.querySelector('div.absolute.inset-0');
          rect = hitDiv?.getBoundingClientRect();
          if (rect && rect.width > 100 && rect.height > 100 && document.querySelector('button[data-xensonar-spectralforge-render-fill-button="true"]')) break;
        }
        const sfBtn = [...document.querySelectorAll('button')].find(b => /Spectral\\s*Forge/i.test(b.innerText) && b.offsetParent !== null);
        if (sfBtn) sfBtn.click();
        await new Promise(r => setTimeout(r, 150));
      }
      if (!carrier || !rect || rect.width <= 100) throw new Error('Carrier canvas not ready');
      await new Promise(r => setTimeout(r, 300));
      const container = carrier.parentElement;
      const canvases = [...container.querySelectorAll('canvas:not([data-forge-cursor-sprite])')];
      const overlay = canvases[canvases.length - 1];
      rect = hitDiv.getBoundingClientRect();

      hitDiv.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: rect.left + rect.width * 0.15, clientY: rect.top + rect.height * 0.45 }));
      for (let i = 1; i <= 14; i++) {
        hitDiv.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, button: 0, clientX: rect.left + rect.width * (0.15 + 0.65 * i / 14), clientY: rect.top + rect.height * 0.45 }));
      }
      hitDiv.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0, clientX: rect.left + rect.width * 0.8, clientY: rect.top + rect.height * 0.45 }));
      await new Promise(r => setTimeout(r, 350));

      const playBtn = document.querySelector('button[data-xensonar-spectralforge-render-fill-button="true"]');
      if (!playBtn) throw new Error('Main Forge play button not found');
      playBtn.click();

      let started = false;
      for (let i = 0; i < 80; i++) {
        await new Promise(r => setTimeout(r, 100));
        if (playBtn.getAttribute('aria-label') === 'Pause figure preview') { started = true; break; }
      }
      if (!started) throw new Error('Playback did not start (aria=' + playBtn.getAttribute('aria-label') + ', title=' + playBtn.title + ')');

      const navWrap = document.querySelector('[data-forge-navigator="full-drawing"]');
      const navCanvas = navWrap.querySelector('canvas');
      function findGreenX(cv) {
        if (!cv || !cv.width || !cv.height) return -1;
        const ctx = cv.getContext('2d');
        const midY = Math.floor(cv.height * 0.5);
        const row = ctx.getImageData(0, midY, cv.width, 1).data;
        let bestX = -1, bestScore = 0;
        for (let x = 0; x < cv.width; x++) {
          const r = row[x*4], g = row[x*4+1], b = row[x*4+2], a = row[x*4+3];
          if (a > 80 && g > 180 && g - r > 80) {
            const score = g - r + a;
            if (score > bestScore) { bestScore = score; bestX = x; }
          }
        }
        return bestX;
      }

      const roStart = window.__roCount;
      const overlayXs = [], navXs = [];
      const t0 = performance.now();
      await new Promise(resolve => {
        function sample() {
          overlayXs.push(findGreenX(overlay));
          navXs.push(findGreenX(navCanvas));
          if (performance.now() - t0 < 1200) requestAnimationFrame(sample);
          else resolve();
        }
        requestAnimationFrame(sample);
      });
      const roDelta = window.__roCount - roStart;

      // Stop playback and verify paused Navigator seek updates BOTH canvases immediately
      playBtn.click();
      await new Promise(r => setTimeout(r, 200));
      const nBox = navWrap.getBoundingClientRect();
      const clickX = nBox.left + nBox.width * 0.6;
      const clickY = nBox.top + nBox.height * 0.5;
      navWrap.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: clickX, clientY: clickY }));
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0, clientX: clickX, clientY: clickY }));
      await new Promise(r => setTimeout(r, 120));
      const seekOverlayRatio = findGreenX(overlay) / Math.max(1, overlay.width);
      const seekNavRatio = findGreenX(navCanvas) / Math.max(1, navCanvas.width);

      let overlayChanges = 0, navChanges = 0, maxOverlayStall = 0, curStall = 0, maxNavStall = 0, curNavStall = 0;
      for (let i = 1; i < overlayXs.length; i++) {
        if (overlayXs[i] !== overlayXs[i-1]) { overlayChanges++; curStall = 0; }
        else { curStall++; if (curStall > maxOverlayStall) maxOverlayStall = curStall; }
        if (navXs[i] !== navXs[i-1]) { navChanges++; curNavStall = 0; }
        else { curNavStall++; if (curNavStall > maxNavStall) maxNavStall = curNavStall; }
      }
      return {
        frames: overlayXs.length,
        overlayChanges,
        navChanges,
        maxOverlayStall,
        maxNavStall,
        roDelta,
        seekOverlayRatio,
        seekNavRatio
      };
    })()`);

    assert.equal(errors.length, 0, 'Zero page/console errors: ' + errors.join('; '));
    assert.ok(result.frames >= 25, `Expected >= 25 sampled frames, got ${result.frames}`);
    assert.ok(result.overlayChanges >= Math.floor(result.frames * 0.75), `Upper Forge playhead must advance smoothly (got ${result.overlayChanges}/${result.frames})`);
    assert.ok(result.navChanges >= Math.floor(result.frames * 0.75), `Navigator playhead must advance smoothly (got ${result.navChanges}/${result.frames})`);
    assert.ok(result.maxOverlayStall <= 3, `Upper Forge playhead max stall <= 3 frames (got ${result.maxOverlayStall})`);
    assert.ok(result.maxNavStall <= 3, `Navigator playhead max stall <= 3 frames (got ${result.maxNavStall})`);
    assert.equal(result.roDelta, 0, `Zero ResizeObserver allocations during playback (got ${result.roDelta})`);
    assert.ok(Math.abs(result.seekOverlayRatio - 0.6) < 0.03, `Paused seek updates upper playhead to ~0.60 (got ${result.seekOverlayRatio.toFixed(3)})`);
    assert.ok(Math.abs(result.seekNavRatio - 0.6) < 0.03, `Paused seek updates Navigator playhead to ~0.60 (got ${result.seekNavRatio.toFixed(3)})`);
    console.log('FORGE-PLAYHEAD-01 PASS:', JSON.stringify(result));
    ws.close();
  } finally {
    chrome.kill('SIGKILL');
    srv.close();
  }
}

main().catch(err => {
  console.error('FORGE-PLAYHEAD-01 FAIL:', err);
  process.exit(1);
});
