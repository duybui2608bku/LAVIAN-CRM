"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Tooltip } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CircleCheck,
  MessageCircle,
  Minus,
  Moon,
  UserPlus,
  Sun,
  Wallet,
} from "lucide-react";

import { getAdMessages } from "@/app/(app)/customers/actions";
import { DASH } from "@/components/common/cells";
import { useMoney } from "@/hooks/use-money";
import { matchesCustomerFilters } from "@/lib/customers";
import { formatISODate } from "@/lib/date";
import { arrivedIn, bookedIn, hasDeposit } from "@/lib/kpi";
import { cn } from "@/lib/utils";
import type { VisitStatus } from "@/types/appointment";
import type { Customer } from "@/types/customer";

export type PipelineAppointment = {
  customer_id: string;
  created_at: string; // ngày tạo lịch — Đặt lịch (lib/kpi.ts)
  scheduled_at: string;
  checked_in: boolean;
  visit_status: VisitStatus; // cột Sales Status
  has_card: boolean; // lịch đã bán thẻ → Đã mua
  service_categories: string[]; // nhóm dịch vụ — hiện sau SĐT ở ô Khách hàng
};

type Tone = "info" | "warning" | "primary" | "success";
const TONE: Record<Tone, string> = {
  info: "bg-info/10 text-info",
  warning: "bg-warning/10 text-warning",
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
};

type Card = {
  key: string;
  icon: React.ElementType;
  tone: Tone;
  value: number | null; // null = đang tải / lỗi
  error?: string;
  dash?: boolean; // nối bằng "–" thay vì mũi tên
  extra?: string; // hiện cùng dòng sau số (giữ mọi card cao bằng nhau), vd. tổng tiền cọc
};

/**
 * Pipeline trên bảng /customers.
 * - Nhóm Tiềm năng (khoá `data`): theo khoảng đang lọc (chưa lọc → hôm nay), định nghĩa KPI chung (lib/kpi.ts) — khớp /reports + Báo cáo Telesales:
 *   Data = khách tạo trong khoảng (khách sheet cũ chỉ tính khi bật "Hiện dữ liệu sheet cũ"); Đặt lịch = lịch TẠO trong khoảng; Đặt cọc = khách Data có tiền cọc > 0;
 *   Đã đến = lịch HẸN trong khoảng đã đến.
 * - Nhóm Lịch hẹn: tổng theo khoảng đang lọc; hôm nay/ngày mai cố định theo giờ hiện tại.
 */
export function CustomerPipeline({
  customers,
  appointments,
  from,
  to,
}: {
  customers: Customer[];
  appointments: PipelineAppointment[];
  from: string;
  to: string;
}) {
  const fmtMoney = useMoney();
  const t = useTranslations("customers.pipeline");
  const locale = useLocale();

  const today = dayjs().format("YYYY-MM-DD");
  const tomorrow = dayjs().add(1, "day").format("YYYY-MM-DD");
  const rangeFrom = from || to || today;
  const rangeTo = to || from || today;

  // Tin nhắn FB — gọi server mỗi khi đổi khoảng ngày; bỏ kết quả của request cũ.
  const [messages, setMessages] = useState<{ value?: number; error?: string } | null>(null);
  const [loading, startLoading] = useTransition();
  const requestId = useRef(0);
  useEffect(() => {
    const current = ++requestId.current;
    startLoading(async () => {
      const res = await getAdMessages(rangeFrom, rangeTo);
      if (current === requestId.current) setMessages({ value: res.messages, error: res.error });
    });
  }, [rangeFrom, rangeTo]);

  const data = customers.filter((c) => matchesCustomerFilters(c, { from: rangeFrom, to: rangeTo }));
  const dayOf = (a: PipelineAppointment) => formatISODate(new Date(a.scheduled_at));
  const countDay = (from: string, to: string) =>
    appointments.filter((a) => {
      const d = dayOf(a);
      return d >= from && d <= to;
    }).length;

  const deposited = data.filter((c) => hasDeposit(c.deposit_amount));

  const dataCards: Card[] = [
    {
      key: "messages",
      icon: MessageCircle,
      tone: "info",
      value: loading || !messages ? null : (messages.value ?? null),
      error: loading ? undefined : messages?.error,
    },
    { key: "data", icon: UserPlus, tone: "info", value: data.length },
    { key: "booked", icon: CalendarDays, tone: "primary", value: appointments.filter((a) => bookedIn(a, rangeFrom, rangeTo)).length },
    {
      key: "deposited",
      icon: Wallet,
      tone: "warning",
      value: deposited.length,
      extra: fmtMoney(deposited.reduce((s, c) => s + Number(c.deposit_amount ?? 0), 0)),
    },
    { key: "showUp", icon: CircleCheck, tone: "success", value: appointments.filter((a) => arrivedIn(a, rangeFrom, rangeTo)).length },
  ];

  const appointmentCards: Card[] = [
    { key: "total", icon: CalendarDays, tone: "primary", value: countDay(rangeFrom, rangeTo) },
    { key: "todayAppointments", icon: Sun, tone: "warning", value: countDay(today, today), dash: true },
    { key: "tomorrow", icon: Moon, tone: "primary", value: countDay(tomorrow, tomorrow) },
  ];

  const fmt = (d: string) => dayjs(d).format("DD/MM");
  const rangeLabel =
    rangeFrom === rangeTo
      ? rangeFrom === today ? t("today") : fmt(rangeFrom)
      : `${fmt(rangeFrom)} – ${fmt(rangeTo)}`;

  const renderCard = (c: Card, i: number) => (
    <li key={c.key} className="flex min-w-0 items-center gap-2 lg:flex-1">
      {i > 0 &&
        (c.dash ? (
          <Minus aria-hidden className="hidden size-4 shrink-0 text-muted-foreground lg:block" />
        ) : (
          <ArrowRight aria-hidden className="hidden size-4 shrink-0 text-muted-foreground lg:block" />
        ))}
      <div className="flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-border bg-card p-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", TONE[c.tone])}>
          <c.icon className="size-4" />
        </span>
        <div className="min-w-0">
          <div className="truncate text-lg leading-6 font-semibold tabular-nums">
            {c.error ? (
              <Tooltip title={c.error}>{DASH}</Tooltip>
            ) : c.value === null ? (
              <span className="inline-block h-5 w-8 animate-pulse rounded bg-muted align-middle" />
            ) : (
              <>
                {c.value.toLocaleString(locale)}
                {c.extra && <span className="text-sm font-medium text-muted-foreground"> · {c.extra}</span>}
              </>
            )}
          </div>
          <p className="truncate text-xs text-muted-foreground">{t(c.key)}</p>
        </div>
      </div>
    </li>
  );

  const group = (title: React.ReactNode, Icon: React.ElementType, tone: Tone, cards: Card[]) => (
    <section className="min-w-0 space-y-2">
      <h2 className={cn("flex items-center gap-1.5 text-sm font-medium", TONE[tone].split(" ")[1])}>
        <Icon className="size-4" />
        {title}
      </h2>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex">{cards.map(renderCard)}</ol>
    </section>
  );

  return (
    // 2 nhóm cạnh nhau chỉ khi đủ rộng (≥ 1536px) — hẹp hơn thì 8 thẻ chen 1 hàng, nhãn bị cắt.
    <div className="grid gap-4 rounded-xl border border-border bg-muted/60 p-3 sm:p-4 2xl:grid-cols-[5fr_3fr]">
      {group(
        <>
          {t("dataGroup")}
          <span className="font-normal text-muted-foreground"> · {rangeLabel}</span>
        </>,
        BarChart3,
        "info",
        dataCards,
      )}
      {group(t("appointmentGroup"), CalendarDays, "primary", appointmentCards)}
    </div>
  );
}
