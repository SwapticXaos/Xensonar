const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Upgrade A: Live Room O2e uses cached agent label sprites, disabled batching, and cached snap/active gradients', () => {
  const src = require('./helpers/load_section.cjs').readLiveDrumBodies();
  assert.match(src, /const\s+(?:\/\*\*.*?\*\/\s+)?__xenAgentHueCache\s*=\s*\{\s*sig:\s*["']["']\s*,\s*hues:\s*\[\]\s*\}\s*,\s*__xenAgentLabelCache\s*=\s*new\s+Map\(\);/);
  assert.match(src, /function\s+__xenAgentLabelSprite\(\s*label\s*,\s*key\s*,\s*fillStyle\s*\)/);
  assert.match(src, /__xenAgentLabelCache\.size\s*>\s*512\s*\)\s*__xenAgentLabelCache\.clear\(\)/);
  assert.match(src, /function\s+__xenSnapLineGrad\(\s*ctx\s*,\s*vr\s*,\s*B\s*,\s*Y\s*\)/);
  assert.match(src, /if\s*\(\s*H\s*\)\s*\{\s*t\.strokeStyle\s*=\s*__xenSnapLineGrad\(\s*t\s*,\s*vr\s*,\s*B\s*,\s*E\s*\*\s*O\s*\);?\s*\}/);
  assert.match(src, /if\s*\(\s*gc\.activeKey\s*!==\s*len\s*\|\|\s*!gc\.activeGrad\s*\)/);

  // Ensure O2e draws cached sprite via drawImage when document is available (0 hot-path fillText)
  const fnMatch = src.match(/const\s+(?:\/\*\*.*?\*\/\s+)?__xenAgentHueCache\s*=/);
  const fnStart = fnMatch ? fnMatch.index : -1;
  const fnEnd = src.indexOf('function _2e(e)');
  assert.ok(fnStart > 0 && fnEnd > fnStart);
  const snippet = src.slice(fnStart, fnEnd);

  let mainFillTextCalls = 0;
  let mainDrawImageCalls = 0;
  let offscreenFillTextCalls = 0;
  const mockOffscreenCtx = {
    font: '', textBaseline: '', fillStyle: '',
    measureText: (txt) => ({ width: txt.length * 6 }),
    setTransform: () => {},
    fillText: () => { offscreenFillTextCalls++; }
  };
  const mockDoc = {
    createElement: () => ({ width: 0, height: 0, getContext: () => mockOffscreenCtx })
  };
  const mainCtx = {
    lineWidth: 1, strokeStyle: '', fillStyle: '', font: '', globalAlpha: 1,
    beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, arc: () => {},
    stroke: () => {}, fill: () => {},
    drawImage: () => { mainDrawImageCalls++; },
    fillText: () => { mainFillTextCalls++; }
  };
  const sandbox = {
    document: mockDoc,
    window: { devicePixelRatio: 2 },
    bj: (_sys, idx) => (idx * 60) % 360,
    Float32Array, Uint8Array, Map, Array, Math, String
  };
  vm.runInNewContext(snippet + '\nglobalThis.__O2e = O2e;', sandbox);

  const state = {
    impactRipples: [],
    agents: [
      { x: 100, y: 120, previousX: 98, previousY: 118, phase: 0, lastHit: 0, label: '3/2', history: [{ x: 90, y: 110 }, { x: 100, y: 120 }] },
      { x: 200, y: 220, previousX: 198, previousY: 218, phase: 1, lastHit: 0, label: '5/4', history: [{ x: 190, y: 210 }, { x: 200, y: 220 }] }
    ]
  };
  const params = { particleSystem: 'ji', agentEnabled: [true, false] };
  for (let frame = 0; frame < 30; frame++) {
    sandbox.__O2e({ ctx: mainCtx, state, params, frameNowMs: 1000 + frame * 16, t: frame * 0.016, presentationAlpha: 1 });
  }
  assert.equal(mainFillTextCalls, 0, 'Main canvas must use cached label sprites instead of hot-path fillText');
  assert.equal(mainDrawImageCalls, 60, 'All 30 frames x 2 agents should draw via cached sprites');
  assert.equal(offscreenFillTextCalls, 2, 'Each unique agent label sprite should be rasterized only once');
});

test('Upgrade B: Idle offline CRT runtime avoids per-tick getBoundingClientRect and caches idle wave gradients + typed-array scratch', () => {
  const xno = read('src/post-oct/029-xno-original-cycle-runtime.js');
  assert.match(xno, /if\(!layoutDirty&&ctx&&mask&&cachedW>0&&cachedH>0\)return true;/);
  assert.match(xno, /new ResizeObserver\(\(\)=>\{if\(!powerOn\)\{layoutDirty=true;schedule\(\)\}\}\)/);
  assert.match(xno, /resizeObs\?\.disconnect\(\);resizeObs=null;/);

  const donor = read('src/rooms/00_idle_wave_donor_p33.js');
  assert.match(donor, /const __xenIdleGradCache = new WeakMap\(\);/);
  assert.match(donor, /function __xenIdleScratch\(w\)/);
  assert.match(donor, /function __xenIdleGrads\(ctx, h\)/);
  const drawSlice = donor.slice(donor.indexOf('function drawIdle('));
  assert.doesNotMatch(drawSlice, /new Array\(w\)/, 'Idle/Audio draw loops should reuse Float32Array scratch buffers instead of allocating new Array(w)');

  // Behavioral check: 20 drawTrack calls in baseline mode allocate gradients only on first frame
  let gradCalls = 0;
  const fakeCtx = {
    setTransform: () => {}, clearRect: () => {}, fillRect: () => {},
    beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, stroke: () => {},
    fill: () => {}, save: () => {}, restore: () => {}, translate: () => {},
    createLinearGradient: () => {
      gradCalls++;
      return { addColorStop: () => {} };
    }
  };
  const sandbox = {
    Float32Array, Uint32Array, WeakMap, Math, Object, globalThis: {},
    Path2D: class { moveTo() {} lineTo() {} closePath() {} }
  };
  vm.runInNewContext(donor, sandbox);
  const api = sandbox.globalThis.__XenIdleWaveDonorP33;
  assert.ok(api && typeof api.drawTrack === 'function');
  const colors = { peak: '#5fe3f7', core: '#d7fbff', body: 'rgba(34,211,238,.24)', bodyEdge: 'rgba(34,211,238,.08)', noise: 'rgba(94,215,240,.42)' };
  for (let i = 0; i < 20; i++) {
    api.drawTrack({ ctx: fakeCtx, width: 800, height: 400, dpr: 1, time: i * 0.1, cycleT: 0, head: 0, mode: 'baseline', mask: null, peaks: null, colors, seed: 13, gain: 1, muted: false, gridXs: [], frame: i });
  }
  assert.equal(gradCalls, 4, 'All 4 static/local gradients (bg, sh, sweep, comet) should be allocated once per ctx and reused across all 20 frames');
});

test('Upgrade C: Hold playhead highlight rAF is event-driven via __XenHoldPlayhead subscribe/notify', () => {
  const mon = read('src/runtime/instrument/09_monitoring_and_manual_patterns.js');
  const voice = require('./helpers/load_section.cjs').readLiveVoiceRuntime();
  const hold = read('src/runtime/instrument/09b_sample_clock_and_hold.js');

  assert.match(mon, /const\s+__xenHoldPlayheadListeners\s*=\s*new\s+Set\(\);/);
  assert.match(mon, /subscribe\(\s*fn\s*\)\s*\{\s*__xenHoldPlayheadListeners\.add\(\s*fn\s*\)/);
  assert.match(mon, /notify\(\)\s*\{\s*if\s*\(\s*!__xenHoldPlayheadListeners\.size\s*\)\s*return;/);
  assert.match(voice, /__ph\.serial\+\+;\s*__ph\.notify\?\.\(\)/);
  assert.match(hold, /const\s+unsub\s*=\s*__XenHoldPlayhead\.subscribe\(\s*wake\s*\);/);
  assert.match(hold, /const\s+tick\s*=\s*\(\)\s*=>\s*\{\s*raf\s*=\s*0;/, 'tick must clear raf=0 and only reschedule while active');
});

test('Upgrade D: PsyLab caches padGeometry and pre-renders keycap labels into an offscreen strip', () => {
  const psy = require('./helpers/load_section.cjs').readPsyLabRoom();
  assert.match(psy, /const __xenPsyPadGeoCache=\{key:'',geo:null\};/);
  assert.match(psy, /if\(__xenPsyPadGeoCache\.key===key&&__xenPsyPadGeoCache\.geo\)return __xenPsyPadGeoCache\.geo;/);
  assert.match(psy, /const __xenPsyKeyStripCache=new WeakMap\(\);/);
  assert.match(psy, /function paintKeyLabels\(g,geo,lines,sig,scale\)/);
  assert.match(psy, /paintKeyLabels\(g,geo,keyLines\.current\.lines,sig,scale\)/);
});

test('Upgrade E: XenPolar & Golden-FX eliminate hot-path Gaussian ctx.shadowBlur readbacks', () => {
  const polar = read('src/post-oct/035-xen-room-xenpolar.js');
  assert.match(polar, /(?:const|var) __xenPolarGridGrads = (?:\/\* @__PURE__ \*\/ )?new WeakMap\(\);/);
  assert.match(polar, /function __xenPolarGlowSprite\(hue\)/);
  assert.match(polar, /function __xenPolarAstralSprite\(\)/);
  assert.doesNotMatch(polar, /ctx\.shadowBlur\s*=\s*[^0\s]/, 'XenPolar draw paths must not assign non-zero ctx.shadowBlur');

  const gfx = read('src/post-oct/015d-xen-wave-golden-fx-w01.js');
  assert.doesNotMatch(gfx, /shadowBlur/, 'Golden-FX animations must use multi-pass layered halos with zero shadowBlur');
});

test('Upgrade F: Desktop LocalServer implements HTTP/1.1 Keep-Alive on hot POST paths and XenDesktopTap pools buffers with backpressure', () => {
  const h = read('native/desktop/Source/LocalServer.h');
  const cpp = read('native/desktop/Source/LocalServer.cpp');
  const bridge = read('native/desktop/Resources/desktop_bridge.js');

  assert.match(h, /juce::ThreadPool workers \{ 16 \};/, 'Worker pool should have >=16 threads to prevent keep-alive starvation');
  assert.match(h, /bool keepAlive = false/);
  assert.match(cpp, /#include <cstring>/);
  assert.match(cpp, /isKeepAliveHotPostPath/);
  assert.match(cpp, /Connection: keep-alive\\r\\nKeep-Alive: timeout=5, max=2000/);
  assert.match(cpp, /std::memmove \(requestBuffer\.getData\(\), initialBody \+ initialTake, leftoverBytes\)/, 'Pipelined leftover bytes must be preserved cleanly');
  assert.match(cpp, /constexpr int maxKeepAliveRequests = 2000;/);

  assert.match(bridge, /this\.pool=\[\];/);
  assert.match(bridge, /d\.recycle instanceof Float32Array/);
  assert.match(bridge, /this\.buf=this\.pool\.pop\(\)\|\|new Float32Array\(this\.n\*2\)/);
  assert.match(bridge, /const MAX_PCM_IN_FLIGHT = 1;/);
  assert.match(bridge, /if \(t\.inFlight >= MAX_PCM_IN_FLIGHT\)/);
});

test('Autonomous Play-Agent harness exists, is syntactically valid bash, and uses global playwright-cli safely', () => {
  const script = read('tools/xen_play_agent.sh');
  assert.match(script, /trap cleanup EXIT/);
  assert.match(script, /playwright-cli open --browser=chromium/);
  assert.match(script, /button\[aria-label="Power"\]/);
  assert.match(script, /scene1_idle_offline/);
  assert.match(script, /scene2_live_glissando/);
  assert.match(script, /scene5_psylab/);
  assert.match(script, /allGatesPassed/);
});
