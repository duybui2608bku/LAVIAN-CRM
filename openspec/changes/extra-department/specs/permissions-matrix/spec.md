## ADDED Requirements

### Requirement: Bộ phận kiêm nhiệm
Một nhân viên SHALL có tối đa một bộ phận kiêm nhiệm, khác bộ phận chính. Quyền SHALL là gộp của hai bộ phận ở cả giao diện lẫn RLS. Chỉ quản trị viên SHALL gán được. Vai trò, danh sách chọn nhân viên và báo cáo SHALL vẫn theo bộ phận chính.

#### Scenario: Sales kiêm Chăm sóc khách hàng
- **WHEN** quản trị viên gán kiêm nhiệm Chăm sóc khách hàng cho một Sales
- **THEN** người đó thấy thêm menu Chăm sóc khách hàng, ghi được lượt hỏi thăm, và mọi việc của Sales giữ nguyên

#### Scenario: Đổi bộ phận chính trùng kiêm nhiệm
- **WHEN** quản trị viên đổi bộ phận chính thành Chăm sóc khách hàng, hoặc bỏ bộ phận chính
- **THEN** bộ phận kiêm nhiệm tự được gỡ

#### Scenario: Tài khoản bị khoá
- **WHEN** tài khoản có bộ phận kiêm nhiệm bị khoá
- **THEN** không còn quyền nào
