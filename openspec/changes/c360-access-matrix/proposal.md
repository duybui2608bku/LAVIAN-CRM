## Why

Hồ sơ khách 360° mới mở được ở 6 trang và gần như ai mở được cũng thấy hết (chỉ ẩn tiền và ảnh trước/sau). Quyền DB vênh: Master (chỉ `tour.*`) không mở được 360°; Telesales (không `cards/tour.view`) mở được nhưng tab Dịch vụ trống thẻ / tour. Người dùng chốt 2026-12-03: làm theo bảng đề xuất.

## Ma trận (1 nơi duy nhất: `c360Access` ở `lib/customer-360.ts`)

| Thông tin | Telesales | Sales | Master | Leader / Admin |
|---|---|---|---|---|
| Tên, SĐT, nguồn, nhân viên phụ trách | ✓ | ✓ | ✓ | ✓ |
| Chân dung, nhu cầu, ghi chú | ✓ | ✓ | chỉ xem | ✓ |
| Tin nhắn SMAX, tóm tắt AI | ✓ | ✓ | ✗ | ✓ |
| Lịch hẹn, lịch sử thay đổi | ✓ | ✓ | chỉ lịch của mình | ✓ |
| Thẻ, DV, lịch trình tour (không tiền) | ✓ | ✓ | ✓ | ✓ |
| Tiền | ✗ | ✓ | ✗ | ✓ |
| Ảnh trước/sau | ✗ | ✓ | ✓ | ✓ |

Leader = Leader Telesales (`telesales_leader`). Phạm vi khách: giữ như cũ (mọi khách); Master chỉ khách có tour.

## What Changes

- **Server (`getCustomer360`)**: ai có 1 trong `customers.view`, `appointments.view/edit`, `cards.view`, `care.view`, `tour.view` được mở. Kiểm ma trận trong code rồi đọc bằng client quyền server (`createAdminClient`, bỏ qua RLS) — chỉ select phần được phép (không tiền / không tin nhắn / lịch của mình…). Không nới RLS của bảng → API trực tiếp vẫn bị chặn như cũ. Không cần migration.
- **Sales trong header 360°**: `customers.sales_id`, trống thì Sales lịch hẹn gần nhất (cùng cách trang CSKH).
- **Popup**: ẩn tab Tin nhắn khi không được xem; Master không có ô ghi / nút Ghi chú nhanh / sửa chân dung / nhu cầu (chỉ xem).
- **Mở 360° ở thêm trang**: Tour (tên khách ở bảng + thẻ điện thoại), Lịch sử tour & upsale, drawer Người giới thiệu (danh sách khách được giới thiệu).

## Impact

`lib/customer-360.ts` (+ test), `types/customer-360.ts`, `app/(app)/customers/customer-360-actions.ts`, `components/customers/customer-360/*`, `components/tour/tour-view.tsx`, `components/upsells/upsells-view.tsx`, `app/(app)/upsells/page.tsx`, `components/referrals/referrals-view.tsx`, `messages/{vi,en}.json`.
