## Decisions

1. **Lấy số từ `customer.whatsappweb.id`** (`<số>@s.whatsapp.net`), giống `waPhone` ở `lib/smax-inbox.ts`. Hàm `smaxPhone` đặt ở `lib/phone.ts` để test được.
2. **Khách cũ: số CRM thắng**, theo cùng quy tắc với các ô khác (chỉ điền khi người dùng chưa chạm vào ô).
3. **Bỏ `phones[0]`**: phần tử là object nên trước giờ không dùng được, và SMAX luôn có `phone` khi có `phones`.
4. **Điền số SMAX bằng `setFields` với `touched: false`.** `setFieldValue` và `setFieldsValue` đánh dấu ô là "đã chạm", số CRM về sau sẽ không điền được.

## Risks / Trade-offs

- [Khách Instagram đã cho số X, sau đó nhắn từ WhatsApp số Y] → form không còn dò ra khách cũ theo X nếu khách gõ lại X trong chat. Telesales đổi ô SĐT thành X rồi bấm Tạo thì vẫn bị báo khách đã có.
