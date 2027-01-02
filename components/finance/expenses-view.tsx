"use client";

import * as React from "react";
import { Alert, Button, Form, Input, Table } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";

import { deleteExpense, getExpenses, saveExpense } from "@/app/(app)/finance/actions";
import { DASH, OpenIcon } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { ConfirmAction } from "@/components/common/confirm-action";
import { DataTable } from "@/components/common/data-table";
import { DatePicker } from "@/components/common/date-picker";
import { DateRangeFilter, initialRange, todayYmd } from "@/components/common/date-range-filter";
import { FormDrawer } from "@/components/common/form-drawer";
import { MoneyInput } from "@/components/common/money-input";
import { PageHeader, PageToolbar } from "@/components/layout/page";
import { useMoney } from "@/hooks/use-money";
import { EXPENSE_CATEGORIES, type Expense } from "@/lib/cash-book";
import { toast } from "@/lib/toast";

/** Chi khác: các khoản chi ngoài quảng cáo, cộng vào cột Chi khác của sổ thu chi theo ngày chi. */
export function ExpensesView() {
  const t = useTranslations("finance");
  const ts = useTranslations("salesReport");
  const fmtMoney = useMoney();
  const [range, setRange] = React.useState(() => initialRange("thisMonth"));
  const [category, setCategory] = React.useState("");
  const [result, setResult] = React.useState<Awaited<ReturnType<typeof getExpenses>> | null>(null);
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);
  // undefined = đóng, null = thêm mới.
  const [editing, setEditing] = React.useState<Expense | null | undefined>(undefined);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getExpenses(range.from, range.to);
      if (current === requestId.current) setResult(next);
    });
  }, [range]);
  React.useEffect(load, [load]);

  const categories = EXPENSE_CATEGORIES.map((value) => ({ value, label: t(`category.${value}`) }));
  const rows = (result?.rows ?? []).filter((r) => !category || r.category === category);

  return (
    <>
      <PageHeader title={t("other")} />
      <PageToolbar>
        <Button type="primary" icon={<Plus className="size-4" />} onClick={() => setEditing(null)}>{t("addExpense")}</Button>
        <DateRangeFilter value={range} onChange={setRange} />
        <ClearableSelect value={category} onChange={setCategory} options={categories} placeholder={t("categoryLabel")} ariaLabel={t("categoryLabel")} />
      </PageToolbar>
      {result?.error ? <Alert type="error" showIcon title={result.error} /> : null}
      <DataTable<Expense> loading={pending || !result} dataSource={rows} empty={t("noExpenses")} rowClassName="group"
        columns={[
          { key: "date", title: t("date"), width: 160, render: (_, r) => (
            <span className="flex items-center justify-between gap-1 tabular-nums">{dayjs(r.spent_on).format("DD/MM/YYYY")}<OpenIcon label={t("editExpense")} onClick={() => setEditing(r)} /></span>
          ) },
          { key: "category", title: t("categoryLabel"), render: (_, r) => t(`category.${r.category}`) },
          { key: "amount", title: t("amount"), align: "right", className: "tabular-nums whitespace-nowrap", render: (_, r) => fmtMoney(r.amount) },
          { key: "content", title: t("content"), render: (_, r) => r.content || DASH },
        ]}
        summary={() => rows.length ? (
          <Table.Summary.Row className="font-semibold">
            <Table.Summary.Cell index={0} colSpan={2}>{ts("total")}</Table.Summary.Cell>
            <Table.Summary.Cell index={2} align="right" className="tabular-nums whitespace-nowrap">{fmtMoney(rows.reduce((n, r) => n + r.amount, 0))}</Table.Summary.Cell>
            <Table.Summary.Cell index={3} />
          </Table.Summary.Row>
        ) : null} />
      {editing !== undefined ? <ExpenseDrawer key={editing?.id ?? "new"} row={editing} categories={categories} onClose={() => setEditing(undefined)} onSaved={load} /> : null}
    </>
  );
}

function ExpenseDrawer({ row, categories, onClose, onSaved }: {
  row: Expense | null; categories: { value: string; label: string }[]; onClose: () => void; onSaved: () => void;
}) {
  const t = useTranslations("finance");
  const [form] = Form.useForm<Omit<Expense, "id">>();
  const [pending, start] = React.useTransition();
  const run = (action: () => Promise<{ error?: string }>, done: string) => start(async () => {
    const { error } = await action();
    if (error) return void toast.error(error);
    toast.success(done);
    onSaved();
    onClose();
  });
  const required = [{ required: true, message: t("required") }];
  return (
    <FormDrawer open title={row ? t("editExpense") : t("addExpense")} pending={pending} onSubmit={() => form.submit()} onClose={onClose}
      footerExtra={row ? (
        <ConfirmAction title={t("deleteConfirm")} onConfirm={() => run(() => deleteExpense(row.id), t("deleted"))}>
          <Button danger icon={<Trash2 className="size-4" />}>{t("delete")}</Button>
        </ConfirmAction>
      ) : null}>
      <Form form={form} layout="vertical" requiredMark={false} initialValues={row ?? { spent_on: todayYmd(), content: "" }}
        onFinish={(v) => run(() => saveExpense(row?.id ?? null, { ...v, content: v.content ?? "" }), t("saved"))}>
        <Form.Item name="spent_on" label={t("date")} rules={required}><DatePicker allowClear={false} /></Form.Item>
        <Form.Item name="category" label={t("categoryLabel")} rules={required}><ClearableSelect options={categories} clearable={false} /></Form.Item>
        <Form.Item name="amount" label={t("amount")} rules={required}><MoneyInput min={1} /></Form.Item>
        <Form.Item name="content" label={t("content")} rules={[{ max: 1000 }]}><Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} /></Form.Item>
      </Form>
    </FormDrawer>
  );
}
