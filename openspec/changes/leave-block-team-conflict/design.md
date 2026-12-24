## Quyết định (người dùng chốt 24/12/2026)

- Chặn hẳn khi duyệt tay, không phải chỉ cảnh báo. Không có ngoại lệ: nghỉ ốm trùng ngày cũng phải huỷ phép người kia trước.
- Bộ phận tính như `leave-auto-approve`: gộp Leader với nhóm, nửa ngày cũng tính, tài khoản chưa có bộ phận thì không xét, bỏ qua người đã khoá tài khoản.

## Kỹ thuật

- Kiểm trong trigger `before update`, lúc đơn chuyển Chờ duyệt → Đã duyệt: người duyệt có quyền update thẳng vào bảng, app không giữ được luật.
- Kiểm lại lúc duyệt nên không phụ thuộc `review_flags` (ảnh chụp lúc gửi).
- Dùng chung khoá advisory theo bộ phận với trigger `before insert`: hai đơn duyệt cùng lúc, hoặc một đơn duyệt tay và một đơn tự duyệt, không cùng lọt.
- Tên người đang nghỉ gửi qua `detail` của lỗi `leave_team_conflict`; app ghép vào câu báo.
