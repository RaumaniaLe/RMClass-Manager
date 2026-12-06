const { app, BrowserWindow, Tray, Menu, shell, ipcMain, nativeImage, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

// V.1.5.0 APP UPGRADE:
// 1. Đóng gói sẵn giao diện web nội bộ trong www/ để mở App là chạy ngay dù mất mạng (Offline)
// 2. Tự động kiểm tra file version.json (OTA) trên Server tĩnh / GitHub Releases / Cloudflare R2 -> tải bundle mới đè lên userData/ota-www & hỗ trợ electron-updater

const PRESET_SERVER_URL = process.env.RMCLASS_URL || '';
const PRESET_OTA_MANIFEST_URL = process.env.RMCLASS_OTA_URL || '';

const CONFIG_PATH = path.join(app.getPath('userData'), 'rmclass-desktop-config.json');
const BUNDLED_WWW_DIR = path.join(__dirname, 'www');
const OTA_WWW_DIR = path.join(app.getPath('userData'), 'ota-www');
const OTA_STAGING_DIR = path.join(app.getPath('userData'), 'ota-www-staging');
const ICON_PATH = path.join(__dirname, 'assets', 'icon.png');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json'
};

let mainWindow = null;
let tray = null;
let localServer = null;
let localServerPort = 0;
let isQuitting = false;
let binaryAutoUpdater = null;
let otaCheckInFlight = false;

let otaState = {
  checking: false,
  lastCheckedAt: 0,
  lastStatus: 'idle',
  lastMessage: 'Đang dùng giao diện nội bộ',
  remoteVersion: ''
};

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

function normalizeHttpUrl(rawUrl, requireOriginOnly = false) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const cleaned = s.replace(/\/+$/, '');
  const u = new URL(cleaned);
  if (!['http:', 'https:'].includes(u.protocol)) {
    throw new Error('Chỉ hỗ trợ giao thức http:// hoặc https://');
  }
  return requireOriginOnly ? u.origin : u.toString();
}

function getEffectiveServerUrl() {
  const cfg = readSavedConfig();
  return cfg.serverUrl || PRESET_SERVER_URL || '';
}

function getEffectiveOtaManifestUrl() {
  const cfg = readSavedConfig();
  if (cfg.otaManifestUrl) return cfg.otaManifestUrl;
  if (PRESET_OTA_MANIFEST_URL) return PRESET_OTA_MANIFEST_URL;
  const serverUrl = getEffectiveServerUrl();
  return serverUrl ? `${serverUrl}/ota/version.json` : '';
}

function getActiveWwwDir() {
  const otaIndex = path.join(OTA_WWW_DIR, 'index.html');
  if (fs.existsSync(otaIndex)) {
    return OTA_WWW_DIR;
  }
  return BUNDLED_WWW_DIR;
}

function getActiveWwwInfo() {
  const activeDir = getActiveWwwDir();
  const isOta = activeDir === OTA_WWW_DIR;
  let meta = { version: '1.5.0', bundleSha256: '', fileCount: 0 };
  try {
    const vFile = path.join(activeDir, 'ota-version.json');
    if (fs.existsSync(vFile)) {
      meta = { ...meta, ...JSON.parse(fs.readFileSync(vFile, 'utf8')) };
    }
  } catch {}
  return {
    source: isOta ? 'ota-downloaded' : 'bundled',
    activeDir,
    activeVersion: meta.version || '1.5.0',
    bundleSha256: meta.bundleSha256 || '',
    fileCount: meta.fileCount || 0,
    serverUrl: getEffectiveServerUrl(),
    manifestUrl: getEffectiveOtaManifestUrl(),
    ...otaState
  };
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split(/[.-]/).map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split(/[.-]/).map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function emitOtaStatus(status, message, extra = {}) {
  otaState = {
    ...otaState,
    lastStatus: status,
    lastMessage: message,
    lastCheckedAt: Date.now(),
    ...extra
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('rmclass:ota-status', getActiveWwwInfo());
  }
}

function fetchJsonRemote(targetUrl, redirectDepth = 0) {
  return new Promise((resolve, reject) => {
    if (redirectDepth > 4) {
      reject(new Error('Quá nhiều chuyển hướng HTTP khi tải OTA'));
      return;
    }
    const u = new URL(targetUrl);
    const transport = u.protocol === 'https:' ? https : http;
    const req = transport.get(
      targetUrl,
      { timeout: 10000, headers: { 'User-Agent': 'RMClass-Desktop-OTA/1.5.0' } },
      (res) => {
        if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
          const nextUrl = new URL(res.headers.location, targetUrl).toString();
          res.resume();
          resolve(fetchJsonRemote(nextUrl, redirectDepth + 1));
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode} từ ${targetUrl}`));
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            resolve(parsed);
          } catch (err) {
            reject(new Error('Tệp OTA JSON không hợp lệ: ' + err.message));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Hết thời gian kết nối OTA')));
    req.on('error', reject);
  });
}

function computeOtaBundleSha256(version, files) {
  const sorted = [...files].sort((a, b) => String(a.path).localeCompare(String(b.path)));
  const hash = crypto.createHash('sha256');
  hash.update(String(version || '') + '\n');
  for (const f of sorted) {
    hash.update(`${f.path}:${f.encoding}:${f.size}\n`);
    hash.update(f.content);
    hash.update('\n');
  }
  return hash.digest('hex');
}

function applyOtaBundleAtomically(bundleData, manifest) {
  const files = Array.isArray(bundleData?.files) ? bundleData.files : [];
  if (files.length === 0) {
    throw new Error('Gói OTA trống!');
  }

  const computedHash = computeOtaBundleSha256(bundleData.version, files);
  const expectedHash = manifest?.bundleSha256 || bundleData.bundleSha256;
  if (expectedHash && computedHash !== expectedHash) {
    throw new Error('Mã kiểm tra toàn vẹn SHA-256 của gói OTA không khớp!');
  }

  if (fs.existsSync(OTA_STAGING_DIR)) {
    fs.rmSync(OTA_STAGING_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(OTA_STAGING_DIR, { recursive: true });

  for (const item of files) {
    const cleanRel = String(item.path || '').replace(/^\/+/, '');
    if (!cleanRel || cleanRel.includes('..') || path.isAbsolute(cleanRel)) {
      throw new Error(`Đường dẫn không hợp lệ trong gói OTA: ${item.path}`);
    }
    const targetPath = path.join(OTA_STAGING_DIR, cleanRel);
    const resolvedRoot = path.resolve(OTA_STAGING_DIR);
    if (!path.resolve(targetPath).startsWith(resolvedRoot + path.sep)) {
      throw new Error(`Đường dẫn vượt phạm vi OTA: ${item.path}`);
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    const buf = item.encoding === 'base64'
      ? Buffer.from(item.content || '', 'base64')
      : Buffer.from(item.content || '', 'utf8');
    fs.writeFileSync(targetPath, buf);
  }

  const meta = {
    version: bundleData.version || manifest?.version || '1.5.0',
    bundleSha256: computedHash,
    fileCount: files.length,
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(OTA_STAGING_DIR, 'ota-version.json'), JSON.stringify(meta, null, 2), 'utf8');

  if (fs.existsSync(OTA_WWW_DIR)) {
    fs.rmSync(OTA_WWW_DIR, { recursive: true, force: true });
  }
  fs.renameSync(OTA_STAGING_DIR, OTA_WWW_DIR);
  return meta;
}

async function checkWebOtaUpdate(interactive = false) {
  if (otaCheckInFlight) return { ok: false, busy: true };
  const manifestUrl = getEffectiveOtaManifestUrl();
  if (!manifestUrl) {
    emitOtaStatus('offline', 'Chưa cấu hình URL Server / file .json OTA — đang chạy gói Offline sẵn có.');
    if (interactive && mainWindow) {
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Chế độ Offline nội bộ',
        message: 'App đang chạy gói giao diện đóng gói sẵn.',
        detail: 'Hãy cấu hình URL Server hoặc đường dẫn file .json trong "Ứng dụng → Cấu hình Server & OTA" để bật tự cập nhật.'
      });
    }
    return { ok: false, noUrl: true };
  }

  otaCheckInFlight = true;
  emitOtaStatus('checking', 'Đang kiểm tra bản cập nhật giao diện (.json)...', { checking: true });

  try {
    const current = getActiveWwwInfo();
    const manifest = await fetchJsonRemote(manifestUrl);
    const remoteVer = String(manifest?.version || '').trim();
    if (!remoteVer) throw new Error('File version.json thiếu trường version');

    const isNewerVersion = compareSemver(remoteVer, current.activeVersion) > 0;
    const isSameVerChangedHash =
      remoteVer === current.activeVersion &&
      manifest.bundleSha256 &&
      manifest.bundleSha256 !== current.bundleSha256;

    if (!isNewerVersion && !isSameVerChangedHash) {
      emitOtaStatus('up-to-date', `Giao diện đã ở bản mới nhất (v${current.activeVersion})`, {
        checking: false,
        remoteVersion: remoteVer
      });
      if (interactive && mainWindow) {
        dialog.showMessageBox(mainWindow, {
          type: 'info',
          title: 'Kiểm tra cập nhật OTA',
          message: `Bạn đang sử dụng giao diện mới nhất (v${current.activeVersion})!`
        });
      }
      return { ok: true, updated: false, version: current.activeVersion };
    }

    emitOtaStatus('downloading', `Tìm thấy bản mới v${remoteVer} — đang tải gói giao diện ngầm...`, {
      checking: true,
      remoteVersion: remoteVer
    });

    const bundleUrl = new URL(manifest.bundleUrl || '/ota/web-bundle.json', manifestUrl).toString();
    const bundleData = await fetchJsonRemote(bundleUrl);
    const meta = applyOtaBundleAtomically(bundleData, manifest);

    emitOtaStatus('updated', `Đã tải xong gói giao diện v${meta.version}! Sẵn sàng áp dụng.`, {
      checking: false,
      remoteVersion: meta.version
    });

    if (mainWindow && !mainWindow.isDestroyed()) {
      const choice = dialog.showMessageBoxSync(mainWindow, {
        type: 'question',
        buttons: ['Khởi động lại ngay', 'Để sau'],
        defaultId: 0,
        cancelId: 1,
        title: 'Đã có bản cập nhật giao diện OTA mới!',
        message: `RMClass Manager đã tải xong giao diện v${meta.version} về máy.`,
        detail: manifest.notes || 'Khởi động lại ứng dụng ngay để áp dụng giao diện mới (dữ liệu đăng nhập vẫn giữ nguyên).'
      });
      if (choice === 0) {
        app.relaunch();
        isQuitting = true;
        app.exit(0);
      }
    }
    return { ok: true, updated: true, version: meta.version };
  } catch (err) {
    emitOtaStatus('error', 'Không kiểm tra được OTA (đang dùng bản Offline sẵn có)', { checking: false });
    if (interactive && mainWindow) {
      dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Không kiểm tra được cập nhật OTA',
        message: 'App vẫn tiếp tục hoạt động bình thường bằng giao diện đã gói sẵn Offline.',
        detail: err.message
      });
    }
    return { ok: false, message: err.message };
  } finally {
    otaCheckInFlight = false;
  }
}

function initElectronBinaryUpdater() {
  try {
    const { autoUpdater } = require('electron-updater');
    binaryAutoUpdater = autoUpdater;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('update-available', (info) => {
      emitOtaStatus('binary-downloading', `Phát hiện bản cài đặt App v${info?.version || ''} qua electron-updater...`);
    });
    autoUpdater.on('update-downloaded', (info) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const choice = dialog.showMessageBoxSync(mainWindow, {
        type: 'info',
        buttons: ['Cài đặt & Khởi động lại', 'Để lần sau'],
        defaultId: 0,
        title: 'Bản cập nhật Desktop App sẵn sàng',
        message: `Phiên bản Desktop App v${info?.version || ''} đã tải xong.`,
        detail: 'Nhấn "Cài đặt & Khởi động lại" để tự động nâng cấp ứng dụng.'
      });
      if (choice === 0) {
        isQuitting = true;
        autoUpdater.quitAndInstall();
      }
    });
    autoUpdater.on('error', () => {
      // Bỏ qua lỗi mạng khi offline hoặc chưa publish GitHub Release nhị phân
    });

    if (app.isPackaged) {
      setTimeout(() => {
        autoUpdater.checkForUpdatesAndNotify().catch(() => {});
      }, 4000);
    }
  } catch {}
}

function proxyRequestToServer(req, res, remoteBaseUrl) {
  let targetUrl;
  try {
    targetUrl = new URL(req.url, remoteBaseUrl);
  } catch {
    res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: false, offline: true, code: 'OFFLINE', message: 'URL máy chủ chưa hợp lệ!' }));
    return;
  }

  const bodyChunks = [];
  req.on('data', (chunk) => bodyChunks.push(chunk));
  req.on('end', () => {
    const reqBody = Buffer.concat(bodyChunks);
    const transport = targetUrl.protocol === 'https:' ? https : http;
    const headers = { ...req.headers, host: targetUrl.host };
    delete headers['accept-encoding'];
    if (reqBody.length > 0) headers['content-length'] = String(reqBody.length);

    const proxyReq = transport.request(
      targetUrl,
      { method: req.method, headers, timeout: 12000 },
      (proxyRes) => {
        const respHeaders = { ...proxyRes.headers };
        res.writeHead(proxyRes.statusCode || 200, respHeaders);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('timeout', () => {
      proxyReq.destroy(new Error('Request timeout'));
    });

    proxyReq.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      res.end(
        JSON.stringify({
          success: false,
          offline: true,
          code: 'OFFLINE',
          message: 'Không kết nối được tới máy chủ RMClass — đang chuyển sang chế độ Offline.'
        })
      );
    });

    if (reqBody.length > 0) proxyReq.write(reqBody);
    proxyReq.end();
  });
}

function serveStaticFileFromWww(req, res) {
  const wwwDir = getActiveWwwDir();
  let reqPath = '/';
  try {
    reqPath = decodeURIComponent(String(req.url || '/').split('?')[0]);
  } catch {
    reqPath = '/';
  }
  if (reqPath === '/') reqPath = '/index.html';

  const safeRel = reqPath.replace(/^\/+/, '');
  const resolvedRoot = path.resolve(wwwDir);
  let targetPath = path.resolve(wwwDir, safeRel);

  if (!targetPath.startsWith(resolvedRoot + path.sep) && targetPath !== resolvedRoot) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
    const ext = path.extname(reqPath);
    if (!ext) {
      targetPath = path.join(wwwDir, 'index.html');
    } else {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
  }

  if (!fs.existsSync(targetPath)) {
    res.writeHead(404);
    res.end('Missing bundled web files');
    return;
  }

  const ext = path.extname(targetPath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(targetPath).pipe(res);
}

function startLocalAppServer() {
  return new Promise((resolve, reject) => {
    if (localServer && localServerPort) {
      resolve(localServerPort);
      return;
    }
    localServer = http.createServer((req, res) => {
      const urlPath = String(req.url || '/');
      if (urlPath.startsWith('/api/') || urlPath.startsWith('/ota/')) {
        const remoteBase = getEffectiveServerUrl();
        if (!remoteBase) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              success: false,
              offline: true,
              code: 'OFFLINE',
              message: 'Chưa cấu hình URL Server — đang mở gói giao diện Offline nội bộ.'
            })
          );
          return;
        }
        proxyRequestToServer(req, res, remoteBase);
        return;
      }
      serveStaticFileFromWww(req, res);
    });

    localServer.listen(0, '127.0.0.1', () => {
      localServerPort = localServer.address().port;
      resolve(localServerPort);
    });
    localServer.on('error', reject);
  });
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

async function loadActiveTarget() {
  if (!mainWindow) return;
  try {
    const port = await startLocalAppServer();
    await mainWindow.loadURL(`http://localhost:${port}/`);
  } catch {
    mainWindow.loadFile(path.join(__dirname, 'offline.html'));
  }
}

function buildAppMenu() {
  const template = [
    {
      label: 'Ứng dụng',
      submenu: [
        { label: 'Mở App chính (Offline / OTA)', accelerator: 'CmdOrCtrl+H', click: () => loadActiveTarget() },
        { label: 'Tải lại giao diện (F5)', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.reload() },
        { label: 'Kiểm tra cập nhật OTA (.json)...', click: () => checkWebOtaUpdate(true) },
        { label: 'Cấu hình URL Server & Nguồn OTA...', click: () => mainWindow?.loadFile(path.join(__dirname, 'connect.html')) },
        {
          label: 'Khôi phục giao diện gốc đóng gói sẵn',
          click: () => {
            if (fs.existsSync(OTA_WWW_DIR)) {
              fs.rmSync(OTA_WWW_DIR, { recursive: true, force: true });
            }
            emitOtaStatus('reverted', 'Đã quay về giao diện đóng gói gốc trong App');
            loadActiveTarget();
          }
        },
        {
          label: 'Giới thiệu RMClass Desktop 1.5.0',
          click: () => {
            const info = getActiveWwwInfo();
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'RMClass Desktop App V.1.5.0',
              message: `RMClass Manager — Desktop App (V.1.5.0 • Kiến trúc Bundled + OTA)`,
              detail: [
                `Tác giả: Raumania Le^`,
                `Giao diện đang chạy: v${info.activeVersion} (${info.source === 'ota-downloaded' ? 'Bản OTA đã tải về' : 'Đóng gói sẵn trong App'})`,
                `URL Server API: ${info.serverUrl || 'Chưa cấu hình (Offline Mode)'}`,
                `URL OTA .json: ${info.manifestUrl || 'Chưa cấu hình'}`
              ].join('\n')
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
  tray.setToolTip('RMClass Manager V.1.5.0 — Offline & OTA Desktop');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Mở RMClass Manager', click: showMainWindow },
    { label: 'Kiểm tra cập nhật OTA', click: () => { showMainWindow(); checkWebOtaUpdate(true); } },
    { label: 'Cấu hình Server & OTA', click: () => { showMainWindow(); mainWindow?.loadFile(path.join(__dirname, 'connect.html')); } },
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
    title: 'RMClass Manager — Desktop App V.1.5.0',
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

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return { action: 'allow' };
      }
      if (['https:', 'http:'].includes(parsed.protocol)) {
        shell.openExternal(url);
      }
    } catch {}
    return { action: 'deny' };
  });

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

  mainWindow.on('close', (e) => {
    if (!isQuitting && process.platform !== 'darwin') {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  loadActiveTarget().then(() => {
    setTimeout(() => checkWebOtaUpdate(false), 2500);
  });
}

ipcMain.handle('rmclass:get-server-url', () => getEffectiveServerUrl());

ipcMain.handle('rmclass:get-ota-config', () => ({
  serverUrl: getEffectiveServerUrl(),
  otaManifestUrl: readSavedConfig().otaManifestUrl || ''
}));

ipcMain.handle('rmclass:save-server-url', async (event, payload) => {
  try {
    const rawServer = typeof payload === 'string' ? payload : payload?.serverUrl;
    const rawOta = typeof payload === 'object' ? payload?.otaManifestUrl : '';
    const origin = rawServer ? normalizeHttpUrl(rawServer, true) : '';
    const otaUrl = rawOta ? normalizeHttpUrl(rawOta, false) : '';

    const cfg = readSavedConfig();
    cfg.serverUrl = origin;
    cfg.otaManifestUrl = otaUrl;
    saveConfig(cfg);
    await loadActiveTarget();
    setTimeout(() => checkWebOtaUpdate(false), 1200);
    return { ok: true, serverUrl: origin, otaManifestUrl: otaUrl };
  } catch (err) {
    return { ok: false, message: err.message };
  }
});

ipcMain.handle('rmclass:retry-connect', () => {
  loadActiveTarget();
  return true;
});

ipcMain.handle('rmclass:open-offline-app', () => {
  loadActiveTarget();
  return true;
});

ipcMain.handle('rmclass:open-setup', () => {
  mainWindow?.loadFile(path.join(__dirname, 'connect.html'));
  return true;
});

ipcMain.handle('rmclass:get-ota-status', () => getActiveWwwInfo());

ipcMain.handle('rmclass:check-ota-update', async (_event, interactive = true) => checkWebOtaUpdate(Boolean(interactive)));

ipcMain.handle('rmclass:restart-app', () => {
  app.relaunch();
  isQuitting = true;
  app.exit(0);
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => showMainWindow());

  app.whenReady().then(async () => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.raumania.rmclass');
    }
    await startLocalAppServer();
    buildAppMenu();
    createTray();
    createMainWindow();
    initElectronBinaryUpdater();
  });

  app.on('before-quit', () => {
    isQuitting = true;
    try { localServer?.close(); } catch {}
  });

  app.on('activate', () => showMainWindow());
}
