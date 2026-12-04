import numpy as np
c=np.load('calib.npz')
def prof(Wb,Mb,axis):
    return np.clip(np.median(1-(Wb[...,1]-Mb[...,1])/255.0,axis=axis),0,1)
pt=prof(c['Wt'][:,1500:2300],c['Mt'][:,1500:2300],1)   # rows 176..299
pb=prof(c['Wb'][:,1500:2300],c['Mb'][:,1500:2300],1)   # rows 1270..1391
pl=prof(c['Wl'][700:1100],c['Ml'][700:1100],0)          # cols 0..119
pr=prof(c['Wr'][700:1100],c['Mr'][700:1100],0)          # cols 2420..2540
X0,X1,Y0,Y1=6,2538,182,1386   # crop (inside solid border)
W,H=X1-X0,Y1-Y0
def sm(v,k=5): return np.convolve(np.pad(v,(k//2,k//2),mode='edge'),np.ones(k)/k,mode='valid')
at=np.zeros(H); n=min(len(pt)-(Y0-176),H); at[:n]=sm(pt)[Y0-176:Y0-176+n]
ab=np.zeros(H); seg=sm(pb)[:1386-1270]; ab[H-len(seg):]=seg
al=np.zeros(W); seg=sm(pl)[X0:120]; al[:len(seg)]=seg
ar=np.zeros(W); seg=sm(pr)[:X1-2420]; ar[W-len(seg):]=seg
for v in (at,ab,al,ar): v[v<0.015]=0
A=1-(1-at[:,None])*(1-ab[:,None])*(1-al[None,:])*(1-ar[None,:])
# orange colour from white calibration where alpha is strong (top rows d~2..6)
Wt=c['Wt'][:,1500:2300].mean(1)  # rows x 3
rows=range(Y0-176,Y0-176+6)
C=np.mean([(Wt[r]-255*(1-sm(pt)[r]))/max(sm(pt)[r],1e-3) for r in rows],axis=0)
print("C",C,"A max",A.max(),"top",at[:8])
np.savez("glowmap.npz",A=A.astype(np.float32),C=C.astype(np.float32),box=np.array([X0,X1,Y0,Y1]))
