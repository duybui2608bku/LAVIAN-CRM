# treatment-cards

## ADDED Requirements

### Requirement: Thẻ nguồn sheet chỉ xem
Thẻ có `sheet_ref` SHALL hiện tag "Từ sheet" và ghi chú gốc. Thẻ đó SHALL không thu thêm, không hoàn, không thêm / xoá dịch vụ, không tạo tour (chặn cả ở DB). Thẻ sheet SHALL bị loại khỏi lộ trình tour, danh sách CSKH thẻ liệu trình và hoa hồng Sales; SHALL vẫn tính vào doanh thu báo cáo, có bộ lọc Nguồn (Tất cả / CRM / Sheet).

#### Scenario: Mở thẻ sheet
- **WHEN** Sales mở drawer thẻ `SH00012`
- **THEN** thấy tag "Từ sheet", không có nút Thu tiền / Hoàn / Thêm dịch vụ

#### Scenario: Báo cáo tháng cũ
- **WHEN** lọc báo cáo doanh thu tháng 08/2026, Nguồn = Sheet
- **THEN** chỉ hiện doanh thu thẻ sheet tháng đó
