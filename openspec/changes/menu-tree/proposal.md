# Proposal: menu-tree

## Why

Hôm qua (2026-12-02, `flat-menu-card-tweaks`) sidebar bị làm phẳng nên không còn thấy trang nào thuộc nhóm nào.
Sếp muốn menu **dạng cây cha–con rõ ràng, mặc định sổ ra hết**, có nét nối chữ L thể hiện quan hệ cha con
(vd Thẻ liệu trình là con của Quản lý bán hàng).

## What Changes

- Sidebar desktop (mở rộng) hiện cây — luôn sổ, không thu/mở; con thụt vào, nối với cha bằng nét `├` / `└` (góc bo).
- Cây (người dùng chốt phương án "gom theo nghiệp vụ"):
  - Vận hành: **Khách hàng** (Quản lý khách hàng · Quản lý đặt lịch · Chăm sóc khách hàng · Báo cáo SMAX),
    **Quản lý bán hàng** (Thẻ liệu trình · Tour · Lịch sử tour & upsale · Người giới thiệu), Tài liệu.
  - Quản trị: **Báo cáo** (Báo cáo Telesales), Marketing, **Người dùng** (Phân quyền), Dịch vụ.
- Quyền: mỗi mục (cha hay con) xét quyền riêng như cũ. Cha không có quyền nhưng còn con được phép → cha thành
  nhãn nhóm, bấm vào mở con đầu tiên. Bỏ mục con "Danh sách" của Người dùng (cha mở `/users`).
- Sidebar thu gọn (chỉ icon): danh sách phẳng như cũ. Tab dưới + sheet điện thoại không đổi (trải phẳng).

## Non-goals

- Không đổi route, quyền, DB.
- Không cho thu/mở từng nhánh.

## Capabilities

### Modified Capabilities
- `treatment-cards`: menu sidebar dạng cây (thay requirement menu phẳng).

## Impact

- `components/layout/app-shell.tsx`, `app/globals.css`.
