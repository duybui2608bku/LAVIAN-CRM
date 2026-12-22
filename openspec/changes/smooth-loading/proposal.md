# Proposal: smooth-loading

## Why

Chủ dự án muốn lúc chờ tải trang và gọi API phải mượt. Hiện trạng: đổi khoảng ngày ở trang lọc qua URL thì màn hình đứng yên,
ô ngày vẫn hiện ngày cũ; Kiểm tra booking đổi ngày là bảng trống rồi mới có dữ liệu; bảng trên điện thoại hiện "trống" khi đang tải;
bấm menu ở thanh bên không có phản hồi tại chỗ; khung xương nháy lên cả khi trang tải nhanh.

## What Changes

- **Giữ dữ liệu cũ, mờ dần** sau 120ms (`.fade-load` / `.is-loading`), khoá bấm vào dữ liệu cũ. Chưa có dữ liệu → dòng xương (`RowsSkeleton`).
  `DataTable.loading` lo cả hai, trên máy tính và điện thoại.
- `useRangeNav`: ô ngày đổi ngay khi chọn, không nhảy về đầu trang. Dùng ở Góp ý, Nghỉ phép, Duyệt nghỉ phép, Tour, Bán thêm, Voucher.
- Kiểm tra booking giữ bảng cũ khi đổi ngày; khoá nút Kiểm tra tới khi có dữ liệu của ngày mới.
- Menu: chấm "đang mở" cạnh mục vừa bấm (`LinkPending`); thanh tiến trình chạy cả khi mở từ thông báo.
- Khung xương trang (`loading.tsx`) xếp theo nhịp trang danh sách, hiện dần sau 120ms.
- Báo cáo, Quảng cáo, SMAX dùng chung kiểu mờ này.

## Non-goals

- Không bật lại prefetch menu (spec `hosting-usage`, hạn mức Vercel). Không đổi query, cache, DB.
