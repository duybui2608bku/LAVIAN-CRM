## MODIFIED Requirements

### Requirement: Số tiền chỉ xem theo ô chọn ở header
Mọi số tiền chỉ xem trong CRM SHALL hiện theo loại tiền chọn ở header, mặc định VND ở mọi ngôn ngữ. Lựa chọn SHALL được nhớ cho lần mở sau.

#### Scenario: Lần đầu mở CRM bằng tiếng Indonesia
- **WHEN** người dùng chưa chọn loại tiền
- **THEN** số tiền hiện bằng VND

#### Scenario: Đổi sang Rupiah
- **WHEN** chọn IDR ở header
- **THEN** mọi số tiền trên trang đổi ngay sang Rupiah, tải lại trang vẫn là Rupiah

## ADDED Requirements

### Requirement: Tỷ giá theo ngày
Tỷ giá SHALL lấy từ nguồn ngoài, làm tròn 3 số lẻ, và header SHALL hiện đúng tỷ giá đang dùng để tính. Nguồn lỗi SHALL NOT làm hỏng trang.

#### Scenario: Hiện tỷ giá
- **WHEN** tỷ giá là 1 IDR = 1,4107 VND
- **THEN** header hiện Rp 1.000 = 1.411 ₫ và 1.000.000 IDR hiện là 1.411.000 ₫

#### Scenario: Cả hai nguồn lỗi
- **WHEN** không lấy được tỷ giá mới
- **THEN** CRM dùng tỷ giá lấy được gần nhất, chưa có thì dùng số dự phòng
