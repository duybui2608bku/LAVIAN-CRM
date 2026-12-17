## 1. DB
- [x] 1.1 Migration: `service_detail` NOT NULL + check bỏ nhánh null

## 2. Code
- [x] 2.1 `tourPatchSchema` bỏ `kind`; `updateTour` bỏ nhánh Loại
- [x] 2.2 `confirmTour` bỏ điều kiện `service_detail`; message `confirmMissing` chỉ còn Master
- [x] 2.3 Drawer tour: bỏ Select Loại, hiện Loại chỉ-xem cạnh dịch vụ
- [x] 2.4 Trang Tour: bỏ "Chưa chọn loại"

## 3. Kiểm tra
- [x] 3.1 `tsc --noEmit` + test
