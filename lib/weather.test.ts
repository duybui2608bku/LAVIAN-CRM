import assert from "node:assert/strict";
import { test } from "node:test";

import { parseWeather, weatherKind } from "./weather-bmkg.ts";
import { weatherDays, type WeatherPart } from "./weather.ts";

const raw = (datetime: string, weather_desc_en: string, t = 26) => ({ datetime, t, hu: 87, weather_desc_en });
const json = (...slots: ReturnType<typeof raw>[]) => ({ data: [{ cuaca: [slots] }] });

test("mô tả BMKG → loại thời tiết", () => {
  const cases = {
    Sunny: "sunny", "Partly Cloudy": "partly", "Mostly Cloudy": "cloudy", "Light Rain": "lightRain", "Moderate Rain": "rain",
    "Heavy Rain": "heavyRain", Thunderstorm: "storm", Thunder: "storm", Fog: "haze", "Volcanic Ash": null,
  };
  for (const [desc, kind] of Object.entries(cases)) assert.equal(weatherKind(desc), kind, desc);
});

test("mỗi ngày chia Sáng 08–12, Chiều 12–20 theo UTC+7, lấy mốc xấu nhất; mốc đã qua vẫn giữ", () => {
  const slots = parseWeather(json(
    raw("2026-12-25T00:00:00Z", "Thunderstorm", 24), // 07:00, trước buổi sáng
    raw("2026-12-25T03:00:00Z", "Partly Cloudy", 30), // 10:00
    raw("2026-12-25T05:00:00Z", "Sunny", 31), // 12:00, thuộc chiều
    raw("2026-12-25T09:00:00Z", "Light Rain", 28), // 16:00
    raw("2026-12-25T12:00:00Z", "Mostly Cloudy", 27), // 19:00
    raw("2026-12-25T13:00:00Z", "Heavy Rain", 22), // 20:00, sau buổi chiều
    raw("2026-12-25T18:00:00Z", "Thunderstorm", 23), // 01:00 ngày 26
    raw("2026-12-26T06:00:00Z", "Mostly Cloudy", 29), // 13:00 ngày 26
  ));
  const { today, tomorrow } = weatherDays(slots, Date.parse("2026-12-25T11:00:00Z"));
  const brief = (p: WeatherPart | null) => p && [p.main.kind, p.min, p.max];
  assert.deepEqual(brief(today!.morning), ["partly", 30, 30]);
  assert.deepEqual(brief(today!.afternoon), ["lightRain", 27, 31]);
  assert.equal(tomorrow!.morning, null);
  assert.deepEqual(brief(tomorrow!.afternoon), ["cloudy", 29, 29]);
});

test("ngày không có mốc nào, dữ liệu sai dạng", () => {
  const late = weatherDays(parseWeather(json(raw("2026-12-26T03:00:00Z", "Sunny"))), Date.parse("2026-12-25T16:30:00Z"));
  assert.equal(late.today, null);
  assert.equal(late.tomorrow?.morning?.main.kind, "sunny");
  assert.deepEqual(weatherDays([], Date.now()), { today: null, tomorrow: null });
  assert.throws(() => parseWeather({ message: "error" }));
});
