"""Resolve printable 3MF meshes and their rigid transform from the assembled solids.
Store only transforms for shared parts, plus test meshes and tower deposition."""
import numpy as np, json,re,struct,zlib,base64,hashlib,zipfile
from pathlib import Path
import xml.etree.ElementTree as ET
from scipy.spatial.transform import Rotation
from scipy.spatial import cKDTree
D=Path(__file__).resolve().parents[1];base=D.parent/'Meridian-IV'
read=lambda p: json.loads(p.read_text())
pack=lambda b:base64.b64encode(zlib.compress(b,6)).decode()
sha=lambda b:hashlib.sha256(b).hexdigest()
num=lambda name:int(name.split('-')[0])
angles={num(i['name']):i['rotation'] for i in read(base/'manifest.json')}
angles.update({i:[0,-90,0] for i in (120,121,125)})
angles.update({i:[(0,-90,0),(0,0,0),(0,0,0),(180,0,0),(0,-90,0)][i%10] for i in [*range(100,105),*range(110,115)]})
angles[140]=[90,0,0]
def solids():
 out={}
 for root in [base,D/'handles',D/'handles/wheel',D/'jaws',D/'shuttle',D/'pointer']:
  for row in read(root/'assembly.json')+(read(root/'covers.json') if root.name=='jaws' else []):
   n=num(row['part'])
   if root==base and n in (1,13,15,16,60):continue
   v=np.frombuffer(((D/'crowns' if 80<=n<=87 else root)/row['file']).read_bytes(),dtype=[('n','3f'),('p','9f'),('tag','u2')],offset=84)['p']
   out[n,row['color']]=v.reshape(-1,3)
 return out
def tower(data,report):
 # Only positive deposition in tower features. Preserve actual XY and tool changes.
 assert sha(data)==report['gcode_sha256']
 assert b'; FEATURE: Support' not in data
 path=bytearray();tool=x=y=z=0;active=False;zs=set()
 for line in re.finditer(rb'^(?:; (?:Z_HEIGHT:|LINE_WIDTH:|FEATURE:).*|T\d+.*|G[01] .*?)$',data,re.M):
  s=line[0]
  if s.startswith(b'; FEATURE:'):active=s.startswith(b'; FEATURE: Prime tower')
  elif s.startswith(b'; Z_HEIGHT:'):z=float(s.split()[-1]);active=False
  elif s.startswith(b'; LINE_WIDTH:'):width=float(s.split()[-1])
  elif s.startswith(b'T'):
   t=int(re.match(rb'T(\d+)',s)[1])
   if t<6:tool=t
  elif b'X' in s or b'Y' in s:
   d={k:float(v) for k,v in re.findall(rb'([XYE])([-+.\d]+)',s.split(b';')[0])}
   u,v=d.get(b'X',x),d.get(b'Y',y)
   if active and d.get(b'E',0)>0 and (u,v)!=(x,y):
    assert min(x,y,u,v)>0 and max(x,u)<100 and max(v,y)<315,(x,y,u,v)
    zs.add(z);path.extend(struct.pack('<5HBB',*[round(q*100) for q in (x,y,u,v,z,width)],tool))
   x,y=u,v
 assert len(zs)==report['tower_layers'],(len(zs),report['tower_layers'])
 return pack(path) if path else ''
def matrix(e):
 t=np.eye(4);t[:3]=np.fromstring(e.get('transform','1 0 0 0 1 0 0 0 1 0 0 0'),sep=' ').reshape(4,3).T
 return t
def project(path,source):
 archive=zipfile.ZipFile(path)
 conf=json.loads(archive.read('Metadata/project_settings.config'))
 report=read((D/'reports' if path.parent.name!='sample' else D/'sample')/(path.stem+'.json'))
 assert report['project_sha256']==sha(path.read_bytes()) and conf['enable_support']=='0'
 assert conf['printable_area']==['0x0','330x0','330x320','0x320']
 main=ET.fromstring(archive.read('3D/3dmodel.model'))
 settings=ET.fromstring(archive.read('Metadata/model_settings.config'))
 assert not settings.findall('.//metadata[@key="enable_support"]')
 objects=[];worst=0
 for item in main.findall('.//{*}item'):
  oid=item.get('objectid')
  cfg=settings.find('object[@id="'+oid+'"]')
  name=cfg.find('metadata[@key="name"]').get('value');n=num(name)
  obj=main.find('.//{*}object[@id="'+oid+'"]')
  pieces={};meshMap={}
  for comp in obj.findall('.//{*}component'):
   file=next(v for k,v in comp.attrib.items() if k.endswith('}path')).lstrip('/')
   if file not in meshMap:meshMap[file]=ET.fromstring(archive.read(file))
   cid=comp.get('objectid')
   mesh=meshMap[file].find('.//{*}object[@id="'+cid+'"]/{*}mesh')
   col=cfg.find('part[@id="'+cid+'"]/metadata[@key="name"]').get('value')[-2]
   assert col in 'WKNBGS' and col not in pieces,(col,name)
   m=matrix(item)@matrix(comp)
   p=np.array([[float(q.attrib[k]) for k in 'xyz'] for q in mesh.find('{*}vertices')])@m[:3,:3].T+m[:3,3]
   pieces[col]=p,mesh
  vertices=np.vstack([a for a,b in pieces.values()]);lo=vertices.min(0);hi=vertices.max(0)
  assert abs(lo[2])<.001 and min(lo[:2])>=0 and hi[0]<=330 and hi[1]<=320,(name,lo,hi)
  row=dict(n=n,name=name,lo=lo.round(5).tolist(),hi=hi.round(5).tolist())
  if n in angles:
   R=Rotation.from_euler('xyz',angles[n],degrees=True).as_matrix()
   raw={col:source[n,col]@R.T for col in pieces}
   off=lo-np.vstack(list(raw.values())).min(0)
   for col,(p,_) in pieces.items():
    a=raw[col]+off
    # Two-sided check including narrow inlays on the same common frame.
    err=max(cKDTree(a).query(p)[0].max(),cKDTree(p).query(a)[0].max())
    assert err<.001,(name,col,err)
    worst=max(worst,err)
   row.update(rot=angles[n],offset=off.round(7).tolist())
  else:
   extra={}
   for col,(p,mesh) in pieces.items():
    ij=np.array([[int(q.attrib[k]) for k in ('v1','v2','v3')] for q in mesh.find('{*}triangles')])
    extra[col]=pack(p[ij].astype('<f4').tobytes())
   row['extra']=extra
  objects.append(row)
 return dict(name=path.stem,layer=float(conf['layer_height']),grams=report['grams'],hours=report['time'],objects=objects,
             towerMass=report['tower_g'],towerLayers=report['tower_layers'],residual=worst,project=report['project_sha256'])
if __name__=='__main__':
 src=solids();catalog=[]
 for p in sorted((D/'plates').glob('*.3mf'))+[D/'sample/14-Joint.3mf']:
  row=project(p,src)
  print(p.stem,len(row['objects']),row['residual'],flush=True)
  catalog.append(row)
 (D/'reports/trays.json').write_text(json.dumps(catalog,separators=(',',':')))
 # Reuse prior extraction only if both input hashes still match.
 for row in catalog:
  plate=row['name']
  report=read((D/'sample' if plate=='14-Joint' else D/'reports')/(plate+'.json'))
  cache=D/'reports/towers'/(plate+'.json')
  cache.parent.mkdir(exist_ok=True)
  if not cache.exists():
   for folder in [D.parent/'trial',D.parent/'check',D.parents[1]/'session',D.parents[1]/'m4']:
    for f in folder.glob('build/'+plate+'-*/verified.json'):
     if read(f).get('project_sha256')!=row['project']:continue
     deposit=tower((f.parent/'slice/plate_1.gcode').read_bytes(),report)
     cache.write_text(json.dumps(dict(hash=report['gcode_sha256'],segments=deposit)))
  saved=read(cache);assert saved['hash']==report['gcode_sha256']
