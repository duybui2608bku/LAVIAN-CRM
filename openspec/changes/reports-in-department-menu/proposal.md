## Why

Báo cáo của cả 3 bộ phận gom ở nhóm Quản trị, xa trang làm việc của bộ phận. Chủ dự án muốn mỗi báo cáo nằm trong menu cha của bộ phận đó.

## What Changes

- Báo cáo Telesales → dưới **Khách hàng**; Báo cáo Sales → dưới **Quản lý bán hàng**; Báo cáo Master → dưới **Tour**. Báo cáo đứng cuối nhóm.
- **Báo cáo** ở nhóm Quản trị chỉ còn trang tổng.

**Không làm:** đổi đường dẫn, quyền, nội dung báo cáo.

## Capabilities

### Modified Capabilities
- `menu-by-role`: vị trí 3 báo cáo bộ phận.

## Impact

- `lib/menu.ts` (+ test), `lib/assistant-knowledge.ts`. Không có migration.
