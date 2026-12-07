/**
 * Cache có hạn trong bộ nhớ tiến trình server (mất khi khởi động lại / khác instance — chỉ để đỡ gọi lặp API chậm).
 * Lưu Promise → 2 request trùng lúc chỉ gọi 1 lần; lỗi → xoá mục (lần sau gọi lại); quá `max` → bỏ mục cũ nhất.
 */
export type TtlCache<T> = { ttl: number; max: number; store: Map<string, { at: number; value: Promise<T> }> };

export const ttlCache = <T>(ttl: number, max = 500): TtlCache<T> => ({ ttl, max, store: new Map() });

/** Lấy từ cache `key` (còn hạn), không thì gọi `load` và lưu. `fresh`: luôn gọi lại, lưu kết quả mới. */
export function memo<T>(cache: TtlCache<T>, key: string, load: () => Promise<T>, fresh = false): Promise<T> {
  const { store } = cache;
  const hit = store.get(key);
  if (!fresh && hit && Date.now() - hit.at < cache.ttl) return hit.value;
  const value = load();
  store.delete(key);
  store.set(key, { at: Date.now(), value });
  value.catch(() => store.get(key)?.value === value && store.delete(key));
  if (store.size > cache.max) store.delete(store.keys().next().value!);
  return value;
}
