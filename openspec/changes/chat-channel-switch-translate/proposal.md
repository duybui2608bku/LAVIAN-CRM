## Why

Cửa sổ Tin nhắn chỉ hiện hội thoại đang gắn với khách. Khách nhắn cả Instagram lẫn WhatsApp thì nhân viên phải sang SMAX tìm hội thoại kia. Tin nhắn bằng tiếng Indonesia, người dùng giao diện tiếng Việt khó đọc.

## What Changes (người dùng yêu cầu 2026-12-29)

- Khách có tin ở kênh khác (tìm theo SĐT): hiện nút chuyển giữa các kênh, ví dụ `IG` / `WA-4943`. "Mở trong SMAX" mở đúng hội thoại đang xem.
- Giao diện tiếng Việt: nút **Dịch tiếng Việt**, AI dịch sát nghĩa từng tin ngay trong bong bóng; bấm lại để xem bản gốc.

**Không đổi:** bản tóm tắt AI, tab Hội thoại ở hồ sơ 360°, quyền xem tin nhắn. Không có migration.

## Impact

`lib/{chat-summary,booking-check,booking-check-server,smax-messages,assistant-knowledge}.ts`, `app/(app)/appointments/actions.ts`, `components/appointments/{messages-modal,chat-bubbles}.tsx`, `messages/*.json`.
