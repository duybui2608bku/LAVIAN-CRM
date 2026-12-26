## Why

Bảng Hiệu suất nhân viên Telesales liệt kê cả người không có số liệu nào trong kỳ. Các dòng toàn 0 làm khó nhìn người đang có việc.

## What Changes

- Bảng (máy tính và điện thoại) ẩn nhân viên không có hội thoại, đặt lịch và lịch hẹn nào trong kỳ.
- Ai cũng không có số liệu: bảng báo không có nhân viên nào có số liệu trong kỳ.

- 26/12: ẩn thêm người có số quá nhỏ, khi Khách SMAX, Booking và lịch hẹn đều dưới 5% của người cao nhất (1 khách, 1 Booking hiện thành 100%). Dòng Tổng vẫn tính cả họ.

**Không làm:** ẩn người có lịch hẹn mà khách không đến, hoặc có hội thoại mà chưa đặt được lịch. 0% của họ là số cần xem.

## Capabilities

### New Capabilities

### Modified Capabilities
- `kpi-definitions`: nhân viên hiện trong bảng hiệu suất Telesales.

## Impact

- Không đổi DB, không đổi dòng Tổng.
- `lib/telesales-report.ts` (+ test), `components/reports/telesales-report-view.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`
