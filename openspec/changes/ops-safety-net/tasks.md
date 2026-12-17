## 0. Chủ repo / sếp (làm trước, không code)

- [ ] 0.1 GitHub → Settings → đổi repo sang **private**; kiểm Vercel vẫn deploy
- [ ] 0.2 Nâng Supabase Pro; kiểm mục Backups có bản hằng ngày; bật leaked-password protection
- [ ] 0.3 Trong lúc chờ 0.2: dump tay 1 bản, cất nơi riêng tư

## 1. Dữ liệu khách trong repo

- [x] 1.1 Thay SĐT thật bằng số giả (`0812 0000 00xx`) ở test, comment, spec, nhật ký; chạy lại test — 13 số, test đạt
- [x] 1.2 `git rm --cached docs/user-guide/*.mp4` + `.gitignore`; xác nhận bản ở bucket `documents` xem được trước khi gỡ — 4/5 video có ở bucket; `LAVIAN-CRM-Telesales-Guide.mp4` (bản cũ) chỉ còn trên máy

## 2. Sao lưu + migration

- [x] 2.1 `scripts/db-dump.ps1` (đọc chuỗi kết nối từ biến môi trường, ghi ra ngoài repo) — đã thử các nhánh chặn; chưa dump thật vì máy chưa có pg_dump và chuỗi kết nối
- [ ] 2.2 Baseline schema + dời file cũ sang `supabase/migrations_archive/` kèm README "KHÔNG CHẠY LẠI" — chờ bản dump
- [ ] 2.3 Ghi baseline vào sổ; dựng thử DB trống để so catalog — chờ 2.2
- [ ] 2.4 Hỏi người dùng rồi cập nhật `CLAUDE.md` §4

## 3. Kiểm tra tự động

- [x] 3.1 Script `test`, `typecheck`; workflow `ci.yml` — chạy đạt trên máy; CI đạt ở PR #250
- [x] 3.2 `supabase/checks/money.sql` — 9 kiểm tra; mục 1–8 = 0 trên DB thật
- [x] 3.3 `normalizeError` ghi log lỗi ngoài dự kiến (không kèm SĐT / nội dung tin); `.env.example`

## 4. Kiểm chứng

- [ ] 4.1 PR thử có test hỏng → CI đỏ; sửa → xanh
- [ ] 4.2 Khôi phục thử 1 bảng từ bản dump vào DB trống
