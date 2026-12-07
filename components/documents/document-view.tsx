"use client";

import { startTransition, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button, Empty, Input } from "antd";
import dayjs from "dayjs";
import {
  ExternalLink,
  FileText,
  Heart,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  SendHorizontal,
  Trash2,
} from "lucide-react";

import { ConfirmAction } from "@/components/common/confirm-action";
import { UserAvatar } from "@/components/common/user-avatar";
import { DocumentTree } from "@/components/documents/document-tree";
import { RichTextView } from "@/components/documents/rich-text";
import { addComment, deleteComment, deleteDocument, setLike } from "@/app/(app)/documents/actions";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { DocumentComment, DocumentRecord, NavDocument } from "@/types/document";

/** Cookie nhớ ẩn/hiện cột bình luận (page server đọc → không nháy, giữ khi chuyển tài liệu). */
export const COMMENTS_COOKIE = "doc_comments";

const when = (iso: string) => dayjs(iso).format("DD/MM/YYYY HH:mm");

type CurrentUser = { id: string; user_name: string; avatar_url: string | null };

export function DocumentView({
  doc,
  tree,
  commentsHidden,
  comments,
  likeCount,
  liked,
  pdfUrl,
  videoUrl,
  currentUser,
  isAdmin,
}: {
  doc: DocumentRecord;
  tree: readonly NavDocument[];
  commentsHidden: boolean;
  comments: DocumentComment[];
  likeCount: number;
  liked: boolean;
  pdfUrl: string | null;
  videoUrl: string | null;
  currentUser: CurrentUser;
  isAdmin: boolean;
}) {
  const t = useTranslations("documents");
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const removeDoc = async () => {
    const res = await deleteDocument(doc.id);
    if (res.error !== undefined) return toast.error(res.error);
    toast.success(t("deleted"));
    router.replace("/documents"); // máy tính → tài liệu đầu cây; điện thoại → danh sách
  };
  const [showComments, setShowComments] = useState(!commentsHidden);
  const toggleComments = () => {
    setShowComments(!showComments);
    document.cookie = `${COMMENTS_COOKIE}=${showComments ? "hidden" : "shown"}; path=/; max-age=31536000`;
  };

  // Mốc thời gian trong nội dung (link "#t=95" hoặc "#t=1:35") → tua video tới đó và phát.
  const seek = (e: React.MouseEvent) => {
    const m = (e.target as HTMLElement).closest("a")?.getAttribute("href")?.match(/^#t=(?:(\d+):)?(\d+)$/);
    const video = videoRef.current;
    if (!m || !video) return;
    e.preventDefault();
    video.currentTime = Number(m[1] ?? 0) * 60 + Number(m[2]);
    void video.play();
    video.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    // Kiểu Lark: các pane liền nhau full chiều cao màn (trừ header 56px), ngăn bằng viền, mỗi pane tự cuộn.
    // ≥ xl: cây · nội dung · bình luận (ẩn được → 2 cột). lg: bình luận nằm dưới nội dung trong cùng pane giữa.
    // < lg: bỏ cây, xếp chồng, cuộn theo trang.
    <div
      className={cn(
        // grid-rows minmax(0,1fr): 1 hàng đúng bằng chiều cao khung — không thì hàng giãn theo nội dung dài,
        // cả trang cuộn và ô viết bình luận trôi xuống đáy nội dung.
        "flex-1 bg-card lg:grid lg:h-[calc(100svh-3.5rem)] lg:grid-cols-[240px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]",
        showComments && "xl:grid-cols-[240px_minmax(0,1fr)_300px]",
      )}
    >
      <div className="overflow-y-auto border-e border-border bg-muted/40 max-lg:hidden">
        {isAdmin ? (
          <div className="px-3 pt-3">
            <Link href="/documents/new">
              <Button type="primary" block icon={<Plus className="size-4" />}>
                {t("new")}
              </Button>
            </Link>
          </div>
        ) : null}
        <DocumentTree documents={tree} currentId={doc.id} />
      </div>

      {/* Pane giữa: lg là 1 vùng cuộn chứa nội dung + bình luận; xl "tan" ra (contents) để 2 phần thành 2 cột. */}
      <div className="min-w-0 lg:overflow-y-auto xl:contents">
        <article className="min-w-0 xl:overflow-y-auto">
          <header className="flex items-start gap-3 border-b border-border px-4 py-4 sm:px-8 sm:py-6">
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-semibold tracking-tight text-balance">{doc.title}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <UserAvatar src={doc.author?.avatar_url} size={20} />
                <span>{doc.author?.user_name ?? "—"}</span>
                <span aria-hidden>·</span>
                <span>{t("updatedAt", { date: when(doc.updated_at) })}</span>
                <span aria-hidden>·</span>
                <span>{t(`cat_${doc.category}`)}</span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {isAdmin ? (
                <>
                  <Link href={`/documents/${doc.id}/edit`}>
                    <Button size="small" icon={<Pencil className="size-3.5" />}>
                      {t("edit")}
                    </Button>
                  </Link>
                  <ConfirmAction
                    title={t("deleteConfirm")}
                    description={doc.title}
                    okText={t("delete")}
                    cancelText={t("cancel")}
                    onConfirm={removeDoc}
                  >
                    <Button
                      size="small"
                      danger
                      aria-label={t("delete")}
                      title={t("delete")}
                      icon={<Trash2 className="size-3.5" />}
                    />
                  </ConfirmAction>
                </>
              ) : null}
              <Button
                size="small"
                onClick={toggleComments}
                aria-pressed={showComments}
                aria-label={t(showComments ? "hideComments" : "showComments")}
                title={t(showComments ? "hideComments" : "showComments")}
                icon={showComments ? <PanelRightClose className="size-3.5" /> : <PanelRightOpen className="size-3.5" />}
              >
                <span className="tabular-nums">{comments.length}</span>
              </Button>
            </div>
          </header>

          {videoUrl ? (
            // Phụ đề + tiêu đề chương đã in sẵn trong video nên không cần <track>.
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              playsInline
              preload="metadata"
              className="block aspect-video w-full border-b border-border bg-black"
            />
          ) : null}

          {pdfUrl ? <PdfBlock url={pdfUrl} name={doc.pdf_path?.split("/").pop() ?? "PDF"} /> : null}

          {doc.content ? (
            <div className="px-4 py-5 sm:px-8 sm:py-6" onClick={seek}>
              <RichTextView content={doc.content} />
            </div>
          ) : null}

          <footer className="border-t border-border px-4 py-3 sm:px-8">
            <LikeButton documentId={doc.id} liked={liked} count={likeCount} />
          </footer>
        </article>

        {/* Ẩn bằng `hidden` (không gỡ) để không mất bình luận đang gõ dở. */}
        <div className={cn("min-w-0 border-t border-border xl:border-t-0 xl:border-s xl:overflow-hidden", !showComments && "hidden")}>
          <Comments documentId={doc.id} comments={comments} currentUser={currentUser} isAdmin={isAdmin} />
        </div>
      </div>
    </div>
  );
}

function PdfBlock({ url, name }: { url: string; name: string }) {
  const t = useTranslations("documents");
  return (
    <section className="border-b border-border">
      <div className="flex items-center gap-2 px-4 py-2.5 sm:px-8">
        <FileText className="size-4 shrink-0 text-destructive" />
        <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
        <a href={url} target="_blank" rel="noopener noreferrer">
          <Button size="small" icon={<ExternalLink className="size-3.5" />}>
            {t("openPdf")}
          </Button>
        </a>
      </div>
      {/* Chỉ hiện trang PDF: ẩn thanh công cụ + ô ảnh trang của trình xem Chrome/Edge, trang vừa chiều ngang.
          Trình duyệt điện thoại không hiển thị PDF trong iframe → chỉ nút mở tab mới. */}
      <iframe
        src={`${url}#toolbar=0&navpanes=0&view=FitH`}
        title={name}
        className="block h-[80vh] w-full border-0 bg-muted max-sm:hidden"
      />
    </section>
  );
}

function LikeButton({ documentId, liked, count }: { documentId: string; liked: boolean; count: number }) {
  const t = useTranslations("documents");
  const [state, setOptimistic] = useOptimistic({ liked, count });

  const toggle = () =>
    startTransition(async () => {
      const next = !state.liked;
      setOptimistic({ liked: next, count: state.count + (next ? 1 : -1) });
      const res = await setLike(documentId, next);
      if (res.error !== undefined) toast.error(res.error);
    });

  return (
    <Button
      type="text"
      onClick={toggle}
      aria-pressed={state.liked}
      icon={<Heart className={cn("size-4", state.liked && "fill-current text-destructive")} />}
      className={cn("-ms-2", state.liked && "text-destructive!")}
    >
      <span className="tabular-nums">{state.count}</span>
      <span>{t(state.liked ? "liked" : "like")}</span>
    </Button>
  );
}

function Comments({
  documentId,
  comments,
  currentUser,
  isAdmin,
}: {
  documentId: string;
  comments: DocumentComment[];
  currentUser: CurrentUser;
  isAdmin: boolean;
}) {
  const t = useTranslations("documents");
  // Đang trả lời luồng nào (id bình luận gốc) + tên người được trả lời (placeholder).
  const [replyTo, setReplyTo] = useState<{ rootId: string; name: string } | null>(null);

  const roots = comments.filter((c) => !c.parent_id);
  const replies = (rootId: string) => comments.filter((c) => c.parent_id === rootId);

  const item = (c: DocumentComment, rootId: string, small = false) => (
    <CommentItem
      key={c.id}
      comment={c}
      small={small}
      canDelete={c.user_id === currentUser.id || isAdmin}
      hasReplies={!small && replies(c.id).length > 0}
      onReply={() => setReplyTo({ rootId, name: c.author?.user_name ?? "" })}
    />
  );

  return (
    // xl (cột phải): tiêu đề trên, danh sách cuộn giữa, ô viết bình luận dính đáy.
    <section className="flex flex-col xl:h-full" aria-labelledby="comments-title">
      <h2 id="comments-title" className="border-b border-border px-4 py-3 font-semibold">
        {t("commentsTitle", { count: comments.length })}
      </h2>

      <div className="min-h-0 flex-1 p-4 xl:overflow-y-auto">
        {roots.length ? (
          <ul className="flex flex-col gap-4">
            {roots.map((root) => (
              <li key={root.id} className="flex flex-col gap-3">
                {item(root, root.id)}
                {replies(root.id).length || replyTo?.rootId === root.id ? (
                  // Trả lời thụt vào thẳng hàng với nội dung bình luận gốc (avatar 32px + gap 12px).
                  <div className="ms-11 flex flex-col gap-3">
                    {replies(root.id).map((r) => item(r, root.id, true))}
                    {replyTo?.rootId === root.id ? (
                      <Composer
                        key={replyTo.name}
                        user={currentUser}
                        small
                        autoFocus
                        placeholder={t("replyPlaceholder", { name: replyTo.name })}
                        onSend={(body) => addComment(documentId, body, root.id)}
                        onSent={() => setReplyTo(null)}
                        onCancel={() => setReplyTo(null)}
                      />
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noComments")} />
        )}
      </div>

      <div className="border-t border-border p-3">
        <Composer
          user={currentUser}
          small
          placeholder={t("commentPlaceholder")}
          onSend={(body) => addComment(documentId, body)}
        />
      </div>
    </section>
  );
}

function CommentItem({
  comment: c,
  small,
  canDelete,
  hasReplies,
  onReply,
}: {
  comment: DocumentComment;
  small: boolean;
  canDelete: boolean;
  hasReplies: boolean;
  onReply: () => void;
}) {
  const t = useTranslations("documents");
  return (
    <div className="group flex gap-3">
      <UserAvatar src={c.author?.avatar_url} size={small ? 24 : 32} />
      <div className="min-w-0 flex-1">
        <div className="w-fit max-w-full rounded-2xl bg-muted px-3 py-2">
          <div className="truncate text-sm font-semibold">{c.author?.user_name ?? "—"}</div>
          <p className="text-sm whitespace-pre-wrap break-words">{c.body}</p>
        </div>
        <div className="mt-1 flex items-center gap-1 ps-3 text-xs text-muted-foreground">
          <span>{when(c.created_at)}</span>
          <Button type="link" size="small" className="h-auto! px-1.5! text-xs! font-semibold" onClick={onReply}>
            {t("reply")}
          </Button>
          {canDelete ? (
            <ConfirmAction
              title={hasReplies ? t("deleteThreadConfirm") : t("deleteCommentConfirm")}
              okText={t("delete")}
              cancelText={t("cancel")}
              onConfirm={async () => {
                const res = await deleteComment(c.id);
                if (res.error !== undefined) toast.error(res.error);
              }}
            >
              <Button
                type="text"
                size="small"
                aria-label={t("deleteComment")}
                icon={<Trash2 className="size-3.5" />}
                className="text-muted-foreground! opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
              />
            </ConfirmAction>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Ô viết bình luận / trả lời: avatar người đang đăng nhập + ô nhập + nút gửi (Ctrl+Enter gửi, Esc huỷ trả lời). */
function Composer({
  user,
  placeholder,
  small,
  autoFocus,
  onSend,
  onSent,
  onCancel,
}: {
  user: CurrentUser;
  placeholder: string;
  small?: boolean;
  autoFocus?: boolean;
  onSend: (body: string) => Promise<{ error?: string }>;
  onSent?: () => void;
  onCancel?: () => void;
}) {
  const t = useTranslations("documents");
  const [body, setBody] = useState("");
  const [sending, startSending] = useTransition();

  const send = () => {
    if (!body.trim()) return;
    startSending(async () => {
      const res = await onSend(body);
      if (res.error !== undefined) return void toast.error(res.error);
      setBody("");
      onSent?.();
    });
  };

  return (
    // Avatar · ô nhập · nút gửi căn giữa theo chiều dọc; bản nhỏ (pane bình luận, trả lời) cho màn hẹp.
    <div className="flex items-center gap-2">
      <UserAvatar src={user.avatar_url} size={small ? 24 : 32} />
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <Input.TextArea
          size={small ? "small" : "middle"}
          value={body}
          autoFocus={autoFocus}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send();
            if (e.key === "Escape") onCancel?.();
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          autoSize={{ minRows: 1, maxRows: 6 }}
          maxLength={2000}
        />
        <Button
          type="primary"
          loading={sending}
          disabled={!body.trim()}
          onClick={send}
          size={small ? "small" : "middle"}
          aria-label={t("send")}
          title={`${t("send")} (Ctrl+Enter)`}
          icon={<SendHorizontal className={small ? "size-3.5" : "size-4"} />}
        />
      </div>
    </div>
  );
}
