## Why

Ở `/reports`, Chi tiêu hiện VND (73.718.790 ₫) còn Doanh thu hiện Rupiah (Rp 407.925.000), nên người xem không hiểu ROAS 8,85x tính thế nào.

## What Changes

- Mọi số tiền trên trang dùng một loại tiền theo ngôn ngữ: tiếng Việt → VND, tiếng Indonesia / Anh → Rupiah.
- Dưới Doanh thu ghi công thức ROAS và tỷ giá quy đổi. Giá trị ROAS không đổi.

**Không làm:** lấy tỷ giá theo ngày; đổi loại tiền ở trang Marketing, Báo cáo Sales, Báo cáo Master riêng.

## Capabilities

### Modified Capabilities
- `report-kpi-truth`: ROAS cùng đơn vị tiền, thêm loại tiền theo ngôn ngữ.

## Impact

- `lib/{currency,assistant-knowledge}.ts`, `components/reports/{reports-view,report-breakdown,sales-report-view,master-report-view}.tsx`, `messages/*.json`
- Không có migration.
