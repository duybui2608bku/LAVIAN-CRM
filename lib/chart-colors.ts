/** Màu lát / thanh thứ `i` của biểu đồ: tím, cam, hồng; quá 3 mục thì dùng lại đúng 3 màu đó ở sắc nhạt dần, không thêm màu mới. */
export function chartColor(i: number) {
  const base = `var(--chart-${(i % 3) + 1})`;
  const strength = [100, 60, 35][Math.floor(i / 3) % 3];
  return strength === 100 ? base : `color-mix(in oklab, ${base} ${strength}%, var(--card))`;
}
