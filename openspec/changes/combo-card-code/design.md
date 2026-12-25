## Decisions

1. **Lưu mã CB trong DB**, không ghép nhãn lúc hiển thị: mã thẻ hiện ở nhiều nơi (danh sách, lịch hẹn, tour, hồ sơ 360°, voucher, bản in, thông báo), một nguồn thì không chỗ nào sót.
2. **Đặt mã ở cả RPC tạo thẻ và trigger**: thông báo "tạo thẻ" chạy ngay khi thêm dòng thẻ, trước khi có dịch vụ, nên chỉ dùng trigger thì thông báo mang mã cũ.
3. **Trigger chỉ đổi khi thẻ vào / ra trạng thái combo**: thẻ thường giữ mã lúc bán, vì khách đang giữ bản in.

## Risks

- Bản in khách đang giữ ghi mã cũ: tìm theo 4 số cuối vẫn ra, lịch sử thẻ có mã cũ.
