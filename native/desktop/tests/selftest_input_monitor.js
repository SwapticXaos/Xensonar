// Run only with an isolated dummy JACK server; never use a real microphone for this test.
const D = window.__XenDesktop;
const r = {};
try {
  const initial = await D.inputMonitor();
  r.initial = { inputMonitor: initial.inputMonitor, activeInputs: initial.activeInputs };
  if (initial.inputMonitor !== false) throw new Error('input monitoring must start off');
  const enabled = await D.inputMonitor(true);
  r.enabled = { inputMonitor: enabled.inputMonitor, activeInputs: enabled.activeInputs, error: enabled.error };
  if (enabled.inputMonitor !== true || enabled.error || !(enabled.activeInputs > 0))
    throw new Error('could not enable dummy JACK input monitoring');
  const disabled = await D.inputMonitor(false);
  r.disabled = { inputMonitor: disabled.inputMonitor, activeInputs: disabled.activeInputs, error: disabled.error };
  if (disabled.inputMonitor !== false || disabled.error || disabled.activeInputs !== 0)
    throw new Error('input monitoring or device channels remained active');
  r.pass = true;
} catch (e) {
  r.fatal = String(e && e.message || e);
  r.pass = false;
} finally {
  try { await D.inputMonitor(false); } catch (_) {}
}
__xenSelfTestReport(r);
