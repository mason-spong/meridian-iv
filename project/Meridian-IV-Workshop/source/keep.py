"""The installed key and spare insert are part of the 00 fit job.
Keep the actual job coordinates and only the two usable parts in the viewer.
"""
import base64,struct,zlib,hashlib

def select(job):
 rows={r['n']:r for r in job['objects']}
 job['objects']=[rows[55],rows[90]]
 job['partial']=True
 # Invert the key's STL-to-wheel transform from turning.js. STL to
 # plate is a translation. Compare actual printed points at build time.
 key=rows[55]
 del key['extra']
 key.update(rot=[0,90,0],offset=[107.4,162,311.4])

def filter_layers(job,layer):
 # Every path is a restart followed by signed XY deltas in 25 um units.
 # Retain complete runs. The two parts have disjoint footprint boxes,
 # with at least 5 mm of air to every other object in their vicinity.
 raw=zlib.decompress(base64.b64decode(layer['encoded']))
 indexes=layer['index'];out=bytearray();ends=[0];counts={55:0,90:0}
 def part(x,y):
  for r in job['objects']:
   if all(r['lo'][i]-.5<=v*.025<=r['hi'][i]+.5 for i,v in enumerate((x,y))):return r['n']
 for start,end in zip(indexes,indexes[1:]):
  p=start;active=None
  while p<end:
   dx,dy=struct.unpack_from('<hh',raw,p)
   if dx==-32768:
    x,y,width,tool=struct.unpack_from('<HHBB',raw,p+2)
    active=part(x,y)
    if active:
     assert tool=={55:4,90:0}[active],(active,tool)
     out.extend(raw[p:p+8])
    p+=8
   else:
    x+=dx;y+=dy
    assert active==part(x,y),'Unexpected crossing in plate 00'
    if active:
     out.extend(raw[p:p+4]);counts[active]+=1
    p+=4
  ends.append(len(out))
 while ends[-1]==ends[-2]:ends.pop()
 assert all(counts.values()) and layer['levels'][len(ends)-2]==20
 layer.update(index=ends,levels=layer['levels'][:len(ends)-1],segments=sum(counts.values()),encoded=base64.b64encode(zlib.compress(out,6)).decode())

def check(folder,trays):
 import json
 routes=set(map(int,json.loads((folder/'source/paths.json').read_text())))
 moving=[r['n'] for j in trays for r in j['objects'] if 'rot' in r]
 assert len(moving)==len(set(moving)) and set(moving)|{-55}==routes
 for j in trays:
  p=folder/('paired' if j['name'].startswith('Pair-') else 'plates')/(j['name']+'.3mf')
  assert j['project']==hashlib.sha256(p.read_bytes()).hexdigest()
 # The archived geometry that feeds turning.js must still match the
 # deposited key. Vertex ordering may differ between 3MF and STL.
 import numpy as np
 from scipy.spatial import cKDTree
 stl=(folder.parent/'Meridian-IV/layout/55-Dial-key-G.stl').read_bytes()
 raw=np.frombuffer(stl,dtype=[('n','3f'),('p','9f'),('tag','u2')],offset=84)['p'].reshape(-1,3)
 samples=json.loads((folder/'reports/trays.json').read_text())
 key=next(r for j in samples if j['name']=='00-Check' for r in j['objects'] if r['n']==55)
 target=np.frombuffer(zlib.decompress(base64.b64decode(key['extra']['G'])),dtype='<f4').reshape(-1,3)
 active=next(r for j in trays for r in j['objects'] if r['n']==55)
 x,y,z=raw.T
 assert active['rot']==[0,90,0]
 projected=np.column_stack((x+57.6,y-2,z-311.4))+active['offset']
 assert max(cKDTree(a).query(b)[0].max() for a,b in [(projected,target),(target,projected)])<.001
