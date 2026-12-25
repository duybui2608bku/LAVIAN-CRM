## Context

`lib/kpi.ts` giữ định nghĩa Đã đến / Mua, `cardMoney` (`lib/cards.ts`) giữ cách tính Giá trị / Đã thu / Công nợ, `salesCommission` (`lib/reports.ts`) tính 0,5% (đổi từ 5% ngày 25/12/2026). Báo cáo mới chỉ ghép các hàm này, không định nghĩa lại.

## Decisions

- **Gán thẻ cho Sales** ở 1 hàm `cardSeller()`: `appointment.sales_id ?? created_by`. Cả trang Báo cáo và Báo cáo Sales dùng hàm này nên hai trang ra cùng số.
- **Đường dẫn `/cards/report`**, không phải `/reports/sales`: proxy chặn theo module của đường dẫn, Sales có `cards.view` nhưng không có `reports.view`. Không cần thêm khoá quyền hay migration. Menu vẫn nằm dưới Báo cáo.
- **Phạm vi theo bộ phận:** quản trị viên + `sales_leader` = cả team, `sales` = của mình, còn lại bị chuyển về trang chủ. Lọc ở server action.
- **Tải mọi thẻ CRM chưa huỷ rồi tính trong bộ nhớ:** công nợ là số dư nên phải xét thẻ mọi kỳ. Hiện 122 thẻ, khoảng 250 thẻ mỗi tháng; khi chậm thì chuyển sang RPC.
- **Giá trị** theo thẻ tạo trong kỳ (đúng định nghĩa Mua). **Bán thêm** theo ngày bán thêm, kể cả trên thẻ của kỳ trước, bỏ dịch vụ / thẻ đã hoàn, để khớp trang Lịch sử. Vì vậy Bán thêm không phải lúc nào cũng nằm trong Giá trị; giao diện có ghi chú.
- **Đã thu** theo ngày thu: cọc trừ vào thẻ (ngày tạo thẻ) + khoản thu − hoàn (ngày hoàn). Giống trang Báo cáo.
- **Công nợ** không theo khoảng ngày, luôn là số hiện tại.

## Risks

- Sales trên lịch sửa được sau khi bán → hoa hồng đổi theo. Đo 17/12: 0 lần đổi sau khi bán; mọi lần đổi có trong `clinic_appointment_logs`. Muốn khoá hẳn phải thêm trigger, tách việc riêng.
- Tỉ lệ chốt cao giả khi lịch quá ngày chưa cập nhật (138 lịch tháng 12) → trang hiện cảnh báo, không tự sửa.
