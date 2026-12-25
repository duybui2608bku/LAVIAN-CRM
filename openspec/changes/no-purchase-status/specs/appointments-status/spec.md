## ADDED Requirements

### Requirement: Đã đến không mua
Lịch hẹn SHALL có trạng thái Đã đến không mua, tính là khách đã đến. Trạng thái này SHALL cần một lý do trong danh sách; lý do Khác SHALL cần ghi chi tiết. Đổi sang trạng thái khác SHALL xoá lý do khỏi lịch, nhật ký vẫn giữ. Chỉ Sales, Sales Leader và quản trị viên được chọn. Lý do SHALL nằm chung trong Ghi chú Sales của lịch (cột ở bảng Quản lý bán hàng, drawer ghi chú, drawer lịch hẹn) như một ghi chú có người ghi và giờ, xếp theo thời gian, và SHALL NOT xoá riêng được.

#### Scenario: Thiếu lý do
- **WHEN** Sales chọn Đã đến không mua mà chưa chọn lý do
- **THEN** không lưu được, ô Lý do báo lỗi

#### Scenario: Lịch đã có thẻ
- **WHEN** lịch đã bán thẻ còn hiệu lực
- **THEN** không chọn được Đã đến không mua

#### Scenario: Khách quay lại mua trong ngày
- **WHEN** bán thẻ cho khách có lịch hôm đó đang là Đã đến không mua
- **THEN** lịch về Đã đến và lý do bị xoá
