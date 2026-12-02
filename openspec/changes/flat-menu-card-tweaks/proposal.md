# Proposal: flat-menu-card-tweaks

## Why

Sếp góp ý 5 điểm UI nhỏ: menu sidebar lồng cấp khó nhìn, tag trạng thái trang Lịch sử upsale xấu (lệch kiểu với cả app),
bỏ tích "Gửi Purchase" phải bỏ lại mỗi lần, bảng Thẻ liệu trình vẫn bấm dòng (các bảng khác đã chuyển sang icon mở drawer),
khối Giá trị thẻ trong drawer không thấy voucher đã giảm.

## What Changes

- **Menu phẳng (desktop):** bỏ menu con — mọi trang được phép là mục ngang hàng trong nhóm Vận hành / Quản trị
  (vd Khách hàng · Quản lý khách hàng · Quản lý đặt lịch · Báo cáo SMAX). Thanh tab + sheet điện thoại giữ nguyên (đã phẳng).
- **Tag Lịch sử upsale:** dùng `StatusTag` chung (viền + nền nhạt cùng màu) thay `Tag` thô của antd.
- **Checkbox "Gửi Purchase lên Meta"** (drawer bán thẻ / thêm DV): nhớ lựa chọn trên máy (localStorage), mở lại drawer giữ nguyên.
- **Bảng `/cards`:** bỏ bấm dòng; icon `PanelRightOpen` ở ô Mã thẻ (hover dòng mới hiện, cảm ứng luôn hiện) mở drawer thẻ.
- **Khối Giá trị thẻ:** thẻ có voucher → thêm dòng Tổng DV + "Voucher CODE − số tiền" trước Giá trị thẻ. Bản in đã có, không đổi.

## Non-goals

- Không cho áp voucher vào thẻ đã tạo (người dùng chốt chỉ hiển thị).
- Không đổi kiểu `StatusTag` toàn app.
- Không đổi DB.

## Capabilities

### Modified Capabilities
- `treatment-cards`: menu sidebar phẳng, mở drawer thẻ bằng icon, voucher ở khối Giá trị, nhớ checkbox Purchase.

## Impact

- `components/layout/app-shell.tsx`
- `components/upsells/upsells-view.tsx`
- `components/cards/{card-items-drawer,cards-view,card-drawer}.tsx`, `components/tour/tour-view.tsx`, `components/common/cells.tsx`
- `messages/{vi,en,id}.json` (nhãn mới nếu cần)
