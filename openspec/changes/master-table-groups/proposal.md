# Bảng Chi tiết theo Master chia nhóm theo demo

## Why
Chủ dự án gửi bản demo (30/12/2026), cùng kiểu với bảng Telesales và Sales (`telesales-table-groups`, `sales-table-groups`).

## What Changes
Bảng ở Báo cáo Master và Báo cáo có tiêu đề 2 tầng:

| Nhóm | Cột | Dòng phụ |
|---|---|---|
| Lượt thực hiện | Làm mới, Dặm, Laser, Plasma, Tổng tour | |
| Doanh thu và hoa hồng | Hoá đơn, Bán thêm, Hoa hồng | số hoá đơn |
| Đánh giá của khách hàng | Tốt, Trung tính, Xấu, Tổng khách đánh giá | tỉ lệ / Tổng khách đánh giá |

- Báo cáo Master: ô chọn 1 Master. Bấm tên cột để sắp xếp.
- Bỏ cột Chưa xác nhận (vẫn có ở ô số cho mọi Master).
- "Công tour" → "Hoa hồng" ở báo cáo này.

Chủ dự án chốt 30/12/2026: Tốt 4–5 sao, Trung tính 3, Xấu 1–2; Master Leader được xem số tổng; khách đánh giá nhiều lần tính 1, lấy lần mới nhất.

## Không làm
- Không đổi cách tính tour, hoá đơn, hoa hồng, bán thêm.
- Không thêm ô chọn loại tiền (đã có ở header), không thêm dòng ghi chú dưới bảng.
- Trang Báo cáo vẫn không có cột Hoa hồng của Master.
- Không đổi DB, không mở RLS bảng `ratings`: server đọc bằng admin client sau khi kiểm quyền, chỉ trả số tổng.

## Impact
- `lib/{master-report,ratings}.ts` (+ test), `app/(app)/tour/report/actions.ts`, `components/reports/master-report-view.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`.
