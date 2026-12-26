## Why

Cùng một số nhưng mỗi trang gọi một kiểu. Chữ "Data" còn làm người xem tưởng là khách đã có số điện thoại (chủ dự án, 26/12/2026).

## What Changes

- "Data" đổi thành "Tiềm năng" ở thanh số liệu trang Khách hàng, trang Báo cáo (ô số, bảng ngày, biểu đồ, "Chi tiêu / Tiềm năng") và bảng Telesales ("Khách đến / Tiềm năng"). Biểu tượng điện thoại đổi thành người.
- "TB / khách mua" ở Báo cáo Sales đổi thành "Trung bình đơn", cùng tên với trang Báo cáo và Quản lý bán hàng.
- Bản tiếng Anh, tiếng Indonesia và trợ lý CRM đổi theo.

**Không làm:** đổi cách tính. Tiềm năng vẫn là mọi khách tạo trong kỳ, có SĐT hay chưa. Trung bình đơn ở Báo cáo Sales vẫn chia số khách mua, trang Báo cáo chia số thẻ.

## Capabilities

### New Capabilities
- `metric-labels`: tên gọi thống nhất của các số liệu.

## Impact

- `messages/*.json`, `components/reports/reports-view.tsx`, `components/customers/customer-pipeline.tsx`, `lib/assistant-{knowledge,data}.ts`. Không có migration.
