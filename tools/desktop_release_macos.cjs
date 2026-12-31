'use strict';
/* macOS must not hold up a desktop release: GitHub often has no Mac to build on. Used by the job "release" in .github/workflows/desktop.yml.
 *
 *   node tools/desktop_release_macos.cjs wait          gives the macOS job of this run a short, limited chance to finish
 *   node tools/desktop_release_macos.cjs carry <dist>  without a new macOS build: takes the macOS files of the newest release into <dist>,
 *                                                      names their origin in XenSonar-Desktop-macOS-from-<version>.txt and prints that version
 *
 * Releases are immutable, so a Mac file cannot be added later. The next release takes the new one. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');

/** Minutes: without a Mac to run on, and with a build that is running. */
const WITHOUT_RUNNER = 5, RUNNING = 30;
const IMAGE = 'XenSonar-Desktop-macOS.dmg', PLUGIN = 'XenSonar-CLAP-macOS-universal.zip';
const ORIGIN = /^XenSonar-Desktop-macOS-from-(.+)\.txt$/;

/** What to do now, given the macOS job as GitHub reports it and the minutes waited so far. */
function decide(job, minutes) {
  if (!job) return 'go: this run has no macOS job';
  if (job.status === 'completed') return job.conclusion === 'success' ? 'go: macOS is ready' : `go: macOS ended with "${job.conclusion}"`;
  if (job.status !== 'in_progress') return minutes >= WITHOUT_RUNNER ? 'go: no Mac was free' : 'wait';
  return minutes >= RUNNING ? 'go: macOS takes too long' : 'wait';
}
/** The version the macOS files of a release were built for: its own, or the one they were carried over from. */
function originOf(release) {
  for (const { name } of release.assets) { const m = ORIGIN.exec(name); if (m) return { version: m[1], note: name }; }
  return { version: release.tag_name.replace(/^desktop-v/, ''), note: null };
}

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 << 20 });
const repo = process.env.GITHUB_REPOSITORY;
/** Downloads one file of a release and compares it with the checksum GitHub keeps for it. */
function fetchAsset(asset, dist) {
  const file = path.join(dist, asset.name), out = fs.openSync(file, 'w');
  try { execFileSync('gh', ['api', '-H', 'Accept: application/octet-stream', `repos/${repo}/releases/assets/${asset.id}`], { stdio: ['ignore', out, 'inherit'] }); } finally { fs.closeSync(out); }
  const found = `sha256:${createHash('sha256').update(fs.readFileSync(file)).digest('hex')}`;
  if (asset.digest && asset.digest !== found) throw Error(`${asset.name} arrived damaged`);
}

async function wait() {
  const start = Date.now(), pause = Number(process.env.XEN_POLL_MS) || 20000;
  for (;;) {
    let what = 'wait';
    try {
      const { jobs } = JSON.parse(gh('api', `repos/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}/jobs?per_page=100`));
      what = decide(jobs.find((j) => j.name === 'macos'), (Date.now() - start) / 60000);
    } catch (error) {
      console.log(`GitHub did not answer: ${error.message}`);
      if (Date.now() - start > WITHOUT_RUNNER * 60000) what = 'go: the state of macOS is unknown';
    }
    if (what !== 'wait') { console.log(what.slice(4)); return; }
    await new Promise((done) => setTimeout(done, pause));
  }
}
function carry(dist) {
  if (fs.existsSync(path.join(dist, IMAGE))) return;
  let release;
  try { release = JSON.parse(gh('api', `repos/${repo}/releases/latest`)); } catch { console.error('no earlier release: this one comes without macOS'); return; }
  if (!release.assets.some((a) => a.name === IMAGE)) { console.error('the newest release has no macOS file either'); return; }
  const { version, note } = originOf(release), files = release.assets.filter((a) => [IMAGE, PLUGIN, note].includes(a.name));
  try {
    for (const asset of files) fetchAsset(asset, dist);
  } catch (error) {
    // Not even this may hold up Linux and Windows. Half a set would be worse than none.
    for (const { name } of files) fs.rmSync(path.join(dist, name), { force: true });
    console.error(`the earlier macOS files could not be fetched, this release comes without them: ${error.message}`);
    return;
  }
  if (!note) fs.writeFileSync(path.join(dist, `XenSonar-Desktop-macOS-from-${version}.txt`),
    `No Mac was available to build this release. The macOS files in it are those of ${release.tag_name}, built from commit ${release.target_commitish}.\n`);
  process.stdout.write(version);
}

module.exports = { decide, originOf, WITHOUT_RUNNER, RUNNING };
if (require.main === module) {
  const [command, dist] = process.argv.slice(2);
  if (command === 'wait') void wait();
  else if (command === 'carry' && dist) carry(dist);
  else { console.error('usage: desktop_release_macos.cjs wait | carry <dist>'); process.exit(2); }
}
