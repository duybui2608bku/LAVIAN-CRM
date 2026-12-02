# Design: tour-master-upsell

## Quyền
- Key `tour.upsell` thuộc module `tour` → tick ở ma trận quyền tự kèm `tour.view` (không kèm `cards.view`, nên Master không thấy menu Thẻ / khoản thu).
- `CardMe` thêm `canUpsell` (`cards.edit` || `tour.upsell`) và `finance` (có `cards.view|edit|delete`). `finance = false` → drawer thẻ ẩn mọi phần tiền thu / lịch sử / hoàn / huỷ / in.

## DB (RLS là chốt chặn)
- `treatment_cards_read`: thêm `tour.upsell` (đọc thẻ để mở drawer; `treatment_card_payments` vẫn không đọc được → embed `payments` trả rỗng).
- `treatment_card_items_upsell` (INSERT): `has_permission('tour.upsell') and is_upsale and created_by = auth.uid() and refunded_at is null and refund_amount is null`. Trigger `treatment_card_items_group_guard` vẫn chặn thẻ huỷ / hoàn, trùng nhóm, lẫn vùng.
- Không thêm UPDATE / DELETE cho Master → không sửa buổi, xoá DV, hoàn DV.

## Lộ trình dự kiến
`syncRoadmap` sửa / xoá tour dự kiến (technician_id null) → `tours_staff_guard` chặn Master. Sau khi server đã kiểm quyền + insert DV thành công dưới RLS của người gọi, gọi `syncRoadmap(createAdminClient(), cardId)` nếu người gọi không có `cards.edit`. Chỉ đụng tour dự kiến của đúng thẻ đó.

## Trang Tour
- `page.tsx`: nếu `cardMe.finance || cardMe.canUpsell`: từ `card_item_id` của tour tháng (+ tour chờ nhận) → `treatment_card_items(id,card_id)` → `treatment_cards` (`CARD_FIELDS`) → tour gắn các thẻ đó (lộ trình).
- `tour-view.tsx`: cột Khách hàng có icon `CreditCard` (opacity 0, `group-hover`) mở `CardDrawer`; danh sách thẻ trên điện thoại có nút luôn hiện.
