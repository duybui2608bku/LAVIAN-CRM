import { requireActive } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import type { WeatherSlot } from "@/lib/weather";
import { parseWeather, WEATHER_API } from "@/lib/weather-bmkg";

export type WeatherResponse = { slots?: WeatherSlot[]; error?: string };

/** Dự báo khu vực chi nhánh cho header. BMKG giới hạn 60 lượt / phút / IP → lưu tạm 30 phút, dùng chung mọi người. */
export async function GET(): Promise<Response> {
  try {
    await requireActive();
    const res = await fetch(WEATHER_API, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`BMKG ${res.status}`);
    return Response.json({ slots: parseWeather(await res.json()) } satisfies WeatherResponse);
  } catch (error) {
    const e = normalizeError(error);
    return Response.json({ error: e.message } satisfies WeatherResponse, { status: e.status ?? 500 });
  }
}
