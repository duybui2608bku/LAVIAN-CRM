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

### Requirement: Khách của lượt đánh giá
Trang `/ratings` SHALL hiện tên và SĐT khách của lượt gửi từ link riêng, và hiện đủ góp ý trong bảng, không cắt chữ.

#### Scenario: Gửi từ link riêng
- **WHEN** quản trị viên xem lượt gửi từ link riêng của lịch
- **THEN** cột Khách hàng hiện tên và SĐT khách của lịch đó

#### Scenario: Gửi từ link chung
- **WHEN** lượt đánh giá không gắn lịch
- **THEN** cột Khách hàng hiện "—"
