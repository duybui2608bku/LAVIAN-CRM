"use client";

import * as React from "react";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
  type ChartType,
  type Plugin,
} from "chart.js";
import { FunnelController, TrapezoidElement } from "chartjs-chart-funnel";
import { Bar, Chart, Line } from "react-chartjs-2";

ChartJS.register(BarElement, FunnelController, TrapezoidElement, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend);

type Palette = { primary: string; series2: string; fg: string; muted: string; border: string; card: string; font: string };
const FALLBACK: Palette = {
  primary: "#684fd4",
  series2: "#d97706",
  fg: "#18181b",
  muted: "#71717a",
  border: "#e7e7ec",
  card: "#ffffff",
  font: "system-ui, sans-serif",
};

const VARS = ["--chart-1", "--chart-2", "--foreground", "--muted-foreground", "--border", "--card"] as const;

/** Đổi theme (next-themes đổi class/style trên <html>) → đọc lại màu. */
function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
  return () => mo.disconnect();
}
const snapshot = () => {
  const css = getComputedStyle(document.documentElement);
  return [...VARS.map((v) => css.getPropertyValue(v).trim()), getComputedStyle(document.body).fontFamily].join("|");
};

/** Canvas không đọc được CSS var → lấy giá trị thật của theme hiện tại. */
function usePalette(): Palette {
  const key = React.useSyncExternalStore(subscribe, snapshot, () => "");
  return React.useMemo(() => {
    const [primary, series2, fg, muted, border, card, font] = key.split("|");
    return {
      primary: primary || FALLBACK.primary,
      series2: series2 || FALLBACK.series2,
      fg: fg || FALLBACK.fg,
      muted: muted || FALLBACK.muted,
      border: border || FALLBACK.border,
      card: card || FALLBACK.card,
      font: font || FALLBACK.font,
    };
  }, [key]);
}

const rgb = (hex: string): [number, number, number] | null => {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
/** Trộn màu a → b theo t (0..1); màu không phải hex thì giữ a. */
function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  if (!x || !y) return a;
  return `rgb(${x.map((c, i) => Math.round(c + (y[i] - c) * t)).join(",")})`;
}
const alpha = (color: string, a: number) => {
  const x = rgb(color);
  return x ? `rgba(${x.join(",")},${a})` : color;
};

export type FunnelStep = { label: string; value: string; detail?: string };

declare module "chart.js" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface PluginOptionsByType<TType extends ChartType> {
    funnelLabels?: { steps: FunnelStep[]; font: string };
  }
}

/** In nhãn + số trực tiếp lên từng tầng phễu; chữ luôn trắng. */
const funnelLabels: Plugin<"funnel", { steps: FunnelStep[]; font: string }> = {
  id: "funnelLabels",
  afterDatasetsDraw(chart, _args, { steps, font }) {
    const { ctx } = chart;
    const els = chart.getDatasetMeta(0).data;
    const halfOf = (i: number) => {
      const { x, base } = els[i].getProps(["x", "base"], true) as { x: number; base: number };
      return Math.abs(x - base);
    };
    els.forEach((el, i) => {
      const s = steps?.[i];
      if (!s) return;
      const { y, base } = el.getProps(["y", "base"], true) as { y: number; base: number };
      // Cạnh xiên thu từ độ rộng tầng này về tầng sau → lấy độ rộng ở giữa tầng.
      const half = (halfOf(i) + halfOf(Math.min(i + 1, els.length - 1))) / 2;
      const pad = 16;
      const value = s.detail ? `${s.value} (${s.detail})` : s.value;
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "middle";
      ctx.font = `500 12px ${font}`;
      const lw = ctx.measureText(s.label).width;
      ctx.font = `600 12px ${font}`;
      const vw = ctx.measureText(value).width;
      if (lw + vw + pad * 3 <= half * 2) {
        ctx.font = `500 12px ${font}`;
        ctx.textAlign = "left";
        ctx.fillText(s.label, base - half + pad, y);
        ctx.font = `600 12px ${font}`;
        ctx.textAlign = "right";
        ctx.fillText(value, base + half - pad, y);
      } else {
        // Tầng hẹp: xếp 2 dòng ở giữa.
        ctx.textAlign = "center";
        ctx.font = `500 11px ${font}`;
        ctx.fillText(s.label, base, y - 7);
        ctx.font = `600 11px ${font}`;
        ctx.fillText(value, base, y + 7);
      }
      ctx.restore();
    });
  },
};

/**
 * Phễu dạng hình thang (Chart.js + chartjs-chart-funnel). Độ rộng các tầng thu hẹp đều theo thứ tự
 * (dáng phễu cố định), số thật + % in trực tiếp trên từng tầng.
 */
export function FunnelChart({ steps, ariaLabel }: { steps: FunnelStep[]; ariaLabel: string }) {
  const p = usePalette();
  const n = steps.length;
  // Sequential 1 hue: tầng đầu đậm nhất, nhạt dần về màu chính ở đáy (không nhạt hơn, để chữ trắng đọc được).
  const colors = steps.map((_, i) => mix(p.primary, "#000000", n > 1 ? (1 - i / (n - 1)) * 0.4 : 0));
  const widths = steps.map((_, i) => 1 - (n > 1 ? (i / (n - 1)) * 0.55 : 0));

  const options: ChartOptions<"funnel"> = {
    indexAxis: "y",
    maintainAspectRatio: false,
    animation: { duration: 400 },
    elements: { trapezoid: { shrinkAnchor: "top", shrinkFraction: 1, borderWidth: 2, borderColor: p.card } },
    plugins: {
      funnelLabels: { steps, font: p.font },
      tooltip: {
        displayColors: false,
        callbacks: {
          title: (items) => steps[items[0]?.dataIndex ?? 0]?.label ?? "",
          label: (item) => {
            const s = steps[item.dataIndex];
            return s ? (s.detail ? `${s.value} (${s.detail})` : s.value) : "";
          },
        },
      },
    },
  };

  return (
    <div className="relative h-60">
      <Chart
        type="funnel"
        aria-label={ariaLabel}
        role="img"
        data={{ labels: steps.map((s) => s.label), datasets: [{ data: widths, backgroundColor: colors }] }}
        options={options}
        plugins={[funnelLabels]}
      />
    </div>
  );
}

export type TrendSeries = { label: string; data: number[] };

/** Biểu đồ đường + vùng (2 series, 1 trục). Tooltip theo ngày, legend dạng chấm tròn. */
export function TrendChart({ labels, series, ariaLabel }: { labels: string[]; series: [TrendSeries, TrendSeries]; ariaLabel: string }) {
  const p = usePalette();
  const colors = [p.primary, p.series2];

  const options: ChartOptions<"line"> = {
    maintainAspectRatio: false,
    animation: { duration: 400 },
    interaction: { mode: "index", intersect: false },
    font: { family: p.font },
    scales: {
      x: {
        grid: { display: false },
        border: { color: p.border },
        ticks: { color: p.muted, font: { size: 11, family: p.font }, maxRotation: 0, autoSkipPadding: 12 },
      },
      y: {
        beginAtZero: true,
        grid: { color: alpha(p.border, 0.8) },
        border: { display: false },
        ticks: { color: p.muted, font: { size: 11, family: p.font }, precision: 0, maxTicksLimit: 5 },
      },
    },
    plugins: {
      legend: {
        position: "top",
        align: "end",
        labels: { color: p.fg, usePointStyle: true, pointStyle: "circle", boxWidth: 8, boxHeight: 8, font: { size: 12, family: p.font } },
      },
      tooltip: { usePointStyle: true, boxPadding: 4 },
    },
  };

  return (
    <div className="relative h-60">
      <Line
        aria-label={ariaLabel}
        role="img"
        options={options}
        data={{
          labels,
          datasets: series.map((s, i) => ({
            label: s.label,
            data: s.data,
            borderColor: colors[i],
            backgroundColor: (ctx: { chart: ChartJS }) => {
              const { ctx: c, chartArea } = ctx.chart;
              if (!chartArea) return alpha(colors[i], 0.12);
              const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
              g.addColorStop(0, alpha(colors[i], i === 0 ? 0.28 : 0.18));
              g.addColorStop(1, alpha(colors[i], 0));
              return g;
            },
            fill: "origin",
            // Cong mượt mà không vọt quá số thật (không lõm xuống dưới 0).
            cubicInterpolationMode: "monotone" as const,
            borderWidth: 2,
            // Không chấm từng ngày, chỉ hiện khi rê chuột; kỳ 1 ngày không có đường nên giữ chấm.
            pointRadius: labels.length === 1 ? 3 : 0,
            pointHoverRadius: 4,
            pointBackgroundColor: colors[i],
            pointBorderColor: colors[i],
          })),
        }}
      />
    </div>
  );
}

/** In số lên đầu cột khi cột đủ rộng (kỳ dài cột hẹp thì xem ở tooltip). */
const barValues = (color: string, font: string): Plugin<"bar"> => ({
  id: "barValues",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `600 11px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    chart.data.datasets.forEach((set, i) => {
      if (!chart.isDatasetVisible(i)) return;
      chart.getDatasetMeta(i).data.forEach((el, j) => {
        const { x, y, base, width } = el.getProps(["x", "y", "base", "width"], true) as { x: number; y: number; base: number; width: number };
        const text = String(set.data[j]);
        if (base - y >= 18 && ctx.measureText(text).width + 2 <= width) ctx.fillText(text, x, y + 4);
      });
    });
    ctx.restore();
  },
});

/**
 * Kỳ ít ngày: ô mỗi ngày rộng hơn 2 cột nhiều, để tỉ lệ cố định thì 2 cột cùng ngày bị tách xa.
 * Bó nhóm lại vừa 2 cột (26px mỗi cột, gồm khe hở). ~40px là trục dọc.
 */
const pairWidth = ({ chart }: { chart: { width: number; data: { labels?: unknown[] } } }) =>
  Math.min(0.7, (52 * (chart.data.labels?.length || 1)) / Math.max(chart.width - 40, 1));

/** Biểu đồ cột đôi theo ngày (2 series, 1 trục). */
export function DayBarChart({ labels, series, ariaLabel }: { labels: string[]; series: [TrendSeries, TrendSeries]; ariaLabel: string }) {
  const p = usePalette();
  const colors = [p.primary, p.series2];
  const plugins = React.useMemo(() => [barValues(p.card, p.font)], [p]);
  const options: ChartOptions<"bar"> = {
    maintainAspectRatio: false,
    animation: { duration: 400 },
    interaction: { mode: "index", intersect: false },
    font: { family: p.font },
    scales: {
      x: {
        grid: { display: false },
        border: { color: p.border },
        ticks: { color: p.muted, font: { size: 11, family: p.font }, maxRotation: 0, autoSkipPadding: 12 },
      },
      y: {
        beginAtZero: true,
        grid: { color: alpha(p.border, 0.8) },
        border: { display: false },
        ticks: { color: p.muted, font: { size: 11, family: p.font }, precision: 0, maxTicksLimit: 5 },
      },
    },
    plugins: {
      legend: {
        position: "top",
        align: "start",
        labels: { color: p.fg, usePointStyle: true, pointStyle: "circle", boxWidth: 8, boxHeight: 8, font: { size: 12, family: p.font } },
      },
      tooltip: { usePointStyle: true, boxPadding: 4 },
    },
  };
  return (
    <div className="relative h-64">
      {/* key: react-chartjs-2 chỉ đọc `plugins` lúc tạo biểu đồ → đổi theme thì tạo lại. */}
      <Bar key={p.card} aria-label={ariaLabel} role="img" options={options} plugins={plugins}
        data={{
          labels,
          datasets: series.map((s, i) => ({
            label: s.label, data: s.data, backgroundColor: colors[i], borderRadius: 4, maxBarThickness: 24, barPercentage: 0.9,
            // Chart.js nhận hàm ở đây nhưng kiểu chỉ khai báo số.
            categoryPercentage: pairWidth as unknown as number,
          })),
        }} />
    </div>
  );
}
