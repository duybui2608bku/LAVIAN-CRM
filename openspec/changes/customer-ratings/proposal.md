## Why

Khách làm xong ở cơ sở chưa có chỗ nào để đánh giá: `customers.rating` có trong DB nhưng 0 khách có giá trị và đã ẩn khỏi giao diện. Quản lý không biết Sales, Master nào được khen hay bị phàn nàn, cũng không có dữ liệu để thống kê sau này.

## What Changes

- Trang công khai `/review`, không cần đăng nhập, thiết kế cho điện thoại. Khách chấm 1–5 sao cho 3 mục, mỗi mục có ô góp ý không bắt buộc:
  1. Sales (bắt buộc chọn Sales)
  2. Chất lượng sản phẩm & thái độ Master (bắt buộc chọn Master)
  3. Trải nghiệm tại cơ sở
- Trang luôn bằng tiếng Indonesia, không có ô chọn ngôn ngữ (chủ dự án chốt 28/12/2026). Link có `?lang=en` hoặc `?lang=vi` thì theo link.
- Mỗi lượt lưu vào bảng `ratings`: người được chấm, số sao, góp ý, thời gian, ngôn ngữ, thiết bị.
- Mọi nhân viên có mục "Link đánh giá" ở menu tài khoản: điện thoại / iPad mở bảng chia sẻ, máy tính thì copy link.
- Trang quản trị `/ratings` (chỉ quản trị viên): lọc ngày, Sales, Master; số lượt và điểm trung bình; xem chi tiết từng lượt.

**Không làm:** gắn đánh giá với hồ sơ khách (khách không đăng nhập, đánh giá là ẩn danh); biểu đồ, xếp hạng nhân viên; thông báo khi có đánh giá thấp; sửa hay xoá đánh giá trong CRM.

## Impact

- DB: bảng mới `ratings` (`supabase/migrations/20261228150000_ratings.sql`). Không đổi bảng cũ.
- `app/review/*`, `app/(app)/ratings/page.tsx`, `components/ratings/*`, `lib/ratings.ts`, `lib/menu.ts`, `proxy.ts`, `app/providers.tsx`, `components/layout/app-shell.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`
- Tên và ảnh đại diện của Sales, Master đang hoạt động hiện công khai trên `/review`.
