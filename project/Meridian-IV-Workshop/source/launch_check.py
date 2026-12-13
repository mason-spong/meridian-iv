"""Narrow-phase validation of the first stroke, from the browser's rigid transforms.
Run transfer.cjs in scratch, then supply its launch.json as argument.
"""
from pathlib import Path
import json,itertools,sys,numpy as np,hashlib
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D.parent/'Meridian-IV'))
from full_verify import M,tm,m,check
parts={}
for folder in [D.parent/'Meridian-IV',D/'jaws',D/'handles',D/'handles/wheel',D/'shuttle',D/'crowns']:
 for row in json.loads((folder/'assembly.json').read_text()):
  n=int(row['part'].split('-')[0])
  if folder.name=='Meridian-IV' and (n in (1,13,15,16,60) or 80<=n<=87):continue
  path=D/'pointer/40-Saddle-G.stl' if n==40 and row['color']=='G' else folder/row['file']
  t=tm.load_mesh(path);assert t.is_volume
  parts[n]=parts.get(n,M())+M(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))
key=tm.load_mesh(D.parent/'Meridian-IV/layout/55-Dial-key-G.stl')
parts[55]=M(m.Mesh64(np.array(key.vertices,float),np.array(key.faces,np.uint64))).rotate((0,-90,0)).translate((311.4,-2,57.6))
frames=json.load(open(sys.argv[1]));tested=set();contacts=[]
assert len(frames)==81 and len(frames[0])==65
for k,frame in enumerate(frames):
 pos={int(n):np.array(v).reshape((4,4)).T for n,v in frame.items()}
 solids={n:parts[n].transform(a[:3]) for n,a in pos.items()}
 boxes={n:s.bounding_box() for n,s in solids.items()}
 for i,j in itertools.combinations(sorted(solids),2):
  a,b=boxes[i],boxes[j]
  if any(a[u+3]<=b[u] or b[u+3]<=a[u] for u in range(3)):continue
  key=(i,j,*np.round((np.linalg.inv(pos[i])@pos[j]).ravel(),6))
  if key in tested:continue
  tested.add(key)
  vol=check(solids[i],solids[j])
  if vol>.001:contacts.append([k,i,j,round(vol,6)])
print('steps, distinct box candidates, intersections',len(frames),len(tested),contacts[:4])
assert not contacts
data=dict(scope='Sampled centered release to flight. Nominal 25 mm tabletop and installed clamps. Tests cover rigid meshes, not print tolerances or every possible pose.',frames=len(frames),narrow_phase_tests=len(tested),threshold_mm3=.001,contacts=contacts,paths_sha256=hashlib.sha256((D/'source/paths.json').read_bytes()).hexdigest())
(D/'reports/launch.json').write_text(json.dumps(data,indent=2)+'\n')
