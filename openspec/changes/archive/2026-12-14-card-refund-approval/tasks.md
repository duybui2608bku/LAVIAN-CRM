## 1. DB

- [x] 1.1 Migration `20261130130000_card_refund_approval.sql`: cột `refund_request_*` trên `treatment_cards`; RPC `request_card_refund`; `refund_treatment_card` chỉ admin; grant update cột yêu cầu (RLS admin) để từ chối; thông báo yêu cầu / từ chối / duyệt

## 2. Server + lib

- [x] 2.1 `refundCard`: admin → hoàn ngay, khác → `request_card_refund`; `rejectCardRefund` (admin)
- [x] 2.2 `types/card.ts` + `CARD_FIELDS`; `cardStatus` thêm `refundPending`; `auditEntries` ghi yêu cầu / từ chối; `notificationParts` 2 kind mới

## 3. UI

- [x] 3.1 Drawer thẻ: Sales thấy "Chờ duyệt hoàn" thay nút; admin thấy Duyệt hoàn (form điền sẵn) + Từ chối; Huỷ thẻ chỉ hiện khi huỷ được
- [x] 3.2 Trang Thẻ: trạng thái + bộ lọc Chờ duyệt hoàn; i18n vi / en

## 4. Kiểm tra

- [x] 4.1 tsc + eslint + `node --test`
- [x] 4.2 Chạy migration trên DB
- [x] 4.3 Xem trên trình duyệt (đóng 14/12/2026: đã chạy thật từ 30/11, không có biên bản xem riêng)
