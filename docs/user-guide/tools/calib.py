import subprocess, numpy as np, json
W,H,FPS=2560,1440,25
ev=json.load(open("flashes.json"))
mag_frames=set(); cya_frames=set()
for e in ev:
    mid=int(round((e["t"]+0.16)*FPS))
    (mag_frames if e["k"]=="M" else cya_frames).add(mid)
import sys
total=int(float(sys.argv[1])*FPS)
flash=set()
for e in ev:
    for n in range(int(e["t"]*FPS)-2,int(e["end"]*FPS)+3): flash.add(n)
white=[n for n in range(100,total-50,57) if n not in flash]
want=set(white)|mag_frames|cya_frames
p=subprocess.Popen(["ffmpeg","-v","error","-i","raw.ts","-vf",f"fps={FPS}","-f","rawvideo","-pix_fmt","rgb24","-"],stdout=subprocess.PIPE)
fs=W*H*3; n=0; Wt=[];Wb=[];Wl=[];Wr=[];Mt=[];Mb=[];Ml=[];Mr=[]
while True:
    b=p.stdout.read(fs)
    if len(b)<fs: break
    if n in want:
        a=np.frombuffer(b,np.uint8).reshape(H,W,3)
        t=a[176:300].copy(); bo=a[1270:1392].copy(); l=a[176:1392,0:120].copy(); r=a[176:1392,2420:2541].copy()
        if n in white: Wt.append(t);Wb.append(bo);Wl.append(l);Wr.append(r)
        elif n in mag_frames: Mt.append(t);Mb.append(bo);Ml.append(l);Mr.append(r)
    n+=1
med=lambda L: np.median(np.stack(L),axis=0)
np.savez("calib.npz",Wt=med(Wt),Wb=med(Wb),Wl=med(Wl),Wr=med(Wr),Mt=med(Mt),Mb=med(Mb),Ml=med(Ml),Mr=med(Mr))
print("white",len(Wt),"mag",len(Mt),"frames",n)
