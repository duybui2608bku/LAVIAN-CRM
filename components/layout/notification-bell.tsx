"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "nextjs-toploader/app"; // có thanh tiến trình khi chuyển trang bằng code
import { Badge, Button, Empty, Popover } from "antd";
import dayjs from "dayjs";
import { Bell, BellRing, CalendarClock, CalendarOff, CheckCheck, CreditCard, FileText, MessageSquareText, PhoneCall, Sparkles, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ensureCareDigest } from "@/app/(app)/care/cards/actions";
import { FilterTabs } from "@/components/common/filter-tabs";
import { useMoney } from "@/hooks/use-money";
import { createClient } from "@/lib/supabase/client";
import {
  groupByDay, mergeNotification, notificationIcon, notificationParts, todayUtc7,
  type AppNotification, type NotificationIcon,
} from "@/lib/notifications";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** Tải riêng 2 loại để tin chưa đọc cũ không bị tin mới đẩy mất; 100 vừa đủ cho số "99+" ở chuông. */
const UNREAD_LIMIT = 100;
const READ_LIMIT = 20;
const COLUMNS = "id, kind, data, link, ref, read_at, created_at";
/** Cùng `ref` tới dồn dập (VD tạo 3 tour 1 lúc → 3 INSERT) → chỉ toast 1 lần trong khoảng này. */
const TOAST_GAP_MS = 5_000;

const ICONS: Record<NotificationIcon, LucideIcon> = {
  calendar: CalendarClock, phone: PhoneCall, digest: BellRing, tour: Sparkles, card: CreditCard, document: FileText,
  feedback: MessageSquareText,
  leave: CalendarOff,
};

/** Chữ hiển thị của 1 thông báo (kind + data → i18n `notify`). */
function useNotificationText() {
  const t = useTranslations("notify");
  const fmtMoney = useMoney();
  return useCallback(
    (n: AppNotification) => notificationParts(n, fmtMoney).map(([key, values]) => t(key, values)).join(" · ") || n.kind,
    [t, fmtMoney],
  );
}

/**
 * Thông báo của user: tin chưa đọc + 20 tin đã đọc mới nhất, nhận INSERT qua Supabase Realtime (RLS chỉ gửi dòng của mình),
 * toast khi có cái mới. Gọi 1 lần ở AppShell rồi truyền cho cả 2 chuông (desktop + điện thoại) — tránh 2 kênh realtime.
 */
export function useNotifications(userId: string | null) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const text = useNotificationText();
  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  }, [text]);

  useEffect(() => {
    if (!userId) return;
    const supabase = createClient();
    const toasted = new Map<string, number>();
    let active = true;
    const latest = () => supabase.from("notifications").select(COLUMNS).order("created_at", { ascending: false });
    void Promise.all([
      latest().is("read_at", null).limit(UNREAD_LIMIT),
      latest().not("read_at", "is", null).limit(READ_LIMIT),
    ]).then(([unread, read]) => {
      if (active) setItems([...(unread.data ?? []), ...(read.data ?? [])] as AppNotification[]);
    });
    // Nạp phiên đăng nhập xong mới mở kênh: mở ngay thì yêu cầu đăng ký đi không kèm token → DB từ chối, chuông im.
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void supabase.realtime.setAuth().then(() => {
      if (!active) return;
      channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          (payload) => {
            const n = payload.new as AppNotification;
            setItems((prev) => mergeNotification(prev, n, UNREAD_LIMIT + READ_LIMIT));
            const key = n.ref ?? n.id;
            const now = Date.now();
            if (now - (toasted.get(key) ?? 0) > TOAST_GAP_MS) toast.info(textRef.current(n));
            toasted.set(key, now);
          },
        )
        .subscribe();
    });

    // Tổng hợp CSKH thẻ (liệu trình + cần hỏi thăm): 1 lần / ngày / trình duyệt (server chặn trùng lần nữa).
    const digestKey = `journey-digest:${userId}`;
    const today = todayUtc7();
    if (localStorage.getItem(digestKey) !== today) {
      localStorage.setItem(digestKey, today);
      void ensureCareDigest();
    }

    return () => {
      active = false;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId]);

  /** Đánh dấu đã đọc 1 tin, hoặc tất cả khi không truyền `id`. Giao diện đổi ngay, lưu lỗi thì trả lại như cũ. */
  const markRead = async (id?: string) => {
    const ids = new Set(items.filter((n) => !n.read_at && (!id || n.id === id)).map((n) => n.id));
    if (!userId || !ids.size) return;
    const setReadAt = (read_at: string | null) =>
      setItems((prev) => prev.map((n) => (ids.has(n.id) ? { ...n, read_at } : n)));
    const now = new Date().toISOString();
    setReadAt(now);
    const query = createClient().from("notifications").update({ read_at: now }).eq("user_id", userId).is("read_at", null);
    const { error } = await (id ? query.eq("id", id) : query);
    if (error) setReadAt(null);
  };

  return { items, unread: items.filter((n) => !n.read_at).length, markRead };
}

export type NotificationsState = ReturnType<typeof useNotifications>;

type ReadTab = "unread" | "read";

/** Chuông ở header: số chưa đọc, bấm mở bảng 2 tab Chưa đọc / Đã đọc; bấm 1 tin → đã đọc + mở link. */
export function NotificationBell({ state }: { state: NotificationsState }) {
  const t = useTranslations("common");
  const text = useNotificationText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ReadTab>("unread");
  const { items, unread, markRead } = state;

  const onOpenChange = (next: boolean) => {
    if (next) setTab(unread ? "unread" : "read");
    setOpen(next);
  };
  const groups = groupByDay(
    items.filter((n) => !n.read_at === (tab === "unread")).sort((a, b) => b.created_at.localeCompare(a.created_at)),
  );

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      arrow={false}
      open={open}
      onOpenChange={onOpenChange}
      content={
        <div className="w-96 max-w-[calc(100vw-3rem)]">
          <div className="flex h-8 items-center justify-between gap-2">
            <span className="text-base font-semibold">{t("notifications")}</span>
            {unread > 0 && (
              <Button type="link" size="small" icon={<CheckCheck className="size-4" />} onClick={() => void markRead()}>
                {t("notificationPanel.markAllRead")}
              </Button>
            )}
          </div>
          <div className="mt-2 border-b border-border pb-3">
            <FilterTabs<ReadTab>
              value={tab}
              onChange={setTab}
              ariaLabel={t("notifications")}
              items={[
                { value: "unread", label: t("notificationPanel.unread"), count: unread },
                { value: "read", label: t("notificationPanel.read") },
              ]}
            />
          </div>
          {/* Chiều cao cố định: đổi tab không làm bảng co giật. */}
          <div className="-mx-3 -mb-3 h-[min(28rem,60dvh)] overflow-y-auto overscroll-contain px-2 pb-2 [scrollbar-width:thin]">
            {groups.length ? (
              groups.map(([day, list]) => (
                <section key={day}>
                  <h3 className="m-0 px-2 pt-3 pb-1 text-xs font-medium text-muted-foreground">
                    {day === "earlier" ? t("notificationPanel.earlier") : t(`datePreset.${day}`)}
                  </h3>
                  <ul className="m-0 list-none p-0">
                    {list.map((n) => {
                      const Icon = ICONS[notificationIcon(n.kind)];
                      return (
                        <li key={n.id}>
                          <button
                            type="button"
                            className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-start transition-colors hover:bg-muted"
                            onClick={() => {
                              void markRead(n.id);
                              if (!n.link) return;
                              setOpen(false);
                              router.push(n.link);
                            }}
                          >
                            <span
                              className={cn(
                                "flex size-9 shrink-0 items-center justify-center rounded-full",
                                n.read_at ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
                              )}
                            >
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className={cn("block text-sm leading-5 break-words", !n.read_at && "font-medium")}>{text(n)}</span>
                              <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                                {dayjs(n.created_at).format(day === "earlier" ? "DD-MM-YYYY HH:mm" : "HH:mm")}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))
            ) : (
              <div className="flex h-full items-center justify-center">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t(tab === "unread" ? "notificationPanel.emptyUnread" : "notificationPanel.emptyRead")}
                />
              </div>
            )}
          </div>
        </div>
      }
    >
      <Badge count={unread} size="small" offset={[-4, 4]}>
        <Button
          type="text"
          shape="circle"
          aria-label={t("notifications")}
          title={t("notifications")}
          icon={<Bell className="size-[18px]" />}
        />
      </Badge>
    </Popover>
  );
}
