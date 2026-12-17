## ADDED Requirements

### Requirement: Bổ sung ảnh cho khoản thu đã lưu
Người có quyền `cards.edit` SHALL thêm được ảnh vào khoản thu đã lưu của thẻ còn hiệu lực, tối đa 30 ảnh. Hệ thống SHALL NOT cho xoá ảnh cũ
hay đổi số tiền, cách thu, giờ thu qua thao tác này.

#### Scenario: Thêm ảnh sau khi thu
- **WHEN** Sales thêm 2 ảnh vào khoản thu chưa có ảnh
- **THEN** khoản thu có 2 ảnh, số tiền và giờ thu giữ nguyên, Lịch sử thao tác ghi người thêm

#### Scenario: Thẻ đã huỷ hoặc đã hoàn
- **WHEN** thêm ảnh vào khoản thu của thẻ đã huỷ hoặc đã hoàn
- **THEN** bị chặn với lỗi `card_cancelled`
