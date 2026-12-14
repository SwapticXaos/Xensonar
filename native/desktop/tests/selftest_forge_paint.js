// Measure the mounted Forge using the same pointer path with and without a stroke.
// The callback timings measure scheduling, independent of OS input delivery and physical display latency.
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now())));
async function find(read) {
  for (let i = 0; i < 150; ++i) {
    const value = read();
    if (value) return value;
    await wait(100);
  }
  throw Error('Forge control missing: ' + read);
}
const button = pattern => find(() => [...document.querySelectorAll('button')]
  .find(el => el.offsetParent && pattern.test(el.innerText.replace(/\s+/g, ' ').trim())));
(await button(/MATERIAL FORGE$/)).click();
(await button(/^SPECTRALFORGE/)).click();
const target = await find(() => document.querySelector('[data-forge-cursor-mode]'));
target.scrollIntoView({block: 'center'});
await wait(1800);
const history = text => [...document.querySelectorAll('[data-forge-draw-history] button')]
  .find(element => element.innerText.includes(text));
const bounds = target.getBoundingClientRect();
if (bounds.width < 1 || bounds.height < 1) throw Error('Forge canvas has no area');

const warmup = 4;
const samples = 30;
const movesPerFrame = 4;
const moves = (warmup + samples) * movesPerFrame;
function dispatch(type, index, active) {
  const init = {
    bubbles: true,
    cancelable: true,
    buttons: active ? 1 : 0,
    clientX: bounds.left + bounds.width * (.2 + .6 * index / moves),
    clientY: bounds.top + bounds.height * (.5 + .18 * Math.sin(index / 10))
  };
  // Match a browser mouse gesture: the quiet-window tracker receives PointerEvents,
  // and the drawing surface consumes the corresponding compatibility MouseEvents.
  target.dispatchEvent(new PointerEvent(type.replace('mouse', 'pointer'), {
    ...init, pointerType: 'mouse', pointerId: 1, isPrimary: true,
  }));
  target.dispatchEvent(new MouseEvent(type, init));
}

function stats(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const rank = q => sorted[Math.ceil(sorted.length * q) - 1];
  return {n: sorted.length, median: rank(.5), p95: rank(.95), max: rank(1)};
}

async function measure(mode) {
  const frameMs = [], dispatchMs = [], waitToRafMs = [];
  let previousTimer = performance.now();
  const timerMs = [];
  const timer = setInterval(() => {
    const now = performance.now();
    timerMs.push(now - previousTimer);
    previousTimer = now;
  }, 50);
  try {
    await frame();
    if (mode === 'stroke') dispatch('mousedown', 0, true);
    for (let i = 0; i < warmup + samples; ++i) {
      const start = performance.now();
      if (mode !== 'idle') {
        for (let j = 1; j <= movesPerFrame; ++j) {
          dispatch('mousemove', i * movesPerFrame + j, mode === 'stroke');
        }
      }
      const end = performance.now();
      const next = await frame();
      if (i === warmup - 1) {
        timerMs.length = 0;
        previousTimer = next;
      }
      if (i < warmup) continue;
      frameMs.push(next - start);
      dispatchMs.push(end - start);
      waitToRafMs.push(next - end);
    }
    if (mode === 'stroke') dispatch('mouseup', moves, false);
  } finally {
    clearInterval(timer);
  }
  return {
    frameMs: stats(frameMs),
    dispatchMs: stats(dispatchMs),
    waitToRafMs: stats(waitToRafMs),
    timerMs: timerMs.length ? stats(timerMs) : null,
    samples: {frameMs, dispatchMs, waitToRafMs, timerMs}
  };
}

const undoBeforeStroke = !!history('Undo') && !history('Undo').disabled;
const idle = await measure('idle');
const hover = await measure('hover');
const stroke = await measure('stroke');
const idleAfterStroke = await measure('idle');
await wait(500);
const undo = history('Undo');
const undoable = !!undo && !undo.disabled;
if (undoable) undo.click();
await wait(400);
const redo = history('Redo');
const redoable = !!redo && !redo.disabled;
if (redoable) redo.click();
await wait(400);
const errors = window.__xenDesktopErrors || [];
__xenSelfTestReport({
  pass: !undoBeforeStroke && undoable && redoable && !!history('Undo') && !history('Undo').disabled && !errors.length,
  undoBeforeStroke, undoable, redoable, errors,
  visibility: document.visibilityState,
  viewport: {width: innerWidth, height: innerHeight, dpr: devicePixelRatio},
  target: {width: bounds.width, height: bounds.height},
  frameMs: stroke.frameMs,
  fourMovesMs: stroke.dispatchMs,
  idle, hover, stroke, idleAfterStroke
});
