import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Optional integration test. Supply a local Chromium and Playwright module;
// fixtures come from check-spectralforge-donor-resynthesis.mjs --out DIR.
// Native WebAudio is observed, never replaced with fake audio/rendering.
const option = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
};
const playwrightPath = option('--playwright');
const { chromium } = await import(playwrightPath ? pathToFileURL(path.resolve(playwrightPath)).href : 'playwright');
const fixtures = path.resolve(option('--fixtures', 'reports/spectralforge-donor-f1/audio'));
const html = path.resolve(option('--html', 'dist/index.html'));
const reportPath = option('--report');
const browser = await chromium.launch({
  executablePath: option('--chromium'), headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-software-rasterizer', '--autoplay-policy=no-user-gesture-required'],
});
const results = { nativeWebAudio: true, syntheticFixturesOnly: true, clips: [], checks: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.addInitScript(() => {
    window.__donorStartedBuffers = [];
    const createSource = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function(...args) {
      const source = createSource.apply(this, args), start = source.start;
      source.start = function(...params) {
        window.__donorStartedBuffers.push({ buffer: source.buffer, loop: source.loop });
        return start.apply(this, params);
      };
      return source;
    };
  });
  await page.goto(pathToFileURL(html).href);
  await page.waitForSelector('#root button');
  await page.getByRole('button', { name: 'II. MATERIALSCHMIEDE', exact: true }).click();
  await page.getByRole('button', { name: /^SpectralForge/i }).click();
  const canvas = page.locator('canvas[class="absolute inset-0"]').first();
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  assert.ok(box?.width > 0, 'paint surface missing');
  await page.mouse.move(box.x + box.width * 0.12, box.y + box.height * 0.67);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.61, { steps: 30 });
  await page.mouse.up();
  const donor = page.locator('[data-spectral-forge-donor-hearing="true"]');
  const proof = page.locator('[aria-label="Donor-Vergleichsstrecke"]');
  const extract = async name => {
    await page.locator('input[type=file][accept^="audio/"]').setInputFiles(path.join(fixtures, `${name}_original.wav`));
    await page.getByRole('button', { name: 'Timbre extrahieren (rudimentär)', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('[data-spectral-forge-donor-hearing="true"]').disabled, null, { timeout: 45000 });
    for (const label of ['Original', 'Modell', '+7', 'Figur']) assert.ok(await proof.getByRole('button', { name: label, exact: true }).isEnabled(), `${name}: ${label} unavailable`);
  };
  const playProof = async (fixture, label) => {
    const count = await page.evaluate(() => window.__donorStartedBuffers.length);
    await proof.getByRole('button', { name: label, exact: true }).click();
    await page.waitForFunction(n => window.__donorStartedBuffers.length > n, count, { timeout: 45000 });
    const stats = await page.evaluate(() => {
      const { buffer, loop } = window.__donorStartedBuffers.at(-1);
      let peak = 0, power = 0, finite = true;
      const pcm = buffer.getChannelData(0);
      for (const sample of pcm) { peak = Math.max(peak, Math.abs(sample)); power += sample * sample; finite &&= Number.isFinite(sample); }
      return { duration: buffer.duration, sampleRate: buffer.sampleRate, loop, peak, rms: Math.sqrt(power / pcm.length), finite };
    });
    assert.ok(stats.finite && stats.peak > 0.01 && stats.peak <= 1, `${fixture}/${label}: invalid or silent audio`);
    results.clips.push({ fixture, label, ...stats });
  };
  await extract('vibrato_vowel');
  // Switch before the preceding clip finishes, including directly to Figur.
  for (const label of ['Original', 'Modell', '+7', 'Figur']) await playProof('vibrato_vowel', label);
  await page.waitForFunction(() => document.querySelector('[data-spectral-forge-donor-hearing="true"]').getAttribute('aria-label') === 'Donor: Stop', null, { timeout: 45000 });
  const startCount = await page.evaluate(() => window.__donorStartedBuffers.length);
  await donor.click();
  await page.waitForFunction(() => document.querySelector('[data-spectral-forge-donor-hearing="true"]').getAttribute('aria-label') === 'Donor: Hören', null, { timeout: 10000 });
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => window.__donorStartedBuffers.length), startCount, 'Stop starts another donor');
  results.checks.push('upload/extract/paint/proof switch/figure/stop');
  for (const name of ['struck', 'noise_dark']) {
    await extract(name);
    await playProof(name, 'Modell');
    await donor.click();
    await page.waitForFunction(() => document.querySelector('[data-spectral-forge-donor-hearing="true"]').getAttribute('aria-label') === 'Donor: Hören', null, { timeout: 10000 });
  }
  results.checks.push('modal and unvoiced proof availability');
  assert.deepEqual(errors, [], 'uncaught browser error');
  results.pageErrors = errors;
  results.ok = true;
} finally {
  await browser.close();
}
if (reportPath) {
  fs.mkdirSync(path.dirname(path.resolve(reportPath)), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2) + '\n');
}
console.log(JSON.stringify(results, null, 2));
