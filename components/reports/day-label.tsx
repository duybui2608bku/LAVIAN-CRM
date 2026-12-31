import dayjs from "dayjs";
import { useLocale } from "next-intl";

import { cn } from "@/lib/utils";

/** Ngày + thứ viết tắt ở bảng theo ngày, vd "01/12 Th 3". `date` là `YYYY-MM-DD`. */
export function DayLabel({ date, className }: { date: string; className?: string }) {
  const locale = useLocale();
  return (
    <span className={cn("whitespace-nowrap", className)}>
      <span className="font-semibold tabular-nums">{dayjs(date).format("DD/MM")}</span>{" "}
      <span className="text-muted-foreground">
        {new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`))}
      </span>
    </span>
  );
}
