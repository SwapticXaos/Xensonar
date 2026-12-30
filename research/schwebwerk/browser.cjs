#!/usr/bin/env node
'use strict';
// Plays the built page in Chromium, once with the worklet and once with worklets blocked.
const path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const file = 'file://' + path.join(__dirname, 'build/Schwebwerk.html'), shots = process.argv[2];
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  await Promise.all([false, true].map(async (blocked) => {
    const page = await browser.newPage({ viewport: { width: 1180, height: 860 } }), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    if (blocked) await page.addInitScript(() => { AudioWorklet.prototype.addModule = () => Promise.reject(new Error('blocked')); });
    await page.goto(file);
    if (shots && !blocked) await page.screenshot({ path: `${shots}/0-start.png` });
    const cents = () => page.evaluate(() => [...window.schwebwerk.tracks.values()].filter((t) => window.schwebwerk.state().clock - t.gone < 0.1).map((t) => ({ home: t.home, cents: t.now.cents, heard: t.now.heard, swells: t.swells.length })));
    for (const name of blocked ? ['Coming to rest'] : ['Coming to rest', 'Chord as rhythm', 'Breathing pairs', 'Tune to the bell', 'Stretched world']) {
      await page.getByRole('button', { name, exact: true }).click();
      await page.waitForTimeout(name === 'Chord as rhythm' ? 6500 : 3600);
      const v = await cents();
      assert.ok(v.some((x) => Math.abs(x.cents) > 1), `${name}: voices moved`);
      if (name === 'Chord as rhythm') assert.ok(v.some((x) => Math.abs(Math.abs(x.heard) - 3) < 0.1) && v.every((x) => x.home < 111 || x.swells > 5), JSON.stringify(v));
      if (shots && !blocked) await page.screenshot({ path: `${shots}/${name.replace(/ /g, '-')}.png` });
    }
    // Ears closed: back to the played pitch.
    await page.getByRole('button', { name: 'Stop', exact: true }).click(); await page.waitForTimeout(2500);
    await page.locator('#beat').fill('0'); await page.locator('#spectrum').selectOption({ label: 'Harmonic' }); await page.locator('#listens button').first().click();
    await page.locator('#pull').evaluate((e) => { e.value = '0.8'; e.dispatchEvent(new Event('input')); });
    await page.keyboard.press('KeyZ'); await page.keyboard.press('KeyA'); await page.waitForTimeout(1500);
    let v = (await cents()).sort((a, b) => a.home - b.home);
    assert.equal(v.length, 2); assert.ok(Math.abs(v[1].cents + 13.69) < 0.3, `third at rest: ${v[1].cents}`);
    await page.locator('#strip').focus(); await page.keyboard.press('Space'); await page.waitForTimeout(1500);
    v = (await cents()).sort((a, b) => a.home - b.home); assert.ok(Math.abs(v[1].cents) < 0.2, `ears closed: ${v[1].cents}`);
    assert.deepEqual(errors, []);
    if (shots && !blocked) { await page.setViewportSize({ width: 390, height: 800 }); await page.keyboard.press('Space'); await page.waitForTimeout(800); await page.screenshot({ path: `${shots}/phone.png` });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); }
    console.log(blocked ? 'fallback without worklet: ok' : 'worklet: ok');
    await page.close();
  }));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
