## 1. Lib

- [x] 1.1 `lib/meta-capi.ts`: `metaPhone` (chuẩn `62…`), `metaEvent` (payload), `sendMetaEvent` (POST `/{dataset}/events`, thiếu env → bỏ qua, lỗi → log)
- [x] 1.2 `lib/meta-capi.test.ts`: chuẩn SĐT, hash, payload

## 2. Gắn vào luồng

- [x] 2.1 `app/lead-form/actions.ts`: `Lead` khi tạo có SĐT / cập nhật từ chưa có → có SĐT; `Schedule` khi tạo lịch kèm (lấy id lịch)
- [x] 2.2 `app/(app)/appointments/actions.ts` `createAppointment`: `Schedule` (lấy id lịch + SĐT khách)
- [x] 2.3 `.env.example`: `META_DATASET_ID`, `META_CAPI_TOKEN`

## 3. Kiểm tra

- [x] 3.1 `tsc`, `eslint`, `node --test lib/*.test.ts`
- [x] 3.2 Gửi thử payload thật (test_event_code) bằng script, Meta trả `events_received: 1`
