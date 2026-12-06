const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const router = express.Router();
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const PKG_PATH = path.join(__dirname, '..', 'package.json');

const TEXT_EXTENSIONS = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt', '.webmanifest']);
let cachedPackageSnapshot = null;

function collectPublicFiles(dir, relPrefix = '') {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectPublicFiles(fullPath, relPath));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const rawBuf = fs.readFileSync(fullPath);
      const isText = TEXT_EXTENSIONS.has(ext);
      results.push({
        path: relPath,
        encoding: isText ? 'utf8' : 'base64',
        content: isText ? rawBuf.toString('utf8') : rawBuf.toString('base64'),
        size: rawBuf.length,
        mtimeMs: Math.round(fs.statSync(fullPath).mtimeMs)
      });
    }
  }
  return results;
}

function buildOtaPackage() {
  let pkg = { version: '1.5.0' };
  try {
    pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  } catch {}

  const files = collectPublicFiles(PUBLIC_DIR);
  const signatureInput = files.map(f => `${f.path}:${f.mtimeMs}:${f.size}`).join('|') + `|${pkg.version}`;
  if (cachedPackageSnapshot && cachedPackageSnapshot.sig === signatureInput) {
    return cachedPackageSnapshot.data;
  }

  const hash = crypto.createHash('sha256');
  hash.update(String(pkg.version || '1.5.0') + '\n');
  for (const f of files) {
    hash.update(`${f.path}:${f.encoding}:${f.size}\n`);
    hash.update(f.content);
    hash.update('\n');
  }
  const bundleSha256 = hash.digest('hex');

  const manifest = {
    version: pkg.version || '1.5.0',
    releaseName: `RMClass Manager V.${pkg.version || '1.5.0'}`,
    releaseDate: '2026-12-06',
    minDesktopVersion: '1.5.0',
    fileCount: files.length,
    bundleSha256,
    bundleUrl: '/ota/web-bundle.json',
    notes: 'V.1.5.0 APP UPGRADE: Cấu hình chạy Offline cho Web, Desktop App tích hợp gói giao diện tự cập nhật OTA (electron-updater + OTA JSON bundle) & cập nhật Điều khoản Dịch vụ.'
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

module.exports = router;
module.exports.buildOtaPackage = buildOtaPackage;
