// Basic probe (XEN_DESKTOP_SELFTEST=1): what the page can do inside the shell.
// Waits for the app to mount (up to 120 s: CI machines render in software and are slow), then probes.
const t0 = performance.now();
for (let i = 0; i < 240 && !(document.querySelector('#root')?.children.length > 0); i++) await new Promise(res => setTimeout(res, 500));
const r = { title: document.title, secure: window.isSecureContext, isolated: window.crossOriginIsolated,
  worklet: typeof AudioWorkletNode, sab: typeof SharedArrayBuffer, desktop: !!window.__XenDesktop,
  midi: typeof navigator.requestMIDIAccess, handle: !!document.getElementById('xen-desktop-handle'),
  appMounted: !!document.querySelector('#root') && document.querySelector('#root').children.length > 0,
  downloadHidden: !document.querySelector('[data-xen-desktop-download-btn]'),
  waitedMs: Math.round(performance.now() - t0), ua: navigator.userAgent, errors: window.__xenDesktopErrors || [],
  rootHtml: (document.querySelector('#root')?.outerHTML || 'no #root').slice(0, 300),
  doc: { readyState: document.readyState, htmlChars: document.documentElement.outerHTML.length, bodyChildren: document.body ? document.body.children.length : -1,
    scripts: document.scripts.length, url: location.href, nav: JSON.stringify(performance.getEntriesByType('navigation')[0] || {}).slice(0, 400) } };
r.info = await window.__XenDesktop.info();
const access = await navigator.requestMIDIAccess();
r.midiOutputs = [...access.outputs.values()].map(o => o.name);
const c = new AudioContext();
await c.audioWorklet.addModule(URL.createObjectURL(new Blob(['registerProcessor("x",class extends AudioWorkletProcessor{process(){return true}})'], { type: 'text/javascript' })));
r.workletModule = 'ok';
await c.close();
r.pass = r.secure && r.isolated && r.worklet === 'function' && r.desktop && r.handle && r.downloadHidden && r.appMounted && r.midiOutputs.includes('XenSonar Native Rack');
__xenSelfTestReport(r);
