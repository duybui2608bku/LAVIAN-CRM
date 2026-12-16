## Quyết định

**Ẩn bằng cờ trong mã, không xoá mềm trong DB.** Xoá mềm hàng nghìn lịch sẽ bắn thông báo huỷ cho nhân viên, đổi giai đoạn khách và thẻ không có cột xoá mềm. Cờ thì bật lại được bằng một dòng.

**Thu hẹp index số điện thoại thay vì ghi đè khách sheet.** Ghi đè phải sửa cả 3 đường tạo khách kèm đường gỡ khi lỗi; đường gỡ hiện xoá hẳn khách vừa tạo nên dễ xoá nhầm khách sheet. Index hẹp lại thì các đường tạo khách giữ nguyên.

## Rủi ro

- Khách nhập lại sẽ có 2 hồ sơ cùng số: 1 CRM, 1 sheet đang ẩn. Thẻ nhập lại cũng vậy, doanh thu sẽ tính hai lần nếu bật sheet mà chưa dọn.

## Bật lại

1. Gộp khách trùng số (câu SQL ở cuối migration) và huỷ thẻ sheet đã được nhập lại.
2. Tạo lại 3 index và hàm `journey_due_source` như cũ.
3. Đổi `SHEET_ENABLED` thành `true` rồi deploy.
