'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'src/startup/02_runtime_hygiene.js'), 'utf8');
const bridge = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/desktop_bridge.js'), 'utf8');
const start = source.indexOf('const __xenVisualClock=');
const end = source.indexOf('const __xenFocusArbitrator=', start);
assert.ok(start >= 0 && end > start);
const clockCode = source.slice(start, end);
const a = bridge.indexOf('  /* AVS-01 BEGIN:');
const b = bridge.indexOf('  /* AVS-01 END */', a);
const adapter = a >= 0 && b > a ? bridge.slice(a, b) : '';

function setup({ patched = true, electron = true, direct = true, native = false, beforeClock = false, timestamp = true, quantum = 0, speakerDelay = 0 } = {}) {
  let ms = 5000, sec = 2;
  const events = {};
  const window = { devicePixelRatio: 1, __xenDesktopRuntime: electron ? 'electron' : undefined,
    addEventListener(name, fn) { events[name] = fn; } };
  const document = { addEventListener(name, fn) { events[name] = fn; } };
  const sandbox = vm.createContext({ window, document, performance: { now: () => ms } });
  if (patched && beforeClock) vm.runInContext(adapter, sandbox);
  vm.runInContext(clockCode + '\nwindow.__XenVisualClock = __xenVisualClock;', sandbox);
  if (patched && !beforeClock) vm.runInContext(adapter, sandbox);
  if (beforeClock) events.DOMContentLoaded?.();
  const clock = window.__XenVisualClock;
  events.load?.();
  assert.equal(window.__XenVisualClock, clock, 'install must be idempotent');
  const ctx = { state: 'running', sampleRate: 48000, outputLatency: 0,
    __xenSkipDesktopTap: direct, __xenNative: native,
    get currentTime() { return quantum ? Math.floor(sec / quantum) * quantum : sec; },
    getOutputTimestamp() { if (!timestamp) return null; return { contextTime: sec - speakerDelay, performanceTime: ms }; } };
  let origin = 2, state = clock.create(ctx, origin);
  return { clock, ctx, tick(dt, audioDt = dt) {
    ms += dt; sec += audioDt / 1000;
    const value = clock.step(state, ctx, origin, ms);
    return { value, lag: Math.max(0, clock.audioNow(ctx) - origin) - value };
  }, seek(lead = 0) {
    origin = ctx.currentTime + lead;
    clock.invalidateAnchor(state, ctx, origin);
  } };
}

const frames = [16.667, 16.667, 250, 16.667, 16.667, 190, 16.667, 16.667, 16.667];
const series = opts => { const p = setup(opts); return frames.map(dt => p.tick(dt)); };

test('late paints in direct Electron previews recover rather than accumulate phase debt', () => {
  const baseline = series({ patched:false });
  assert.ok(Math.max(...baseline.map(x => x.lag)) > .08, 'negative control must reproduce the historical defect');
  for (const beforeClock of [false, true]) {
    const candidate = series({ beforeClock });
    assert.ok(Math.max(...candidate.map(x => x.lag)) <= .025, 'direct preview lag exceeded one-frame budget');
    for (let i=1;i<candidate.length;i++) assert.ok(candidate[i].value >= candidate[i-1].value);
  }
});

test('non-Electron, unmarked and native routes exactly preserve shared behavior', () => {
  for (const opts of [{electron:false}, {direct:false}, {native:true}])
    assert.deepEqual(series(opts), series({...opts, patched:false}));
});

test('ordinary refresh rates, coarse render quanta and repeated stalls remain bounded', () => {
  for (const hz of [60,75,120,144]) for (const quantum of [0,1024/48000,2048/48000]) {
    const p = setup({quantum});
    let last = 0;
    for (let i=0;i<hz*3;i++) {
      const {value,lag} = p.tick(i%37===15 ? 220 : 1000/hz);
      assert.ok(lag <= .025+1e-8, 'lag budget exceeded');
      assert.ok(value+1e-8 >= last, 'unexpected backward jump');
      last = value;
    }
  }
});

test('scheduled start, frozen audio clock, suspend and seek do not invent playback', () => {
  const p = setup();
  p.seek(.1);
  assert.equal(p.tick(40).value, 0);
  assert.ok(p.tick(80).value <= .025);
  for (let i=0;i<30;i++) p.tick(16.667);
  const initial = p.tick(16.667).value;
  let last = initial;
  for (let i=0;i<30;i++) {
    const value = p.tick(16.667,0).value;
    assert.ok(value >= last-1e-8, 'frozen audio must not snap backward');
    assert.ok(value <= initial+.065, 'frozen audio must not allow runaway playhead');
    last = value;
  }
  p.ctx.state = 'suspended';
  const stopped = p.tick(100,0).value;
  assert.equal(p.tick(100,0).value, stopped);
  p.ctx.state = 'running';
  p.seek();
  assert.ok(p.tick(16.667).value <= .025);
});

test('large preview buffers track an independent sample timeline between callbacks', () => {
  for (const frames of [4096, 8192]) for (const timestamp of [true, false]) {
    const quantum = frames / 48000;
    const p = setup({quantum, timestamp});
    let worst = 0, last = 0;
    for (let i=1; i<=180; i++) {
      const {value} = p.tick(1000/60);
      assert.ok(value >= last - 1e-8, JSON.stringify({i,value,last,frames,timestamp}));
      last = value;
      // Independent continuous source, never the quantized clock under test.
      if (i > 30) worst = Math.max(worst, Math.abs(i / 60 - value));
    }
    assert.ok(worst < .025, frames+' samples, timestamp='+timestamp+', error='+worst);
    const held = p.tick(500,0).value;
    assert.ok(held <= last + quantum + .001);
    assert.equal(p.tick(500,0).value, held);
    p.seek(.2);
    assert.equal(p.tick(15,0).value, 0);
  }
});

test('a fresh speaker timestamp behind the render cursor vetoes extra extrapolation', () => {
  const quantum = 8192 / 48000;
  const p = setup({quantum, speakerDelay: .2});
  for (let i=0; i<180; i++) {
    const {value} = p.tick(1000/60);
    assert.ok(value <= Math.max(0, p.ctx.currentTime - 2) + .045001);
  }
});
