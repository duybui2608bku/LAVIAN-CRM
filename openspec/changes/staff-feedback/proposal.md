## Why

Nhân viên các bộ phận (Telesales, Sales, Master, CSKH…) chưa có kênh chính thức để gửi **Đề xuất / Góp ý** cho quản lý.
Góp ý qua chat dễ trôi, không biết ai đã xử lý, người gửi không được báo kết quả.

## What Changes

- **Trang mới `/feedback` — "Góp ý & Đề xuất"** (menu nhóm Vận hành, mọi user đang hoạt động đều thấy — giống Tài liệu,
  không nằm trong cây phân quyền; RLS lọc dòng).
  - Nhân viên: nút **Gửi góp ý** → modal: Loại (Góp ý / Đề xuất), Tiêu đề, Nội dung, tối đa 6 ảnh (chọn file hoặc
    Ctrl+V dán ảnh; upload qua `/api/upload` sẵn có). Bộ phận **tự lấy theo hồ sơ người gửi** (lưu lại tại lúc gửi).
    Chỉ thấy góp ý của chính mình.
  - Admin: thấy tất cả, lọc theo khoảng ngày gửi, trạng thái, loại, bộ phận.
  - Bảng: Loại · Tiêu đề (+ số ảnh, số trao đổi) · Bộ phận · Người gửi · Ngày gửi · Trạng thái. Bấm dòng → drawer chi tiết.
- **Drawer chi tiết**: nội dung + ảnh (xem phóng to), dòng thời gian trao đổi. Ô trả lời ở đáy:
  - Admin: chọn **trạng thái mới** (Mới → Đang xử lý → Đã giải quyết / Không áp dụng) + bình luận (ít nhất 1 trong 2).
  - Người gửi: chỉ bình luận (trả lời / bổ sung thông tin).
  - Người gửi xoá được góp ý khi còn trạng thái **Mới**; admin xoá được mọi góp ý.
- **Thông báo** (chuông realtime sẵn có, qua `notify_users`):
  - Gửi góp ý mới → mọi admin: "Nguyễn A (Sales) gửi góp ý: …".
  - Admin đổi trạng thái → người gửi: "Góp ý "…" của bạn đã chuyển sang **Đã giải quyết**".
  - Admin bình luận → người gửi; người gửi bình luận → admin. Gộp theo góp ý (`ref = feedback:<id>`).
- **DB** (migration `20261205100000_staff_feedback.sql`):
  - `feedbacks` (kind, title, body, images text[] ≤ 6, department snapshot, status, created_by, timestamps).
  - `feedback_comments` (body nullable, `status` nullable = bản ghi đổi trạng thái). Trigger: bình luận có `status`
    → cập nhật `feedbacks.status` (nguồn sự thật duy nhất, không cần policy UPDATE cho feedbacks).
  - RLS: chủ góp ý + admin đọc; chỉ admin chèn bình luận có `status`.

## Non-goals

- Không gửi ẩn danh, không cho Leader xem góp ý của cả bộ phận, không giao người xử lý, không sửa góp ý đã gửi.
- Không đính ảnh vào bình luận (chỉ góp ý gốc có ảnh).
- Ảnh lưu CDN công khai (như các ảnh khác trong app) — không dùng bucket riêng.

## Impact

- `supabase/migrations/20261205100000_staff_feedback.sql` (mới).
- `types/feedback.ts` (mới), `lib/notifications.ts` (+kind `feedback_*`).
- `app/(app)/feedback/{page,actions}.ts(x)`, `components/feedback/*` (mới).
- `components/layout/app-shell.tsx` (menu), `components/layout/notification-bell.tsx` (icon), `messages/{vi,en}.json`.
