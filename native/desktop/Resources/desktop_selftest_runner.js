function startDesktopSelfTest(expectedUrl, delayMs, run) {
  if (window !== window.top || location.href.split('#')[0] !== expectedUrl) return;

  function waitForApp() {
    if (document.readyState !== 'complete' || !document.querySelector('#root')?.children.length
        || !window.__XenDesktop || !window.__JUCE__?.backend) {
      setTimeout(waitForApp, 100);
      return;
    }

    window.__xenSelfTestStageLog = stage => {
      window.__xenSelfTestStage = stage;
      // Progress is best-effort, one-way; never prevent a test from running.
      try { window.__JUCE__.backend.emitEvent('xenSelfTestStage', { stage }); }
      catch (error) { console.warn('[selftest] stage delivery failed', stage, String(error)); }
    };
    window.__xenSelfTestReport = report => {
      let payload;
      try { payload = JSON.parse(JSON.stringify(report)); }
      catch (_) { payload = { pass: false, fatal: 'report serialization failed' }; }
      window.__JUCE__.backend.emitEvent('__juce__invoke', {
        name: 'xenSelfTest', params: [payload], resultId: 999999,
      });
    };
    // Arm the timer before attempting any progress IPC.
    setTimeout(async () => {
      try {
        window.__xenSelfTestStageLog('started');
        await run();
      } catch (error) { window.__xenSelfTestReport({ pass: false, fatal: String(error?.stack || error) }); }
    }, delayMs);
    window.__xenSelfTestStageLog('app-mounted');
  }

  waitForApp();
}
