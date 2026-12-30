import { cells, sites, initial, ratios, type Params, type Touch, type Condition } from './model';
import { divergence, listen, seconds, wav, patches, type Take } from './experiment';
declare const WORKER: string, WORKLET: string;
const get = (id: string) => document.getElementById(id)!;
const btn = (id: string) => get(id) as HTMLButtonElement;
const note = (s: string) => (get('status').textContent = s);
const url = (s: string) => URL.createObjectURL(new Blob([s], { type: 'text/javascript' }));
const workerURL = url(WORKER),
  liveURL = url(WORKLET);
const control = get('control') as HTMLSelectElement;
const surface = get('surface') as HTMLCanvasElement;
const meter = get('meter') as HTMLCanvasElement;
const sr = 44100;
let params = { ...initial },
  events: Touch[] = [],
  preset = 0,
  source = '',
  seat = 6;
let ctx: AudioContext, node: AudioBufferSourceNode | undefined, live: AudioWorkletNode | undefined;
let worker: Worker | undefined,
  takes: Take[] = [],
  selected = 0,
  start = 0,
  active = false,
  blind = false,
  flip = 0;
let answer = 0,
  heard = 0,
  correct = 0,
  round = 0,
  result = '';
const coin = () => crypto.getRandomValues(new Uint8Array(1))[0] % 2;
let opening = false;
let output: GainNode | undefined;
function connect(source: AudioNode) {
  output = ctx.createGain();
  source.connect(output).connect(ctx.destination);
}
let version = 0,
  capture = false,
  timeout = 0,
  timer = 0;
const state = new Uint8Array(cells);
const prompts: Record<string, string> = {
  forget:
    'Nachbild · drei vollständige Gesten, danach nur der Beginn auf einer anderen Bahn. Ergänzt das Instrument die fehlenden Kontakte? Beide Varianten teilen eine Verstärkung.',
  replay:
    'Beide Versionen bekommen denselben Zusatzschlag. Nur im Netz darf er spätere Auslösungen verändern. Gemeinsame Verstärkung erhält den identischen Anfang. Differenz spielt Netz minus festen Ablauf mit halbem Pegel.',
  shuffle:
    'Gleiche Impulse, gleiche Zeitpunkte. Ändert sich der Klangverlauf, wenn die Orte auf jeder Saite vertauscht sind?',
  isolate: 'Jede Bahn kann lokal weiterlaufen. Was fällt weg, wenn keine Impulse zur Nachbarbahn gelangen?',
  direct:
    'Nur die von außen ausgelösten Kontakte bleiben. Wie viel der Bewegung steckt schon in der Eingabe?',
  open: 'Die Schwingung hemmt keine neuen Impulse. Teste Prisma bei 0 und 20 ‰ Steifigkeit. Beobachte die Zahl der Auslösungen im Netz und in der Gegenprobe.',
  fixed:
    'Zielreize wählen immer die nächstgelegene Bahn, auch wenn sie noch gesperrt ist. Direkte Berührungen bleiben gleich. Teste Prisma oder eine Audiodatei.',
};
function probe() {
  const read = (id: string) => Number((get(id) as HTMLInputElement).value);
  const lane = read('lane'),
    position = read('position'),
    time = read('when'),
    force = read('force');
  get('sec').textContent = time + ' s';
  get('branch').textContent = String(lane);
  get('spot').textContent = String(position);
  get('strength').textContent = String(force);
  return { cell: (lane - 1) * sites + position - 1, time, force };
}
function labels() {
  get('a').textContent = blind ? 'A' : 'Netz';
  get('b').textContent = blind ? 'B' : 'Gegenprobe';
  for (const [i, id] of ['a', 'b'].entries())
    get(id).setAttribute('aria-pressed', String(!blind && (i ^ flip) === selected));
  get('blind').textContent = blind ? 'Abbrechen' : 'ABX starten';
  get('trial').style.display = blind ? 'flex' : 'none';
  get('score').textContent = 'Durchgang ' + (round + 1) + ' / 8';
  btn('sameA').disabled = btn('sameB').disabled = heard !== 7;
  get('play').style.visibility = blind ? 'hidden' : 'visible';
  get('why').textContent = prompts[control.value];
  const t = takes[selected];
  get('log').textContent = blind
    ? 'A, B und X anhören, dann zuordnen.'
    : result ||
      (t
        ? (flip ? 'A = Gegenprobe · B = Netz  /  ' : '') +
          (selected ? 'Gegenprobe' : 'Netz') +
          ' · ' +
          t.total +
          ' Auslösungen · ' +
          t.lanes +
          '/8 Bahnen · ' +
          (t.rms ? (20 * Math.log10(t.rms)).toFixed(1) + ' dBFS RMS' : 'Stille')
        : '');
  for (const id of ['play', 'a', 'b', 'blind', 'save']) btn(id).disabled = !t || !!live;
  btn('blind').disabled =
    btn('blind').disabled ||
    (!!takes.length && takes[0].l.every((v, i) => v === takes[1].l[i] && takes[0].r[i] === takes[1].r[i]));
  if (btn('blind').disabled && t && !live) get('log').textContent += ' · Signale identisch';
  if (t && !blind && !live && params.memory)
    get('log').textContent += ' · ' + t.replies + ' aktive Vorhersagen';
  get('probe').style.display = control.value === 'replay' && !blind ? 'flex' : 'none';
  btn('difference').disabled = btn('blind').disabled;
  if (control.value === 'replay' && t && !blind && !live) {
    const d = divergence(takes[0], takes[1]);
    get('log').textContent +=
      ' · ' +
      d.changed +
      ' abweichende Ort-Zeit-Punkte' +
      (d.first === null ? '' : ' · ' + d.first.toFixed(3) + '–' + d.last!.toFixed(3) + ' s');
  }
  btn('save').disabled = btn('save').disabled || blind;
  get('play').textContent = node ? '↺ Neustart' : '▶ Abspielen';
  get('capture').textContent = capture ? '■ Abschließen' : '● Einspielen';
  get('source').textContent = source;
}
function stop() {
  version++;
  opening = false;
  pending = [];
  clearTimeout(timeout);
  // Allow the audio thread to ramp to zero before disposing either source.
  const gate = output,
    old = node,
    processor = live;
  node = live = output = undefined;
  if (gate) {
    const t = ctx.currentTime;
    gate.gain.setValueAtTime(1, t);
    gate.gain.linearRampToValueAtTime(0, t + 0.008);
    if (old) {
      old.onended = null;
      old.stop(t + 0.009);
    }
    setTimeout(() => {
      old?.disconnect();
      if (processor) {
        processor.port.postMessage(null);
        processor.port.onmessage = null;
        processor.disconnect();
      }
      gate.disconnect();
    }, 40);
  }
  active = false;
  capture = false;
  state.fill(0);
  labels();
  note('Bereit');
}
function compute() {
  stop();
  result = '';
  blind = false;
  flip = selected = 0;
  takes = [];
  labels();
  clearTimeout(timer);
  worker?.terminate();
  note('Berechne …');
  timer = window.setTimeout(() => {
    const w = (worker = new Worker(workerURL));
    w.onmessage = (e) => {
      if (w !== worker) return;
      takes = e.data;
      w.terminate();
      worker = undefined;
      labels();
      if (!active) note('8 s · bereit');
    };
    w.onerror = () => note('Berechnung fehlgeschlagen');
    w.postMessage({
      probe: control.value === 'replay' ? probe() : undefined,
      events,
      p: params,
      sr,
      mode: control.value as Condition,
    });
  }, 95);
}
async function audio() {
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') await ctx.resume();
  return ctx;
}
async function play(i: number, bit = 0) {
  stop();
  selected = i;
  const take = takes[i];
  if (!take) return;
  const token = version;
  const c = await audio();
  if (token !== version) return;
  const b = c.createBuffer(2, take.l.length, sr);
  b.copyToChannel(take.l, 0);
  b.copyToChannel(take.r, 1);
  if (bit === -1) {
    for (const [c, x] of [takes[1].l, takes[1].r].entries()) {
      const out = b.getChannelData(c);
      for (let j = 0; j < x.length; j++) out[j] = (out[j] - x[j]) * 0.5;
    }
  }
  node = c.createBufferSource();
  node.buffer = b;
  connect(node);
  node.onended = () => {
    if (version === token) stop();
  };
  start = c.currentTime;
  active = true;
  node.start();
  labels();
  if (blind)
    setTimeout(() => {
      if (version === token) {
        heard |= bit;
        labels();
      }
    }, 500);
}
for (const [i, id] of ['a', 'b'].entries()) btn(id).onclick = () => play(i ^ flip, 1 << i);
btn('play').onclick = () => play(selected);
btn('stop').onclick = () => {
  if (capture) finish();
  else stop();
};
control.onchange = compute;
get('probe').oninput = compute;
btn('difference').onclick = () => play(0, -1);
btn('blind').onclick = () => {
  stop();
  blind = !blind;
  correct = round = heard = 0;
  result = '';
  flip = blind ? coin() : 0;
  selected = flip;
  answer = coin();
  labels();
};
btn('x').onclick = () => play(answer ^ flip, 4);
for (const [i, id] of ['sameA', 'sameB'].entries())
  btn(id).onclick = () => {
    if (!blind || heard !== 7) return;
    stop();
    correct += Number(i === answer);
    round++;
    if (round === 8) {
      result =
        correct +
        '/8 richtig · A = ' +
        (flip ? 'Gegenprobe' : 'Netz') +
        ' · B = ' +
        (flip ? 'Netz' : 'Gegenprobe') +
        ' · Zufallserwartung 4/8';
      blind = false;
      selected = flip = 0;
    } else {
      heard = 0;
      answer = coin();
    }
    labels();
  };
btn('save').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([wav(takes[selected])], { type: 'audio/wav' }));
  link.download =
    'Afferent-' + (blind ? 'AB'[selected ^ flip] : selected ? control.value : 'network') + '.wav';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
};
let liveReady: Promise<void> | undefined;
let pending: Touch[] = [];
let recording: Touch[] = [];
function finish() {
  const keep = capture && recording.length > 0;
  stop();
  if (keep) {
    events = recording;
    source = 'Eigene Geste';
    unselect();
    compute();
  }
}
async function begin(record: boolean, first?: Touch) {
  stop();
  opening = true;
  if (first) pending.push(first);
  const token = version;
  try {
    const c = await audio();
    liveReady ??= c.audioWorklet.addModule(liveURL);
    await liveReady;
    if (version !== token) return;
    opening = false;
    live = new AudioWorkletNode(c, 'afferent', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });
    connect(live);
    live.port.postMessage(params);
    live.port.onmessage = (e) => {
      if (token !== version) return;
      const d = e.data;
      for (let i = 0; i < cells; i++)
        state[i] = d.fire[i] ? 255 : Math.round((128 * d.left[i]) / params.hold);
    };
    active = true;
    capture = record;
    recording = [];
    start = c.currentTime;
    blind = false;
    flip = 0;
    result = '';
    labels();
    for (const t of pending) strike(t.cell, t.force);
    pending = [];
    timeout = window.setTimeout(finish, seconds * 1000);
  } catch {
    pending = [];
    stop();
    note('Live benötigt AudioWorklet · bitte lokal in Chrome öffnen');
  }
}
btn('capture').onclick = () => (capture ? finish() : begin(true));
function strike(cell: number, force: number) {
  if (!live) {
    const event = { cell, force, time: 0 };
    if (opening) pending.push(event);
    else begin(false, event);
    return;
  }
  const time = ctx.currentTime - start;
  if (time >= seconds) return;
  const t = { time, cell, force };
  live.port.postMessage(t);
  if (capture) recording.push(t);
}
const down = new Map<number, number>();
function pointer(e: PointerEvent) {
  const r = surface.getBoundingClientRect();
  const a = Math.floor(((e.clientY - r.top) * 8) / r.height),
    j = Math.round(((e.clientX - r.left - 54) * 12) / (r.width - 76));
  if (a < 0 || a > 7 || j < 0 || j > 12) return;
  const cell = a * sites + j;
  if (down.get(e.pointerId) === cell) return;
  down.set(e.pointerId, cell);
  seat = j;
  strike(cell, e.pointerType === 'pen' ? 0.6 + 0.4 * e.pressure : 1);
}
surface.onpointerdown = (e) => {
  surface.setPointerCapture(e.pointerId);
  pointer(e);
};
surface.onpointermove = (e) => {
  if (surface.hasPointerCapture(e.pointerId)) pointer(e);
};
surface.onlostpointercapture = (e) => down.delete(e.pointerId);
window.onkeydown = (e) => {
  if (e.key === 'Escape') {
    stop();
    return;
  }
  if (
    e.repeat ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    ['INPUT', 'SELECT'].includes((e.target as HTMLElement).tagName)
  )
    return;
  if (/^[1-8]$/.test(e.key)) strike((+e.key - 1) * sites + seat, 1);
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    seat = Math.max(0, Math.min(12, seat + (e.key === 'ArrowUp' ? 1 : -1)));
  }
};
const file = get('upload') as HTMLInputElement;
get('load').onclick = () => file.click();
file.onchange = async () => {
  const f = file.files?.[0];
  file.value = '';
  if (!f) return;
  stop();
  const token = version;
  if (f.size > 64 * 1024 * 1024) {
    note('Bitte Ausschnitt bis 64 MB wählen');
    return;
  }
  note('Analysiere …');
  try {
    const c = await audio(),
      b = await c.decodeAudioData(await f.arrayBuffer());
    if (token !== version) return;
    const input = listen(
      Array.from({ length: Math.min(b.numberOfChannels, 2) }, (_, i) => b.getChannelData(i)),
      b.sampleRate,
    );
    if (!input.length) {
      note('Keine deutlichen Impulse');
      return;
    }
    events = input;
    source = f.name + ' · ' + events.length + ' Reize';
    unselect();
    compute();
  } catch {
    note('Audio konnte nicht gelesen werden');
  }
};
const specs: [keyof Params, string, number, number, number, string][] = [
  ['hz', 'Grundton', 42, 320, 1, ' Hz'],
  ['step', 'Wanderschritt', 16, 115, 1, ' ms'],
  ['hold', 'Erholung', 1, 18, 1, ' Ticks'],
  ['link', 'Kopplung', 0, 1, 0.01, '%'],
  ['memory', 'Assoziation', 0, 1, 0.01, '%'],
  ['sense', 'Rückmeldung', 0, 1, 0.01, '%'],
  ['decay', 'Nachklang', 0.3, 5, 0.05, ' s'],
  ['stiffness', 'Steifigkeit', 0, 0.032, 0.0002, '‰'],
];
function controls() {
  get('controls').replaceChildren();
  for (const [key, name, min, max, step, unit] of specs) {
    const label = document.createElement('label'),
      row = document.createElement('div'),
      input = document.createElement('input'),
      out = document.createElement('output');
    row.className = 'between';
    row.append(name, out);
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(params[key]);
    input.setAttribute('aria-label', name);
    const show = () =>
      (out.textContent =
        (unit === '%'
          ? Math.round(params[key] * 100)
          : unit === '‰'
            ? (params[key] * 1000).toFixed(1)
            : params[key]) + unit);
    show();
    input.oninput = () => {
      params[key] = Number(input.value);
      show();
      compute();
    };
    label.append(row, input);
    get('controls').append(label);
  }
}
function unselect() {
  for (const b of get('presets').children) b.setAttribute('aria-pressed', 'false');
}
function choose(i: number) {
  const item = patches[i];
  preset = i;
  if (i === 4) control.value = 'forget';
  else if (control.value === 'forget') control.value = 'shuffle';
  params = { ...item.p };
  events = item.events;
  unselect();
  const b = get('presets').children[i];
  b.setAttribute('aria-pressed', 'true');
  source = b.textContent!;
  controls();
  compute();
}
['Prisma', 'Kollision', 'Glas', 'Ein Impuls', 'Nachbild'].forEach((name, i) => {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => choose(i);
  get('presets').append(b);
});
btn('reset').onclick = () => {
  params = { ...patches[preset].p };
  controls();
  compute();
};
function size(canvas: HTMLCanvasElement) {
  const scale = Math.min(devicePixelRatio, 2),
    w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  }
  const c = canvas.getContext('2d')!;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.clearRect(0, 0, w, h);
  return { c, w, h };
}
let lastFrame = 0;
function draw(now: number) {
  requestAnimationFrame(draw);
  if (now - lastFrame < 30) return;
  lastFrame = now;
  const t = active ? ctx.currentTime - start : 0,
    take = takes[selected];
  if (node && take) {
    const k = Math.floor((t * sr) / take.hop) * cells;
    state.set(take.trace.subarray(k, k + cells));
  }
  if (active) note((capture ? 'REC  ' : live ? 'LIVE  ' : '') + Math.min(seconds, t).toFixed(1) + ' / 8 s');
  const { c, w, h } = size(surface),
    dy = h / 8,
    dx = (w - 76) / 12;
  c.lineWidth = 1;
  c.font = '12px monospace';
  c.textBaseline = 'middle';
  for (let j = 0; j < sites; j++) {
    const x = 54 + j * dx;
    c.fillStyle = j === seat ? '#96f5cf0e' : '#8fcad70a';
    c.fillRect(x - (j === seat ? dx * 0.35 : 0.5), 0, j === seat ? dx * 0.7 : 1, h);
  }
  for (let a = 0; a < 8; a++) {
    const y = dy * (a + 0.5);
    c.fillStyle = '#98b8bf';
    c.fillText('0' + (a + 1), 12, y - 5);
    c.font = '10px monospace';
    c.fillStyle = '#6b919f';
    c.fillText(String(Math.round(params.hz * ratios[a])), 12, y + 9);
    c.font = '12px monospace';
    const val = (j: number) => (blind ? 0 : state[a * sites + j] / 255);
    for (let strand = -2; strand <= 2; strand++) {
      c.beginPath();
      c.strokeStyle = strand ? '#36596788' : '#578593';
      for (let j = 0; j <= 12; j += 0.125) {
        const i = Math.floor(j),
          amp = val(i) * (1 - j + i) + val(Math.min(12, i + 1)) * (j - i);
        const bend = Math.sin(j * Math.PI) * (0.5 + 0.5 * Math.cos(a * 1.7 + j * 0.63));
        c.lineTo(54 + dx * j, y + dy * strand * 0.058 * bend - dy * 0.27 * amp);
      }
      c.stroke();
    }
    for (let j = 0; j < sites; j++) {
      const v = val(j),
        x = 54 + j * dx,
        b = y - dy * 0.27 * v;
      c.beginPath();
      c.arc(x, b, 5 + v * 7, 0, Math.PI * 2);
      c.strokeStyle = v ? '#78ebc4aa' : j === seat ? '#ffbd78aa' : '#49707c99';
      c.stroke();
      c.beginPath();
      c.arc(x, b, 2.4 + 4 * v, 0, Math.PI * 2);
      c.fillStyle = v > 0.95 ? '#ffbd78' : v ? '#8df2d0' : j === seat ? '#ffbd78' : '#93b7c3';
      c.fill();
    }
  }
  const m = size(meter);
  if (take && !live && !blind) {
    for (let i = 0; i < m.w; i += 3) {
      let peak = 0;
      const len = take.l.length / m.w;
      for (let j = Math.floor(i * len); j < Math.min((i + 3) * len, take.l.length); j += 11)
        peak = Math.max(peak, Math.abs(take.l[j]), Math.abs(take.r[j]));
      m.c.fillStyle = i < (m.w * t) / seconds ? '#98f8d5' : '#51727e';
      const height = 1 + Math.min(39, peak * 62);
      m.c.fillRect(i, (m.h - height) / 2, 2, height);
    }
  }
  if (active) {
    m.c.fillStyle = '#ffba72';
    m.c.fillRect((m.w * t) / seconds, 0, 2, m.h);
  }
}
choose(0);
requestAnimationFrame(draw);
