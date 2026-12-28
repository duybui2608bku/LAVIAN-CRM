## Decisions

- **`/new` dùng lại `DELETE /api/assistant`** của nút thùng rác: câu cũ rời khung chat và không gửi cho AI nữa, quản trị viên vẫn xem được. Không hỏi lại, vì người dùng tự gõ lệnh và dòng mô tả đã nói rõ câu cũ bị xoá khỏi khung chat. Nút thùng rác vẫn hỏi lại như trước.
- **`/help` đứng đầu danh sách:** gõ `/` rồi lỡ Enter thì không mất hội thoại.
- **Tên lệnh giống nhau ở 3 ngôn ngữ**, chỉ dịch mô tả.
- **Khớp cả khi bộ gõ tiếng Việt đổi chữ** (Telex: `/ads` → `/ád`, `/new` → `/neư`, `/feed` → `/fêd`): bỏ dấu, `ư` → `w`, rồi so chữ cái đầu và thứ tự các chữ còn lại.
- **Chỉ `/` + một từ là lệnh.** Có chữ phía sau thì là câu hỏi bình thường.
- Lệnh xử lý ở trình duyệt, không thêm API. `/help` không lưu vào hội thoại.
