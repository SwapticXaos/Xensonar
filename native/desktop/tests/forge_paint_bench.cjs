'use strict';

const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { constants } = require('node:fs');
const { access, mkdir, mkdtemp, readdir, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);
const reportPrefix = 'XEN-SELFTEST ';
const usage = 'Usage: node native/desktop/tests/forge_paint_bench.cjs <XenSonar binary> [rounds] [cpu|gpu|both]';

async function accessibleRenderNodes() {
  const names = await readdir('/dev/dri').catch(error => {
    if (['ENOENT', 'EACCES', 'EPERM'].includes(error.code)) return [];
    throw error;
  });
  const results = await Promise.all(names.filter(name => /^renderD\d+$/.test(name)).map(async name => {
    const file = join('/dev/dri', name);
    try {
      await access(file, constants.R_OK | constants.W_OK);
      return file;
    } catch {
      return null;
    }
  }));
  return results.filter(Boolean).sort();
}

async function measure(binary, directory, mode) {
  const config = join(directory, 'config');
  const cache = join(directory, 'cache');
  const data = join(directory, 'data');
  await Promise.all([config, cache, data].map(dir => mkdir(dir, { recursive: true })));
  const log = join(directory, 'shell.log');
  const reportPath = join(directory, 'selftest.json');

  try {
    await run(binary, [], {
      timeout: 240_000,
      env: {
        ...process.env,
        XDG_CONFIG_HOME: config,
        XDG_CACHE_HOME: cache,
        XDG_DATA_HOME: data,
        XEN_WEBVIEW_GPU: mode === 'gpu' ? '1' : '0',
        XEN_DESKTOP_SELFTEST: '1',
        XEN_DESKTOP_NATIVE_ENGINE: '1',
        XEN_DESKTOP_SELFTEST_SCRIPT: join(__dirname, 'selftest_forge_paint.js'),
        XEN_DESKTOP_SELFTEST_DELAY: '6000',
        XEN_DESKTOP_SELFTEST_OUT: reportPath,
        XEN_DESKTOP_LOG: log
      }
    });
    const body = await readFile(reportPath, 'utf8');
    assert.ok(body.startsWith(reportPrefix), 'The Forge probe did not report timings');
    const report = JSON.parse(body.slice(reportPrefix.length));
    assert.equal(report.pass, true, report.fatal || 'The Forge stroke or Undo/Redo failed');
    assert.equal(report.visibility, 'visible', 'Keep the XenSonar window visible during the whole run');
    const logText = await readFile(log, 'utf8');
    const policy = logText.match(/web view drawing: ([^\r\n]+)/)?.[1];
    assert.ok(policy?.startsWith(mode.toUpperCase() + ' ('), `Unexpected WebKit policy in the shell log: ${policy}`);
    return { policy, ...report };
  } catch (error) {
    const tail = await readFile(log, 'utf8').then(logText => logText.trim().split('\n').slice(-12).join('\n'), () => '');
    throw new Error(`${mode.toUpperCase()} run failed: ${error.message}\n${tail}`, { cause: error });
  }
}

async function main() {
  const [binary, roundsArg = '3', mode = 'both'] = process.argv.slice(2);
  const rounds = Number(roundsArg);
  assert.ok(binary && Number.isSafeInteger(rounds) && rounds >= 1 && ['cpu', 'gpu', 'both'].includes(mode), usage);
  assert.equal(process.platform, 'linux', 'This probe requires the Linux desktop build');
  assert.ok(process.env.DISPLAY, 'Run on an X11 display or XWayland with an accessible DISPLAY');
  const renderNodes = await accessibleRenderNodes();
  assert.ok(mode === 'cpu' || renderNodes.length, 'GPU comparison needs an accessible /dev/dri/renderD* device. Use cpu for a headless baseline.');
  const executable = resolve(binary);
  await access(executable, constants.X_OK);
  const directory = await mkdtemp(join(tmpdir(), 'xensonar-forge-paint-'));
  try {
    let geometry;
    for (let round = 1; round <= rounds; ++round) {
      const modes = mode === 'both' ? (round % 2 ? ['cpu', 'gpu'] : ['gpu', 'cpu']) : [mode];
      for (const drawing of modes) {
        const result = await measure(executable, join(directory, `${round}-${drawing}`), drawing);
        const dimensions = { viewport: result.viewport, target: result.target };
        geometry ??= dimensions;
        assert.deepEqual(dimensions, geometry, 'Canvas or viewport changed between runs');
        console.log(JSON.stringify({ round, drawing, renderNodes, ...result }));
      }
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
