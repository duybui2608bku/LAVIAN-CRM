import { DASH } from "@/components/common/cells";
import { useMoney } from "@/hooks/use-money";
import { cn } from "@/lib/utils";

/** Tiền voucher đã giảm (số thẻ), chung cho bảng Sales và Telesales: "500.000 ₫ (1)". `discount` là Rupiah. */
export function VoucherCell({ discount, cards }: { discount: number; cards: string }) {
  const fmtMoney = useMoney();
  if (!discount) return DASH;
  return (
    <span className="tabular-nums whitespace-nowrap">
      {fmtMoney(discount)} <span className="text-muted-foreground">({cards})</span>
    </span>
  );
}

/**
 * Số kèm tỉ lệ, một kiểu cho mọi bảng: số ở trên, tỉ lệ ở dòng dưới, canh theo ô (cột số đặt `align: "right"`).
 * `share` null = chỉ hiện số. `className` = kiểu chữ của số, `title` = giải thích tỉ lệ khi rê chuột.
 */
export function CountShare({ value, share, className, title }: { value: string; share: string | null; className?: string; title?: string }) {
  return (
    <span className="block tabular-nums whitespace-nowrap">
      <span className={cn("block", className)}>{value}</span>
      {share == null ? null : <span className="block text-xs font-normal text-muted-foreground" title={title}>{share}</span>}
    </span>
  );
}
