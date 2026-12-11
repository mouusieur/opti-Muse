const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('optiMuse', {
  isElectron: true,
  windowControl: (action) => ipcRenderer.invoke('window:control', action),
  getNetworkStatus: () => ipcRenderer.invoke('net:status'),
  runSosHeal: () => ipcRenderer.invoke('net:sos-heal'),
  applyTurboBoost: (enabled) => ipcRenderer.invoke('net:turbo', enabled),
  benchmarkDns: () => ipcRenderer.invoke('net:dns-bench'),
  applyDns: (primary, secondary) => ipcRenderer.invoke('net:dns-apply', { primary, secondary }),
  setDataSaver: (config) => ipcRenderer.invoke('net:data-saver', config),
  restoreDefaults: () => ipcRenderer.invoke('net:restore'),
});
