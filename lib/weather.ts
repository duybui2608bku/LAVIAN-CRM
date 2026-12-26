/**
 * Thời tiết khu vực chi nhánh, nguồn BMKG (cơ quan khí tượng Indonesia, bắt buộc hiện tên nguồn).
 * Đổi địa chỉ chi nhánh → đổi tên khu vực ở đây và mã phường ở lib/weather-bmkg.ts.
 */
export const WEATHER_AREA = "Kramat Pela, Kebayoran Baru";
export const WEATHER_SOURCE = "https://www.bmkg.go.id";

/** Xếp từ đẹp đến xấu: `weatherDays` lấy mốc xấu nhất theo thứ tự này. */
export const WEATHER_KINDS = ["sunny", "partly", "cloudy", "haze", "lightRain", "rain", "heavyRain", "storm"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];

/** Dự báo của 1 mốc 3 giờ. `kind` null = mô tả lạ, hiện nguyên `desc`. */
export type WeatherSlot = { at: string; temp: number; humidity: number; kind: WeatherKind | null; desc: string };

/** 2 buổi hiện ở header và bảng chi tiết: từ giờ đầu đến trước giờ cuối, theo UTC+7. */
export const WEATHER_PARTS = { morning: [8, 12], afternoon: [12, 20] } as const;
export type PartKey = keyof typeof WEATHER_PARTS;
export const PART_KEYS = Object.keys(WEATHER_PARTS) as PartKey[];

const utc7 = (ms: number) => new Date(ms + 7 * 3_600_000).toISOString();
/** "YYYY-MM-DD" theo UTC+7, không phụ thuộc múi giờ của máy. */
export const weatherDate = (ms: number) => utc7(ms).slice(0, 10);

/** Thời tiết 1 buổi: `main` = mốc xấu nhất trong buổi. */
export type WeatherPart = { main: WeatherSlot; min: number; max: number };
export type WeatherDay = Record<PartKey, WeatherPart | null>;

const rank = (s: WeatherSlot) => (s.kind ? WEATHER_KINDS.indexOf(s.kind) : -1);

/** Buổi không có mốc nào thì null; cả ngày không có thì ngày đó null. */
export function weatherDays(slots: WeatherSlot[], now: number) {
  const day = (offset: number): WeatherDay | null => {
    const date = weatherDate(now + offset * 86_400_000);
    const part = (key: PartKey): WeatherPart | null => {
      const [from, to] = WEATHER_PARTS[key];
      const list = slots.filter((s) => {
        const local = utc7(Date.parse(s.at));
        const hour = Number(local.slice(11, 13));
        return local.startsWith(date) && hour >= from && hour < to;
      });
      if (!list.length) return null;
      const temps = list.map((s) => s.temp);
      return { main: list.reduce((a, b) => (rank(b) > rank(a) ? b : a)), min: Math.min(...temps), max: Math.max(...temps) };
    };
    const result = { morning: part("morning"), afternoon: part("afternoon") };
    return result.morning || result.afternoon ? result : null;
  };
  return { today: day(0), tomorrow: day(1) };
}
