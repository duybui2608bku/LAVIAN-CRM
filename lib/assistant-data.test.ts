import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { cleanSql, formatCell, renderData, type DataLang } from "./assistant-data.ts";
import type { Money } from "./currency.ts";
import { VISIT_STATUSES, NO_PURCHASE_REASONS } from "../types/appointment.ts";
import { SERVICE_DETAILS } from "./tours.ts";

const messages = (l: string) => JSON.parse(readFileSync(join(import.meta.dirname, "..", "messages", `${l}.json`), "utf8"));
const vi = messages("vi");
const vnd = { currency: "VND", rate: 1.6 } as const;
const cell = (column: string, value: unknown, lang: DataLang = "vi", money: Money = vnd) => formatCell(column, value, messages(lang), lang, money).replace(/\u00a0/g, " ");

test("số liệu: một dòng điền vào câu, nhiều dòng thành danh sách", () => {
  const q = { sql: "", answer: "Dạ có {n} thẻ, {tien_idr}.", row: "", empty: "Dạ chưa có." };
  assert.equal(renderData(q, [{ n: 1234, tien_idr: 1000000 }], vi, "vi", vnd).replace(/\u00a0/g, " "), "Dạ có 1.234 thẻ, 1.600.000 ₫.");
  assert.equal(renderData(q, [], vi, "vi", vnd), "Dạ chưa có.");
  const rows = Array.from({ length: 25 }, (_, i) => ({ seller: `S${i}`, n: i }));
  const list = renderData({ ...q, answer: "{total_rows} người, nhiều nhất {seller}:", row: "{seller}: {n}" }, rows, vi, "vi", vnd).split("\n");
  assert.deepEqual([list.length, list[0], list[1], list.at(-1)], [22, "25 người, nhiều nhất S0:", "- S0: 0", "…"]);
});

test("số liệu: dùng cột không có hoặc thiếu mẫu dòng thì ném để hỏi lại AI", () => {
  const q = { sql: "", answer: "{la}", row: "", empty: "" };
  assert.throws(() => renderData(q, [{ n: 1 }], vi, "vi", vnd), /\{la\}.*n/);
  assert.throws(() => renderData({ ...q, answer: "{n}" }, [{ n: 1 }, { n: 2 }], vi, "vi", vnd), /row/);
});

test("số liệu: đơn vị, ngày, ô trống theo ngôn ngữ", () => {
  assert.equal(cell("tien_idr", -500000, "id", { currency: "IDR", rate: 1.6 }), "-Rp 500.000");
  assert.equal(cell("chot_pct", 88.25), "89%");
  assert.equal(cell("chot_pct", 88.25, "en"), "89%");
  assert.equal(cell("day", "2026-12-05"), "05/12/2026");
  assert.equal(cell("seller", null), "—");
  assert.equal(cell("ten", "waiting"), "waiting"); // không phải cột mã
});

test("số liệu: mọi mã trong DB có nhãn ở cả 3 ngôn ngữ", () => {
  const codes: Record<string, readonly string[]> = {
    visit_status: VISIT_STATUSES, no_purchase_reason: NO_PURCHASE_REASONS, tour_kind: SERVICE_DETAILS,
    stage: ["consulting", "potential", "consider", "deposited", "booked", "show_up", "purchase"], source: ["instagrams", "whatsapp", "other"],
    method: ["cash", "bank", "card"], entry: ["deposit", "payment", "refund"],
    department: ["telesales", "telesales_leader", "sales", "sales_leader", "technician", "technician_leader", "customer_care"],
    leave_kind: ["annual", "sick", "unpaid", "other"], period: ["full", "morning", "afternoon"], leave_status: ["pending", "approved", "rejected", "cancelled"],
  };
  for (const l of ["vi", "en", "id"] as const) for (const [column, list] of Object.entries(codes)) {
    for (const code of list) assert.notEqual(cell(column, code, l) === code && !/^(card|new|plasma|laser|debt)$/i.test(code), true, `${l} ${column} ${code}`);
  }
});

test("SQL: chỉ một câu SELECT / WITH", () => {
  assert.equal(cleanSql(" select 1 ; "), "select 1");
  assert.equal(cleanSql("WITH a AS (select 1) select * from a"), "WITH a AS (select 1) select * from a");
  for (const bad of ["", "update cards set x = 1", "select 1; select 2", "selecting"]) assert.equal(cleanSql(bad), null, bad);
});
