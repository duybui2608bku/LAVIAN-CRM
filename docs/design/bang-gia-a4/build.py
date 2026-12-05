"""Sinh bảng giá A4 (SVG + HTML in) cho Lavian Beauty Center.

Chạy:  python build.py
Ra:    bang-gia-a4.svg  (file gốc, sửa được trong Figma/Illustrator)
       bang-gia-a4.html (bọc SVG để in / xuất PDF khổ A4)

Muốn đổi giá / quyền lợi: sửa mảng COLLECTIONS bên dưới rồi chạy lại.
Ô logo: vùng id="logo-slot" ở đầu trang (để trống, tự dán logo vào).
"""
from pathlib import Path
from xml.sax.saxutils import escape

# ---------- Dữ liệu ----------
ROWS = ["Initial touch-ups", "Retouch", "Laser", "Choose your Master"]
X, V, GM = "__x__", "__v__", "__gm__"  # không bao gồm / có / Grand Master
UL = "Unlimited"

COLLECTIONS = [
    {
        "no": "01", "name": "BASIC COLLECTION", "tone": "purple",
        "items": [
            ("Shading", "990K", ["1 time", X, X, X]),
            ("6D", "1.990K", ["2 times", X, X, X]),
        ],
    },
    {
        "no": "02", "name": "STANDARD COLLECTION", "tone": "purple",
        "items": [
            ("6D + Silk", "2.590K", ["3 times", "1 time", "1 time", X]),
            ("6D + Ombre", "3.690K", ["4 times", "1 time", "2 times", X]),
            ("9D", "3.990K", [UL, "1 time", UL, V]),
        ],
    },
    {
        "no": "03", "name": "PREMIUM COLLECTION", "tone": "gold",
        "items": [
            ("Micro", "4.990K", [UL, "1 time", UL, V]),
            ("Hairstroke Mix", "5.990K", [UL, "2 times", UL, GM]),
            ("VIP Signature", "7.990K", [UL, "2 times", UL, GM]),
        ],
    },
]

# ---------- Token thiết kế ----------
W, H = 794, 1123            # A4 @96dpi (210 x 297 mm)
M = 48                      # lề trái/phải
CW = W - 2 * M              # 698
LABEL_W = 176
PX0 = M + LABEL_W           # mép trái vùng sản phẩm
PW = W - M - PX0            # 522

INK = "#2B1640"             # chữ đậm (tím than)
BODY = "#3D2C4E"            # chữ giá trị
MUTED = "#86769A"           # nhãn / phụ
LINE = "#E8DEF0"            # đường kẻ mảnh
PURPLE = "#6A2F92"          # giá
TINT_P = "#F6F0FA"          # nền hàng tiêu đề (tím nhạt)
TINT_G = "#FFF7E8"          # nền hàng tiêu đề (vàng nhạt)
GOLD_TXT = "#9A6100"

X_MARK = "#C7B6D6"

SERIF = "'Playfair Display', Georgia, serif"
SANS = "'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif"

BAND_H, GAP_BAND, HEAD_H, ROW_H, GAP_SEC = 32, 10, 78, 34, 26
SEC_H = BAND_H + GAP_BAND + HEAD_H + ROW_H * len(ROWS)
TOP = 228                   # y bắt đầu khối bảng


def t(x, y, s, size, fill, family=SANS, weight=400, anchor="start", extra=""):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="{family}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"{extra}>{escape(s)}</text>')


def check(cx, cy, color=PURPLE):
    return (f'<path d="M{cx-5.5:.1f} {cy+0.2:.1f} L{cx-1.8:.1f} {cy+3.8:.1f} L{cx+5.8:.1f} {cy-4.2:.1f}" '
            f'fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>')


def cross(cx, cy, r=4.2, color=X_MARK):
    return (f'<path d="M{cx-r:.1f} {cy-r:.1f} L{cx+r:.1f} {cy+r:.1f} M{cx+r:.1f} {cy-r:.1f} L{cx-r:.1f} {cy+r:.1f}" '
            f'fill="none" stroke="{color}" stroke-width="1.6" stroke-linecap="round"/>')


def gm(cx, cy, label):
    return t(cx, cy + 4.6, label, 13, GOLD_TXT, weight=600, anchor="middle")


def cell(cx, cy, v):
    if v == X:
        return cross(cx, cy)
    if v == V:
        return check(cx, cy)
    if v == GM:
        return gm(cx, cy, "Grand Master")
    return t(cx, cy + 4.6, v, 13, BODY, weight=500 if v != UL else 400, anchor="middle")


def section(col, y0):
    gold = col["tone"] == "gold"
    out = [f'<g id="section-{col["no"]}">']
    # Dải tiêu đề
    out.append(f'<rect x="{M}" y="{y0}" width="{CW}" height="{BAND_H}" rx="6" '
               f'fill="url(#{"g-gold" if gold else "g-purple"})"/>')
    band_txt = INK if gold else "#FFFFFF"
    by = y0 + BAND_H / 2 + 4.5
    out.append(t(M + 16, by, col["no"], 12.5, band_txt, weight=700,
                 extra=' opacity="0.65" letter-spacing="1"'))
    out.append(t(M + 44, by, col["name"], 12.5, band_txt, weight=600, extra=' letter-spacing="2.4"'))

    # Hàng tên gói + giá
    hy = y0 + BAND_H + GAP_BAND
    out.append(f'<rect x="{M}" y="{hy}" width="{CW}" height="{HEAD_H}" rx="8" fill="{TINT_G if gold else TINT_P}"/>')
    out.append(t(M + 16, hy + 31, "Benefits", 12, MUTED, weight=500))
    out.append(t(M + 16, hy + 59, "Price (IDR)", 12, MUTED, weight=500))

    n = len(col["items"])
    colw = PW / n
    centers = [PX0 + colw * (i + 0.5) for i in range(n)]
    for cx, (name, price, _) in zip(centers, col["items"]):
        out.append(t(cx, hy + 31, name, 15.5, INK, family=SERIF, weight=600, anchor="middle",
                     extra=' style="font-variant-numeric: lining-nums"'))
        out.append(t(cx, hy + 61, price, 23, PURPLE, family=SERIF, weight=700, anchor="middle",
                     extra=' style="font-variant-numeric: lining-nums"'))

    # Các hàng quyền lợi
    ry = hy + HEAD_H
    for r, label in enumerate(ROWS):
        cy = ry + ROW_H * r + ROW_H / 2
        out.append(t(M + 16, cy + 4.5, label, 13, MUTED))
        for cx, (_, _, vals) in zip(centers, col["items"]):
            out.append(cell(cx, cy, vals[r]))
        line_y = ry + ROW_H * (r + 1)
        if r < len(ROWS) - 1:
            out.append(f'<line x1="{M}" y1="{line_y}" x2="{W-M}" y2="{line_y}" stroke="{LINE}" stroke-width="1"/>')
    out.append('</g>')
    return "\n".join(out)


def build_svg():
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 {W} {H}">',
        '<style>@import url("https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700'
        '&amp;family=Playfair+Display:wght@500;600;700&amp;display=swap");</style>',
        '<defs>',
        '<linearGradient id="g-purple" x1="0" y1="0" x2="1" y2="0">'
        '<stop offset="0" stop-color="#5F2D85"/><stop offset="1" stop-color="#9A5EC0"/></linearGradient>',
        '<linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="0">'
        '<stop offset="0" stop-color="#FFA000"/><stop offset="1" stop-color="#F6B91C"/></linearGradient>',
        '</defs>',
        f'<rect width="{W}" height="{H}" fill="#FFFFFF"/>',
        # Ô chừa logo (vô hình) — đặt logo vào đúng khung này
        f'<rect id="logo-slot" x="{W/2-110}" y="44" width="220" height="88" fill="none"/>',
        # Tiêu đề
        t(W / 2, 178, "Price List", 30, INK, family=SERIF, weight=600, anchor="middle"),
        f'<line x1="{W/2-22}" y1="196" x2="{W/2+22}" y2="196" stroke="#F2A20C" stroke-width="2" stroke-linecap="round"/>',
    ]
    y = TOP
    for col in COLLECTIONS:
        parts.append(section(col, y))
        y += SEC_H + GAP_SEC

    parts.append('</svg>')
    return "\n".join(parts)


HTML = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Lavian Price List A4</title>
<style>
@page {{ size: A4; margin: 0; }}
html, body {{ margin: 0; padding: 0; background: #fff; }}
svg {{ display: block; width: 210mm; height: 297mm; }}
</style></head><body>
{svg}
</body></html>
"""

if __name__ == "__main__":
    here = Path(__file__).parent
    svg = build_svg()
    (here / "bang-gia-a4.svg").write_text(svg, encoding="utf-8")
    (here / "bang-gia-a4.html").write_text(HTML.format(svg=svg), encoding="utf-8")
    print("OK: bang-gia-a4.svg, bang-gia-a4.html")
