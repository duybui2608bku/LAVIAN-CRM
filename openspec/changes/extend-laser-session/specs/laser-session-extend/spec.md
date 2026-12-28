## ADDED Requirements

### Requirement: Gói laser full treatment tự cộng buổi khi tạo tour
Khi tạo tour từ thẻ cho dòng laser "full treatment" đã dùng hết buổi, hệ thống SHALL cho người có quyền sửa thẻ tạo tour và tăng số buổi của dòng đó lên bằng số tour thật sau khi tạo.

#### Scenario: Sales tạo laser lần 2
- **WHEN** dòng "Laser Removal (full treatment)" đã dùng 1/1 buổi và Sales tạo tour cho dòng đó
- **THEN** tour Laser 2 được tạo và dòng đó thành 2/2 buổi

#### Scenario: Dịch vụ khác hết buổi
- **WHEN** dòng "Laser Removal (once)" đã dùng 1/1 buổi và Sales tạo tour cho dòng đó
- **THEN** hệ thống từ chối, chỉ quản trị viên tạo thêm được
