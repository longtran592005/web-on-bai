# Ôn Trắc Nghiệm

Web app tĩnh giúp biến tài liệu (PDF, Word, TXT, JSON…) thành bộ câu hỏi trắc nghiệm, rồi luyện tập, thi thử và ôn lại theo lịch ghi nhớ.

Toàn bộ xử lý diễn ra trong trình duyệt: không có máy chủ, không upload tệp, dữ liệu lưu bằng `localStorage`.

## Chạy thử

Cách 1 — mở trực tiếp:

```
mở file index.html bằng Chrome / Edge / Firefox
```

Cách 2 — chạy máy chủ tĩnh (khuyến nghị khi muốn thử nhiều loại tệp):

```powershell
python -m http.server 8765
# rồi mở http://127.0.0.1:8765/
```

Không cần cài đặt, không cần build. Ứng dụng chạy được cả từ `file://`.

## Chức năng

- **Nhập tài liệu**: PDF (có lớp chữ), DOCX, TXT/MD, JSON, hoặc dán trực tiếp văn bản.
- **Tự tách câu hỏi**: nhận dạng `Câu 1.` / `Question 1:` / `1.`, phương án `A.` `A)` `(A)`, đáp án `Đáp án: B` / `Answer: B`, giải thích `Ghi chú:` / `Giải thích:`. Hỗ trợ bảng đáp án ở cuối tài liệu (`1.C 2.D …`).
- **Chương & mức độ**: dòng `Chương 1. …`, `PHẦN II. THÔNG HIỂU` được dùng làm bộ lọc.
- **Ba chế độ**:
  - *Học*: ưu tiên câu đến hạn ôn, trả lời sai được hỏi lại ngay trong phiên.
  - *Luyện tập*: chọn số câu/ chương/ mức độ, xem giải thích ngay.
  - *Thi thử*: tính giờ, không hiện đáp án, hết giờ tự nộp.
- **Chọn số câu**: 10 / 20 / 30 / 50, nhập số bất kỳ, hoặc **Tất cả**.
- **Lặp lại ngắt quãng (SRS)**: câu đúng được giãn lịch 1 → 3 → 7 → 16 → 35 ngày; câu sai quay về mức 0 và đến hạn ngay.
- **Theo dõi tiến độ**: độ chính xác, số câu đã thuộc, tiến độ từng chương, lịch sử làm bài, chuỗi ngày học.
- **Lưu phiên dở**: thoát giữa bài vẫn tiếp tục được từ trang bộ đề hoặc trang chủ.
- **Sao lưu**: xuất/nhập toàn bộ dữ liệu dưới dạng JSON.
- **Giao diện**: sáng/tối (theo hệ thống hoặc tự chọn), responsive cho điện thoại.

## Định dạng văn bản mẫu

```
Chương 1. Khái niệm cơ bản

Câu 1. Kiểm thử hộp đen dựa trên cơ sở nào?
A. Cấu trúc mã nguồn
B. Đặc tả chức năng
C. Độ phủ nhánh
D. Số dòng lệnh
Đáp án: B. Ghi chú: Hộp đen chỉ quan tâm đầu vào/đầu ra theo đặc tả.
```

Bảng đáp án ở cuối tài liệu:

```
BẢNG ĐÁP ÁN
1.C 2.D 3.A 4.B
```

Tệp JSON: mảng câu hỏi

```json
[{ "text": "Thủ đô Việt Nam là?", "options": ["Huế", "Hà Nội", "Đà Nẵng", "Hải Phòng"], "answer": "B", "explain": "Hà Nội là thủ đô." }]
```

hoặc tệp sao lưu do chính ứng dụng xuất ra.

## Cấu trúc thư mục

```
index.html                 khung trang, nạp script theo thứ tự
css/app.css                toàn bộ giao diện (biến màu, light/dark, responsive)
js/parser.js               bộ phân tích văn bản → câu hỏi (dùng chung Node + trình duyệt)
js/store.js                localStorage: bộ đề, tiến độ SRS, phiên làm bài, lịch sử
js/ui.js                   icon, toast, modal, định dạng thời gian
js/app.js                  router hash + khởi động
js/screens/home.js         trang chủ, danh sách bộ đề
js/screens/import.js       đọc PDF/DOCX/TXT/JSON, xem trước, lưu bộ đề
js/screens/bank.js         danh sách câu hỏi, sửa đáp án, tiếp tục phiên dở
js/screens/quiz.js         thiết lập phiên, làm bài, chấm điểm, kết quả
js/screens/stats.js        thống kê, lịch sử, sao lưu
data/preset-bank.js        bộ đề mẫu 200 câu Mạng không dây (nạp sẵn lần đầu)
raw.txt                    văn bản gốc dùng để sinh lại bộ đề mẫu
tools/build-preset.js      kiểm tra parser + sinh data/preset-bank.js
vendor/                    pdf.js và mammoth.js (bản rời, không cần mạng)
```

## Công cụ (tuỳ chọn)

```powershell
node tools/build-preset.js          # chỉ kiểm tra parser trên raw.txt
node tools/build-preset.js --write  # ghi lại data/preset-bank.js
```

Kết quả mong đợi: 200 câu, 200 câu có đáp án, 0 lệch so với bảng đáp án.

## Giới hạn đã biết

- PDF **scan/ảnh** không có lớp chữ: cần OCR trước (Google Drive, Adobe…) rồi tải lại.
- Chưa nhận `.doc`, `.rtf`, `.odt`, `.pptx`, `.xlsx` — hãy lưu thành `.docx`/`.pdf`/`.txt`.
- Dữ liệu gắn với một trình duyệt và một tên miền; xoá dữ liệu trình duyệt là mất tiến độ (nên dùng “Xuất toàn bộ dữ liệu” để sao lưu).
- Nội dung câu hỏi được giữ nguyên như trong tài liệu; nếu tách sai, vào bộ đề để sửa đáp án hoặc nhập lại với định dạng rõ ràng hơn.
