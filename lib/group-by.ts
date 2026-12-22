/** Gom danh sách theo khoá trong 1 lượt (giữ thứ tự) — thay cho `list.filter(...)` lặp lại trong vòng lặp khác. */
export function groupBy<T, K>(list: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>();
  for (const item of list) {
    const k = key(item);
    const group = out.get(k);
    if (group) group.push(item);
    else out.set(k, [item]);
  }
  return out;
}
