## ADDED Requirements

### Requirement: Nhân viên trong bảng hiệu suất Telesales
Bảng Hiệu suất nhân viên Telesales SHALL NOT hiện nhân viên không có hội thoại, lượt đặt lịch và lịch hẹn nào trong kỳ.

#### Scenario: Không có số liệu
- **WHEN** nhân viên không có hội thoại, đặt lịch và lịch hẹn nào trong kỳ
- **THEN** bảng không hiện nhân viên đó

#### Scenario: Có lịch hẹn nhưng khách không đến
- **WHEN** nhân viên có số lịch hẹn từ 5% của người cao nhất trở lên và không khách nào đến
- **THEN** bảng vẫn hiện nhân viên với Đã đến 0 (0%)

### Requirement: Ẩn nhân viên có số quá nhỏ
Bảng SHALL ẩn nhân viên có Khách SMAX, Booking và lịch hẹn đều dưới 5% của người cao nhất. Dòng Tổng SHALL vẫn tính nhân viên bị ẩn.

#### Scenario: 1 khách so với 393 khách
- **WHEN** người cao nhất có 393 khách, 49 Booking, 50 lịch hẹn và một nhân viên có 1 khách, 1 Booking, 1 lịch hẹn
- **THEN** bảng không hiện nhân viên đó, dòng Tổng vẫn cộng số của họ
