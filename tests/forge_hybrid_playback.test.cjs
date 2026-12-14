'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Hybrid Forge skips idle donor identity checks and cancels rendering on deselection', async () => {
  const source = fs.readFileSync('src/forge/hybrid/08_playback_controller.js', 'utf8');
  const createRuntime = vm.runInThisContext(source + '\n__createF352PlaybackRuntime');
  const subscriptions = [];
  const subscribe = listener => {
    subscriptions.push(listener);
    return () => {};
  };
  const donor = { selected: false, phase: 'idle' };
  let key = 'carrier-a';
  let identityReads = 0;
  let invalidations = 0;
  let stops = 0;
  let resolveRender;
  const runtime = createRuntime({
    pipeline: {
      invalidate: () => { invalidations++; },
      render: () => new Promise(resolve => { resolveRender = resolve; }),
      getSnapshot: () => ({ result: null }),
    },
    identity: () => { identityReads++; return key; },
    capture: () => ({ key }),
    pe: { subscribe, getState: () => ({}) },
    Vt: {
      subscribe,
      getSnapshot: () => donor,
      stop: () => { stops++; donor.phase = 'idle'; },
    },
    xt: { stop: () => {} },
    __F352Worker: { cancel: () => {} },
    __F341Workbench: { subscribe },
    __F352Session: { subscribe },
    subscribeTuning: subscribe,
  });
  runtime.attach();
  for (const listener of subscriptions) listener();
  assert.equal(identityReads, 0);
  assert.equal(invalidations, 0);

  donor.selected = true;
  subscriptions[1]();
  assert.equal(identityReads, 1);
  assert.equal(invalidations, 1);
  key = 'carrier-b';
  subscriptions[0]();
  assert.equal(identityReads, 2);
  assert.equal(invalidations, 2);

  const rendering = runtime.render();
  donor.phase = 'rendering';
  donor.selected = false;
  subscriptions[1]();
  assert.equal(identityReads, 2);
  assert.equal(invalidations, 3);
  assert.equal(stops, 1);
  resolveRender({ key });
  await assert.rejects(rendering, { name: 'AbortError' });

  key = 'carrier-c';
  subscriptions[0]();
  assert.equal(identityReads, 2);
  donor.selected = true;
  subscriptions[1]();
  assert.equal(identityReads, 3);
  assert.equal(invalidations, 4);
});
