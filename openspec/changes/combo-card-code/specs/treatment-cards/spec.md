## ADDED Requirements

### Requirement: Mã thẻ
Mã thẻ SHALL gồm chữ đầu và số thứ tự chung. Thẻ có dịch vụ nhóm `alis` và dịch vụ nhóm `bibir` SHALL có chữ đầu `CB`; thẻ khác theo nhóm của dịch vụ chính (tạo tour, giá cao nhất). Thêm hoặc gỡ dịch vụ làm thẻ thành combo hoặc hết là combo thì chữ đầu SHALL đổi theo, số SHALL giữ nguyên. Thẻ từ sheet, thẻ đã huỷ hoặc đã hoàn SHALL NOT đổi mã.

#### Scenario: Bán combo
- **WHEN** bán thẻ có Hairstroke 9D và Nano Lip
- **THEN** mã thẻ bắt đầu bằng CB

#### Scenario: Bán thêm môi
- **WHEN** thẻ ALIS0135 được thêm Nano Lip
- **THEN** mã thành CB0135, lịch sử thẻ ghi ALIS0135 → CB0135

#### Scenario: Không phải combo
- **WHEN** thẻ có Ombre, Laser Removal và Open Eyelids
- **THEN** mã bắt đầu bằng ALIS
