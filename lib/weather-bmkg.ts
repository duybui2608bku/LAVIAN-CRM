import { z } from "zod";

import type { WeatherKind, WeatherSlot } from "./weather.ts";

/** Đọc dữ liệu BMKG, chỉ dùng ở server (tách khỏi lib/weather.ts để header không kéo zod về trình duyệt). Số cuối = mã phường adm4. */
export const WEATHER_API = "https://www.bmkg.go.id/publik/cuaca/31.74.07.1003";

const responseSchema = z.object({
  data: z.array(z.object({
    cuaca: z.array(z.array(z.object({
      datetime: z.string(), t: z.number(), hu: z.number(), weather_desc_en: z.string(),
    }))),
  })).min(1),
});

// Theo mô tả chứ không theo số mã: BMKG có mã ngoài bảng quen thuộc (VD 17 = Thunder).
const PATTERNS: [RegExp, WeatherKind][] = [
  [/thunder|storm|lightning/i, "storm"],
  [/heavy.*(rain|shower)/i, "heavyRain"],
  [/light.*(rain|shower)|drizzle/i, "lightRain"],
  [/rain|shower/i, "rain"],
  [/haz[ey]|fog|mist|smoke/i, "haze"],
  [/partly/i, "partly"],
  [/cloud|overcast/i, "cloudy"],
  [/sunny|clear/i, "sunny"],
];
export const weatherKind = (desc: string): WeatherKind | null => PATTERNS.find(([re]) => re.test(desc))?.[1] ?? null;

/** Dữ liệu BMKG → danh sách mốc theo thời gian. Sai dạng thì ném lỗi. */
export function parseWeather(json: unknown): WeatherSlot[] {
  return responseSchema.parse(json).data[0].cuaca.flat()
    .map((s) => ({
      at: s.datetime, temp: Math.round(s.t), humidity: Math.round(s.hu), kind: weatherKind(s.weather_desc_en), desc: s.weather_desc_en,
    }))
    .sort((a, b) => a.at.localeCompare(b.at));
}
