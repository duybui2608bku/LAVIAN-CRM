"use client";

import { useState, useTransition } from "react";
import { Button, Collapse, Empty, Form, Image, Input, Radio, Select } from "antd";
import { CalendarDays, CreditCard, History, Lightbulb, Plus, ReceiptText, Route, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dayjs from "dayjs";
import { addCustomerNeed, addPortraitNote, setNeedStatus } from "@/app/(app)/customers/customer-360-actions";
import { NoPurchaseReasonText, VisitStatusTag } from "@/components/appointments/status-tags";
import { CardStatusTag, DueText, usageOf } from "@/components/cards/card-drawer";
import { DASH, StatusTag } from "@/components/common/cells";
import { Section } from "@/components/common/section";
import { staffName, type StaffRef } from "@/components/common/user-avatar";
import { kindText, TourStatusTag } from "@/components/tour/tour-drawer";
import { cardMoney, customerCardMoney, isTourable } from "@/lib/cards";
import { useMoney } from "@/hooks/use-money";
import { latestPortrait, portraitText } from "@/lib/customer-360";
import { toast } from "@/lib/toast";
import { useServiceGroups } from "@/components/common/service-groups";
import {
  NEED_ORIGINS, NEED_STATUSES, NEED_STATUS_COLORS, PORTRAIT_FIELDS, PORTRAIT_SOURCES,
  type Customer360, type Customer360Appointment, type Customer360Card, type NeedOrigin, type NeedStatus, type PortraitSource,
} from "@/types/customer-360";

const fmt = (iso: string, f = "DD/MM/YYYY HH:mm") => dayjs(iso).format(f);
const serviceName = (data: Customer360, id: string) => data.services.find((s) => s.id === id)?.name ?? "";

/** Nguồn chân dung (Khách nói / NV nhận định / AI) — chữ phụ sau nội dung. */
export function SourceTag({ source }: { source: PortraitSource }) {
  const t = useTranslations("c360.portrait.source");
  return <span className="text-xs text-muted-foreground">· {t(source)}</span>;
}

/** Tên nhân viên dạng chuỗi (ghép vào dòng chữ); không có → "—". */
const nameOf = (staff: StaffRef[], id: string | null | undefined) => (id && staff.find((s) => s.id === id)?.user_name) || "—";

/** Dòng tên dịch vụ của lịch: "Sulam Alis – 9D Brows". */
function useApptServices(data: Customer360) {
  const groups = useServiceGroups();
  return (a: Customer360Appointment) => [
    groups.label(a.service_categories),
    a.service_ids.map((id) => { const s = data.services.find((x) => x.id === id); return s ? s.name : ""; }).filter(Boolean).join(", "),
  ].filter(Boolean).join(" – ");
}

// ─────────────────────────── Tổng quan ───────────────────────────

export function OverviewTab({ data, staff }: { data: Customer360; staff: StaffRef[] }) {
  const t = useTranslations("c360");
  const ta = useTranslations("appointments");
  const tt = useTranslations("tour");
  const services = useApptServices(data);
  // Thông tin cơ bản (nguồn, liên hệ đầu, người phụ trách) nằm ở đầu popup (Header).
  return <div className="flex flex-col gap-6">
    {data.can.finance && <FinanceTotal data={data} />}
    <Section title={t("appointments", { count: data.appointments.length })} icon={CalendarDays}>
      {data.appointments.length ? <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {data.appointments.map((a) => {
          const d = dayjs(a.scheduled_at);
          return <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
            {/* Ô ngày: ngày to + tháng/năm nhỏ — dò lịch theo mắt nhanh hơn chuỗi ngày giờ. */}
            <div className="flex w-16 shrink-0 flex-col items-center rounded-md bg-accent py-1.5 text-primary tabular-nums">
              <span className="text-base font-semibold leading-none">{d.format("DD")}</span>
              <span className="mt-1 text-xs leading-none">{d.format("MM/YYYY")}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium tabular-nums">{d.format("HH:mm")}</span>
                <span className="min-w-0 truncate">{services(a) || DASH}</span>
                <span className="ms-auto"><VisitStatusTag status={a.visit_status} /></span>
              </div>
              <NoPurchaseReasonText appointment={a} className="mt-1" />
              {/* Người thực hiện: Telesales · Sales · Master + người thực hiện thêm kèm vai trò. */}
              <p className="mt-1 text-xs text-muted-foreground">
                {t("performers")}: {[
                  a.staff_id && `${nameOf(staff, a.staff_id)} · ${ta("staff")}`,
                  a.sales_id && `${nameOf(staff, a.sales_id)} · ${ta("sales")}`,
                  a.technician_id && `${nameOf(staff, a.technician_id)} · ${ta("master")}`,
                  ...a.performers.map((p) => `${nameOf(staff, p.profile_id)} · ${ta(`performerRoles.${p.role}`)}`),
                ].filter(Boolean).join(", ") || "—"}
              </p>
            </div>
          </li>;
        })}
      </ul> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noAppointments")} />}
    </Section>
    {/* Tour (buổi làm) nối theo customer_id — chỉ hiện khi có (RLS lọc theo quyền tour / thẻ). */}
    {data.tours.length > 0 && <Section title={t("tours", { count: data.tours.length })} icon={Route}>
      <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {/* Cột cố định: Ngày · DV · Loại · Master · Trạng thái — các dòng thẳng hàng. */}
        {data.tours.map((r) => {
          const kind = kindText(tt, r);
          return <li key={r.id} className="grid grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2.5 sm:grid-cols-[88px_minmax(0,1fr)_160px_auto]">
            <span className="text-muted-foreground tabular-nums">{fmt(r.tour_date, "DD/MM/YYYY")}</span>
            <span className="truncate">
              <span className="font-medium">{serviceName(data, r.service_id) || DASH}</span>
              {kind && <span className="text-muted-foreground"> · {kind}</span>}
            </span>
            <span className="min-w-0 max-sm:hidden">{staffName(staff, r.technician_id)}</span>
            <span className="justify-self-end"><TourStatusTag tour={r} /></span>
          </li>;
        })}
      </ul>
    </Section>}
    {/* Buổi làm ghi trên sheet cũ (trước CRM) — chỉ xem, không phải tour. */}
    {data.customer.sheet_sessions.length > 0 && <Section title={t("sheetSessions", { count: data.customer.sheet_sessions.length })} icon={History}>
      <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {data.customer.sheet_sessions.map((s) => <li key={`${s.tab}!${s.row}`} className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 px-3 py-2.5">
          <span className="text-muted-foreground tabular-nums">{s.date ? fmt(s.date, "DD/MM/YYYY") : DASH}</span>
          <div className="min-w-0">
            <div className="font-medium">{s.steps.join(" → ")}</div>
            {s.service && <div className="text-xs text-muted-foreground">{s.service}</div>}
            {s.note && <div className="text-xs text-muted-foreground">{s.note}</div>}
          </div>
        </li>)}
      </ul>
    </Section>}
  </div>;
}

// ─────────────────────────── Chân dung ───────────────────────────

type PortraitValues = { text: string; source: (typeof PORTRAIT_SOURCES)[number] };

export function PortraitTab({ data, staff, onSaved }: { data: Customer360; staff: StaffRef[]; onSaved: () => void }) {
  const t = useTranslations("c360.portrait");
  const locale = useLocale();
  const [form] = Form.useForm<PortraitValues>();
  const [pending, start] = useTransition();
  const latest = latestPortrait(data.portrait);

  // Nhân viên ghi chú thô — AI tự nhận ra thuộc mục chân dung nào.
  const save = (v: PortraitValues) => start(async () => {
    const res = await addPortraitNote(data.customer.id, v);
    if (res.error) return void toast.error(res.error);
    if (res.warning) toast.warning(t("aiFailed", { reason: res.warning }));
    else if (!res.fields?.length) toast.warning(t("aiNothing"));
    else toast.success(t("saved", { fields: res.fields.map((f) => t(`fields.${f}`)).join(", ") }));
    form.resetFields(["text"]);
    onSaved();
  });

  return <div className="flex flex-col gap-5">
    {/* Chỉ xem (Master): không có ô ghi chân dung. */}
    {data.can.edit && <Form form={form} layout="vertical" requiredMark={false} disabled={pending} onFinish={save}
      initialValues={{ source: "customer" }} className="rounded-lg border border-border bg-muted/40 p-4">
      <Form.Item name="source" label={t("sourceLabel")}>
        <Radio.Group optionType="button" options={PORTRAIT_SOURCES.map((s) => ({ value: s, label: t(`source.${s}`) }))} />
      </Form.Item>
      <Form.Item name="text" label={t("text")} extra={t("textHint")}
        rules={[{ required: true, whitespace: true, message: t("text") }, { max: 1000 }]}>
        <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} maxLength={1000} showCount placeholder={t("textPlaceholder")} />
      </Form.Item>
      <div className="flex justify-end">
        <Button type="primary" htmlType="submit" loading={pending}>{pending ? t("analyzing") : t("add")}</Button>
      </div>
    </Form>}

    <div className="grid gap-3 sm:grid-cols-2">
      {PORTRAIT_FIELDS.map((f) => {
        const cur = latest[f];
        const all = data.portrait.filter((e) => e.field === f); // mới nhất trước
        return <section key={f} className="rounded-lg border border-border p-3 text-sm">
          <h4 className="font-semibold">{t(`fields.${f}`)}</h4>
          {cur ? <>
            <p className="mt-1 whitespace-pre-wrap">{portraitText(cur, locale)} <SourceTag source={cur.source} /></p>
            {cur.message_ref && <blockquote className="mt-1 border-s-2 border-border ps-2 text-xs text-muted-foreground">“{cur.message_ref.text}”</blockquote>}
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">{nameOf(staff, cur.created_by)} · {fmt(cur.created_at)}</p>
            {all.length > 1 && <Collapse ghost size="small" className="-mx-3 mt-1" items={[{
              key: "h", label: <span className="text-xs">{t("history", { count: all.length })}</span>,
              children: <ul className="flex flex-col gap-2 text-xs">{all.map((e) => <li key={e.id}>
                <div className="text-muted-foreground tabular-nums">{fmt(e.created_at)} · {nameOf(staff, e.created_by)} <SourceTag source={e.source} /></div>
                <p className="whitespace-pre-wrap">{portraitText(e, locale)}</p>
              </li>)}</ul>,
            }]} />}
          </> : <p className="mt-1 text-muted-foreground">{t("empty")}</p>}
        </section>;
      })}
    </div>
  </div>;
}

// ─────────────────────────── Dịch vụ & Upsell ───────────────────────────

type NeedValues = { title: string; service_id?: string; origin: NeedOrigin };

export function ServicesTab({ data, staff, onSaved }: { data: Customer360; staff: StaffRef[]; onSaved: () => void }) {
  const t = useTranslations("c360.needs");
  const tc = useTranslations("common");
  const [form] = Form.useForm<NeedValues>();
  const [adding, setAdding] = useState(false);
  const [pending, start] = useTransition();

  const add = (v: NeedValues) => start(async () => {
    const res = await addCustomerNeed(data.customer.id, { title: v.title, service_id: v.service_id ?? null, origin: v.origin });
    if (res.error) return void toast.error(res.error);
    toast.success(t("saved"));
    form.resetFields();
    setAdding(false);
    onSaved();
  });
  const changeStatus = (id: string, status: (typeof NEED_STATUSES)[number]) => start(async () => {
    const res = await setNeedStatus(id, status);
    if (res.error) return void toast.error(res.error);
    onSaved();
  });

  return <div className="flex flex-col gap-5">
    <PurchasedServices data={data} />
    <Section title={t("title")} icon={Lightbulb}
      extra={data.can.edit && !adding && <Button size="small" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("add")}</Button>}>
      {adding && <Form form={form} layout="vertical" requiredMark={false} disabled={pending} onFinish={add}
        initialValues={{ origin: "customer_asked" }} className="rounded-lg border border-border bg-muted/40 p-4">
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="title" label={t("name")} rules={[{ required: true, whitespace: true, message: t("name") }, { max: 200 }]}>
            <Input placeholder={t("namePlaceholder")} maxLength={200} autoFocus />
          </Form.Item>
          <Form.Item name="service_id" label={t("service")}>
            <Select allowClear showSearch={{ optionFilterProp: "label" }}
              options={data.services.filter((s) => s.is_active).map((s) => ({ value: s.id, label: s.name }))} />
          </Form.Item>
        </div>
        <Form.Item name="origin" label={t("originLabel")}>
          <Radio.Group optionType="button" options={NEED_ORIGINS.map((o) => ({ value: o, label: t(`origin.${o}`) }))} />
        </Form.Item>
        <div className="flex justify-end gap-2">
          <Button onClick={() => setAdding(false)}>{tc("cancel")}</Button>
          <Button type="primary" htmlType="submit" loading={pending}>{t("add")}</Button>
        </div>
      </Form>}
      {data.needs.length ? <ul className="flex flex-col gap-2">
        {data.needs.map((n) => <li key={n.id} className="rounded-lg border border-border p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{n.title}</span>
            <span className="text-xs text-muted-foreground">{t(`origin.${n.origin}`)}</span>
            {data.can.edit ? <Select size="small" value={n.status} className="ms-auto min-w-32" aria-label={t("history")} disabled={pending}
              onChange={(s) => changeStatus(n.id, s)}
              options={NEED_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))}
              // Option chữ trần; giá trị đang chọn hiện tag màu trạng thái.
              labelRender={({ value }) => <StatusTag color={NEED_STATUS_COLORS[value as NeedStatus]} label={t(`status.${value}`)} />} />
              : <StatusTag className="ms-auto" color={NEED_STATUS_COLORS[n.status]} label={t(`status.${n.status}`)} />}
          </div>
          {/* Lịch sử đổi trạng thái: mốc → mốc. */}
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {n.history.map((h) => `${t(`status.${h.status}`)} ${fmt(h.at, "DD/MM")}`).join(" → ")}
          </p>
        </li>)}
      </ul> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("empty")} />}
    </Section>
    {data.can.finance && <FinanceZones data={data} staff={staff} />}
  </div>;
}

/** Dịch vụ đã mua: mọi dòng của thẻ chưa huỷ — đã dùng x/y buổi (đếm tour gắn dòng thẻ), DV đã hoàn gạch ngang. */
function PurchasedServices({ data }: { data: Customer360 }) {
  const t = useTranslations("c360");
  const tc = useTranslations("cards");
  const groups = useServiceGroups();
  const used = usageOf(data.tours);
  const rows = data.cards.filter((c) => !c.cancelled_at).flatMap((card) => card.items.map((item) => ({ card, item })));
  if (!rows.length) return null;
  return <Section title={t("purchased")} icon={ShoppingBag}>
    <ul className="divide-y divide-border rounded-lg border border-border text-sm">
      {rows.map(({ card, item }) => {
        const s = data.services.find((x) => x.id === item.service_id);
        const n = used(item.id);
        return <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2">
          <div className="min-w-0">
            <div className={item.refunded_at ? "font-medium line-through opacity-60" : "font-medium"}>{s?.name ?? DASH}</div>
            <div className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
              <span>{[s && groups.name(s.group_id), card.code].filter(Boolean).join(" · ")}</span>
              {/* Upsale: DV bán thêm vào thẻ đã có sẵn (cùng kiểu drawer thẻ). */}
              {item.is_upsale ? <>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-0.5 font-medium text-success" title={tc("upsaleHint")}>
                  <TrendingUp className="size-3.5" aria-hidden />{tc("upsale")}
                </span>
              </> : null}
            </div>
          </div>
          {/* Mực / phí Master không tạo tour → không có buổi. */}
          {isTourable(item) && !item.refunded_at ? <span className={`shrink-0 tabular-nums ${n >= item.sessions ? "text-success" : "text-muted-foreground"}`}>
            {tc("usedSessions", { used: n, total: item.sessions })}
          </span> : null}
        </li>;
      })}
    </ul>
  </Section>;
}

/** Có `can.finance` → server đã select đủ cột tiền của thẻ (xem `cardFields`). */
type MoneyCard = Customer360Card & {
  deposit_used: number;
  items: (Customer360Card["items"][number] & { price: number; refund_amount: number | null })[];
  payments: NonNullable<Customer360Card["payments"]>;
};
const moneyCards = (data: Customer360) => data.cards as MoneyCard[];

/** Tổng tích luỹ từ thẻ chưa huỷ: Giá trị thẻ · Đã thu (gồm cọc chưa trừ) · Công nợ. */
function FinanceTotal({ data }: { data: Customer360 }) {
  const fmtMoney = useMoney();
  const t = useTranslations("c360.finance");
  const tc = useTranslations("cards");
  const ta = useTranslations("appointments");
  const f = customerCardMoney(moneyCards(data), data.customer.deposit_amount);
  // % đã thu trên giá trị thẻ — thanh nhỏ dưới ô Đã thu.
  const pct = f.value > 0 ? Math.min(100, Math.round((f.collected / f.value) * 100)) : null;
  const owing = f.due !== null && f.due > 0;
  const cells: [string, React.ReactNode, React.ReactNode?, string?][] = [
    [tc("value"), fmtMoney(f.value)],
    [tc("collected"), fmtMoney(f.collected), pct !== null && <div className="mt-2 flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-muted-foreground tabular-nums">{pct}%</span>
    </div>],
    [f.due !== null && f.due < 0 ? tc("refundOwed") : tc("due"), f.due === null ? ta("dueUnknown") : <DueText due={f.due} />,
      null, owing ? "border-warning/40 bg-warning/5" : undefined],
  ];
  return <Section title={t("total")} icon={Wallet}>
    <div className="grid gap-3 sm:grid-cols-3">
      {cells.map(([label, v, footer, tone]) => <div key={label} className={`rounded-lg border border-border p-3 ${tone ?? ""}`}>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="mt-1 text-lg font-semibold leading-tight tabular-nums">{v}</div>
        {footer}
      </div>)}
    </div>
    {f.depositLeft > 0 && <p className="mt-2 text-xs text-muted-foreground tabular-nums">{t("depositLeft", { amount: fmtMoney(f.depositLeft) })}</p>}
  </Section>;
}

/** Tài chính: Tổng tích luỹ · Thẻ liệu trình · Lịch sử thanh toán (cọc + từng lần thu / hoàn ở thẻ, kèm ảnh). */
function FinanceZones({ data, staff }: { data: Customer360; staff: StaffRef[] }) {
  const fmtMoney = useMoney();
  const t = useTranslations("c360.finance");
  const tc = useTranslations("cards");
  const cards = moneyCards(data);
  const used = usageOf(data.tours);
  // Thẻ đã huỷ không tính tiền (khớp Tổng tích luỹ + báo cáo doanh thu).
  const payments = cards.filter((c) => !c.cancelled_at).flatMap((c) => c.payments.map((p) => ({ ...p, code: c.code })))
    .sort((a, b) => b.paid_at.localeCompare(a.paid_at));
  // Cọc: nguồn duy nhất = customers.deposit_amount; thẻ chỉ ghi phần đã trừ (deposit_used).
  const deposit = data.customer.deposit_amount ?? 0;
  const depositUsed = cards.filter((c) => !c.cancelled_at).reduce((s, c) => s + c.deposit_used, 0);
  const proof = data.customer.payment_confirm_url;
  const amount = (v: number) => <span className={`shrink-0 tabular-nums ${v < 0 ? "text-destructive" : "text-success"}`}>
    {v < 0 ? `− ${fmtMoney(-v)}` : fmtMoney(v)}</span>;
  const thumb = (url: string) => <Image key={url} src={url} alt="" width={40} height={40} className="rounded object-cover" />;
  return <>
    <FinanceTotal data={data} />
    <Section title={t("cards", { count: cards.length })} icon={CreditCard}>
      {cards.length ? <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {cards.map((c) => {
          const m = cardMoney(c);
          return <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <span className="font-medium">{c.code}</span>
            <CardStatusTag card={c} used={used} />
            <span className="text-muted-foreground tabular-nums">{fmt(c.created_at, "DD/MM/YYYY")}</span>
            <span className="ms-auto flex flex-wrap items-center gap-x-3 tabular-nums">
              <span><span className="text-muted-foreground">{tc("value")}</span> {fmtMoney(m.value)}</span>
              <span><span className="text-muted-foreground">{tc("collected")}</span> {fmtMoney(m.collected)}</span>
              <span><span className="text-muted-foreground">{tc("due")}</span> <DueText due={m.due} /></span>
            </span>
          </li>;
        })}
      </ul> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noCards")} />}
    </Section>
    <Section title={t("payments")} icon={ReceiptText}>
      {deposit > 0 || payments.length ? <Image.PreviewGroup>
        <ul className="divide-y divide-border rounded-lg border border-border text-sm">
          {deposit > 0 && <li className="flex items-center justify-between gap-3 px-3 py-2">
            <div className="flex items-center gap-2">{proof && thumb(proof)}<div>
              <div>{t("deposit")}</div>
              {depositUsed > 0 && <div className="text-xs text-muted-foreground tabular-nums">
                {t("depositSplit", { used: fmtMoney(depositUsed), left: fmtMoney(Math.max(deposit - depositUsed, 0)) })}
              </div>}
            </div></div>
            {amount(deposit)}
          </li>}
          {payments.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="tabular-nums">{fmt(p.paid_at, "DD/MM/YYYY")}</span> · {tc(`method.${p.method}`)} · {p.code}
                {p.created_by && <span className="text-muted-foreground">{nameOf(staff, p.created_by)}</span>}
              </div>
              {p.note && <div className="text-xs text-muted-foreground">{p.note}</div>}
              {p.images.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{p.images.map(thumb)}</div>}
            </div>
            {amount(p.amount)}
          </li>)}
        </ul>
      </Image.PreviewGroup> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noPayments")} />}
    </Section>
  </>;
}
