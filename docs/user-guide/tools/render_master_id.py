# Video Master (ID, giao diện Bahasa Indonesia) — dọc 1080×1920: khung điện thoại (bản quay 472×1020 trong iframe 390×844) ở giữa, chương trên, phụ đề dưới.
# Cắt theo pairs.json (match_pairs.py), giọng đọc tts/*.mp3 (edge-tts id-ID-GadisNeural, tts_master_id.py), thẻ mở / kết.
import json, subprocess, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FPS = 25
OUT = sys.argv[1] if len(sys.argv) > 1 else "master.id.mp4"
nar = json.load(open("narration_master_id.json", encoding="utf-8"))
dur = json.load(open("durations.json"))
pairs = json.load(open("pairs.json"))
assert len(pairs) == len(nar) and all(m["k"] == "M" and c["k"] == "C" for m, c in pairs)
spans = [(int(round(m["end"] * FPS)) + 2, int(round(c["t"] * FPS)) - 1) for m, c in pairs]

VW, VH = 1080, 1920
RW, RH = 472, 1020                     # bản quay
SW, SH = 676, 1460                     # màn hình trong video
SX, SY = (VW - SW) // 2, 225
RAD, BEZ = 44, 14
F = lambda name, size: ImageFont.truetype(f"C:/Windows/Fonts/{name}", size)

def gradient():
    top, bot = np.array([46, 34, 104]), np.array([22, 17, 44])
    t = np.linspace(0, 1, VH)[:, None]
    g = (top[None, :] * (1 - t) + bot[None, :] * t).astype(np.uint8)
    return np.repeat(g[:, None, :], VW, axis=1)

# nền + khung máy (bóng đổ + viền)
bg_im = Image.fromarray(gradient())
sh = Image.new("L", (VW, VH), 0)
ImageDraw.Draw(sh).rounded_rectangle([SX - BEZ, SY - BEZ + 18, SX + SW + BEZ, SY + SH + BEZ + 18], RAD + BEZ, fill=150)
sh = sh.filter(ImageFilter.GaussianBlur(28))
bg_im = Image.composite(Image.new("RGB", (VW, VH), (6, 4, 16)), bg_im, sh)
d = ImageDraw.Draw(bg_im)
d.rounded_rectangle([SX - BEZ, SY - BEZ, SX + SW + BEZ, SY + SH + BEZ], RAD + BEZ, fill=(14, 11, 30), outline=(92, 78, 170), width=2)
BG = np.array(bg_im).astype(np.float32)
mask = Image.new("L", (SW, SH), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, SW - 1, SH - 1], RAD, fill=255)
M = (np.array(mask.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255.0)[..., None]
REGION = BG[SY:SY + SH, SX:SX + SW]

def card(lines):
    im = Image.fromarray(gradient()); d = ImageDraw.Draw(im)
    y = VH // 2 - sum(int(s * 1.5) for _, s, _ in lines) // 2
    for text, size, font in lines:
        f = F(font, size)
        for ln in text.split("\n"):
            w = d.textlength(ln, font=f); d.text(((VW - w) / 2, y), ln, font=f, fill=(255, 255, 255)); y += int(size * 1.35)
        y += int(size * 0.25)
    return np.array(im)

intro = card([("LAVIAN CRM", 54, "segoeuib.ttf"), ("Panduan\nMaster", 118, "segoeuib.ttf"),
              ("Ambil tour · Foto sebelum / sesudah\nCatatan · Tambah layanan", 46, "segoeui.ttf"), ("Dipakai di ponsel", 38, "segoeui.ttf")])
outro = card([("Kamu sudah siap!", 96, "segoeuib.ttf"),
              ("Panduan lengkap: menu Dokumen di CRM\nButuh bantuan? Hubungi Admin", 42, "segoeui.ttf")])

INTRO, OUTRO, LEAD = 3.5, 4.0, 0.30
starts, t = [], INTRO
for a, b in spans:
    starts.append(t); t += (b - a) / FPS
TOTAL = t + OUTRO

def ts(x):
    h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f"{h}:{m:02d}:{s:05.2f}"
def chunks(text, maxlen=62):
    parts = re.split(r"(?<=[.,:;!?])\s+", text); out, cur = [], ""
    for p in parts:
        if cur and len(cur) + 1 + len(p) > maxlen: out.append(cur); cur = p
        else: cur = (cur + " " + p).strip()
    if cur: out.append(cur)
    fin = []
    for c in out:
        while len(c) > maxlen:
            cut = c.rfind(" ", 0, maxlen); fin.append(c[:cut]); c = c[cut + 1:]
        fin.append(c)
    return fin
ev = []
for s, st in zip(nar, starts):
    d_ = dur[s["id"]]; cs = chunks(s["text"]); tot = sum(len(c) for c in cs); t0 = st + LEAD
    for c in cs:
        t1 = t0 + d_ * len(c) / tot
        ev.append(f"Dialogue: 0,{ts(t0)},{ts(t1 - 0.02)},Sub,,0,0,0,,{c}"); t0 = t1
chap = []
for s, st, (a, b) in zip(nar, starts, spans):
    end = st + (b - a) / FPS
    if chap and chap[-1][0] == s["chapter"]: chap[-1][2] = end
    else: chap.append([s["chapter"], st, end])
for name, a, b in chap:
    ev.append(f"Dialogue: 1,{ts(a)},{ts(b)},Chap,,0,0,0,,{name}")
    ev.append(f"Dialogue: 1,{ts(a)},{ts(b)},Brand,,0,0,0,,LAVIAN CRM · Panduan Master")
ass = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Segoe UI Semibold,44,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,2,70,70,52,1
Style: Chap,Segoe UI,58,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,8,40,40,92,1
Style: Brand,Segoe UI,30,&H00FFC9D9,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,2,0,1,0,0,8,40,40,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(ev) + "\n"
open("subs.ass", "w", encoding="utf-8").write(ass)
srt, k = [], 1
for line in ev:
    if ",Sub," in line:
        p = line.split(",", 9); conv = lambda x: "0" + x.replace(".", ",") + "0"
        srt.append(f"{k}\n{conv(p[1])} --> {conv(p[2])}\n{p[9]}\n"); k += 1
open(OUT.replace(".mp4", ".srt"), "w", encoding="utf-8").write("\n".join(srt))
# Chương cho mô tả / tài liệu
json.dump([[name, round(a, 1)] for name, a, _ in chap], open("chapters.json", "w", encoding="utf-8"), ensure_ascii=False)

ain, filt = [], []
for i, (s, st) in enumerate(zip(nar, starts)):
    ain += ["-i", f"tts/{s['id']}.mp3"]; ms = int((st + LEAD) * 1000)
    filt.append(f"[{i+1}:a]aresample=48000,adelay={ms}|{ms}[a{i}]")
filt.append("".join(f"[a{i}]" for i in range(len(nar))) + f"amix=inputs={len(nar)}:normalize=0,apad,atrim=0:{TOTAL:.2f},loudnorm=I=-16:TP=-1.5[aout]")
enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{VW}x{VH}", "-r", str(FPS), "-i", "-", *ain,
                        "-filter_complex", "[0:v]ass=subs.ass[vout];" + ";".join(filt), "-map", "[vout]", "-map", "[aout]",
                        "-c:v", "libx264", "-preset", "medium", "-threads", "2", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
                        "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
w = lambda fr: enc.stdin.write(np.ascontiguousarray(fr).tobytes())
for _ in range(int(INTRO * FPS)): w(intro)
dec = subprocess.Popen(["ffmpeg", "-v", "error", "-threads", "2", "-i", "raw.ts", "-vf", f"fps={FPS},scale={SW}:{SH}:flags=lanczos", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
fs = SW * SH * 3; n = 0; si = 0
out = BG.astype(np.uint8)
while si < len(spans):
    b = dec.stdout.read(fs)
    if len(b) < fs: break
    a0, b0 = spans[si]
    if a0 <= n < b0:
        f = np.frombuffer(b, np.uint8).reshape(SH, SW, 3).astype(np.float32)
        out[SY:SY + SH, SX:SX + SW] = (f * M + REGION * (1 - M)).astype(np.uint8)
        w(out)
    n += 1
    if n >= b0: si += 1
dec.kill()
for _ in range(int(OUTRO * FPS)): w(outro)
enc.stdin.close(); enc.wait()
print("done", OUT, round(TOTAL, 1), "s")
