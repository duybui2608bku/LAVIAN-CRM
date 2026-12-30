# Đọc SMAX qua được đợt treo nhiều lượt liền

## Why
`/api/telesales-data` báo hết giờ, cột Tin nhắn trống. Đo ngày 30/12/2026: SMAX có đợt nghẽn 40 giây tới hơn 2 phút, lượt gửi sau có khi về trước lượt cũ. Mã cũ huỷ mọi lượt ở giây thứ 10, sau 3 vòng (khoảng 31 giây) thì báo lỗi. Lúc nghẽn SMAX còn trả danh sách rỗng kèm mã thành công, báo cáo sẽ ra số 0 sai.

## What Changes
- Chưa có trả lời thì gọi thêm lượt song song ở giây 2,5 / 7,5 / 17,5 / 37,5, lấy lượt về trước và huỷ các lượt kia. Lượt cũ không bị huỷ sớm ở giây thứ 10.
- Tổng thời gian chờ mỗi lượt đọc tối đa 45 giây, gồm cả các lần thử lại khi SMAX trả 429 / 5xx.
- Cả 7 kênh rỗng ở một ngày bắt đầu từ 10 giờ tới 14 ngày trước thì báo lỗi SMAX quá tải, không tính là 0.
- Câu báo hết giờ bỏ con số 15 giây vì không còn đúng.

## Impact
- `lib/{hedge,smax-threads}.ts`, `lib/errors/index.ts`, `messages/*.json`. Áp dụng cho mọi nơi đọc danh sách hội thoại SMAX. Không đổi DB.
