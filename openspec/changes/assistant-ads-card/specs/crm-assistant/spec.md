## ADDED Requirements

### Requirement: Quản trị viên hỏi về quảng cáo Facebook
Trợ lý SHALL trả số liệu quảng cáo Facebook cho quản trị viên, khớp trang Marketing cùng kỳ, kèm thẻ kết quả có nhóm chiến dịch. Người khác SHALL NOT hỏi được. Token Facebook SHALL NOT gửi cho AI, và AI SHALL NOT tự viết số quảng cáo.

#### Scenario: Hỏi hôm nay
- **WHEN** quản trị viên hỏi "nay tiêu bao nhiêu, camp nào ok"
- **THEN** trợ lý trả chi tiêu, tin nhắn hôm nay và danh sách chiến dịch Đang tốt, Nên xem lại

#### Scenario: Facebook lỗi
- **WHEN** token Facebook hết hạn
- **THEN** trợ lý nói chưa lấy được số kèm lý do, không hiện số 0

#### Scenario: Đòi tắt chiến dịch
- **WHEN** quản trị viên bảo trợ lý tắt một chiến dịch
- **THEN** trợ lý nói chỉ xem được và chỉ cách làm ở trang Marketing
