"use client";

import { DatePicker, Segmented } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";

import { DateRangeFilter, todayYmd } from "@/components/common/date-range-filter";
import { useIsTouch } from "@/hooks/use-is-mobile";
import type { DateRange } from "@/lib/date-presets";

const MODES = ["month", "quarter", "custom"] as const;
type Mode = (typeof MODES)[number];
export type Period = DateRange & { mode: Mode };

/** Tháng / quý chứa ngày `ymd`; kỳ chưa hết thì tới hôm nay. */
function periodOf(mode: "month" | "quarter", ymd: string): Period {
  const month = dayjs(ymd).startOf("month");
  const start = mode === "quarter" ? month.subtract(month.month() % 3, "month") : month;
  const end = start.add(mode === "quarter" ? 2 : 0, "month").endOf("month").format("YYYY-MM-DD");
  const today = todayYmd();
  return { mode, from: start.format("YYYY-MM-DD"), to: end < today ? end : today };
}

/** Kỳ ban đầu của các bảng Chi tiết từng ngày. */
export const thisMonth = () => periodOf("month", todayYmd());

/** Bộ lọc kỳ riêng của bảng Chi tiết từng ngày: tháng, quý hoặc khoảng ngày tùy chọn. */
export function PeriodFilter({ value: { mode, from, to }, onChange, ariaLabel }: {
  value: Period;
  onChange: (period: Period) => void;
  ariaLabel: string;
}) {
  const t = useTranslations("reports");
  const touch = useIsTouch();
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Segmented<Mode> aria-label={ariaLabel} value={mode} options={MODES.map((m) => ({ value: m, label: t(`period.${m}`) }))}
        onChange={(m) => onChange(m === "custom" ? { mode: m, from, to } : periodOf(m, to))} />
      {mode === "custom" ? (
        <DateRangeFilter value={{ from, to }} onChange={(r) => onChange({ mode, ...r })} className="w-auto!" />
      ) : (
        <DatePicker picker={mode} format={mode === "month" ? "MM/YYYY" : "[Q]Q/YYYY"} allowClear={false} inputReadOnly={touch}
          aria-label={t(`period.${mode}`)} className="w-32" value={dayjs(from)}
          disabledDate={(d) => d.startOf("month").isAfter(dayjs())}
          onChange={(d) => { if (d) onChange(periodOf(mode, d.format("YYYY-MM-DD"))); }} />
      )}
    </div>
  );
}
