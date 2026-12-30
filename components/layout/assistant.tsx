"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button, Input } from "antd";
import { ArrowRight, ArrowUp, BotMessageSquare, ChevronDown, CircleHelp, Maximize2, Minimize2, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";

import type { AssistantResponse } from "@/app/api/assistant/route";
import { ConfirmAction } from "@/components/common/confirm-action";
import { AssistantAdsCard } from "@/components/layout/assistant-ads-card";
import { useIsMobile } from "@/hooks/use-is-mobile";
import type { AssistantReply } from "@/lib/assistant";
import { COMMANDS, matchCommands, type Command } from "@/lib/assistant-commands";
import { lastErrorStore, toast } from "@/lib/toast";

const MAX_QUESTION = 500; // khớp lib/assistant.ts (không import giá trị: file đó kéo theo cả kho kiến thức)
const SUGGESTIONS = ["appointments", "customers", "bookings", "potential", "cards", "tour", "care", "reports", "users", "leave", "feedback"] as const;
const DATA_SUGGESTIONS = ["revenue", "ads", "combo"] as const;

type Turn = { id: string; question: string; reply?: AssistantReply; error?: string };

const GRADIENT = "bg-linear-to-br from-primary to-[color-mix(in_oklab,var(--primary)_70%,var(--chart-3))] text-primary-foreground";
const HEAD_BUTTON = "flex size-9 max-lg:size-12 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-primary-foreground/15 active:bg-primary-foreground/15 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary-foreground";

/** Câu hỏi bấm là gửi: gợi ý lúc mở khung và gợi ý hỏi tiếp dưới câu trả lời. */
function Suggestion({ text, onAsk }: { text: string; onAsk: (text: string) => void }) {
  return (
    <button type="button" onClick={() => onAsk(text)}
      className="group flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm transition-colors hover:border-primary/50 hover:bg-primary/5 active:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary">
      {text}
      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
    </button>
  );
}

const optionId = (command: Command) => `assistant-command-${command}`;

/** Danh sách lệnh nổi trên ô nhập. Con trỏ luôn ở ô nhập: phím lên / xuống đổi `active`, Enter chạy (xem `onKeyDown` của ô nhập). */
function CommandMenu({ commands, active, onActive, onRun }: { commands: Command[]; active?: Command; onActive: (index: number) => void; onRun: (command: Command) => void }) {
  const t = useTranslations("assistant.commands");
  const panel = "absolute inset-x-0 bottom-full z-10 mb-2 rounded-2xl border border-border bg-card p-1 shadow-lg";
  if (!commands.length) return <p role="status" className={`m-0 px-3! py-2! text-sm text-muted-foreground ${panel}`}>{t("none")}</p>;
  return (
    <div id="assistant-commands" role="listbox" aria-label={t("title")} className={panel}>
      {commands.map((c, i) => (
        <div key={c} id={optionId(c)} role="option" aria-selected={c === active}
          onMouseDown={(e) => e.preventDefault()} // giữ con trỏ ở ô nhập
          onMouseMove={() => onActive(i)} onClick={() => onRun(c)}
          className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-sm ${c === active ? "bg-primary/10" : ""}`}>
          <span className="w-20 shrink-0 font-medium text-primary">/{c}</span>
          <span className="min-w-0">{t(c)}</span>
        </div>
      ))}
    </div>
  );
}

/** Ba chấm nhấp nháy lúc chờ; người dùng trình đọc màn hình nghe `label`. */
function Dots({ label }: { label: string }) {
  return (
    <span role="status" className="flex h-5 items-center gap-1">
      <span className="sr-only">{label}</span>
      {[0, 150, 300].map((ms) => (
        <span key={ms} aria-hidden style={{ animationDelay: `${ms}ms` }} className="size-1.5 animate-pulse rounded-full bg-muted-foreground motion-reduce:animate-none" />
      ))}
    </span>
  );
}

/** Bong bóng của trợ lý: hình nhỏ bên trái, chữ trên nền thẻ. `more`: tin nối tiếp, không lặp lại hình. */
function Bubble({ children, more }: { children: React.ReactNode; more?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${more ? "invisible" : GRADIENT}`}><BotMessageSquare className="size-4" aria-hidden /></span>
      <div className="flex min-w-0 flex-col items-start gap-2 rounded-2xl rounded-tl-sm border border-border bg-card px-3 py-2 text-sm leading-relaxed">{children}</div>
    </div>
  );
}

/** Chữ của AI: chỉ hiểu **đậm** và xuống dòng, còn lại là chữ thường (không HTML, không link). */
const rich = (text: string) =>
  text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : part));

/** Chữ trả lời, server đã ghép câu cố định đúng ngôn ngữ câu hỏi. Trống: lượt lưu trước 24/12/2026. */
export function AnswerText({ status, answer }: Pick<AssistantReply, "status" | "answer">) {
  const t = useTranslations("assistant");
  return <p className="m-0 wrap-break-word whitespace-pre-line">{rich(answer || t(`reply.${status}`))}</p>;
}

/** Câu trả lời có thẻ quảng cáo thì tách mỗi đoạn một tin nhắn cho dễ đọc. */
const messagesOf = ({ answer, card }: AssistantReply) => (card ? answer.split("\n\n") : [answer]);

async function call(method: "GET" | "POST" | "DELETE", body?: object): Promise<AssistantResponse> {
  try {
    const res = await fetch("/api/assistant", { method, ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    return (await res.json()) as AssistantResponse;
  } catch {
    return {}; // rớt mạng, hết phiên
  }
}

/**
 * Trợ lý CRM (openspec `crm-assistant`): nút nổi góc phải dưới + hộp chat, không che thao tác của trang; điện thoại thì toàn màn hình. Hội thoại lưu trong DB, tải lần đầu mở khung.
 * `pages`: khoá các trang trong menu của người dùng → gợi ý câu hỏi đúng việc của họ.
 * `data`: người dùng hỏi được số liệu (quản trị viên, openspec `assistant-admin-data`).
 * Mỗi câu hỏi gửi kèm trang đang mở và thông báo lỗi vừa hiện, để trợ lý hiểu "trang này", "lỗi này".
 */
export function AssistantWidget({ pages, name = "", data = false }: { pages: readonly string[]; name?: string; data?: boolean }) {
  const t = useTranslations("assistant");
  const mobile = useIsMobile();
  const pathname = usePathname();
  const router = useRouter();
  const lastError = useSyncExternalStore(lastErrorStore.subscribe, lastErrorStore.get, () => null);
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState(0); // dòng đang chọn trong danh sách lệnh
  const [clearing, setClearing] = useState(false); // chưa xoá xong thì chưa nhận câu mới, kẻo câu mới bị xoá theo
  const [loaded, setLoaded] = useState<boolean | "failed">(false);
  const last = useRef<HTMLLIElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const fab = useRef<HTMLButtonElement>(null);
  const current = turns.at(-1);
  const busy = clearing || (!!current && !current.reply && !current.error);
  const suggestions = [...(data ? DATA_SUGGESTIONS.map((k) => t(`suggestData.${k}`)) : []), ...SUGGESTIONS.filter((k) => pages.includes(k)).map((k) => t(`suggest.${k}`))];
  const commands = matchCommands(draft, COMMANDS.filter((c) => data || (c !== "revenue" && c !== "ads")));
  const active = commands?.[picked];
  const write = (text: string) => { setDraft(text); setPicked(0); };

  useEffect(() => {
    // Câu mới nhất lên đầu khung. Không dùng scrollIntoView: nó có thể cuộn cả trang phía sau.
    if (last.current) box.current?.scrollTo({ top: last.current.offsetTop - 16 });
  }, [turns, open]);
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
    write("");
    setTurns([...before, { id, question }]);
    const { turns: [turn] = [], error } = await call("POST", { question, page: pathname, error: lastError?.slice(0, 500) });
    setTurns((list) => list.map((x) => (x.id === id ? (turn ?? { ...x, error: error || t("failed") }) : x)));
    return !!turn;
  };

  const explain = async () => {
    // Trả lời được rồi mới quên lỗi: hỏi hỏng thì bấm Thử lại vẫn gửi kèm.
    if (await ask(t("explainAsk"))) lastErrorStore.clear();
  };

  const close = () => {
    setOpen(false);
    fab.current?.focus();
  };

  const links = (reply: AssistantReply) => reply.links.map((l) => (
    <Link key={l.href} href={l.href} prefetch={false} onClick={mobile ? close : undefined} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-primary/10 px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/20">
      {t("open", { page: l.label })}<ArrowRight className="size-3.5" aria-hidden />
    </Link>
  ));

  const clear = async () => {
    setClearing(true);
    const { turns: left, error } = await call("DELETE");
    setClearing(false);
    if (left) setTurns(left);
    else toast.error(error || t("failed"));
  };

  const run = async (command: Command) => {
    if (busy || !loaded) return;
    write("");
    if (command === "new") await clear();
    else if (command === "help") setTurns([...turns, { id: crypto.randomUUID(), question: "/help", reply: { status: "answer", answer: t(data ? "introData" : "intro"), links: [], next: suggestions.slice(0, 8) } }]);
    else if (command === "feedback") {
      if (mobile) close();
      router.push("/feedback");
    } else await ask(t(`suggestData.${command}`));
  };

  /** Enter hoặc nút gửi. Gõ sai lệnh thì không gửi cho AI. */
  const submit = () => {
    if (!commands) void ask(draft);
    else if (active) void run(active);
  };

  return (
    <>
      <button ref={fab} type="button" aria-label={open ? t("close") : t("title")} title={open ? t("close") : t("title")} aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className={`fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-13 items-center justify-center rounded-full ${GRADIENT} shadow-lg shadow-primary/30 transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none lg:right-6 lg:bottom-5`}>
        {open ? <ChevronDown className="size-6" aria-hidden /> : <BotMessageSquare className="size-6" aria-hidden />}
      </button>
      {open ? (
        <section role="dialog" aria-label={t("title")} onKeyDown={(e) => { if (e.key === "Escape") close(); }}
          className={`fixed inset-0 z-40 flex flex-col overflow-hidden bg-background transition duration-200 starting:translate-y-3 starting:opacity-0 motion-reduce:transition-none sm:inset-auto sm:right-4 sm:bottom-[calc(9rem+env(safe-area-inset-bottom))] sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl lg:right-6 lg:bottom-[5.5rem] ${wide
            ? "sm:h-[calc(100dvh-13rem)] sm:w-[min(760px,calc(100vw-2rem))] lg:h-[calc(100dvh-9.5rem)]"
            : "sm:h-[min(640px,calc(100dvh-13rem))] sm:w-96 lg:h-[min(640px,calc(100dvh-9.5rem))]"}`}>
          <header className={`flex shrink-0 items-center gap-1 py-3 pr-2 pl-4 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:pt-3 ${GRADIENT}`}>
            <span className="me-2 flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15"><BotMessageSquare className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <h2 className="m-0 truncate text-base leading-tight font-semibold">{t("title")}</h2>
              <p className="m-0 truncate text-xs">{t("subtitle")}</p>
            </div>
            {turns.length ? (
              <ConfirmAction title={t("clearConfirm")} description={t("clearNote")} onConfirm={clear}>
                <button type="button" disabled={busy} aria-label={t("clear")} title={t("clear")} className={HEAD_BUTTON}><Trash2 className="size-4" aria-hidden /></button>
              </ConfirmAction>
            ) : null}
            <button type="button" aria-label={t(wide ? "collapse" : "expand")} title={t(wide ? "collapse" : "expand")} onClick={() => setWide(!wide)} className={`${HEAD_BUTTON} max-sm:hidden`}>
              {wide ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
            </button>
            <button type="button" aria-label={t("close")} title={t("close")} onClick={close} className={HEAD_BUTTON}><X className="size-5" aria-hidden /></button>
          </header>
          <div ref={box} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {turns.length ? (
              <ol className="m-0 flex list-none flex-col gap-5 p-0" aria-live="polite">
                {turns.map((x, i) => (
                  <li key={x.id} ref={i === turns.length - 1 ? last : undefined} className="flex flex-col gap-2.5">
                    <p className="m-0 max-w-[85%] self-end rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground wrap-break-word whitespace-pre-line">{x.question}</p>
                    {x.reply ? messagesOf(x.reply).map((answer, k) => (
                      <Bubble key={k} more={k > 0}>
                        <AnswerText status={x.reply!.status} answer={answer} />
                        {x.reply!.card ? null : links(x.reply!)}
                      </Bubble>
                    )) : x.error ? (
                      <Bubble>
                        <p className="m-0 text-destructive">{x.error}</p>
                        {i === turns.length - 1 ? <Button size="small" onClick={() => void ask(x.question, turns.slice(0, -1))}>{t("retry")}</Button> : null}
                      </Bubble>
                    ) : <Bubble><Dots label={t("thinking")} /></Bubble>}
                    {x.reply?.card ? <><AssistantAdsCard card={x.reply.card} /><div>{links(x.reply)}</div></> : null}
                    {i === turns.length - 1 && x.reply?.next?.length ? (
                      <div className="flex flex-col gap-2 pl-9">
                        {x.reply.next.map((q) => <Suggestion key={q} text={q} onAsk={(text) => void ask(text)} />)}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : !loaded ? (
              <Bubble><Dots label={t("loading")} /></Bubble>
            ) : (
              <div className="flex flex-col gap-4">
                {loaded === "failed" ? (
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <p className="m-0 text-destructive">{t("historyFailed")}</p>
                    <Button size="small" onClick={() => setLoaded(false)}>{t("retry")}</Button>
                  </div>
                ) : null}
                <div className="flex flex-col items-center gap-2 px-2 pt-4 pb-2 text-center">
                  <span className={`flex size-14 items-center justify-center rounded-full shadow-lg shadow-primary/25 ${GRADIENT}`}><BotMessageSquare className="size-7" aria-hidden /></span>
                  <p className="m-0 mt-1 text-base font-semibold">{t("hello", { name })}</p>
                  <p className="m-0 text-sm text-muted-foreground">{t(data ? "introData" : "intro")}</p>
                </div>
                <div className="flex flex-col gap-2">
                  {suggestions.slice(0, 4).map((q) => (
                    <Suggestion key={q} text={q} onAsk={(text) => void ask(text)} />
                  ))}
                </div>
              </div>
            )}
          </div>
          <footer className="shrink-0 px-3 pt-1 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
            {lastError && loaded && !busy ? (
              <button type="button" onClick={() => void explain()}
                className="mb-2 flex min-h-11 w-full items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-left text-sm transition-colors hover:bg-destructive/10 active:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-primary">
                <CircleHelp className="size-4 shrink-0 text-destructive" aria-hidden />
                <span className="min-w-0"><span className="block font-medium">{t("explain")}</span><span className="block truncate text-xs text-muted-foreground">{lastError}</span></span>
              </button>
            ) : null}
            <div className="relative flex items-end gap-1 rounded-3xl border border-border bg-card p-1 pl-2 transition-colors focus-within:border-primary">
              {commands ? <CommandMenu commands={commands} active={active} onActive={setPicked} onRun={(c) => void run(c)} /> : null}
              <Input.TextArea
                value={draft}
                variant="borderless"
                className="outline-none!" // viền sáng nằm ở khung bo tròn bên ngoài
                autoFocus={!mobile} // điện thoại: đừng tự bật bàn phím
                autoSize={{ minRows: 1, maxRows: 5 }}
                maxLength={MAX_QUESTION}
                aria-label={t("placeholder")}
                aria-controls={commands?.length ? "assistant-commands" : undefined}
                aria-activedescendant={active && optionId(active)}
                placeholder={t("placeholder")}
                onChange={(e) => write(e.target.value)}
                onKeyDown={(e) => {
                  if (commands && e.key === "Escape") {
                    e.stopPropagation(); // chỉ đóng danh sách lệnh, không đóng khung chat
                    write("");
                  }
                  if (commands?.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                    e.preventDefault();
                    setPicked((picked + (e.key === "ArrowDown" ? 1 : -1) + commands.length) % commands.length);
                  }
                  // isComposing: đang gõ dấu (Unikey, bàn phím điện thoại) thì Enter là chốt chữ, không phải gửi.
                  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  submit();
                }}
              />
              <Button type="primary" shape="circle" aria-label={t("send")} title={t("send")} disabled={(commands ? !active : !draft.trim()) || busy || !loaded}
                icon={<ArrowUp className="size-4" />} onClick={submit} className="shrink-0" />
            </div>
          </footer>
        </section>
      ) : null}
    </>
  );
}
