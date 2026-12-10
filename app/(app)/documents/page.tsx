import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { userAgentFromString } from "next/server";
import { getLocale } from "next-intl/server";

import { DocumentsList } from "@/components/documents/documents-list";
import { getCurrentProfile } from "@/lib/auth";
import { firstInTree, localizeDoc } from "@/lib/document-categories";
import { createClient } from "@/lib/supabase/server";
import { DOCUMENT_AUTHOR, DOCUMENT_TITLES, type DocumentListItem } from "@/types/document";

// Mọi user đăng nhập vào được; RLS (can_view_document) chỉ trả tài liệu thuộc bộ phận của user.
export default async function DocumentsPage() {
  const [profile, supabase, h, locale] = await Promise.all([getCurrentProfile(), createClient(), headers(), getLocale()]);

  // Máy tính: vào thẳng tài liệu đầu cây (kiểu Lark — cây bên trái trang xem là chỗ duyệt tài liệu).
  // Điện thoại / tablet không có cây (ẩn < lg) → giữ lưới thẻ để chọn tài liệu.
  const { device } = userAgentFromString(h.get("user-agent") ?? undefined);
  if (device.type !== "mobile" && device.type !== "tablet") {
    const { data: tree, error } = await supabase
      .from("documents")
      .select("id, category, departments")
      .order("title");
    if (error) throw error;
    const first = firstInTree(tree ?? []);
    if (first) redirect(`/documents/${first.id}`);
  }

  const { data, error } = await supabase
    .from("documents")
    .select(
      `id, title, category, pdf_path, video_path, departments, created_at, ${DOCUMENT_TITLES}, ${DOCUMENT_AUTHOR}, likes:document_likes(count), comments:document_comments(count)`,
    )
    .order("created_at", { ascending: false });
  if (error) throw error; // hiện trang lỗi thay vì danh sách trống giả

  return (
    <DocumentsList
      documents={((data as unknown as DocumentListItem[]) ?? []).map((d) => localizeDoc(d, locale))}
      isAdmin={profile?.role === "admin"}
    />
  );
}
