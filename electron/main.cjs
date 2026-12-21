const { app, BrowserWindow, Menu, shell, ipcMain, screen } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const isStudioMode = process.argv.includes('--studio');
const DEV_PORT = process.env.PORT || 3000;
const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;

function getUserDataDirs() {
  const base = app.getPath('userData');
  const savesDir = path.join(base, 'saves');
  const configDir = path.join(base, 'config');
  fs.mkdirSync(savesDir, { recursive: true });
  fs.mkdirSync(configDir, { recursive: true });
  return { base, savesDir, configDir, lockPath: path.join(configDir, 'session.lock') };
}

function resolveConfinedSavePath(key) {
  const { savesDir } = getUserDataDirs();
  const safeKey = String(key || 'default')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 48);
  const target = path.resolve(savesDir, `${safeKey}.json`);
  if (!target.startsWith(path.resolve(savesDir) + path.sep)) {
    throw new Error('Invalid save key path');
  }
  return target;
}

function writeCrashMarker() {
  try {
    const { lockPath } = getUserDataDirs();
    fs.writeFileSync(lockPath, JSON.stringify({ active: true, timestamp: Date.now() }), 'utf8');
  } catch {
    // ignore disk marker failure
  }
}

function clearCrashMarker() {
  try {
    const { lockPath } = getUserDataDirs();
    if (fs.existsSync(lockPath)) {
      fs.unlinkSync(lockPath);
    }
  } catch {
    // ignore disk marker cleanup failure
  }
}

function registerPcIpcHandlers() {
  ipcMain.handle('pc:getDisplays', () => {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d, idx) => ({
      index: idx,
      id: String(d.id),
      label: `${d.label || `Display ${idx + 1}`} (${d.size.width}x${d.size.height} @ ${d.displayFrequency || 60}Hz)`,
      width: d.size.width,
      height: d.size.height,
      refreshRate: d.displayFrequency || 60,
      scaleFactor: d.scaleFactor || 1,
      isPrimary: d.id === primaryId,
    }));
  });

  ipcMain.handle('pc:setDisplayOptions', (_evt, opts = {}) => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { ok: false, displayMode: opts.displayMode || 'BORDERLESS' };
    }
    const mode = ['WINDOWED', 'BORDERLESS', 'FULLSCREEN'].includes(opts.displayMode)
      ? opts.displayMode
      : 'BORDERLESS';
    const displays = screen.getAllDisplays();
    const monIdx = Number.isInteger(opts.monitorIndex) && opts.monitorIndex >= 0 && opts.monitorIndex < displays.length
      ? opts.monitorIndex
      : 0;
    const targetDisplay = displays[monIdx] || screen.getPrimaryDisplay();
    const bounds = targetDisplay.workArea;

    if (mode === 'FULLSCREEN') {
      mainWindow.setBounds({ x: targetDisplay.bounds.x, y: targetDisplay.bounds.y, width: targetDisplay.bounds.width, height: targetDisplay.bounds.height });
      mainWindow.setFullScreen(true);
    } else if (mode === 'BORDERLESS') {
      if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
      mainWindow.setBounds({ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
    } else {
      if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
      const reqW = typeof opts.width === 'number' && opts.width >= 960 ? Math.min(opts.width, bounds.width) : Math.min(1366, bounds.width);
      const reqH = typeof opts.height === 'number' && opts.height >= 600 ? Math.min(opts.height, bounds.height) : Math.min(820, bounds.height);
      mainWindow.setBounds({
        x: bounds.x + Math.floor((bounds.width - reqW) / 2),
        y: bounds.y + Math.floor((bounds.height - reqH) / 2),
        width: reqW,
        height: reqH,
      });
    }
    return { ok: true, displayMode: mode };
  });

  ipcMain.handle('pc:getSystemInfo', () => {
    const { savesDir } = getUserDataDirs();
    return {
      isDesktop: true,
      platform: `${os.platform()} ${os.release()} (${os.arch()})`,
      cpuCores: os.cpus().length || 4,
      ramGb: Math.max(1, Math.round(os.totalmem() / (1024 * 1024 * 1024))),
      gpuRenderer: '',
      saveDirectory: savesDir,
      electronVersion: process.versions.electron,
    };
  });

  ipcMain.handle('pc:saveDesktopData', (_evt, key, jsonText) => {
    if (typeof jsonText !== 'string' || jsonText.length > 4_000_000) return false;
    const target = resolveConfinedSavePath(key);
    const tmp = `${target}.tmp`;
    fs.writeFileSync(tmp, jsonText, 'utf8');
    fs.renameSync(tmp, target);
    return true;
  });

  ipcMain.handle('pc:loadDesktopData', (_evt, key) => {
    const target = resolveConfinedSavePath(key);
    if (!fs.existsSync(target)) return null;
    return fs.readFileSync(target, 'utf8');
  });

  ipcMain.handle('pc:getCrashState', () => {
    try {
      const { lockPath } = getUserDataDirs();
      if (!fs.existsSync(lockPath)) return { uncleanShutdown: false };
      const parsed = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
      return { uncleanShutdown: Boolean(parsed?.active), timestamp: parsed?.timestamp };
    } catch {
      return { uncleanShutdown: false };
    }
  });

  ipcMain.handle('pc:markSessionActive', () => {
    writeCrashMarker();
    return true;
  });

  ipcMain.handle('pc:clearCrashMarker', () => {
    clearCrashMarker();
    return true;
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    title: isStudioMode
      ? 'CARTOON FOOTBALL STUDIO — Live Ops & Management'
      : 'CARTOON FOOTBALL — ULTIMATE PC EDITION',
    backgroundColor: '#030820',
    autoHideMenuBar: !isStudioMode,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const targetQuery = isStudioMode ? '?admin=1' : '';
  if (isDev) {
    void mainWindow.loadURL(`http://localhost:${DEV_PORT}/${targetQuery}`);
  } else {
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    void mainWindow.loadFile(indexPath, isStudioMode ? { query: { admin: '1' } } : undefined);
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('focus', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('pc:focus-changed', true);
    }
  });

  mainWindow.on('blur', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('pc:focus-changed', false);
    }
  });

  if (!isStudioMode) {
    Menu.setApplicationMenu(null);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  registerPcIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  clearCrashMarker();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
