import assert from "node:assert/strict";
import { test } from "node:test";

import { parseWeather, weatherKind } from "./weather-bmkg.ts";
import { isNight, slotTime, weatherDays } from "./weather.ts";

const raw = (datetime: string, weather_desc_en: string, t = 26) => ({ datetime, t, hu: 87, weather_desc_en });
const json = (...slots: ReturnType<typeof raw>[]) => ({ data: [{ cuaca: [slots] }] });

test("mô tả BMKG → loại thời tiết", () => {
  const cases = {
    Sunny: "sunny", "Partly Cloudy": "partly", "Mostly Cloudy": "cloudy", "Light Rain": "lightRain", "Moderate Rain": "rain",
    "Heavy Rain": "heavyRain", Thunderstorm: "storm", Thunder: "storm", Fog: "haze", "Volcanic Ash": null,
  };
  for (const [desc, kind] of Object.entries(cases)) assert.equal(weatherKind(desc), kind, desc);
});

test("hôm nay = mốc chưa qua theo UTC+7, ngày mai lấy mốc xấu nhất ban ngày", () => {
  const slots = parseWeather(json(
    raw("2026-12-26T18:00:00Z", "Thunderstorm"), // 01:00 ngày 27
    raw("2026-12-25T07:00:00Z", "Heavy Rain"), // 14:00, đã qua
    raw("2026-12-25T10:00:00Z", "Mostly Cloudy"), // 17:00
    raw("2026-12-25T13:00:00Z", "Light Rain", 25), // 20:00
    raw("2026-12-25T19:00:00Z", "Thunderstorm", 24), // 02:00 ngày 26
    raw("2026-12-26T04:00:00Z", "Light Rain", 28), // 11:00 ngày 26
    raw("2026-12-26T07:00:00Z", "Sunny", 31), // 14:00 ngày 26
  ));
  const { now, today, tomorrow } = weatherDays(slots, Date.parse("2026-12-25T11:00:00Z"));
  assert.equal(slotTime(now!), "17:00");
  assert.deepEqual([today!.slots.length, today!.min, today!.max, today!.rainAt], [2, 25, 26, "20:00"]);
  assert.deepEqual([slotTime(tomorrow!.main), tomorrow!.slots.length, tomorrow!.min, tomorrow!.max], ["11:00", 3, 24, 31]);
  assert.equal(isNight(today!.slots[1]), true);
  assert.equal(isNight(tomorrow!.main), false);
});

test("hết mốc của hôm nay, dữ liệu sai dạng", () => {
  const late = weatherDays(parseWeather(json(raw("2026-12-25T19:00:00Z", "Sunny"))), Date.parse("2026-12-25T16:30:00Z"));
  assert.equal(late.today, null);
  assert.equal(late.now?.kind, "sunny");
  assert.deepEqual(weatherDays([], Date.now()), { now: null, today: null, tomorrow: null });
  assert.throws(() => parseWeather({ message: "error" }));
});
