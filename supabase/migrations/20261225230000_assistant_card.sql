-- Trợ lý CRM (openspec/changes/assistant-ads-card): lưu thẻ kết quả quảng cáo để tải lại trang vẫn thấy.
-- Phụ thuộc: assistant_messages (20261224150000). Chạy trước hay sau khi đưa bản app lên đều được. Chạy lại an toàn.

alter table public.assistant_messages add column if not exists card jsonb; -- null = câu trả lời chỉ có chữ
