import subprocess, numpy as np, json
W,H,FPS=236,510,25  # khung dọc (bản Master); bản ngang dùng 640,360
p=subprocess.Popen(["ffmpeg","-v","error","-i","raw.ts","-vf",f"fps={FPS},scale={W}:{H}","-f","rawvideo","-pix_fmt","rgb24","-"],stdout=subprocess.PIPE)
fs=W*H*3; i=0; ev=[]; prev=None
while True:
    b=p.stdout.read(fs)
    if len(b)<fs: break
    a=np.frombuffer(b,np.uint8).reshape(H,W,3).astype(int)
    mag=(a[:,:,0]>220)&(a[:,:,1]<40)&(a[:,:,2]>220)
    cya=(a[:,:,0]<40)&(a[:,:,1]>220)&(a[:,:,2]>220)
    k=None
    if mag.mean()>0.5: k="M"
    elif cya.mean()>0.5: k="C"
    if k and k!=prev:
        m=mag if k=="M" else cya
        ys,xs=np.where(m)
        ev.append({"k":k,"t":round(i/FPS,2),"box":[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())]})
    if k is None and prev: ev[-1]["end"]=round(i/FPS,2)
    prev=k; i+=1
print(len(ev)); json.dump(ev,open("flashes.json","w"))
for e in ev: print(e)
