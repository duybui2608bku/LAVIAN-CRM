import { cn } from "@/lib/utils";

/** Vạch dọc ngăn các nhóm cột. */
const GROUP_LINE = "border-l! border-l-border!";
/** Phủ bằng background-image để nền khi rê chuột và nền dòng Tổng vẫn hiện bên dưới. Nhóm xếp tím → cam → hồng, cùng 3 màu với biểu đồ. */
const TINT = {
  primary: "from-primary/20 to-primary/20",
  warning: "from-warning/20 to-warning/20",
  pink: "from-pink/20 to-pink/20",
};
export type GroupTone = keyof typeof TINT;

/** Bảng báo cáo có tiêu đề 2 tầng: chỉ tô tiêu đề nhóm; các cột để trắng, cột chính (`strong`) in đậm. */
export const groupHeadClass = (tone: GroupTone) => cn("bg-linear-to-r font-semibold!", TINT[tone], GROUP_LINE);
export const groupCellClass = (first: boolean, strong?: boolean) => cn(first && GROUP_LINE, strong && "font-semibold!");
