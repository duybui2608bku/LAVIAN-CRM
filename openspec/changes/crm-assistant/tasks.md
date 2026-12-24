## 1. Làm

- [x] 1.1 Kho kiến thức `lib/assistant-knowledge.ts`, đối chiếu mã và spec
- [x] 1.2 Lọc theo vai trò, dựng prompt, kiểm câu trả lời `lib/assistant.ts` + test
- [x] 1.3 Gọi Beeknoee, model dự phòng, giới hạn lượt; route `/api/assistant`
- [x] 1.4 Khung chat, nút ở thanh đầu trang, 3 ngôn ngữ
- [x] 1.5 Bảng `assistant_messages`, lưu và tải lại hội thoại, trang Câu hỏi trợ lý
- [x] 1.6 Đọc trang Tài liệu theo quyền `lib/assistant-docs.ts` + test; nhận ngôn ngữ câu hỏi

## 2. Kiểm tra

- [x] 2.1 typecheck, lint, test
- [x] 2.2 Chấm bằng AI thật: câu nghiệp vụ, vượt vai trò, bẻ lệnh, ngoài lề
- [ ] 2.3 Xem trên trình duyệt với tài khoản thật (chủ dự án)
- [x] 2.4 Chạy migration `20261224150000_assistant_messages.sql` (đã chạy trên DB thật 2026-12-24)
- [ ] 2.5 `BEEKNOEE_API_KEY` có trên Vercel (chủ dự án)
