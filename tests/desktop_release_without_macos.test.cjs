'use strict';
// A desktop release must appear without a Mac. The real steps of the workflow run here against a stand-in for the `gh` program.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..'), tool = path.join(root, 'tools/desktop_release_macos.cjs');
const { decide, originOf, WITHOUT_RUNNER, RUNNING } = require(tool);
const workflow = fs.readFileSync(path.join(root, '.github/workflows/desktop.yml'), 'utf8');
const release = workflow.slice(workflow.indexOf('\n  release:'), workflow.indexOf('\n  snap-electron-candidate:'));

/** The shell text of one step of the release job. */
function script(name) {
  const from = release.indexOf(`- name: ${name}`), run = release.indexOf('run: |\n', from) + 7, lines = [];
  assert.ok(from > 0, name);
  for (const line of release.slice(run).split('\n')) { if (line && !line.startsWith('          ')) break; lines.push(line.slice(10)); }
  return lines.join('\n');
}
/** A folder with `gh` replaced: it answers from `latest` and writes down every call. */
function stage({ latest, fail = '' }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-release-')), dist = path.join(dir, 'dist');
  fs.mkdirSync(dist); fs.mkdirSync(path.join(dir, 'bin')); fs.symlinkSync(path.join(root, 'tools'), path.join(dir, 'tools'));
  fs.writeFileSync(path.join(dir, 'latest.json'), JSON.stringify(latest));
  fs.writeFileSync(path.join(dir, 'bin/gh'), `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2);fs.appendFileSync(${JSON.stringify(path.join(dir, 'calls'))},a.join(' ')+'\\n');
const hit=a.find(x=>x.includes('/releases/assets/'));
if(hit){const n=hit.split('/assets/')[1];process.stdout.write(n===${JSON.stringify(fail)}?'cut of':'old '+n)}
else if(a[0]==='api')process.stdout.write(fs.readFileSync(${JSON.stringify(path.join(dir, 'latest.json'))}));
else if(a[1]==='create')for(const f of a.filter(x=>x.startsWith('dist/')))if(fs.statSync(f).isDirectory())process.exit(1);
`, { mode: 0o755 });
  const env = { ...process.env, PATH: `${dir}/bin:${process.env.PATH}`, GITHUB_REPOSITORY: 'o/r', GITHUB_SHA: 'abc', GITHUB_OUTPUT: path.join(dir, 'out') };
  const sh = (text) => { const r = spawnSync('bash', ['-e', '-c', text], { cwd: dir, env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r; };
  /** The last two steps of the release job. */
  const publish = () => {
    fs.writeFileSync(path.join(dist, 'XenSonar-Desktop-Windows-Setup.exe'), 'new'); fs.writeFileSync(path.join(dist, 'SHA256SUMS.txt'), '');
    sh(script('without a new macOS build, keep the previous one'));
    const from = /^from=(.*)$/m.exec(fs.readFileSync(env.GITHUB_OUTPUT, 'utf8'))[1], fill = { 'steps.rel.outputs.ver': '1', 'steps.rel.outputs.tag': 'desktop-v1-r9', 'steps.rel.outputs.title': 'T', 'steps.rel.outputs.exists': 'false', 'steps.mac.outputs.from': from };
    sh(script('publish').replace(/\$\{\{ ([\w.]+) \}\}/g, (_, k) => { assert.ok(k in fill, k); return fill[k]; }));
    return { from, files: fs.readdirSync(dist).sort(), notes: fs.readFileSync(path.join(dir, 'notes.md'), 'utf8'), sums: fs.readFileSync(path.join(dist, 'SHA256SUMS.txt'), 'utf8'), calls: fs.readFileSync(path.join(dir, 'calls'), 'utf8') };
  };
  return { dist, publish };
}
const assets = (...names) => names.map((name) => ({ name, id: name, digest: `sha256:${createHash('sha256').update(`old ${name}`).digest('hex')}` }));
const DMG = 'XenSonar-Desktop-macOS.dmg', CLAP = 'XenSonar-CLAP-macOS-universal.zip';
const full = { tag_name: 'desktop-v1-r7', target_commitish: 'c0ffee', assets: assets(DMG, CLAP, 'XenSonar-Desktop-Windows-Setup.exe') };

test('only Linux and Windows decide about a release, and only their files and those of macOS go into it', () => {
  assert.match(release, /\n    needs: \[linux, windows\]/);
  assert.match(release, /pattern: desktop-\*/, 'snap artifacts of the same run stay out');
  const order = ['short, limited wait for macOS', 'actions/download-artifact', 'name: build provenance', 'keep the previous one', 'name: publish'].map((x) => release.indexOf(x));
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'carried files come after the provenance of this commit was signed');
});

test('the wait for macOS always ends', () => {
  assert.match(decide({ status: 'queued' }, 0), /^wait$/);
  assert.match(decide({ status: 'queued' }, WITHOUT_RUNNER), /^go: no Mac/);
  assert.match(decide({ status: 'in_progress' }, WITHOUT_RUNNER + 1), /^wait$/, 'a running build may finish');
  assert.match(decide({ status: 'in_progress' }, RUNNING), /^go/);
  for (const conclusion of ['success', 'failure', 'cancelled']) assert.match(decide({ status: 'completed', conclusion }, 0), /^go/);
  assert.match(decide(undefined, 0), /^go/);
});

test('without a Mac: the previous macOS files stay, named as what they are', () => {
  const r = stage({ latest: full }).publish();
  assert.equal(r.from, '1-r7');
  assert.ok(r.files.includes(DMG) && r.files.includes(CLAP) && r.files.includes('XenSonar-Desktop-macOS-from-1-r7.txt'), r.files.join());
  assert.match(r.notes, /still those of version 1-r7/); assert.match(r.notes, /start tests on Linux and Windows/); assert.doesNotMatch(r.notes, /all three systems/);
  assert.match(r.sums, /macOS\.dmg/); assert.match(r.calls, /release create desktop-v1-r9 /);
});

test('without a Mac several times in a row: the origin stays the build it really is', () => {
  const r = stage({ latest: { ...full, tag_name: 'desktop-v1-r8', assets: [...full.assets, ...assets('XenSonar-Desktop-macOS-from-1-r7.txt')] } }).publish();
  assert.equal(r.from, '1-r7'); assert.deepEqual(r.files.filter((f) => f.includes('from')), ['XenSonar-Desktop-macOS-from-1-r7.txt']);
  assert.deepEqual(originOf(full), { version: '1-r7', note: null });
});

test('with a new macOS build nothing is carried over', () => {
  const s = stage({ latest: full }); fs.writeFileSync(path.join(s.dist, DMG), 'new');
  const r = s.publish();
  assert.equal(r.from, ''); assert.equal(fs.readFileSync(path.join(s.dist, DMG), 'utf8'), 'new'); assert.match(r.notes, /all three systems/); assert.doesNotMatch(r.notes, /still those/); assert.doesNotMatch(r.calls, /assets/);
});

test('even a damaged download of the old macOS files does not stop the release', () => {
  const r = stage({ latest: full, fail: CLAP }).publish();
  assert.equal(r.from, ''); assert.ok(!r.files.some((f) => f.includes('macOS')), r.files.join()); assert.match(r.notes, /no macOS file in this release/); assert.match(r.calls, /release create/);
});
