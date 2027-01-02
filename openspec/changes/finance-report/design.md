## Nguồn số: dùng lại, không viết công thức mới

| Số | Nguồn | Khớp với |
|---|---|---|
| Doanh số, Doanh thu, Công nợ | `cardMoney`, `paidOf` | Báo cáo Sales |
| Thực thu | `cashOf` | Báo cáo, Báo cáo Sales |
| Hoa hồng Sales | `salesCommission` trên `cardCash` | Báo cáo Sales |
| Công Master | `tourCommission`, tour có Master, không quá hôm nay | Báo cáo Master |
| Hoa hồng giới thiệu | 5% `cardCash` của khách được giới thiệu, làm tròn theo từng người | Người giới thiệu (cộng dồn) |
| Quảng cáo | `fetchFbAdsDaily`, đổi sang Rupiah | Báo cáo, Marketing |

Chỉ dữ liệu CRM (`sheet_ref` null), như Báo cáo Sales.

## Quyết định

- **Cọc là một dòng riêng** trong bảng phương thức: sổ cọc không ghi khách trả bằng gì.
- **Chi phí là số phát sinh trong kỳ**, không phải ngày trả tiền. CRM không ghi ngày trả lương, hoa hồng.
- **Hoa hồng Telesales không cộng**: bậc tính theo tỉ lệ cả tháng, cắt theo kỳ bất kỳ ra số sai. Dòng này dẫn sang Hiệu suất cá nhân.
- **Ô "Sau quảng cáo, hoa hồng"**, không gọi là lợi nhuận: còn thiếu lương, mặt bằng, vật tư.
- **Facebook lỗi** thì Quảng cáo và ô còn lại hiện "—", không coi là 0.
- **Công nợ hiện tại, Cọc chưa dùng** là số dư tới nay, không theo kỳ nên không so kỳ trước.
- **Chỉ quản trị viên**: trang có công Master và hoa hồng của mọi người.
