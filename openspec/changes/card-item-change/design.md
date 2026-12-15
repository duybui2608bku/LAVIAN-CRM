## Decisions

1. **RPC `update_treatment_card_item(p_item_id, p_service_id, p_price)`**, security definer, đòi `cards.edit`, khoá thẻ rồi khoá tour của dòng. Không mở grant UPDATE cho cột `price`, vì điều kiện tiền và điều kiện Master phải kiểm trong cùng transaction.
2. **Đổi `service_id` của tour tại chỗ**, không xoá rồi tạo lại: giữ ảnh, ghi chú, ngày đã sửa tay, và không bắn lại thông báo. `tours_card_guard` đang chặn người không phải admin → RPC bật cờ `app.change_card_item` = id dòng, chỉ sống trong transaction (cùng cách với `app.adopt_sheet_card`). Guard vẫn kiểm dịch vụ của tour khớp dòng thẻ.
3. **Cùng nhóm, cùng loại.** Không đụng luật mỗi nhóm một dịch vụ, tiền tố mã thẻ, loại tour, lộ trình → không cần `syncRoadmap`.
4. **Điều kiện tiền chỉ kiểm khi giảm giá**, để thẻ đang âm công nợ vẫn tăng giá lại được.
5. **Câu hỏi "đã làm chưa" chỉ ở giao diện.** DB không biết được việc này; Master hay quên bấm nhận tour nên cần người bán trả lời. Đã làm thì hướng dẫn Master nhận tour, dịch vụ mới bán thẻ khác.

## Risks / Trade-offs

- [Giảm giá để che tiền] → không giảm dưới số đã nhận, mọi lần sửa nằm trong `card_audit` và hiện ở lịch sử thẻ.
- [Giá không tự đổi theo dịch vụ mới] → giá bán thường thấp hơn niêm yết nhiều nên không tự điền; form hiện ngay Giá trị và Công nợ mới trước khi lưu.
