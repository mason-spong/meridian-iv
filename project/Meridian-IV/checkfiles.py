"""Check the delivered project archives against their reports and source meshes."""
from core import *
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import hashlib
from scipy.spatial import cKDTree
V=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
files=json.loads((D/'print.json').read_text())+json.loads((D/'trial.json').read_text());n=0
for f in sorted((D/'plates').glob('*.3mf')):
 report=json.load(open(D/'reports'/(f.stem+'.json')))
 assert report['project_sha256']==V(f) and report['checker_sha256']==V(D/'tools/gcode_check.py')
 assert report['wall_failures']==0 and report['max_air_mm']==1
 rows={Path(r['file']).name for r in files if r['plate']==f.stem}
 ids={}
 with ZipFile(f) as z:
  assert z.testzip() is None and not any(s.endswith('.gcode') for s in z.namelist())
  for s in z.namelist():
   if not s.startswith('3D/Objects/') or not s.endswith('.model'):continue
   for o in ET.fromstring(z.read(s)).findall('.//{*}object'):
    pts=np.array([[float(p.get(c)) for c in 'xyz'] for p in o.findall('.//{*}vertex')])
    ids[o.get('id')]=pts
  for part in ET.fromstring(z.read('Metadata/model_settings.config')).findall('.//part'):
   d={x.get('key'):x.get('value') for x in part.findall('metadata')}
   name=d['source_file'];rows.remove(name)
   p=ids[part.get('id')]
   mesh=tm.load(D/'layout'/name)
   assert mesh.is_volume and mesh.is_watertight and mesh.is_winding_consistent,name
   # Compare local vertices irrespective of centering and the order of Studio's facets.
   V1=p-(p.min(0)+p.max(0))/2
   V2=mesh.vertices-mesh.bounds.mean(0)
   dist=max(cKDTree(V1).query(V2)[0].max(),cKDTree(V2).query(V1)[0].max())
   assert dist<.001,(name,dist)
   n+=1
 assert not rows
 print(f.name,report['wall_result'],report['longest_wall_mm'],'mm')
print(n,'material meshes match the print archives')
assert len(files)==n
