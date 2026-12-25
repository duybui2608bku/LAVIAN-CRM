"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Popover } from "antd";
import { Droplets, MapPin, Umbrella } from "lucide-react";
import { useTranslations } from "next-intl";

import type { WeatherResponse } from "@/app/api/weather/route";
import { FilterTabs } from "@/components/common/filter-tabs";
import { WeatherIcon, WeatherScene } from "@/components/layout/weather-art";
import { isNight, slotTime, WEATHER_AREA, WEATHER_SOURCE, weatherDays, type WeatherSlot } from "@/lib/weather";

const HALF_HOUR = 30 * 60_000;

type Days = ReturnType<typeof weatherDays>;
type DayKey = "today" | "tomorrow";

/** Nút thời tiết chi nhánh ở header: icon động + nhiệt độ, bấm xem hôm nay / ngày mai. Chưa có dữ liệu hoặc lỗi → không hiện. */
export function WeatherButton() {
  const t = useTranslations("weather");
  const label = useWeatherLabel();
  // Tính theo giờ lúc tải (30 phút / lần), không gọi Date.now() khi vẽ.
  const { data } = useQuery({
    queryKey: ["weather"],
    queryFn: async () => {
      const res = await fetch("/api/weather");
      const body = await res.json() as WeatherResponse;
      if (!body.slots) throw new Error(body.error);
      return weatherDays(body.slots, Date.now());
    },
    staleTime: HALF_HOUR,
    refetchInterval: HALF_HOUR,
    retry: 1,
  });
  if (!data?.now) return null;
  const { now } = data;
  const title = `${t("title")}: ${label(now)}, ${now.temp}°C`;

  return (
    <Popover trigger="click" placement="bottomRight" arrow={false} destroyOnHidden content={<WeatherPanel days={data} />}>
      <button type="button" aria-label={title} title={title}
        className="flex h-9 items-center gap-1.5 rounded-lg px-2 transition-colors hover:bg-muted active:bg-muted pointer-coarse:h-11">
        <WeatherIcon kind={now.kind} night={isNight(now)} animated className="size-6" />
        <span className="text-sm font-medium tabular-nums">{now.temp}°</span>
      </button>
    </Popover>
  );
}

function useWeatherLabel() {
  const t = useTranslations("weather.kind");
  return (slot: WeatherSlot) => (!slot.kind ? slot.desc : t(slot.kind === "sunny" && isNight(slot) ? "clearNight" : slot.kind));
}

export function WeatherPanel({ days }: { days: Days }) {
  const t = useTranslations("weather");
  const label = useWeatherLabel();
  const keys = (["today", "tomorrow"] as const).filter((k) => days[k]);
  const [picked, setPicked] = useState<DayKey>("today");
  const key = days[picked] ? picked : keys[0];
  const day = key && days[key];
  if (!day) return null;
  const { main, slots, min, max, rainAt } = day;
  const range = min === max ? `${min}°C` : `${min}–${max}°C`;

  return (
    <div className="flex w-88 max-w-[calc(100vw-3rem)] flex-col gap-3">
      <FilterTabs<DayKey> value={key} onChange={setPicked} ariaLabel={t("title")} items={keys.map((k) => ({ value: k, label: t(k) }))} />

      {/* key: đổi ngày thì cảnh chạy lại từ đầu. */}
      <div key={key} className="relative flex h-36 flex-col justify-between overflow-hidden rounded-lg p-3 text-white">
        <WeatherScene kind={main.kind} night={key === "today" && isNight(main)} />
        <span className="relative flex items-center gap-1 text-xs"><MapPin className="size-3.5" />{WEATHER_AREA}</span>
        <div className="relative">
          <div className="text-3xl leading-none font-semibold tabular-nums">{key === "today" ? `${main.temp}°C` : range}</div>
          <div className="mt-1.5 text-lg leading-tight font-medium">{label(main)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="flex items-center gap-1.5"><Umbrella className="size-4 text-muted-foreground" />{rainAt ? t("rainAt", { time: rainAt }) : t("noRain")}</span>
        <span className="flex items-center gap-1.5"><Droplets className="size-4 text-muted-foreground" />{t("humidity", { value: main.humidity })}</span>
      </div>

      <ul className="m-0 flex list-none gap-1 overflow-x-auto border-t border-border p-0 pt-3 [scrollbar-width:thin]">
        {slots.map((s) => (
          <li key={s.at} title={label(s)} className="flex min-w-10 flex-1 flex-col items-center gap-1 tabular-nums">
            <span className="text-xs text-muted-foreground">{slotTime(s)}</span>
            <WeatherIcon kind={s.kind} night={isNight(s)} className="size-6" />
            <span className="sr-only">{label(s)}</span>
            <span className="text-sm font-medium">{s.temp}°</span>
          </li>
        ))}
      </ul>

      <a href={WEATHER_SOURCE} target="_blank" rel="noreferrer" className="self-end text-xs text-muted-foreground hover:text-primary">BMKG</a>
    </div>
  );
}
