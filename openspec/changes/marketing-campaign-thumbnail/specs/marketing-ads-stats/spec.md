## ADDED Requirements

### Requirement: Thumbnail quảng cáo trong bảng chiến dịch
Bảng chiến dịch trang Marketing (desktop) SHALL có cột thumbnail ngay sau cột Trạng thái, hiện ảnh `thumbnail_url` creative của 1 quảng cáo thuộc chiến dịch. Ảnh SHALL lấy trong cùng lệnh gọi `/campaigns` đang dùng cho trạng thái (không thêm request) và không lưu DB.

#### Scenario: Chiến dịch có quảng cáo
- **WHEN** Meta trả quảng cáo kèm creative cho chiến dịch
- **THEN** ô thumbnail hiện ảnh 40×40 bo góc

#### Scenario: Không có ảnh
- **WHEN** chiến dịch không trả quảng cáo nào (lưu trữ, đã xoá, lỗi meta)
- **THEN** ô thumbnail hiện "—"
