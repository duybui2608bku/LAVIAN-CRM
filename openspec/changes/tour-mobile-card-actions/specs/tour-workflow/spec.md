## ADDED Requirements

### Requirement: Hành động tách bạch trên thẻ tour điện thoại
Thẻ tour ở danh sách điện thoại SHALL KHÔNG có vùng bấm lồng nhau; mở tour và mở thẻ liệu trình là 2 nút riêng ở cuối thẻ.

#### Scenario: Tour gắn thẻ, Master bán thêm được
- **WHEN** Master (`tour.upsell`) xem tab Tour của tôi trên điện thoại, tour gắn thẻ ALIS0017
- **THEN** cuối thẻ có 2 nút "Chi tiết tour" và "Thẻ · Bán thêm"; bấm nút sau mở drawer thẻ ALIS0017 (có nút Thêm dịch vụ)

#### Scenario: Bấm thân thẻ
- **WHEN** người dùng chạm vào thân thẻ (ngoài các nút)
- **THEN** không mở drawer nào

#### Scenario: Tour không gắn thẻ
- **WHEN** tour không có thẻ liệu trình
- **THEN** chỉ có nút "Chi tiết tour" rộng cả hàng
