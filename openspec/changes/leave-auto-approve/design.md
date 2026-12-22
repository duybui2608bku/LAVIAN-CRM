## Quyết định (người dùng chốt 22/12/2026)

- Nhóm = bộ phận, gộp Leader (`telesales` + `telesales_leader`). Chưa gán bộ phận → không xét trùng nhóm.
- Đơn không đạt → chờ quản lý duyệt, không chặn gửi (còn nghỉ ốm đột xuất).
- Giới hạn 1 lần/tháng chỉ cho Thứ 6 / 7 / CN; tính theo ngày, nên xin liền Thứ 6 – Thứ 7 là quá giới hạn.

## Kỹ thuật

- Luật nằm trong trigger `before insert`, không ở app: client có quyền insert thẳng vào bảng nên app không giữ được luật.
- Trigger là `security definer` để đọc đủ đơn của nhóm; khoá advisory theo nhóm để hai người gửi cùng lúc không cùng được duyệt.
- Chỉ so với đơn **đã duyệt**; đơn chờ duyệt không giữ chỗ.
- `review_flags` là ảnh chụp lúc gửi, không tính lại khi đơn khác bị huỷ.
