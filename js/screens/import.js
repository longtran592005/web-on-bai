/* Nhập tài liệu: PDF, DOCX, TXT, MD, JSON hoặc dán văn bản. */
(function (root) {
  'use strict';
  var ON = root.ON;
  var ui = ON.ui, Store = ON.Store;

  var state = { fileName: '', parsed: null, raw: '', busy: false, onlyWithAnswer: false, autoName: '' };

  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) { e.preventDefault(); });

  function render(rootEl) {
    state = { fileName: '', parsed: null, raw: '', busy: false, onlyWithAnswer: false, autoName: '' };

    rootEl.innerHTML = '' +
      '<div class="page" style="max-width:1080px">' +
        '<div class="bank-head">' +
          '<div>' +
            '<span class="pill">' + ui.icon('upload') + 'Nhập tài liệu</span>' +
            '<h1 style="margin-top:14px">Tạo bộ đề từ tài liệu của bạn</h1>' +
            '<p class="muted" style="max-width:62ch;margin-top:6px">Web đọc nội dung và tự tách câu hỏi, phương án, đáp án, ghi chú giải thích. Tất cả xử lý ngay trong trình duyệt — tệp không bị tải lên máy chủ nào.</p>' +
          '</div>' +
        '</div>' +

        '<div class="import-layout">' +
          '<div>' +
            '<div class="card" style="padding:20px">' +
              '<div class="dropzone" id="dz">' +
                '<div class="dz-icon">' + ui.icon('upload') + '</div>' +
                '<h3>Kéo tệp vào đây hoặc bấm để chọn</h3>' +
                '<p>Nên dùng tệp có đáp án ở ngay dưới mỗi câu hoặc bảng đáp án ở cuối.</p>' +
                '<div class="formats"><span class="fmt">PDF</span><span class="fmt">DOCX</span><span class="fmt">TXT</span><span class="fmt">MD</span><span class="fmt">JSON</span></div>' +
              '</div>' +
              '<input type="file" id="file-input" accept=".pdf,.docx,.txt,.md,.json,.csv,application/pdf" hidden />' +
              '<div id="file-slot"></div>' +
              '<div id="parse-status"></div>' +
              '<div class="field" style="margin-top:16px;margin-bottom:0">' +
                '<label for="bank-name">Tên bộ đề</label>' +
                '<input class="input" id="bank-name" placeholder="Ví dụ: Mạng không dây — Chương 1–3" autocomplete="off" />' +
              '</div>' +
            '</div>' +

            '<details class="card" style="padding:16px 18px;margin-top:14px">' +
              '<summary style="cursor:pointer;font-weight:600;font-size:14px">Hoặc dán trực tiếp văn bản</summary>' +
              '<div class="field" style="margin:14px 0 0">' +
                '<textarea class="textarea" id="paste-area" placeholder="Câu 1. Nội dung câu hỏi&#10;A. Phương án A&#10;B. Phương án B&#10;C. Phương án C&#10;D. Phương án D&#10;Đáp án: C. Ghi chú: ..."></textarea>' +
              '</div>' +
              '<button class="btn btn-soft btn-sm" id="btn-parse-paste" style="margin-top:10px">' + ui.icon('sparkles') + 'Phân tích văn bản</button>' +
            '</details>' +
          '</div>' +

          '<div>' +
            '<div id="preview"></div>' +
            '<div class="card" style="padding:18px;margin-top:14px">' +
              '<div style="font-weight:650;font-size:14px;margin-bottom:10px;display:flex;align-items:center;gap:8px">' + ui.icon('info') + 'Định dạng được nhận dạng</div>' +
              '<div class="help-steps">' +
                '<details><summary>Mẫu chuẩn (khuyên dùng)</summary>' +
                  '<pre>Câu 1. Thủ đô của Việt Nam là?\nA. Huế\nB. Hà Nội\nC. Đà Nẵng\nD. Hải Phòng\nĐáp án: B. Ghi chú: Hà Nội là thủ đô.\n\nCâu 2. ...</pre>' +
                  '<p class="small muted" style="margin-top:8px">Có thể dùng <b>Question 1:</b>, phương án <b>A)</b> / <b>A.</b>, đáp án <b>Answer: B</b>, giải thích <b>Giải thích:</b>. Dòng <b>Chương 1. ...</b> và <b>PHẦN II. THÔNG HIỂU</b> được dùng làm bộ lọc.</p>' +
                '</details>' +
                '<details><summary>Bảng đáp án ở cuối tài liệu</summary>' +
                  '<pre>... câu hỏi và phương án ...\n\nBẢNG ĐÁP ÁN\n1.C 2.D 3.A 4.B</pre>' +
                  '<p class="small muted" style="margin-top:8px">Nếu mỗi câu không có dòng “Đáp án”, web sẽ tìm bảng đáp án cuối tài liệu và ghép theo số câu.</p>' +
                '</details>' +
                '<details><summary>Tệp JSON</summary>' +
                  '<p class="small muted">Nhận tệp sao lưu của web này, hoặc mảng câu hỏi dạng <code>[{ "text": "...", "options": ["..."], "answer": "B" }]</code>.</p>' +
                '</details>' +
                '<details><summary>Tệp scan / ảnh thì sao?</summary>' +
                  '<p class="small muted">PDF chỉ chứa ảnh chụp cần OCR trước (ví dụ bằng Google Drive hoặc Adobe). Web chỉ đọc được lớp văn bản của PDF.</p>' +
                '</details>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var dz = rootEl.querySelector('#dz');
    var input = rootEl.querySelector('#file-input');

    dz.addEventListener('click', function () { input.click(); });
    dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('drag'); });
    dz.addEventListener('dragleave', function () { dz.classList.remove('drag'); });
    dz.addEventListener('drop', function (e) {
      e.preventDefault(); dz.classList.remove('drag');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0], rootEl);
    });
    input.addEventListener('change', function () {
      if (input.files && input.files[0]) handleFile(input.files[0], rootEl);
      input.value = '';
    });

    rootEl.querySelector('#btn-parse-paste').addEventListener('click', function () {
      var txt = rootEl.querySelector('#paste-area').value;
      if (!txt.trim()) { ui.toast('Chưa có nội dung để phân tích.', 'bad'); return; }
      state.fileName = 'Văn bản dán tay';
      if (!rootEl.querySelector('#bank-name').value.trim()) {
        rootEl.querySelector('#bank-name').value = 'Bộ đề dán tay';
      }
      setFileRow(rootEl, 'Văn bản dán tay', txt.length + ' ký tự');
      parseAndPreview(txt, rootEl);
    });
  }

  function setStatus(rootEl, html) {
    rootEl.querySelector('#parse-status').innerHTML = html || '';
  }

  function setFileRow(rootEl, name, meta, withProgress) {
    rootEl.querySelector('#file-slot').innerHTML = '' +
      '<div class="file-row" style="margin-top:14px">' +
        ui.icon('file') +
        '<span class="fr-name">' + ui.esc(name) + '</span>' +
        '<span class="fr-meta">' + ui.esc(meta || '') + '</span>' +
      '</div>' +
      (withProgress ? '<div class="progress-line"><span id="file-progress" style="width:4%"></span></div>' : '');
  }

  function setProgress(rootEl, pct) {
    var p = rootEl.querySelector('#file-progress');
    if (p) p.style.width = Math.max(4, Math.min(100, pct)) + '%';
  }

  function handleFile(file, rootEl) {
    if (state.busy) return;
    var name = file.name || 'tệp';
    var ext = (name.split('.').pop() || '').toLowerCase();
    state.fileName = name;

    // xoá kết quả của tệp trước để tránh nhầm lẫn
    state.parsed = null;
    state.raw = '';
    rootEl.querySelector('#preview').innerHTML = '';

    var nameInput = rootEl.querySelector('#bank-name');
    if (!nameInput.value.trim() || nameInput.value === state.autoName) {
      state.autoName = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      nameInput.value = state.autoName;
    }

    if (ext === 'json') {
      readText(file).then(function (text) {
        setFileRow(rootEl, name, (file.size / 1024).toFixed(0) + ' KB');
        handleJson(text, name, rootEl);
      }).catch(function (err) { fail(rootEl, err); });
      return;
    }

    if (['pdf', 'docx'].indexOf(ext) < 0 && !/^text\//.test(file.type || '')) {
      if (['doc', 'docm', 'rtf', 'odt', 'pptx', 'xlsx'].indexOf(ext) >= 0) {
        ui.toast('Định dạng .' + ext + ' chưa hỗ trợ. Hãy lưu lại thành .docx, .pdf hoặc .txt.', 'bad', 5000);
      } else {
        ui.toast('Chưa hỗ trợ định dạng .' + ext + '.', 'bad');
      }
      return;
    }

    state.busy = true;
    setFileRow(rootEl, name, (file.size / 1024).toFixed(0) + ' KB', true);
    setStatus(rootEl, '<p class="small muted" style="margin-top:10px">' + ui.icon('clock') + ' Đang đọc tệp…</p>');

    var job;
    if (ext === 'pdf') job = readPdf(file, function (pct) { setProgress(rootEl, pct); });
    else if (ext === 'docx') job = readDocx(file);
    else job = readText(file);

    job.then(function (text) {
      state.busy = false;
      setProgress(rootEl, 100);
      if (!text || text.replace(/\s/g, '').length < 40) {
        setStatus(rootEl, '<div class="warn-item bad" style="margin-top:12px">Không trích được chữ từ tệp này. Nếu là PDF scan/ảnh, bạn cần OCR trước.</div>');
        return;
      }
      if (ext === 'pdf' && text.replace(/\s/g, '').length < 200) {
        ui.toast('Tệp PDF có rất ít chữ — có thể là bản scan.', 'bad', 5000);
      }
      parseAndPreview(text, rootEl);
    }).catch(function (err) {
      state.busy = false;
      fail(rootEl, err);
    });
  }

  function fail(rootEl, err) {
    console.error(err);
    setStatus(rootEl, '<div class="warn-item bad" style="margin-top:12px">Không đọc được tệp: ' + ui.esc(err && err.message ? err.message : 'lỗi không xác định') + '</div>');
    ui.toast('Đọc tệp thất bại.', 'bad');
  }

  /* ---------- đọc tệp ---------- */

  function readText(file) {
    return file.arrayBuffer().then(function (buf) { return decodeText(buf); });
  }

  function decodeText(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { /* thử bảng mã khác */ }
    try { return new TextDecoder('windows-1258').decode(buf); } catch (e) { /* ignore */ }
    try { return new TextDecoder('windows-1252').decode(buf); } catch (e) { /* ignore */ }
    return new TextDecoder('utf-8').decode(buf);
  }

  function readDocx(file) {
    if (!root.mammoth) return Promise.reject(new Error('Thiếu thư viện đọc DOCX.'));
    return file.arrayBuffer().then(function (buf) {
      return root.mammoth.extractRawText({ arrayBuffer: buf }).then(function (r) { return r.value || ''; });
    });
  }

  function readPdf(file, onProgress) {
    if (!root.pdfjsLib) return Promise.reject(new Error('Thiếu thư viện đọc PDF.'));
    return file.arrayBuffer().then(function (buf) {
      var task = root.pdfjsLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true });
      return task.promise.then(function (pdf) {
        var pages = [];
        var chain = Promise.resolve();
        for (var i = 1; i <= pdf.numPages; i++) {
          (function (pageNo) {
            chain = chain.then(function () {
              return pdf.getPage(pageNo).then(function (page) { return page.getTextContent(); })
                .then(function (tc) {
                  pages.push(itemsToText(tc.items));
                  if (onProgress) onProgress((pageNo / pdf.numPages) * 100);
                });
            });
          })(i);
        }
        return chain.then(function () { return pages.join('\n\n'); });
      });
    });
  }

  // Ghép các mẩu chữ của pdf.js thành dòng theo toạ độ
  function itemsToText(items) {
    var lines = [];
    items.forEach(function (it) {
      if (!it.str) return;
      var y = it.transform ? Math.round(it.transform[5]) : 0;
      var x = it.transform ? it.transform[4] : 0;
      var line = null;
      for (var i = 0; i < lines.length; i++) {
        if (Math.abs(lines[i].y - y) <= 2.2) { line = lines[i]; break; }
      }
      if (!line) { line = { y: y, parts: [] }; lines.push(line); }
      line.parts.push({ x: x, w: it.width || 0, s: it.str });
    });
    lines.sort(function (a, b) { return b.y - a.y; });
    return lines.map(function (ln) {
      ln.parts.sort(function (a, b) { return a.x - b.x; });
      var out = '';
      var prevEnd = null;
      ln.parts.forEach(function (p) {
        if (prevEnd != null && p.x - prevEnd > 1.2) out += ' ';
        out += p.s;
        prevEnd = p.x + p.w;
      });
      return out;
    }).join('\n');
  }

  /* ---------- phân tích ---------- */

  function parseAndPreview(text, rootEl) {
    state.raw = text;
    setStatus(rootEl, '');
    var res;
    try {
      res = ON.Parser.parse(text);
    } catch (e) {
      fail(rootEl, e);
      return;
    }
    state.parsed = res;
    renderPreview(rootEl);
  }

  function handleJson(text, name, rootEl) {
    var data;
    try { data = JSON.parse(text); } catch (e) {
      fail(rootEl, new Error('Tệp JSON không hợp lệ.'));
      return;
    }

    if (data && Array.isArray(data.banks)) {
      var qCount = data.banks.reduce(function (n, b) { return n + ((b.questions || []).length); }, 0);
      var m = ui.modal({
        title: 'Đây là tệp sao lưu',
        subtitle: data.banks.length + ' bộ đề • ' + qCount + ' câu hỏi',
        body: '<p style="font-size:14px;color:var(--text-2)">Bạn muốn nhập toàn bộ ngân hàng và tiến độ học từ tệp sao lưu này?</p>' +
          '<div class="warn-item" style="margin-top:12px">Bộ đề trùng mã sẽ được thay thế bằng nội dung trong tệp.</div>',
        footer: '<button class="btn btn-ghost" data-close>Huỷ</button><button class="btn btn-primary" data-import-all>Nhập tất cả</button>'
      });
      m.el.addEventListener('click', function (e) {
        if (!e.target.closest('[data-import-all]')) return;
        try {
          Store.importAll(data, 'merge');
          m.close();
          ui.toast('Đã nhập ' + data.banks.length + ' bộ đề.', 'ok');
          location.hash = '#/';
        } catch (err) { fail(rootEl, err); }
      });
      return;
    }

    var list = Array.isArray(data) ? data : (data && Array.isArray(data.questions) ? data.questions : null);
    if (!list) {
      fail(rootEl, new Error('JSON không chứa danh sách câu hỏi.'));
      return;
    }
    var qs = list.map(function (item, i) {
      var opts = item.options || item.answers || item.choices || [];
      opts = opts.map(function (o, j) {
        if (typeof o === 'string') return { k: 'ABCDEFGH'[j], t: o };
        return { k: o.k || o.key || o.label || 'ABCDEFGH'[j], t: o.t || o.text || o.content || '' };
      });
      var ans = item.answer || item.correct || item.correctAnswer || null;
      if (typeof ans === 'number') ans = 'ABCDEFGH'[ans];
      if (typeof ans === 'string' && ans.length > 1) {
        var found = opts.filter(function (o) { return o.t === ans; })[0];
        ans = found ? found.k : ans.trim().charAt(0).toUpperCase();
      }
      return {
        num: item.num || i + 1,
        text: item.text || item.question || item.content || '',
        options: opts,
        answer: ans ? String(ans).toUpperCase().charAt(0) : null,
        explain: item.explain || item.explanation || item.note || '',
        chapter: item.chapter || '',
        level: item.level || ''
      };
    }).filter(function (q) { return q.text && q.options.length >= 2; });

    var bankName = (data && data.name) || name.replace(/\.json$/i, '');
    var nameInput = rootEl.querySelector('#bank-name');
    if (!nameInput.value.trim()) nameInput.value = bankName;

    state.parsed = {
      questions: qs.map(function (q, i) {
        q.id = ON.Parser.hash((q.text + '|' + q.options.map(function (o) { return o.t; }).join('|')).toLowerCase());
        return q;
      }),
      warnings: [],
      chapters: unique(qs.map(function (q) { return q.chapter || 'Khác'; })),
      levels: unique(qs.map(function (q) { return q.level; }).filter(Boolean)),
      total: qs.length,
      withAnswer: qs.filter(function (q) { return q.answer; }).length
    };
    setFileRow(rootEl, name, (text.length / 1024).toFixed(0) + ' KB');
    renderPreview(rootEl);
  }

  function unique(arr) {
    var out = [];
    arr.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out;
  }

  function renderPreview(rootEl) {
    var res = state.parsed;
    var box = rootEl.querySelector('#preview');
    if (!res) { box.innerHTML = ''; return; }

    var usable = res.questions.filter(function (q) { return q.answer; });
    var missing = res.questions.length - usable.length;
    var canImport = res.total > 0;

    var sample = res.questions.slice(0, 4).map(function (q) {
      var correct = q.options.filter(function (o) { return o.k === q.answer; })[0];
      return '<div class="preview-q">' +
        '<div class="pq-q">Câu ' + q.num + '. ' + ui.esc(q.text) + '</div>' +
        (q.chapter ? '<div class="small muted" style="margin-bottom:3px">' + ui.esc(ui.chapterShort(q.chapter)) + (q.level ? ' • ' + ui.esc(q.level) : '') + '</div>' : '') +
        (correct ? '<div class="pq-a">✓ ' + ui.esc(correct.k) + '. ' + ui.esc(correct.t) + '</div>'
                 : '<div class="pq-a bad">Chưa xác định đáp án đúng</div>') +
      '</div>';
    }).join('');

    box.innerHTML = '' +
      '<div class="card" style="padding:18px">' +
        '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">' +
          '<div style="font-weight:650;font-size:15px;flex:1">Kết quả phân tích</div>' +
          (canImport ? '<span class="pill plain">' + res.total + ' câu</span>' : '') +
        '</div>' +
        (canImport ? '' :
          '<div class="empty" style="padding:16px 0 4px">' +
            '<div style="margin-bottom:10px">' + ui.icon('info') + '</div>' +
            'Chưa nhận dạng được câu hỏi nào.' +
          '</div>') +
        (canImport ? '' +
          '<div class="stat-grid" style="grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px">' +
            '<div class="stat-box" style="padding:12px;border:1px solid var(--border);border-radius:12px"><strong style="font-size:20px">' + res.total + '</strong><span>Câu hỏi</span></div>' +
            '<div class="stat-box" style="padding:12px;border:1px solid var(--border);border-radius:12px"><strong style="font-size:20px;color:' + (missing ? 'var(--bad)' : 'var(--ok)') + '">' + res.withAnswer + '</strong><span>Có đáp án</span></div>' +
            '<div class="stat-box" style="padding:12px;border:1px solid var(--border);border-radius:12px"><strong style="font-size:20px">' + res.chapters.length + '</strong><span>Chương / phần</span></div>' +
          '</div>' : '') +
        (res.warnings.length ? '<div class="warn-list">' + res.warnings.map(function (w) { return '<div class="warn-item">' + ui.esc(w) + '</div>'; }).join('') + '</div>' : '') +
        (canImport ? '<div class="preview-box"><div class="preview-head"><span class="ph-stat">Xem trước ' + Math.min(4, res.total) + ' câu đầu</span><span class="muted small">' + (res.levels.length ? res.levels.join(' · ') : '') + '</span></div><div class="preview-list">' + sample + '</div></div>' : '') +
        (missing && canImport ? '<label class="switch-row" style="margin-top:8px"><span><span class="sr-text">Chỉ nhập câu đã có đáp án</span><span class="sr-desc">Bỏ qua ' + missing + ' câu chưa rõ đáp án</span></span><span class="switch"><input type="checkbox" id="only-answered" ' + (state.onlyWithAnswer ? 'checked' : '') + '><span></span></span></label>' : '') +
        (canImport ? '<div style="display:flex;gap:10px;margin-top:14px;align-items:center">' +
          '<button class="btn btn-primary" id="btn-save" style="flex:1">' + ui.icon('check') + 'Lưu bộ đề</button>' +
          '<button class="btn btn-quiet" id="btn-reparse" title="Phân tích lại">' + ui.icon('refresh') + '</button>' +
        '</div>' : '') +
      '</div>';

    var onlyCb = box.querySelector('#only-answered');
    if (onlyCb) onlyCb.addEventListener('change', function () { state.onlyWithAnswer = onlyCb.checked; });

    var saveBtn = box.querySelector('#btn-save');
    if (saveBtn) saveBtn.addEventListener('click', function () { save(rootEl); });

    var reparse = box.querySelector('#btn-reparse');
    if (reparse) reparse.addEventListener('click', function () { if (state.raw) parseAndPreview(state.raw, rootEl); });
  }

  function save(rootEl) {
    var res = state.parsed;
    if (!res || !res.questions.length) return;
    var name = rootEl.querySelector('#bank-name').value.trim() || state.fileName || 'Bộ đề mới';
    var qs = res.questions.map(function (q) { return q; });
    if (state.onlyWithAnswer) qs = qs.filter(function (q) { return q.answer; });
    if (!qs.length) { ui.toast('Không còn câu nào để nhập.', 'bad'); return; }

    var bank = Store.createBank({ name: name, questions: qs, source: state.fileName });
    ui.toast('Đã tạo bộ đề “' + bank.name + '” với ' + qs.length + ' câu.', 'ok');
    state.parsed = null;
    location.hash = '#/bank/' + bank.id;
  }

  ON.Import = { render: render };
})(window);
