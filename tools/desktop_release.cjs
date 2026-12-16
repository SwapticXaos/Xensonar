'use strict';
// Platform-local release selection. Only a successful current job can supply new binaries.
// Older binaries keep their original provenance; this run never attests carried-forward files.
const platforms = ['linux', 'windows', 'macos'];
const aliases = {
  linux: ['XenSonar-Desktop-Linux-amd64.deb', 'XenSonar-Desktop-Linux-x86_64.tar.gz'],
  windows: ['XenSonar-Desktop-Windows-Setup.exe', 'XenSonar-Desktop-Windows-Portable.zip'],
  macos: ['XenSonar-Desktop-macOS.dmg'],
};
const linuxVersioned = /^XenSonar-Desktop-[0-9][A-Za-z0-9._-]*-Linux-(amd64\.deb|x86_64\.tar\.gz)$/;
const report = p => 'XenSonar-Desktop-Selftest-' + p + '.txt';
const manifestName = 'Desktop-platforms.json';
function select(p, result, fresh, previous) {
  if (result === 'success') {
    if (p === 'linux') {
      const versioned = fresh.filter(n => linuxVersioned.test(n));
      const deb = versioned.filter(n => n.endsWith('-amd64.deb'));
      const tar = versioned.filter(n => n.endsWith('-x86_64.tar.gz'));
      if (deb.length !== 1 || tar.length !== 1 ||
          deb[0].replace(/-amd64\.deb$/, '') !== tar[0].replace(/-x86_64\.tar\.gz$/, ''))
        throw Error('Successful Linux job lacks one matching versioned package pair');
      return { status: 'new', files: [...versioned, ...aliases[p]], versioned };
    }
    if (!aliases[p].every(n => fresh.includes(n))) throw Error('Successful ' + p + ' job lacks required packages');
    return { status: 'new', files: [...aliases[p]] };
  }
  const names = previous.filter(n => aliases[p].includes(n) || (p === 'linux' && linuxVersioned.test(n)));
  return { status: names.length ? 'retained' : 'unavailable', files: names };
}
function selfTest() {
  const assert = require('node:assert/strict');
  const linux = ['XenSonar-Desktop-0.2.17-build-Linux-amd64.deb','XenSonar-Desktop-0.2.17-build-Linux-x86_64.tar.gz'];
  const old = [...aliases.linux, ...aliases.windows, ...aliases.macos];
  const fresh = { linux, windows: aliases.windows, macos: aliases.macos };
  for (const l of ['success','failure','cancelled','skipped'])
    for (const w of ['success','failure','cancelled','skipped'])
      for (const m of ['success','failure','cancelled','skipped']) {
        const results = { linux:l, windows:w, macos:m };
        for (const p of platforms) {
          const s = select(p, results[p], fresh[p], old);
          assert.equal(s.status, results[p] === 'success' ? 'new' : 'retained');
          assert.ok(aliases[p].every(n => s.files.includes(n)));
          if (results[p] !== 'success') {
            assert.equal(select(p, results[p], fresh[p], []).status, 'unavailable');
            assert.ok(s.files.every(n => old.includes(n)));
          }
        }
      }
  assert.throws(() => select('linux','success',linux.slice(0,1),old));
  assert.throws(() => select('linux','success',[linux[0],linux[1].replace('build','other')],old));
  assert.throws(() => select('windows','success',aliases.windows.slice(0,1),old));
  assert.throws(() => select('macos','success',[],old));
  console.log('Desktop release policy: 64 platform-result combinations and incomplete artifacts passed');
}
function cli(mode) {
  const fs = require('node:fs'), path = require('node:path');
  const { execFileSync } = require('node:child_process');
  const { createHash } = require('node:crypto');
  const env = process.env;
  const gh = (...args) => execFileSync('gh',args,{encoding:'utf8',stdio:['ignore','pipe','inherit']});
  const json = (...args) => JSON.parse(gh(...args));
  const root = 'dist/desktop-release', freshDir = path.join(root,'fresh'), out = path.join(root,'out');
  const attest = path.join(root,'attest'), previousDir = path.join(root,'previous');
  const planPath = path.join(root,'plan.json');
  const write = (p,s) => fs.writeFileSync(p,s);
  const read = p => fs.readFileSync(p,'utf8');
  const list = p => fs.existsSync(p) ? fs.readdirSync(p) : [];
  const copy = (a,b) => fs.copyFileSync(a,b);
  const present = p => fs.existsSync(p) && fs.statSync(p).isFile() && fs.statSync(p).size > 0;
  const fetchAssets = (tag,names,dir) => {
    if (!names.length) return;
    fs.mkdirSync(dir,{recursive:true});
    gh('release','download',tag,'--dir',dir,...names.flatMap(n=>['--pattern',n]));
    for (const n of names) if (!present(path.join(dir,n))) throw Error('Missing retained asset '+n);
  };
  if (mode === 'stage') {
    const run = Number(env.GITHUB_RUN_NUMBER);
    const version = read('native/desktop/CMakeLists.txt').match(/^project\(XenSonarDesktop VERSION ([0-9.]+)/m)?.[1];
    if (!version || !Number.isSafeInteger(run) || run <= 0) throw Error('Missing version or workflow run number');
    const tag = env.GITHUB_REF_NAME.startsWith('desktop-v') ? env.GITHUB_REF_NAME : 'desktop-v'+version;
    const releases = json('release','list','--limit','100','--json','tagName,isDraft,isPrerelease,isLatest')
      .filter(r => r.tagName.startsWith('desktop-v') && !r.isDraft && !r.isPrerelease);
    const previous = releases.find(r => r.isLatest) || releases[0];
    const existing = releases.some(r=>r.tagName===tag);
    const oldNames = previous ? json('release','view',previous.tagName,'--json','assets').assets.map(a=>a.name) : [];
    const targetNames = existing ? (previous?.tagName===tag ? oldNames : json('release','view',tag,'--json','assets').assets.map(a=>a.name)) : [];
    fs.mkdirSync(out,{recursive:true}); fs.mkdirSync(attest,{recursive:true}); fs.mkdirSync(previousDir,{recursive:true});
    let prior = null;
    if (oldNames.includes(manifestName)) {
      fetchAssets(previous.tagName,[manifestName],previousDir);
      prior = JSON.parse(read(path.join(previousDir,manifestName)));
      if (prior.schema !== 1) throw Error('Unknown prior release manifest schema');
      if (prior.run_number > run) {
        console.log('Not publishing an older workflow run over a newer desktop release');
        fs.appendFileSync(env.GITHUB_OUTPUT,'publish=false\n');
        return;
      }
    }
    const statuses = {linux:env.LINUX_RESULT,windows:env.WINDOWS_RESULT,macos:env.MACOS_RESULT};
    const chosen = {}, upload = new Set(), freshBinaries = [];
    const manifest = {schema:1,run_number:run,run_id:env.GITHUB_RUN_ID,commit:env.GITHUB_SHA,platforms:{}};
    const summaries = [];
    const remember = n => upload.add(n);
    for (const p of platforms) {
      const from = path.join(freshDir,p);
      const s = chosen[p] = select(p,statuses[p],list(from),oldNames);
      const r = report(p);
      if (s.status==='new') {
        const newFiles = p==='linux' ? s.versioned : s.files;
        for (const n of newFiles) {
          if (!present(path.join(from,n))) throw Error('Empty new package '+n);
          copy(path.join(from,n),path.join(out,n));
        }
        if (p==='linux') for (const alias of aliases.linux) {
          const suffix = alias.endsWith('.deb') ? '-amd64.deb' : '-x86_64.tar.gz';
          copy(path.join(out,s.versioned.find(n=>n.endsWith(suffix))),path.join(out,alias));
        }
        for (const n of s.files) {
          copy(path.join(out,n),path.join(attest,n)); freshBinaries.push(n); remember(n);
        }
        const logs=list(from).filter(n=>/^selftest_.*\.txt$|^start_.*\.log$/.test(n));
        if (!logs.some(n=>n.startsWith('selftest_'))) throw Error('Missing self-test report for '+p);
        write(path.join(out,r),logs.map(n=>'=== '+n+' ===\n'+read(path.join(from,n))).join('\n'));
        remember(r);
        manifest.platforms[p]={status:'new',files:s.files,report:r,build:{commit:env.GITHUB_SHA,run_number:run,run_id:env.GITHUB_RUN_ID,version}};
      } else if (s.status==='retained') {
        const keep=[...s.files,...(oldNames.includes(r)?[r]:[])];
        const dest=path.join(previousDir,p);
        fetchAssets(previous.tagName,keep,dest);
        for (const n of keep) {
          copy(path.join(dest,n),path.join(out,n));
          if (previous.tagName!==tag) remember(n);
        }
        manifest.platforms[p]={status:'retained',files:s.files,report:keep.includes(r)?r:null,
          build:prior?.platforms?.[p]?.build||null,source_release:previous.tagName};
      } else {
        manifest.platforms[p]={status:'unavailable',files:[],build:null};
      }
      const entry=manifest.platforms[p];
      const origin=entry.build?.commit ? 'commit '+entry.build.commit : entry.source_release ? 'previous release '+entry.source_release+' (commit not recorded)' : 'no validated package available';
      summaries.push(p+': '+entry.status+' (current job: '+statuses[p]+'); '+origin);
    }
    if (!freshBinaries.length) throw Error('Release requires at least one successful new platform');
    // Keep a legacy combined report before replacing it with a mixed-build-aware index.
    const legacy='XenSonar-Desktop-Selftests-legacy.txt', combined='XenSonar-Desktop-Selftests.txt';
    if (Object.values(chosen).some(s=>s.status==='retained')) {
      const oldReport=oldNames.includes(legacy)?legacy:(!prior&&oldNames.includes(combined)?combined:null);
      if (oldReport) {
        const dir=path.join(previousDir,'legacy');
        fetchAssets(previous.tagName,[oldReport],dir);
        copy(path.join(dir,oldReport),path.join(out,legacy));
        if (previous.tagName!==tag||!targetNames.includes(legacy)) remember(legacy);
      }
    }
    write(path.join(out,manifestName),JSON.stringify(manifest,null,2)+'\n'); remember(manifestName);
    write(path.join(out,combined),summaries.join('\n')+'\n\n'+platforms.map(p=>{
      const r=manifest.platforms[p].report;
      return r?'=== '+p+' ===\n'+read(path.join(out,r)):'';
    }).join('\n')); remember(combined);
    const checksums=list(out).filter(n=>n!=='SHA256SUMS.txt').sort().map(n=>
      createHash('sha256').update(fs.readFileSync(path.join(out,n))).digest('hex')+'  '+n).join('\n')+'\n';
    write(path.join(out,'SHA256SUMS.txt'),checksums); remember('SHA256SUMS.txt');
    const notes=[
      'XenSonar Desktop '+version+' — platform-specific validated builds. A retained platform may have an older version or commit.',
      ...summaries.map(s=>'- '+s),
      '', 'Windows 10/11: Setup.exe or portable ZIP; not signed with a paid certificate (SmartScreen: More info / Run anyway).',
      'macOS 11+: DMG, drag to Applications. Not notarized; use Privacy & Security / Open Anyway if needed.',
      'Linux: extract the portable tar.gz and run install.sh, or use the .deb package. Requires WebKitGTK 4.1.',
      '', 'Desktop-platforms.json identifies the actual build per platform. SHA256SUMS.txt covers the staged files.',
      'New binaries are attested by this workflow; retained binaries keep their original signed provenance (gh attestation verify FILE -R '+env.GITHUB_REPOSITORY+').',
      'See the platform self-test reports and XenSonar-Desktop-Selftests.txt. An unavailable platform has no validated package.',
    ].join('\n');
    write(path.join(root,'notes.md'),notes+'\n');
    const remove=chosen.linux.status==='new'?targetNames.filter(n=>linuxVersioned.test(n)&&!chosen.linux.files.includes(n)):[];
    write(planPath,JSON.stringify({tag,version,existing,upload:[...upload],remove},null,2));
    fs.appendFileSync(env.GITHUB_OUTPUT,'publish=true\n');
    console.log(notes);
  } else if(mode==='publish') {
    const plan=JSON.parse(read(planPath)), files=plan.upload.map(n=>path.join(out,n));
    if (plan.existing) {
      gh('release','upload',plan.tag,...files,'--clobber');
      gh('release','edit',plan.tag,'--title','XenSonar Desktop '+plan.version,'--notes-file',path.join(root,'notes.md'),'--latest');
      // Delete superseded Linux filenames only AFTER the replacement is published.
      for (const n of plan.remove) gh('release','delete-asset',plan.tag,n,'--yes');
    } else {
      gh('release','create',plan.tag,...files,'--title','XenSonar Desktop '+plan.version,'--notes-file',path.join(root,'notes.md'),'--target',env.GITHUB_SHA,'--latest');
    }
  } else throw Error('Usage: desktop_release.cjs stage|publish|--self-test');
}
module.exports={select,selfTest};
if (require.main===module) {
  if(process.argv[2]==='--self-test') selfTest(); else cli(process.argv[2]);
}
