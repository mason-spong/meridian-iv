"""Replacement No. 60 and indexed No. 140 for Meridian IV. All lengths mm."""
import sys,json,hashlib,math
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 and (Path(sys.argv[1])/"full_verify.py").exists() else None
if ROOT is None:
 ROOT=next(p/'Meridian-IV' for p in list(HERE.parents)+[q/'outputs' for q in HERE.parents] if (p/'Meridian-IV'/'full_verify.py').exists())
sys.path.insert(0,str(ROOT))
import full_verify as fv,core,cross
from core import box,ex,ey,cyl,raw,tm,cos,sin,pi,np,M,m
from full_verify import pose,turn,shift,check
PARK=1.5625
A,B=-118.4,-110.4
def depth(x,z,y,Y,r):
 return cyl(0,0,0,r,Y-y,64).rotate((-90,0,0)).translate((x,y,z))
def track():
 # 60 prints up +Y. 45 degree leading ramp. The 3.0 slot closes with a 45 degree pitched roof.
 rail=ex([(-126.5,63.9),(-120.8,69.6),(-106.8,69.6),(-105.3,68.1),(-105.3,63.9)],129.5,134.0)
 rail-=ex([(A-.25,63.8),(B+.05,63.8),(B+1.75,65.5),(B+.25,67.0),(A-.25,67.0)],129,140)
 rail+=shift(rail,11.6)
 # Single index rib on 60 engages the two pockets in the shuttle.
 tooth=ey([(163.75,63.9),(163.75,65.15),(163.95,65.35),(165.05,65.35),(165.25,65.15),(165.25,63.9)],A-1.90,B+.4)
 tooth^=ex([(A-1.90,63.9),(A-.45,65.35),(B+.4,65.35),(B+.4,63.9)],163,166)
 return rail+tooth
def shuttle(flex=0,x=0):
 a,b=A,B
 # Integral finger grip at the spring root. Two small longitudinal tactile ridges.
 u=ey([(125.1,26.8),(128.85,26.8),(128.85,66.8),(124,66.8),(122.9,65.7),(122.9,54.5),(125.1,52.3)],a,b)
 for z in (57.6,61.6):
  u+=depth(123,z,a,b,.85)
 u+=box(128.6,133.75,a,b,46.4,48.95)
 for side in [-1,1]:
  px=146-14.85*cos(pi/8);z=34+side*14.85*sin(pi/8)
  r=1.29
  u+=depth(px,z,a,b,r)
  u+=box(127.9,px,a,b,z-r,z+r)
 def bend(X):
  r=max(0,(X+x-145.6)/(164.5-145.6))
  return flex*(r*r*(3-r)/2 if r<=1 else (1+1.5*(r-1)))
 # Each end wall positively arrests travel. The two shallow internal ramps allow push selection.
 p=[(128.5,64.2),(163.54,64.2),(163.54,65.4),(163.74,65.6),(165.26,65.6),
    (166.21,64.55),(166.79,64.55),(167.74,65.6),(169.26,65.6),(169.46,65.4),(169.46,64.2),
    (176.7,64.2),(177.9,65.4),(177.9,66.0),(177.1,66.8),(128.5,66.8)]
 if flex:
  p=p[:1]+[(xx,64.2) for xx in np.arange(146-x,163.5,.5)]+p[1:-1]+[(xx,66.8) for xx in np.arange(176.6,145.5-x,-.5)]+p[-1:]
 u+=ey([(xx,z+bend(xx)) for xx,z in p],a,b)
 return shift(u,x)
def generate():
 (HERE/'layout').mkdir(exist_ok=True)
 (HERE/'solids').mkdir(exist_ok=True)
 store=[]
 def capture(name,group,plate,pos,rotation,explode,solids):
  if name.startswith('60-'):store.extend(solids)
 cross.part=capture
 cross.cross()
 core.D=HERE
 core.part('60-Cross-slide','cross','05-Slide',(-42,18),(90,0,0),(0,-144,40),store+[('N',track())])
 core.part('140-Selector','cross','05-Slide',(0,0),(90,0,0),(-100,-144,40),[('G',shuttle())])
 for name,rows in [('assembly',core.assembl),('print',core.prints),('manifest',core.parts)]:
  (HERE/(name+'.json')).write_text(json.dumps(rows,indent=2))
if __name__=='__main__':generate()
