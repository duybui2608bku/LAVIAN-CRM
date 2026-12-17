## 0. Chốt với sếp

- [ ] 0.1 Duyệt quy tắc người bán và ngày tính công (2 câu hỏi ở design)
- [ ] 0.2 Bảng so sánh hoa hồng tháng 11–12 theo cách cũ / mới

## 1. DB

- [ ] 1.1 `period_lock` (1 dòng: `locked_through`, `locked_by`, `locked_at`) + RLS đọc cho người có quyền báo cáo, ghi cho admin; nhật ký đặt / lùi
- [ ] 1.2 `is_locked(date)` + trigger trên khoản thu, thẻ, tour, `sales_id` của lịch (bỏ qua dòng sheet)
- [ ] 1.3 `tours.commission_amount`, `commission_on`; đặt khi xác nhận, xoá khi bỏ xác nhận
- [ ] 1.4 Thử trong transaction rollback mọi kịch bản ở spec, bằng cả admin và Sales

## 2. Server + lib

- [ ] 2.1 `salesCommission` gộp theo id, dòng "Chưa có người bán" (+ test trùng tên, admin nhập hộ)
- [ ] 2.2 `tour-data.ts` dùng công đã lưu, tách tạm tính (+ test khớp công thức SQL)

## 3. UI

- [ ] 3.1 Báo cáo: nút Chốt sổ + danh sách việc còn treo, nhãn "Đã chốt đến …"
- [ ] 3.2 Excel + phiếu tour theo số đã lưu; thông báo lỗi khi đụng kỳ đã chốt; i18n vi / en / id

## 4. Kiểm chứng

- [ ] 4.1 tsc + eslint + test; `supabase/checks/money.sql`
- [ ] 4.2 Chốt thử tháng 11 rồi lùi lại; số trước và sau bằng nhau
