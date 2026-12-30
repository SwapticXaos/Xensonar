'use strict';
// "Go to Drum Machine" in the Drum Pattern Menu leads from the Live Room to the Drum Machine in Room II.
// The control was once wired through a handler named after the retired arena, so nothing but a click shows whether it is still docked.
// Usage: node tests/e2e/drum_menu_opens_drum_machine.cjs dist/XenSonar_PROBE.html
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const html = path.resolve(process.argv[2] || 'dist/XenSonar_PROBE.html');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto('file://' + html);
    await p.waitForFunction(() => window.__xenProbe && __xenProbe.bridge.available(), null, { timeout: 60000 });
    const room = () => p.evaluate(() => localStorage.getItem('xensonar.ui.active-room.v1'));
    await p.evaluate(() => window.dispatchEvent(new Event('xensonar:open-drum-pattern-manager')));
    const go = p.getByRole('button', { name: 'Go to Drum Machine' }).first();
    await go.waitFor({ timeout: 15000 });
    await go.click();
    await p.waitForFunction(() => localStorage.getItem('xensonar.ui.active-room.v1') === 'L3LAB', null, { timeout: 15000 })
      .catch(async () => assert.fail('the button did not open Room II, room is ' + (await room()) + ' ' + errors.join(' | ')));
    await p.getByText('Lane Inspector').filter({ visible: true }).first().waitFor({ timeout: 20000 });
    assert.equal(await go.isVisible(), false, 'the menu closed');
    assert.deepEqual(errors, []);
    console.log('PASS drum menu opens the Drum Machine');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
