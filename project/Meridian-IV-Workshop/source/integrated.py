from pathlib import Path
import sys, json,itertools,math
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'Meridian-IV'))
import full_verify as fv
from full_verify import M, tm, m, check, spin, shift, turn
fv.load()
p=fv.parts.copy()
from pointer import pointer
p[40]+=pointer()
for i in range(80,88):del p[i]
for k in [1,15,16,13,60]:del p[k]
for dir in ['jaws','handles','handles/wheel','shuttle','crowns']:
 f=Path(__file__).resolve().parents[1]/dir
 for row in json.loads((f/'assembly.json').read_text()):
  k=int(row['part'].split('-')[0])
  t=tm.load(f/row['file']); assert t.is_volume
  u=M(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))
  p[k]=p[k]+u if k in p else u
print('loaded',len(p),flush=True)
for k in (13,60,120,121,125,140,100,110,62,44,67,66,64):
 print(k,p[k].bounding_box())
for i,j in itertools.combinations(p.keys(),2):
 if not {i,j}.intersection({1,13,40,60,120,121,125,140,100,110}):continue
 a=p[i]
 b=p[j]
 if i==64:a=shift(turn(a,0,225),0,1.5625)
 if j==64:b=shift(turn(b,0,225),0,1.5625)
 v=check(a,b)
 if v>1e-5:print('intersect',i,j,v)
 assert v<fv.threshold(tuple(sorted((i,j)))),(i,j,v)
print('checked nominal',flush=True)
def test(a,b,key):
 g=a.min_gap(b,15.)
 if g<gaps.get(key,1000):gaps[key]=g
 if g<=1e-6:
  v=check(a,b)
  assert v<1e-5,(key,v)
gaps={}
for x,d in itertools.product([-28,0,28],[-2.2,0,2]):
 for off in np.arange(-50,.01,.5):
  a=shift(p[140],x+off,d)
  for i in [100,110]:test(a,p[i],(140,i))
 for s in np.arange(-4,0.1,1):
  for direction in [-1,1]:
   end=177.9+s
   z=65.7 if direction<0 else 61.6
   xx=end+11 if direction<0 else 122.15+s-11
   pad=M.sphere(11,32).translate((x+xx,-114.4+d,z))
   for i in [100,110]:test(pad,p[i],('finger',i))
 for theta in range(-45,11,5):
  ang=math.radians(theta);xx=146+(14.25+11)*math.cos(ang)
  z=34+(14.25+11)*math.sin(ang)
  pad=M.sphere(11,32).translate((x+xx,-110.8+d,z))
  for i in [100,110]:test(pad,p[i],('finger64',i))
print('hand',gaps,flush=True)
