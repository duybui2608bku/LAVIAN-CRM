# Tasks: fast-page-gate

- [x] 1.1 `canEnter` (`lib/menu.ts`), `openPage` + quyền rỗng khi không hoạt động (`lib/auth.ts`)
- [x] 1.2 Mọi trang `app/(app)` gọi `openPage`; `/banned` tự đưa tài khoản hoạt động về `/`
- [x] 1.3 `proxy.ts` bỏ truy vấn hồ sơ
- [x] 1.4 Test: luật `canEnter`, quét mọi `page.tsx`
- [x] 2.1 Migration index lịch hẹn theo khách
- [x] 2.2 Trang Tour: thẻ, tour của thẻ và tour đầu chạy cùng lúc
- [x] 2.3 Vòng lặp lồng nhau trên thẻ / tour / lịch hẹn đổi sang bảng tra 1 lượt (`lib/group-by.ts`)
- [x] 3.1 typecheck, eslint, test, build
- [ ] 3.2 **Chủ dự án:** chạy `20261222150000_appointments_customer_index.sql` ở SQL Editor
- [ ] 3.3 **Sau khi lên bản:** thử tài khoản Telesales / Master / bị khoá; đo lại log
