'use strict';
// LIVE-BUFFER-01 (real app): choose the audio buffer, reload, hidden in the desktop app, in nobody's way at any width.
// Usage: node tests/e2e/live_buffer.cjs [dist/XenSonar_PROBE.html]
const { chromium } = require('playwright'), assert = require('node:assert/strict'), path = require('node:path');
const url = 'file://' + path.resolve(process.argv[2] || 'dist/XenSonar_PROBE.html');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage(), errors = [];
  p.setDefaultTimeout(15000); p.on('pageerror', (e) => { errors.push(e.message); console.error(e.stack.slice(0, 400)); });
  await p.addInitScript(() => { const O = window.AudioContext; window.__hints = []; window.AudioContext = class extends O { constructor(o) { super(o); window.__hints.push([o?.latencyHint, this.baseLatency]); } }; });
  const choice = p.locator('[data-xen-live-buffer]'), select = choice.getByLabel('Audio buffer'), reload = choice.getByRole('button', { name: 'Reload page to apply' });
  await p.goto(url); await select.waitFor();
  assert.equal(await select.inputValue(), '0');
  for (const width of [1440, 1024, 820, 390]) {
    await p.setViewportSize({ width, height: 900 }); await p.waitForTimeout(300);
    const hit = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r('[data-xen-live-buffer]');
      return ['.xen-power-loop-dock .xen-qc-wrap', '.xen-loop-rec', '[data-xen-play-area]', '.xta-live-wrap'].filter((s) => document.querySelector(s)).filter((s) => { const q = r(s); return a.left < q.right - 1 && a.right > q.left + 1 && a.top < q.bottom - 1 && a.bottom > q.top + 1; }); });
    assert.deepEqual(hit, [], 'overlaps at width ' + width);
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  const live = () => p.waitForFunction(() => window.__hints.length).then(() => p.evaluate(() => window.__hints[0]));
  assert.equal((await live())[0], 'interactive', 'the app opens its sound while the page loads');
  for (const [ms, hint] of [['40', 0.04], ['20', 0.02], ['0', 'interactive']]) {
    const before = await select.inputValue();
    await select.selectOption(ms); await reload.waitFor();
    assert.equal(await p.evaluate(() => document.activeElement?.tagName), 'BODY', 'the keys play again');
    await select.selectOption(before); assert.equal(await reload.count(), 0, 'back to what is running');
    await select.selectOption(ms); await Promise.all([p.waitForEvent('load'), reload.click()]); await select.waitFor();
    const [asked, got] = await live();
    assert.equal(await select.inputValue(), ms); assert.equal(asked, hint); assert.equal(await reload.count(), 0);
    if (ms !== '0') assert.ok(got >= hint - 0.001, 'base latency ' + got);
  }
  await p.getByRole('button', { name: 'Power' }).first().click(); await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => document.querySelector('[data-xen-power-button]').getAttribute('aria-pressed')), 'true');
  assert.equal(await reload.count(), 0);
  await p.addInitScript(() => { window.__XenDesktop = new Proxy({ isDesktop: true, shell: 'chromium' }, { get: (o, k) => k in o ? o[k] : typeof k === 'string' && /^(edition|update|library|rack)$/.test(k) ? undefined : () => undefined }); });
  await p.goto(url); await p.getByRole('button', { name: 'Power' }).first().waitFor();
  assert.equal(await choice.count(), 0, 'the desktop app has its own');
  assert.deepEqual(errors, []);
  await b.close(); console.log('PASS live_buffer');
})().catch((e) => { console.error(e); process.exit(1); });
