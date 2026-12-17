"""Sinh catalogue Lavian (tiếng Indonesia, A4 dọc, 20 trang) theo bảng giá mới.

Chạy:  python build.py            → svg/ (chữ sửa được) + svg-outline/ (chữ thành nét)
                                  + catalogue-lavian-20-trang.svg (20 trang trên 1 file)
       python build.py --pdf      → thêm catalogue-lavian.pdf để xem trước (Playwright + Edge)
Đổi giá / lời: sửa khối DỮ LIỆU bên dưới rồi chạy lại.
"""
import sys
from lib import *

# ================= DỮ LIỆU (nguồn: banggia lavian.pdf) =================
NO = "–"; INF = "Tanpa batas"
# tên, giá, retouch, laser | dark lip, master, nhãn
ALIS = [
    ("Koleksi Basic", 0, [("Shading", "2.999.000", "1 kali", "1 kali", NO, ""), ("Hairstroke 6D Classic", "3.999.000", "1 kali", "1 kali", NO, ""), ("Shading Ombre", "5.999.000", "1 kali", "2 kali", NO, "")]),
    ("Koleksi Standard", 1, [("Hairstroke 6D Mix", "6.999.000", "1 kali", "3 kali", "Master", ""), ("Hairstroke 9D", "8.999.000", "1 kali", INF, "Master", "Rekomendasi"), ("Micro Hairstroke", "11.999.000", "1 kali", INF, "Master", "")]),
    ("Koleksi Premium", 2, [("Hairstroke 9D + Shading", "14.999.000", "1 kali", INF, "Master", ""), ("Natural Soft Brow", "16.999.000", "2 kali", INF, "Grand Master", "Pilihan terbaik")]),
]
VIP = "22.999.000"
BIBIR = [
    ("Koleksi Standard", 1, [("Collagen Lip", "5.999.000", "1 kali", NO, NO, ""), ("Nano Lip", "8.999.000", "1 kali", INF, "Master", ""), ("Ombre Effect", "10.999.000", "1 kali", INF, "Master", "")]),
    ("Koleksi Premium", 2, [("Lipstick Effect", "12.999.000", "2 kali", INF, "Master", ""), ("Sexy Lip", "19.999.000", "2 kali", INF, "Grand Master", "")]),
]
EYE = [("Sulam Eyeliner", 1, [("Open Eyelids", "1.499.000", "1 kali", NO, "Master", ""), ("Wing Eyeliner", "2.999.000", "2 kali", INF, "Grand Master", "")])]
# tên, ×2, giá lẻ, giá combo
KOMBO = [
    ("alis & bibir", 1, [("Hairstroke 9D & Collagen Lip", "", "14.998.000", "13.999.000"), ("Hairstroke 9D & Nano Lip", "", "17.998.000", "15.999.000"), ("Hairstroke 6D Mix & Nano Lip", "", "15.998.000", "14.999.000")]),
    ("VIP alis & bibir", 2, [("Micro Hairstroke & Nano Lip", "", "20.998.000", "19.499.000"), ("Hairstroke 9D + Shading & Nano Lip", "", "23.998.000", "21.999.000"), ("Natural Soft Brow & Collagen Lip", "", "22.998.000", "21.499.000"), ("Natural Soft Brow & Nano Lip", "", "25.998.000", "22.999.000")]),
    ("alis", 1, [("Hairstroke 6D Mix", "×2", "13.998.000", "11.999.000"), ("Hairstroke 9D", "×2", "17.998.000", "15.999.000"), ("Micro Hairstroke", "×2", "23.998.000", "19.999.000"), ("Hairstroke 9D + Shading", "×2", "29.998.000", "27.499.000"), ("Natural Soft Brow", "×2", "33.998.000", "30.999.000"), ("Kombo VIP", "×2", "45.998.000", "40.999.000")]),
]
# tên, giá thêm, thời gian dặm miễn phí, phí dặm sau đó
TINTA = [("Vietnam Ink", "Gratis", "3 bulan", "499.000"), ("USA Ink", "1.499.000", "6 bulan", "799.000"), ("Korea Ink", "2.499.000", "1 tahun", "999.000")]
ALAMAT = ["Jl. Laksana I No.6, RT.6/RW.6, Rw. Bar.,", "Kec. Kby. Baru, Kota Jakarta Selatan, DKI Jakarta"]

# Mô tả kỹ thuật: tóm tắt | mô tả | giá trị | điểm khác biệt | hợp với ai
T = {
    "Shading": ("Rata dan lembut, seperti dipulas bedak.", "Pigmen ditanam sebagai titik halus, sehingga alis tampak seperti dipulas bedak.", "Alis selalu rapi tanpa perlu menggambarnya setiap pagi.", "Warnanya rata dari pangkal sampai ujung, tanpa garis rambut.", "Anda yang terbiasa memakai pensil atau bedak alis."),
    "Shading Ombre": ("Pangkal terang, ujung lebih tegas.", "Warna bergradasi dari pangkal yang terang ke ujung yang lebih gelap.", "Bentuk alis terlihat tegas, tetapi bagian depannya tetap lembut.", "Perpindahan warnanya bertahap, tidak rata seperti shading biasa.", "Anda yang suka tampilan makeup yang lebih terdefinisi."),
    "Hairstroke 6D Classic": ("Garis rambut dengan pola yang rapi.", "Garis menyerupai rambut asli, disusun rapi mengikuti arah tumbuh alis.", "Alis tampak bersih dan natural.", "Pola garisnya seragam dan ringan."),
    "Hairstroke 6D Mix": ("Panjang dan arah garis bervariasi.", "Garis 6D dengan panjang, lengkung, dan arah yang dibuat bervariasi.", "Alis terlihat lebih penuh tanpa tampak digambar.", "Susunannya tidak seragam, sehingga lebih mirip alis asli."),
    "Hairstroke 9D": ("Garis lebih halus dan berlapis.", "Garis yang lebih halus, disusun berlapis untuk memberi dimensi.", "Alis tampak bervolume, dari dekat maupun dari jauh.", "Lapisan garisnya lebih banyak daripada 6D."),
    "Micro Hairstroke": ("Garis sangat tipis untuk detail kecil.", "Garis sangat tipis yang mengisi celah kecil di antara rambut asli.", "Hasilnya halus dan menyatu dengan alis Anda.", "Garisnya lebih tipis daripada hairstroke 9D."),
    "Hairstroke 9D + Shading": ("Garis 9D dengan isian shading.", "Garis 9D di bagian depan, shading lembut di badan dan ekor alis.", "Natural dari dekat, tetap tegas di foto.", "Dua teknik dalam satu pengerjaan."),
    "Natural Soft Brow": ("Garis dan bayangan yang dibaurkan.", "Garis dan bayangan halus dibaurkan sampai batasnya tidak terlihat.", "Tampilan lembut untuk sehari-hari.", "Dikerjakan oleh Grand Master, dengan dua kali retouch."),
    "VIP Signature": ("Hairstroke, shading, dan ombre.", "Kombinasi hairstroke, shading, dan ombre yang dirancang mengikuti wajah Anda."),
    "Collagen Lip": ("Lembap dan berkilau.", "Memberi efek lembap alami pada bibir.", "Bibir tampak sehat, kenyal, dan berkilau.", "Fokus pada kelembapan, warnanya tipis."),
    "Nano Lip": ("Warna rata, cerah, dan segar.", "Warna cerah yang rata di seluruh bibir.", "Bibir tampak segar tanpa lipstik.", "Warnanya lebih nyata daripada Collagen Lip."),
    "Ombre Effect": ("Warna bergradasi dari dalam ke tepi.", "Gradasi warna dari bagian dalam ke tepi bibir.", "Tampilan bibir modern dan berdimensi.", "Warnanya berpindah bertahap, tidak satu warna rata."),
    "Lipstick Effect": ("Warna penuh seperti memakai lipstik.", "Warna penuh dan merata, seperti baru memakai lipstik.", "Riasan bibir tetap rapi sepanjang hari.", "Dengan Salmon DNA + SPF dan dua kali retouch."),
    "Sexy Lip": ("Tampak lebih penuh dan lembap.", "Warna segar dengan tampilan bibir yang lebih penuh dan lembap.", "Garis bibir terlihat lebih jelas dan seimbang.", "Dengan Hyaluronic + Stem Cell, oleh Grand Master."),
    "Open Eyelids": ("", "Garis tipis di sela bulu mata untuk mempertegas kelopak.", "Mata tampak lebih besar dan cerah, hasilnya tetap alami.", "Tanpa ekor garis, sehingga tidak terlihat seperti memakai makeup."),
    "Wing Eyeliner": ("", "Garis eyeliner dengan ekor yang ditarik ke sudut luar mata.", "Mata tampak lebih dalam dan tajam tanpa menggambar setiap hari.", "Ekornya dirancang mengikuti bentuk mata, dikerjakan oleh Grand Master."),
}
TIER = [("#E4D3F8", INK), (VIOLET, WHITE), (GOLD, INK), (INK, GOLD)]   # basic, standard, premium, vip
COLL = {n: (c[8:], i) for c, i, rows in ALIS + BIBIR for n, *_ in rows}


# ================= KHỐI DÙNG CHUNG =================
def pt(g, x, y, w, label, txt, size=9.2, c1=INK, c2=SOFT, maxl=3):
    g.t(x, y, label, B, size, c1)
    return g.p(x, y + size * 1.4, w, txt, R, size, size * 1.42, c2, maxl=maxl) + 4


def panel(g, x, y, w, h, hh, tier):
    """Khung bảng trắng bo góc + dải tiêu đề màu theo hạng."""
    f, c = TIER[tier]
    g.rect(x, y, w, h, WHITE, 8, LILAC if tier < 2 else "#EBD48F", .9)
    g.add(f'<path fill="{f}" d="M{x} {n2(y + hh)}V{n2(y + 8)}a8 8 0 0 1 8 -8H{n2(x + w - 8)}a8 8 0 0 1 8 8V{n2(y + hh)}Z"/>')
    return c, "#EDE3F9" if tier < 2 else "#F6E9C2"


def table(g, x, y, w, groups, cols, col4, rh=33, hh=26):
    """Bảng giá: mỗi dòng 1 kỹ thuật. cols = vị trí x các cột số liệu."""
    for name, tier, rows in groups:
        h = hh + rh * len(rows)
        g.g("BANG-" + name.replace(" ", "-"))
        c, rule = panel(g, x, y, w, h, hh, tier)
        g.t(x + 12, y + hh / 2 + 3.6, name, B, 10.5, c)
        for cx, lb in zip(cols, ["Harga (IDR)", "Retouch", col4, "Pilihan Master"]):
            g.t(cx, y + hh / 2 + 3.2, lb, R, 8.5, c)
        for i, (nm, harga, ret, las, mas, tag) in enumerate(rows):
            ry = y + hh + rh * i; by = ry + rh / 2 + 3.6
            if i: g.line(x + 12, ry, x + w - 12, ry, rule)
            nw = g.t(x + 12, by, nm, B, 10)
            if tag: g.chip(x + 19 + nw, by - .8, tag, GOLD if tier == 1 else INK, INK if tier == 1 else GOLD, 6.8)
            g.t(cols[0], by, harga, B, 11.5)
            for cx, v in zip(cols[1:], (ret, las, mas)): g.t(cx, by, v, R, 9.5, SOFT if v != NO else "#8C75AE")
        g.end(); y += h + 14
    return y


def card(g, code, n, x, y, w, ph, kind="brow", tone=0, ns=21):
    _, d, v, b = T[n][:4]; col, t = COLL[n]
    g.slot(code, x, y, w, ph, f"Hasil nyata {n}", kind, tone=tone)
    g.t(x, y + ph + 27, n, D, ns); g.chip(x + w, y + ph + 25, col, *TIER[t], size=7.5, a="end")
    yy = g.p(x, y + ph + 44, w, d, R, 9.6, 13.6, maxl=2) + 4; cw = (w - 14) / 2
    pt(g, x, yy, cw, "Nilai", v, 8.8, maxl=4); pt(g, x + cw + 14, yy, cw, "Yang membedakan", b, 8.8, maxl=4)


def pair(g, code, x, y, w, h, cap, kind, labs=("Sebelum", "Sesudah"), gap=3):
    """Bộ ảnh trước / sau đặt sát nhau, nhãn nằm đè góc trên ảnh."""
    n = len(labs); cw = (w - gap * (n - 1)) / n
    for i, l in enumerate(labs):
        last = i == n - 1
        g.slot(f"{code}{i + 1}", x + i * (cw + gap), y, cw, h, f"{l}, {cap}", kind, 4, 0 if last else 1, True)
        g.g(f"TAG-{code}{i + 1}"); g.chip(x + i * (cw + gap) + 7, y + 17, l, INK if last else WHITE, WHITE if last else INK, 7.5); g.end()
    g.t(x, y + h + 15, cap, B, 9.8)


def lst(g, x, y, w, head, rows):
    """Danh sách giá lẻ có tiêu đề: (tên, dòng phụ, giá)."""
    g.t(x, y, head, D, 24); y += 12
    for a, sub, b in rows:
        g.line(x, y, x + w, y, "#CDB5EC"); g.t(x, y + 18, a, B, 10); g.t(x, y + 31, sub, R, 8.6, SOFT)
        g.t(x + w, y + 24, b, B, 11.5, VIOLET, "end"); y += 40
    return y


# ================= 20 TRANG =================
def p01(g):
    g.bg(INK); g.slot("1A", -BL, -BL, W + 2 * BL, 566 + BL, "Foto model utama, wajah menghadap kamera", "face", 0)
    g.strokes(150, 588, 454, 190, 110, 4, "#472678", "#56328C", 3)
    for i, l in enumerate(["Keindahan Detail", "Sempurna di", "Setiap Garis"]): g.t(M, 630 + i * 50, l, D, 50, WHITE)
    g.t(M, 778, "Katalog layanan", B, 11, "#E4D3F8"); g.t(M, 794, "Sulam alis, bibir, dan eyeliner", R, 11, "#D9C6F1")
    g.logo(W - M - 118, 734, 118, WHITE, GOLD)


def p02(g):
    g.bg(PAPER); g.slot("2A", 318, -BL, W - 318 + BL, 444 + BL, "Suasana interior Lavian", "room", 0)
    g.title("Tentang", 96); g.title("Lavian", 142)
    y = g.p(M, 186, 246, "Lavian Beauty Center adalah pusat sulam alis, bibir, dan eyeliner di Jakarta Selatan.", R, 14, 20, INK)
    y = g.p(M, y + 12, 246, "Setiap wajah punya garisnya sendiri. Karena itu kami selalu mulai dari konsultasi: melihat bentuk wajah, warna kulit, dan kebiasaan makeup Anda.", R, 10.5, 15.5)
    g.p(M, y + 8, 246, "Desain digambar dulu di wajah Anda. Sulam baru dimulai setelah Anda setuju.", R, 10.5, 15.5)
    g.t(M, 506, "Alur layanan", D, 30, INK)
    st = [("Konsultasi", "Bahas hasil yang Anda inginkan, lalu pilih teknik, tinta, dan Master.", "face"), ("Desain", "Bentuk diukur dan digambar di wajah untuk Anda setujui.", "brow"), ("Sulam", "Pengerjaan mengikuti desain yang sudah disetujui.", "tool"), ("Retouch", "Warna dan bentuk dirapikan kembali sesuai jatah paket.", "brow")]
    cw = (511 - 3 * 15) / 4
    for i, (n, d, k) in enumerate(st):
        x = M + i * (cw + 15); g.slot(f"2{'BCDE'[i]}", x, 528, cw, 150, n, k)
        g.t(x, 707, str(i + 1), D, 26, VIOLET); g.t(x + 20, 706, n, B, 11.5); g.p(x, 725, cw, d, R, 9.2, 13.4, maxl=5)
    g.foot("Tentang Lavian")


def p03(g):
    g.bg(PAPER); g.title("Layanan kami")
    rows = [("Sulam Alis", "9 teknik: shading, hairstroke, dan kombinasi keduanya.", "2.999.000", 4, "onlybrow"), ("Sulam Bibir", "5 teknik, dari warna tipis yang lembap sampai warna penuh.", "5.999.000", 8, "lips"), ("Sulam Eyeliner", "2 teknik: garis halus di kelopak atau dengan ekor.", "1.499.000", 10, "eye"), ("Layanan Ekstra", "Laser, perawatan bibir, pilihan tinta, dan produk perawatan.", "499.000", 16, "tool")]
    for i, (n, d, h, pg, k) in enumerate(rows):
        y = 124 + i * 125; x = M + 216
        g.slot(f"3{'ABCD'[i]}", M, y, 196, 111, n, k)
        g.t(x, y + 30, n, D, 27); g.p(x, y + 50, 178, d, R, 9.8, 14.2, maxl=4)
        g.t(553, y + 22, "Mulai dari (IDR)", R, 8.5, SOFT, "end"); g.t(553, y + 39, h, B, 14, VIOLET, "end"); g.t(553, y + 103, f"Halaman {pg}", R, 8.5, SOFT, "end")
        if i < 3: g.line(x, y + 118, 553, y + 118)
    g.rect(-BL, 640, W + 2 * BL, H - 640 + BL, LILAC); g.t(M, 682, "Isi katalog", D, 26)
    isi = [("Tentang Lavian dan layanan", 2), ("Teknik sulam", 4), ("Sebelum dan sesudah", 11), ("Daftar harga", 13), ("Perbandingan paket", 17), ("Master kami", 18), ("Kebijakan dan komitmen", 19)]
    for i, (n, pg) in enumerate(isi):
        c, r = divmod(i, 4); x = M + c * 268; y = 710 + r * 22
        g.t(x, y, str(i + 1), B, 10, VIOLET); g.t(x + 18, y, n, R, 10); g.t(x + 243, y, str(pg), B, 10, INK, "end"); g.line(x, y + 7, x + 243, y + 7, "#CDB5EC")
    g.foot("Layanan kami")


def p04(g):
    g.bg(PAPER); g.title("Teknik sulam alis")
    g.p(M, 118, 400, "Semua teknik berangkat dari dua dasar: titik dan garis. Bedanya ada pada cara keduanya disusun.", R, 10.5, 15)
    fam = [("Shading", "Titik pigmen yang membentuk bayangan lembut.", ["Shading", "Shading Ombre"]), ("Hairstroke", "Garis tipis yang meniru rambut alis.", ["Hairstroke 6D Classic", "Hairstroke 6D Mix", "Hairstroke 9D", "Micro Hairstroke"]), ("Kombinasi", "Garis rambut dan bayangan dalam satu alis.", ["Hairstroke 9D + Shading", "Natural Soft Brow", "VIP Signature"])]
    y = 160; k = 0; cw = 172; gx = 14; x0 = 553 - 2 * cw - gx
    for fi, (n, d, items) in enumerate(fam):
        g.line(M, y, 553, y, "#CDB5EC"); g.t(M, y + 36, n, D, 27); g.p(M, y + 54, 128, d, R, 9.5, 13.8)
        for i, it in enumerate(items):
            c, r = i % 2, i // 2; x = x0 + c * (cw + gx); yy = y + 14 + r * 118
            g.slot(f"4{'ABCDEFGHI'[k]}", x, yy, cw, 68, f"Ilustrasi {it}", "onlybrow", tone=2 if fi == 2 else 0); k += 1
            g.t(x, yy + 84, it, B, 10); g.p(x, yy + 97, cw + 6, T[it][0], R, 8.8, 12, maxl=1)
        y += 14 + 118 * math.ceil(len(items) / 2) + 4
    g.foot("Teknik sulam alis")


def p05(g):
    g.bg(PAPER); g.title("Teknik shading"); g.p(M, 118, 420, "Untuk alis yang tampak terisi, lembut, dan rapi seperti memakai makeup.", R, 10.5, 15)
    for i, n in enumerate(["Shading", "Shading Ombre"]):
        y = 150 + i * 326; _, d, v, b, c = T[n]; left = i == 0
        g.slot(f"5{'AC'[i]}", -BL if left else 252, y, 343 + BL, 300, f"Hasil nyata {n}", "brow", 0)
        x = 366 if left else M; w = 187
        g.t(x, y + 22, n, D, 29); yy = g.p(x, y + 42, w, d, R, 10, 14.5) + 5
        for lb, tx in (("Nilai", v), ("Yang membedakan", b), ("Cocok untuk", c)): yy = pt(g, x, yy, w, lb, tx)
        g.slot(f"5{'BD'[i]}", x, y + 236, w, 64, "Detail tekstur", "onlybrow", 6, 1)
    g.foot("Teknik sulam alis")


def p06(g):
    g.bg(PAPER); g.title("Teknik hairstroke"); g.p(M, 118, 420, "Untuk alis yang tampak seperti tumbuh sendiri, helai demi helai.", R, 10.5, 15)
    for i, n in enumerate(["Hairstroke 6D Classic", "Hairstroke 6D Mix", "Hairstroke 9D", "Micro Hairstroke"]):
        c, r = i % 2, i // 2; card(g, f"6{'ABCD'[i]}", n, M + c * 264, 144 + r * 332, 247, 192)
    g.foot("Teknik sulam alis")


def p07(g):
    g.bg(PAPER); g.title("Teknik kombinasi"); g.p(M, 118, 420, "Untuk alis yang natural dari dekat dan tetap berbentuk dari jauh.", R, 10.5, 15)
    for i, n in enumerate(["Hairstroke 9D + Shading", "Natural Soft Brow"]): card(g, f"7{'AB'[i]}", n, M + i * 264, 144, 247, 168, tone=2, ns=18.5)
    y = 464; g.rect(-BL, y, W + 2 * BL, H - y + BL, INK)
    g.slot("7C", 330, y, W - 330 + BL, H - y + BL, "Hasil nyata VIP Signature", "face", 0, 3)
    g.t(M, y + 58, "VIP Signature", D, 38, GOLD); yy = g.p(M, y + 84, 256, T["VIP Signature"][1], R, 10.5, 15, "#E4D3F8")
    for i, b in enumerate(["Dikerjakan oleh Grand Master", "Menggunakan Korea Ink", "Retouch 2 kali", "Revisi gratis selama 1 tahun", "Laser tanpa batas", "Gratis sulam bibir"]):
        ly = yy + 22 + i * 27; g.t(M, ly, b, B if i == 5 else R, 11, GOLD if i == 5 else WHITE)
        if i < 5: g.line(M, ly + 9, 298, ly + 9, "#5C3791")
    c = "#CDB5EC"; g.t(M, H - 24, "Lavian Beauty Center", R, 7.5, c); g.t(298, H - 24, "7", B, 8.5, c, "end")


def p08(g):
    g.bg(PAPER); g.slot("8A", -BL, -BL, W + 2 * BL, 290 + BL, "Close-up bibir, hasil sulam", "lips", 0)
    g.title("Teknik sulam bibir", 346); g.p(M, 371, 420, "Pilih dari seberapa banyak warna yang Anda inginkan di bibir.", R, 10.5, 15)
    cw = (511 - 4 * 12) / 5
    for i, n in enumerate(["Collagen Lip", "Nano Lip", "Ombre Effect", "Lipstick Effect", "Sexy Lip"]):
        x = M + i * (cw + 12); g.slot(f"8{'BCDEF'[i]}", x, 400, cw, 72, f"Ilustrasi {n}", "lips", tone=2 if i > 2 else 0)
        g.t(x, 490, n, B, 10); g.p(x, 504, cw, T[n][0], R, 8.8, 12.4, maxl=3)
    y = 566; g.rect(-BL, y, W + 2 * BL, H - y + BL, LILAC); g.t(M, y + 46, "Bibir gelap?", D, 30)
    g.t(M, y + 68, "Mulai dari Dark Lip Treatment.", B, 10.5)
    yy = g.p(M, y + 88, 186, "Perawatan ini membantu mencerahkan bibir gelap sebelum sulam, agar warna pigmen terlihat lebih bersih.", R, 9.8, 14)
    g.p(M, yy + 6, 186, "Termasuk tanpa batas di semua teknik bibir, kecuali Collagen Lip.", R, 9.8, 14)
    for i, n in enumerate(["Sebelum", "Setelah perawatan", "Setelah sulam"]):
        x = 253 + i * 103; g.slot(f"8{'GHI'[i]}", x, y + 34, 94, 130, n, "lips", tone=1); g.t(x, y + 180, n, B, 8.8)
    g.foot("Teknik sulam bibir")


def p09(g):
    g.bg(PAPER); g.title("Lima pilihan bibir")
    for i, n in enumerate(["Collagen Lip", "Nano Lip", "Ombre Effect", "Lipstick Effect", "Sexy Lip"]):
        y = 122 + i * 136; _, d, v, b = T[n]; col, t = COLL[n]; x = M + 206
        g.slot(f"9{'ABCDE'[i]}", M, y, 188, 120, f"Hasil nyata {n}", "lips", tone=2 if t == 2 else 0)
        g.t(x, y + 20, n, D, 24); g.chip(553, y + 18, col, *TIER[t], a="end")
        yy = g.p(x, y + 39, 305, d, R, 10, 14, maxl=2) + 8
        pt(g, x, yy, 144, "Nilai", v, 9); pt(g, x + 160, yy, 145, "Yang membedakan", b, 9)
        if i < 4: g.line(x, y + 128, 553, y + 128)
    g.foot("Teknik sulam bibir")


def p10(g):
    g.bg(PAPER); g.title("Sulam eyeliner")
    for i, n in enumerate(["Open Eyelids", "Wing Eyeliner"]):
        y = 120 + i * 342; _, d, v, b = T[n]; w = 157
        g.slot(f"10{'AC'[i]}", -BL, y, 402 + BL, 206, f"Hasil nyata {n}", "eye", 0); g.slot(f"10{'BD'[i]}", 408, y, W - 408 + BL, 206, f"Ilustrasi garis {n}", "eye", 0, 1)
        g.t(M, y + 242, n, D, 27); g.p(M, y + 262, w, d, R, 9.6, 13.8, maxl=4)
        pt(g, M + 177, y + 240, w, "Nilai", v, 9.6, maxl=4); pt(g, M + 354, y + 240, w, "Yang membedakan", b, 9.6, maxl=4)
    g.foot("Teknik sulam eyeliner")


def p11(g):
    g.bg(PAPER); g.title("Sebelum dan sesudah"); g.t(M, 138, "Sulam alis", D, 24, VIOLET)
    pair(g, "11A-", M, 152, 511, 188, "Natural Soft Brow", "brow")
    for i, n in enumerate(["Shading", "Shading Ombre", "Hairstroke 6D Mix", "Hairstroke 9D"]):
        c, r = i % 2, i // 2; pair(g, f"11{'BCDE'[i]}-", M + c * 264, 376 + r * 152, 247, 118, n, "onlybrow")
    pair(g, "11F-", M, 680, 511, 92, "Hapus sulam lama dengan laser, lalu Hairstroke 9D", "onlybrow", ("Sebelum hapus", "Setelah laser", "Setelah sulam"))
    g.t(553, 138, "Hasil dapat berbeda pada setiap orang.", R, 8.8, SOFT, "end"); g.foot("Sebelum dan sesudah")


def p12(g):
    g.bg(PAPER); g.title("Sebelum dan sesudah"); g.t(M, 138, "Sulam bibir", D, 24, VIOLET)
    for i, n in enumerate(["Collagen Lip", "Nano Lip", "Lipstick Effect", "Sexy Lip"]):
        c, r = i % 2, i // 2; pair(g, f"12{'ABCD'[i]}-", M + c * 264, 152 + r * 148, 247, 114, n, "lips")
    pair(g, "12E-", M, 448, 511, 122, "Dark Lip Treatment, lalu Nano Lip", "lips", ("Sebelum", "Setelah perawatan", "Setelah sulam"))
    g.t(M, 630, "Sulam eyeliner", D, 24, VIOLET)
    for i, n in enumerate(["Open Eyelids", "Wing Eyeliner"]): pair(g, f"12{'FG'[i]}-", M + i * 264, 644, 247, 122, n, "eye")
    g.t(553, 138, "Hasil dapat berbeda pada setiap orang.", R, 8.8, SOFT, "end"); g.foot("Sebelum dan sesudah")


CATATAN = "Tanda – berarti tidak termasuk dalam paket. Grand Master dapat dipilih dengan tambahan 1.999.000. Pilihan tinta lain ada di halaman 16."


def p13(g):
    g.bg(MIST); g.title("Harga sulam alis"); g.t(M, 116, "Semua harga dalam Rupiah (IDR).", R, 10, SOFT)
    y = table(g, M, 134, 511, ALIS, [232, 328, 394, 474], "Laser", 36)
    h = 154; g.g("BANG-VIP-Signature"); g.rect(M, y, 511, h, INK, 8)
    g.t(M + 18, y + 46, "VIP Signature", D, 34, GOLD); g.t(M + 18, y + 88, VIP, B, 27, WHITE); g.t(M + 18, y + 110, "Termasuk gratis sulam bibir", B, 10.5, GOLD)
    for i, (a, b) in enumerate([("Retouch", "2 kali"), ("Laser", INF), ("Revisi gratis", "1 tahun"), ("Tinta", "Korea Ink"), ("Pengerjaan", "Grand Master")]):
        ly = y + 30 + i * 25; g.t(314, ly, a, R, 10, "#D9C6F1"); g.t(535, ly, b, B, 10, WHITE, "end")
        if i < 4: g.line(314, ly + 9, 535, ly + 9, "#6A48A0")
    g.end(); g.p(M, y + h + 22, 511, CATATAN, R, 8.8, 12.5); g.foot("Daftar harga")


def p14(g):
    g.bg(MIST); g.title("Harga bibir dan eyeliner"); g.t(M, 116, "Semua harga dalam Rupiah (IDR).", R, 10, SOFT)
    g.t(M, 160, "Sulam bibir", D, 24, VIOLET); cols = [190, 288, 356, 472]
    y = table(g, M, 174, 511, BIBIR, cols, "Dark Lip Treatment", 34)
    g.slot("14A", M, y + 4, 251, 138, "Hasil sulam bibir", "lips"); g.slot("14B", M + 260, y + 4, 251, 138, "Hasil sulam eyeliner", "eye")
    y += 186; g.t(M, y, "Sulam eyeliner", D, 24, VIOLET); y = table(g, M, y + 14, 511, EYE, cols, "Laser", 34)
    g.p(M, y + 10, 511, CATATAN, R, 8.8, 12.5); g.foot("Daftar harga")


def p15(g):
    g.bg(MIST); g.title("Harga kombo"); g.p(M, 116, 300, "Ambil dua layanan sekaligus dengan satu harga khusus. Semua harga dalam Rupiah (IDR).", R, 10, 14.5)
    g.rect(383, 52, 170, 76, GOLD, 8); g.t(399, 75, "Hemat hingga", R, 10); g.t(399, 100, "4.999.000", B, 22); g.t(399, 117, "untuk Kombo VIP ×2", R, 9)
    y = 152; rh, hh = 32, 28
    for name, tier, rows in KOMBO:
        h = hh + rh * len(rows); g.g("KOMBO-" + name.upper().replace(" & ", "-").replace(" ", "-"))
        c, rule = panel(g, M, y, 511, h, hh, tier)
        g.add(f'<path fill="{GOLD_L}" d="M428 {y + hh}H552.6V{n2(y + h - 8)}a7.6 7.6 0 0 1 -7.6 7.6H428Z"/>')
        g.t(M + 12, y + 18, "Kombo " + name, B, 10.5, c); g.t(404, y + 18, "Harga eceran", R, 8.5, c, "end"); g.t(541, y + 18, "Harga kombo", B, 8.5, c, "end")
        for i, (n, x2, a, b) in enumerate(rows):
            ry = y + hh + i * rh; by = ry + 20
            if i: g.line(M + 12, ry, 541, ry, rule)
            w = g.t(M + 12, by, n, B, 10)
            if x2: g.chip(M + 12 + w + 8, by - .5, x2, GOLD, INK, 7.5)
            aw = g.t(404, by, a, R, 10, "#75618F", "end")
            if a != b: g.line(402 - aw, by - 3.4, 406, by - 3.4, "#75618F", .8)   # chỉ gạch giá lẻ khi combo rẻ hơn
            g.t(541, by, b, B, 12.5, INK, "end")
        g.end(); y += h + 15
    g.slot("15A", M, y + 2, 511, 786 - y - 2, "Banner pelanggan kombo alis dan bibir", ""); g.foot("Daftar harga")


def p16(g):
    g.bg(PAPER); g.title("Layanan ekstra"); g.t(M, 116, "Semua harga dalam Rupiah (IDR).", R, 10, SOFT); w = 247; x2 = 306
    g.slot("16A", M, 136, w, 166, "Alat dan proses laser", "tool"); y = lst(g, M, 336, w, "Laser alis", [("Laser Removal", "Satu sesi", "999.000"), ("Laser Removal", "Perawatan lengkap", "3.999.000")])
    g.p(M, y + 10, w, "Laser memecah pigmen lama menjadi partikel kecil, yang lalu dikeluarkan tubuh secara alami.", R, 9.2, 13.2)
    g.slot("16B", M, 494, w, 160, "Proses perawatan bibir", "lips"); lst(g, M, 688, w, "Perawatan bibir", [("Dark Lip Treatment", "Mencerahkan bibir gelap", "999.000"), ("Lip Spray Removal", "Hapus sulam bibir dengan plasma", "1.999.000")])
    y = lst(g, x2, 154, w, "Pilihan tinta", [(a, f"Retouch gratis selama {c}", b) for a, b, c, _ in TINTA])
    y = lst(g, x2, y + 42, w, "Pilihan Master", [("Grand Master", "Biaya tambahan", "1.999.000")])
    y = lst(g, x2, y + 42, w, "Produk perawatan", [("Stem Cell Serum", "Untuk alis", "499.000"), ("Collagen Stem Cell", "Untuk bibir, siang dan malam", "499.000")])
    g.slot("16C", x2, y + 12, w, 780 - y - 12, "Serum dan collagen Lavian", ""); g.foot("Layanan ekstra")


def p17(g):
    g.bg(PAPER); g.title("Perbandingan paket"); g.p(M, 118, 430, "Setiap koleksi berbeda pada teknik, jatah retouch, sesi laser, dan siapa yang mengerjakannya.", R, 10.5, 15)
    g.t(M, 176, "Sulam alis", D, 24, VIOLET); lw = 59; cw = (511 - lw) / 4; y = 190
    cols = [("Basic", ["2.999.000 – 5.999.000", "Shading, 6D Classic, Shading Ombre", "1 kali", "1–2 kali", "–", "Vietnam Ink", "–"]), ("Standard", ["6.999.000 – 11.999.000", "6D Mix, 9D, Micro Hairstroke", "1 kali", "3 kali atau tanpa batas", "Master", "Vietnam Ink", "–"]),
            ("Premium", ["14.999.000 – 16.999.000", "9D + Shading, Natural Soft Brow", "1–2 kali", INF, "Master atau Grand Master", "Vietnam Ink", "–"]), ("VIP", ["22.999.000", "Hairstroke, shading, dan ombre", "2 kali, revisi gratis 1 tahun", INF, "Grand Master", "Korea Ink", "Sulam bibir gratis"])]
    hs = [30, 38, 34, 34, 34, 26, 30]; th = sum(hs) + 30
    g.g("SO-SANH-ALIS"); g.rect(M + lw + 3 * cw, y - 6, cw, th + 12, INK, 8)
    for i, (n, v) in enumerate(cols):
        x = M + lw + i * cw; f, c = TIER[i]; yy = y + 30
        if i < 3: g.rect(x + 2, y, cw - 4, 26, f, 6)
        g.t(x + cw / 2, y + 17.5, n, B, 11, c, "middle")
        for j, tx in enumerate(v):
            fo, sz = (B, 8.9) if j == 0 else (R, 9); ls = wrap(tx, fo, sz, cw - (8 if j == 0 else 16)); ty = yy + hs[j] / 2 + 3.2 - (len(ls) - 1) * 6
            col = (GOLD if j in (0, 6) else WHITE) if i == 3 else INK if j == 0 else SOFT
            for k, l in enumerate(ls): g.t(x + cw / 2, ty + k * 12, l, fo, sz, col, "middle")
            yy += hs[j]
    yy = y + 30
    for j, n in enumerate(["Harga", "Teknik", "Retouch", "Laser", "Master", "Tinta", "Bonus"]):
        g.t(M, yy + hs[j] / 2 + 3.2, n, B, 9.2); yy += hs[j]
        if j < 6: g.line(M, yy, M + lw + 3 * cw - 4, yy)
    g.end(); y += th + 42
    g.t(M, y, "Sulam bibir", D, 24, VIOLET); y += 14; g.g("SO-SANH-BIBIR"); cx = [M + 78, M + 224, M + 288, M + 402]
    for x, n in zip(cx, ["Harga dan teknik", "Retouch", "Dark Lip Treatment", "Master"]): g.t(x, y + 10, n, B, 9.2)
    for i, (n, t, pr, tk, r, d, m) in enumerate([("Standard", 1, "5.999.000 – 10.999.000", "Collagen, Nano, Ombre", "1 kali", "Tanpa batas*", "Master*"), ("Premium", 2, "12.999.000 – 19.999.000", "Lipstick Effect, Sexy Lip", "2 kali", INF, "Master / Grand Master")]):
        ry = y + 18 + i * 36; g.line(M, ry, 553, ry); g.chip(M, ry + 22, n, *TIER[t], size=8.5); g.t(cx[0], ry + 16, pr, B, 9.5); g.t(cx[0], ry + 28, tk, R, 8.8, SOFT)
        for x, v in zip(cx[1:], (r, d, m)): g.t(x, ry + 21, v, R, 9.2, SOFT)
    g.t(M, y + 106, "* Tidak termasuk untuk Collagen Lip.", R, 8.4, SOFT); g.end()
    y = 634; g.rect(-BL, y, W + 2 * BL, H - y + BL, LILAC); g.t(M, y + 44, "Mulai dari hasil yang Anda inginkan", D, 26)
    for i, (a, b) in enumerate([("Rapi seperti memakai bedak alis", "Shading atau Shading Ombre"), ("Natural, helai demi helai", "Hairstroke 6D, 9D, atau Micro"), ("Natural tetapi tetap tegas", "9D + Shading atau Natural Soft Brow"), ("Alis dan bibir sekaligus", "VIP Signature atau paket kombo")]):
        ly = y + 72 + i * 24; g.t(M, ly, a, R, 10); g.t(300, ly, b, B, 10, INK)
        if i < 3: g.line(M, ly + 8.5, 553, ly + 8.5, "#CDB5EC")
    g.foot("Perbandingan paket")


def p18(g):
    g.bg(PAPER); g.title("Master kami"); g.slot("18A", -BL, 120, 296 + BL, 356, "Potret Grand Master", "face", 0, 1); x = 320; w = 233
    g.chip(x, 133, "Grand Master", INK, GOLD, 8.5); g.t(x, 172, "[Nama Grand Master]", D, 24)
    for i, (a, b) in enumerate([("Pengalaman", "[..] tahun"), ("Spesialisasi", "[teknik andalan]"), ("Pelatihan", "[sertifikat, lembaga]"), ("Klien ditangani", "[jumlah]")]):
        ly = 202 + i * 25; g.t(x, ly, a, R, 10, SOFT); g.t(553, ly, b, B, 10, INK, "end"); g.line(x, ly + 8.5, 553, ly + 8.5)
    yy = pt(g, x, 312, w, "Dikerjakan oleh Grand Master", "Natural Soft Brow, VIP Signature, Sexy Lip, dan Wing Eyeliner.", 10)
    pt(g, x, yy + 6, w, "Untuk layanan lain", "Anda dapat memilih Grand Master dengan tambahan 1.999.000.", 10)
    g.slot("18B", x, 406, w, 70, "Grand Master saat bekerja", "tool", 6)
    g.t(M, 522, "Tim Master", D, 27); cw = (511 - 2 * 16) / 3
    for i in range(3):
        x = M + i * (cw + 16); g.slot(f"18{'CDE'[i]}", x, 540, cw, 168, f"Potret Master {i + 1}", "face")
        g.t(x, 730, "[Nama Master]", B, 11.5); g.t(x, 746, "[..] tahun pengalaman", R, 9.5, SOFT); g.t(x, 760, "Spesialisasi: [teknik]", R, 9.5, SOFT)
    g.foot("Master kami")


def p19(g):
    g.bg(PAPER); g.title("Kebijakan dan komitmen")
    g.t(M, 144, "Masa retouch gratis", D, 26, VIOLET); g.p(M, 163, 440, "Jumlah retouch mengikuti paket Anda. Lama masa gratisnya mengikuti tinta yang dipilih.", R, 10, 14.5)
    cw = (511 - 2 * 14) / 3
    for i, (n, _, masa, bi) in enumerate(TINTA):
        x = M + i * (cw + 14); y = 182; f, c = TIER[i]
        g.g("TINTA-" + n.replace(" ", "-")); g.rect(x, y, cw, 148, f, 8); g.t(x + 14, y + 25, n, B, 11, c); g.t(x + 14, y + 70, masa, D, 36, c)
        g.t(x + 14, y + 89, "retouch gratis", R, 9.5, c); g.line(x + 14, y + 102, x + cw - 14, y + 102, c, .5); g.t(x + 14, y + 118, "Biaya setelah masa gratis (IDR)", R, 8.8, c); g.t(x + 14, y + 135, bi, B, 12, c); g.end()
    g.rect(M, 344, 511, 66, INK, 8); g.t(M + 18, 384, "VIP Signature", D, 26, GOLD); g.p(M + 190, 373, 304, "Dua kali retouch dan revisi gratis selama 1 tahun, dikerjakan oleh Grand Master dengan Korea Ink.", R, 10, 14.5, WHITE, maxl=2)
    g.t(M, 462, "Komitmen kami", D, 26, VIOLET)
    for i, (a, b) in enumerate([("Desain disetujui dulu", "Sulam baru dimulai setelah Anda menyetujui bentuk dan warnanya."), ("Harga jelas di awal", "Total biaya dikonfirmasi sebelum pengerjaan dimulai."), ("Jarum baru untuk setiap klien", "Jarum dibuka di depan Anda dan hanya dipakai satu kali."), ("Didampingi sampai pulih", "Tim kami siap menjawab pertanyaan Anda selama masa pemulihan.")]):
        c, r = i % 2, i // 2; x = M + c * 264; y = 486 + r * 72; g.line(x, y - 6, x + 247, y - 6, "#CDB5EC"); g.t(x, y + 13, a, B, 11); g.p(x, y + 29, 240, b, R, 9.6, 13.6, maxl=2)
    g.slot("19A", -BL, 636, W + 2 * BL, 160, "Konsultasi atau persiapan alat steril", "", 0); g.foot("Kebijakan dan komitmen")


def p20(g):
    g.bg(INK); g.strokes(62, 196, 471, 196, 120, 21, "#7A52B3", "#B493E0", 2.7)
    g.logo(W / 2 - 80, 84, 160, WHITE, GOLD)
    g.t(W / 2, 492, "Mulai dari konsultasi", D, 48, WHITE, "middle"); g.p(W / 2, 520, 360, "Ceritakan hasil yang Anda inginkan. Kami bantu pilih teknik yang sesuai dengan wajah Anda.", R, 11.5, 17, "#E4D3F8", "middle")
    g.g("QR-WHATSAPP"); g.rect(W / 2 - 52, 570, 104, 104, WHITE, 8); g.t(W / 2, 619, "QR", B, 12, INK, "middle"); g.t(W / 2, 633, "WhatsApp", R, 9, INK, "middle"); g.end()
    g.t(W / 2 - 12, 702, "WhatsApp [nomor]", B, 10.5, GOLD, "end"); g.t(W / 2 + 12, 702, "Instagram [@akun]", B, 10.5, GOLD); g.t(W / 2, 720, "Buka [hari], [jam]", R, 10, "#E4D3F8", "middle")
    for i, l in enumerate(ALAMAT): g.t(W / 2, 760 + i * 15, l, R, 10, "#E4D3F8", "middle")


PAGES = [(p01, "sampul"), (p02, "tentang-lavian"), (p03, "layanan-kami"), (p04, "teknik-alis"), (p05, "shading"), (p06, "hairstroke"), (p07, "kombinasi-vip"), (p08, "teknik-bibir"), (p09, "pilihan-bibir"), (p10, "eyeliner"),
         (p11, "before-after-alis"), (p12, "before-after-bibir-eyeliner"), (p13, "harga-alis"), (p14, "harga-bibir-eyeliner"), (p15, "harga-kombo"), (p16, "layanan-ekstra"), (p17, "perbandingan-paket"), (p18, "master"), (p19, "kebijakan"), (p20, "sampul-belakang")]


def gop(pages, cols=5, gap=60):
    """Ghép mọi trang lên 1 SVG: mỗi trang là nhóm TRANG-xx, xếp lưới cols cột."""
    cw, ch = W + gap, H + gap; rows = -(-len(pages) // cols); tw, th = cols * cw, rows * ch; out = []
    for i, g in enumerate(pages):
        # id lặp giữa các trang (LOGO, CHAN-TRANG...) được gắn thêm số trang
        body = "\n".join(g.o)
        for d in ("LOGO", "CHAN-TRANG", "SOI-HAIRSTROKE", "BANG-Koleksi-Standard", "BANG-Koleksi-Premium"): body = body.replace(f'id="{d}"', f'id="{d}-{g.no:02d}"')
        out.append(f'<g id="TRANG-{g.no:02d}-{g.name}" transform="translate({n2(gap / 2 + i % cols * cw)} {n2(gap / 2 + i // cols * ch)})">\n{body}\n</g>')
    (HERE / "catalogue-lavian-20-trang.svg").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="{n2(tw)}" height="{n2(th)}" viewBox="0 0 {n2(tw)} {n2(th)}">\n<title>Lavian - Katalog 20 halaman</title>\n<rect id="NEN" width="{n2(tw)}" height="{n2(th)}" fill="#CFC8DA"/>\n'
        + "\n".join(out) + "\n</svg>\n", encoding="utf8")


def main():
    slots = []; live = []
    for folder, outline in (("svg", False), ("svg-outline", True)):
        (HERE / folder).mkdir(exist_ok=True)
        for i, (fn, nm) in enumerate(PAGES, 1):
            g = Page(i, nm, outline); fn(g)
            (HERE / folder / f"{i:02d}-{nm}.svg").write_text(g.svg(), encoding="utf8")
            if not outline: live.append(g)
            if outline:
                slots += g.slots
                for w in g.warn: print(f"! trang {i}: {w}")
    gop(live)
    codes = [s[0] for s in slots]; assert len(codes) == len(set(codes)), "trùng mã ảnh"
    print(f"{len(PAGES)} trang, {len(slots)} khung ảnh")
    # utf-8-sig để Excel đọc đúng dấu
    (HERE / "danh-sach-anh.csv").write_text("Mã ảnh,Trang,Nội dung ảnh,Rộng (mm),Cao (mm)\n" + "".join(f'{c},{p},"{d}",{w},{h}\n' for c, p, d, w, h in slots), encoding="utf-8-sig")
    if "--pdf" in sys.argv:
        from playwright.sync_api import sync_playwright
        body = "".join(f'<div>{(HERE / "svg-outline" / f"{i:02d}-{nm}.svg").read_text(encoding="utf8").split("?>", 1)[1]}</div>' for i, (_, nm) in enumerate(PAGES, 1))
        with sync_playwright() as p:
            b = p.chromium.launch(channel="msedge"); pg = b.new_page()
            pg.set_content("<style>@page{size:210mm 297mm;margin:0}body{margin:0}div{width:210mm;height:297mm;overflow:hidden;break-after:page}div:last-child{break-after:auto}svg{display:block}</style>" + body)
            pg.pdf(path=str(HERE / "catalogue-lavian.pdf"), prefer_css_page_size=True, print_background=True); b.close()


if __name__ == "__main__":
    main()
