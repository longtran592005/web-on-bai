/* Chi tiết bộ đề: tìm kiếm, xem đáp án, sửa đáp án cho câu thiếu. */
(function (root) {
  'use strict';
  var ON = root.ON;
  var ui = ON.ui, Store = ON.Store;

  var view = { bankId: null, search: '', chapter: '', level: '', limit: 60, entries: [] };

  function mount(rootEl, bankId) {
    var bank = Store.getBank(bankId);
    if (!bank) {
      rootEl.innerHTML = '<div class="page"><div class="empty">Không tìm thấy bộ đề. <a href="#/" style="color:var(--brand)">Về trang chủ</a></div></div>';
      return;
    }
    view = { bankId: bankId, search: '', chapter: '', level: '', limit: 60, entries: [] };
    var st = Store.stats(bankId);
    var chapters = [];
    bank.questions.forEach(function (q) {
      var c = q.chapter || 'Khác';
      if (chapters.indexOf(c) < 0) chapters.push(c);
    });
    var levels = [];
    bank.questions.forEach(function (q) {
      if (q.level && levels.indexOf(q.level) < 0) levels.push(q.level);
    });

    var sess = Store.getSession(bankId);
    var resumeHtml = '';
    if (sess && !sess.finished && sess.ids && sess.ids.length) {
      var doneIds = {};
      (sess.order || []).forEach(function (entry) {
        var key = String(entry).split('~')[0];
        if (sess.picks && sess.picks[entry]) doneIds[key] = true;
      });
      var doneN = Object.keys(doneIds).length;
      var modeName = sess.mode === 'exam' ? 'Thi thử' : sess.mode === 'study' ? 'Học' : 'Luyện tập';
      resumeHtml = '<div class="resume-bar">' +
        ui.icon('clock') +
        '<div class="rb-copy"><b>Bạn có phiên ' + modeName + ' đang dở</b>' +
          '<span>' + doneN + '/' + sess.ids.length + ' câu đã trả lời — tiếp tục từ chỗ đã dừng?</span></div>' +
        '<div class="rb-actions">' +
          '<button class="btn btn-primary btn-sm" data-resume>Tiếp tục</button>' +
          '<button class="btn btn-quiet btn-sm" data-discard>Bỏ phiên</button>' +
        '</div>' +
      '</div>';
    }

    rootEl.innerHTML = '' +
      '<div class="page">' +
        '<div class="bank-head">' +
          '<div style="flex:1;min-width:260px">' +
            '<a href="#/" class="small muted" style="display:inline-flex;align-items:center;gap:4px;margin-bottom:10px">' + ui.icon('left', 'ic-sm') + ' Tất cả bộ đề</a>' +
            '<h1>' + ui.esc(bank.name) + '</h1>' +
            '<div class="bh-meta">' +
              '<span class="pill plain">' + st.total + ' câu</span>' +
              '<span class="pill plain">' + ui.icon('target') + 'Đã thuộc ' + st.masteryPct + '%</span>' +
              (st.due ? '<span class="pill" style="background:var(--warn-soft);color:var(--warn);border-color:transparent">' + st.due + ' câu đến hạn</span>' : '') +
              (bank.source ? '<span>' + ui.esc(bank.source) + '</span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="bh-actions">' +
            '<button class="btn btn-ghost btn-sm" data-stats>' + ui.icon('chart') + 'Thống kê</button>' +
            '<button class="btn btn-primary btn-sm" data-study>' + ui.icon('play') + 'Ôn tập</button>' +
          '</div>' +
        '</div>' +

        resumeHtml +

        '<div class="toolbar">' +
          '<div class="search-wrap">' +
            '<span style="position:absolute;left:13px;top:11px;color:var(--text-3)">' + ui.icon('search', 'ic-sm') + '</span>' +
            '<input class="input" id="search" placeholder="Tìm trong ' + st.total + ' câu hỏi…" style="padding-left:40px" value="">' +
          '</div>' +
          '<select class="select" id="chapter-filter"><option value="">Tất cả chương</option>' +
            chapters.map(function (c) { return '<option value="' + ui.esc(c) + '">' + ui.esc(c) + '</option>'; }).join('') +
          '</select>' +
          (levels.length ? '<select class="select" id="level-filter"><option value="">Mọi mức độ</option>' +
            levels.map(function (l) { return '<option value="' + ui.esc(l) + '">' + ui.esc(l) + '</option>'; }).join('') +
          '</select>' : '') +
          '<span class="small muted" id="result-count" style="margin-left:auto"></span>' +
        '</div>' +

        '<div class="q-list" id="q-list"></div>' +
        '<div style="text-align:center;margin-top:18px" id="more-wrap"></div>' +
      '</div>';

    rootEl.querySelector('[data-stats]').addEventListener('click', function () {
      location.hash = '#/bank/' + bankId + '/stats';
    });
    rootEl.querySelector('[data-study]').addEventListener('click', function () {
      ON.Quiz.setup(bank, 'study');
    });
    rootEl.querySelector('#search').addEventListener('input', function (e) {
      view.search = e.target.value; view.limit = 60; renderList(rootEl, bank);
    });
    rootEl.querySelector('#chapter-filter').addEventListener('change', function (e) {
      view.chapter = e.target.value; view.limit = 60; renderList(rootEl, bank);
    });
    var lf = rootEl.querySelector('#level-filter');
    if (lf) lf.addEventListener('change', function (e) { view.level = e.target.value; view.limit = 60; renderList(rootEl, bank); });

    rootEl.addEventListener('click', function (e) {
      var resume = e.target.closest('[data-resume]');
      if (resume) { location.hash = '#/bank/' + bankId + '/quiz'; return; }
      var discard = e.target.closest('[data-discard]');
      if (discard) {
        ui.confirm({
          title: 'Bỏ phiên đang dở?',
          body: 'Các câu đã trả lời trong phiên này sẽ không được tính vào kết quả.',
          danger: true, okText: 'Bỏ phiên'
        }).then(function (yes) {
          if (!yes) return;
          Store.clearSession(bankId);
          mount(rootEl, bankId);
          ui.toast('Đã bỏ phiên làm bài.', 'ok', 1600);
        });
        return;
      }
      var fix = e.target.closest('[data-fix]');
      if (fix) {
        Store.setAnswer(bankId, fix.dataset.qid, fix.dataset.fix);
        renderList(rootEl, bank);
        ui.toast('Đã cập nhật đáp án.', 'ok', 1600);
        return;
      }
      var more = e.target.closest('[data-more]');
      if (more) { view.limit += 80; renderList(rootEl, bank); }
    });

    renderList(rootEl, bank);
  }

  function norm(s) {
    return ON.Parser.stripDiacritics(String(s || '').toLowerCase());
  }

  function renderList(rootEl, bank) {
    var search = norm(view.search).trim();
    var filtered = bank.questions.filter(function (q) {
      if (view.chapter && (q.chapter || 'Khác') !== view.chapter) return false;
      if (view.level && (q.level || '') !== view.level) return false;
      if (!search) return true;
      var hay = norm(q.text + ' ' + q.options.map(function (o) { return o.t; }).join(' ') + ' ' + q.explain);
      return hay.indexOf(search) >= 0;
    });

    var shown = filtered.slice(0, view.limit);
    rootEl.querySelector('#result-count').textContent = filtered.length + ' câu phù hợp';
    var list = rootEl.querySelector('#q-list');

    if (!filtered.length) {
      list.innerHTML = '<div class="card empty">Không tìm thấy câu hỏi nào khớp bộ lọc.</div>';
      rootEl.querySelector('#more-wrap').innerHTML = '';
      return;
    }

    list.innerHTML = shown.map(function (q) {
      var opts = q.options.map(function (o) {
        var cls = o.k === q.answer ? ' correct' : '';
        return '<div class="qi-opt' + cls + '"><b>' + o.k + '.</b> ' + ui.esc(o.t) + (o.k === q.answer ? ' ✓' : '') + '</div>';
      }).join('');
      var fixes = '<div class="answer-fix">' +
        (q.answer ? 'Đáp án đúng:' : 'Chưa có đáp án — chọn:') +
        q.options.map(function (o) {
          return '<button class="chip-btn' + (o.k === q.answer ? ' on' : '') + '" data-fix="' + o.k + '" data-qid="' + q.id + '">' + o.k + '</button>';
        }).join('') +
      '</div>';
      return '<div class="q-item">' +
        '<div class="qi-head"><span class="qi-num">' + q.num + '</span><div class="qi-text">' + ui.esc(q.text) + '</div></div>' +
        '<div class="qi-tags">' +
          (q.chapter ? '<span class="q-tag">' + ui.esc(ui.chapterShort(q.chapter)) + '</span>' : '') +
          (q.level ? '<span class="q-tag level">' + ui.esc(q.level) + '</span>' : '') +
          (!q.answer ? '<span class="q-tag" style="background:var(--bad-soft);color:var(--bad);border-color:transparent">Thiếu đáp án</span>' : '') +
        '</div>' +
        '<div class="qi-opts">' + opts + '</div>' +
        (q.explain ? '<div class="qi-explain">' + ui.esc(q.explain) + '</div>' : '') +
        fixes +
      '</div>';
    }).join('');

    rootEl.querySelector('#more-wrap').innerHTML = filtered.length > view.limit
      ? '<button class="btn btn-ghost" data-more>Xem thêm ' + Math.min(80, filtered.length - view.limit) + ' câu</button>'
      : '';
  }

  ON.Bank = { mount: mount };
})(window);
