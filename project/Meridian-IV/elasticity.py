"""Small-deflection load sensitivity. Arbitrary scenarios, no physical material data."""
import numpy as np, trimesh as tm, json, hashlib
from pathlib import Path
from scipy.integrate import trapezoid
D=Path(__file__).resolve().parent
blade=D/'solids/61-Scraper-W.stl'
mesh=tm.load(blade)
# From the tip toward the front face of the V. Cross sections are rectangular.
def tool(c,n):
 d=np.geomspace(c,19.99,n)
 planes=[tm.intersections.mesh_plane(mesh,[0,1,0],[146,-13-v,100]).reshape(-1,3)[:,[0,2]] for v in d]
 b,h=np.array([np.ptp(p,axis=0) for p in planes]).T
 for p,w,t in zip(planes,b,h):
  a=np.abs(p-p.min(0))
  assert np.all([np.any(np.max(np.abs(a-q),axis=1)<1e-5) for q in ([0,0],[0,t],[w,0],[w,t])])
 # vertical force at c, slide fixed at root. Sensitivity to an axial side load included.
 def tip(I):
  return trapezoid((d-c)**2/I,d)
 return np.array([tip(b*h**3/12),tip(h*b**3/12),trapezoid(1/(b*h),d)])
out={'scope':'Isolated ideal elastic members. Hypothetical loads and moduli only. mm, MPa, N. No stress or load rating, creep, joint motion, spreading of local contact, layer effects or chip formation.', 'tool_sha':hashlib.sha256(blade.read_bytes()).hexdigest(),'cases':[]}
for c in [.05,.10,.20]:
 a=tool(c,400);b=tool(c,800)
 assert np.allclose(a,b,rtol=.001)
 for f in [.1,.5,1]:
  for E in [500,1500,3000]:
   v,x,y=b*f/E
   out['cases'].append(dict(setback=c,force=f,E=E,vertical_bending_mm=v,side_bending_mm=x,axial_shortening_mm=y))
# Simply supported circular wax, constant diameter and variable reel section
x,r=np.loadtxt(D/'profile.csv',skiprows=1,delimiter=',').T
out['wax']=[]
for L in [72,80]:
 m=abs(x)<=L/2
 for loc in [0,6,14]:
  a,b=L/2+loc,L/2-loc
  moment=np.minimum(b*(x[m]+L/2),a*(L/2-x[m]))/L
  def coeff(rad):
   return trapezoid(moment**2/(np.pi/4*rad**4),x[m])
  assert abs(coeff(13)-a**2*b**2/(3*L*np.pi/4*13**4))<1e-6
  for E in [20,100,500]:
   out['wax'].append(dict(span=L,offset=loc,E=E,force=.5,blank_mm=coeff(13)*.5/E,reel_mm=coeff(r[m])*.5/E))
print(out['cases'][13],out['wax'][10])
(D/'elasticity.json').write_text(json.dumps(out,indent=2))
