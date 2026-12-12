// Exercise a continuous stroke through the mounted Forge and its real undo history.
// Report callback latency including dispatch, not physical display latency.
// Run separately from builds. Timing is diagnostic only, never a CI threshold.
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
  .find(el => el.offsetParent && pattern.test(el.innerText.replace(/\s+/g,' ').trim())));
(await button(/MATERIAL FORGE$/)).click();
(await button(/^SPECTRALFORGE/)).click();
const target = await find(() => document.querySelector('[data-forge-cursor-mode]'));
target.scrollIntoView({block:'center'});
await wait(1800);
const history = text => [...document.querySelectorAll('[data-forge-draw-history] button')]
  .find(b => b.innerText.includes(text));
const bounds = target.getBoundingClientRect();
const dispatch = (type, index) => {
  target.dispatchEvent(new MouseEvent(type, {
    bubbles:true, cancelable:true, buttons:type === 'mouseup' ? 0 : 1,
    clientX:bounds.left + bounds.width * (.2 + .6 * index / 120),
    clientY:bounds.top + bounds.height * (.5 + .18 * Math.sin(index / 10))
  }));
};
const intervals = [], costs = [];
dispatch('mousedown', 0);
for (let i = 1; i <= 120; i += 4) {
  const start = performance.now();
  for (let j = 0; j < 4; ++j) dispatch('mousemove', i+j);
  costs.push(performance.now() - start);
  intervals.push((await frame()) - start);
}
dispatch('mouseup', 120);
await wait(500);
const undo = history('Undo');
const undoable = !!undo && !undo.disabled;
if (undoable) undo.click();
await wait(400);
const redo = history('Redo');
const redoable = !!redo && !redo.disabled;
if (redoable) redo.click();
await wait(400);
const stats = values => {
  values.sort((a,b) => a-b);
  const rank = q => values[Math.ceil(values.length * q) - 1];
  return {median:rank(.5),p95:rank(.95),max:rank(1)};
};
const errors = window.__xenDesktopErrors || [];
__xenSelfTestReport({pass:undoable && redoable && !!history('Undo') && !history('Undo').disabled && !errors.length,
  undoable,redoable,errors,frameMs:stats(intervals),fourMovesMs:stats(costs),width:bounds.width,height:bounds.height});
