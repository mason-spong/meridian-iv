"""Isolated, rigid feed tests. Run ./run feed_test.py to regenerate build/feed/feed_test.json."""
from itertools import combinations
import core
core.export_geometry=False
from feed import *
from head import stock
from base import fasteners

def move(s,x=0,y=0,z=0):return s.translate((x,y,z))
def overlap(a,b):
 A=a.bounding_box();B=b.bounding_box()
 if any(A[i+3]<=B[i]+1e-8 or B[i+3]<=A[i]+1e-8 for i in range(3)):return 0.
 c=a^b
 assert c.status()==m.Error.NoError
 return max(0.,c.volume())
eps=1e-6
out={'scope':'Native rigid feed, millimetres and degrees. Conservative solid bed block with actual rail and feed sockets, pointer envelope. No tolerances, print or load model. Reference positions unless specified.','overlap_threshold_mm3':eps,'sweeps':{},'fits':{}}
def sweep(name,pairs):
 count=0;peak=0.
 for a,b in pairs:
  count+=1
  v=overlap(a,b)
  assert v<=eps,(name,count,v,a.bounding_box(),b.bounding_box())
  peak=max(peak,v)
 out['sweeps'][name]=dict(pairs=count,peak_mm3=peak)
 print(name,count,peak,flush=True)
def fit(name,a,targets,direction=(1,0,0)):
 def hit(d):
  s=move(a,*(d*t for t in direction))
  return any(overlap(s,b)>eps for b in targets)
 def bound(sign):
  lo=0.;hi=.9
  assert hit(sign*hi),name
  for _ in range(14):
   mid=(lo+hi)/2
   if hit(mid*sign):hi=mid
   else:lo=mid
  return hi
 assert not hit(0),name
 left,right=bound(-1),bound(1)
 out['fits'][name]=dict(negative=round(left,5),positive=round(right,5),total=round(left+right,5))
 print(name,out['fits'][name],flush=True)
 return left+right
def collect():return {int(k[:2]):s for k,s in objects.items()}
def phase(s,mm):return spin(s,-360*mm/LEAD,F_AXIS)
def turn(s,k):return spin(s,12*k,F_AXIS)
def fork_at(d):return move(p[54],.065*d,d)
feed()
p=collect()
p[1]=rail()+box(0,292,-72,58,0,20)-feed_sockets()+box(292,305,-66,-50,0,6.8)
car=[40,44,45,46,52,53]; fixed=[42,43,47,48,49,50,51,54]
sweep('rest',((p[i],p[j]) for i,j in combinations(p,2)))
A,B=feed_coupon()
sweep('coupon_30_ticks',((move(turn(A,j),j/10),B) for j in range(30)))
seat=p[41]^XS(198,224)
threadzone=p[41]^XS(117,166)
nomshaft=fit('shaft_in_seat',seat,[p[43],p[51],p[54]])
nomthread=fit('shaft_in_nuts',threadzone,[p[40],p[53]])
fts=fit('shaft_in_seat_fork_plus5',move(seat,.1625),[p[43],p[51],fork_at(5)])
ftn=fit('shaft_in_nuts_plus6_teeth',move(threadzone,-.3),[p[40],turn(p[53],6)])
out['lost_motion_mm']={'loose_centered':round(nomshaft+nomthread,5),'centered_six_teeth_fork_5':round(fts+ftn,5),'assumptions':'Both nut shoulders seated, spline clocking centered, bearing feet stationary. Does not include tooth play or fork migration.'}
assert fts+ftn<.20
fit('saddle_with_gib_Y',p[40]+p[52],[p[1]],(0,1,0))
fit('saddle_with_gib_Z',p[40]+p[52],[p[1]],(0,0,1))
fit('saddle_with_gib_2mm_in_Y',p[40]+move(p[52],-2,-.082),[p[1]],(0,1,0))
sweep('nut_docking_0_through_6_teeth',((move(turn(p[53],k),-d),p[40]) for k in range(7) for d in np.linspace(3,0,7)))
sweep('fork_insertion_loose_to_plus5',((fork_at(d),s) for d in np.arange(-24,5.01,.5) for s in [p[43],p[51],move(seat,max(0,.0325*d))]))
sweep('guide_lower_12_step1',((move(p[44],z=d),p[40]) for d in range(12,-1,-1)))
sweep('keys_insert_44_to_minus5_step1',((move(p[i],d),p[j]) for d in range(44,-6,-1) for i in [45,46] for j in [40,44]))
sweep('gib_insert_40_step1',((move(p[52],d),p[j]) for d in range(40,-1,-1) for j in [1,40]))
sweep('left_support_insert_15_step1',((move(p[42],-d),p[41]) for d in range(15,-1,-1)))
sweep('right_halves_12_step1',((move(p[i],z=t*d),seat) for d in range(12,-1,-1) for i,t in [(43,-1),(51,1)]))
sweep('unit_from_right_220_step5',((move(p[i],d),p[1]) for d in range(220,-1,-5) for i in car+[41,42,43,51]))
def bolt(i,z):
 x,y=ANCHORS[i-47]
 return p[i].translate((-x,-y,0)).rotate((0,0,z*150)).translate((x,y,z))
sweep('bolt_down_39_step_point6',((bolt(i,z),p[j]) for i in range(47,51) for z in np.linspace(39,0,66) for j in ([1,42,41] if i<49 else [1,43,51,41])))
stock(6);stock(216,True);fasteners()
p.update(collect())
stockparts=[i for i in p if i in (10,20) or 70<=i<90]
sweep('stocks_and_fasteners',((move(p[i],d if i in car else 0),p[j]) for d in [-28,0,28] for i in car+fixed+[41] for j in stockparts))
def travel():
 for d in np.linspace(-28,28,113):
  for i in car:
   a=move(p[i],d)
   for j in fixed+[1]:yield a,p[j]
  for j in fixed+[1]:yield phase(p[41],d),p[j]
sweep('traverse_pm28_step_point5_bed_and_supports',travel())
sweep('screw_insert_from_right_90_step_1p5_six_teeth',((move(phase(p[41],-d-.3),d),s) for d in np.linspace(90,0,61) for s in [p[40],turn(p[53],6)]))
def traverse():
 for k,shaftx,delta in [(0,0,0),(6,.13,-.27),(6,.19,-.33)]:
  for d in np.linspace(-28,28,57):
   shaft=move(phase(p[41],d+delta-shaftx),shaftx)
   for s in [move(p[40],d),move(turn(p[53],k),d),p[42],p[43],p[51],fork_at(5 if k else 0)]:yield shaft,s
sweep('shaft_pm28_step1_loose_and_both_near_flanks_six_teeth_fork_plus5',traverse())
def sensitivity():
 rows={}
 for k in range(7):
  cent=move(threadzone,-.05*k)
  targets=[p[40],turn(p[53],k)]
  rows[k]={str(y):round(sum(overlap(move(cent,y=y),s) for s in targets),6) for y in [0,.02,.04,.06,.1,.15,.2]}
  assert rows[k]['0']==0
 assert rows[6]['0.1']>0
 return rows
out['overlap_mm3_by_tooth_and_Y_misalignment']=sensitivity()
print(out['overlap_mm3_by_tooth_and_Y_misalignment'])
out['approach_gaps_mm']={'nut_to_left_at_minus28':round(move(p[53],-28).min_gap(p[42],10),4),'saddle_to_right_at_plus28':round(move(p[40],28).min_gap(p[43],10),4),'pointer_vertical_lower_bound':34-25-6.8}
print(out['approach_gaps_mm'])
# The key is optional, so its checks are separate from free travel.
from key import wheel_key
from base import bed
bed(rail,feed_sockets)
b=collect()[1]^XS(291,306)
w=p[41]^XS(292,305)
k=wheel_key()
assert raw(k).is_volume and len(k.decompose())==1
sweep('key_docking_14_to_0_with_real_bed',((move(k,d),b) for d in range(14,-1,-1)))
sweep('key_docking_all_six_wheel_positions_float_plus_minus_0p2',(
 (move(k,d),move(spin(w,60*j,F_AXIS),shift))
 for d in range(14,-1,-1) for j in range(6) for shift in [-.2,0,.2]))
probe={}
for deg in [-2,-1.2,-.5,0,.5,1.2,2]:
 v=overlap(k,spin(w,deg,F_AXIS))
 q=overlap(b,spin(k,deg,F_AXIS))
 probe[str(deg)]={'wheel_against_stationary_key_mm3':round(v,5),'key_rotating_with_wheel_against_bed_mm3':round(q,5)}
 if abs(deg)>=1.2:assert min(v,q)>eps
 if abs(deg)<=.5:assert max(v,q)<=eps
out['dial_key']={'clearance_bed_mm':round(k.min_gap(b,2),4),'clearance_wheel_mm':round(k.min_gap(w,2),4),
  'separate_probes_by_angle_deg':probe,'caveat':'No coupled slip, bending, pull-off or strength model. Remove before turning.'}
directory=D/'build/feed'
directory.mkdir(exist_ok=True,parents=True)
(directory/'feed_test.json').write_text(json.dumps(out,indent=2)+'\n')
