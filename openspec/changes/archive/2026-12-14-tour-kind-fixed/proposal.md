## Why

User: "bỏ cái loại đi, vì đã xác định được từ đầu rồi mà, dùng 1 cái thôi k loạn". Loại tour (Laser / Plasma / Làm mới / Dặm — cột `tours.service_detail`) đã được chọn **một lần** khi Tạo tour từ thẻ (hoặc do lộ trình tự sinh). Ô "Loại" sửa được trong drawer tour là chỗ chọn thứ hai → dễ lệch, rối. Dữ liệu thật: 5/5 tour đều có Loại và đều gắn thẻ.

## What Changes

- Drawer tour: **bỏ ô chọn Loại**; Loại hiển thị chỉ-xem cạnh tên dịch vụ ("Hairstroke 9D · Làm mới"). Giữ ô Giá trọn gói + Công.
- Server: `tourPatchSchema` bỏ `kind`; `updateTour` không còn nhánh đổi Loại. `confirmTour` chỉ cần có Master (Loại luôn có).
- Trang Tour: bỏ nhãn cảnh báo "Chưa chọn loại".
- DB: `tours.service_detail` **NOT NULL**, check constraint bỏ nhánh null.

## Impact

- Migration `20261203120000_tour_kind_not_null.sql` (chạy tay ở SQL Editor).
- Sửa: `lib/tours.ts`, `app/(app)/tour/actions.ts`, `components/tour/tour-drawer.tsx`, `components/tour/tour-view.tsx`, `messages/{vi,en}.json`.
- Không đổi luồng Tạo tour từ thẻ / lộ trình (vẫn chọn Loại ở đó). Muốn sửa Loại sai → xoá tour, tạo lại từ thẻ.
