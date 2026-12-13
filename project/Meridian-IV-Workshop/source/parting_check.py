"""Ideal seated fit and sampled withdrawal against CAD, in mm.
Straight full-turn grooves are axisymmetric. Revolve the simulated profile
at the same angular resolution as the viewer over 3 mm around either rim.
The separate end fit check uses the common original CAD socket surfaces.
"""
from pathlib import Path
import json,subprocess
import manifold3d as mf
import numpy as np
import trimesh as tm
here=Path(__file__).resolve().parent
src=here.parents[1]/'Meridian-IV/solids'
cases=json.loads(subprocess.check_output(['node','-e',r"""
const {WaxBench,BENCH}=require('./engine.js');
let probes=[];
for(const D of [24,25,26])for(const x of [-28,-8.275,0,7.65,28]){
 const s=new WaxBench(D,0,.2,.5);
 s.x=x;s.sx=x;s.crank();s.depth(.6);s.tick(30);
 if(!s.parted)throw Error('No break '+D+' '+x+' '+s.message);
 const c=s.parted;
 const rec={D,x,lo:c.left,hi:c.right,max:c.limit,r:Array.from(s.mean),frames:[]};
 s.withdraw();
 for(let i=0;i<200;i++){
  let prev=s.d;
  s.tick(1/240);
  if(prev!==s.d||i===0||c.rate||i===199)rec.frames.push([s.d,c.angle]);
 }
 if(c.angle!==c.limit)throw Error('No settlement');
 probes.push(rec)
}
console.log(JSON.stringify(probes));
"""],cwd=here))
def stl(n):
 t=tm.load(src/(n+'.stl'))
 m=mf.Manifold(mf.Mesh(t.vertices.astype(np.float32),t.faces.astype(np.uint32)))
 assert m.status()==mf.Error.NoError
 return m
def tilt(m,a):return m.translate((-186,0,-91)).rotate((0,-np.degrees(a),0)).translate((186,0,91))
wax,driver,live,tool=map(stl,['99-Wax','12-Spur-Arbor-S','21-Live-Centre-S','61-Scraper-W'])
tail=wax^mf.Manifold.cube((11,30,30)).translate((176,-15,85))
assert abs((wax^driver).volume())<1e-7 and abs((wax^live).volume())<1e-7
assert max(abs((tilt(tail,a)^live).volume()) for a in np.linspace(0,.06,81))<1e-7
def cutter(x,d,R):
 return tool.translate((x,13-R+d,0))
def body(f,side):
 ri=f['D']/2-.5; edge=f['lo' if side<0 else 'hi']; pts=[]
 for i,d in enumerate(f['r']):
  u=116+.05*i
  if (u-edge)*side<-.00001 or abs(u-edge)>3:continue
  pts.append((f['D']/2-d,u))
 shape=[(ri,pts[0][1]),*pts,(ri,pts[-1][1])]
 m=mf.CrossSection([np.array(shape,dtype=np.float64)]).revolve(144).rotate((0,90,0)).translate((0,0,100))
 assert m.volume()>0
 return m
for f in cases:
 assert f['max']<=.06
 left,right=body(f,-1),body(f,1)
 for d,a in f['frames']:
  blade=cutter(f['x'],d,f['D']/2)
  moving=tilt(right,a)
  for b,c in ((moving,blade),(left,blade),(left,moving)):
   overlap=abs((b^c).volume())
   assert overlap<1e-7,(f['D'],f['x'],d,a,overlap)
print('Checked',len(cases),'annular cuts against scraper 61 and the opposite rim. Checked the end sockets against 12 and 21.')
