## Context

`fetchThreadMessages` xin 30 tin nhưng SMAX chỉ trả tối đa 20 (đo 21/12/2026). Tham số `before=<thời điểm>` lấy được trang cũ hơn. API Beeknoee giới hạn 30 request mỗi phút (tài khoản chưa nạp tiền); mỗi lượt 3 đến 40 giây, phần lớn là chờ tới lượt, AI chỉ viết 1 đến 2 giây.

## Decisions

1. **AI gợi ý, leader kết luận.** Hai cột riêng (`verdict`, `review`); kiểm tra lại không xoá kết luận của leader. Khách có thể đồng ý qua điện thoại nên thiếu tin nhắn chưa đủ để gọi là ảo.
2. **Gửi AI 20 tin ngay trước lúc tạo lịch và mọi tin sau đó, đọc tối đa 6 trang (120 tin).** Đo 87 booking: lấy 20 tin mới nhất thì 8 booking không chạm tới lúc đặt lịch, nên mốc là lúc tạo lịch. Tin sau đó (trung bình 7) để thấy khách huỷ. Vẫn chưa tới lúc tạo lịch → báo AI là thiếu tin cũ và không nhận kết quả "Khách chưa chốt ngày".
3. **Bằng chứng là số dòng.** AI trả số dòng, server lấy tin gốc theo số đó nên AI không bịa được câu trích. "Đã đồng ý" mà không chỉ ra tin nào của khách → hạ xuống "Chưa rõ".
4. **Không gọi AI khi không cần:** khách đã đến (là thật); không có hội thoại hoặc khách chưa nhắn tin nào.
5. **Gộp 5 booking mỗi request AI, trình duyệt gửi 6 lô cùng lúc qua Route Handler** (server action chạy lần lượt). Đo 53 booking giả: gộp 5 xong trong 7,7 giây, đúng 53/53; gộp 8 mất 25,9 giây; gọi từng cái mất hơn 1 phút và vượt giới hạn. Gặp 429 thì chờ 20 giây rồi gửi lại, tối đa 3 lần. AI bỏ sót hoặc trùng id thì booking đó báo lỗi, không đoán.
6. **Dùng lại quyền `telesales.view`**: đang chỉ cấp cho Telesales Leader, không thêm khoá quyền mới.
7. Lịch đổi giờ sau khi kiểm tra → tính là chưa kiểm tra (`checked_for`).

8. **Khách chưa chốt ngày = Ảo** (người dùng chốt 21/12). Các trường hợp còn lại không đủ căn cứ gọi là ảo thì vào Cần hỏi lại, kèm nguyên nhân cụ thể. Kết quả kiểu cũ `not_agreed` coi là chưa kiểm tra.

9. **Ghép hội thoại theo SĐT** (22/12, nhân viên báo khách chốt ở WA bị coi là ảo). Mã hội thoại WA chính là SĐT nên hỏi thẳng 6 số WA, số nào không có thì SMAX trả 404. IG lấy danh sách hội thoại có SĐT trong 60 ngày (1 lượt gọi, nhớ 10 phút). Không dùng ô tìm `keyword` của SMAX: thử 55 khách thì sót 46.
10. **AI ghi ngày khách chốt, máy so với ngày hẹn.** AI hay nêu đúng ngày hẹn mà vẫn kết luận "chốt ngày khác". Mỗi dòng chat có thêm thứ trong tuần để AI hiểu "Sabtu", "besok".
11. **"Ảo" phải được AI kết luận 2 lần.** Cùng một đoạn chat, model miễn phí có lúc trả lời khác nhau. Hai lần khác nhau thì theo lần sau. Tốn thêm tối đa 1 request mỗi lô.
12. **Đọc từng dòng kết quả riêng, sửa lỗi JSON `"no_date":"",`.** Trước đó một dòng hỏng làm lỗi cả 5 booking.

## Risks

- Model miễn phí không ổn định: có lúc tự nhận là GPT, có lúc là DeepSeek; các ca khó vẫn đổi kết quả giữa các lần chạy.

- Khách nhắn bằng số khác với SĐT trong CRM, hoặc IG chưa từng gửi SĐT, thì không ghép được.

- Bên thứ ba miễn phí có thể lưu nội dung chat. Đã che số và link, tên khách trong câu chat thì không che được hết.
- Model miễn phí có thể đổi hoặc ngừng: model nằm ở một hằng số.
- Telesales biết luật có thể nhắn mẫu để lấy chữ "ok". Leader vẫn cần xem bằng chứng.
