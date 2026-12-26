"use client";

import { useState } from "react";
import { Button, Segmented, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircleMore, Sparkles } from "lucide-react";

import type { PotentialCheckResponse } from "@/app/api/potential-check/route";
import { ChatBubbles } from "@/components/appointments/chat-bubbles";
import { MessagesModal, type MessagesCustomer } from "@/components/appointments/messages-modal";
import { AppDrawer, DRAWER_NARROW } from "@/components/common/app-drawer";
import { DASH, DateTimeCell, OpenIcon, StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { DateRangePicker } from "@/components/common/date-picker";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { FilterTabs } from "@/components/common/filter-tabs";
import { NameButton, NamePhone } from "@/components/common/name-phone";
import { Section } from "@/components/common/section";
import { staffLabel, staffOptions, type StaffRef } from "@/components/common/user-avatar";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { requestChecks, RunButton, RunStatus, useCheckRun } from "@/components/customers/use-check-run";
import { PageToolbar } from "@/components/layout/page";
import { matchesNameOrPhone } from "@/lib/customers";
import { groupBy } from "@/lib/group-by";
import { dayInRange } from "@/lib/kpi";
import { formatPct } from "@/lib/percent";
import {
  countReasonGroups, countReasons, needsReasonCheck, REASON_GROUPS, reasonGroup,
  type PotentialCheck, type PotentialRow, type Reason, type ReasonCounts, type ReasonGroup,
} from "@/lib/potential-check";
import { toast } from "@/lib/toast";

const API = "/api/potential-check";
const GROUP_COLOR: Record<ReasonGroup, string> = { book: "green", lavian: "red", customer: "orange", unknown: "default", unchecked: "default" };
const NO_RANGE = { from: "", to: "" };

type DateField = "follow_up_at" | "created_at";
type Saved = NonNullable<PotentialCheckResponse["checks"]>[number];
type StaffRow = ReasonCounts & { id: string };

export function PotentialCheckView({ rows: loaded, staff }: { rows: PotentialRow[]; staff: StaffRef[] }) {
  const t = useTranslations("potentialCheck");
  const tp = useTranslations("potential");
  const tb = useTranslations("bookingCheck"); // nhãn dùng chung với Kiểm tra booking
  const tc = useTranslations("customers");
  const ta = useTranslations("appointments");
  const locale = useLocale();
  const [now] = useState(() => Date.now());
  const [fresh, setFresh] = useState<ReadonlyMap<string, PotentialCheck>>(new Map()); // kết quả vừa chạy, đè lên bản lúc mở trang
  const [group, setGroup] = useState<ReasonGroup | "">("");
  const [reason, setReason] = useState<Reason | "">("");
  const [dateBy, setDateBy] = useState<DateField>("follow_up_at");
  const [range, setRange] = useState(NO_RANGE);
  const [search, setSearch] = useState("");
  const [staffId, setStaffId] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [chatFor, setChatFor] = useState<MessagesCustomer | null>(null);

  const save = (checks: Saved[]) =>
    setFresh((m) => new Map([...m, ...checks.map(({ customer_id, ...c }) => [customer_id, c] as const)]));
  const { run, failed, start, stop } = useCheckRun<Saved>(API, save, () => toast.success(t("finished")));

  const all = loaded.map((r) => ({ ...r, check: fresh.get(r.id) ?? r.check }));
  const inRange = all.filter((r) => dayInRange(r[dateBy], range.from, range.to));
  const scoped = inRange.filter((r) => (!staffId || r.staff_id === staffId) && matchesNameOrPhone(r.full_name, r.phone, search));
  const rows = scoped.filter((r) => (!group || reasonGroup(r.check) === group) && (!reason || r.check?.verdict === reason));
  const counts = countReasonGroups(scoped);
  const reasons = countReasons(scoped);
  const c360 = useCustomer360({ ids: rows.map((r) => r.id), staff }); // Trước/Tiếp theo danh sách đang lọc
  const analysed = counts.total - counts.unchecked;
  const todo = scoped.filter((r) => needsReasonCheck(r.check, now)).map((r) => r.id);
  const byStaff: StaffRow[] = [...groupBy(inRange, (r) => r.staff_id ?? "")]
    .map(([id, own]) => ({ id, ...countReasonGroups(own) }))
    .sort((a, b) => b.lavian - a.lavian || b.book - a.book || b.total - a.total);

  const groupTag = (r: PotentialRow) => { const g = reasonGroup(r.check); return <StatusTag color={GROUP_COLOR[g]} label={t(`groups.${g}`)} />; };
  const detailOf = (c: PotentialCheck | null) => (c && (locale === "vi" ? c.reason_vi : c.reason_en)) || "";
  const nameCell = (r: PotentialRow, className?: string) => <NamePhone className={className} title={r.full_name} phone={r.phone}
    name={<NameButton label={ta("openProfile")} onClick={() => c360.open(r.id)}>{r.full_name}</NameButton>} />;
  const staffCell = (id: string | null) => id ? staffLabel(staff.find((s) => s.id === id)) : tb("noStaff");

  const columns: TableProps<PotentialRow>["columns"] = [
    {
      title: tb("customer"), key: "customer", width: 230,
      render: (_, r) => <div className="flex items-center gap-1">
        {nameCell(r, "flex-1")}
        <OpenIcon label={tb("open")} onClick={() => setOpenId(r.id)} />
      </div>,
    },
    {
      title: tb("messages"), key: "messages", width: 90, align: "center",
      render: (_, r) => r.thread_link
        ? <Button type="text" size="small" aria-label={tb("openChat")} title={tb("openChat")}
            icon={<MessageCircleMore className="size-4" />} onClick={() => setChatFor(r)} />
        : DASH,
    },
    { title: t("group"), key: "group", width: 150, render: (_, r) => groupTag(r) },
    { title: t("reason"), key: "reason", width: 210, render: (_, r) => r.check ? t(`reasons.${r.check.verdict}`) : DASH },
    {
      title: t("detail"), key: "detail", width: 340,
      render: (_, r) => detailOf(r.check) ? <p className="line-clamp-2 text-sm" title={detailOf(r.check)}>{detailOf(r.check)}</p> : DASH,
    },
    { title: tb("staff"), key: "staff", width: 150, render: (_, r) => staffCell(r.staff_id) },
    { title: tp("colFollowUp"), key: "followUp", width: 120, render: (_, r) => <DateTimeCell value={r.follow_up_at} /> },
    { title: tc("colCreated"), key: "created", width: 120, render: (_, r) => <DateTimeCell value={r.created_at} /> },
  ];

  const num = (key: "total" | ReasonGroup, title: string) =>
    ({ title, key, width: 120, align: "right" as const, render: (_: unknown, r: StaffRow) => <span className="tabular-nums">{r[key]}</span> });
  const staffColumns: TableProps<StaffRow>["columns"] = [
    { title: tb("staff"), key: "staff", width: 170, render: (_, r) => staffCell(r.id || null) },
    num("total", t("total")),
    ...REASON_GROUPS.map((g) => num(g, t(`groups.${g}`))),
  ];

  const opened = openId ? all.find((r) => r.id === openId) : undefined;

  return (
    <>
      <FilterTabs<ReasonGroup | ""> value={group} onChange={(g) => { setGroup(g); setReason(""); }} ariaLabel={t("group")}
        items={(["", ...REASON_GROUPS] as const).map((g) => ({
          value: g, label: t(`groups.${g || "all"}`), count: g ? counts[g] : counts.total, title: t(`groupHint.${g || "all"}`),
        }))} />
      <PageToolbar>
        <RunButton run={run} start={start} stop={stop} todo={todo} label={t("run", { n: todo.length })} stopLabel={tb("stop")} />
        <Segmented<DateField> aria-label={tp("dateBy")} value={dateBy} onChange={setDateBy}
          options={[{ value: "follow_up_at", label: tp("byFollowUp") }, { value: "created_at", label: tc("colCreated") }]} />
        <DateRangePicker from={range.from} to={range.to} onChange={setRange} />
        <SearchInput placeholder={tb("search")} value={search} onChange={setSearch} />
        <ClearableSelect value={staffId} onChange={setStaffId} options={staffOptions(staff)} placeholder={tb("allStaff")} ariaLabel={tb("staff")} />
        <ClearFilters show={!!(group || reason || search || staffId || range.from || range.to)}
          onClick={() => { setGroup(""); setReason(""); setSearch(""); setStaffId(""); setRange(NO_RANGE); }} />
      </PageToolbar>

      <RunStatus run={run} failed={failed} running={(r) => t("running", r)} failedText={(f) => t("failed", f)} />
      {group && <p className="text-sm text-muted-foreground">{t(`groupHint.${group}`)}</p>}

      {reasons.length > 0 && <Section title={t("byReason", { n: analysed })} className="surface p-4">
        <ul className="grid gap-x-6 gap-y-1 md:grid-cols-2">
          {reasons.map(({ reason: r, n }) => {
            const pct = formatPct(n / analysed, locale);
            return <li key={r}>
              {/* Bấm lý do → lọc bảng bên dưới; bấm lại → bỏ lọc. */}
              <button type="button" aria-pressed={reason === r} onClick={() => { setGroup(""); setReason(reason === r ? "" : r); }}
                className="grid min-h-9 w-full grid-cols-[minmax(0,1fr)_5rem_5rem] items-center gap-3 rounded-md px-2 text-start text-sm hover:bg-muted aria-pressed:bg-muted aria-pressed:font-medium pointer-coarse:min-h-11">
                <span className="truncate">{t(`reasons.${r}`)}</span>
                <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-primary" style={{ width: pct }} />
                </span>
                <span className="text-end tabular-nums">{n} <span className="text-muted-foreground">({pct})</span></span>
              </button>
            </li>;
          })}
        </ul>
      </Section>}

      <DataTable columns={columns} dataSource={rows} empty={tp("empty")} rowClassName="group" />

      {byStaff.length > 0 && <Section title={tb("byStaff")}>
        <DataTable columns={staffColumns} dataSource={byStaff} pageSize={0} />
      </Section>}

      {opened && <ReasonDrawer key={opened.id} row={opened} title={nameCell(opened)} tag={groupTag(opened)} detail={detailOf(opened.check)} staff={staffCell(opened.staff_id)}
        onChecked={save} onChat={() => setChatFor(opened)} onClose={() => setOpenId(null)} />}
      {c360.modal}
      <MessagesModal customer={chatFor} onClose={() => setChatFor(null)} />
    </>
  );
}

/** Chi tiết 1 khách: lý do + tin nhắn làm căn cứ, phân tích lại. */
function ReasonDrawer({ row, title, tag, detail, staff, onChecked, onChat, onClose }: {
  row: PotentialRow;
  title: React.ReactNode;
  tag: React.ReactNode;
  detail: string;
  staff: React.ReactNode;
  onChecked: (checks: Saved[]) => void;
  onChat: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("potentialCheck");
  const tp = useTranslations("potential");
  const tb = useTranslations("bookingCheck");
  const tc = useTranslations("customers");
  const [checking, setChecking] = useState(false);
  const c = row.check;

  const recheck = async () => {
    setChecking(true);
    const res = await requestChecks<Saved>(API, [row.id]);
    setChecking(false);
    if (res.checks?.length) onChecked(res.checks);
    else toast.error(res.error);
  };

  return (
    <AppDrawer open onClose={onClose} size={DRAWER_NARROW} title={title}>
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-y-2 text-sm">
          <dt className="text-muted-foreground">{tp("byFollowUp")}</dt>
          <dd className="tabular-nums">{row.follow_up_at ? dayjs(row.follow_up_at).format("DD/MM/YYYY HH:mm") : DASH}</dd>
          <dt className="text-muted-foreground">{tc("colCreated")}</dt>
          <dd className="tabular-nums">{dayjs(row.created_at).format("DD/MM/YYYY HH:mm")}</dd>
          <dt className="text-muted-foreground">{tb("staff")}</dt>
          <dd>{staff}</dd>
        </dl>
        <Section title={t("reason")} extra={tag}>
          {c && <p className="text-sm font-medium">{t(`reasons.${c.verdict}`)}</p>}
          {detail && <p className="text-sm">{detail}</p>}
          {c && <p className="text-xs text-muted-foreground tabular-nums">
            {t("checkedAt", { at: dayjs(c.checked_at).format("DD/MM/YYYY HH:mm") })}
          </p>}
          <div className="flex flex-wrap gap-2">
            {row.thread_link && <Button icon={<MessageCircleMore className="size-4" />} onClick={onChat}>{tb("openChat")}</Button>}
            <Button icon={<Sparkles className="size-4" />} loading={checking} onClick={recheck}>{t(c ? "recheck" : "check")}</Button>
          </div>
        </Section>
        {!!c?.evidence.length && <Section title={tb("evidence")}>
          <ChatBubbles className="rounded-lg" messages={c.evidence.map((e) => ({ ...e, images: [], files: 0 }))} />
        </Section>}
      </div>
    </AppDrawer>
  );
}
