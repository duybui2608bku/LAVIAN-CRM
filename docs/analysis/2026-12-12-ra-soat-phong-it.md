# Rà soát phòng IT — 12/12/2026

8 agent chỉ đọc (phễu khách, tiền/thẻ/tour, dữ liệu/KPI, DBA, bảo mật, kiến trúc, UX, QA/vận hành). ✅ = trưởng nhóm đã kiểm lại trên mã / DB. Không nhãn = phát hiện của agent, chưa kiểm lại.
**KHÔNG đẩy file này và 12 change lên GitHub khi repo còn public** (có mô tả lỗ hổng và số liệu tiền).

## 1. P0
1. ✅ Repo GitHub PUBLIC, có 9 SĐT trùng khách CRM thật.
2. ✅ Supabase gói Free; theo QA/DBA: không có sao lưu tự động, repo không có lệnh dump (DB 40 MB).
3. ✅ **Nguyên nhân gốc:** thẻ sheet bị khoá chỉ xem → nhân viên nhập lại. 27 thẻ CRM trùng khách + tổng tiền với thẻ sheet, giá trị 111,5 tr, đã thu 100 tr Rp bị ghi 2 lần. 25/29 thẻ do Leader (admin) tạo là loại này → "hoa hồng trả nhầm admin" chủ yếu từ đây; 26/35 tour quá ngày chưa Master cũng vậy. (Agent dữ liệu báo "không trùng" vì chỉ xét ±3 ngày; độ lệch thật 9–17 ngày.)
4. ✅ 173/263 lịch CRM đã qua ngày vẫn "Chưa đến"; 54 lịch có thẻ bán đúng ngày hẹn → tỉ lệ đến cơ sở sai.
5. ✅ 0/58 tour thật được xác nhận; 35 tour quá ngày chưa Master; 23 tour dự kiến quá ngày chưa chốt.
6. ✅ 10 thẻ bán quá 2 ngày chưa có khoản thu hay cọc, 61,5 tr Rp: ALIS0022, 0026, 0028–0034, BIBIR0027. Chưa rõ khách chưa trả hay quên ghi.

## 2. Lộ trình 12 change
| Đợt | Change | Trạng thái |
|---|---|---|
| 1 (14–18/12) | `ops-safety-net`, `sheet-card-adoption`, `role-access-quick-fixes`, `rls-tighten-sales-tour` | Đã viết |
| 2 (21–25/12) | `close-overdue-visits`, `card-sale-correction`, `customer-stage-recovery` | Đã viết |
| 3 (28/12–08/01) | `commission-period-lock` (trước kỳ lương T12), `report-kpi-truth` | Đã viết |
| 4 (tháng 1) | `private-customer-photos`, `codebase-slim-down`, `docs-spec-baseline` | Đã viết |

### Thứ tự và việc chặn
Chi tiết từng change ở `openspec/changes/<tên>/`. Tất cả đã đạt `openspec validate --strict`, chưa code.

| Change | Cần xong trước | Chờ sếp chốt (mục 3) |
|---|---|---|
| `close-overdue-visits` | `sheet-card-adoption` | 5, 9 |
| `card-sale-correction` | – | 4, 7 |
| `customer-stage-recovery` | – | 6 (không chặn), 10 |
| `commission-period-lock` | `sheet-card-adoption`, `close-overdue-visits` | 2, 3 |
| `report-kpi-truth` | – | 11 |
| `private-customer-photos` | `ops-safety-net` (sao lưu cả ảnh) | 12 |
| `codebase-slim-down` | đợt 2, 3 (đụng chung file) | – |
| `docs-spec-baseline` | tất cả | – |

Đổi quyết định cũ: số âm chỉ admin (30/11), hoa hồng theo người bán trên lịch (22/11), thẻ Data ở `/customers` bỏ cộng khách sheet (11/12).

**Cố ý không làm:** Sentry, staging riêng, type sinh từ DB, thêm index, cắt nhỏ app-shell / card-drawer / lead-form, gộp trang báo cáo khi chưa hỏi sếp dùng trang nào.

## 3. Sếp cần chốt (phương án khuyên dùng)
1. Nhập lại thẻ sheet có chủ ý không? → dừng; giữ thẻ CRM, huỷ thẻ sheet trùng.
2. Hoa hồng Sales cho ai? → Sales của lịch hẹn (đổi quyết định 22/11).
3. Công Master chỉ trả tour đã xác nhận? → có, xác nhận hàng tuần.
4. Nhập số âm có cần admin? → có (đổi quyết định 30/11).
5. Thêm trạng thái "Không đến"? → có.
6. Khách cọc không đến: giữ bao lâu? → 30–60 ngày.
7. Giá trọn gói gồm mấy buổi? → đặt mặc định theo DV; hiện mọi DV chính là 1 buổi nên CSKH không được nhắc Dặm.
8. Voucher Sales (25/27 mã đã dùng phát tại quầy) → theo dõi theo % doanh số.
9. Ai chốt Master cuối ngày? → admin gán, Sales nhắc trước khi đóng lịch.
10. 142 khách đã có thẻ (hầu hết là thẻ sheet) chưa ở "Đã mua": nâng lên không? → có, chạy 1 lần sau `sheet-card-adoption`.
11. Thẻ Data ở trang Khách hàng chỉ đếm khách CRM? → có, muốn xem sheet thì chọn nguồn. Tài khoản quảng cáo dùng tiền gì, có tài khoản thứ ba không?
12. Ai liên hệ chủ CDN để xoá 128 ảnh khách cũ?
