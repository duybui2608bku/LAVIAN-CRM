## Why

Tài liệu của dự án không còn cho biết hệ thống đang chạy theo luật nào. Đo 12/12/2026:

- `openspec/changes/` có gần 150 change đang mở: **64** change đã đánh dấu xong hết nhưng chưa lưu trữ, phần lớn còn lại chỉ thiếu ô "xem trên trình duyệt". `openspec/specs/` chỉ có 1 spec (`money-audit`).
- 6 change không bao giờ làm tiếp: 5 bộ API thống kê và `add-technician-upsales`.
- `memory-bank/README.md` dài **2.717 dòng** nhưng quy định phải đọc đầu mỗi phiên. Phần tổng quan còn câu sai: dựng bằng shadcn, SĐT không unique, mọi người dùng toàn quyền khách hàng.
- Hậu quả đã thấy: cùng một luật được quyết định rồi đổi lại vài lần (thẻ theo vùng: 30/11, 02/12, 11/12), và lần rà soát này phải đọc mã để biết luật đang áp dụng.

## What Changes

- **6 spec nền** mô tả luật đang chạy: `treatment-cards`, `tour-roadmap-commission`, `customers-lead-form`, `appointments-status`, `permissions-matrix`, `kpi-definitions`. Viết theo mã và DB hiện tại, không chép từ change cũ.
- Lưu trữ change đã xong; xoá 6 change bỏ dở; việc thật còn dở gom vào 1 danh sách ngắn.
- `memory-bank/README.md` dưới 300 dòng: tổng quan đúng hiện trạng, quyết định còn hiệu lực, 10 phiên gần nhất. Phiên cũ dời sang `memory-bank/archive/YYYY-MM.md`, không bỏ nội dung.
- `openspec/config.yaml` ghi bối cảnh dự án, để đề xuất sau không phải dò lại.
- `CLAUDE.md`: thêm 1 dòng "xong thì lưu trữ change và cập nhật spec nền".

**Không làm:** viết tài liệu cho từng file mã; dịch tài liệu; bắt viết spec cho sửa nhỏ.

## Capabilities

### New Capabilities
- `docs-spec-baseline`: luật nghiệp vụ hiện hành nằm ở một chỗ, đọc được trong vài phút.

### Modified Capabilities

## Impact

- Chỉ tài liệu: `openspec/**`, `memory-bank/**`, `CLAUDE.md`. Không đụng mã và DB.
- Làm **sau cùng**: spec nền phải phản ánh kết quả của các đợt trước.
