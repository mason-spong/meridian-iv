"""Offline XY-only nesting trials, run from a scratch directory on this workspace."""
from pathlib import Path
from collections import defaultdict
import os,sys,json,math,subprocess,zipfile
from tempfile import mkdtemp
import numpy as np
import plates as p
base=p.HERE.parents[1]/'Meridian-IV'
D=p.HERE.parent
def load(n):
 root=D if n in (1,3,5) else base
 return [dict(r,file=root/r['file']) for r in json.loads((root/'print.json').read_text()) if int(r['plate'][:2])==n]
def build(a,b):
 assert (a==1 and b==6) or {a,b}<={2,3,4,5}
 name=f'Pair-{a:02}-{b:02}'
 work=Path(mkdtemp(prefix=name+'-',dir=Path.cwd()))
 rows=load(a)+load(b)
 bounds=p.boxes(rows);placed=[]
 for part,box in sorted(bounds.items(),key=lambda x:-max(k[1]-k[0] for k in x[1][:2])):
  w,d,h=[hi-lo for lo,hi in box]
  pos=[]
  for x in [83]+[v[2]+9 for v in placed]:
   for y in [7.5]+[v[3]+9 for v in placed]:
    if x+w>322 or y+d>312.6:continue
    if any(x+w+8.99>X and x<U+8.99 and y+d+8.99>Y and y<V+8.99 for X,Y,U,V in placed):continue
    pos.append((math.hypot(x+w/2-193,y+d/2-160),x,y))
  assert pos,(name,part)
  _,x,y=min(pos);placed.append((x,y,x+w,y+d))
  for r in rows:
   if r['part']!=part:continue
   raw=bytearray(r['file'].read_bytes());v=np.frombuffer(raw,dtype=[('n','3f'),('p','9f'),('tag','u2')],offset=84)['p'].reshape(-1,3,3)
   assert np.shares_memory(v,np.frombuffer(raw,dtype='u1'))
   v[...,:2]+=[x-box[0][0],y-box[1][0]]
   r['file']=work/r['file'].name;r['file'].write_bytes(raw)
 print(name,work,len(bounds),flush=True)
 expected=p.boxes(rows)
 files=p.assemble(rows,work);slots=p.settings(files,rows,83)
 p.group_objects(files,rows,name,slots)
 project=work/(name+'.3mf');p.export(files,work,project)
 result=subprocess.run([sys.executable,base/'tools/preflight.py',project,work/'slice'],env=p.studio_env(work))
 assert result.returncode in (0,1)
 with zipfile.ZipFile(work/'slice/sliced.3mf') as z:(work/'slice/plate_1.gcode').write_bytes(z.read('Metadata/plate_1.gcode'))
 p.verify(work,expected,rows)
 print('SLICE COMPLETE',name,flush=True)
if __name__=='__main__':
 for ab in sys.argv[1:]:
  try:build(*map(int,ab))
  except Exception:
   import traceback;traceback.print_exc()
