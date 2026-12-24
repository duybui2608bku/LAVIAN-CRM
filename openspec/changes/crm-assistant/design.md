## Context

Beeknoee theo chuẩn OpenAI, trả phí theo token (`lib/beeknoee.ts`), dùng chung key và hạn mức khoảng 30 request / phút với Kiểm tra booking. Repo công khai, nên kho kiến thức không ghi tên, SĐT, giá bán, khoá.

## Goals / Non-Goals

- Goals: trả lời đúng luật đang chạy; không lộ chi tiết của bộ phận khác; hỏi ngoài lề hay bẻ lệnh không có tác dụng.
- Non-Goals: xem mục "Không làm" ở proposal.

## Decisions

1. **Lọc kiến thức trước khi gọi AI, không nhờ AI giữ bí mật.** `topicsFor(viewer)` dùng `canEnter` của `lib/menu.ts`. Phần không được xem không có trong prompt, nên bẻ lệnh kiểu gì cũng không lấy ra được.
2. **Gửi thẳng kho kiến thức, không RAG.** Cả kho dưới 15.000 token. Vector DB thêm một dịch vụ và thêm lỗi tìm sót. Tài liệu nội bộ cũng vậy (mục 11).
3. **Trả JSON `{status, sources, answer}`, không stream.** `answer` phải kèm nguồn thuộc danh sách được phép. `restricted` chỉ giữ 1 câu giới thiệu tính năng rồi nối câu cố định. `unknown` / `off_topic` / `greeting` bỏ hết chữ của AI, dùng câu cố định đã dịch.
4. **Lịch sử chat đọc từ DB, trình duyệt chỉ gửi câu hỏi.** Vẫn coi là dữ liệu: gói thành văn bản trong một tin `user`, cắt 4 lượt và độ dài, bỏ dấu `<` `>`.
5. **Nhãn giao diện là khoá dịch** `{nav.customers}`; test bắt khoá không tồn tại.
6. **Chỉ server ghi `assistant_messages`.** Người dùng chỉ có quyền đọc (RLS: dòng của mình, quản trị viên đọc hết), nên không ai sửa được câu hỏi hay chèn câu trả lời giả. Lưu `sources` thay vì link: link tính lại theo quyền hiện tại.
7. **Lưu câu hỏi đã che SĐT, email, link**, đúng bản đã gửi cho AI.
8. **"Xoá hội thoại" chỉ ẩn khỏi khung chat** (`cleared_at`), quản trị viên vẫn thấy; hộp xác nhận nói rõ điều này.
9. **Lưu hỏng không làm hỏng câu trả lời**: ghi log, vẫn trả lời.
10. **Hộp chat không phải Drawer**: không có lớp phủ nên vừa đọc hướng dẫn vừa bấm trang được. Nằm dưới mọi drawer / modal (z-40 < 1000). Khung `Page` chừa `pb-20` để nút không che phân trang.
11. **Tài liệu nội bộ đọc từ bảng `documents` ở mỗi câu hỏi, bằng phiên của người hỏi.** RLS (`can_view_document`) quyết định ai đọc được gì; sửa tài liệu là trợ lý biết ngay, không có chỉ mục phải đồng bộ. Tối đa 24.000 ký tự mỗi câu: đủ chỗ thì gửi hết, vượt thì chọn đoạn khớp từ với câu hỏi. Tài liệu trái với kho kiến thức thì theo kho kiến thức.
12. **Ngôn ngữ trả lời do mã nhận diện** (`detectLang`: đếm từ để hỏi, từ nối), không rõ mới để AI chọn. Chỉ dặn trong prompt thì AI vẫn nhầm câu tiếng Indonesia ngắn. Câu cố định được ghép ở server theo ngôn ngữ đó.

## Risks / Trade-offs

- Chọn đoạn theo từ nên câu hỏi khác tiếng với tài liệu có thể chọn sót khi tài liệu vượt 24.000 ký tự (hiện chỉ quản trị viên). Khi đó nên có bản dịch tài liệu, hoặc tăng `BUDGET`.
- PDF, video, ảnh trong tài liệu không đọc được, chỉ đọc phần chữ.
- Luật đổi mà quên sửa kho kiến thức → trợ lý trả lời sai. Memory bank ghi quy ước: đổi luật thì sửa `lib/assistant-knowledge.ts`.
- Giới hạn lượt hỏi nằm trong bộ nhớ từng máy chủ Vercel, chỉ chặn tương đối.
- SĐT, email, link trong câu hỏi được che trước khi gửi; tên khách thì không che được. Dòng nhắc "đừng nhập tên, SĐT khách" trong khung chat đã bỏ theo yêu cầu chủ dự án (2026-12-24).
