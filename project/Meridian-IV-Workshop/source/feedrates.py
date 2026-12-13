"""Audit positive-extrusion linear XY command feed rates in the upper feed screw."""
import hashlib,re,json,sys
from pathlib import Path
D=Path(__file__).resolve().parents[1]/'reports'
p=Path(sys.argv[1])
result=json.loads((D/'print-stability.json').read_text())
assert hashlib.sha256(p.read_bytes()).hexdigest()==result['gcode_sha256']
z=0;obj=None;feat=None;F=0;stats={}
for raw in p.open():
 if raw.startswith('; Z_HEIGHT:'):z=float(raw.split()[-1])
 if z<160:continue
 if raw.startswith('; start printing object, unique label id:'):obj=int(raw.split()[-1]);feat=None
 if raw.startswith('; stop printing object'):obj=None
 if raw.startswith('; FEATURE:'):feat=raw[11:].strip()
 if raw.startswith(('G1 ','G2 ','G3 ','G0 ')):
  line=raw.split(';')[0]
  args=dict(re.findall(r'([FE])(-?(?:\d*\.)?\d+)',line))
  if 'F' in args:F=float(args['F'])/60
  if obj==122 and feat and raw.startswith('G1 ') and ('X' in line or 'Y' in line) and float(args.get('E',0))>0:
   assert F>0
   band='160–200' if z<200 else '200–214' if z<214 else '214–228'
   r=stats.setdefault(band,{}).setdefault(feat,dict(lines=0,min_mm_s=1e6,max_mm_s=0))
   r['lines']+=1;r['min_mm_s']=round(min(r['min_mm_s'],F),3);r['max_mm_s']=round(max(r['max_mm_s'],F),3)
result['part_41_commanded_linear_extrusion_mm_s_by_z']=stats
print(stats)
(D/'print-stability.json').write_text(json.dumps(result,indent=2)+'\n')
