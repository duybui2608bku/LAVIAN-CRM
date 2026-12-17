## Why

Mã còn những phần không ai dùng và vài chỗ lỗi bị nuốt. Đã kiểm bằng tìm kiếm toàn dự án ngày 12/12/2026:

- **Nhắc hẹn** tắt từ lâu (`REMINDERS_ENABLED = false`), 0 dòng dữ liệu, vẫn còn 776 dòng mã trong 8 file và các nhánh rẽ ở trang Khách hàng, menu.
- `zustand`, `date-fns`: 0 file import. 5 hàm không ai gọi: `getCustomerDetail`, `patchCustomer`, `setAppointmentPerformers`, `withPatch`, `categoryColor`. Hàm server action không ai gọi vẫn là cửa gọi được từ ngoài.
- `CustomersView` / `CustomersManager` có chế độ `stages` / `title` / `reminders`, nơi gọi duy nhất không truyền gì.
- `requireActive` chép ở 3 file. `CreateAppointmentDrawer` và `CustomerDialog` nằm trong 2 file quản lý lớn, khiến hai file này import chéo nhau.
- Nhiều truy vấn bỏ qua `error`: DB lỗi thì trang hiện danh sách rỗng, người dùng tưởng mất dữ liệu.
- Lead-form tạo lịch trước rồi mới lưu khách; lưu khách lỗi thì còn lại lịch mồ côi và sự kiện đặt lịch đã gửi Meta.
- `/customers` gửi về trình duyệt cả `thread` và `picture` của mọi khách, khoảng 200 / 718 KB. `/tour` tải toàn bộ khách cho mọi người không phải Master, chỉ để phục vụ một ô chọn khách.

## What Changes

- Xoá mã chết ở trên, giữ `reminderState` (trang Khách tiềm năng đang dùng).
- Truy vấn lỗi thì hiện lỗi và nút Thử lại, không hiện danh sách rỗng.
- Lead-form: lưu khách lỗi thì gỡ lịch vừa tạo; chỉ gửi Meta khi cả hai thành công. Giữ thứ tự lịch trước, khách sau (quyết định cũ: lịch lỗi thì khách không bị đổi giai đoạn).
- Tách 2 khối dùng chung ra file riêng, gộp `requireActive` về `lib/auth.ts`.
- Danh sách khách chỉ trả phần của `thread` mà bảng dùng. `/tour` chỉ tải khách có tour; ô chọn khách tải khi mở, dùng lại `loadPickCustomers`.
- SĐT trùng so theo chữ số; xác nhận 2 ràng buộc `NOT VALID`.

**Không làm:** cắt nhỏ `app-shell`, `card-drawer`, `lead-form` chỉ vì dài; đổi thư viện; xoá cột hoặc bảng DB trong đợt này; thêm tầng trừu tượng.

## Capabilities

### New Capabilities
- `codebase-slim-down`: lỗi đọc dữ liệu luôn nhìn thấy được, lưu lead-form không để lại dữ liệu dở.

### Modified Capabilities

## Impact

- Xoá: `components/reminders/*`, `app/(app)/customers/reminders/*`, `types/reminder.ts`, một phần `lib/reminders.ts`, 5 SVG mẫu trong `public/`, 2 gói npm.
- Sửa: `app/(app)/{appointments,customers,services,users,documents,feedback,leave}/…`, `lib/{auth,kpi,document-categories}.ts`, `app/lead-form/actions.ts`, `components/{appointments,customers}/…`, `messages/*.json`
- Không đổi giao diện, ngoài thông báo lỗi. Ước tính bớt khoảng 900 dòng.
- Làm sau đợt 2 và 3 để không đụng các file đang sửa.
