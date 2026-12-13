"""Compare swept bead footprints at the two lips. Optionally supply comparison G-code."""
from detail_verify import *
from optics.reader import paths
import sys
measure={}
for f in sys.argv[1:]:
 path=Path(f);q=paths(path.open(),None,1e6);cfg=next(q)
 a=[]
 for k,r,t in q:
  if r[5]>.11:break
  if 120<r[0]<187 and 136<r[1]<145:a.append(r)
 a=np.array(a)
 group={'sha':hashlib.sha256(path.read_bytes()).hexdigest()}
 for n,x in [('61',141),('89',174)]:
  reg=sh.box(x-3,138,x+3,140)
  target=face(n,'W') & reg
  actual=deposit(a) & reg
  ratio=(target & actual).area/(target|actual).area
  group[n]=dict(first_mm_coverage=(target&actual).area/target.area,iou=ratio,setback=actual.bounds[1]-139,projection_from_sole=.16-actual.bounds[1]+139)
 measure[cfg['elefant_foot_compensation']]=group
print(measure)
(root/'edge.json').write_text(json.dumps(measure,indent=2))
