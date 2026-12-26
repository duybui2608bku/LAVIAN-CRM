"use client";

import { useState, useTransition } from "react";
import { Button, Form, Input, type TableProps } from "antd";
import { HandCoins, Handshake, Plus, ReceiptText, Trash2, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dayjs from "dayjs";

import { addReferralPayout, createReferrer, deleteReferralPayout, deleteReferrer, updateReferrer } from "@/app/(app)/referrals/actions";
import { DASH, OpenIcon, StatusTag } from "@/components/common/cells";
import { ConfirmAction } from "@/components/common/confirm-action";
import { DataTable } from "@/components/common/data-table";
import { SearchInput } from "@/components/common/filter-controls";
import { FormDrawer } from "@/components/common/form-drawer";
import { MoneyInput, RupiahTarget } from "@/components/common/money-input";
import { NameButton, NamePhone } from "@/components/common/name-phone";
import { useCan } from "@/components/common/permissions";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { staffName, type StaffRef } from "@/components/common/user-avatar";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { useMoney } from "@/hooks/use-money";
import { CUSTOMER_OPTIONS } from "@/lib/customer-options";
import { matchesNameOrPhone, optionLabel } from "@/lib/customers";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { REFERRAL_RATE, referralRows, type ReferralRow } from "@/lib/referrals";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { ReferralPayout, ReferredCustomer, Referrer } from "@/types/referral";

/** Còn phải trả: âm (đã chi dư do hoàn tiền) = đỏ, 0 = màu phụ. */
const owedCls = (v: number) => cn("tabular-nums", v < 0 ? "text-destructive" : v === 0 && "text-muted-foreground");

/** Trang Người giới thiệu: mỗi người 1 dòng (khách, tiền thực thu, hoa hồng, đã chi, còn phải trả) + drawer chi tiết / sổ chi. */
export function ReferralsView({ referrers, customers, payouts, staff, isAdmin }: {
  referrers: Referrer[];
  customers: ReferredCustomer[];
  payouts: ReferralPayout[];
  staff: StaffRef[];
  isAdmin: boolean;
}) {
  const fmtMoney = useMoney();
  const t = useTranslations("referrals");
  const canEdit = useCan()("referrals.edit");
  const [search, setSearch] = useState("");
  // undefined = đóng, null = thêm mới, id = xem / sửa (lấy dòng mới nhất sau mỗi lần revalidate).
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);

  const rows = referralRows(referrers, customers, payouts);
  const shown = rows.filter((r) => matchesNameOrPhone(r.full_name, r.phone, search));
  const sum = (k: "commission" | "paid" | "owed") => shown.reduce((s, r) => s + r[k], 0);
  // Khách được giới thiệu (trong drawer) → hồ sơ 360°; Trước/Tiếp theo danh sách của người đang mở.
  const c360 = useCustomer360({ ids: customers.filter((c) => c.referrer_id === openId).map((c) => c.customer_id), staff });

  const columns: TableProps<ReferralRow>["columns"] = [
    { title: t("referrer"), width: 260, render: (_, r) => <div className="flex items-center gap-1">
      <NamePhone name={r.full_name} phone={r.phone} className="flex-1" />
      <OpenIcon label={t("detail")} onClick={() => setOpenId(r.id)} />
    </div> },
    { title: t("customers"), width: 110, align: "right", render: (_, r) => <span className="tabular-nums">{r.customers}</span> },
    { title: t("buyers"), width: 110, align: "right", render: (_, r) => <span className="tabular-nums">{r.buyers}</span> },
    { title: t("collected"), width: 150, align: "right", render: (_, r) => fmtMoney(r.collected) },
    { title: t("commission", { rate: REFERRAL_RATE * 100 }), width: 150, align: "right", render: (_, r) => fmtMoney(r.commission) },
    { title: t("paid"), width: 150, align: "right", render: (_, r) => fmtMoney(r.paid) },
    { title: t("owed"), width: 150, align: "right", render: (_, r) => <span className={owedCls(r.owed)}>{fmtMoney(r.owed)}</span> },
  ];

  return <Page>
    <PageHeader title={t("title")} />
    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
      <StatCard label={t("count")} value={shown.length} icon={Handshake} />
      <StatCard label={t("commission", { rate: REFERRAL_RATE * 100 })} value={fmtMoney(sum("commission"))} icon={ReceiptText} iconTone="info" />
      <StatCard label={t("paid")} value={fmtMoney(sum("paid"))} icon={HandCoins} iconTone="success" />
      <StatCard label={t("owed")} value={fmtMoney(sum("owed"))} icon={Wallet} iconTone="warning" />
    </div>
    <PageToolbar>
      {canEdit && <Button type="primary" icon={<Plus className="size-4" />} onClick={() => setOpenId(null)}>{t("add")}</Button>}
      <SearchInput value={search} placeholder={t("search")} onChange={setSearch} />
    </PageToolbar>
    <DataTable<ReferralRow> columns={columns} dataSource={shown} empty={t("empty")} rowClassName="group" />
    {openId !== undefined && <ReferrerDrawer row={openId ? rows.find((r) => r.id === openId) ?? null : null}
      customers={customers.filter((c) => c.referrer_id === openId)} payouts={payouts.filter((p) => p.referrer_id === openId)}
      staff={staff} canEdit={canEdit} isAdmin={isAdmin} onProfile={c360.open} onClose={() => setOpenId(undefined)} />}
    {c360.modal}
  </Page>;
}

/** Drawer người giới thiệu: sửa thông tin (referrals.edit), khách được giới thiệu, sổ chi hoa hồng. `row` null = thêm mới. */
function ReferrerDrawer({ row, customers, payouts, staff, canEdit, isAdmin, onProfile, onClose }: {
  row: ReferralRow | null;
  customers: ReferredCustomer[];
  payouts: ReferralPayout[];
  staff: StaffRef[];
  canEdit: boolean;
  isAdmin: boolean;
  onProfile: (customerId: string) => void; // mở hồ sơ 360°
  onClose: () => void;
}) {
  const fmtMoney = useMoney();
  const t = useTranslations("referrals");
  const tt = useTranslations("tour");
  const locale = useLocale();
  const [form] = Form.useForm<{ full_name: string; phone: string; note: string }>();
  const [pending, start] = useTransition();
  const [amount, setAmount] = useState<number | null>(row && row.owed > 0 ? row.owed : null);
  const [note, setNote] = useState("");

  const run = (action: () => Promise<{ error?: string }>, ok: string, then?: () => void) =>
    start(async () => {
      const res = await action();
      if (res.error) return void toast.error(res.error);
      toast.success(ok);
      then?.();
    });

  const save = (v: { full_name: string; phone: string; note: string }) => row
    ? run(() => updateReferrer(row.id, v), t("saved"), onClose)
    : run(() => createReferrer(v), t("saved"), onClose);

  const stage = (value: string) => {
    const o = CUSTOMER_OPTIONS.find((x) => x.kind === "stage" && x.value === value);
    return <StatusTag color={o?.color} label={o ? optionLabel(o, locale) : value} />;
  };

  // Rộng hơn drawer form thường: 3 ô số tiền + danh sách khách có cột tiền.
  return <FormDrawer open onClose={onClose} pending={pending} width={480}
    onSubmit={canEdit ? () => form.submit() : undefined}
    footerExtra={canEdit && row && row.customers === 0 && row.paid === 0
      ? <ConfirmAction title={t("deleteConfirm")} onConfirm={() => run(() => deleteReferrer(row.id), t("deleted"), onClose)}>
        <Button danger icon={<Trash2 className="size-4" />}>{t("delete")}</Button>
      </ConfirmAction> : null}>
    {row && <div className="mb-5 grid grid-cols-3 gap-2">
      <StatCard label={t("commission", { rate: REFERRAL_RATE * 100 })} value={fmtMoney(row.commission)} />
      <StatCard label={t("paid")} value={fmtMoney(row.paid)} />
      <StatCard label={t("owed")} value={<span className={owedCls(row.owed)}>{fmtMoney(row.owed)}</span>} />
    </div>}
    <Form form={form} layout="vertical" requiredMark={false} onFinish={save} disabled={!canEdit}
      initialValues={{ full_name: row?.full_name ?? "", phone: row?.phone ?? "", note: row?.note ?? "" }}>
      <Form.Item name="full_name" label={t("name")} rules={[{ required: true, whitespace: true, message: t("nameRequired") }, { max: 200 }]}>
        <Input />
      </Form.Item>
      <Form.Item name="phone" label={t("phone")} normalize={normalizePhone}
        rules={[{ required: true, message: t("phoneRequired") },
          { validator: (_, v?: string) => (!v || isValidPhone(v) ? Promise.resolve() : Promise.reject(new Error(t("phoneInvalid")))) }]}>
        <Input inputMode="tel" autoComplete="off" />
      </Form.Item>
      <Form.Item name="note" label={t("note")} rules={[{ max: 1000 }]}>
        <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} />
      </Form.Item>
    </Form>
    {row && <>
      <Section title={t("customersOf", { count: customers.length })} className="mt-2">
        {customers.length ? <ul className="divide-y divide-border">
          {customers.map((c) => <li key={c.customer_id} className="flex items-center gap-3 py-2">
            <NamePhone title={c.full_name} phone={c.phone} className="flex-1"
              name={<NameButton label={tt("openProfile")} onClick={() => onProfile(c.customer_id)}>{c.full_name}</NameButton>} />
            {stage(c.stage)}
            <div className="w-32 text-right leading-tight">
              <div>{fmtMoney(c.collected)}</div>
              <div className="text-xs text-muted-foreground">{t("cardCount", { count: c.cards })}</div>
            </div>
          </li>)}
        </ul> : <p className="text-muted-foreground">{t("noCustomers")}</p>}
      </Section>
      <Section title={t("payouts")} className="mt-6">
        {canEdit && <div className="flex flex-wrap items-center gap-2">
          <RupiahTarget label={t("owed")} idr={row.owed} />
          <MoneyInput value={amount} onChange={setAmount} min={1} className="w-44" ariaLabel={t("amount")} />
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("payoutNote")} maxLength={1000} className="min-w-40 flex-1" />
          <Button type="primary" loading={pending} disabled={!amount}
            onClick={() => amount && run(() => addReferralPayout(row.id, { amount, note }), t("payoutSaved"), () => { setAmount(null); setNote(""); })}>
            {t("addPayout")}
          </Button>
        </div>}
        {payouts.length ? <ul className="divide-y divide-border">
          {payouts.map((p) => <li key={p.id} className="flex items-center gap-3 py-2">
            <div className="min-w-0 flex-1 leading-tight">
              <div className="font-medium">{fmtMoney(p.amount)}</div>
              <div className="truncate text-xs text-muted-foreground">
                {dayjs(p.paid_at).format("DD/MM/YYYY HH:mm")}{p.note ? ` · ${p.note}` : ""}
              </div>
            </div>
            <div className="shrink-0 text-xs">{staffName(staff, p.created_by)}</div>
            {isAdmin && <ConfirmAction title={t("deletePayoutConfirm")} onConfirm={() => run(() => deleteReferralPayout(p.id), t("deleted"))}>
              <Button type="text" size="small" danger aria-label={t("delete")} title={t("delete")} icon={<Trash2 className="size-4" />} />
            </ConfirmAction>}
          </li>)}
        </ul> : <p className="text-muted-foreground">{DASH}</p>}
      </Section>
    </>}
  </FormDrawer>;
}
