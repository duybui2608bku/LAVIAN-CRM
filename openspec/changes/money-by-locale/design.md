## Decisions

1. **Quy đổi ở lớp hiển thị.** DB và server vẫn là Rupiah; `useMoney` gọi `reportCurrency(locale)` và `formatFromIdr` đã có.
2. **Ô nhập giữ Rupiah.** Tiền thật thu bằng Rupiah; nhập VND rồi chia tỷ giá sẽ lưu lệch số thu. Các số trong form nhập giá (tạm tính, giới hạn) cũng là Rupiah để cùng đơn vị với ô nhập.
3. **Bảng báo cáo dùng chung** bỏ prop `currency`, tự theo ngôn ngữ.
4. **Master** (`technician`): công và giá tour luôn VND như đã chốt 03/12/2026.

## Risks

- [Người dùng tiếng Việt gõ số VND vào ô Rupiah] → chữ "Rp" cố định trong ô, công nợ Rupiah hiện ngay trên ô thu tiền.
