'use strict';
// Run with Node 22+ from a checkout. Deliberately separate from the green CI list.
// No real audio device, browser profile, persistent writes or wall-clock races.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { isDeepStrictEqual } = require('node:util');
const { compileOne } = require('../ts_module.cjs');
const source = name => path.resolve(__dirname, '../../src', name);
const read = name => fs.readFileSync(source(name), 'utf8');
let failures = 0;
function check(name, actual, expected) {
  const ok = isDeepStrictEqual(actual, expected);
  if (!ok) failures++;
  console.log(JSON.stringify({name, ok, actual, expected}));
}
async function roomBus() {
  const js = compileOne(source('ts/runtime/roomBus.ts'));
  const bus = new Function(js + ';return __XenTs_roomBus')().createRoomBus();
  const received = [];
  bus.consume('ready', x => { received.push(x); });
  const result = await bus.deliver('ready', 0, {signal: AbortSignal.abort()});
  check('abort before immediate delivery', [result, ...received], [false]);

  const controller = new AbortController();
  const first = bus.deliver('queue', 1);
  const second = bus.deliver('queue', 2, {signal: controller.signal});
  const seen = [];
  bus.consume('queue', x => {
    seen.push(x);
    if (x === 1) controller.abort();
  });
  check('abort during drain', [await first, await second, seen], [true, false, [1]]);

  const pending = bus.deliver('nested', 3);
  let count = 0;
  bus.consume('nested', () => {
    count++;
    bus.consume('nested', () => { count++; });
  });
  check('single acceptance on nested registration', [await pending, count], [true, 1]);
}
function soundStore(readOnNotification) {
  let disk = null;
  const localStorage = {getItem: () => disk, setItem: (_, value) => { disk = value; }};
  function tab() {
    const callbacks = {}, timers = new Map();
    let serial = 0;
    const window = {
      addEventListener(name, fn) { callbacks[name] = fn; },
      setTimeout(fn) { timers.set(++serial, fn); return serial; }
    };
    const make = vm.runInNewContext(read('mix/01c_sound_panel.js') + '\n;__xenSoundStore',
      {window, localStorage, clearTimeout: id => timers.delete(id)});
    const store = make({prefix: 'h:', storage: 'k', format: 'test',
      clean: x => ({level: x.level}), factory: () => [{id:'factory:X', name:'X', params:{level:1}}]});
    return {store, notify: () => callbacks.storage({key:'k'}), tick: () => {
      for (const fn of [...timers.values()]) fn();
    }};
  }
  const a = tab(), b = tab();
  if (readOnNotification) a.store.subscribe(() => a.store.list());
  a.store.edit('h:factory:X', {level:2});
  const id = b.store.saveAs('h:factory:X', 'Other');
  if (!id) throw Error('Fixture failed to save a sound');
  a.notify();
  a.tick();
  const reopened = tab().store;
  check('two tabs, reload in subscriber = ' + readOnNotification,
    [!!reopened.find(id), reopened.params('h:factory:X').level], [true, 2]);
}
async function wave() {
  // Stall the first worker before the graph. Use the public job id only.
  const calls = [];
  class Worker {
    postMessage(data) { calls.push(data.jobId); }
    terminate() {}
  }
  const host = {URL};
  const dsp = new Function('window', 'Worker', read('post-oct/015c-xen-wave-dsp-w01.js') +
    ';return window.__XenWaveDSPW01')(host, Worker);
  const request = {jobId:'mix', documentId:'d', revision:1, channels:[new Float32Array(128)],
    sampleRate:48000, nodes:[{type:'gain'}, {type:'psyLabFx'}], range:{start:0,end:128}};
  const pending = dsp.render(request).then(() => 'resolved', e => e.name);
  try {
    await new Promise(resolve => setImmediate(resolve));
    if (!calls.length) throw Error('Fixture did not reach worker');
    const cancelled = dsp.cancel('mix');
    if (!cancelled) dsp.cancelDocument('d'); // cleanup, never counted as a parent cancellation
    check('cancel mixed render by public id', [cancelled, await pending], [true, 'AbortError']);
  } finally { dsp.dispose(); }
}
// Make a stranded promise visible even if Node would exit with no active handles.
const watchdog = setTimeout(() => {
  console.error('Audit incomplete: a handoff or render did not settle.');
  process.exit(2);
}, 15000);
(async () => {
  await roomBus();
  soundStore(false);
  soundStore(true);
  await wave();
  console.log(JSON.stringify({failures}));
  if (failures && process.argv.includes('--check')) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 2; }).finally(() => clearTimeout(watchdog));
