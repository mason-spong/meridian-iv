"""Compare checked candidate pairs against the original Bambu Studio reports."""
from pathlib import Path
import json,sys,itertools
D=Path(__file__).resolve().parent.parent/'reports'
read=lambda f:json.loads(f.read_text())
base={f.stem[:2]:read(f) for f in sorted(D.glob('[0-9][0-9]-*.json'))}
assert len(base)==11
keys=['seconds','grams','tower_g','toolchange_markers']
def total(rows):
 return dict(jobs=len(rows),**{k:round(sum(r[k] for r in rows),2) for k in keys})
def delta(a,b):
 return {k:round(a[k]-b[k],2) for k in a}
cases={}
for f in sorted(Path(sys.argv[1]).glob('Pair-*/verified.json')):
 name=next(f.parent.glob('Pair-*.3mf')).stem
 pair=read(f);nums=name.split('-')[1:];q=f.with_name('screen.json')
 screen=read(q) if q.exists() else None
 old=total([base[i] for i in nums]);new=total([pair])
 assert name not in cases
 cases[name]=dict(replaces=nums,separate=old,paired=new,saved=delta(old,new),
   project_sha256=pair['project_sha256'],gcode_sha256=pair['gcode_sha256'],
   wall_result=pair['wall_result'],max_wall_air_mm=pair['longest_wall_mm'],max_bridge_mm=pair['longest_bridge'][0][0],screen=screen)
valid=[n for n,r in cases.items() if r['wall_result']=='PASS' and (r['screen'] or {}).get('quality')]
def plans():
 for k in range(1+len(valid)):
  for names in itertools.combinations(valid,k):
   used=[i for n in names for i in cases[n]['replaces']]
   if len(set(used))==len(used):
    yield names,total([v for i,v in base.items() if i not in used]+[cases[n]['paired'] for n in names])
names,fast=min(plans(),key=lambda x:x[1]['seconds'])
assert len(cases)==6 and names==('Pair-02-05','Pair-03-04')
for name in names:
 assert cases[name]['project_sha256']==read(D/(name+'.json'))['project_sha256']
 cases[name]['layout_residual_mm']=read(D/(name+'.layout.json'))['residual']
old=total(list(base.values()))
data=dict(scope='Bambu Studio 02.09.02.65 H3C estimates, separate trials included, optional 14 excluded. Fastest disjoint passing combination among six tested pairs. No physical qualification.',
 method='XY translations only. 9 mm box spacing. Sampled wall-over-air limit 1 mm. Marks give expected, designed, sliced feature counts and lowest intersection over union. Null screen means skipped as slower. Tool changes count CP TOOLCHANGE START markers.',
 review='Studio emitted T65535 during end processing and the original Fine slice had TPU285 configuration diagnostics. Check tool mapping and resolve local slice diagnostics before sending.',
 qualification=['00','11','07'],original=old,paired=fast,saved=delta(old,fast),chosen=names,trials=cases)
(D/'optimization.json').write_text(json.dumps(data,indent=2)+'\n')
print(old,fast,data['saved'])
