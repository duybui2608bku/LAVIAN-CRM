# Bảng Hiệu suất nhân viên Telesales: cột Data

## Why
Trưởng nhóm cần biết mỗi Telesales nhận bao nhiêu data và đặt được bao nhiêu lịch từ số đó. Bảng hiện chỉ có Tỉ lệ đặt lịch, tính trên hội thoại SMAX theo ID tài khoản, mà chỉ Zila đã ghép ID nên các bạn khác đều hiện "-".

## What Changes
- Thêm cột **Data** sau cột Nhân viên: số khách mới trong kỳ mang tag tên nhân viên trên SMAX. Cách đếm như cột Khách mới ở Báo cáo SMAX, bản nhẹ: chỉ tải hội thoại tạo trong kỳ (7 ngày: 8 lượt gọi, ~1 giây, thay cho ~60 lượt).
- **Tỉ lệ đặt lịch** = Lượt đặt lịch mới / Data. Bỏ mẫu số cũ (hội thoại xử lý theo ID SMAX).
- Ghép tag với tài khoản CRM theo tên, không cần nhập ID SMAX.
- Data tải riêng, phần còn lại của trang không phải chờ. Tối đa 92 ngày.
- Trang `/reports`: bỏ thanh ở cột Lượt đặt lịch, thay bằng hạng cạnh tên (huy hiệu cho hạng 1–3, số cho hạng 4 trở đi), xếp theo lượt đặt lịch.
- 26/12: đổi tên cột thành "Khách SMAX (khách mới)", thêm cột **Khách Follow-up** = khách cũ có tin nhắn hoặc gắn tag trong kỳ (cột Khách cũ của Báo cáo SMAX). Tổng Booking, Booking mới, Đến trong ngày chia khách mới; Booking cũ chia khách Follow-up. Khách đến / Booking, Khách đến / Tiềm năng, Voucher giữ nguyên. Cả hai số khách lấy từ một lượt `fetchInboxReport` (đo từ máy: 7 ngày 2,9 giây, 26 ngày 4,4 giây, 91 ngày 7,3 giây), bỏ bản nhẹ `fetchStaffData`.
- 26/12, sửa tiếp: cột "Khách SMAX (khách mới)" gọi lại là "Data"; "Khách đến / Tiềm năng" thành "Khách đến / Data" và hiện cả số khách đến ("30 - 11%"); số 0 trong bảng hiện "-".
- Cột Data áp dụng ở cả `/reports` và `/reports/telesales`.

## Capabilities

### New Capabilities

### Modified Capabilities
- `kpi-definitions`: định nghĩa Data và Tỉ lệ đặt lịch theo Telesales.

## Impact
- `app/api/telesales-data/route.ts` (mới), `lib/{smax-inbox,smax-threads,telesales-report,marketing}.ts`, `app/(app)/reports/`, `components/reports/telesales-report-view.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`.
- Không đổi DB.
