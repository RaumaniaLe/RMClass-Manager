const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rmclassDesktop', {
  isDesktopApp: true,
  platform: process.platform,
  version: '1.4.1',
  getServerUrl: () => ipcRenderer.invoke('rmclass:get-server-url'),
  saveServerUrl: (url) => ipcRenderer.invoke('rmclass:save-server-url', url),
  retryConnect: () => ipcRenderer.invoke('rmclass:retry-connect'),
  openServerSetup: () => ipcRenderer.invoke('rmclass:open-setup')
});
