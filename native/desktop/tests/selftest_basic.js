// Basic probe (XEN_DESKTOP_SELFTEST=1): what the page can do inside the shell.
// Waits for the app to mount (up to 120 s: CI machines render in software and are slow), then probes.
const t0 = performance.now();
// every awaited step has a time limit, so a hang is reported with its step instead of no report at all
const step = (name, p, ms = 20000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('step timed out: ' + name)), ms))]);
for (let i = 0; i < 240 && !(document.querySelector('#root')?.children.length > 0); i++) await new Promise(res => setTimeout(res, 500));
const r = { title: document.title, secure: window.isSecureContext, isolated: window.crossOriginIsolated,
  worklet: typeof AudioWorkletNode, sab: typeof SharedArrayBuffer, desktop: !!window.__XenDesktop,
  midi: typeof navigator.requestMIDIAccess, handle: !!document.querySelector('[data-xen-desktop-menu]'), windowControls: !!document.querySelector('[data-xen-window-controls]'),
  appMounted: !!document.querySelector('#root') && document.querySelector('#root').children.length > 0,
  downloadHidden: !document.querySelector('[data-xen-desktop-download-btn]'),
  waitedMs: Math.round(performance.now() - t0), ua: navigator.userAgent, errors: window.__xenDesktopErrors || [],
  rootHtml: (document.querySelector('#root')?.outerHTML || 'no #root').slice(0, 300),
  doc: { readyState: document.readyState, htmlChars: document.documentElement.outerHTML.length, bodyChildren: document.body ? document.body.children.length : -1,
    scripts: document.scripts.length, url: location.href, nav: JSON.stringify(performance.getEntriesByType('navigation')[0] || {}).slice(0, 400) } };
try {
  r.info = await step('desktop info', window.__XenDesktop.info());
  const access = await step('MIDI access', navigator.requestMIDIAccess());
  r.midiOutputs = [...access.outputs.values()].map(o => o.name);
  const c = new AudioContext();
  await step('worklet module', c.audioWorklet.addModule(URL.createObjectURL(new Blob(['registerProcessor("x",class extends AudioWorkletProcessor{process(){return true}})'], { type: 'text/javascript' }))));
  r.workletModule = 'ok';
  await step('audio context close', c.close(), 5000);
  r.pass = r.secure && r.isolated && r.worklet === 'function' && r.desktop && r.handle && r.windowControls && r.downloadHidden && r.appMounted && r.midiOutputs.includes('XenSonar Native Rack');
} catch (e) {
  r.fatal = String(e && e.message || e);
  r.pass = false;
}
__xenSelfTestReport(r);
