"use client";

import * as React from "react";
import { Button, Tooltip } from "antd";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDownRight, ArrowUpRight, Calculator, CalendarCheck, CalendarDays, CalendarPlus, CalendarX2, CircleCheck, CircleX, HandCoins, Headset, Megaphone, MessageCircle, Percent, ReceiptText, Settings, ShoppingBag, Smile, TrendingUp, UserCheck, UserPlus, Wallet,
} from "lucide-react";

import type { Report } from "@/app/(app)/reports/actions";
import { useCurrency } from "@/components/common/currency";
import { FitMoney } from "@/components/common/fit-money";
import { Section } from "@/components/common/section";
import { StatCard, StatRow, type IconTone } from "@/components/common/stat-card";
import { convertMoney, formatAdMoney, formatFromIdr, IDR_CURRENCY } from "@/lib/currency";
import { formatPct } from "@/lib/percent";
import { kpiDef, kpiResult, monthEnd, monthOf, monthProgress, targetFor, targetsOf, type KpiKey, type Stat, type Stats } from "@/lib/report-kpi";
import { addDays } from "@/lib/date-presets";
import { AD_MONEY, change, IDR_MONEY, LOWER_IS_BETTER, ratio, type Metric } from "@/lib/reports";
import { cn } from "@/lib/utils";

/** Màu 4 ô bên trái mỗi hàng: Telesales xanh, Sales hồng, Marketing cam; tím để riêng cho 3 cột bên phải. `bar` = thanh tiến độ. */
export const TEAMS = {
  tele: { name: "Telesales", tone: "success", icon: Headset, bar: "bg-success" },
  sales: { name: "Sales", tone: "pink", icon: TrendingUp, bar: "bg-pink" },
  marketing: { name: "Marketing", tone: "warning", icon: Megaphone, bar: "bg-warning" },
} as const satisfies Record<string, { name: string; tone: IconTone; icon: React.ElementType; bar: string }>;
export const TEAM_KEYS = Object.keys(TEAMS) as (keyof typeof TEAMS)[];

/** `rate` = tỉ lệ chữ nhỏ cạnh số: `stat` chia `of`. Dòng phụ: `share` = tỉ lệ `stat` chia `of`, `bar` = kèm thanh; `parts` = các chỉ số con. `goals` = KPI hiện ở ô này. */
type Tile = {
  stat: Stat; icon: React.ElementType; goals?: readonly KpiKey[];
  rate?: { of: Stat; key: "messages" | "bookings" | "due" | "closed" | "arrivals"; bar?: true };
  share?: { stat?: Stat; of: Stat; key: "deposits" | "revenue"; bar?: true };
  parts?: readonly Stat[];
};
const ROWS: Record<keyof typeof TEAMS, readonly Tile[]> = {
  tele: [
    { stat: "messages", icon: MessageCircle, parts: ["data"], goals: ["messages"] },
    { stat: "bookings", icon: CalendarCheck, rate: { of: "messages", key: "messages" }, share: { stat: "deposits", of: "bookings", key: "deposits", bar: true }, goals: ["bookings"] },
    { stat: "newBookings", icon: UserPlus, rate: { of: "bookings", key: "bookings" } },
    { stat: "oldBookings", icon: UserCheck, rate: { of: "bookings", key: "bookings" } },
    { stat: "due", icon: CalendarDays, goals: ["due"] },
    { stat: "newDue", icon: CalendarPlus, rate: { of: "due", key: "due" } },
    { stat: "broken", icon: CalendarX2, rate: { of: "due", key: "due" } },
  ],
  sales: [
    { stat: "revenue", icon: ReceiptText, goals: ["revenue"] },
    { stat: "collected", icon: HandCoins, share: { of: "revenue", key: "revenue" }, goals: ["collected"] },
    { stat: "debt", icon: Wallet, share: { of: "revenue", key: "revenue" } },
    { stat: "avgOrder", icon: Calculator, goals: ["avgOrder"] },
    { stat: "arrivals", icon: CircleCheck, rate: { of: "due", key: "due", bar: true }, goals: ["arrivals", "showRate"] },
    { stat: "purchases", icon: ShoppingBag, rate: { of: "arrivals", key: "closed", bar: true }, goals: ["purchases", "closeRate"] },
    { stat: "notBought", icon: CircleX, rate: { of: "arrivals", key: "arrivals" } },
  ],
  marketing: [
    { stat: "adsPct", icon: Percent, goals: ["adsPct"] },
    { stat: "spend", icon: Wallet, goals: ["spend"] },
    { stat: "costPerMessage", icon: Calculator, goals: ["costPerMessage"] },
    { stat: "costPerBooking", icon: Calculator, goals: ["costPerBooking"] },
    { stat: "costPerVisit", icon: Calculator, goals: ["costPerVisit"] },
    { stat: "costPerArrival", icon: Calculator, goals: ["costPerArrival"] },
    { stat: "arrivalRate", icon: Percent, goals: ["arrivalRate"] },
  ],
};

/** Tạm ẩn từ 31/12/2026: ô số chỉ còn nhãn, số và tỉ lệ cạnh số. Đổi thành `true` để hiện lại thanh, dòng phụ, % so kỳ trước, KPI. */
const SHOW_TILE_DETAILS: boolean = false;

const FB_STATS: ReadonlySet<Stat> = new Set(["spend", "messages", "costPerMessage", "costPerBooking", "costPerVisit", "costPerArrival", "adsPct", "arrivalRate"]);
const PCT_STATS: ReadonlySet<Stat> = new Set(["adsPct", "arrivalRate", "showRate", "closeRate"]);
const has = (set: ReadonlySet<Metric>, s: Stat) => (set as ReadonlySet<Stat>).has(s);

const Bone = ({ className }: { className?: string }) => <span className={cn("inline-block h-6 w-20 max-w-full animate-pulse rounded-md bg-muted", className)} />;

/** Phần đầu trang Báo cáo: 3 hàng Telesales, Sales, Marketing, mỗi hàng 7 ô, cuối cùng là trải nghiệm khách hàng. */
export function ReportOverview({ report, cur, prev, from, to, pending }: {
  report: Report | null; cur: Stats | null; prev: Stats | null; from: string; to: string; pending: boolean;
}) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const shown = useCurrency();
  const kpis = report?.kpis ?? [];

  const pct = (v: number) => formatPct(v, locale);
  const isAd = (s: Stat) => has(AD_MONEY, s);
  const isMoney = (s: Stat) => isAd(s) || has(IDR_MONEY, s);
  /** Tiền quảng cáo đổi về Rupiah (để so KPI); tiền lạ không có tỷ giá → null. */
  const toIdr = (s: Stat, v: number | null) => (isAd(s) ? convertMoney(v, report?.currency, IDR_CURRENCY, shown.rate) : v);
  const fmt = (s: Stat, v: number | null) =>
    v == null ? "—" : PCT_STATS.has(s) ? pct(v) : isAd(s) ? formatAdMoney(v, report?.currency, locale, shown)
      : isMoney(s) ? formatFromIdr(v, shown) : v.toLocaleString(locale);

  const valueOf = (s: Stat) => {
    if (!cur) return <Bone />;
    const v = cur[s];
    const error = v == null ? ((FB_STATS.has(s) ? report?.errors.fb : null) ?? report?.errors.db) : null;
    if (error) return <Tooltip title={error}><span className="text-muted-foreground">—</span></Tooltip>;
    const idr = isMoney(s) ? toIdr(s, v) : null;
    return idr == null ? fmt(s, v) : <FitMoney value={idr} />;
  };

  /** Tỉ lệ cạnh số: "6 - 3%"; rê chuột xem chia cho gì. */
  const rateOf = ({ stat, rate }: Tile) => {
    const v = rate && cur ? ratio(cur[stat], cur[rate.of]) : null;
    return !rate || v == null ? null : (
      <span className="text-xs font-normal tracking-normal text-muted-foreground" title={t(`share.${rate.key}`, { pct: pct(v) })}> - {pct(v)}</span>
    );
  };

  /** Tăng, giảm so với kỳ trước. Công nợ không so: thẻ kỳ trước đã có thêm thời gian để trả. */
  const deltaOf = (s: Stat) => {
    const delta = s === "debt" ? null : change(cur?.[s] ?? null, prev?.[s] ?? null);
    if (delta == null) return null;
    const lower = has(LOWER_IS_BETTER, s) || s === "broken" || s === "notBought";
    const good = delta === 0 || s === "spend" ? null : lower ? delta < 0 : delta > 0;
    return (
      <span title={t("vsPrevious", { value: fmt(s, prev?.[s] ?? null) })}
        className={cn("inline-flex shrink-0 items-center gap-0.5 text-xs font-medium tabular-nums text-muted-foreground",
          good != null && (good ? "text-success" : "text-destructive"))}>
        {delta === 0 ? null : delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
        {pct(Math.abs(delta))}
      </span>
    );
  };

  const hintOf = ({ stat, share, parts }: Tile) => {
    if (!cur) return null;
    // Nhãn ô đã ghi "Hủy / Đổi lịch": chỉ hiện 2 số theo đúng thứ tự đó cho gọn 1 dòng.
    if (stat === "broken") return `${fmt("cancelled", cur.cancelled)} / ${fmt("rescheduled", cur.rescheduled)}`;
    if (parts) return parts.map((p) => `${t(`metric.${p}`)}: ${fmt(p, cur[p])}`).join(" · ");
    if (stat === "due") return t("byVisitDate");
    if (stat === "arrivalRate") return cur.arrivals == null || cur.messages == null ? null
      : t("ofMessages", { n: fmt("arrivals", cur.arrivals), total: fmt("messages", cur.messages) });
    if (!share) return null;
    const of = share.stat ?? stat;
    const v = ratio(cur[of], cur[share.of]);
    return v == null ? null : t(`share.${share.key}`, { n: fmt(of, cur[of]), pct: pct(v) });
  };

  /** Mục tiêu của kỳ và mức đạt; chỉ số chưa đặt KPI → không hiện. */
  const goalOf = (key: KpiKey) => {
    if (!cur) return null;
    const target = targetFor(kpis, key, from, to);
    if (target == null) return null;
    const value = toIdr(key, cur[key]);
    const res = value == null ? null : kpiResult(key, value, target);
    const { down, unit } = kpiDef(key);
    return {
      key, share: res?.share, met: res?.met,
      node: (
        <span key={key} className="flex flex-wrap items-center justify-between gap-x-2">
          <span>KPI {down ? "≤ " : ""}{unit === "money" ? <span className="whitespace-nowrap">{formatFromIdr(target, shown)}</span>
            : unit === "pct" ? `${(target * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%` : Math.ceil(target).toLocaleString(locale)}</span>
          {res && value != null ? (
            <span className={cn("font-medium", res.met ? "text-success" : "text-destructive")}>
              {res.met ? t("goal.met") : down ? t("goal.over", { pct: pct(value / target - 1) }) : t("goal.reached", { pct: pct(res.share) })}
            </span>
          ) : null}
        </span>
      ),
    };
  };

  const fade = cn("fade-load", pending && report && "is-loading");
  return (
    <>
      <div className="flex flex-col gap-3 compact:gap-2">
        {TEAM_KEYS.map((team) => {
          const { name, tone, bar } = TEAMS[team];
          return (
            <section key={team} aria-label={name} className={fade}>
              <StatRow cols={7}>
                {ROWS[team].map((tile, i) => {
                  const { stat, share, rate, goals } = tile;
                  const reached = (goals ?? []).flatMap((g) => goalOf(g) ?? []);
                  const total = reached.find((g) => kpiDef(g.key).total);
                  // Có KPI cộng dồn thì thanh theo KPI, không thì theo tỉ lệ của ô.
                  const fill = total ? total.share : !cur ? null : share?.bar ? ratio(cur[share.stat ?? stat], cur[share.of]) : rate?.bar ? ratio(cur[stat], cur[rate.of]) : null;
                  // 3 cột bên phải (từ lịch hẹn đến khách mua) cùng một màu ở cả 3 hàng.
                  const right = i >= ROWS[team].length - 3;
                  const text = hintOf(tile);
                  const delta = deltaOf(stat);
                  return (
                    <StatCard key={stat} icon={tile.icon} iconTone={right ? "primary" : tone} label={t(`metric.${stat}`)}
                      value={<span className="block text-[clamp(12px,13cqw,1em)]">{valueOf(stat)}{rateOf(tile)}</span>}
                      hint={!SHOW_TILE_DETAILS || fill == null && !text && !delta && !reached.length ? null : (
                        <span className="flex flex-col gap-1 tabular-nums">
                          {fill == null ? null : <Bar share={fill} tone={right ? "bg-primary" : bar} label={t(`metric.${stat}`)} />}
                          {text || delta ? <span className="flex flex-wrap items-center justify-between gap-x-1 sm:flex-nowrap"><span className="min-w-0 sm:truncate" title={text ?? undefined}>{text}</span>{delta}</span> : null}
                          {reached.map((g) => g.node)}
                        </span>
                      )} />
                  );
                })}
              </StatRow>
            </section>
          );
        })}
      </div>
      <Experience report={report} className={fade} />
    </>
  );
}

/** Thanh tiến độ. */
function Bar({ share, label, tone }: { share: number; label: string; tone: string }) {
  const width = Math.min(Math.max(share, 0), 1) * 100;
  return (
    <span className="block" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)}>
      <span className="block h-1 overflow-hidden rounded-full bg-foreground/10">
        <span className={cn("block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none", tone)} style={{ width: `${width}%` }} />
      </span>
    </span>
  );
}

/** Doanh thu tháng so với KPI (tháng của ngày cuối kỳ đang lọc): 1 dòng, nằm cùng hàng với ô ngày. Hẹp hơn 800px thì tự xuống hàng riêng. */
export function MonthGoal({ report, pending, onSetKpi }: {
  report: Report | null; pending: boolean;
  /** Mở form Đặt KPI; không truyền = không có quyền. */
  onSetKpi?: () => void;
}) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const shown = useCurrency();
  const box = "surface @container min-w-0 grow basis-[800px]";
  if (!report) return <div className={cn(box, "px-3 py-1")}><Bone className="block h-7 w-full" /></div>;
  const { asOf, revenue } = report.month;
  if (revenue == null) return null; // DB lỗi: đã báo ở đầu trang
  const target = targetsOf(report.kpis ?? [], monthOf(asOf)).revenue ?? null;
  const p = monthProgress(revenue, target, asOf);
  const pct = (v: number) => formatPct(v, locale);
  const money = (v: number | null) => (v == null ? "—" : formatFromIdr(v, shown));
  // Làm tròn xuống: chưa đủ thì không hiện 100%.
  const share = target == null ? null : kpiResult("revenue", revenue, target).share;
  const met = share != null && share >= 1;
  const gap = target == null ? null : p.forecast / target - 1;
  const title = `${t("goal.title")} ${Number(asOf.slice(5, 7))}`;
  const ddmm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  const next = addDays(asOf, 1);
  const end = monthEnd(asOf);
  const tiles = [
    { label: t("goal.missing"), value: money(p.missing), hint: t("goal.daysLeft", { n: p.left }) },
    { label: t("goal.perDay"), value: money(p.perDay), hint: !p.left ? undefined : next === end ? ddmm(end) : `${next.slice(8)} – ${ddmm(end)}` },
    { label: t("goal.forecast"), hint: gap == null ? undefined : t(gap >= 0 ? "goal.above" : "goal.below", { pct: pct(Math.abs(gap)) }), value: (
      <>{money(p.forecast)}{gap == null ? null : (
        <span className={cn("ms-1.5 text-xs font-medium", gap >= 0 ? "text-success" : "text-destructive")}>{gap >= 0 ? "+" : "-"}{pct(Math.abs(gap))}</span>
      )}</>
    ) },
  ];
  return (
    <section className={cn(box, "border-primary/20! bg-linear-to-r from-primary/10 to-card to-50%")} aria-label={title}>
      <div className={cn("fade-load flex items-center gap-2 py-2 ps-3 pe-1 text-xs tabular-nums @min-[760px]:py-0.5", pending && "is-loading")}>
        <div className="flex min-w-0 flex-1 flex-col gap-2 @min-[760px]:flex-row @min-[760px]:items-center @min-[760px]:gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-3 text-muted-foreground">
              <h3 className="shrink-0">{title}</h3>
              <span className="truncate">{t("goal.time", { date: ddmm(asOf), pct: pct(p.time) })}</span>
            </div>
            <div className="flex items-center gap-2 font-semibold whitespace-nowrap" title={`${money(revenue)} / ${money(target)}`}>
              {target == null ? <span className="font-normal text-muted-foreground">{t("goal.unset")}</span> : <span>{money(target)}</span>}
              <span className="min-w-0 flex-1"><Bar share={share ?? 0} tone={met ? "bg-success" : "bg-linear-to-r from-primary to-primary/70"} label={title} /></span>
              {share == null ? null : <span className={cn("text-sm leading-4", met ? "text-success" : "text-primary")}>{pct(share)}</span>}
            </div>
          </div>
          <dl className="flex flex-wrap gap-x-4 gap-y-1 whitespace-nowrap @min-[760px]:flex-nowrap">
            {tiles.map((x) => (
              <div key={x.label} title={x.hint} className="border-border @min-[760px]:border-s @min-[760px]:ps-4">
                <dt className="text-muted-foreground">{x.label}</dt>
                <dd className="font-semibold">{x.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {onSetKpi ? (
          <Button type="text" size="small" className="shrink-0" icon={<Settings className="size-4" />} disabled={!report.kpis}
            onClick={onSetKpi} aria-label={t("kpi.title")} title={t("kpi.title")} />
        ) : null}
      </div>
    </section>
  );
}

const LEVELS = [
  { key: "good", bg: "bg-success", border: "border-success" },
  { key: "neutral", bg: "bg-warning", border: "border-warning" },
  { key: "bad", bg: "bg-destructive", border: "border-destructive" },
] as const;

/** Đánh giá của khách trong kỳ (link /review + Google Maps) và thẻ hoàn tiền. */
function Experience({ report, className }: { report: Report | null; className?: string }) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const shown = useCurrency();
  const reviews = report?.reviews;
  const refunds = report?.refunds;
  const num = (v: number | undefined) => (!report ? <Bone className="h-5 w-10" /> : v == null ? "—" : v.toLocaleString(locale));
  const shares = LEVELS.map((l) => (reviews?.total ? formatPct(reviews[l.key] / reviews.total, locale) : null));
  const tiles = [
    { key: "total", border: "border-primary", value: num(reviews?.total), hint: reviews ? t("experience.responses", { n: reviews.total.toLocaleString(locale) }) : null },
    ...LEVELS.map((l, i) => ({ key: l.key, border: l.border, value: num(reviews?.[l.key]), hint: shares[i] })),
    // CRM chưa ghi khiếu nại: 3 ô này để "—" tới khi có dữ liệu.
    { key: "complaints", border: "border-destructive", value: "—", hint: null },
    { key: "unhandled", border: "border-warning", value: "—", hint: null },
    { key: "refunds", border: "border-pink", value: num(refunds?.count), hint: refunds?.count ? formatFromIdr(refunds.amount, shown) : null },
    { key: "complaintRate", border: "border-destructive", value: "—", hint: null },
  ];
  return (
    <Section icon={Smile} title={t("experience.title")} extra={reviews?.total ? (
      <span className="text-xs text-muted-foreground tabular-nums">{LEVELS.map((l, i) => `${shares[i]} ${t(`experience.${l.key}`).toLocaleLowerCase(locale)}`).join(" · ")}</span>
    ) : null}>
      <div className="surface @container p-4 compact:p-3">
        <div className={cn(className, "flex flex-col gap-4")}>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            {reviews?.total ? LEVELS.map((l) => reviews[l.key] ? <span key={l.key} className={l.bg} style={{ flexGrow: reviews[l.key] }} /> : null) : null}
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-4 @min-[560px]:grid-cols-4 @min-[840px]:grid-cols-8">
            {tiles.map((x) => (
              <div key={x.key} className={cn("flex min-w-0 flex-col gap-1 border-s-2 ps-3", x.border)}>
                <dt className="text-xs text-muted-foreground">{t(`experience.${x.key}`)}</dt>
                <dd className="text-xl font-semibold tabular-nums">{x.value}</dd>
                {x.hint ? <dd className="text-xs text-muted-foreground tabular-nums">{x.hint}</dd> : null}
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Section>
  );
}
