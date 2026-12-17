## REMOVED Requirements

### Requirement: Thẻ Mày hoặc thẻ Môi
**Reason**: Sales bán Mày + Môi chung 1 hoá đơn (chốt 2026-12-11).
**Migration**: không cần — thẻ cũ giữ nguyên.

## ADDED Requirements

### Requirement: Thẻ bán được cả vùng Mày lẫn Môi
Thẻ SHALL nhận DV tạo tour của cả vùng Mày (alis, laser) và vùng Môi (bibir, lips_treatment); vẫn tối đa 1 DV tạo tour mỗi nhóm.

#### Scenario: Hairstroke kèm Nano Lip
- **WHEN** thẻ có Hairstroke 9D và Sales thêm Nano Lip
- **THEN** drawer không khoá, server và DB ghi thành công

#### Scenario: Trùng nhóm vẫn chặn
- **WHEN** thẻ có Hairstroke 9D và Sales thêm Ombre
- **THEN** Ombre bị khoá (`service_group_taken`)
