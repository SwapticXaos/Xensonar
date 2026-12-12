#!/usr/bin/env node
// Run from the repository root on a Linux display with a working audio device.
// Usage: node tools/native-ab/cursor_bench.cjs /absolute/path/to/XenSonar [rounds]
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { mkdtemp, mkdir, readFile, rm } = require('node:fs/promises');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { promisify } = require('node:util');
const { chromium } = require('playwright');

const desktop = process.argv[2] && resolve(process.argv[2]);
const rounds = Number(process.argv[3] || 3);
const root = resolve(__dirname, '../..');
const probePath = join(root, 'native/desktop/tests/selftest_cursor.js');
const run = promisify(execFile);

async function measureChromium(url, probe, { width, height, dpr }) {
  const browser = await chromium.launch({
    executablePath: process.env.XEN_CHROMIUM_EXECUTABLE || undefined,
    headless: false,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
    await page.goto(url);
    await page.locator('[data-xen-power-button]').waitFor();
    await page.waitForTimeout(1000);
    return await page.evaluate(`(async () => {
      let result;
      const __xenSelfTestReport = report => { result = report; };
      ${probe}
      return result;
    })()`);
  } finally {
    await browser.close();
  }
}

async function measureDesktop(state, round) {
  const roundState = join(state, String(round));
  const config = join(roundState, 'config');
  const cache = join(roundState, 'cache');
  const data = join(roundState, 'data');
  await Promise.all([config, cache, data].map(dir => mkdir(dir, { recursive: true })));
  const { stdout } = await run(desktop, [], {
    timeout: 90000,
    env: {
      ...process.env,
      XDG_CONFIG_HOME: config, XDG_CACHE_HOME: cache, XDG_DATA_HOME: data,
      XEN_DESKTOP_SELFTEST: '1', XEN_DESKTOP_NATIVE_ENGINE: '1',
      XEN_DESKTOP_SELFTEST_SCRIPT: probePath, XEN_DESKTOP_SELFTEST_DELAY: '6000',
      XEN_DESKTOP_SELFTEST_OUT: '', XEN_DESKTOP_LOG: ''
    }
  });
  const result = stdout.split('\n').find(line => line.startsWith('XEN-SELFTEST '));
  assert.ok(result, 'The desktop shell did not report cursor results');
  return JSON.parse(result.slice('XEN-SELFTEST '.length));
}

async function main() {
  assert.ok(desktop && Number.isInteger(rounds) && rounds >= 1, 'Usage: cursor_bench.cjs <XenSonar binary> [rounds]');
  assert.ok(process.env.DISPLAY, 'Run on a Linux display (X11 or Xvfb)');
  const [html, probe] = await Promise.all([readFile(join(root, 'index.html')), readFile(probePath, 'utf8')]);
  const server = createServer((request, response) => {
    if (request.url !== '/') { response.writeHead(404).end(); return; }
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    }).end(html);
  });
  const state = await mkdtemp(join(tmpdir(), 'xensonar-cursor-'));
  try {
    await new Promise((ok, no) => server.once('error', no).listen(0, '127.0.0.1', ok));
    const url = `http://127.0.0.1:${server.address().port}/`;
    let viewport;
    for (let round = 1; round <= rounds; ++round) {
      // Switch which app goes first to reduce bias from the order of the runs.
      for (const app of round % 2 ? ['Desktop', 'Chromium'] : ['Chromium', 'Desktop']) {
        const result = await (app === 'Desktop' ? measureDesktop(state, round) : measureChromium(url, probe, viewport));
        console.log(JSON.stringify({ round, app, ...result }));
        assert.equal(result?.pass, true, `${app} cursor probe failed in round ${round}`);
        viewport ??= result.viewport;
        assert.deepEqual(result.viewport, viewport, `${app} viewport changed in round ${round}`);
      }
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(state, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
