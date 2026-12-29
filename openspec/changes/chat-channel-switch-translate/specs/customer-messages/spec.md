# customer-messages

## ADDED Requirements

### Requirement: Chuyển kênh trong cửa sổ Tin nhắn
Cửa sổ Tin nhắn SHALL hiện nút chuyển kênh khi khách có tin ở từ 2 hội thoại WA / IG trở lên (hội thoại đang gắn và hội thoại cùng SĐT). Mặc định là hội thoại đang gắn.

#### Scenario: Khách nhắn cả IG và WA
- **WHEN** mở tin nhắn của khách gắn với IG, SĐT đó cũng đã nhắn WA
- **THEN** có nút `IG` và `WA-xxxx`; chọn WA thì hiện tin WA và "Mở trong SMAX" mở hội thoại WA

#### Scenario: Khách chỉ có một kênh
- **WHEN** các kênh khác không có tin
- **THEN** không hiện nút chuyển kênh

### Requirement: Dịch hội thoại sang tiếng Việt
Khi giao diện là tiếng Việt, cửa sổ Tin nhắn SHALL có nút dịch hội thoại đang xem sang tiếng Việt, sát nghĩa từng tin, và nút xem lại bản gốc. AI SHALL chỉ chạy khi người dùng bấm. SĐT, email, link SHALL NOT gửi cho AI.

#### Scenario: Dịch rồi xem bản gốc
- **WHEN** bấm Dịch tiếng Việt
- **THEN** mỗi tin hiện bản dịch, giữ nguyên số điện thoại, giá, ngày giờ; bấm Xem bản gốc thì hiện lại tin gốc

#### Scenario: AI lỗi
- **WHEN** AI không trả lời
- **THEN** báo lỗi và vẫn hiện tin gốc
