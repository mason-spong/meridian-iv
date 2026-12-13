"""Cross-check every displayed destination against the corresponding editable 3MF."""
import sys,json
from pathlib import Path
d=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(d/'source'))
import trays
parts=trays.solids()
jobs=trays.read(d/'reports/trays.json')+[trays.read(p) for p in (d/'reports').glob('Pair-*.layout.json')]
allparts=[]
for j in jobs:
 if j['name'][:2] not in ('00','01','06','07','12','13','Pa'):continue
 p=d/('paired' if j['name'].startswith('Pair') else 'plates')/(j['name']+'.3mf')
 result=trays.project(p,parts)
 for r in result['objects']:
  old=next(o for o in j['objects'] if o['n']==r['n'])
  assert json.loads(json.dumps(r))==old,(p,r["n"])
  if 'rot' in r or r['n']==55:allparts.append(r['n'])
 print(j['name'],len(result['objects']),result['residual'],flush=True)
assert len(set(allparts))==len(allparts)
assert set(allparts)==set(map(int,trays.read(d/'source/paths.json')))-{-55}
print('Verified',len(allparts),'printable parts with a unique destination including optional covers.')
