const fs = require('fs');
const path = require('path');
const Parser = require('../js/parser.js');

const ROOT = path.join(__dirname, '..');
const raw = fs.readFileSync(path.join(ROOT, 'raw.txt'), 'utf8');
const res = Parser.parse(raw);

console.log('Tổng số câu:', res.total);
console.log('Có đáp án  :', res.withAnswer);
console.log('Chương     :', res.chapters.length);
console.log('Mức độ     :', res.levels);
console.log('Cảnh báo   :', res.warnings);

// Đọc bảng đáp án cuối tài liệu để đối chiếu
const keyText = raw.slice(raw.indexOf('BẢNG TỔNG HỢP ĐÁP ÁN'));
const key = {};
let m;
const re = /(\d{1,3})\s*[.:]\s*([A-D])\b/g;
while ((m = re.exec(keyText))) key[parseInt(m[1], 10)] = m[2];

let wrong = 0, checked = 0;
for (const q of res.questions) {
  if (key[q.num]) {
    checked++;
    if (key[q.num] !== q.answer) {
      wrong++;
      if (wrong <= 10) console.log('Lệch câu', q.num, 'bảng:', key[q.num], 'parse:', q.answer, '|', q.text.slice(0, 60));
    }
  }
}
console.log('Đối chiếu bảng đáp án:', checked, 'câu, lệch', wrong);

// Kiểm tra cấu trúc
let badOpts = 0, noExplain = 0;
for (const q of res.questions) {
  if (q.options.length !== 4) badOpts++;
  if (!q.explain) noExplain++;
}
console.log('Câu không đủ 4 phương án:', badOpts, '| câu không có ghi chú:', noExplain);

const byLevel = {};
for (const q of res.questions) byLevel[q.level || '(trống)'] = (byLevel[q.level || '(trống)'] || 0) + 1;
console.log('Theo mức độ:', byLevel);
const byChapter = {};
for (const q of res.questions) byChapter[q.chapter || '(trống)'] = (byChapter[q.chapter || '(trống)'] || 0) + 1;
console.log('Theo chương:', byChapter);

const sample = res.questions[183];
console.log('Mẫu câu 184:', JSON.stringify(sample, null, 1).slice(0, 900));

if (process.argv.includes('--write')) {
  const bank = {
    id: 'mang-khong-day',
    name: 'Mạng không dây — 200 câu (Bloom)',
    createdAt: Date.now(),
    source: 'Ngan_hang_200_cau_trac_nghiem_Mang_khong_day_Bloom.pdf',
    questions: res.questions.map(q => ({
      id: q.id, num: q.num, text: q.text, options: q.options,
      answer: q.answer, explain: q.explain, chapter: q.chapter, level: q.level
    }))
  };
  const js = 'window.ON_PRESET_BANKS = ' + JSON.stringify([bank]) + ';\n';
  fs.writeFileSync(path.join(ROOT, 'data', 'preset-bank.js'), js, 'utf8');
  fs.writeFileSync(path.join(ROOT, 'data', 'mang-khong-day.source.txt'), raw, 'utf8');
  console.log('Đã ghi data/preset-bank.js');
}
