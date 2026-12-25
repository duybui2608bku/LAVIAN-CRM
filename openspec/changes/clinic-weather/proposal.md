# Proposal: clinic-weather

## Why

Chủ dự án muốn xem thời tiết ngay trên CRM (25/12/2026): đặt ở **header**, theo khu vực chi nhánh, xem hôm nay và bấm xem ngày mai,
có hoạt ảnh trời mưa, sấm chớp, nắng. Ví dụ thật lúc viết: chiều 25/12 ở Kramat Pela nhiều mây, 26°C.

## What Changes

- Header (máy tính và điện thoại), cạnh chuông: nút gồm icon thời tiết động và nhiệt độ hiện tại.
- Bấm nút mở bảng 2 tab Hôm nay / Ngày mai: cảnh SVG động theo thời tiết, nhiệt độ, độ ẩm, giờ có mưa, từng mốc 3 giờ.
- Cảnh: nắng, trăng sao (ban đêm), mây, sương / khói, mưa nhẹ / vừa / to, sấm chớp. Máy bật "giảm chuyển động" thì đứng yên.
- Địa điểm: Kramat Pela, Kebayoran Baru, Jakarta Selatan (mã BMKG `31.74.07.1003`), địa chỉ chủ dự án gửi 25/12/2026.
- Nguồn BMKG, miễn phí, không cần khoá; hiện chữ "BMKG" có link vì họ bắt buộc ghi nguồn.
- Trợ lý CRM: thêm ý này vào chủ đề `general`.

## Cách làm

- `lib/weather-bmkg.ts` đọc và phân loại dữ liệu BMKG, `lib/weather.ts` gộp ngày theo UTC+7; cả hai có test.
- `app/api/weather/route.ts`: đăng nhập mới gọi được; gọi BMKG từ server, lưu tạm 30 phút.
- Trình duyệt tự tải sau khi trang hiện, không làm chậm trang. BMKG lỗi thì không hiện nút.
- Phân loại theo mô tả tiếng Anh BMKG trả kèm, không theo số mã, vì trang bảng mã của BMKG chặn truy cập tự động.
- Hoạt ảnh bằng SVG + CSS, không thêm thư viện. Không đổi DB.

## Non-goals

- Thời tiết nơi khách ở; nhiều chi nhánh; màn cài đặt địa điểm; dự báo quá ngày mai; tự nhắn khách khi sắp mưa.
