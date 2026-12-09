# Proposal: hide-sheet-notes-when-off

## Why

Tắt "Hiện dữ liệu sheet cũ" nhưng Sales Management vẫn hiện ghi chú "[Sheet] Có lịch sử trên sheet cũ…" dưới tên khách (ghi chú Telesales script nhập sheet ghi vào `customers.notes`, `by = "Sheet"`). Công tắc chỉ lọc bản ghi có `sheet_ref`.

## What Changes

- Khi công tắc **tắt**, dòng ghi chú Telesales dưới tên khách ở Sales Management (bảng + thẻ điện thoại) bỏ qua ghi chú `by = "Sheet"`: hiện ghi chú thật gần nhất hoặc để trống; số "(+N)" và tooltip cũng không tính ghi chú sheet.
- Drawer ghi chú khách và hồ sơ 360° vẫn hiện đủ. Không đổi DB.

## Impact

- `lib/sheet-data.ts` (`withoutSheetNotes`), `components/appointments/{appointments-manager,appointment-board}.tsx`
