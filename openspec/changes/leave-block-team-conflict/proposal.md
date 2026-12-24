## Why

Luật "mỗi bộ phận chỉ 1 người nghỉ một ngày" (openspec `leave-auto-approve`, 22/12/2026) chỉ quyết định đơn nào được tự duyệt. Đơn trùng ngày rơi vào Chờ duyệt, quản lý bấm Duyệt là qua. Đo trên DB 24/12/2026: 2 ngày (22/12 và 01/01) có 2 Telesales cùng được duyệt nghỉ, cả hai đều do duyệt tay. Đơn đang chờ cũng không hiện cảnh báo nếu người cùng bộ phận được duyệt sau lúc đơn được gửi.

## What Changes

- Duyệt tay một đơn trùng ngày với người cùng bộ phận đã được duyệt nghỉ → **DB từ chối**, kể cả quản trị viên. Muốn duyệt thì huỷ phép người kia trước.
- Câu báo lỗi nêu tên người đang nghỉ ngày đó (3 ngôn ngữ).

**Không làm:** đổi đơn đã duyệt trước đây; ngoại lệ cho nghỉ ốm; chặn trùng giữa các bộ phận khác nhau; chặn gửi đơn; đổi điều kiện tự duyệt.

## Capabilities

### New Capabilities

### Modified Capabilities
- `staff-leave-requests`: duyệt đơn.

## Impact

- Migration `20261224100000_leave_block_team_conflict.sql` (hàm trigger `leave_requests_before_update`), `20261224100100_seed_leave_guide.sql` (hướng dẫn).
- `app/(app)/leave/actions.ts`, `messages/*.json`, `docs/user-guide/leave-guide.*.md`.
