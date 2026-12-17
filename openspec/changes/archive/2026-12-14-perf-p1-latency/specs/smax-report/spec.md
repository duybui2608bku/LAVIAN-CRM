# smax-report

## ADDED Requirements

### Requirement: Cache ngắn hội thoại SMAX
Báo cáo SMAX và Marketing SHALL dùng chung kết quả tải hội thoại SMAX cùng khoảng ngày trong 2 phút. Nút Làm mới ở Báo cáo SMAX SHALL luôn tải mới từ SMAX.

#### Scenario: Mở Marketing sau Báo cáo SMAX
- **WHEN** vừa xem Báo cáo SMAX 1–7/12 rồi mở Marketing 1–7/12 trong 2 phút
- **THEN** không gọi lại SMAX cho danh sách hội thoại

#### Scenario: Bấm Làm mới
- **WHEN** bấm Làm mới ở Báo cáo SMAX
- **THEN** tải lại hội thoại từ SMAX, cache nhận kết quả mới
