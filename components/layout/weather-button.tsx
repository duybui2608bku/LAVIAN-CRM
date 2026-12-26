"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Popover } from "antd";
import { Droplets, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";

import type { WeatherResponse } from "@/app/api/weather/route";
import { FilterTabs } from "@/components/common/filter-tabs";
import { WeatherIcon, WeatherScene } from "@/components/layout/weather-art";
import { PART_KEYS, WEATHER_AREA, WEATHER_PARTS, WEATHER_SOURCE, weatherDays, type WeatherSlot } from "@/lib/weather";

const HALF_HOUR = 30 * 60_000;

type Days = ReturnType<typeof weatherDays>;
type DayKey = "today" | "tomorrow";

/** Nút thời tiết chi nhánh ở header: icon động + nhiệt độ cao nhất của buổi Sáng và Chiều, bấm xem hôm nay / ngày mai. Chưa có dữ liệu hoặc lỗi → không hiện. */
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
  // Gần nửa đêm có thể hết mốc của hôm nay → hiện ngày mai, có ghi rõ.
  const day = data?.today ?? data?.tomorrow;
  if (!data || !day) return null;
  const parts = PART_KEYS.flatMap((key) => (day[key] ? [{ key, ...day[key] }] : []));
  const title = `${t("title")} (${t(data.today ? "today" : "tomorrow")}): ${parts.map((p) => `${t(p.key)} ${label(p.main)}, ${p.max}°C`).join("; ")}`;

  return (
    <Popover trigger="click" placement="bottomRight" arrow={false} destroyOnHidden content={<WeatherPanel days={data} />}>
      <button type="button" aria-label={title} title={title}
        className="flex h-9 items-center gap-x-3 rounded-lg px-2 transition-colors hover:bg-muted active:bg-muted max-lg:h-11 max-lg:gap-x-2">
        {!data.today && <span className="text-xs text-muted-foreground">{t("tomorrow")}</span>}
        {/* Điện thoại: 2 buổi xếp 2 dòng cho vừa thanh trên. */}
        <span className="flex gap-x-3 max-lg:flex-col">
          {parts.map((p) => (
            <span key={p.key} className="flex items-center gap-1.5 text-sm max-lg:gap-1 max-lg:text-xs">
              <span className="text-muted-foreground max-lg:flex-1 max-lg:text-start">{t(p.key)}</span>
              <WeatherIcon kind={p.main.kind} className="size-6 max-lg:size-4.5" />
              <span className="font-medium tabular-nums">{p.max}°</span>
            </span>
          ))}
        </span>
      </button>
    </Popover>
  );
}

const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

function useWeatherLabel() {
  const t = useTranslations("weather.kind");
  return (slot: WeatherSlot) => (!slot.kind ? slot.desc : t(slot.kind));
}

export function WeatherPanel({ days }: { days: Days }) {
  const t = useTranslations("weather");
  const label = useWeatherLabel();
  const keys = (["today", "tomorrow"] as const).filter((k) => days[k]);
  const [picked, setPicked] = useState<DayKey>("today");
  const key = days[picked] ? picked : keys[0];
  const day = key && days[key];
  if (!day) return null;

  return (
    <div className="flex w-88 max-w-[calc(100vw-3rem)] flex-col gap-3">
      <FilterTabs<DayKey> value={key} onChange={setPicked} ariaLabel={t("title")} items={keys.map((k) => ({ value: k, label: t(k) }))} />

      {PART_KEYS.map((k) => {
        const part = day[k];
        if (!part) return null;
        const { main, min, max } = part;
        const [from, to] = WEATHER_PARTS[k];
        return (
          // key có ngày: đổi ngày thì cảnh chạy lại từ đầu.
          <div key={`${key}-${k}`} className="relative flex h-32 flex-col justify-between overflow-hidden rounded-lg p-3 text-white">
            <WeatherScene kind={main.kind} />
            <div className="relative text-sm"><span className="font-semibold">{t(k)}</span> <span className="tabular-nums">{hour(from)}–{hour(to)}</span></div>
            <div className="relative">
              <div className="text-2xl leading-none font-semibold tabular-nums">{min === max ? `${min}°C` : `${min}–${max}°C`}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-sm">
                <span className="font-medium">{label(main)}</span>
                <span className="flex items-center gap-1"><Droplets className="size-3.5" />{t("humidity", { value: main.humidity })}</span>
              </div>
            </div>
          </div>
        );
      })}

      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><MapPin className="size-3.5" />{WEATHER_AREA}</span>
        <a href={WEATHER_SOURCE} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-primary">BMKG</a>
      </div>
    </div>
  );
}
