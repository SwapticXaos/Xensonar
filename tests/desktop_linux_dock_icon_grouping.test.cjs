'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Ubuntu/Linux dock identity unifies Electron shell and JUCE engine under a single XenSonar entry', () => {
  const pkg = JSON.parse(read('native/desktop/electron/package.json'));
  const mainJs = read('native/desktop/electron/main.js');
  const launcherSh = read('native/desktop/electron/launcher.sh');
  const snapLaunchSh = read('native/desktop/packaging/snap/launch.sh');
  const debDesktop = read('native/desktop/Resources/xensonar.desktop');
  const snapDesktop = read('snap/gui/xensonar.desktop');
  const installSh = read('native/desktop/packaging/linux/install.sh');
  const cmake = read('native/desktop/CMakeLists.txt');

  // 1. Package name matches xensonar.desktop (never xensonar-desktop-shell) while app.setName('XenSonar') preserves userData dir
  assert.equal(pkg.name, 'xensonar');
  assert.match(mainJs, /app\.setName\('XenSonar'\)/);

  // 2. Electron sets CHROME_DESKTOP, app.setDesktopName, and edition-specific WM_CLASS on Linux
  assert.match(mainJs, /IS_SNAP\s*\?\s*`\$\{process\.env\.SNAP_NAME \|\| 'xensonar'\}_xensonar\.desktop`\s*:\s*'xensonar\.desktop'/);
  assert.match(mainJs, /const\s+wmClass\s*=\s*IS_SNAP\s*\?\s*'XenSonar-Snap'\s*:\s*'XenSonar'/);
  assert.match(mainJs, /process\.env\.CHROME_DESKTOP\s*=\s*desktopEntryName/);
  assert.match(mainJs, /app\.setDesktopName\(desktopEntryName\)/);
  assert.match(mainJs, /app\.commandLine\.appendSwitch\('class',\s*wmClass\)/);

  // 3. BrowserWindow resolves Snap icon first in Snap, Desktop icon otherwise, and applies nativeImage on Linux
  assert.match(mainJs, /path\.join\(process\.env\.SNAP,\s*'meta\/gui\/icon\.png'\)/);
  assert.match(mainJs, /nativeImage\.createFromPath\(iconPath\)/);
  assert.match(mainJs, /win\.setIcon\(windowIcon\)/);

  // 4. Snap and Desktop ship intentionally distinct icon PNGs so both remain visually distinguishable side-by-side
  const desktopIconBuf = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/icon.png'));
  const snapIconBuf = fs.readFileSync(path.join(ROOT, 'snap/gui/icon.png'));
  assert.ok(desktopIconBuf.length > 1000 && snapIconBuf.length > 1000, 'both icon PNGs must be non-empty');
  assert.notEqual(Buffer.compare(desktopIconBuf, snapIconBuf), 0, 'Snap and Desktop icon PNGs must stay distinct');

  // 5. launcher.sh and snap/launch.sh export edition-specific CHROME_DESKTOP and --class before Chromium initializes
  assert.match(launcherSh, /export CHROME_DESKTOP="\$\{CHROME_DESKTOP:-\$\{SNAP_NAME\}_xensonar\.desktop\}"/);
  assert.match(launcherSh, /export CHROME_DESKTOP="\$\{CHROME_DESKTOP:-xensonar\.desktop\}"/);
  assert.match(launcherSh, /XEN_WM_CLASS="XenSonar-Snap"/);
  assert.match(launcherSh, /XEN_WM_CLASS="XenSonar"/);
  assert.match(launcherSh, /"--class=\$\{XEN_WM_CLASS\}"/);
  assert.match(snapLaunchSh, /export CHROME_DESKTOP="\$\{CHROME_DESKTOP:-\$\{SNAP_NAME:-xensonar\}_xensonar\.desktop\}"/);

  // 6. Desktop .desktop files use StartupWMClass=XenSonar while Snap uses StartupWMClass=XenSonar-Snap so both never collide in Ubuntu Dock
  assert.match(debDesktop, /^StartupWMClass=XenSonar$/m);
  assert.match(snapDesktop, /^StartupWMClass=XenSonar-Snap$/m);
  assert.match(installSh, /^StartupWMClass=XenSonar$/m);
  assert.match(cmake, /JUCE_APPLICATION_NAME_STRING="XenSonar"/);

  // 7. Syntax checks on modified shell & JS files
  execFileSync(process.execPath, ['--check', path.join(ROOT, 'native/desktop/electron/main.js')]);
  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/electron/launcher.sh')]);
  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/packaging/linux/install.sh')]);
  execFileSync('sh', ['-n', path.join(ROOT, 'native/desktop/packaging/snap/launch.sh')]);
});

test('JUCE RackWindow and helper windows stay off-desktop until opened and detach from desktop on close', () => {
  const rackH = read('native/desktop/Source/RackWindow.h');
  const rackCpp = read('native/desktop/Source/RackWindow.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');

  // 1. RackWindow and ScannerWindow pass addToDesktop = false so no phantom X11 top-level window exists at boot
  assert.match(rackCpp, /RackWindow::RackWindow\s*\(AudioEngine& e\)\s*:\s*IconWindow\s*\([^\n]*closeButton \| minimiseButton,\s*false\)/);
  assert.match(rackCpp, /ScannerWindow\s*\(AudioEngine& e\)\s*:\s*IconWindow\s*\([^\n]*closeButton,\s*false\)/);

  // 2. RackWindow exposes present() which lazily attaches to desktop and closeButtonPressed() which removes from desktop
  assert.match(rackH, /void present\(\);/);
  assert.match(rackCpp, /void RackWindow::present\(\)[\s\S]*?if\s*\(!\s*isOnDesktop\(\)\)\s*addToDesktop\s*\(getDesktopWindowStyleFlags\(\)\);[\s\S]*?setVisible\s*\(true\);[\s\S]*?toFront\s*\(true\);/);
  assert.match(rackCpp, /void RackWindow::closeButtonPressed\(\)[\s\S]*?setVisible\s*\(false\);[\s\S]*?if\s*\(isOnDesktop\(\)\)\s*removeFromDesktop\(\);/);

  // 3. EditorWindow & ScannerWindow also removeFromDesktop() when closed and re-attach when re-opened
  const removeCount = (rackCpp.match(/removeFromDesktop\(\)/g) || []).length;
  assert.ok(removeCount >= 3, `expected removeFromDesktop() in EditorWindow, RackWindow, and ScannerWindow (got ${removeCount})`);

  // 4. Both EngineSidecarBridge (Main.cpp) and ShellComponent use rack.present() for xenOpenRack
  assert.match(mainCpp, /name == "xenOpenRack"[\s\S]{0,40}rack\.present\(\)/);
  assert.match(shellCpp, /"xenOpenRack"[\s\S]{0,120}rack\.present\(\)/);
});
