# Proposal: payment-wait-for-photos

## Why

Sales báo khoản thu "tự lưu" khi chưa kịp tải ảnh hoá đơn. Ô Thu tiền trong drawer thẻ là `<form>`: gõ xong số tiền bấm Enter
(hoặc "Go" trên bàn phím điện thoại) là lưu ngay, với cách thu mặc định Tiền mặt và không ảnh. Nút Thu tiền cũng không khoá khi ảnh
đang tải: bấm lúc đó thì khoản thu lưu thiếu ảnh, còn ảnh tải xong lại rơi vào khoản thu kế tiếp.
Khoản thu đã lưu không thêm ảnh được. DB thật 14/12/2026: 58/90 khoản thu nhập tay trong CRM không có ảnh (không tách được bao nhiêu do lỗi này).

Ô ảnh chuyển khoản cọc (form lead, form khách) cũng lưu được khi ảnh đang tải → mất ảnh.

## What Changes

- Ô Thu tiền: bỏ Enter để lưu (đã thêm ở ce52a1b), chỉ lưu khi bấm nút Thu tiền.
- Nút lưu quay vòng và không bấm được khi ảnh đang tải: Thu tiền, form lead (Gửi / Cập nhật), form khách (Lưu).

## Không làm

- Không bắt buộc có ảnh mới được thu tiền.
- Không thêm chức năng bổ sung ảnh cho khoản thu đã lưu.
- Không đổi DB, server action.

## Impact

- `components/cards/card-drawer.tsx`, `components/tour/photo-field.tsx`, `components/common/image-upload.tsx`
- `components/lead-form/lead-form.tsx`, `components/customers/customer-dialog.tsx`
- Spec nền: `treatment-cards` (Thu tiền), `customers-lead-form` (Ảnh khách riêng tư giữ nguyên, thêm mục mới)
