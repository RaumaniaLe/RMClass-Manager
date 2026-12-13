const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rmclassDesktop', {
  isDesktopApp: true,
  architecture: 'bundled-ota',
  platform: process.platform,
  version: '1.5.1',
  getServerUrl: () => ipcRenderer.invoke('rmclass:get-server-url'),
  getOtaConfig: () => ipcRenderer.invoke('rmclass:get-ota-config'),
  saveServerUrl: (payload) => ipcRenderer.invoke('rmclass:save-server-url', payload),
  retryConnect: () => ipcRenderer.invoke('rmclass:retry-connect'),
  openOfflineApp: () => ipcRenderer.invoke('rmclass:open-offline-app'),
  openServerSetup: () => ipcRenderer.invoke('rmclass:open-setup'),
  getOtaStatus: () => ipcRenderer.invoke('rmclass:get-ota-status'),
  checkOtaUpdate: (interactive = true, forceReload = false) =>
    ipcRenderer.invoke('rmclass:check-ota-update', { interactive: Boolean(interactive), force: Boolean(forceReload) }),
  rollbackOta: () => ipcRenderer.invoke('rmclass:rollback-ota'),
  readAppDataStore: () => ipcRenderer.invoke('rmclass:read-offline-store'),
  writeAppDataStore: (storeObj) => ipcRenderer.invoke('rmclass:write-offline-store', storeObj),
  clearAppDataStore: () => ipcRenderer.invoke('rmclass:clear-offline-store'),
  trimMemory: () => ipcRenderer.invoke('rmclass:trim-memory'),
  restartApp: () => ipcRenderer.invoke('rmclass:restart-app'),
  onOtaStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_evt, payload) => callback(payload);
    ipcRenderer.on('rmclass:ota-status', handler);
    return () => ipcRenderer.removeListener('rmclass:ota-status', handler);
  }
});

// Chặn phím tắt trình duyệt mặc định (Ctrl+R / F5 / F12) trong môi trường App
window.addEventListener('keydown', (e) => {
  const key = String(e.key || '').toLowerCase();
  const isReload = key === 'f5' || ((e.ctrlKey || e.metaKey) && key === 'r');
  const isDevTools = key === 'f12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key));
  const isViewSource = (e.ctrlKey || e.metaKey) && key === 'u';
  if (isReload || isDevTools || isViewSource) {
    e.preventDefault();
  }
}, true);
