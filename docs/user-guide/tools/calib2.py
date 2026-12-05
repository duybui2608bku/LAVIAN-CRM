# Hiệu chỉnh viền cam "Claude working" theo TỪNG ĐIỂM ẢNH, dùng 2 nền đã biết: flash magenta (255,0,255) và cyan (0,255,255).
#   P = (1-A)·nền + A·C  →  Cy_g - Mag_g = (1-A)·255 ;  A·C = (Cy_r, Mag_g, Mag_b - (1-A)·255)
# Không phụ thuộc nội dung trang (calib.py cũ giả định nền viền là trắng → sai khi drawer/mask mở lâu).
# Ra glowmap2.npz: A (H,W), AC (H,W,3), box. Chạy: python calib2.py  (cần flashes.json, raw.ts)
import subprocess, numpy as np, json
W, H, FPS, B = 2560, 1440, 25, 130
X0, X1, Y0, Y1 = 6, 2538, 182, 1386  # vùng crop (trong viền đặc)
ev = json.load(open("flashes.json"))
want = {int(round((e["t"] + 0.16) * FPS)): e["k"] for e in ev}
p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", "raw.ts", "-vf", f"fps={FPS}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
fs = W * H * 3; n = 0; M, Cy = [], []
strips = lambda a: (a[Y0:Y0 + B, X0:X1], a[Y1 - B:Y1, X0:X1], a[Y0:Y1, X0:X0 + B], a[Y0:Y1, X1 - B:X1])
last = max(want)
while n <= last:
    b = p.stdout.read(fs)
    if len(b) < fs: break
    if n in want:
        s = [x.copy() for x in strips(np.frombuffer(b, np.uint8).reshape(H, W, 3))]
        (M if want[n] == "M" else Cy).append(s)
    n += 1
p.kill()
med = lambda L, i: np.median(np.stack([x[i] for x in L]), axis=0).astype(np.float32)
A = np.zeros((Y1 - Y0, X1 - X0), np.float32); AC = np.zeros((Y1 - Y0, X1 - X0, 3), np.float32)
regions = [(slice(0, B), slice(None)), (slice(Y1 - Y0 - B, None), slice(None)), (slice(None), slice(0, B)), (slice(None), slice(X1 - X0 - B, None))]
for i, (ry, rx) in enumerate(regions):
    m, c = med(M, i), med(Cy, i)
    a = np.clip(1 - (c[..., 1] - m[..., 1]) / 255.0, 0, 0.95)
    ac = np.stack([c[..., 0], m[..., 1], m[..., 2] - (1 - a) * 255], -1).clip(0, 255)
    a[a < 0.012] = 0; ac[a == 0] = 0
    A[ry, rx] = np.maximum(A[ry, rx], a); AC[ry, rx] = np.where((a >= A[ry, rx])[..., None], ac, AC[ry, rx])
np.savez("glowmap2.npz", A=A, AC=AC, box=np.array([X0, X1, Y0, Y1]))
print("M", len(M), "C", len(Cy), "A max", round(float(A.max()), 3), "A@mid-left", [round(float(A[600, x]), 3) for x in (2, 15, 40, 80, 120)])
