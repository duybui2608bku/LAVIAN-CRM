"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarCheck, ChevronDown, CircleCheck, CircleDashed, Hourglass, Megaphone, MessageCircle, Minus, Sparkles, TriangleAlert, Wallet } from "lucide-react";

import { DeltaHint } from "@/components/reports/delta-hint";
import { adsMoney, adsPeriod, type AdsCard, type AdsGroup, type AdsRow, type Verdict } from "@/lib/assistant-ads";
import { ratio } from "@/lib/reports";
import { cn } from "@/lib/utils";

const VERDICT: Record<Verdict, [React.ElementType, string]> = {
  good: [CircleCheck, "text-success"],
  weak: [TriangleAlert, "text-warning"],
  normal: [Minus, "text-muted-foreground"],
  few: [Hourglass, "text-muted-foreground"],
  other: [CircleDashed, "text-muted-foreground"],
};

function Tile({ icon: Icon, label, value, hint }: { icon: React.ElementType; label: string; value: string; hint?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-muted/60 p-3">
      <p className="m-0 flex items-start gap-1.5 text-xs text-muted-foreground"><Icon className="mt-px size-3.5 shrink-0" aria-hidden />{label}</p>
      <p className="m-0 text-lg leading-tight font-semibold tabular-nums">{value}</p>
      {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

/** Cột chi tiêu từng ngày. Rê hoặc chạm vào cột nào thì dòng phía trên đổi theo ngày đó. */
function DayBars({ card, money }: { card: AdsCard; money: (n: number) => string }) {
  const t = useTranslations("assistant.ads");
  const tm = useTranslations("marketing");
  const locale = useLocale();
  const { days, from } = card;
  const [picked, setPicked] = useState(days.length - 1);
  const max = Math.max(...days.map((d) => d.spend));
  const at = days[picked];
  const short = (day: string) => day.slice(5).split("-").reverse().join("/");
  const line = (d: (typeof days)[number]) => `${money(d.spend)} · ${d.messages.toLocaleString(locale)} ${tm("messagesUnit")}`;
  if (!max) return null;
  return (
    <section className="flex flex-col gap-2 px-4 pb-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h4 className="m-0 text-sm font-semibold">{t("chart")}</h4>
        <p className="m-0 text-xs tabular-nums"><span className="text-muted-foreground">{short(at.day)}:</span> {line(at)}</p>
      </div>
      <div className="flex h-24 items-end" aria-hidden onPointerLeave={() => setPicked(days.length - 1)}>
        {days.map((d, i) => (
          <div key={d.day} className="flex h-full min-w-0 flex-1 items-end justify-center px-px" onPointerEnter={() => setPicked(i)} onPointerDown={() => setPicked(i)}>
            <div style={{ height: `${(d.spend / max) * 100}%` }}
              className={cn("min-h-0.5 w-full max-w-8 rounded-t bg-primary transition-opacity", d.day < from && "opacity-35", i === picked && "ring-2 ring-primary/30")} />
          </div>
        ))}
      </div>
      <div className="flex justify-between border-t border-border pt-1 text-xs text-muted-foreground tabular-nums" aria-hidden>
        <span>{short(days[0].day)}</span>
        {days[0].day < from ? <span>{t("chartNote")}</span> : null}
        <span>{short(days.at(-1)!.day)}</span>
      </div>
      <ul className="sr-only">{days.map((d) => <li key={d.day}>{`${short(d.day)}: ${line(d)}`}</li>)}</ul>
    </section>
  );
}

function Campaign({ row, card, money, pct }: { row: AdsRow; card: AdsCard; money: (n: number) => string; pct: (n: number) => string }) {
  const t = useTranslations("assistant.ads");
  const tm = useTranslations("marketing");
  const locale = useLocale();
  const { diff } = row;
  const share = card.spend ? row.spend / card.spend : 0;
  const facts = [
    ...(row.active ? [] : [t("paused")]), money(row.spend), `${row.messages.toLocaleString(locale)} ${tm("messagesUnit")}`,
    ...(row.leads ? [`${tm("colPotential")} ${row.leads}`] : []), ...(row.bookings ? [`${tm("colBooking")} ${row.bookings}`] : []),
  ];
  return (
    <li className="flex flex-col gap-1.5 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 line-clamp-2 min-w-0 text-sm font-medium wrap-anywhere" title={row.name}>
          {row.name}
        </p>
        <p className="m-0 shrink-0 text-right text-sm font-semibold tabular-nums">{row.messages ? t("perMessage", { cost: money(row.spend / row.messages) }) : t("noMessages")}</p>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-muted" title={t("share", { pct: pct(share) })}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
        <span>{facts.join(" · ")}</span>
        {diff == null ? null : <span>{Math.abs(diff) < 0.01 ? t("average0") : t(diff < 0 ? "cheaper" : "pricier", { pct: pct(Math.abs(diff)) })}</span>}
      </div>
    </li>
  );
}

function Group({ group, ...rest }: { group: AdsGroup } & Omit<React.ComponentProps<typeof Campaign>, "row">) {
  const t = useTranslations("assistant.ads");
  const nav = useTranslations("nav");
  const [Icon, tone] = VERDICT[group.verdict];
  const main = group.verdict === "good" || group.verdict === "weak";
  return (
    <details open={main || !!rest.card.campaign} className="group/verdict min-w-0 border-t border-border px-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        <Icon className={cn("size-4 shrink-0", tone)} aria-hidden />
        {t(group.verdict)}
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums">{group.count}</span>
        <ChevronDown className="ml-auto size-4 text-muted-foreground transition-transform group-open/verdict:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <ul className="m-0 list-none divide-y divide-border p-0 pb-1.5">
        {group.rows.map((row) => <Campaign key={row.id} row={row} {...rest} />)}
      </ul>
      {group.count > group.rows.length ? <p className="m-0 pb-3 text-xs text-muted-foreground">{t("more", { n: group.count - group.rows.length, page: nav("marketing") })}</p> : null}
    </details>
  );
}

/** Thẻ kết quả quảng cáo trong khung chat (openspec `assistant-ads-card`). Bố cục theo bề rộng của chính thẻ, vì khung chat thu / mở được. */
export function AssistantAdsCard({ card }: { card: AdsCard }) {
  const t = useTranslations("assistant.ads");
  const tm = useTranslations("marketing");
  const locale = useLocale();
  const money = (n: number) => adsMoney(n, card.currency, locale);
  const pct = (n: number) => n.toLocaleString(locale, { style: "percent", maximumFractionDigits: 0 });
  const count = (n: number | null) => (n == null ? "—" : n.toLocaleString(locale));
  const cost = ratio(card.spend, card.messages);
  const { prev } = card;
  const delta = (cur: number, before: number | null | undefined, lowerIsBetter = false) =>
    before ? <DeltaHint cur={cur} prev={before} lowerIsBetter={lowerIsBetter} note={t("vsPrevious")} /> : null;
  return (
    <article className="@container overflow-hidden rounded-2xl border border-border bg-card text-foreground" aria-label={t("title")}>
      <header className="flex items-center gap-3 bg-primary/10 px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"><Megaphone className="size-4" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-sm font-semibold">{t("title")}{card.campaign ? `: ${card.campaign}` : ""}</h3>
          <p className="m-0 text-xs text-muted-foreground tabular-nums">{adsPeriod(card)}{card.live ? ` · ${t("live")}` : ""}</p>
        </div>
      </header>
      <section className="flex flex-col gap-3 p-4">
        <div>
          <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground"><Wallet className="size-3.5" aria-hidden />{tm("spend")}</p>
          <p className="m-0 text-3xl font-semibold tracking-tight tabular-nums">{money(card.spend)}</p>
          {prev?.spend ? <div className="text-xs text-muted-foreground"><DeltaHint cur={card.spend} prev={prev.spend} note={t("vsPrevious")} /></div> : null}
        </div>
        <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
          <Tile icon={MessageCircle} label={tm("messages")} value={count(card.messages)} hint={delta(card.messages, prev?.messages)} />
          <Tile icon={Wallet} label={tm("costPerMessage")} value={cost == null ? "—" : money(cost)} hint={cost == null ? null : delta(cost, prev?.cost, true)} />
          <Tile icon={Sparkles} label={tm("leads")} value={count(card.leads)} />
          <Tile icon={CalendarCheck} label={tm("colBooking")} value={count(card.bookings)} />
        </div>
        {card.leads == null ? <p className="m-0 text-xs text-muted-foreground">{t("smaxMissing")}</p> : null}
      </section>
      {card.days.length ? <DayBars card={card} money={money} /> : null}
      {card.groups.map((g) => <Group key={g.verdict} group={g} card={card} money={money} pct={pct} />)}
      {card.groups.length ? <p className="m-0 border-t border-border px-4 py-3 text-xs text-muted-foreground">{t("rule")}</p> : null}
    </article>
  );
}
