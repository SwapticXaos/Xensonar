'use strict';
// N01 · Real two-page same-origin concurrency test for SoundStore through the live UI.
// Verifies real browser `storage` events between two tabs on the same origin:
//   1. Independent edits + Save As merge cleanly without losing either change.
//   2. Same-ID concurrent edit surfaces the conflict banner and saves the local draft as a copy.
// Usage: node tests/e2e/sound_store_two_pages.cjs [url=http://localhost:3000]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const input = process.argv[2] || 'dist/XenSonar_PROBE.html';
const targetUrl = /^https?:/.test(input) ? input : 'http://localhost/';

async function pickSound(page, laneName, sound) {
  await page.getByRole('button', { name: laneName + ' sound', exact: true }).first().click();
  await page.getByLabel(laneName + ' sound search').fill(sound);
  await page.locator('.xen-preset-popover').getByRole('option', { name: sound }).first().click();
  await page.waitForTimeout(120);
}

async function openEditor(page, laneName) {
  await page.getByRole('button', { name: laneName + ' sound editor' }).click();
  await page.getByRole('region', { name: 'Sound editor' }).waitFor();
}

async function typeInterval(page, text, nth = 1) {
  const field = page.getByRole('region', { name: 'Sound editor' }).getByRole('textbox', { name: 'Interval, typed' }).nth(nth);
  await field.fill(text);
  await field.press('Enter');
}

async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    if (input !== targetUrl) {
      await context.route('http://localhost/**', route => route.fulfill({
        path: require('node:path').resolve(input), contentType: 'text/html'
      }));
    }
    const pageA = await context.newPage();
    const pageB = await context.newPage();
    const errors = [];
    for (const p of [pageA, pageB]) {
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    }

    await pageA.goto(targetUrl, { waitUntil: 'domcontentloaded' });
    await pageA.evaluate(() => {
      localStorage.removeItem('xensonar.classic.sounds.v1');
      localStorage.removeItem('xensonar.holomorph.sounds.v1');
    });
    await pageA.reload({ waitUntil: 'domcontentloaded' });
    await pageA.waitForTimeout(1200);
    await pageB.goto(targetUrl, { waitUntil: 'domcontentloaded' });
    await pageB.waitForTimeout(1200);

    // 1) Independent IDs across two real browser tabs on the same origin.
    await pickSound(pageA, 'Keyboard', 'Bell Tone');
    await openEditor(pageA, 'Keyboard');
    await pickSound(pageB, 'Keyboard', 'Glass Ping');
    await openEditor(pageB, 'Keyboard');

    await pageB.getByRole('region', { name: 'Sound editor' }).getByRole('button', { name: 'Save as…' }).click();
    const nameInput = pageB.getByRole('region', { name: 'Sound editor' }).getByRole('textbox', { name: 'Name of the new sound' });
    await nameInput.fill('TabB Ping');

    await typeInterval(pageA, '3/2', 1);
    await nameInput.press('Enter');
    await pageA.waitForTimeout(600);

    await pageB.reload({ waitUntil: 'domcontentloaded' });
    await pageB.waitForTimeout(1200);
    const afterIndependent = await pageB.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('xensonar.classic.sounds.v1') || 'null');
      return {
        version: d?.version ?? null,
        names: (d?.user || []).map((u) => u.name),
        bellRatio: d?.edits?.['wave:bell_tone']?.tones?.[1]?.ratio ?? null
      };
    });
    assert.equal(afterIndependent.version, 1, 'V1 storage format preserved');
    assert.ok(afterIndependent.names.includes('TabB Ping'), 'Tab B saved sound preserved');
    assert.ok(Math.abs(afterIndependent.bellRatio - 1.5) < 1e-4, 'Tab A edit preserved across real storage event');

    // 2) Same-ID concurrent edit: Tab B flushes 7/4 while Tab A 5/4 is still pending.
    await pickSound(pageB, 'Keyboard', 'Bell Tone');
    await openEditor(pageB, 'Keyboard');
    await typeInterval(pageB, '7/4', 1);
    await pageA.waitForTimeout(120);
    await typeInterval(pageA, '5/4', 1);
    await pageA.waitForTimeout(600);

    const conflictBanner = pageA.locator('.xsp-conflict');
    await conflictBanner.waitFor({ timeout: 5000 });
    assert.match(await conflictBanner.innerText(), /Changed in another tab: Bell Tone/);
    await conflictBanner.getByRole('button', { name: 'Save as copy' }).click();
    await pageA.waitForTimeout(300);

    const afterCopy = await pageB.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('xensonar.classic.sounds.v1') || 'null');
      const copy = (d?.user || []).find((u) => u.name.includes('Bell Tone copy'));
      return {
        bellRemoteRatio: d?.edits?.['wave:bell_tone']?.tones?.[1]?.ratio ?? null,
        copyName: copy?.name ?? null,
        copyRatio: copy?.params?.tones?.[1]?.ratio ?? null
      };
    });
    assert.ok(Math.abs(afterCopy.bellRemoteRatio - 1.75) < 1e-4, 'Remote edit preserved');
    assert.ok(afterCopy.copyName, 'Conflict draft saved as new own sound');
    assert.ok(Math.abs(afterCopy.copyRatio - 1.25) < 1e-4, 'Saved copy holds local draft values');
    assert.deepEqual(errors, [], 'Zero page/console errors during two-page concurrency test');
    console.log('sound_store_two_pages: ok');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
