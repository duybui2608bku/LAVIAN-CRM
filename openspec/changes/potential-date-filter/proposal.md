## Why

Trang Quản lý khách hàng (`/customers/potential`) có 2 cột ngày nhưng chưa lọc được theo ngày. Quy ước dự án: có ngày thì có lọc ngày.

## What Changes

- Thanh lọc thêm ô chọn khoảng ngày, lọc theo **Liên hệ lại** (mặc định) hoặc **Ngày tạo**.
- Chưa chọn ngày thì hiện đủ khách như cũ. "Xoá bộ lọc" xoá cả khoảng ngày.

**Không làm:** đổi các ô số liệu theo bộ lọc. Chúng vẫn tính trên toàn bộ khách tiềm năng.

## Capabilities

### New Capabilities

### Modified Capabilities
- `customers-lead-form`: lọc khách tiềm năng theo khoảng ngày.

## Impact

- Không đổi DB.
- `components/customers/potential-manager.tsx`, `lib/kpi.ts` (+ test), `lib/assistant-knowledge.ts`, `messages/*.json`
