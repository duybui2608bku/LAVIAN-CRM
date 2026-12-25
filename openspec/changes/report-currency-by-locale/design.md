## Decisions

1. **Quy đổi ở lớp hiển thị.** Số liệu server vẫn là tiền gốc; `reportCurrency(locale)` chọn loại tiền.
2. **Không làm tròn khi quy đổi**, để lấy hai số trên màn hình chia nhau vẫn ra đúng ROAS.
3. **Bảng dùng chung** (`SalesTeamTable`, `MasterTable`) nhận `currency`, mặc định Rupiah nên trang riêng không đổi.
4. **Tiền quảng cáo khác IDR / VND** giữ nguyên gốc và không tính ROAS vì không có tỷ giá.

## Risks

- [Tỷ giá cố định 1,6 lệch thực tế] → ghi tỷ giá dưới Doanh thu; sửa `IDR_TO_VND` khi lệch nhiều.
