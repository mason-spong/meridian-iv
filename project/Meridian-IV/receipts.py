"""Match the local build to its verified projects and independently parse G-code."""
from pathlib import Path
import json,hashlib,zipfile,shutil,sys,concurrent.futures as cf
from collections import defaultdict
from xml.etree import ElementTree as ET
from optics.reader import paths
import numpy as np
D=Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
def receipt(p):
 verified=next(f for f in sorted((D/'build').glob(p.stem+'-*/verified.json'),key=lambda f:f.stat().st_mtime,reverse=True) if json.loads(f.read_text())['project_sha256']==sha(p.read_bytes()))
 data=json.loads(verified.read_text())
 assert data['wall_result']=='PASS' and data['checker_sha256']==sha((D/'tools/gcode_check.py').read_bytes()),p
 shutil.copy2(verified,D/'reports'/(p.stem+'.json'))
 if not 1<=int(p.name[:2])<=7:return
 d=verified.parent/'slice'
 with zipfile.ZipFile(d/'sliced.3mf') as z:
  model=ET.fromstring(z.read('Metadata/model_settings.config'))
  names={k.get('id'):k.find("metadata[@key='name']").get('value') for k in model.findall('object')}
  ids={}
  for inst in model.iter('model_instance'):
   meta={k.get('key'):k.get('value') for k in inst}
   ids[int(meta['identify_id'])]=names[meta['object_id']]
 f=d/'plate_1.gcode';key=sha(f.read_bytes())
 assert key==data['gcode_sha256']
 out=D/'build'/('tracks-'+key);out.mkdir(exist_ok=True)
 if not (out/'receipt.json').exists():
  oid=next(iter(ids)) if len(ids)==1 else None
  def lines():
   nonlocal oid
   for l in f.open():
    if l.startswith('; start printing object, unique label id:'):oid=int(l.split()[-1])
    yield l
  g=paths(lines(),None,1e6)
  settings=next(g)
  assert not any(int(i) for i in settings['filament_is_mixed'].replace(',',';').split(';'))
  writers={k:(out/(v+'.bin')).open('wb') for k,v in ids.items()}
  buf=defaultdict(list)
  for layer,row,feat in g:
   buf[oid].append(row+(-1,))
   if len(buf[oid])>=20000:
    np.asarray(buf[oid],'<f4').tofile(writers[oid]);buf[oid].clear()
  for k,v in writers.items():np.asarray(buf[k],'<f4').tofile(v);v.close()
  h=hashlib.sha256();counts={}
  for name in sorted(ids.values()):
   b=(out/(name+'.bin')).read_bytes();counts[name]=len(b)//40;h.update(b)
  (out/'receipt.json').write_text(json.dumps(dict(objects=ids,counts=counts,records=h.hexdigest(),sha256=key)))
 print(p.name,flush=True)
 return json.loads((out/'receipt.json').read_text()),str(d)
if __name__=='__main__':
 (D/'reports').mkdir(exist_ok=True)
 with cf.ProcessPoolExecutor(5) as pool:res=list(pool.map(receipt,sorted((D/'plates').glob('*.3mf'))))
 a,b=zip(*(x for x in res if x))
 assert len(a)==7
 h=hashlib.sha256((D/'show.json').read_bytes())
 for i in json.loads((D/'show.json').read_text()):h.update((D/i['file']).read_bytes())
 (D/'optics/assembled.json').write_text(json.dumps(dict(plates=a,counts={k:v for r in a for k,v in r['counts'].items()},parts=json.loads((D/'manifest.json').read_text()),assembly=h.hexdigest()),indent=2))
 (D/'build/slices').write_text('\n'.join(b))
