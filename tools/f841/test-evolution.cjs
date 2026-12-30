// Node 24. Protect intentional divergences from R20 P2 during extraction.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const root = process.argv[2] || resolve(__dirname, '../..');
const read = file => readFileSync(resolve(root, 'src', file), 'utf8');
function one(source, regex) {
  const found = source.match(regex);
  assert.equal(found?.length, 1, 'Check extraction for ' + regex);
  return found[0];
}
const live = read('audio/05_live_voice_runtime.js');
const adapter = one(live, /^function uAe\(e\) \{[\s\S]*?^\}/gm);
const call = one(live, /\buAe\(\{\s*audioNowSec:[\s\S]*?\}\)/g);
const clock = one(read('ts/runtime/waveStarterGradientShape.ts'),
  /^export function resolveWaveStarterToneAudioStart\([\s\S]*?^\}/gm);
const resolveStart = Function(stripTypeScriptTypes(clock.slice(7)) +
  '\nreturn resolveWaveStarterToneAudioStart')();
const start = Function('__XenTs_waveStarterGradientShape', 'cAe', 'e',
  adapter + '\nreturn ' + call);
const base = {ctx: {state: 'running', currentTime: 10}, requestedAtMs: 900,
  delay: 0.02, entrophonWaveActive: true, directAudioTimeSec: 11};
const suspended = {state: 'suspended', currentTime: 10};
const cases = [
  [{}, 11.02], [{ctx: suspended}, 11.02], [{directAudioTimeSec: 0}, 0.02],
  [{entrophonWaveActive: false}, 9.92], [{directAudioTimeSec: NaN}, 9.92],
  [{entrophonWaveActive: false, ctx: suspended}, 10.02],
  [{entrophonWaveActive: false, requestedAtMs: 1100}, 10.02],
  [{entrophonWaveActive: false, requestedAtMs: undefined}, 10.02],
  [{delay: NaN}, 11]
];
for (const [changes, expected] of cases) {
  const time = start({resolveWaveStarterToneAudioStart: resolveStart}, () => 1000, {...base, ...changes});
  assert.ok(Math.abs(time - expected) < 1e-12, [time, expected].join(' vs '));
}

const worklet = read('audio/02_rfl_worklet.js');
const blob = one(worklet, /^function Ube\(e\) \{[\s\S]*?^\}/gm);
const entry = one(worklet, /^async function oW\(e, t\) \{[\s\S]*?^\}/gm);
const shared = one(read('startup/02_runtime_hygiene.js'),
  /^async function __xenAddWorkletModule\([\s\S]*?^\}/gm);
async function check(protocol, delegated, failures, expected) {
  const calls = [], revoked = [], source = '// test # α & %';
  const urls = {
    createObjectURL: () => 'blob:fixture',
    revokeObjectURL: url => revoked.push(url)
  };
  const loader = Function('location', 'URL',
    [delegated ? shared : '', blob, entry, 'return oW'].join('\n'))({protocol}, urls);
  const errors = [new Error('first'), new Error('second')];
  const ctx = {audioWorklet: {async addModule(url) {
    const mode = url.split(':')[0];
    calls.push(mode);
    if (mode === 'data') assert.equal(decodeURIComponent(url.slice(url.indexOf(',') + 1)), source);
    if (calls.length <= failures) throw errors[calls.length - 1];
  }}};
  const result = loader(ctx, source);
  if (failures === expected.length) await assert.rejects(result, e => e === errors[failures - 1]);
  else assert.equal(await result, delegated ? expected.at(-1) : undefined);
  assert.deepEqual(calls, expected);
  assert.deepEqual(revoked, expected.includes('blob') ? ['blob:fixture'] : []);
}
(async () => {
  for (const [protocol, first, second] of [['file:', 'data', 'blob'], ['https:', 'blob', 'data']]) {
    await check(protocol, true, 0, [first]);
    await check(protocol, true, 1, [first, second]);
    await check(protocol, true, 2, [first, second]);
    await check(protocol, false, 0, ['blob']);
    await check(protocol, false, 1, ['blob']);
  }
  console.log('Evolution checks passed:', cases.length, 'clock cases, 10 worklet routes');
})().catch(error => { console.error(error); process.exitCode = 1; });
