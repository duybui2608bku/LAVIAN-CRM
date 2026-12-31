/** Gọi route đọc SMAX từ trình duyệt. SMAX hay nghẽn từng đợt vài chục giây: lỗi thì báo ngay rồi tự gọi lại, có số là thay thông báo lỗi. */
const RETRY_AFTER = 10_000;
const RETRIES = 3;

/** `onResult` chạy sau mỗi lượt. Dừng khi có số, khi `signal` huỷ, hoặc khi lỗi do yêu cầu sai (4xx: kỳ quá dài, thiếu quyền). */
export async function fetchSmax<T extends { error?: string }>(url: string, signal: AbortSignal, onResult: (res: T) => void, retryAfter = RETRY_AFTER): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    const res = await fetch(url, { cache: "no-store", signal })
      .then(async (r) => {
        status = r.status;
        return ((await r.json().catch(() => null)) as T | null) ?? ({ error: `HTTP ${r.status}` } as T);
      })
      .catch((e: Error) => ({ error: e.message }) as T);
    if (signal.aborted) return;
    onResult(res);
    if (!res.error || (status >= 400 && status < 500) || attempt >= RETRIES) return;
    await new Promise((r) => setTimeout(r, retryAfter));
    if (signal.aborted) return;
  }
}
