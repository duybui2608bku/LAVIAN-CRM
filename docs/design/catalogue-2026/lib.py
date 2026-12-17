"""Bộ vẽ SVG cho catalogue: đo chữ, ngắt dòng, khung ảnh, dải sợi hairstroke."""
import json, math, random
from pathlib import Path
from xml.sax.saxutils import escape
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE = Path(__file__).parent
W, H, BL = 595.28, 841.89, 9          # A4 (pt), BL = phần tràn lề in ~3 mm
M = 42                                 # lề trang

INK, VIOLET, SOFT, LILAC, MIST, PAPER = "#34175C", "#6A3DA6", "#5B4678", "#E4D3F8", "#F3ECFC", "#FCFAFF"
GOLD, GOLD_D, GOLD_L = "#EBC04C", "#8A6410", "#FDF1CF"
WHITE = "#FFFFFF"

class Font:
    def __init__(s, file, family, weight, fallback):
        s.f = TTFont(HERE / "fonts" / file); s.cmap = s.f.getBestCmap(); s.gs = s.f.getGlyphSet()
        s.hmtx = s.f["hmtx"]; s.family, s.weight, s.fallback = family, weight, fallback; s.kern = {}
        s.pairs = []
        for lk in s.f["GPOS"].table.LookupList.Lookup:
            subs = [getattr(t, "ExtSubTable", t) for t in lk.SubTable]
            subs = [t for t in subs if type(t).__name__.startswith("PairPos") or t.LookupType == 2]
            if subs: s.pairs.append(subs)
    def k(s, a, b):
        if (a, b) in s.kern: return s.kern[a, b]
        v = 0
        for subs in s.pairs:
            for t in subs:
                if a not in t.Coverage.glyphs: continue
                i = t.Coverage.glyphs.index(a); r = None
                if t.Format == 1:
                    r = next((p.Value1 for p in t.PairSet[i].PairValueRecord if p.SecondGlyph == b), None)
                    if r is None: continue
                else:
                    r = t.Class1Record[t.ClassDef1.classDefs.get(a, 0)].Class2Record[t.ClassDef2.classDefs.get(b, 0)].Value1
                v += getattr(r, "XAdvance", 0) or 0
                break
        s.kern[a, b] = v
        return v
    def run(s, txt):
        x, out, prev = 0, [], None
        for ch in txt:
            assert ord(ch) in s.cmap, f"font {s.family} thiếu ký tự {ch!r} trong {txt!r}"
            g = s.cmap[ord(ch)]
            if prev: x += s.k(prev, g)
            out.append((g, x)); x += s.hmtx[g][0]; prev = g
        return out, x
    def width(s, txt, size): return s.run(txt)[1] * size / 1000
    def path(s, txt, x, y, size):
        pen = SVGPathPen(s.gs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        for g, gx in s.run(txt)[0]:
            k = size / 1000
            s.gs[g].draw(TransformPen(pen, (k, 0, 0, -k, x + gx * k, y)))
        return pen.getCommands()

D = Font("Italiana-Regular.ttf", "Italiana", 400, "Georgia, serif")
R = Font("InstrumentSans-Regular.ttf", "Instrument Sans", 400, "Arial, sans-serif")
B = Font("InstrumentSans-Bold.ttf", "Instrument Sans", 700, "Arial, sans-serif")
LOGO = json.loads((HERE / "logo.json").read_text())

n2 = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")

def wrap(txt, font, size, w):
    lines = []
    for para in txt.split("\n"):
        cur = ""
        for word in para.split():
            t = f"{cur} {word}".strip()
            if cur and font.width(t, size) > w: lines.append(cur); cur = word
            else: cur = t
        lines.append(cur)
    # tránh 1 từ ngắn rớt một mình ở dòng cuối
    if len(lines) > 1 and " " not in lines[-1] and len(lines[-1]) < 9 and " " in lines[-2]:
        a, b = lines[-2].rsplit(" ", 1)
        if " " in a: lines[-2:] = [a, f"{b} {lines[-1]}"]
    return lines

class Page:
    """outline=True: chữ thành nét vẽ; False: chữ sửa được (cần cài font)."""
    def __init__(s, no, name, outline): s.no, s.name, s.outline, s.o, s.slots, s.warn = no, name, outline, [], [], []
    def add(s, x): s.o.append(x)
    def g(s, id): s.add(f'<g id="{id}">')
    def end(s): s.add("</g>")
    def rect(s, x, y, w, h, fill, r=0, stroke=None, sw=.75, op=None):
        s.add(f'<rect x="{n2(x)}" y="{n2(y)}" width="{n2(w)}" height="{n2(h)}"' + (f' rx="{r}"' if r else "") + f' fill="{fill}"'
              + (f' stroke="{stroke}" stroke-width="{sw}"' if stroke else "") + (f' opacity="{op}"' if op else "") + "/>")
    def line(s, x1, y1, x2, y2, c=LILAC, sw=.75):
        s.add(f'<line x1="{n2(x1)}" y1="{n2(y1)}" x2="{n2(x2)}" y2="{n2(y2)}" stroke="{c}" stroke-width="{sw}"/>')
    def bg(s, fill, y=-BL, h=H + 2 * BL): s.rect(-BL, y, W + 2 * BL, h, fill)
    def t(s, x, y, txt, font=R, size=10, fill=INK, a="start"):
        """1 dòng chữ, y = đường chân chữ."""
        w = font.width(txt, size); x0 = x - {"start": 0, "middle": w / 2, "end": w}[a]
        if x0 < 8 or x0 + w > W - 8: s.warn.append(f"tràn lề: {txt!r}")
        if s.outline: s.add(f'<path fill="{fill}" d="{font.path(txt, x0, y, size)}"/>')
        else: s.add(f'<text x="{n2(x)}" y="{n2(y)}" font-family="{font.family}, {font.fallback}" font-weight="{font.weight}" font-size="{size}" fill="{fill}"'
                    + (f' text-anchor="{a}"' if a != "start" else "") + f'>{escape(txt)}</text>')
        return w
    def p(s, x, y, w, txt, font=R, size=10, lh=None, fill=SOFT, a="start", maxl=None):
        """Đoạn chữ tự ngắt dòng; trả về y của chân dòng kế tiếp."""
        lh = lh or round(size * 1.45, 1); ls = wrap(txt, font, size, w)
        if maxl and len(ls) > maxl: s.warn.append(f"quá {maxl} dòng ({len(ls)}): {txt[:40]!r}")
        if s.outline or len(ls) == 1:
            for i, l in enumerate(ls): s.t(x, y + i * lh, l, font, size, fill, a)
        else:
            s.add(f'<text font-family="{font.family}, {font.fallback}" font-weight="{font.weight}" font-size="{size}" fill="{fill}"' + (f' text-anchor="{a}"' if a != "start" else "") + ">"
                  + "".join(f'<tspan x="{n2(x)}" y="{n2(y + i * lh)}">{escape(l)}</tspan>' for i, l in enumerate(ls)) + "</text>")
        return y + len(ls) * lh
    def logo(s, x, y, w, mark=INK, sub="#C8941A", id="LOGO"):
        k = w / 133.7
        s.add(f'<g id="{id}" transform="translate({n2(x)} {n2(y)}) scale({k:.4f})">' + f'<path fill="{mark}" d="{"".join(LOGO["mark"])}"/>'
              + f'<path fill="{sub}" d="{"".join(LOGO["sub"])}"/></g>')
    def slot(s, code, x, y, w, h, desc, kind="", r=8, tone=0, brief=False):
        """Khung ảnh chờ. Nhóm FOTO-<mã>: thay rect 'khung' bằng ảnh, xoá nhóm 'nhan'."""
        fill, ln = [("#E7DAF8", "#C3A6E6"), ("#D9C6F1", "#B193DA"), ("#F7E6B8", "#D9B75C"), ("#55307F", "#8660B8")][tone]
        tx = WHITE if tone == 3 else INK
        s.slots.append((code, s.no, desc, round(w * .3528), round(h * .3528)))
        s.g(f"FOTO-{code}"); s.add(f'<rect id="khung-{code}" x="{n2(x)}" y="{n2(y)}" width="{n2(w)}" height="{n2(h)}" rx="{r}" fill="{fill}"/>')
        s.g(f"nhan-{code}")
        vx0, vx1 = max(x, 0), min(x + w, W); vy0, vy1 = max(y, 0), min(y + h, H)
        cx, cy, vw, vh = (vx0 + vx1) / 2, (vy0 + vy1) / 2, vx1 - vx0, vy1 - vy0
        small = vh < 74 or vw < 105; brief = brief or small
        if kind and HINT.get(kind):
            hw, hh, hd = HINT[kind]; k = min(vw * .62 / hw, vh * (.5 if small else .56) / hh)
            oy = cy - hh * k / 2 - (5 if small else 9)
            s.add(f'<path d="{hd}" transform="translate({n2(cx - hw * k / 2)} {n2(oy)}) scale({k:.3f})" fill="none" stroke="{ln}" stroke-width="{1.1 / k:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
            ty = oy + hh * k + (10 if small else 17)
        else: ty = cy
        s.t(cx, ty, f"Foto {code}", B, 7 if small else 9.5, tx, "middle")
        if not brief:
            for i, l in enumerate(wrap(desc, R, 8, min(vw - 16, 190))): s.t(cx, ty + 12 + i * 10.5, l, R, 8, tx, "middle")
        s.end(); s.end()
    def chip(s, x, y, txt, fill=GOLD, color=INK, size=7.5, a="start"):
        w = B.width(txt, size) + 12; x = x - w if a == "end" else x
        s.rect(x, y - size - 2.2, w, size + 6, fill, (size + 6) / 2); s.t(x + w / 2, y, txt, B, size, color, "middle"); return w
    def strokes(s, x, y, w, h, n=120, seed=1, c1=VIOLET, c2=None, sw=2.2, id="SOI-HAIRSTROKE"):
        """Chân mày vẽ bằng từng sợi hairstroke, nằm trọn trong khung x,y,w,h."""
        rnd = random.Random(seed)
        bez = lambda p, u: sum(c * q for c, q in zip(((1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3), p))
        def edge(a, b, t): return bez(a, t / .62) if t < .62 else bez(b, min(1, (t - .62) / .38))
        up = lambda t: edge((.46, .26, .04, .03), (.03, .02, .20, .50), t)
        lo = lambda t: edge((.98, .72, .40, .35), (.35, .29, .34, .50), t)
        pos = lambda t, f: (x + w * t, y + h * (lo(t) + (up(t) - lo(t)) * f))   # f: 0 = mép dưới, 1 = mép trên
        cols = {c1: [], c2 or c1: []}
        for low in (True, False):
            for i in range(n):
                t = (i + rnd.uniform(-.35, .35)) / n; r = rnd.uniform(.88, 1.08)
                if t < (0 if low else .10) or t > .97: continue
                e = min(1, t / .5)
                if low: dt, f0, f1, cf = (.012 + .125 * e) * r, 0, (1.0 - .30 * e) * r, .66
                else: dt, f0, f1, cf = .135 * r, 1, 1 - .60 * r, .45
                t1 = min(1, t + dt)
                p, q, m = pos(t, f0), pos(t1, f1), pos(t + (t1 - t) * .38, f0 + (f1 - f0) * cf)
                a = math.atan2(q[1] - p[1], q[0] - p[0]); th = sw * rnd.uniform(.75, 1.1) * (1 - .4 * t)
                nx, ny = -math.sin(a) * th, math.cos(a) * th
                cols[c2 if c2 and rnd.random() < .22 else c1].append(f"M{n2(p[0])} {n2(p[1])}Q{n2(m[0] - nx)} {n2(m[1] - ny)} {n2(q[0])} {n2(q[1])}Q{n2(m[0] + nx)} {n2(m[1] + ny)} {n2(p[0])} {n2(p[1])}Z")
        s.g(id)
        for c, d in cols.items(): s.add(f'<path fill="{c}" d="{"".join(d)}"/>')
        s.end()
    def title(s, txt, y=92, size=46, x=M, fill=INK): s.t(x, y, txt, D, size, fill)
    def foot(s, section, dark=False):
        c = "#CDB5EC" if dark else "#75618F"
        s.g("CHAN-TRANG"); s.t(M, H - 24, "Lavian Beauty Center", R, 7.5, c); s.t(W / 2, H - 24, section, R, 7.5, c, "middle"); s.t(W - M, H - 24, str(s.no), B, 8.5, c, "end"); s.end()
    def svg(s):
        return (f'<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 {W} {H}">\n<title>Lavian - {escape(s.name)}</title>\n'
                + "\n".join(s.o) + "\n</svg>\n")

# Nét gợi ý vị trí chủ thể trong khung ảnh (rộng, cao, path)
HINT = {
    "brow": (100, 62, "M4 26C22 8 48 2 68 6C82 9 92 16 97 24C84 18 66 15 50 17C32 19 18 24 6 34ZM22 50C34 38 62 36 80 50C64 60 38 60 22 50ZM51 40.500a8.500 8.500 0 1 0 .01 0"),
    "onlybrow": (100, 34, "M3 24C22 6 48 1 68 4C82 7 92 14 97 23C84 17 66 14 50 16C32 18 18 24 5 32Z"),
    "lips": (100, 48, "M2 22C18 14 32 2 41 3C46 4 48 7 50 7C52 7 54 4 59 3C68 2 82 14 98 22C84 38 68 46 50 46C32 46 16 38 2 22ZM2 22C24 20 38 24 50 24C62 24 76 20 98 22"),
    "eye": (100, 50, "M4 30C24 4 66 0 96 24C74 46 30 50 4 30ZM51 13a13 13 0 1 0 .01 0M96 24L99 16M86 16L90 7M74 10L77 1"),
    "face": (70, 84, "M35 4C50 4 57 15 56 29C55 45 45 56 35 56C25 56 15 45 14 29C13 15 20 4 35 4ZM2 82C6 66 18 60 26 58M68 82C64 66 52 60 44 58M26 54V60C30 66 40 66 44 60V54"),
    "room": (100, 60, "M2 58V16L50 2L98 16V58ZM20 58V38H54V58M66 58V28H84V58M20 46H54"),
    "tool": (100, 60, "M6 54L58 16L66 26L14 58ZM62 13L80 2L88 12L70 23ZM30 37L38 47"),
}
