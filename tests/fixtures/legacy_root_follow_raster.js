// Frozen before TS-MOD-37 from 09_monitoring_and_manual_patterns.js and 12_rhythm_and_bass_editor.js. Do not edit.
function U0(e, t = 1) {
  const n =
    typeof e == "number" && Number.isFinite(e)
      ? e
      : typeof e == "string" && e.trim() !== "" && Number.isFinite(Number(e))
        ? Number(e)
        : t;
  return Math.max(1, Math.min(64, Math.round(n)));
}
function kw(e, t, n = !0) {
  const r = U0(t, 1),
    a = Array.isArray(e) ? e : [];
  return Array.from({ length: r }, (o, i) => {
    const s = a[i];
    return s === 0 ? 0 : s === 1 || n ? 1 : 0;
  });
}
function hie(e, t) {
  const n = U0(e, 1),
    r = U0(t, 1);
  return n <= 1
    ? Array.from({ length: r }, () => 1)
    : Array.from({ length: r }, (a, o) => ((o + 1) % n === 0 ? 1 : 0));
}
function fie(e, t, n) {
  const r = U0(t, 1),
    a = kw(e, r);
  if (a.length <= 0) return !0;
  const i = (Math.max(1, Math.round(Number(n) || 1)) - 1) % a.length;
  return a[i] !== 0;
}
function gie(e, t) {
  return kw(e, t).reduce((n, r) => n + (r === 0 ? 0 : 1), 0);
}
function x4(e, t) {
  const n = U0(t, 1),
    r = Array.isArray(e) ? e : [];
  return Array.from({ length: n }, (a, o) => (r[o] === 1 ? 1 : 0));
}
const Xl = { every: 1, cycleDiv: 1, counterDiv: 1, clockMode: "fragment-compress", pattern: [1] },
  rle = 1e-6;
function Lo(e, t = 1) {
  return U0(e, t);
}
function hT(e) {
  return e === "mute-pattern" ? "mute-pattern" : Xl.clockMode;
}
function gI(e) {
  return e === "mute-pattern" ? "nur Mute-Pattern" : "verschachtelt stauchend";
}
function IG(e) {
  const t = fu(e);
  if (X0(t)) return "1 = 1: loop bar count, beat, and Root Follow bars are aligned";
  const n = t.pattern.reduce((a, o) => a + (o === 0 ? 0 : 1), 0),
    r = t.cycleDiv === t.counterDiv ? "kongruent" : "phasenwandernd";
  return `Beat divided by ${t.cycleDiv} · Root Follow ratio ${t.counterDiv} · ${n}/${t.counterDiv} segments active · ${r}`;
}
function ale(e, t) {
  return typeof e?.counterDiv == "number" && Number.isFinite(e.counterDiv)
    ? Lo(e.counterDiv, t)
    : Array.isArray(e?.pattern) && e.pattern.length > 0
      ? Lo(e.pattern.length, t)
      : typeof e?.every == "number" && Number.isFinite(e.every) && e.every > 1
        ? Lo(e.every, 1)
        : Xl.counterDiv;
}
function Wy(e, t, n = 1) {
  const r = t !== null && typeof t == "object" && "counterDiv" in t,
    a = r ? t.counterDiv : t,
    o = r ? (t.everyFallback ?? Xl.every) : n,
    i = Lo(a, Xl.counterDiv);
  return Array.isArray(e) ? kw(e, i) : hie(o, i);
}
function fu(e) {
  const t = Lo(e?.cycleDiv, Xl.cycleDiv),
    n = ale(e, t),
    r = Lo(e?.every ?? n, Xl.every);
  return {
    every: r,
    cycleDiv: t,
    counterDiv: n,
    clockMode: hT(e?.clockMode),
    pattern: Wy(e?.pattern, { counterDiv: n, everyFallback: r })
  };
}
function X0(e) {
  const t = fu(e);
  return t.cycleDiv <= 1 && t.counterDiv <= 1 && t.pattern.length === 1 && t.pattern[0] !== 0;
}
function EG(e) {
  const t = fu(e);
  return X0(t) ? !1 : t.pattern.length > 0 && t.pattern.every((n) => n === 0);
}
function ole(e) {
  const t = Math.max(0.001, Number(e.cycleDurationSec) || 0.001),
    n = Lo(e.policy.cycleDiv, 1);
  return Math.max(0.001, t / n);
}
function FG(e) {
  const t = fu(e.policy);
  return fie(t.pattern, t.counterDiv, e.globalSlot);
}
function ile(e) {
  const t = fu(e.policy),
    n = X0(t),
    r = ole({ cycleDurationSec: e.cycleDurationSec, policy: t }),
    a = Number.isFinite(e.transportAnchorSec) ? e.transportAnchorSec : 0,
    o = Number.isFinite(e.candidateStartSec) ? e.candidateStartSec : a,
    i = Math.max(0, Math.floor((o - a + rle) / r)),
    s = i + 1,
    l = a + i * r,
    c = l + r,
    d = (s - 1) % Math.max(1, t.cycleDiv),
    p = Math.max(1, t.counterDiv),
    f = (s - 1) % p,
    b = f,
    g = Math.max(0.001, r * p),
    y = a + Math.floor(i / p) * g,
    x = y + g;
  return {
    bypass: n,
    globalSlot: s,
    patternIndex: b,
    counterIndex: f,
    cycleSlotIndex: d,
    slotDurationSec: r,
    slotStartSec: l,
    slotEndSec: c,
    rootFollowWindowDurationSec: g,
    rootFollowWindowStartSec: y,
    rootFollowWindowEndSec: x,
    audible: n || FG({ globalSlot: s, policy: t })
  };
}
function sle(e) {
  const t = fu({
      every: e.every ?? e.counterDiv ?? 1,
      cycleDiv: e.cycleDiv,
      counterDiv: e.counterDiv ?? e.every,
      pattern: e.pattern ?? void 0
    }),
    n = Math.max(1, Math.min(16, Math.round(e.cycles ?? 3)));
  return Array.from({ length: n }, (r, a) => {
    const o = a * t.cycleDiv;
    return Array.from({ length: t.cycleDiv }, (i, s) =>
      FG({ globalSlot: o + s + 1, policy: t }) ? "X" : "."
    ).join("");
  });
}
function lle(e) {
  const t = fu(e.policy);
  return e.decision.bypass || !e.decision.audible
    ? null
    : {
        ...e.decision,
        policy: t,
        clockMode: t.clockMode,
        cycleDurationSec: Math.max(0.001, Number(e.cycleDurationSec) || e.decision.slotDurationSec)
      };
}
