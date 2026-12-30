import {
  Residual,
  materials,
  stimulus,
  cues,
  teach,
  demoRun,
  sequence,
  delayInput,
  magnitude,
  db,
  blindPair,
  type Cue,
  type Monitor,
} from './residual';
import { wav } from './experiment';
const el = (id: string) => document.getElementById(id)!;
const btn = (id: string) => el(id) as HTMLButtonElement;
const read = (id: string) => (el(id) as HTMLInputElement).value;
const text = (id: string, s: string) => (el(id).textContent = s);
const sr = 44100,
  m = new Residual(sr),
  bank = materials(sr);
const info: Record<Cue, string[]> = {
  a: [
    'Eigenklang A',
    'Befehl A · Klang A',
    'Nach dem Einprägen bleibt von A nur ein leiser Rest. Leere die Prägung und spiele A im Lernmodus mehrmals.',
  ],
  b: ['Eigenklang B', 'Befehl B · Klang B', 'Ein zweiter Spielbefehl bewegt einen anderen Klangkörper.'],
  middle: [
    'Zwischenposition',
    'A und B gleichzeitig',
    'Die Mischposition war beim Einprägen nie dabei. Das Modell kombiniert beide erlernten Antworten.',
  ],
  outside: [
    'Von außen',
    'Kein Befehl · Klang A',
    'Ohne eigenen Befehl gibt es keine Vorhersage. Der identische Klang A bleibt erhalten.',
  ],
  swap: [
    'Vertauscht',
    'Befehl B · Klang A',
    'Der Klang ist derselbe wie bei 1. Jetzt erwartet das Modell B. Der Rest kann stärker werden als der Eingang.',
  ],
  veil: [
    'Verdeckte Stimme',
    'Befehl A · A mit leisem Zusatz',
    'Höre die Zusatzstimme bei vollem Abzug. Wenn du sie wiederholt mitlernst, verschwindet auch sie.',
  ],
  absent: [
    'Auslassung',
    'Befehl A · Stille',
    'Der Klang blieb aus. Du hörst die negative Vorhersage allein. Sie kann wie ein echter Anschlag wirken.',
  ],
};
let held = true,
  ctx: AudioContext | undefined,
  node: AudioBufferSourceNode | undefined,
  generation = 0;
let last = new Float32Array(0) as Float32Array,
  raw = last;
const canvas = el('wave') as HTMLCanvasElement;
function draw() {
  const w = (canvas.width = canvas.clientWidth * 2),
    h = (canvas.height = canvas.clientHeight * 2),
    c = canvas.getContext('2d')!;
  if (!w || !h) return;
  c.fillStyle = '#21313b';
  for (let i = 0; i < 16; i++) c.fillRect((w * i) / 16, 0, 1, h);
  for (const [j, x] of [raw, last].entries()) {
    const mid = h * (0.25 + j * 0.5);
    c.fillStyle = j ? '#ffcb88' : '#8ce5cd';
    for (let i = 0; i < w; i += 3) {
      let peak = 0;
      for (let k = Math.floor((i * x.length) / w); k < Math.min(x.length, ((i + 3) * x.length) / w); k++)
        peak = Math.max(peak, Math.abs(x[k]));
      const amp = Math.min(h * 0.24, peak * h * 0.68);
      c.fillRect(i, mid - amp, 2, Math.max(1, 2 * amp));
    }
  }
}
function status() {
  btn('learn').setAttribute('aria-pressed', String(!held));
  btn('hold').setAttribute('aria-pressed', String(held));
  btn('align').disabled = !held || read('monitor') !== 'adaptive';
  text('state', m.count + (m.count === 1 ? ' Befehl' : ' Befehle'));
  text('ms', read('lag') + ' ms');
  text('amount', read('depth') + ' %');
}
function stop() {
  generation++;
  if (node) {
    node.onended = null;
    node.stop();
    node.disconnect();
    node = undefined;
  }
  document.querySelectorAll('button.on').forEach((e) => e.classList.remove('on'));
}
async function play(signal: Float32Array, button: HTMLElement, done?: () => void) {
  stop();
  const token = generation;
  try {
    const ac = (ctx ??= new AudioContext());
    await ac.resume();
    if (token !== generation) return;
    const b = ac.createBuffer(1, signal.length, sr);
    b.getChannelData(0).set(signal);
    const s = (node = ac.createBufferSource());
    s.buffer = b;
    s.connect(ac.destination);
    button.classList.add('on');
    s.onended = () => {
      if (token === generation) {
        stop();
        done?.();
      }
    };
    s.start();
  } catch {
    stop();
    text(
      el('test').hidden ? 'hint' : 'score',
      'Wiedergabe blockiert. Bitte mit einem aktuellen Browser öffnen.',
    );
  }
}
function display(input: Float32Array, result: Float32Array, title: string, monitor: Monitor) {
  last = result;
  raw = input;
  text('hit', title);
  const a = magnitude(raw),
    b = magnitude(last);
  text(
    'read',
    !b ? 'Stille' : !a ? 'Ausgang bei Stille' : (b > a ? '+' : '') + db(b / a).toFixed(1) + ' dB',
  );
  text(
    'out',
    '● ' +
      { input: 'Eingang', adaptive: 'Rest', highpass: 'Hochpass', average: 'Ohne Gestenwissen' }[monitor],
  );
  draw();
  status();
}
function run(c: Cue) {
  const { u, input } = stimulus(bank, c);
  const align =
    held && btn('align').getAttribute('aria-pressed') === 'true' && read('monitor') === 'adaptive';
  const heard = m.hear(
    u,
    delayInput(input, sr, Number(read('lag'))),
    !held,
    Number(read('depth')) / 100,
    align,
  );
  const monitor = read('monitor') as Monitor;
  display(heard.input, heard[monitor], info[c][0], monitor);
  text('hint', (align ? 'Ausgleich ' + ((1000 * heard.lag) / sr).toFixed(2) + ' ms · ' : '') + info[c][2]);
  play(last, btn(c));
}
cues.forEach((c, i) => {
  const b = document.createElement('button');
  b.id = c;
  b.innerHTML = '<b>0' + (i + 1) + '</b>' + info[c][0] + '<span>' + info[c][1] + '</span>';
  b.onclick = () => run(c);
  el('pads').appendChild(b);
});
window.addEventListener('keydown', (e) => {
  if (
    e.repeat ||
    !el('test').hidden ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    !/^Digit[1-7]$/.test(e.code) ||
    e.target instanceof HTMLSelectElement
  )
    return;
  run(cues[Number(e.code[5]) - 1]);
});
function example() {
  const hits = demoRun(bank, sr);
  display(
    sequence(hits, 'input', sr),
    sequence(hits, 'adaptive', sr),
    '6 × A · Zusatz · außen · Stille',
    'adaptive',
  );
  text('hint', 'Sechs gleiche Befehle, dann drei Prüfungen. Die Prägung im Spielfeld bleibt unverändert.');
}
btn('demo').onclick = () => {
  example();
  play(last, btn('demo'));
};
btn('stop').onclick = stop;
btn('hold').onclick = () => {
  held = true;
  status();
};
btn('learn').onclick = () => {
  held = false;
  status();
};
btn('teach').onclick = () => {
  teach(m, bank);
  held = true;
  status();
  text('hint', 'Je sechs Beispiele A und B bei 0 ms Versatz eingeprägt. Die Prägung ist jetzt fixiert.');
};
btn('clear').onclick = () => {
  m.clear();
  held = false;
  status();
  text('hint', 'Prägung geleert. Spiele A mehrmals und achte auf den Pegel.');
};
btn('align').onclick = () =>
  btn('align').setAttribute('aria-pressed', String(btn('align').getAttribute('aria-pressed') !== 'true'));
for (const id of ['lag', 'depth', 'monitor']) el(id).oninput = status;
window.addEventListener('resize', draw);
function download(name: string, data: Blob) {
  const link = document.createElement('a');
  link.download = name;
  link.href = URL.createObjectURL(data);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
btn('save').onclick = () =>
  download('Residual.wav', new Blob([wav({ sr, l: last, r: last })], { type: 'audio/wav' }));
const coin = () => crypto.getRandomValues(new Uint8Array(1))[0] % 2;
let trials: { order: Cue[]; flip: number; x: number; vote: number }[] = [],
  heard = 0,
  pair: Float32Array[] = [],
  order: Cue[] = [],
  flip = 0,
  x = 0;
function round() {
  stop();
  heard = 0;
  order = ['a', 'b', 'veil', 'outside', 'middle'];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  flip = coin();
  x = coin();
  pair = blindPair(sr, bank, order);
  text('progress', trials.length + 1 + ' / 8');
  btn('vote0').disabled = btn('vote1').disabled = true;
}
btn('start').onclick = () => {
  el('lab').hidden = true;
  el('test').hidden = false;
  el('round').hidden = false;
  el('category').hidden = el('json').hidden = true;
  text('score', '');
  trials = [];
  round();
};
for (const i of [0, 1, 2]) {
  const b = btn('listen' + i);
  b.onclick = () =>
    play(pair[(i === 2 ? x : i) ^ flip], b, () => {
      heard |= 1 << i;
      btn('vote0').disabled = btn('vote1').disabled = heard !== 7;
    });
  if (i === 2) continue;
  btn('again' + i).onclick = () => play(pair[i ^ flip], btn('again' + i));
  btn('vote' + i).onclick = () => {
    stop();
    trials.push({ order, flip, x, vote: i });
    if (trials.length < 8) return round();
    el('round').hidden = true;
    el('category').hidden = false;
    (el('impression') as HTMLSelectElement).selectedIndex = 0;
    btn('finish').disabled = true;
  };
}
el('impression').onchange = () => (btn('finish').disabled = !read('impression'));
btn('finish').onclick = () => {
  stop();
  el('category').hidden = true;
  el('json').hidden = false;
  text(
    'score',
    trials.filter((t) => t.x === t.vote).length +
      ' von 8 richtig · ' +
      read('impression') +
      '. Verglichen wurden das gestenabhängige Modell und ein gemeinsamer Mittelwert ohne Gestenwissen. Beide Folgen waren auf gleichen Effektivwert abgeglichen. Ein Durchlauf ist keine Hörstudie.',
  );
};
btn('json').onclick = () =>
  download(
    'Versuch.json',
    new Blob(
      [
        JSON.stringify(
          {
            version: 1,
            sr,
            description: 'flip = index of adaptive in A/B (0/1), x and vote are playback labels (0/1)',
            trials,
            impression: read('impression'),
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    ),
  );
btn('close').onclick = () => {
  stop();
  el('test').hidden = true;
  el('lab').hidden = false;
  draw();
};
teach(m, bank);
example();
