## MODIFIED Requirements

### Requirement: Thẻ Mày hoặc thẻ Môi
Một thẻ SHALL NOT có cùng lúc DV tạo tour thuộc vùng Mày (nhóm alis, laser) và DV tạo tour thuộc vùng Môi (nhóm bibir, lips_treatment), TRỪ KHI thẻ có (hoặc đang thêm) DV tạo tour chưa hoàn có tên bắt đầu bằng "VIP". Quy tắc này không áp cho mực, phí Master, mí. Quy tắc "mỗi nhóm 1 DV tạo tour" vẫn áp cho thẻ VIP.

#### Scenario: Bán thêm môi vào thẻ mày
- **WHEN** thẻ đang có Ombre (alis) và Sales chọn Nano Lip (bibir)
- **THEN** Nano Lip bị khoá trong drawer; server và DB đều chặn với lỗi `card_area_taken`

#### Scenario: Gói VIP kèm môi
- **WHEN** Sales chọn VIP Sulam Alis rồi chọn Nano Lip (cùng lúc hoặc thêm sau vào thẻ)
- **THEN** cho chọn và lưu được; thẻ có 2 dòng, mỗi dòng đặt tour và có lộ trình riêng theo vùng

#### Scenario: VIP vẫn 1 DV / nhóm
- **WHEN** thẻ có VIP Sulam Alis và Sales chọn Ombre
- **THEN** Ombre bị khoá (`service_group_taken`)
