## Why

Chủ dự án cần một trang xem tiền vào, chi phí, còn lại trong kỳ. Bản demo có phần phải nhập tay (tồn quỹ, sao kê, kiểm két); chủ dự án chốt 02/01/2027: không nhập số liệu, bỏ chi tiết thừa, số phải chính xác.

## What Changes

- Trang mới **Báo cáo tài chính** (`/finance`, chỉ quản trị viên), mọi số tự tính từ dữ liệu CRM và Facebook Ads.
- 8 ô số, bảng Thực thu theo phương thức, bảng Chi phí, bảng Theo ngày. Lọc theo khoảng ngày, mặc định 7 ngày gần nhất.

**Không làm** vì CRM không có dữ liệu, làm là đoán: tồn đầu / cuối kỳ, chờ về, phí cà thẻ, đối chiếu sao kê, kiểm két, số dư ngân hàng, chi khác (lương, mặt bằng, vật tư).

## Impact

- Không đổi DB. Số cũ ở các báo cáo khác không đổi.
- `lib/finance.ts` (+ test), `lib/cash.ts` (thêm phương thức vào từng dòng tiền), `app/(app)/finance/`, `components/finance/`, `lib/menu.ts`, `app-shell.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`.
