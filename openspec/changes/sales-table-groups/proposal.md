# Bảng Theo từng Sales chia nhóm theo demo

## Why
Chủ dự án gửi bản demo (29/12/2026), cùng kiểu với bảng Telesales vừa làm (`telesales-table-groups`).

## What Changes
Bảng ở trang Báo cáo Sales và Báo cáo có tiêu đề 2 tầng, dòng phụ dưới số:

| Nhóm | Cột | Dòng phụ |
|---|---|---|
| Khách hàng | Khách đến, Khách mua | Khách mua / Khách đến |
| Doanh thu và thanh toán | Doanh thu, Thực thu, Công nợ | Thực thu / Doanh thu |
| Hiệu quả bán hàng | AOV, Bán thêm, Voucher | số thẻ, số thẻ bán thêm, số thẻ có voucher |
| Thu nhập | Hoa hồng 0,5% | |

- Thêm thanh Tỷ trọng doanh thu dưới bảng.
- Trang Báo cáo Sales: ô chọn 1 nhân viên.
- Bỏ cột Không mua, Tỉ lệ chốt (vẫn có ở ô số cho cả team).
- "G.Trị thẻ bán" → "Doanh thu", "Đã thu" → "Thực thu", trùng tên với trang Báo cáo.

## Không làm
- Không đổi cách tính: Thực thu theo ngày thu tiền, Công nợ là số dư hiện tại của mọi thẻ (chủ dự án chốt 29/12/2026), nên Doanh thu − Thực thu có thể khác Công nợ và tỉ lệ đã thu có thể hơn 100%.
- Không thêm ô chọn loại tiền: đã có ở header.
- Không đổi DB, ô số, bảng Lý do không mua.

## Impact
- `lib/sales-report.ts` (+ test), `components/reports/{sales-report-view,telesales-report-view,count-share,column-tint}`, `lib/assistant-knowledge.ts`, `messages/*.json`.

## Sửa lại (31/12/2026)
Chủ dự án bỏ hàng tiêu đề nhóm có màu ở cả 3 bảng Telesales, Sales, Master; còn 1 hàng tiêu đề nền xám, giữ vạch dọc giữa các nhóm.
