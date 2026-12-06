/*
 * Lưu trữ: ngân hàng câu hỏi, tiến độ học (lặp theo lịch), phiên làm bài, thống kê.
 * Dữ liệu nằm trong localStorage — không cần máy chủ, không rời khỏi máy bạn.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ON = Object.assign(root.ON || {}, { Store: factory() });
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var win = typeof self !== 'undefined' ? self : this;
  var KEY = 'ontap.v2';
  var DAY = 86400000;
  var INTERVALS = [1, 1, 3, 7, 16, 35]; // khoảng cách ôn theo cấp ghi nhớ
  var MAX_LEVEL = INTERVALS.length - 1;

  function now() { return Date.now(); }
  function uid(prefix) {
    return (prefix || 'b') + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function emptyDb() {
    return {
      version: 2,
      seeded: false,
      banks: [],
      progress: {},
      sessions: {},
      history: {},
      streak: { last: null, count: 0, best: 0 },
      settings: { theme: 'auto', shuffleOptions: true, lastCount: 20 }
    };
  }

  var cache = null;

  function load() {
    if (cache) return cache;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var db = JSON.parse(raw);
        db = Object.assign(emptyDb(), db);
        if (!db.streak) db.streak = { last: null, count: 0, best: 0 };
        if (!db.settings) db.settings = emptyDb().settings;
        cache = db;
        return cache;
      }
    } catch (e) {
      console.warn('Không đọc được dữ liệu đã lưu:', e);
    }
    cache = emptyDb();
    return cache;
  }

  function save() {
    if (!cache) return true;
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
      return true;
    } catch (e) {
      console.warn('Không ghi được localStorage:', e);
      return false;
    }
  }

  function normalizeQuestion(q, idx) {
    var options = (q.options || []).map(function (o, i) {
      if (typeof o === 'string') return { k: 'ABCDEFGH'[i], t: o };
      return { k: o.k || 'ABCDEFGH'[i], t: o.t || '' };
    });
    return {
      id: q.id || 'q' + (idx + 1),
      num: q.num || idx + 1,
      text: q.text || '',
      options: options,
      answer: q.answer || null,
      explain: q.explain || '',
      chapter: q.chapter || '',
      chapterNum: q.chapterNum || null,
      level: q.level || ''
    };
  }

  function seed() {
    var db = load();
    if (db.seeded) return;
    db.seeded = true;
    var presets = win.ON_PRESET_BANKS || [];
    presets.forEach(function (b) {
      if (db.banks.some(function (x) { return x.id === b.id; })) return;
      db.banks.push({
        id: b.id,
        name: b.name,
        source: b.source || '',
        createdAt: b.createdAt || now(),
        questions: (b.questions || []).map(normalizeQuestion)
      });
      if (!db.progress[b.id]) db.progress[b.id] = {};
    });
    save();
  }

  function getBanks() { return load().banks.map(function (b) { return b; }); }

  function getBank(id) {
    var b = load().banks.filter(function (x) { return x.id === id; })[0];
    return b || null;
  }

  function createBank(opts) {
    var db = load();
    var name = (opts.name || 'Ngân hàng mới').trim();
    var base = name, n = 2;
    while (db.banks.some(function (b) { return b.name === name; })) {
      name = base + ' (' + n + ')';
      n++;
    }
    var id = slug(name) + '-' + uid('x').slice(1);
    var bank = {
      id: id,
      name: name,
      source: opts.source || '',
      createdAt: now(),
      questions: (opts.questions || []).map(normalizeQuestion)
    };
    db.banks.push(bank);
    db.progress[id] = {};
    save();
    return bank;
  }

  function deleteBank(id) {
    var db = load();
    db.banks = db.banks.filter(function (b) { return b.id !== id; });
    delete db.progress[id];
    delete db.sessions[id];
    delete db.history[id];
    save();
    return true;
  }

  function renameBank(id, name) {
    var b = getBank(id);
    if (!b) return false;
    b.name = name.trim() || b.name;
    save();
    return true;
  }

  function setAnswer(bankId, qid, key) {
    var b = getBank(bankId);
    if (!b) return false;
    var q = b.questions.filter(function (x) { return x.id === qid; })[0];
    if (!q) return false;
    q.answer = (key && q.options.some(function (o) { return o.k === key; })) ? key : null;
    save();
    return true;
  }

  function removeQuestion(bankId, qid) {
    var b = getBank(bankId);
    if (!b) return false;
    b.questions = b.questions.filter(function (q) { return q.id !== qid; });
    var p = load().progress[bankId];
    if (p) delete p[qid];
    save();
    return true;
  }

  /* ---------- tiến độ ---------- */

  function progressOf(bankId) {
    var db = load();
    if (!db.progress[bankId]) db.progress[bankId] = {};
    return db.progress[bankId];
  }

  function recordAnswer(bankId, qid, correct) {
    var db = load();
    var p = progressOf(bankId);
    var rec = p[qid] || { lv: 0, due: 0, r: 0, w: 0, last: 0 };
    var t = now();
    if (correct) {
      rec.lv = Math.min((rec.lv || 0) + 1, MAX_LEVEL);
      rec.due = t + INTERVALS[rec.lv] * DAY;
      rec.r = (rec.r || 0) + 1;
    } else {
      rec.lv = 0;
      rec.due = t;
      rec.w = (rec.w || 0) + 1;
    }
    rec.last = t;
    p[qid] = rec;
    touchStreak(db);
    save();
    return rec;
  }

  function touchStreak(db) {
    var d = db.streak || { last: null, count: 0, best: 0 };
    var t = today();
    if (d.last !== t) {
      var y = new Date(Date.now() - DAY);
      var yStr = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
      d.count = d.last === yStr ? (d.count || 0) + 1 : 1;
      d.last = t;
      d.best = Math.max(d.best || 0, d.count);
    }
    db.streak = d;
  }

  function isDue(rec) { return rec && rec.due <= now(); }

  function stateOf(rec) {
    if (!rec || (!rec.r && !rec.w)) return 'new';
    if (rec.lv >= 3) return 'mastered';
    return 'learning';
  }

  function stats(bankId) {
    var b = getBank(bankId);
    var p = progressOf(bankId);
    var out = {
      total: 0, withAnswer: 0, seen: 0, mastered: 0, learning: 0, newCount: 0, due: 0,
      right: 0, wrong: 0, accuracy: 0, masteryPct: 0, chapters: []
    };
    if (!b) return out;
    out.total = b.questions.length;
    var byCh = {};
    b.questions.forEach(function (q) {
      if (q.answer) out.withAnswer++;
      var rec = p[q.id];
      var st = stateOf(rec);
      if (st === 'new') out.newCount++;
      else out.seen++;
      if (st === 'mastered') out.mastered++;
      if (st === 'learning') out.learning++;
      if (isDue(rec)) out.due++;
      out.right += (rec && rec.r) || 0;
      out.wrong += (rec && rec.w) || 0;
      var ch = q.chapter || 'Khác';
      if (!byCh[ch]) byCh[ch] = { name: ch, total: 0, seen: 0, mastered: 0, due: 0, right: 0, wrong: 0 };
      var s = byCh[ch];
      s.total++;
      if (st !== 'new') s.seen++;
      if (st === 'mastered') s.mastered++;
      if (isDue(rec)) s.due++;
      s.right += (rec && rec.r) || 0;
      s.wrong += (rec && rec.w) || 0;
    });
    var attempts = out.right + out.wrong;
    out.accuracy = attempts ? Math.round((out.right / attempts) * 100) : 0;
    out.masteryPct = out.total ? Math.round((out.mastered / out.total) * 100) : 0;
    out.chapters = Object.keys(byCh).map(function (k) {
      var s = byCh[k];
      s.pct = s.total ? Math.round((s.mastered / s.total) * 100) : 0;
      s.acc = (s.right + s.wrong) ? Math.round((s.right / (s.right + s.wrong)) * 100) : 0;
      return s;
    });
    return out;
  }

  function dueCount(bankId) {
    var p = progressOf(bankId);
    return getBank(bankId).questions.filter(function (q) { return isDue(p[q.id]); }).length;
  }

  /* ---------- tạo danh sách câu hỏi cho phiên ---------- */

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function filterQuestions(bankId, filters) {
    var b = getBank(bankId);
    if (!b) return [];
    filters = filters || {};
    var chapters = filters.chapters || [];
    var levels = filters.levels || [];
    return b.questions.filter(function (q) {
      if (chapters.length && chapters.indexOf(q.chapter || 'Khác') < 0) return false;
      if (levels.length && levels.indexOf(q.level || 'Khác') < 0) return false;
      return true;
    });
  }

  function buildQueue(bankId, opts) {
    opts = opts || {};
    var mode = opts.mode || 'practice';
    var count = opts.count === 'all' ? Infinity : (parseInt(opts.count, 10) || 20);
    var pool = filterQuestions(bankId, opts.filters).filter(function (q) { return q.answer; });
    var p = progressOf(bankId);
    var chosen, total;

    if (mode === 'study') {
      var due = pool.filter(function (q) { return isDue(p[q.id]); })
        .sort(function (a, b) { return (p[a.id].due - p[b.id].due); });
      var fresh = pool.filter(function (q) { return !p[q.id]; });
      chosen = due.concat(fresh);
      if (!chosen.length) chosen = pool.slice();
      total = chosen.length;
      chosen = chosen.slice(0, count);
    } else {
      chosen = opts.shuffle === false ? pool.slice() : shuffle(pool);
      total = chosen.length;
      chosen = chosen.slice(0, count);
    }
    return {
      ids: chosen.map(function (q) { return q.id; }),
      poolTotal: pool.length,
      available: total
    };
  }

  /* ---------- phiên làm bài ---------- */

  function saveSession(bankId, session) {
    var db = load();
    db.sessions[bankId] = session;
    return save();
  }
  function getSession(bankId) {
    return load().sessions[bankId] || null;
  }
  function clearSession(bankId) {
    var db = load();
    delete db.sessions[bankId];
    save();
  }

  function addHistory(bankId, entry) {
    var db = load();
    var arr = db.history[bankId] || [];
    arr.unshift(Object.assign({ at: now() }, entry));
    db.history[bankId] = arr.slice(0, 40);
    save();
  }
  function getHistory(bankId) { return (load().history[bankId] || []).slice(); }

  /* ---------- cài đặt ---------- */
  function settings() { return load().settings; }
  function saveSettings(patch) {
    var db = load();
    db.settings = Object.assign(db.settings || {}, patch);
    save();
    return db.settings;
  }
  function streak() { return load().streak || { last: null, count: 0, best: 0 }; }

  /* ---------- sao lưu ---------- */
  function exportAll() {
    var db = load();
    return {
      app: 'on-trac-nghiem',
      version: 2,
      exportedAt: new Date().toISOString(),
      banks: db.banks,
      progress: db.progress,
      history: db.history,
      streak: db.streak,
      settings: db.settings
    };
  }

  function importAll(data, mode) {
    if (!data || !Array.isArray(data.banks)) throw new Error('Tệp sao lưu không hợp lệ.');
    var db = load();
    if (mode === 'replace') {
      db.banks = [];
      db.progress = {};
      db.history = {};
    }
    data.banks.forEach(function (b) {
      if (!b || !Array.isArray(b.questions)) return;
      var existing = db.banks.filter(function (x) { return x.id === b.id; })[0];
      if (existing) {
        existing.name = b.name || existing.name;
        existing.questions = b.questions.map(normalizeQuestion);
      } else {
        db.banks.push({
          id: b.id || uid('bank-'),
          name: b.name || 'Ngân hàng nhập',
          source: b.source || '',
          createdAt: b.createdAt || now(),
          questions: b.questions.map(normalizeQuestion)
        });
      }
    });
    if (data.progress) {
      Object.keys(data.progress).forEach(function (bid) {
        db.progress[bid] = Object.assign(db.progress[bid] || {}, data.progress[bid]);
      });
    }
    if (data.history) {
      Object.keys(data.history).forEach(function (bid) {
        var cur = db.history[bid] || [];
        db.history[bid] = (data.history[bid] || []).concat(cur).slice(0, 40);
      });
    }
    if (data.streak) db.streak = data.streak;
    db.seeded = true;
    save();
    return true;
  }

  function resetProgress(bankId) {
    var db = load();
    db.progress[bankId] = {};
    delete db.sessions[bankId];
    save();
  }

  function storageInfo() {
    try {
      var raw = localStorage.getItem(KEY) || '';
      return { bytes: raw.length, readable: (raw.length / 1024).toFixed(0) + ' KB' };
    } catch (e) { return { bytes: 0, readable: '—' }; }
  }

  function slug(s) {
    return ON.Parser.stripDiacritics(String(s || '').toLowerCase())
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'bank';
  }

  return {
    DAY: DAY,
    load: load, save: save, seed: seed,
    getBanks: getBanks, getBank: getBank, createBank: createBank, deleteBank: deleteBank,
    renameBank: renameBank, setAnswer: setAnswer, removeQuestion: removeQuestion,
    progressOf: progressOf, recordAnswer: recordAnswer, stateOf: stateOf, isDue: isDue,
    stats: stats, dueCount: dueCount, buildQueue: buildQueue, filterQuestions: filterQuestions,
    shuffle: shuffle, saveSession: saveSession, getSession: getSession, clearSession: clearSession,
    addHistory: addHistory, getHistory: getHistory,
    settings: settings, saveSettings: saveSettings, streak: streak,
    exportAll: exportAll, importAll: importAll, resetProgress: resetProgress,
    storageInfo: storageInfo, slug: slug, uid: uid, clone: clone, today: today
  };
});
