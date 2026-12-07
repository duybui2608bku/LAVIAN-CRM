# customer-360

## ADDED Requirements

### Requirement: Lịch sử buổi làm từ sheet
Hồ sơ 360° SHALL hiện khối "Lịch sử buổi làm (sheet)" từ `customers.sheet_sessions` (loại buổi, lần, ngày nếu có, ghi chú) khi khách có dữ liệu này. Khối SHALL chỉ xem.

#### Scenario: Khách cũ đã laser 2 lần
- **WHEN** mở 360° khách có `Laser 1`, `Laser 2`, `Sulam baru`
- **THEN** khối hiện 3 buổi theo thứ tự, không có nút sửa
