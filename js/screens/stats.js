/* Thống kê bộ đề: tiến độ thuộc bài, theo chương, lịch sử, sao lưu. */
(function (root) {
  'use strict';
  var ON = root.ON;
  var ui = ON.ui, Store = ON.Store;

  function mount(rootEl, bankId) {
    var bank = Store.getBank(bankId);
    if (!bank) {
      rootEl.innerHTML = '<div class="page"><div class="empty">Không tìm thấy bộ đề. <a href="#/" style="color:var(--brand)">Về trang chủ</a></div></div>';
      return;
    }
    var st = Store.stats(bankId);
    var hist = Store.getHistory(bankId);
    var p = Store.progressOf(bankId);

    // theo mức độ
    var levelMap = {};
    bank.questions.forEach(function (q) {
      var key = q.level || 'Chưa phân loại';
      if (!levelMap[key]) levelMap[key] = { name: key, total: 0, mastered: 0, seen: 0 };
      levelMap[key].total++;
      var rec = p[q.id];
      if (rec && (rec.r || rec.w)) levelMap[key].seen++;
      if (rec && rec.lv >= 3) levelMap[key].mastered++;
    });
    var levels = Object.keys(levelMap).map(function (k) { return levelMap[k]; });

    var chapterRows = st.chapters.map(function (c) {
      return '<div class="chapter-row">' +
        '<div class="ch-name" title="' + ui.esc(c.name) + '">' + ui.esc(c.name) + '</div>' +
        '<div class="ch-bar"><span style="width:' + c.pct + '%"></span></div>' +
        '<div class="ch-pct">' + c.pct + '%</div>' +
        '<div class="ch-count">' + c.mastered + '/' + c.total + ' thuộc</div>' +
      '</div>';
    }).join('');

    var histHtml = hist.length ? hist.map(function (h) {
      var pct = h.total ? Math.round((h.correct / h.total) * 100) : 0;
      return '<div class="history-item">' +
        '<span class="h-mode">' + ON.Home.modeLabel(h.mode) + '</span>' +
        '<span>' + h.correct + '/' + h.total + ' câu đúng</span>' +
        '<span class="h-time">' + ui.relTime(h.at) + ' · ' + ui.fmtDuration(h.seconds) + '</span>' +
        '<span class="h-score" style="color:' + (pct >= 65 ? 'var(--ok)' : 'var(--bad)') + '">' + pct + '%</span>' +
      '</div>';
    }).join('') : '<div class="empty" style="padding:24px 0">Chưa có lượt làm bài nào.</div>';

    rootEl.innerHTML = '' +
      '<div class="page" style="max-width:960px">' +
        '<a href="#/bank/' + bank.id + '" class="small muted" style="display:inline-flex;align-items:center;gap:5px;margin-bottom:12px">' + ui.icon('left') + ' Về bộ đề</a>' +
        '<div class="bank-head">' +
          '<div style="flex:1;min-width:250px">' +
            '<span class="pill">' + ui.icon('chart') + 'Thống kê</span>' +
            '<h1 style="margin-top:12px">' + ui.esc(bank.name) + '</h1>' +
            '<div class="bh-meta"><span>' + st.total + ' câu hỏi</span><span class="dot-sep"></span><span>Đã làm ' + st.seen + ' câu</span></div>' +
          '</div>' +
          '<div class="bh-actions">' +
            '<button class="btn btn-primary btn-sm" data-study>' + ui.icon('play') + 'Ôn tập</button>' +
          '</div>' +
        '</div>' +

        '<div class="stat-grid">' +
          '<div class="card stat-box"><strong>' + st.total + '</strong><span>Tổng số câu</span></div>' +
          '<div class="card stat-box"><strong style="color:var(--ok)">' + st.mastered + '</strong><span>Đã thuộc</span><div class="sub">' + st.masteryPct + '% bộ đề</div></div>' +
          '<div class="card stat-box"><strong style="color:var(--warn)">' + st.due + '</strong><span>Đến hạn ôn</span><div class="sub">' + st.newCount + ' câu chưa học</div></div>' +
          '<div class="card stat-box"><strong>' + st.accuracy + '%</strong><span>Độ chính xác</span><div class="sub">' + st.right + ' đúng / ' + st.wrong + ' sai</div></div>' +
        '</div>' +

        '<div class="card" style="padding:20px;margin-top:16px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
            '<div style="font-weight:650;font-size:14.5px">Tiến độ thuộc bài</div>' +
            '<div class="small muted">' + st.seen + '/' + st.total + ' câu đã học</div>' +
          '</div>' +
          '<div class="meter" style="height:10px"><span style="width:' + st.masteryPct + '%"></span></div>' +
          '<div style="display:flex;gap:20px;margin-top:14px;flex-wrap:wrap">' +
            '<div class="small"><b style="color:var(--ok)">' + st.mastered + '</b> đã thuộc</div>' +
            '<div class="small"><b style="color:var(--brand)">' + st.learning + '</b> đang học</div>' +
            '<div class="small"><b>' + st.newCount + '</b> chưa học</div>' +
          '</div>' +
          (levels.length ? '<div class="chips" style="margin-top:16px">' + levels.map(function (l) {
            var pct = l.total ? Math.round((l.mastered / l.total) * 100) : 0;
            return '<span class="pill plain">' + ui.esc(l.name) + ': ' + pct + '% (' + l.mastered + '/' + l.total + ')</span>';
          }).join('') + '</div>' : '') +
        '</div>' +

        '<div class="section-head" style="margin:28px 0 8px"><div><h2 style="font-size:18px">Theo chương</h2><p>Tỉ lệ câu đã thuộc ở từng chương.</p></div></div>' +
        '<div class="card" style="padding:6px 18px">' +
          '<div class="chapter-head chapter-row" style="padding-top:10px"><div>Chương</div><div>Tiến độ</div><div style="text-align:right">Thuộc</div><div style="text-align:right">Số câu</div></div>' +
          chapterRows +
        '</div>' +

        '<div class="section-head" style="margin:28px 0 8px"><div><h2 style="font-size:18px">Lịch sử làm bài</h2><p>' + hist.length + ' lượt gần nhất.</p></div></div>' +
        '<div class="card" style="padding:6px 18px">' + histHtml + '</div>' +

        '<div class="section-head" style="margin:28px 0 8px"><div><h2 style="font-size:18px">Dữ liệu & sao lưu</h2><p>Tiến độ chỉ lưu trong trình duyệt này.</p></div></div>' +
        '<div class="card" style="padding:18px;display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn btn-ghost btn-sm" data-export>' + ui.icon('download') + 'Xuất toàn bộ dữ liệu</button>' +
          '<button class="btn btn-danger btn-sm" data-reset>' + ui.icon('undo') + 'Đặt lại tiến độ bộ đề này</button>' +
        '</div>' +
        '<p class="small muted" style="margin-top:10px">Dung lượng đang dùng: ' + Store.storageInfo().readable + '</p>' +
      '</div>';

    rootEl.querySelector('[data-study]').addEventListener('click', function () {
      ON.Quiz.setup(bank, 'study');
    });
    rootEl.querySelector('[data-export]').addEventListener('click', function () {
      ui.download('on-trac-nghiem-backup-' + Store.today() + '.json', JSON.stringify(Store.exportAll(), null, 1));
      ui.toast('Đã xuất tệp sao lưu.', 'ok');
    });
    rootEl.querySelector('[data-reset]').addEventListener('click', function () {
      ui.confirm({
        title: 'Đặt lại tiến độ?',
        body: 'Toàn bộ lịch sử học của <b>' + ui.esc(bank.name) + '</b> sẽ bị xoá, câu hỏi vẫn được giữ nguyên.',
        danger: true, okText: 'Đặt lại'
      }).then(function (yes) {
        if (!yes) return;
        Store.resetProgress(bank.id);
        ui.toast('Đã đặt lại tiến độ.', 'ok');
        mount(rootEl, bank.id);
      });
    });
  }

  ON.Stats = { mount: mount };
})(window);
