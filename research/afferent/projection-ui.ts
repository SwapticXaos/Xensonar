import { project, study, scales, cents, type Response, length } from './projection';
const el = (id: string) => document.getElementById(id)!;
const value = (id: string) => Number((el(id) as HTMLInputElement).value);
scales.forEach((s, i) => (el('scale') as HTMLSelectElement).add(new Option(s.label, String(i))));
let direction = 1,
  interval = false,
  ctx: AudioContext | undefined,
  node: AudioBufferSourceNode | undefined,
  frame = 0,
  generation = 0;
function selection() {
  const grid = scales[value('scale')],
    anchor = value('anchor');
  return { grid, anchor, pitch: project(grid, anchor, direction, interval), depth: value('depth') / 100 };
}
const hz = (f: number) => f.toFixed(1) + ' Hz';
function stop() {
  generation++;
  cancelAnimationFrame(frame);
  if (node) {
    node.stop();
    node.disconnect();
    node = undefined;
  }
  for (const name of ['dry', 'shade', 'move']) el(name).classList.remove('on');
  el('status').textContent = 'Bereit';
}
function draw() {
  stop();
  const { grid, anchor, pitch: p, depth } = selection();
  for (const [name, on] of Object.entries({
    up: direction > 0,
    down: direction < 0,
    steps: !interval,
    ratio: interval,
  }))
    el(name).setAttribute('aria-pressed', String(on));
  el('pct').textContent = Math.round(depth * 100) + ' %';
  const diff = 1200 * Math.log2(p.target / p.center);
  const log = (f: number) => 1200 * Math.log2(f / p.center);
  const gridC = Array.from({ length: 7 }, (_, i) => cents(grid, anchor + i - 3) - cents(grid, anchor));
  const range = Math.max(...gridC.map(Math.abs), Math.abs(diff));
  const y = (c: number) => 135 - (c * 105) / range;
  const a = y(log(p.from)),
    b = y(0),
    d = y(diff);
  el('plot').innerHTML =
    '<g font-family="monospace" font-size="15">' +
    gridC
      .map(
        (c, i) =>
          '<path stroke="' +
          (i === 3 ? '#5ea99d' : '#4a3659') +
          '" d="M56 ' +
          y(c) +
          'H670"/><text fill="#c1a8cd" x="20" y="' +
          (y(c) + 5) +
          '">' +
          (i > 3 ? '+' : '') +
          (i - 3) +
          '</text>',
      )
      .join('') +
    '<path fill="none" stroke="#9be6df" stroke-width="2.7" d="M115 ' +
    a +
    'L305 ' +
    b +
    '"/>' +
    '<path fill="none" stroke="#efbc7c" stroke-dasharray="6 6" stroke-width="2" d="M305 135L523 ' +
    d +
    '"/>' +
    '<g fill="#a2ece3"><circle cx="115" cy="' +
    a +
    '" r="7"/><circle cx="305" cy="135" r="7"/></g>' +
    '<path fill="#ffc47f" d="M523 ' +
    (d - 9) +
    'l9 9 -9 9 -9 -9Z"/>' +
    [
      [115, a, p.from],
      [305, b, p.center],
      [524, d, p.target],
    ]
      .map(
        ([x, h, f], i) =>
          '<text stroke="#15101f" stroke-width="5" paint-order="stroke" fill="' +
          (i === 2 ? '#ffcd91' : '#d7f9f8') +
          '" x="' +
          (x + 14) +
          '" y="' +
          (h + 5) +
          '">' +
          hz(f) +
          '</text>',
      )
      .join('') +
    '</g>';
  const other = project(grid, anchor, direction, !interval);
  const delta = Math.abs(1200 * Math.log2(other.target / p.target));
  el('detail').innerHTML =
    '<span>Ziel ' +
    hz(p.target) +
    '</span> · ' +
    (diff > 0 ? '+' : '') +
    diff.toFixed(1) +
    ' Cent ab dem letzten Ton.<br>' +
    (delta < 0.01
      ? 'Beide Lesarten führen hier zum selben Ton.'
      : (interval ? 'Stufentreu' : 'Verhältnistreu') +
        ' wären es ' +
        hz(other.target) +
        ' · Abstand ' +
        delta.toFixed(1) +
        ' Cent.');
}
async function play(list: Response[]) {
  stop();
  const token = generation;
  try {
    const context = (ctx ??= new AudioContext());
    await context.resume();
    if (token !== generation) return;
    const { pitch, depth } = selection(),
      sr = context.sampleRate;
    const n = Math.round(sr * length),
      stride = n + Math.round(sr * 0.4);
    const buffer = context.createBuffer(1, stride * (list.length - 1) + n, sr);
    list.forEach((mode, i) =>
      buffer.getChannelData(0).set(study(pitch, mode, depth, sr).samples, i * stride),
    );
    const source = (node = context.createBufferSource());
    source.buffer = buffer;
    source.connect(context.destination);
    const start = context.currentTime;
    source.onended = () => {
      if (token === generation) stop();
    };
    source.start();
    function tick() {
      if (token !== generation) return;
      const pos = (context.currentTime - start) * sr;
      const current = pos % stride < n ? list[Math.floor(pos / stride)] : undefined;
      for (const name of ['dry', 'shade', 'move']) el(name).classList.toggle('on', name === current);
      const title = current
        ? { dry: 'A · Original', shade: 'B · Farbe', move: 'C · Mitschwingen' }[current]
        : '…';
      if (el('status').textContent !== title) el('status').textContent = title;
      frame = requestAnimationFrame(tick);
    }
    tick();
  } catch {
    stop();
    el('status').textContent = 'Wiedergabe blockiert';
  }
}
for (const mode of ['dry', 'shade', 'move'] as const) el(mode).onclick = () => play([mode]);
el('all').onclick = () => play(['dry', 'shade', 'move']);
el('stop').onclick = stop;
for (const key of ['scale', 'anchor', 'depth']) el(key).oninput = draw;
for (const id of ['up', 'down'])
  el(id).onclick = () => {
    direction = id === 'up' ? 1 : -1;
    draw();
  };
for (const id of ['steps', 'ratio'])
  el(id).onclick = () => {
    interval = id === 'ratio';
    draw();
  };
draw();
