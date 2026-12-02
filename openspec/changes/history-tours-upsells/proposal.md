# Proposal: history-tours-upsells

## Why

Trang "Lịch sử upsale" (`/upsells`) chỉ có DV bán thêm. Sếp muốn Master xem luôn **lịch sử làm tour** cùng chỗ,
có tag để phân biệt dòng nào là Tour, dòng nào là Upsale.

## What Changes

- Đổi tên menu + tiêu đề: **Lịch sử tour & upsale** (route `/upsells` giữ nguyên, quyền như cũ).
- Trang tải thêm **tour đã làm trong tháng**: tour thật (không dự kiến), có Master, chưa xoá, `tour_date` trong tháng.
  Không phải admin → chỉ tour mình là Master (Sales không làm tour → chỉ thấy upsale). Admin thấy tất cả.
- Bảng gộp 2 loại, mới nhất lên trên. Cột đầu **Loại** = tag `Tour` (xanh dương) / `Upsale` (tím).
  Cột: Loại · Ngày · Khách · Mã thẻ · Dịch vụ (tour kèm loại: Làm mới / Dặm 1…) · Giá (upsale) · Công (tour) ·
  Nhân viên (Master / người bán) · Sales chia tour · Trạng thái (tour: Chưa xác nhận / Đã xác nhận; upsale như cũ).
- Bộ lọc mới **Loại** (Tour / Upsale). Lọc nhân viên (admin) khớp cả Master của tour.
- Thẻ số: Tour đã làm · Công tour · DV bán thêm · Có Sales chia tour · Tổng tiền upsale.

## Non-goals

- Không đổi DB, không đổi cách tính công (`tourCommission`).

## Capabilities

### Modified Capabilities
- `treatment-cards`: trang lịch sử gộp tour + upsale.

## Impact

- `app/(app)/upsells/page.tsx`, `components/upsells/upsells-view.tsx`, `messages/{vi,en}.json`
