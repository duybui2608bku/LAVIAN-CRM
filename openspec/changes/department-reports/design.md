## Context

`lib/tours.ts` giữ luật Hoá đơn (`tourBill`, `firstTourIds`) và Công (`tourCommission`). Báo cáo chỉ ghép các hàm này nên ra cùng số với trang Tour.

## Decisions

- **Đường dẫn `/tour/report`**: `canEnter` chặn theo module của đường dẫn. Master Leader có `tour.view`, không có `reports.view`, giống lý do Báo cáo Sales nằm ở `/cards/report`. Menu vẫn ở nhóm Báo cáo.
- **Người xem:** quản trị viên và Master Leader. Telesales Leader có `tour.view` nhưng không xem được công Master; Master xem số của mình ở trang Tour.
- **Tour đã làm** = tour thật (không dự kiến, chưa xoá) có Master, ngày tour trong kỳ và không quá hôm nay. Tour đã nhận cho ngày sắp tới chưa tính là đã làm.
- **Hoá đơn** chỉ ghi ở tour thật đầu tiên của dòng dịch vụ, kể cả khi tour đầu chưa ai nhận. Vì vậy đọc mọi tour tới cuối kỳ, không chỉ tour trong kỳ.
- **Công** tính trên mọi tour đã làm, kể cả chưa xác nhận, như trang Tour. Thẻ Chưa xác nhận cho biết còn bao nhiêu tour chưa duyệt.
- **Bán thêm** = dịch vụ bán thêm trong kỳ do chính Master thêm vào thẻ; bỏ dịch vụ / thẻ đã hoàn hoặc huỷ, như trang Lịch sử. Báo cáo Sales tính mọi dịch vụ bán thêm cho Sales của thẻ, nên không cộng hai báo cáo với nhau.
- **Tiền hiện Rupiah** như các trang quản lý khác.

## Risks

- Tour quá ngày chưa ai nhận làm thiếu số tour và công → trang hiện cảnh báo kèm số lượng, không tự gán.
- Đọc mọi tour rồi tính trong bộ nhớ: hiện khoảng 260 tour, chậm thì chuyển sang RPC.
