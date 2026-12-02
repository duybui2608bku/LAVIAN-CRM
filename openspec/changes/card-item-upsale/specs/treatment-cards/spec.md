# treatment-cards

## ADDED Requirements

### Requirement: Đánh dấu DV upsale trong thẻ
Dòng DV thêm vào thẻ đã có sẵn SHALL được lưu `is_upsale = true`; DV bán lúc tạo thẻ SHALL có `is_upsale = false`. Danh sách DV trong thẻ SHALL hiển thị icon mũi tên lên + nhãn "Upsale" cho DV upsale.

#### Scenario: Bán thêm DV vào thẻ có sẵn
- **WHEN** Sales thêm DV vào thẻ đang hiệu lực
- **THEN** dòng DV mới có `is_upsale = true` và hiện icon + nhãn Upsale trong thẻ

#### Scenario: Bán thẻ mới
- **WHEN** Sales bán thẻ mới kèm các DV
- **THEN** các DV đó có `is_upsale = false`, không hiện nhãn Upsale
