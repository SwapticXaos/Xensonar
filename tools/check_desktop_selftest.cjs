'use strict';

const fs = require('node:fs');
const [label, reportPath, status, logPath] = process.argv.slice(2);
let report;
let problem;
let webviewEvents;
try {
  const lines = fs.readFileSync(reportPath, 'utf8').trim().split(/\r?\n/);
  const marker = 'XEN-SELFTEST ';
  const line = lines.findLast(entry => entry.startsWith(marker));
  const wv = lines.filter(entry => entry.includes('XEN-WEBVIEW ')).slice(-6).map(entry => entry.slice(0, 180));
  if (wv.length) webviewEvents = wv;
  if (line) report = JSON.parse(line.slice(marker.length));
  else problem = 'no XEN-SELFTEST report';
} catch (error) {
  problem = error.code === 'ENOENT' ? 'report file missing' : error.message;
}

if (status === '0' && report?.pass === true) {
  console.log(`Desktop self-test ${label} passed`);
  if (report.schwebwerkPeak !== undefined || report.schwebwerkWarning) {
    console.log(`Schwebwerk in this package: ${report.schwebwerkWarning ? 'not verified, ' + report.schwebwerkWarning : 'peak ' + report.schwebwerkPeak}`);
  }
} else {
  let shellProgress;
  if (logPath && fs.existsSync(logPath)) {
    const progress = fs.readFileSync(logPath, 'utf8').trim().split(/\r?\n/);
    const matched = progress
      .filter(line => /\bms {2}(?:start |web view drawing:|audio device:|audio engine ready|plugin scan |boot mandala |page(?: and bridge ready| probe (?:error:|stalled)|:)|self-test )|XEN-WEBVIEW /.test(line))
      .map(line => line.slice(0, 180));
    shellProgress = matched.length <= 14
      ? matched
      : [...matched.slice(0, 6), `... (${matched.length - 14} omitted) ...`, ...matched.slice(-8)];
  }
  const signalWindow = report?.signalWindow ? {
    classification: report.signalWindow.classification,
    durationMs: report.signalWindow.durationMs,
    totalDeltaSeconds: report.signalWindow.totalDeltaSeconds,
    totalDeltaFrames: report.signalWindow.totalDeltaFrames,
    directPassCount: report.signalWindow.directPassCount,
    competingReadCount: report.signalWindow.competingReadCount,
    dropoutCount: report.signalWindow.dropoutCount,
    stalledCount: report.signalWindow.stalledCount,
    lowLevelCount: report.signalWindow.lowLevelCount,
    analyserFresh: report.signalWindow.analyserFresh,
    analyserWaitMs: report.signalWindow.analyserWaitMs,
    analyserSnapshotDelta: report.signalWindow.analyserSnapshotDelta,
    timeline: Array.isArray(report.signalWindow.samples)
      ? report.signalWindow.samples.map(s => [
        s.atMs,
        s.contextPeak,
        s.outputPeak,
        s.deltaSeconds,
        s.status,
        ...(s.confirm ? [[s.confirm.afterMs, s.confirm.contextPeak, s.confirm.outputPeak, s.confirm.deltaSeconds]] : []),
      ])
      : undefined,
  } : undefined;
  const details = {
    exit: Number(status),
    problem: problem ?? report?.fatal ?? report?.error ?? (report?.pass === true ? 'app did not exit cleanly' : 'pass was not true'),
    checks: report?.checks,
    audioSeconds: report?.audioSeconds,
    preview: report?.preview && {
      count: report.preview.count,
      last: report.preview.last,
      maxStep: report.preview.maxStep,
      maxGap: report.preview.maxGap,
    },
    clockRatio: report?.clockRatio,
    peakFirst: report?.peakFirst,
    contextPeak: report?.contextPeak,
    outputPeak: report?.outputPeak,
    analyserPeak: report?.analyserPeak,
    workletPeak: report?.workletPeak,
    schwebwerkPeak: report?.schwebwerkPeak,
    signalWindow,
    appMounted: report?.appMounted,
    errors: report?.errors,
    webviewEvents,
    shellProgress,
  };
  const message = (label + ' ' + JSON.stringify(details)).slice(0, 1800)
    .replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  console.error(`::error::Desktop self-test ${message}`);
  process.exitCode = 1;
}
