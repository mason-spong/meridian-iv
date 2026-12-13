from pathlib import Path
import trimesh as tm,numpy as np,json
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
out=root/'layout'
out.mkdir(exist_ok=True)
jobs=[]
def place(plate,stem,rows,centers):
 by=defaultdict(list)
 for r in rows:
  m=tm.load(root/stem/r['file'])
  assert m.is_volume,r
  by[r['part']].append((r['color'],m))
 boxes=[]
 for i,(name,obj) in enumerate(by.items()):
  num=int(name.split('-')[0]);x,y=centers[num]
  b=tm.util.concatenate([s for _,s in obj]).bounds
  tr=np.array([x-165,y-160,0])-np.r_[b.mean(axis=0)[:2],b[0,2]]
  lo,hi=b+tr
  for (l,h) in boxes:assert any((lo>h+4)|(hi<l-4)),(name,b)
  boxes.append((lo,hi));print(name,x,y,np.round(hi-lo,2))
  for c,m in obj:
   f=out/f'{name}-{c}.stl'
   m.apply_translation(tr).export(f)
   jobs.append(dict(part=name,file=str(f.relative_to(root)),plate=plate,color=c))
import shutil
wheel=json.loads((root/'handles/wheel/print.json').read_text())
place('03-Spindle','handles/wheel',[r for r in wheel if r['part'].startswith('13-')],{13:(147,105)})
place('13-Controls','handles/wheel',[r for r in wheel if r['part'].startswith('125-')],{125:(245,108)})
for r in json.loads((root.parent/'Meridian-IV/print.json').read_text()):
 if r['plate'][:2] not in ('03','05') or r['part'][:2] in ('13','15','16'):continue
 src=root/'shuttle' if r['part'][:2]=='60' else root.parent/'Meridian-IV'
 shutil.copy(src/r['file'],root/r['file']);jobs.append(r)
place('05-Slide','shuttle',[r for r in json.loads((root/'shuttle/print.json').read_text()) if r['part'].startswith('140')],{140:(245,229)})
place('11-Trial','shuttle',[dict(part='141-Trial',file='Guide-trial-N.stl',color='N'),dict(part='140-Selector',file='layout/140-Selector-G.stl',color='G')],{141:(165,110),140:(245,229)})
for dir,label in [('jaws','12-Bench'),('handles','13-Controls')]:
 p=root/dir/'print.json'
 if not p.exists():continue
 rows=json.loads(p.read_text())
 if dir=='jaws':
  for r in rows:
   if r['part']=='01-Bed':
    fn='layout/'+Path(r['file']).name
    shutil.copy(root/dir/r['file'],root/fn)
    jobs.append(dict(**{**r,'file':fn},plate='01-Bed'))
  rows=[r for r in rows if r['part']!='01-Bed']
  centers={104:(278,65),114:(278,144),100:(177,65),110:(177,144),101:(248,236),111:(248,269),102:(125,236),112:(185,236),103:(290,236),113:(290,269)}
 else:centers={120:(170,65),121:(170,125)}
 place(label,dir,rows,centers)
(root/'print.json').write_text(json.dumps(jobs,indent=2))
