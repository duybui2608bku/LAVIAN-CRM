# Tasks: customer-ratings

## 1. Database
- [x] 1.1 Migration `20261228150000_ratings.sql`: bảng, index, RLS chỉ quản trị viên đọc
- [x] 1.2 Chạy migration trên DB thật (28/12, qua Supabase MCP theo yêu cầu chủ dự án)

## 2. Trang khách
- [x] 2.1 `lib/ratings.ts` (schema, mục còn thiếu, điểm trung bình) + test
- [x] 2.2 `/review`: công khai, giao diện sáng, mặc định tiếng Indonesia
- [x] 2.3 Server action `submitRating`: kiểm người được chọn, giới hạn lượt

- [x] 2.4 Làm lại giao diện theo góp ý: màu theo logo, bớt khung và khoảng trống, luôn tiếng Indonesia

## 3. Trong CRM
- [x] 3.1 Trang `/ratings` + menu quản trị viên
- [x] 3.2 "Link đánh giá" ở menu tài khoản (máy tính + điện thoại)
- [x] 3.3 Chatbot, 3 ngôn ngữ, memory bank

## 4. Kiểm chứng
- [x] 4.1 typecheck + lint + test
- [x] 4.2 Xem `/review` ở cỡ điện thoại (trên production, 28/12)
- [ ] 4.3 Gửi 1 đánh giá thật và xem ở `/ratings` (chủ dự án)
