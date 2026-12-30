const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1270, height: 1010 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.route('http://localhost/study', (route) =>
      route.fulfill({ contentType: 'text/html', path: __dirname + '/build/Residual.html' }),
    );
    await p.goto('http://localhost/study');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
    const click = (s) => p.click('#' + s),
      read = (s) => p.locator('#' + s).innerText();
    await click('demo');
    await click('stop');
    await p.keyboard.press('1');
    assert.match(await read('read'), /-41.6/);
    await click('outside');
    assert.match(await read('read'), /0.0 dB/);
    await click('absent');
    assert.match(await read('read'), /Stille/);
    await click('clear');
    await click('a');
    assert.match(await read('state'), /^1 /);
    await click('teach');
    await p.fill('#lag', '1');
    await click('a');
    assert.doesNotMatch(await read('read'), /-41.6/);
    await click('align');
    await click('a');
    assert.match(await read('read'), /-41.6/);
    await click('start');
    for (let i = 0; i < 8; i++) {
      assert.ok(await p.isDisabled('#vote0'));
      for (let j = 0; j < 3; j++) {
        await click('listen' + j);
        await p.waitForSelector('#listen' + j + '.on');
        await p.waitForSelector('#listen' + j + '.on', { state: 'detached', timeout: 6500 });
      }
      await click('vote0');
    }
    assert.ok(await p.isDisabled('#finish'));
    await p.selectOption('#impression', { index: 1 });
    await click('finish');
    assert.match(await read('score'), /von 8 richtig/);
    const download = p.waitForEvent('download');
    await click('json');
    const record = JSON.parse(require('fs').readFileSync(await (await download).path(), 'utf8'));
    assert.equal(record.trials.length, 8);
    await click('close');
    await p.setViewportSize({ width: 375, height: 780 });
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= 375));
    assert.deepEqual(errs, []);
    console.log('PASS controls, playback, ABX workflow (fixed votes only), download, narrow viewport');
  } finally {
    await browser.close();
  }
})();
