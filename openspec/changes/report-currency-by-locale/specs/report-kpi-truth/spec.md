## ADDED Requirements

### Requirement: Một loại tiền theo ngôn ngữ
Trang Báo cáo SHALL hiện mọi số tiền bằng VND khi giao diện là tiếng Việt, bằng Rupiah khi là tiếng Indonesia hoặc tiếng Anh, và SHALL ghi tỷ giá khi có quy đổi.

#### Scenario: Giao diện tiếng Việt
- **WHEN** chi tiêu 73.718.790 VND, doanh thu 407.925.000 IDR, tỷ giá 1,6
- **THEN** Doanh thu hiện 652.680.000 ₫, Chi tiêu hiện 73.718.790 ₫

### Requirement: ROAS ghi công thức
Dưới Doanh thu SHALL ghi ROAS = Doanh thu / Chi tiêu; giá trị SHALL NOT đổi theo ngôn ngữ.

#### Scenario: Đổi ngôn ngữ
- **WHEN** chuyển từ tiếng Việt sang tiếng Indonesia
- **THEN** ROAS vẫn là 8,85x
