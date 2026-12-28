## ADDED Requirements

### Requirement: Lệnh gạch chéo
Khi ô nhập chỉ có `/` và tối đa một từ, trợ lý SHALL hiện các lệnh khớp mà người dùng được dùng, chọn được bằng chuột, chạm và bàn phím. Lệnh SHALL khớp cả khi bộ gõ tiếng Việt thêm dấu. Từ không khớp lệnh nào SHALL NOT gửi cho AI.

#### Scenario: Bắt đầu phiên mới
- **WHEN** nhân viên gõ `/new` rồi Enter
- **THEN** khung chat về màn chào, AI không dùng các câu cũ, quản trị viên vẫn xem được các câu đó

#### Scenario: Lệnh số liệu theo quyền
- **WHEN** Sales gõ `/`
- **THEN** không thấy `/revenue` và `/ads`

#### Scenario: Gõ bằng Telex
- **WHEN** quản trị viên gõ `/ads` và bộ gõ đổi thành `/ád`
- **THEN** lệnh `/ads` vẫn hiện và Enter vẫn chạy

#### Scenario: Gõ sai lệnh
- **WHEN** nhân viên gõ `/xyz` rồi Enter
- **THEN** ô nhập báo không có lệnh này, không gọi AI

#### Scenario: Đóng danh sách lệnh
- **WHEN** danh sách lệnh đang hiện và nhân viên bấm Esc
- **THEN** danh sách đóng, khung chat vẫn mở
