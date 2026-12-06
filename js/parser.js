/*
 * Bộ phân tích văn bản -> câu hỏi trắc nghiệm.
 * Chấp nhận nhiều định dạng ngân hàng câu hỏi tiếng Việt / tiếng Anh:
 *   Câu 1. Nội dung               1. Nội dung             Question 1: ...
 *   A. ...  B. ...  C. ...  D. ...
 *   Đáp án: C. Ghi chú: ...        Answer: C
 *   (hoặc bảng đáp án ở cuối: "1.C 2.D 3.A ...")
 *   Chương 2. Tên chương / PHẦN II. THÔNG HIỂU -> dùng làm bộ lọc.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ON = Object.assign(root.ON || {}, { Parser: factory() });
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LETTERS = 'ABCDEFGH';

  function stripDiacritics(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  }

  function normText(s) {
    return String(s == null ? '' : s)
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h.toString(36);
  }

  var FOOTER_RE = [
    /^ngân hàng câu hỏi.*trang\s*\d+/i,
    /^ngan hang cau hoi.*trang\s*\d+/i,
    /^trang\s*\d+\s*(\/|trên)\s*\d+$/i,
    /^page\s*\d+(\s*(of|\/)\s*\d+)?$/i,
    /^[-_=–—\s.]{4,}$/,
    /^===+\s*page\s*===+$/i
  ];

  function isNoise(line) {
    return FOOTER_RE.some(function (re) { return re.test(line); });
  }

  // Tách một dòng chứa nhiều phương án: "A. một B. hai C. ba D. bốn"
  function splitInlineOptions(line) {
    var re = /(?:^|\s)([A-H])\s*[.)\]:]\s+/g, ms = [], m;
    while ((m = re.exec(line))) {
      ms.push({ key: m[1], start: m.index + (/^\s/.test(m[0]) ? 1 : 0), end: re.lastIndex });
    }
    if (ms.length < 2) return null;
    var startIdx = LETTERS.indexOf(ms[0].key);
    if (startIdx < 0) return null;
    for (var i = 0; i < ms.length; i++) {
      if (ms[i].key !== LETTERS[startIdx + i]) return null;
    }
    var parts = [];
    for (var j = 0; j < ms.length; j++) {
      parts.push({
        key: ms[j].key,
        text: line.slice(ms[j].end, j + 1 < ms.length ? ms[j + 1].start : line.length).trim()
      });
    }
    return parts;
  }

  function detectLevel(line) {
    var t = stripDiacritics(line).toLowerCase();
    if (/van\s*dung\s*cao/.test(t)) return 'Vận dụng cao';
    if (/thong\s*hieu/.test(t)) return 'Thông hiểu';
    if (/nhan\s*biet/.test(t)) return 'Nhận biết';
    if (/van\s*dung/.test(t)) return 'Vận dụng';
    return '';
  }

  // Chỉ coi là dòng tiêu đề khi thật sự giống tiêu đề (tránh nhầm với câu văn
  // bắt đầu bằng "phần", "bài", "mức"...).
  function headerInfo(line) {
    var lv = detectLevel(line);
    var numbered = /^(phần|phan|part|section|mức|muc|bậc|bac|level)\s*([IVXLCDM]+|\d+)?\s*[.:\-–)]/i.test(line);
    var numbered2 = /^(bài|bai|unit|chương|chuong|chapter|chủ đề|chu de|topic)\s*(\d+|[IVXLCDM]+)\b/i.test(line);
    var upper = /^[A-ZÀ-ỸĐ0-9\s.,;–\-–()%/:'"]+$/.test(line) && line === line.toUpperCase();
    var isHeader = false;
    if (numbered || numbered2) isHeader = true;
    else if (upper && lv && line.length < 170) isHeader = true;
    else if (/^(ghi chú|ghi chu|note)\b/i.test(line) && lv) isHeader = true;
    else if (lv && /(bậc|mức|level|bloom)/i.test(line) && line.length < 140) isHeader = true;
    return { isHeader: isHeader, level: lv };
  }

  function parse(raw) {
    var text = String(raw || '').replace(/\r\n?/g, '\n').replace(/\u2028/g, '\n');
    var rawLines = text.split('\n');

    var questions = [];
    var warnings = [];
    var answerKey = {};
    var keyMode = false;

    var chapterLabel = '', chapterNum = null, level = '';
    var cur = null;
    var expectedNum = 1;

    function finalize() {
      if (!cur) return;
      var q = cur;
      cur = null;
      q.text = normText(q.text);
      q.explain = normText(q.explain);
      if (!q.text && !q.options.length) return;
      if (!q.text) {
        warnings.push('Câu ' + (q.num || '?') + ': thiếu nội dung câu hỏi.');
      }
      q.options = q.options.map(function (o) { return { k: o.k, t: normText(o.t) }; })
        .filter(function (o) { return o.t.length > 0; });
      if (q.options.length < 2) {
        warnings.push('Bỏ qua câu ' + (q.num || '?') + ': không tìm thấy đủ phương án A/B/C/D.');
        return;
      }
      var keys = q.options.map(function (o) { return o.k; });
      if (q.answer && keys.indexOf(q.answer) < 0) {
        warnings.push('Câu ' + (q.num || '?') + ': đáp án "' + q.answer + '" không nằm trong các phương án.');
        q.answer = null;
      }
      q.id = hash(q.text.toLowerCase() + '|' + q.options.map(function (o) { return o.t; }).join('|'));
      delete q.marked;
      questions.push(q);
    }

    function startQuestion(num, rest) {
      finalize();
      var q = {
        num: num,
        text: rest || '',
        options: [],
        answer: null,
        explain: '',
        chapter: chapterLabel,
        chapterNum: chapterNum,
        level: level
      };
      cur = q;
      expectedNum = (num || 0) + 1;
    }

    for (var i = 0; i < rawLines.length; i++) {
      var line = rawLines[i].trim();
      if (!line) continue;
      if (isNoise(line)) continue;

      // ---- Bảng đáp án ở cuối tài liệu ----
      var keyPairs = [];
      var kre = /(?:^|[\s,;|])(\d{1,3})\s*[.):\-–]\s*([A-H])(?![A-Za-zÀ-ỹ])/g, km;
      while ((km = kre.exec(line))) keyPairs.push([parseInt(km[1], 10), km[2]]);
      var isKeyHeader = /^(bảng\s*tổng\s*hợp\s*)?(đáp\s*án|dap\s*an)(\s*(các\s*)?câu)?\s*[:.]?\s*$/i.test(line);
      if (isKeyHeader && keyPairs.length === 0) { keyMode = true; continue; }
      if (keyPairs.length >= 3 || (keyMode && keyPairs.length >= 1)) {
        keyPairs.forEach(function (p) {
          if (!answerKey[p[0]]) answerKey[p[0]] = p[1];
        });
        continue;
      }

      // ---- Dấu * / (đúng) đánh dấu phương án đúng ----
      var marked = false;
      var cleaned = line;
      var mLead = cleaned.match(/^[*•+]\s*(?=[A-H]\s*[.)])/);
      if (mLead) { cleaned = cleaned.slice(mLead[0].length); marked = true; }
      if (/\s*[*•]\s*$/.test(cleaned) || /\((đúng|dung|correct)\)\s*$/i.test(cleaned)) {
        cleaned = cleaned.replace(/\s*[*•]\s*$/, '').replace(/\s*\((đúng|dung|correct)\)\s*$/i, '');
        marked = true;
      }

      // ---- Tiêu đề chương / mức độ ----
      var cm = cleaned.match(/^(?:chương|chuong|chapter)\s+(\d+)\s*[.:\-–)]*\s*(.*)$/i);
      if (cm && (cm[1].length <= 3)) {
        finalize();
        chapterNum = parseInt(cm[1], 10);
        var title = normText(cm[2]);
        chapterLabel = 'Chương ' + chapterNum + (title ? '. ' + title : '');
        continue;
      }
      if (cleaned.length < 200) {
        var hi = headerInfo(cleaned);
        if (hi.isHeader) {
          finalize();
          if (hi.level) level = hi.level;
          continue;
        }
      }

      // ---- Câu hỏi mới ----
      var qm = cleaned.match(/^(?:câu\s*(?:hỏi)?|cau\s*hoi|question|quest|q)\s*[.:]?\s*(\d{1,3})\s*[.):\-–]?\s*(.*)$/i);
      var numeric = null;
      if (!qm) {
        var nm = cleaned.match(/^(\d{1,3})\s*[.)]\s+(.*)$/);
        if (nm) {
          var n = parseInt(nm[1], 10);
          var hasAnswer = cur && cur.answer;
          var hasManyOptions = cur && cur.options.length >= 3;
          // Chỉ coi là câu hỏi mới nếu đúng số thứ tự kế tiếp và câu hiện tại đã "đủ"
          if (!cur || hasAnswer || hasManyOptions || n === expectedNum) numeric = nm;
        }
      }
      if (qm) {
        startQuestion(parseInt(qm[1], 10), qm[2]);
        continue;
      }
      if (numeric) {
        startQuestion(parseInt(numeric[1], 10), numeric[2]);
        continue;
      }

      // ---- Phương án ----
      var inline = splitInlineOptions(cleaned);
      if (inline && cur) {
        inline.forEach(function (p) {
          cur.options.push({ k: p.key, t: p.text });
          if (marked) cur.answer = p.key;
        });
        continue;
      }
      var om = cleaned.match(/^([A-H])\s*[.)\]:]\s+(.*)$/) || cleaned.match(/^([A-H])\s*[.)\]:]\s*$/);
      if (om && cur) {
        cur.options.push({ k: om[1], t: om[2] || '' });
        if (marked) cur.answer = om[1];
        continue;
      }

      // ---- Dòng đáp án ----
      var am = cleaned.match(/^(?:đáp\s*án(?:\s*đúng)?|dap\s*an|answer(?:\s*key)?|correct\s*answer|ans|key)\s*[:.\-–]?\s*(.*)$/i);
      if (am && cur) {
        var rest = am[1] || '';
        var letter = rest.match(/^([A-H])(?![A-Za-zÀ-ỹ])/) || rest.match(/\b([A-H])\b/);
        if (!letter) {
          var nmr = rest.match(/\b([1-8])\b/);
          if (nmr) letter = [null, LETTERS[parseInt(nmr[1], 10) - 1]];
        }
        if (letter) cur.answer = letter[1];
        var note = rest.replace(/^([A-H])(?![A-Za-zÀ-ỹ])\s*[.):\-–]?\s*/, '').trim();
        var noteSplit = note.split(/\b(?:ghi\s*chú|giải\s*thích|lời\s*giải|hướng\s*dẫn|vì\s*sao|explanation|note)\s*[:.\-–]\s*/i);
        if (noteSplit.length > 1) {
          if (noteSplit[0].trim()) cur.explain = (cur.explain ? cur.explain + ' ' : '') + noteSplit[0].trim();
          cur.explain = (cur.explain ? cur.explain + ' ' : '') + noteSplit.slice(1).join(' ').trim();
        } else {
          cur.explain = (cur.explain ? cur.explain + ' ' : '') + note;
        }
        continue;
      }

      // ---- Dòng giải thích riêng ----
      var em = cleaned.match(/^(?:ghi\s*chú|giải\s*thích|lời\s*giải|hướng\s*dẫn|vì\s*sao|explanation|note)\s*[:.\-–]\s*(.*)$/i);
      if (em && cur) {
        cur.explain = (cur.explain ? cur.explain + ' ' : '') + em[1];
        continue;
      }

      // ---- Dòng nối tiếp ----
      if (cur) {
        if (cur.answer) cur.explain = (cur.explain ? cur.explain + ' ' : '') + cleaned;
        else if (cur.options.length) {
          cur.options[cur.options.length - 1].t += ' ' + cleaned;
        } else {
          cur.text = (cur.text ? cur.text + ' ' : '') + cleaned;
        }
      } else if (!chapterLabel && !level && cleaned.length < 120) {
        // bỏ qua phần mở đầu tài liệu
      }
    }
    finalize();

    // Áp bảng đáp án (cho file không có đáp án ngay dưới câu hỏi)
    var filled = 0;
    questions.forEach(function (q) {
      if (!q.answer && answerKey[q.num] && q.options.some(function (o) { return o.k === answerKey[q.num]; })) {
        q.answer = answerKey[q.num];
        filled++;
      }
    });
    if (filled) warnings.push('Đã điền ' + filled + ' đáp án từ bảng đáp án ở cuối tài liệu.');

    // Đánh số lại + gắn tên chương gọn cho câu chưa có
    var missing = 0;
    questions.forEach(function (q, idx) {
      if (!q.num) q.num = idx + 1;
      if (!q.answer) missing++;
    });
    if (missing) warnings.push(missing + ' câu chưa xác định được đáp án đúng — bạn có thể bổ sung trong mục "Xem câu hỏi".');

    // Khử câu trùng
    var seen = {}, unique = [];
    questions.forEach(function (q) {
      if (seen[q.id]) return;
      seen[q.id] = true;
      unique.push(q);
    });
    if (unique.length !== questions.length) {
      warnings.push('Đã bỏ ' + (questions.length - unique.length) + ' câu trùng lặp.');
    }

    // Thống kê
    var chapters = [], levels = [];
    unique.forEach(function (q) {
      var c = q.chapter || 'Khác';
      if (chapters.indexOf(c) < 0) chapters.push(c);
      if (q.level && levels.indexOf(q.level) < 0) levels.push(q.level);
    });

    // Không tìm được câu nào: thay danh sách cảnh báo chi tiết bằng một gợi ý dễ hiểu
    if (!unique.length) {
      warnings = ['Tài liệu này có vẻ không phải dạng trắc nghiệm: không tìm thấy câu hỏi kèm các phương án A/B/C/D. ' +
        'Nếu là đề tự luận hoặc PDF scan, bạn cần chuyển sang văn bản/OCR trước, hoặc dán tay theo mẫu bên cạnh.'];
    }

    return {
      questions: unique,
      warnings: warnings,
      chapters: chapters,
      levels: levels,
      total: unique.length,
      withAnswer: unique.length - unique.filter(function (q) { return !q.answer; }).length
    };
  }

  return { parse: parse, hash: hash, normText: normText, stripDiacritics: stripDiacritics };
});
