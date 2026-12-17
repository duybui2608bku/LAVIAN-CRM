// Tạo 5 mẫu quảng cáo tuyển Master phun xăm (SVG + PNG 1080x1350).
// Chạy: node ads-tuyen-master/build.js
// Muốn đổi nội dung chung (nước, SĐT, lương) → sửa khối CONFIG bên dưới.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const CONFIG = {
  noiLam: "ĐÔNG NAM Á", // đổi thành tên nước cụ thể, ví dụ "INDONESIA"
  sdt: "0938 026 515",
  luong: "40–50",
};

const DIR = __dirname;
const W = 1080, H = 1350;
const PINK = "#E6007E", PINK_D = "#B80065", INK = "#141014";
const FONT = "'Segoe UI', Arial, sans-serif";

// ---- Logo: tách nền trắng của logo gốc → logo trong suốt (hồng / trắng)
async function makeLogo(color) {
  const { data, info } = await sharp(path.join(DIR, "_logo.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  const [r, g, b] = color;
  for (let i = 0; i < data.length; i += 4) {
    const a = Math.max(0, Math.min(255, Math.round(((255 - data[i + 1]) / 235) * 255)));
    out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
  }
  const png = await sharp(out, { raw: info }).png().toBuffer();
  return { uri: "data:image/png;base64," + png.toString("base64"), w: info.width, h: info.height };
}
const logo = (L, cx, y, w) => {
  const h = (w * L.h) / L.w;
  return `<image href="${L.uri}" x="${cx - w / 2}" y="${y}" width="${w}" height="${h}"/>`;
};

const svg = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<rect width="${W}" height="${H}" fill="${bg}"/>
${body}
</svg>`;
const t = (x, y, size, txt, o = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${o.w || 700}" fill="${o.fill || INK}" text-anchor="${o.anchor || "start"}"${o.ls ? ` letter-spacing="${o.ls}"` : ""}${o.italic ? ' font-style="italic"' : ""}>${txt.replace(/&(?!amp;)/g, "&amp;")}</text>`;
const tc = (y, size, txt, o = {}) => t(W / 2, y, size, txt, { ...o, anchor: "middle" });
const check = (cx, cy, r = 26, fill = PINK, stroke = "#fff") =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/><path d="M${cx - r * 0.42} ${cy + r * 0.02} L${cx - r * 0.1} ${cy + r * 0.34} L${cx + r * 0.46} ${cy - r * 0.32}" fill="none" stroke="${stroke}" stroke-width="${r * 0.22}" stroke-linecap="round" stroke-linejoin="round"/>`;
const cta = (y, label, o = {}) => {
  const w = o.w || 860, h = 116, x = (W - w) / 2;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="58" fill="${o.fill || PINK}"/>
${tc(y + 74, o.size || 46, label, { fill: o.color || "#fff", w: 800 })}`;
};

// ---------------- 1. So sánh thu nhập
function v1(L) {
  const card = (x, fill, stroke, label, big, sub, note, dark) => `
<rect x="${x}" y="500" width="420" height="470" rx="36" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="3"` : ""}/>
${t(x + 210, 580, 34, label, { anchor: "middle", fill: dark ? "#fff" : "#777", ls: 3 })}
${t(x + 210, 735, 100, big, { anchor: "middle", fill: dark ? "#fff" : "#9A9A9A", w: 900 })}
${t(x + 210, 800, 38, sub, { anchor: "middle", fill: dark ? "#FFD3EA" : "#9A9A9A", w: 600 })}
<line x1="${x + 50}" y1="850" x2="${x + 370}" y2="850" stroke="${dark ? "#ffffff55" : "#ddd"}" stroke-width="2"/>
${note.map((n, i) => t(x + 210, 905 + i * 44, 32, n, { anchor: "middle", fill: dark ? "#fff" : "#888", w: 500 })).join("")}`;
  return svg(`
${logo(L, W / 2, 60, 210)}
${tc(280, 92, "CÙNG TAY NGHỀ", { w: 900 })}
${tc(390, 92, "THU NHẬP GẤP 3", { w: 900, fill: PINK })}
${tc(450, 36, "Dành cho thợ phun xăm, đặc biệt mày Hairstroke", { w: 500, fill: "#555" })}
${card(70, "#F1EEF0", null, "Ở NHÀ", "10–15", "triệu/tháng", ["Khách lúc có", "lúc không"], false)}
${card(590, PINK, null, "MASTER ANA", CONFIG.luong + "+", "triệu/tháng", ["Khách ổn định,", "có sẵn nguồn"], true)}
<circle cx="540" cy="735" r="44" fill="#fff" stroke="${PINK}" stroke-width="4"/>
<path d="M520 735 H558 M544 719 L560 735 L544 751" fill="none" stroke="${PINK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
${[["Hỗ trợ VISA", 150], ["Hỗ trợ chỗ ở", 440], ["Hợp đồng rõ", 745]].map(([s, x]) => check(x, 1050, 22) + t(x + 34, 1063, 34, s, { w: 600 })).join("")}
${cta(1140, `NHẮN TIN NGAY · ${CONFIG.sdt}`)}
${tc(1310, 30, `Làm việc tại ${CONFIG.noiLam === "ĐÔNG NAM Á" ? "Đông Nam Á" : CONFIG.noiLam}`, { w: 500, fill: "#777" })}
`, "#FFF6FB");
}

// ---------------- 2. Con số lớn, nền tối
function v2(Lw) {
  const chips = ["Visa lao động", "Hỗ trợ chỗ ở", "Khách ổn định"];
  const cw = 290, gap = 25, x0 = (W - (cw * 3 + gap * 2)) / 2;
  return svg(`
<defs><radialGradient id="g" cx="0.5" cy="0.42" r="0.75"><stop offset="0" stop-color="#5A0A3C"/><stop offset="1" stop-color="#14060F"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#g)"/>
${logo(Lw, W / 2, 60, 200)}
${tc(300, 40, "TUYỂN DỤNG MASTER PHUN XĂM", { fill: "#FFD3EA", ls: 6, w: 700 })}
<rect x="270" y="340" width="540" height="76" rx="38" fill="none" stroke="#ffffff80" stroke-width="2"/>
${tc(391, 36, "LÀM VIỆC TẠI " + CONFIG.noiLam, { fill: "#fff", w: 700 })}
${tc(700, 290, CONFIG.luong, { fill: PINK, w: 900 })}
${tc(810, 96, "TRIỆU+/THÁNG", { fill: "#fff", w: 900 })}
${tc(875, 38, "Lương cơ bản + Hoa hồng + Thưởng", { fill: "#FFD3EA", w: 400, italic: true })}
${chips.map((c, i) => { const x = x0 + i * (cw + gap); return `<rect x="${x}" y="950" width="${cw}" height="86" rx="43" fill="#ffffff14" stroke="#ffffff40"/>` + t(x + cw / 2, 1006, 32, c, { anchor: "middle", fill: "#fff", w: 600 }); }).join("")}
${cta(1110, `ỨNG TUYỂN: ${CONFIG.sdt}`, { size: 50 })}
${tc(1290, 30, "Ưu tiên tay nghề mày Hairstroke", { fill: "#ffffffaa", w: 500 })}
`, "#14060F");
}

// ---------------- 3. Checklist chống lo bị lừa
function v3(L) {
  const items = [
    ["Biết rõ địa điểm làm việc", "trước khi nhận việc"],
    ["Ký hợp đồng rõ ràng", "trước khi đi"],
    ["Hỗ trợ thủ tục", "VISA lao động hợp pháp"],
    ["Hỗ trợ chỗ ở, sinh hoạt", "theo chính sách"],
    ["Thương hiệu lâu năm", "uy tín tại Đà Nẵng"],
  ];
  return svg(`
<rect width="${W}" height="420" fill="${PINK}"/>
<rect x="390" y="40" width="300" height="150" rx="28" fill="#fff"/>
${logo(L, W / 2, 52, 200)}
${tc(285, 78, "ĐI LÀM NƯỚC NGOÀI?", { fill: "#fff", w: 900 })}
${tc(375, 64, "PHẢI RÕ RÀNG TỪ ĐẦU", { fill: "#FFE2F1", w: 800 })}
${tc(500, 38, "Ana Beauty & Academy cam kết với Master:", { w: 600, fill: "#444" })}
${items.map(([a, b], i) => { const y = 580 + i * 112; return check(150, y, 30) + t(205, y - 4, 40, a, { w: 700 }) + t(205, y + 40, 32, b, { w: 400, fill: "#666" }); }).join("")}
<rect x="80" y="1120" width="920" height="200" rx="32" fill="#FFF0F7" stroke="${PINK}" stroke-width="3"/>
${tc(1185, 36, "THU NHẬP MASTER PHUN XĂM", { fill: "#555", ls: 2, w: 700 })}
${tc(1258, 64, `${CONFIG.luong} TRIỆU+/THÁNG`, { fill: PINK, w: 900 })}
${tc(1302, 30, `Nhắn tin hoặc gọi ${CONFIG.sdt}`, { fill: INK, w: 600 })}
`, "#FFFFFF");
}

// ---------------- 4. Thử thách tay nghề (vẽ mày Hairstroke)
function brow() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const x0 = 170, x1 = 910;
  const yc = (s) => (s < 0.62 ? 690 - 95 * Math.sin((Math.PI / 2) * (s / 0.62)) : 595 + 120 * Math.pow((s - 0.62) / 0.38, 1.4));
  const th = (s) => 118 * Math.pow(1 - s, 0.55) + 10;
  const out = [];
  for (let i = 0; i < 420; i++) {
    const s = Math.pow(rnd(), 0.9);
    const x = x0 + (x1 - x0) * s;
    const h = th(s);
    const v = rnd() - 0.5;
    const y = yc(s) + v * h * 0.9;
    // hướng sợi: đầu mày dựng đứng, đuôi mày nằm ngang theo chiều đuôi
    const ang = s < 0.15 ? -80 + s * 150 : s < 0.62 ? -55 + (s - 0.15) * 70 : -22 + (s - 0.62) * 95;
    const a = (ang + (rnd() - 0.5) * 12) * (Math.PI / 180);
    const len = Math.max(26, h * (0.55 + rnd() * 0.35));
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    const cx = (x + ex) / 2 - Math.sin(a) * len * 0.12, cy = (y + ey) / 2 + Math.cos(a) * len * 0.12;
    const op = (0.55 + rnd() * 0.4) * (s > 0.85 ? 0.8 : 1);
    out.push(`<path d="M${x.toFixed(1)} ${y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="#3A271F" stroke-opacity="${op.toFixed(2)}" stroke-width="${(1.8 + rnd() * 1.3).toFixed(1)}" fill="none" stroke-linecap="round"/>`);
  }
  return out.join("");
}
function v4(L) {
  return svg(`
${logo(L, W / 2, 50, 190)}
${tc(270, 84, "BẠN LÀM ĐƯỢC", { w: 900 })}
${tc(370, 84, "HÀNG MÀY NÀY?", { w: 900 })}
<ellipse cx="540" cy="640" rx="500" ry="220" fill="#F6E3D8"/>
${brow()}
${tc(940, 96, "ANA CẦN BẠN.", { fill: PINK, w: 900 })}
${tc(1010, 38, "Tuyển Master phun xăm · ưu tiên mày Hairstroke", { w: 600, fill: "#444" })}
${tc(1065, 44, `${CONFIG.luong} triệu+/tháng · Làm việc tại ${CONFIG.noiLam === "ĐÔNG NAM Á" ? "Đông Nam Á" : CONFIG.noiLam}`, { w: 800 })}
${cta(1140, "GỬI 3 TÁC PHẨM QUA TIN NHẮN", { size: 44 })}
${tc(1310, 30, `Hoặc gọi ${CONFIG.sdt} · Duyệt hồ sơ nhanh`, { w: 500, fill: "#777" })}
`, "#FCF5F0");
}

// ---------------- 5. Hỏi – đáp dạng tin nhắn
function v5(L) {
  const qa = [
    [["Lương thực nhận bao nhiêu ạ?"], [`${CONFIG.luong} triệu+/tháng nha bạn:`, "lương cơ bản + hoa hồng + thưởng"]],
    [["Làm ở đâu, có rõ ràng không?"], [`Làm tại ${CONFIG.noiLam === "ĐÔNG NAM Á" ? "Đông Nam Á" : CONFIG.noiLam}. Ana báo rõ địa điểm`, "và ký hợp đồng trước khi nhận việc"]],
    [["Visa với chỗ ở thì sao ạ?"], ["Ana hỗ trợ thủ tục VISA lao động", "và chỗ ở, sinh hoạt theo chính sách"]],
    [["Em làm mày Hairstroke được không?"], ["Được ưu tiên luôn! Nhắn Ana nhé"]],
  ];
  let y = 285, body = "";
  const LH = 42, PAD = 22, FS = 32, CW = 16.5;
  for (const [q, a] of qa) {
    const qw = Math.max(...q.map((s) => s.length)) * CW + PAD * 2, qh = q.length * LH + PAD * 1.4;
    body += `<rect x="70" y="${y}" width="${qw}" height="${qh}" rx="30" fill="#fff"/>` + q.map((s, i) => t(70 + PAD, y + PAD + 28 + i * LH, FS, s, { w: 500 })).join("");
    y += qh + 14;
    const aw = Math.max(...a.map((s) => s.length)) * CW + PAD * 2, ah = a.length * LH + PAD * 1.4;
    body += `<rect x="${W - 70 - aw}" y="${y}" width="${aw}" height="${ah}" rx="30" fill="${PINK}"/>` + a.map((s, i) => t(W - 70 - aw + PAD, y + PAD + 28 + i * LH, FS, s, { w: 600, fill: "#fff" })).join("");
    y += ah + 22;
  }
  return svg(`
<rect width="${W}" height="200" fill="#fff"/>
<circle cx="130" cy="100" r="62" fill="#fff" stroke="#F3D2E3" stroke-width="3"/>
${logo(L, 130, 63, 110)}
${t(225, 92, 46, "Ana Beauty &amp; Academy", { w: 800 })}
${t(225, 145, 32, "Đang tuyển Master phun xăm", { w: 500, fill: PINK })}
<line x1="0" y1="200" x2="${W}" y2="200" stroke="#E8E2E8" stroke-width="2"/>
${tc(252, 30, "Câu hỏi bạn đang muốn hỏi", { w: 600, fill: "#888" })}
${body}
${cta(1205, `NHẮN TIN NGAY · ${CONFIG.sdt}`)}
`, "#F2EEF3");
}

// ---------------- 6. Ra Tết đi làm
function blossom(cx, cy, r, color = "#FFB7D0") {
  let s = "";
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * (Math.PI / 180);
    s += `<circle cx="${(cx + Math.cos(a) * r * 0.62).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 0.62).toFixed(1)}" r="${(r * 0.5).toFixed(1)}" fill="${color}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * 0.28}" fill="#FFD27A"/>`;
}
function branch(flip) {
  const g = (d) => `<path d="${d}" stroke="#4A1A22" stroke-width="9" fill="none" stroke-linecap="round"/>`;
  const body = g("M-20 60 C90 90 170 150 260 170") + g("M120 110 C150 60 190 40 230 30") + g("M190 150 C200 210 230 250 280 270") +
    [[260, 170, 34], [230, 30, 28], [280, 270, 30], [150, 95, 24], [60, 75, 22], [205, 215, 20], [330, 190, 18, "#FFD6E5"], [175, 30, 16, "#FFD6E5"]]
      .map(([x, y, r, c]) => blossom(x, y, r, c)).join("");
  return flip ? `<g transform="translate(${W} 0) scale(-0.8 0.8)">${body}</g>` : `<g transform="scale(0.8)">${body}</g>`;
}
function v6(Lw) {
  const GOLD = "#FFD27A";
  const noi = CONFIG.noiLam === "ĐÔNG NAM Á" ? "Đông Nam Á" : CONFIG.noiLam;
  const ticks = ["Chốt hợp đồng ngay trước Tết", "Visa lao động, chỗ ở: Ana hỗ trợ", "Ra Tết nhận việc, có khách ngay"];
  return svg(`
<defs><linearGradient id="tet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D4006A"/><stop offset="1" stop-color="#6E0032"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#tet)"/>
${branch(false)}${branch(true)}
${logo(Lw, W / 2, 40, 180)}
${tc(250, 34, "XUÂN 2027", { fill: GOLD, ls: 10, w: 700 })}
${tc(400, 150, "RA TẾT", { fill: "#fff", w: 900 })}
${tc(515, 104, "ĐI LÀM NGAY", { fill: GOLD, w: 900 })}
${tc(580, 38, "Năm mới · Việc mới · Thu nhập mới", { fill: "#FFE2F1", w: 500, italic: true })}
<rect x="110" y="630" width="860" height="250" rx="36" fill="#fff"/>
${tc(698, 36, "TUYỂN MASTER PHUN XĂM", { fill: "#555", ls: 3, w: 700 })}
${tc(785, 66, `${CONFIG.luong} TRIỆU+/THÁNG`, { fill: PINK, w: 900 })}
${tc(843, 34, `Làm việc tại ${noi} · Ưu tiên mày Hairstroke`, { fill: INK, w: 600 })}
${ticks.map((s, i) => { const y = 950 + i * 66; return check(215, y, 22, GOLD, "#6E0032") + t(255, y + 12, 36, s, { fill: "#fff", w: 600 }); }).join("")}
${cta(1160, `GIỮ CHỖ TRƯỚC TẾT · ${CONFIG.sdt}`, { fill: GOLD, color: "#6E0032", size: 42 })}
${tc(1320, 28, "Nhắn tin để nhận chi tiết lương và nơi làm việc", { fill: "#FFD3EA", w: 500 })}
`, "#6E0032");
}

// ================= Bộ mẫu TẾT (7–11)
const GOLD = "#FFD27A", RED = "#D7001F", NOI = () => (CONFIG.noiLam === "ĐÔNG NAM Á" ? "Đông Nam Á" : CONFIG.noiLam);
const sparkle = (x, y, r, c = GOLD, op = 0.9) => `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z" fill="${c}" opacity="${op}"/>`;

// 7. Lì xì đầu năm
function v7(Lw) {
  const sp = [[120, 420, 22], [960, 380, 28], [150, 900, 18], [940, 820, 22], [90, 640, 14], [1000, 1000, 16], [200, 250, 12], [880, 240, 14]];
  return svg(`
<defs><radialGradient id="lx" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#8A0024"/><stop offset="1" stop-color="#3A0010"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#lx)"/>
${sp.map(([x, y, r]) => sparkle(x, y, r)).join("")}
${logo(Lw, W / 2, 30, 170)}
${tc(245, 84, "LÌ XÌ ĐẦU NĂM", { fill: GOLD, w: 900 })}
${tc(305, 38, "Ana gửi bạn một công việc mới", { fill: "#fff", w: 500, italic: true })}
<rect x="260" y="360" width="560" height="660" rx="34" fill="${RED}" stroke="${GOLD}" stroke-width="6"/>
<rect x="282" y="382" width="516" height="616" rx="24" fill="none" stroke="${GOLD}" stroke-width="2" stroke-dasharray="10 8" opacity="0.7"/>
<path d="M263 395 Q263 363 295 363 H785 Q817 363 817 395 V470 L540 610 L263 470 Z" fill="#A80018" stroke="${GOLD}" stroke-width="4"/>
<circle cx="540" cy="610" r="64" fill="${GOLD}" stroke="#A80018" stroke-width="6"/>
${tc(625, 44, "LỘC", { fill: "#A80018", w: 900 })}
${tc(730, 32, "MASTER PHUN XĂM", { fill: GOLD, ls: 3, w: 700 })}
${tc(870, 150, CONFIG.luong, { fill: GOLD, w: 900 })}
${tc(935, 46, "TRIỆU+/THÁNG", { fill: "#fff", w: 800 })}
${tc(978, 28, "Visa · Chỗ ở · Hợp đồng rõ ràng", { fill: "#FFE2E2", w: 500 })}
${cta(1085, "MỞ LÌ XÌ: NHẮN TIN NGAY", { fill: GOLD, color: "#7A0020", size: 46 })}
${tc(1265, 32, `Hoặc gọi ${CONFIG.sdt}`, { fill: "#fff", w: 600 })}
${tc(1310, 28, `Ra Tết nhận việc tại ${NOI()}`, { fill: "#FFD3D3", w: 400 })}
`, "#3A0010");
}

// 8. Câu đối
function v8(Lw) {
  const banner = (x, words) => `
<rect x="${x}" y="250" width="170" height="760" rx="14" fill="${RED}" stroke="${GOLD}" stroke-width="5"/>
<rect x="${x + 12}" y="262" width="146" height="736" rx="8" fill="none" stroke="${GOLD}" stroke-width="1.5" opacity="0.7"/>
${words.map((w, i) => t(x + 85, 380 + i * 170, 44, w, { anchor: "middle", fill: GOLD, w: 900 })).join("")}
<line x1="${x + 85}" y1="1010" x2="${x + 85}" y2="1050" stroke="${GOLD}" stroke-width="4"/><circle cx="${x + 85}" cy="1060" r="12" fill="${GOLD}"/>`;
  return svg(`
<defs><linearGradient id="cd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E6007E"/><stop offset="1" stop-color="#8C004B"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#cd)"/>
${logo(Lw, W / 2, 25, 160)}
${tc(205, 42, "XUÂN SANG · VIỆC MỚI", { fill: GOLD, ls: 4, w: 800 })}
${banner(55, ["TAY", "NGHỀ", "VỮNG", "VÀNG"])}
${banner(855, ["TIỀN", "VỀ", "ĐẦY", "TÚI"])}
${tc(390, 120, "RA TẾT", { fill: "#fff", w: 900 })}
${tc(465, 50, "ĐI LÀM CÙNG ANA", { fill: GOLD, w: 900 })}
<rect x="265" y="520" width="550" height="310" rx="30" fill="#fff"/>
${tc(580, 30, "MASTER PHUN XĂM", { fill: "#555", ls: 3, w: 700 })}
${tc(715, 130, CONFIG.luong, { fill: PINK, w: 900 })}
${tc(790, 44, "TRIỆU+/THÁNG", { fill: PINK, w: 900 })}
${tc(900, 32, `Làm việc tại ${NOI()}`, { fill: "#fff", w: 700 })}
${tc(950, 28, "Visa · Chỗ ở · Hợp đồng rõ ràng", { fill: "#FFE2F1", w: 500 })}
${cta(1120, `NHẮN TIN NGAY · ${CONFIG.sdt}`, { fill: GOLD, color: "#8C004B" })}
${tc(1300, 28, "Ưu tiên tay nghề mày Hairstroke", { fill: "#FFD3EA", w: 500 })}
`, "#8C004B");
}

// 9. Tết bị họ hàng hỏi lương
function v9(L) {
  const bub = (right, y, lines, o = {}) => {
    const fs = o.size || 34, lh = fs * 1.3, pad = 26;
    const w = Math.max(...lines.map((s) => s.length)) * fs * (o.bold ? 0.52 : 0.5) + pad * 2, h = lines.length * lh + pad * 1.3;
    const x = right ? W - 80 - w : 80;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="${right ? PINK : "#fff"}" ${right ? "" : 'stroke="#EADFD3" stroke-width="2"'}/>` +
      (o.who ? t(right ? x + w : x + 6, y - 12, 26, o.who, { w: 600, fill: "#999", anchor: right ? "end" : "start" }) : "") +
      lines.map((s, i) => t(x + pad, y + pad * 0.65 + fs * 0.95 + i * lh, fs, s, { w: o.bold ? 800 : 500, fill: right ? "#fff" : INK })).join("");
  };
  const pill = (y, s, fill, color) => `<rect x="${W / 2 - 150}" y="${y}" width="300" height="56" rx="28" fill="${fill}"/>` + tc(y + 39, 28, s, { fill: color, w: 800, ls: 2 });
  return svg(`
${logo(L, W / 2, 30, 160)}
${tc(235, 74, "TẾT NÀY", { w: 900 })}
${tc(320, 74, "LẠI BỊ HỎI LƯƠNG?", { w: 900, fill: PINK })}
${pill(370, "TẾT NĂM NAY", "#E9E1D8", "#777")}
${bub(false, 480, ["Năm nay làm được bao nhiêu rồi con?"], { who: "Cô Ba" })}
${bub(true, 590, ["Dạ... cũng đủ tiêu thôi cô ạ"])}
${pill(700, "TẾT NĂM SAU", PINK, "#fff")}
${bub(false, 810, ["Năm nay làm được bao nhiêu rồi con?"], { who: "Cô Ba" })}
${bub(true, 920, [`Dạ ${CONFIG.luong} triệu/tháng cô ạ!`], { size: 44, bold: true })}
${tc(1085, 32, "Làm Master phun xăm cùng Ana tại " + NOI(), { fill: "#444", w: 600 })}
${tc(1130, 32, "Ra Tết đi làm · Visa, chỗ ở Ana hỗ trợ", { fill: "#444", w: 600 })}
${cta(1170, `NHẮN TIN NGAY · ${CONFIG.sdt}`)}
`, "#FFF6EC");
}

// 10. Kế hoạch năm mới (sổ tay viết tay)
function v10(L) {
  const HF = "'Segoe Print', 'Segoe UI', sans-serif";
  const hw = (x, y, size, s, fill = INK, anchor = "start", w = 400) => `<text x="${x}" y="${y}" font-family="${HF}" font-size="${size}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}">${s}</text>`;
  const items = [
    ["Ăn Tết trọn vẹn với gia đình", true],
    ["Chốt việc Master trước Tết", true],
    ["Ra Tết bay, nhận việc ngay", false],
    [`Thu nhập ${CONFIG.luong} triệu/tháng`, false, true],
    ["Gửi tiền về cho bố mẹ", false],
  ];
  const lines = Array.from({ length: 8 }, (_, i) => `<line x1="110" y1="${430 + i * 95}" x2="970" y2="${430 + i * 95}" stroke="#F0D9E4" stroke-width="2"/>`).join("");
  const rings = Array.from({ length: 9 }, (_, i) => `<rect x="${170 + i * 92}" y="232" width="20" height="56" rx="10" fill="#8C8C96"/>`).join("");
  return svg(`
${logo(L, W / 2, 25, 150)}
${tc(205, 56, "NĂM MỚI · KẾ HOẠCH MỚI", { fill: PINK, w: 900 })}
<rect x="96" y="262" width="900" height="830" rx="22" fill="#E7C9D7"/>
<rect x="90" y="255" width="900" height="830" rx="22" fill="#fff"/>
${lines}
<line x1="190" y1="300" x2="190" y2="1085" stroke="#F7A8C8" stroke-width="3"/>
${rings}
${hw(560, 375, 58, "Kế hoạch năm 2027", INK, "middle", 700)}
${items.map(([s, done, hi], i) => {
    const y = 500 + i * 95;
    return (hi ? `<rect x="268" y="${y - 46}" width="660" height="58" rx="6" fill="#FFE97A" opacity="0.8"/>` : "") +
      `<rect x="215" y="${y - 38}" width="38" height="38" rx="6" fill="none" stroke="${INK}" stroke-width="3"/>` +
      (done ? `<path d="M220 ${y - 22} L233 ${y - 6} L262 ${y - 48}" fill="none" stroke="${PINK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` : "") +
      hw(280, y, 40, s, INK, "start", hi ? 700 : 400);
  }).join("")}
${hw(560, 1035, 34, "– Master phun xăm cùng Ana –", PINK, "middle", 700)}
${cta(1135, "NHẮN ANA ĐỂ BẮT ĐẦU KẾ HOẠCH", { size: 42 })}
${tc(1305, 30, `${CONFIG.sdt} · Làm việc tại ${NOI()}`, { fill: "#666", w: 600 })}
`, "#FCE8F1");
}

// 11. Pháo hoa 2027
function burst(cx, cy, r, c, n = 22) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x1 = cx + Math.cos(a) * r * 0.35, y1 = cy + Math.sin(a) * r * 0.35, x2 = cx + Math.cos(a) * r, y2 = cy + Math.sin(a) * r;
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity="0.85"/><circle cx="${(cx + Math.cos(a) * r * 1.12).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 1.12).toFixed(1)}" r="4" fill="${c}"/>`;
  }
  return s;
}
function v11(Lw) {
  const chips = ["Ra Tết đi làm", "Visa & chỗ ở", NOI()];
  const cw = 290, gap = 25, x0 = (W - (cw * 3 + gap * 2)) / 2;
  return svg(`
<defs><linearGradient id="ph" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E0710"/><stop offset="1" stop-color="#3A0B28"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#ph)"/>
${burst(140, 190, 95, GOLD)}${burst(950, 185, 85, PINK, 18)}${burst(75, 700, 42, PINK, 14)}${burst(1005, 700, 42, GOLD, 14)}
${logo(Lw, W / 2, 30, 170)}
${tc(520, 300, "2027", { fill: GOLD, w: 900 })}
${tc(605, 50, "NĂM CỦA MASTER PHUN XĂM", { fill: "#fff", w: 800 })}
<line x1="380" y1="650" x2="700" y2="650" stroke="${GOLD}" stroke-width="3"/>
${tc(750, 66, `${CONFIG.luong} TRIỆU+/THÁNG`, { fill: PINK, w: 900 })}
${tc(810, 34, "Lương cơ bản + Hoa hồng + Thưởng", { fill: "#FFD3EA", w: 400, italic: true })}
${chips.map((c, i) => { const x = x0 + i * (cw + gap); return `<rect x="${x}" y="880" width="${cw}" height="86" rx="43" fill="#ffffff14" stroke="#ffffff40"/>` + t(x + cw / 2, 936, 32, c, { anchor: "middle", fill: "#fff", w: 600 }); }).join("")}
${cta(1060, `ỨNG TUYỂN: ${CONFIG.sdt}`, { size: 50 })}
${tc(1240, 32, "Chốt việc trước Tết · Ra Tết nhận việc", { fill: "#fff", w: 600 })}
${tc(1290, 28, "Ưu tiên tay nghề mày Hairstroke", { fill: "#ffffffaa", w: 500 })}
`, "#0E0710");
}

(async () => {
  const L = await makeLogo([230, 0, 126]);
  const Lw = await makeLogo([255, 255, 255]);
  const list = [
    ["1-so-sanh-thu-nhap", v1(L)],
    ["2-con-so-lon", v2(Lw)],
    ["3-cam-ket-ro-rang", v3(L)],
    ["4-thu-thach-hairstroke", v4(L)],
    ["5-hoi-dap-tin-nhan", v5(L)],
    ["6-ra-tet-di-lam", v6(Lw)],
    ["7-tet-li-xi", v7(Lw)],
    ["8-tet-cau-doi", v8(Lw)],
    ["9-tet-bi-hoi-luong", v9(L)],
    ["10-tet-ke-hoach-2027", v10(L)],
    ["11-tet-phao-hoa-2027", v11(Lw)],
  ];
  for (const [name, s] of list) {
    fs.writeFileSync(path.join(DIR, name + ".svg"), s);
    await sharp(Buffer.from(s), { density: 72 }).png().toFile(path.join(DIR, name + ".png"));
    console.log("ok", name);
  }
})();
