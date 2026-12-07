# date-range

## ADDED Requirements

### Requirement: Chọn khoảng ngày trên điện thoại
Trên màn hình hẹp hơn 640px, bộ chọn khoảng ngày SHALL mở dạng bottom sheet vừa chiều ngang màn hình, gồm mốc nhanh, 2 ô ngày có nhãn và nút Áp dụng; không phần nào tràn ngang.

#### Scenario: Chọn mốc nhanh
- **WHEN** bấm chip "7 ngày" trong sheet
- **THEN** bộ lọc nhận 7 ngày gần nhất và sheet đóng

#### Scenario: Chọn tay
- **WHEN** chọn Từ ngày 01/12, Đến ngày 05/12 rồi bấm Áp dụng
- **THEN** bộ lọc nhận 01/12–05/12

#### Scenario: Desktop
- **WHEN** màn hình ≥ 640px
- **THEN** giữ lịch 2 tháng + mốc nhanh như cũ
