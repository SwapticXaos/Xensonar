// Run with XEN_DESKTOP_SELFTEST_SCRIPT or evaluate this body in the web app.
// Measures synthetic mousemove -> inline transform, and time to the next rAF.
// Neither interval includes OS input delivery or physical scan-out.
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now())));
const power = document.querySelector('[data-xen-power-button]');
if (power?.getAttribute('aria-pressed') !== 'true') power?.click();
for (let i = 0; i < 100 && !document.querySelector('canvas[data-xen-play-area]')?.__xenSyncGpuBall; i++) await delay(100);
const canvas = document.querySelector('canvas[data-xen-play-area]');
const ball = document.querySelector('[data-xen-wave-starter-ball]');
if (!canvas?.__xenSyncGpuBall || !ball) throw Error('Live Room ball not mounted');
canvas.scrollIntoView({block:'center'});
await delay(1000);
const duration = [], nextFrame = [], drift = [], after = [];
function error(x) {
  const match = /translate3d\(\s*(-?[\d.]+)px/.exec(ball.style.transform);
  return match && ball.style.display === 'block' ? Math.abs(Number(match[1]) - x) : Infinity;
}
for (let i = 0; i < 65; i++) {
  const r = canvas.getBoundingClientRect();
  const clientX = Math.round(r.left + r.width * (.2 + .6 * (i % 16) / 15));
  const move = new MouseEvent('mousemove', {bubbles:true, clientX, clientY:Math.round(r.top + r.height / 2)});
  const start = performance.now();
  canvas.dispatchEvent(move);
  const end = performance.now(), dx = error(clientX - r.left);
  const paint = await frame();
  if (i < 5) continue;
  duration.push(end - start);
  nextFrame.push(paint - start);
  drift.push(dx);
  after.push(error(clientX - r.left));
}
function stats(values) {
  const sorted = values.slice().sort((a,b) => a-b);
  return {median:sorted[29], p95:sorted[56], max:sorted[59]};
}
__xenSelfTestReport({pass:drift.every(x => x < 1) && after.every(x => x < 1),
  n:duration.length, dispatchMs:stats(duration), nextRafMs:stats(nextFrame),
  immediateErrorPx:stats(drift), rafErrorPx:stats(after),
  viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio}, desktop:!!window.__XenDesktop});
