## Dữ liệu

`public.leave_requests`: `user_id` (trigger ép = auth.uid()), `kind` (`annual` phép năm · `sick` ốm · `unpaid` không lương · `other`), `start_date`, `end_date` (date, end ≥ start), `period` (`full` | `morning` | `afternoon`; nửa ngày chỉ khi start = end), `reason` (1–1000 ký tự), `status` (`pending` · `approved` · `rejected` · `cancelled`), `review_note`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at`.

Số ngày = `end - start + 1`, nửa ngày = 0,5 — tính ở client (`lib/leave.ts`), không lưu.

## Quyền (RLS) — không thêm key vào cây phân quyền (giống Góp ý)

- Đọc: đơn của mình, admin đọc hết, **mọi user đọc đơn đã duyệt** (để xem lịch nghỉ của cả nhóm).
- Tạo: user đang hoạt động; trigger ép `user_id`, `status = pending`, xoá trường duyệt; chặn trùng ngày (`leave_overlap`).
- Sửa: chỉ cấp quyền cột `status`, `review_note`. Policy: admin, hoặc chủ đơn khi đơn đang chờ. Trigger kiểm chuyển trạng thái:
  - chờ → duyệt / từ chối (admin), chờ → huỷ (chủ đơn hoặc admin), duyệt → huỷ (admin). Còn lại raise `leave_bad_transition`.
  - duyệt / từ chối → điền `reviewed_by`, `reviewed_at`.
- Không xoá (giữ lịch sử).

## Thông báo (`notify_users`, ref `leave:<id>`)

`leave_requested` → admin; `leave_approved` / `leave_rejected` / `leave_cancelled` (admin huỷ) → người xin. Chủ đơn tự huỷ → không báo.

## UI

- `/leave`: Toolbar (Tạo đơn, lọc ngày), dòng tóm tắt "Đã nghỉ năm nay: X ngày · Chờ duyệt: N", bảng `DataTable` (loại, thời gian, số ngày, lý do, trạng thái + ghi chú duyệt, nút Huỷ). Tạo đơn = Modal (form ngắn).
- `/leave/approvals`: `Segmented` trạng thái (mặc định Chờ duyệt), lọc ngày + bộ phận, bảng có người xin; Duyệt/Từ chối trong Modal nhỏ có ô ghi chú.
- `/leave/calendar`: lưới tháng tự dựng (không dùng antd Calendar — để vẽ thanh nối nhiều ngày): mỗi tuần 1 hàng grid 7 cột, xếp làn (lane) tham lam theo ngày bắt đầu, tối đa 3 làn/tuần, ngày có nhiều hơn → "+N". Hôm nay = số ngày trong vòng tròn màu primary; T7/CN nền nhạt. Điện thoại: chấm màu dưới số ngày, panel ngày chọn ở dưới. Màu loại nghỉ: phép năm = primary, ốm = đỏ cam, không lương = vàng, khác = xám.
- Dữ liệu lịch: đơn đã duyệt (admin: + chờ duyệt) có `end_date` ≥ 12 tháng trước — dữ liệu nhỏ (vài chục người), chuyển tháng không gọi lại server.
