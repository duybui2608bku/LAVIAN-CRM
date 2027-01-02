## ADDED Requirements

### Requirement: Hai hàng ô số
Trang SHALL có 12 ô, 2 hàng 6 ô từ 840px. Hàng 1: Doanh số (kèm Upsales), Doanh thu, Công nợ, AOV, Thực thu, Khách cũ. Hàng 2 chỉ khách mới: Lịch hẹn khách mới, Khách đến (kèm Chưa đến), Khách mua, Khách huỷ, Khách đổi lịch, Khách cọc (kèm Tiền cọc). SHALL NOT hiện số tiền kỳ trước.

#### Scenario: Khách cọc có 2 lịch
- **WHEN** một khách mới cọc 500.000 có 2 lịch trong bộ lọc
- **THEN** Khách cọc hiện 1, Tiền cọc 500.000

### Requirement: Bộ lọc của Thực thu
Thực thu SHALL theo ngày, khách và ô tìm kiếm; SHALL NOT theo Trạng thái, Xác nhận lịch.

#### Scenario: Lọc Khách huỷ
- **WHEN** chọn trạng thái Huỷ
- **THEN** Thực thu giữ nguyên
