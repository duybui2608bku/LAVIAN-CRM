## Why

Muốn bắt đầu lại cuộc trò chuyện với Trợ lý CRM phải bấm thùng rác rồi xác nhận; câu hỏi hay dùng phải gõ lại mỗi lần, vì gợi ý chỉ hiện lúc khung chat còn trống.

## What Changes

- Gõ `/` trong ô nhập thì hiện danh sách lệnh, lọc dần theo chữ gõ tiếp. Chọn bằng chuột, chạm, hoặc phím lên / xuống + Enter.
- `/help`: em giúp được gì, kèm câu hỏi mẫu theo quyền của người dùng. Không gọi AI.
- `/new`: bắt đầu phiên chat mới.
- `/revenue`, `/ads`: hỏi ngay doanh thu tháng này, quảng cáo hôm nay (chỉ quản trị viên).
- `/feedback`: mở trang Góp ý & Đề xuất.
- Lệnh gõ sai không gửi cho AI.

Không làm: lệnh có tham số (`/ads tên chiến dịch`), xem lại các phiên cũ.

## Capabilities

### New Capabilities

### Modified Capabilities
- `crm-assistant`: thêm lệnh gạch chéo.

## Impact

- `lib/assistant-commands.ts` (+ test), `components/layout/assistant.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`. Không đổi DB, API.
