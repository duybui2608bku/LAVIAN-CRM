"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Input, Spin } from "antd";
import { ArrowRight, MessageCircleQuestion, SendHorizontal, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import type { AssistantResponse } from "@/app/api/assistant/route";
import { AppDrawer } from "@/components/common/app-drawer";
import { ConfirmAction } from "@/components/common/confirm-action";
import type { AssistantReply } from "@/lib/assistant";
import { toast } from "@/lib/toast";

const MAX_QUESTION = 500; // khớp lib/assistant.ts (không import giá trị: file đó kéo theo cả kho kiến thức)
const SUGGESTIONS = ["appointments", "customers", "bookings", "potential", "cards", "tour", "care", "reports", "users", "leave", "feedback"] as const;

type Turn = { id: string; question: string; reply?: AssistantReply; error?: string };

/** Nút mở trợ lý trên thanh đầu trang (máy tính + điện thoại). */
export function AssistantButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("assistant");
  return <Button type="text" aria-label={t("title")} title={t("title")} icon={<MessageCircleQuestion className="size-4" />} onClick={onClick} />;
}

/** Chữ của AI: chỉ hiểu **đậm** và xuống dòng, còn lại là chữ thường (không HTML, không link). */
const rich = (text: string) =>
  text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : part));

/** Chữ trả lời: "answer" là chữ của AI; "restricted" = câu giới thiệu của AI (nếu có) + câu cố định; còn lại chỉ có câu cố định. */
export function AnswerText({ status, answer }: Pick<AssistantReply, "status" | "answer">) {
  const t = useTranslations("assistant");
  const text = status === "answer" ? answer : [answer, t(`reply.${status}`)].filter(Boolean).join("\n\n");
  return <p className="m-0 wrap-break-word whitespace-pre-line">{rich(text)}</p>;
}

async function call(method: "GET" | "POST" | "DELETE", body?: object): Promise<AssistantResponse> {
  try {
    const res = await fetch("/api/assistant", { method, ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    return (await res.json()) as AssistantResponse;
  } catch {
    return {}; // rớt mạng, hết phiên
  }
}

/**
 * Khung chat Trợ lý CRM (openspec `crm-assistant`). Hội thoại lưu trong DB, tải lần đầu mở khung.
 * `pages`: khoá các trang trong menu của người dùng → gợi ý câu hỏi đúng việc của họ.
 */
export function AssistantDrawer({ open, onClose, pages }: { open: boolean; onClose: () => void; pages: readonly string[] }) {
  const t = useTranslations("assistant");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [loaded, setLoaded] = useState<boolean | "failed">(false);
  const last = useRef<HTMLLIElement>(null);
  const current = turns.at(-1);
  const busy = !!current && !current.reply && !current.error;

  useEffect(() => {
    last.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [turns]);
  useEffect(() => {
    if (!open || loaded) return;
    let stale = false;
    void call("GET").then((res) => {
      if (stale) return;
      setTurns(res.turns ?? []);
      setLoaded(res.turns ? true : "failed");
    });
    return () => { stale = true; };
  }, [open, loaded]);

  const ask = async (text: string, before = turns) => {
    const question = text.trim();
    if (!question || busy || !loaded) return;
    const id = crypto.randomUUID();
    setDraft("");
    setTurns([...before, { id, question }]);
    const { turns: [turn] = [], error } = await call("POST", { question });
    setTurns((list) => list.map((x) => (x.id === id ? (turn ?? { ...x, error: error || t("failed") }) : x)));
  };

  const clear = async () => {
    const { turns: left, error } = await call("DELETE");
    if (left) setTurns(left);
    else toast.error(error || t("failed"));
  };

  return (
    <AppDrawer
      open={open}
      onClose={onClose}
      size={420}
      title={t("title")}
      extra={turns.length ? (
        <ConfirmAction title={t("clearConfirm")} description={t("clearNote")} onConfirm={clear}>
          <Button type="text" disabled={busy} aria-label={t("clear")} title={t("clear")} icon={<Trash2 className="size-4" />} />
        </ConfirmAction>
      ) : null}
      footer={
        <div className="flex flex-col gap-1.5">
          <div className="flex items-end gap-2">
            <Input.TextArea
              value={draft}
              autoSize={{ minRows: 1, maxRows: 5 }}
              maxLength={MAX_QUESTION}
              aria-label={t("placeholder")}
              placeholder={t("placeholder")}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                // isComposing: đang gõ dấu (Unikey, bàn phím điện thoại) thì Enter là chốt chữ, không phải gửi.
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                void ask(draft);
              }}
            />
            <Button type="primary" aria-label={t("send")} title={t("send")} disabled={!draft.trim() || busy || !loaded}
              icon={<SendHorizontal className="size-4" />} onClick={() => void ask(draft)} />
          </div>
          <p className="m-0 text-xs text-muted-foreground">{t("note")}</p>
        </div>
      }
    >
      {turns.length ? (
        <ol className="m-0 flex list-none flex-col gap-5 p-0" aria-live="polite">
          {turns.map((x, i) => (
            <li key={x.id} ref={i === turns.length - 1 ? last : undefined} className="flex flex-col gap-2.5">
              <p className="m-0 max-w-[85%] self-end rounded-2xl rounded-br-sm bg-primary/10 px-3 py-2 text-sm wrap-break-word whitespace-pre-line">{x.question}</p>
              {x.reply ? (
                <div className="flex flex-col items-start gap-2 text-sm leading-relaxed">
                  <AnswerText status={x.reply.status} answer={x.reply.answer} />
                  {x.reply.links.map((l) => (
                    <Link key={l.href} href={l.href} prefetch={false} onClick={onClose} className="inline-flex min-h-8 items-center gap-1 font-medium text-primary">
                      {t("open", { page: l.label })}<ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  ))}
                </div>
              ) : x.error ? (
                <div className="flex flex-col items-start gap-2 text-sm">
                  <p className="m-0 text-destructive">{x.error}</p>
                  {i === turns.length - 1 ? <Button size="small" onClick={() => void ask(x.question, turns.slice(0, -1))}>{t("retry")}</Button> : null}
                </div>
              ) : (
                <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Spin size="small" />{t("thinking")}</p>
              )}
            </li>
          ))}
        </ol>
      ) : !loaded ? (
        <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Spin size="small" />{t("loading")}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {loaded === "failed" ? (
            <div className="flex items-center justify-between gap-2 text-sm">
              <p className="m-0 text-destructive">{t("historyFailed")}</p>
              <Button size="small" onClick={() => setLoaded(false)}>{t("retry")}</Button>
            </div>
          ) : null}
          <p className="m-0 text-sm text-muted-foreground">{t("intro")}</p>
          <div className="flex flex-col gap-2">
            {SUGGESTIONS.filter((k) => pages.includes(k)).slice(0, 4).map((k) => (
              <button key={k} type="button" onClick={() => void ask(t(`suggest.${k}`))}
                className="min-h-11 rounded-lg border border-border px-3 py-2 text-left text-sm transition-colors hover:bg-muted active:bg-muted">
                {t(`suggest.${k}`)}
              </button>
            ))}
          </div>
        </div>
      )}
    </AppDrawer>
  );
}
