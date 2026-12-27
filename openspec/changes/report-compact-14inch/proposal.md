# Trang báo cáo gọn ở màn 14 inch và iPad

## Why
Chủ dự án yêu cầu (27/12/2026): ở màn 14 inch và iPad, các trang báo cáo thu nhỏ chữ; ô số tối đa 2 hàng ở màn 14 inch. Hiện trang Báo cáo xếp 16 ô thành 4 hàng ở màn 14 inch, phải cuộn mới thấy biểu đồ.

## What Changes
- Cửa sổ rộng 768 đến 1599px: Báo cáo, Báo cáo Telesales / Sales / Master, Báo cáo SMAX dùng chữ nhỏ hơn (có chuột: nội dung 11px; cảm ứng: 12px; số lớn 16px) và ô số bớt lề. Không chữ nào dưới 11px.
- Trang Báo cáo: 8 ô một hàng (2 hàng) khi phần nội dung rộng từ 840px, gồm màn 14 inch và iPad để ngang. Ô hẹp mà số tiền dài thì viết gọn, rê chuột vẫn thấy số đầy đủ.
- 3 báo cáo bộ phận: ô số giữ 2 hàng cả khi iPad để dọc.

## Không làm
- Điện thoại và màn từ 1600px giữ cỡ chữ cũ. Các trang không phải báo cáo giữ nguyên.
- Trang Báo cáo trên iPad để dọc giữ 4 ô một hàng (4 hàng): 8 ô thì mỗi ô chưa tới 90px, không đủ chỗ cho số tiền.
- Không dùng `zoom`: chữ 11px sẽ còn dưới 10px, và lệch vị trí chuột trên biểu đồ.

## Impact
- `app/globals.css`, `components/common/stat-card.tsx`, `components/reports/{reports,telesales-report,sales-report,master-report}-view.tsx`, 5 file `page.tsx`.
