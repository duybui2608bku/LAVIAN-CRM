## Context

Trang Tour, Lịch sử tour và Excel đều lấy giá dòng thẻ qua hàm DB `net_price`. Sửa một chỗ này là mọi nơi tính công đúng theo.

## Decisions

1. **Chia lúc tính, không ghi lại giá dòng thẻ.** Thẻ cũ đúng ngay, không đụng tổng tiền, công nợ, hoá đơn khách. Phương án chia lúc lưu thẻ bị loại: không sửa được thẻ cũ, phải lặp ở tạo thẻ, bán thêm và đổi giá.
2. **Chỉ chia khi đúng một dòng giá 0.** Dòng 0 là dấu hiệu "chưa chia". Đã ghi cả hai giá thì tôn trọng số đó, nên muốn chia khác 50/50 chỉ cần ghi giá hai dòng.
3. **Nhận VIP theo tên bắt đầu "VIP" trong nhóm `alis`**, môi = dịch vụ tạo tour nhóm `bibir`. Mỗi thẻ chỉ có một dịch vụ tạo tour mỗi nhóm nên cặp luôn duy nhất. Collagen Stem Cell (`lips_treatment`) có giá riêng, không vào cặp.
4. **Số lẻ:** dòng có giá giữ phần dư 1 Rp, tổng hai dòng không đổi.

## Risks

- Thêm môi giá 0 sau khi mày đã làm → công mày giảm còn một nửa từ lúc thêm. Kỳ đã trả lương vẫn đổi được cho tới khi có `commission-period-lock`.
- Đổi tên dịch vụ VIP bỏ chữ "VIP" ở đầu → mất luật chia.
- Dịch vụ môi thật sự tặng kèm trong thẻ VIP cũng bị chia.
