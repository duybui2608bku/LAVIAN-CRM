# Design: fast-page-gate

## Kiểm quyền ở trang, không ở layout

Layout không chạy lại khi chuyển trang trong app (partial rendering), nên không dùng làm cổng. Hướng dẫn Next.js 16
(`02-guides/authentication.md`) cũng khuyên không đọc DB trong proxy và kiểm ở trang / nơi đọc dữ liệu.

`openPage` dùng `getCurrentProfile` (`cache()`), nên layout và trang trong cùng request chỉ đọc hồ sơ 1 lần.
Nơi trang đã có `Promise.all`, `openPage` chạy cùng các truy vấn khác: người không có quyền vẫn bị RLS chặn dữ liệu.

## Lớp bảo vệ còn lại

| Đường vào | Kiểm ở đâu |
|---|---|
| Trang | `openPage` |
| Server action | `require*` ở đầu action, hoặc RLS |
| `/api/*` | tự kiểm trong route (proxy vốn không chạy) |
| Gọi thẳng DB | RLS `has_permission` (đòi `status = 'active'`) |

## Không lặp vòng chuyển hướng

Proxy không còn biết ai bị khoá nên không đẩy khỏi `/banned`; trang `/banned` tự đưa tài khoản đang hoạt động về `/`.
Có phiên nhưng không có hồ sơ → `/banned` (có nút Đăng xuất), không về `/login` vì proxy sẽ đẩy ngược lại `/`.

## Đánh đổi

Trang đã bắt đầu gửi khung xương thì chuyển hướng do trình duyệt làm: người gõ địa chỉ không có quyền có thể thấy khung xương thoáng qua. Không có dữ liệu nào lộ ra.
