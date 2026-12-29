# customer-ratings

## ADDED Requirements

### Requirement: Link đánh giá riêng của lịch
Bảng Booking Management SHALL có icon copy link đánh giá cho lịch có thẻ chưa huỷ, và SHALL NOT có icon ở lịch chưa mua. Link SHALL mở trang đánh giá với Sales, Master của lịch hiện sẵn, không cho đổi.

#### Scenario: Lịch đủ Sales và Master
- **WHEN** khách mở link riêng
- **THEN** thấy sẵn Sales, Master của mình và chấm sao được ngay

#### Scenario: Lịch chưa có Master
- **WHEN** khách mở link riêng của lịch chưa gán Master
- **THEN** Sales hiện sẵn, khách tự chọn Master

#### Scenario: Sửa người được chấm trong yêu cầu gửi lên
- **WHEN** yêu cầu gửi `sales_id` khác Sales của lịch
- **THEN** server vẫn lưu Sales của lịch

### Requirement: Một lượt mỗi lịch
Mỗi lịch SHALL có tối đa 1 đánh giá từ link riêng.

#### Scenario: Mở lại link đã gửi
- **WHEN** khách mở lại link sau khi đã gửi
- **THEN** hiện màn hình cảm ơn, không gửi thêm được
