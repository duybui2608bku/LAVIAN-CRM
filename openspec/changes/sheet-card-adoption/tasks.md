## 0. Chốt với sếp

- [ ] 0.1 Hỏi Leader lý do nhập lại; tạm dừng nhập lại trong lúc chờ
- [x] 0.2 Xuất danh sách thẻ trùng (mã CRM, mã SH, tổng, đã thu, ngày) cho sếp duyệt từng dòng — chủ dự án duyệt 14/12: giữ thẻ CRM, huỷ thẻ sheet

## 1. DB

- [x] 1.1 Migration: `sheet_card_readonly` cho qua khi có cờ phiên, thêm chặn DELETE ở items + payments; RPC `adopt_sheet_card` — `20261212140000_sheet_card_adopt.sql`, đã chạy trên DB thật 12/12
- [x] 1.2 Kiểm trong transaction rollback: chuyển, chuyển lần 2, xoá dòng thẻ sheet, cọc không trừ lại — đã thử trên Postgres giả lập (PGlite) và trên DB thật 12/12 trong giao dịch tự huỷ

## 2. App

- [x] 2.1 Action `adoptSheetCard` + nút trong drawer thẻ sheet (hỏi xác nhận)
- [x] 2.2 Cảnh báo ở drawer bán thẻ
- [x] 2.3 i18n vi / en / id

## 3. Dọn dữ liệu (sau 0.2, có dump)

- [ ] 3.1 Script 1 lần: huỷ thẻ sheet trùng, trả ngày thật, ghi chú đối chiếu 2 mã — đã huỷ 24 thẻ khớp tuyệt đối (`scripts/sheet-import/dedupe-20261214.sql`); xử lý thêm ALIS0064, ALIS0065 (`dedupe-20261214-2.sql`); sửa ALIS0059, ALIS0062, BIBIR0066 + huỷ 4 thẻ sheet (`dedupe-20261214-3.sql`); ALIS0111 / SH01681 giữ cả hai; chưa trả ngày thật cho các khoản thu nhập bù
- [ ] 3.2 Cọc: 28 khách có `Sheet: Dp` chưa có thẻ CRM → về 0; 4 khách lệch số xem tay
- [ ] 3.3 So doanh thu trước/sau theo ngày và theo nguồn, gửi sếp

## 4. Kiểm chứng

- [ ] 4.1 tsc + eslint + test; xem trên trình duyệt bằng thẻ test — tsc, eslint, test, build đạt; chưa xem trên trình duyệt
