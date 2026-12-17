## Why

Hoa hồng Sales và công Master được tính lại từ đầu mỗi lần mở trang, trên dữ liệu vẫn sửa được. Con số đã trả lương có thể đổi sau đó mà không ai biết. Đã kiểm trên mã và DB 12/12/2026:

- Hoa hồng 5% tính cho **người tạo thẻ** (`reports/actions.ts`), trong khi lịch hẹn có sẵn người bán (`sales_id`, 0 thẻ bị trống). 32 thẻ có hai người này khác nhau, tổng đã thu **119.000.000 Rp**; phần lớn do admin nhập hộ, nên admin đang đứng tên hoa hồng.
- Gộp theo **tên hiển thị** (`salesCommission` dùng `user_name`): hai nhân viên trùng tên bị cộng chung.
- Không có ngày chốt sổ. Xoá một khoản thu cũ hoặc huỷ thẻ tháng trước làm doanh thu và hoa hồng tháng trước giảm ngay.
- Công Master lấy theo giá thẻ lúc xem, Excel gồm cả tour chưa xác nhận; 0/58 tour đã xác nhận.

Kỳ lương tháng 12 là kỳ đầu tiên trả theo số của CRM, nên cần xong trước khi chốt tháng 12.

## What Changes

- **Người bán** = người bán trên lịch hẹn; trống mới lấy người tạo thẻ. Gộp theo ID. Tiền do admin đứng tên hiện ở dòng riêng "Chưa có người bán", không tính hoa hồng.
- **Chốt sổ:** admin đặt "Đã chốt đến ngày …". Từ ngày đó trở về trước, DB không cho thêm / sửa / xoá khoản thu, huỷ thẻ có tiền, đổi người bán, sửa hay bỏ xác nhận tour.
- Sai sót của kỳ đã chốt sửa bằng **khoản điều chỉnh ở kỳ hiện tại** (thu âm hoặc hoàn, do admin).
- Khi xác nhận tour, **lưu luôn số công** và ngày tính công. Tour làm trong kỳ đã chốt nhưng xác nhận muộn được tính vào kỳ đang mở.
- Công được trả chỉ gồm tour đã xác nhận; chưa xác nhận hiện thành cột riêng "Tạm tính".
- Trước khi chốt, hệ thống liệt kê việc còn treo: tour chưa xác nhận, thẻ chưa có người bán, lịch quá giờ.

**Không làm:** bảng lương, phiếu lương, duyệt nhiều cấp, đổi tỷ lệ 5% / 7% / 3%.

## Capabilities

### New Capabilities
- `commission-period-lock`: hoa hồng và công đã chốt thì không đổi.

### Modified Capabilities

## Impact

- Migration: bảng 1 dòng `period_lock`, cột `tours.commission_amount` + `tours.commission_on`, trigger chặn trên `treatment_card_payments`, `treatment_cards`, `tours`, `clinic_appointments.sales_id`.
- `app/(app)/{reports,tour}/actions.ts`, `lib/{reports,tours}.ts`, `components/reports/reports-view.tsx`, `components/tour/{tour-data.ts,tour-export,tour-slips,tour-view}`, `messages/*.json`
- Phụ thuộc: `sheet-card-adoption` (27 thẻ nhập lại đang cộng trùng doanh thu) và `close-overdue-visits` (xác nhận tour hàng loạt) phải xong trước khi chốt kỳ đầu tiên.
