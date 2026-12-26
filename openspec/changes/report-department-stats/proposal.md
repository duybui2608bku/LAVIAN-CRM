# Trang Báo cáo: ô số theo bộ phận

## Why
Chủ dự án gửi mẫu (26/12/2026): ô số phải cho biết kết quả của từng bộ phận Telesales, Marketing, Sales. Trang cũ thiếu Hủy / Đổi lịch, Không đến, chi phí mỗi Booking / khách đến / khách mua, và gọi tiền thực thu là "Doanh thu".

## What Changes
- 16 ô, hai hàng 5 + 3: Telesales (Tin nhắn, Tiềm năng, Booking, Booking có cọc, Đã đến) + Sales (Khách mua, Hủy / Đổi lịch, Không đến); Marketing (Chi tiêu, Chi tiêu / Tin nhắn, / Booking, / Khách đến, / Khách mua) + Sales (Doanh thu, Thực thu, %Ads).
- Bộ phận nhận ra bằng màu biểu tượng: Telesales xanh dương, Marketing tím, Sales xanh lá. Không có khung hay tiêu đề nhóm; rê chuột vào tên ô thấy tên bộ phận.
- Dưới số chính: tỉ lệ ghi rõ so với gì ("23,9% Booking"), rồi mũi tên so với kỳ trước.
- **Doanh thu đổi nghĩa**: giá trị thẻ bán trong kỳ. Tiền thu được chuyển sang Thực thu. %Ads và Trung bình đơn tính trên Doanh thu mới. Bảng ngày, biểu đồ và trợ lý CRM đổi theo.
- "Đặt cọc" (khách) thành "Booking có cọc" (lịch tạo trong kỳ của khách có tiền cọc). "Mua" đổi tên "Khách mua", cách đếm giữ nguyên.
- Đến trong ngày nằm trong ô Đã đến, Trung bình đơn nằm trong ô Doanh thu.

## Không làm
- Không đổi định nghĩa Booking (lịch tạo trong kỳ) và tỉ lệ trong phễu, bảng ngày (chia Tin nhắn).
- Không tách Booking đến từ quảng cáo: chi phí mỗi bước chia cho tổng.
- Không đổi DB.

## Impact
- `components/reports/{reports-view,trend-section}.tsx`, `app/(app)/reports/actions.ts`, `lib/{reports,kpi,assistant-data,assistant-knowledge}.ts`, `messages/*.json`
