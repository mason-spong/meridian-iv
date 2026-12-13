"""Refresh 03+04 while keeping the spindle, wheel and long screw at the qualified XY stations."""
from pathlib import Path
import sys, json, subprocess,zipfile
import numpy as np
from optimization import D,base,load,p
def build(work):
 name='Pair-03-04'
 work.mkdir(exist_ok=False)
 rows=load(3)+[dict(r,file=D/'pointer'/r['file']) for r in json.loads((D/'pointer/print.json').read_text())]
 ref=json.loads((D/'pointer/locations.json').read_text())
 bounds=p.boxes(rows)
 for r in rows:
  x,y=ref[r['part']]
  box=bounds[r['part']]
  raw=bytearray(r['file'].read_bytes())
  v=np.frombuffer(raw,dtype=[('n','3f'),('p','9f'),('tag','u2')],offset=84)['p'].reshape(-1,3,3)
  v[...,:2]+=[x-box[0][0],y-box[1][0]]
  r['file']=work/r['file'].name;r['file'].write_bytes(raw)
 expected=p.boxes(rows)
 for a,box in expected.items():
  for b,B in expected.items():
   if a<b:assert any(box[k][1]+8.99<=B[k][0] or B[k][1]+8.99<=box[k][0] for k in range(2)),(a,b)
  assert box[0][1]<322
 files=p.assemble(rows,work);slots=p.settings(files,rows,83)
 p.group_objects(files,rows,name,slots)
 project=work/(name+'.3mf');p.export(files,work,project)
 result=subprocess.run([sys.executable,base/'tools/preflight.py',project,work/'slice'],env=p.studio_env(work))
 assert result.returncode in (0,1)
 with zipfile.ZipFile(work/'slice/sliced.3mf') as z:(work/'slice/plate_1.gcode').write_bytes(z.read('Metadata/plate_1.gcode'))
 p.verify(work,expected,rows)
if __name__=='__main__':build(Path(sys.argv[1]).resolve())
