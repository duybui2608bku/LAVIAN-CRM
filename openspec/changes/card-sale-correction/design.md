## Context

Giá dòng thẻ không có grant UPDATE cho người dùng: đúng, vì giá là gốc của doanh thu và công. Vấn đề là không có đường sửa chính thống nên người dùng đi đường vòng.

## Goals / Non-Goals

**Goals:** một thao tác "Sửa" đúng nghĩa; không còn lý do thêm rồi xoá.

**Non-Goals:** sửa dòng đã có tour thật (phải hoàn hoặc admin xử lý); đổi công thức voucher; chia giá gói VIP giữa mày và môi (chờ sếp).

## Decisions

> Mục 1 và 2 đã tách sang `card-item-change`, điều kiện đã đổi (sửa được đến khi Master nhận tour).

1. **RPC `update_treatment_card_item(p_item_id, p_service_id, p_price)`**, security definer, đòi `cards.edit`, khoá thẻ. Không mở grant cột `price`: điều kiện tiền phải kiểm trong cùng transaction.
2. **Đổi sang dịch vụ khác nhóm được**, trigger trùng nhóm hiện có vẫn áp dụng. Tour dự kiến của dòng xoá và sinh lại vì trigger không cho đổi dịch vụ của tour.
3. **Một điều kiện tiền dùng chung cho sửa và xoá:** `Σ giá còn lại − voucher ≥ cọc đã trừ + đã thu`, và `Σ giá còn lại ≥ voucher`.
4. **Không tự đoán "xoá rồi thêm = sửa".** Có nút Sửa rồi thì "Bán thêm" luôn là bán thêm. Dữ liệu cũ dọn 1 lần theo danh sách từ `card_audit`.
5. **Mốc lộ trình khi bán thêm = hôm nay** (giờ VN), truyền từ `addCardItems`, chỉ cho vùng chưa có tour. Không đặt mặc định trong `syncRoadmap`, vì hàm này còn chạy ở thao tác khác và sẽ sinh tour ngoài ý muốn.
6. **Số âm chỉ admin:** kiểm trong `treatment_card_payments_guard` bằng `is_admin()`; form ẩn dấu âm với người khác. Sales vẫn có đường Yêu cầu hoàn.

## Risks / Trade-offs

- [Giảm giá sau khi bán để che tiền] → mọi lần sửa nằm trong `card_audit`, hiện ở lịch sử thẻ; không sửa dưới số đã thu.
- [Đổi cách tính "đã làm" làm nhiều thẻ đang "Hoàn thành" quay lại "Đang dùng"] → đúng thực tế (26 thẻ có tour chưa ai nhận), báo trước cho Sales.

## Migration Plan

Dump → migration → deploy → dọn cờ upsale + lộ trình theo danh sách đã duyệt → chạy `supabase/checks/money.sql`.

## Open Questions

- Mỗi dịch vụ chính gồm mấy buổi? Trước khi sếp trả lời, `default_sessions = 1`, không đổi hành vi.
- Sếp đồng ý đổi quyết định 30/11 về số âm?
