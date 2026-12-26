import { DASH } from "@/components/common/cells";
import { formatFromIdr, type ReportCurrency } from "@/lib/currency";

/** Tiền voucher đã giảm (số thẻ), chung cho bảng Sales và Telesales: "500.000 ₫ (1)". `discount` là Rupiah. */
export function VoucherCell({ discount, cards, currency }: { discount: number; cards: string; currency: ReportCurrency }) {
  if (!discount) return DASH;
  return (
    <span className="tabular-nums whitespace-nowrap">
      {formatFromIdr(discount, currency)} <span className="text-muted-foreground">({cards})</span>
    </span>
  );
}

/** Số kèm tỉ lệ, một kiểu cho các bảng báo cáo: "30 - 3%". `share` null = chỉ hiện số. */
export function CountShare({ value, share }: { value: string; share: string | null }) {
  return (
    <span className="tabular-nums whitespace-nowrap">
      {value}
      {share == null ? null : <span className="font-normal text-muted-foreground"> - {share}</span>}
    </span>
  );
}
