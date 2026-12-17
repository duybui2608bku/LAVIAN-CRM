## ADDED Requirements

### Requirement: Luật hiện hành có một nơi tra cứu
Mỗi mảng nghiệp vụ chính (thẻ, tour và công, khách và lead-form, trạng thái lịch, quyền, chỉ số báo cáo) SHALL có một spec trong `openspec/specs/` khớp với mã và DB đang chạy.

#### Scenario: Tra luật bán thẻ nhiều vùng
- **WHEN** người làm cần biết một thẻ có được gồm nhiều vùng không
- **THEN** câu trả lời có trong spec `treatment-cards`, không phải đọc các change cũ

### Requirement: Change đang mở là việc đang làm
`openspec/changes/` SHALL chỉ chứa change chưa xong. Change đã lên production SHALL được lưu trữ. Change bỏ dở SHALL được xoá kèm lý do trong memory bank.

#### Scenario: Liệt kê việc đang mở
- **WHEN** chạy `openspec list`
- **THEN** danh sách chỉ gồm việc chưa làm xong

### Requirement: Memory bank đọc được đầu phiên
`memory-bank/README.md` SHALL dưới 300 dòng và SHALL không chứa thông tin trái với mã hiện tại. Nhật ký cũ SHALL được giữ nguyên nội dung trong `memory-bank/archive/`.

#### Scenario: Tìm quyết định tháng 10
- **WHEN** cần xem lại một phiên tháng 10
- **THEN** nội dung đầy đủ nằm ở `memory-bank/archive/2026-10.md`
