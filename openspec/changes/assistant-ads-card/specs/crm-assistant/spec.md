## ADDED Requirements

### Requirement: Quản trị viên hỏi về quảng cáo Facebook
Trợ lý SHALL trả số liệu quảng cáo Facebook cho quản trị viên, khớp trang Marketing cùng kỳ. Trợ lý SHALL chỉ trả lời điều được hỏi: hỏi chi tiêu, tin nhắn thì một câu; hỏi số khác thì thêm thẻ số liệu; chỉ khi hỏi về chiến dịch hoặc nhờ đánh giá mới nêu chiến dịch Đang tốt, Nên xem lại. Người khác SHALL NOT hỏi được. Token Facebook SHALL NOT gửi cho AI, và AI SHALL NOT tự viết số quảng cáo.

#### Scenario: Chỉ hỏi chi tiêu
- **WHEN** quản trị viên hỏi "nay quảng cáo chi bao nhiêu"
- **THEN** trợ lý trả đúng một câu có chi tiêu, tin nhắn, chi phí mỗi tin; không có thẻ, không nêu chiến dịch

#### Scenario: Hỏi cả chiến dịch
- **WHEN** quản trị viên hỏi "nay tiêu bao nhiêu, camp nào ok"
- **THEN** trợ lý trả chi tiêu, tin nhắn hôm nay và danh sách chiến dịch Đang tốt, Nên xem lại

#### Scenario: Facebook lỗi
- **WHEN** token Facebook hết hạn
- **THEN** trợ lý nói chưa lấy được số kèm lý do, không hiện số 0

#### Scenario: Đòi tắt chiến dịch
- **WHEN** quản trị viên bảo trợ lý tắt một chiến dịch
- **THEN** trợ lý nói chỉ xem được và chỉ cách làm ở trang Marketing
