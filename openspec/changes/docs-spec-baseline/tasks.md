## 1. Change cũ

- [x] 1.1 Với change đã xong 100%: đối chiếu commit trên `main` rồi lưu trữ (`--skip-specs`, vì spec nền viết mới) — 58 change
- [x] 1.2 Change chỉ còn ô "xem trình duyệt" và đã chạy thật trên 2 tuần: đánh dấu đã dùng thực tế, lưu trữ — 44 change có mặt từ 30/11 trở về trước; change mới hơn để lại
- [x] 1.3 Xoá 6 change bỏ dở; ghi lý do — mã của cả 6 không còn trong `app/api`; lịch sử còn trong git
- [x] 1.4 Danh sách việc thật còn dở: `pancake-wa-ad-attribution`, `fix-ig-booking-old-ads`, `sheet-legacy-import` 5.3, thử iframe SMAX và PWA — mục "Việc thật còn dở" ở memory bank

## 2. Spec nền

- [x] 2.1 `permissions-matrix` (từ `has_permission`, RLS, `c360Access`)
- [x] 2.2 `treatment-cards`, `tour-roadmap-commission`
- [x] 2.3 `appointments-status`, `customers-lead-form`
- [x] 2.4 `kpi-definitions` (từ `lib/kpi.ts`)
- [x] 2.5 `money-audit`: đối chiếu tính năng còn chạy không; không còn thì xoá — bảng đã xoá khỏi DB → xoá spec
- [x] 2.6 `openspec validate --specs --strict` — 6/6 đạt

## 3. Memory bank + cấu hình

- [x] 3.1 Dời phiên cũ sang `archive/YYYY-MM.md`; so tổng số dòng trước / sau để chắc không mất — 2.744 dòng trước = sau, khớp
- [x] 3.2 Viết lại tổng quan; bỏ 3 câu sai đã nêu
- [ ] 3.3 `openspec/config.yaml`: bối cảnh; `CLAUDE.md`: 1 dòng quy tắc — `config.yaml` xong; dòng trong `CLAUDE.md` chờ chủ dự án đồng ý
- [ ] 3.4 Sếp / đội duyệt 6 spec nền
