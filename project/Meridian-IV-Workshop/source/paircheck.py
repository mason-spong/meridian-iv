"""Recheck paired geometry, process, range modifiers, dial marks and tower clearance."""
from pathlib import Path
import sys,json,hashlib,zipfile,xml.etree.ElementTree as ET
import numpy as np,shapely as sh,trimesh as tm
import trays
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D.parent/'Meridian-IV'))
from optics.reader import paths
read=trays.read
def config(p):
 z=zipfile.ZipFile(p); cfg=json.loads(z.read('Metadata/project_settings.config'))
 objs=ET.fromstring(z.read('Metadata/model_settings.config')).findall('object')
 ranges=ET.fromstring(z.read('Metadata/layer_config_ranges.xml')) if 'Metadata/layer_config_ranges.xml' in z.namelist() else []
 result={}
 for i,obj in enumerate(objs):
  opts={e.get('key'):e.get('value') for e in obj.findall('metadata') if e.get('key')}
  colors={a.find('metadata[@key="name"]').get('value'):next((e.get('value') for e in a.findall('metadata') if e.get('key')=='extruder'),opts.get('extruder','1')) for a in obj.findall('part')}
  dense=[(r.get('min_z'),r.get('max_z'),{q.get('opt_key'):q.text for q in r}) for k in ranges if int(k.get('id'))==i+1 for r in k]
  result[opts['name']]=[opts,colors,dense]
 return cfg,result
def validate(work):
 report=read(work/'verified.json');project=next(work.glob('Pair*.3mf'))
 numbers=project.stem.split('-')[1:]
 cfg,obs=config(project);original={}
 for n in numbers:
  a,o=config(next((D/'plates').glob(n+'-*.3mf')))
  assert a==cfg,[k for k in cfg if cfg[k]!=a.get(k)]
  original.update(o)
 assert original==obs,[(k,v,obs.get(k)) for k,v in original.items() if v!=obs.get(k)]
 g=work/'slice/plate_1.gcode';raw=g.read_bytes()
 assert hashlib.sha256(raw).hexdigest()==report['gcode_sha256']
 with g.open() as f:
  it=paths(f,None,.21);next(it);data=np.asarray([row for l,row,feat in it])
 checks={}
 for n,marks in [(13,{'W':44,'G':10}),(41,{'G':60}),(62,{'W':24,'G':1})]:
  for col,target in marks.items():
   files=list(work.glob(str(n)+'-*-'+col+'.stl'))
   if not files:continue
   t=tm.load_mesh(files[0],process=False).triangles+[165,160,0]
   ref=sh.union_all(sh.polygons(t[np.all(abs(t[:,:,2])<1e-4,axis=1),:,:2]))
   a=data[data[:,7]=='WKNBGS'.index(col)]
   a=a[(a[:,0]>ref.bounds[0]-2)&(a[:,0]<ref.bounds[2]+2)&(a[:,1]>ref.bounds[1]-2)&(a[:,1]<ref.bounds[3]+2)]
   model=sh.union_all(sh.buffer(sh.linestrings(a[:,:4].reshape(-1,2,2)),a[:,4]/2,quad_segs=10))
   def regions(shape):
    return [p for p in sh.get_parts(shape & sh.box(*ref.bounds).buffer(1)) if .1<p.area<(20 if n==62 else 15)]
   want,got=regions(ref),regions(model)
   low=min(max((p&q).area/(p|q).area for q in got) for p in want)
   checks[str(n)+col]=[target,len(want),len(got),round(low,4)]
 tower=trays.tower(raw,report)
 import base64,zlib
 u=np.frombuffer(zlib.decompress(base64.b64decode(tower)),dtype='<u2').reshape(-1,6)
 right=max(u[:,0].max(),u[:,2].max())/100+.6
 gap=min(b['x'] for b in report['boxes'].values())-right
 assert gap>5
 quality=all(a==b==c and d>=.80 for a,b,c,d in checks.values()) and report['wall_result']=='PASS'
 summary=dict(settings='identical',marks=checks,tower_gap_mm=round(gap,2),wall=report['wall_result'],quality=quality)
 (work/'screen.json').write_text(json.dumps(summary,indent=2))
 print(project.name,summary,flush=True)
if __name__=='__main__':
 for f in sys.argv[1:]:validate(Path(f).parent)
