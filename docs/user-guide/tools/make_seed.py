# Sinh file SQL seed 2 tài liệu hướng dẫn (Telesales, Sales) từ *.id.md -> JSON Tiptap.
# Dùng: python tools/make_seed.py  (chạy trong docs/user-guide)  -> ghi supabase/migrations/20261204150100_seed_user_guides.sql
import json
import pathlib

from md2tiptap import convert

ROOT = pathlib.Path(__file__).resolve().parents[3]
GUIDES = [
    ("Panduan Pengguna Telesales", "telesales-guide.id.md", "guides/LAVIAN-CRM-Telesales-Guide.id.mp4",
     "telesales,telesales_leader"),
    ("Panduan Pengguna Sales", "sales-guide.id.md", "guides/LAVIAN-CRM-Sales-Guide.id.mp4", "sales,sales_leader"),
]

parts = ["""-- Seed: 2 tài liệu hướng dẫn dùng CRM (video + tài liệu) cho Telesales và Sales — danh mục Đào tạo.
--
-- Thứ tự: SAU 20261204150000_document_video.sql (cần cột documents.video_path).
-- Video: upload 2 file MP4 vào bucket `documents`, thư mục `guides/` (Supabase → Storage), đúng tên ở video_path bên dưới:
--   docs/user-guide/LAVIAN-CRM-Telesales-Guide.id.mp4, docs/user-guide/LAVIAN-CRM-Sales-Guide.id.mp4
-- Chạy lại an toàn: đã có tài liệu cùng tiêu đề thì cập nhật nội dung / video / bộ phận, không tạo bản trùng.
-- File này sinh tự động từ docs/user-guide/*.id.md bằng docs/user-guide/tools/make_seed.py — sửa nguồn .md rồi chạy lại script.

begin;
"""]
for title, md, video, depts in GUIDES:
    content = json.dumps({"type": "doc", "content": convert((ROOT / "docs/user-guide" / md).read_text("utf-8"))},
                         ensure_ascii=False)
    assert "$doc$" not in content
    parts.append(f"""
-- {title}
update public.documents
set content = $doc${content}$doc$::jsonb, video_path = '{video}', departments = '{{{depts}}}', category = 'training'
where title = '{title}';

insert into public.documents (title, category, content, video_path, departments, created_by)
select '{title}', 'training', $doc${content}$doc$::jsonb, '{video}', '{{{depts}}}',
       (select id from public.profiles where role = 'admin' and status = 'active' order by created_at limit 1)
where not exists (select 1 from public.documents where title = '{title}');
""")
parts.append("\ncommit;\n")
out = ROOT / "supabase/migrations/20261204150100_seed_user_guides.sql"
out.write_text("".join(parts), "utf-8")
print(out, out.stat().st_size, "bytes")
