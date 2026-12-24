'use strict';

const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('headless Linux XenSonarEngine target excludes WebKit2GTK while keeping XenSonarDesktop intact', () => {
  const cmake = read('native/desktop/CMakeLists.txt');
  assert.match(cmake, /juce_add_gui_app\(XenSonarDesktop\b/);
  assert.match(cmake, /juce_add_gui_app\(XenSonarEngine\b/);

  const engineBlockStart = cmake.indexOf('juce_add_gui_app(XenSonarEngine');
  assert.ok(engineBlockStart > 0);
  const engineBlock = cmake.slice(engineBlockStart);
  assert.match(engineBlock, /PRODUCT_NAME\s+"XenSonar-Engine"/);
  assert.match(engineBlock, /NEEDS_WEB_BROWSER\s+FALSE/);
  assert.match(engineBlock, /JUCE_WEB_BROWSER=0/);
  assert.match(engineBlock, /XEN_HAVE_GST_SINK=0/);
  assert.match(engineBlock, /JUCE_APPLICATION_NAME_STRING="XenSonar"/);
  assert.match(engineBlock, /target_link_libraries\(XenSonarEngine\b[\s\S]*?\bxg_nojsc\b/);
  assert.doesNotMatch(engineBlock, /target_link_libraries\(XenSonarEngine\b[\s\S]*?\bxg\b(?!_nojsc)/);

  const graphCmake = read('native/graph/CMakeLists.txt');
  assert.match(graphCmake, /add_library\s*\(\s*xg_nojsc\s+STATIC\b/);
  assert.match(graphCmake, /target_compile_definitions\s*\(\s*xg_nojsc\s+PUBLIC\s+XG_HAVE_JSC=0\s*\)/);
  assert.match(graphCmake, /add_library\s*\(\s*xg\s+STATIC\b/);

  const mainCpp = read('native/desktop/Source/Main.cpp');
  for (const header of [
    'ShellComponent.h',
    'LinuxIntegration.h',
    'WebAudioOutput.h',
    'WebViewDrawing.h',
    'LinuxWindowState.h',
  ]) {
    assert.ok(mainCpp.includes(`#include "${header}"`), `expected ${header} include in Main.cpp`);
  }
  const wbGuardMatches = mainCpp.match(/#if\s+JUCE_WEB_BROWSER\b/g) || [];
  assert.ok(wbGuardMatches.length >= 10, `expected JUCE_WEB_BROWSER guards in Main.cpp, got ${wbGuardMatches.length}`);

  const mainJs = read('native/desktop/electron/main.js');
  assert.match(mainJs, /XenSonarEngine_artefacts.*XenSonar-Engine/);
  assert.match(mainJs, /IS_SNAP/);
});

test('Snap, DEB, and launcher no longer require libwebkit2gtk-4.1-0 and CI enforces ldd + size audits', () => {
  const snapcraft = read('snap/snapcraft.yaml');
  assert.doesNotMatch(snapcraft, /libwebkit2gtk-4\.1-0/);
  assert.doesNotMatch(snapcraft, /-\s*libgbm1\b/);
  assert.doesNotMatch(snapcraft, /-\s*libgtk-3-0t64\b/);
  assert.match(snapcraft, /icon:\s*snap\/gui\/icon\.png/);
  assert.match(snapcraft, /extensions:\s*\[gnome\]/);
  assert.match(snapcraft, /cleanup:/);
  assert.match(snapcraft, /gnome-46-2404/);
  assert.match(snapcraft, /mesa-2404/);
  assert.match(snapcraft, /gtk-common-themes/);
  assert.match(snapcraft, /-usr\/lib\/x86_64-linux-gnu\/libavcodec\.so\*/);
  assert.match(snapcraft, /-usr\/lib\/x86_64-linux-gnu\/libx265\.so\*/);
  assert.match(snapcraft, /-usr\/lib\/x86_64-linux-gnu\/libcodec2\.so\*/);

  const stageDeb = read('native/desktop/packaging/snap/stage-deb.sh');
  assert.match(stageDeb, /opt\/xensonar\/resources\/app\/resources\/icon\.png/);
  assert.match(stageDeb, /! -name 'en-US\.pak' ! -name 'en-GB\.pak' ! -name 'de\.pak' -delete/);

  const launchSh = read('native/desktop/packaging/snap/launch.sh');
  assert.match(launchSh, /LD_LIBRARY_PATH="\$\{LD_LIBRARY_PATH:\+\$LD_LIBRARY_PATH:\}\$SNAP\/usr\/lib\/x86_64-linux-gnu/);

  const launcher = read('native/desktop/electron/launcher.sh');
  assert.doesNotMatch(launcher, /libwebkit2gtk-4\.1-0|webkit2gtk4\.1|webkit2gtk-4\.1/);

  const desktopYml = read('.github/workflows/desktop.yml');
  assert.match(desktopYml, /build\/XenSonarEngine_artefacts\/Release\/XenSonar-Engine/);
  assert.match(desktopYml, /ldd\s+chromium-runtime\/resources\/engine\/XenSonar-Engine/);
  assert.match(desktopYml, /webkit\|javascriptcore\|gstreamer/);
  assert.doesNotMatch(desktopYml, /^.*Depends:.*libwebkit2gtk-4\.1-0/m);
  assert.match(desktopYml, /node\s+tools\/snap\/audit-linux-packages\.cjs/);

  const snapYml = read('.github/workflows/ubuntu-snap.yml');
  assert.match(snapYml, /set -euo pipefail[\s\S]*?tools\/snap\/audit-snap-size\.sh "\$SNAP_FILE" \| tee snap-size-audit\.txt/);
  assert.match(snapYml, /snap-size-audit\.txt/);

  for (const wf of ['.github/workflows/ubuntu-snap-smoke.yml', '.github/workflows/ubuntu-snap-playback.yml']) {
    const src = read(wf);
    assert.match(src, /sudo snap install core24 gnome-46-2404 mesa-2404 gtk-common-themes/, `${wf} must install core24 content providers before --dangerous install`);
  }

  // Shell syntax checks
  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/electron/launcher.sh')]);
  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/packaging/snap/stage-deb.sh')]);
  execFileSync('sh', ['-n', path.join(ROOT, 'native/desktop/packaging/snap/launch.sh')]);
  execFileSync('bash', ['-n', path.join(ROOT, 'tools/snap/audit-snap-size.sh')]);
});

test('audit-snap-size.sh --from-listing passes clean 120 MiB and rejects WebKit2GTK, LLVM/FFmpeg bloat, or >165 MiB payloads', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-snap-audit-'));
  try {
    const cleanListing = path.join(tmpDir, 'clean.ll');
    const webkitListing = path.join(tmpDir, 'webkit.ll');
    const bloatListing = path.join(tmpDir, 'bloat.ll');
    const summaryFile = path.join(tmpDir, 'summary.md');

    fs.writeFileSync(
      cleanListing,
      [
        'drwxr-xr-x root/root 0 2026-12-23 12:00 squashfs-root',
        '-rwxr-xr-x root/root 188743680 2026-12-23 12:00 squashfs-root/opt/xensonar/electron',
        '-rwxr-xr-x root/root 18874368 2026-12-23 12:00 squashfs-root/opt/xensonar/resources/engine/XenSonar-Engine',
        '-rw-r--r-- root/root 1048576 2026-12-23 12:00 squashfs-root/opt/xensonar/locales/en-US.pak',
        '-rw-r--r-- root/root 524288 2026-12-23 12:00 squashfs-root/usr/lib/x86_64-linux-gnu/libasound.so.2',
      ].join('\n') + '\n',
      'utf8'
    );

    fs.writeFileSync(
      webkitListing,
      [
        '-rwxr-xr-x root/root 188743680 2026-12-23 12:00 squashfs-root/opt/xensonar/electron',
        '-rw-r--r-- root/root 83886080 2026-12-23 12:00 squashfs-root/usr/lib/x86_64-linux-gnu/libwebkit2gtk-4.1.so.0',
      ].join('\n') + '\n',
      'utf8'
    );

    fs.writeFileSync(
      bloatListing,
      [
        '-rwxr-xr-x root/root 188743680 2026-12-23 12:00 squashfs-root/opt/xensonar/electron',
        '-rw-r--r-- root/root 143550000 2026-12-23 12:00 squashfs-root/usr/lib/x86_64-linux-gnu/libLLVM.so.20.1',
      ].join('\n') + '\n',
      'utf8'
    );

    const script = path.join(ROOT, 'tools/snap/audit-snap-size.sh');
    const mib = 1024 * 1024;

    const okRes = spawnSync('bash', [script, '--from-listing', cleanListing, String(120 * mib)], {
      encoding: 'utf8',
      env: { ...process.env, GITHUB_STEP_SUMMARY: summaryFile },
    });
    assert.equal(okRes.status, 0, okRes.stderr || okRes.stdout);
    assert.match(okRes.stdout, /120\.00 MiB/);
    assert.match(okRes.stdout, /opt\/xensonar\/electron/);
    assert.match(okRes.stdout, /XenSonar-Engine/);
    assert.match(fs.readFileSync(summaryFile, 'utf8'), /WebKit2GTK check:\*\* PASS/);

    const webkitRes = spawnSync('bash', [script, '--from-listing', webkitListing, String(120 * mib)], {
      encoding: 'utf8',
    });
    assert.equal(webkitRes.status, 1, 'expected WebKit2GTK payload to fail');
    assert.match(webkitRes.stdout, /Forbidden WebKit2GTK\/JavaScriptCore library/);

    const bloatRes = spawnSync('bash', [script, '--from-listing', bloatListing, String(120 * mib)], {
      encoding: 'utf8',
    });
    assert.equal(bloatRes.status, 1, 'expected libLLVM bloat payload to fail');
    assert.match(bloatRes.stdout, /Unexpected Mesa-LLVM\/FFmpeg bloat/);

    const sizeRes = spawnSync('bash', [script, '--from-listing', cleanListing, String(175 * mib)], {
      encoding: 'utf8',
    });
    assert.equal(sizeRes.status, 1, 'expected 175 MiB payload to fail 165 MiB max threshold');
    assert.match(sizeRes.stdout, /exceeds hard limit 165\.0 MiB/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('audit-linux-packages.cjs reports artifact sizes and detects SHA-256 duplicates >= 64 KiB', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-pkg-audit-'));
  try {
    const runtimeDir = path.join(tmpDir, 'runtime');
    const engineDir = path.join(runtimeDir, 'resources', 'engine');
    fs.mkdirSync(engineDir, { recursive: true });

    const engineFile = path.join(engineDir, 'XenSonar-Engine');
    fs.writeFileSync(engineFile, Buffer.alloc(128 * 1024, 0x41));

    const dupPayload = Buffer.alloc(80 * 1024, 0x5a);
    fs.writeFileSync(path.join(runtimeDir, 'copy-a.bin'), dupPayload);
    fs.writeFileSync(path.join(runtimeDir, 'copy-b.bin'), dupPayload);

    const debFile = path.join(tmpDir, 'sample.deb');
    fs.writeFileSync(debFile, Buffer.alloc(256 * 1024, 0x33));

    const summaryFile = path.join(tmpDir, 'summary.md');
    const res = spawnSync(
      process.execPath,
      [
        path.join(ROOT, 'tools/snap/audit-linux-packages.cjs'),
        '--runtime',
        runtimeDir,
        '--engine',
        engineFile,
        debFile,
      ],
      { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: summaryFile } }
    );
    assert.equal(res.status, 0, res.stderr || res.stdout);
    assert.match(res.stdout, /sample\.deb/);
    assert.match(res.stdout, /XenSonar-Engine \(stripped\)/);
    assert.match(res.stdout, /copy-a\.bin, copy-b\.bin/);
    const summary = fs.readFileSync(summaryFile, 'utf8');
    assert.match(summary, /Duplicate files \(>= 64 KiB\):\*\* 1 group\(s\)/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
