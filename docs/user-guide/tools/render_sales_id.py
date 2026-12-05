# Video Sales (ID) quay thẳng theo thời lượng lời đọc ID. Dựng: cắt theo pairs.json (match_pairs.py), khử viền cam, che pill, thêm thẻ mở/kết, phụ đề, tiêu đề chương, giọng đọc.
import json, subprocess, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FPS = 25
OUT = sys.argv[1] if len(sys.argv) > 1 else "sales.id.mp4"
nar = json.load(open("narration_sales_id.json", encoding="utf-8"))
dur = json.load(open("durations.json"))
g = np.load("glowmap2.npz"); A = g["A"][..., None]; X0, X1, Y0, Y1 = [int(v) for v in g["box"]]  # calib2.py
CW, CH = X1 - X0, Y1 - Y0
INV = (1.0 / (1.0 - A)).astype(np.float32); AC = g["AC"].astype(np.float32)
PILL = (1118, 1424, 0, 56)  # x0,x1,y0,y1 in crop coords

pairs = json.load(open("pairs.json"))
assert len(pairs) == len(nar) and all(m["k"] == "M" and c["k"] == "C" for m, c in pairs)
spans = [(int(round(m["end"] * FPS)) + 2, int(round(c["t"] * FPS)) - 1) for m, c in pairs]  # frame ranges [a,b)

INTRO, OUTRO = 4.0, 4.0
F = lambda name, size: ImageFont.truetype(f"C:/Windows/Fonts/{name}", size)

def card(lines):
    im = Image.new("RGB", (CW, CH))
    top, bot = np.array([104, 79, 212]), np.array([38, 28, 84])
    grad = (top[None, :] * (1 - np.linspace(0, 1, CH)[:, None]) + bot[None, :] * np.linspace(0, 1, CH)[:, None]).astype(np.uint8)
    im = Image.fromarray(np.repeat(grad[:, None, :], CW, axis=1))
    d = ImageDraw.Draw(im)
    y = CH // 2 - sum(s for _, s, _ in lines) // 2 - 40
    for text, size, font in lines:
        f = F(font, size); w = d.textlength(text, font=f)
        d.text(((CW - w) / 2, y), text, font=f, fill=(255, 255, 255)); y += int(size * 1.45)
    return np.array(im)

intro = card([("LAVIAN CRM", 64, "segoeuib.ttf"), ("Panduan Pengguna Sales", 112, "segoeuib.ttf"), ("Pelanggan datang · Kartu perawatan · Pembayaran · Tur", 46, "segoeui.ttf")])
outro = card([("Kamu sudah siap!", 110, "segoeuib.ttf"), ("Panduan lengkap: LAVIAN CRM – Sales Guide (PDF) · Ada pertanyaan? Hubungi Admin", 44, "segoeui.ttf")])

# ---- timeline ----
starts, t = [], INTRO
for a, b in spans:
    starts.append(t); t += (b - a) / FPS
TOTAL = t + OUTRO
LEAD = 0.30

# ---- subtitles (ASS) ----
def ts(x):
    h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f"{h}:{m:02d}:{s:05.2f}"
def chunks(text, maxlen=78):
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
ev_lines = []
for s, st in zip(nar, starts):
    d = dur[s["id"]]; cs = chunks(s["text"]); tot = sum(len(c) for c in cs); t0 = st + LEAD
    for c in cs:
        t1 = t0 + d * len(c) / tot
        ev_lines.append(f"Dialogue: 0,{ts(t0)},{ts(t1 - 0.02)},Sub,,0,0,0,,{c}")
        t0 = t1
# chapter titles (top bar)
chap = []
for s, st, (a, b) in zip(nar, starts, spans):
    end = st + (b - a) / FPS
    if chap and chap[-1][0] == s["chapter"]: chap[-1][2] = end
    else: chap.append([s["chapter"], st, end])
for name, a, b in chap:
    ev_lines.append(f"Dialogue: 1,{ts(a)},{ts(b)},Chap,,0,0,0,,{name}")
    ev_lines.append(f"Dialogue: 1,{ts(a)},{ts(b)},Brand,,0,0,0,,LAVIAN CRM · Panduan Sales")
ass = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Segoe UI,40,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,2,60,60,32,1
Style: Chap,Segoe UI Semibold,30,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,7,36,36,13,1
Style: Brand,Segoe UI,24,&H00D9C9FF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,9,36,36,17,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(ev_lines) + "\n"
open("subs.ass", "w", encoding="utf-8").write(ass)
# plain SRT too
srt, k = [], 1
for line in ev_lines:
    if ",Sub," in line:
        p = line.split(",", 9); a, b = p[1], p[2]
        conv = lambda x: "0" + x.replace(".", ",") + "0" if len(x.split(":")[0]) == 1 else x
        srt.append(f"{k}\n{conv(a)} --> {conv(b)}\n{p[9]}\n"); k += 1
open(OUT.replace(".mp4", ".srt"), "w", encoding="utf-8").write("\n".join(srt))

# ---- audio inputs ----
ain, filt = [], []
for i, (s, st) in enumerate(zip(nar, starts)):
    ain += ["-i", f"tts/{s['id']}.mp3"]
    ms = int((st + LEAD) * 1000)
    filt.append(f"[{i+1}:a]aresample=48000,adelay={ms}|{ms}[a{i}]")
filt.append("".join(f"[a{i}]" for i in range(len(nar))) + f"amix=inputs={len(nar)}:normalize=0,apad,atrim=0:{TOTAL:.2f},loudnorm=I=-16:TP=-1.5[aout]")
vf = "[0:v]scale=1920:-2:flags=lanczos,pad=1920:1080:0:60:color=0x1E1838,ass=subs.ass[vout]"
enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{CW}x{CH}", "-r", str(FPS), "-i", "-", *ain,
                        "-filter_complex", vf + ";" + ";".join(filt), "-map", "[vout]", "-map", "[aout]",
                        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
                        "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
w = lambda fr: enc.stdin.write(np.ascontiguousarray(fr).tobytes())
for _ in range(int(INTRO * FPS)): w(intro)
dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", "raw.ts", "-vf", f"fps={FPS},crop={CW}:{CH}:{X0}:{Y0}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
fs = CW * CH * 3; n = 0; si = 0
while si < len(spans):
    b = dec.stdout.read(fs)
    if len(b) < fs: break
    a0, b0 = spans[si]
    if a0 <= n < b0:
        f = np.frombuffer(b, np.uint8).reshape(CH, CW, 3).astype(np.float32)
        f = np.clip((f - AC) * INV, 0, 255).astype(np.uint8)
        x0, x1, y0, y1 = PILL
        f[y0:y1, x0:x1] = f[y0:y1, x0 - 6:x0 - 5]  # fill pill with header colour of that row
        w(f)
    n += 1
    if n >= b0: si += 1
dec.kill()
for _ in range(int(OUTRO * FPS)): w(outro)
enc.stdin.close(); enc.wait()
print("done", OUT, round(TOTAL, 1), "s")
