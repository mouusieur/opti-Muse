const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const networkEngine = require('./networkEngine.cjs');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 960,
    minHeight: 660,
    frame: false,
    backgroundColor: '#FFFBF0',
    title: 'opti-Muse',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('window:control', (_event, action) => {
  if (!mainWindow) return;
  if (action === 'minimize') mainWindow.minimize();
  if (action === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
  if (action === 'close') mainWindow.close();
});

ipcMain.handle('net:status', () => networkEngine.getNetworkStatus());
ipcMain.handle('net:sos-heal', () => networkEngine.runSosHeal());
ipcMain.handle('net:turbo', (_e, enabled) => networkEngine.applyTurboBoost(enabled));
ipcMain.handle('net:dns-bench', () => networkEngine.benchmarkDns());
ipcMain.handle('net:dns-apply', (_e, { primary, secondary }) =>
  networkEngine.applyDns(primary, secondary)
);
ipcMain.handle('net:data-saver', (_e, config) => networkEngine.setDataSaver(config));
ipcMain.handle('net:restore', () => networkEngine.restoreDefaults());
