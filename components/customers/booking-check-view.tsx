"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Progress, Segmented, type TableProps } from "antd";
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
import { NamePhone } from "@/components/common/name-phone";
import { Section } from "@/components/common/section";
import { staffLabel, staffOptions } from "@/components/common/user-avatar";
import { PageToolbar } from "@/components/layout/page";
import { BATCH, countGroups, groupOf, GROUPS, resultOf, type BookingCheck, type CheckCounts, type CheckGroup, type CheckRow, type Review } from "@/lib/booking-check";
import { formatRupiah } from "@/lib/currency";
import { matchesNameOrPhone } from "@/lib/customers";
import { toast } from "@/lib/toast";

const GROUP_COLOR: Record<CheckGroup, string> = { fake: "red", ask: "orange", ok: "green", unchecked: "default" };
const PARALLEL = 6; // số lô gửi AI cùng lúc
const MAX_ERRORS = 10; // số lịch lỗi tới mức này thì dừng (AI quá tải / hết token), không gọi tiếp vô ích

type StaffRow = CheckCounts & { id: string };

export function BookingCheckView() {
  const t = useTranslations("bookingCheck");
  const locale = useLocale();
  const qc = useQueryClient();
  const [by, setBy] = useState<DateField>("scheduled_at");
  const [range, setRange] = useState(() => initialRange("today"));
  const [staffId, setStaffId] = useState("");
  const [group, setGroup] = useState<CheckGroup | "">("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [chatFor, setChatFor] = useState<MessagesCustomer | null>(null);
  const [run, setRun] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState<{ n: number; error: string } | null>(null);
  const stopped = useRef(false);
  useEffect(() => () => { stopped.current = true; }, []); // rời trang → thôi gửi lịch mới

  const queryKey = ["booking-checks", by, range.from, range.to];
  const { data, error, isPending } = useQuery({
    queryKey,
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

  const q = search.trim().toLowerCase();
  const scoped = all.filter((r) => (!staffId || r.staff_id === staffId)
    && (!q || matchesNameOrPhone(r.customer.full_name, r.customer.phone, q)));
  const rows = scoped.filter((r) => !group || groupOf(r) === group);
  const counts = countGroups(scoped);
  const todo = scoped.filter((r) => resultOf(r) === "unchecked").map((r) => r.id);

  const start = async (ids: string[]) => {
    stopped.current = false;
    setFailed(null);
    setRun({ done: 0, total: ids.length });
    const queue = Array.from({ length: Math.ceil(ids.length / BATCH) }, (_, i) => ids.slice(i * BATCH, (i + 1) * BATCH));
    let errors = 0;
    let lastError = "";
    const halted = () => stopped.current || errors >= MAX_ERRORS;
    await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
      for (let batch = queue.shift(); batch && !halted(); batch = queue.shift()) {
        const res = await requestChecks(batch, halted);
        res.checks?.forEach(({ appointment_id, ...c }) => setCheck(appointment_id, c));
        const missed = batch.length - (res.checks?.length ?? 0);
        if (missed) { errors += missed; lastError = res.error ?? lastError; }
        setRun((r) => r && { ...r, done: r.done + batch.length });
      }
    }));
    setRun(null);
    if (errors) setFailed({ n: errors, error: lastError });
    else if (!stopped.current) toast.success(t("finished"));
  };

  const byStaff: StaffRow[] = [...new Set(all.map((r) => r.staff_id ?? ""))]
    .map((id) => ({ id, ...countGroups(all.filter((r) => (r.staff_id ?? "") === id)) }))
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
  const staffCell = (id: string | null) => id ? staffLabel(staff.find((s) => s.id === id)) : t("noStaff");

  const dateCol = (field: DateField, title: string) => ({ title, key: field, width: 110, render: (_: unknown, r: CheckRow) => <DateTimeCell value={r[field]} /> });
  const schedule = dateCol("scheduled_at", t("schedule"));
  const created = dateCol("created_at", t("created"));
  const columns: TableProps<CheckRow>["columns"] = [
    by === "scheduled_at" ? schedule : created, // cột đang lọc đứng đầu
    {
      title: t("customer"), key: "customer", width: 230,
      render: (_, r) => <div className="flex items-center gap-1">
        <NamePhone className="flex-1" name={r.customer.full_name} phone={r.customer.phone} />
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
      render: (_, r) => r.customer.deposit_amount ? <span className="tabular-nums">{formatRupiah(r.customer.deposit_amount)}</span> : DASH,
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
      <PageToolbar>
        <Segmented<DateField> aria-label={t("dateBy")} value={by} onChange={setBy}
          options={[{ value: "scheduled_at", label: t("bySchedule") }, { value: "created_at", label: t("byCreated") }]} />
        <DateRangeFilter value={range} onChange={setRange} />
        <SearchInput placeholder={t("search")} value={search} onChange={setSearch} />
        <ClearableSelect className="min-w-40" value={staffId} onChange={setStaffId} options={staffOptions(staff)}
          placeholder={t("allStaff")} ariaLabel={t("staff")} />
        {run ? <Button onClick={() => { stopped.current = true; }}>{t("stop")}</Button>
          : <Button type="primary" icon={<Sparkles className="size-4" />} disabled={!todo.length} onClick={() => start(todo)}>
            {t("run", { n: todo.length })}
          </Button>}
      </PageToolbar>

      {run && <div aria-live="polite" className="surface p-3 text-sm">
        {t("running", run)}
        <Progress percent={Math.round((run.done / run.total) * 100)} showInfo={false} size="small" />
      </div>}
      {error && <Alert type="error" showIcon title={error.message} />}
      {failed && <Alert type="warning" showIcon closable title={t("failed", failed)} />}

      {/* Lọc nhanh theo trạng thái kèm số lượng — thay cho thẻ số liệu. */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("result")}>
        {(["", ...GROUPS] as const).map((g) => (
          <Button key={g} aria-pressed={group === g} type={group === g ? "primary" : "default"} ghost={group === g}
            title={t(`groupHint.${g || "all"}`)} onClick={() => setGroup(g)}>
            {t(`groups.${g || "all"}`)} <span className="font-semibold tabular-nums">{g ? counts[g] : counts.total}</span>
          </Button>
        ))}
      </div>
      {group && <p className="text-sm text-muted-foreground">{t(`groupHint.${group}`)}</p>}

      <DataTable columns={columns} dataSource={rows} loading={isPending} empty={t("empty")} rowClassName="group" />

      {byStaff.length > 0 && <Section title={t("byStaff")}>
        <DataTable columns={staffColumns} dataSource={byStaff} pageSize={0} />
      </Section>}

      {opened && <CheckDrawer key={opened.id} row={opened} tag={statusTag(opened)} cause={causeOf(opened)} reason={reasonOf(opened)} staff={staffCell(opened.staff_id)}
        onChecked={(c) => setCheck(opened.id, c)} onChat={() => setChatFor(opened.customer)} onClose={() => setOpenId(null)} />}
      <MessagesModal customer={chatFor} onClose={() => setChatFor(null)} />
    </>
  );
}

const EMPTY_CHECK: BookingCheck = {
  verdict: null, reason_vi: null, reason_en: null, evidence: [], checked_for: null, checked_at: null, review: null,
};

const RATE_WAIT = 20_000; // vượt 30 request / phút → chờ rồi gửi lại lô đó
const RATE_RETRIES = 3;

/** Gửi 1 lô (≤ BATCH lịch) cho AI. `halted`: người dùng bấm Dừng / rời trang → thôi chờ. */
async function requestChecks(ids: string[], halted: () => boolean = () => false): Promise<CheckResponse> {
  try {
    for (let retry = 0; ; retry++) {
      const res = await fetch("/api/booking-check", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }),
      });
      if (res.status !== 429 || retry >= RATE_RETRIES || halted()) return await res.json();
      await new Promise((done) => setTimeout(done, RATE_WAIT));
      if (halted()) return await res.json();
    }
  } catch (error) { // rớt mạng, hoặc máy chủ hết giờ trả về HTML
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/** Chi tiết 1 lịch: lý do + tin nhắn làm căn cứ, leader kết luận Thật / Ảo, kiểm tra lại. */
function CheckDrawer({ row, tag, cause, reason, staff, onChecked, onChat, onClose }: {
  row: CheckRow;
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
    const res = await requestChecks([row.id]);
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
    <AppDrawer open onClose={onClose} size={DRAWER_NARROW}
      title={<NamePhone name={row.customer.full_name} phone={row.customer.phone} />}>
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
