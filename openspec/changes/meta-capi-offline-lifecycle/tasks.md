## 1. Lib

- [x] 1.1 `lib/meta-capi.ts`: `MetaEventName` thêm `ShowUp`, `Purchase`; `event_id` / `order_id` = `<tên thường>-<id>`; `value` → `custom_data.value` + `currency: IDR`
- [x] 1.2 `lib/meta-customer.ts`: `sendCustomerMetaEvent(db, name, id, customerId, value?)` đọc SĐT, tên, vùng khách rồi gửi
- [x] 1.3 `lib/meta-capi.test.ts`: payload ShowUp / Purchase

## 2. Gắn vào luồng

- [x] 2.1 `cards/actions.ts` `createCard`: Purchase = Σ giá DV; `addCardItems`: Purchase = Σ giá DV thêm
- [x] 2.2 `appointments/actions.ts` `patchAppointment`: ShowUp khi chưa đến → đến; `createAppointment`: ShowUp khi tạo ở trạng thái đến

## 3. Kiểm tra

- [x] 3.1 `tsc`, `eslint`, `node --test lib/*.test.ts`
- [x] 3.2 Gửi thử ShowUp + Purchase (test_event_code) → Meta `events_received`
