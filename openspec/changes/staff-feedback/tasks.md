## 1. DB
- [x] 1.1 Migration `feedbacks` + `feedback_comments` + trigger snapshot bộ phận / đồng bộ trạng thái + RLS
- [x] 1.2 Thông báo: trigger gửi admin khi có góp ý mới; trigger bình luận → người gửi / admin

## 2. Server
- [x] 2.1 `types/feedback.ts` (hằng số loại/trạng thái/màu)
- [x] 2.2 Server actions: tạo góp ý, bình luận / đổi trạng thái, xoá

## 3. UI
- [x] 3.1 Trang `/feedback`: bộ lọc ngày + trạng thái/loại/bộ phận, bảng
- [x] 3.2 Modal gửi góp ý (nhiều ảnh, dán ảnh)
- [x] 3.3 Drawer chi tiết + dòng thời gian + ô trả lời (admin có chọn trạng thái)
- [x] 3.4 Menu sidebar + icon chuông + chữ thông báo + i18n vi/en

## 4. Kiểm tra
- [x] 4.1 tsc + eslint + test `lib/notifications`
