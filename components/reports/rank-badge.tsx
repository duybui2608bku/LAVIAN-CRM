import { useTranslations } from "next-intl";

import { rankOf } from "@/lib/reports";

const SEAL =
  "M14 3.9L16.3 5.6L19 5.3L20.2 7.8L22.7 8.9L22.4 11.7L24.1 14L22.4 16.3L22.7 19L20.2 20.2L19 22.7L16.3 22.4L14 24.1L11.7 22.4L9 22.7L7.8 20.2L5.3 19L5.6 16.3L3.9 14L5.6 11.7L5.3 8.9L7.8 7.8L9 5.3L11.7 5.6Z";
// Vàng · bạc · đồng: [viền răng cưa, vòng trong, mặt huy hiệu, chữ số].
const METALS = [
  ["#f6b93b", "#d98e04", "#ffe7a3", "#6b3f00"],
  ["#b9c4d3", "#8492a6", "#eef2f7", "#334155"],
  ["#dc9560", "#b0622c", "#f9d9bf", "#5a2a0c"],
];

/** Hạng 1–3: huy hiệu có nơ; từ hạng 4: chỉ con số. Rộng cố định để tên thẳng hàng; margin âm để dòng bảng không cao thêm. */
function RankBadge({ rank }: { rank: number }) {
  const label = useTranslations("telesales")("rank", { n: rank });
  const metal = METALS[rank - 1];
  if (!metal)
    return (
      <span role="img" aria-label={label} className="w-6 shrink-0 text-center font-semibold tabular-nums text-muted-foreground">
        {rank}
      </span>
    );
  const [edge, ring, face, digit] = metal;
  return (
    <svg viewBox="0 0 28 32" role="img" aria-label={label} className="-my-1 h-7 w-6 shrink-0">
      <path d="M8.5 19.5 5.6 30.4l4.5-1.9 2.9 3.2L15.3 22Z" fill="#7c66e0" />
      <path d="M19.5 19.5l2.9 10.9-4.5-1.9-2.9 3.2L12.7 22Z" fill="#5b43c4" />
      <path d={SEAL} fill={edge} stroke={edge} strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="14" cy="14" r="8" fill={face} stroke={ring} strokeWidth="1.2" />
      <text x="14" y="18.1" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={digit}>{rank}</text>
    </svg>
  );
}

/** Hạng cạnh tên, theo `value` so với `values` của cả bảng; chưa có số thì để trống, giữ tên thẳng hàng. */
export function Rank({ values, value }: { values: readonly number[]; value: number }) {
  return value > 0 ? <RankBadge rank={rankOf(values, value)} /> : <span className="w-6 shrink-0" />;
}
