import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";

import { COMMENTS_COOKIE, DocumentView } from "@/components/documents/document-view";
import { getCurrentProfile } from "@/lib/auth";
import { localizeDoc } from "@/lib/document-categories";
import { createClient } from "@/lib/supabase/server";
import {
  COMMENT_AUTHOR,
  DOCUMENT_AUTHOR,
  DOCUMENT_TITLES,
  DOCUMENTS_BUCKET,
  type DocumentComment,
  type DocumentRecord,
  type NavDocument,
} from "@/types/document";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [profile, supabase, cookieStore, locale] = await Promise.all([getCurrentProfile(), createClient(), cookies(), getLocale()]);
  if (!profile) notFound();

  // RLS: tài liệu khác bộ phận → không có dòng → 404 (id sai định dạng cũng vậy).
  const { data, error } = await supabase
    .from("documents")
    .select(`id, title, category, content, pdf_path, video_path, departments, created_at, updated_at, ${DOCUMENT_TITLES}, content_en, content_id, ${DOCUMENT_AUTHOR}`)
    .eq("id", id)
    .maybeSingle();
  // Lỗi truy vấn thật (trừ id sai định dạng 22P02) → trang lỗi.
  if (error && error.code !== "22P02") throw error;
  if (!data) notFound();
  const doc = localizeDoc(data as unknown as DocumentRecord, locale);

  const files = supabase.storage.from(DOCUMENTS_BUCKET);
  const [comments, likes, mine, pdf, video, tree] = await Promise.all([
    supabase
      .from("document_comments")
      .select(`id, user_id, parent_id, body, created_at, ${COMMENT_AUTHOR}`)
      .eq("document_id", id)
      .order("created_at", { ascending: true }),
    supabase.from("document_likes").select("user_id", { count: "exact", head: true }).eq("document_id", id),
    supabase.from("document_likes").select("user_id").eq("document_id", id).eq("user_id", profile.id).maybeSingle(),
    // Link ký 1 giờ — bucket private, policy storage chỉ cho người xem được tài liệu.
    doc.pdf_path ? files.createSignedUrl(doc.pdf_path, 3600) : null,
    // Video tải theo từng đoạn (Range) suốt lúc xem → ký 6 giờ để xem dở / tua lại không bị hết hạn.
    doc.video_path ? files.createSignedUrl(doc.video_path, 6 * 3600) : null,
    // Cây tài liệu cột trái. RLS (can_view_document) chỉ trả tài liệu thuộc bộ phận của user.
    supabase.from("documents").select(`id, title, category, departments, video_path, ${DOCUMENT_TITLES}`),
  ]);

  const failed = comments.error ?? likes.error ?? mine.error ?? tree.error;
  if (failed) throw new Error(failed.message);

  return (
    <DocumentView
      doc={doc}
      tree={((tree.data ?? []) as NavDocument[]).map((d) => localizeDoc(d, locale)).sort((a, b) => a.title.localeCompare(b.title))}
      commentsHidden={cookieStore.get(COMMENTS_COOKIE)?.value === "hidden"}
      comments={(comments.data as unknown as DocumentComment[]) ?? []}
      likeCount={likes.count ?? 0}
      liked={!!mine.data}
      pdfUrl={pdf?.data?.signedUrl ?? null}
      videoUrl={video?.data?.signedUrl ?? null}
      currentUser={{ id: profile.id, user_name: profile.user_name || profile.email, avatar_url: profile.avatar_url }}
      isAdmin={profile.role === "admin"}
    />
  );
}
