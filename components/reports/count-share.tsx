import { cn } from "@/lib/utils";

/**
 * Số kèm tỉ lệ, một kiểu cho mọi bảng: số ở trên, tỉ lệ ở dòng dưới, canh theo ô (cột số đặt `align: "right"`).
 * `share` null = chỉ hiện số. `className` = kiểu chữ của số, `title` = giải thích tỉ lệ khi rê chuột.
 */
export function CountShare({ value, share, className, title }: { value: React.ReactNode; share: React.ReactNode; className?: string; title?: string }) {
  return (
    <span className="block tabular-nums whitespace-nowrap">
      <span className={cn("block", className)}>{value}</span>
      {share == null ? null : <span className="block text-xs font-normal text-muted-foreground" title={title}>{share}</span>}
    </span>
  );
}
