## Decisions

1. **AI viết SQL, không làm bộ chỉ số cố định.** Câu hỏi của chủ dự án rất đa dạng; danh sách chỉ số có sẵn sẽ thiếu liên tục.
2. **AI chỉ thấy view, không thấy bảng gốc.** Luật dễ sai (bỏ thẻ huỷ, dữ liệu sheet, Sales của thẻ, hoàn tiền, UTC+7, hoá đơn chỉ ở tour đầu) nằm trong view, khớp `lib/cards.ts`, `lib/reports.ts`, `lib/sales-report.ts`, `lib/tours.ts`. **Đổi công thức ở các file đó thì sửa cả view.**
3. **Chặn ở DB, không trông vào AI.** `assistant_query` kiểm `is_admin()` theo phiên đăng nhập, chạy bằng quyền role `assistant_reader` (chỉ SELECT được view trong schema `assistant`), giao dịch chỉ đọc, tối đa 101 dòng, hết giờ 8 giây. Bẻ lệnh AI kiểu gì cũng không ghi được và không đọc được bảng khác.
4. **AI không thấy kết quả.** Nó viết câu có chỗ trống `{cột}`, mã điền số. Không bịa hay chép nhầm số được, chỉ gọi AI 1 lần (2-4 giây). Đổi lại AI không nhận xét được về con số, và câu trả lời cũ trong lịch sử hội thoại (có số, tên nhân viên) vẫn được gửi kèm câu hỏi sau như trước nay.
5. **Đơn vị theo tên cột:** `_idr` → Rupiah, tiếng Việt kèm VND theo `IDR_TO_VND`; `_pct` → phần trăm; cột mã (`visit_status`…) → nhãn trên màn hình.
6. **SQL lỗi thì gửi lỗi cho model dự phòng viết lại 1 lần**, vẫn lỗi thì báo chưa có thông tin và ghi log câu SQL.
7. **Không đưa tên, SĐT khách vào view.** Hỏi khách nào thì trả mã thẻ, tra ở Quản lý bán hàng.

## Risks / Trade-offs

- AI hiểu sai câu hỏi thì số đúng nhưng của câu hỏi khác. Vì vậy câu trả lời luôn nói rõ kỳ và cách tính.
- Thẻ và tiền thu chỉ có trên CRM từ 03/12/2026; hỏi kỳ trước đó trợ lý nói rõ. Bật lại dữ liệu sheet thì phải sửa view và prompt.
