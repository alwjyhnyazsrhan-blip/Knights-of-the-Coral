const { app, BrowserWindow, Menu, shell, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const DEFAULT_APP_URL = 'https://kingsofthedeep.vercel.app';

function readConfiguredAppUrl() {
  const fromEnv = String(process.env.KOD_APP_URL || '').trim();
  if (fromEnv) return fromEnv;

  try {
    const configPath = path.join(__dirname, 'app-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (parsed && typeof parsed.appUrl === 'string' && parsed.appUrl.trim()) {
        return parsed.appUrl.trim();
      }
    }
  } catch {
    // Fallback to default URL if config cannot be read
  }

  return DEFAULT_APP_URL;
}

function validateAppUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol === 'https:' || isLocalHttp) {
      return parsed;
    }
  } catch {
    // Invalid URL falls back safely
  }
  return new URL(DEFAULT_APP_URL);
}

const APP_URL_OBJ = validateAppUrl(readConfiguredAppUrl());
const APP_URL = APP_URL_OBJ.toString().replace(/\/+$/, '');
const APP_HOST = APP_URL_OBJ.hostname.toLowerCase();

function isAllowedInAppHost(hostname) {
  if (!hostname) return false;
  const lower = hostname.toLowerCase();
  return (
    lower === APP_HOST ||
    lower.endsWith(`.${APP_HOST}`) ||
    lower === 'accounts.google.com' ||
    lower.endsWith('.google.com') ||
    lower.endsWith('.firebaseapp.com') ||
    lower.endsWith('.supabase.co')
  );
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

let mainWindow = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function createWindow() {
  const iconPath = path.join(__dirname, 'build', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    title: 'فرسان المرجان',
    backgroundColor: '#0b1329',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      spellcheck: false,
    },
  });

  Menu.setApplicationMenu(null);

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.maximize();
      mainWindow.show();
    }
  });

  // Restrict notifications permission strictly to the game origin
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    try {
      const url = webContents ? new URL(webContents.getURL()) : null;
      if (permission === 'notifications' && url && url.hostname.toLowerCase() === APP_HOST) {
        callback(true);
        return;
      }
    } catch {
      // Deny by default
    }
    callback(false);
  });

  // Open non-game links in OS browser; permit OAuth popups in isolated hardened child windows
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (isAllowedInAppHost(parsed.hostname)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
            webPreferences: {
              nodeIntegration: false,
              contextIsolation: true,
              sandbox: true,
              webSecurity: true,
            },
          },
        };
      }
    } catch {
      // Fall through to deny
    }

    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  // Prevent main window from navigating away to untrusted external sites
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (targetUrl.startsWith('file://')) return;
    try {
      const parsed = new URL(targetUrl);
      if (isAllowedInAppHost(parsed.hostname)) return;
    } catch {
      // Deny malformed URLs
    }

    event.preventDefault();
    if (isSafeExternalUrl(targetUrl)) {
      shell.openExternal(targetUrl).catch(() => {});
    }
  });

  // Show clean Arabic offline page if initial load fails
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _desc, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return; // Ignore aborted loads
    if (validatedURL && validatedURL.startsWith('file://')) return;
    mainWindow?.loadFile(path.join(__dirname, 'offline.html')).catch(() => {});
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(APP_URL).catch(() => {
    mainWindow?.loadFile(path.join(__dirname, 'offline.html')).catch(() => {});
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.kingsofthedeep.app');
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
