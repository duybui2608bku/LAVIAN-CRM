## Why

Lịch nghỉ chưa có ngày lễ, nhân viên và quản lý phải tra lịch ngoài khi xin / duyệt nghỉ.

## What Changes

- **Lịch nghỉ** (`/leave/calendar`) hiện 18 ngày lễ và 8 ngày nghỉ chung (cuti bersama) năm 2027 của Indonesia, theo danh sách chủ dự án gửi 24/12/2026, đã đối chiếu SKB 3 Menteri: số ngày màu đỏ, tên lễ cạnh số ngày (máy tính) và ở panel ngày đang chọn.
- Ngày lễ để trong mã (`lib/holidays.ts`), mỗi năm thêm một lần khi chính phủ công bố.

**Không làm:** bảng DB / màn quản lý ngày lễ; trừ ngày lễ khi đếm ngày nghỉ; chặn hay đổi luật tự duyệt vào ngày lễ.

## Capabilities

### New Capabilities

### Modified Capabilities
- `staff-leave-requests`: lịch nghỉ hiện ngày lễ.

## Impact

- Không đổi DB.
- `lib/holidays.ts` (+ test), `components/leave/leave-calendar.tsx`, `messages/{vi,en,id}.json`
