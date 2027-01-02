## Sổ cọc

`customers.deposit_amount` chỉ là số tổng. Trigger trên `customers` ghi phần chênh vào `customer_deposits`, nên form khách, lead-form và mọi chỗ sửa cọc đều vào sổ mà không phải sửa từng nơi. Sửa giảm = dòng âm vào ngày sửa, không viết lại kỳ đã qua. Ngày nhận = lúc lưu, giống khoản thu ở thẻ (`paid_at`).

## Ngày của cọc cũ

Nhật ký `card_audit` ghi mọi lần SỬA cọc từ 13/12/2026 (37 / 180 khách có cọc). Thứ tự lấy ngày:
1. Lần đổi có trong nhật ký: đúng ngày đó.
2. Số cọc có sẵn trước lần đổi đầu tiên, khách tạo sau khi có nhật ký: ngày tạo khách (nhập cùng lúc tạo, đúng ngày).
3. Còn lại là ước tính (`estimated`): ngày đặt lịch hẹn đầu tiên hoặc ngày bán thẻ đầu tiên có trừ cọc, lấy ngày sớm hơn; không có thì ngày tạo khách.

## Hoa hồng không đổi

`cardCash` (cọc tính ngày bán thẻ) giữ nguyên làm nền hoa hồng. `receivedCash` thay phần cọc đó bằng sổ cọc để ra Thực thu. View `assistant.money` giữ nguyên, Thực thu đọc view mới `assistant.cash`.

## Cọc tính cho Sales nào

Sales của thẻ đầu tiên đã trừ cọc của khách. Chưa trừ vào thẻ nào thì là "Chưa gán": có trong dòng Tổng, không vào riêng ai.

## Bộ lọc khác ở Quản lý bán hàng

Thực thu theo ngày, khách đang chọn và ô tìm kiếm. Không theo Trạng thái và Xác nhận lịch: đó là của lịch hẹn, tiền trả nợ hay cọc không thuộc lịch nào.

## Giới hạn

Khách đã xoá thì cọc không tính. Dùng tiếp thẻ sheet cũ (đang tắt) giảm cọc vào ngày chuyển, tổng đúng nhưng lệch ngày.
