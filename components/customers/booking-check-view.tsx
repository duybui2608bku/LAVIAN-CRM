"use client";

import { useState, useTransition } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Segmented, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircleMore, Sparkles } from "lucide-react";

import type { CheckResponse } from "@/app/api/booking-check/route";
import { getBookingChecks, reviewBooking, type BookingCheckData, type DateField } from "@/app/(app)/customers/bookings/check/actions";
import { ChatBubbles } from "@/components/appointments/chat-bubbles";
import { MessagesModal, type MessagesCustomer } from "@/components/appointments/messages-modal";
import { AppDrawer, DRAWER_NARROW } from "@/components/common/app-drawer";
import { DASH, DateTimeCell, OpenIcon, StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { DateRangeFilter, initialRange } from "@/components/common/date-range-filter";
import { SearchInput } from "@/components/common/filter-controls";
import { FilterTabs } from "@/components/common/filter-tabs";
import { NameButton, NamePhone } from "@/components/common/name-phone";
import { Section } from "@/components/common/section";
import { staffLabel, staffOptions } from "@/components/common/user-avatar";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { requestChecks, RunButton, RunStatus, useCheckRun } from "@/components/customers/use-check-run";
import { PageToolbar } from "@/components/layout/page";
import { countGroups, groupOf, GROUPS, resultOf, type BookingCheck, type CheckCounts, type CheckGroup, type CheckRow, type Review } from "@/lib/booking-check";
import { useMoney } from "@/hooks/use-money";
import { matchesNameOrPhone } from "@/lib/customers";
import { groupBy } from "@/lib/group-by";
import { toast } from "@/lib/toast";

const GROUP_COLOR: Record<CheckGroup, string> = { fake: "red", ask: "orange", ok: "green", unchecked: "default" };
const API = "/api/booking-check";

type StaffRow = CheckCounts & { id: string };
type Saved = NonNullable<CheckResponse["checks"]>[number];

export function BookingCheckView() {
  const fmtMoney = useMoney();
  const t = useTranslations("bookingCheck");
  const ta = useTranslations("appointments");
  const locale = useLocale();
  const qc = useQueryClient();
  const [by, setBy] = useState<DateField>("scheduled_at");
  const [range, setRange] = useState(() => initialRange("today"));
  const [staffId, setStaffId] = useState("");
  const [group, setGroup] = useState<CheckGroup | "">("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [chatFor, setChatFor] = useState<MessagesCustomer | null>(null);

  const queryKey = ["booking-checks", by, range.from, range.to];
  const { data, error, isPending, isPlaceholderData } = useQuery({
    queryKey,
    placeholderData: keepPreviousData, // đổi ngày: giữ bảng cũ (mờ) tới khi có dữ liệu mới
    queryFn: async () => {
      const res = await getBookingChecks(by, range.from, range.to);
      if (!res.data) throw new Error(res.error);
      return res.data;
    },
  });
  const all = data?.rows ?? [];
  const staff = data?.staff ?? [];

  const setCheck = (id: string, patch: Partial<BookingCheck>) =>
    qc.setQueriesData<BookingCheckData>({ queryKey: ["booking-checks"] }, (d) => d && {
      ...d,
      rows: d.rows.map((r) => r.id === id ? { ...r, check: { ...(r.check ?? EMPTY_CHECK), ...patch } } : r),
    });

  const { run, failed, start, stop } = useCheckRun<Saved>(API,
    (checks) => checks.forEach(({ appointment_id, ...c }) => setCheck(appointment_id, c)), () => toast.success(t("finished")));

  const q = search.trim().toLowerCase();
  const scoped = all.filter((r) => (!staffId || r.staff_id === staffId)
    && (!q || matchesNameOrPhone(r.customer.full_name, r.customer.phone, q)));
  const rows = scoped.filter((r) => !group || groupOf(r) === group);
  const counts = countGroups(scoped);
  const c360 = useCustomer360({ ids: rows.map((r) => r.customer.id), staff }); // Trước/Tiếp theo danh sách đang lọc
  const todo = scoped.filter((r) => resultOf(r) === "unchecked").map((r) => r.id);

  const byStaff: StaffRow[] = [...groupBy(all, (r) => r.staff_id ?? "")]
    .map(([id, own]) => ({ id, ...countGroups(own) }))
    .sort((a, b) => b.fake - a.fake || b.ask - a.ask || b.total - a.total);

  // Trạng thái chính (Ảo / Cần hỏi lại / Ổn / Chưa kiểm tra) + nguyên nhân; leader đã kết luận thì ghi rõ.
  const statusTag = (r: CheckRow) => { const g = groupOf(r); return <StatusTag color={GROUP_COLOR[g]} label={t(`groups.${g}`)} />; };
  const causeOf = (r: CheckRow) => {
    const k = resultOf(r);
    return [r.check?.review && t("byLeader"), k !== "unchecked" && t(`results.${k}`)].filter(Boolean).join(" · ");
  };
  const reasonOf = (r: CheckRow) => {
    const k = resultOf(r);
    if (k === "unchecked" || k === "arrived") return "";
    if (k === "no_chat") return t("noChatReason");
    return (locale === "vi" ? r.check?.reason_vi : r.check?.reason_en) ?? "";
  };
  const nameCell = (r: CheckRow, className?: string) => <NamePhone className={className} title={r.customer.full_name} phone={r.customer.phone}
    name={<NameButton label={ta("openProfile")} onClick={() => c360.open(r.customer.id)}>{r.customer.full_name}</NameButton>} />;
  const staffCell = (id: string | null) => id ? staffLabel(staff.find((s) => s.id === id)) : t("noStaff");

  const dateCol = (field: DateField, title: string) => ({ title, key: field, width: 110, render: (_: unknown, r: CheckRow) => <DateTimeCell value={r[field]} /> });
  const schedule = dateCol("scheduled_at", t("schedule"));
  const created = dateCol("created_at", t("created"));
  const columns: TableProps<CheckRow>["columns"] = [
    by === "scheduled_at" ? schedule : created, // cột đang lọc đứng đầu
    {
      title: t("customer"), key: "customer", width: 230,
      render: (_, r) => <div className="flex items-center gap-1">
        {nameCell(r, "flex-1")}
        <OpenIcon label={t("open")} onClick={() => setOpenId(r.id)} />
      </div>,
    },
    {
      title: t("messages"), key: "messages", width: 90, align: "center",
      render: (_, r) => r.customer.thread_link
        ? <Button type="text" size="small" aria-label={t("openChat")} title={t("openChat")}
            icon={<MessageCircleMore className="size-4" />} onClick={() => setChatFor(r.customer)} />
        : DASH,
    },
    by === "scheduled_at" ? created : schedule,
    { title: t("staff"), key: "staff", width: 150, render: (_, r) => staffCell(r.staff_id) },
    { title: t("result"), key: "result", width: 130, render: (_, r) => statusTag(r) },
    { title: t("cause"), key: "cause", width: 210, render: (_, r) => causeOf(r) || DASH },
    {
      title: t("reason"), key: "reason", width: 340,
      render: (_, r) => reasonOf(r) ? <p className="line-clamp-2 text-sm" title={reasonOf(r)}>{reasonOf(r)}</p> : DASH,
    },
    {
      title: t("deposit"), key: "deposit", width: 120, align: "right",
      render: (_, r) => r.customer.deposit_amount ? <span className="tabular-nums">{fmtMoney(r.customer.deposit_amount)}</span> : DASH,
    },
  ];

  const num = (key: "total" | CheckGroup, title: string) =>
    ({ title, key, width: 110, align: "right" as const, render: (_: unknown, r: StaffRow) => <span className="tabular-nums">{r[key]}</span> });
  const staffColumns: TableProps<StaffRow>["columns"] = [
    { title: t("staff"), key: "staff", width: 170, render: (_, r) => staffCell(r.id || null) },
    num("total", t("total")),
    ...GROUPS.map((g) => num(g, t(`groups.${g}`))),
  ];

  const opened = openId ? all.find((r) => r.id === openId) : undefined;

  return (
    <>
      <FilterTabs<CheckGroup | ""> value={group} onChange={setGroup} ariaLabel={t("result")}
        items={(["", ...GROUPS] as const).map((g) => ({
          value: g, label: t(`groups.${g || "all"}`), count: g ? counts[g] : counts.total, title: t(`groupHint.${g || "all"}`),
        }))} />
      <PageToolbar>
        <RunButton run={run} start={start} stop={stop} todo={todo} disabled={isPlaceholderData} label={t("run", { n: todo.length })} stopLabel={t("stop")} />
        <Segmented<DateField> aria-label={t("dateBy")} value={by} onChange={setBy}
          options={[{ value: "scheduled_at", label: t("bySchedule") }, { value: "created_at", label: t("byCreated") }]} />
        <DateRangeFilter value={range} onChange={setRange} />
        <SearchInput placeholder={t("search")} value={search} onChange={setSearch} />
        <ClearableSelect value={staffId} onChange={setStaffId} options={staffOptions(staff)}
          placeholder={t("allStaff")} ariaLabel={t("staff")} />
      </PageToolbar>

      <RunStatus run={run} failed={failed} running={(r) => t("running", r)} failedText={(f) => t("failed", f)} />
      {error && <Alert type="error" showIcon title={error.message} />}

      {group && <p className="text-sm text-muted-foreground">{t(`groupHint.${group}`)}</p>}

      <DataTable columns={columns} dataSource={rows} loading={isPending || isPlaceholderData} empty={t("empty")} rowClassName="group" />

      {byStaff.length > 0 && <Section title={t("byStaff")}>
        <DataTable columns={staffColumns} dataSource={byStaff} pageSize={0} />
      </Section>}

      {opened && <CheckDrawer key={opened.id} row={opened} title={nameCell(opened)} tag={statusTag(opened)} cause={causeOf(opened)} reason={reasonOf(opened)} staff={staffCell(opened.staff_id)}
        onChecked={(c) => setCheck(opened.id, c)} onChat={() => setChatFor(opened.customer)} onClose={() => setOpenId(null)} />}
      {c360.modal}
      <MessagesModal customer={chatFor} onClose={() => setChatFor(null)} />
    </>
  );
}

const EMPTY_CHECK: BookingCheck = {
  verdict: null, reason_vi: null, reason_en: null, evidence: [], checked_for: null, checked_at: null, review: null,
};

/** Chi tiết 1 lịch: lý do + tin nhắn làm căn cứ, leader kết luận Thật / Ảo, kiểm tra lại. */
function CheckDrawer({ row, title, tag, cause, reason, staff, onChecked, onChat, onClose }: {
  row: CheckRow;
  title: React.ReactNode;
  tag: React.ReactNode;
  cause: string;
  reason: string;
  staff: React.ReactNode;
  onChecked: (c: Partial<BookingCheck>) => void;
  onChat: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("bookingCheck");
  const [saving, save] = useTransition();
  const [checking, setChecking] = useState(false);
  const c = row.check;
  const evidence = resultOf(row) === "unchecked" ? [] : (c?.evidence ?? []);

  const recheck = async () => {
    setChecking(true);
    const res = await requestChecks<Saved>(API, [row.id]);
    setChecking(false);
    if (res.checks?.[0]) onChecked(res.checks[0]);
    else toast.error(res.error);
  };
  const decide = (value: Review | "none") => save(async () => {
    const review = value === "none" ? null : value;
    const res = await reviewBooking(row.id, review);
    if (res.error) return void toast.error(res.error);
    onChecked({ review });
    toast.success(t("saved"));
  });

  return (
    <AppDrawer open onClose={onClose} size={DRAWER_NARROW} title={title}>
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-y-2 text-sm">
          <dt className="text-muted-foreground">{t("schedule")}</dt>
          <dd className="tabular-nums">{dayjs(row.scheduled_at).format("DD/MM/YYYY HH:mm")}</dd>
          <dt className="text-muted-foreground">{t("created")}</dt>
          <dd className="tabular-nums">{dayjs(row.created_at).format("DD/MM/YYYY HH:mm")}</dd>
          <dt className="text-muted-foreground">{t("staff")}</dt>
          <dd>{staff}</dd>
        </dl>
        <Section title={t("result")} extra={tag}>
          {cause && <p className="text-sm font-medium">{cause}</p>}
          {reason && <p className="text-sm">{reason}</p>}
          {c?.checked_at && <p className="text-xs text-muted-foreground tabular-nums">
            {t("checkedAt", { at: dayjs(c.checked_at).format("DD/MM/YYYY HH:mm") })}
          </p>}
          <div className="flex flex-wrap gap-2">
            {row.customer.thread_link && <Button icon={<MessageCircleMore className="size-4" />} onClick={onChat}>{t("openChat")}</Button>}
            <Button icon={<Sparkles className="size-4" />} loading={checking} onClick={recheck}>{t(c?.verdict ? "recheck" : "check")}</Button>
          </div>
        </Section>
        {evidence.length > 0 && <Section title={t("evidence")}>
          <ChatBubbles className="rounded-lg" messages={evidence.map((e) => ({ ...e, images: [], files: 0 }))} />
        </Section>}
        <Section title={t("review")}>
          <Segmented block disabled={saving} aria-label={t("review")} value={c?.review ?? "none"} onChange={decide}
            options={(["none", "real", "fake"] as const).map((v) => ({ value: v, label: t(`reviews.${v}`) }))} />
        </Section>
      </div>
    </AppDrawer>
  );
}
