'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

function loadGridHandleRuntime() {
  const winListeners = new Map();
  const box = {
    console,
    Math,
    Number,
    Object,
    Array,
    WeakMap,
    WeakSet,
    Map,
    Set,
    Float64Array,
    Uint32Array,
    performance: { now: () => 1000 },
    window: {
      addEventListener(type, fn) {
        if (!winListeners.has(type)) winListeners.set(type, new Set());
        winListeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        winListeners.get(type)?.delete(fn);
      }
    },
    document: { activeElement: null },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    __XenEQ: {
      clean: (x) => structuredClone(x),
      get: () => ({ a: [0, 0], b: [1, 1], morph: 0.2 }),
      runtimeMorph() {},
      startGesture() {},
      endGesture() {}
    },
    __XenBassGridPointer: {
      isActive: () => false,
      move: () => false,
      begin: () => false,
      finish: () => false
    },
    __XenBassGrid: { visualRows: () => [] },
    j4: (ev) => ({ x: ev.clientX, y: ev.clientY }),
    clampNum: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    ir: 580,
    __xenGridYs: new Float64Array(64),
    uw: () => [],
    __xenMainKeyboardWindowSize: () => 20,
    __xenPaintActiveNotes() {},
    __xenHeldKeys: { hz: () => [] },
    __xenSnapLineGrad: () => 'rgba(120,255,150,0.9)',
    __xenGridGrads: () => ({ mainKey: '', mainGrad: null })
  };

  vm.createContext(box);
  vm.runInContext(
    read('src/audio/avalanche.js') + '\n' + read('src/runtime/instrument/13_pointer_motion.js'),
    box
  );

  const playfieldSrc = read('src/rhythm/02b_room_shell_and_playfield_handlers.js');
  const hStart = playfieldSrc.indexOf('const __XenGridHandles = Object.freeze(');
  const hEnd = playfieldSrc.indexOf('function mue(', hStart);
  assert(hStart > 0 && hEnd > hStart, 'could not slice __XenGridHandles + due(e)');
  vm.runInContext(
    playfieldSrc.slice(hStart, hEnd) + '\nglobalThis.__handles = __XenGridHandles; globalThis.__due = due;',
    box
  );

  const { compileOne } = require(path.join(__dirname, '..', 'tools/ts_module.cjs'));
  vm.runInContext(compileOne(path.join(__dirname, '..', 'src/ts/live/fieldAgentPhysics.ts')), box);

  const canvasSrc = read('src/rhythm/03b_drum_agents_and_canvas_ui.js');
  const dStart = canvasSrc.indexOf('function __xenDrawGridHandleHover(');
  const dEnd = canvasSrc.indexOf('function V2e(', dStart);
  assert(dStart > 0 && dEnd > dStart, 'could not slice __xenDrawMainGridLayer');
  vm.runInContext(
    canvasSrc.slice(dStart, dEnd) + '\nglobalThis.__drawMainGrid = __xenDrawMainGridLayer;',
    box
  );

  return { box, winListeners };
}

test('__XenGridHandles.activeRow stays anchored to the grabbed octave instead of jumping to the lowest octave', () => {
  const { box } = loadGridHandleRuntime();
  const handles = box.__handles;

  // Step 2 appears in 4 octaves, ordered lowest -> highest (just like visible grid rows)
  const rows0 = [
    { stepIndex: 2, freq: 73.42, label: 'D2' },
    { stepIndex: 2, freq: 146.83, label: 'D3' },
    { stepIndex: 2, freq: 293.66, label: 'D4' },
    { stepIndex: 2, freq: 587.33, label: 'D5' },
    { stepIndex: 4, freq: 329.63, label: 'E4' }
  ];

  // User grabs D4 (293.66 Hz), NOT the lowest octave D2 (73.42 Hz)
  handles.beginDrag(rows0[2]);
  assert.equal(handles.drag.step, 2);
  assert.equal(handles.activeRow(rows0)?.label, 'D4');

  // Even as step 2 tunes sharply upward (+300 cents -> +700 cents across frames),
  // activeRow continuously tracks the grabbed octave instead of snapping to D2 or D5.
  const rowsUp1 = rows0.map((r) => (r.stepIndex === 2 ? { ...r, freq: r.freq * Math.pow(2, 300 / 1200) } : r));
  assert.equal(handles.activeRow(rowsUp1)?.label, 'D4');

  const rowsUp2 = rows0.map((r) => (r.stepIndex === 2 ? { ...r, freq: r.freq * Math.pow(2, 700 / 1200) } : r));
  assert.equal(handles.activeRow(rowsUp2)?.label, 'D4');

  handles.endDrag();
  assert.equal(handles.drag.step, null);
  assert.equal(handles.drag.freq, null);
  assert.equal(handles.activeRow(rows0), null);
});

test('Dragging a left-edge grid handle isolates focus cursor, GPU ball, and pointer motion from unrelated grid lines', () => {
  const { box, winListeners } = loadGridHandleRuntime();
  const rows = [
    { stepIndex: 2, freq: 146.83, y: 420, label: 'D3' },
    { stepIndex: 2, freq: 293.66, y: 260, label: 'D4' },
    { stepIndex: 5, freq: 349.23, y: 210, label: 'F4' },
    { stepIndex: 7, freq: 392.0, y: 160, label: 'G4' }
  ];
  const yFromFreq = (hz) => rows.find((r) => Math.abs(r.freq - hz) < 0.01)?.y ?? 300;

  let focusCalls = 0;
  let commitCalls = 0;
  let syncBallCalls = 0;
  let muteToggles = [];
  const offsetUpdates = [];
  const state = { cursorX: 500, cursorY: 300 };
  const stage = {
    style: { cursor: '' },
    __xenSyncGpuBall() {
      syncBallCalls += 1;
    }
  };
  const e = {
    nexusActive: true,
    audioCtx: { state: 'running', resume() {} },
    gameWidth: 1100,
    gameHeight: 580,
    nexusRefs: { current: state, __f35640HoldState: { current: { gestures: { klaviatur: {}, wellenstart: {} } } } },
    nexusParamsRef: { current: { manualGridStepOffsets: [0, 0, 0, 0, 0, 0, 0, 0] } },
    activeGridDragStepRef: { current: null },
    activeGridDragStartYRef: { current: null },
    activeGridDragBaseOffsetRef: { current: 0 },
    activeGridDragMovedRef: { current: false },
    getVisibleGridLines: () => rows,
    yFromFreq,
    setPlayfieldCursorInside() {},
    updateFocusCursor() {
      focusCalls += 1;
    },
    commitResonanceCursorY(y) {
      commitCalls += 1;
      state.cursorY = y;
      return y;
    },
    setManualGridStepOffset(step, offset) {
      offsetUpdates.push({ step, offset });
    },
    toggleManualGridStepMute(step) {
      muteToggles.push(step);
    },
    spawnNexusRipple() {}
  };

  const handlers = box.__due(e);
  const ev = (x, y) => ({ clientX: x, clientY: y, button: 0, buttons: 1, currentTarget: stage, preventDefault() {} });

  // 1. Grab D4 (y = 260) on the left edge
  handlers.onCanvasMouseDown(ev(8, 260));
  assert.equal(focusCalls, 0, 'grabbing a handle must not hijack focus cursor');
  assert.equal(commitCalls, 0, 'grabbing a handle must not commit resonance cursor');
  assert.equal(box.__handles.drag.step, 2);
  assert.equal(box.__handles.drag.freq, 293.66, 'grab stores the exact clicked octave frequency');

  // 2. Drag upward across unrelated lines F4 (210) and G4 (160)
  handlers.onCanvasMouseMove(ev(8, 210));
  handlers.onCanvasMouseMove(ev(8, 160));
  assert.equal(focusCalls, 0, 'dragging a handle must not move focus cursor onto unrelated lines');
  assert.equal(syncBallCalls, 0, 'dragging a handle must not pull GPU ball onto unrelated lines');
  assert.equal(commitCalls, 0, 'dragging a handle must not commit unrelated cursor positions');
  assert.equal(stage.style.cursor, 'ns-resize');
  assert.equal(offsetUpdates.length, 2);
  assert.equal(offsetUpdates[1].step, 2);
  assert.equal(offsetUpdates[1].offset, 4, '100 px upward drag = +4 offset units');

  // 3. Drifting left past canvas border keeps the drag alive until mouseup
  handlers.onCanvasMouseLeave({ currentTarget: stage });
  assert.equal(box.__handles.drag.step, 2, 'mouseleave during active handle drag keeps drag alive');
  for (const fn of [...(winListeners.get('mousemove') ?? [])]) {
    fn({ clientX: -6, clientY: 135, target: {} });
  }
  assert.equal(offsetUpdates[offsetUpdates.length - 1].offset, 5, 'window mousemove continues smooth tuning past left edge');

  // 4. Release ends drag cleanly without toggling mute (because it moved)
  handlers.onCanvasMouseUp();
  assert.equal(box.__handles.drag.step, null);
  assert.equal(box.__handles.drag.freq, null);
  assert.deepEqual(muteToggles, []);
  assert.equal(winListeners.get('mousemove')?.size ?? 0, 0, 'window mousemove listener cleaned up');
});

test('__xenDrawMainGridLayer highlights ONLY the grabbed octave handle and suppresses green snap-line highlights while dragging', () => {
  const { box } = loadGridHandleRuntime();
  const rows = [
    { stepIndex: 2, freq: 146.83, label: 'D3', manualMuted: false, modeMuted: false },
    { stepIndex: 2, freq: 293.66, label: 'D4', manualMuted: false, modeMuted: false },
    { stepIndex: 5, freq: 349.23, label: 'F4', manualMuted: false, modeMuted: false }
  ];
  const yOf = (hz) => (Math.abs(hz - 146.83) < 1 ? 420 : Math.abs(hz - 293.66) < 1 ? 260 : 180);
  const freqOf = (y) => (Math.abs(y - 180) < 10 ? 349.23 : Math.abs(y - 260) < 10 ? 293.66 : 146.83);

  const hoverGuideYs = [];
  const greenSnapStrokes = [];
  const ctx = {
    canvas: { width: 1100, height: 580 },
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    save() {},
    restore() {},
    setTransform() {},
    setLineDash() {},
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    beginPath() {
      this._pts = [];
    },
    moveTo(x, y) {
      this._pts.push([x, y]);
    },
    lineTo(x, y) {
      this._pts.push([x, y]);
      if (x === 64) hoverGuideYs.push(y);
    },
    arc() {},
    closePath() {},
    fill() {},
    fillText() {},
    stroke() {
      if (String(this.strokeStyle).includes('120,255,150') || String(this.strokeStyle).includes('165, 255, 190')) {
        greenSnapStrokes.push(this._pts.slice());
      }
    }
  };

  // Cursor sits on unrelated line F4 (y = 180) while user drags D4 (y = 260)
  box.__handles.beginDrag(rows[1]);
  const activeRef = { current: 349.23 };
  const prevRef = { current: null };
  box.__drawMainGrid(
    {
      ctx,
      state: { cursorX: 500, cursorY: 180 },
      params: {
        gridOn: true,
        lockCursorToGrid: true,
        gridBase: 440,
        gridTuning: '12edo',
        manualGridMutedSteps: [],
        manualGridStepOffsets: []
      },
      t: 1,
      focusCursorRef: { current: { x: 8, y: 180 } },
      getVisibleGridLines: () => rows,
      activeGridLineFreqRef: activeRef,
      activeGridLineSinceRef: { current: 500 },
      previousGridLineFreqRef: prevRef,
      previousGridLineAtRef: { current: 0 },
      keyboardWindowOffsetRef: { current: 0 }
    },
    1100,
    yOf,
    freqOf
  );

  assert.deepEqual(hoverGuideYs, [260], 'grab triangle highlight must stay on grabbed D4 (y=260), NOT D3 (y=420) and NOT F4 (y=180)');
  assert.equal(greenSnapStrokes.length, 0, 'unrelated green cursor-snap lines must NOT light up while tuning');
  box.__handles.endDrag();
});
