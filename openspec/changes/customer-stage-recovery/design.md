## Context

`customers.stage` được ghi từ 5 nơi: lead-form, form khách, chuyển khách tiềm năng, trigger `sync_customer_show_up`, RPC bán thẻ. Chỉ 2 nơi cuối biết sự thật về lịch và thẻ.

## Goals / Non-Goals

**Goals:** giai đoạn không bao giờ lùi sai; mỗi khách chưa xong có đúng một người và một ngày gọi.

**Non-Goals:** đổi tên giai đoạn, thêm "Rớt".

## Decisions

1. **Một trigger BEFORE INSERT/UPDATE OF stage trên `customers` sửa giá trị, không báo lỗi.** Người dùng lưu form cũ vẫn lưu được các trường khác; giai đoạn tự về đúng mức tối thiểu. Báo lỗi sẽ chặn Telesales giữa lúc chat với khách.
   - Có thẻ CRM chưa huỷ → `purchase`.
   - Đang đặt `purchase` mà không có thẻ → giữ giá trị cũ; khách mới thì `consulting`.
   - Có lịch đã đến → ít nhất `show_up`. Có lịch chờ từ hôm nay → ít nhất `booked`.
2. **Chỉ xét thẻ CRM (`sheet_ref is null`).** Quyết định import là giữ nguyên giai đoạn của khách có thẻ sheet. Thẻ được "Dùng tiếp" (`sheet-card-adoption`) thì thành thẻ CRM và khách tự lên `purchase`.
3. **Lịch và thẻ đổi thì chạm vào khách:** trigger sẵn có của lịch và RPC thẻ gọi cùng một hàm tính giai đoạn, nên luật nằm ở 1 chỗ.
4. **Form chỉ gửi trường đã đổi** (mẫu `changes()` ở `appointment-drawer.tsx`), giải quyết luôn ghi đè người phụ trách và địa chỉ.
5. **Lỡ lịch = truy vấn, không phải trạng thái lưu.** Có lịch mới thì tự ra khỏi danh sách.
6. **Giao khách khi khoá tài khoản** trong 1 RPC: chuyển khách + lịch chờ + khoá. Không chọn người nhận thì khách về trống, hiện ở bộ lọc "Chưa có người phụ trách".

## Risks / Trade-offs

- [Trigger đè lên ý định người dùng] → form hiện giai đoạn thực lưu sau khi gửi; nhật ký khách ở `rls-tighten-sales-tour` ghi lại.
- [Vòng lặp trigger lịch ↔ khách] → hàm chỉ UPDATE khi giá trị khác, trigger khách không ghi sang bảng khác.

## Migration Plan

Dump → migration trigger + RPC → deploy app → chạy script dọn (liệt kê trước, sếp duyệt: 24 khách "Đã mua" không thẻ, 21 khách lệch, 32 khách cọc thiếu số, 30 khách của người bị khoá).

## Open Questions

- Khách cọc không đến: giữ bao lâu, hoàn hay mất? Đề xuất 30–60 ngày, admin duyệt.
- 142 khách CRM đã có thẻ (hầu hết là thẻ sheet) nhưng chưa "Đã mua": có nâng lên không?
