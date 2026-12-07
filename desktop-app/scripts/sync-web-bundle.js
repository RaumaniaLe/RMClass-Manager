const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DESKTOP_WWW_DIR = path.join(__dirname, '..', 'www');
const ROOT_PKG = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));

const TEXT_EXTENSIONS = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt', '.webmanifest']);

function removeDirRecursive(target) {
  if (!fs.existsSync(target)) return;
  fs.rmSync(target, { recursive: true, force: true });
}

function copyAndHashDir(srcDir, dstDir, relPrefix = '', collected = []) {
  fs.mkdirSync(dstDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      copyAndHashDir(srcPath, dstPath, relPath, collected);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const rawBuf = fs.readFileSync(srcPath);
      fs.writeFileSync(dstPath, rawBuf);
      const isText = TEXT_EXTENSIONS.has(ext);
      collected.push({
        path: relPath,
        encoding: isText ? 'utf8' : 'base64',
        content: isText ? rawBuf.toString('utf8') : rawBuf.toString('base64'),
        size: rawBuf.length
      });
    }
  }
  return collected;
}

function syncBundle() {
  if (!fs.existsSync(PUBLIC_DIR)) {
    throw new Error('Không tìm thấy thư mục public/ tại: ' + PUBLIC_DIR);
  }
  removeDirRecursive(DESKTOP_WWW_DIR);
  const files = copyAndHashDir(PUBLIC_DIR, DESKTOP_WWW_DIR).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const version = ROOT_PKG.version || '1.5.1';

  const hash = crypto.createHash('sha256');
  hash.update(String(version) + '\n');
  for (const f of files) {
    hash.update(`${f.path}:${f.encoding}:${f.size}\n`);
    hash.update(f.content);
    hash.update('\n');
  }
  const bundleSha256 = hash.digest('hex');

  const meta = {
    version,
    bundleSha256,
    fileCount: files.length,
    syncedAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(DESKTOP_WWW_DIR, 'ota-version.json'), JSON.stringify(meta, null, 2), 'utf8');
  console.log(`✅ Synced ${files.length} files to desktop-app/www (v${version}, sha256=${bundleSha256.slice(0, 12)}...)`);
  return meta;
}

if (require.main === module) {
  syncBundle();
}

module.exports = { syncBundle };
