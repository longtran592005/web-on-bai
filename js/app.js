/* Điều hướng và khởi động ứng dụng. */
(function (root) {
  'use strict';
  var ON = root.ON;
  var ui = ON.ui, Store = ON.Store;

  var appEl = document.getElementById('app');

  function parseRoute() {
    var raw = location.hash.replace(/^#\/?/, '');
    var parts = raw.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home' };
    if (parts[0] === 'import') return { name: 'import' };
    if (parts[0] === 'bank' && parts[1]) {
      return { name: parts[2] || 'bank', bankId: parts[1] };
    }
    return { name: 'home' };
  }

  function setNav(name) {
    document.querySelectorAll('#top-nav a').forEach(function (a) {
      a.classList.toggle('active', a.dataset.nav === name);
    });
  }

  var render = function () {
    ON.Quiz.leave();
    var route = parseRoute();
    appEl.innerHTML = '';
    var container = document.createElement('div');
    appEl.appendChild(container);

    var titles = {
      home: 'Ôn Trắc Nghiệm — học thuộc nhanh hơn',
      import: 'Nhập tài liệu — Ôn Trắc Nghiệm',
      bank: 'Bộ đề — Ôn Trắc Nghiệm',
      quiz: 'Làm bài — Ôn Trắc Nghiệm',
      result: 'Kết quả — Ôn Trắc Nghiệm',
      stats: 'Thống kê — Ôn Trắc Nghiệm'
    };
    document.title = titles[route.name] || titles.home;

    if (route.name === 'home') {
      setNav('home');
      ON.Home.render(container);
    } else if (route.name === 'import') {
      setNav('import');
      ON.Import.render(container);
    } else if (route.bankId) {
      setNav('');
      if (route.name === 'quiz') {
        ON.Quiz.mount(container, route.bankId);
        var b = Store.getBank(route.bankId);
        if (b) document.title = 'Làm bài: ' + b.name;
      } else if (route.name === 'result') {
        ON.Quiz.renderResult(container, route.bankId);
      } else if (route.name === 'stats') {
        ON.Stats.mount(container, route.bankId);
      } else {
        ON.Bank.mount(container, route.bankId);
      }
    } else {
      setNav('home');
      ON.Home.render(container);
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // nút "Nhập tài liệu" trên thanh tiêu đề
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.topbar [data-action="import"]');
    if (btn) { location.hash = '#/import'; }
  });

  var themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', function () { ui.toggleTheme(); });

  window.addEventListener('hashchange', render);
  window.addEventListener('beforeunload', function () {
    if (ON.Quiz && ON.Quiz.persist) ON.Quiz.persist();
  });

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function () {
      if ((Store.settings().theme || 'auto') === 'auto') ui.applyTheme();
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  Store.seed();
  ui.applyTheme();
  if (!location.hash) location.hash = '#/';
  render();
})(window);
