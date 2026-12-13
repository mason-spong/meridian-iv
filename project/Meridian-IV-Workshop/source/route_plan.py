"""Generate rigid plate transfers in workshop millimeters.

route-seeds.json contains the fully released display pose, the selected
plate centers and orientations, and the part bounds in both poses.
The solver relaxes a set of authored arcs against the neighboring swept
boxes. Run transfer.cjs to check actual browser interpolation after build.
"""
import numpy as np,json
from scipy.spatial.transform import Rotation as R,Slerp
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import CubicSpline
from pathlib import Path
D=Path(__file__).resolve().parent
rows={r['n']:r for r in json.loads((D/'route-seeds.json').read_text())}
# 55 and -55 are alternate starts for the same physical key.
# The wax stays on the bench and has no print destination.
rows[99]=dict(n=99,i=8,q=[0,0,0,1],tq=[0,0,0,1],**{'from':[146,0,333],'to':[146,0,333]},size=[82,32,32],dim=[82,32,32])
N=list(rows);A=np.array(N);J=np.array([r['i'] for r in rows.values()])
def ar(k):return np.array([r[k] for r in rows.values()],float)
src=ar('from');dst=ar('to');dim=ar('dim');size=ar('size');q0=ar('q');q1=ar('tq')
# First move the lead screw clear of the saddle, then lower the loose collars.
src[A==41,0]+=157
src[A==63,0]+=38
src[np.isin(A,[68,69,64]),2]-=54
# For the alternate configuration covers share airspace with absent brackets.
ii,jj=np.triu_indices(len(N),1)
omit=(np.isin(A[ii],[104,114])&((A[jj]>=100)&(A[jj]<=113)))|(np.isin(A[jj],[104,114])&((A[ii]>=100)&(A[ii]<=113)))
omit |= (abs(A[ii])==55)&(abs(A[jj])==55)
ii=ii[~omit];jj=jj[~omit]
def ease(x):
 x=np.clip(x,0,1);return x*x*(3-2*x)
def geometry(t):
 t=t[:,None]
 # Roll in the open middle of the sweep and stop rotating before descent.
 ang=ease((t-.24)/.43)
 # Lead the heavier castings. Leave the seating stroke vertical.
 lag=np.array([0,.04,.08,.06,.125,.11,.13,.075,0])[J]+.018*(A%4)
 horiz=ease((t-lag)/(.815-lag))
 heights=260+np.clip(src[:,2],0,380)*.57+np.max(dim,axis=1)*.6
 heights+=np.array([64,85,40,12,30,45,60,95,0])[J]
 up=ease(t/(.38+lag*.45));down=ease((t-.59-lag*.3)/(.30+lag*.15))
 p=src[None]+horiz[:,:,None]*(dst-src)[None]
 p[:,:,2]=src[:,2]+(heights-src[:,2])*up+(dst[:,2]-heights)*down
 p[:,A==1,2]=75+195*ease(t/.5)+(dst[A==1,2]-270)*down[:,A==1]
 p[:,A==60,2]-=130*np.sin(np.pi*ease(t/.8))**2
 p[:,A==10,2]+=70*np.sin(np.pi*ease(t/.6))**2
 p[:,A==52,2]+=120*np.sin(np.pi*ease(t/.45))**2
 p[:,(A>=70)&(A<80),2]-=125*np.sin(np.pi*ease(t/.48))**2
 p[:,A==69,2]-=140*np.sin(np.pi*ease(t/.8))**2
 p[:,J==8]=src[J==8]
 halfs=[]
 for k,n in enumerate(N):
  q=Slerp([0,1],R.from_quat([q0[k],q1[k]]))(ang[:,0])
  h=np.abs((q*R.from_quat(q1[k]).inv()).as_matrix())@(dim[k]/2)
  h=np.maximum(h,(size[k]/2)[None]*(1-ease((t-.24)/.2)))
  halfs.append(h)
 return p,np.array(halfs).transpose(1,0,2)
T=191;t=np.linspace(0,1,T)
p,h=geometry(t)
# Smooth projected corrections. Select the least movement separating axis for each encounter.
start=np.max(abs(p[0,ii]-p[0,jj])-h[0,ii]-h[0,jj],axis=1)
print('tight',[(N[i],N[j],round(float(g),2)) for i,j,g in zip(ii,jj,start) if g<.2])
margin=np.minimum(10,np.maximum(.15,start[None]*.83)+ease(t[:,None]/.145)*10)*(1-ease((t[:,None]-.73)/.14)*.77)
hs=h[:,ii]+h[:,jj]+margin[:,:,None]
# Record local constraints within a generous corridor, then refine.
corr=np.zeros_like(p)
free=ease(t/.095)*(1-ease((t-.715)/.11))
for step in range(420):
 if step%14==0:
  a=p+corr
  g=hs-abs(a[:,ii]-a[:,jj])
  it,ip=np.where(g.min(2)>-50)
  i,j=ii[ip],jj[ip];d=hs[it,ip]
 a=p+corr
 delta=a[it,i]-a[it,j];g=d-abs(delta)
 # Table is a solid obstacle for parts below its surface.
 gy=a[:,:,1]+h[:,:,1]+82;gz=h[:,:,2]+3-a[:,:,2]
 gz[:,J==8]=-100
 gy[:,J==8]=-100
 
 gz-=2.5*ease((t[:,None]-.79)/.10)
 dm=g.min(axis=1)
 if step%40==0:print(step,round(dm.max(),2),round(np.minimum(gy,gz).max(),2),np.round(np.abs(corr).max(axis=(0,1)),2),flush=True)
 active=np.where(dm>0)[0];sample=it[active]
 ax=g[active].argmin(axis=1)
 m=dm[active]*np.where(delta[active,ax]>0,1,-1)
 vec=np.zeros_like(corr)
 np.add.at(vec,(sample,i[active],ax),m*np.where(J[j[active]]==8,1,.5))
 np.add.at(vec,(sample,j[active],ax),-m*np.where(J[i[active]]==8,1,.5))
 # Prefer lifting to clear the bench. Guard the leading edge as well.
 vec[:,:,1]-=np.maximum(0,np.minimum(gy,gz))*(gy<gz)
 vec[:,:,2]+=np.maximum(0,np.minimum(gy,gz))*(gy>=gz)
 sig=max(1.7,9*(1-step/420))
 fix=gaussian_filter1d(vec,sig,axis=0,mode='constant')
 corr+=.64*fix*free[:,None,None]
 corr[:,J==8]=0
 if step<370:corr=gaussian_filter1d(corr,.83,axis=0)
 # Blend tangents to zero at each endpoint
 corr[0:2]=0
# Check dense interpolation, including the tabletop.
corr*=1-ease((t[:,None,None]-.785)/.055)
q=p+corr
q[:,:,2]=np.where((t[:,None]>.73)&(J<8),np.maximum(q[:,:,2],dst[:,2]),q[:,:,2])
q[t>=.98]=dst
for nn in [191,1601]:
 u=np.linspace(0,1,nn)
 _,ext=geometry(u)
 out=CubicSpline(t,q,bc_type='clamped')(u)
 def worst():
  m=np.full(len(ii),1e4)
  for sl in np.array_split(np.arange(nn),20):
   r=out[sl];z=ext[sl];g=abs(r[:,ii]-r[:,jj])-z[:,ii]-z[:,jj]
   m=np.minimum(m,g.max(axis=2).min(axis=0))
  return m
 g=worst();print('min',g.min(), 'gaps',[(N[i],N[j],round(float(v),2)) for i,j,v in zip(ii,jj,g) if v<.15])
 b=np.maximum(-78-out[:,:,1]-ext[:,:,1],out[:,:,2]-ext[:,:,2])
 print('deck',b.min(),[(N[i],round(b[:,i].min(),2)) for i in range(len(N)) if b[:,i].min()<.6])
 for k in np.where(np.max(np.linalg.norm(np.diff(out,axis=0),axis=2),axis=0)*nn>5400)[0]:
  m=np.linalg.norm(np.diff(out[:,k],axis=0),axis=1)*nn
  print('jump',N[k],round(m.max()),round(u[np.argmax(m)],3))
 assert g.min()>1 and b.min()>0
 print('peak speed',np.linalg.norm(np.diff(out,axis=0),axis=2).max()*nn)
# Store absolute pivots, not deformations. All color islands share one pose.
res={n:dict(q=rows[n]['q'],turn=(R.from_quat(q1[k])*R.from_quat(q0[k]).inv()).as_rotvec().tolist(),path=q[:,k].round(4).ravel().tolist()) for k,n in enumerate(N) if J[k]!=8}
(D/'paths.json').write_text(json.dumps(res,separators=(',',':')))
