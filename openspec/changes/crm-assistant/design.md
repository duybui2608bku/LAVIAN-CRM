## Context

Beeknoee theo chuẩn OpenAI, model miễn phí giới hạn 30 request / phút, dùng chung key với Kiểm tra booking. Repo công khai, nên kho kiến thức không ghi tên, SĐT, giá bán, khoá.

## Goals / Non-Goals

- Goals: trả lời đúng luật đang chạy; không lộ chi tiết của bộ phận khác; hỏi ngoài lề hay bẻ lệnh không có tác dụng.
- Non-Goals: xem mục "Không làm" ở proposal.

## Decisions

1. **Lọc kiến thức trước khi gọi AI, không nhờ AI giữ bí mật.** `topicsFor(viewer)` dùng `canEnter` của `lib/menu.ts`. Phần không được xem không có trong prompt, nên bẻ lệnh kiểu gì cũng không lấy ra được.
2. **Gửi thẳng kho kiến thức, không RAG.** Cả kho dưới 15.000 token. Vector DB thêm một dịch vụ và thêm lỗi tìm sót.
3. **Trả JSON `{status, sources, answer}`, không stream.** `answer` phải kèm nguồn thuộc danh sách được phép. `restricted` chỉ giữ 1 câu giới thiệu tính năng rồi nối câu cố định. `unknown` / `off_topic` / `greeting` bỏ hết chữ của AI, dùng câu cố định đã dịch.
4. **Lịch sử chat đọc từ DB, trình duyệt chỉ gửi câu hỏi.** Vẫn coi là dữ liệu: gói thành văn bản trong một tin `user`, cắt 4 lượt và độ dài, bỏ dấu `<` `>`.
5. **Nhãn giao diện là khoá dịch** `{nav.customers}`; test bắt khoá không tồn tại.
6. **Chỉ server ghi `assistant_messages`.** Người dùng chỉ có quyền đọc (RLS: dòng của mình, quản trị viên đọc hết), nên không ai sửa được câu hỏi hay chèn câu trả lời giả. Lưu `sources` thay vì link: link tính lại theo quyền hiện tại.
7. **Lưu câu hỏi đã che SĐT, email, link**, đúng bản đã gửi cho AI.
8. **"Xoá hội thoại" chỉ ẩn khỏi khung chat** (`cleared_at`), quản trị viên vẫn thấy; hộp xác nhận nói rõ điều này.
9. **Lưu hỏng không làm hỏng câu trả lời**: ghi log, vẫn trả lời.
10. **Hộp chat không phải Drawer**: không có lớp phủ nên vừa đọc hướng dẫn vừa bấm trang được. Nằm dưới mọi drawer / modal (z-40 < 1000). Khung `Page` chừa `pb-20` để nút không che phân trang.

## Risks / Trade-offs

- Luật đổi mà quên sửa kho kiến thức → trợ lý trả lời sai. Memory bank ghi quy ước: đổi luật thì sửa `lib/assistant-knowledge.ts`.
- Giới hạn lượt hỏi nằm trong bộ nhớ từng máy chủ Vercel, chỉ chặn tương đối.
- SĐT, email, link trong câu hỏi được che trước khi gửi; tên khách thì không che được. Dòng nhắc "đừng nhập tên, SĐT khách" trong khung chat đã bỏ theo yêu cầu chủ dự án (2026-12-24).
