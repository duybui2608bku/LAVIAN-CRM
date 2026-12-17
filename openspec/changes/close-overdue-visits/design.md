## Context

`visit_status` là nguồn duy nhất cho đến / huỷ / đổi lịch (`lib/kpi.ts`). Tour có 4 trạng thái suy ra: dự kiến → chờ nhận → đã nhận → đã xác nhận. Công Master "được tính lương" chỉ gồm tour đã xác nhận.

## Goals / Non-Goals

**Goals:** mỗi sáng nhìn thấy ngay những gì chưa đóng; đóng 30 dòng trong vài phút.

**Non-Goals:** đổi công thức công, khoá kỳ (`commission-period-lock`); danh sách gọi lại khách (`customer-stage-recovery`).

## Decisions

1. **`no_show` là giá trị mới của `visit_status`, không phải cột mới.** Mọi nơi đã đọc cột này. KPI: vẫn tính vào "Lịch hẹn", không tính "Đến cơ sở", không gộp vào Huỷ. Quyền đặt giống Huỷ: Sales, admin, Telesales.
2. **Quá giờ = giờ hẹn cách hiện tại hơn 12 tiếng và còn `waiting`.** Ngưỡng 12 tiếng để lịch trong ngày không báo đỏ khi khách đến trễ.
3. **Tour thật ngay khi bán.** Thẻ chỉ bán được khi khách đã đến, nên bước đầu trùng hôm nay gần như chắc chắn làm ngay. `syncRoadmap` nhận `seed` thì bước đầu của mỗi vùng có ngày = hôm nay được chèn `planned = false`. Nếu khách hẹn hôm khác, Sales đổi ngày bắt đầu như hiện nay → vẫn là dự kiến.
4. **Thao tác hàng loạt gọi một action nhận mảng id**, mỗi dòng vẫn qua trigger hiện có. Dòng nào bị chặn thì báo tên dòng đó, các dòng khác vẫn lưu.
5. **Meta:** sự kiện đến dùng giờ hẹn làm `event_time` khi lịch cũ ≤ 7 ngày; cũ hơn thì không gửi.

## Risks / Trade-offs

- [Admin xác nhận hàng loạt mà không xem] → hộp xác nhận nêu số tour, tổng công và số tour thiếu ảnh.
- [Gán nhầm Master cho tour cũ] → chỉ admin, có trong `card_audit`, gỡ xác nhận rồi sửa được.

## Migration Plan

Migration thêm giá trị trạng thái (an toàn, không đổi dữ liệu) → deploy app → Sales + Telesales dọn 173 lịch, admin dọn tour tồn theo danh sách, đối chiếu với tiệm trước khi gán.

## Open Questions

- Ai chốt Master cuối ngày: Sales trước khi đóng lịch, hay admin/Leader? Đề xuất: admin gán, Sales nhắc.
