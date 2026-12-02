-- Master bán thêm DV (upsale) từ trang Tour — openspec `tour-master-upsell`.
-- Chạy SAU 20261202120000_card_item_upsale.sql (cột is_upsale). Chạy lại an toàn.
--
-- Quyền mới `tour.upsell`: đọc thẻ liệu trình + thêm DV upsale vào thẻ còn hiệu lực.
-- KHÔNG mở: khoản thu (treatment_card_payments), sửa / xoá / hoàn DV, hoàn / huỷ thẻ — vẫn cần cards.edit / admin.

-- 1) Gán quyền cho bộ phận Master (technician).
update public.department_permissions
set permissions = array_append(permissions, 'tour.upsell')
where department = 'technician' and not ('tour.upsell' = any(permissions));

-- 2) Đọc thẻ (mở drawer thẻ từ tour). Khoản thu vẫn chỉ cards.* / reports.view đọc được.
drop policy if exists treatment_cards_read on public.treatment_cards;
create policy treatment_cards_read on public.treatment_cards for select to authenticated
  using ((select public.has_permission('cards.view', 'cards.edit', 'cards.delete', 'reports.view', 'tour.upsell')));

-- 3) Thêm DV upsale: chỉ insert, đúng người bán, không kèm cột hoàn.
--    Trigger treatment_card_items_group_guard vẫn chặn thẻ huỷ / hoàn, trùng nhóm, lẫn vùng mày / môi.
drop policy if exists treatment_card_items_upsell on public.treatment_card_items;
create policy treatment_card_items_upsell on public.treatment_card_items for insert to authenticated
  with check (
    (select public.has_permission('tour.upsell'))
    and is_upsale
    and created_by = (select auth.uid())
    and refunded_at is null
    and refund_amount is null
  );
