import type { JSONContent } from "@tiptap/react";

import type { DocumentCategory } from "@/lib/document-categories";
import type { UserDepartment } from "@/types/user";

type Author = { user_name: string; avatar_url: string | null } | null;

/** Bản dịch tiêu đề / nội dung (null = chưa dịch → hiện bản tiếng Việt ở `title` / `content`). */
export interface DocumentTranslations {
  title_en: string | null;
  title_id: string | null;
  content_en: JSONContent | null;
  content_id: JSONContent | null;
}

/** Cột chọn kèm để dịch tiêu đề (không kéo nội dung). */
export const DOCUMENT_TITLES = "title_en, title_id";

/** Mục tài liệu trong cây cột trái trang xem (danh mục → bộ phận → tài liệu). */
export type NavDocument = Pick<DocumentListItem, "id" | "title" | "category" | "departments" | "video_path">;

/** Dòng danh sách `/documents` (kèm số like/bình luận). */
export interface DocumentListItem {
  id: string;
  title: string;
  category: DocumentCategory;
  pdf_path: string | null;
  video_path: string | null;
  departments: UserDepartment[]; // rỗng = mọi bộ phận
  created_at: string;
  author: Author;
  likes: { count: number }[];
  comments: { count: number }[];
}

/** Tài liệu đầy đủ (trang xem / sửa). */
export interface DocumentRecord extends DocumentTranslations {
  id: string;
  title: string;
  category: DocumentCategory;
  content: JSONContent | null; // JSON Tiptap
  pdf_path: string | null; // object name trong bucket private `documents`
  video_path: string | null; // MP4 trong cùng bucket
  departments: UserDepartment[];
  created_at: string;
  updated_at: string;
  author: Author;
}

export interface DocumentComment {
  id: string;
  user_id: string;
  parent_id: string | null; // null = bình luận gốc; có = trả lời (chỉ 1 cấp)
  body: string;
  created_at: string;
  author: Author;
}

export interface DocumentInput extends DocumentTranslations {
  title: string;
  category: DocumentCategory;
  content: JSONContent | null;
  pdf_path: string | null;
  video_path: string | null;
  departments: UserDepartment[];
}

export const DOCUMENTS_BUCKET = "documents";

// Phải chỉ rõ khoá ngoại: document_likes nối documents ↔ profiles nên PostgREST còn thấy quan hệ
// nhiều–nhiều → `profiles(...)` trơn bị lỗi PGRST201 (mơ hồ).
export const DOCUMENT_AUTHOR = "author:profiles!documents_created_by_fkey(user_name, avatar_url)";
export const COMMENT_AUTHOR = "author:profiles!document_comments_user_id_fkey(user_name, avatar_url)";
