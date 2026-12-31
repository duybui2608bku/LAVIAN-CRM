import { cn } from "@/lib/utils";

export type IconTone = "primary" | "pink" | "success" | "warning" | "destructive";
export const ICON_TONE: Record<IconTone, string> = {
  primary: "bg-primary/10 text-primary",
  pink: "bg-pink/10 text-pink",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  destructive: "bg-destructive/10 text-destructive",
};

/** Card số liệu dùng chung: (ô icon +) nhãn → giá trị → gợi ý (tuỳ chọn). */
export function StatCard({
  label,
  value,
  hint,
  tone = "muted",
  icon: Icon,
  iconTone = "primary",
  loading,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ElementType;
  iconTone?: IconTone;
  /** Màu dòng gợi ý (không có gợi ý → màu số): `warning` / `destructive` khi cần cảnh báo. */
  tone?: "muted" | "warning" | "destructive";
  loading?: boolean;
}) {
  return (
    <div className={cn("surface flex min-w-0 flex-col p-3 sm:p-4 compact:gap-1 compact:p-2", Icon ? "gap-2" : "gap-1")}>
      {Icon ? (
        <div className="flex min-w-0 items-center gap-2 compact:gap-1.5">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg compact:size-5 compact:rounded-md", ICON_TONE[iconTone])}>
            <Icon className="size-4 compact:size-3" />
          </span>
          <p className="truncate text-xs font-medium text-muted-foreground sm:text-sm compact:text-xs">{label}</p>
        </div>
      ) : (
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
      )}
      {/* Không có dòng gợi ý → `tone` tô thẳng lên số (vd. số quá hạn màu đỏ). */}
      <div className={cn("truncate text-xl font-semibold sm:text-2xl tracking-tight tabular-nums",
        !hint && tone === "warning" && "text-warning", !hint && tone === "destructive" && "text-destructive")}>
        {loading ? (
          <span className="inline-block h-7 w-24 animate-pulse rounded-md bg-muted" />
        ) : (
          value
        )}
      </div>
      {hint ? (
        <p
          className={cn(
            "text-xs",
            tone === "warning" && "text-warning",
            tone === "destructive" && "text-destructive",
            tone === "muted" && "text-muted-foreground",
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Chữ nhãn, dòng phụ co theo bề ngang ô (cqw tính ở từng ô) để nằm gọn 1 dòng, 9–11px. */
const FIT_TEXT = "@min-[840px]:[--text-xs:clamp(9px,6.6cqw,11px)] @min-[840px]:[--text-sm:clamp(9px,6.6cqw,12px)] @min-[840px]:[--text-2xl:clamp(13px,10cqw,20px)]";

/** 8 ô số trên 1 hàng từ iPad để ngang (vùng nội dung ≥ 840px); hẹp hơn 4 ô, điện thoại 2 ô mỗi hàng. Ô tiền dùng `<FitMoney>`. `cols={6}`: 6 ô mỗi hàng, hẹp hơn 3 ô. `cols={7}`: 7 ô, màn hẹp thì ô cuối rộng 2 cột cho khỏi hở. */
export function StatRow({ children, cols = 8 }: { children: React.ReactNode; cols?: 6 | 7 | 8 }) {
  return (
    <div className="report-page @container">
      <div className={cn("grid grid-cols-2 gap-3 compact:gap-2 [&>.surface]:@container [&>.surface>p:last-child]:mt-auto [&_p.truncate]:whitespace-normal", FIT_TEXT,
        cols === 6 ? "@min-[560px]:grid-cols-3 @min-[840px]:grid-cols-6"
          : cols === 7 ? "@min-[700px]:grid-cols-4 @min-[840px]:grid-cols-7 @max-[840px]:[&>:last-child]:col-span-2"
            : "@min-[700px]:grid-cols-4 @min-[840px]:grid-cols-8")}>
        {children}
      </div>
    </div>
  );
}
