const {
  app,
  BrowserWindow,
  ipcMain,
  globalShortcut,
  desktopCapturer,
  screen,
  shell,
  clipboard,
  safeStorage,
  Tray,
  Menu,
  nativeImage,
  session,
} = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const isDev = !app.isPackaged;
const DEV_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:3000';
const ICON_PATH = path.join(__dirname, '..', 'build', 'icon.png');

let mainWindow = null;
let overlayWindow = null;
let tray = null;
let currentHotkey = 'Alt + Shift + L';
let overlayPayload = { annotations: [], allowDraw: true };

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

app.on('second-instance', () => {
  showMain();
});

function loadPage(win, page) {
  if (isDev) {
    const url = page === 'index.html' ? `${DEV_URL}/` : `${DEV_URL}/${page}`;
    win.loadURL(url);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', page));
  }
}

function appIcon() {
  return fs.existsSync(ICON_PATH) ? ICON_PATH : undefined;
}

function showMain() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1040,
    minHeight: 680,
    title: 'Luffy-clicky',
    backgroundColor: '#071a2f',
    icon: appIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  loadPage(mainWindow, 'index.html');

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) return overlayWindow;

  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { x, y, width, height } = display.bounds;

  overlayWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    title: 'Luffy-clicky drawing',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWindow.setBounds({ x, y, width, height });
  loadPage(overlayWindow, 'overlay.html');

  overlayWindow.on('closed', () => {
    overlayWindow = null;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('overlay:closed');
    }
  });

  return overlayWindow;
}

function triggerHotkey() {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.close();
  }
  showMain();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('hotkey');
  }
}

function registerShortcuts() {
  const candidates = [
    ['Alt+Shift+L', 'Alt + Shift + L'],
    ['CommandOrControl+Shift+Space', 'Ctrl + Shift + Space'],
  ];
  for (const [accelerator, label] of candidates) {
    try {
      if (globalShortcut.register(accelerator, triggerHotkey)) {
        currentHotkey = label;
        return;
      }
    } catch (err) {
      console.warn('Could not register shortcut', accelerator, err.message);
    }
  }
}

function createTray() {
  try {
    const icon = appIcon();
    if (!icon) return;
    const image = nativeImage.createFromPath(icon).resize({ width: 32, height: 32 });
    tray = new Tray(image);
    tray.setToolTip('Luffy-clicky');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Luffy-clicky', click: () => showMain() },
        { label: `Talk to Luffy (${currentHotkey})`, click: () => triggerHotkey() },
        { type: 'separator' },
        {
          label: 'Quit',
          click: () => {
            app.isQuitting = true;
            app.quit();
          },
        },
      ]),
    );
    tray.on('click', () => showMain());
  } catch (err) {
    console.warn('Tray is not available:', err.message);
  }
}

function keyFilePath() {
  return path.join(app.getPath('userData'), 'luffy-key.bin');
}

function registerIpc() {
  ipcMain.handle('app:info', () => ({
    isDesktop: true,
    hotkey: currentHotkey,
    version: app.getVersion(),
    platform: process.platform,
  }));

  ipcMain.handle('screen:capture', async () => {
    const display = screen.getPrimaryDisplay();
    const scale = Math.min(1, 1280 / display.size.width);
    const width = Math.max(1, Math.round(display.size.width * scale));
    const height = Math.max(1, Math.round(display.size.height * scale));

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width, height },
      fetchWindowIcons: false,
    });
    if (!sources.length) {
      throw new Error('No screen was found to capture.');
    }
    const primary =
      sources.find((s) => String(s.display_id) === String(display.id)) || sources[0];
    const source = primary && !primary.thumbnail.isEmpty()
      ? primary
      : sources.find((s) => !s.thumbnail.isEmpty());
    if (!source) {
      throw new Error('The screen capture came back empty.');
    }
    const size = source.thumbnail.getSize();
    return {
      dataUrl: source.thumbnail.toDataURL(),
      width: size.width,
      height: size.height,
    };
  });

  ipcMain.handle('overlay:show', async (_event, payload) => {
    overlayPayload = {
      annotations: Array.isArray(payload && payload.annotations) ? payload.annotations : [],
      allowDraw: true,
    };
    const win = createOverlayWindow();
    const send = () => {
      if (!win.isDestroyed()) win.webContents.send('overlay:data', overlayPayload);
    };
    if (win.webContents.isLoading()) {
      win.webContents.once('did-finish-load', send);
    } else {
      send();
    }
    win.show();
    win.focus();
    return true;
  });

  ipcMain.handle('overlay:get', () => overlayPayload);

  ipcMain.handle('overlay:hide', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.close();
    return true;
  });

  ipcMain.handle('overlay:close', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.close();
    return true;
  });

  ipcMain.handle('shell:open', async (_event, rawUrl) => {
    try {
      const url = new URL(String(rawUrl));
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
      await shell.openExternal(url.toString());
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('clipboard:write', (_event, text) => {
    clipboard.writeText(String(text == null ? '' : text));
    return true;
  });

  ipcMain.handle('secure:get-key', () => {
    try {
      const file = keyFilePath();
      if (!fs.existsSync(file)) return '';
      const raw = fs.readFileSync(file);
      if (!raw.length) return '';
      const encrypted = raw[0] === 1;
      const payload = raw.subarray(1);
      if (encrypted && safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(payload);
      }
      return payload.toString('utf8');
    } catch (err) {
      console.warn('Could not read the saved key:', err.message);
      return '';
    }
  });

  ipcMain.handle('secure:set-key', (_event, key) => {
    try {
      const file = keyFilePath();
      const value = String(key == null ? '' : key);
      if (!value) {
        if (fs.existsSync(file)) fs.unlinkSync(file);
        return true;
      }
      if (safeStorage.isEncryptionAvailable()) {
        const encrypted = safeStorage.encryptString(value);
        fs.writeFileSync(file, Buffer.concat([Buffer.from([1]), encrypted]));
      } else {
        fs.writeFileSync(file, Buffer.concat([Buffer.from([0]), Buffer.from(value, 'utf8')]));
      }
      return true;
    } catch (err) {
      console.warn('Could not save the key:', err.message);
      return false;
    }
  });

  ipcMain.handle('stt:transcribe', async (_event, payload) => {
    const { baseUrl, apiKey, model, audioBase64, mime } = payload || {};
    if (!baseUrl || !model) {
      throw new Error('Speech-to-text is not configured for this provider.');
    }
    const buffer = Buffer.from(String(audioBase64 || ''), 'base64');
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: mime || 'audio/webm' }), 'speech.webm');
    form.append('model', model);
    const headers = {};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const endpoint = `${String(baseUrl).replace(/\/+$/, '')}/audio/transcriptions`;
    const res = await fetch(endpoint, { method: 'POST', headers, body: form });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Transcription failed (${res.status}). ${body.slice(0, 200)}`);
    }
    const data = await res.json();
    return data.text || '';
  });
}

app.whenReady().then(() => {
  try {
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(permission === 'media' || permission === 'clipboard-read' || permission === 'clipboard-sanitized-write');
    });
  } catch (err) {
    console.warn('Could not set permission handler:', err.message);
  }

  registerIpc();
  createMainWindow();
  registerShortcuts();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    else showMain();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('before-quit', () => {
  app.isQuitting = true;
});
