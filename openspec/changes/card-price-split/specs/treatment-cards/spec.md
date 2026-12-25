## ADDED Requirements

### Requirement: Chia lại giá thẻ
Người có quyền `cards.edit` SHALL sửa được giá nhiều dòng và thêm dịch vụ còn thiếu của một thẻ còn hiệu lực trong một lần lưu. Hệ thống SHALL chỉ kiểm tra tổng cuối: giảm tổng thì Giá trị thẻ SHALL NOT thấp hơn Đã thu; có thêm dịch vụ thì tổng SHALL NOT tăng. Dịch vụ thêm SHALL NOT tính là bán thêm và SHALL NOT gửi sự kiện mua lên Meta. Giá của dòng có tour Master đã nhận SHALL NOT đổi. Sai một điều kiện thì SHALL NOT lưu phần nào.

#### Scenario: Gói nhập thiếu dòng
- **WHEN** thẻ có VIP 11.000.000 đã thu đủ, người bán sửa VIP còn 5.500.000 và thêm Nano Lip 5.500.000
- **THEN** lưu được, Giá trị thẻ vẫn 11.000.000, Công nợ 0, Nano Lip không mang nhãn Upsale

#### Scenario: Tổng thấp hơn số đã thu
- **WHEN** thẻ 11.000.000 đã thu đủ, tổng mới là 10.000.000
- **THEN** bị chặn với lỗi `value_below_paid`, không dòng nào đổi

#### Scenario: Bán thêm qua màn hình chia giá
- **WHEN** thêm dịch vụ làm tổng tăng
- **THEN** bị chặn với lỗi `split_over_total`

#### Scenario: Master đã nhận tour
- **WHEN** đổi giá dòng có tour đã có Master
- **THEN** bị chặn với lỗi `item_claimed`; giá các dòng khác vẫn sửa được
