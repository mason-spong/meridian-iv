"""No.04 tooling. White inserts share the same V and lock. Millimeters."""
from core import *
from cross import heel,drawkey,seat_coupon,zprism
def blade(groove=False):
 # edge in XY at z100. Front relief is 2 in 6. Thin relieved neck behind the working corners.
 jaw=ex([(-34,84),(-23,89),(-15,94),(-13,100),(-34,100)],136,156)
 if groove:
  side=[(.60,0),(.60,.16),(.49,.98),(.49,1.4),(1.45,4.0)]
 else:
  side=[(.53+.22*cos(a),.22-.22*sin(a)) for a in np.linspace(pi/2,0,9)]+[(.57,1.12),(.57,1.42),(1.75,4.1)]
 side+=[(4.9,16),(5.6,21)]
 p=[(146+x,-13-d) for x,d in side]+[(146-x,-13-d) for x,d in reversed(side)]
 jaw^=zprism(p,80,22)
 a=heel()+jaw
 if groove:
  a-=cyl(146,-50,98.8,1.65,2)
 return a
def cap():
 return cyl(0,0,0,16,9)-cyl(0,0,-1,.9,12)-cyl(0,0,2,13.35,7.2)-cyl(0,0,8.3,13.35,1,96,14.35)
def shoe():
 # Original dual V & key alignment extended into a guided two-runner hand plane.
 s=seat_coupon()
 for x in (126,159):
  s+=box(x,x+7,-59,-13.16,76,117)
 s-=drawkey(125,167,-5.15,3.45,3.36)
 # inspection window over the edge. Bridge below seat only, opens toward wax.
 return s
def accessories():
 part('91-Center-finder','jig',T,(42,0),(0,0,0),(0,0,0),[('W',cap())])
 part('89-Ring-point','jig',T,(9,0),(180,0,0),(0,0,0),[('W',blade(True))])
 # solid strip gives a reference where the first layers touch the bed
 part('88-Fine-witness','jig',T,(10,33),(0,0,0),(0,0,0),[('W',box(0,20,0,10,0,4))])
if __name__=='__main__':
 part('61-Scraper','cross','auto',(-24,0),(180,0,0),(0,-144,84),[('W',blade())])
 accessories()
 for r in prints:r['plate']='07-Fine'
 (D/'fine.json').write_text(json.dumps(prints,indent=2))
