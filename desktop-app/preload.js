const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rmclassDesktop', {
  isDesktopApp: true,
  architecture: 'bundled-ota',
  platform: process.platform,
  version: '1.5.0',
  getServerUrl: () => ipcRenderer.invoke('rmclass:get-server-url'),
  getOtaConfig: () => ipcRenderer.invoke('rmclass:get-ota-config'),
  saveServerUrl: (payload) => ipcRenderer.invoke('rmclass:save-server-url', payload),
  retryConnect: () => ipcRenderer.invoke('rmclass:retry-connect'),
  openOfflineApp: () => ipcRenderer.invoke('rmclass:open-offline-app'),
  openServerSetup: () => ipcRenderer.invoke('rmclass:open-setup'),
  getOtaStatus: () => ipcRenderer.invoke('rmclass:get-ota-status'),
  checkOtaUpdate: (interactive = true) => ipcRenderer.invoke('rmclass:check-ota-update', Boolean(interactive)),
  restartApp: () => ipcRenderer.invoke('rmclass:restart-app'),
  onOtaStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_evt, payload) => callback(payload);
    ipcRenderer.on('rmclass:ota-status', handler);
    return () => ipcRenderer.removeListener('rmclass:ota-status', handler);
  }
});
