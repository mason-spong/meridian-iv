"""Plane stress compliance screen. A 2D section model with actual thickness integrated from side slices."""
# Q4 solver adapted from Meridian IV Workshop jaws/load_jaws.py.
import sys, math, hashlib, json
from math import sqrt, pi
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon
import trimesh, manifold3d as m
D=Path(__file__).resolve().parent
src=Path(sys.argv[1]) if len(sys.argv)>1 else D.parent/'mounts'
digest=hashlib.sha256()
def read(name):
 volumes=[]
 for p in sorted((src/'installed').glob(name+'-*.stl')):
  digest.update(p.read_bytes())
  v=trimesh.load_mesh(p)
  assert v.is_volume
  solid=m.Manifold(m.Mesh64(np.asarray(v.vertices,float),np.asarray(v.faces,np.uint64)))
  volumes.append(solid)
 assert volumes
 return m.Manifold.batch_boolean(volumes,m.OpType.Add).translate((-24,0,0))
shell=read('100-Anchor')
nut=read('101-Shoe-nut')
def area_at(z):
 return (shell.slice(z-.0001)^nut.slice(z+.0001)).area()
bearing=area_at(-76)
assert bearing>100

from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from shapely import contains_xy,prepare
def solve(step=.5,force=10,E=1200.,nu=.33):
 # 4-node bilinear quadrilaterals with standard 2×2 Gauss integration.
 yz=np.array([[y,z] for z in np.arange(-90,42,step) for y in np.arange(-110,-37,step)])
 mid=yz+step/2
 thick=np.zeros(len(mid))
 s=shell.rotate((0,-90,0))
 dx=.25
 for u in np.arange(-14+dx/2,14,dx):
  for path in s.slice(u).to_polygons():
   a=Polygon(path);prepare(a)
   thick+=dx*(1 if a.exterior.is_ccw else -1)*contains_xy(a,-mid[:,1],mid[:,0])
 assert min(thick)>=0
 cells=yz[thick>0]
 h=thick[thick>0]
 points=cells[:,None,:]+step*np.array([[[0,0],[1,0],[1,1],[0,1]]])
 nodes,ids=np.unique(points.reshape(-1,2),return_inverse=True,axis=0)
 ids=ids.reshape(-1,4)
 eqs=(ids[:,:,None]*2+np.array([0,1])).reshape(-1,8)
 mat=E/(1-nu*nu)*np.array([[1,nu,0],[nu,1,0],[0,0,(1-nu)/2]])
 K=np.zeros((8,8))
 def grad(x,y):
  b=np.zeros((3,8))
  b[0,::2]=np.array([y-1,1-y,y+1,-1-y])/(2*step)
  b[1,1::2]=np.array([x-1,-1-x,1+x,1-x])/(2*step)
  b[2,::2]=b[1,1::2]
  b[2,1::2]=b[0,::2]
  return b
 for x in [-1/sqrt(3),1/sqrt(3)]:
  for y in [-1/sqrt(3),1/sqrt(3)]:
   b=grad(x,y)
   K+=step*step/4*(b.T@mat@b)
 N=2*len(nodes)
 A=coo_matrix(((K[None,:,:]*h[:,None,None]).ravel(),
   (np.repeat(eqs,8,axis=1).ravel(),np.tile(eqs,(1,8)).ravel())),shape=(N,N)).tocsr()
 loads=np.zeros(N)
 stations=[]
 for z,w,sign in [(8,9,1),(-76,11,-1)]:
  chosen=np.where((nodes[:,1]==z)&(abs(nodes[:,0]+57)<=w))[0]
  assert abs(nodes[chosen,0].mean()+57)<.001
  # Approximate projected annular bearing below the polygonal nut.
  weight=np.ones(len(chosen))
  if z<0:
   dy=nodes[chosen,0]+57
   weight=22.8-2*np.sqrt(np.maximum(8.9**2-dy**2,0))
  weight[[0,-1]]*=.5
  weight/=weight.sum()
  loads[2*chosen+1]=sign*force*weight
  stations.append(2*chosen+1)
 # Fix only rigid-body modes on the spine.
 def index(y,z):return np.argmin(np.linalg.norm(nodes-np.array([y,z]),axis=1))
 base=2*index(-95.,0.)
 hold=np.array([base,base+1,2*index(-95,-45)])
 free=np.setdiff1d(np.arange(N),hold)
 U=np.zeros(N)
 U[free]=spsolve(A[free,:][:,free].tocsc(),loads[free])
 err=float(np.abs(A@U-loads).max())
 assert err<.0001
 s1,s2,t=(mat@grad(0,0)@U[eqs].T)
 vm=np.sqrt(s1*s1-s1*s2+s2*s2+3*t*t)
 gap=loads@U/force
 assert gap>0 and abs((h.sum()*step**2)/shell.volume()-1)<.01
 r1=nodes[stations[0]//2,0]
 r2=nodes[stations[1]//2,0]
 slope=lambda k: np.polyfit(nodes[stations[k]//2,0],U[stations[k]],1)[0]
 return dict(toe_rotation_mrad=1e3*(slope(0)-slope(1)),step=step,elements=len(cells),volume=h.sum()*step**2,opening=gap,
  vm_max=vm.max(),vm_99pct=np.quantile(vm,.99),vm_peak_center=(cells[vm.argmax()]+step/2).tolist(),
  equilibrium_max_residual=err)
if __name__=='__main__':
 meshes=[]
 for h in (1.,.5,.25):
  row=solve(h)
  meshes.append(row)
  print(row,flush=True)
 clearance=meshes[-1]['opening']
 responses=[]
 for modulus in [600,1200,2000]:
  for t in [15,25,45]:
   for k in [100,500,1e6]:
    axial=clearance/10*1200/modulus+(70-3.8-t)/(modulus*pi*6.95**2)+8/(modulus*28*19)+1/k
    responses.append(dict(E_MPa=modulus,table_mm=t,contact_N_per_mm=k,compliance_mm_per_N=axial,advance_10N_deg=axial*10*120,F_30deg_N=.25/axial,settlement_to_half_force_from_10N_mm=axial*5))
 out=dict(frame_nut_sha256=digest.hexdigest(),frame_volume=shell.volume(),actual_nut_contact_mm2=bearing,
          pressure_MPa_at_10N=dict(nut=10/bearing,upper_pad=10/(28*19),cup=10/(pi*9.4**2),tip=10/(pi*3.7**2)),
          E_MPa=1200,nu=.33,F_N=10,meshes=meshes,responses=responses)
 (D/'frame.json').write_text(json.dumps(out,indent=2)+'\n')
