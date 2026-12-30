/**
 * Gọi `send`; quá `ms` chưa có trả lời thì gọi thêm 1 lượt song song, lần chờ sau dài gấp đôi lần trước (ms, 2ms, 4ms…),
 * tối đa `max` lượt; lấy lượt về trước và huỷ các lượt kia.
 * Dành cho API đọc hay treo ngẫu nhiên từng lượt. Lượt về trước bị lỗi thì ném lỗi luôn (nơi gọi tự thử lại).
 */
export async function hedge<T>(send: (signal: AbortSignal) => Promise<T>, ms: number, max = 2): Promise<T> {
  const calls: AbortController[] = [];
  let winner: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<T>((resolve, reject) => {
      const call = () => {
        const ctrl = new AbortController();
        calls.push(ctrl);
        if (calls.length < max) timer = setTimeout(call, ms * 2 ** (calls.length - 1));
        send(ctrl.signal).then((value) => {
          winner ??= ctrl;
          resolve(value);
        }, reject);
      };
      call();
    });
  } finally {
    clearTimeout(timer);
    for (const c of calls) if (c !== winner) c.abort();
  }
}
