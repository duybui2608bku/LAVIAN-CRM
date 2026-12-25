## Decisions

1. **Một RPC `split_treatment_card_prices(p_card_id, p_prices, p_added)`**, security definer, đòi `cards.edit`, khoá thẻ. Sửa hết rồi mới so tổng trước / sau; sai thì cả giao dịch hoàn tác. Gọi nhiều lần `update_treatment_card_item` không được vì mỗi lần đều kiểm tổng tạm.
2. **Có thêm dịch vụ thì tổng không được tăng** (`split_over_total`). Không có luật này thì bán thêm qua màn hình này sẽ không vào Upsale và Meta.
3. **Giữ luật khoá theo Master**: chỉ chặn dòng có giá thật sự đổi mà tour đã có Master, vì công Master tính theo giá dòng.
4. **Dịch vụ thêm: 1 buổi, `is_upsale = false`, `created_by` = người thao tác.** Người bán của thẻ không đổi. Sửa số buổi ở bảng dịch vụ như cũ.
5. **Mỗi nhóm một dịch vụ, đổi mã CB, nhật ký thẻ** do trigger có sẵn lo. Có thêm dịch vụ thì gọi `syncRoadmap` như Thêm dịch vụ.
6. **Giá điền sẵn của dịch vụ thêm = phần tổng đang thiếu**, nên hạ VIP xuống 5.500.000 rồi chọn Nano Lip là đủ 11.000.000.

## Risks / Trade-offs

- [Dùng để né Upsale] → tổng không được tăng khi có dịch vụ thêm; mọi thay đổi nằm trong lịch sử thẻ.
