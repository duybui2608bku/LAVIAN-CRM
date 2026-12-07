"""Bảng giá Combo Mày / Mày + Môi — đủ 6 cột giá theo sheet nội bộ.

Chạy:  python build.py        → bang-gia-combo-id + layanan-lainnya-id (.svg + .png, tiếng Indonesia) (render bằng Playwright/Edge)
Style: thẻ tím như bảng "Sulam Alis" (nền thẻ #E8D5F8, bảng tím, cột chốt nền sáng).
Mỗi cột giá 1 "vai" riêng nhưng cùng bảng màu tím + vàng thương hiệu:
  niêm yết  → tím nhạt, gạch ngang (giá gốc)
  công khai → tím chuẩn
  -50%      → tím đậm, chữ đậm
  nội bộ    → nền sáng, số tím đậm (như Harga Final)
  voucher   → VÀNG nổi bật, tab "GIÁ TỐT NHẤT" nhô lên
  tiết kiệm → nền trắng, số trong viên thuốc vàng nhạt
Đổi giá: sửa COMBO_MAY / COMBO_MAY_MOI rồi chạy lại.
"""
from pathlib import Path
from xml.sax.saxutils import escape

# (tên, dòng phụ, niêm yết, combo công khai, -50%, nội bộ, sau voucher, tiết kiệm)
COMBO_MAY = [
    ("Kombo 9D", None, "17.998.000", "15.998.000", "8.999.000", "7.999.000", "7.499.000", "1.500.000"),
    ("Micro Hairstroke", None, "21.998.000", "19.999.000", "10.999.000", "9.999.000", "9.499.000", "2.000.000"),
    ("Hairstroke 9D + Shading", None, "25.998.000", "21.998.000", "12.999.000", "10.999.000", "10.499.000", "2.500.000"),
    ("Kombo Natural", None, "33.998.000", "27.998.000", "16.999.000", "13.999.000", "13.499.000", "3.500.000"),
    ("Kombo VIP", None, "43.980.000", "34.998.000", "21.999.000", "17.499.000", "16.999.000", "5.000.000"),
]
COMBO_MAY_MOI = [
    ("Alis 9D", "+ Collagen Lip", "14.998.000", "12.998.000", "7.499.000", "6.499.000", "5.999.000", "1.500.000"),
    ("Alis 9D", "+ Nano Lip", "17.998.000", "14.998.000", "8.999.000", "7.499.000", "6.999.000", "2.000.000"),
    ("Alis 9D + Shading", "+ Collagen Lip", "18.998.000", "16.998.000", "9.499.000", "8.499.000", "7.999.000", "1.500.000"),
    ("Alis 9D + Shading", "+ Nano Lip", "21.998.000", "17.998.000", "10.999.000", "8.999.000", "8.499.000", "2.500.000"),
    ("Alis Natural", "+ Collagen Lip", "22.998.000", "18.998.000", "11.499.000", "9.499.000", "8.999.000", "2.500.000"),
    ("Alis Natural", "+ Nano Lip", "25.998.000", "20.998.000", "12.999.000", "10.499.000", "9.999.000", "3.000.000"),
]

# Dịch vụ lẻ: (tên, dòng phụ, Harga Normal, Harga Promo). Normal None → "—" (giá thường = giá bán).
# Tinta USA/Korea: Normal = giá sales cũ, Promo = "Actual Selling Price".
GRATIS = "GRATIS"
LAYANAN = [
    ("Perawatan-Alis", "PERAWATAN ALIS", "LAYANAN", [
        ("Laser Removal", "1 kali", None, "990.000"),
        ("Laser Removal", "Paket lengkap", None, "3.990.000"),
        ("Serum Stem Cell", None, "490.000", "240.000"),
    ]),
    ("Sulam-Bibir", "SULAM BIBIR", "LAYANAN", [
        ("Collagen Lip", None, "4.990.000", "2.490.000"),
        ("Nano Lip", None, "8.990.000", "4.490.000"),
        ("Ombre Effect", None, "10.990.000", "5.490.000"),
        ("Lipstick Effect", "Salmon DNA + SPF", "12.990.000", "6.490.000"),
        ("Sexy Lip", "Hyaluronic + Stem Cell", "19.990.000", "9.990.000"),
    ]),
    ("Perawatan-Bibir", "PERAWATAN BIBIR", "LAYANAN", [
        ("Dark Lip Treatment", None, "990.000", "490.000"),
        ("Lip Spray Removal", "Plasma", "1.990.000", "990.000"),
        ("Collagen Stem Cell", "Siang / Malam", "490.000", "240.000"),
    ]),
    ("Eyeliner", "EYELINER", "LAYANAN", [
        ("Open Eyelids", None, "1.490.000", "740.000"),
        ("Wing Eyeliner", None, "2.990.000", "1.490.000"),
        ("Laser Removal", "1 kali", None, "990.000"),
        ("Laser Removal", "Paket lengkap", None, "3.990.000"),
    ]),
    ("Pilihan-Tinta", "PILIHAN TINTA", "TINTA", [
        ("Tinta Vietnam", None, None, GRATIS),
        ("Tinta USA", None, "1.490.000", "990.000"),
        ("Tinta Korea", None, "2.490.000", "1.990.000"),
    ]),
    ("Pilihan-Master", "PILIHAN MASTER", "MASTER", [
        ("Grand Master", None, "1.990.000", "990.000"),
        ("Master", None, None, GRATIS),
    ]),
]

# ---------- Token ----------
W, M = 1400, 72
CW = W - 2 * M
FONT = "'Mona Sans', 'Be Vietnam Pro', Arial, sans-serif"
SERIF = "'Playfair Display', Georgia, serif"
INK = "#5A2C8C"
ACCENT = "#8B5DB5"
CARD = "#E8D5F8"
CARD_TITLE = "#6A3A9C"
SUB = "#EBDDF7"
MUTED = "#6B5680"
RULE = "#E3CFF5"
GOLD = "#F2B632"        # vàng logo "BEAUTY CENTER"
GOLD_HI = "#FFE7A0"     # đỉnh gradient cột voucher
GOLD_LO = "#F9CB55"
GOLD_INK = "#8A5800"    # chữ vàng đậm trên nền sáng

NAME_W = 300
# (dòng 1, dòng 2, nền, màu chữ, kiểu)
COLS = [
    ("Harga Normal", "total satuan", "#A685CC", "#fff", "strike"),
    ("Harga Kombo", "publik", ACCENT, "#fff", "plain"),
    ("Promo", "−50%", "#7543A7", "#fff", "bold"),
    ("Kombo", "internal", "#F5ECFD", INK, "inner"),
    ("Harga Final", "dengan voucher", "url(#gold)", INK, "voucher"),
    ("Hemat", None, "#FFFFFF", GOLD_INK, "save"),
]
COL_W = [150, 152, 150, 168, 196, 140]
assert NAME_W + sum(COL_W) == CW
LAYANAN_COLS = [
    ("Harga Normal", None, "#A685CC", "#fff", "strike"),
    ("Harga Promo", None, "url(#gold)", INK, "voucher"),
]
LAYANAN_COL_W = [170, 190]
GRID_GAP = 32

TITLE_H, HEAD_H, ROW_H, ROW_H_SUB = 84, 78, 66, 82
TAB_H = 34


def t(x, y, s, size, weight=500, fill="#fff", anchor="start", ls=None, family=FONT, op=None):
    extra = (f' letter-spacing="{ls}"' if ls else "") + (f' fill-opacity="{op}"' if op else "")
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="{family}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"{extra}>{escape(s)}</text>')


def num_w(s, size):
    return sum(0.278 if c in ".,+−-" else 0.556 for c in s) * size


def card(gid, y0, title, rows, x0=M, cw=CW, head="PAKET", cols=COLS, col_ws=COL_W):
    M, CW, COLS, COL_W = x0, cw, cols, col_ws
    NAME_W = cw - sum(col_ws)
    col_x, x = [], M + NAME_W
    for w in COL_W:
        col_x.append(x)
        x += w
    heights = [ROW_H_SUB if r[1] else ROW_H for r in rows]
    ty = y0 + TITLE_H
    table_h = HEAD_H + sum(heights)
    vi = [c[4] for c in COLS].index("voucher")
    vx, vw = col_x[vi], COL_W[vi]
    dark = [c[4] in ("strike", "plain", "bold") for c in COLS] + [False]
    dark_w = NAME_W + sum(COL_W[:dark.index(False)])
    out = [f'<g id="{gid}">',
           f'<rect x="{M}" y="{y0}" width="{CW}" height="{TITLE_H + table_h}" rx="30" fill="{CARD}"/>',
           t(M + 32, y0 + 54, title, 30, 800, CARD_TITLE, ls=0.6),
           # tab vàng nhô lên trên cột voucher
           f'<path d="M{vx} {ty} V{ty - TAB_H + 14} Q{vx} {ty - TAB_H} {vx + 14} {ty - TAB_H} '
           f'H{vx + vw - 14} Q{vx + vw} {ty - TAB_H} {vx + vw} {ty - TAB_H + 14} V{ty + 24} H{vx} Z" fill="{GOLD}"/>',
           t(vx + vw / 2, ty - 11, "★ HARGA TERBAIK", 13, 800, INK, "middle", ls=1.4),
           f'<clipPath id="clip-{gid}"><rect x="{M}" y="{ty}" width="{CW}" height="{table_h}" rx="24"/></clipPath>',
           f'<g clip-path="url(#clip-{gid})">',
           f'<rect x="{M}" y="{ty}" width="{NAME_W}" height="{table_h}" fill="{ACCENT}"/>']
    for (_, _, bg, _, _), cx, w in zip(COLS, col_x, COL_W):
        out.append(f'<rect x="{cx}" y="{ty}" width="{w}" height="{table_h}" fill="{bg}"/>')
    # hàng tiêu đề tối hơn một chút cho cột tím
    out.append(f'<rect x="{M}" y="{ty}" width="{dark_w}" height="{HEAD_H}" fill="#000" fill-opacity="0.08"/>')
    out.append('</g>')

    out.append(f'<g fill="#fff">')
    yy = ty + HEAD_H
    for h in [0] + heights[:-1]:
        yy += h
        out.append(f'<rect x="{M}" y="{yy - 1}" width="{CW}" height="2"/>')
    for cx in col_x:
        out.append(f'<rect x="{cx - 1}" y="{ty}" width="2" height="{table_h}"/>')
    out.append('</g>')
    # viền vàng đậm 2 bên cột voucher cho tách khối
    out.append(f'<rect x="{vx}" y="{ty}" width="{vw}" height="{table_h}" fill="none" stroke="{GOLD}" stroke-width="3" clip-path="url(#clip-{gid})"/>')

    # tiêu đề cột
    hy = ty + HEAD_H / 2
    out.append(t(M + 20, hy + 7, head, 19, 800, ls=0.8))
    for (l1, l2, _, ink, kind), cx, w in zip(COLS, col_x, COL_W):
        mx = cx + w / 2
        if l2 is None:
            out.append(t(mx, hy + 7, l1, 19, 700, ink, "middle"))
            continue
        out.append(t(mx, hy - 3, l1, 19, 700, ink, "middle"))
        if kind == "bold":
            out.append(t(mx, hy + 21, l2, 18, 800, "#FFD873", "middle"))
        else:
            out.append(t(mx, hy + 21, l2, 15, 500, ink, "middle", op=0.8))

    # dữ liệu
    yy = ty + HEAD_H
    for (name, sub, *prices), h in zip(rows, heights):
        cy = yy + h / 2
        if sub:
            out.append(t(M + 20, cy - 4, name, 22, 700))
            out.append(t(M + 20, cy + 22, sub, 17, 500, SUB))
        else:
            out.append(t(M + 20, cy + 8, name, 22, 700))
        for (_, _, _, ink, kind), cx, w, p in zip(COLS, col_x, COL_W, prices):
            mx = cx + w / 2
            if p is None:
                out.append(t(mx, cy + 7, "—", 20, 500, ink, "middle", op=0.75))
            elif kind == "strike":
                out.append(t(mx, cy + 7, p, 19, 500, ink, "middle", op=0.75))
                sw = num_w(p, 19) + 6
                out.append(f'<rect x="{mx - sw / 2:.1f}" y="{cy + 7 - 19 * 0.36:.1f}" width="{sw:.1f}" height="2" fill="#fff" fill-opacity="0.7"/>')
            elif kind == "plain":
                out.append(t(mx, cy + 7, p, 20, 500, ink, "middle"))
            elif kind == "bold":
                out.append(t(mx, cy + 8, p, 21, 700, ink, "middle"))
            elif kind == "inner":
                out.append(t(mx, cy + 8, p, 22, 800, ink, "middle"))
            elif kind == "voucher":
                out.append(t(mx, cy + 10, p, 27, 900, "#4A1F78", "middle", ls=1.5 if p == GRATIS else None))
            else:  # save
                pw = num_w(p, 18) + 30
                out.append(f'<rect x="{mx - pw / 2:.1f}" y="{cy - 16}" width="{pw:.1f}" height="32" rx="16" '
                           f'fill="#FFF3CF" stroke="{GOLD}" stroke-width="1.5"/>')
                out.append(t(mx, cy + 6.5, p, 18, 700, ink, "middle"))
        yy += h
    out.append('</g>')
    return "\n".join(out), TITLE_H + table_h


def combo_body(y):
    body = []
    for gid, title, rows in [("Combo-May", "KOMBO ALIS", COMBO_MAY),
                             ("Combo-May-Moi", "KOMBO ALIS + BIBIR", COMBO_MAY_MOI)]:
        svg, h = card(gid, y + TAB_H, title, rows)
        body.append(svg)
        y += TAB_H + h + 44
    return body, y


def layanan_body(y):
    """Lưới 2 cột thẻ; mỗi hàng cao bằng thẻ cao nhất."""
    body, cw = [], (CW - GRID_GAP) / 2
    for i in range(0, len(LAYANAN), 2):
        hs = []
        for j, (gid, title, head, rows) in enumerate(LAYANAN[i:i + 2]):
            svg, h = card(gid, y + TAB_H, title, rows, M + j * (cw + GRID_GAP), cw, head,
                          LAYANAN_COLS, LAYANAN_COL_W)
            body.append(svg)
            hs.append(h)
        y += TAB_H + max(hs) + 44
    return body, y


def page(title, body_fn):
    body, y = body_fn(300)
    fy = y + 8
    H = fy + 100
    title_w = len(title) * 0.62 * 54 + 24
    return "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
        f'<defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{GOLD_HI}"/><stop offset="1" stop-color="{GOLD_LO}"/></linearGradient></defs>',
        f'<rect width="{W}" height="{H}" fill="#FBF7FE"/>',
        '<g id="Logo">',
        t(W / 2, 112, "Lavian", 78, 700, INK, "middle", ls=-1, family=SERIF),
        t(W / 2, 142, "BEAUTY CENTER", 15, 700, GOLD, "middle", ls=3.5),
        '</g>',
        '<g id="Tieu-de">',
        t(M, 246, title, 54, 800, ACCENT),
        f'<rect x="{M + title_w + 20:.0f}" y="230" width="{CW - title_w - 20:.0f}" height="2" fill="{RULE}"/>',
        '</g>',
        *body,
        '<g id="Footer">',
        f'<rect x="{M}" y="{fy}" width="{CW}" height="2" fill="{RULE}"/>',
        t(M, fy + 50, "LAVIAN BEAUTY CENTER", 16, 800, INK, ls=3.2),
        t(W - M, fy + 50, "Semua harga dalam Rupiah (IDR)", 16, 400, MUTED, "end"),
        '</g>',
        '</svg>',
    ]), H


if __name__ == "__main__":
    here = Path(__file__).parent
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge")
        for name, title, fn in [("bang-gia-combo-id", "Paket Kombo", combo_body),
                                ("layanan-lainnya-id", "Layanan Lainnya", layanan_body)]:
            svg, H = page(title, fn)
            (here / f"{name}.svg").write_text(svg, encoding="utf-8")
            pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
            pg.goto((here / f"{name}.svg").resolve().as_uri())
            pg.screenshot(path=str(here / f"{name}.png"))
            print(f"OK: {name}.svg / .png")
        b.close()
