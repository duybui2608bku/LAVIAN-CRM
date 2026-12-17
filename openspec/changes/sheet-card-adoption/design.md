## Context

`treatment_cards.sheet_ref` khác null = thẻ import. Trigger `sheet_card_readonly` chặn mọi ghi. App dựa vào `sheet_ref` để ẩn/hiện, lọc nguồn báo cáo, loại khỏi CSKH.

## Goals / Non-Goals

**Goals:** khách cũ làm tiếp được trên đúng thẻ cũ; không còn lý do nhập lại; doanh thu đúng 1 lần, đúng ngày.

**Non-Goals:** chuyển hàng loạt 1.967 thẻ; sửa 337 khối tiền sheet còn chờ kế toán.

## Decisions

1. **Chuyển thẻ (xoá `sheet_ref`) thay vì nới khoá cho tour.** Nới khoá phải sửa riêng từng nơi: CSKH, lộ trình, bán thêm, hoàn tiền, báo cáo. Xoá `sheet_ref` thì mọi nơi tự coi là thẻ CRM, không thêm nhánh mã.
2. **Vết gốc:** `sheet_ref` cũ lưu ở `card_audit` (trigger có sẵn) và ghi vào `note` của thẻ. Script import dùng id cố định theo `sheet_ref` + `on conflict` nên chạy lại không sinh trùng.
3. **RPC là đường duy nhất:** `adopt_sheet_card(p_card_id)` security definer, đòi `cards.edit`, khoá dòng thẻ, bật cờ phiên cục bộ (`set_config(..., true)`) để trigger cho qua. Gọi lại lần 2 → không làm gì.
4. **Cọc:** khi chuyển, nếu thẻ có khoản thu `Sheet: Dp` thì trừ phần đó khỏi `customers.deposit_amount` chưa dùng, trong cùng transaction.
5. **Dọn 27 thẻ trùng: giữ thẻ CRM, huỷ thẻ sheet.** Thẻ CRM đã có tour thật và ảnh; tour không chuyển được sang dòng thẻ khác. Ngày lấy từ thẻ sheet.

## Risks / Trade-offs

- [Chuyển nhầm thẻ của khách không quay lại] → vô hại: chỉ hiện thêm ở danh sách CRM; doanh thu vẫn nằm đúng ngày cũ.
- [Huỷ nhầm thẻ sheet không trùng] → danh sách do người duyệt từng dòng. Cần xem tay: 3 thẻ trùng tổng tiền nhưng lệch khoản thu hoặc khớp 2 thẻ sheet, và 2 thẻ lệch 100.000–200.000 Rp.
- [Doanh thu CRM các tháng cũ tăng khi chuyển thẻ] → đúng bản chất (tiền thu thật tháng đó), nhưng cần chốt kỳ trước khi trả hoa hồng (`commission-period-lock`).

## Migration Plan

Dump DB → migration RPC + trigger → deploy app → thông báo nhân viên ngừng nhập lại → sếp duyệt danh sách → chạy script dọn trong 1 transaction, so tổng trước/sau → chạy `supabase/checks/money.sql`.

## Open Questions

- Việc nhập lại có phải chủ ý của Leader không? Nếu có mục đích khác ngoài tạo tour, cần biết trước khi dọn.
