# Sinh file SQL seed tài liệu hướng dẫn từ *.md -> JSON Tiptap.
# Dùng: python tools/make_seed.py [master]  (chạy trong docs/user-guide)
#   mặc định -> supabase/migrations/20261204150100_seed_user_guides.sql (Telesales, Sales)
#   master   -> supabase/migrations/20261205120000_seed_master_guide.sql (Master, có PDF)
#   master-id -> supabase/migrations/20261210120000_seed_master_guide_id.sql (Master tiếng Indonesia, có PDF)
#   leave    -> supabase/migrations/20261210150000_seed_leave_guide.sql (Nghỉ phép & duyệt đơn, không video, mọi bộ phận)
import json
import pathlib
import sys

from md2tiptap import convert

ROOT = pathlib.Path(__file__).resolve().parents[3]
# (tiêu đề, file .md, video, pdf, bộ phận)
GUIDES = [
    ("Panduan Pengguna Telesales", "telesales-guide.id.md", "guides/LAVIAN-CRM-Telesales-Guide.id.mp4", None,
     "telesales,telesales_leader"),
    ("Panduan Pengguna Sales", "sales-guide.id.md", "guides/LAVIAN-CRM-Sales-Guide.id.mp4", None, "sales,sales_leader"),
]
OUT = "20261204150100_seed_user_guides.sql"
HEAD = """-- Seed: 2 tài liệu hướng dẫn dùng CRM (video + tài liệu) cho Telesales và Sales — danh mục Đào tạo.
--
-- Thứ tự: SAU 20261204150000_document_video.sql (cần cột documents.video_path).
-- Video: upload 2 file MP4 vào bucket `documents`, thư mục `guides/` (Supabase → Storage), đúng tên ở video_path bên dưới:
--   docs/user-guide/LAVIAN-CRM-Telesales-Guide.id.mp4, docs/user-guide/LAVIAN-CRM-Sales-Guide.id.mp4
-- Chạy lại an toàn: đã có tài liệu cùng tiêu đề thì cập nhật nội dung / video / bộ phận, không tạo bản trùng.
-- File này sinh tự động từ docs/user-guide/*.id.md bằng docs/user-guide/tools/make_seed.py — sửa nguồn .md rồi chạy lại script.

begin;
"""
if sys.argv[1:] == ["master"]:
    GUIDES = [("Hướng dẫn sử dụng cho Master", "master-guide.vi.md", "guides/LAVIAN-CRM-Master-Guide.vi.mp4",
               "guides/LAVIAN-CRM-Master-Guide.vi.pdf", "technician,technician_leader")]
    OUT = "20261205120000_seed_master_guide.sql"
    HEAD = """-- Seed: tài liệu "Hướng dẫn sử dụng cho Master" (video + PDF + nội dung) — danh mục Đào tạo, bộ phận Master.
--
-- Thứ tự: SAU 20261204150000_document_video.sql (cần cột documents.video_path).
-- File: upload vào bucket `documents`, thư mục `guides/` (Supabase → Storage), đúng tên ở video_path / pdf_path:
--   docs/user-guide/LAVIAN-CRM-Master-Guide.vi.mp4, LAVIAN-CRM-Master-Guide.vi.pdf (bản in bỏ 2 phụ lục quay video)
-- Chạy lại an toàn: đã có tài liệu cùng tiêu đề thì cập nhật, không tạo bản trùng.
-- File này sinh tự động từ docs/user-guide/master-guide.vi.md bằng docs/user-guide/tools/make_seed.py master.

begin;
"""
elif sys.argv[1:] == ["master-id"]:
    GUIDES = [("Panduan Pengguna Master", "master-guide.id.md", "guides/LAVIAN-CRM-Master-Guide.id.mp4",
               "guides/LAVIAN-CRM-Master-Guide.id.pdf", "technician,technician_leader")]
    OUT = "20261210120000_seed_master_guide_id.sql"
    HEAD = """-- Seed: tài liệu "Panduan Pengguna Master" (bản tiếng Indonesia: video + PDF + nội dung) — danh mục Đào tạo, bộ phận Master.
--
-- Thứ tự: SAU 20261204150000_document_video.sql (cần cột documents.video_path). Độc lập với bản tiếng Việt (20261205120000).
-- File: upload vào bucket `documents`, thư mục `guides/` (Supabase → Storage), đúng tên ở video_path / pdf_path:
--   docs/user-guide/LAVIAN-CRM-Master-Guide.id.mp4, LAVIAN-CRM-Master-Guide.id.pdf (bản in bỏ 2 phụ lục quay video)
-- Chạy lại an toàn: đã có tài liệu cùng tiêu đề thì cập nhật, không tạo bản trùng.
-- File này sinh tự động từ docs/user-guide/master-guide.id.md bằng docs/user-guide/tools/make_seed.py master-id.

begin;
"""
elif sys.argv[1:] == ["leave"]:
    GUIDES = [("Hướng dẫn Nghỉ phép & Duyệt đơn nghỉ", "leave-guide.vi.md", None, None, "")]
    OUT = "20261210150000_seed_leave_guide.sql"
    HEAD = """-- Seed: tài liệu "Hướng dẫn Nghỉ phép & Duyệt đơn nghỉ" (chỉ nội dung, không video/PDF) — danh mục Đào tạo, mọi bộ phận.
--
-- Thứ tự: SAU 20261204150000_document_video.sql (cần cột documents.video_path) và 20261208100000_leave_requests.sql.
-- Chạy lại an toàn: đã có tài liệu cùng tiêu đề thì cập nhật, không tạo bản trùng.
-- File này sinh tự động từ docs/user-guide/leave-guide.vi.md bằng docs/user-guide/tools/make_seed.py leave.

begin;
"""

# Bản dịch (chỉ tài liệu không video — openspec `document-i18n`): (cột tiêu đề, tiêu đề, cột nội dung, file .md)
TRANSLATIONS = {}
if sys.argv[1:] == ["leave"]:
    TRANSLATIONS = {"Hướng dẫn Nghỉ phép & Duyệt đơn nghỉ": [
        ("title_en", "Leave & Leave Approval Guide", "content_en", "leave-guide.en.md"),
        ("title_id", "Panduan Cuti & Persetujuan Cuti", "content_id", "leave-guide.id.md"),
    ]}
    HEAD = HEAD.replace("(cần cột documents.video_path)", "(cần cột documents.video_path), 20261210160000_document_i18n.sql")


def tiptap(md):
    out = json.dumps({"type": "doc", "content": convert((ROOT / "docs/user-guide" / md).read_text("utf-8"))},
                     ensure_ascii=False)
    assert "$doc$" not in out
    return out


parts = [HEAD]
for title, md, video, pdf, depts in GUIDES:
    content = tiptap(md)
    video_sql = f"'{video}'" if video else "null"
    pdf_set, pdf_col, pdf_val = (f", pdf_path = '{pdf}'", ", pdf_path", f", '{pdf}'") if pdf else ("", "", "")
    parts.append(f"""
-- {title}
update public.documents
set content = $doc${content}$doc$::jsonb, video_path = {video_sql}{pdf_set}, departments = '{{{depts}}}', category = 'training'
where title = '{title}';

insert into public.documents (title, category, content, video_path{pdf_col}, departments, created_by)
select '{title}', 'training', $doc${content}$doc$::jsonb, {video_sql}{pdf_val}, '{{{depts}}}',
       (select id from public.profiles where role = 'admin' and status = 'active' order by created_at limit 1)
where not exists (select 1 from public.documents where title = '{title}');
""")
    for tcol, ttitle, ccol, tmd in TRANSLATIONS.get(title, []):
        parts.append(f"""
update public.documents set {tcol} = '{ttitle}', {ccol} = $doc${tiptap(tmd)}$doc$::jsonb where title = '{title}';
""")
parts.append("\ncommit;\n")
out = ROOT / "supabase/migrations" / OUT
out.write_text("".join(parts), "utf-8")
print(out, out.stat().st_size, "bytes")
