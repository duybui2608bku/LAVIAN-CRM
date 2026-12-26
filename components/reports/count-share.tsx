/** Số kèm tỉ lệ, một kiểu cho các bảng báo cáo: "30 - 3%". `share` null = chỉ hiện số. */
export function CountShare({ value, share }: { value: string; share: string | null }) {
  return (
    <span className="tabular-nums whitespace-nowrap">
      {value}
      {share == null ? null : <span className="font-normal text-muted-foreground"> - {share}</span>}
    </span>
  );
}
