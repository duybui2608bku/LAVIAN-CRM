import { requireActive } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { weatherDate, type WeatherSlot } from "@/lib/weather";
import { parseWeather, WEATHER_API } from "@/lib/weather-bmkg";

export type WeatherResponse = { slots?: WeatherSlot[]; error?: string };

async function load(url: string, revalidate: number): Promise<WeatherSlot[]> {
  const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`BMKG ${res.status}`);
  return parseWeather(await res.json());
}

/** Dự báo khu vực chi nhánh cho header. BMKG giới hạn 60 lượt / phút / IP → lưu tạm 30 phút, dùng chung mọi người.
 * BMKG bỏ dần mốc đã qua: giữ thêm bản đầu tiên của ngày (URL kèm ngày) để buổi chiều vẫn còn số của buổi sáng; mốc trùng lấy bản mới. */
export async function GET(): Promise<Response> {
  try {
    await requireActive();
    const [first, latest] = await Promise.all([
      load(`${WEATHER_API}?d=${weatherDate(Date.now())}`, 86_400).catch(() => []),
      load(WEATHER_API, 1800),
    ]);
    const slots = [...new Map([...first, ...latest].map((s) => [s.at, s])).values()];
    return Response.json({ slots } satisfies WeatherResponse);
  } catch (error) {
    const e = normalizeError(error);
    return Response.json({ error: e.message } satisfies WeatherResponse, { status: e.status ?? 500 });
  }
}
