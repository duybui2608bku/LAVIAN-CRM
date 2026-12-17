## Why

Thẻ import từ sheet bị khoá "chỉ xem" nên không tạo được tour. Khách cũ quay lại, nhân viên phải **nhập lại thẻ mới**. Đo trên DB 12/12/2026:

- 27 thẻ CRM tạo 10–12/12 trùng khách + trùng tổng tiền với thẻ sheet (cách ≤ 20 ngày): giá trị 111.500.000 Rp, đã thu 100.000.000 Rp. 25/27 do tài khoản Leader nhập. Việc nhập lại còn tiếp diễn.
- Hệ quả dây chuyền: nguồn "Tất cả" cộng doanh thu 2 lần; nguồn "CRM" ghi tiền vào 10–12/12 thay vì ngày thu thật 1–3/12; hoa hồng tính cho Leader; 26/35 tour quá ngày chưa có Master thuộc các thẻ này.
- Cọc đã nằm trong khoản thu của thẻ sheet (`Sheet: Dp`) nhưng `customers.deposit_amount` vẫn còn → 5 thẻ đã trừ cọc lần 2 (700.000 Rp), 28 khách khác sẽ bị (3.400.000 Rp).

## What Changes

- Nút **"Dùng tiếp thẻ này"** trên thẻ sheet: chuyển thẻ sheet thành thẻ CRM bình thường (giữ mã SH…, DV, khoản thu, ngày thu thật) → tạo tour, bán thêm, hoàn được như thẻ khác.
- Drawer bán thẻ: khách có thẻ sheet trong 60 ngày → cảnh báo kèm nút mở thẻ đó, trước khi cho bán thẻ mới.
- Khoá thẻ sheet chặn thêm DELETE dòng DV / khoản thu (hiện chỉ chặn thêm, sửa).
- Dọn dữ liệu (sau khi sếp duyệt danh sách): giữ thẻ CRM đã có tour, huỷ thẻ sheet trùng, trả `paid_at` + `created_at` về ngày thật; đưa cọc đã tính về 0.

## Capabilities

### New Capabilities
- `sheet-card-adoption`: chuyển thẻ sheet thành thẻ CRM, chặn nhập trùng.

### Modified Capabilities

## Impact

- Migration mới: RPC `adopt_sheet_card`, sửa `sheet_card_readonly`; script dữ liệu riêng chạy 1 lần.
- `app/(app)/cards/actions.ts`, `components/cards/{card-drawer,card-items-drawer}.tsx`, `messages/{vi,en,id}.json`
- Báo cáo tháng 12 đổi số sau khi dọn → báo sếp trước.
