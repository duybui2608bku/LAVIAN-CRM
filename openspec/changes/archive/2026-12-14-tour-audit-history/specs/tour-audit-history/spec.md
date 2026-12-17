# tour-audit-history

## ADDED Requirements

### Requirement: Lịch sử thao tác trong drawer tour
Drawer tour SHALL có mục "Lịch sử thao tác" liệt kê các thay đổi của tour đó (ai, lúc nào, làm gì), mới nhất trước, chỉ tải khi bấm Xem.

#### Scenario: Tour ngoài thẻ
- **WHEN** người có quyền xem tour mở tour không gắn thẻ và bấm Xem
- **THEN** thấy tạo tour, đổi ngày / khách / dịch vụ / loại / Master, xác nhận, đổi ảnh, xoá

#### Scenario: Người chỉ có quyền tour
- **WHEN** Master (quyền `tour.view`, không có `cards.view`) mở tour của thẻ
- **THEN** vẫn đọc được lịch sử của tour đó

### Requirement: Nhật ký tour đủ thao tác
Trigger `tours_audit` SHALL ghi cả chốt lịch tour dự kiến (`planned`) và thay đổi ảnh trước / sau / khác.

#### Scenario: KTV tải ảnh
- **WHEN** KTV thêm ảnh sau cho tour
- **THEN** lịch sử có dòng "Cập nhật ảnh" với tên KTV
