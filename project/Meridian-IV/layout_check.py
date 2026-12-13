import plates,json,itertools
from pathlib import Path
for f in ['print','trial']:
 g={}
 for r in json.load(open(f+'.json')):
  r['file']=Path(r['file'])
  g.setdefault(r['plate'],[]).append(r)
 for plate,rows in g.items():
  b=plates.boxes(rows)
  for (n,p),(m,q) in itertools.combinations(b.items(),2):
   h=max(max(u[0]-v[1],v[0]-u[1]) for u,v in zip(p[:2],q[:2]))
   if h<2:print(plate,n,m,h)
