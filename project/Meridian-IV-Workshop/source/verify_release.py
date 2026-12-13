"""Sample the reversible display motion against assembly STLs via manifold3d."""
from pathlib import Path
import sys,subprocess,json,itertools,hashlib
import numpy as np
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D.parent/'Meridian-IV'))
import full_verify as fv
from full_verify import M, tm, m, check
fv.load()
p=fv.parts.copy()
from pointer import pointer
p[40]+=pointer()
for i in range(80,88):del p[i]
for k in (1,15,16,13,60):del p[k]
for folder in ['jaws','handles','handles/wheel','shuttle','crowns']:
 f=D/folder
 for row in json.loads((f/'assembly.json').read_text()):
  k=int(row['part'].split('-')[0]);t=tm.load(f/row['file'])
  u=M(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))
  p[k]=p[k]+u if k in p else u
sys.path.insert(0,str(D/'shuttle'))
from shuttle import shuttle
for i in (62,68,69):p[i]=fv.turn(p[i],0,-.245*144)
p[64]=fv.shift(fv.turn(p[64],0,225),0,1.5625)
p[99]=M.cylinder(80,13,13,64).rotate((0,90,0)).translate((106,0,100))
# clearance proxy with the seated centers relieved
p[99]-=p[12]+p[21]
p[-1]=M.cube((4400,2150,24.99)).translate((-2058,-78,-25))
key=tm.load(D.parent/'Meridian-IV/layout/55-Dial-key-G.stl')
p[55]=M(m.Mesh64(np.array(key.vertices,float),np.array(key.faces,np.uint64))).rotate((0,-90,0)).translate((311.4,-2,57.6))
poses=(D/'source/release.js').read_text()
code='const ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));\n'+poses
route=json.loads(subprocess.check_output(['node','-e',code+';console.log(JSON.stringify(Array.from({length:401},(_,i)=>keyRoute(i/400))))']))
assert not p[55].is_empty()
hits=[]
for k,(x,y,z,r) in enumerate(route):
 q=p[55].translate((-305.4,58,0)).rotate((0,-90*r,-90*r)).translate((x,y,z))
 if not k:park=q
 for j,obj in p.items():
  if j in (55,):continue
  val=check(q,obj)
  if val>.001:hits.append((k,j,val))
print('key transfer',len(hits),hits[:4],flush=True)
assert not hits
p[55]=park
steps=int(sys.argv[1]) if len(sys.argv)>1 else 50
code+=f'\nconsole.log(JSON.stringify(Array.from({{length:{steps}+1}},(_,i)=>{list(p)}.map(n=>clearForRelease(n,i*100/{steps},0,2*Math.PI/3,25,0,1.5625,0,true,0,.49,0)))))'
frames=json.loads(subprocess.check_output(['node','-e',code]))
seen=set();bad={};count=0
print('loaded',len(p),flush=True)
for frame,data in enumerate(frames):
 solids={};boxes={};pos={}
 for (n,mesh),row in zip(p.items(),data):
  x,y,z,k,a,*origin=row
  if n==-1:x=y=z=0
  if n==140 and -15.001<=x<0:mesh=shuttle(1.32,x);x=0
  if a:
   rot=[0,0,0];rot[k-1]=360*a
   mesh=mesh.translate(tuple(-v for v in origin)).rotate(tuple(rot)).translate(tuple(origin))
  pos[n]=(row[0],y,z,a)
  solids[n]=mesh.translate((x,y,z))
  boxes[n]=solids[n].bounding_box()
 for i,j in itertools.combinations(sorted(p),2):
  A=boxes[i];B=boxes[j]
  if any(A[k+3]<=B[k] or B[k+3]<=A[k] for k in range(3)):continue
  a,b=pos[i],pos[j]
  key=(i,j,*[round(x-y,6) for x,y in zip(a[:3],b[:3])],round(a[3]%1,7),round(b[3]%1,7))
  if key in seen:continue
  seen.add(key)
  count+=1
  volume=check(solids[i],solids[j])
  if volume>.001:
   if (i,j) not in bad:print('contact',i,j,frame*100/steps,round(volume,4),flush=True)
   bad.setdefault((i,j),[]).append((frame*100/steps,volume))
print('tests',count,flush=True)
for pair,rows in sorted(bad.items()):print(pair,round(rows[0][0],2),round(rows[-1][0],2),round(max(v for t,v in rows),3))
result=dict(scope='401 key transfer samples on the open stand. Centered nominal pose with parked key, 25 mm desk, bare feed rim, released collar. Proxy wax cylinder relieved at centers. Discrete sampling only. No continuous path, flex, phase or fit guarantee.',frames=len(frames),bodies=len(p),checks=count,display_contact_threshold_mm3=.001,script_sha256=hashlib.sha256(poses.encode()).hexdigest(),contacts={str(k):v for k,v in bad.items()})
if bad:raise SystemExit(1)
if not bad:(D/'reports/release.json').write_text(json.dumps(result,indent=2)+'\n')
