## Why

Trang Báo cáo tài chính (change `finance-report`, PR 401) làm sai bản demo. Chủ dự án yêu cầu bỏ hết, làm bảng "Sổ thu chi theo ngày" trước (02/01/2027).

## What Changes

- `/finance` thay bằng sổ thu chi: Tồn đầu, Thực thu, Chi Ads, Chi khác, Tổng chi, Thu − chi, Tồn cuối từng ngày; 5 ô số và dòng Doanh số, Doanh thu, Công nợ, Chi Ads.
- Nhập tồn đầu tháng 1 lần mỗi tháng.
- Trang con `/finance/expenses`: nhập Chi khác (Ngày, Danh mục, Số tiền, Nội dung), cộng vào bảng theo ngày.

**Không làm** (chủ dự án chốt): Thực nhận, Lệch thu, Chờ về, ô "Chỉ hiện ngày có lệch". CRM không có số tiền thật về tài khoản.

## Impact

- Migration `20270102190000_cash_book.sql`: bảng `cash_openings`, `expenses`, chỉ quản trị viên. Chạy TRƯỚC khi đưa app lên.
- Gỡ `lib/finance.ts`, `components/finance/finance-view.tsx`, change `finance-report`.
