/**
 * Thời tiết khu vực chi nhánh, nguồn BMKG (cơ quan khí tượng Indonesia, bắt buộc hiện tên nguồn).
 * Đổi địa chỉ chi nhánh → đổi tên khu vực ở đây và mã phường ở lib/weather-bmkg.ts.
 */
export const WEATHER_AREA = "Kramat Pela, Kebayoran Baru";
export const WEATHER_SOURCE = "https://www.bmkg.go.id";

/** Xếp từ đẹp đến xấu: `worst` dựa vào thứ tự này. */
export const WEATHER_KINDS = ["sunny", "partly", "cloudy", "haze", "lightRain", "rain", "heavyRain", "storm"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];

/** Dự báo của 1 mốc 3 giờ. `kind` null = mô tả lạ, hiện nguyên `desc`. */
export type WeatherSlot = { at: string; temp: number; humidity: number; kind: WeatherKind | null; desc: string };

const SLOT_MS = 3 * 3_600_000;

const utc7 = (ms: number) => new Date(ms + 7 * 3_600_000).toISOString();
/** "HH:mm" theo UTC+7, không phụ thuộc múi giờ của máy. */
export const slotTime = (slot: WeatherSlot) => utc7(Date.parse(slot.at)).slice(11, 16);
export const isNight = (slot: WeatherSlot) => { const h = Number(slotTime(slot).slice(0, 2)); return h < 6 || h >= 18; };
export const isRainy = (slot: WeatherSlot) => slot.kind !== null && WEATHER_KINDS.indexOf(slot.kind) >= WEATHER_KINDS.indexOf("lightRain");

/** Mốc xấu nhất trong giờ ban ngày (08:00–20:00) — đại diện cho cả ngày mai. */
function worst(slots: WeatherSlot[]): WeatherSlot {
  const day = slots.filter((s) => slotTime(s) >= "08:00" && slotTime(s) <= "20:00");
  const rank = (s: WeatherSlot) => (s.kind ? WEATHER_KINDS.indexOf(s.kind) : -1);
  return (day.length ? day : slots).reduce((a, b) => (rank(b) > rank(a) ? b : a));
}

export type WeatherDay = { main: WeatherSlot; slots: WeatherSlot[]; min: number; max: number; rainAt: string | null };

/** `now` = mốc hiện tại (header); hôm nay chỉ còn các mốc chưa qua, null khi BMKG hết mốc của ngày đó. */
export function weatherDays(all: WeatherSlot[], now: number) {
  const slots = all.filter((s) => Date.parse(s.at) + SLOT_MS > now);
  const day = (offset: number, main: (list: WeatherSlot[]) => WeatherSlot): WeatherDay | null => {
    const date = utc7(now + offset * 86_400_000).slice(0, 10);
    const list = slots.filter((s) => utc7(Date.parse(s.at)).slice(0, 10) === date);
    if (!list.length) return null;
    const temps = list.map((s) => s.temp);
    const rain = list.find(isRainy);
    return { main: main(list), slots: list, min: Math.min(...temps), max: Math.max(...temps), rainAt: rain ? slotTime(rain) : null };
  };
  return { now: slots.at(0) ?? null, today: day(0, (l) => l[0]), tomorrow: day(1, worst) };
}
