/**
 * Gọi `send`; quá `ms` chưa có trả lời thì gọi thêm 1 lượt song song, lấy lượt về trước và huỷ lượt kia.
 * Dành cho API đọc hay treo ngẫu nhiên từng lượt. Lượt về trước bị lỗi thì ném lỗi luôn (nơi gọi tự thử lại).
 */
export async function hedge<T>(send: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const [a, b] = [new AbortController(), new AbortController()];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const backup = new Promise<{ value: T; loser: AbortController }>((resolve, reject) => {
    timer = setTimeout(() => send(b.signal).then((value) => resolve({ value, loser: a }), reject), ms);
  });
  try {
    const { value, loser } = await Promise.race([send(a.signal).then((value) => ({ value, loser: b })), backup]);
    loser.abort();
    return value;
  } catch (e) {
    a.abort();
    b.abort();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
