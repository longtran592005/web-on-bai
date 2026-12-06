/* Làm bài: thiết lập phiên, giao diện câu hỏi, chấm điểm, kết quả. */
(function (root) {
  'use strict';
  var ON = root.ON;
  var ui = ON.ui, Store = ON.Store;

  var S = { rootEl: null, bank: null, session: null, qById: null, timer: null, keyHandler: null };
  var lastResult = null;

  var MODE_TEXT = {
    study: {
      name: 'Học',
      title: 'Học theo lịch ghi nhớ',
      desc: 'Ưu tiên câu đến hạn ôn và câu mới. Trả lời sai sẽ được hỏi lại ngay trong phiên, câu đúng được giãn lịch ôn.'
    },
    practice: {
      name: 'Luyện tập',
      title: 'Luyện tập tự do',
      desc: 'Chọn số câu, chương, mức độ tuỳ ý. Xem giải thích ngay sau mỗi câu để hiểu và nhớ.'
    },
    exam: {
      name: 'Thi thử',
      title: 'Thi thử tính giờ',
      desc: 'Không hiện đáp án trong lúc làm. Hết giờ tự nộp bài, sau đó xem điểm và giải thích từng câu.'
    }
  };

  /* ================= thiết lập phiên ================= */

  function setup(bank, mode) {
    mode = mode || 'practice';
    var answerable = bank.questions.filter(function (q) { return q.answer; });
    if (!answerable.length) {
      ui.toast('Bộ đề chưa có câu nào xác định được đáp án. Hãy bổ sung trong mục “Xem câu hỏi”.', 'bad', 4500);
      return;
    }

    var chapters = [];
    var levels = [];
    bank.questions.forEach(function (q) {
      var c = q.chapter || 'Khác';
      var found = chapters.filter(function (x) { return x.name === c; })[0];
      if (found) { found.total++; if (q.answer) found.ok++; }
      else chapters.push({ name: c, total: 1, ok: q.answer ? 1 : 0 });
      if (q.level) {
        var lf = levels.filter(function (x) { return x.name === q.level; })[0];
        if (lf) { lf.total++; if (q.answer) lf.ok++; }
        else levels.push({ name: q.level, total: 1, ok: q.answer ? 1 : 0 });
      }
    });

    var cfg = {
      mode: mode,
      count: mode === 'study' ? Math.min(20, answerable.length) : 20,
      filters: { chapters: [], levels: [] },
      shuffleOptions: Store.settings().shuffleOptions !== false,
      timePerQ: 30
    };
    var st = Store.stats(bank.id);

    var body = '' +
      '<div class="req-banner" style="margin:0 0 18px;background:var(--brand-soft);color:var(--brand-text)">' +
        ui.icon(mode === 'study' ? 'target' : mode === 'exam' ? 'clock' : 'book') +
        '<span>' + MODE_TEXT[mode].desc + '</span>' +
      '</div>' +
      (mode === 'study' ?
        '<div class="small" style="margin:-6px 0 16px;color:var(--text-3)">Đến hạn ôn: <b style="color:var(--warn)">' + st.due + '</b> câu • Chưa học: <b>' + st.newCount + '</b> câu • Đã thuộc: <b style="color:var(--ok)">' + st.mastered + '</b> câu</div>' : '') +
      '<div class="field">' +
        '<label>Số câu</label>' +
        '<div class="chips" id="count-chips">' +
          [10, 20, 30, 50].filter(function (n) { return n <= Math.max(10, answerable.length); }).map(function (n) {
            return '<button class="chip-btn' + (n === cfg.count ? ' on' : '') + '" data-count="' + n + '">' + n + '</button>';
          }).join('') +
          '<button class="chip-btn" data-count="all">Tất cả (' + answerable.length + ')</button>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:10px;margin-top:10px">' +
          '<input class="input" type="number" min="1" max="' + answerable.length + '" id="count-input" value="' + cfg.count + '" style="max-width:120px" />' +
          '<span class="small muted">hoặc nhập số câu bất kỳ</span>' +
        '</div>' +
      '</div>' +

      (chapters.length > 1 || levels.length ? '<details class="field" style="border:1px solid var(--border);border-radius:12px;padding:12px 14px">' +
        '<summary style="cursor:pointer;font-size:13px;font-weight:650;color:var(--text-2)">Lọc theo chương / mức độ</summary>' +
        (chapters.length > 1 ? '<div style="margin-top:12px"><div class="field-label" style="margin-bottom:7px">Chương</div><div class="chips" id="chapter-chips">' +
          chapters.map(function (c) {
            return '<button class="chip-btn" data-chapter="' + ui.esc(c.name) + '" title="' + ui.esc(c.name) + '">' + ui.esc(ui.chapterShort(c.name)) + '<small>' + c.ok + '</small></button>';
          }).join('') + '</div></div>' : '') +
        (levels.length ? '<div style="margin-top:12px"><div class="field-label" style="margin-bottom:7px">Mức độ</div><div class="chips" id="level-chips">' +
          levels.map(function (l) {
            return '<button class="chip-btn" data-level="' + ui.esc(l.name) + '">' + ui.esc(l.name) + '<small>' + l.ok + '</small></button>';
          }).join('') + '</div></div>' : '') +
        '<p class="hint" style="margin-top:10px">Không chọn gì = dùng toàn bộ bộ đề.</p>' +
      '</details>' : '') +

      (mode === 'exam' ? '<div class="field"><label>Thời gian</label>' +
        '<select class="select" id="time-select">' +
          '<option value="20">20 giây / câu</option>' +
          '<option value="30" selected>30 giây / câu</option>' +
          '<option value="45">45 giây / câu</option>' +
          '<option value="60">60 giây / câu</option>' +
          '<option value="0">Không giới hạn</option>' +
        '</select></div>' : '') +

      '<label class="switch-row" style="margin-top:4px">' +
        '<span><span class="sr-text">Đảo thứ tự phương án</span><span class="sr-desc">Vị trí A/B/C/D được trộn ngẫu nhiên</span></span>' +
        '<span class="switch"><input type="checkbox" id="shuffle-opts" ' + (cfg.shuffleOptions ? 'checked' : '') + '><span></span></span>' +
      '</label>' +

      '<div class="small" id="scope-summary" style="margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--bg-soft);border:1px solid var(--border);color:var(--text-2)"></div>';

    var m = ui.modal({
      title: MODE_TEXT[mode].title,
      subtitle: bank.name,
      body: body,
      footer: '<button class="btn btn-ghost" data-close>Huỷ</button>' +
        '<button class="btn btn-primary" id="btn-start">' + ui.icon('play') + '<span>Bắt đầu</span></button>'
    });

    function currentPool() {
      return Store.filterQuestions(bank.id, cfg.filters).filter(function (q) { return q.answer; });
    }

    function refreshSummary() {
      var pool = currentPool();
      var input = m.body.querySelector('#count-input');
      input.max = String(Math.max(1, pool.length));
      var n = Math.min(parseInt(input.value, 10) || 1, Math.max(1, pool.length));
      var extra = '';
      if (mode === 'study') {
        var p = Store.progressOf(bank.id);
        var due = pool.filter(function (q) { return Store.isDue(p[q.id]); }).length;
        var fresh = pool.filter(function (q) { return !p[q.id]; }).length;
        extra = ' • đến hạn ' + due + ', mới ' + fresh;
      }
      m.body.querySelector('#scope-summary').innerHTML =
        'Phạm vi: <b>' + pool.length + '</b> câu có đáp án' + extra + '. Sẽ làm <b>' + n + '</b> câu.';
      var startBtn = m.el.querySelector('#btn-start');
      startBtn.disabled = pool.length === 0;
    }

    function syncChips() {
      m.body.querySelectorAll('#count-chips .chip-btn').forEach(function (b) {
        var v = b.dataset.count;
        if (v === 'all') b.classList.toggle('on', cfg.count === currentPool().length);
        else b.classList.toggle('on', String(cfg.count) === v);
      });
    }

    m.body.addEventListener('click', function (e) {
      var cb = e.target.closest('[data-count]');
      if (cb) {
        cfg.count = cb.dataset.count === 'all' ? currentPool().length : parseInt(cb.dataset.count, 10);
        m.body.querySelector('#count-input').value = cfg.count;
        syncChips(); refreshSummary();
        return;
      }
      var ch = e.target.closest('[data-chapter]');
      if (ch) {
        toggleArr(cfg.filters.chapters, ch.dataset.chapter);
        ch.classList.toggle('on');
        refreshSummary();
        return;
      }
      var lv = e.target.closest('[data-level]');
      if (lv) {
        toggleArr(cfg.filters.levels, lv.dataset.level);
        lv.classList.toggle('on');
        refreshSummary();
        return;
      }
    });

    m.body.querySelector('#count-input').addEventListener('input', function () {
      cfg.count = parseInt(this.value, 10) || 1;
      syncChips(); refreshSummary();
    });
    var ts = m.body.querySelector('#time-select');
    if (ts) ts.addEventListener('change', function () { cfg.timePerQ = parseInt(this.value, 10); });
    m.body.querySelector('#shuffle-opts').addEventListener('change', function () {
      cfg.shuffleOptions = this.checked;
      Store.saveSettings({ shuffleOptions: this.checked });
    });

    m.el.querySelector('#btn-start').addEventListener('click', function () {
      var n = Math.min(parseInt(m.body.querySelector('#count-input').value, 10) || cfg.count, currentPool().length);
      if (!n) return;
      m.close();
      start(bank, {
        mode: mode,
        count: n,
        filters: cfg.filters,
        shuffleOptions: cfg.shuffleOptions,
        timePerQ: cfg.timePerQ
      });
    });

    syncChips();
    refreshSummary();
  }

  function toggleArr(arr, val) {
    var i = arr.indexOf(val);
    if (i >= 0) arr.splice(i, 1); else arr.push(val);
  }

  function start(bank, cfg) {
    var queue = Store.buildQueue(bank.id, {
      mode: cfg.mode,
      count: cfg.count,
      filters: cfg.filters,
      shuffle: cfg.mode !== 'study'
    });
    if (!queue.ids.length) {
      ui.toast('Không có câu hỏi phù hợp với bộ lọc.', 'bad');
      return;
    }
    var session = newSession(bank, cfg, queue.ids);
    Store.saveSession(bank.id, session);
    location.hash = '#/bank/' + bank.id + '/quiz';
  }

  function startWithIds(bank, ids, mode) {
    var qIds = ids.filter(function (id) { return (bank.questions.filter(function (q) { return q.id === id && q.answer; })[0]); });
    if (!qIds.length) { ui.toast('Không còn câu nào để làm.', 'bad'); return; }
    var session = newSession(bank, { mode: mode || 'practice', shuffleOptions: Store.settings().shuffleOptions !== false, filters: {}, timePerQ: 30, count: qIds.length }, qIds);
    Store.saveSession(bank.id, session);
    location.hash = '#/bank/' + bank.id + '/quiz';
  }

  function newSession(bank, cfg, ids) {
    var optOrders = {};
    var qById = {};
    bank.questions.forEach(function (q) { qById[q.id] = q; });
    ids.forEach(function (id) {
      var q = qById[id];
      var keys = q.options.map(function (o) { return o.k; });
      optOrders[id] = cfg.shuffleOptions ? Store.shuffle(keys) : keys;
    });
    return {
      id: Store.uid('s'),
      bankId: bank.id,
      mode: cfg.mode,
      ids: ids.slice(),
      order: ids.slice(),
      idx: 0,
      picks: {},
      graded: {},
      flags: {},
      repeats: {},
      optOrders: optOrders,
      startedAt: Date.now(),
      timePerQ: cfg.timePerQ || 0,
      timeLimitMs: cfg.mode === 'exam' && cfg.timePerQ ? cfg.timePerQ * 1000 * ids.length : 0,
      remainingMs: cfg.mode === 'exam' && cfg.timePerQ ? cfg.timePerQ * 1000 * ids.length : 0,
      cfg: { count: cfg.count, filters: cfg.filters, shuffleOptions: cfg.shuffleOptions },
      finished: false
    };
  }

  /* ================= giao diện làm bài ================= */

  function mount(rootEl, bankId) {
    var bank = Store.getBank(bankId);
    var session = Store.getSession(bankId);
    if (!bank) { location.hash = '#/'; return; }

    if (!session || session.finished) {
      rootEl.innerHTML = '<div class="page"><div class="card empty" style="max-width:540px;margin:40px auto">' +
        '<div style="font-size:16px;font-weight:650;color:var(--text);margin-bottom:6px">Không có phiên làm bài nào</div>' +
        '<p class="small" style="margin-bottom:18px">Hãy chọn chế độ để bắt đầu.</p>' +
        '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">' +
          '<button class="btn btn-primary" data-empty-start="study">Học</button>' +
          '<button class="btn btn-ghost" data-empty-start="practice">Luyện tập</button>' +
          '<button class="btn btn-ghost" data-empty-start="exam">Thi thử</button>' +
        '</div></div></div>';
      rootEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-empty-start]');
        if (b) setup(bank, b.dataset.emptyStart);
        else if (e.target.closest('a[href="#/"]')) location.hash = '#/';
      });
      return;
    }

    var qById = {};
    bank.questions.forEach(function (q) { qById[q.id] = q; });
    session.order = session.order.filter(function (id) { return qById[baseId(id)]; });
    session.ids = session.ids.filter(function (id) { return qById[baseId(id)]; });
    if (!session.order.length) {
      Store.clearSession(bankId);
      location.hash = '#/bank/' + bankId;
      return;
    }
    session.idx = Math.min(session.idx || 0, session.order.length - 1);

    S.rootEl = rootEl;
    S.bank = bank;
    S.session = session;
    S.qById = qById;

    rootEl.innerHTML = '<div class="quiz-wrap" id="quiz-wrap"></div>';
    attachEvents(rootEl);
    startTimer();

    renderAll();
  }

  function stopTimer() {
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
  }

  function startTimer() {
    stopTimer();
    var s = S.session;
    if (!s || s.mode !== 'exam' || !s.timeLimitMs) return;
    tickTimer();
    S.timer = setInterval(tickTimer, 1000);
  }

  function tickTimer() {
    var s = S.session;
    if (!s) { stopTimer(); return; }
    var el = S.rootEl && S.rootEl.querySelector('#quiz-timer');
    if (!el) return;
    s.remainingMs = Math.max(0, s.remainingMs - 1000);
    el.textContent = ui.fmtTime(s.remainingMs / 1000);
    el.classList.toggle('warn', s.remainingMs <= 60000);
    if (s.remainingMs <= 0) {
      stopTimer();
      submitExam(true);
    }
  }

  function baseId(entry) { return String(entry).split('~')[0]; }

  function currentEntry() {
    var s = S.session;
    return s ? s.order[s.idx] : null;
  }

  function currentQ() {
    var s = S.session;
    if (!s) return null;
    return S.qById[baseId(s.order[s.idx])];
  }

  function answeredCount() {
    var s = S.session;
    var seen = {};
    s.order.forEach(function (entry) {
      if (s.picks[entry]) seen[baseId(entry)] = true;
    });
    return Object.keys(seen).length;
  }

  // Số thứ tự hiển thị: đếm theo câu gốc, câu ôn lại giữ nguyên số cũ.
  function stepMap(s) {
    var seen = {}, n = 0, map = {};
    s.order.forEach(function (entry) {
      var b = baseId(entry);
      if (!seen[b]) seen[b] = ++n;
      map[entry] = seen[b];
    });
    return map;
  }

  function isRepeat(entry) { return String(entry).indexOf('~') > 0; }

  function renderAll() {
    var rootEl = S.rootEl, bank = S.bank, s = S.session, q = currentQ();
    var wrap = rootEl.querySelector('#quiz-wrap');
    if (!q) return;

    var entry = currentEntry();
    var uniqueTotal = s.ids.length;
    var nums = stepMap(s);
    var shownNo = nums[entry] || 1;
    var repeatTag = isRepeat(entry) ? ' · ôn lại' : '';
    var progressPct = s.mode === 'exam'
      ? (answeredCount() / Math.max(1, uniqueTotal)) * 100
      : (Math.min(shownNo - 1, uniqueTotal) / Math.max(1, uniqueTotal)) * 100;

    var timerHtml = s.mode === 'exam' && s.timeLimitMs
      ? '<div class="timer" id="quiz-timer">' + ui.fmtTime(s.remainingMs / 1000) + '</div>'
      : '';

    var flagOn = s.flags[q.id];

    wrap.innerHTML = '' +
      '<div class="quiz-top mode-' + s.mode + '">' +
        '<button class="icon-btn" data-exit title="Thoát (lưu tiến độ)">' + ui.icon('left') + '</button>' +
        '<div class="q-title">' +
          '<h2>' + ui.esc(bank.name) + '</h2>' +
          '<p>' + (s.mode === 'study' ? 'Học theo lịch ghi nhớ' : s.mode === 'exam' ? 'Thi thử' : 'Luyện tập') +
            ' • ' + (s.mode === 'exam' ? answeredCount() + '/' + uniqueTotal + ' câu đã trả lời' : 'Câu ' + shownNo + ' / ' + uniqueTotal + repeatTag) + '</p>' +
        '</div>' +
        timerHtml +
        '<button class="icon-btn" data-palette-toggle title="Danh sách câu" aria-label="Danh sách câu">' + ui.icon('layers') + '</button>' +
        '<button class="icon-btn" data-flag title="Đánh dấu câu hỏi" style="' + (flagOn ? 'color:var(--warn);border-color:var(--warn)' : '') + '">' + ui.icon('flag') + '</button>' +
        (s.mode === 'exam' ? '<button class="btn btn-primary btn-sm" data-submit>Nộp bài</button>' : '') +
      '</div>' +
      '<div class="progress-track"><span style="width:' + Math.min(100, progressPct) + '%"></span></div>' +

      '<div class="q-layout">' +
        '<div class="q-main">' +
          questionHtml(q, s, bank, entry) +
          footerHtml(q, s, entry, shownNo, uniqueTotal) +
        '</div>' +
        '<aside class="quiz-side" id="quiz-side">' +
          paletteHtml(s) +
          '<div class="kbd-hint" style="padding:0 4px">' +
            '<kbd>A</kbd>–<kbd>D</kbd> hoặc <kbd>1</kbd>–<kbd>4</kbd> chọn đáp án<br>' +
            '<kbd>Enter</kbd> câu tiếp · <kbd>←</kbd> <kbd>→</kbd> chuyển câu<br>' +
            '<kbd>F</kbd> đánh dấu câu' +
          '</div>' +
        '</aside>' +
      '</div>';

    // exam timer display in sync
    if (s.mode === 'exam' && s.timeLimitMs) {
      var tel = wrap.querySelector('#quiz-timer');
      if (tel) {
        tel.textContent = ui.fmtTime(s.remainingMs / 1000);
        tel.classList.toggle('warn', s.remainingMs <= 60000);
      }
    }
  }

  function questionHtml(q, s, bank, entry) {
    var graded = !!s.graded[entry];
    var picked = s.picks[entry];
    var order = s.optOrders[q.id] || q.options.map(function (o) { return o.k; });
    var showAnswer = s.mode === 'exam' ? false : graded;

    var opts = order.map(function (key) {
      var o = q.options.filter(function (x) { return x.k === key; })[0];
      if (!o) return '';
      var cls = 'opt';
      if (showAnswer) {
        if (key === q.answer) cls += ' correct';
        else if (key === picked) cls += ' wrong';
        else cls += ' dim';
      } else if (picked === key) {
        cls += ' picked';
      }
      return '<button class="' + cls + '" data-opt="' + key + '"' + (showAnswer || (s.mode === 'exam' && false) ? ' disabled' : '') + '>' +
        '<span class="opt-key">' + key + '</span><span class="opt-text">' + ui.esc(o.t) + '</span></button>';
    }).join('');

    var explainHtml = '';
    if (showAnswer) {
      var correct = picked === q.answer;
      var correctOpt = q.options.filter(function (o) { return o.k === q.answer; })[0];
      explainHtml = '<div class="explain ' + (correct ? 'ok' : 'bad') + '">' +
        '<div class="ex-head">' + ui.icon(correct ? 'check' : 'x') + (correct ? 'Chính xác!' : (picked ? 'Chưa đúng' : 'Chưa trả lời')) + '</div>' +
        '<div class="ex-ans">Đáp án đúng: <b>' + q.answer + '. ' + ui.esc(correctOpt ? correctOpt.t : '') + '</b></div>' +
        (q.explain ? '<p>' + ui.esc(q.explain) + '</p>' : '') +
      '</div>';
    }

    return '<div class="q-card">' +
      '<div class="q-tags">' +
        (q.chapter ? '<span class="q-tag">' + ui.esc(ui.chapterShort(q.chapter)) + '</span>' : '') +
        (q.level ? '<span class="q-tag level">' + ui.esc(q.level) + '</span>' : '') +
        (s.flags[q.id] ? '<span class="q-tag flag">Đã đánh dấu</span>' : '') +
      '</div>' +
      '<h2 class="q-text">' + '<span style="color:var(--text-3);font-weight:600;font-size:.72em;margin-right:8px">Câu ' + (s.idx + 1) + '.</span>' + ui.esc(q.text) + '</h2>' +
      '<div class="options">' + opts + '</div>' +
      explainHtml +
    '</div>';
  }

  function footerHtml(q, s, entry, shownNo, uniqueTotal) {
    var graded = !!s.graded[entry];
    var isLast = s.idx >= s.order.length - 1;
    var nextLabel = s.mode === 'exam'
      ? (isLast ? 'Xem lại & nộp' : 'Câu tiếp')
      : (isLast ? 'Xem kết quả' : 'Câu tiếp');
    var requireAnswer = s.mode === 'study' && !graded;
    var canNext = s.mode === 'exam' ? true : (graded || !requireAnswer);

    return '<div class="quiz-foot">' +
      '<button class="btn btn-ghost" data-prev ' + (s.idx === 0 ? 'disabled' : '') + '>' + ui.icon('left') + 'Câu trước</button>' +
      '<div class="grow"></div>' +
      '<span class="counter"><b>' + shownNo + '</b> / ' + uniqueTotal + '</span>' +
      '<button class="btn btn-primary" data-next ' + (canNext ? '' : 'disabled') + '>' +
        (s.mode === 'study' && !graded ? 'Chọn đáp án' : nextLabel) +
        (s.mode === 'study' && !graded ? '' : ui.icon('right')) +
      '</button>' +
    '</div>';
  }

  function paletteHtml(s) {
    var nums = stepMap(s);
    var cells = s.order.map(function (entry, i) {
      var q = S.qById[baseId(entry)];
      var cls = 'pal-cell';
      if (s.picks[entry]) {
        if (s.mode === 'exam') cls += ' answered';
        else if (s.graded[entry]) cls += s.picks[entry] === q.answer ? ' done' : ' wrongpick';
        else cls += ' answered';
      }
      if (s.flags[q.id]) cls += ' flag';
      if (i === s.idx) cls += ' cur';
      if (isRepeat(entry)) cls += ' repeat';
      var label = isRepeat(entry) ? '↻' : nums[entry];
      var title = 'Câu ' + nums[entry] + (isRepeat(entry) ? ' — ôn lại' : '');
      return '<button class="' + cls + '" data-pal="' + i + '" title="' + title + '">' + label + '</button>';
    }).join('');
    return '<div class="card palette-card"><h4>Danh sách câu</h4><div class="palette">' + cells + '</div></div>';
  }

  /* ================= tương tác ================= */

  function attachEvents(rootEl) {
    rootEl.addEventListener('click', function (e) {
      var s = S.session;
      if (!s) return;

      var opt = e.target.closest('[data-opt]');
      if (opt) { answer(opt.dataset.opt); return; }

      if (e.target.closest('[data-next]')) { goNext(); return; }
      if (e.target.closest('[data-prev]')) { goPrev(); return; }
      if (e.target.closest('[data-flag]')) { toggleFlag(); return; }
      if (e.target.closest('[data-submit]')) { confirmSubmit(); return; }
      if (e.target.closest('[data-exit]')) { exitSession(); return; }
      var pal = e.target.closest('[data-pal]');
      if (pal) { gotoIndex(parseInt(pal.dataset.pal, 10)); return; }
      var palToggle = e.target.closest('[data-palette-toggle]');
      if (palToggle) {
        var side = rootEl.querySelector('#quiz-side');
        if (side) {
          side.classList.toggle('open');
          if (side.classList.contains('open')) side.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }
    });

    S.keyHandler = function (e) {
      if (!S.session || !document.body.contains(rootEl)) return;
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (document.querySelector('.modal-backdrop')) return;

      var k = e.key;
      var s = S.session;
      var q = currentQ();
      if (!q) return;

      if (/^[1-8]$/.test(k)) {
        var idx = parseInt(k, 10) - 1;
        var order = s.optOrders[q.id] || q.options.map(function (o) { return o.k; });
        if (order[idx]) { e.preventDefault(); answer(order[idx]); }
        return;
      }
      if (/^[a-hA-H]$/.test(k)) {
        var key = k.toUpperCase();
        var order2 = s.optOrders[q.id] || q.options.map(function (o) { return o.k; });
        if (order2.indexOf(key) >= 0) { e.preventDefault(); answer(key); }
        return;
      }
      if (k === 'Enter') {
        e.preventDefault();
        var btn = rootEl.querySelector('[data-next]');
        if (btn && !btn.disabled) goNext();
        else if (s.mode === 'exam') goNext();
        return;
      }
      if (k === 'ArrowRight') { e.preventDefault(); goNext(); return; }
      if (k === 'ArrowLeft') { e.preventDefault(); goPrev(); return; }
      if (k === 'f' || k === 'F') { e.preventDefault(); toggleFlag(); return; }
    };
    document.addEventListener('keydown', S.keyHandler);

  }

  function saveProgress() {
    if (!S.session) return;
    Store.saveSession(S.session.bankId, S.session);
  }

  function leave() {
    if (S.session) saveProgress();
    stopTimer();
    if (S.keyHandler) {
      document.removeEventListener('keydown', S.keyHandler);
      S.keyHandler = null;
    }
    S.session = null;
    S.rootEl = null;
  }

  function answer(key) {
    var s = S.session, q = currentQ();
    var entry = currentEntry();
    if (!q) return;
    if (s.mode !== 'exam' && s.graded[entry]) return;

    s.picks[entry] = key;

    if (s.mode === 'exam') {
      Store.saveSession(s.bankId, s);
      renderAll();
      return;
    }

    var correct = key === q.answer;
    s.graded[entry] = true;
    Store.recordAnswer(s.bankId, q.id, correct);

    if (s.mode === 'study' && !correct && (s.repeats[q.id] || 0) < 2) {
      s.repeats[q.id] = (s.repeats[q.id] || 0) + 1;
      s.order.push(q.id + '~' + s.repeats[q.id]);
    }
    Store.saveSession(s.bankId, s);
    renderAll();

    setTimeout(function () {
      var ex = S.rootEl && S.rootEl.querySelector('.explain');
      if (ex) ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 40);
  }

  function goNext() {
    var s = S.session;
    if (!s) return;
    if (s.idx < s.order.length - 1) {
      s.idx++;
      saveProgress();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (s.mode === 'exam') confirmSubmit(true);
    else finish();
  }

  function goPrev() {
    var s = S.session;
    if (!s || s.idx === 0) return;
    s.idx--;
    saveProgress();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function gotoIndex(i) {
    var s = S.session;
    if (!s || i < 0 || i >= s.order.length) return;
    s.idx = i;
    saveProgress();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toggleFlag() {
    var s = S.session, q = currentQ();
    if (!s || !q) return;
    if (s.flags[q.id]) delete s.flags[q.id];
    else s.flags[q.id] = true;
    saveProgress();
    renderAll();
  }

  function confirmSubmit(fromLast) {
    var s = S.session;
    var unanswered = s.ids.length - answeredCount();
    var flagged = Object.keys(s.flags).length;
    if (unanswered > 0 || flagged > 0) {
      ui.confirm({
        title: 'Nộp bài?',
        body: (unanswered ? 'Còn <b>' + unanswered + '</b> câu chưa trả lời. ' : 'Bạn đã trả lời tất cả các câu. ') +
              (flagged ? '<br>Có <b>' + flagged + '</b> câu đang đánh dấu. ' : '') +
              '<br>Câu chưa trả lời được tính là chưa đúng.',
        okText: 'Nộp bài'
      }).then(function (yes) { if (yes) finish(true); });
    } else {
      finish(true);
    }
  }

  /* ================= kết thúc và tổng kết ================= */

  function finish(isExamSubmit) {
    var s = S.session, bank = S.bank;
    stopTimer();

    var items = [];
    var correctCount = 0, answeredTotal = 0;
    var byChapter = {};

    s.ids.forEach(function (id) {
      var q = S.qById[id];
      if (!q) return;
      var picked = null;
      for (var i = s.order.length - 1; i >= 0; i--) {
        var e = s.order[i];
        if (baseId(e) === id && s.picks[e]) { picked = s.picks[e]; break; }
      }
      var ok = picked === q.answer;
      if (picked) {
        answeredTotal++;
        if (s.mode === 'exam') Store.recordAnswer(bank.id, id, ok);
      }
      if (ok) correctCount++;
      var ch = q.chapter || 'Khác';
      if (!byChapter[ch]) byChapter[ch] = { name: ch, total: 0, correct: 0 };
      byChapter[ch].total++;
      if (ok) byChapter[ch].correct++;
      if (!ok) {
        items.push({
          id: q.id, num: s.ids.indexOf(id) + 1, text: q.text, options: q.options,
          answer: q.answer, picked: picked, explain: q.explain,
          chapter: q.chapter, level: q.level
        });
      }
    });

    var seconds = Math.round((Date.now() - s.startedAt) / 1000);
    var summary = {
      bankId: bank.id,
      mode: s.mode,
      total: s.ids.length,
      correct: correctCount,
      wrong: s.ids.length - correctCount,
      answered: answeredTotal,
      skipped: s.ids.length - answeredTotal,
      seconds: seconds,
      byChapter: Object.keys(byChapter).map(function (k) { return byChapter[k]; }),
      items: items
    };

    Store.addHistory(bank.id, { mode: s.mode, correct: correctCount, total: s.ids.length, seconds: seconds });
    Store.clearSession(bank.id);
    lastResult = summary;
    try { sessionStorage.setItem('ontap:lastResult', JSON.stringify(summary)); } catch (e) { /* ignore */ }
    S.session = null;
    location.hash = '#/bank/' + bank.id + '/result';
  }

  function submitExam(auto) {
    var s = S.session;
    if (!s) return;
    if (auto) {
      ui.toast('Hết giờ — bài đã được nộp tự động.', 'bad', 4000);
      finish(true);
    } else {
      confirmSubmit();
    }
  }

  function exitSession() {
    var s = S.session;
    if (!s) return;
    var answered = answeredCount();
    ui.confirm({
      title: 'Thoát phiên làm bài?',
      body: 'Tiến độ ' + answered + '/' + s.ids.length + ' câu đã được lưu. Bạn có thể tiếp tục sau từ ngân hàng câu hỏi.',
      okText: 'Lưu & thoát',
      cancelText: 'Ở lại'
    }).then(function (yes) {
      if (!yes) return;
      saveProgress();
      stopTimer();
      location.hash = '#/bank/' + s.bankId;
    });
  }

  /* ================= trang kết quả ================= */

  function renderResult(rootEl, bankId) {
    var bank = Store.getBank(bankId);
    var r = lastResult && lastResult.bankId === bankId ? lastResult : null;
    if (!r) {
      try {
        var saved = JSON.parse(sessionStorage.getItem('ontap:lastResult') || 'null');
        if (saved && saved.bankId === bankId) r = saved;
      } catch (e) { /* ignore */ }
    }
    if (!bank) { location.hash = '#/'; return; }
    if (!r) {
      rootEl.innerHTML = '<div class="page"><div class="card empty" style="max-width:520px;margin:40px auto">' +
        'Chưa có kết quả nào trong phiên này.<br><a href="#/bank/' + bankId + '/stats" style="color:var(--brand)">Xem thống kê bộ đề</a></div></div>';
      return;
    }

    var pct = r.total ? Math.round((r.correct / r.total) * 100) : 0;
    var C = 2 * Math.PI * 52;
    var offset = C * (1 - pct / 100);
    var msg, color1 = '#4f46e5', color2 = '#7ee0c8';
    if (pct >= 85) { msg = 'Rất tốt! Bạn đã nắm chắc phần lớn nội dung.'; }
    else if (pct >= 65) { msg = 'Khá ổn. Ôn lại các câu sai để chắc kiến thức hơn.'; }
    else if (pct >= 40) { msg = 'Cần ôn thêm. Hãy xem giải thích và làm lại nhóm câu sai.'; }
    else { msg = 'Đừng lo — xem lại giải thích rồi luyện lại từng chương một.'; }
    if (pct < 65) { color2 = '#ff9a6b'; }
    if (pct >= 85) { color1 = '#12855b'; color2 = '#3ad192'; }

    var chapterRows = r.byChapter.map(function (c) {
      var p = c.total ? Math.round((c.correct / c.total) * 100) : 0;
      return '<div style="padding:8px 0;border-bottom:1px dashed var(--border)">' +
        '<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:5px">' +
          '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:10px">' + ui.esc(ui.chapterShort(c.name)) + '</span>' +
          '<span class="muted" style="font-variant-numeric:tabular-nums">' + c.correct + '/' + c.total + '</span>' +
        '</div>' +
        '<div class="meter" style="height:5px"><span style="width:' + p + '%"></span></div>' +
      '</div>';
    }).join('');

    var reviewItems = r.items.map(function (it) {
      var correctOpt = it.options.filter(function (o) { return o.k === it.answer; })[0];
      var pickedOpt = it.options.filter(function (o) { return o.k === it.picked; })[0];
      var opts = it.options.map(function (o) {
        var cls = '';
        if (o.k === it.answer) cls = ' correct';
        else if (o.k === it.picked) cls = ' wrong';
        return '<div class="rv-opt' + cls + '"><b>' + o.k + '.</b><span>' + ui.esc(o.t) + '</span></div>';
      }).join('');
      return '<details class="review-item">' +
        '<summary><span class="rv-num">' + it.num + '</span><span class="rv-text">' + ui.esc(it.text) + '</span>' +
          '<span class="small muted" style="white-space:nowrap">' + (it.picked ? 'Bạn chọn ' + it.picked : 'Bỏ trống') + '</span></summary>' +
        '<div class="review-body">' +
          '<div class="rv-opts">' + opts + '</div>' +
          (it.explain ? '<div class="rv-note">' + ui.esc(it.explain) + '</div>' : '') +
        '</div>' +
      '</details>';
    }).join('');

    var protectedIds = r.items.map(function (x) { return x.id; });

    rootEl.innerHTML = '' +
      '<div class="page" style="max-width:900px">' +
        '<div class="card result-hero">' +
          '<div class="score-ring">' +
            '<svg viewBox="0 0 120 120">' +
              '<defs><linearGradient id="gradScore" x1="0" y1="0" x2="1" y2="1">' +
                '<stop offset="0" stop-color="' + color1 + '"/><stop offset="1" stop-color="' + color2 + '"/>' +
              '</linearGradient></defs>' +
              '<circle class="ring-bg" cx="60" cy="60" r="52"/>' +
              '<circle class="ring-fg" id="score-ring" cx="60" cy="60" r="52" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/>' +
            '</svg>' +
            '<div style="text-align:center"><div class="score-num">' + pct + '<small>%</small></div><div class="score-label">' + r.correct + '/' + r.total + ' câu đúng</div></div>' +
          '</div>' +
          '<div class="result-copy">' +
            '<span class="pill">' + (ON.Home.modeLabel(r.mode)) + ' hoàn tất</span>' +
            '<h2 style="margin-top:10px">' + (pct >= 85 ? 'Xuất sắc!' : pct >= 65 ? 'Làm tốt lắm!' : 'Tiếp tục cố gắng!') + '</h2>' +
            '<p>' + msg + '</p>' +
            '<div class="result-kpis">' +
              '<div class="kpi"><strong style="color:var(--ok)">' + r.correct + '</strong><span>Câu đúng</span></div>' +
              '<div class="kpi"><strong style="color:var(--bad)">' + (r.total - r.correct) + '</strong><span>Câu sai / bỏ</span></div>' +
              '<div class="kpi"><strong>' + ui.fmtDuration(r.seconds) + '</strong><span>Thời gian</span></div>' +
              '<div class="kpi"><strong>' + (r.total ? Math.round(r.seconds / r.total) + 's' : '0s') + '</strong><span>Trung bình / câu</span></div>' +
            '</div>' +
            '<div class="result-actions">' +
              (protectedIds.length ? '<button class="btn btn-primary" data-retry-wrong>' + ui.icon('refresh') + 'Ôn lại ' + protectedIds.length + ' câu sai</button>' : '') +
              '<button class="btn btn-ghost" data-retry-all>' + ui.icon('play') + 'Làm lại</button>' +
              '<button class="btn btn-quiet" data-to-bank>Về bộ đề</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        (chapterRows ? '<div class="card" style="padding:20px;margin-top:16px"><div style="font-weight:650;font-size:14.5px;margin-bottom:6px">Kết quả theo chương</div>' + chapterRows + '</div>' : '') +

        (r.items.length ? '<div style="margin-top:26px"><div class="section-head" style="margin:0 0 6px"><div><h2 style="font-size:18px">Câu cần xem lại</h2><p>Bấm vào từng câu để xem đáp án và giải thích.</p></div></div>' +
          '<div class="review-list">' + reviewItems + '</div></div>' :
          '<div class="card empty" style="margin-top:16px"><div style="font-size:36px;margin-bottom:8px">🎉</div><div style="font-weight:650;color:var(--text)">Không có câu sai!</div><div class="small">Toàn bộ ' + r.total + ' câu đều chính xác.</div></div>') +
      '</div>';

    // hoạt ảnh vòng điểm
    setTimeout(function () {
      var ring = document.getElementById('score-ring');
      if (ring) ring.style.strokeDashoffset = offset.toFixed(1);
    }, 60);

    rootEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-retry-wrong]')) {
        startWithIds(bank, protectedIds, 'practice');
      } else if (e.target.closest('[data-retry-all]')) {
        setup(bank, r.mode === 'exam' ? 'exam' : 'practice');
      } else if (e.target.closest('[data-to-bank]')) {
        location.hash = '#/bank/' + bank.id;
      }
    });
  }

  ON.Quiz = {
    setup: setup,
    start: start,
    startWithIds: startWithIds,
    mount: mount,
    renderResult: renderResult,
    leave: leave,
    persist: saveProgress,
    lastResult: function () { return lastResult; }
  };
})(window);
