"""Sinh bảng giá Lavian (tiếng Indonesia) — Paket Kombo + Layanan Lainnya.

Chạy:  python build.py
Ra:    kombo-id.svg            (trang 1: combo alis, combo alis + bibir)
       layanan-lainnya-id.svg  (trang 2: perawatan, sulam bibir, eyeliner, tinta, master)

Cùng phong cách với ../bang-gia-lavian-id.svg (1080px, Mona Sans, thẻ tím).
SVG thuần (không CSS/@import), mỗi khối là 1 <g id> → mở bằng Illustrator thành layer/nhóm.
Đổi giá: sửa dữ liệu KOMBO_* / LAYANAN bên dưới rồi chạy lại.
"""
from pathlib import Path
from xml.sax.saxutils import escape

# ---------- Dữ liệu ----------
# Kombo: (tên, dòng phụ, Harga Normal, Harga Promo, Harga Final)
#   Harga Normal = cộng giá niêm yết, Promo = giá -50%, Final = giá sau voucher.
KOMBO_ALIS = [
    ("Kombo 9D", None, "17.998.000", "8.999.000", "7.499.000"),
    ("Micro Hairstroke", None, "21.998.000", "10.999.000", "9.499.000"),
    ("Hairstroke 9D + Shading", None, "25.998.000", "12.999.000", "10.499.000"),
    ("Kombo Natural", None, "33.998.000", "16.999.000", "13.499.000"),
    ("Kombo VIP", None, "43.980.000", "21.999.000", "16.999.000"),
]
KOMBO_ALIS_BIBIR = [
    ("Alis 9D", "+ Collagen Lip", "14.998.000", "7.499.000", "5.999.000"),
    ("Alis 9D", "+ Nano Lip", "17.998.000", "8.999.000", "6.999.000"),
    ("Alis 9D + Shading", "+ Collagen Lip", "18.998.000", "9.499.000", "7.999.000"),
    ("Alis 9D + Shading", "+ Nano Lip", "21.998.000", "10.999.000", "8.499.000"),
    ("Alis Natural", "+ Collagen Lip", "22.998.000", "11.499.000", "8.999.000"),
    ("Alis Natural", "+ Nano Lip", "25.998.000", "12.999.000", "9.999.000"),
]

# Layanan: (tên, dòng phụ, Harga Normal, Harga Promo). Normal = None → chỉ 1 giá (không gạch).
GRATIS = "GRATIS"
LAYANAN = [
    ("Layanan-Perawatan-Alis", "PERAWATAN ALIS", "LAYANAN", [
        ("Laser Removal", "1 kali", None, "990.000"),
        ("Laser Removal", "Paket lengkap", None, "3.990.000"),
        ("Serum Stem Cell", None, "490.000", "240.000"),
    ]),
    ("Layanan-Sulam-Bibir", "SULAM BIBIR", "LAYANAN", [
        ("Collagen Lip", None, "4.990.000", "2.490.000"),
        ("Nano Lip", None, "8.990.000", "4.490.000"),
        ("Ombre Effect", None, "10.990.000", "5.490.000"),
        ("Lipstick Effect", "Salmon DNA + SPF", "12.990.000", "6.490.000"),
        ("Sexy Lip", "Hyaluronic + Stem Cell", "19.990.000", "9.990.000"),
    ]),
    ("Layanan-Perawatan-Bibir", "PERAWATAN BIBIR", "LAYANAN", [
        ("Dark Lip Treatment", None, "990.000", "490.000"),
        ("Lip Spray Removal", "Plasma", "1.990.000", "990.000"),
        ("Collagen Stem Cell", "Siang / Malam", "490.000", "240.000"),
    ]),
    ("Layanan-Eyeliner", "EYELINER", "LAYANAN", [
        ("Open Eyelids", None, "1.490.000", "740.000"),
        ("Wing Eyeliner", None, "2.990.000", "1.490.000"),
        ("Laser Removal", "1 kali", None, "990.000"),
        ("Laser Removal", "Paket lengkap", None, "3.990.000"),
    ]),
    ("Layanan-Pilihan-Tinta", "PILIHAN TINTA", "TINTA", [
        ("Tinta Vietnam", None, None, GRATIS),
        ("Tinta USA", None, None, "1.490.000"),
        ("Tinta Korea", None, None, "2.490.000"),
    ]),
    ("Layanan-Pilihan-Master", "PILIHAN MASTER", "MASTER", [
        ("Grand Master", None, "1.990.000", "990.000"),
        ("Master", None, None, GRATIS),
    ]),
]

# ---------- Token thiết kế (giống bang-gia-lavian-id.svg) ----------
W, M = 1080, 64
CW = W - 2 * M
FONT = "'Mona Sans', 'MonaSans', Arial, sans-serif"
INK = "#5A2C8C"        # tím đậm: tiêu đề, giá final
ACCENT = "#8B5DB5"     # nền bảng, kicker
CARD = "#E8D5F8"       # nền thẻ
CARD_TITLE = "#6A3A9C"
LIGHT = "#F5ECFD"      # cột giá final
SUB = "#EBDDF7"        # dòng phụ trên nền tím
MUTED = "#6B5680"
RULE = "#E3CFF5"
GOLD = "#F6D77A"

TITLE_H, HEAD_H, ROW_H, ROW_H_SUB = 74, 58, 64, 78
GAP_CARD, GAP_SECTION = 36, 84


def t(x, y, s, size, weight=500, fill="#fff", anchor="start", ls=None):
    extra = f' letter-spacing="{ls}"' if ls else ""
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FONT}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"{extra}>{escape(s)}</text>')


def num_w(s, size):
    """Ước lượng bề rộng chuỗi số kiểu 3.990.000 (cho vạch gạch giá)."""
    return sum(0.278 if c in ".," else 0.556 for c in s) * size


def strike(cx, y, s, size):
    w = num_w(s, size) + 4
    return f'<rect x="{cx - w / 2:.1f}" y="{y - size * 0.36:.1f}" width="{w:.1f}" height="2" fill="#fff" fill-opacity="0.6"/>'


def card(gid, y0, title, head_label, cols, rows):
    """Thẻ bảng giá: hàng = sản phẩm, cột = các mức giá. Cột cuối là giá chốt (nền sáng).

    cols: [(nhãn cột, kiểu)] kiểu ∈ normal | promo | final
    rows: [(tên, dòng phụ, *giá)]
    """
    name_w = CW - 210 * len(cols)
    col_x = [M + name_w + 210 * i for i in range(len(cols))]
    heights = [ROW_H_SUB if r[1] else ROW_H for r in rows]
    table_h = HEAD_H + sum(heights)
    ty = y0 + TITLE_H
    fx = col_x[-1]
    out = [f'<g id="{gid}">',
           f'<rect id="{gid}-kartu" x="{M}" y="{y0}" width="{CW}" height="{TITLE_H + table_h}" rx="28" fill="{CARD}"/>',
           t(M + 30, y0 + 50, title, 28, 800, CARD_TITLE, ls=0.56),
           f'<clipPath id="clip-{gid}"><rect x="{M}" y="{ty}" width="{CW}" height="{table_h}" rx="24"/></clipPath>',
           f'<g id="{gid}-tabel" clip-path="url(#clip-{gid})">',
           f'<rect x="{M}" y="{ty}" width="{CW}" height="{table_h}" fill="{ACCENT}"/>',
           f'<rect x="{fx}" y="{ty}" width="{M + CW - fx}" height="{table_h}" fill="{LIGHT}"/>',
           '</g>',
           f'<g id="{gid}-garis" fill="#fff">']
    yy = ty + HEAD_H  # vạch dưới hàng tiêu đề + giữa các hàng (không kẻ sát đáy)
    for h in [0] + heights[:-1]:
        yy += h
        out.append(f'<rect x="{M}" y="{yy - 1}" width="{CW}" height="2"/>')
    for x in col_x:
        out.append(f'<rect x="{x - 1}" y="{ty}" width="2" height="{table_h}"/>')
    out.append('</g>')

    out.append(f'<g id="{gid}-teks">')
    hy = ty + HEAD_H / 2 + 7
    out.append(t(M + 18, hy, head_label, 19, 800, ls=0.6))
    for (label, kind), x in zip(cols, col_x):
        cx = x + 105
        out.append(t(cx, hy, label, 20, 700, INK if kind == "final" else "#fff", "middle"))
    yy = ty + HEAD_H
    for (name, sub, *prices), h in zip(rows, heights):
        cy = yy + h / 2
        if sub:
            out.append(t(M + 18, cy - 4, name, 22, 700))
            out.append(t(M + 18, cy + 22, sub, 17, 500, SUB))
        else:
            out.append(t(M + 18, cy + 8, name, 22, 700))
        for (label, kind), x, p in zip(cols, col_x, prices):
            cx = x + 105
            if p is None:
                out.append(t(cx, cy + 8, "—", 22, 500, "#fff", "middle"))
            elif kind == "final":
                out.append(t(cx, cy + 9, p, 26 if p != GRATIS else 24, 800, INK, "middle",
                             ls=1 if p == GRATIS else None))
            else:
                out.append(t(cx, cy + 8, p, 22, 500, "#fff", "middle"))
                if kind == "normal":
                    out.append(strike(cx, cy + 8, p, 22))
        yy += h
    out.append('</g></g>')
    return "\n".join(out), TITLE_H + table_h


def header(subtitle):
    return "\n".join([
        '<g id="Header">',
        t(M, 90, "DAFTAR HARGA LAYANAN", 18, 700, ACCENT, ls=5.76),
        f'<g id="logo">{t(M - 4, 188, "LAVIAN", 104, 800, INK, ls=-2.08)}</g>',
        t(M, 233, subtitle, 22, 400, MUTED),
        f'<rect x="{M}" y="267" width="{CW}" height="2" fill="{RULE}"/>',
        '</g>',
    ])


def section_title(gid, y, title, kicker):
    return "\n".join([
        f'<g id="{gid}">',
        t(M, y, kicker, 18, 700, ACCENT, ls=5),
        t(M, y + 52, title, 44, 800, INK),
        '</g>',
    ]), 88


def footer(y):
    return "\n".join([
        '<g id="Footer">',
        f'<rect x="{M}" y="{y}" width="{CW}" height="2" fill="{RULE}"/>',
        t(M, y + 46, "LAVIAN", 16, 800, INK, ls=3.2),
        t(W - M, y + 46, "Semua harga dalam Rupiah (IDR)", 16, 400, MUTED, "end"),
        '</g>',
    ]), 96


def page(subtitle, blocks):
    """blocks: list of ("section", gid, title, kicker) | ("card", gid, title, head, cols, rows)"""
    body, y = [], 340
    for i, b in enumerate(blocks):
        if b[0] == "section":
            if i:
                y += GAP_SECTION - GAP_CARD
            svg, h = section_title(b[1], y, b[2], b[3])
            body.append(svg)
            y += h + 28
        else:
            svg, h = card(b[1], y, *b[2:])
            body.append(svg)
            y += h + GAP_CARD
    y += 20
    foot, fh = footer(y)
    H = int(y + fh)
    return "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
        f'<rect id="Latar" width="{W}" height="{H}" fill="#FBF7FE"/>',
        header(subtitle),
        *body,
        foot,
        '</svg>',
    ])


KOMBO_COLS = [("Harga Normal", "normal"), ("Harga Promo", "promo"), ("Harga Final", "final")]
LAYANAN_COLS = [("Harga Normal", "normal"), ("Harga Promo", "final")]

if __name__ == "__main__":
    here = Path(__file__).parent
    kombo = page("Paket kombo alis & bibir", [
        ("section", "Judul-Kombo", "Paket Kombo", "COMBO"),
        ("card", "Kombo-Alis", "KOMBO ALIS", "PAKET", KOMBO_COLS, KOMBO_ALIS),
        ("card", "Kombo-Alis-Bibir", "KOMBO ALIS + BIBIR", "PAKET", KOMBO_COLS, KOMBO_ALIS_BIBIR),
    ])
    lainnya = page("Perawatan, sulam bibir, eyeliner, tinta & master", [
        ("section", "Judul-Layanan", "Layanan Lainnya", "OTHER SERVICES"),
        *[("card", gid, title, head, LAYANAN_COLS, rows) for gid, title, head, rows in LAYANAN],
    ])
    (here / "kombo-id.svg").write_text(kombo, encoding="utf-8")
    (here / "layanan-lainnya-id.svg").write_text(lainnya, encoding="utf-8")
    print("OK: kombo-id.svg, layanan-lainnya-id.svg")
