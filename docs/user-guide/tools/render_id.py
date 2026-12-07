# Bản tiếng Indonesia: lấy phần hình (đã khử viền) từ video EN, kéo giãn từng đoạn cho vừa lời đọc ID,
# thay thẻ mở/kết, tiêu đề chương, phụ đề và giọng đọc.
import json, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FPS, LEAD, TAIL = 25, 0.30, 0.40
EN, OUT = "telesales.mp4", sys.argv[1] if len(sys.argv) > 1 else "telesales.id.mp4"
ev = json.load(open("flashes.json"))
nar = json.load(open("narration_id.json", encoding="utf-8"))
dur = json.load(open("durations_id.json"))
spans = [(int(round(ev[i]["end"] * FPS)) + 2, int(round(ev[i + 1]["t"] * FPS)) - 1) for i in range(0, len(ev), 2)]
L = [(b - a) / FPS for a, b in spans]
EN_INTRO = 4.0
en_start, t = [], EN_INTRO
for x in L: en_start.append(t); t += x
VW, VH = 1920, 912
INTRO, OUTRO = 4.0, 4.0

# ---- cards ----
F = lambda name, size: ImageFont.truetype(f"C:/Windows/Fonts/{name}", size)
def card(lines, path):
    top, bot = np.array([104, 79, 212]), np.array([38, 28, 84]); k = np.linspace(0, 1, VH)[:, None]
    im = Image.fromarray(np.repeat((top * (1 - k) + bot * k).astype(np.uint8)[:, None, :], VW, axis=1))
    d = ImageDraw.Draw(im); y = VH // 2 - sum(s for _, s, _ in lines) // 2 - 30
    for text, size, font in lines:
        f = F(font, size); w = d.textlength(text, font=f)
        d.text(((VW - w) / 2, y), text, font=f, fill=(255, 255, 255)); y += int(size * 1.45)
    im.save(path)
card([("LAVIAN CRM", 48, "segoeuib.ttf"), ("Panduan Pengguna Telesales", 84, "segoeuib.ttf"), ("Lead · Follow-up · Booking · Customer care", 34, "segoeui.ttf")], "card_id_in.png")
card([("Kamu sudah siap!", 84, "segoeuib.ttf"), ("Panduan lengkap: LAVIAN CRM – Telesales User Guide (PDF)", 32, "segoeui.ttf")], "card_id_out.png")

# ---- new timeline: stretch each segment so narration fits ----
fac = [max(1.0, (dur[s["id"]] + LEAD + TAIL) / l) for s, l in zip(nar, L)]
newL = [l * f for l, f in zip(L, fac)]
starts, t = [], INTRO
for x in newL: starts.append(t); t += x
TOTAL = t + OUTRO

# ---- ASS ----
def ts(x): return f"{int(x//3600)}:{int(x%3600//60):02d}:{x%60:05.2f}"
def chunks(text, maxlen=80):
    parts = re.split(r"(?<=[.,:;!?])\s+", text); out, cur = [], ""
    for p in parts:
        if cur and len(cur) + 1 + len(p) > maxlen: out.append(cur); cur = p
        else: cur = (cur + " " + p).strip()
    if cur: out.append(cur)
    fin = []
    for c in out:
        k = -(-len(c) // maxlen)  # số dòng cần → chia đều theo từ, không để sót 1 chữ lẻ
        words, size, cur = c.split(), len(c) / k, ""
        for wd in words:
            if cur and len(cur) + 1 + len(wd) > size + 6 and len(fin) < 999: fin.append(cur); cur = wd
            else: cur = (cur + " " + wd).strip()
        fin.append(cur)
    merged = []
    for c in fin:  # gộp mẩu quá ngắn vào dòng trước
        if merged and len(c) < 18 and len(merged[-1]) + len(c) < maxlen + 12: merged[-1] += " " + c
        else: merged.append(c)
    return merged
lines = []
for s, st in zip(nar, starts):
    d = dur[s["id"]]; cs = chunks(s["text"]); tot = sum(len(c) for c in cs); t0 = st + LEAD
    for c in cs:
        t1 = t0 + d * len(c) / tot; lines.append(f"Dialogue: 0,{ts(t0)},{ts(t1-0.02)},Sub,,0,0,0,,{c}"); t0 = t1
chap = []
for s, st, nl in zip(nar, starts, newL):
    if chap and chap[-1][0] == s["chapter"]: chap[-1][2] = st + nl
    else: chap.append([s["chapter"], st, st + nl])
for name, a, b in chap:
    lines += [f"Dialogue: 1,{ts(a)},{ts(b)},Chap,,0,0,0,,{name}", f"Dialogue: 1,{ts(a)},{ts(b)},Brand,,0,0,0,,LAVIAN CRM · Panduan Telesales"]
hdr = open("subs.ass", encoding="utf-8").read().split("[Events]")[0]
open("subs_id.ass", "w", encoding="utf-8").write(hdr + "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n" + "\n".join(lines) + "\n")
srt = []
for i, ln in enumerate([x for x in lines if ",Sub," in x], 1):
    p = ln.split(",", 9); cv = lambda x: f"0{x.replace('.', ',')}0"
    srt.append(f"{i}\n{cv(p[1])} --> {cv(p[2])}\n{p[9]}\n")
open(OUT.replace(".mp4", ".srt"), "w", encoding="utf-8").write("\n".join(srt))

# ---- ffmpeg graph ----
n = len(nar)
fc = [f"[0:v]crop={VW}:{VH}:0:60,split={n}" + "".join(f"[s{i}]" for i in range(n))]
for i in range(n):
    a = en_start[i]; b = a + L[i]
    fc.append(f"[s{i}]trim=start={a:.3f}:end={b:.3f},setpts=(PTS-STARTPTS)*{fac[i]:.4f},fps={FPS}[v{i}]")
fc.append(f"[1:v]loop=-1:1:0,trim=duration={INTRO},fps={FPS},format=yuv420p,setsar=1[ci]")
fc.append(f"[2:v]loop=-1:1:0,trim=duration={OUTRO},fps={FPS},format=yuv420p,setsar=1[co]")
fc.append("[ci]" + "".join(f"[v{i}]" for i in range(n)) + f"[co]concat=n={n+2}:v=1:a=0,pad=1920:1080:0:60:color=0x1E1838,ass=subs_id.ass[vout]")
ain = []
for i, (s, st) in enumerate(zip(nar, starts)):
    ain += ["-i", f"tts_id/{s['id']}.mp3"]; ms = int((st + LEAD) * 1000)
    fc.append(f"[{i+3}:a]aresample=48000,adelay={ms}|{ms}[a{i}]")
fc.append("".join(f"[a{i}]" for i in range(n)) + f"amix=inputs={n}:normalize=0,apad,atrim=0:{TOTAL:.2f},loudnorm=I=-16:TP=-1.5[aout]")
cmd = ["ffmpeg", "-y", "-v", "error", "-i", EN, "-i", "card_id_in.png", "-i", "card_id_out.png", *ain,
       "-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
       "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", OUT]
subprocess.run(cmd, check=True)
print("done", OUT, round(TOTAL, 1), "s; stretch", [round(f, 2) for f in fac])
