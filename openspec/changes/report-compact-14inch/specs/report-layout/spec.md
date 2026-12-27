## ADDED Requirements

### Requirement: Trang báo cáo gọn ở màn vừa
Khi cửa sổ rộng 768 đến 1599px, các trang báo cáo SHALL dùng cỡ chữ nhỏ hơn màn lớn, không chữ nào dưới 11px. Ở màn 14 inch (rộng 1280 đến 1536px), ô số SHALL xếp tối đa 2 hàng.

#### Scenario: Trang Báo cáo ở màn 14 inch
- **WHEN** mở trang Báo cáo ở cửa sổ rộng 1280px, menu trái đang mở
- **THEN** 16 ô số nằm trên 2 hàng, không số nào bị cắt

#### Scenario: Báo cáo bộ phận trên iPad để dọc
- **WHEN** mở Báo cáo Telesales, Sales hoặc Master ở cửa sổ rộng 820px
- **THEN** ô số nằm trên 2 hàng
