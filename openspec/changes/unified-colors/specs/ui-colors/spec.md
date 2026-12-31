## ADDED Requirements

### Requirement: Bảng màu chung
Biểu đồ, nhóm cột và biểu tượng số liệu SHALL chỉ dùng tím, cam, hồng và sắc nhạt của chúng. Xanh lá và đỏ SHALL chỉ mang nghĩa tốt và xấu.

#### Scenario: Bảng Telesales dưới biểu đồ Theo ngày
- **WHEN** quản trị viên mở trang Báo cáo
- **THEN** cột của biểu đồ dùng 3 màu tím, cam, hồng; hàng tiêu đề bảng nền xám, không tô màu theo nhóm cột

#### Scenario: Biểu đồ có hơn 3 mục
- **WHEN** biểu đồ tròn có 4 mục trở lên
- **THEN** từ mục thứ 4 dùng sắc nhạt của tím, cam, hồng
