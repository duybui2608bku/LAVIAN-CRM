## Why

Không ai đóng vòng đời của lịch và tour, nên số báo cáo, công Master và danh sách chăm sóc đều sai. Đo trên DB 12/12/2026, chỉ dữ liệu CRM:

- **173/263 lịch** đã qua ngày vẫn "Chưa đến"; 54 lịch trong đó có thẻ bán đúng ngày hẹn, tức khách đã đến. Bộ lọc "Cần xử lý" chỉ lấy lịch từ hôm nay trở đi (`bookings-manager.tsx`, `needsAction`).
- Không phân biệt được khách không đến với nhân viên quên cập nhật.
- **0/58 tour** được xác nhận; 35 tour quá ngày chưa có Master. Excel và phiếu tự bỏ tour không có Master mà không báo (`tour-data.ts`).
- **23 tour dự kiến** quá ngày chưa chốt, 19 tour có ngày trùng **đúng ngày bán thẻ**: khách làm ngay hôm mua nhưng hệ thống vẫn để "dự kiến", Master không thấy để nhận.
- CSKH chỉ thấy khách có tour đã có Master, nên các khách trên không được hỏi thăm.

## What Changes

- **Lịch:** thẻ số + bộ lọc "Quá giờ chưa cập nhật" ở Quản lý bán hàng và Đặt lịch. Trạng thái mới **Không đến**, chỉ chọn được khi đã qua giờ hẹn.
- **Bán thẻ:** bước đầu của lộ trình trùng hôm nay → tạo tour thật ở "Chờ nhận" luôn, không cần chốt lịch.
- **Tour (admin):** thẻ số "Quá ngày chưa có Master", "Quá ngày chưa chốt", "Chờ xác nhận"; chọn nhiều dòng để gán Master hoặc xác nhận một lần.
- **Tour (Master):** tour quá ngày ở "Chờ nhận" hiện nhãn đỏ, xếp lên đầu.
- Excel và phiếu ghi rõ số tour bị bỏ vì chưa có Master, tách công đã / chưa xác nhận.
- Cập nhật bù trạng thái đến của lịch cũ không gửi sự kiện ShowUp mang giờ hiện tại lên Meta.

**Không làm:** tự động đổi trạng thái theo giờ (sẽ che mất việc quên cập nhật); bắt buộc ảnh trước/sau.

## Capabilities

### New Capabilities
- `close-overdue-visits`: lịch và tour quá hạn luôn hiện ra và đóng được nhanh.

### Modified Capabilities

## Impact

- Migration: thêm `no_show` vào check `clinic_appointments.visit_status`.
- `types/appointment.ts`, `lib/{appointments,kpi,roadmap-sync,meta-capi,meta-customer}.ts`, `app/(app)/{appointments,tour}/actions.ts`, `app/(app)/tour/page.tsx`
- `components/appointments/{appointments-manager,bookings-manager,appointment-drawer}.tsx`, `components/tour/{tour-view,tour-export,tour-slips}.tsx`, `components/tour/tour-data.ts`, `messages/*.json`
- Liên quan: làm sau `sheet-card-adoption` (26/35 tour chưa có Master nằm ở thẻ nhập lại).
