'use strict';
// Runs the same seeded cases in two probe builds and compares every result exactly. For moving code to TypeScript:
//   node tools/build.cjs --probe && cp dist/XenSonar_PROBE.html /tmp/before.html      (before the change)
//   ... change, build again ...
//   node tools/parity/compare_builds.cjs /tmp/before.html dist/XenSonar_PROBE.html tools/parity/cases_round_c.js
// Exit status 1 when a result differs or when a whole group only throws (then the case is wrong, not the code).
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [before, after, casesFile] = process.argv.slice(2);
if (!before || !after || !casesFile) {
  console.error('usage: compare_builds.cjs <before.html> <after.html> <cases.js>');
  process.exit(2);
}
const cases = fs.readFileSync(casesFile, 'utf8');

async function run(browser, file) {
  const page = await browser.newPage();
  await page.goto('file://' + path.resolve(file));
  await page.waitForFunction(
    () => window.__xenProbe && __xenProbe.bridge.available() && __xenProbe.bridge.bootDone(),
    null,
    { timeout: 60000 }
  );
  return JSON.parse(await page.evaluate((code) => __xenProbe.draw.evalInBundle(code), cases));
}

function firstDifference(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const cut = (text) => text.slice(Math.max(0, i - 90), i + 110);
  return `    before ${cut(a)}\n    after  ${cut(b)}`;
}

(async () => {
  const browser = await chromium.launch();
  const [A, B] = await Promise.all([run(browser, before), run(browser, after)]);
  await browser.close();
  let total = 0;
  let different = 0;
  let broken = 0;
  for (const name of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const a = A[name] ?? [];
    const b = B[name] ?? [];
    const wrong = a.flatMap((value, i) => (value === b[i] ? [] : [i]));
    total += a.length;
    different += wrong.length;
    if (wrong.length) {
      const i = wrong[0];
      console.log(`DIFF ${name} ${wrong.length}/${a.length}, first case ${i}\n${firstDifference(a[i], b[i] ?? '')}`);
    }
    if (a.length && a.every((value) => value.startsWith('THROW'))) {
      broken++;
      console.log(`CASE ${name} only throws in the old build: ${a[0]}`);
    }
  }
  console.log(`cases ${total}  different ${different}  unusable groups ${broken}`);
  process.exit(different || broken ? 1 : 0);
})().catch((error) => {
  console.error(String(error.message).slice(0, 800));
  process.exit(1);
});
