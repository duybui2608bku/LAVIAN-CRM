# Hiệu suất cá nhân của Telesales

## Why
Telesales chưa có trang nào xem kết quả của chính mình: Báo cáo Telesales chỉ dành cho Trưởng nhóm và quản trị viên. Quản trị viên muốn soi một người thì chỉ có 1 dòng trong bảng. Chủ dự án gửi bản demo (29/12/2026) và yêu cầu lấy metric phù hợp, giao diện theo CRM, nhân viên xem chính mình, quản trị viên xem được hết.

## What Changes
- Trang mới `/customers/performance` (menu Khách hàng): 10 ô số theo demo (tỉ lệ ở dòng dưới, chữ bằng nửa số), việc cần làm ngay, biểu đồ cột Booking theo ngày, khách mới theo kênh, báo cáo lịch hẹn theo kênh, chi tiết từng ngày.
- Telesales chỉ nhận số của mình, khoá ở server. Quản trị viên và Trưởng nhóm Telesales chọn từng người hoặc cả đội; quản trị viên mở ra là cả đội, Trưởng nhóm mở ra là số của mình.
- Tên nhân viên ở bảng Hiệu suất nhân viên Telesales bấm được, mở trang này đúng người, đúng kỳ.

## Không làm (demo có, CRM chưa có dữ liệu thật)
| Mục trong demo | Lý do |
|---|---|
| Điểm KPI, xếp hạng, dự báo | Chưa có mục tiêu và trọng số được duyệt |
| Thu nhập, thưởng nóng | Chưa có luật hoa hồng Telesales |
| Thời gian phản hồi | Phải đọc từng tin của từng khách trên SMAX (tối đa 20 tin mỗi lượt), quá chậm để mở trang |
| Số cuộc gọi, tỉ lệ kết nối | Không có nguồn dữ liệu |
| Điểm tư vấn AI | Chưa có |
| Booking ảo | AI chỉ gợi ý; mới 3/370 lịch được Trưởng nhóm kết luận |
| Doanh thu, chi phí mỗi khách | Telesales không được xem tiền (spec permissions-matrix) |

## Impact
- `lib/{telesales-personal,telesales-personal-server,permissions,menu}.ts`, `app/(app)/customers/performance/*`, `app/api/telesales-channels/route.ts`, `components/reports/{telesales-personal-view,telesales-report-view}.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`. Không đổi DB.
