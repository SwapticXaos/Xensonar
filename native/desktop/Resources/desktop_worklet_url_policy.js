/* Linux WebKitGTK compatibility boundary (WebKit bug 328050).
   Loaded only by the native Linux shell, on the top-level XenSonar document.
   Intercept the real AudioWorklet interface, not Worklet.prototype, Worker,
   URL.createObjectURL, or XenSonar's independent native JSC AudioWorklet.
   XenSonar's generated worklet modules are self-contained; a data URL avoids
   the synchronous blob-origin lookup on WebKit's AudioWorklet thread.
   Do not fall back to blob on the affected backend. */
(function installDesktopWorkletUrlPolicy(root) {
  'use strict';
  const config = root.__xenDesktopWorkletUrlPolicyConfig;
  if (!config || root !== root.top || root.location.href.split('#')[0] !== config.url) return;
  if (config.mode !== 'data' && config.mode !== 'blob') return;
  if (root.__xenDesktopWorkletUrlPolicy) return;
  let sequence = 0;
  function trace(phase) {
    if (!root.__xenSelfTestDiagnostics) return;
    try {
      Promise.resolve(root.fetch('/__xen_selftest_trace', {
        method: 'POST', body: '', cache: 'no-store',
        headers: {
          'X-Xen-Token': root.__xenDesktopToken,
          'X-Xen-Diagnostic': 'worklet-' + (++sequence) + ':' + phase,
        },
      })).catch(() => {});
    } catch (_) {}
  }

  const proto = root.AudioWorklet?.prototype;
  const original = proto?.addModule;
  if (typeof original !== 'function') {
    trace('policy-unavailable');
    console.warn('[xensonar-desktop] real AudioWorklet URL policy unavailable');
    return;
  }
  const scheme = url => /^blob:/i.test(url) ? 'blob' : /^data:/i.test(url) ? 'data' : 'other';
  function addModule(moduleURL, ...options) {
    const kind = scheme(String(moduleURL));
    if (config.mode === 'data' && kind === 'blob') {
      // Read the original source on the document thread before invoking the
      // real Worklet loader. Never pass the original blob URL to WebKit here.
      // Keep options, rejection, and the original receiver intact.
      trace('convert-blob');
      return root.fetch(String(moduleURL)).then(response => {
        if (!response.ok) throw new Error('AudioWorklet source could not be read');
        return response.text();
      }).then(source => {
        const data = 'data:application/javascript;charset=utf-8,' + encodeURIComponent(source);
        trace('load-data');
        return Reflect.apply(original, this, [data, ...options]);
      });
    }
    trace('load-' + kind);
    return Reflect.apply(original, this, [moduleURL, ...options]);
  }
  try {
    Object.defineProperty(proto, 'addModule', {
      value: addModule, configurable: true, writable: true,
      enumerable: Object.getOwnPropertyDescriptor(proto, 'addModule')?.enumerable ?? false,
    });
    root.__xenDesktopWorkletUrlPolicy = Object.freeze({ mode: config.mode });
    trace('policy-' + config.mode + '-installed');
  } catch (error) {
    trace('policy-install-failed');
    console.warn('[xensonar-desktop] AudioWorklet URL policy installation failed', error);
  }
})(window);
