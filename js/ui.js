/* Tiện ích giao diện: icon, toast, modal, định dạng. */
(function (root) {
  'use strict';
  var ON = root.ON = root.ON || {};

  var ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    flag: '<path d="M5 21V4.5c4-2 7 2 14 0v9c-7 2-10-2-14 0"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 13h9.4l.8-13"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    file: '<path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5l-5-5Z"/><path d="M14 3.5v5h5"/>',
    sparkles: '<path d="M12 3l1.9 4.9L19 9.8l-5.1 1.9L12 16.6l-1.9-4.9L5 9.8l5.1-1.9L12 3Z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.2"/><path d="M20 4.5V11h-6.5"/>',
    play: '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
    alert: '<path d="M12 4.5 21 20H3l9-15.5Z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 8v.3"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    keyboard: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.3M11 10h.3M15 10h.3M7 14h10"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    undo: '<path d="M4 9h9a6 6 0 1 1 0 12H8"/><path d="M4 9l4-4M4 9l4 4"/>',
    edit: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/>'
  };

  function icon(name, cls) {
    var p = ICONS[name] || '';
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg, kind, ms) {
    var rootEl = document.getElementById('toast-root');
    if (!rootEl) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    var ic = kind === 'ok' ? 'check' : kind === 'bad' ? 'alert' : 'info';
    el.innerHTML = icon(ic) + '<span>' + esc(msg) + '</span>';
    rootEl.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s, transform .25s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(function () { el.remove(); }, 260);
    }, ms || 3000);
  }

  var openModals = [];

  function modal(opts) {
    opts = opts || {};
    var rootEl = document.getElementById('modal-root');
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML =
      '<div class="modal ' + (opts.size === 'wide' ? 'wide' : '') + '" role="dialog" aria-modal="true">' +
        '<div class="modal-head">' +
          '<div style="flex:1"><h3>' + esc(opts.title || '') + '</h3>' +
          (opts.subtitle ? '<p>' + esc(opts.subtitle) + '</p>' : '') + '</div>' +
          '<button class="icon-btn" data-close aria-label="Đóng">' + icon('x') + '</button>' +
        '</div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '') +
      '</div>';
    rootEl.appendChild(backdrop);
    openModals.push(backdrop);

    function close() {
      if (!backdrop.parentNode) return;
      backdrop.remove();
      openModals = openModals.filter(function (m) { return m !== backdrop; });
      document.removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    }
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop && opts.dismissable !== false) close();
      if (e.target.closest('[data-close]')) close();
    });
    return { el: backdrop, body: backdrop.querySelector('.modal-body'), close: close };
  }

  function confirm(opts) {
    return new Promise(function (resolve) {
      var m = modal({
        title: opts.title || 'Xác nhận',
        subtitle: opts.subtitle || '',
        body: '<p style="font-size:14.5px;color:var(--text-2);line-height:1.6">' + (opts.body || '') + '</p>',
        footer:
          '<button class="btn btn-ghost" data-no>' + esc(opts.cancelText || 'Huỷ') + '</button>' +
          '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-yes>' + esc(opts.okText || 'Đồng ý') + '</button>',
        onClose: function () { resolve(false); }
      });
      m.el.addEventListener('click', function (e) {
        if (e.target.closest('[data-no]')) { m.close(); }
        if (e.target.closest('[data-yes]')) { resolve(true); m.close(); }
      });
    });
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }
  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec < 60) return sec + ' giây';
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m < 60) return m + ' phút' + (s ? ' ' + s + ' giây' : '');
    var h = Math.floor(m / 60);
    return h + ' giờ ' + (m % 60) + ' phút';
  }
  function relTime(ts) {
    var d = Date.now() - ts;
    if (d < 60000) return 'vừa xong';
    if (d < 3600000) return Math.floor(d / 60000) + ' phút trước';
    if (d < 86400000) return Math.floor(d / 3600000) + ' giờ trước';
    if (d < 7 * 86400000) return Math.floor(d / 86400000) + ' ngày trước';
    var dt = new Date(ts);
    return dt.getDate() + '/' + (dt.getMonth() + 1) + '/' + dt.getFullYear();
  }

  function chapterShort(label) {
    var m = String(label || '').match(/^Chương\s+(\d+)/i);
    return m ? 'Chương ' + m[1] : (label || 'Khác');
  }

  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function applyTheme() {
    var s = ON.Store.settings();
    var theme = s.theme || 'auto';
    var rootEl = document.documentElement;
    if (theme === 'auto') {
      rootEl.removeAttribute('data-theme');
      var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (dark) rootEl.setAttribute('data-theme', 'dark');
      else rootEl.setAttribute('data-theme', 'light');
      rootEl.setAttribute('data-theme-mode', 'auto');
    } else {
      rootEl.setAttribute('data-theme', theme);
      rootEl.setAttribute('data-theme-mode', theme);
    }
  }

  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    var next = cur === 'dark' ? 'light' : 'dark';
    ON.Store.saveSettings({ theme: next });
    applyTheme();
  }

  ON.ui = {
    icon: icon, esc: esc, toast: toast, modal: modal, confirm: confirm,
    fmtTime: fmtTime, fmtDuration: fmtDuration, relTime: relTime,
    chapterShort: chapterShort, download: download, applyTheme: applyTheme, toggleTheme: toggleTheme
  };
})(window);
