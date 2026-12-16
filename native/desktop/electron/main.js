'use strict';

const { app, BrowserWindow, ipcMain, dialog, clipboard, shell, screen } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const IS_SELFTEST = Boolean(process.env.XEN_DESKTOP_SELFTEST);
const LOG_PATH = process.env.XEN_DESKTOP_LOG || '';

function xenLog(msg) {
  const line = `[xensonar-chromium] ${new Date().toISOString()} ${msg}`;
  if (IS_SELFTEST) console.error(line);
  if (LOG_PATH) {
    try { fs.appendFileSync(LOG_PATH, line + '\n'); } catch (_) {}
  }
}

// Pro-Audio Chromium flags: never throttle timers, requestAnimationFrame, or audio worklets
// when a native VST3/LV2 plugin editor window sits on top of XenSonar, and allow instant Web Audio autoplay.
app.setName('XenSonar');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('enable-webgl');
if (IS_SELFTEST || process.env.XEN_DISABLE_GPU === '1') {
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('disable-dev-shm-usage');
} else if (process.platform === 'linux') {
  // Native Linux GPU rasterization, zero-copy canvas texture upload, and automatic Wayland/X11 selection
  // (eliminates XWayland compositor copy latency & software 2D raster stalls on Linux desktops).
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-zero-copy');
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  app.commandLine.appendSwitch('enable-features', 'CanvasOopRasterization,WaylandWindowDecorations');
}

const configDir = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'XenSonar');
const boundsPath = path.join(configDir, 'window-bounds.json');
const settingsPath = path.join(configDir, 'shell-prefs.json');

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_) {
    return fallback;
  }
}

function writeJsonSafe(filePath, obj) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(obj, null, 2));
  } catch (_) {}
}

function sanitizeFileName(raw) {
  let name = String(raw || '').replace(/\\/g, '/').split('/').pop().trim();
  name = name.replace(/[^a-zA-Z0-9._\-+ ()[\]]+/g, '');
  while (name.startsWith('.')) name = name.slice(1);
  return name || 'xensonar-export';
}

function resolveExisting(candidates) {
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return '';
}

function resolveEngineBinary() {
  return resolveExisting([
    process.env.XEN_ENGINE_BIN,
    process.resourcesPath ? path.join(process.resourcesPath, 'engine', 'XenSonar-Engine') : '',
    path.join(__dirname, 'engine', 'XenSonar-Engine'),
    path.join(__dirname, '..', '..', '..', 'build', 'XenSonarDesktop_artefacts', 'Release', 'XenSonar')
  ]);
}

function resolveResource(relFromDesktop) {
  return resolveExisting([
    path.join(__dirname, 'resources', path.basename(relFromDesktop)),
    process.resourcesPath ? path.join(process.resourcesPath, 'xensonar', path.basename(relFromDesktop)) : '',
    path.join(__dirname, '..', relFromDesktop)
  ]);
}

let engineProc = null;
let engineInfo = null;
let mainWindow = null;
let dragOrigin = null;
let saveBoundsTimer = null;
let windowStateTimer = null;
let cachedBridgeSource = null;
let quitting = false;

function getCachedBridgeSource() {
  if (cachedBridgeSource !== null) return cachedBridgeSource;
  const bridgePath = resolveResource('Resources/desktop_bridge.js');
  cachedBridgeSource = bridgePath && fs.existsSync(bridgePath) ? fs.readFileSync(bridgePath, 'utf8') : '';
  return cachedBridgeSource;
}

function getWindowState(win) {
  if (!win || win.isDestroyed()) {
    return { fullscreen: false, resizable: true, focused: false, x: 0, y: 0, width: 1280, height: 800 };
  }
  const b = win.getBounds();
  const fsOn = win.isFullScreen();
  return {
    fullscreen: fsOn,
    resizable: !fsOn,
    focused: win.isFocused(),
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height
  };
}

function sendToPage(event, payload) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('xen-engine-event', { event, payload });
  }
}

function notifyWindowState() {
  if (windowStateTimer) {
    clearTimeout(windowStateTimer);
    windowStateTimer = null;
  }
  sendToPage('xenWindowState', getWindowState(mainWindow));
}

function scheduleWindowStateNotify() {
  if (windowStateTimer) return;
  windowStateTimer = setTimeout(() => {
    windowStateTimer = null;
    sendToPage('xenWindowState', getWindowState(mainWindow));
  }, 32);
}

function scheduleSaveBounds() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isFullScreen() || mainWindow.isMinimized()) return;
  if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(() => {
    saveBoundsTimer = null;
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isFullScreen() || mainWindow.isMinimized()) return;
    writeJsonSafe(boundsPath, mainWindow.getBounds());
  }, 400);
}

function loadInitialBounds() {
  const disp = screen.getPrimaryDisplay().workArea;
  const defW = Math.min(1440, Math.max(960, Math.round(disp.width * 0.88)));
  const defH = Math.min(920, Math.max(640, Math.round(disp.height * 0.88)));
  const fallback = {
    x: disp.x + Math.round((disp.width - defW) / 2),
    y: disp.y + Math.round((disp.height - defH) / 2),
    width: defW,
    height: defH
  };
  const saved = readJsonSafe(boundsPath, null);
  if (!saved || typeof saved.width !== 'number' || typeof saved.height !== 'number') return fallback;
  const w = Math.max(900, Math.min(disp.width, Math.round(saved.width)));
  const h = Math.max(600, Math.min(disp.height, Math.round(saved.height)));
  const x = typeof saved.x === 'number' ? Math.max(disp.x, Math.min(disp.x + disp.width - 160, Math.round(saved.x))) : fallback.x;
  const y = typeof saved.y === 'number' ? Math.max(disp.y, Math.min(disp.y + disp.height - 80, Math.round(saved.y))) : fallback.y;
  return { x, y, width: w, height: h };
}

function stopEngine() {
  if (!engineProc) return;
  const proc = engineProc;
  engineProc = null;
  try { proc.stdin.end(); } catch (_) {}
  try { proc.kill('SIGTERM'); } catch (_) {}
  setTimeout(() => {
    try { if (!proc.killed) proc.kill('SIGKILL'); } catch (_) {}
  }, 2000).unref();
}

function startEngine() {
  return new Promise((resolve, reject) => {
    const bin = resolveEngineBinary();
    if (!bin) {
      reject(new Error('XenSonar Studio Engine binary not found.'));
      return;
    }
    xenLog(`spawning studio engine: ${bin}`);
    const env = Object.assign({}, process.env, { XEN_DESKTOP_ENGINE_ONLY: '1' });
    const proc = spawn(bin, ['--engine-only'], {
      env,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    engineProc = proc;

    let settled = false;
    let buf = '';
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Timed out waiting for XenSonar Studio Engine handshake.'));
      }
    }, 30000);

    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        if (line.startsWith('XEN-ENGINE-READY ')) {
          try {
            const info = JSON.parse(line.slice('XEN-ENGINE-READY '.length));
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              engineInfo = info;
              xenLog(`studio engine ready at ${info.rootUrl} (v${info.version})`);
              resolve(info);
            }
          } catch (err) {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              reject(err);
            }
          }
        } else if (line.startsWith('XEN-ENGINE-EVENT ')) {
          try {
            const ev = JSON.parse(line.slice('XEN-ENGINE-EVENT '.length));
            if (ev && ev.event) sendToPage(ev.event, ev.payload);
          } catch (_) {}
        }
      }
    });

    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', (chunk) => {
      const txt = chunk.trim();
      if (txt) xenLog(`engine stderr: ${txt}`);
    });

    proc.on('exit', (code, signal) => {
      xenLog(`studio engine exited code=${code} signal=${signal}`);
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`Studio engine exited early (code=${code}, signal=${signal})`));
      } else if (!quitting && !IS_SELFTEST) {
        app.quit();
      }
    });
  });
}

function buildSelfTestScript(pageUrl) {
  if (!IS_SELFTEST) return '';
  const customPath = (process.env.XEN_DESKTOP_SELFTEST_SCRIPT || '').trim();
  const scriptPath = customPath
    ? (path.isAbsolute(customPath) ? customPath : path.resolve(process.cwd(), customPath))
    : resolveResource('tests/selftest_chromium.js');
  const runnerPath = resolveResource('Resources/desktop_selftest_runner.js');
  if (!scriptPath || !fs.existsSync(scriptPath) || !runnerPath || !fs.existsSync(runnerPath)) {
    xenLog(`self-test script missing (script=${scriptPath}, runner=${runnerPath})`);
    return '';
  }
  const runner = fs.readFileSync(runnerPath, 'utf8');
  const body = fs.readFileSync(scriptPath, 'utf8');
  const delay = Math.max(1, parseInt(process.env.XEN_DESKTOP_SELFTEST_DELAY || '4000', 10) || 4000);
  return `\n;(() => {\n${runner}\nstartDesktopSelfTest(${JSON.stringify(pageUrl)}, ${delay}, async () => {\n${body}\n});\n})();\n`;
}

function createWindow(info) {
  const bounds = loadInitialBounds();
  const iconPath = resolveResource('Resources/icon.png');
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#050608',
    title: info.title || 'XenSonar',
    icon: iconPath || undefined,
    show: IS_SELFTEST,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  });
  mainWindow = win;

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });

  win.on('enter-full-screen', notifyWindowState);
  win.on('leave-full-screen', notifyWindowState);
  win.on('focus', notifyWindowState);
  win.on('blur', notifyWindowState);
  win.on('resize', () => { scheduleSaveBounds(); scheduleWindowStateNotify(); });
  win.on('move', () => { scheduleSaveBounds(); scheduleWindowStateNotify(); });
  win.on('closed', () => {
    if (windowStateTimer) { clearTimeout(windowStateTimer); windowStateTimer = null; }
    mainWindow = null;
  });
  if (IS_SELFTEST) {
    win.webContents.on('render-process-gone', (_ev, details) => {
      xenLog(`XEN-WEBVIEW render-process-gone reason=${details && details.reason} exitCode=${details && details.exitCode}`);
    });
    win.webContents.on('did-fail-load', (_ev, code, desc, url) => {
      xenLog(`did-fail-load code=${code} desc=${desc} url=${url}`);
    });
    win.webContents.on('console-message', (_ev, level, message) => {
      if (level >= 2) xenLog(`console[${level}]: ${String(message).slice(0, 300)}`);
    });
  }

  // Restrict top-level navigation to our own loopback origin; open external links in the OS browser.
  const allowedOrigin = new URL(info.rootUrl).origin;
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, targetUrl) => {
    try {
      if (new URL(targetUrl).origin !== allowedOrigin) {
        ev.preventDefault();
        if (/^https?:\/\//i.test(targetUrl)) shell.openExternal(targetUrl);
      }
    } catch (_) {
      ev.preventDefault();
    }
  });

  win.loadURL(info.url);
}

ipcMain.on('xen-bootstrap-sync', (event) => {
  event.returnValue = {
    token: engineInfo ? engineInfo.token : '',
    rootUrl: engineInfo ? engineInfo.rootUrl : '',
    url: engineInfo ? engineInfo.url : '',
    selfTest: IS_SELFTEST,
    bridgeSource: getCachedBridgeSource(),
    selfTestSource: engineInfo ? buildSelfTestScript(engineInfo.url) : ''
  };
});

// Fire-and-forget fast window drag: avoids Promise IPC round-trip on every pointermove pixel.
ipcMain.on('xen-window-drag-to', (_event, dx, dy) => {
  const win = mainWindow;
  if (!win || win.isDestroyed() || win.isFullScreen()) return;
  if (!dragOrigin) {
    const [wx, wy] = win.getPosition();
    dragOrigin = { x: wx, y: wy };
  }
  const nx = Math.round(dragOrigin.x + Number(dx || 0));
  const ny = Math.round(dragOrigin.y + Number(dy || 0));
  win.setPosition(nx, ny);
});

ipcMain.handle('xen-shell-call', async (_event, { name, params }) => {
  const a = Array.isArray(params) ? params : [];
  if (name === 'xenWindow') {
    const win = mainWindow;
    const action = String(a[0] || 'state');
    if (win && !win.isDestroyed()) {
      if (action === 'minimise') {
        win.minimize();
      } else if (action === 'fullscreen') {
        win.setFullScreen(!win.isFullScreen());
      } else if (action === 'enterFullscreen') {
        win.setFullScreen(true);
      } else if (action === 'leaveFullscreen') {
        win.setFullScreen(false);
      } else if (action === 'close') {
        setImmediate(() => app.quit());
      } else if (action === 'dragStart' && !win.isFullScreen()) {
        const [wx, wy] = win.getPosition();
        dragOrigin = { x: wx, y: wy };
      } else if (action === 'dragTo' && a.length >= 3 && !win.isFullScreen()) {
        if (!dragOrigin) {
          const [wx, wy] = win.getPosition();
          dragOrigin = { x: wx, y: wy };
        }
        const nx = Math.round(dragOrigin.x + Number(a[1] || 0));
        const ny = Math.round(dragOrigin.y + Number(a[2] || 0));
        win.setPosition(nx, ny);
      } else if (action === 'nativeMove') {
        return Object.assign(getWindowState(win), { nativeMove: false });
      }
    }
    return getWindowState(win);
  }
  if (name === 'xenClipboardWrite') {
    clipboard.writeText(String(a[0] == null ? '' : a[0]));
    return true;
  }
  if (name === 'xenClipboardRead') {
    return clipboard.readText();
  }
  if (name === 'xenOpenExternal') {
    const url = String(a[0] || '').trim();
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  }
  if (name === 'xenRestart') {
    quitting = true;
    stopEngine();
    app.relaunch();
    app.exit(0);
    return true;
  }
  if (name === 'xenSelfTest') {
    const report = JSON.stringify(a[0] == null ? null : a[0]);
    xenLog('self-test report received');
    process.stdout.write('XEN-SELFTEST ' + report + '\n');
    const outPath = (process.env.XEN_DESKTOP_SELFTEST_OUT || '').trim();
    if (outPath) {
      try { fs.writeFileSync(outPath, 'XEN-SELFTEST ' + report + '\n'); } catch (_) {}
    }
    quitting = true;
    setTimeout(() => {
      stopEngine();
      app.exit(0);
    }, 50);
    return true;
  }
  return undefined;
});

ipcMain.handle('xen-save-file', async (_event, { name, bytes, headers }) => {
  const safeName = sanitizeFileName(name);
  const buf = Buffer.from(bytes || []);
  const selftestMode = Boolean(headers && Object.keys(headers).some((k) => k.toLowerCase() === 'x-xen-selftest' && String(headers[k]) === '1'));
  if (selftestMode && IS_SELFTEST) {
    return { ok: true, cancelled: false, selftest: true, name: safeName, bytes: buf.length };
  }
  const prefs = readJsonSafe(settingsPath, {});
  const downloadsDir = app.getPath('downloads');
  const startDir = prefs.lastSaveDir && fs.existsSync(prefs.lastSaveDir) ? prefs.lastSaveDir : downloadsDir;
  const ext = path.extname(safeName).replace(/^\./, '');
  const filters = ext ? [{ name: ext.toUpperCase() + ' file', extensions: [ext] }, { name: 'All Files', extensions: ['*'] }] : undefined;
  const res = await dialog.showSaveDialog(mainWindow || undefined, {
    title: 'Save file',
    defaultPath: path.join(startDir, safeName),
    filters
  });
  if (res.canceled || !res.filePath) {
    return { ok: false, cancelled: true, name: '', bytes: buf.length };
  }
  try {
    await fs.promises.writeFile(res.filePath, buf);
    prefs.lastSaveDir = path.dirname(res.filePath);
    writeJsonSafe(settingsPath, prefs);
    return { ok: true, cancelled: false, name: path.basename(res.filePath), bytes: buf.length };
  } catch (err) {
    return { ok: false, cancelled: false, name: '', bytes: buf.length, error: String(err && err.message || err) };
  }
});

let singleInstanceOk = true;
if (!IS_SELFTEST) {
  singleInstanceOk = app.requestSingleInstanceLock();
  if (!singleInstanceOk) {
    app.quit();
  } else {
    app.on('second-instance', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
      }
    });
  }
}

app.on('before-quit', () => {
  quitting = true;
  stopEngine();
});

app.on('window-all-closed', () => {
  quitting = true;
  stopEngine();
  app.quit();
});

app.whenReady().then(async () => {
  if (!singleInstanceOk) return;
  try {
    // Pre-warm desktop_bridge.js in memory while the JUCE engine boots in parallel.
    getCachedBridgeSource();
    const info = await startEngine();
    createWindow(info);
  } catch (err) {
    xenLog(`startup failed: ${err && err.stack || err}`);
    if (!IS_SELFTEST) {
      dialog.showErrorBox('XenSonar Startup Error', String(err && err.message || err));
    }
    stopEngine();
    app.exit(1);
  }
});
