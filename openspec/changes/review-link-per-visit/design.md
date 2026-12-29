## Quyết định

- **Link = `/review?visit=<id lịch hẹn>`.** Id là UUID ngẫu nhiên, không đoán được, nên không cần bảng token hay chữ ký. Trang chỉ trả tên và ảnh của Sales, Master; không có tên, SĐT hay tiền của khách.
- **Sales, Master đọc từ lịch lúc mở và lúc gửi,** không nhét vào link. Gán Master sau khi đã gửi link thì link vẫn đúng.
- **Server không tin người được chấm do trình duyệt gửi lên:** mục nào lịch đã có người thì server tự ghi đè; mục còn thiếu mới nhận lựa chọn của khách và kiểm như link chung.
- **Master lấy ở `clinic_appointments.technician_id`.** Cột này đã tự đồng bộ từ tour (`20261201100000`). Đo 29/12: 275/310 lịch đã mua có Master.
- **Một lượt mỗi lịch** do unique index ở DB chặn, bấm Gửi 2 lần vẫn chỉ 1 dòng.
- **Id sai, lịch đã xoá, thẻ đã huỷ:** hiện form chung thay vì báo lỗi cho khách.
