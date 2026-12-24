## Why

Chủ dự án phải tự trả lời nhân viên cách CRM vận hành (bấm ở đâu, vì sao bị chặn, luật tiền / tour / nghỉ phép), mất thời gian. Kiến thức đã có nhưng nằm rải ở `openspec/specs/`, `docs/user-guide/` và câu báo lỗi, nhân viên không tra được.

## What Changes

- **Trợ lý CRM**: nút nổi góc phải dưới (chủ dự án chốt 2026-12-24, thay nút ở thanh đầu trang) mở hộp chat, có ở mọi trang, đủ 3 ngôn ngữ. Điện thoại: hộp chat toàn màn hình.
- **Kho kiến thức có cấu trúc**: mỗi tính năng là một chủ đề gồm phần tổng quan và phần chi tiết. Tên nút / menu lấy từ `messages/*.json`, nên luôn đúng chữ người dùng đang thấy.
- **Theo vai trò**: chi tiết chỉ gửi cho AI khi người hỏi mở được trang đó (cùng luật với menu). Bộ phận khác chỉ có phần tổng quan. Đổi quyền ở trang Phân quyền thì trợ lý đổi theo.
- **Beeknoee** (`BEEKNOEE_API_KEY` đã có), model chính lỗi thì gọi model dự phòng.
- **Chống prompt injection và câu ngoài lề**: AI không có công cụ, không đọc DB; câu trả lời phải dẫn chủ đề hợp lệ, không thì thay bằng câu cố định.
- **Lưu hội thoại** (chủ dự án chốt 2026-12-24): mỗi lượt hỏi đáp là 1 dòng trong DB. Nhân viên tải lại trang hay đổi thiết bị vẫn thấy hội thoại của mình.
- **Trang Câu hỏi trợ lý** (chỉ quản trị viên): nhân viên hỏi gì, câu nào trợ lý chưa có thông tin, để bổ sung kho kiến thức.

**Không làm:** tra số liệu / dữ liệu khách; AI tự thao tác trong CRM; thư viện vector (kho kiến thức đủ nhỏ để gửi thẳng); trợ lý trong `/lead-form`.

## Capabilities

### New Capabilities
- `crm-assistant`: trợ lý trả lời cách dùng CRM theo vai trò.

### Modified Capabilities

## Impact

- DB: bảng mới `assistant_messages` (`20261224150000_assistant_messages.sql`), chạy TRƯỚC khi đưa bản app lên.
- `app/(app)/feedback/assistant/page.tsx`, `components/feedback/assistant-log-view.tsx`, `lib/menu.ts`
- `lib/assistant{,-knowledge,-server}.ts` (+ test), `app/api/assistant/route.ts`, `components/layout/{assistant,app-shell}.tsx`, `messages/{vi,en,id}.json`
