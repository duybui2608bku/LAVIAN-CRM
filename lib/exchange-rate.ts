import "server-only";

import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";

import { CURRENCY_COOKIE, FALLBACK_RATE, parseRate, toCurrency, type Money } from "@/lib/currency";

async function getJson(url: string) {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(2500) });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return res.json();
}

/** 1 IDR = ? VND trong ngày. Hai nguồn đều miễn phí, không cần khoá; ném khi cả hai lỗi để không cache số dự phòng. */
const fetchRate = unstable_cache(
  async () => {
    try {
      return parseRate((await getJson("https://api.frankfurter.dev/v2/rates?base=IDR&quotes=VND"))[0]?.rate);
    } catch (e) {
      console.warn("[app] RATE: frankfurter", e);
      return parseRate((await getJson("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/idr.json")).idr?.vnd);
    }
  },
  ["idr-vnd-rate"],
  { revalidate: 6 * 3600 },
);

/** Tỷ giá lấy được gần nhất: cache bị xoá (revalidatePath) đúng lúc cả hai nguồn lỗi thì vẫn còn số dùng. */
let last = FALLBACK_RATE;

/** Phía server: loại tiền người dùng chọn ở header + tỷ giá đang dùng. Không ném. */
export async function getMoney(): Promise<Money> {
  const [store, rate] = await Promise.all([
    cookies(),
    fetchRate().then((r) => (last = r), (e) => (console.warn("[app] RATE:", e), last)),
  ]);
  return { currency: toCurrency(store.get(CURRENCY_COOKIE)?.value), rate };
}
