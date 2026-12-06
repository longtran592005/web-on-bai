/* Trang chủ: danh sách ngân hàng câu hỏi + tổng quan. */
(function (root) {
  'use strict';
  var ON = root.ON;
  var ui = ON.ui, Store = ON.Store;

  function render(rootEl) {
    var banks = Store.getBanks();
    var streak = Store.streak();
    var totals = { q: 0, mastered: 0, due: 0, seen: 0 };
    var resumable = [];

    banks.forEach(function (b) {
      var st = Store.stats(b.id);
      totals.q += st.total;
      totals.mastered += st.mastered;
      totals.due += st.due;
      totals.seen += st.seen;
      var s = Store.getSession(b.id);
      if (s && !s.finished) {
        resumable.push({ bank: b, session: s });
      }
    });

    var mastery = totals.q ? Math.round((totals.mastered / totals.q) * 100) : 0;

    var html = '' +
      '<div class="page">' +
        '<section class="hero">' +
          '<div>' +
            '<span class="pill">' + ui.icon('sparkles') + 'Học chủ động — nhớ lâu hơn</span>' +
            '<h1>Biến tài liệu thành <em>đề ôn tập</em> của riêng bạn.</h1>' +
            '<p class="lead">Tải lên PDF, Word hay tệp văn bản có sẵn câu hỏi trắc nghiệm. Web sẽ tách câu hỏi, trộn đề ngẫu nhiên và nhắc bạn ôn lại đúng lúc sắp quên.</p>' +
            '<div class="hero-actions">' +
              '<button class="btn btn-primary btn-lg" data-action="import">' + ui.icon('upload') + 'Nhập tài liệu</button>' +
              (banks.length ? '<button class="btn btn-ghost btn-lg" data-action="quick-study">' + ui.icon('play') + 'Ôn ngay hôm nay</button>' : '') +
            '</div>' +
            '<div class="hero-stats">' +
              '<div class="hero-stat"><strong>' + totals.q + '</strong><span>Câu hỏi đã nạp</span></div>' +
              '<div class="hero-stat"><strong>' + totals.mastered + '</strong><span>Câu đã thuộc</span></div>' +
              '<div class="hero-stat"><strong>' + (streak.count || 0) + '</strong><span>Ngày học liên tiếp</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="hero-art" aria-hidden="true">' +
            '<div class="stack">' +
              '<div class="sheet"></div><div class="sheet"></div>' +
              '<div class="sheet">' +
                '<h4>Câu hỏi 12 / 200</h4>' +
                '<div class="line w90"></div><div class="line w60"></div>' +
                '<div class="opt-demo"><b>A</b><span>Đáp án thứ nhất</span></div>' +
                '<div class="opt-demo good"><b>B</b><span>Đáp án đúng</span></div>' +
                '<div class="opt-demo"><b>C</b><span>Đáp án thứ ba</span></div>' +
              '</div>' +
            '</div>' +
            '<div class="float-badge b1"><span class="dot"></span>Đến hạn ôn hôm nay</div>' +
            '<div class="float-badge b2">' + ui.icon('target') + mastery + '% đã thuộc</div>' +
          '</div>' +
        '</section>' +

        (resumable.length ? resumable.map(function (r) {
          var s = r.session;
          var total = (s.ids || s.order || []).length;
          var doneIds = {};
          (s.order || []).forEach(function (entry) {
            var key = String(entry).split('~')[0];
            if (s.picks && s.picks[entry]) doneIds[key] = true;
          });
          var done = Object.keys(doneIds).length;
          return '<div class="card" style="display:flex;align-items:center;gap:16px;padding:15px 18px;margin:26px 0 0;flex-wrap:wrap;border-color:var(--brand)">' +
            '<div style="flex:1;min-width:200px">' +
              '<div style="font-weight:650;font-size:14.5px">Đang làm dở: ' + ui.esc(r.bank.name) + '</div>' +
              '<div class="small muted">' + done + ' / ' + total + ' câu đã trả lời • ' + modeLabel(s.mode) + '</div>' +
            '</div>' +
            '<button class="btn btn-primary btn-sm" data-resume="' + r.bank.id + '">' + ui.icon('play') + 'Tiếp tục</button>' +
            '<button class="btn btn-quiet btn-sm" data-drop-session="' + r.bank.id + '">Bỏ</button>' +
          '</div>';
        }).join('') : '') +

        '<div class="section-head">' +
          '<div><h2>Ngân hàng câu hỏi</h2><p>' + (banks.length ? 'Chọn một bộ đề để bắt đầu ôn tập.' : 'Chưa có bộ đề nào — hãy nhập tài liệu đầu tiên.') + '</p></div>' +
          (banks.length ? '<button class="btn btn-soft btn-sm" data-action="import">' + ui.icon('plus') + 'Thêm bộ đề</button>' : '') +
        '</div>' +

        '<div class="bank-grid">' +
          banks.map(function (b) { return bankCard(b); }).join('') +
          '<button class="card bank-card" data-action="import" style="border-style:dashed;align-items:center;justify-content:center;text-align:center;min-height:196px;background:transparent;color:var(--text-3);gap:8px">' +
            '<span style="width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:var(--surface-2)">' + ui.icon('plus') + '</span>' +
            '<span style="font-weight:600;color:var(--text-2)">Nhập bộ đề mới</span>' +
            '<span class="small">PDF · DOCX · TXT · JSON</span>' +
          '</button>' +
        '</div>' +

        '<div class="section-head"><div><h2>Cách hoạt động</h2><p>Ba bước để biến tài liệu thành bài học thuộc.</p></div></div>' +
        '<div class="steps">' +
          '<div class="card step"><div class="step-num">1</div><h4>Nạp tài liệu</h4><p>Tải tệp PDF/Word/văn bản hoặc dán trực tiếp nội dung. Web tự nhận dạng câu hỏi, phương án A–D, đáp án và phần giải thích.</p></div>' +
          '<div class="card step"><div class="step-num">2</div><h4>Luyện và thi thử</h4><p>Chọn số câu, chương, mức độ. Trả lời, xem giải thích ngay, hoặc làm đề tính giờ như thi thật.</p></div>' +
          '<div class="card step"><div class="step-num">3</div><h4>Ôn đúng lúc sắp quên</h4><p>Câu trả lời sai được hỏi lại; câu đúng được giãn lịch ôn 1 → 3 → 7 → 16 → 35 ngày để nhớ bền.</p></div>' +
        '</div>' +
      '</div>';

    rootEl.innerHTML = html;

    rootEl.addEventListener('click', function (e) {
      var t = e.target.closest('[data-action],[data-setup],[data-resume],[data-drop-session],[data-menu],[data-open]');
      if (!t) return;

      if (t.dataset.action === 'import') { location.hash = '#/import'; return; }
      if (t.dataset.action === 'quick-study') {
        var best = null, bestDue = -1;
        banks.forEach(function (b) {
          var sc = Store.dueCount(b.id);
          if (sc > bestDue) { bestDue = sc; best = b; }
        });
        if (best) ON.Quiz.setup(best, bestDue ? 'study' : 'practice');
        return;
      }
      if (t.dataset.setup) {
        var bank = Store.getBank(t.dataset.bank);
        if (bank) ON.Quiz.setup(bank, t.dataset.setup);
        return;
      }
      if (t.dataset.resume) { location.hash = '#/bank/' + t.dataset.resume + '/quiz'; return; }
      if (t.dataset.dropSession) {
        Store.clearSession(t.dataset.dropSession);
        render(rootEl);
        return;
      }
      if (t.dataset.open) {
        var suffix = t.dataset.stats ? '/stats' : '';
        location.hash = '#/bank/' + t.dataset.open + suffix;
        return;
      }
      if (t.dataset.menu) {
        var b2 = Store.getBank(t.dataset.menu);
        if (b2) bankMenu(b2, function () { render(rootEl); });
      }
    });
  }

  function modeLabel(mode) {
    return mode === 'study' ? 'Học' : mode === 'exam' ? 'Thi thử' : 'Luyện tập';
  }

  function bankCard(b) {
    var st = Store.stats(b.id);
    var chapters = st.chapters.length;
    var pct = st.masteryPct;
    return '<article class="card bank-card">' +
      '<div class="bc-head">' +
        '<div style="flex:1">' +
          '<h3>' + ui.esc(b.name) + '</h3>' +
          '<div class="bc-sub">' + st.total + ' câu <span class="dot-sep"></span> ' + chapters + ' chương' +
            (st.due ? '<span class="dot-sep"></span><span style="color:var(--warn);font-weight:600">' + st.due + ' câu đến hạn</span>' : '') +
          '</div>' +
        '</div>' +
        '<button class="icon-btn" data-menu="' + b.id + '" aria-label="Tuỳ chọn" style="width:32px;height:32px">' + ui.icon('more') + '</button>' +
      '</div>' +
      '<div>' +
        '<div class="meter"><span style="width:' + pct + '%"></span></div>' +
        '<div class="bc-stats" style="margin-top:7px"><span>Đã thuộc <b>' + pct + '%</b></span><span>' + st.mastered + '/' + st.total + ' câu</span></div>' +
      '</div>' +
      '<div class="bc-actions">' +
        '<button class="btn btn-soft" data-setup="study" data-bank="' + b.id + '">' + ui.icon('target') + 'Học</button>' +
        '<button class="btn btn-ghost" data-setup="practice" data-bank="' + b.id + '">' + ui.icon('book') + 'Luyện</button>' +
        '<button class="btn btn-ghost" data-setup="exam" data-bank="' + b.id + '">' + ui.icon('clock') + 'Thi</button>' +
      '</div>' +
      '<div class="bc-foot">' +
        '<button data-open="' + b.id + '">Xem ' + st.total + ' câu hỏi</button>' +
        '<button data-open="' + b.id + '" data-stats="1">Thống kê →</button>' +
      '</div>' +
    '</article>';
  }

  function bankMenu(bank, onChange) {
    var m = ui.modal({
      title: 'Tuỳ chọn bộ đề',
      subtitle: bank.name,
      body: '<div style="display:grid;gap:8px">' +
        '<button class="btn btn-ghost" data-rename style="justify-content:flex-start">' + ui.icon('edit') + 'Đổi tên bộ đề</button>' +
        '<button class="btn btn-ghost" data-export style="justify-content:flex-start">' + ui.icon('download') + 'Xuất bộ đề (JSON)</button>' +
        '<button class="btn btn-danger" data-del style="justify-content:flex-start">' + ui.icon('trash') + 'Xoá bộ đề và tiến độ</button>' +
      '</div>'
    });

    m.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-rename]')) {
        m.close();
        var name = prompt('Tên mới cho bộ đề:', bank.name);
        if (name && name.trim()) { Store.renameBank(bank.id, name); onChange && onChange(); }
      }
      if (e.target.closest('[data-export]')) {
        var data = Store.exportAll();
        data.banks = data.banks.filter(function (x) { return x.id === bank.id; });
        data.progress = {};
        data.progress[bank.id] = Store.progressOf(bank.id);
        data.history = {};
        ui.download((Store.slug(bank.name) || 'bo-de') + '.json', JSON.stringify(data, null, 1));
        m.close();
        ui.toast('Đã xuất tệp JSON của bộ đề.', 'ok');
      }
      if (e.target.closest('[data-del]')) {
        m.close();
        ui.confirm({
          title: 'Xoá bộ đề?',
          body: 'Toàn bộ câu hỏi và tiến độ học của <b>' + ui.esc(bank.name) + '</b> sẽ bị xoá khỏi trình duyệt. Không thể hoàn tác.',
          danger: true, okText: 'Xoá'
        }).then(function (yes) {
          if (!yes) return;
          Store.deleteBank(bank.id);
          ui.toast('Đã xoá bộ đề.', 'ok');
          if (location.hash.indexOf(bank.id) >= 0) location.hash = '#/';
          else onChange && onChange();
        });
      }
    });
  }

  ON.Home = { render: render, bankMenu: bankMenu, modeLabel: modeLabel };
})(window);
