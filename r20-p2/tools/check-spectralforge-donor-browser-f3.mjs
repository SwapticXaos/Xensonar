import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const option = (name, fallback) => { const i = process.argv.indexOf(name); return i < 0 ? fallback : process.argv[i + 1]; };
const { chromium } = await import(pathToFileURL(option('--playwright', '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs')).href);
const out = path.resolve(option('--out', '../evidence/browser-f3')); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: option('--chromium', '/workspace/scratch/41a01b572856/forge_donor_work/browser-bin/chromium'), headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const result = { nativeWebAudio: true, checks: [], clips: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => {
    window.__f2Buffers = [];
    const create = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function(...args) {
      const source = create.apply(this, args), start = source.start;
      source.start = function(...params) { if (source.buffer) window.__f2Buffers.push(source.buffer); return start.apply(this, params); };
      return source;
    };
  });
  await page.goto(pathToFileURL(path.resolve(option('--html', 'dist/index.html'))).href);
  await page.getByRole('button', { name: 'II. MATERIALSCHMIEDE', exact: true }).click();
  await page.getByRole('button', { name: /^SpectralForge/i }).click();
  const canvas = page.locator('canvas[class="absolute inset-0"]').first(); await canvas.scrollIntoViewIfNeeded(); const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width * .12, box.y + box.height * .67); await page.mouse.down();
  await page.mouse.move(box.x + box.width * .75, box.y + box.height * .61, { steps: 30 }); await page.mouse.up();
  await page.locator('input[type=file][accept^="audio/"]').setInputFiles(path.resolve(option('--fixture', '../evidence/dsp/heather_original.wav')));
  await page.getByRole('button', { name: 'Timbre extrahieren (rudimentär)', exact: true }).click();
  const register = page.getByRole('combobox', { name: 'Donor-Register', exact: true }); await register.waitFor({ timeout: 45000 });
  const method = page.getByRole('combobox', { name: 'Donor-Klangweg', exact: true });
  assert.equal(await method.inputValue(), 'hybrid', 'hybrid must be the actual new preparation default');
  const proof = page.locator('[aria-label="Donor-Vergleichsstrecke"]');
  const play = async label => {
    const before = await page.evaluate(() => window.__f2Buffers.length);
    await proof.getByRole('button', { name: label, exact: true }).click();
    await page.waitForFunction(n => window.__f2Buffers.length > n, before, { timeout: 45000 });
    const stats = await page.evaluate(() => {
      const b = window.__f2Buffers.at(-1), pcm = b.getChannelData(0); let hash = 2166136261, power = 0, peak = 0;
      for (const x of pcm) { hash = Math.imul(hash ^ Math.round(x * 1e7), 16777619); power += x * x; peak = Math.max(peak, Math.abs(x)); }
      return { hash: hash >>> 0, peak, rms: Math.sqrt(power / pcm.length), sampleRate: b.sampleRate, length: pcm.length, duration: b.duration };
    });
    assert.ok(stats.rms > .001 && stats.peak <= 1); result.clips.push({ label, policy: await register.inputValue(), ...stats }); return stats;
  };
  const resonantProof = await play('+7');
  const resonantFigure = await play('Figur');
  await method.selectOption('spectral');
  const spectralFigure = await play('Figur');
  assert.notEqual(spectralFigure.hash, resonantFigure.hash, 'method UI did not reach actual carrier');
  await method.selectOption('hybrid');
  const restoredHybrid = await play('Figur');
  assert.equal(restoredHybrid.hash, resonantFigure.hash, 'method switch mutated cached preparation');
  result.checks.push('native recorded donor defaults to hybrid; method choice changes actual carrier PCM and returns deterministically');
  await register.selectOption('partials');
  await page.waitForFunction(() => document.querySelector('[data-spectral-forge-donor-hearing="true"]').getAttribute('aria-label') === 'Donor: Hören');
  const relativeProof = await play('+7'), relativeFigure = await play('Figur');
  assert.notEqual(relativeProof.hash, resonantProof.hash, 'register UI does not reach proof');
  assert.notEqual(relativeFigure.hash, resonantFigure.hash, 'register UI does not reach figure');
  result.checks.push('native register switch changes proof AND actual carrier PCM, stops preceding playback');
  await register.selectOption('resonance'); const restored = await play('Figur');
  assert.equal(restored.hash, resonantFigure.hash, 'cached analysis mutated by policy change');
  await register.selectOption('partials'); const exportedFigure = await play('Figur'); assert.equal(exportedFigure.hash, relativeFigure.hash);
  const raw = await page.evaluate(() => {
    const pcm = window.__f2Buffers.at(-1).getChannelData(0), bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    let binary = ''; for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(binary);
  });
  const pcm = Buffer.from(raw, 'base64'); fs.writeFileSync(path.join(out, 'native_figure_partials.f32'), pcm);
  const downloads = []; page.on('download', d => downloads.push(d));
  fs.writeFileSync(path.join(out, 'buttons-before-export.json'), JSON.stringify(await page.getByRole('button').evaluateAll(buttons => buttons.map(b => ({ text: b.textContent, aria: b.getAttribute('aria-label'), title: b.title }))), null, 2));
  await page.screenshot({ path: path.join(out, 'before_export.png'), fullPage: false });
  const exportButton = page.getByRole('button', { name: /Material exportieren|Fläche \+ JSON/i });
  assert.equal(await exportButton.count(), 1, 'export control missing; inspect buttons-before-export.json');
  const wavReady = page.waitForEvent('download', { predicate: d => /\.wav$/i.test(d.suggestedFilename()), timeout: 45000 });
  await exportButton.click();
  await page.waitForFunction(() => [...document.querySelectorAll('*')].some(e => e.children.length === 0 && /exportiert|Export erfolgreich/i.test(e.textContent ?? '')), null, { timeout: 45000 });
  // Both WAV and JSON are produced by the actual export action.
  const wavDownload = await wavReady;
  assert.ok(wavDownload, 'native material WAV download missing');
  await wavDownload.saveAs(path.join(out, 'native_donor_export.wav'));
  const wav = fs.readFileSync(path.join(out, 'native_donor_export.wav'));
  assert.equal(wav.length, 44 + pcm.length / 2, 'export duration differs from figure');
  let maxError = 0;
  for (let i = 0; i < pcm.length / 4; i++) {
    const x = pcm.readFloatLE(4 * i), expected = Math.trunc(Math.max(-1, Math.min(1, x)) * (x < 0 ? 32768 : 32767));
    maxError = Math.max(maxError, Math.abs(expected - wav.readInt16LE(44 + 2 * i)));
  }
  assert.ok(maxError <= 1, `export ignored selected model/policy: ${maxError} PCM units`);
  result.export = { bytes: wav.length, maxPcmError: maxError, register: 'partials', method: await method.inputValue() };
  assert.equal(result.export.method, 'hybrid');
  result.checks.push('native WAV export equals selected-register figure PCM');
  await page.screenshot({ path: path.join(out, 'donor_f3_hybrid.png'), fullPage: false });
  assert.deepEqual(errors, []); result.checks.push('no uncaught browser errors'); result.ok = true;
} finally { await browser.close(); }
fs.writeFileSync(path.join(out, 'browser-results.json'), JSON.stringify(result, null, 2)); console.log(JSON.stringify(result, null, 2));
