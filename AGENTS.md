<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Cập nhật kiến thức cho chatbot (Trợ lý CRM)

Thay đổi nào làm người dùng CRM thấy khác (trang, nút, công thức, quyền, thông báo, luật nghiệp vụ) thì sửa `lib/assistant-knowledge.ts` trong cùng lần sửa:

- Sửa chủ đề liên quan, thêm chủ đề cho trang mới, xoá câu không còn đúng.
- Công thức, tỷ lệ chỉ ghi ở `detail`, không ghi ở `overview`. Nhãn trên màn hình dùng `{khoá}` trong `messages/*.json`.
- Chạy `npm test`.

Thay đổi thuần kỹ thuật thì không cần.
