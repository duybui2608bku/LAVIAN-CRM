/**
 * Đối chiếu tiền thu (/finance, openspec `receipt-reconciliation`) — hàm thuần, có test. Mọi số là Rupiah.
 *  - Thu sổ sách = Thực thu của CRM theo phương thức (lib/cash.ts), đã trừ tiền hoàn. Cọc tính vào Chuyển khoản (chủ dự án chốt 2027-01-02).
 *  - Dự kiến về = Thu sổ sách + Chờ đầu kỳ − Chờ cuối kỳ − Phí. Chênh lệch = Thực nhận − Dự kiến về.
 *  - Chờ về là số dư lúc hết ngày: đầu kỳ lấy lần nhập gần nhất trước kỳ, cuối kỳ lấy lần nhập gần nhất tới cuối kỳ.
 *  - Ngày có thu mà chưa nhập thì báo "chưa nhập", không báo thiếu tiền.
 */
import type { CARD_PAYMENT_METHODS } from "./cards.ts";
import type { CashEntry } from "./cash.ts";
import { vnDay } from "./kpi.ts";

/** Thứ tự dòng của bảng. */
export const RECEIPT_METHODS = ["bank", "card", "cash"] as const satisfies readonly (typeof CARD_PAYMENT_METHODS)[number][];
export type ReceiptMethod = (typeof RECEIPT_METHODS)[number];

/** 1 dòng `cash_receipts`. */
export type Receipt = { day: string; method: ReceiptMethod; received: number; fee: number; pending: number };

export type ReconcileStatus = "missing" | "match" | "short" | "over";
export type ReconcileRow = {
  method: ReceiptMethod | "total";
  ledger: number;
  pendingStart: number;
  pendingEnd: number;
  fee: number;
  expected: number;
  /** null = cả kỳ chưa nhập lần nào. */
  received: number | null;
  diff: number | null;
  /** Số ngày có thu mà chưa nhập thực nhận. */
  missingDays: number;
  status: ReconcileStatus;
};
export type LedgerDay = { day: string } & Record<ReceiptMethod, number>;

const methodOf = (e: CashEntry) => (e.method ?? "bank") as ReceiptMethod;
const sum = <T>(xs: readonly T[], of: (x: T) => number) => xs.reduce((n, x) => n + of(x), 0);

function finish(row: Omit<ReconcileRow, "expected" | "diff" | "status">): ReconcileRow {
  const expected = row.ledger + row.pendingStart - row.pendingEnd - row.fee;
  const diff = row.received == null ? null : row.received - expected;
  return { ...row, expected, diff, status: row.missingDays ? "missing" : !diff ? "match" : diff < 0 ? "short" : "over" };
}

/** `receipts` = mọi dòng đã nhập tới `to`, kể cả trước `from` (để có Chờ đầu kỳ). `cash` thừa ngày ngoài kỳ cũng được. */
export function reconcile({ from, to, cash, receipts }: {
  from: string; to: string; cash: readonly CashEntry[]; receipts: readonly Receipt[];
}): { rows: ReconcileRow[]; total: ReconcileRow; ledger: LedgerDay[] } {
  const days = new Map<string, LedgerDay>();
  for (const e of cash) {
    const day = vnDay(e.at);
    if (day < from || day > to) continue;
    const row = days.get(day) ?? { day, bank: 0, card: 0, cash: 0 };
    row[methodOf(e)] += e.amount;
    days.set(day, row);
  }
  const ledger = [...days.values()].sort((a, b) => a.day.localeCompare(b.day));

  const rows = RECEIPT_METHODS.map((method) => {
    const own = receipts.filter((r) => r.method === method && r.day <= to).sort((a, b) => a.day.localeCompare(b.day));
    const within = own.filter((r) => r.day >= from);
    const entered = new Set(within.map((r) => r.day));
    return finish({
      method,
      ledger: sum(ledger, (d) => d[method]),
      pendingStart: own.filter((r) => r.day < from).at(-1)?.pending ?? 0,
      pendingEnd: own.at(-1)?.pending ?? 0,
      fee: sum(within, (r) => r.fee),
      received: within.length ? sum(within, (r) => r.received) : null,
      missingDays: ledger.filter((d) => d[method] && !entered.has(d.day)).length,
    });
  });
  const entered = rows.filter((r) => r.received != null);
  return {
    rows,
    total: finish({
      method: "total",
      ledger: sum(rows, (r) => r.ledger), pendingStart: sum(rows, (r) => r.pendingStart), pendingEnd: sum(rows, (r) => r.pendingEnd), fee: sum(rows, (r) => r.fee),
      received: entered.length ? sum(entered, (r) => r.received ?? 0) : null,
      // Một ngày thiếu ở nhiều phương thức vẫn là 1 ngày.
      missingDays: ledger.filter((d) => RECEIPT_METHODS.some((m) => d[m] && !receipts.some((r) => r.day === d.day && r.method === m))).length,
    }),
    ledger,
  };
}
