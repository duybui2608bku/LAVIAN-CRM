import dayjs from "dayjs";

import { code128 } from "@/lib/barcode";
import { VOUCHER_AMOUNT, VOUCHER_LATE_AMOUNT } from "@/lib/cards";

// Ảnh e-voucher gửi khách — chữ tiếng Anh cố định (gửi khách, không theo ngôn ngữ giao diện).
const W = 360;
const H = 500;
const M = 16; // lề quanh vé trong hệ toạ độ vẽ — bị cắt khỏi ảnh
const SCALE = 3; // PNG 984×1404: nét khi khách phóng to trong chat
const SANS = `"Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif`;
const SERIF = `Georgia, "Times New Roman", serif`;
const MONO = `Consolas, "SF Mono", Menlo, monospace`;
const INK = "#2b1838";
const MUTED = "#6b6177";
const GOLD = "#a16207";

/** Vẽ chữ giãn cách từng ký tự (ctx.letterSpacing chưa có ở mọi trình duyệt). */
function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, gap: number, align: "left" | "center" | "right" = "left") {
  const chars = [...text];
  const width = chars.reduce((w, c) => w + ctx.measureText(c).width, 0) + gap * (chars.length - 1);
  let cx = align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  ctx.textAlign = "left";
  for (const c of chars) {
    ctx.fillText(c, cx, y);
    cx += ctx.measureText(c).width + gap;
  }
  return width;
}

/** Ngắt dòng theo bề rộng. */
function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else line = next;
  }
  ctx.fillText(line, x, y);
}

/** Sao 4 cánh như ngôi sao trên logo. */
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null); // thiếu logo vẫn vẽ voucher
    img.src = src;
  });

/**
 * Vẽ e-voucher: vé 2 phần (đầu tím gradient như logo, thân trắng), răng cưa ở đường xé, mã vạch Code 128.
 * `validOn` = ngày phát (dùng trong ngày, 500k); null = quá ngày → tiền xe 300k, dùng lúc nào cũng được.
 */
export async function drawVoucher(canvas: HTMLCanvasElement, code: string, validOn: dayjs.Dayjs | null, logoSrc: string) {
  const ctx = canvas.getContext("2d")!;
  // Ảnh chỉ gồm tấm vé (không nền/viền ngoài): cắt bỏ lề M quanh vé, góc bo + khấc răng cưa trong suốt.
  canvas.width = (W - 2 * M) * SCALE;
  canvas.height = (H - 2 * M) * SCALE;
  ctx.setTransform(SCALE, 0, 0, SCALE, -M * SCALE, -M * SCALE);
  const img = await loadImage(logoSrc);

  const x0 = M, y0 = M, x1 = W - M, y1 = H - M, r = 18, cut = 214, notch = 12;
  const ticket = new Path2D();
  ticket.moveTo(x0 + r, y0);
  ticket.arcTo(x1, y0, x1, y0 + r, r);
  ticket.lineTo(x1, cut - notch);
  ticket.arc(x1, cut, notch, -Math.PI / 2, Math.PI / 2, true);
  ticket.arcTo(x1, y1, x1 - r, y1, r);
  ticket.arcTo(x0, y1, x0, y1 - r, r);
  ticket.lineTo(x0, cut + notch);
  ticket.arc(x0, cut, notch, Math.PI / 2, -Math.PI / 2, true);
  ticket.arcTo(x0, y0, x0 + r, y0, r);
  ticket.closePath();

  ctx.fillStyle = "#ffffff";
  ctx.fill(ticket);

  // ── Phần đầu: gradient tím chéo như logo ─────────────────────────────
  ctx.save();
  ctx.clip(ticket);
  const bg = ctx.createLinearGradient(x0, y0, x1, cut);
  bg.addColorStop(0, "#2b1838");
  bg.addColorStop(0.55, "#74308f");
  bg.addColorStop(1, "#3a1f4d");
  ctx.fillStyle = bg;
  ctx.fillRect(x0, y0, x1 - x0, cut - y0);
  // Vòng tròn trang trí mờ góc phải.
  ctx.strokeStyle = "rgba(240, 208, 120, 0.14)";
  ctx.lineWidth = 1.2;
  for (const rr of [70, 100, 130]) {
    ctx.beginPath();
    ctx.arc(x1 + 10, y0 + 10, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const gold = ctx.createLinearGradient(0, 110, 0, 170);
  gold.addColorStop(0, "#fbe7a1");
  gold.addColorStop(0.5, "#e2b64c");
  gold.addColorStop(1, "#b8862b");

  // Logo tròn + viền vàng.
  const lx = 36, ly = 38, ls = 54;
  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx + ls / 2, ly + ls / 2, ls / 2, 0, Math.PI * 2);
    ctx.clip();
    const full = ls / 0.83; // vòng tím chiếm ~83% ảnh logo
    ctx.drawImage(img, lx + ls / 2 - full / 2, ly + ls / 2 - full / 2, full, full);
    ctx.restore();
  }
  ctx.strokeStyle = "#e2b64c";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(lx + ls / 2, ly + ls / 2, ls / 2 + 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f0d078";
  ctx.font = `700 12px ${SANS}`;
  spaced(ctx, "E-VOUCHER", 104, 61, 3);
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = `500 11.5px ${SANS}`;
  ctx.fillText("Lavian Beauty Center", 104, 80);

  // Nhãn "SINGLE USE" góc phải.
  ctx.font = `700 9px ${SANS}`;
  const pillText = "SINGLE USE";
  const pillW = [...pillText].reduce((w, c) => w + ctx.measureText(c).width, 0) + 1.5 * (pillText.length - 1) + 16;
  const px = x1 - 18 - pillW, py = 47;
  ctx.strokeStyle = "rgba(240, 208, 120, 0.85)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(px, py, pillW, 20, 10);
  ctx.stroke();
  ctx.fillStyle = "#f0d078";
  spaced(ctx, pillText, px + pillW / 2, py + 13.5, 1.5, "center");

  // Số tiền: "Rp" nhỏ + "500.000" serif lớn vàng.
  const amount = (validOn ? VOUCHER_AMOUNT : VOUCHER_LATE_AMOUNT).toLocaleString("id-ID");
  ctx.fillStyle = gold;
  ctx.font = `600 22px ${SERIF}`;
  ctx.fillText("Rp", 36, 160);
  const rpW = ctx.measureText("Rp").width;
  ctx.font = `700 54px ${SERIF}`;
  ctx.fillText(amount, 36 + rpW + 8, 160);
  const amountEnd = 36 + rpW + 8 + ctx.measureText(amount).width;
  sparkle(ctx, Math.min(amountEnd + 12, x1 - 20), 118, 7);

  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = `600 10.5px ${SANS}`;
  spaced(ctx, validOn ? "OFF YOUR TREATMENT CARD" : "TRANSPORT ALLOWANCE", 37, 188, 2.2);

  // ── Đường xé ─────────────────────────────────────────────────────────
  ctx.strokeStyle = "#d9cce8";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(x0 + notch + 6, cut);
  ctx.lineTo(x1 - notch - 6, cut);
  ctx.stroke();
  ctx.setLineDash([]);

  // ── Phần thân ────────────────────────────────────────────────────────
  ctx.fillStyle = MUTED;
  ctx.font = `600 9.5px ${SANS}`;
  spaced(ctx, validOn ? "VALID ON" : "VALID", 36, 246, 1.6);
  spaced(ctx, "VOUCHER CODE", x1 - 20, 246, 1.6, "right");
  ctx.fillStyle = INK;
  ctx.font = `700 16px ${SANS}`;
  ctx.fillText(validOn ? validOn.locale("en").format("DD MMM YYYY") : "Any time", 36, 268);
  ctx.font = `700 16px ${MONO}`;
  ctx.textAlign = "right";
  ctx.fillText(code, x1 - 20, 268);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = `600 11px ${SANS}`;
  ctx.fillText(validOn ? "Today only · One voucher per customer" : "No expiry · One voucher per customer", 36, 285);

  ctx.fillStyle = MUTED;
  ctx.font = `400 12px ${SANS}`;
  wrap(ctx, validOn
    ? `Show this voucher when you buy a treatment card at Lavian Beauty Center today to get Rp ${amount} off.`
    : `Transport allowance: show this voucher when you buy a treatment card at Lavian Beauty Center to get Rp ${amount} off.`,
  36, 312, x1 - x0 - 40, 17);

  // Mã vạch Code 128 — module 2px, căn giữa.
  const bars = code128(code);
  const unit = 2;
  const bw = bars.reduce((a, b) => a + b, 0) * unit;
  let bx = Math.round(W / 2 - bw / 2);
  ctx.fillStyle = INK;
  bars.forEach((w, i) => {
    if (i % 2 === 0) ctx.fillRect(bx, 364, w * unit, 58);
    bx += w * unit;
  });
  ctx.font = `600 13px ${MONO}`;
  spaced(ctx, code, W / 2, 442, 7, "center");

  ctx.fillStyle = "#9a90a6";
  ctx.font = `400 9.5px ${SANS}`;
  ctx.textAlign = "center";
  ctx.fillText("Non-transferable · Not exchangeable for cash", W / 2, 468);
  ctx.textAlign = "left";
}
