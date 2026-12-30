const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1350, height: 940 } });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const html = require('node:fs').readFileSync(__dirname + '/build/Afferent.html');
    await p.route('http://localhost/Afferent.html', (route) =>
      route.fulfill({ contentType: 'text/html', body: html }),
    );
    await p.goto('http://localhost/Afferent.html');
    const click = (s) => p.locator(s).click(),
      status = () => p.locator('#status').textContent();
    await click('#play');
    await p.waitForTimeout(1700);
    console.log(await status(), await p.locator('#log').textContent(), errors);
    assert.match(await p.locator('#log').textContent(), /793 Auslösungen/);
    await click('#blind');
    for (let j = 0; j < 8; j++) {
      for (let which of ['a', 'b', 'x']) {
        await click('#' + which);
        await p.waitForTimeout(600);
      }
      await click('#sameA');
    }
    // This exercises the response logic with constant guesses. It is not a listening result.
    assert.match(await p.locator('#log').textContent(), /8 richtig/);
    await p.locator('#control').selectOption('replay');
    await p.waitForFunction(() => document.querySelector('#log').innerText.includes('92 abweichende'));
    await click('#difference');
    await p.getByText('Nachbild', { exact: true }).first().click();
    await p.waitForFunction(() => document.querySelector('#log').innerText.includes('8 aktive'));
    await click('#capture');
    await p.waitForTimeout(300);
    console.log(await status(), errors);
    assert.match(await status(), /REC/);
    await p.keyboard.press('1');
    await p.waitForTimeout(250);
    await p.locator('canvas#surface').click();
    await p.waitForTimeout(250);
    await click('#stop');
    await click('#play');
    console.log(await p.locator('#log').textContent());
    assert.match(await p.locator('#source').textContent(), /Eigene/);
    let download = p.waitForEvent('download');
    await click('#save');
    await (await download).saveAs(__dirname + '/build/aff-test.wav');
    await p.locator('#upload').setInputFiles(__dirname + '/build/aff-test.wav');
    await p.waitForFunction(() => document.querySelector('#source').innerText.includes('Reize'));
    await click('#play');
    console.log(await p.locator('#source').textContent());
    await p.locator('#presets').getByText('Gabelung').click();
    await p.waitForFunction(() => document.querySelector('#response').textContent.includes('2 aus Paaren'));
    await click('#swell');
    await p.waitForFunction(() => document.querySelector('#response').textContent === '2 Übertragungen');
    assert.match(await p.locator('#log').innerText(), /ohne Zusatzanschläge/);
    await click('#swell');
    await p.waitForFunction(() => document.querySelector('#response').textContent.includes('2 aus Paaren'));
    await click('#pin');
    await p.waitForFunction(() => document.querySelector('#capacity').textContent.includes('Fixiert'));
    const snapshot = p.waitForEvent('download');
    await click('#write');
    const imprintFile = __dirname + '/build/imprint.json';
    await (await snapshot).saveAs(imprintFile);
    await click('#pin');
    await p.locator('#fileIn').setInputFiles(imprintFile);
    await p.waitForFunction(() => document.querySelector('#capacity').textContent.includes('Fixiert'));
    await p.getByLabel('Vorresonanz', { exact: true }).fill('1');
    await p.locator('#control').selectOption('still');
    await click('#play');
    await p.waitForTimeout(500);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
    await click('#capture');
    await p.waitForFunction(() => document.querySelector('#status').textContent.includes('REC'));
    await p.keyboard.press('2');
    await p.waitForTimeout(210);
    await p.keyboard.press('4');
    await p.waitForTimeout(600);
    await click('#stop');
    await click('#play');
    assert.match(await p.locator('#response').innerText(), /1 aus Paaren/);
    await p.setViewportSize({ width: 390, height: 900 });
    await p.waitForTimeout(400);
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= 390));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
