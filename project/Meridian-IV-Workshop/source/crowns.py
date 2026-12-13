"""Cut eight rounded hexes, keeping the original bores and all mating datums."""
from pathlib import Path
import json,shutil, numpy as np,trimesh as tm
D=Path(__file__).resolve().parents[1];base=D.parent/'Meridian-IV';out=D/'crowns'
for k in ('solids','layout'):(out/k).mkdir(exist_ok=True,parents=True)
read=lambda f:json.loads((base/f).read_text())
parts=[r for r in read('print.json') if r['plate']=='06-Fasteners']
assy=[r for r in read('assembly.json') if 80<=int(r['part'].split('-')[0])<=87]
radius=7.70;flat=7.25
results=[]
for r in parts:
 name=r['part']
 if 'Crown' not in name:
  shutil.copyfile(base/r['file'],out/r['file']);continue
 path=next(i['file'] for i in assy if i['part']==name)
 original=tm.load(base/path)
 center=original.bounds.mean(0).round(3)
 def cyl(rad,n,angle=0):
  m=tm.creation.cylinder(radius=rad,height=18,sections=n)
  m.apply_transform(tm.transformations.rotation_matrix(angle,[0,0,1]))
  return m.apply_translation(center)
 m=tm.boolean.intersection([original,cyl(flat/np.cos(np.pi/6),6,np.pi/6),cyl(radius,144)],engine='manifold')
 def distances(obj):return np.linalg.norm(obj.vertices[:,:2]-center[:2],axis=1)
 bore=distances(original);bore=bore[bore<7]
 assert m.is_volume and m.euler_number==0 and np.allclose(np.sort(bore),np.sort(distances(m)[distances(m)<7]))
 sweep=distances(m).max()
 assert sweep<=radius+.0001 and flat-max(bore)>2 and m.volume<original.volume
 m.export(out/path)
 lay=tm.load(base/r['file'])
 assert np.allclose(lay.extents,original.extents)
 m.apply_translation(lay.bounds.mean(0).round(3)-center)
 m.export(out/r['file'])
 assert tm.load(out/r['file']).is_volume
 results.append(dict(part=name,axis=center[:2].tolist(),sweep_radius=round(sweep,4),bore_radius=round(max(bore),4),min_wall=round(flat-max(bore),4),outer_margin=round(43-abs(center[1])-sweep,4)))
assert len(results)==8 and len(parts)==16
for name,data in [('assembly',assy),('print',parts)]: (out/(name+'.json')).write_text(json.dumps(data,indent=2))
(D/'reports/crowns.json').write_text(json.dumps(dict(units='mm',across_flats=2*flat,parts=results),indent=2))
print(results[0])
