'use strict';
// TS-MOD-30/31 (real app, Spectral Forge): one painted figure, read by Antonia, Bert and Cecilia. Each machine must turn it into
// Root Follow notes with a readable reason, and its hearing must render audible sound. An empty picture gives no notes.
// Usage: node tests/e2e/carrier_readings_live.cjs [html]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const html = path.resolve(process.argv[2] || 'dist/XenSonar_PROBE.html');

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('file://' + html);
  await page.waitForTimeout(4000);
  const click = (text) =>
    page.evaluate((text) => {
      const label = (b) => (b.innerText || '').replace(/\s+/g, ' ').trim();
      const button = [...document.querySelectorAll('button')].find((b) => b.offsetParent && (label(b).endsWith(text) || label(b).startsWith(text)));
      button?.click();
      return !!button;
    }, text);
  assert.ok(await click('MATERIAL FORGE'));
  await page.waitForTimeout(3000);
  assert.ok(await click('SPECTRALFORGE'));
  const canvas = page.locator('[data-forge-carrier-canvas]');
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);

  const read = (machineId) =>
    page.evaluate(
      (code) => window.__xenProbe.draw.evalInBundle(code),
      `(async () => {
        const state = pe.getState(), machineId = ${JSON.stringify(machineId)};
        const request = OB({ projectName: 'readings', snapshot: state.createProjectSnapshot(), machineId, valueSource: 'right-override',
          selection: { ...state.carrierIntegralSelection, machineId, source: 'user' }, synthLab: state.carrierIntegralSynthLab,
          harmonicXplore: state.carrierIntegralHarmonicXplore, previewBpm: state.materialExport.bpm, previewGain: 1, previewPitchSemitones: 0 });
        const plan = PK(request), notes = plan.config?.synthPattern.notes ?? [];
        let peak = 0;
        if (notes.length) {
          const buffer = await __f333SynthesizeHearing(request, IB(request));
          for (const v of buffer.getChannelData(0)) peak = Math.max(peak, Math.abs(v));
        }
        return JSON.stringify({ ok: plan.ok, reason: plan.reason, notes: notes.length, baseHz: plan.baseHz, peak,
          fields: notes.filter((n) => n.localField).length, metas: notes.filter((n) => n.spectralWindowMeta).length,
          sane: notes.every((n) => n.lineHz >= 20 && n.durationBeats > 0 && n.velocity > 0 && n.velocity <= 1) });
      })()`
    ).then(JSON.parse);

  const machines = { antonia: 'branch-a-line-traffic', bert: 'branch-b573-synth-window', cecilia: 'branch-c-interval-body' };
  await page.evaluate(() => window.__xenProbe.draw.evalInBundle(`pe.getState().spectralData.clear()`));
  for (const id of Object.values(machines)) {
    const empty = await read(id);
    assert.equal(empty.ok, false, `${id}: an empty picture is not eligible`);
    assert.equal(empty.notes, 0);
  }

  const box = await canvas.boundingBox();
  for (let stroke = 0; stroke < 3; stroke += 1) {
    const y = (i) => box.y + box.height * (0.3 + stroke * 0.15 + 0.08 * Math.sin(i / 5));
    await page.mouse.move(box.x + box.width * 0.1, y(0));
    await page.mouse.down();
    for (let i = 1; i <= 40; i += 1) await page.mouse.move(box.x + box.width * (0.1 + (0.8 * i) / 40), y(i));
    await page.mouse.up();
  }
  await page.waitForTimeout(1500);

  const out = {};
  for (const [name, id] of Object.entries(machines)) {
    const result = (out[name] = await read(id));
    assert.equal(result.ok, true, `${name}: ${result.reason}`);
    assert.ok(result.notes > 0 && result.sane, `${name}: usable notes ${JSON.stringify(result)}`);
    assert.ok(result.peak > 0.001, `${name}: audible, peak ${result.peak}`);
  }
  assert.match(out.antonia.reason, /\. \d+ lines?\.$/);
  assert.match(out.bert.reason, /\. \d+ windows?, \d+ voices?\.$/);
  assert.match(out.cecilia.reason, /\. \d+ windows?, \d+ voices?\.$/);
  assert.equal(out.antonia.fields, 0, 'Antonia plays plain lines');
  assert.ok(out.bert.fields > 0, 'Bert bends his voices');
  assert.equal(out.cecilia.metas, out.cecilia.notes, 'every Cecilia note knows its window');
  assert.deepEqual(errors, []);
  console.log('PASS carrier_readings_live', JSON.stringify(out));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
