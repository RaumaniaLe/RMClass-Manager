// Tệp tiêm tự động cho RMClass Manager khi đóng gói bằng Pake CLI (--inject ./pake-inject.js)
(function () {
  if (typeof window === 'undefined') return;
  if (window.__rmclassPakeInjected) return;
  window.__rmclassPakeInjected = true;
  window.RMCLASS_PAKE_APP = true;

  window.rmclassPake = {
    isPakeApp: true,
    version: '1.5.1',
    async forceRefreshFromServer() {
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch {}
      window.location.reload();
    }
  };

  // Gỡ bỏ cache Service Worker PWA cũ để bản mới trên Railway hiển thị tức thì
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister().catch(() => {}));
    }).catch(() => {});
  }
  if ('caches' in window) {
    caches.keys().then((keys) => {
      keys.filter((k) => k.startsWith('rmclass-')).forEach((k) => caches.delete(k));
    }).catch(() => {});
  }

  // Chặn phím tắt trình duyệt mặc định (F5, Ctrl+R, F12, Ctrl+U) khi chạy dạng App
  window.addEventListener('keydown', (e) => {
    const key = String(e.key || '').toLowerCase();
    const isReload = key === 'f5' || ((e.ctrlKey || e.metaKey) && key === 'r');
    const isDevTools = key === 'f12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key));
    const isViewSource = (e.ctrlKey || e.metaKey) && key === 'u';
    if (isReload || isDevTools || isViewSource) {
      e.preventDefault();
    }
  }, true);

  // Chặn menu chuột phải mặc định "Inspect / Reload", giữ bình thường cho ô nhập liệu & bôi đen sao chép
  window.addEventListener('contextmenu', (e) => {
    const tag = e.target?.tagName;
    const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable;
    const hasSelection = Boolean(window.getSelection && window.getSelection().toString().trim());
    if (!isInput && !hasSelection) {
      e.preventDefault();
    }
  }, true);
})();
