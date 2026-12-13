const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const router = express.Router();
const ROOT_DIR = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DESKTOP_DIR = path.join(ROOT_DIR, 'desktop-app');
const PAKE_DIR = path.join(ROOT_DIR, 'pake-app');
const ANDROID_DIR = path.join(ROOT_DIR, 'android-app');
const PKG_PATH = path.join(ROOT_DIR, 'package.json');

const TEXT_EXTENSIONS = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt', '.webmanifest']);
let cachedPackageSnapshot = null;

function collectDirEntries(dir, relPrefix = '', skipNames = new Set()) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith('.') || skipNames.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectDirEntries(fullPath, relPath, skipNames));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const rawBuf = fs.readFileSync(fullPath);
      const isText = TEXT_EXTENSIONS.has(ext);
      results.push({
        path: relPath,
        encoding: isText ? 'utf8' : 'base64',
        content: isText ? rawBuf.toString('utf8') : rawBuf.toString('base64'),
        rawBuf,
        size: rawBuf.length,
        mtimeMs: Math.round(fs.statSync(fullPath).mtimeMs)
      });
    }
  }
  return results;
}

function buildOtaPackage() {
  let pkg = { version: '1.6.1' };
  try {
    pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  } catch {}

  const files = collectDirEntries(PUBLIC_DIR).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const signatureInput = files.map(f => `${f.path}:${f.mtimeMs}:${f.size}`).join('|') + `|${pkg.version}`;
  if (cachedPackageSnapshot && cachedPackageSnapshot.sig === signatureInput) {
    return cachedPackageSnapshot.data;
  }

  const hash = crypto.createHash('sha256');
  hash.update(String(pkg.version || '1.6.1') + '\n');
  for (const f of files) {
    hash.update(`${f.path}:${f.encoding}:${f.size}\n`);
    hash.update(f.content);
    hash.update('\n');
  }
  const bundleSha256 = hash.digest('hex');

  const manifest = {
    version: pkg.version || '1.6.1',
    releaseName: `RMClass Manager V.${pkg.version || '1.6.1'}`,
    releaseDate: '2026-12-13',
    minDesktopVersion: '1.5.0',
    mode: 'pake-android-and-desktop-no-sw',
    fileCount: files.length,
    bundleSha256,
    bundleUrl: '/ota/web-bundle.json',
    notes: '1.6.1 Optimization Patch: Tối ưu RAM toàn diện (tự dọn listener & DOM trang ẩn, bỏ blur GPU nặng), thêm mục Cài đặt với Potato Machine cho máy yếu, tùy chỉnh Màu sắc/Dark Mode/Bố cục và mở rộng câu hỏi cho cả 13 Minigame.'
  };

  const data = {
    manifest,
    bundle: {
      version: manifest.version,
      bundleSha256,
      generatedAt: Date.now(),
      fileCount: files.length,
      files: files.map(({ path: p, encoding, content, size }) => ({ path: p, encoding, content, size }))
    }
  };

  cachedPackageSnapshot = { sig: signatureInput, data };
  return data;
}

// Bộ tạo file ZIP chuẩn (Store method) không cần thư viện ngoài để tải gói Desktop App OTA trực tiếp từ Web
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32Buf(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipArchive(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const item of entries) {
    const nameBuf = Buffer.from(item.name.replace(/\\/g, '/'), 'utf8');
    const dataBuf = item.buf;
    const crc = crc32Buf(dataBuf);
    const size = dataBuf.length;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0x0800, 6); // UTF-8
    lfh.writeUInt16LE(0, 8); // Store
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(size, 18);
    lfh.writeUInt32LE(size, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);
    localParts.push(lfh, nameBuf, dataBuf);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0x0800, 8);
    cdh.writeUInt16LE(0, 10);
    cdh.writeUInt16LE(0, 12);
    cdh.writeUInt16LE(0, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(size, 20);
    cdh.writeUInt32LE(size, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);
    centralParts.push(cdh, nameBuf);

    offset += 30 + nameBuf.length + size;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function findDesktopDistInstaller() {
  const dirs = [
    path.join(PAKE_DIR, 'dist'),
    PAKE_DIR,
    path.join(DESKTOP_DIR, 'dist')
  ];
  const exts = ['.exe', '.msi', '.dmg', '.deb', '.AppImage'];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (exts.some(ext => name.toLowerCase().endsWith(ext.toLowerCase()))) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isFile()) {
          return { name, fullPath: full, size: fs.statSync(full).size };
        }
      }
    }
  }
  return null;
}

function findAndroidApkInstaller() {
  const dirs = [
    path.join(ANDROID_DIR, 'dist'),
    path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release'),
    path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'debug'),
    ANDROID_DIR,
    path.join(ROOT_DIR, 'dist-apk')
  ];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (name.toLowerCase().endsWith('.apk')) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isFile()) {
          return { name, fullPath: full, size: fs.statSync(full).size };
        }
      }
    }
  }
  return null;
}

router.get('/version.json', (req, res) => {
  try {
    const { manifest } = buildOtaPackage();
    res.setHeader('Cache-Control', 'no-store');
    res.json(manifest);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/web-bundle.json', (req, res) => {
  try {
    const { bundle } = buildOtaPackage();
    res.setHeader('Cache-Control', 'no-store');
    res.json(bundle);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/download-info', (req, res) => {
  try {
    const { manifest } = buildOtaPackage();
    const installer = findDesktopDistInstaller();
    const externalUrl = String(process.env.DESKTOP_DOWNLOAD_URL || '').trim();
    const androidApk = findAndroidApkInstaller();
    const externalAndroidUrl = String(process.env.ANDROID_DOWNLOAD_URL || '').trim();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      version: manifest.version,
      bundleSha256: manifest.bundleSha256,
      fileCount: manifest.fileCount,
      installerAvailable: Boolean(installer || externalUrl),
      installerName: installer?.name || (externalUrl ? 'RMClassManager_Setup.exe' : ''),
      installerSizeLabel: installer?.size ? `${(installer.size / (1024 * 1024)).toFixed(1)} MB` : '',
      installerUrl: externalUrl || (installer ? '/ota/download/installer' : ''),
      androidAvailable: Boolean(androidApk || externalAndroidUrl),
      androidName: androidApk?.name || (externalAndroidUrl ? `RMClassManager-v${manifest.version}.apk` : ''),
      androidSizeLabel: androidApk?.size ? `${(androidApk.size / (1024 * 1024)).toFixed(1)} MB` : '',
      androidUrl: externalAndroidUrl || (androidApk ? '/ota/download/android-apk' : ''),
      desktopZipUrl: '/ota/download/desktop-app.zip',
      manifestUrl: '/ota/version.json',
      bundleUrl: '/ota/web-bundle.json'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/download/installer', (req, res) => {
  const externalUrl = String(process.env.DESKTOP_DOWNLOAD_URL || '').trim();
  if (externalUrl) {
    return res.redirect(externalUrl);
  }
  const installer = findDesktopDistInstaller();
  if (!installer) {
    return res.status(404).json({ success: false, message: 'Chưa có tệp cài đặt .exe biên dịch sẵn trên máy chủ.' });
  }
  res.download(installer.fullPath, installer.name);
});

router.get('/download/android-apk', (req, res) => {
  const externalUrl = String(process.env.ANDROID_DOWNLOAD_URL || '').trim();
  if (externalUrl) {
    return res.redirect(externalUrl);
  }
  const apk = findAndroidApkInstaller();
  if (!apk) {
    return res.status(404).json({ success: false, message: 'Chưa có tệp cài đặt Android (.apk) biên dịch sẵn trên máy chủ.' });
  }
  res.download(apk.fullPath, apk.name);
});

router.get('/download/desktop-app.zip', (req, res) => {
  try {
    const rawFiles = collectDirEntries(DESKTOP_DIR, 'rmclass-desktop-ota', new Set(['node_modules', 'dist']));
    const zipEntries = rawFiles.map(f => ({ name: f.path, buf: f.rawBuf }));
    const zipBuffer = buildZipArchive(zipEntries);
    const { manifest } = buildOtaPackage();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="RMClass-Desktop-OTA-v${manifest.version}.zip"`);
    res.setHeader('Content-Length', zipBuffer.length);
    res.send(zipBuffer);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
module.exports.buildOtaPackage = buildOtaPackage;
module.exports.buildZipArchive = buildZipArchive;
