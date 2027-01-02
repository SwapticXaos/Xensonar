'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DIRECT_SYNTH_ADAPTER } = require('./helpers/direct_synth_adapter.cjs');

const ROOT = path.resolve(__dirname, '..');

function loadPsyLabSandbox({ liveHoldsSustain = false } = {}) {
  const winListeners = new Map();
  const docListeners = new Map();
  const storage = new Map();
  const hostLog = [];
  const activeVoices = new Map();
  const activeLanes = new Set();

  const mockHost = {
    start(lane, keyId, id, hz) {
      activeLanes.add(lane);
      activeVoices.set(`${lane}:${keyId}`, { id, hz });
      hostLog.push(['start', lane, keyId]);
      return true;
    },
    stop(lane, keyId, fast) {
      activeVoices.delete(`${lane}:${keyId}`);
      hostLog.push(['stop', lane, keyId, !!fast]);
    },
    allOff(lane) {
      for (const k of [...activeVoices.keys()]) {
        if (!lane || k.startsWith(`${lane}:`)) activeVoices.delete(k);
      }
      hostLog.push(['allOff', lane || 'all']);
    },
    drop(lane) {
      for (const k of [...activeVoices.keys()]) {
        if (!lane || k.startsWith(`${lane}:`)) activeVoices.delete(k);
      }
      if (lane) activeLanes.delete(lane);
      else activeLanes.clear();
      hostLog.push(['drop', lane || 'all']);
    },
    panic() {
      activeVoices.clear();
      activeLanes.clear();
      hostLog.push(['panic']);
    },
    has(lane, keyId) {
      return activeVoices.has(`${lane}:${keyId}`);
    },
    keys(lane) {
      return [...activeVoices.keys()].filter(k => !lane || k.startsWith(`${lane}:`));
    },
    gain() {},
    bend() {},
    macro() {},
    prepare() {},
    status() {
      return { lanes: [...activeLanes], active: activeVoices.size };
    }
  };

  const doc = {
    hidden: false,
    addEventListener(ev, fn) {
      if (!docListeners.has(ev)) docListeners.set(ev, new Set());
      docListeners.get(ev).add(fn);
    },
    removeEventListener(ev, fn) {
      docListeners.get(ev)?.delete(fn);
    },
    dispatch(ev) {
      for (const fn of docListeners.get(ev) || []) fn({ type: ev });
    }
  };

  const win = {
    addEventListener(ev, fn) {
      if (!winListeners.has(ev)) winListeners.set(ev, new Set());
      winListeners.get(ev).add(fn);
    },
    removeEventListener(ev, fn) {
      winListeners.get(ev)?.delete(fn);
    },
    dispatch(ev) {
      for (const fn of winListeners.get(ev) || []) fn({ type: ev });
    }
  };

  let holdSustain = liveHoldsSustain;
  const sandbox = {
    console,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    JSON,
    Date,
    Promise,
    TypeError,
    Error,
    performance: { now: () => 1000 },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    window: win,
    document: doc,
    __xenLoadDeferred: name => (name === 'psylab' ? { LiveHost: mockHost } : null),
    __XenLiveHolds: { snapshot: () => ({ octave: false, sustain: holdSustain, swell: false, damp: false }) }
  };
  sandbox.globalThis = sandbox;
  sandbox.window.window = sandbox.window;

  const ctx = vm.createContext(sandbox);
  const regSrc = fs.readFileSync(path.join(ROOT, 'src/mix/01b_synth_registry.js'), 'utf8');
  const catSrc = fs.readFileSync(path.join(ROOT, 'src/mix/02_performance_catalog.js'), 'utf8');
  vm.runInContext(DIRECT_SYNTH_ADAPTER, ctx);
  vm.runInContext(regSrc + '\nglobalThis.__XenSynthRegistry = __XenSynthRegistry;', ctx);
  vm.runInContext(catSrc + '\nglobalThis.__XenPsyLab = __XenPsyLab;', ctx);

  return {
    psy: sandbox.__XenPsyLab,
    reg: sandbox.__XenSynthRegistry,
    win,
    doc,
    hostLog,
    activeVoices,
    setLiveHoldSustain: v => { holdSustain = !!v; }
  };
}

test('PsyLab panic() clears stuck sustaining latch so re-entering PsyLab stops notes normally', () => {
  const { psy, hostLog, activeVoices } = loadPsyLabSandbox();
  psy.sustain(true);
  assert.equal(psy.isSustaining(), true);
  psy.start('keyboard', 'KeyA', 'psylab:factory:Liquid Bell', 220, 0.8);
  psy.stop('keyboard', 'KeyA');
  assert.equal(activeVoices.size, 1, 'while sustain is active, note-off is deferred');

  psy.panic();
  assert.equal(psy.isSustaining(), false, 'panic() must reset sustaining to false');

  hostLog.length = 0;
  psy.start('keyboard', 'KeyB', 'psylab:factory:Liquid Bell', 330, 0.8);
  psy.stop('keyboard', 'KeyB');
  assert.equal(activeVoices.size, 0, 'after panic(), subsequent PsyLab notes must release immediately on keyup');
  assert.ok(hostLog.some(e => e[0] === 'stop' && e[1] === 'keyboard' && e[2] === 'KeyB'));
});

test('PsyLab drop(lane) self-heals orphaned sustaining latch when switching away and back to PsyLab', () => {
  const { psy, activeVoices, setLiveHoldSustain } = loadPsyLabSandbox({ liveHoldsSustain: false });
  psy.sustain(true);
  psy.start('keyboard', 'KeyA', 'psylab:factory:Velvet Choir', 220, 0.8);
  psy.stop('keyboard', 'KeyA');
  assert.equal(activeVoices.size, 1, 'note hangs while orphaned sustain latch is true');

  // User switches Keyboard to a non-PsyLab sound -> drop('keyboard')
  psy.drop('keyboard');
  assert.equal(activeVoices.size, 0);
  assert.equal(psy.isSustaining(), false, 'orphaned sustain latch must self-heal when last PsyLab lane drops and no sustain key is physically held');

  // User switches back to PsyLab and plays again
  psy.start('keyboard', 'KeyC', 'psylab:factory:Velvet Choir', 440, 0.8);
  psy.stop('keyboard', 'KeyC');
  assert.equal(activeVoices.size, 0, 'notes played after switching back to PsyLab must not sustain forever');

  // Deliberate physical sustain held while switching must still be respected
  setLiveHoldSustain(true);
  psy.sustain(true);
  psy.start('keyboard', 'KeyD', 'psylab:factory:Velvet Choir', 440, 0.8);
  psy.drop('keyboard');
  assert.equal(psy.isSustaining(), true, 'deliberate physically held sustain remains active');
});

test('document visibilitychange(hidden) clears PsyLab sustaining latch and releases deferred notes', () => {
  const { psy, doc, activeVoices } = loadPsyLabSandbox();
  psy.sustain(true);
  psy.start('keyboard', 'KeyE', 'psylab:factory:Liquid Bell', 261.63, 0.8);
  psy.stop('keyboard', 'KeyE');
  assert.equal(activeVoices.size, 1);

  doc.hidden = true;
  doc.dispatch('visibilitychange');
  assert.equal(psy.isSustaining(), false, 'hidden document must clear sustain');
  assert.equal(activeVoices.size, 0, 'deferred PsyLab voices must be released on visibility hidden');
});

test('LiveHost.silence(lane) sends worklet allOff() and Zke/MPe harden sustain release paths', () => {
  const psylabSrc = fs.readFileSync(path.join(ROOT, 'src/post-oct/034-xen-room-psylab.js'), 'utf8');
  assert.match(
    psylabSrc,
    /function silence\(lane\)\{[\s\S]*?engines\.get\(lane\)\?\.engine\.allOff\(\)/,
    'LiveHost.silence(lane) must dispatch allOff() directly to the lane worklet engine'
  );

  const wsSrc = fs.readFileSync(path.join(ROOT, 'src/rhythm/04_workspace_and_transport.js'), 'utf8');
  assert.match(wsSrc, /const\s+cancel\s*=\s*\(\)\s*=>\s*\{\s*setSustain\(!1\);\s*setSwell\(!1\);\s*setDamp\(!1\);\s*\}/, 'Zke blur/visibility handler must cancel sustain');
  assert.match(wsSrc, /const\s+wasSustain\s*=\s*holds\.setSustainHoldActive\(false\)/, 'MPe releaseAll must clear sustain before allOff');
  assert.match(wsSrc, /__XenPsyLab\.isSustaining\?\.\(\)\s*===\s*true/, 'Escape panic must fire even if owner.keys is empty while PsyLab sustain is latched');
  assert.match(wsSrc, /else\s+if\s*\(\s*result\.route\s*===\s*['"]momentary-hold-keydown['"]\s*\)\s*\{\s*previous\.control\s*=\s*true/, 'Shift-modified sustain keydown must upgrade existing key ownership');
  assert.match(wsSrc, /if\s*\(\s*!releaseOwned\(i\)\s*&&\s*Yw\(i\)\s*\)/, 'unowned sustain keyup must still clear sustain hold');
});

test('User Guide & Controls displays Contact/Feedback/Paypal-Support always and Browser-Version link only on Desktop', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/myzel/01_effect_mapping.js'), 'utf8');
  assert.ok(src.includes('Contact/Feedback/Paypal-Support : '), 'User Guide must include Contact/Feedback/Paypal-Support label');
  assert.ok(src.includes('stefan.ruthenfranz@gmail.com'), 'User Guide must include support email');
  assert.ok(src.includes('Browser-Version: '), 'User Guide must include Browser-Version label');
  assert.ok(src.includes('https://swapticxaos.github.io/Xensonar/'), 'User Guide must include browser version URL');
  assert.match(
    src,
    /const\s+isDesktop\s*=\s*typeof\s+window\s*!==\s*["']undefined["']\s*&&\s*window\.__XenDesktop\?\.isDesktop\s*===\s*true;[\s\S]*?isDesktop\s*&&\s*u\.jsxs\(\s*["']div["']\s*,\s*\{\s*["']data-xen-desktop-browser-link["']\s*:\s*["']true["']/,
    'Browser-Version link must be gated strictly on window.__XenDesktop?.isDesktop === true'
  );
  assert.ok(src.includes('window.__XenDesktop.openExternal(browserUrl)'), 'Desktop Browser-Version link should open via native openExternal bridge');
});
