"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Empty } from "antd";
import { History as HistoryIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { Section } from "@/components/common/section";
import type { StaffRef } from "@/components/common/user-avatar";
import { auditEntries, type AuditEntry, type CardAudit, type CardPaymentMethod } from "@/lib/cards";
import { useMoney } from "@/hooks/use-money";
import type { Service } from "@/types/service";
import type { Tour } from "@/types/tour";

type Props = {
  /** Khoá React Query riêng cho thẻ / tour. */
  queryKey: unknown[];
  load: () => Promise<{ rows?: CardAudit[]; error?: string }>;
  /** Một giá trị đổi (thẻ / tour sau khi server revalidate) → tải lại nhật ký. Độ dài mảng cố định. */
  refresh: unknown[];
  services: Service[];
  staff: StaffRef[];
  /** Nhãn Loại tour — truyền `kindText` từ drawer tour (tránh import vòng). */
  kindLabel: (kind: Pick<Tour, "service_detail" | "service_session">) => string;
  className?: string;
};

/** Lịch sử thao tác (nhật ký DB `card_audit`: ai làm gì, lúc nào) — dùng chung drawer thẻ + drawer tour. Tải sẵn khi mở drawer; nút Xem / Ẩn chỉ hiện / ẩn. */
export function AuditHistory({ queryKey, load, refresh, services, staff, kindLabel, className }: Props) {
  const fmtMoney = useMoney();
  const t = useTranslations("cards");
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const history = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await load();
      if (res.error) throw new Error(res.error);
      return res.rows ?? [];
    },
  });
  const key = JSON.stringify(queryKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { qc.invalidateQueries({ queryKey: JSON.parse(key) }); }, [qc, key, ...refresh]);

  const name = (id: unknown) => staff.find((s) => s.id === id)?.user_name ?? "—";
  const show = (k: string, v: unknown): string => {
    if (/service$/i.test(k)) return services.find((s) => s.id === v)?.name ?? "—";
    if (k === "photos") return t(`history.photos_${v as "before" | "after" | "extra"}`);
    if (v == null) return "—";
    if (/amount$/i.test(k)) return (v as number) < 0 ? `− ${fmtMoney(-(v as number))}` : fmtMoney(v as number);
    if (/date$/i.test(k)) return dayjs(v as string).format("DD/MM/YYYY");
    if (/tech$/i.test(k)) return name(v);
    if (/kind$/i.test(k)) return kindLabel(v as Pick<Tour, "service_detail" | "service_session">) || "—";
    if (k === "method") return t(`method.${v as CardPaymentMethod}`);
    return String(v);
  };
  // Cùng giao dịch (cùng giờ + người) = 1 lần thao tác, vd. tạo thẻ + các DV.
  const groups: { at: string; actor: string | null; lines: AuditEntry[] }[] = [];
  for (const row of history.data ?? []) {
    const lines = auditEntries(row);
    const last = groups[groups.length - 1];
    if (!lines.length) continue;
    if (last && last.at === row.at && last.actor === row.actor) last.lines.push(...lines);
    else groups.push({ at: row.at, actor: row.actor, lines });
  }

  return <Section title={t("history.title")} className={className} extra={<Button size="small" icon={<HistoryIcon className="size-4" />}
    loading={open && history.isPending} onClick={() => setOpen((v) => !v)}>{t(open ? "history.hide" : "history.show")}</Button>}>
    {!open || history.isPending ? null
      : history.error ? <p className="text-sm text-destructive">{history.error.message}</p>
      : !groups.length ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("history.empty")} />
      : <ol className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
        {groups.map((g) => <li key={`${g.at}|${g.actor}`} className="p-3">
          <div className="text-xs text-muted-foreground tabular-nums">
            {dayjs(g.at).format("DD/MM/YYYY HH:mm")} · <span className="font-medium text-foreground">{g.actor ? name(g.actor) : t("history.system")}</span>
          </div>
          <ul className="mt-1 flex flex-col gap-0.5">
            {g.lines.map((e, i) => <li key={i}>
              {t(`history.${e.key}`, Object.fromEntries(Object.entries(e.values).map(([k, v]) => [k, show(k, v)])))}
            </li>)}
          </ul>
        </li>)}
      </ol>}
  </Section>;
}
