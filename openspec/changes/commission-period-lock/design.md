## Context

Mọi con số tiền đều suy ra từ dòng gốc (`treatment_card_payments`, `deposit_used`, `refund_amount`, tour). Cách này đúng và dễ kiểm; thứ thiếu là một ngày mà sau đó dòng gốc đứng yên.

## Goals / Non-Goals

**Goals:** mở lại báo cáo tháng 12 vào tháng 3 vẫn ra đúng số đã trả.

**Non-Goals:** hệ thống lương; khoá các trường không liên quan tiền (ghi chú, ảnh, địa chỉ).

## Decisions

1. **Khoá dòng gốc, không chụp báo cáo.** Một ngày `locked_through` trong bảng 1 dòng, hàm `is_locked(date)` dùng chung cho các trigger. Bảng chụp theo người theo kỳ sẽ sinh ra hai nguồn sự thật.
2. **Áp cho cả admin.** Muốn sửa kỳ cũ phải lùi ngày chốt (có nhật ký ai lùi, khi nào) hoặc ghi điều chỉnh ở kỳ hiện tại. Nếu admin đi vòng được thì khoá không có giá trị.
3. **Ngày của từng loại tiền** giữ như báo cáo hiện nay, theo giờ VN: khoản thu = `paid_at`; cọc trừ vào thẻ = ngày tạo thẻ; hoàn = `refunded_at`.
4. **Huỷ thẻ có tiền trong kỳ đã chốt bị chặn;** dùng hoàn thẻ, vì hoàn trừ vào ngày hoàn.
5. **Công ghi lúc xác nhận:** trigger đặt `commission_amount` (cùng công thức `tourCommission`) và `commission_on = greatest(tour_date, locked_through + 1)`. Bỏ xác nhận thì xoá cả hai; bị chặn khi `commission_on` đã chốt. Công thức có ở SQL và TS, nên test so hai bên trên cùng bộ ca.
6. **Người bán tính lúc đọc** (`sales_id`, trống lấy `created_by`), không thêm cột vào thẻ. Trigger chặn đổi `sales_id` của lịch có thẻ đã phát sinh tiền trong kỳ chốt.

## Risks / Trade-offs

- [Đổi người bán làm hoa hồng tháng 11–12 khác số đang hiện] → xuất bảng so sánh cũ / mới cho sếp duyệt trước khi deploy.
- [Chốt khi dữ liệu còn sai] → danh sách việc còn treo hiện ngay trong hộp chốt; lùi ngày chốt được.
- [Import sheet ghi dữ liệu ngày cũ] → chỉ khoá dòng CRM (`sheet_ref is null`).

## Migration Plan

Dump → migration với `locked_through = null` (chưa khoá gì) → deploy → sếp duyệt bảng so sánh → chốt đến 31/12 sau khi dọn xong tour.

## Open Questions

- Hoa hồng Sales của thẻ do admin nhập hộ: theo người bán trên lịch, đúng không?
- Công Master trả theo ngày làm hay ngày xác nhận? Đề xuất: ngày làm, trừ khi kỳ đó đã chốt.
