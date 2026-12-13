"""Quasi-static plate equilibrium with axial anchors, four compressive contacts and no secondary restraint."""
from pathlib import Path
import numpy as np
import json, csv
D=Path(__file__).resolve().parent
parts=json.loads((D/'inputs.json').read_text())['mass_g_xyz_mm']
g=9.81e-3 # N/g
idx={int(k.split('-')[0]):np.array(v) for k,v in parts.items()}
allparts=np.array(list(idx.values()))
M=sum(allparts[:,0])
com=np.average(allparts[:,1:],weights=allparts[:,0],axis=0)
slide=[40,44,45,46,52,53,*range(60,70),140]
cross=[60,61,62,64,65,66,67,68,69]
x_mass=sum(idx[i][0] for i in slide)
y_mass=sum(idx[i][0] for i in cross)
span_x=244
cx=146
sx,sy=np.array([[-1,1,-1,1],[-1,-1,1,1]])
def sweep(effort,right,L,R,mass=1,dxg=0,dyg=0,step=10,front=-57,warp=0):
 span_y=43-front
 cy=(43+front)/2
 px,py=cx+sx*span_x/2,cy+sy*span_y/2
 # Force phases. Sign choices give both turning directions. End positions bound travel.
 t,u,sign,xoff,depth,dial=np.meshgrid(np.deg2rad(np.arange(0,360,step)),np.deg2rad(np.arange(0,360,step)),[-1,1],[-28,28],[-2.3,2.3],[False,True],indexing='ij')
 t,u,sign,xoff,depth,dial=map(np.ravel,[t,u,sign,xoff,depth,dial])
 use=dial.astype(bool)
 q=right*sign
 W=g*M*mass
 xg=com[0]+x_mass*xoff/M+dxg
 yg=com[1]+y_mass*depth/M+dyg
 # Moments from gravity and two clamp pads
 Fz=-W-L-R
 Mx=-W*yg+57*(L+R)
 My=W*xg+24*L+268*R
 # Spindle is turned one way only. Enforce positive rotation about +X.
 fy=-effort*np.sin(t);fz=effort*np.cos(t)
 Mx+=41*effort-100*fy
 My+=62*fz
 Mz=-62*fy
 Fz=Fz+fz
 Fy=fy
 # Feed and depth dials. Small orthogonal force on either control, never both.
 Fx=np.where(use,-q*np.sin(u),0.)
 fy=np.where(use,0.,-q*np.sin(u));fz=q*np.cos(u)
 xc=np.where(use,146+xoff,300.)
 yc=np.where(use,-162,-58)
 Mx+=yc*fz-34*fy+np.where(use,0.,25*q)
 My+=34*Fx-xc*fz-np.where(use,20*q,0.)
 Mz+=xc*fy-yc*Fx
 Fy=Fy+fy
 Fz=Fz+fz
 # Equilibrium for pressure resultant.
 P=-Fz;assert P.min()>0
 xp=My/P;yp=-Mx/P
 margin=np.minimum(span_x/2-abs(xp-cx),span_y/2-abs(yp-cy))
 # Four equal normal springs. Affine compression until one would separate.
 n=P[:,None]/4*(1+sx*(2*(xp-cx)/span_x)[:,None]+sy*(2*(yp-cy)/span_y)[:,None])
 n+=warp*100/4*sx*sy
 unload=n.min(axis=1)<0
 # Saddle mode redistributes load to the remaining triangle on corner lift.
 lift=np.clip(0,-np.minimum(n[:,0],n[:,3]),np.minimum(n[:,1],n[:,2]))
 n+=lift[:,None]*sx*sy
 keep=margin>0
 assert n[keep].min()>-1e-6
 dx,dy=px-xp[:,None],py-yp[:,None]
 J=(n*(dx**2+dy**2)).sum(axis=1)
 C=-Mz+xp*Fy-yp*Fx
 # Horizontal spring stiffness proportional to compression. Explicit equilibrium solution.
 alpha=C/np.where(keep,J,1.)
 ax=-Fx[:,None]/P[:,None]-alpha[:,None]*dy
 ay=-Fy[:,None]/P[:,None]+alpha[:,None]*dx
 Tx=n*ax;Ty=n*ay
 residual=np.array([Tx.sum(axis=1)+Fx,Ty.sum(axis=1)+Fy,n.sum(axis=1)+Fz,
            (n*py).sum(axis=1)+Mx,-(n*px).sum(axis=1)+My,(Ty*px-Tx*py).sum(axis=1)+Mz])
 assert np.max(abs(residual[:,keep]))<1e-6
 # Minimum friction lower bound. Either resultant force or yaw alone can force sliding.
 lower=np.maximum(np.hypot(Fx,Fy)/P,abs(C)/(n*np.hypot(dx,dy)).sum(axis=1))
 upper=np.where(n>1e-7,np.hypot(ax,ay),0).max(axis=1)
 assert np.min(upper[keep]-lower[keep])>-1e-6
 # If the total lateral stiffness is K, motion of left grip axis is r/K.
 twist=np.abs(alpha*P) # rotational compliance in rad times K
 grip=np.hypot(Fx+alpha*P*(0-yp),Fy-alpha*P*(-62-xp))
 # Differential vertical motion across a front or back edge and left or right edge
 # from the two control forces. Normal stiffness k per contact. All corners seated.
 dMx=Mx+W*yg-57*(L+R)-cy*(Fz+W+L+R)
 dMy=My-W*xg-24*L-268*R+cx*(Fz+W+L+R)
 cross_flex=abs(dMx/span_y);long_flex=abs(dMy/span_x)
 result=dict(front_mm=front,diagonal_warp_mm=warp,spindle_N=effort,right_N=right,left_clamp_N=L,right_clamp_N=R,mass_fraction=mass,dxg_mm=dxg,dyg_mm=dyg,cases=len(t),minimum_tip_margin_mm=margin.min(),minimum_tipping_reserve_Nmm=(P*margin).min(),minimum_contact_N=n.min() if keep.all() else None,lifts=int(unload.sum()),tips=int((~keep).sum()))
 if keep.all():
  worst=upper.argmax()
  result.update(min_mu_bound=lower.max(),sufficient_mu=upper.max(),worst_t_deg=np.rad2deg(t[worst]),worst_u_deg=np.rad2deg(u[worst]),worst_dial='cross' if use[worst] else 'feed',worst_sign=sign[worst],worst_saddle_mm=xoff[worst],peak_yaw_mrad_K200=twist.max()*5,peak_grip_mm_K200=grip.max()/200)
  if not unload.any():
   result.update(max_roll_step_mm_k100=cross_flex.max()/100,max_pitch_step_mm_k100=long_flex.max()/100)
 return result
def run():
 cases=[(.42,.3),(1.0,.5),(3.,1.),(5.,1.)]
 out=[sweep(a,b,p,q) for a,b in cases for p,q in [(10,10),(5,5),(2.5,2.5),(0,0),(10,0),(0,10),(20,20)]]
 out+=[sweep(a,b,p,p,.8,x,y) for a,b in cases[:2] for p in (10,5) for x in (-5,5) for y in (-5,5)]
 out+=[sweep(a,b,10,10,front=y,warp=w) for a,b in cases[:3] for y,w in [(-67,0),(-52,0),(-57,.1),(-57,-.1)]]
 out+=[sweep(a,b,10,10,step=5) for a,b in cases[:2]]
 for r in out:
  for k,v in r.items():
   if isinstance(v,float):r[k]=round(v,6)
 with (D/'sweep.csv').open('w') as f:
  writer=csv.DictWriter(f,fieldnames=out[0].keys());writer.writeheader();writer.writerows(out)
 # Static eccentric loading of each shoulder due to the projection of the spine.
 h=[]
 for side in (100,110):
  keep=np.array([idx[j] for j in range(side,side+4)])
  weight=keep[:,0]*g
  moment=-(weight*(keep[:,2]+57)).sum()
  def shift(p):
   f=p+weight.sum();e=moment/f
   length=19 if e<=19/6 else 3*(9.5-e)
   peak=f/(19*28)*(1+e*6/19) if length==19 else 2*f/(length*28) if length>0 else None
   return dict(preload_N=p,eccentricity_mm=e,excess_margin_mm=9.5-e,contact_length_mm=max(length,0),peak_MPa=peak)
  h.append(dict(part=side,gravity_N=weight.sum(),overturn_Nmm=moment,limit_centered_cup_N=moment/9.5-weight.sum(),pads=[shift(p) for p in (0,2.5,5,10,20)]))
 (D/'restraint.json').write_text(json.dumps(dict(mass_g=M,centroid_mm=com.tolist(),swept_cases=sum(r['cases'] for r in out),anchors=h),indent=2)+'\n')
 print('Mass (g), centroid (mm), swept cases',M,com,sum(r['cases'] for r in out))
 print('Spindle, right hand, L, R, min corner force, tip margin, required and sufficient friction')
 for r in out[:28]:print(*[r.get(k) for k in ['spindle_N','right_N','left_clamp_N','right_clamp_N','minimum_contact_N','minimum_tip_margin_mm','min_mu_bound','sufficient_mu']])
if __name__=='__main__':run()
