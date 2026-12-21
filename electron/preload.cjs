const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cartoonFootballDesktop', {
  platform: process.platform,
  isStudio: process.argv.includes('--studio'),
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
  getDisplays: () => ipcRenderer.invoke('pc:getDisplays'),
  setDisplayOptions: (opts) => ipcRenderer.invoke('pc:setDisplayOptions', opts),
  getSystemInfo: () => ipcRenderer.invoke('pc:getSystemInfo'),
  saveDesktopData: (key, jsonText) => ipcRenderer.invoke('pc:saveDesktopData', key, jsonText),
  loadDesktopData: (key) => ipcRenderer.invoke('pc:loadDesktopData', key),
  getCrashState: () => ipcRenderer.invoke('pc:getCrashState'),
  markSessionActive: () => ipcRenderer.invoke('pc:markSessionActive'),
  clearCrashMarker: () => ipcRenderer.invoke('pc:clearCrashMarker'),
  onFocusChanged: (cb) => {
    if (typeof cb !== 'function') return () => {};
    const listener = (_evt, focused) => cb(Boolean(focused));
    ipcRenderer.on('pc:focus-changed', listener);
    return () => ipcRenderer.removeListener('pc:focus-changed', listener);
  },
});
