function startDesktopSelfTest(expectedUrl, delayMs, run) {
  if (window !== window.top || location.href.split('#')[0] !== expectedUrl) return;

  // Optional independent JS -> loopback-server channel. Never await it, never
  // use the JUCE bridge for it, and bound heartbeat requests to one in flight.
  const diagnostic = window.__xenSelfTestDiagnostics === true;
  let sequence = 0, heartbeatPending = false, heartbeatTimer = null;
  function trace(phase, heartbeat = false) {
    if (!diagnostic || (heartbeat && heartbeatPending)) return;
    if (heartbeat) heartbeatPending = true;
    try {
      Promise.resolve(fetch('/__xen_selftest_trace', {
        method: 'POST', body: '',
        headers: {
          'X-Xen-Token': window.__xenDesktopToken,
          'X-Xen-Diagnostic': (++sequence) + ':' + phase,
        },
        cache: 'no-store',
      })).catch(() => {}).finally(() => { if (heartbeat) heartbeatPending = false; });
    } catch (_) { if (heartbeat) heartbeatPending = false; }
  }
  if (diagnostic) {
    trace('runner-enter');
    heartbeatTimer = setInterval(() => trace('heartbeat', true), 1000);
  }

  function waitForApp() {
    if (document.readyState !== 'complete' || !document.querySelector('#root')?.children.length
        || !window.__XenDesktop || !window.__JUCE__?.backend) {
      setTimeout(waitForApp, 100);
      return;
    }

    window.__xenSelfTestStageLog = stage => {
      window.__xenSelfTestStage = stage;
      trace('stage-' + stage);
      // Progress is best-effort, one-way; never prevent a test from running.
      try { window.__JUCE__.backend.emitEvent('xenSelfTestStage', { stage }); }
      catch (error) { console.warn('[selftest] stage delivery failed', stage, String(error)); }
    };
    window.__xenSelfTestReport = report => {
      trace('report-send');
      let payload;
      try { payload = JSON.parse(JSON.stringify(report)); }
      catch (_) { payload = { pass: false, fatal: 'report serialization failed' }; }
      window.__JUCE__.backend.emitEvent('__juce__invoke', {
        name: 'xenSelfTest', params: [payload], resultId: 999999,
      });
    };
    // Arm the timer before attempting any progress IPC.
    setTimeout(async () => {
      trace('timer-fired');
      try {
        window.__xenSelfTestStageLog('started');
        trace('run-enter');
        await run();
        trace('run-return');
      } catch (error) {
        trace('run-exception');
        window.__xenSelfTestReport({ pass: false, fatal: String(error?.stack || error) });
      } finally {
        if (heartbeatTimer !== null) clearInterval(heartbeatTimer);
      }
    }, delayMs);
    trace('timer-armed');
    window.__xenSelfTestStageLog('app-mounted');
  }

  waitForApp();
}
