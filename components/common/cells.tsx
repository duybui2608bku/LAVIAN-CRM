import { Button, Tag } from "antd";
import dayjs from "dayjs";
import { PanelRightOpen } from "lucide-react";

import { cn } from "@/lib/utils";

/** Ô trống dùng chung cho mọi bảng / drawer. */
export const DASH = <span className="text-muted-foreground">—</span>;

/**
 * Icon mở drawer — bảng không bấm dòng, mở drawer bằng icon: chỉ hiện khi hover dòng (bảng cần `rowClassName="group"`),
 * máy cảm ứng / thẻ điện thoại (`always`) luôn hiện. Không lan click ra ngoài. Chỉ dùng trong Client Component.
 */
export function OpenIcon({ label, onClick, always }: { label: string; onClick: () => void; always?: boolean }) {
  return <Button type="text" size="small" aria-label={label} title={label} icon={<PanelRightOpen className="size-4" />}
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    className={always ? "shrink-0" : "shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"} />;
}

/**
 * Kiểu hiển thị trạng thái DUY NHẤT của app: tag màu + chữ (Status khách, Status lịch hẹn,
 * Xác nhận đặt lịch, trạng thái thẻ / tour / chiến dịch…). `color` = preset antd (blue, green…)
 * hoặc hex; "default"/trống = tag xám. Ngày, số, mã, tên, SĐT… KHÔNG dùng tag — chữ thường.
 */
export function StatusTag({ color, label, className }: { color?: string | null; label: React.ReactNode; className?: string }) {
  return (
    <Tag color={color && color !== "default" ? color : undefined} variant="outlined" className={cn("me-0 whitespace-nowrap", className)}>
      {label}
    </Tag>
  );
}

/** Ô ngày giờ 2 dòng: giờ nhỏ màu phụ trên, ngày dưới (sếp chốt). `className` vd. "text-destructive" khi quá hạn. */
export function DateTimeCell({ value, className }: { value?: string | null; className?: string }) {
  if (!value) return DASH;
  const d = dayjs(value);
  return (
    <div className={cn("leading-tight tabular-nums", className)}>
      <div className="text-xs text-muted-foreground">{d.format("HH:mm")}</div>
      <div>{d.format("DD/MM/YYYY")}</div>
    </div>
  );
}
