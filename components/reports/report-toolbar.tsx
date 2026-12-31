"use client";

import { Button } from "antd";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";

import { DateRangeFilter } from "@/components/common/date-range-filter";
import { useIsMobile } from "@/hooks/use-is-mobile";
import type { DateRange } from "@/lib/date-presets";
import { cn } from "@/lib/utils";

/** Đầu trang của mọi báo cáo: ô ngày + Tải lại cùng 1 hàng, không tiêu đề (điện thoại: ô ngày giãn hết chỗ, nút chỉ còn icon). `children` = bộ lọc thêm, `end` = phần sau nút Tải lại. */
export function ReportToolbar({ range, onRangeChange, pending, onReload, children, end }: {
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  pending: boolean;
  onReload: () => void;
  children?: React.ReactNode;
  end?: React.ReactNode;
}) {
  const t = useTranslations("reports");
  const mobile = useIsMobile();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-1 sm:flex-none max-sm:[&>*]:w-full!">
        <DateRangeFilter value={range} onChange={onRangeChange} />
      </div>
      {children}
      <Button
        icon={<RefreshCw className={cn("size-4", pending && "animate-spin")} />}
        onClick={onReload}
        aria-label={t("refresh")}
        title={t("refresh")}
        className="shrink-0"
      >
        {mobile ? null : t("refresh")}
      </Button>
      {end}
    </div>
  );
}
