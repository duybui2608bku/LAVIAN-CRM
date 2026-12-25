## ADDED Requirements

### Requirement: Chia thông báo theo đã đọc và chưa đọc
Chuông SHALL chia thông báo thành hai tab Chưa đọc và Đã đọc, tab Chưa đọc kèm số tin.

#### Scenario: Còn tin chưa đọc
- **WHEN** nhân viên mở chuông và còn tin chưa đọc
- **THEN** bảng mở ở tab Chưa đọc và không tin nào tự đổi thành đã đọc

#### Scenario: Đã đọc hết
- **WHEN** nhân viên mở chuông và không còn tin chưa đọc
- **THEN** bảng mở ở tab Đã đọc

### Requirement: Đánh dấu đã đọc
Hệ thống SHALL chỉ đánh dấu đã đọc khi nhân viên bấm vào tin hoặc bấm Đọc tất cả.

#### Scenario: Bấm một tin
- **WHEN** nhân viên bấm một tin chưa đọc
- **THEN** tin đó sang tab Đã đọc, số ở chuông giảm 1, và CRM mở trang của tin nếu tin có liên kết

#### Scenario: Đọc tất cả
- **WHEN** nhân viên bấm Đọc tất cả
- **THEN** mọi tin chưa đọc của họ sang tab Đã đọc và chuông hết số

#### Scenario: Lưu không được
- **WHEN** DB không nhận thay đổi
- **THEN** các tin vừa đánh dấu trở lại tab Chưa đọc
