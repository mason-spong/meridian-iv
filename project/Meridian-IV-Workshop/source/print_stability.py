"""Print-stage compliance sensitivity from the saved 03+04 deposition paths.
Run with the project shapely/numpy environment. No empirical pass verdict.
"""
import numpy as np,shapely as sh,struct,zlib,base64,json,hashlib
from pathlib import Path
D=Path(__file__).resolve().parents[1]
P='Pair-03-04'
read=lambda p:json.loads((D/'reports'/p).read_text())
a=read('layers/'+P+'.json')
report=read(P+'.json')
assert a['hash']==report['gcode_sha256']
assert hashlib.sha256((D/'paired'/(P+'.3mf')).read_bytes()).hexdigest()==report['project_sha256']
blob=memoryview(zlib.decompress(base64.b64decode(a['encoded'])))
objects={r['n']:r for r in read(P+'.layout.json')['objects'] if r['n'] in [11,22,41]}
def sections(i):
 rows={n:[] for n in objects}
 p,end=a['index'][i:i+2]
 while p<end:
  dx,dy=struct.unpack_from('<hh',blob,p)
  if dx==-32768:
   _,x,y,w,t=struct.unpack_from('<hHHBB',blob,p);p+=8
   hits=[n for n,r in objects.items() if r['lo'][0]-1<x/40<r['hi'][0]+1 and r['lo'][1]-1<y/40<r['hi'][1]+1]
   assert len(hits)<=1
   continue
  if hits:rows[hits[0]].append((x/40,y/40,(x+dx)/40,(y+dy)/40,w*.01))
  x+=dx;y+=dy;p+=4
 return rows
def moments(rows):
 a=np.asarray(rows)
 poly=sh.union_all(sh.buffer(sh.linestrings(a[:,:4].reshape(-1,2,2)),a[:,4]*.5,quad_segs=4))
 parts=sh.get_parts(poly)
 rings=sh.get_rings(parts)
 xy,id=sh.get_coordinates(rings,return_index=True)
 xy-=np.array(poly.centroid.coords[0])
 keep=id[1:]==id[:-1]
 x,y=xy[:-1][keep].T;u,v=xy[1:][keep].T
 d=x*v-u*y
 # GEOS ring orientation can differ for non-overlapping components.
 orient=np.where(sh.is_ccw(rings),1.,-1.)
 outer=np.ones(len(rings))*-1
 outer[np.cumsum(np.r_[0,1+sh.get_num_interior_rings(parts)[:-1]])]=1
 d*=orient[id[:-1][keep]]*outer[id[:-1][keep]]
 assert abs(d.sum()*.5-poly.area)<1e-5
 xx=np.sum((x*x+x*u+u*u)*d)/12
 yy=np.sum((y*y+y*v+v*v)*d)/12
 xy0=np.sum((2*x*y+x*v+u*y+2*u*v)*d)/24
 return poly.area,np.linalg.eigvalsh([[xx,xy0],[xy0,yy]])[0],np.linalg.norm(xy,axis=1).max()
rows={n:[] for n in objects}
for i,z in enumerate(a['levels']):
 if i%5 and i!=len(a['levels'])-1:continue
 for n,paths in sections(i).items():
  if paths:rows[n].append((z,*moments(paths)))
out={}
for n,r in objects.items():
 H=round(r['hi'][2]/.2+.001)*.2
 z,area,I,radius=np.array(rows[n]).T
 assert abs(z[-1]-H)<=1.01
 grid=np.arange(.1,H,.2)
 second=np.interp(grid,z-.1,I)
 # Worst principal axis in each layer, Euler-Bernoulli. Integrate unit
 # end load against unit virtual end load for each growing cantilever.
 record={}
 for E in [500,1000,2060]:
  cases={}
  for h in [k for k in [80,120,160,200] if k<H]+[H]:
   C=np.sum(np.maximum(h-grid,0)**2/second)*.2/E
   cases[round(h,1)]={'mm_per_N':round(C,5),'drift_mm_at_0.05N':round(C*.05,5),'force_N_for_0.10mm':round(.1/C,5)}
  record[E]=cases
 out[r['name']]=dict(height_mm=round(H,2),nominal_base_area_mm2=round(area[0],2),nominal_base_span_mm=round(radius[0]*2,2),
   base_bending_kPa_at_0_05N=round(1000*.05*H*radius[0]/I[0],4),compliance_by_E_MPa_then_height_mm=record)
 print(r['name'],area[0],record[1000],flush=True)
result=dict(project_sha256=report['project_sha256'],gcode_sha256=a['hash'],scope='Nominal bead footprint and fixed-base cantilever bending. Layer 1 then every fifth layer, plus last plate layer. Interpolated minimum principal second moments, perfect bonding, static lateral force at the current top. The first-layer bending estimate is nominal full contact, not peel strength.',
 assumptions='500 and 1000 MPa are sensitivity cases. 2060 MPa is a printed PLA Basic Z coupon reference only. No measured hot modulus, nozzle force, surface bond, ringing or dynamic amplification. The 0.10 mm displacement reference and 0.05 N load are illustrative. No physical pass inferred.',
 reference='https://store.bblcdn.eu/s8/default/073e722a4aa44f7cbfdc419d597475cc/Bambu_PLA_Basic_Technical_Data_Sheet.pdf',parts=out)
(D/'reports/print-stability.json').write_text(json.dumps(result,indent=2)+'\n')
