## Quyết định

- **Một luật, một chỗ:** `isSoldCard` ở `lib/cards.ts`. Server hỏi qua `soldAppointmentIds`, lọc được theo 1 lịch hoặc 1 khách, thay cho 3 truy vấn viết riêng.
- **Hoàn hết = Đã thu sau hoàn bằng 0**, tính bằng `cardMoney` nên gồm cả cọc trừ vào thẻ.
- **Không tự đổi sang Đã đến không mua:** trạng thái này bắt buộc có lý do, chỉ Sales biết.
- **Hồ sơ 360°:** người không xem được tiền thì server không trả cột tiền, nên lịch đã mua lấy từ `soldAppointmentIds` thay vì suy từ danh sách thẻ.
