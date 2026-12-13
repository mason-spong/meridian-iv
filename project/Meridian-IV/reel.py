"""One tool. Three longitudinal passes, four pairs of shoulders on a reel.
The flanks clear radial engagement to .30 by construction. No force model."""
from core import *
import csv
centers=[14,10,-10,-14]
def depth(d):
 return np.where(d<=.53,.3,np.where(d<=.75,.08+np.sqrt(np.maximum(0,.22**2-(d-.53)**2)),0))
def build():
 u=np.arange(-4000,4001)/100
 d=depth(np.maximum(0,np.abs(u)-6))
 for a in centers:d=np.maximum(d,depth(np.abs(u-a)))
 # through .30 infeed the lip undercut makes an overhang; union of its XY projections governs width
 pts=np.array([(146+x,13-v) for x,v in zip(u,d)])
 from shapely.geometry import LineString
 w=lathe(list(LineString(pts).simplify(.0001).coords))
 arr=json.loads((D/'assembly.json').read_text())
 for r in arr:
  if r['part'][:2] in ('12','21'):
   t=tm.load(D/r['file'])
   w-=M(m.Mesh64(np.asarray(t.vertices,float),np.asarray(t.faces,np.uint64)))
 raw(w).export(D/'solids/99-Wax.stl')
 arr.append(dict(part='99-Wax',group='spindle',hex='#C67549',color='Wax',file='solids/99-Wax.stl',explode=[0,0,77]))
 (D/'show.json').write_text(json.dumps(arr,indent=2))
 runs=[]
 for x in [6]+centers:
  for p in [1,2,3]:runs.append(dict(start=x,end=-6 if x==6 else x,depth=p/10,turns=63 if x==6 else 3))
 assert sum(v['turns'] for v in runs)==225
 (D/'plan.json').write_text(json.dumps(runs))
 (D/'trace.json').write_text(json.dumps(centers))
 np.savetxt(D/'profile.csv',np.array([u,13-d]).T,delimiter=',',fmt='%.5f',header='offset_mm,ideal_radius_mm',comments='')
if __name__=='__main__':build()
