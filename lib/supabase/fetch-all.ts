/** Lấy `data` của 1 query; lỗi thì ném → trang hiện lỗi + nút Thử lại (app/(app)/error.tsx) thay vì danh sách trống giả. */
export function must<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

const PAGE = 1000; // PostgREST trả tối đa 1000 dòng/lần
const FIRST_WAVE = 2; // đợt đầu sau lô 1: phần lớn bảng chỉ hơn 1.000 dòng một ít → không gọi thừa lô rỗng
const WAVE = 5; // số lô gọi song song mỗi đợt sau

/**
 * Đọc hết các trang của 1 query Supabase (dữ liệu nhiều tháng có thể > 1000 dòng).
 * Lô đầu gọi riêng (bảng nhỏ chỉ tốn 1 request); còn dữ liệu thì gọi song song FIRST_WAVE lô rồi từng đợt WAVE lô
 * thay vì nối tiếp — 1.005 dòng: 3 request; 9.000 dòng: 4 lượt chờ thay vì 10.
 * `page` phải tạo builder MỚI mỗi lần gọi (các lô chạy cùng lúc, dùng chung 1 builder sẽ ghi đè range).
 */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  /** Thêm 1 lô vào kết quả; true = đã hết dữ liệu. */
  const take = ({ data, error }: { data: T[] | null; error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    return !data || data.length < PAGE;
  };
  if (take(await page(0, PAGE - 1))) return out;
  for (let start = PAGE, size = FIRST_WAVE; ; start += PAGE * size, size = WAVE) {
    const wave = await Promise.all(
      Array.from({ length: size }, (_, k) => page(start + k * PAGE, start + (k + 1) * PAGE - 1)),
    );
    for (const res of wave) if (take(res)) return out; // các lô đến theo thứ tự → giữ đúng thứ tự sắp xếp
  }
}

/** Như fetchAll nhưng trả `{ data, error: null }` — thay thẳng 1 query đang đọc `.data` / kiểm `.error` (lỗi thì ném). */
export async function fetchAllResult<T>(page: Parameters<typeof fetchAll<T>>[0]): Promise<{ data: T[]; error: null }> {
  return { data: await fetchAll<T>(page), error: null };
}

const ID_CHUNK = 200; // ~7 KB id trong URL mỗi request — dưới giới hạn URL của PostgREST/proxy

/**
 * Đọc các dòng theo danh sách id (bỏ trùng, chia lô ID_CHUNK id, gọi song song) — để trang chỉ tải
 * đúng những dòng đang hiển thị tham chiếu thay vì cả bảng. `page` nhận 1 lô id, tạo builder mới mỗi lần.
 */
export async function fetchByIds<T>(
  ids: Iterable<string>,
  page: (chunk: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const unique = [...new Set(ids)].filter(Boolean);
  const chunks = Array.from({ length: Math.ceil(unique.length / ID_CHUNK) }, (_, i) => unique.slice(i * ID_CHUNK, (i + 1) * ID_CHUNK));
  const results = await Promise.all(chunks.map(page));
  return results.flatMap(({ data, error }) => {
    if (error) throw new Error(error.message);
    return data ?? [];
  });
}
