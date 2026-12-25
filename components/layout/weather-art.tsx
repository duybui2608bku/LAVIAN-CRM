import type { WeatherKind } from "@/lib/weather";
import { cn } from "@/lib/utils";

/**
 * Hình thời tiết bằng SVG + CSS (keyframes `wx-*` ở app/globals.css, tắt khi máy bật "giảm chuyển động").
 * Không dùng gradient / clipPath có id: header máy tính và điện thoại cùng vẽ 1 hình, trùng id là mất màu.
 */
type Props = { kind: WeatherKind | null; night: boolean };

const CLOUD = "M7 19a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.5-1.2A5.1 5.1 0 0 1 17.6 19Z";
const MOON = "M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2Z";
const BOLT = "M13 10l-4.2 6.2h3L10.6 21l5-7h-3.1L14.4 10Z";
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

const isWet = (kind: Props["kind"]) => kind === "lightRain" || kind === "rain" || kind === "heavyRain" || kind === "storm";

/** Icon nhỏ: header (`animated`) và từng mốc 3 giờ (đứng yên). Màu giữa thang để đọc được trên cả nền sáng và tối. */
export function WeatherIcon({ kind, night, animated, className }: Props & { animated?: boolean; className?: string }) {
  const clear = kind === "sunny" || kind === "partly";
  const wet = isWet(kind);
  const drops = kind === "lightRain" ? [9, 15] : [7.5, 12, 16.5];
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("shrink-0", animated && "wx-live", className)}>
      {clear && (
        <g transform={kind === "partly" ? "translate(8.5 -.5) scale(.62)" : undefined}>
          {night ? <path d={MOON} fill="#8b9cf0" /> : (
            <>
              <circle cx="12" cy="12" r="4.8" fill="#f5a623" />
              <g className="wx-spin" stroke="#f5a623" strokeWidth="2" strokeLinecap="round">
                {RAYS.map((a) => <path key={a} d="M12 1.8v2.4" transform={`rotate(${a} 12 12)`} />)}
              </g>
            </>
          )}
        </g>
      )}
      {kind !== "sunny" && kind !== "haze" && (
        <path d={CLOUD} fill={wet ? "#7d8ca3" : "#9fb0c6"} transform={wet ? "translate(0 -4)" : kind === "partly" ? "translate(-1 2.5) scale(.95)" : undefined} />
      )}
      {wet && kind !== "storm" && (
        <g stroke="#3b82f6" strokeWidth="1.9" strokeLinecap="round">
          {drops.map((x, i) => <path key={x} className="wx-drip" style={{ animationDelay: `${i * -0.35}s` }} d={`M${x} 17.6l-.9 2.9`} />)}
        </g>
      )}
      {kind === "storm" && <path className="wx-bolt" d={BOLT} fill="#f5a623" transform="translate(0 1.5)" />}
      {kind === "haze" && (
        <g stroke="#94a3b8" strokeWidth="2" strokeLinecap="round">
          <path className="wx-drift" d="M4 8h13" /><path className="wx-drift-back" d="M7 12.5h13" /><path className="wx-drift" d="M4 17h11" />
        </g>
      )}
    </svg>
  );
}

/** Nền trời: đậm ở bên trái (chỗ đặt chữ trắng), sáng dần sang phải. */
function sky({ kind, night }: Props): string {
  if (kind === "storm") return "linear-gradient(105deg, #1b1f36, #4a4f7c)";
  if (isWet(kind)) return night ? "linear-gradient(105deg, #1a2438, #3c4d6b)" : "linear-gradient(105deg, #2f4160, #6c83a6)";
  if (night) return "linear-gradient(105deg, #10183a, #35417f)";
  if (kind === "haze") return "linear-gradient(105deg, #4a5360, #98a1ab)";
  if (kind === "sunny" || kind === "partly") return "linear-gradient(105deg, #1a62ae, #63b3ee)";
  return "linear-gradient(105deg, #435a72, #8ba3ba)";
}

const W = 340;
const H = 132;
const STARS = [[150, 22], [186, 46], [204, 16], [231, 60], [318, 24], [330, 78], [172, 84], [296, 108]] as const;
/** Mưa to hơn = nhiều hạt hơn, rơi nhanh hơn (giây / vòng). */
const RAIN = { lightRain: [16, 1.5], rain: [30, 1.05], heavyRain: [52, 0.75], storm: [44, 0.8] } as const;
const SLANT = 26;

/** 1 lớp mưa: hạt rải đều (không ngẫu nhiên để server và trình duyệt vẽ giống nhau), xếp 2 bản chồng dọc nên trôi liền mạch. */
function RainLayer({ count, seconds, near }: { count: number; seconds: number; near: boolean }) {
  const drops = Array.from({ length: count }, (_, i) => {
    const x = (i * 0.7548777 * (W + SLANT) + (near ? 0 : 17)) % (W + SLANT);
    const y = (i * 0.5698403 * H + (near ? 0 : 31)) % H;
    const len = near ? 13 : 8;
    return `M${x.toFixed(1)} ${y.toFixed(1)}l${((-SLANT / H) * len).toFixed(1)} ${len}`;
  }).join("");
  return (
    <g className="wx-rain" style={{ animationDuration: `${near ? seconds : seconds * 1.5}s` }}
      stroke="#d6e6ff" strokeWidth={near ? 1.7 : 1.1} strokeOpacity={near ? 0.65 : 0.4} strokeLinecap="round" fill="none">
      <path d={drops} />
      <path d={drops} transform={`translate(${SLANT} ${-H})`} />
    </g>
  );
}

/** Cảnh thời tiết động phủ kín khung cha (cha cần `relative overflow-hidden`). */
export function WeatherScene({ kind, night }: Props) {
  const wet = isWet(kind);
  const clear = kind === "sunny" || kind === "partly";
  const cloudFill = wet ? (kind === "storm" ? "#737aa3" : night ? "#64769a" : "#a3b3cb") : night ? "#5a679c" : "#ffffff";
  return (
    <div aria-hidden className="absolute inset-0" style={{ background: sky({ kind, night }) }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMid slice" className="wx-live size-full">
        {night && !wet && kind !== "haze" && STARS.map(([x, y], i) => (
          <circle key={x} className="wx-twinkle" style={{ animationDelay: `${i * -0.7}s` }} cx={x} cy={y} r={i % 3 ? 1.1 : 1.7} fill="#fff" />
        ))}
        {clear && (night ? <path d={MOON} fill="#f4e7b4" transform="translate(236 14) scale(3.1)" /> : (
          <>
            <circle className="wx-glow" cx="272" cy="50" r="46" fill="#ffe08a" opacity=".28" />
            <g className="wx-spin" stroke="#ffd45e" strokeWidth="5" strokeLinecap="round">
              {RAYS.map((a) => <path key={a} d="M272 4v11" transform={`rotate(${a} 272 50)`} />)}
            </g>
            <circle cx="272" cy="50" r="25" fill="#ffc933" />
          </>
        ))}
        {kind === "haze" && (
          <g stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".32">
            <path className="wx-drift" d="M190 34h120" /><path className="wx-drift-back" d="M220 56h150" />
            <path className="wx-drift" d="M170 78h130" /><path className="wx-drift-back" d="M206 100h110" />
          </g>
        )}
        {wet && <RainLayer count={RAIN[kind as keyof typeof RAIN][0]} seconds={RAIN[kind as keyof typeof RAIN][1]} near={false} />}
        {kind === "storm" && (
          <>
            <rect className="wx-flash" width={W} height={H} fill="#dfe4ff" opacity="0" />
            <path className="wx-bolt" d="M262 48l-20 34h15l-9 38 33-48h-17l13-24Z" fill="#ffe27a" />
          </>
        )}
        {kind !== "sunny" && kind !== "haze" && (
          <g fill={cloudFill}>
            <g className="wx-drift-back"><path d={CLOUD} opacity=".55" transform={`translate(158 ${wet ? -26 : 4}) scale(4.2)`} /></g>
            <g className="wx-drift">
              <path d={CLOUD} opacity={wet ? 1 : 0.88} transform={kind === "partly" ? "translate(228 34) scale(4.4)" : `translate(214 ${wet ? -30 : 6}) scale(5)`} />
            </g>
          </g>
        )}
        {wet && <RainLayer count={RAIN[kind as keyof typeof RAIN][0]} seconds={RAIN[kind as keyof typeof RAIN][1]} near />}
      </svg>
    </div>
  );
}
