# Proposal: tour-mobile-card-actions

## Why

Trang Tour trên điện thoại (Master): cả thẻ tour bấm được để mở chi tiết tour, bên trong lại có icon nhỏ mở thẻ liệu trình
→ 2 vùng bấm lồng nhau, chồng chéo, khó hiểu. Master không biết mở thẻ là chỗ **bán thêm dịch vụ**.

## What Changes

- Thẻ tour điện thoại (tab Tour của tôi) không còn bấm cả thẻ. Thân thẻ chỉ hiển thị: tên khách + trạng thái,
  ngày · dịch vụ · mã thẻ, loại tour · số ảnh · tiền công.
- Hàng nút cuối thẻ (cách đường kẻ), 2 nút ngang nhau, có icon + chữ:
  **Chi tiết tour** (mở drawer tour) · **Thẻ · Bán thêm** (mở drawer thẻ; người không bán thêm được thấy "Xem thẻ").
  Tour không gắn thẻ → chỉ nút Chi tiết tour, rộng cả hàng.
- Tab Chờ nhận: nút **Xem thẻ** (nếu có thẻ) + **Nhận tour** cùng hàng; bỏ icon mở thẻ lồng trong thân thẻ.
- Bảng PC không đổi.

## Non-goals

- Không đổi drawer tour / drawer thẻ. Không đổi DB.

## Capabilities

### Modified Capabilities
- `tour-workflow`: thẻ tour điện thoại có hành động tách bạch.

## Impact

- `components/tour/tour-view.tsx`, `messages/{vi,en}.json`
