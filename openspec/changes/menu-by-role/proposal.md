## Why

Menu còn bày trang của bộ phận khác: Sales thấy mục "Tour" dù không có quyền tour; người không phải quản trị viên thấy nhóm "Quản trị"; Sales Leader (chỉ được xem khách) thấy 3 trang làm việc của Telesales. Luật hiện menu nằm trong giao diện, luật chặn đường dẫn nằm ở proxy, nên hai bên có thể lệch nhau.

## What Changes

- Một nguồn luật `lib/menu.ts` cho cả menu và proxy: không thấy trong menu thì gõ địa chỉ cũng bị đưa về trang chủ.
- Người không phải quản trị viên: 1 danh sách, trang việc của mình trước, trang chung sau; không có nhóm "Quản trị".
- Không có quyền trang cha mà chỉ còn 1 mục con → mục con đứng riêng với tên rõ ("Lịch sử bán thêm").
- Quản lý khách hàng, Quản lý đặt lịch, Báo cáo SMAX cần `customers.edit` thay vì `customers.view`.

**Không làm:** đổi quyền đã cấp trong DB, đổi RLS.

## Capabilities

### New Capabilities
- `menu-by-role`: menu và đường dẫn theo vai trò.

### Modified Capabilities

## Impact

- `lib/{menu,permissions}.ts`, `proxy.ts`, `components/layout/app-shell.tsx`, `app/(app)/layout.tsx`, `app/(app)/customers/smax-report/page.tsx`, `messages/*.json`. Không có migration.
