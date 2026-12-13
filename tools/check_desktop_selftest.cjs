'use strict';

const fs = require('node:fs');
const [label, reportPath, status] = process.argv.slice(2);
let report;
let problem;
try {
  const lines = fs.readFileSync(reportPath, 'utf8').trim().split(/\r?\n/);
  const marker = 'XEN-SELFTEST ';
  const line = lines.findLast(entry => entry.startsWith(marker));
  if (line) report = JSON.parse(line.slice(marker.length));
  else problem = 'no XEN-SELFTEST report';
} catch (error) {
  problem = error.code === 'ENOENT' ? 'report file missing' : error.message;
}

if (status === '0' && report?.pass === true) {
  console.log(`Desktop self-test ${label} passed`);
} else {
  const details = {
    exit: Number(status),
    problem: problem ?? report?.fatal ?? report?.error ?? (report?.pass === true ? 'app did not exit cleanly' : 'pass was not true'),
    checks: report?.checks,
    appMounted: report?.appMounted,
    errors: report?.errors,
  };
  const message = (label + ' ' + JSON.stringify(details)).slice(0, 1800)
    .replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  console.error(`::error::Desktop self-test ${message}`);
  process.exitCode = 1;
}
