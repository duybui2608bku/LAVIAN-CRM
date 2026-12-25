## ADDED Requirements

### Requirement: Nhân viên trong bảng hiệu suất Telesales
Bảng Hiệu suất nhân viên Telesales SHALL chỉ hiện nhân viên có ít nhất một hội thoại, một lượt đặt lịch hoặc một lịch hẹn trong kỳ.

#### Scenario: Không có số liệu
- **WHEN** nhân viên không có hội thoại, đặt lịch và lịch hẹn nào trong kỳ
- **THEN** bảng không hiện nhân viên đó

#### Scenario: Có lịch hẹn nhưng khách không đến
- **WHEN** nhân viên có lịch hẹn trong kỳ và không khách nào đến
- **THEN** bảng vẫn hiện nhân viên với Đã đến 0 (0%)
