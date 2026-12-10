## Why

Sales bán gói VIP theo kiểu: dòng **VIP Sulam Alis** + thêm **Nano Lip / Collagen Lip** bên dưới trong cùng 1 hoá đơn. Quy tắc "Thẻ Mày hoặc thẻ Môi" (chốt 2026-11-27, change `card-tour-single-source`) khoá mọi DV Môi khi thẻ đã có VIP → không bán được, đặt tour cũng chỉ chọn được "VIP", không tách được tour mày / môi. Người dùng chốt 2026-12-10: **gói VIP được bán cả 2 vùng trong 1 thẻ**.

## What Changes

- Thẻ có DV tạo tour tên bắt đầu bằng **"VIP"** (đang dùng, chưa hoàn) — hoặc DV đang thêm là VIP — thì **không áp** chặn vùng Mày / Môi.
- Vẫn giữ "mỗi nhóm 1 DV tạo tour" (VIP + Nano Lip được; VIP + Ombre vẫn chặn vì cùng nhóm Alis).
- Áp ở 3 lớp: `areaTaken` (`lib/cards.ts`, drawer + server `areaMixed`) và trigger DB `treatment_card_items_group_guard`.
- Nhận diện VIP theo tên (`/^VIP/i`), giống cách đang nhận Laser / Plasma theo tên — không thêm cột DB, không thêm UI.
- Tour, lộ trình dự kiến, nhắc dặm đã tính riêng từng vùng trong 1 thẻ → không phải sửa: thẻ VIP có 2 dòng (VIP mày, Nano Lip môi) nên đặt tour chọn được từng dòng.

## Impact

- Code: `lib/cards.ts`, `lib/cards.test.ts`, `app/(app)/cards/actions.ts` (select thêm `name`).
- DB: migration `20261210180000_vip_card_two_areas.sql` (thay hàm trigger).
- Đổi tên DV VIP mà bỏ chữ "VIP" ở đầu → mất ngoại lệ.
