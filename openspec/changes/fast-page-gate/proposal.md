# Proposal: fast-page-gate

## Why

Chủ dự án thấy web chậm khi mở trang và bấm lưu. Đo trên log thật 24 giờ (21–22/12/2026):

- **`proxy.ts` đọc DB trước mỗi lần mở trang và mỗi server action.** Vercel chạy proxy ở mọi vùng, không theo `regions: ["syd1"]`,
  nên nó chạy ở Singapore / Hong Kong và gọi DB ở Sydney: trung vị 441 ms (SIN) / 320 ms (HKG), p95 gần 1 giây, trong khi
  máy chủ dữ liệu chỉ xử lý khoảng 10 ms. Cùng kiểu truy vấn đó gọi từ trang (Sydney) chỉ khoảng 30 ms. Trang vốn đã đọc lại hồ sơ này.
- **Thiếu index lịch hẹn theo khách.** Index sẵn có chỉ gồm lịch CRM (`sheet_ref is null`), nên truy vấn trên mọi lịch của 1 khách phải quét rộng.
  Phần nặng nhất của `journey_due_source` (trang Chăm sóc khách hàng) 1.038 ms, còn 2,6 ms trên bảng tạm có index.
  Trigger gán Master vào lịch khi nhận / đổi tour quét cả 9.906 dòng.
- **Trang Tour chờ 5 lượt truy vấn nối tiếp** sau khi đọc hồ sơ.

## What Changes

- `proxy.ts` chỉ làm mới phiên và đưa người chưa đăng nhập về `/login`; không đọc DB nữa.
- Mỗi trang trong `app/(app)` gọi `openPage("<đường dẫn>")` (`lib/auth.ts`): tài khoản khoá → `/banned`, không có quyền → `/`.
  Luật giữ nguyên, gom vào `canEnter` (`lib/menu.ts`). Test quét mọi `page.tsx` để không trang nào quên gọi.
- Tài khoản không hoạt động có danh sách quyền rỗng ngay ở `getCurrentProfile`.
- Migration `20261222150000_appointments_customer_index.sql`.
- Trang Tour: 5 lượt còn 2.
- Tính toán trên thẻ / tour / lịch hẹn chạy 1 lượt (O(N)) thay vì quét lại cả danh sách cho từng dòng; kết quả không đổi.

Không đổi luật nghiệp vụ. Spec `permissions-matrix` thêm yêu cầu về nơi kiểm quyền.

## Không làm

- Không đổi các phép tìm trong danh sách ngắn (30 dịch vụ, 20 nhân viên, dòng của 1 thẻ): không đo được lợi ích.
- Không đổi thông báo Realtime: chiếm 77% thời gian chạy của DB nhưng DB chỉ bận khoảng 0,3%, đổi không giúp trang nhanh hơn.
- Không xoá index chưa dùng, không thêm index khác: bảng nhỏ, không đo được lợi ích.
- Không kéo dài hạn link ảnh khách (300 giây): đó là quyết định bảo mật của `private-customer-photos`.
- Không bật lại prefetch menu (hạn mức Vercel).
