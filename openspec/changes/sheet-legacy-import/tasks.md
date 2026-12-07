# Tasks: sheet-legacy-import

## 1. Chuẩn hoá offline (`scripts/sheet-import/`)
- [x] 1.1 Đọc xlsx → bảng dòng theo nhóm tab (lịch hẹn / CS / lead), nhận dòng tiêu đề ngày, suy năm từ tên tab
- [x] 1.2 Chuẩn hoá SĐT (khớp `formatPhone`), ngày, giờ, nguồn, nhân viên (`mappings.yaml` bí danh)
- [x] 1.3 Bóc KETERANGAN → thẻ (dịch vụ, giá con, Price, Voucher, Dp, Paid nhiều lần, phương thức, ghi chú gốc) + test với ~30 ô mẫu
- [x] 1.4 Bóc cột buổi làm → `sheet_sessions`
- [x] 1.5 Gộp khách theo SĐT; gộp thẻ trùng giữa các tab; đối chiếu khách / thẻ / lịch hẹn CRM hiện có
- [x] 1.6 Xuất `out/review/money_to_fix.csv`, `services_pending.csv`, `wave1_cards.csv`, `out/summary.txt` (thay `review.xlsx`; chưa so tab REPORT — tab này không khớp ngày nào khi khảo sát)

## 2. Database
- [x] 2.1 Migration `sheet_ref` (3 bảng) + `customers.sheet_sessions` + guard thẻ sheet chỉ xem + kiểm trigger thông báo
- [x] 2.2 `build_sql.py` sinh file insert theo lô (`on conflict (sheet_ref) do nothing`) + file hoàn tác

## 3. App
- [x] 3.1 Loại thẻ sheet khỏi lộ trình tour, CSKH, hoa hồng Sales
- [x] 3.2 Tag "Từ sheet" + ẩn thao tác ở `/cards` và drawer thẻ; bộ lọc Nguồn ở báo cáo doanh thu
- [x] 3.3 Khối "Lịch sử buổi làm (sheet)" trong 360°; i18n vi/en/id

## 4. Đẩy dữ liệu
- [ ] 4.1 Người dùng duyệt `review.xlsx`, chốt bảng ánh xạ dịch vụ / nhân viên
- [ ] 4.2 Chạy migration + lô thử 1 tháng (08/2026), đối chiếu tổng với tab REPORT / sheet
- [ ] 4.3 Chạy toàn bộ lô; kiểm tra lại số khách / thẻ / doanh thu theo tháng; chạy lại 1 lô để xác nhận idempotent
- [ ] 4.4 tsc + eslint + test (đã qua); xem 360° và `/cards` trên trình duyệt (chưa); ghi memory-bank
- [x] 4.0 Chạy thử lô mẫu (migration + 6 khách + 4 thẻ) trong `begin … rollback` trên DB thật — khớp số, không sinh thông báo
