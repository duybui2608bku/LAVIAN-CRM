## Context

App có 3 lớp: `proxy.ts` → server action → RLS. Lớp RLS đang lỏng ở 3 bảng. Bảng tiền thẻ (`treatment_cards`, items, payments) đã chặt, giữ nguyên.

## Goals / Non-Goals

**Goals:** gọi thẳng REST không làm được gì hơn UI ở tiền, hoa hồng, trạng thái đến, xoá.
**Non-Goals:** giới hạn Master chỉ đọc thẻ có tour của mình (đọc, không ghi; làm sau nếu sếp muốn); rate-limit lead-form.

## Decisions

1. **Trigger thay vì tách quyền cột.** Column grant áp cho mọi vai trò `authenticated` như nhau, không phân được Sales với Telesales. Trigger BEFORE UPDATE đọc bộ phận giống mẫu `tours_staff_guard` đang chạy.
2. **RPC hẹp cho phần Sales vẫn cần ghi vào khách:** `set_customer_address`, `append_notes`/`remove_note` đổi sang security definer + tự kiểm quyền theo bảng. Không mở lại `customers_update`.
3. **Audit dùng bảng có sẵn** `card_audit` (hàm ghi được khi không có thẻ, chỉ admin đọc). Chỉ ghi khi 6 cột nhạy cảm đổi, không ghi mọi lần lưu.
4. **Lead-form dùng service key** nên `auth.uid()` rỗng → action truyền id người thao tác qua `set_config` trong cùng RPC, nếu không audit mất tên người sửa cọc.
5. **Thứ tự:** deploy app dùng RPC mới trước, siết policy sau. Làm ngược lại thì Sales lỗi khi lưu địa chỉ.

## Risks / Trade-offs

- [Siết quá tay làm gãy luồng thật] → kịch bản rollback cho 5 vai trò × các thao tác ghi đang có; giữ sẵn câu tạo lại policy cũ.
- [Chặn nhúng nhầm domain SMAX] → bật chế độ report-only trước, lấy domain thật rồi mới chặn.
