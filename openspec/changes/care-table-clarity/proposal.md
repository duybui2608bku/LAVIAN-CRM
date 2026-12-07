## Why

Người dùng (2026-12-03) phản hồi bảng `/care/cards` khó hiểu: không biết khách **đã được hỏi thăm chưa**, không phân biệt được việc **chăm sóc sau tour** với **nhắc tour sắp tới / đến hạn liệu trình**, cột Mốc mơ hồ, nút ✓ khó đoán. Muốn cột **Liên hệ** cuối bảng hiện **tin nhắn cuối** của hội thoại, biết **khách nhắn hay nhân viên nhắn**.

## What Changes

- **Loại việc rõ ràng:** bộ lọc Loại việc thành thanh `Segmented` có số đếm (Tất cả · Hỏi thăm sau tour · Nhắc trước tour · Đến hạn liệu trình). Ô Việc mở đầu bằng **tag màu + icon** theo nhóm (tím = sau tour, xanh dương = trước tour, xanh ngọc = liệu trình), dòng phụ ghi ngày có động từ rõ ("Làm tour 02/12", "Tour 22/12 10:00", "Đến hạn 22/12"). Bỏ cột **Mốc** (ngày đã nằm trong ô Việc; vẫn sắp theo ngày).
- **Trạng thái trả lời thẳng câu hỏi "đã làm chưa?":** hỏi thăm = Chưa hỏi thăm / Đã hỏi thăm / Quá hạn hỏi thăm; nhắc tour = Chưa nhắc / Đã nhắc / Quá hạn nhắc tour; liệu trình = Chưa hẹn / Đã hẹn / Quá hạn N ngày (+ "Đến hạn dd/mm · còn N ngày"). Nút ghi nhận hỏi thăm chuyển từ icon ✓ ở Liên hệ sang **nút có chữ "Hoàn tất"** dưới trạng thái.
- **Cột Liên hệ (cuối bảng):** tin cuối của hội thoại SMAX — người gửi (Khách / tên nhân viên theo `author_id` ↔ `profiles.smax_user_id` / "Lavian" khi không rõ), thời gian tương đối, 2 dòng nội dung (ảnh / tệp có nhãn). Tin cuối là **khách nhắn** → nền cam nhạt + "Chờ trả lời". Không có hội thoại / lỗi đọc → nhãn phụ. Nút mở chat SMAX / WhatsApp giữ nguyên. Áp cả bảng "Đã hỏi thăm".
- Server: `lastOutboundAt` → `threadSnapshots` (1 lần đọc 30 tin: giờ tin Lavian gần nhất + tin cuối). Đọc cho mọi khách trong bảng (kể cả liệu trình, đã hỏi thăm). Không đổi DB.

## Impact

`lib/smax-messages.ts`, `app/(app)/care/cards/page.tsx`, `components/care/care-cards-table.tsx`, `messages/{vi,en}.json`.
