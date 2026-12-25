'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function loadDigitMath() {
  const code = read('src/ui/11_digit_input.js');
  const ctx = {
    globalThis: null,
    P: {
      createElement() {},
      useState: v => [typeof v === 'function' ? v() : v, () => {}],
      useEffect() {},
      useRef: v => ({ current: v })
    }
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(code, ctx, { filename: 'src/ui/11_digit_input.js' });
  return ctx.__XenDigitMath;
}

function loadQuickPressHelper() {
  const code = require('./helpers/load_section.cjs').readQuickDockAndRack();
  const match = code.match(/function __xenQuickPressProps\([\s\S]*?\n\}/);
  assert.ok(match, '__xenQuickPressProps helper must exist in Quick Rack module');
  const ctx = {};
  vm.runInNewContext(match[0] + '; this.fn = __xenQuickPressProps;', ctx);
  return ctx.fn;
}

test('Quick Rack: __xenQuickPressProps triggers immediately on pointerdown without double-firing on click', () => {
  const makeProps = loadQuickPressHelper();
  const calls = [];
  const props = makeProps(ev => calls.push({ type: ev.type, shift: !!ev.shiftKey }));
  const btn = {};
  let prevented = false;

  // Primary mouse press fires immediately on pointerdown
  props.onPointerDown({
    type: 'pointerdown',
    button: 0,
    ctrlKey: false,
    shiftKey: true,
    currentTarget: btn,
    preventDefault() { prevented = true; }
  });
  assert.equal(calls.length, 1, 'fires immediately on pointerdown');
  assert.equal(calls[0].shift, true, 'preserves shift modifier on pointerdown');
  assert.equal(prevented, true, 'prevents text selection on shift+pointerdown');

  // Subsequent click from the same press must NOT double-fire
  props.onClick({
    type: 'click',
    detail: 1,
    shiftKey: true,
    currentTarget: btn,
    preventDefault() {}
  });
  assert.equal(calls.length, 1, 'subsequent click after pointerdown is deduplicated');

  // Right-click (button 2) and Ctrl+click (macOS context menu) must NOT trigger
  props.onPointerDown({ type: 'pointerdown', button: 2, ctrlKey: false, currentTarget: btn, preventDefault() {} });
  props.onPointerDown({ type: 'pointerdown', button: 0, ctrlKey: true, currentTarget: btn, preventDefault() {} });
  assert.equal(calls.length, 1, 'ignores right-click and ctrl-click on pointerdown');

  // Keyboard activation (Enter -> click) fires cleanly even after a drag-off press
  props.onPointerDown({ type: 'pointerdown', button: 0, ctrlKey: false, currentTarget: btn, preventDefault() {} });
  assert.equal(calls.length, 2);
  props.onKeyDown({ key: 'Enter', currentTarget: btn });
  props.onClick({ type: 'click', detail: 0, currentTarget: btn, preventDefault() {} });
  assert.equal(calls.length, 3, 'keyboard Enter activation works after prior pointerdown');

  // Synthetic .click() without prior pointerdown still works
  const freshBtn = {};
  props.onClick({ type: 'click', detail: 0, currentTarget: freshBtn, preventDefault() {} });
  assert.equal(calls.length, 4, 'synthetic click works cleanly');
});

test('Quick Rack: tiles, mute switches, and lane tabs are wired to pointerdown', () => {
  const src = require('./helpers/load_section.cjs').readQuickDockAndRack();
  const uses = src.match(/\.\.\.__xenQuickPressProps\(/g) || [];
  assert.ok(uses.length >= 3, 'Quick Rack tiles, mute row, and lane tabs all use __xenQuickPressProps');
  assert.match(src, /className:\s*['"]xen-quick-tile['"][\s\S]*?\.\.\.__xenQuickPressProps\(/);
  assert.match(src, /['"]data-quick-mute['"]:\s*kind[\s\S]*?\.\.\.__xenQuickPressProps\(/);
  assert.doesNotMatch(src, /Mixing Desk wieder ins Quick Rack/, 'residual German Quick Rack tooltip cleaned');
});

test('Digit-slot math: invisible leading zeros, direct digit replacement, draft clamping, and place stepping', () => {
  const M = loadDigitMath();

  // Leading-zero detection: 80 in 3-digit BPM field -> slot 0 is leading zero, slots 1-2 visible
  assert.equal(M.resolveDigits(320), 3);
  assert.equal(M.resolveDigits(16), 2);
  assert.equal(M.formatPadded(80, 3), '080');
  assert.equal(M.firstSignificantIndex('080'), 1);
  assert.equal(M.formatPadded(4, 2), '04');
  assert.equal(M.firstSignificantIndex('04'), 1);

  // Promoting leading-zero slot 0 of 80 -> 180
  const promoteBpm = M.replaceSlot('080', 0, '1', 20, 320);
  assert.equal(promoteBpm.nextText, '180');
  assert.equal(promoteBpm.inRange, true);
  assert.equal(promoteBpm.clampedValue, 180);
  assert.equal(promoteBpm.nextSlot, 1);

  // Promoting leading-zero slot 0 of 4 bars -> 14 bars
  const promoteBars = M.replaceSlot('04', 0, '1', 1, 16);
  assert.equal(promoteBars.nextText, '14');
  assert.equal(promoteBars.inRange, true);
  assert.equal(promoteBars.clampedValue, 14);

  // Replacing slot 0 of 200 -> 100 never collapses 200 to 20
  const edit200 = M.replaceSlot('200', 0, '1', 20, 320);
  assert.equal(edit200.nextText, '100');
  assert.equal(edit200.clampedValue, 100);

  // Out-of-range intermediate draft: 190 -> typing '2' in hundreds (max=240) holds '290' draft, then '1' -> 210
  const draftStep1 = M.replaceSlot('190', 0, '2', 20, 240);
  assert.equal(draftStep1.nextText, '290');
  assert.equal(draftStep1.inRange, false);
  assert.equal(draftStep1.nextSlot, 1);
  const draftStep2 = M.replaceSlot(draftStep1.nextText, draftStep1.nextSlot, '1', 20, 240);
  assert.equal(draftStep2.nextText, '210');
  assert.equal(draftStep2.inRange, true);
  assert.equal(draftStep2.clampedValue, 210);

  // Place-value stepping (hundreds / tens / ones)
  assert.equal(M.stepAtSlot(120, 3, 0, 1, 20, 320), 220);
  assert.equal(M.stepAtSlot(120, 3, 1, 1, 20, 320), 130);
  assert.equal(M.stepAtSlot(120, 3, 2, -1, 20, 320), 119);
  assert.equal(M.stepAtSlot(80, 3, 0, 1, 20, 320), 180);
});

test('Spectral Forge: Tempo, Bars, Counts use digit-slot editing; Segments unified to Counts; Morph labels in English', () => {
  const rack = read('src/factories/ForgeTransportRack.js');
  const zDef = require('./helpers/load_section.cjs').readForgeHearingUi();
  const bars = read('src/rooms/01_lab_sub_labs.js');
  const morph = read('src/forge/editor/02_tools_and_audio_inputs.js');
  const css = read('styles/areas/028_inline-028.css');

  // Tempo, Bars, Counts wired to digit-slot input
  assert.match(rack, /__XenDigitInput/);
  assert.match(rack, /data-forge-tempo-digits/);
  assert.match(rack, /digitSlots:true/);
  assert.match(zDef, /globalThis\.__XenDigitInput/);
  assert.match(bars, /digitSlots=false/);

  // Segments unified to Counts in Spectral Forge Play Rack
  assert.match(rack, /label:'Counts'/);
  assert.doesNotMatch(rack, /label:'Segments'/);
  assert.doesNotMatch(rack, /'Segments'/);

  // Invisible idle leading zeros revealed on active/hover in CSS
  assert.match(css, /\.xen-digit\.is-leading-zero\{color:transparent\}/);
  assert.match(css, /\.xen-digit\.is-active\{/);

  // Morph labels translated to English
  assert.match(morph, /label:\s*["']Warp["']/);
  assert.match(morph, /label:\s*["']Bulge["']/);
  assert.match(morph, /label:\s*["']Pinch["']/);
  assert.match(morph, /label:\s*["']Swirl ↻["']/);
  assert.match(morph, /label:\s*["']Swirl ↺["']/);
  assert.doesNotMatch(morph, /Verziehen|Woelben|Schrumpfen|Kreisel/);
});

test('Digit-slot math (decimals): fixed-point formatting, parsing, slot replacement, stepping without IEEE-754 drift', () => {
  const M = loadDigitMath();

  assert.equal(M.formatFixedDigits(108, 3, 1), '1080');
  assert.equal(M.formatFixedDigits(93.5, 3, 1), '0935');
  assert.equal(M.formatFixedDigits(440.25, 4, 1), '04403');
  assert.equal(M.parseFixedDigits('0935', 1), 93.5);
  assert.equal(M.parseFixedDigits('04400', 1), 440);

  // Clamp value with decimal precision
  assert.equal(M.clampValue(999.4, 20, 400, 1), 400);
  assert.equal(M.clampValue(12.3, 20, 400, 1), 20);
  assert.equal(M.clampValue(108.15, 20, 400, 1), 108.2);

  // Replace fractional slot without shifting integer places
  const frac = M.replaceFixedSlot('0935', 3, '8', 20, 400, 1);
  assert.equal(frac.nextText, '0938');
  assert.equal(frac.rawValue, 93.8);
  assert.equal(frac.clampedValue, 93.8);
  assert.equal(frac.inRange, true);
  assert.equal(frac.nextSlot, 3);

  // Replace integer hundreds slot into intermediate out-of-range draft
  const draft = M.replaceFixedSlot('0935', 0, '5', 20, 400, 1);
  assert.equal(draft.nextText, '5935');
  assert.equal(draft.inRange, false);
  assert.equal(draft.clampedValue, 400);
  assert.equal(draft.nextSlot, 1);

  // Place-value stepping across integer and tenths slots (no 0.1+0.2 drift)
  assert.equal(M.stepFixedAtSlot(108.1, 3, 1, 3, 1, 20, 400), 108.2);
  assert.equal(M.stepFixedAtSlot(108.2, 3, 1, 3, 1, 20, 400), 108.3);
  assert.equal(M.stepFixedAtSlot(93.5, 3, 1, 2, 1, 20, 400), 94.5);
  assert.equal(M.stepFixedAtSlot(93.5, 3, 1, 1, 1, 20, 400), 103.5);
  assert.equal(M.stepFixedAtSlot(93.5, 3, 1, 0, 1, 20, 400), 193.5);
  assert.equal(M.stepFixedAtSlot(440.0, 4, 1, 4, -1, 20, 2000), 439.9);
  assert.equal(M.stepFixedAtSlot(93.5, 3, 1, 2, 1, 20, 400, { altKey: true }), 93.6);
  assert.equal(M.stepFixedAtSlot(93.5, 3, 1, 2, 1, 20, 400, { shiftKey: true }), 103.5);
});

test('Multitrack and Live Room Tempo/Hz controls are unified onto __XenDigitInput', () => {
  const mt = read('src/post-oct/032-xen-room-multitrack-dsp.js');
  const live = require('./helpers/load_section.cjs').readMonitoringAndMasterRack();
  const rf = read('src/runtime/instrument/11_recording_and_granular_controls.js');
  const css = read('styles/areas/028_inline-028.css');

  assert.match(mt, /globalThis\.__XenDigitInput/);
  assert.match(mt, /'data-xmt-tempo-digits':'true'/);
  assert.match(mt, /commitOnBlurOrEnter:!0/);

  assert.match(live, /["']data-xen-grid-base-digits["']:\s*["']true["']/);
  assert.match(live, /["']data-xen-live-tempo-digits["']:\s*["']true["']/);
  assert.match(live, /["']data-xen-tempo-ramp-to["']:\s*(?:!0|true)/);
  assert.match(live, /["']data-xen-take-bpm-digits["']:\s*["']true["']/);
  assert.match(live, /["']data-xen-main-room-tempo["']:\s*["']true["']/);

  assert.match(rf, /["']data-xen-tonal-anchor-digits["']:\s*["']true["']/);
  assert.match(css, /\.xen-digit-sep/);
});

