import "server-only";

import type { Deposit } from "@/lib/cash";
import { bySource, type ReportSource } from "@/lib/reports";
import { fetchAll } from "@/lib/supabase/fetch-all";
import type { createClient } from "@/lib/supabase/server";

/**
 * Sổ cọc (`customer_deposits`) của khách chưa xoá. `customer` = cột lấy kèm của khách; `range` = [start, end) theo giờ nhận.
 * null = chưa chạy migration 20270102150000 → nơi gọi tính cọc vào ngày bán thẻ như trước.
 */
export async function loadDeposits<C = object>(
  db: Awaited<ReturnType<typeof createClient>>,
  { customer = "id", source, range }: { customer?: string; source: ReportSource; range?: { start: string; end: string } },
): Promise<(Deposit & { customer: C })[] | null> {
  try {
    return await fetchAll<Deposit & { customer: C }>((a, b) => {
      let q = bySource(db.from("customer_deposits").select(`customer_id, amount, received_at, customer:customers!inner(${customer})`)
        .is("customer.deleted_at", null), source, "customer.sheet_ref");
      if (range) q = q.gte("received_at", range.start).lt("received_at", range.end);
      return q.order("id").range(a, b).overrideTypes<(Deposit & { customer: C })[], { merge: false }>();
    });
  } catch (e) {
    // PostgREST: "Could not find the table 'public.customer_deposits' in the schema cache"; Postgres: relation … does not exist.
    if (e instanceof Error && /(table|relation) \S*customer_deposits\S* (in the schema cache|does not exist)/.test(e.message)) return null;
    throw e;
  }
}
