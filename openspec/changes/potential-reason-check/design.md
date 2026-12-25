## Decisions

1. **Tab riêng, không thêm cột vào danh sách của Telesales.** Kết quả có thể nói lỗi thuộc về Telesales, nên cùng quyền với Kiểm tra booking. RLS dùng cùng khoá `telesales.view`.
2. **Đọc 40 tin gần nhất, gộp mọi kênh.** Lý do chưa đặt nằm ở đoạn cuối hội thoại, khác Kiểm tra booking (đọc quanh lúc tạo lịch).
3. **Mỗi khách một lý do chính.** Có nhiều lý do thì lấy điều đang chặn khách ở cuối hội thoại, để đếm được.
4. **Máy kiểm lại AI.** Bằng chứng là số dòng, server lấy tin gốc. Lý do thuộc về khách mà không chỉ ra tin nào của khách thì hạ xuống "Chưa rõ". "Lavian chưa trả lời" mà tin cuối là của Lavian thì đổi thành "Khách ngừng trả lời".
5. **Kết quả cũ vẫn hiện, nút chạy tính lại sau 24 giờ.** CRM không biết khách có nhắn thêm hay không; ẩn kết quả cũ thì bảng tổng của sếp trống.
6. **Không có mục Leader kết luận.** Đây là gợi ý để chăm khách, không phải căn cứ phạt.
7. **Chạy theo lô dùng chung `useCheckRun`** với Kiểm tra booking: 5 khách một lượt, 6 lô cùng lúc, gặp 429 thì chờ rồi gửi lại.

## Risks

- Khách nói lý do qua điện thoại thì tin nhắn không có: kết quả là "Khách ngừng trả lời" hoặc "Chưa rõ".
- AI có thể sai; người xem mở tin nhắn làm bằng chứng để kiểm.
