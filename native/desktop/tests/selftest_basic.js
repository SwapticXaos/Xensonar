// Basic probe (XEN_DESKTOP_SELFTEST=1): what the page can do inside the shell.
const r = { title: document.title, secure: window.isSecureContext, isolated: window.crossOriginIsolated,
  worklet: typeof AudioWorkletNode, sab: typeof SharedArrayBuffer, desktop: !!window.__XenDesktop,
  midi: typeof navigator.requestMIDIAccess, handle: !!document.getElementById('xen-desktop-handle'),
  appMounted: !!document.querySelector('#root') && document.querySelector('#root').children.length > 0,
  downloadHidden: !document.querySelector('[data-xen-desktop-download-btn]') };
r.info = await window.__XenDesktop.info();
const access = await navigator.requestMIDIAccess();
r.midiOutputs = [...access.outputs.values()].map(o => o.name);
const c = new AudioContext();
await c.audioWorklet.addModule(URL.createObjectURL(new Blob(['registerProcessor("x",class extends AudioWorkletProcessor{process(){return true}})'], { type: 'text/javascript' })));
r.workletModule = 'ok';
await c.close();
r.pass = r.secure && r.isolated && r.worklet === 'function' && r.desktop && r.handle && r.downloadHidden && r.appMounted && r.midiOutputs.includes('XenSonar Native Rack');
__xenSelfTestReport(r);
