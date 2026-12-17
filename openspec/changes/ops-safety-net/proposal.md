## Why

Rà soát 12/12/2026 (đã kiểm lại trực tiếp):

- Repo GitHub đang **PUBLIC**, có 9 SĐT trùng khách CRM thật (trong test, comment, spec, nhật ký) và video hướng dẫn mà nhật ký ghi là có tên khách.
- DB production ở gói Supabase **Free**: không có sao lưu tự động, repo cũng không có lệnh dump. Migration và script import chạy thẳng trên DB thật.
- Sổ migration có 79 dòng / 129 file, 4 cặp trùng timestamp. Chạy lại file cũ có thể mở lại RLS hoặc lùi logic tiền mà không báo.
- Không CI: 167 test chỉ chạy khi có người nhớ gõ lệnh.

## What Changes

- **Việc của chủ repo (không code):** chuyển repo sang private; nâng Supabase Pro (sao lưu hằng ngày + thêm tài nguyên máy).
- Thay SĐT thật trong mã / test / tài liệu bằng số giả; đưa `docs/user-guide/*.mp4` ra khỏi git (app đã có video ở bucket `documents`).
- Script `scripts/db-dump.ps1`: dump schema + dữ liệu ra thư mục ngoài repo; bắt buộc chạy trước mỗi migration.
- Migration: chụp schema hiện tại thành 1 file baseline, dời 129 file cũ sang `supabase/migrations_archive/`; từ đó mỗi migration ghi sổ.
- CI 1 workflow: `npm ci` → `tsc --noEmit` → `eslint app components lib` → `node --test`. Thêm script `test`, `typecheck`.
- `supabase/checks/money.sql`: chỉ SELECT, so các công thức tiền và điều kiện toàn vẹn, kỳ vọng 0 dòng.
- `normalizeError` ghi `console.error` khi gặp lỗi ngoài dự kiến; `.env.example` bổ sung `PANCAKE_JWT`.

**Không làm đợt này:** Sentry, staging riêng, type sinh từ DB, viết lại lịch sử git (repo 0 fork; chuyển private là đủ, cân nhắc lại nếu chủ repo muốn giữ public).

## Capabilities

### New Capabilities
- `ops-safety-net`: riêng tư mã nguồn, sao lưu, sổ migration, kiểm tra tự động trước khi merge.

### Modified Capabilities

## Impact

- `.github/workflows/ci.yml`, `package.json`, `.gitignore`, `.env.example`, `scripts/db-dump.ps1`, `supabase/{migrations,migrations_archive,checks}`
- `lib/*.test.ts`, `lib/{pancake,smax-threads}.ts`, `lib/errors/index.ts`, `memory-bank/README.md`, 2 spec có SĐT, `docs/user-guide/`
- `CLAUDE.md` §4: thêm bước dump + ghi sổ (cần người dùng đồng ý vì là quy tắc dự án).
