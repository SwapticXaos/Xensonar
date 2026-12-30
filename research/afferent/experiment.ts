import type { Imprint } from './memory';
import {
  Instrument,
  sites,
  cells,
  initial,
  duration,
  type Touch,
  type Params,
  type Condition,
} from './model';
export const seconds = 8;
export const patches = [
  {
    title: 'Prism',
    p: initial,
    events: [0, 0.16, 0.89, 1.08, 1.92, 2.1, 2.33, 3.54, 4.36, 4.49, 5.75, 6.11].map((time, i) => ({
      time,
      cell: i % 3 === 0 ? 0 : 3,
      goal: (i % 4) * 0.21,
      force: 0.95,
    })),
  },
  {
    title: 'Collision',
    p: { ...initial, hz: 73, step: 74, hold: 11, decay: 2.9, link: 0.68, stiffness: 0.007 },
    events: [0, 1.31, 2.8, 4.43, 5.4].flatMap((t, i) =>
      [0, 12].map((j) => ({ time: t, cell: ((i * 3) % 8) * sites + j, force: 1 })),
    ),
  },
  {
    title: 'Glass',
    p: { ...initial, hz: 168, step: 23, hold: 10, decay: 3.4, link: 0.35, stiffness: 0.023 },
    events: Array.from({ length: 24 }, (_, i) => ({
      time: 0.27 * i + 0.1 * Math.sin(i),
      cell: (i % 6) + 1,
      goal: Math.sin(i * 0.33) * 0.36 + 0.5,
      force: 0.82,
    })),
  },
  {
    title: 'One impulse',
    p: { ...initial, step: 68, hold: 7, link: 0.96, sense: 0 },
    events: [{ time: 0, cell: 0, force: 1 }],
  },
  {
    title: 'Afterimage',
    p: { ...initial, hz: 120, step: 40, hold: 9, link: 0.28, decay: 1.55, stiffness: 0.005, memory: 1 },
    events: [0, 1.52, 3.04, 4.56, 6.08].flatMap((t, i) =>
      [0, 0.24, 0.64, 0.84].slice(0, i < 3 ? 4 : 1).map((dt, k) => ({
        time: t + dt,
        cell: ((i + [0, 3, 1, 5][k]) % 8) * sites + [2, 7, 10, 5][k],
        force: 1,
      })),
    ),
  },
  {
    title: 'Fork',
    p: {
      ...initial,
      hz: 112,
      step: 40,
      hold: 8,
      link: 0.18,
      sense: 0.28,
      decay: 1.75,
      stiffness: 0.003,
      memory: 1,
      follow: 1,
    },
    // Identical middle contact. Two approach directions predict different exits.
    events: [0, 1.36, 2.72, 4.08, 5.44, 6.8].flatMap((t, i) => {
      const lane = i < 4 ? 2 : 3,
        sign = i % 2 ? -1 : 1;
      const wait = i === 4 ? 0.12 : i === 5 ? 0.32 : 0.2;
      return [t, t + wait, t + 0.52].slice(0, i < 4 ? 3 : 2).map((time, k) => ({
        time,
        cell: ((lane + sign * [-2, 0, 3][k] + 8) % 8) * sites + 6,
        force: 1,
      }));
    }),
  },
];
export type Request = {
  events: Touch[];
  p: Params;
  mode: Condition;
  sr: number;
  seed?: Imprint;
  probe?: Touch;
};
export function render({ events, p, mode, sr, probe, seed }: Request) {
  const n = sr * seconds;
  const l = new Float32Array(n),
    r = new Float32Array(n);
  const answers: { tick: number; cell: number; order: number }[] = [];
  const routes: { tick: number; from: number; to: number; end: number }[] = [];
  const engine = new Instrument(p, sr, mode, events, seed);
  const contacts: { tick: number; cell: number }[] = [];
  engine.observeContact = (tick, cell) => contacts.push({ tick, cell });
  const hop = duration(p, sr),
    trace = new Uint8Array(cells * Math.ceil(n / hop));
  engine.run(l, r, () => {
    // A physical strike affects the audible body on both sides, after this tick's
    // decisions. Replay's score comes from an undisturbed shadow instrument.
    if (probe && engine.tick - 1 === Math.round((probe.time * sr) / hop))
      engine.output.strike(probe.cell, probe.force, false);
    const memory = engine.memory;
    if (memory && memory.proposal >= 0 && p.flux && mode !== 'still') {
      const to = memory.proposal,
        from = memory.from[to],
        tick = engine.tick - 1;
      const previous = routes[routes.length - 1];
      if (previous && previous.end > tick) previous.end = tick;
      if (Math.floor(from / sites) !== Math.floor(to / sites))
        routes.push({ tick, from, to, end: memory.due[to] });
    }
    const base = (engine.tick - 1) * cells;
    if (engine.memory)
      for (let i = 0; i < cells; i++) {
        const order = engine.memory.mark[i];
        if (order) answers.push({ tick: engine.tick - 1, cell: i, order });
      }
    for (let i = 0; i < cells; i++)
      trace[base + i] = engine.field.fire[i] ? 255 : Math.round((128 * engine.field.left[i]) / p.hold);
  });
  let power = 0,
    peak = 0,
    lanes = 0;
  for (let i = 0; i < n; i++) {
    const ramp = Math.min(1, (n - i - 1) / (0.11 * sr));
    l[i] *= ramp;
    r[i] *= ramp;
    power += l[i] ** 2 + r[i] ** 2;
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
  }
  for (let i = 0; i < trace.length; i++)
    if (trace[i] === 255) lanes |= 1 << Math.floor((i % cells) / sites);
  return {
    l,
    r,
    sr,
    hop,
    trace,
    total: engine.field.total,
    answers,
    routes,
    contacts,
    replies: engine.memory?.replies ?? 0,
    contextual: engine.memory?.contextual ?? 0,
    imprint: engine.memory?.table.export(),
    lanes: lanes.toString(2).split('1').length - 1,
    peak,
    rms: Math.sqrt(power / (2 * n)),
  };
}
export type Take = ReturnType<typeof render>;
export function match(a: Take, b: Take) {
  const target = Math.min(0.085, ...[a, b].map((x) => (x.peak ? (0.85 * x.rms) / x.peak : Infinity)));
  for (const take of [a, b]) {
    if (!take.rms) continue;
    const g = target / take.rms;
    for (const x of [take.l, take.r]) for (let i = 0; i < x.length; i++) x[i] *= g;
    take.peak *= g;
    take.rms *= g;
  }
}
// A recording is a stimulus. The fast path detects attacks, the slow path
// integrates brightness to steer recruitment. No PCM enters the resonator.
export function listen(channels: Float32Array[], sr: number) {
  const hop = Math.round(0.02 * sr),
    n = Math.min(sr * 6.7, channels[0].length);
  const frames = [];
  let max = 0;
  for (let i = 0; i + hop <= n; i += hop) {
    let e = 0,
      d = 0;
    for (const x of channels)
      for (let j = i; j < i + hop; j++) {
        e += x[j] ** 2;
        d += (x[j] - (x[j - 1] || 0)) ** 2;
      }
    const rms = Math.sqrt(e / (hop * channels.length));
    frames.push({ rms, brightness: Math.sqrt(d / (e + 1e-14)) });
    max = Math.max(max, rms);
  }
  const events: Touch[] = [];
  let slow = 0,
    floor = 0,
    last = -12;
  frames.forEach(({ rms, brightness }, i) => {
    slow += 0.18 * (Math.min(1, brightness * 2) - slow);
    if (rms > Math.max(0.00001, 0.045 * max, 1.35 * floor) && i - last >= 4) {
      events.push({
        time: (i * hop) / sr,
        cell: Math.round(10 * Math.min(1, brightness)),
        force: 0.65 + (0.35 * rms) / max,
        goal: 0.92 * slow,
      });
      last = i;
    }
    floor += 0.15 * (rms - floor);
  });
  return events;
}
export function wav(take: Pick<Take, 'l' | 'r' | 'sr'>) {
  const bytes = new Uint8Array(44 + 4 * take.l.length),
    v = new DataView(bytes.buffer);
  const text = (i: number, s: string) => bytes.set(new TextEncoder().encode(s), i);
  const u = (i: number, n: number) => v.setUint32(i, n, true);
  text(0, 'RIFF');
  u(4, bytes.length - 8);
  text(8, 'WAVEfmt ');
  u(16, 16);
  u(20, 0x20001);
  u(24, take.sr);
  u(28, take.sr * 4);
  u(32, 0x100004);
  text(36, 'data');
  u(40, bytes.length - 44);
  for (let i = 0; i < take.l.length; i++) {
    v.setInt16(44 + 4 * i, Math.round(32767 * take.l[i]), true);
    v.setInt16(46 + 4 * i, Math.round(32767 * take.r[i]), true);
  }
  return bytes;
}

export function compare(request: Request) {
  const a = render({ ...request, mode: 'network' }),
    b = render(request);
  if (
    request.mode === 'replay' ||
    request.mode === 'forget' ||
    request.mode === 'single' ||
    request.mode === 'still'
  ) {
    // One common gain preserves the identical prefix, including the intervention.
    const g = Math.min(0.85 / Math.max(a.peak, b.peak), 0.085 / Math.max(a.rms, b.rms));
    if (Number.isFinite(g))
      for (const t of [a, b]) {
        for (const x of [t.l, t.r]) for (let i = 0; i < x.length; i++) x[i] *= g;
        t.rms *= g;
        t.peak *= g;
      }
  } else match(a, b);
  return [a, b];
}
export function divergence(a: Take, b: Take) {
  let first = -1,
    last = -1,
    changed = 0;
  for (let i = 0; i < a.trace.length; i++) {
    if ((a.trace[i] === 255) === (b.trace[i] === 255)) continue;
    if (first < 0) first = i;
    last = i;
    changed++;
  }
  const time = (i: number) => (i < 0 ? null : (Math.floor(i / cells) * a.hop) / a.sr);
  return { first: time(first), last: time(last), changed };
}
