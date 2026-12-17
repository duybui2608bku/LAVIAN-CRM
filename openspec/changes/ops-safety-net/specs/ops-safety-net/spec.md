## ADDED Requirements

### Requirement: Mã nguồn không chứa dữ liệu khách
Repo SHALL ở chế độ private. Mã, test, tài liệu và nhật ký SHALL NOT chứa SĐT, tên hoặc hình khách thật.

#### Scenario: Quét số điện thoại
- **WHEN** lấy mọi chuỗi dạng SĐT Indonesia trong file đã track và đối chiếu bảng `customers`
- **THEN** 0 số trùng

### Requirement: Khôi phục được DB
Hệ thống SHALL có bản sao lưu DB production không cũ hơn 24 giờ, và SHALL có bản dump riêng ngay trước mỗi migration hoặc script ghi dữ liệu hàng loạt.

#### Scenario: Câu lệnh sai trên DB thật
- **WHEN** một câu UPDATE chạy nhầm làm hỏng bảng `treatment_card_payments`
- **THEN** khôi phục được bảng đó từ bản dump chụp ngay trước khi chạy

### Requirement: Sổ migration khớp repo
Mỗi file trong `supabase/migrations/` SHALL có timestamp duy nhất và đúng 1 dòng trong `supabase_migrations.schema_migrations`. File trước baseline SHALL nằm ở `supabase/migrations_archive/` và không được chạy lại.

#### Scenario: Dựng DB mới từ repo
- **WHEN** chạy lần lượt các file trong `supabase/migrations/` trên DB trống
- **THEN** danh sách bảng, hàm, policy, trigger trùng DB production

### Requirement: Kiểm tra tự động trước khi merge
Mỗi pull request SHALL chạy kiểm kiểu, eslint và toàn bộ test; lỗi SHALL hiện trên PR.

#### Scenario: PR làm hỏng công thức tiền
- **WHEN** PR sửa `cardMoney` khiến một test sai
- **THEN** CI báo đỏ trên PR

### Requirement: Đối soát tiền bằng SQL chỉ đọc
`supabase/checks/money.sql` SHALL chỉ gồm SELECT và SHALL trả 0 dòng khi dữ liệu đúng: công nợ âm, thu vượt, thẻ huỷ còn tiền, cọc trừ quá, số buổi vượt, thẻ CRM trùng thẻ sheet.

#### Scenario: Chạy trên dữ liệu đúng
- **WHEN** chạy file trên DB production
- **THEN** mỗi mục trả 0 dòng, mục nào khác 0 thì nêu id thẻ liên quan
