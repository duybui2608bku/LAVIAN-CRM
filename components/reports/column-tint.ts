import { cn } from "@/lib/utils";

/** Vạch dọc ngăn các nhóm cột. */
const GROUP_LINE = "border-l! border-l-border!";
/** Phủ bằng background-image để nền khi rê chuột và nền dòng Tổng vẫn hiện bên dưới. Nhóm xếp tím → cam → hồng, cùng 3 màu với biểu đồ. */
const TINT = {
  primary: { head: "from-primary/20 to-primary/20", strong: "from-primary/12 to-primary/12" },
  warning: { head: "from-warning/20 to-warning/20", strong: "from-warning/12 to-warning/12" },
  pink: { head: "from-pink/20 to-pink/20", strong: "from-pink/12 to-pink/12" },
};
export type GroupTone = keyof typeof TINT;

/** Bảng báo cáo có tiêu đề 2 tầng: chỉ tô tiêu đề nhóm và cột chính (`strong`), cột thường để trắng. */
export const groupHeadClass = (tone: GroupTone) => cn("bg-linear-to-r font-semibold!", TINT[tone].head, GROUP_LINE);
export const groupCellClass = (tone: GroupTone, first: boolean, strong?: boolean) =>
  cn(first && GROUP_LINE, strong && ["bg-linear-to-r font-semibold!", TINT[tone].strong]);
