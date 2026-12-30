# Bảng Telesales không chờ lượt tra SĐT Instagram khi SMAX treo

## Why
Cột Tin nhắn ở bảng Hiệu suất nhân viên Telesales tải mãi không ra. Đo ngày 30/12/2026: SMAX treo chập chờn, có lượt gọi quá 20 giây chưa trả lời. Báo cáo chờ cả lượt phụ "Instagram có SĐT" (chỉ để gộp khách nhắn hai kênh), nên lượt này treo thì cả bảng chờ tới khoảng 30 giây dù đã có đủ hội thoại.

## What Changes
- Có hội thoại rồi thì chỉ chờ lượt tra SĐT Instagram thêm tối đa 2 giây. Quá mốc đó thì tính luôn, có thể đếm dư vài khách nhắn cả hai kênh, giống cách đang xử lý khi lượt này lỗi. Lượt tra vẫn chạy nốt và lưu cache cho lần tải sau.
- Lượt tải hội thoại chính giữ nguyên cách thử lại: SMAX treo cả lượt này thì bảng vẫn chờ rồi báo lỗi.

## Impact
- `lib/smax-threads.ts`. Áp dụng cho Báo cáo, Báo cáo Telesales, Hiệu suất cá nhân, Báo cáo SMAX. Không đổi DB, không đổi giao diện.
