const { app, BrowserWindow, Tray, Menu, shell, ipcMain, nativeImage, dialog } = require('electron');
const fs = require('fs');
const path = require('path');

// Điền sẵn URL Railway của bạn vào đây trước khi build .exe để cả lớp mở lên vào thẳng web (tùy chọn)
const PRESET_SERVER_URL = process.env.RMCLASS_URL || '';

const CONFIG_PATH = path.join(app.getPath('userData'), 'rmclass-desktop-config.json');
const ICON_PATH = path.join(__dirname, 'assets', 'icon.png');

let mainWindow = null;
let tray = null;
let isQuitting = false;

function readSavedConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
  } catch {}
  return {};
}

function saveConfig(data) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
}

function normalizeServerUrl(rawUrl) {
  const s = String(rawUrl || '').trim().replace(/\/+$/, '');
  const u = new URL(s);
  if (!['http:', 'https:'].includes(u.protocol)) {
    throw new Error('Chỉ hỗ trợ giao thức http:// hoặc https://');
  }
  return u.origin;
}

function getEffectiveServerUrl() {
  const cfg = readSavedConfig();
  return cfg.serverUrl || PRESET_SERVER_URL || '';
}

function showMainWindow() {
  if (!mainWindow) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function loadActiveTarget() {
  if (!mainWindow) return;
  const targetUrl = getEffectiveServerUrl();
  if (!targetUrl) {
    mainWindow.loadFile(path.join(__dirname, 'connect.html'));
    return;
  }
  mainWindow.loadURL(targetUrl).catch(() => {
    mainWindow.loadFile(path.join(__dirname, 'offline.html'));
  });
}

function buildAppMenu() {
  const template = [
    {
      label: 'Ứng dụng',
      submenu: [
        { label: 'Tải lại trang (F5)', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.reload() },
        { label: 'Đổi địa chỉ Server Web...', click: () => mainWindow?.loadFile(path.join(__dirname, 'connect.html')) },
        {
          label: 'Xóa cache ứng dụng',
          click: async () => {
            if (!mainWindow) return;
            await mainWindow.webContents.session.clearCache();
            loadActiveTarget();
          }
        },
        {
          label: 'Giới thiệu RMClass Desktop 1.4.3',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'RMClass Desktop App',
              message: 'RMClass Manager — Desktop App (Release 1.4.3)',
              detail: `Tác giả: Raumania Le^\nMáy chủ đang kết nối: ${getEffectiveServerUrl() || 'Chưa cấu hình'}`
            });
          }
        },
        { type: 'separator' },
        { label: 'Thu gọn xuống khay (Tray)', click: () => mainWindow?.hide() },
        { label: 'Thoát hoàn toàn', accelerator: 'CmdOrCtrl+Q', click: () => { isQuitting = true; app.quit(); } }
      ]
    },
    {
      label: 'Chỉnh sửa',
      submenu: [
        { role: 'undo', label: 'Hoàn tác' },
        { role: 'redo', label: 'Làm lại' },
        { type: 'separator' },
        { role: 'cut', label: 'Cắt' },
        { role: 'copy', label: 'Sao chép' },
        { role: 'paste', label: 'Dán' },
        { role: 'selectAll', label: 'Chọn tất cả' }
      ]
    },
    {
      label: 'Hiển thị',
      submenu: [
        { role: 'zoomIn', label: 'Phóng to' },
        { role: 'zoomOut', label: 'Thu nhỏ' },
        { role: 'resetZoom', label: 'Kích thước mặc định' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Toàn màn hình' },
        { role: 'toggleDevTools', label: 'Công cụ kiểm tra (DevTools)' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  if (tray) return;
  let trayIcon = nativeImage.createFromPath(ICON_PATH);
  if (!trayIcon.isEmpty()) {
    trayIcon = trayIcon.resize({ width: 16, height: 16 });
  }
  tray = new Tray(trayIcon);
  tray.setToolTip('RMClass Manager — Raumania Class Manager');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Mở RMClass Manager', click: showMainWindow },
    { label: 'Tải lại', click: () => mainWindow?.reload() },
    { label: 'Đổi địa chỉ Server Web', click: () => { showMainWindow(); mainWindow?.loadFile(path.join(__dirname, 'connect.html')); } },
    { type: 'separator' },
    { label: 'Thoát RMClass Desktop', click: () => { isQuitting = true; app.quit(); } }
  ]));
  tray.on('click', showMainWindow);
  tray.on('double-click', showMainWindow);
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 400,
    minHeight: 600,
    title: 'RMClass Manager — Desktop App',
    icon: ICON_PATH,
    backgroundColor: '#E8F1FC',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  // Giữ đường dẫn nội bộ cùng server; link ngoài (http/https) mở bằng trình duyệt mặc định
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      const currentOrigin = getEffectiveServerUrl();
      if (currentOrigin && parsed.origin === currentOrigin) {
        return { action: 'allow' };
      }
      if (['https:', 'http:'].includes(parsed.protocol)) {
        shell.openExternal(url);
      }
    } catch {}
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDesc, validatedURL, isMainFrame) => {
    // Bỏ qua lỗi hủy điều hướng (-3) hoặc lỗi tài nguyên phụ
    if (!isMainFrame || errorCode === -3) return;
    if (String(validatedURL || '').startsWith('file://')) return;
    mainWindow?.loadFile(path.join(__dirname, 'offline.html'));
  });

  // Hỗ trợ tải file Excel (.xlsx), Word (.doc) & Backup JSON trực tiếp
  mainWindow.webContents.session.on('will-download', (event, item) => {
    const suggested = item.getFilename() || 'RMClass_File';
    const savePath = dialog.showSaveDialogSync(mainWindow, {
      title: 'Lưu tệp từ RMClass Manager',
      defaultPath: path.join(app.getPath('downloads'), suggested)
    });
    if (!savePath) {
      item.cancel();
      return;
    }
    item.setSavePath(savePath);
  });

  // Kiểu Discord: bấm X thu nhỏ xuống System Tray (Windows/Linux)
  mainWindow.on('close', (e) => {
    if (!isQuitting && process.platform !== 'darwin') {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  loadActiveTarget();
}

ipcMain.handle('rmclass:get-server-url', () => getEffectiveServerUrl());

ipcMain.handle('rmclass:save-server-url', (event, rawUrl) => {
  try {
    const origin = normalizeServerUrl(rawUrl);
    const cfg = readSavedConfig();
    cfg.serverUrl = origin;
    saveConfig(cfg);
    loadActiveTarget();
    return { ok: true, serverUrl: origin };
  } catch (err) {
    return { ok: false, message: err.message };
  }
});

ipcMain.handle('rmclass:retry-connect', () => {
  loadActiveTarget();
  return true;
});

ipcMain.handle('rmclass:open-setup', () => {
  mainWindow?.loadFile(path.join(__dirname, 'connect.html'));
  return true;
});

// Single instance lock kiểu Discord Desktop
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => showMainWindow());

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.raumania.rmclass');
    }
    buildAppMenu();
    createTray();
    createMainWindow();
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('activate', () => showMainWindow());
}
