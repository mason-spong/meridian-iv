"""Meridian IV trial cap. Pass the Meridian-IV source path. Writes only beside this script."""
from pathlib import Path
import json,sys,hashlib
import numpy as np
HERE=Path(__file__).resolve().parent
ROOT=Path(sys.argv[1]).resolve() if __name__=="__main__" and len(sys.argv)>1 else HERE.parents[1]/"Meridian-IV"
sys.path.insert(0,str(ROOT))
from core import box,cyl,ey,raw,tm,cos,sin,pi
import full_verify as fv
from full_verify import pose,turn,shift,check
def depth(x,z,y,Y,r):
 return cyl(0,0,0,r,Y-y,64).rotate((-90,0,0)).translate((x,y,z))
def cap(flex=0):
 # x-z profile, extrusion through the 64 flutes. datum pads over far and near underside.
 a,b=-118.4,-110.4
 # top bridge, relaxed against slide
 u=box(125.1,128.85,a,b,26.8,66.6)
 u+=box(128.6,133.75,a,b,46.4,48.95)
 # twin prongs
 for side in [-1,1]:
  x=146-14.85*cos(pi/8);z=34+side*14.85*sin(pi/8)
  r=1.29
  u+=depth(x,z,a,b,r)
  u+=box(127.9,x,a,b,z-r,z+r)
 # cantilever beam and hook
 def bend(x):
  r=(x-128.5)/38
  return flex*r*r*(3-r)/2
 L=166.23
 h=64.2
 p=[(128.5,h),(L,h),(L,h-1.1),(L+.55,h-1.1),(L+2.25,h+.6),(L+2.25,h+2.2),(128.5,h+2.2)]
 if flex:
  p=p[:1]+[(x,h) for x in np.arange(129,166)]+p[1:-1]+[(x,h+2.2) for x in np.arange(165,129,-1)]+p[-1:]
 u+=ey([(x,z+bend(x)) for x,z in p],a,b)
 # Axial stop projects toward the rising wall at Y -94. The root prevents sliding toward the work.
 v=[(x,h) for x in (133,134,135,136,137,138)]+[(x,h+2.2) for x in (138,137,136,135,134,133)]
 u+=ey([(x,z+bend(x)) for x,z in v],b-.15,-94.55)
 return u
def verify():
 fv.load()
 report={'scope':'Rigid discrete intersections only. Top beam deflection prescribed. No loads, creep, adhesion, spring fatigue, print error or self-unlocking modeled.','units':'mm and degrees unless labeled','assembly_sha256':fv.report['inputs']['sha256_assembly_then_listed_meshes_then_trace']}
 u=cap()
 assert len(u.decompose())==1
 for label,solid in [('Cap-assembled',u),('Cap-print',u.rotate((90,0,0)).translate((-146,46,118.4)))]:
  fname=HERE/(label+'.stl')
  raw(solid).export(fname)
  t=tm.load(fname)
  assert t.is_volume
  report[label]={'volume_mm3':t.volume,'bounds':t.bounds.tolist(),'sha256':hashlib.sha256(fname.read_bytes()).hexdigest()}
 def hit(a,p):
  return [i for i,b in p.items() if check(a,b)>1e-6]
 counts={}
 def check_all(a,p,label):
  hits=hit(a,p)
  assert not hits,(label,hits)
  counts[label]=counts.get(label,0)+1
 park=1.5625
 p=pose(0,0,park)
 for x in (-28,0,28):
  for d in np.arange(-22,21)/10:
   for off in (1.25,park,1.875):
    a=shift(u,x,d)
    v=pose(x,d,off)
    check_all(a,v,'installed')
    # Free collar and slide can each move independently by 0.245 on the flanks.
    # Adjust screw and collar phases while keeping cap flutes at the same angle.
    for sign in (-1,1):
     s=-.28;k=sign*.245;n=.19
     v=pose(x,d)
     v[62]=shift(turn(fv.parts[62],x,(s-d-k)*144),y=s)
     v[64]=shift(turn(fv.parts[64],x,off*144),y=d+off+2*k)
     v[69]=shift(turn(fv.parts[69],x,(s-d-k+n-s+.245)*144),y=n)
     check_all(a,v,'flank_variants_cap_only')
     for i in [60,69]:assert check(v[64],v[i])<1e-6
     if not x:assert check(v[64],v[62])<1e-6
 loaded=cap(1.30)
 for x in (-28,0,28):
  v=pose(x,0,park)
  for off in np.arange(0,46.1,.5):
   check_all(shift(loaded,x-off),v,'left_insertion')
  for d in np.arange(0,1.31,.1):
   check_all(shift(cap(d),x),v,'snap_release')
 report['counts']=counts
 report['clearances']={i:u.min_gap(p[i],20) for i in (60,62,64,66,67,68,69)}
 def limit(fn,b):
  out=[]
  for sign in (-1,1):
   for step in np.arange(.01,b,.01):
    if fn(sign*step):
     out.append(round(float(sign*step),2));break
  assert len(out)==2
  return out
 report['first_sampled_hits']={}
 for num,key in enumerate('xyz'):
  report['first_sampled_hits'][key]=limit(lambda off:check(u.translate(tuple(off if j==num else 0 for j in range(3))),p[60])>1e-6,3)
 report['first_sampled_hits']['cap_deg_vs_slide']=limit(lambda ang:check(turn(u,0,ang),p[60])>1e-6,3)
 report['first_sampled_hits']['collar_deg_vs_cap']=limit(lambda ang:check(turn(p[64],0,ang),u)>1e-6,3)
 report['spring_screen']={'description':'Uniform flexible root lengths ignore stop rib, stress concentration, hook and layer effects. E in MPa.', 'beam':[]}
 for L in (28.23,38.0):
  for E in (1000,2000,3000):
   h,w,bend=2.2,8,1.3
   report['spring_screen']['beam'].append(dict(length=L,E=E,nominal_root_strain=1.5*h*bend/L**2,nominal_lift_N=3*E*w*h**3/12*bend/L**3))
 (HERE/'keeper.json').write_text(json.dumps(report,indent=2))
 print(json.dumps(report,indent=2))
if __name__=='__main__':verify()
