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
      window.__JUCE__.backend.emitEvent('__juce__invoke', {
        name: 'xenSelfTestStage', params: [stage], resultId: 999998,
      });
    };
    window.__xenSelfTestReport = report => {
      let payload;
      try { payload = JSON.parse(JSON.stringify(report)); }
      catch (_) { payload = { pass: false, fatal: 'report serialization failed' }; }
      window.__JUCE__.backend.emitEvent('__juce__invoke', {
        name: 'xenSelfTest', params: [payload], resultId: 999999,
      });
    };
    window.__xenSelfTestStageLog('app-mounted');
    setTimeout(async () => {
      window.__xenSelfTestStageLog('started');
      try { await run(); }
      catch (error) { window.__xenSelfTestReport({ pass: false, fatal: String(error?.stack || error) }); }
    }, delayMs);
  }

  waitForApp();
}
