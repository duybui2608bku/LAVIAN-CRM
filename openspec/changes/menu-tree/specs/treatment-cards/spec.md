## MODIFIED Requirements

### Requirement: Menu sidebar phẳng
Sidebar desktop mở rộng SHALL hiện trang được phép dạng cây cha–con luôn sổ: con thụt vào dưới cha, nối bằng nét chữ L
(`├` cho con giữa, `└` cho con cuối). Sidebar thu gọn hiện danh sách icon phẳng.

#### Scenario: Thẻ liệu trình là con của Quản lý bán hàng
- **WHEN** user có `appointments.view` và `cards.view` mở app trên desktop
- **THEN** dưới "Quản lý bán hàng" có "Thẻ liệu trình" thụt vào với nét nối, không phải bấm mở

#### Scenario: Không có quyền mục cha
- **WHEN** user có `tour.view` nhưng không có `appointments.view`
- **THEN** "Quản lý bán hàng" vẫn hiện làm cha, bấm vào mở trang con đầu tiên được phép (Tour)
