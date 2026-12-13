"""Verify isolated cross slide and saddle fits. All exports stay in build/cross/."""
import json
from itertools import combinations
from pathlib import Path
import core, feed, cross
from core import np,tm
root=core.D/'build'/'cross'
core.D=root
for sub in ('solids','layout'): (root/sub).mkdir(parents=True,exist_ok=True)
try:
 from tooling import blade
 cross.bit=blade
except ImportError: pass
cross.cross()
failed=[]
for region in core.prints+core.assembl:
 mesh=tm.load(root/region['file'])
 if not mesh.is_volume:
  failed.append(region['file'])
print('MESH',failed,flush=True)
core.export_geometry=False
feed.saddle()
objects={int(k[:2]):s for k,s in core.objects.items()}
def rot(s,angle):
 return s.translate((-146,0,-34)).rotate((0,angle,0)).translate((146,0,34))
def dy(s,d):
 return s.translate((0,d,0))
stats={}
def check(i,j,a,b,name,fail=True):
 A=a.bounding_box();B=b.bounding_box()
 if any(hi<lo for hi,lo in zip(A[3:]+B[3:],B[:3]+A[:3])):return 0
 v=a^b
 volume=v.volume()
 stats[name]=stats.get(name,0)+1
 if abs(volume)>1e-5 and fail:
  print('COLLISION',name,i,j,volume,v.bounding_box(),flush=True)
  failed.append([name,i,j,volume])
 return volume
for i,j in combinations(objects,2):
 if max(i,j)>=60:check(i,j,objects[i],objects[j],'assembled')
print('Assembly checked',stats,flush=True)
for x in np.linspace(28,-3.0,16):
 for i in (40,44,53,60,62,68,69):
  check(i,63,objects[i],objects[63].translate((x,0,0)),'seat key')
for y in np.linspace(-16,2,13):
 for i in (60,62,64): check(i,67,objects[i],dy(objects[67],y),'pointer')
print('Key checked',stats,flush=True)
for d in np.linspace(-2.2,2,43):
 angle=-360*d/cross.D_LEAD
 pose=objects.copy()
 for i in (60,61,64,65,66,67): pose[i]=dy(objects[i],d)
 for i in (62,68,69): pose[i]=rot(objects[i],angle)
 for i,j in [(60,44),(60,62),(60,69),(66,44),(62,63),(62,64),(62,67),(63,68),(63,69),(44,68)]:
  check(i,j,pose[i],pose[j],'travel')
 if abs(round(d*5)-d*5)<1e-5:
  loose=dy(rot(pose[64],180),1.25)
  for i in (60,62,66,67,69):check(i,64,pose[i],loose,'unlocked')
 if abs(d*10-round(d)*10)<1e-5:print('Travel',d,stats,flush=True)
# Full insert of the preassembled moving unit onto the front of 44.
for distance in np.linspace(-106,0,17):
 for i in (60,62,64,66,68,69):
  for j in (40,44,53):
   check(i,j,dy(objects[i],distance),objects[j],'install slide')
# Near-contact state. Seat 63 by 3 mm toward -X and seat 67 by 2 toward +Y.
# Take out 0.28 of 0.30 cone clearance and 0.19 of 0.20 front thrust clearance.
# Bias threads on opposing sides at 0.245 mm against nominal 0.25257 mm allowance.
s,n,k=-.28,.19,.245
deg=360/cross.D_LEAD
proof=[]
for d in np.linspace(-2.2,2,43):
 angle=deg*(s-d-k)
 pose=objects.copy()
 pose[60]=dy(objects[60],d)
 pose[62]=dy(rot(objects[62],angle),s)
 pose[63]=objects[63].translate((-3,0,0))
 pose[64]=dy(rot(objects[64],-2*k*deg),d)
 pose[66]=dy(objects[66],d)
 pose[67]=dy(objects[67],d+2)
 pose[68]=dy(rot(objects[68],angle+(n-s-k)*deg),n)
 pose[69]=dy(rot(objects[69],angle+(n-s+k)*deg),n)
 for i,j in [(60,62),(60,64),(62,64),(62,63),(62,68),(62,69),(63,68),(68,69),(64,69),(62,67),(63,44),(63,53)]:
  check(i,j,pose[i],pose[j],'near contact')
 if abs(d)<1e-4:
  # Backing the carrier away from the lock brings it into the screw flank.
  for direction,j in [(-1,62),(1,64)]:
   v=check(60,j,dy(pose[60],.05*direction),pose[j],'depth constraint',False)
   proof.append(v)
print('Near-contact probes',proof,flush=True)
assert len(proof)==2 and min(proof)>.001
print('Checking negative controls',flush=True)
probe={}
for i,j,off in [(60,62,1.25),(62,63,-.5),(62,63,.5),(63,44,-3.2)]:
 a,b=objects[i],objects[j]
 if i==63:a=a.translate((off,0,0))
 elif i==62:
  for n in (62,68,69):
   probe[n,j,off]=check(n,j,dy(objects[n],off),b,'axial stops',False)
  continue
 else:a=dy(a,off)
 probe[i,j,off]=check(i,j,a,b,'negative controls',False)
print('Negative controls',probe)
assert all(probe[k]>1e-4 for k in [(60,62,1.25),(62,63,-.5),(68,63,.5),(63,44,-3.2)])
report=dict(poses=43,travel_mm=[-2.2,2],checks=stats,errors=failed,locked_depth_probe_mm3=proof,interference_controls_mm3={str(k):v for k,v in probe.items()})
(root/'results.json').write_text(json.dumps(report,indent=2)+'\n')
print(report)
assert not failed
