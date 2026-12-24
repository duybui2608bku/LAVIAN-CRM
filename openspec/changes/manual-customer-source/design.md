## Decisions

1. **Bắt buộc chọn, không chọn sẵn.** Giá trị mặc định chính là nguyên nhân số liệu sai. Hai form dùng chung `SourceField` (nút radio, 1 chạm, thấy đủ lựa chọn).
2. **"Khác" lưu `null`**, không thêm giá trị mới: báo cáo Telesales và icon nguồn đã hiểu `null`.
3. **Chỉ sửa được khi khách chưa có hội thoại SMAX**, kiểm ở server. Nếu khách vừa được gắn hội thoại trong lúc form đang mở thì báo lỗi rõ, không lặng lẽ bỏ qua.
4. **Form chỉ gửi nguồn khi đổi**, nên lưu các ô khác không tốn thêm truy vấn.
5. **Khách gắn hội thoại SMAX sau** (form SMAX, cùng SĐT): nguồn đổi theo hội thoại như hiện nay.

## Risks / Trade-offs

- [Đổi sang WhatsApp hoặc Khác khi khách chưa có SĐT] → ô SĐT thành bắt buộc, cả ở form và server.
