## Context

`lib/kpi.ts` đã là nơi định nghĩa chỉ số; vài trang còn tự cộng riêng. Sự kiện Meta gửi trong `after()`, có `order_id` cố định nên Meta tự bỏ trùng, nhưng phía CRM không biết đã gửi được chưa.

## Goals / Non-Goals

**Goals:** cùng kỳ, cùng nguồn thì mọi trang ra cùng số; biết ngay khi nguồn dữ liệu hỏng.

**Non-Goals:** ghép phễu theo từng khách (cohort).

## Decisions

1. **Phễu đếm theo sự kiện trong kỳ, không theo nhóm khách.** Giữ cách đếm hiện có để so được với số cũ. Bước sau vẫn có thể > 100% ở kỳ ngắn (khách tháng trước đến tháng này), nên có ghi chú, không cắt số.
2. **Mua = số thẻ CRM chưa huỷ tạo trong kỳ; Đã đến = lịch có ngày hẹn trong kỳ và đã đến.** Đều dùng hàm ở `lib/kpi.ts`.
3. **`meta_events`**: `event_id` (khoá chính, `<tên>-<id>`), `event`, `customer_id`, `event_time`, `value`, `status` (`sent` / `failed` / `skipped`), `error`, `attempts`. Chèn trước khi gửi; trùng khoá và đã `sent` thì bỏ qua. Không lưu SĐT hay tên khách. Gửi lại đọc khách từ DB.
4. **Không hàng đợi, không cron.** Gửi lại là nút bấm của admin; vài chục sự kiện mỗi ngày không cần hơn.
5. **Giới hạn thời gian:** `AbortSignal.timeout(15_000)` ở từng lời gọi `fetch` ra ngoài, trong 4 file gọi dịch vụ ngoài. Không thêm lớp bọc chung.
6. **Hạn token:** JWT của SMAX và Pancake đọc trường `exp` ở server; Facebook hỏi `debug_token`, lưu bộ nhớ đệm 6 giờ. Chỉ trả số ngày còn lại về trình duyệt, không bao giờ trả token.
7. **Tách lỗi:** `Promise.allSettled` cho SMAX, Facebook, Pancake. Facebook lỗi thì phễu tổng vẫn hiện, chỉ cột theo chiến dịch trống.

## Risks / Trade-offs

- [Số "Data" trên `/customers` giảm sau khi bỏ cộng sheet] → nêu trong ghi chú cập nhật; chọn nguồn Sheet vẫn xem được.
- [Tỷ giá cố định lệch thực tế] → ghi rõ tỷ giá cạnh ROAS.
- [Lead gửi cho khách cũ được nhập bù làm nhiễu quảng cáo] → chỉ gửi khi khách mới tạo hôm nay, có SĐT và đạt `isMetaLead` như lead-form.

## Migration Plan

Tạo `meta_events` trước, deploy app sau. Không nạp lại sự kiện cũ.

## Open Questions

- Sếp đồng ý thẻ Data ở trang Khách hàng chỉ đếm khách CRM?
- Tài khoản quảng cáo tính bằng tiền nào, có tài khoản thứ ba không?
