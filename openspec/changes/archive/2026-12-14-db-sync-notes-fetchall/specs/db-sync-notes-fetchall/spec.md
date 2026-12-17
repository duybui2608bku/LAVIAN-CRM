# db-sync-notes-fetchall

## ADDED Requirements

### Requirement: Ghi chú ghi nguyên tử
Thêm / xoá ghi chú trên timeline khách, lịch hẹn (`notes`, `sales_notes`) và tour SHALL chạy trong 1 câu UPDATE trên DB (RPC `append_notes` / `remove_note`), không ghi đè cả mảng đã đọc trước đó.

#### Scenario: Hai người ghi cùng lúc
- **WHEN** 2 nhân viên cùng thêm ghi chú cho 1 khách gần như cùng lúc
- **THEN** cả 2 ghi chú đều còn

#### Scenario: Xoá ghi chú
- **WHEN** người ghi xoá ghi chú của mình
- **THEN** chỉ ghi chú đó bị bỏ, ghi chú người khác vừa thêm vẫn còn

### Requirement: Danh sách không bị cắt ở 1000 dòng
Các trang tải cả bảng (lịch hẹn, khách, thẻ, tour gắn thẻ) SHALL đọc đủ mọi trang của PostgREST, sắp theo `id` làm khoá phụ.

#### Scenario: Hơn 1000 khách
- **WHEN** có 1200 khách chưa xoá
- **THEN** trang Khách hàng hiện đủ 1200 khách

### Requirement: DB khớp repo
DB SHALL không còn các cột tiền / ghi chú đời cũ của lịch hẹn và tour. Người có quyền tour / báo cáo SHALL đọc được dòng thẻ. Mỗi SĐT (khác rỗng) SHALL thuộc tối đa 1 khách chưa xoá.
