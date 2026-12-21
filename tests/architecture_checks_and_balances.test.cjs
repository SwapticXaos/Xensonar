'use strict';

/**
 * Checks & Balances Verification Suite
 *
 * 1. Verifies the global defensive runtime hygiene primitives (`__xenObserveElement`,
 *    `__xenObserveResize`, `__xenSafeReadJsonStorage`) prevent null/non-Element observer
 *    crashes and corrupted localStorage crashes.
 * 2. Executes all five independent architectural auditors from `tools/arch_check.cjs`
 *    (Runtime Safety, Scope & Manifest Integrity, Monolith Size Budgets, Compact
 *    Delivery Budget, and International Onboarding / Clean-UI).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const arch = require('../tools/arch_check.cjs');

function loadRuntimeHygiene(extraGlobals = {}) {
  class MockNode {}
  class MockElement extends MockNode {}
  const observed = [];
  const mutObserved = [];
  let disconnected = 0;
  class MockResizeObserver {
    constructor(cb) {
      this.cb = cb;
    }
    observe(target) {
      if (!(target instanceof MockElement)) {
        throw new TypeError('ResizeObserver.observe: Argument 1 is not an object.');
      }
      observed.push(target);
    }
    disconnect() {
      disconnected++;
    }
  }
  class MockMutationObserver {
    constructor(cb) {
      this.cb = cb;
    }
    observe(target, opts) {
      if (!(target instanceof MockNode)) {
        throw new TypeError('MutationObserver.observe: Argument 1 is not a Node.');
      }
      mutObserved.push({ target, opts });
    }
    disconnect() {
      disconnected++;
    }
  }
  const sandbox = {
    Node: MockNode,
    Element: MockElement,
    ResizeObserver: MockResizeObserver,
    MutationObserver: MockMutationObserver,
    DOMException,
    URL,
    Blob,
    console,
    setTimeout,
    clearTimeout,
    performance: { now: () => 1000 },
    ...extraGlobals,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const src = fs.readFileSync(path.join(ROOT, 'src/startup/02_runtime_hygiene.js'), 'utf8');
  vm.runInContext(src, sandbox, { filename: 'src/startup/02_runtime_hygiene.js' });
  return { sandbox, MockNode, MockElement, observed, mutObserved, getDisconnected: () => disconnected };
}

test('__xenObserveElement & __xenObserveResize ignore null/non-Element targets without throwing', () => {
  const { sandbox, MockElement, observed, getDisconnected } = loadRuntimeHygiene();
  const realNode = new MockElement();
  const observer = new sandbox.ResizeObserver(() => {});

  assert.equal(sandbox.__xenObserveElement(observer, null), false);
  assert.equal(sandbox.__xenObserveElement(observer, undefined), false);
  assert.equal(sandbox.__xenObserveElement(observer, {}), false);
  assert.equal(sandbox.__xenObserveElement(observer, 'not-an-element'), false);
  assert.equal(observed.length, 0);

  assert.equal(sandbox.__xenObserveElement(observer, realNode), true);
  assert.equal(observed.length, 1);

  // __xenObserveResize cleans up immediately when no valid Elements are supplied
  const emptyHandle = sandbox.__xenObserveResize([null, undefined, {}], () => {});
  assert.equal(emptyHandle.observer, null);
  assert.doesNotThrow(() => emptyHandle.disconnect());
  assert.equal(getDisconnected(), 1);

  // __xenObserveResize observes valid Elements and skips invalid ones
  const mixedHandle = sandbox.__xenObserveResize([null, realNode, {}], () => {});
  assert.ok(mixedHandle.observer);
  assert.equal(observed.length, 2);
  mixedHandle.disconnect();
  assert.equal(getDisconnected(), 2);
});

test('__xenSafeReadJsonStorage & __xenSafeWriteStorage handle missing keys, corrupt JSON, quota and SecurityError', () => {
  const { sandbox, MockNode, mutObserved } = loadRuntimeHygiene();
  const backing = new Map([['ok', '{"bars":4,"bpm":120}'], ['bad', '{broken-json']]);
  const goodStore = {
    getItem: (k) => (backing.has(k) ? backing.get(k) : null),
    setItem: (k, v) => { backing.set(k, String(v)); },
  };
  const blockedStore = {
    getItem: () => { throw new Error('SecurityError: storage denied'); },
    setItem: () => { throw new Error('QuotaExceededError: storage full'); },
  };

  assert.deepEqual({ ...sandbox.__xenSafeReadJsonStorage('ok', null, goodStore) }, { bars: 4, bpm: 120 });
  assert.deepEqual(sandbox.__xenSafeReadJsonStorage('missing', { fallback: true }, goodStore), { fallback: true });
  assert.deepEqual(sandbox.__xenSafeReadJsonStorage('bad', [], goodStore), []);
  assert.equal(sandbox.__xenSafeReadJsonStorage('any', 'safe', blockedStore), 'safe');

  assert.equal(sandbox.__xenSafeWriteStorage('saved', '123', goodStore), true);
  assert.equal(backing.get('saved'), '123');
  assert.equal(sandbox.__xenSafeWriteStorage('saved', '456', blockedStore), false);

  // __xenObserveNode safely guards MutationObserver against null / non-Node targets
  const mo = new sandbox.MutationObserver(() => {});
  const node = new MockNode();
  assert.equal(sandbox.__xenObserveNode(mo, null, { childList: true }), false);
  assert.equal(sandbox.__xenObserveNode(mo, {}, { childList: true }), false);
  assert.equal(mutObserved.length, 0);
  assert.equal(sandbox.__xenObserveNode(mo, node, { childList: true }), true);
  assert.equal(mutObserved.length, 1);
});

test('Checks & Balances: Auditor 1 — Runtime Safety (0 unguarded observers / storage parses)', () => {
  const res = arch.auditRuntimeSafety();
  assert.equal(res.ok, true, `${res.summary}\n${res.findings.join('\n')}`);
});

test('Checks & Balances: Auditor 2 — Scope & Manifest Integrity', () => {
  const res = arch.auditScopeAndManifest();
  assert.equal(res.ok, true, `${res.summary}\n${res.findings.join('\n')}`);
});

test('Checks & Balances: Auditor 3 — Monolith Size Budgets (global non-vendor <= 195 KB & decomposed slices <= 185 KB)', () => {
  assert.ok(arch.BUDGETS.globalNonVendorMaxBytes <= 195 * 1024);
  const res = arch.auditMonolithBudgets();
  assert.equal(res.ok, true, `${res.summary}\n${res.findings.join('\n')}`);
});

test('Checks & Balances: Auditor 4 — Compact Single-File index.html Budget', () => {
  const res = arch.auditCompactDelivery();
  assert.equal(res.ok, true, `${res.summary}\n${res.findings.join('\n')}`);
});

test('Checks & Balances: Auditor 5 — International Onboarding & Clean-UI Parity', () => {
  const res = arch.auditInternationalOnboarding();
  assert.equal(res.ok, true, `${res.summary}\n${res.findings.join('\n')}`);
});
