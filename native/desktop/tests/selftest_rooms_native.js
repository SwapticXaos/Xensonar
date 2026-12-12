// Every room with the native sound engine (run with XEN_DESKTOP_NATIVE_ENGINE=1 and an audio device): the header
// buttons switch rooms, Power goes on, a few keys are played; the report lists page errors, console errors (worklet
// failures land there), what the native engine refused, and per native context its level while playing.
const D = window.__XenDesktop, wait = ms => new Promise(res => setTimeout(res, ms));
const r = { active: D.nativeEngineActive(), rooms: {}, consoleErrors: [], refused: [] };
const ce = console.error.bind(console), cw = console.warn.bind(console);
console.error = (...a) => { const t = a.map(String).join(' ').slice(0, 300); if (r.consoleErrors.length < 25) r.consoleErrors.push(t); ce(...a); };
console.warn = (...a) => { const t = a.map(String).join(' '); if (/native engine|native audio/.test(t) && r.refused.length < 25) r.refused.push(t.slice(0, 200)); cw(...a); };
const ROOMS = ['LIVE ROOM', 'MATERIAL FORGE', 'NODAL CENTER', 'PSY LAB', 'MULTITRACK'];
const go = n => { const b = [...document.querySelectorAll('header button')].find(x => x.innerText.replace(/\s+/g, ' ').includes(n) && x.offsetParent); if (b) b.click(); return !!b; };
const power = () => { const b = [...document.querySelectorAll('button')].find(x => /^(Power|Have you tried turning it off and on again\?)$/.test((x.getAttribute('aria-label') || x.innerText || '').trim()) && x.offsetParent); if (b) { b.click(); return true; } return false; };
const key = async k => {
  const o = { key: k, code: 'Key' + k.toUpperCase(), bubbles: true, cancelable: true };
  (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', o)); window.dispatchEvent(new KeyboardEvent('keydown', o));
  await wait(140);
  (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keyup', o)); window.dispatchEvent(new KeyboardEvent('keyup', o));
};
for (const room of ROOMS) {
  const errs0 = window.__xenDesktopErrors.length, ce0 = r.consoleErrors.length;
  const found = go(room);
  await wait(2500);
  const pw = power();
  await wait(1500);
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  for (const k of ['a', 's', 'd', 'f', 'g', 'h', 'j']) await key(k);
  await wait(300);
  const st = await D.rack.state();
  r.rooms[room] = { found, power: pw, pageErrors: window.__xenDesktopErrors.length - errs0, consoleErrors: r.consoleErrors.length - ce0,
    overruns: st.nativeOverruns || 0, burstClamps: st.nativeBurstClamps || 0,
    contexts: (st.nativeContexts || []).map(c => ({ ctx: c.ctx, sr: c.sampleRate, run: c.running, peak: +(+c.peak).toFixed(3) })) };
}
const finalState = await D.rack.state();
r.nativeBuffer = D.nativeBuffer ? await D.nativeBuffer(0) : null;
r.nativeOverruns = finalState.nativeOverruns || 0;
r.nativeTiming = finalState.nativeTiming || null;
r.nativeBurstClamps = finalState.nativeBurstClamps || 0;
r.pageErrors = window.__xenDesktopErrors.slice(0, 15);
r.pass = r.active && r.pageErrors.length === 0 && r.nativeBurstClamps === 0 && Object.values(r.rooms).every(x => x.found);
__xenSelfTestReport(r);
