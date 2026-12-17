## 0. Chốt với sếp

- [ ] 0.1 Số buổi của từng dịch vụ chính; đồng ý chỉ admin nhập số âm

## 1. DB

- [ ] 1.1 Điều kiện tiền cho `delete_treatment_card_item` (RPC sửa dòng: xem `card-item-change`)
- [ ] 1.2 `treatment_card_payments_guard`: số âm chỉ admin
- [ ] 1.3 `services.default_sessions int not null default 1` (check 1–100)
- [ ] 1.4 Thử trong transaction rollback: xoá dịch vụ dưới mức đã thu, số âm của người không phải admin

## 2. Server + lib

- [ ] 2.1 `addCardItems` truyền mốc hôm nay cho vùng chưa có tour
- [ ] 2.2 `createCard` bắt lỗi lộ trình riêng
- [ ] 2.3 `usageOf` tách "đã tạo" / "đã làm"; `cardStatus`, `cardRefundRange` dùng "đã làm" (+ test)
- [ ] 2.4 `confirmPlannedTour` xét theo vùng (+ test hàm chọn bước đầu)

## 3. UI

- [ ] 3.1 Form thu/hoàn khi công nợ ≠ 0
- [ ] 3.2 Số buổi mặc định ở drawer bán thẻ và trang Dịch vụ; i18n vi / en / id

## 4. Dọn dữ liệu + kiểm chứng

- [ ] 4.1 Danh sách dòng upsale giả (từ `card_audit`: dòng cùng nhóm bị xoá trong cùng thẻ) → sếp duyệt → bỏ cờ
- [ ] 4.2 Lập lại lộ trình 4 thẻ bị mất, hỏi tiệm khách đã làm chưa
- [ ] 4.3 tsc + eslint + test; `supabase/checks/money.sql`; xem trên trình duyệt
